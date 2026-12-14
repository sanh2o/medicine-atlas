"""Sub-Dashboard 10: big-pharma "true R&D" from SEC filings (/pharma-rd).

Numbers come from data/pharmafin/pharmafin.json, built by scripts/fetch_pharmafin.py from SEC EDGAR XBRL
(every value carries its tag, accession number and filing date). This module adds what XBRL cannot give:
licensing upfronts known from 10-K narrative, published reference ratios, cost-programme facts and the
assumption defaults for the AI-reallocation simulator. Each carries a basis:
  sourced   — filing or peer-reviewed source linked
  reported  — company statement or press report
  editorial — MedicineAtlas assumption, adjustable on the page
"""
from __future__ import annotations

import json
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / "data" / "pharmafin" / "pharmafin.json"

# Large licensing / collaboration upfronts that a company books INSIDE its R&D line (so XBRL cannot separate them).
# Only Merck does this among the four; Pfizer, AbbVie and Lilly report such payments on their acquired-IPR&D line.
UPFRONTS_IN_RD = [
    {"company": "merck", "year": 2023, "usd": 5.5e9, "what": "Daiichi Sankyo ADC collaboration (three DXd ADCs), upfront charge",
     "basis": "reported", "src": "https://www.merck.com/news/merck-announces-fourth-quarter-and-full-year-2023-financial-results/"},
]

ASSUMPTIONS = {
    "phase4_share": {"default": 12.9, "min": 0, "max": 30, "unit": "% of in-house R&D",
                     "label": "Phase IV / post-marketing share",
                     "why": "PhRMA's member survey puts post-marketing (Phase IV) studies at 12.9% of members' R&D in 2021 (11.1% in 2001). Some of it is genuine safety science; much of it supports marketing.",
                     "basis": "sourced", "src": "https://cdn.aglty.io/phrma/global/blog/import/pdfs/PhRMA_membership-survey_2022_final.pdf"},
    "lineext_share": {"default": 0, "min": 0, "max": 30, "unit": "% of in-house R&D",
                      "label": "Line extensions and new formulations",
                      "why": "Spend on reformulations, new doses and delivery devices for drugs already sold. Not disclosed by any of the four companies; critics argue it is large, companies say it improves care. Set your own view.",
                      "basis": "editorial", "src": ""},
    "ai_sga": {"default": 8, "min": 0, "max": 30, "unit": "% of SG&A excluding advertising",
               "label": "AI automation of selling and admin work",
               "why": "McKinsey estimates generative AI is worth $60–110B a year to pharma and medical products, $18–30B of it in commercial functions. A company with about 4% of a market of roughly $1.6–2.3 trillion would capture about $0.7–1.2B, roughly 5–10% of a big company's non-advertising SG&A. The default of 8% sits in that range (editorial).",
               "basis": "editorial", "src": "https://www.mckinsey.com/industries/life-sciences/our-insights/early-adoption-of-generative-ai-in-commercial-life-sciences"},
    "ai_cogs": {"default": 3, "min": 0, "max": 15, "unit": "% of cost of sales excluding amortization",
                "label": "AI automation in manufacturing, quality and supply",
                "why": "Batch-record review, deviation write-ups, quality documentation and planning. Plants, materials and inspection stay physical, so the share is small (editorial).",
                "basis": "editorial", "src": ""},
}

PIVOTAL_TRIAL = {"usd": 19.0e6, "label": "median cost of one pivotal trial",
                 "note": "Median of 138 pivotal trials behind 59 new drugs approved by FDA in 2015–2016 (IQR $12.2M–$33.1M). A full Phase III programme usually needs two or more trials plus everything around them.",
                 "basis": "sourced", "src": "https://doi.org/10.1001/jamainternmed.2018.3931"}

# Where freed money goes — editorial scenarios (percent of freed money)
DESTINATIONS = [
    {"id": "rd", "label": "In-house R&D"},
    {"id": "price", "label": "Lower prices / access"},
    {"id": "holders", "label": "Dividends and buybacks"},
    {"id": "legal", "label": "Lawyers: patents, litigation, lobbying"},
    {"id": "margin", "label": "Margin / debt paydown"},
]
SCENARIOS = [
    {"id": "recent", "label": "Like recent programmes", "mix": {"rd": 20, "price": 0, "holders": 45, "legal": 5, "margin": 30},
     "why": "Pfizer's $9.7B savings target put about $0.5B a year back into R&D; dividends kept rising and debt from Seagen was paid down. Merck says its savings are 'fully reinvested' in launches (mostly commercial) and the pipeline, while buybacks rose to $5.1B in 2025. Editorial reading of those statements and of the filings."},
    {"id": "pipeline", "label": "Pipeline first", "mix": {"rd": 70, "price": 5, "holders": 15, "legal": 5, "margin": 5},
     "why": "Savings go to in-house discovery and trials, as companies say when announcing cuts."},
    {"id": "access", "label": "Access first", "mix": {"rd": 30, "price": 50, "holders": 10, "legal": 0, "margin": 10},
     "why": "Half of the savings lowers prices. Closest to what payers and governments ask for."},
    {"id": "lawyers", "label": "Lawyers' feast", "mix": {"rd": 10, "price": 0, "holders": 40, "legal": 40, "margin": 10},
     "why": "AI makes patent drafting and litigation cheaper per filing, so more of both get bought: more continuation patents, longer thickets, more Paragraph IV fights."},
]

PROGRAMMES = [
    {"company": "pfizer", "title": "Pfizer: cost realignment, target raised to $9.7B through 2029",
     "text": "$4.5B realignment by end-2025, $1.2B more mostly in selling, informational and admin work, $1.7B more including an R&D revamp, then a further $2.5B. About $0.5B of savings is going back into R&D; the company says $2.2B had been reinvested in internal R&D projects by Q1 2025.",
     "basis": "reported", "src": "https://www.fiercepharma.com/pharma/pfizer-unveils-additional-25b-planned-cost-savings-through-2029"},
    {"company": "merck", "title": "Merck: restructuring before Keytruda's 2028 patent cliff",
     "text": "Announced July 2025: about $3B in one-off restructuring costs and about $1.7B in annual savings by end-2027 (reports differ on which figure is which). It cuts administrative, sales and R&D roles, and the savings are to be 'fully reinvested' in new launches and the pipeline.",
     "basis": "reported", "src": "https://www.pharmexec.com/view/merck-reduce-costs-3-billion-2027-reinvest-savings-growth-areas"},
]

LAWYERS = [
    {"title": "What the filings show", "text": "Only Pfizer tags litigation charges separately in XBRL: $1.06B in 2025, up from $0.23B in 2022. Legal department and outside-counsel costs sit inside SG&A at all four companies and are not disclosed.", "basis": "sourced", "src": ""},
    {"title": "Humira: the thicket model", "text": "I-MAK counts 247 US patent applications on Humira, 89% filed after its 2002 approval. US biosimilars arrived in 2023, against 2018 in Europe.", "basis": "reported",
     "src": "https://www.i-mak.org/wp-content/uploads/2021/09/i-mak.humira.report.3.final-REVISED-2021-09-22.pdf"},
    {"title": "Keytruda: the next one", "text": "I-MAK's 2021 count was 129 applications and 53 granted patents; later I-MAK data used by ICIJ counts 180 applications and 78 granted. Merck's subcutaneous Keytruda is the classic life-cycle move.", "basis": "reported",
     "src": "https://www.icij.org/investigations/cancer-calculus/keytruda-evergreening-patents-merck/"},
    {"title": "Why AI cuts both ways", "text": "AI makes contract review, regulatory writing and discovery cheaper, which is a genuine saving. It also makes drafting continuation patents and litigation briefs cheaper per unit, so a company can buy more of them for the same budget. Whether freed money goes to labs or to lawyers is a governance choice, not a technology one.", "basis": "editorial", "src": ""},
]

SOURCES_NOTE = (
    "Financials: SEC EDGAR XBRL company facts (10-K, latest filing wins, so values are as restated). Window 2019–2025, "
    "because spin-offs (Pfizer's Upjohn, Merck's Organon) were restated only back to about 2019. Cash items (dividends, buybacks, "
    "acquisitions) come from the cash-flow statement; the rest from the income statement. 'Buying R&D' mixes P&L charges "
    "(acquired IPR&D, licensing upfronts) with acquisition cash, which also pays for products already on the market."
)


def load() -> dict | None:
    if not DATA.exists():
        return None
    return json.loads(DATA.read_text())


def payload() -> dict | None:
    d = load()
    if d is None:
        return None
    comps = []
    for c in d["companies"]:
        years = {}
        for y, row in c["years"].items():
            years[y] = {k: {**v, "v": v["v"] / 1e9} for k, v in row.items()}  # $B
            up = sum(u["usd"] for u in UPFRONTS_IN_RD if u["company"] == c["id"] and str(u["year"]) == y)
            years[y]["upfront_in_rd"] = {"v": up / 1e9, "basis": "reported" if up else "derived",
                                         "formula": "licensing upfronts booked inside the R&D line (10-K narrative)" if up else "none identified"}
        comps.append({k: c[k] for k in ("id", "name", "ticker", "cik", "amort_in_cogs", "iprd_in_rd", "note")} | {"years": years})
    return {
        "built": d["built"], "source": d["source"], "years": d["years"], "companies": comps,
        "upfronts": UPFRONTS_IN_RD, "assumptions": ASSUMPTIONS, "pivotal_trial": PIVOTAL_TRIAL,
        "destinations": DESTINATIONS, "scenarios": SCENARIOS, "programmes": PROGRAMMES, "lawyers": LAWYERS,
        "sources_note": SOURCES_NOTE,
    }
