"""Playback: how a generic medicine gets approved (US, EU, India).

Follows a hypothetical generic, "metoral 50 mg tablets" of an off-patent reference product, from the patent
landscape to post-approval quality problems. Educational: the product and its study numbers are hypothetical;
rules and historical cases are real and summarised.
"""
from __future__ import annotations

from typing import Any

from .trial_playback import R as BASE

ECFR = "https://www.ecfr.gov/current/title-21/chapter-I/subchapter-D/"
R = dict(BASE)
R.update({
    "cfr320": {"label": "21 CFR 320 (bioavailability and bioequivalence)", "url": ECFR + "part-320"},
    "cfr314": {"label": "21 CFR 314 (ANDA, Orange Book)", "url": ECFR + "part-314"},
    "ob": {"label": "FDA Orange Book", "url": "https://www.accessdata.fda.gov/scripts/cder/ob/index.cfm"},
    "ema_be": {"label": "EMA bioequivalence guideline", "url": "https://www.ema.europa.eu/en/investigation-bioequivalence-scientific-guideline"},
    "ema_generic": {"label": "EMA generic and hybrid medicines", "url": "https://www.ema.europa.eu/en/human-regulatory-overview/marketing-authorisation/generic-hybrid-medicines"},
    "ipindia": {"label": "Indian Patent Office", "url": "https://ipindia.gov.in/"},
    "who_sf": {"label": "WHO substandard and falsified medical products", "url": "https://www.who.int/teams/regulation-prequalification/incidents-and-SF"},
})


def _r(*keys: str) -> list[dict[str, str]]:
    return [R[k] for k in keys]


ACTS = [
    {"id": "legal", "num": "I", "title": "Is it legal to copy yet?"},
    {"id": "make", "num": "II", "title": "Making the copy"},
    {"id": "be", "num": "III", "title": "Proving it behaves the same"},
    {"id": "file", "num": "IV", "title": "Filing and inspection"},
    {"id": "market", "num": "V", "title": "On the shelf"},
]

# fmt: off
STEPS: list[dict[str, Any]] = [
    {
        "id": "patents", "act": "legal", "scene": "timeline",
        "title": "Map the patents and exclusivities",
        "who": ["Generic company's patent team", "Regulatory affairs"],
        "what": "Before any lab work, the company maps what still blocks a copy: patents on the molecule, its salts and crystal forms, formulations and uses, plus regulatory exclusivities that run regardless of patents. In the US a new chemical entity gets 5 years of exclusivity during which no generic application can be filed (4 with a patent challenge). In the EU the reference product gets 8 years of data protection, 2 more of market protection and possibly 1 more for a new indication ('8+2+1').",
        "why": "Launching while a valid patent is in force means damages and recalls; waiting too long hands the market to faster competitors. The timeline decides when development must start, often 3 to 5 years before expiry.",
        "timeline": {"title": "What blocks a copy, by years after the reference product's approval (typical)", "start": 0, "end": 22,
            "spans": [
                {"label": "US new chemical entity exclusivity", "from": 0, "to": 5, "status": "sourced", "note": "No generic application can be filed in this period (4 years if it challenges a patent)."},
                {"label": "EU data protection (8) + market protection (2)", "from": 0, "to": 10, "status": "sourced", "note": "Generic dossier can be filed after 8 years and the generic launched after 10 (11 with a new indication)."},
                {"label": "Compound patent (example)", "from": 0, "to": 13, "status": "hypothetical", "note": "20 years from filing; filed about 7 years before approval in this example. Extensions can add up to 5 years (US PTE, EU SPC)."},
                {"label": "Later formulation patent (example)", "from": 6, "to": 19, "status": "hypothetical", "note": "Secondary patents can be challenged or designed around."},
            ],
            "footer": "Patent dates are illustrative; exclusivity periods are the statutory ones."},
        "case": {"name": "Novartis v Union of India (Glivec)", "year": 2013, "text": "India's Supreme Court upheld the refusal of a patent on the beta-crystalline form of imatinib under Section 3(d) of the Patents Act, which bars patents on new forms of known substances unless they show enhanced efficacy. Indian generics of imatinib stayed on the market at a small fraction of the brand price. India also grants no regulatory data exclusivity."},
        "rules": _r("ob", "ema_generic", "ipindia"),
        "question": {"q": "Why can a generic sometimes launch in India years before it can in the US or EU?", "a": "India has no data or market exclusivity periods, and Section 3(d) blocks many secondary patents, so only the core compound patent (if granted in India) usually stands in the way."},
    },
    {
        "id": "paraiv", "act": "legal", "scene": "lanes",
        "title": "Challenge the patents (or wait)",
        "who": ["Patent litigators", "Reference product's owner"],
        "what": "Under the US Hatch-Waxman Act (1984), a generic applicant certifies against each patent listed in the Orange Book. A 'Paragraph IV' certification says a patent is invalid or not infringed; if the brand sues within 45 days, FDA approval is stayed for up to 30 months while courts decide. The first company to file a Paragraph IV challenge can earn 180 days of generic exclusivity. The EU and India have no such linkage: patent disputes run in the courts separately from the regulator.",
        "why": "Patent challenges bring cheaper medicines earlier when weak patents fall; the 180-day reward pays for the litigation risk. Settlements that delay generic entry ('pay-for-delay') are scrutinised by competition authorities.",
        "lanes": {"title": "How patents and approval interact", "cols": [
            {"k": "United States", "boxes": [{"t": "Orange Book patents listed", "s": "the brand lists them with FDA"}, {"t": "Paragraph IV challenge", "s": "brand sues within 45 days", "on": True}, {"t": "30-month stay", "s": "approval waits for the court", "on": True}, {"t": "180-day exclusivity", "s": "for the first filer", "on": True}]},
            {"k": "European Union", "boxes": [{"t": "No patent linkage", "s": "regulator ignores patents"}, {"t": "Data / market protection", "s": "8 + 2 (+1) years", "on": True}, {"t": "Patent disputes", "s": "national courts, injunctions"}]},
            {"k": "India", "boxes": [{"t": "No patent linkage", "s": "CDSCO does not check patents"}, {"t": "No data exclusivity", "s": "trial data not protected"}, {"t": "Section 3(d), compulsory licences", "s": "e.g. sorafenib, 2012", "on": True}]},
        ]},
        "case": {"name": "Natco's compulsory licence for sorafenib", "year": 2012, "text": "India's Controller of Patents granted Natco the country's first compulsory licence for Bayer's kidney and liver cancer drug sorafenib, finding it was not available at a reasonably affordable price. Natco paid Bayer a royalty and sold the drug at about 3% of the brand price."},
        "rules": _r("cfr314", "ipindia"),
        "question": {"q": "What does the 30-month stay protect, and who does it protect?", "a": "It protects the brand: FDA cannot approve the generic for up to 30 months while the patent case is decided, unless the court rules for the generic earlier."},
    },
    {
        "id": "formulate", "act": "make", "scene": "list", "focus": ["api", "excipients", "form", "dissolution"],
        "title": "Reverse-engineer the reference product",
        "who": ["Formulation scientists", "Analytical chemists"],
        "what": "The company buys the reference product and analyses it: the active ingredient's form (salt, polymorph, particle size), the excipients (from the label and analysis), tablet hardness, coating, and above all how fast it dissolves in several pH media. It then designs its own formulation, which may use different excipients but must contain the same active ingredient, strength, dosage form and route (pharmaceutical equivalence).",
        "why": "A generic is not required to be identical, only equivalent in what reaches the blood. Different excipients are allowed, which is why tablet colour, shape and allergens can differ between brands, something pharmacists need to check for patients with intolerances (lactose, dyes, gluten).",
        "list": {"title": "What must match, and what may differ", "items": [
            ["api", "Same active ingredient and strength: must match"], ["form", "Same dosage form and route: must match"],
            ["dissolution", "Dissolution profile similar in several pH media: must be shown"], ["excipients", "Excipients (fillers, binders, dyes): may differ"],
            ["shape", "Shape, colour, score line: may differ (trade dress)"], ["release", "Release mechanism for modified-release: same release behaviour must be shown"],
            ["salt", "Salt or ester form: may differ in the EU if shown not to change safety or efficacy"]]},
        "link": {"label": "Compare inactive ingredients across US labels on the Drug Atlas", "href": "/drug/metformin"},
        "rules": _r("ema_generic", "cfr320"),
        "question": {"q": "A patient with lactose intolerance is switched to a different generic. What should the pharmacist check?", "a": "The excipient list of the new product (label or leaflet): lactose content can differ between generics of the same medicine, even though both are bioequivalent."},
    },
    {
        "id": "api", "act": "make", "scene": "lanes",
        "title": "Source the active ingredient and validate manufacturing",
        "who": ["API supplier", "Quality assurance", "Manufacturing"],
        "what": "The active pharmaceutical ingredient (API) is bought or made, often in India or China, with its own dossier: in the US a Drug Master File, in the EU an Active Substance Master File or a European Pharmacopoeia certificate of suitability. The company scales up the process, validates it on several batches and starts stability studies (accelerated and long-term) to set a shelf life.",
        "why": "Most generic quality failures start here: impurities in the API, a changed synthesis route, or a process that works on a small scale but not in production.",
        "lanes": {"title": "Where quality is checked before the patient", "cols": [
            {"k": "Active ingredient", "boxes": [{"t": "Drug Master File / ASMF", "s": "route of synthesis, impurities", "on": True}, {"t": "Supplier audit", "s": "by the generic company"}]},
            {"k": "Finished product", "boxes": [{"t": "Process validation", "s": "several commercial-scale batches", "on": True}, {"t": "Stability studies", "s": "accelerated + long-term", "on": True}]},
            {"k": "Release", "boxes": [{"t": "Batch testing", "s": "against the specification"}, {"t": "Qualified release", "s": "EU Qualified Person signs each batch"}]},
        ]},
        "case": {"name": "Valsartan nitrosamine recall", "year": 2018, "text": "A change in the synthesis process at a Chinese API maker introduced NDMA, a probable human carcinogen, into valsartan. Generic valsartan products were recalled across Europe, the US and elsewhere, and regulators then required all sartan, and later all, manufacturers to assess nitrosamine risks."},
        "rules": _r("ema_generic", "cfr314"),
        "question": {"q": "Why did a single API supplier's process change affect so many brands of valsartan?", "a": "Many finished-product makers bought the API from the same supplier; the impurity entered every product made from it, whatever the brand name on the box."},
    },
    {
        "id": "design", "act": "be", "scene": "lanes",
        "title": "Design the bioequivalence study",
        "who": ["Clinical pharmacologists", "Contract research organisation", "Ethics committee"],
        "what": "Instead of repeating efficacy trials, the generic proves it delivers the same drug exposure as the reference. The standard design is a randomised, two-period crossover in healthy volunteers: each person takes the test product and the reference product once, in random order, separated by a washout of at least five elimination half-lives. Regulators require at least 12 evaluable participants; studies typically enrol 24 to 40. A fed study is added when food changes absorption.",
        "why": "Each person acts as their own control, so the comparison is precise with few people. The trial still needs ethics approval, consent and registration; it is a clinical trial, run under GCP.",
        "lanes": {"title": "Two-period crossover (hypothetical study, 36 volunteers)", "cols": [
            {"k": "Sequence 1 (18 people)", "boxes": [{"t": "Period 1: Test", "s": "single 50 mg dose, blood samples over 48 h", "on": True}, {"t": "Washout", "s": "≥ 5 half-lives"}, {"t": "Period 2: Reference", "s": "same sampling schedule", "on": True}]},
            {"k": "Sequence 2 (18 people)", "boxes": [{"t": "Period 1: Reference", "s": "single 50 mg dose", "on": True}, {"t": "Washout", "s": "≥ 5 half-lives"}, {"t": "Period 2: Test", "s": "same sampling schedule", "on": True}]},
        ]},
        "rules": _r("cfr320", "ema_be", "cdsco"),
        "question": {"q": "Why randomise the order of test and reference in a crossover study?", "a": "So that period effects (being more relaxed in period 2, seasonal changes, assay drift) affect both products equally instead of biasing one."},
    },
    {
        "id": "pk", "act": "be", "scene": "pkcurve",
        "title": "Measure blood levels: Cmax and AUC",
        "who": ["Bioanalytical laboratory", "Pharmacokineticists"],
        "what": "Blood samples are taken at fixed times after each dose, and a validated assay measures the drug concentration. Two numbers summarise each curve: Cmax, the peak concentration (a proxy for rate of absorption), and AUC, the area under the concentration-time curve (extent of absorption). Tmax, the time of the peak, is reported too.",
        "why": "If the same amount of drug reaches the blood at the same rate, the clinical effect and side effects should be the same. That inference is the scientific basis of every generic approval.",
        "rules": _r("cfr320", "ema_be"),
        "question": {"q": "Which parameter, Cmax or AUC, matters more for a drug whose side effects come at peak levels?", "a": "Cmax: peak-related effects (for example dizziness after an antihypertensive dose) depend on how high and how fast the concentration rises, which AUC alone does not capture."},
    },
    {
        "id": "ci", "act": "be", "scene": "beci", "beci": "standard",
        "title": "Apply the 80–125% rule",
        "who": ["Statisticians", "Regulators"],
        "what": "For Cmax and AUC, the ratio of test to reference geometric means is estimated with a 90% confidence interval (two one-sided tests). The whole interval must lie within 80.00% to 125.00%. The limits are symmetric on the log scale (0.8 = 1/1.25).",
        "why": "The rule is about the confidence interval, not the point estimate, so a product cannot pass by luck with a noisy study. It is often misread as 'generics may contain 20% less drug': in practice FDA's review of 2,070 studies (1996 to 2007) found average differences of about 3.5% for AUC and 4.4% for Cmax.",
        "numbers": [
            {"label": "Acceptance range (90% CI, geometric mean ratio)", "value": "80.00–125.00%", "status": "sourced", "source": "FDA, EMA and CDSCO guidance"},
            {"label": "Average AUC difference in 2,070 FDA studies", "value": "3.56%", "status": "sourced", "source": "Davit et al., Ann Pharmacother 2009"},
        ],
        "rules": _r("cfr320", "ema_be"),
        "question": {"q": "Product C in the chart has a point estimate of 112% yet passes. Product B is at 97% and fails. How?", "a": "C's interval (104–121%) lies wholly inside 80–125%. B's interval is wide (78–118%) because the study was noisy or small, and its lower limit falls outside. The rule rewards precision, not just a central estimate."},
    },
    {
        "id": "special", "act": "be", "scene": "beci", "beci": "nti",
        "title": "Tighter or wider limits for special drugs",
        "who": ["Regulators", "Statisticians"],
        "what": "For narrow therapeutic index drugs, where small changes in blood level matter (for example warfarin, levothyroxine, tacrolimus, phenytoin), the EMA narrows the AUC range to 90.00–111.11%, and FDA uses tighter, reference-scaled criteria. For highly variable drugs, regulators allow the Cmax range to widen in proportion to the reference product's own variability (EMA up to 69.84–143.19%), using replicate designs. For some highly soluble, highly permeable drugs (BCS class I, and class III under ICH M9), a dissolution-based biowaiver can replace the human study.",
        "why": "One rule cannot fit all drugs: tight limits protect patients where margins are thin, and scaled limits avoid needlessly huge studies for drugs whose own brand varies widely from dose to dose.",
        "case": {"name": "Bupropion XL 300 mg", "year": 2012, "text": "After patient complaints, FDA tested a generic bupropion extended-release 300 mg tablet whose approval had been extrapolated from a study of the 150 mg strength. It was not bioequivalent at 300 mg (it released the drug faster), and FDA withdrew its equivalence rating. FDA now generally requires studies at the highest strength for such products."},
        "rules": _r("ema_be", "cfr320", "ich_m"),
        "question": {"q": "Why might a pharmacist avoid switching a stable transplant patient between tacrolimus brands without checking with the prescriber?", "a": "Tacrolimus has a narrow therapeutic index; small exposure differences can cause rejection or toxicity, so switches are usually made deliberately, with blood-level monitoring."},
    },
    {
        "id": "file", "act": "file", "scene": "lanes",
        "title": "File the abbreviated application",
        "who": ["Regulatory affairs", "Regulators"],
        "what": "The generic dossier uses the same CTD format, but Module 4 (animal studies) and most of Module 5 are replaced by references to the reference product plus the bioequivalence study. In the US this is an Abbreviated New Drug Application (ANDA); in the EU a generic application under Article 10 of Directive 2001/83/EC. In India a drug stays a 'new drug' for four years after its first Indian approval, so early generics need CDSCO permission; after that, State Licensing Authorities license manufacture, and since 2017 bioequivalence data are required for oral products of BCS class II and IV drugs.",
        "why": "Abbreviated filing is what makes generics cheap: no repeat of expensive efficacy trials. The trade-off is that quality and bioequivalence evidence carry all the weight.",
        "lanes": {"title": "Who licenses a generic", "cols": [
            {"k": "United States", "boxes": [{"t": "ANDA to FDA", "s": "Office of Generic Drugs", "on": True}, {"t": "GDUFA goal", "s": "10 months for standard ANDAs"}]},
            {"k": "European Union", "boxes": [{"t": "Article 10 application", "s": "national, decentralised or central", "on": True}, {"t": "Reference product", "s": "must have been authorised ≥ 8 years"}]},
            {"k": "India", "boxes": [{"t": "First 4 years: CDSCO", "s": "still a 'new drug'", "on": True}, {"t": "After 4 years: State licence", "s": "BE data for BCS II/IV oral drugs since 2017", "on": True}]},
        ]},
        "rules": _r("cfr314", "ema_generic", "cdsco"),
        "question": {"q": "Why does India's two-level licensing (central then state) matter for quality?", "a": "Standards and inspection capacity vary between states, so the same molecule can reach the market through licensing authorities with different rigour; this is one reason India tightened BE and GMP requirements."},
    },
    {
        "id": "gmp", "act": "file", "scene": "list", "focus": ["inspect", "data"],
        "title": "Pass a factory inspection (GMP)",
        "who": ["Inspectors (FDA, EU, CDSCO and state)", "Plant quality unit"],
        "what": "Inspectors check that the plant follows Good Manufacturing Practice: validated processes, clean and controlled facilities, trained staff, investigated deviations, and data that are complete and unaltered (data integrity). FDA inspects plants anywhere that supply the US. India notified a revised Schedule M in December 2023, aligning its GMP rules more closely with WHO standards, with later deadlines for small manufacturers.",
        "why": "Bioequivalence is shown on a few batches; GMP is what makes batch number 500 the same as the batches that were tested.",
        "list": {"title": "What a GMP inspection looks at", "items": [
            ["inspect", "Process validation and batch records"], ["data", "Data integrity: audit trails, no deleted results"], ["clean", "Cleaning validation, cross-contamination control"],
            ["deviation", "Deviations and out-of-specification results investigated"], ["supplier", "Supplier qualification for API and excipients"], ["stability", "Ongoing stability testing of marketed batches"]]},
        "case": {"name": "Contaminated cough syrups in The Gambia", "year": 2022, "text": "WHO linked the deaths of about 70 children from acute kidney injury in The Gambia to cough syrups made in India that were contaminated with diethylene glycol and ethylene glycol. The same toxic contamination as the 1937 Elixir Sulfanilamide disaster had passed untested raw-material checks. India then required testing of cough syrups before export."},
        "rules": _r("who_sf", "cdsco"),
        "question": {"q": "Why is testing each incoming batch of glycerine or propylene glycol essential for liquid medicines?", "a": "Diethylene glycol is a cheap, look-alike contaminant or substitute; without identity and purity testing of every batch it can reach the product, with fatal results."},
    },
    {
        "id": "substitution", "act": "market", "scene": "lanes",
        "title": "Approval, equivalence rating and substitution",
        "who": ["Regulators", "Pharmacists", "Prescribers"],
        "what": "FDA lists approved generics in the Orange Book with a therapeutic equivalence code; 'AB' means the product is considered substitutable, and US state laws then let pharmacists dispense it in place of the brand. In the UK, prescribing by generic (INN) name is the norm, and the pharmacist supplies any equivalent product. In India, the medical regulator has repeatedly told doctors to prescribe by generic name (most recently in 2023, when the rule was put on hold after objections), and pharmacists' substitution rights are limited.",
        "why": "Equivalence ratings are what turn an approval into savings: without substitution, patients keep receiving the brand.",
        "lanes": {"title": "From approval to the dispensing counter", "cols": [
            {"k": "United States", "boxes": [{"t": "Orange Book 'AB' code", "s": "therapeutically equivalent", "on": True}, {"t": "State substitution laws", "s": "pharmacist may switch"}]},
            {"k": "United Kingdom", "boxes": [{"t": "Generic prescribing", "s": "most prescriptions by INN", "on": True}, {"t": "Drug Tariff", "s": "sets the NHS reimbursement price"}]},
            {"k": "India", "boxes": [{"t": "Branded generics", "s": "most products carry brand names", "on": True}, {"t": "Generic-name prescribing", "s": "required in principle, contested in practice"}]},
        ]},
        "rules": _r("ob", "cdsco"),
        "question": {"q": "In India most generics are 'branded generics'. What does that mean for price competition?", "a": "Companies compete on brand promotion to doctors more than on price, so many brands of the same molecule sell at very different prices; generic-name prescribing and Jan Aushadhi stores try to change that."},
    },
    {
        "id": "price", "act": "market", "scene": "bars",
        "title": "Competition and the price fall",
        "who": ["Generic companies", "Payers", "Pharmacy purchasers"],
        "what": "Prices fall as more generic makers enter. FDA's analysis of US prices found that with one generic the average generic price was about 39% below the brand price before generic entry, with four generics about 79% below, and with six or more over 95% below.",
        "why": "Most of a generic's public-health value comes from competition, not from the first approval. Markets with only one or two suppliers are also where shortages and price spikes happen.",
        "bars": {"title": "Average generic price vs brand price before generic entry (US)", "unit": "% below brand", "items": [
            {"label": "1 generic maker", "value": 39, "status": "sourced", "note": "FDA, Generic Competition and Drug Prices (2019)"},
            {"label": "2 generic makers", "value": 54, "status": "sourced", "note": "FDA, Generic Competition and Drug Prices (2019)"},
            {"label": "4 generic makers", "value": 79, "status": "sourced", "note": "FDA, Generic Competition and Drug Prices (2019)"},
            {"label": "6 or more generic makers", "value": 95, "status": "sourced", "note": "More than 95% below; FDA (2019)"}],
            "max": 100, "footer": "Average manufacturer prices; FDA analysis of IQVIA data, 2015–2017."},
        "link": {"label": "See what US and UK pharmacies actually pay for 50 generics on the Drug Atlas", "href": "/drugs"},
        "rules": _r("ob"),
        "question": {"q": "Why can an old, cheap generic suddenly become expensive?", "a": "If makers leave until only one supplier remains, competition disappears and the remaining supplier can raise the price, as happened with several old US generics in the 2010s."},
    },
    {
        "id": "post", "act": "market", "scene": "list", "focus": ["report", "variation"],
        "title": "After approval: changes, complaints and recalls",
        "who": ["Manufacturer", "Pharmacists", "Regulators"],
        "what": "Every later change, such as a new API supplier, a new site or a bigger batch size, must be notified or approved as a variation, with data showing the product is unchanged. Pharmacovigilance applies to generics as to brands. Product complaints from pharmacists (tablets that crumble, unusual taste, loss of effect after a switch) are investigated and can trigger testing and recalls.",
        "why": "A generic is only as good as its latest batch. Pharmacists are often the first to notice that a product behaves differently.",
        "list": {"title": "After-approval safeguards", "items": [
            ["variation", "Variations: changes in site, supplier or process need data and approval"], ["report", "Quality complaints and suspected loss of effect reported by pharmacists"],
            ["pv", "Pharmacovigilance: generics report adverse reactions too"], ["testing", "Market surveillance testing by regulators"], ["recall", "Recalls, by batch or product"]]},
        "rules": _r("ema_generic", "who_sf", "cdsco"),
        "question": {"q": "A patient says their epilepsy has been worse since the pharmacy changed their generic. What should happen?", "a": "Take it seriously: check the product change and adherence, involve the prescriber, consider returning to the previous product, and report it to the pharmacovigilance system and the manufacturer, since it could be a quality or bioequivalence problem."},
    },
]
# fmt: on

META = {
    "slug": "generic-approval",
    "title": "How a generic gets approved",
    "kicker": "PLAYBACK · GENERIC MEDICINES",
    "h2": "A generic is not a copy of the brand. It is proof that the same drug reaches the blood.",
    "lead": "Follow a hypothetical generic, 'metoral 50 mg tablets', from the patent map to the pharmacy shelf: who decides when copying is legal, how bioequivalence is shown, what 80–125% really means, and how quality is kept after approval, in the US, the EU and India.",
    "stats": [["Steps", "13 in 5 acts"], ["Acceptance range", "80–125%"], ["Average AUC gap", "3.6%"], ["Regions", "US · EU · India"]],
}


def payload() -> dict[str, Any]:
    return {"meta": META, "acts": ACTS, "steps": STEPS,
            "disclaimer": "Educational walk-through. The product and study numbers are hypothetical; rules and historical cases are real and summarised. Not for clinical or regulatory decisions."}
