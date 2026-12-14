"""Sub-Dashboard 20: medicine quality and shortages (/quality).

Sourced data: data/quality/quality.json, built by scripts/fetch_quality.py from openFDA
  shortages   FDA Drug Shortages list (one record per package)
  recalls     FDA Enforcement Reports, drug recalls (one record per recalled product)
This module classifies and aggregates them, and adds hand-checked Indian context:
  India's own drug testing (answers to Parliament) and the poisoned-syrup timeline.
Classification is editorial (regular expressions below) and labelled so on the page.
"""
from __future__ import annotations

import collections
import datetime as dt
import json
import re
from functools import lru_cache
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / "data" / "quality" / "quality.json"
DRUGATLAS = Path(__file__).resolve().parents[1] / "data" / "drugatlas" / "drugatlas.json"

# Recall reasons, first match wins (order matters)
REASONS = [
    ("impurity", "Impurities (incl. nitrosamines)", r"nitros|ndma|ndea|nmba|impurit|degradant|benzene|diethylene|ethylene glycol"),
    ("sterile", "Not sterile or contaminated", r"steril|microb|contamin|bacteri|fung|mold|mould|yeast|pseudomonas|endotoxin|burkholderia"),
    ("cgmp", "Manufacturing practice (cGMP)", r"cgmp|good manufacturing|gmp deviation|manufacturing practice|processing control|process control"),
    ("dissolution", "Failed dissolution", r"dissolution"),
    ("strength", "Wrong strength", r"subpotent|super.?potent|potency|assay"),
    ("particles", "Particles or foreign matter", r"particulate|foreign|glass|metal|fiber|fibre|visible particles"),
    ("process", "Stability, tablet or pack defects", r"stability|tablet|capsule|discolor|crystal|defective|container|delivery system|leak|uniformity|spec"),
    ("label", "Labelling or mix-ups", r"label|carton|package insert|wrong drug|mix.?up|incorrect|sequence"),
    ("unapproved", "Unapproved or undeclared", r"unapproved|undeclared|without an approved|new drug|marketed without"),
]
REASON_LABEL = {k: lab for k, lab, _ in REASONS} | {"other": "Other"}

# Indian-owned groups (US subsidiaries included) and firms based in India. Name matching, editorial.
INDIAN = re.compile(
    r"sun pharma|caraco|ohm lab|ranbaxy|dr\.? ?reddy|aurobindo|auromedics|eugia|lupin|novel laboratories|zydus|cadila|nesher|"
    r"cipla|invagen|glenmark|granules|alembic|torrent|accord healthcare|intas|macleods|unichem|ipca|ajanta|strides|jubilant|"
    r"camber|hetero|ascend laboratories|alkem|heritage pharma|avet pharma|emcure|wockhardt|morton grove|natco|biocon|piramal|"
    r"gland pharma|marksans|time.?cap lab|msn lab|novadoz|micro labs|graviti|shilpa|indoco|aarti|solara|divi'?s|lifestar|"
    r"mankind|umedica|rubicon", re.I)
GROUPS = [("sun", r"sun pharma|caraco|ohm lab|ranbaxy"), ("drreddy", r"dr\.? ?reddy"), ("aurobindo", r"aurobindo|auromedics|eugia"),
          ("lupin", r"lupin|novel laboratories"), ("zydus", r"zydus|cadila|nesher"), ("cipla", r"cipla|invagen"),
          ("glenmark", r"glenmark"), ("intas", r"accord healthcare|intas"), ("torrent", r"torrent"), ("wockhardt", r"wockhardt|morton grove")]
GROUP_NAMES = {"sun": "Sun Pharma (incl. Ranbaxy, Ohm, Caraco)", "drreddy": "Dr. Reddy's", "aurobindo": "Aurobindo (incl. AuroMedics, Eugia)",
               "lupin": "Lupin", "zydus": "Zydus (Cadila)", "cipla": "Cipla (incl. InvaGen)", "glenmark": "Glenmark",
               "intas": "Intas (Accord)", "torrent": "Torrent", "wockhardt": "Wockhardt"}
# Compounding pharmacies, repackagers, distributors and shops: not manufacturers of approved generics
NOT_MAKER = re.compile(r"pharmacy|compound|admixture|503b|infusion|apothecary|drug store|\brx\b|homeopath|king bio|aidapak|attix|"
                       r"repack|herbal|family dollar|cardinal health|mckesson|medline|walgreens|kroger|cvs|walmart|rite aid|"
                       r"\bremedies\b|wellness|medical-surgical|sterile compounding|outsourcing", re.I)

US_GENERIC_SHARE = {"value": 0.47, "label": "Indian firms' share of US generic prescriptions",
                    "basis": "sourced", "src": "https://www.iqvia.com/da/insights/the-iqvia-institute/reports-and-publications/reports/us-india-medicine-partnership",
                    "note": "IQVIA Institute, 'The US–India Medicine Partnership' (2025): share of US generic prescriptions dispensed that were made by Indian companies."}

# India's own testing: answers given to Parliament by the Ministry of Health
INDIA_TESTING = [
    {"fy": "2021-22", "tested": 88844, "nsq": 2545, "spurious": 379, "prosecutions": 592,
     "src": "https://eparlib.nic.in/bitstream/123456789/2974003/1/AU41.pdf", "where": "Lok Sabha unstarred Q41, 2 Feb 2024"},
    {"fy": "2022-23", "tested": 96713, "nsq": 3053, "spurious": 424, "prosecutions": 663,
     "src": "https://eparlib.nic.in/bitstream/123456789/2974003/1/AU41.pdf", "where": "Lok Sabha unstarred Q41, 2 Feb 2024",
     "note": "A Rajya Sabha answer of Dec 2023 gave 89,729 samples for 2022-23 excluding Rajasthan."},
    {"fy": "2023-24", "tested": 106150, "nsq": 2988, "spurious": 282, "prosecutions": 604,
     "src": "https://rsdebate.nic.in/bitstream/123456789/752644/1/PQ_266_17122024_U2491_p259_p261.pdf", "where": "Rajya Sabha unstarred Q2491, 17 Dec 2024"},
]
INDIA_TESTING_NOTE = ("Samples are drawn by central and state drug inspectors and tested in government labs. 'Not of standard quality' (NSQ) means "
                      "the medicine failed a test such as strength, dissolution or purity; 'spurious' means a fake or an adulterated product. "
                      "CDSCO's monthly NSQ list (cdscoonline.gov.in) does not answer from the server, so the live list needs a browser job pack.")

IJME = "https://ijme.in/articles/deg-deaths-why-is-india-unable-to-stop-them/?galley=html"
SYRUPS = [
    {"y": 1972, "where": "Madras (Chennai)", "deaths": "15 children", "what": "First recorded diethylene glycol (DEG) poisoning from a medicine in India.", "basis": "reported", "src": IJME},
    {"y": 1986, "where": "Bombay (Mumbai)", "deaths": "14 patients", "what": "Hospital glycerine contaminated with DEG.", "basis": "reported", "src": IJME},
    {"y": 1988, "where": "Bihar", "deaths": "11 people", "what": "DEG-contaminated medicine.", "basis": "reported", "src": IJME},
    {"y": 1998, "where": "Gurgaon (Haryana) and Delhi", "deaths": "33 children", "what": "Paracetamol syrup made with DEG instead of glycerine or propylene glycol.", "basis": "reported", "src": IJME},
    {"y": 2020, "where": "Jammu (Ramnagar), J&K", "deaths": "12 children", "what": "'Coldbest-PC' cough syrup from Digital Vision, Himachal Pradesh.", "basis": "reported", "src": IJME},
    {"y": 2022, "where": "The Gambia; Uzbekistan", "deaths": "about 70 children; 18 or more", "what": "Exported syrups (Maiden Pharmaceuticals; Marion Biotech). WHO issued global alerts; counts differ between reports.", "basis": "reported", "src": IJME},
    {"y": 2025, "where": "Chhindwara and nearby, Madhya Pradesh", "deaths": "at least 20–24 children (reports differ)",
     "what": "'Coldrif' from Sresan Pharmaceutical contained 48.6% DEG against a 0.1% limit. WHO Medical Product Alert N°5/2025 (13 Oct 2025) also named Respifresh TR and ReLife. Licence revoked, owner arrested.",
     "basis": "sourced", "src": "https://www.who.int/news/item/13-10-2025-medical-product-alert-n-5-2025--substandard-(contaminated)-oral-liquid-medicines"},
]
SYRUP_NOTE = ("Diethylene glycol (DEG) is an industrial solvent that is cheaper than the pharmaceutical-grade glycerine and propylene glycol it gets "
              "swapped for; a few teaspoons can shut a child's kidneys down. Each episode above came from a solvent batch the maker did not test. "
              "The 2025 deaths came from syrup sold within India.")

# Drug Atlas molecule id -> name fragments to look for
ALIASES = {"co_amoxiclav": ["clavulan"], "tenofovir_df": ["tenofovir disoproxil"], "artemether_lumefantrine": ["artemether"],
           "insulin_glargine": ["insulin glargine"], "valproate": ["valpro", "divalproex"], "hydrochlorothiazide": ["hydrochlorothiazide"],
           "aciclovir": ["acyclovir", "aciclovir"], "salbutamol": ["albuterol", "salbutamol"], "paracetamol": ["acetaminophen", "paracetamol"],
           "levothyroxine": ["levothyroxine"], "prednisolone": ["prednisolone"]}


def _reason(text: str) -> str:
    t = (text or "").lower()
    for key, _, pat in REASONS:
        if re.search(pat, t):
            return key
    return "other"


def _firm_kind(firm: str, country: str) -> str:
    if INDIAN.search(firm or "") or country == "India":
        return "india"
    if NOT_MAKER.search(firm or ""):
        return "notmaker"
    return "other"


def _group(firm: str) -> str | None:
    for gid, pat in GROUPS:
        if re.search(pat, firm or "", re.I):
            return gid
    return None


def _date(s: str | None) -> dt.date | None:
    if not s:
        return None
    try:
        if "/" in s:
            mo, da, yr = s.split("/")
            return dt.date(int(yr), int(mo), int(da))
        return dt.date(int(s[:4]), int(s[4:6]), int(s[6:8]))
    except ValueError:
        return None


def _molecules() -> list[dict]:
    if not DRUGATLAS.exists():
        return []
    da = json.loads(DRUGATLAS.read_text())
    mols = da.get("molecules") or da.get("drugs") or []
    out = []
    for m in mols:
        mid = m.get("id")
        name = m.get("inn") or m.get("name") or mid or ""
        out.append({"id": mid, "name": name, "keys": ALIASES.get(mid, [name.lower().replace("_", " ")])})
    return out


@lru_cache(maxsize=1)
def _build(mtime: float) -> dict:
    d = json.loads(DATA.read_text())
    today = dt.date.fromisoformat(d["built"])

    # ---------------- shortages
    cur = [s for s in d["shortages"] if s["status"] == "Current"]
    by_name: dict[str, dict] = {}
    for s in cur:
        e = by_name.setdefault(s["name"], {"name": s["name"], "form": s["form"], "packages": 0, "unavailable": 0, "limited": 0,
                                           "cats": collections.Counter(), "firms": set(), "first": None, "reasons": collections.Counter()})
        e["packages"] += 1
        a = (s["avail"] or "").lower()
        e["unavailable"] += a.startswith("unavailable")
        e["limited"] += a.startswith("limited")
        e["cats"].update(s["cat"])
        if s["firm"]:
            e["firms"].add(s["firm"])
        p = _date(s["posted"])
        if p and (e["first"] is None or p < e["first"]):
            e["first"] = p
        if s["reason"]:
            e["reasons"][s["reason"]] += 1
    shortages = []
    for e in by_name.values():
        shortages.append({"name": e["name"], "form": e["form"], "packages": e["packages"], "unavailable": e["unavailable"],
                          "limited": e["limited"], "cats": [c for c, _ in e["cats"].most_common(3)], "firms": len(e["firms"]),
                          "first": e["first"].isoformat() if e["first"] else None,
                          "years": round((today - e["first"]).days / 365.25, 1) if e["first"] else None,
                          "reason": e["reasons"].most_common(1)[0][0] if e["reasons"] else ""})
    shortages.sort(key=lambda r: -(r["years"] or 0))
    forms = collections.Counter(s["form"] for s in cur)
    inj_share = sum(v for k, v in forms.items() if "inject" in (k or "").lower()) / len(cur) if cur else 0
    cats = collections.Counter(c for s in cur for c in s["cat"])

    # ---------------- recalls
    rec = d["recalls"]
    years = sorted({r["date"][:4] for r in rec if r["date"] and r["date"][:4] >= "2012"})
    kinds = collections.Counter()
    per_year = {y: collections.Counter() for y in years}
    reasons_by_kind = {k: collections.Counter() for k in ("india", "other", "notmaker")}
    cls_by_kind = {k: collections.Counter() for k in ("india", "other", "notmaker")}
    groups = collections.Counter()
    events: dict[str, dict] = {}
    for r in rec:
        y = (r["date"] or "")[:4]
        if y < "2012":
            continue
        k = _firm_kind(r["firm"], r["country"])
        rs = _reason(r["reason"])
        kinds[k] += 1
        per_year[y][k] += 1
        reasons_by_kind[k][rs] += 1
        cls_by_kind[k][r["cls"]] += 1
        if k == "india":
            g = _group(r["firm"])
            groups[g or "_other"] += 1
            ev = events.setdefault(r["event"], {"event": r["event"], "firm": r["firm"], "date": r["date"], "products": 0,
                                                "cls": r["cls"], "reason": r["reason"][:220], "rk": rs, "example": r["product"][:140]})
            ev["products"] += 1
            if r["cls"] == "Class I":
                ev["cls"] = "Class I"
    makers = kinds["india"] + kinds["other"]
    top_events = sorted(events.values(), key=lambda e: -e["products"])[:12]
    for e in top_events:
        dd = _date(e["date"])
        e["date"] = dd.isoformat() if dd else e["date"]

    # ---------------- Drug Atlas cross-links
    mol_links = []
    for m in _molecules():
        keys = [k.lower() for k in m["keys"] if k]
        sh = [s for s in shortages if any(k in s["name"].lower() for k in keys)]
        rc = [r for r in rec if any(k in (r["product"] or "").lower() for k in keys) and (r["date"] or "")[:4] >= "2012"]
        if sh or rc:
            mol_links.append({"id": m["id"], "name": m["name"], "shortages": [s["name"] for s in sh],
                              "recalls": len(rc), "recalls_india": sum(1 for r in rc if _firm_kind(r["firm"], r["country"]) == "india"),
                              "last_recall": max((r["date"] for r in rc), default=None)})
    mol_links.sort(key=lambda m: (-len(m["shortages"]), -m["recalls"]))

    return {
        "built": d["built"], "sources": d["sources"],
        "shortages": {"medicines": shortages, "packages": len(cur), "forms": forms.most_common(8), "injectable_share": inj_share,
                      "categories": cats.most_common(12),
                      "statuses": collections.Counter(s["status"] for s in d["shortages"]).most_common()},
        "recalls": {
            "years": years, "per_year": [{"y": y, **per_year[y]} for y in years],
            "kinds": dict(kinds), "maker_total": makers, "india_share_of_makers": kinds["india"] / makers if makers else None,
            "reasons": {k: [{"id": rid, "label": REASON_LABEL[rid], "n": n} for rid, n in v.most_common()] for k, v in reasons_by_kind.items()},
            "classes": {k: dict(v) for k, v in cls_by_kind.items()},
            "groups": [{"id": g, "name": GROUP_NAMES.get(g, "Other Indian firms"), "n": n} for g, n in groups.most_common()],
            "top_events": top_events,
        },
        "us_generic_share": US_GENERIC_SHARE,
        "india_testing": INDIA_TESTING, "india_testing_note": INDIA_TESTING_NOTE,
        "syrups": SYRUPS, "syrup_note": SYRUP_NOTE,
        "molecules": mol_links,
        "method": {
            "reasons": [{"id": k, "label": lab, "pattern": pat} for k, lab, pat in REASONS],
            "india": "Indian-owned groups and their US subsidiaries, matched by name (Sun, Dr. Reddy's, Aurobindo, Lupin, Zydus, Cipla, Glenmark, Intas/Accord, Torrent, "
                     "Wockhardt, Alkem/Ascend, Hetero/Camber, Macleods, Jubilant and others), plus any recalling firm with an address in India.",
            "notmaker": "Compounding pharmacies, outsourcing facilities, repackagers, distributors, shops and homeopathic makers, matched by name. "
                        "They make up a large part of all US drug recalls but do not make approved generics, so they are left out of the 'share of manufacturer recalls'.",
            "unit": "One record per recalled product (a recall event can cover many products and lots).",
        },
    }


def payload() -> dict | None:
    if not DATA.exists():
        return None
    return _build(DATA.stat().st_mtime)
