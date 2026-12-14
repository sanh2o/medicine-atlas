"""Playback: how a medicine's price is set in India (NPPA and DPCO 2013), with US and UK contrasts.

Follows a hypothetical essential medicine, "amlodipine 5 mg tablets", through the National List of Essential
Medicines, the ceiling-price formula, annual revisions, and what a pharmacist must do at the counter.
Brand prices in the worked example are hypothetical; rules and historical cases are real and summarised.
"""
from __future__ import annotations

from typing import Any

from .trial_playback import R as BASE

R = dict(BASE)
R.update({
    "nppa": {"label": "National Pharmaceutical Pricing Authority (DPCO 2013, ceiling prices)", "url": "https://nppa.gov.in/"},
    "pmbjp": {"label": "Pradhan Mantri Bhartiya Janaushadhi Pariyojana", "url": "https://janaushadhi.gov.in/"},
    "tariff": {"label": "NHS Drug Tariff", "url": "https://www.nhsbsa.nhs.uk/pharmacies-gp-practices-and-appliance-contractors/drug-tariff"},
    "cms": {"label": "Medicare drug price negotiation (CMS)", "url": "https://www.cms.gov/inflation-reduction-act-and-medicare/medicare-drug-price-negotiation"},
})


def _r(*keys: str) -> list[dict[str, str]]:
    return [R[k] for k in keys]


# Worked example for the ceiling-price scene (hypothetical brands, prices to retailer per 10 tablets, INR)
CEILING = {
    "formulation": "Amlodipine 5 mg tablet (hypothetical market)",
    "unit": "₹ per 10 tablets",
    "brands": [
        {"n": "Brand A", "ptr": 14.0, "share": 24.0}, {"n": "Brand B", "ptr": 22.5, "share": 10.0},
        {"n": "Brand C", "ptr": 9.8, "share": 20.0}, {"n": "Brand D", "ptr": 31.0, "share": 5.0},
        {"n": "Brand E", "ptr": 18.2, "share": 9.0}, {"n": "Brand F", "ptr": 12.4, "share": 12.0},
        {"n": "Brand G", "ptr": 26.0, "share": 3.0}, {"n": "Brand H", "ptr": 7.9, "share": 6.0},
        {"n": "Brand I", "ptr": 40.0, "share": 0.6}, {"n": "Brand J", "ptr": 5.5, "share": 0.4},
    ],
    "threshold_share": 1.0,
    "retailer_margin": 0.16,
    "wpi_2022": 10.76,
}

ACTS = [
    {"id": "which", "num": "I", "title": "Which medicines are controlled"},
    {"id": "formula", "num": "II", "title": "The ceiling-price formula"},
    {"id": "change", "num": "III", "title": "How prices change"},
    {"id": "counter", "num": "IV", "title": "At the counter, and elsewhere"},
]

# fmt: off
STEPS: list[dict[str, Any]] = [
    {
        "id": "law", "act": "which", "scene": "lanes",
        "title": "The legal frame: NPPA and the Drug Price Control Order",
        "who": ["Department of Pharmaceuticals", "NPPA"],
        "what": "India controls medicine prices under the Drugs (Prices Control) Order 2013 (DPCO), issued under the Essential Commodities Act 1955. The National Pharmaceutical Pricing Authority (NPPA, set up in 1997) fixes and enforces the prices. DPCO 2013 moved India from cost-based pricing (what it costs to make) to market-based pricing (what the market already charges).",
        "why": "In India most people pay for medicines out of pocket, so retail prices directly decide who can afford treatment.",
        "lanes": {"title": "Three ways countries set what patients pay", "cols": [
            {"k": "India", "boxes": [{"t": "Price ceilings", "s": "on essential medicines (DPCO 2013)", "on": True}, {"t": "10% yearly cap", "s": "on all other medicines"}, {"t": "Mostly out-of-pocket", "s": "patients pay the MRP"}]},
            {"k": "United Kingdom", "boxes": [{"t": "Reimbursement prices", "s": "NHS Drug Tariff for generics", "on": True}, {"t": "Value assessment", "s": "NICE for new medicines"}, {"t": "Fixed charge", "s": "per prescription item in England"}]},
            {"k": "United States", "boxes": [{"t": "Mostly free pricing", "s": "list prices set by companies", "on": True}, {"t": "Insurer negotiation", "s": "via pharmacy benefit managers"}, {"t": "Medicare negotiation", "s": "first prices from 2026"}]},
        ]},
        "rules": _r("nppa", "tariff", "cms"),
        "question": {"q": "What was the main change from DPCO 1995 to DPCO 2013?", "a": "The basis moved from cost-based pricing (manufacturing cost plus allowed margins) to market-based pricing (an average of existing market prices), and the list of controlled medicines was tied to the National List of Essential Medicines."},
    },
    {
        "id": "nlem", "act": "which", "scene": "list", "focus": ["nlem", "strength"],
        "title": "Essential medicines become 'scheduled formulations'",
        "who": ["Ministry of Health expert committee", "NPPA"],
        "what": "The National List of Essential Medicines (NLEM 2022 lists 384 medicines) is incorporated into the First Schedule of DPCO. A price ceiling applies to each listed medicine in the listed strength and dosage form, the 'scheduled formulation'. A different strength, or a combination with another drug, is not automatically covered.",
        "why": "Linking control to the essential list targets the medicines most people need, but it also creates loopholes: companies can shift sales to unlisted strengths or combinations.",
        "list": {"title": "What a scheduled formulation is defined by", "items": [
            ["nlem", "The medicine is on the National List of Essential Medicines"], ["strength", "The listed strength and dosage form (e.g. 5 mg tablet)"],
            ["combo", "Fixed-dose combinations: not covered unless listed as such"], ["other", "Other strengths: priced separately as a 'new drug' if they contain a scheduled medicine"],
            ["nonsched", "Everything else: 'non-scheduled', with a 10% yearly increase cap"]]},
        "rules": _r("nppa"),
        "question": {"q": "A company stops making the listed 5 mg tablet and launches a 7.5 mg tablet. Is the new tablet uncontrolled?", "a": "No. DPCO treats a new strength or combination containing a scheduled medicine as a 'new drug' whose retail price NPPA fixes on application, to close that loophole."},
    },
    {
        "id": "data", "act": "formula", "scene": "ceiling", "ceiling": "market",
        "title": "Collect the market's existing prices",
        "who": ["NPPA", "Market data provider"],
        "what": "For each scheduled formulation, NPPA looks at the price to retailer (PTR) of every brand and generic version, using a pharmaceutical market database (it has used Pharmatrac data). Only versions with at least 1% of the formulation's total market turnover count. In the worked example, ten brands of amlodipine 5 mg sell at prices that differ fourfold.",
        "why": "Using existing market prices avoids the old disputes over manufacturing costs, but it builds today's market structure, including expensive brands, into the ceiling.",
        "rules": _r("nppa"),
        "question": {"q": "Why might a 1% market-share cut-off matter?", "a": "It excludes tiny brands with extreme prices (very high or very low) that would distort a simple average, so the ceiling reflects products people actually buy."},
    },
    {
        "id": "ceiling", "act": "formula", "scene": "ceiling", "ceiling": "compute",
        "title": "Compute the ceiling price",
        "who": ["NPPA"],
        "what": "The ceiling price is the simple average of the PTRs of all versions with at least 1% market share, plus 16% as the retailer's margin. All makers must then sell at or below the ceiling (plus applicable GST) as the maximum retail price (MRP). In the example, the eight qualifying brands average ₹17.73 per 10 tablets, so the ceiling is ₹20.56. Four brands are above it and must cut their MRP: B, D, G, and Brand I, which was too small to count in the average but must still comply.",
        "why": "A simple average (not weighted by sales) gives every qualifying brand an equal say, so a few expensive brands pull the ceiling up. Brands already below the ceiling cannot raise their price to it beyond the yearly allowance.",
        "numbers": [
            {"label": "Simple average PTR (8 brands ≥ 1% share)", "value": "₹17.73", "status": "derived", "source": "Hypothetical market in the chart"},
            {"label": "Ceiling price = average × 1.16", "value": "₹20.56 per 10 tablets", "status": "derived", "source": "DPCO 2013 formula"},
        ],
        "rules": _r("nppa"),
        "question": {"q": "Using a simple average instead of a sales-weighted one: does it raise or lower the ceiling in this example, and why?", "a": "It raises it: the biggest-selling brands (A, C, F) are cheaper than average, while expensive brands with small shares (D, G) count equally in a simple average. Weighted by market share, the average PTR here would be about ₹15.17 instead of ₹17.73."},
    },
    {
        "id": "notify", "act": "formula", "scene": "ceiling", "ceiling": "comply",
        "title": "Notify, comply, enforce",
        "who": ["NPPA", "Manufacturers", "State drug controllers"],
        "what": "NPPA publishes the ceiling in the Gazette. Manufacturers above it must revise their MRP within a fixed period and issue revised price lists to dealers and retailers. Prices must be printed on the pack, and a price list must be displayed in the pharmacy. NPPA recovers any amount overcharged from the company, with interest.",
        "why": "A ceiling only helps if the pack in the patient's hand carries the lower price. Enforcement depends on market monitoring and on complaints, including from pharmacists and patients.",
        "rules": _r("nppa"),
        "question": {"q": "A pharmacy has old stock printed with an MRP above the new ceiling. May it sell at the old MRP?", "a": "No. Once the ceiling applies, the medicine may not be sold above it, whatever the printed price; the manufacturer is responsible for revising prices and supporting the change through the supply chain."},
    },
    {
        "id": "wpi", "act": "change", "scene": "bars",
        "title": "Annual revision by the wholesale price index",
        "who": ["NPPA", "Manufacturers"],
        "what": "Ceiling prices of scheduled formulations are revised every 1 April by the change in the Wholesale Price Index (WPI) of the previous calendar year. Companies may raise prices by that amount, but are not obliged to. For non-scheduled medicines, companies may raise the MRP by at most 10% in any 12 months.",
        "why": "Indexation keeps controlled medicines viable to make when costs rise; without it, makers withdraw products and shortages follow. High inflation years produce visible jumps.",
        "bars": {"title": "Allowed increase on 1 April for scheduled formulations", "unit": "%", "items": [
            {"label": "2022 (WPI change in 2021)", "value": 10.76, "status": "sourced", "note": "NPPA notification, March 2022"},
            {"label": "2023 (WPI change in 2022)", "value": 12.12, "status": "sourced", "note": "NPPA notification, March 2023"},
            {"label": "Non-scheduled medicines, any 12 months (cap)", "value": 10, "status": "sourced", "note": "DPCO 2013: maximum 10% MRP increase in 12 months"}],
            "max": 14, "footer": "Ceiling prices are maxima: companies may sell below them."},
        "rules": _r("nppa"),
        "question": {"q": "Why can an uncontrolled (non-scheduled) medicine's price still rise faster over five years than a controlled one?", "a": "A 10% yearly cap compounds to about 61% over five years, while scheduled prices follow WPI changes, which are usually lower than 10% a year."},
    },
    {
        "id": "para19", "act": "change", "scene": "bars",
        "title": "Extraordinary powers: stents, implants and cancer drugs",
        "who": ["NPPA", "Government of India"],
        "what": "Paragraph 19 of DPCO lets the government fix prices of any drug in extraordinary circumstances in the public interest. It has been used for coronary stents (February 2017), knee implants (August 2017), and in 2019 to cap trade margins at 30% on 42 non-scheduled cancer medicines, cutting the MRP of hundreds of brands.",
        "why": "Ceiling prices on the essential list do not reach devices or new medicines; extraordinary powers address cases where margins, not manufacturing costs, made the price.",
        "bars": {"title": "Coronary stent ceiling prices fixed in February 2017", "unit": "₹", "items": [
            {"label": "Drug-eluting stent (ceiling)", "value": 29600, "status": "sourced", "note": "NPPA, 13 February 2017 (excluding taxes)"},
            {"label": "Bare-metal stent (ceiling)", "value": 7260, "status": "sourced", "note": "NPPA, 13 February 2017 (excluding taxes)"}],
            "fmt": "inr", "footer": "Before the cap, hospitals commonly charged several times these amounts for drug-eluting stents."},
        "rules": _r("nppa"),
        "question": {"q": "What is a trade margin, and why cap it instead of the price?", "a": "The difference between the price a manufacturer charges the distributor and the MRP the patient pays. Capping it removes inflated MRPs used to give retailers and hospitals large margins, without setting the manufacturer's own price."},
    },
    {
        "id": "newdrug", "act": "change", "scene": "list", "focus": ["new", "patent"],
        "title": "New drugs and patented medicines",
        "who": ["NPPA", "Manufacturers"],
        "what": "A 'new drug' under DPCO, meaning a scheduled medicine in a new strength, form or combination, needs a retail price fixed by NPPA before launch. Truly new patented medicines are mostly outside price control; DPCO exempts some products, such as patented drugs developed through indigenous R&D, for five years. Government access to expensive patented medicines relies more on procurement, patient-assistance programmes and, rarely, compulsory licences.",
        "why": "Price control in India mostly covers old, off-patent essential medicines; the most expensive new treatments sit largely outside it.",
        "list": {"title": "Who sets the price", "items": [
            ["sched", "Scheduled formulation: NPPA ceiling price"], ["new", "'New drug' (new strength or combination of a scheduled medicine): NPPA fixes the retail price"],
            ["nonsched", "Non-scheduled medicine: company sets it, maximum 10% rise a year"], ["patent", "New patented medicine: company sets it; some exemptions for Indian R&D"],
            ["janaushadhi", "Jan Aushadhi (PMBJP) generic: set by the government scheme"]]},
        "rules": _r("nppa", "pmbjp"),
        "question": {"q": "Why might a company launch a new combination product instead of selling the two single drugs?", "a": "Combinations and new strengths may fall outside the existing ceilings, and branded combinations can command higher prices; this is one reason India has banned many irrational fixed-dose combinations."},
    },
    {
        "id": "counter", "act": "counter", "scene": "list", "focus": ["mrp", "display", "app"],
        "title": "What the pharmacist must do at the counter",
        "who": ["Retail pharmacists", "Patients"],
        "what": "The MRP printed on the pack includes taxes, and selling above it is an offence. Pharmacies must display price lists. Patients and pharmacists can check ceiling prices on NPPA's Pharma Sahi Daam app and complain about overcharging to NPPA or the state drug controller. Pharmacists may sell below MRP, which is how discount pharmacies compete.",
        "why": "For most Indian patients, the pharmacist is the point where price control either reaches them or does not.",
        "list": {"title": "Counter checklist", "items": [
            ["mrp", "Never sell above the printed MRP (or the ceiling, if lower)"], ["display", "Display the price list for scheduled medicines"],
            ["app", "Check ceilings on NPPA's Pharma Sahi Daam app"], ["generic", "Offer a cheaper equivalent where allowed (e.g. Jan Aushadhi)"],
            ["complain", "Report overcharging or shortages to NPPA or the state drug controller"]]},
        "rules": _r("nppa", "pmbjp"),
        "question": {"q": "A patient's antihypertensive costs ₹95 a strip from one brand and ₹22 from another with the same molecule and strength. What can the pharmacist do?", "a": "Explain that both contain the same medicine, check whether the prescription allows substitution, and offer the cheaper equivalent or a Jan Aushadhi product where permitted. Price differences between brands of a molecule are common in India."},
    },
    {
        "id": "janaushadhi", "act": "counter", "scene": "lanes",
        "title": "Jan Aushadhi stores and generic supply",
        "who": ["Pharmaceuticals & Medical Devices Bureau of India", "Store owners", "Pharmacists"],
        "what": "Under the Pradhan Mantri Bhartiya Janaushadhi Pariyojana, the government buys unbranded generics by tender, tests every batch at accredited laboratories, and sells them through dedicated Jan Aushadhi stores at prices often far below branded equivalents. Stores must have a registered pharmacist.",
        "why": "Price ceilings limit the highest prices; Jan Aushadhi competes from below. Batch testing is meant to answer the common worry that cheaper means lower quality.",
        "lanes": {"title": "Two routes to cheaper medicines in India", "cols": [
            {"k": "Price control (NPPA)", "boxes": [{"t": "Caps the highest price", "s": "for essential medicines", "on": True}, {"t": "Brands remain", "s": "price differences below the cap persist"}]},
            {"k": "Jan Aushadhi (PMBJP)", "boxes": [{"t": "Government-procured generics", "s": "tendered, batch-tested", "on": True}, {"t": "Own stores", "s": "registered pharmacist required"}]},
        ]},
        "link": {"label": "Drug Atlas: India prices are being collected for 50 essential medicines", "href": "/drugs"},
        "rules": _r("pmbjp", "nppa"),
        "question": {"q": "What evidence would reassure a patient that a Jan Aushadhi product works as well as a brand?", "a": "That it contains the same medicine at the same strength, is made under GMP by a licensed manufacturer, and passed batch testing; for drugs where it matters, bioequivalence data. Price alone says nothing about quality either way."},
    },
    {
        "id": "compare", "act": "counter", "scene": "lanes",
        "title": "Compare: how the UK and the US decide price",
        "who": ["NHS England, NICE", "US Medicare (CMS), insurers"],
        "what": "The UK sets reimbursement prices for generics through the Drug Tariff, which follows market prices, and decides whether new medicines are worth their price through NICE. The US has largely free pricing; insurers and pharmacy benefit managers negotiate discounts, and since the Inflation Reduction Act of 2022 Medicare negotiates prices for a small number of high-spend drugs, the first of which took effect in January 2026.",
        "why": "The same molecule can cost very different amounts in each country not because it is made differently, but because of who negotiates, on whose behalf, and with what power.",
        "lanes": {"title": "Who holds the bargaining power", "cols": [
            {"k": "India", "boxes": [{"t": "Regulator caps the price", "s": "patients mostly pay directly", "on": True}]},
            {"k": "United Kingdom", "boxes": [{"t": "Single payer negotiates", "s": "NHS buys for the whole country", "on": True}]},
            {"k": "United States", "boxes": [{"t": "Many payers negotiate", "s": "insurers, PBMs, and now Medicare", "on": True}]},
        ]},
        "link": {"label": "US vs UK prices per unit for 50 essential medicines", "href": "/drugs"},
        "rules": _r("tariff", "nice", "cms"),
        "question": {"q": "Why can an old generic be cheaper in India than in the UK, while a new patented cancer drug may cost Indian patients more of their income?", "a": "Generic competition among many Indian makers drives old drug prices very low, but patented drugs have no competitor; without an insurer or single payer negotiating, the patient faces the company's price against a much lower income."},
    },
]
# fmt: on

META = {
    "slug": "india-pricing",
    "title": "How a medicine's price is set in India",
    "kicker": "PLAYBACK · PRICE CONTROL",
    "h2": "Who decides what a strip of tablets costs at an Indian pharmacy, and how.",
    "lead": "Follow amlodipine 5 mg tablets through India's price-control system: the essential medicines list, the ceiling-price formula worked out with real arithmetic, annual revisions, extraordinary caps, and what the pharmacist must do at the counter, with the UK and US for contrast.",
    "stats": [["Steps", "11 in 4 acts"], ["Formula", "avg PTR × 1.16"], ["NLEM 2022", "384 medicines"], ["Yearly cap", "10% (non-scheduled)"]],
}


def payload() -> dict[str, Any]:
    return {"meta": META, "acts": ACTS, "steps": STEPS, "ceiling": CEILING,
            "disclaimer": "Educational walk-through. Brand prices in the worked example are hypothetical; rules and cases are real and summarised. Check NPPA notifications for current ceiling prices. Not for pricing or legal decisions."}
