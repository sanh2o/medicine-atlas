"""Per-number provenance for MedicineAtlas.

Every numeric field in the priority datasets (COUNTRIES, MEDICINES, PATENT_THICKETS,
CLINICAL_PHASES) gets a record saying where it comes from:

  sourced       taken directly from a named primary source (URL + as-of date)
  derived       computed from sourced inputs by a formula shown in `method` (estimate inputs named)
  estimate      seed value written into the catalogue without a checked source
  assumption    a scenario setting (e.g. AI speed-up factors), not a claim about the world
  hypothetical  a number for something that does not exist yet (e.g. price of an unmarketed drug)

Checked values come from data/sources/sources_snapshot.json (written by scripts/fetch_sources.py).
`overlay()` replaces seed values with sourced/derived ones in place and keeps the seed value in
the record, so every change stays visible. Without a snapshot nothing is overlaid and every value
is reported as an estimate.

This module must not import catalog (catalog imports it).
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

SNAPSHOT_PATH = Path(__file__).resolve().parent.parent / "data" / "sources" / "sources_snapshot.json"

STATUSES = ("sourced", "derived", "estimate", "assumption", "hypothetical")

SEED_NOTE = "Seed value from the Wave-1 catalogue (written 2026-11-26, AI-assisted); not yet checked against a source."

# Average household size: needed to turn PIP per-person welfare into household welfare.
# Approximate values from recent censuses / DHS surveys; NOT checked against the UN DESA
# Household Size & Composition database yet, hence an estimate input with a +-10% range.
HOUSEHOLD_SIZE = {
    "USA": 2.5, "DEU": 2.0, "GBR": 2.4, "JPN": 2.2, "CHN": 2.6,
    "BRA": 2.8, "IDN": 3.8, "IND": 4.4, "KEN": 3.9, "NGA": 4.7,
}

# US annual cost from NADAC: product name, units per year at the stated dose, version label.
NADAC_SPECS: dict[str, dict[str, Any]] = {
    "metformin": {
        "dose": "2,000 mg/day as 1,000 mg twice daily (WHO DDD 2 g)",
        "options": [("METFORMIN HCL 1,000 MG TABLET", 730, "generic")],
    },
    "atorvastatin": {
        "dose": "20 mg/day (WHO DDD 20 mg)",
        "options": [("ATORVASTATIN 20 MG TABLET", 365, "generic"), ("LIPITOR 20 MG TABLET", 365, "brand")],
    },
    "imatinib": {
        "dose": "400 mg/day (chronic-phase CML label dose)",
        "options": [("IMATINIB MESYLATE 400 MG TAB", 365, "generic"), ("GLEEVEC 400 MG TABLET", 365, "brand")],
    },
    "adalimumab": {
        "dose": "40 mg every other week = 26 syringes/pens a year",
        "options": [("ADALIMUMAB-AATY(CF) 40 MG/0.4 ML SYRINGE", 26, "biosimilar"), ("HUMIRA(CF) PEN 40 MG/0.4 ML", 26, "brand")],
    },
    "semaglutide": {
        "dose": "1 mg weekly = 13 pens of 4 mg/3 mL = 39 mL a year",
        "options": [("OZEMPIC 1 MG/DOSE (4 MG/3 ML) PEN", 39, "brand")],
    },
    "insulin_glargine": {
        "dose": "30 units/day assumed = 10.95 mL of U-100 a year (real doses vary, roughly 10-60 units/day)",
        "options": [("INSULIN GLARGINE-YFGN U100 PEN", 10.95, "unbranded biosimilar"), ("LANTUS SOLOSTAR 100 UNIT/ML", 10.95, "brand")],
        "range_factors": (10 / 30, 60 / 30),
    },
}

NOT_IN_NADAC_NOTE = "Not in the NADAC file (specialty, hospital-administered or limited-distribution product), so no US pharmacy acquisition cost is available; seed value kept."
WAC_UNCHECKED = {
    "zolgensma": "Widely reported US list (WAC) price at launch; the manufacturer source has not been checked yet.",
    "casgevy": "Widely reported US list (WAC) price at launch; the manufacturer source has not been checked yet.",
}
HYPOTHETICAL_PRICES = {
    "rentosertib": "Rentosertib is in Phase II and not sold anywhere; any price is illustrative only.",
    "dsp1181": "DSP-1181 was discontinued after Phase I and never sold; no real price exists.",
}

PAUL_2010 = {
    "source": "Paul SM et al., Nat Rev Drug Discov 2010;9:203-214, Fig 2",
    "url": "https://doi.org/10.1038/nrd3078",
    "as_of": "2010",
}

_SEEDS: dict[str, Any] = {}       # "dataset.key.field" -> seed value replaced by overlay()
_OVERLAID: dict[str, dict] = {}   # "dataset.key.field" -> record for overlaid values
_SNAPSHOT: dict | None = None


def load_snapshot() -> dict | None:
    global _SNAPSHOT
    if _SNAPSHOT is None and SNAPSHOT_PATH.is_file():
        try:
            _SNAPSHOT = json.loads(SNAPSHOT_PATH.read_text())
        except (OSError, ValueError):
            _SNAPSHOT = None
    return _SNAPSHOT


def _rec(dataset: str, key: str, field: str, value: Any, status: str, **kw: Any) -> dict:
    assert status in STATUSES, status
    r = {
        "id": f"{dataset}.{key}.{field}",
        "dataset": dataset,
        "key": key,
        "field": field,
        "value": value,
        "status": status,
        "source": kw.get("source"),
        "url": kw.get("url"),
        "as_of": kw.get("as_of"),
        "method": kw.get("method"),
        "range": kw.get("range"),
        "seed_value": kw.get("seed_value"),
        "note": kw.get("note"),
    }
    return r


# ---------------------------------------------------------------------------------------------
# Derivations from the snapshot
# ---------------------------------------------------------------------------------------------
def _country_derivations(iso: str, snap: dict) -> dict[str, dict]:
    c = snap.get("countries", {}).get(iso)
    if not c:
        return {}
    out: dict[str, dict] = {}
    fetched = snap.get("fetched")

    pop = c.get("pop", {})
    if pop.get("value"):
        out["pop_m"] = {
            "value": round(pop["value"] / 1e6, 1), "status": "sourced",
            "source": f"World Bank WDI SP.POP.TOTL ({pop['year']})", "url": pop.get("url"), "as_of": str(pop["year"]),
        }

    pip = c.get("pip", {})
    welfare = pip.get("welfare_type")
    consumption_note = (
        "Consumption-based Gini (the survey measures spending, not income); it understates income inequality."
        if welfare == "consumption" else "Income-based Gini."
    )
    if pip.get("gini") is not None:
        out["gini"] = {
            "value": round(pip["gini"], 3), "status": "sourced",
            "source": f"World Bank PIP, {pip.get('survey_acronym') or 'household survey'} {pip.get('reporting_year')} ({welfare})",
            "url": pip.get("url"), "as_of": str(pip.get("reporting_year")), "note": consumption_note,
        }

    ppp = pip.get("ppp") or (c.get("ppp_prvt_2021") or {}).get("value")
    ppp_src = "PIP" if pip.get("ppp") else "WDI PA.NUS.PRVT.PP 2021 (PIP national row has no single PPP)"
    cpi, cpi21 = (c.get("cpi") or {}).get("value"), (c.get("cpi_2021") or {}).get("value")
    fx = (c.get("fx_at_cpi_year") or {}).get("value")
    hh = HOUSEHOLD_SIZE.get(iso)
    if pip.get("median") and ppp and cpi and cpi21 and fx and hh:
        def hh_income(size: float) -> float:
            return pip["median"] * 365.0 * size * ppp * (cpi / cpi21) / fx

        value = hh_income(hh)
        out["median_hh_income_usd"] = {
            "value": int(round(value, -1)), "status": "derived",
            "source": f"World Bank PIP median {welfare} ({pip.get('reporting_year')}) + WDI CPI & exchange rate ({c['cpi']['year']})",
            "url": pip.get("url"), "as_of": str(c["cpi"]["year"]),
            "method": (
                f"median {pip['median']:.2f} PPP$/person/day x 365 x household size {hh} (estimate) "
                f"x PPP {ppp:.4g} LCU/$ ({ppp_src}) x CPI {c['cpi']['year']}/2021 ({cpi / cpi21:.3f}) "
                f"/ market rate {fx:.4g} LCU/$ = US$ at market exchange rates, matching how drug prices are converted."
            ),
            "range": [int(round(hh_income(hh * 0.9), -1)), int(round(hh_income(hh * 1.1), -1))],
            "note": (
                f"Per-person {welfare} median from the {pip.get('reporting_year')} survey, inflated to "
                f"{c['cpi']['year']} prices (assumes no real growth since the survey). Range = household size +-10%."
            ),
        }

    oop = c.get("oop_pct_che") or {}
    if oop.get("value") is not None:
        out["_oop_crosscheck"] = {
            "value": round(oop["value"] / 100.0, 3),
            "source": f"World Bank WDI SH.XPD.OOPC.CH.ZS ({oop['year']})", "url": oop.get("url"), "as_of": str(oop["year"]),
        }
    _ = fetched
    return out


def _nadac_annual(med_id: str, snap: dict) -> dict | None:
    spec = NADAC_SPECS.get(med_id)
    rows = snap.get("nadac", {}).get(med_id) or []
    if not spec or not rows:
        return None
    options = []
    for desc, units, label in spec["options"]:
        prices = [float(r["nadac_per_unit"]) for r in rows if r.get("ndc_description") == desc and r.get("nadac_per_unit")]
        if not prices:
            continue
        unit = min(prices)  # cheapest NDC of that product in the latest weekly file
        pricing_unit = next(r["pricing_unit"] for r in rows if r.get("ndc_description") == desc)
        options.append({"product": desc, "version": label, "nadac_per_unit": unit, "pricing_unit": pricing_unit,
                        "units_per_year": units, "annual_usd": round(unit * units, 2)})
    if not options:
        return None
    best = min(options, key=lambda o: o["annual_usd"])
    lo_f, hi_f = spec.get("range_factors", (None, None))
    rng = [round(best["annual_usd"] * lo_f, 2), round(best["annual_usd"] * hi_f, 2)] if lo_f else None
    others = "; ".join(f"{o['version']} {o['product']}: ${o['annual_usd']:,.0f}/yr" for o in options if o is not best)
    as_of = snap.get("nadac_as_of")
    return {
        "value": round(best["annual_usd"], 2), "status": "derived",
        "source": f"CMS NADAC weekly file {as_of}", "url": snap.get("nadac_dataset_url"), "as_of": as_of,
        "method": (
            f"cheapest version ({best['version']}: {best['product']}) at ${best['nadac_per_unit']:.5g} per "
            f"{best['pricing_unit']} x {best['units_per_year']:g} units/yr; dose: {spec['dose']}."
        ),
        "range": rng,
        "note": (
            "NADAC is what US retail pharmacies pay to acquire the drug, before pharmacy markup and dispensing fee; "
            "what a patient pays depends on insurance." + (f" Other versions: {others}." if others else "")
        ),
        "options": options,
    }


# ---------------------------------------------------------------------------------------------
# Overlay (called from catalog.py at import)
# ---------------------------------------------------------------------------------------------
def overlay(countries: list[dict], medicines: list[dict]) -> None:
    """Replace seed values with sourced/derived ones in place (idempotent)."""
    snap = load_snapshot()
    if not snap:
        return
    for c in countries:
        for field, d in _country_derivations(c["iso"], snap).items():
            if field.startswith("_"):
                continue
            rid = f"countries.{c['iso']}.{field}"
            _SEEDS.setdefault(rid, c[field])
            c[field] = d["value"]
            _OVERLAID[rid] = d
    for m in medicines:
        d = _nadac_annual(m["id"], snap)
        if d:
            rid = f"medicines.{m['id']}.prices_usd_yr.USA"
            _SEEDS.setdefault(rid, m["prices_usd_yr"]["USA"])
            m["prices_usd_yr"]["USA"] = d["value"]
            _OVERLAID[rid] = d


# ---------------------------------------------------------------------------------------------
# Patent thickets: monopoly years checked by hand from dated events (2026-12-10)
# ---------------------------------------------------------------------------------------------
# Each value = years from first approval/launch in that market to the first copy on sale there (or the
# statutory term), rounded. The patent counts per category stay estimates: the FDA Orange Book refuses
# both the server and the web fetcher (HTTP 403), so they wait for a browser download
# (see scripts/import_orangebook.py).
THICKET_CHECKED: dict[tuple[str, str], dict[str, Any]] = {
    ("adalimumab", "us_exclusivity_yr"): {
        "value": 20, "method": "FDA approval of Humira 31 Dec 2002 to US launch of the first biosimilar (Amjevita) 31 Jan 2023 = 20.1 years.",
        "source": "Amgen press release, 31 Jan 2023", "url": "https://www.amgen.com/newsroom/press-releases/2023/01/amjevita-adalimumabatto-first-biosimilar-to-humira-now-available-in-the-united-states"},
    ("adalimumab", "eu_exclusivity_yr"): {
        "value": 15, "method": "EU approval 8 Sep 2003 to 16 Oct 2018, when AbbVie's settlement licence let biosimilars launch outside the US = 15.1 years.",
        "source": "Amgen press release, 31 Jan 2023 (settlement dates)", "url": "https://www.amgen.com/newsroom/press-releases/2023/01/amjevita-adalimumabatto-first-biosimilar-to-humira-now-available-in-the-united-states"},
    ("insulin_glargine", "us_exclusivity_yr"): {
        "value": 17, "method": "FDA approval of Lantus 20 Apr 2000 to US launch of Basaglar 15 Dec 2016 (date set by a 2015 patent settlement) = 16.7 years.",
        "source": "Eli Lilly press release, 15 Dec 2016", "url": "https://investor.lilly.com/news-releases/news-release-details/basaglarr-insulin-glargine-injection-100-unitsml-long-acting"},
    ("imatinib", "us_exclusivity_yr"): {
        "value": 15, "method": "FDA approval of Gleevec 10 May 2001 to Sun Pharma's generic launch 1 Feb 2016 = 14.7 years.",
        "source": "GaBI Online, Feb 2016", "url": "https://gabionline.net/generics/news/Sun-Pharma-launches-imatinib-mesylate-in-the-US"},
    ("imatinib", "india_exclusivity_yr"): {
        "value": 0, "method": "No monopoly: India refused the patent on imatinib's beta-crystal form under section 3(d); the Supreme Court upheld the refusal on 1 Apr 2013, and generics were on sale throughout.",
        "source": "Novartis AG v. Union of India, Supreme Court of India, 1 Apr 2013", "url": "https://webapi.sci.gov.in/jonew/judis/40212.pdf"},
    ("semaglutide", "india_exclusivity_yr"): {
        "value": 4, "method": "India launch of Rybelsus (oral semaglutide) Jan 2022 to patent expiry and launch of Indian generics 20 Mar 2026 = 4.2 years.",
        "source": "Indian Pharma Post, Jan 2022; Business Today, 20 Mar 2026", "url": "https://www.businesstoday.in/industry/pharma/story/indias-weight-loss-drug-moment-what-happens-when-semaglutide-goes-generic-521612-2026-03-20"},
    ("casgevy", "us_exclusivity_yr"): {
        "value": 12, "method": "Statutory: a new biologic gets 12 years before a biosimilar can be approved (42 U.S.C. 262(k)(7)); Casgevy was approved 8 Dec 2023, so no copy before Dec 2035.",
        "source": "US Code, 42 U.S.C. 262(k)(7)", "url": "https://www.law.cornell.edu/uscode/text/42/262"},
}


ORANGEBOOK_PATH = SNAPSHOT_PATH.parent / "orangebook_thickets.json"


def overlay_thickets(thickets: list[dict]) -> None:
    """Replace seed monopoly years with the hand-checked ones, and patent counts with Orange Book
    counts when scripts/import_orangebook.py has run (idempotent)."""
    ob = json.loads(ORANGEBOOK_PATH.read_text()) if ORANGEBOOK_PATH.exists() else None
    for t in thickets:
        o = (ob or {}).get("drugs", {}).get(t["drug_id"])
        if o:
            for field in ("primary", "formulation", "method_of_use"):
                rid = f"patent_thickets.{t['drug_id']}.{field}"
                _SEEDS.setdefault(rid, t[field])
                t[field] = o[field]
                _OVERLAID[rid] = {"status": "sourced", "source": f"FDA Orange Book, NDA {o['appl_no']} (imported {ob['imported']})",
                                  "url": ob["url"], "as_of": ob["imported"],
                                  "method": "Unique patent numbers listed for the product: substance flag = primary; product flag only = formulation; use code only = method of use."}
        for (drug, field), d in THICKET_CHECKED.items():
            if t["drug_id"] != drug:
                continue
            rid = f"patent_thickets.{drug}.{field}"
            _SEEDS.setdefault(rid, t[field])
            t[field] = d["value"]
            _OVERLAID[rid] = {"status": "derived", "as_of": "2026-12-10", **d}


# ---------------------------------------------------------------------------------------------
# Records
# ---------------------------------------------------------------------------------------------
def _from_overlay(dataset: str, key: str, field: str, value: Any) -> dict | None:
    rid = f"{dataset}.{key}.{field}"
    d = _OVERLAID.get(rid)
    if not d:
        return None
    return _rec(dataset, key, field, value, d["status"], source=d.get("source"), url=d.get("url"),
                as_of=d.get("as_of"), method=d.get("method"), range=d.get("range"),
                seed_value=_SEEDS.get(rid), note=d.get("note"))


def build_records(countries: list[dict], medicines: list[dict], thickets: list[dict], phases: list[dict]) -> list[dict]:
    snap = load_snapshot() or {}
    recs: list[dict] = []

    # Countries
    for c in countries:
        iso = c["iso"]
        derivs = _country_derivations(iso, snap) if snap else {}
        for field in ("pop_m", "gini", "median_hh_income_usd"):
            r = _from_overlay("countries", iso, field, c[field])
            recs.append(r or _rec("countries", iso, field, c[field], "estimate", note=SEED_NOTE))
        cross = derivs.get("_oop_crosscheck")
        note = "Share of a medicine's cost paid out of pocket. " + SEED_NOTE
        if cross:
            note += (f" Cross-check: out-of-pocket is {cross['value']:.0%} of ALL health spending ({cross['source']}); "
                     "medicines usually have a higher out-of-pocket share than health care overall.")
        recs.append(_rec("countries", iso, "oop_share", c["oop_share"], "estimate", note=note,
                         url=cross.get("url") if cross else None))
        recs.append(_rec("countries", iso, "public_cap_usd", c["public_cap_usd"], "estimate", note=SEED_NOTE))

    # Medicines
    for m in medicines:
        mid = m["id"]
        for iso, v in m["prices_usd_yr"].items():
            field = f"prices_usd_yr.{iso}"
            r = _from_overlay("medicines", mid, field, v)
            if r:
                recs.append(r)
            elif mid in HYPOTHETICAL_PRICES:
                recs.append(_rec("medicines", mid, field, v, "hypothetical", note=HYPOTHETICAL_PRICES[mid]))
            elif iso == "USA" and mid in WAC_UNCHECKED:
                recs.append(_rec("medicines", mid, field, v, "estimate", note=WAC_UNCHECKED[mid]))
            elif iso == "USA" and m.get("pillar") == "modern" and mid not in NADAC_SPECS:
                recs.append(_rec("medicines", mid, field, v, "estimate", note=NOT_IN_NADAC_NOTE))
            else:
                recs.append(_rec("medicines", mid, field, v, "estimate", note=SEED_NOTE))
        for field in ("estimated_cogs_usd_yr", "us_net_pct_of_list", "primary_patents", "secondary_patents", "dev_years", "origin_year"):
            if field in m:
                status = "hypothetical" if (mid in HYPOTHETICAL_PRICES and field in ("us_net_pct_of_list",)) else "estimate"
                recs.append(_rec("medicines", mid, field, m[field], status, note=SEED_NOTE))
        for region, v in (m.get("exclusivity_years") or {}).items():
            recs.append(_rec("medicines", mid, f"exclusivity_years.{region}", v, "estimate", note=SEED_NOTE))

    # Patent thickets
    ob_note = ("Hand-compiled count, not linked to patent numbers. The FDA Orange Book download refused the server "
               "(HTTP 403 on 2026-11-27 and again on 2026-12-10), so checking needs a browser download: "
               "save https://www.fda.gov/media/76860/download as data/sources/orangebook/EOBZIP.zip and run scripts/import_orangebook.py. " + SEED_NOTE)
    for t in thickets:
        for field in ("primary", "formulation", "method_of_use", "manufacturing", "device",
                      "us_exclusivity_yr", "eu_exclusivity_yr", "india_exclusivity_yr"):
            r = _from_overlay("patent_thickets", t["drug_id"], field, t[field])
            recs.append(r or _rec("patent_thickets", t["drug_id"], field, t[field], "estimate", note=ob_note))

    # Clinical phases (AI bottleneck model)
    for p in phases:
        for field in ("baseline_years", "baseline_oop_m", "pass_prob"):
            recs.append(_rec("clinical_phases", p["id"], field, p[field], "sourced",
                             source=PAUL_2010["source"], url=PAUL_2010["url"], as_of=PAUL_2010["as_of"],
                             note="Discovery folds Paul's target-to-hit, hit-to-lead and lead-optimisation stages into one (see catalog.py)." if p["id"] == "discovery" else None))
        for field in ("ai_time_factor", "ai_cost_factor", "ai_pass_boost", "reform_time_factor", "reform_cost_factor", "reform_pass_boost"):
            recs.append(_rec("clinical_phases", p["id"], field, p[field], "assumption",
                             note="Scenario multiplier chosen for the model; not a measurement."))
    return recs


DATASET_LABELS = {
    "countries": "Country economics",
    "medicines": "Anchor medicines",
    "patent_thickets": "Patent thickets",
    "clinical_phases": "R&D phase model",
}


def summarize(records: list[dict]) -> list[dict]:
    out = []
    for ds, label in DATASET_LABELS.items():
        rs = [r for r in records if r["dataset"] == ds]
        counts = {s: sum(1 for r in rs if r["status"] == s) for s in STATUSES}
        checked = counts["sourced"] + counts["derived"]
        out.append({"dataset": ds, "label": label, "total": len(rs), "counts": counts,
                    "checked_pct": round(100.0 * checked / len(rs), 1) if rs else 0.0})
    return out


def badges_for(records: list[dict], dataset: str, key: str) -> dict[str, dict]:
    """Compact field -> {status, source, as_of, range, seed_value} map for tooltips."""
    return {
        r["field"]: {k: r[k] for k in ("status", "source", "as_of", "range", "seed_value", "method", "note", "url")}
        for r in records
        if r["dataset"] == dataset and r["key"] == key
    }
