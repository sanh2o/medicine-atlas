"""Sub-Dashboard 19: where the disease is vs where the trials go (/burden).

Numbers come from data/burden/burden.json, built by scripts/fetch_burden.py:
  WHO Global Health Estimates (GHE_FULL), DALYs by country and cause, latest year (sourced)
  ClinicalTrials.gov API v2, interventional drug/biologic studies by condition, country and start year (sourced)
This module adds the derived ratios and the editorial pieces (groups, regulation events, caveats).
"""
from __future__ import annotations

import json
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / "data" / "burden" / "burden.json"

GROUPS = [
    {"id": "inf", "label": "Infections", "colour": "#22916C"},
    {"id": "mnn", "label": "Mothers, newborns, nutrition", "colour": "#C0553A"},
    {"id": "can", "label": "Cancers", "colour": "#4A62B0"},
    {"id": "ncd", "label": "Heart, lung, gut, blood", "colour": "#A8701A"},
    {"id": "mind", "label": "Mind and brain", "colour": "#A0509A"},
    {"id": "msk", "label": "Bones and joints", "colour": "#6B7F1E"},
]

# Events that moved trial numbers in India and China (shown on the trend chart)
EVENTS = [
    {"y": 2005, "iso": "IND", "label": "Product patents return; trial rules eased",
     "note": "India's Patents (Amendment) Act 2005 restored product patents (TRIPS), and Schedule Y was amended the same year so global trials could run in India in step with other countries.",
     "basis": "reported", "src": "https://www.cambridge.org/core/journals/global-health-epidemiology-and-genomics/article/regulatory-developments-in-the-conduct-of-clinical-trials-in-india/60F6133EFB9029C1E99340970A876D47"},
    {"y": 2013, "iso": "IND", "label": "Supreme Court halts new approvals",
     "note": "Acting on a 2012 public-interest petition about trial deaths and consent, the Supreme Court in 2013 required every new trial to pass expert committees first. Approvals stalled; the chart shows India's trial starts halving by 2015.",
     "basis": "reported", "src": "https://www.cambridge.org/core/journals/global-health-epidemiology-and-genomics/article/regulatory-developments-in-the-conduct-of-clinical-trials-in-india/60F6133EFB9029C1E99340970A876D47"},
    {"y": 2019, "iso": "IND", "label": "New Drugs and Clinical Trials Rules",
     "note": "Notified in March 2019: fixed review clocks (30 days for drugs discovered in India) and waivers of local trials for drugs approved in named countries.",
     "basis": "sourced", "src": "https://ijme.in/articles/new-drugs-and-clinical-trials-rules-2019-the-market-trumps-ethics-and-participant-rights/?galley=html"},
    {"y": 2015, "iso": "CHN", "label": "China's drug-review reform",
     "note": "China cleared its review backlog from 2015, joined the ICH in 2017 and began accepting foreign trial data, after which trial starts rose steeply.",
     "basis": "reported", "src": ""},
]

CAVEATS = [
    "Trials are counted, not patients or money. A heart trial can enrol 20,000 people and a cancer trial 40, so counts favour fields with many small trials (cancer especially).",
    "A trial is counted under every condition it lists, and once for each country where it has a site.",
    "Conditions are matched by ClinicalTrials.gov's own synonym search on the query shown for each row, so the boundary between, say, 'stroke' and 'heart disease' trials is approximate.",
    "Only interventional studies testing a drug or a biologic, started 2015–2024, are counted. Surgery, devices, diet and behaviour trials are left out, which is why injuries are not shown.",
    "ClinicalTrials.gov is US-run. Trials registered only with India's CTRI or China's registry are missed, so India and China are under-counted; the count is still a fair guide to trials run to international standards.",
    "DALYs are WHO estimates with ranges (shown in tooltips). One DALY is one year of healthy life lost.",
]


def _load() -> dict | None:
    if not DATA.exists():
        return None
    return json.loads(DATA.read_text())


def payload() -> dict | None:
    d = _load()
    if d is None:
        return None
    tot = d["totals"]
    world_mdaly = tot["WLD"]["dalys"] / 1e6
    ref = tot["WLD"]["trials"] / world_mdaly              # trials per million DALYs, all conditions
    causes = []
    for c in d["causes"]:
        dw = c["dalys"]["WLD"]["v"] / 1e6
        tw = c["trials"]["WLD"]
        row = {**c, "per_mdaly": tw / dw if dw else None, "vs_ref": (tw / dw) / ref if dw else None, "share": {}}
        for iso in d["countries"]:
            di = (c["dalys"].get(iso) or {}).get("v") or 0
            ti = c["trials"].get(iso) or 0
            row["share"][iso] = {"dalys": di / c["dalys"]["WLD"]["v"] if c["dalys"]["WLD"]["v"] else None,
                                 "trials": ti / tw if tw else None}
        causes.append(row)
    countries = {}
    for iso, name in d["countries"].items():
        t = tot[iso]
        countries[iso] = {"name": name, "dalys": t["dalys"], "pop": t["pop"], "trials": t["trials"],
                          "share_dalys": t["dalys"] / tot["WLD"]["dalys"], "share_pop": t["pop"] / tot["WLD"]["pop"],
                          "share_trials": t["trials"] / tot["WLD"]["trials"]}
    trend = []
    for r in d["trend"]:
        trend.append({**r, "share": {iso: (r[iso] / r["WLD"]) if r["WLD"] else None for iso in d["countries"]}})
    return {
        "built": d["built"], "who": d["who"], "ctg": d["ctg"],
        "world": {"dalys": tot["WLD"]["dalys"], "pop": tot["WLD"]["pop"], "trials": tot["WLD"]["trials"], "per_mdaly": ref},
        "countries": countries, "causes": causes, "trend": trend,
        "groups": GROUPS, "events": EVENTS, "caveats": CAVEATS,
    }
