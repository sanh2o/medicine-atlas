"""Quantitative engines & SQLite orchestrator for MedicineAtlas v0.1.

1. Affordability Cliff Engine:
   Fits a country-specific log-normal household income distribution from World Bank
   median income and Gini coefficient:
       sigma = sqrt(2) * erfinv(Gini) * sqrt(2)? Wait — exact identity:
       For X ~ LogNormal(mu, sigma^2), Gini = erf(sigma / 2) = 2 * Phi(sigma / sqrt(2)) - 1.
       Therefore sigma = sqrt(2) * Phi^{-1}((Gini + 1) / 2), and mu = ln(median_income).
   Given annual treatment price P (USD), effective patient out-of-pocket burden is:
       burden(country, P) = min(P * oop_share, public_cap_usd) if public_coverage_active else P * oop_share
   (with an adjustable mode for uninsured/private-pay vs statutory public cap!).
   A household is priced out / faces catastrophic spending if burden > threshold_pct * household_income.
   Computes exact % excluded, millions excluded, and smooth log-income PDF ridgeline curves!

2. AI-Era Clinical Bottleneck Engine (Amdahl's Law of Pharma):
   Computes phase-by-phase expected duration, cumulative attrition funnel (starting from 10,000 candidates),
   out-of-pocket cost, and risk-adjusted capitalized cost (10.5% WACC) across three regimes:
     - baseline (2020–2025 historical norm)
     - ai_discovery (2027–2028 AI molecular discovery norm)
     - ai_plus_reform (AI discovery + biomarker Phase II + decentralized Phase III + NAMs/regulatory reform)
   Also accepts custom continuous sliders (ai_discovery_adoption 0..1, trial_reform_adoption 0..1)!

3. SQLite Work-Unit & Field-Notes Store:
   Seeds the 12 SETI@home / GRH-style work units on first boot and supports live claiming,
   verification increments, creation of new work units, and persistent offline research notes.
"""

from __future__ import annotations

import json
import math
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from statistics import NormalDist
from typing import Any

from . import catalog, diseases, lifecycle, provenance

_PROVENANCE_CACHE: dict[str, Any] = {}


def get_provenance() -> dict[str, Any]:
    """Provenance records + summary for the priority datasets (catalogue is static, so cached)."""
    if not _PROVENANCE_CACHE:
        records = provenance.build_records(
            catalog.COUNTRIES, catalog.MEDICINES, catalog.PATENT_THICKETS, catalog.CLINICAL_PHASES
        )
        snap = provenance.load_snapshot() or {}
        _PROVENANCE_CACHE.update(
            {
                "statuses": list(provenance.STATUSES),
                "summary": provenance.summarize(records),
                "records": records,
                "sources_fetched": snap.get("fetched"),
                "nadac_as_of": snap.get("nadac_as_of"),
            }
        )
    return _PROVENANCE_CACHE

_STD_NORMAL = NormalDist(0.0, 1.0)
DEFAULT_DB_PATH = Path(__file__).resolve().parent.parent / "data" / "medicineatlas.db"


def _lognormal_params(median_income: float, gini: float) -> tuple[float, float]:
    """Return (mu, sigma) of log-normal income distribution matching median and Gini."""
    g = max(0.05, min(0.85, float(gini)))
    # Exact mathematical relation for LogNormal: Gini = 2 * Phi(sigma / sqrt(2)) - 1
    sigma = math.sqrt(2.0) * _STD_NORMAL.inv_cdf((g + 1.0) / 2.0)
    mu = math.log(max(100.0, float(median_income)))
    return mu, sigma


def compute_affordability(
    annual_price_usd: float,
    catastrophic_pct: float = 0.20,
    insurance_shield: float = 0.50,
    medicine_id: str | None = None,
    pricing: str = "auto",
) -> dict[str, Any]:
    """Compute country-by-country affordability cliff & ridgeline density curves.

    Parameters
    ----------
    annual_price_usd:
        Uniform annual price in USD. Used for every country in "uniform" mode, and as the
        fallback for countries with no local price on file in "local" mode.
    pricing:
        "local"   = each country pays the selected medicine's own local price (prices_usd_yr);
                    countries without a local price get price_source="missing" and are left
                    out of the totals (no guessed price).
        "uniform" = every country pays annual_price_usd (pure "what if the price were $X").
        "auto"    = "local" when medicine_id is given, otherwise "uniform".
    catastrophic_pct:
        Fraction of annual household disposable income above which a treatment is unaffordable /
        catastrophic (WHO uses 10%–40%; default 20%).
    insurance_shield:
        0.0 = pure out-of-pocket / uninsured private-pay shock;
        1.0 = full country statutory OOP ratio & public cap protection (where available).
        0.5 = realistic blended access (accounts for incomplete coverage, deductibles, stockouts).
    """
    price = max(0.0, float(annual_price_usd))
    thresh = max(0.02, min(0.80, float(catastrophic_pct)))
    shield = max(0.0, min(1.0, float(insurance_shield)))

    med_obj = None
    pricing = (pricing or "auto").lower()
    if pricing not in ("auto", "local", "uniform"):
        raise ValueError("pricing must be auto, local or uniform")
    if medicine_id:
        for m in catalog.MEDICINES:
            if m["id"] == medicine_id:
                med_obj = m
                break
        if med_obj is None:
            raise ValueError(f"Unknown medicine_id: {medicine_id}")
    mode = "local" if (pricing == "local" or (pricing == "auto" and med_obj)) and med_obj else "uniform"

    # Log10 income grid for smooth ridgeline density curves ($300 to $500,000/yr)
    log10_min, log10_max, n_pts = 2.5, 5.7, 65
    grid_log10 = [
        log10_min + (log10_max - log10_min) * i / (n_pts - 1) for i in range(n_pts)
    ]

    results = []
    total_pop_m = 0.0
    total_excluded_m = 0.0

    for c in catalog.COUNTRIES:
        mu, sigma = _lognormal_params(c["median_hh_income_usd"], c["gini"])

        # Local mode: the country pays the medicine's own local price where one is on file.
        local_ref_price = None
        if med_obj and c["iso"] in med_obj["prices_usd_yr"]:
            local_ref_price = med_obj["prices_usd_yr"][c["iso"]]
        if mode == "local" and local_ref_price is not None:
            country_price = float(local_ref_price)
            price_source = "local"
        elif mode == "local":
            # No local price on file: leave the country out of the totals rather than guess.
            country_price = None
            price_source = "missing"
        else:
            country_price = price
            price_source = "uniform"

        if country_price is None:
            mu10, sig10 = mu / math.log(10.0), sigma / math.log(10.0)
            norm10 = NormalDist(mu10, sig10)
            results.append(
                {
                    "iso": c["iso"], "name": c["name"], "region": c["region"], "pop_m": c["pop_m"],
                    "median_hh_income_usd": c["median_hh_income_usd"], "gini": c["gini"],
                    "oop_share": c["oop_share"], "regime": c["regime"],
                    "effective_oop_usd": None, "required_income_usd": None, "required_log10_inc": None,
                    "excluded_pct": None, "excluded_m": None,
                    "local_ref_price_usd": None, "price_used_usd": None, "price_source": "missing",
                    "provenance": provenance.badges_for(get_provenance()["records"], "countries", c["iso"]),
                    "price_provenance": None,
                    "curve": [{"log10_inc": round(x, 3), "density": round(norm10.pdf(x), 5)} for x in grid_log10],
                }
            )
            continue

        # Effective annual OOP burden paid by household:
        # At shield=0: pays full price.
        # At shield=1: pays country oop_share * price, capped by public_cap_usd ONLY in countries
        # where public insurance meaningfully covers innovative meds (oop_share < 0.25), otherwise
        # blends realistic OOP burden (in high-OOP countries like India/Nigeria, public cap rarely
        # covers novel patented drugs!).
        oop_mult = 1.0 - shield * (1.0 - c["oop_share"])
        oop_burden = country_price * oop_mult
        if shield > 0 and c["oop_share"] <= 0.25 and country_price > 0:
            # Strong single-payer / statutory insurance caps patient burden for reimbursed drugs
            capped = min(oop_burden, c["public_cap_usd"] + 0.03 * country_price)
            oop_burden = oop_burden * (1.0 - shield) + capped * shield

        # Minimum annual household income needed to afford `oop_burden` without catastrophic shock
        required_income = oop_burden / thresh if oop_burden > 0 else 0.0

        if required_income <= 1.0:
            excluded_frac = 0.0
        else:
            z = (math.log(required_income) - mu) / sigma
            excluded_frac = _STD_NORMAL.cdf(z)

        excluded_m = c["pop_m"] * excluded_frac
        total_pop_m += c["pop_m"]
        total_excluded_m += excluded_m

        # Density in log10(income) space:
        # If ln(Y) ~ N(mu, sigma^2), then log10(Y) ~ N(mu / ln(10), (sigma / ln(10))^2)
        ln10 = math.log(10.0)
        mu10 = mu / ln10
        sig10 = sigma / ln10
        norm10 = NormalDist(mu10, sig10)
        curve = [
            {"log10_inc": round(x, 3), "density": round(norm10.pdf(x), 5)}
            for x in grid_log10
        ]

        results.append(
            {
                "iso": c["iso"],
                "name": c["name"],
                "region": c["region"],
                "pop_m": c["pop_m"],
                "median_hh_income_usd": c["median_hh_income_usd"],
                "gini": c["gini"],
                "oop_share": c["oop_share"],
                "regime": c["regime"],
                "effective_oop_usd": round(oop_burden, 2),
                "required_income_usd": round(required_income, 2),
                "required_log10_inc": round(math.log10(max(10.0, required_income)), 3)
                if required_income > 1.0
                else 0.0,
                "excluded_pct": round(excluded_frac * 100.0, 2),
                "excluded_m": round(excluded_m, 2),
                "local_ref_price_usd": local_ref_price,
                "price_used_usd": round(country_price, 2),
                "provenance": provenance.badges_for(get_provenance()["records"], "countries", c["iso"]),
                "price_provenance": (
                    provenance.badges_for(get_provenance()["records"], "medicines", med_obj["id"]).get(f"prices_usd_yr.{c['iso']}")
                    if (med_obj and price_source == "local")
                    else None
                ),
                "price_source": price_source,
                "curve": curve,
            }
        )

    # Sort countries by median income descending for clean visual storytelling in ridgeline
    results.sort(key=lambda r: r["median_hh_income_usd"], reverse=True)

    return {
        "annual_price_usd": price,
        "catastrophic_pct": thresh,
        "insurance_shield": shield,
        "medicine_id": medicine_id,
        "medicine_name": med_obj["name"] if med_obj else None,
        "pricing_mode": mode,
        "countries_with_local_price": sum(1 for r in results if r["price_source"] == "local"),
        "countries_without_local_price": [r["name"] for r in results if r["price_source"] == "missing"],
        "total_modeled_pop_m": round(total_pop_m, 1),
        "total_excluded_m": round(total_excluded_m, 1),
        "total_excluded_pct": round((total_excluded_m / total_pop_m) * 100.0, 2)
        if total_pop_m > 0
        else 0.0,
        # No world extrapolation: 10 countries are not a sample of the world, and this counts
        # everyone in a household that could not pay IF they needed the drug (not patients).
        "total_excluded_bn": round(total_excluded_m / 1000.0, 2),
        "countries": results,
    }


def compute_ai_bottleneck(
    ai_discovery_adoption: float = 0.85,
    trial_reform_adoption: float = 0.0,
    wacc: float = 0.105,
) -> dict[str, Any]:
    """Model Amdahl's Law of Pharma R&D under AI discovery & trial reform.

    Returns both baseline and scenario phase metrics, Sankey funnel links (starting from
    10,000 candidate compounds), total years, out-of-pocket cost, and capitalized cost
    per approved new molecular entity (NME).
    """
    ai_a = max(0.0, min(1.0, float(ai_discovery_adoption)))
    ref_a = max(0.0, min(1.0, float(trial_reform_adoption)))
    rate = max(0.02, min(0.20, float(wacc)))

    def _run_regime(ai_lvl: float, ref_lvl: float) -> dict[str, Any]:
        phases_out = []
        cum_prob_remaining = 1.0
        # First compute per-phase adjusted parameters
        adjusted = []
        for p in catalog.CLINICAL_PHASES:
            # Interpolate baseline -> AI discovery -> AI+Reform
            t_ai = 1.0 + ai_lvl * (p["ai_time_factor"] - 1.0)
            c_ai = 1.0 + ai_lvl * (p["ai_cost_factor"] - 1.0)
            p_ai = 1.0 + ai_lvl * (p["ai_pass_boost"] - 1.0)

            t_factor = t_ai + ref_lvl * (p["reform_time_factor"] - t_ai)
            c_factor = c_ai + ref_lvl * (p["reform_cost_factor"] - c_ai)
            p_boost = p_ai + ref_lvl * (p["reform_pass_boost"] - p_ai)

            yrs = p["baseline_years"] * t_factor
            oop = p["baseline_oop_m"] * c_factor
            prob = min(0.95, p["pass_prob"] * p_boost)
            adjusted.append({**p, "years": yrs, "oop_m": oop, "prob": prob})

        # Compute cumulative launch probability from each stage forward (for expected cost per approval)
        n = len(adjusted)
        prob_to_launch = [1.0] * n
        running = 1.0
        for i in range(n - 1, -1, -1):
            running *= adjusted[i]["prob"]
            prob_to_launch[i] = running

        # Compute time-to-launch from midpoint of each stage (for WACC capitalization)
        total_years = sum(a["years"] for a in adjusted)
        elapsed = 0.0
        total_oop_per_approval = 0.0
        total_cap_per_approval = 0.0

        # Candidate attrition funnel starting at 10,000 initial hits
        candidates = 10000.0
        sankey_nodes = [{"id": "start", "name": "10,000 Discovery Programs", "kind": "start"}]
        sankey_links = []
        prev_node_id = "start"

        for i, a in enumerate(adjusted):
            mid_time_remaining = total_years - (elapsed + 0.5 * a["years"])
            elapsed += a["years"]

            # Expected trials needed at stage i per 1 launched drug = 1 / prod_{j>=i} prob_j
            trials_needed = 1.0 / prob_to_launch[i]
            expected_oop = a["oop_m"] * trials_needed
            expected_cap = expected_oop * ((1.0 + rate) ** max(0.0, mid_time_remaining))
            total_oop_per_approval += expected_oop
            total_cap_per_approval += expected_cap

            passed = candidates * a["prob"]
            failed = candidates - passed

            node_id = a["id"]
            fail_id = f"fail_{a['id']}"
            sankey_nodes.append({"id": node_id, "name": a["name"], "kind": "stage"})
            sankey_nodes.append({"id": fail_id, "name": f"Attrition: {a['name']}", "kind": "fail"})

            sankey_links.append({"source": prev_node_id, "target": node_id, "value": round(candidates, 1), "kind": "advance"})
            sankey_links.append({"source": node_id, "target": fail_id, "value": round(failed, 1), "kind": "fail"})

            phases_out.append(
                {
                    "id": a["id"],
                    "name": a["name"],
                    "years": round(a["years"], 2),
                    "oop_m": round(a["oop_m"], 1),
                    "pass_prob_pct": round(a["prob"] * 100.0, 1),
                    "expected_oop_per_nme_m": round(expected_oop, 1),
                    "expected_cap_per_nme_m": round(expected_cap, 1),
                    "candidates_in": round(candidates, 1),
                    "candidates_out": round(passed, 1),
                    "share_of_time_pct": round((a["years"] / total_years) * 100.0, 1),
                    "cost_drivers": a["cost_drivers"],
                    "concrete_example": a["concrete_example"],
                }
            )
            candidates = passed
            prev_node_id = node_id

        sankey_nodes.append({"id": "approved", "name": "Approved Medicine", "kind": "approved"})
        sankey_links.append({"source": prev_node_id, "target": "approved", "value": round(max(1.0, candidates), 1), "kind": "approved"})

        overall_pos_pct = prob_to_launch[0] * 100.0
        # Clinical-only POS (Phase I -> Approval)
        clinical_pos_pct = prob_to_launch[2] * 100.0

        return {
            "total_years": round(total_years, 2),
            "total_oop_per_nme_m": round(total_oop_per_approval, 1),
            "total_cap_per_nme_m": round(total_cap_per_approval, 1),
            "overall_pos_pct": round(overall_pos_pct, 2),
            "clinical_pos_pct": round(clinical_pos_pct, 2),
            "approved_per_10k_hits": round(candidates, 1),
            "phases": phases_out,
            "sankey": {"nodes": sankey_nodes, "links": sankey_links},
        }

    baseline = _run_regime(0.0, 0.0)
    scenario = _run_regime(ai_a, ref_a)

    time_saved_yrs = round(baseline["total_years"] - scenario["total_years"], 2)
    time_saved_pct = round((time_saved_yrs / baseline["total_years"]) * 100.0, 1)
    cap_saved_m = round(baseline["total_cap_per_nme_m"] - scenario["total_cap_per_nme_m"], 1)
    cap_saved_pct = round((cap_saved_m / baseline["total_cap_per_nme_m"]) * 100.0, 1)

    # Identify dominant remaining bottleneck stage by share of capitalized cost
    bottleneck_stage = max(scenario["phases"], key=lambda x: x["expected_cap_per_nme_m"])

    return {
        "inputs": {
            "ai_discovery_adoption": ai_a,
            "trial_reform_adoption": ref_a,
            "wacc": rate,
        },
        "baseline": baseline,
        "scenario": scenario,
        "delta": {
            "time_saved_years": time_saved_yrs,
            "time_saved_pct": time_saved_pct,
            "cap_cost_saved_m": cap_saved_m,
            "cap_cost_saved_pct": cap_saved_pct,
            "dominant_bottleneck": bottleneck_stage["name"],
            "dominant_bottleneck_cap_m": bottleneck_stage["expected_cap_per_nme_m"],
        },
    }


class AtlasStore:
    """SQLite persistence for SETI@home work units and offline research notes."""

    def __init__(self, db_path: Path | str = DEFAULT_DB_PATH) -> None:
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_db()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(self.db_path))
        conn.row_factory = sqlite3.Row
        return conn

    def _init_db(self) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS work_units (
                    id TEXT PRIMARY KEY,
                    title TEXT NOT NULL,
                    domain TEXT NOT NULL,
                    type TEXT NOT NULL,
                    difficulty TEXT NOT NULL,
                    skill TEXT NOT NULL,
                    verifiability INTEGER NOT NULL,
                    offline_required INTEGER NOT NULL,
                    status TEXT NOT NULL,
                    claimed_by TEXT NOT NULL DEFAULT '',
                    depends_on_json TEXT NOT NULL DEFAULT '[]',
                    quorum_needed INTEGER NOT NULL DEFAULT 2,
                    quorum_done INTEGER NOT NULL DEFAULT 0,
                    output_schema TEXT NOT NULL,
                    summary TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS field_notes (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    author TEXT NOT NULL,
                    topic TEXT NOT NULL,
                    is_offline_data INTEGER NOT NULL DEFAULT 0,
                    body TEXT NOT NULL,
                    created_at TEXT NOT NULL
                )
                """
            )
            count = conn.execute("SELECT COUNT(*) FROM work_units").fetchone()[0]
            if count == 0:
                now = datetime.now(timezone.utc).isoformat()
                for wu in catalog.INITIAL_WORK_UNITS:
                    conn.execute(
                        """
                        INSERT INTO work_units (
                            id, title, domain, type, difficulty, skill, verifiability,
                            offline_required, status, claimed_by, depends_on_json,
                            quorum_needed, quorum_done, output_schema, summary, updated_at
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            wu["id"],
                            wu["title"],
                            wu["domain"],
                            wu["type"],
                            wu["difficulty"],
                            wu["skill"],
                            int(wu["verifiability"]),
                            1 if wu["offline_required"] else 0,
                            wu["status"],
                            wu["claimed_by"],
                            json.dumps(wu["depends_on"]),
                            int(wu["quorum_needed"]),
                            int(wu["quorum_done"]),
                            wu["output_schema"],
                            wu["summary"],
                            now,
                        ),
                    )
            notes_count = conn.execute("SELECT COUNT(*) FROM field_notes").fetchone()[0]
            if notes_count == 0:
                now = datetime.now(timezone.utc).isoformat()
                conn.execute(
                    """
                    INSERT INTO field_notes (author, topic, is_offline_data, body, created_at)
                    VALUES (?, ?, ?, ?, ?)
                    """,
                    (
                        "Atlas Orchestrator",
                        "Wave 1 Kickoff — Offline Field Priority",
                        1,
                        "Priority offline target: collect 30 paired retail pharmacy bills vs Jan Aushadhi & private hospital pharmacy markups for Metformin, Atorvastatin, Imatinib, and Insulin Glargine.",
                        now,
                    ),
                )

    def list_work_units(self) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute("SELECT * FROM work_units ORDER BY id").fetchall()
        out = []
        for r in rows:
            out.append(
                {
                    "id": r["id"],
                    "title": r["title"],
                    "domain": r["domain"],
                    "type": r["type"],
                    "difficulty": r["difficulty"],
                    "skill": r["skill"],
                    "verifiability": r["verifiability"],
                    "offline_required": bool(r["offline_required"]),
                    "status": r["status"],
                    "claimed_by": r["claimed_by"],
                    "depends_on": json.loads(r["depends_on_json"]),
                    "quorum_needed": r["quorum_needed"],
                    "quorum_done": r["quorum_done"],
                    "output_schema": r["output_schema"],
                    "summary": r["summary"],
                    "updated_at": r["updated_at"],
                }
            )
        return out

    def update_work_unit(self, wu_id: str, action: str, contributor: str) -> dict[str, Any]:
        contributor = (contributor or "volunteer").strip()[:60]
        now = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            row = conn.execute("SELECT * FROM work_units WHERE id = ?", (wu_id,)).fetchone()
            if not row:
                raise KeyError(f"Unknown work unit: {wu_id}")
            status = row["status"]
            claimed_by = row["claimed_by"]
            quorum_done = int(row["quorum_done"])
            quorum_needed = int(row["quorum_needed"])

            if action == "claim":
                status = "in_progress"
                claimed_by = contributor
            elif action == "verify":
                quorum_done = min(quorum_needed, quorum_done + 1)
                if quorum_done >= quorum_needed:
                    status = "verified"
                else:
                    status = "in_progress"
                if not claimed_by:
                    claimed_by = contributor
            elif action == "reopen":
                status = "open"
                claimed_by = ""
                quorum_done = 0
            else:
                raise ValueError(f"Unsupported action: {action}")

            conn.execute(
                """
                UPDATE work_units
                SET status = ?, claimed_by = ?, quorum_done = ?, updated_at = ?
                WHERE id = ?
                """,
                (status, claimed_by, quorum_done, now, wu_id),
            )
        return next(w for w in self.list_work_units() if w["id"] == wu_id)

    def create_work_unit(self, payload: dict[str, Any]) -> dict[str, Any]:
        title = str(payload.get("title", "")).strip()
        if not title:
            raise ValueError("title is required")
        now = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            existing = conn.execute("SELECT COUNT(*) FROM work_units").fetchone()[0]
            wu_id = f"WU-{existing + 1:02d}"
            while conn.execute("SELECT 1 FROM work_units WHERE id = ?", (wu_id,)).fetchone():
                existing += 1
                wu_id = f"WU-{existing + 1:02d}"

            depends = payload.get("depends_on") or []
            if isinstance(depends, str):
                depends = [d.strip() for d in depends.split(",") if d.strip()]

            conn.execute(
                """
                INSERT INTO work_units (
                    id, title, domain, type, difficulty, skill, verifiability,
                    offline_required, status, claimed_by, depends_on_json,
                    quorum_needed, quorum_done, output_schema, summary, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    wu_id,
                    title[:140],
                    str(payload.get("domain", "Rare Disease Swarm")).strip()[:60],
                    str(payload.get("type", "Volunteer Dissection")).strip()[:60],
                    str(payload.get("difficulty", "Medium (60 min)")).strip()[:40],
                    str(payload.get("skill", "Literature / Data")).strip()[:60],
                    max(10, min(100, int(payload.get("verifiability", 85)))),
                    1 if payload.get("offline_required") else 0,
                    "open",
                    "",
                    json.dumps(depends),
                    max(1, min(5, int(payload.get("quorum_needed", 2)))),
                    0,
                    str(payload.get("output_schema", "Entity_ID, Claim, Primary_Source_URL")).strip()[:200],
                    str(payload.get("summary", "Community-proposed atomic verification packet.")).strip()[:500],
                    now,
                ),
            )
        return next(w for w in self.list_work_units() if w["id"] == wu_id)

    def list_notes(self) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute("SELECT * FROM field_notes ORDER BY id DESC LIMIT 40").fetchall()
        return [
            {
                "id": r["id"],
                "author": r["author"],
                "topic": r["topic"],
                "is_offline_data": bool(r["is_offline_data"]),
                "body": r["body"],
                "created_at": r["created_at"],
            }
            for r in rows
        ]

    def add_note(self, author: str, topic: str, body: str, is_offline_data: bool = False) -> dict[str, Any]:
        body = body.strip()
        if not body:
            raise ValueError("body is required")
        now = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            cur = conn.execute(
                """
                INSERT INTO field_notes (author, topic, is_offline_data, body, created_at)
                VALUES (?, ?, ?, ?, ?)
                """,
                (
                    (author or "Researcher").strip()[:60],
                    (topic or "Field Note").strip()[:100],
                    1 if is_offline_data else 0,
                    body[:1500],
                    now,
                ),
            )
            note_id = cur.lastrowid
        return next(n for n in self.list_notes() if n["id"] == note_id)


def build_atlas_snapshot(store: AtlasStore) -> dict[str, Any]:
    """Return full initial dashboard payload in a single round-trip."""
    work_units = store.list_work_units()
    notes = store.list_notes()
    # Compute epistemic budget verification directly from hierarchy
    modern_share = sum(
        c["budget_share"]
        for c in catalog.ORCHESTRATOR_HIERARCHY["children"]
        if c["pillar"] == "modern"
    )
    trad_share = sum(
        c["budget_share"]
        for c in catalog.ORCHESTRATOR_HIERARCHY["children"]
        if c["pillar"] == "traditional"
    )

    return {
        "meta": catalog.ATLAS_META,
        "epistemic_verified": {"modern_pct": modern_share, "traditional_pct": trad_share},
        "orchestrator_hierarchy": catalog.ORCHESTRATOR_HIERARCHY,
        "federated_spine": catalog.FEDERATED_SPINE,
        "medicines": catalog.MEDICINES,
        "clinical_phases": catalog.CLINICAL_PHASES,
        "countries": catalog.COUNTRIES,
        "pharmacy_chains": catalog.PHARMACY_CHAINS,
        "legal_regimes": catalog.LEGAL_REGIMES,
        "patent_thickets": catalog.PATENT_THICKETS,
        "provenance": get_provenance(),
        "traditional_entries": catalog.TRADITIONAL_ENTRIES,
        "market_gaps": catalog.MARKET_GAPS,
        "work_units": work_units,
        "field_notes": notes,
        "default_affordability": compute_affordability(annual_price_usd=11600, catastrophic_pct=0.20, insurance_shield=0.50, medicine_id="semaglutide"),
        "default_bottleneck": compute_ai_bottleneck(ai_discovery_adoption=0.85, trial_reform_adoption=0.0),
        "default_disease_spectrum": diseases.sample_disease_spectrum(mode="stratified", category="all", seed=1),
        "default_lifecycle": lifecycle.compute_lifecycle_model(modality_id="peptide_glp1", example_id="semaglutide_case"),
    }
