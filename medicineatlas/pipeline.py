"""Sub-Dashboard 11: winners vs failures in big-pharma pipelines (/pipeline).

Candidates and trial footprints: data/pipeline/pipeline.json (scripts/fetch_pipeline.py, ClinicalTrials.gov + openFDA).
Company totals and gross margin: data/pharmafin/pharmafin.json (SEC XBRL, see pharmafin.py).
This module adds FY2025 product revenue from each company's full-year results release (sourced), the product ↔
candidate-code mapping, product origin (in-house / acquired / partnered; reported) and the cost multipliers.
"""
from __future__ import annotations

import json
from pathlib import Path

from . import pharmafin

DATA = Path(__file__).resolve().parents[1] / "data" / "pipeline" / "pipeline.json"

RELEASES = {
    "merck": "https://www.merck.com/wp-content/uploads/sites/124/2026/02/4Q25-Merck-Earnings-Announcement.pdf",
    "pfizer": "https://s206.q4cdn.com/795948973/files/doc_financials/2025/q4/Q4-2025-PFE-Earnings-Release.pdf",
    "abbvie": "https://news.abbvie.com/2026-02-04-AbbVie-Reports-Full-Year-and-Fourth-Quarter-2025-Financial-Results",
    "lilly": "https://investor.lilly.com/news-releases/news-release-details/lilly-reports-fourth-quarter-2025-financial-results-and-provides",
}

# FY2025 revenue, US$ millions, from the release above. codes = candidate codes in pipeline.json (code or alias).
# origin: in-house | acquired | partnered | licensed — how the company got the molecule (company histories; 'reported').
PRODUCTS = {
    "merck": [
        ("Keytruda", "pembrolizumab", 31680, ["MK-3475"], "acquired", "Discovered at Organon; came with Schering-Plough (2009); Merck ran the development"),
        ("Gardasil / Gardasil 9", "HPV vaccine", 5233, ["V-501", "V-503"], "in-house", "VLP technology licensed in; Merck developed"),
        ("Januvia / Janumet", "sitagliptin", 2544, ["MK-431"], "in-house", ""),
        ("Bridion", "sugammadex", 1841, ["MK-8616"], "acquired", "Organon, via Schering-Plough"),
        ("Lynparza (alliance profit share)", "olaparib", 1450, ["MK-7339"], "partnered", "AstraZeneca molecule; revenue is Merck's profit share"),
        ("Winrevair", "sotatercept", 1443, ["MK-7962"], "acquired", "Acceleron (2021)"),
        ("Lenvima (alliance profit share)", "lenvatinib", 1053, ["MK-7902"], "partnered", "Eisai molecule; revenue is Merck's profit share"),
        ("Prevymis", "letermovir", 978, ["MK-8228"], "licensed", "AiCuris"),
        ("Vaxneuvance", "15-valent pneumococcal", 825, ["V-114"], "in-house", ""),
        ("Capvaxive", "21-valent pneumococcal", 759, ["V-116"], "in-house", ""),
        ("Welireg", "belzutifan", 716, ["MK-6482"], "acquired", "Peloton Therapeutics (2019)"),
        ("RotaTeq", "rotavirus vaccine", 673, ["V-260"], "in-house", ""),
        ("Lagevrio", "molnupiravir", 380, ["MK-4482"], "licensed", "Ridgeback / Emory"),
    ],
    "pfizer": [
        ("Eliquis (alliance + direct)", "apixaban", 7961, [], "partnered", "Bristol Myers Squibb molecule"),
        ("Prevnar family", "pneumococcal vaccines", 6494, [], "acquired", "Wyeth (2009)"),
        ("Vyndaqel family", "tafamidis", 6380, [], "acquired", "FoldRx (2010)"),
        ("Comirnaty", "COVID-19 vaccine", 4367, [], "partnered", "BioNTech"),
        ("Ibrance", "palbociclib", 4122, ["PD-332991"], "in-house", "Parke-Davis / Warner-Lambert lineage"),
        ("Paxlovid", "nirmatrelvir", 2362, ["PF-7321332"], "in-house", ""),
        ("Xtandi", "enzalutamide", 2194, [], "acquired", "Medivation (2016), Astellas alliance"),
        ("Padcev", "enfortumab vedotin", 1940, [], "acquired", "Seagen (2023)"),
        ("Nurtec ODT / Vydura", "rimegepant", 1424, ["PF-7899801"], "acquired", "Biohaven (2022)"),
        ("Xeljanz", "tofacitinib", 1087, ["CP-690550"], "in-house", ""),
        ("Abrysvo", "RSV vaccine", 1033, ["PF-6928316"], "in-house", ""),
        ("Lorbrena", "lorlatinib", 1023, ["PF-6463922"], "in-house", ""),
        ("Inlyta", "axitinib", 923, [], "in-house", "Agouron code (AG-013736), not matched by the PF/CP/PD filter"),
        ("Adcetris", "brentuximab vedotin", 907, [], "acquired", "Seagen (2023)"),
        ("Braftovi / Mektovi", "encorafenib / binimetinib", 716, ["PF-7263896", "PF-6811462"], "acquired", "Array BioPharma (2019)"),
        ("Bosulif", "bosutinib", 611, ["PF-5208763"], "acquired", "Wyeth (2009)"),
        ("Tukysa", "tucatinib", 463, ["PF-7265792"], "acquired", "Seagen (2023)"),
        ("Elrexfio", "elranatamab", 304, ["PF-6863135"], "in-house", ""),
        ("Cibinqo", "abrocitinib", 284, ["PF-4965842"], "in-house", ""),
        ("Talzenna", "talazoparib", 182, [], "acquired", "Medivation (2016)"),
        ("Tivdak", "tisotumab vedotin", 147, ["PF-8046057"], "acquired", "Seagen (2023), Genmab partnership"),
    ],
    "abbvie": [
        ("Skyrizi", "risankizumab", 17562, ["ABBV-66"], "licensed", "Boehringer Ingelheim (2016)"),
        ("Rinvoq", "upadacitinib", 8304, ["ABT-494"], "in-house", ""),
        ("Humira", "adalimumab", 4540, [], "acquired", "Knoll / BASF via Abbott (2001)"),
        ("Botox (therapeutic + cosmetic)", "onabotulinumtoxinA", 6371, [], "acquired", "Allergan (2020)"),
        ("Vraylar", "cariprazine", 3621, [], "acquired", "Allergan (2020), Gedeon Richter molecule"),
        ("Imbruvica", "ibrutinib", 2869, [], "acquired", "Pharmacyclics (2015)"),
        ("Venclexta", "venetoclax", 2792, ["ABT-199"], "in-house", "co-developed with Genentech"),
        ("Mavyret", "glecaprevir / pibrentasvir", 1317, ["ABT-493", "ABT-530"], "in-house", "glecaprevir from the Enanta collaboration"),
        ("Ubrelvy", "ubrogepant", 1271, [], "acquired", "Allergan (2020)"),
        ("Qulipta", "atogepant", 1036, [], "acquired", "Allergan (2020)"),
        ("Linzess / Constella", "linaclotide", 907, [], "acquired", "Allergan (2020), Ironwood molecule"),
        ("Elahere", "mirvetuximab soravtansine", 690, [], "acquired", "ImmunoGen (2024)"),
        ("Vyalev", "foscarbidopa / foslevodopa", 482, ["ABBV-951"], "in-house", ""),
        ("Epkinly", "epcoritamab", 271, [], "partnered", "Genmab"),
    ],
    "lilly": [
        ("Mounjaro", "tirzepatide", 22965, ["LY-3298176"], "in-house", ""),
        ("Zepbound", "tirzepatide", 13542, ["LY-3298176"], "in-house", ""),
        ("Verzenio", "abemaciclib", 5723, ["LY-2835219"], "in-house", ""),
    ],
}

# Ratios from Sertkaya et al. 2024 (overall row): expected cost incl. failures $515.8M, of which clinical ≈ 60%;
# expected capitalized cost $879.3M (≈ 1.7× expected cost).
MULTIPLIERS = [
    {"id": "clinical", "x": 1.0, "label": "Clinical trials only", "why": "What the trial footprint shows: patients × per-patient cost by phase."},
    {"id": "full", "x": 1.7, "label": "+ preclinical, FDA review, Phase IV", "why": "In Sertkaya et al. 2024, clinical work is about 60% of the expected development cost, so the full cost is ≈1.7× the clinical cost."},
    {"id": "capital", "x": 2.8, "label": "+ cost of capital", "why": "Capitalising at the study's cost of capital raises the expected cost from $516M to $879M (×1.7); 1.7 × 1.7 ≈ 2.8."},
]

SOURCES = {
    "ctgov": "https://clinicaltrials.gov/data-api/api",
    "openfda": "https://open.fda.gov/apis/drug/drugsfda/",
    "sertkaya": "https://doi.org/10.1001/jamanetworkopen.2024.15445",
}

CAVEATS = [
    "Only candidates carrying the company's own research code (PF-, CP-, PD-, UK-, WAY-, MK-, V###, SCH-, ABT-, ABBV-, LY) are listed. Molecules bought late in development usually keep their original code (SGN-, BMS-, AG-…), so they are missing from the failure side and appear only as products.",
    "'Discontinued' is inferred: no trial running and none started in the last three years, and no FDA approval found. Some were licensed out, approved only outside the US, or renamed.",
    "Molecules that failed before reaching people (most of them) cost money but leave no trial record, so the visible failure cost is a floor.",
    "Costs are ballpark: enrollment × the average per-patient cost for the phase across all therapeutic areas (oncology and haematology cost more per patient, vaccines less). Trials listing several codes count toward each.",
    "Gross profit uses the company's FY2025 gross margin excluding amortization (SEC filings). Alliance revenues (Lynparza, Lenvima) are already profit shares, so their gross profit is understated.",
]


def payload() -> dict | None:
    if not DATA.exists():
        return None
    d = json.loads(DATA.read_text())
    fin = pharmafin.payload() or {"companies": []}
    margins = {}
    for c in fin["companies"]:
        r = c["years"].get("2025", {})
        if "rev" in r and "cogs" in r:
            cogs_ex = r["cogs"]["v"] - (r.get("amort", {}).get("v", 0) if c["amort_in_cogs"] else 0)
            margins[c["id"]] = {"margin": 1 - cogs_ex / r["rev"]["v"], "rev": r["rev"]["v"], "name": c["name"]}
    companies = []
    for cid, c in d["companies"].items():
        companies.append({
            "id": cid, "name": margins.get(cid, {}).get("name", cid), "sponsor": c["sponsor"], "studies": c["studies"],
            "candidates": c["candidates"], "release": RELEASES.get(cid),
            "rev2025": margins.get(cid, {}).get("rev"), "margin2025": margins.get(cid, {}).get("margin"),
            "products": [{"name": n, "inn": inn, "rev": rev / 1000, "codes": codes, "origin": origin, "note": note}
                         for n, inn, rev, codes, origin, note in PRODUCTS.get(cid, [])],
        })
    return {"built": d["built"], "per_patient_2018": d["per_patient_2018"], "cpi": d["cpi_2018_to_2025"],
            "companies": companies, "multipliers": MULTIPLIERS, "sources": SOURCES, "caveats": CAVEATS}
