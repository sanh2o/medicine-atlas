"""Sub-Dashboard 08: Clinical Trial Playback.

A step-by-step walk through the life of one hypothetical molecule ("AX-101") from target choice to
post-marketing surveillance, centred on how a typical randomised pivotal trial is run. Each step says
what happens, who does it, why it matters, what went wrong historically when the step was weak or
skipped, the governing rules in the US, EU and India, and a self-check question.

Educational content: the molecule, the trial and its numbers are hypothetical and labelled so; the
historical cases and rules are real and cited. Phase durations, costs and pass rates come from
catalog.CLINICAL_PHASES (Paul et al. 2010).
"""
from __future__ import annotations

from typing import Any

from . import catalog

# ---- Reusable rule links (official sources) --------------------------------------------------
ECFR = "https://www.ecfr.gov/current/title-21/chapter-I/subchapter-"
R = {
    "cfr312": {"label": "21 CFR 312 (IND)", "url": ECFR + "D/part-312"},
    "cfr50": {"label": "21 CFR 50 (informed consent)", "url": ECFR + "A/part-50"},
    "cfr56": {"label": "21 CFR 56 (IRBs)", "url": ECFR + "A/part-56"},
    "cfr58": {"label": "21 CFR 58 (GLP)", "url": ECFR + "A/part-58"},
    "cfr314": {"label": "21 CFR 314 (NDA)", "url": ECFR + "D/part-314"},
    "ich_e": {"label": "ICH efficacy guidelines (E2A, E3, E6, E8, E9, E17)", "url": "https://www.ich.org/page/efficacy-guidelines"},
    "ich_s": {"label": "ICH safety guidelines (S5, S7A, S7B)", "url": "https://www.ich.org/page/safety-guidelines"},
    "ich_m": {"label": "ICH multidisciplinary guidelines (M3, M4 CTD)", "url": "https://www.ich.org/page/multidisciplinary-guidelines"},
    "ctr": {"label": "EU Clinical Trials Regulation 536/2014", "url": "https://eur-lex.europa.eu/eli/reg/2014/536/oj"},
    "ema_fih": {"label": "EMA first-in-human guideline (2017)", "url": "https://www.ema.europa.eu/en/strategies-identify-mitigate-risks-first-human-early-clinical-trials-investigational-medicinal-products-scientific-guideline"},
    "ema_central": {"label": "EMA centralised procedure", "url": "https://www.ema.europa.eu/en/human-regulatory-overview/marketing-authorisation"},
    "ema_pip": {"label": "EMA paediatric investigation plans", "url": "https://www.ema.europa.eu/en/human-regulatory-overview/research-development/paediatric-medicines-research-development/paediatric-investigation-plans"},
    "ema_pv": {"label": "EMA pharmacovigilance", "url": "https://www.ema.europa.eu/en/human-regulatory-overview/pharmacovigilance-overview"},
    "cdsco": {"label": "CDSCO clinical trials (NDCT Rules 2019)", "url": "https://cdsco.gov.in/opencms/opencms/en/Clinical-Trial/"},
    "ctri": {"label": "Clinical Trials Registry – India", "url": "https://ctri.nic.in/"},
    "pvpi": {"label": "Pharmacovigilance Programme of India (IPC)", "url": "https://ipc.gov.in/"},
    "nppa": {"label": "NPPA (India price control)", "url": "https://nppa.gov.in/"},
    "ctgov": {"label": "ClinicalTrials.gov", "url": "https://clinicaltrials.gov/"},
    "ictrp": {"label": "WHO trial registry platform (ICTRP)", "url": "https://www.who.int/clinical-trials-registry-platform"},
    "helsinki": {"label": "WMA Declaration of Helsinki", "url": "https://www.wma.net/policies-post/wma-declaration-of-helsinki/"},
    "belmont": {"label": "The Belmont Report (1979)", "url": "https://www.hhs.gov/ohrp/regulations-and-policy/belmont-report/index.html"},
    "spirit": {"label": "SPIRIT protocol checklist", "url": "https://www.spirit-statement.org/"},
    "consort": {"label": "CONSORT reporting guideline", "url": "https://www.consort-statement.org/"},
    "fda_guid": {"label": "FDA guidance documents", "url": "https://www.fda.gov/regulatory-information/search-fda-guidance-documents"},
    "fda_adcomm": {"label": "FDA advisory committees", "url": "https://www.fda.gov/advisory-committees"},
    "faers": {"label": "FDA Adverse Event Reporting System", "url": "https://www.fda.gov/drugs/surveillance/fdas-adverse-event-reporting-system-faers"},
    "nice": {"label": "NICE technology appraisals", "url": "https://www.nice.org.uk/about/what-we-do/our-programmes/nice-guidance/nice-technology-appraisal-guidance"},
}


def _r(*keys: str) -> list[dict[str, str]]:
    return [R[k] for k in keys]


ACTS = [
    {"id": "preclinical", "num": "I", "title": "Before any human"},
    {"id": "phase1", "num": "II", "title": "First in human (Phase 1)"},
    {"id": "phase2", "num": "III", "title": "Does it work? (Phase 2)"},
    {"id": "design", "num": "IV", "title": "Designing the pivotal trial"},
    {"id": "conduct", "num": "V", "title": "Running the trial"},
    {"id": "answer", "num": "VI", "title": "Finding the answer"},
    {"id": "review", "num": "VII", "title": "Regulatory review"},
    {"id": "after", "num": "VIII", "title": "After approval"},
]

# Hypothetical pivotal trial used by the cohort simulation and the sample-size step.
SIM = {
    "molecule": "AX-101 (hypothetical)",
    "condition": "a chronic disease where 25% of untreated patients have the primary outcome event within 12 months (hypothetical)",
    "screened": 800,
    "screen_fail": 200,
    "declined": 40,
    "per_arm": 280,
    "control_risk": 0.25,
    "treated_risk": 0.15,
    "dropout": 0.08,
    "alpha": 0.05,
    "power": 0.80,
    "seed": 98,
    "seed_note": "Reference run chosen because its event rates land within one point of the design assumptions (15% vs 25%). Over 2,000 simulated runs of this design, 82% crossed the final boundary, matching the planned 80% power.",
    "empirical_power": 0.82,
    "interim_fraction": 0.5,
    "obf_interim_z": 2.797,
    "obf_final_z": 1.977,
    "obf_source": "O'Brien & Fleming, Biometrics 1979;35:549-556 (two equally spaced looks, overall two-sided alpha 0.05)",
}

# fmt: off
STEPS: list[dict[str, Any]] = [
    # ---------------- ACT I: before any human ----------------
    {
        "id": "target", "act": "preclinical", "phase": "discovery", "scene": "pipeline",
        "title": "Choose a target and a molecule",
        "who": ["Discovery biologists", "Medicinal chemists"],
        "what": "The team picks a biological target (a receptor, enzyme or pathway) believed to drive the disease, screens thousands to millions of compounds against it, and refines the best hits into a lead with the right potency, selectivity, solubility and metabolic stability (ADME). AX-101 is the candidate that comes out of this.",
        "why": "Most drugs that fail in late trials fail because the target was wrong, not because the trial was run badly. Choosing a target with strong human evidence, such as genetic variants that mimic the drug's effect, raises the odds of eventual approval; one analysis found genetically supported mechanisms roughly twice as likely to succeed (Nelson et al., Nat Genet 2015).",
        "case": {"name": "Torcetrapib", "year": 2006, "text": "Pfizer's CETP inhibitor raised 'good' HDL cholesterol strongly, but the 15,000-patient ILLUMINATE trial was stopped because more people died in the torcetrapib arm. Off-target effects raised blood pressure and aldosterone. A plausible mechanism and a good biomarker were not enough."},
        "rules": _r("ich_m"),
        "question": {"q": "Why is a strong effect on a biomarker (such as HDL) not enough to justify a drug?", "a": "The biomarker may not lie on the causal path to the outcome patients care about, and the molecule can have effects elsewhere. Only trials measuring clinical outcomes show net benefit."},
    },
    {
        "id": "preclin", "act": "preclinical", "phase": "preclinical", "scene": "pipeline",
        "title": "Test safety in animals under Good Laboratory Practice",
        "who": ["Toxicologists", "Contract research labs", "Quality assurance"],
        "what": "Before people are dosed, the molecule is given to animals at increasing doses, usually in one rodent and one non-rodent species, to find which organs it harms and the highest dose with no adverse effect (the NOAEL). Safety pharmacology checks heart rhythm (including the hERG channel), the nervous system and breathing. Genotoxicity is tested, and reproductive toxicity studies are timed to the trial population (ICH M3(R2), S5, S7A/B).",
        "why": "These studies decide whether human testing can start at all, which doses are safe to try, and what doctors must watch for. Good Laboratory Practice makes the data auditable: who did what, with which animals, and with what raw records.",
        "case": {"name": "Thalidomide", "year": 1961, "text": "Marketed from 1957 as a sedative, including for morning sickness, thalidomide caused severe limb and organ malformations in an estimated 10,000 or more children before withdrawal in 1961. FDA reviewer Frances Kelsey had refused US approval over inadequate safety data. The scandal led to the 1962 Kefauver-Harris Amendments (proof of efficacy, informed consent) and to systematic reproductive toxicity testing. US GLP rules (1978) followed the later discovery of fabricated animal data at Industrial Bio-Test Laboratories."},
        "rules": _r("cfr58", "ich_s", "ich_m"),
        "question": {"q": "Why are animal studies done in two species rather than one?", "a": "Species differ in metabolism and target biology; a toxicity missed in one species may show in the other. Two species reduce, but do not remove, the chance of a human-specific surprise."},
    },
    {
        "id": "fihdose", "act": "preclinical", "phase": "preclinical", "scene": "dosecalc",
        "title": "Work out a safe first human dose",
        "who": ["Toxicologists", "Clinical pharmacologists"],
        "what": "The animal NOAEL is converted to a human-equivalent dose by body surface area, then divided by a safety factor (by default 10) to give the maximum recommended starting dose (FDA 2005 guidance). For molecules that act strongly on the immune system, the start dose is set from the minimal anticipated biological effect level (MABEL) instead, which is usually far lower.",
        "why": "The first dose is the moment of greatest uncertainty. Starting too high can injure healthy volunteers; starting far too low wastes cohorts. The conversion and safety factor make the choice explicit and reviewable.",
        "case": {"name": "TGN1412 and the MABEL rule", "year": 2006, "text": "The start dose of the anti-CD28 antibody TGN1412 was derived from animal no-effect levels, but the drug activated human T cells far more strongly than animal ones. The resulting cytokine storm (see the next act) is why European guidance now expects MABEL-based starting doses for high-risk molecules."},
        "rules": _r("ema_fih", "fda_guid", "ich_m"),
        "numbers": [
            {"label": "Rat NOAEL (hypothetical)", "value": "50 mg/kg", "status": "hypothetical", "source": "Illustration"},
            {"label": "Human-equivalent dose", "value": "50 ÷ 6.2 = 8.1 mg/kg", "status": "derived", "source": "FDA 2005 starting-dose guidance, rat-to-human factor 6.2"},
            {"label": "Maximum recommended starting dose", "value": "8.1 ÷ 10 = 0.81 mg/kg (about 48 mg for 60 kg)", "status": "derived", "source": "Default safety factor of 10"},
        ],
        "question": {"q": "Why is the conversion done by body surface area rather than body weight?", "a": "Many physiological rates, such as metabolic rate and clearance, scale better with surface area than with weight, so small animals tolerate higher mg/kg doses than humans."},
    },
    {
        "id": "ind", "act": "preclinical", "phase": "preclinical", "scene": "regclock", "clock": "first_dose",
        "title": "Ask the regulator for permission to test in people",
        "who": ["Sponsor regulatory affairs", "Regulator"],
        "what": "The sponsor files the animal data, manufacturing (CMC) information, the Investigator's Brochure and the first protocol. In the US this is an Investigational New Drug application: the trial may start 30 days after FDA receives it unless FDA places a clinical hold. In the EU a single application through the CTIS portal is assessed jointly by the member states and their ethics committees. In India the CDSCO grants trial permission under the New Drugs and Clinical Trials Rules 2019.",
        "why": "An independent check before the first dose catches unsafe starting doses, gaps in toxicology and poor-quality drug product. It also creates a legal record that the sponsor is responsible for the trial.",
        "case": {"name": "Elixir Sulfanilamide", "year": 1937, "text": "A liquid antibiotic made with diethylene glycol (antifreeze) as solvent killed more than 100 people in the US; no safety testing was required. The 1938 Federal Food, Drug, and Cosmetic Act made pre-market proof of safety mandatory, the foundation of today's review before human or market use."},
        "rules": _r("cfr312", "ctr", "cdsco"),
        "question": {"q": "Under a US IND, what has to happen for a trial to start before day 30?", "a": "Nothing can shorten it by default: the sponsor waits 30 days unless FDA notifies it earlier that the trial may begin. If FDA has concerns it places a clinical hold instead."},
    },
    # ---------------- ACT II: Phase 1 ----------------
    {
        "id": "sentinel", "act": "phase1", "phase": "phase1", "scene": "phase1", "p1": "sentinel",
        "title": "Phase 1: dose a sentinel pair first",
        "who": ["Phase 1 unit", "Principal investigator", "Healthy volunteers"],
        "what": "Phase 1 usually enrols small cohorts of healthy volunteers (patients, for cancer drugs). A typical cohort is 8 people: 6 on drug and 2 on placebo. Only two of them, one on drug and one on placebo, are dosed first; the rest wait until their safety has been observed for long enough, often 24 to 48 hours.",
        "why": "If the drug causes a severe reaction, sentinel dosing limits it to one person instead of a whole cohort, and the unit is prepared for emergencies before dosing.",
        "case": {"name": "TGN1412, Northwick Park", "year": 2006, "text": "Six healthy men received TGN1412 about 10 minutes apart, before any reaction could appear. All six developed a life-threatening cytokine storm and multi-organ failure within hours. The inquiry and the 2007 (revised 2017) EMA first-in-human guideline made staggered sentinel dosing and MABEL starting doses the norm for high-risk molecules."},
        "rules": _r("ema_fih", "cfr312", "cdsco"),
        "question": {"q": "Why does a Phase 1 cohort include placebo even though it is not testing efficacy?", "a": "To tell drug effects from background events: headaches, lab changes or ECG findings happen in healthy people too, and a blinded placebo comparison keeps reporting honest."},
    },
    {
        "id": "sadmad", "act": "phase1", "phase": "phase1", "scene": "phase1", "p1": "escalate",
        "title": "Escalate doses: single, then multiple ascending",
        "who": ["Phase 1 unit", "Safety review committee", "Pharmacokineticists"],
        "what": "Each new cohort gets a higher dose only after a committee reviews the previous cohort's safety and blood levels (pharmacokinetics). Single ascending dose (SAD) cohorts are followed by multiple ascending dose (MAD) cohorts, then studies of food effects and drug interactions. The output is a tolerated dose range, the half-life and how the drug is cleared.",
        "why": "Phase 1 defines the doses Phase 2 may use and shows how the body handles the drug. Exposure that rises faster than the dose, or accumulates with repeat dosing, must be found here.",
        "case": {"name": "BIA 10-2474, Rennes", "year": 2016, "text": "In a French multiple-ascending-dose study of a FAAH inhibitor, one volunteer died and several others had serious neurological injury at the highest dose cohort. Investigations criticised dosing the next participants after the first fell ill and the size of the dose jumps. EMA revised its first-in-human guideline in 2017 in response."},
        "rules": _r("ema_fih", "ich_e"),
        "question": {"q": "What should happen if one participant in a cohort has a serious unexpected reaction?", "a": "Dosing pauses for everyone until the event is assessed; it is reported to the regulator and ethics committee, and escalation continues only if a safety review allows it."},
    },
    # ---------------- ACT III: Phase 2 ----------------
    {
        "id": "poc", "act": "phase2", "phase": "phase2", "scene": "pipeline",
        "title": "Phase 2: proof of concept and dose-finding",
        "who": ["Clinical development team", "Investigators", "Patients"],
        "what": "Now the drug is given to patients, typically 100 to 300 of them, randomised to placebo or one of several doses. The trial looks for signs that the drug works (often on a biomarker or a shorter-term endpoint) and for the dose-response relationship (ICH E4).",
        "why": "Phase 2 is where most molecules fail: in Paul et al. only about a third of projects passed it. It is the cheapest point to learn that a drug does not work, and the dose chosen here is the dose the pivotal trial will test.",
        "rules": _r("ich_e"),
        "question": {"q": "Why test several doses in Phase 2 instead of just the highest tolerated one?", "a": "Benefit often plateaus while harm keeps rising with dose. Testing several doses finds the lowest dose with near-maximal effect; many drugs approved at too high a dose later had their doses reduced."},
    },
    {
        "id": "eop2", "act": "phase2", "phase": "phase2", "scene": "protocol", "focus": ["endpoints", "samplesize", "population", "paediatric"],
        "title": "End-of-Phase-2 meeting and scientific advice",
        "who": ["Sponsor", "FDA / EMA / CDSCO reviewers"],
        "what": "Before spending most of the budget, the sponsor asks regulators whether the planned pivotal trial would support approval: the population, the primary endpoint, the comparator, the sample size and the safety database. In the US this is the End-of-Phase-2 meeting, and a Special Protocol Assessment can be requested. The EMA gives scientific advice. Children's development plans are also agreed: in the EU a Paediatric Investigation Plan, in the US an initial Pediatric Study Plan due within 60 days of the End-of-Phase-2 meeting.",
        "why": "A pivotal trial with the wrong endpoint or comparator can be scientifically clean yet unapprovable. Agreeing the design in advance is the cheapest way to avoid a multi-year, nine-figure mistake.",
        "rules": _r("fda_guid", "ema_pip", "cdsco"),
        "question": {"q": "The EU and the US both require paediatric plans. When does each expect it?", "a": "EU: a Paediatric Investigation Plan normally by completion of adult pharmacokinetic studies (end of Phase 1). US: an initial Pediatric Study Plan within 60 days of the End-of-Phase-2 meeting."},
    },
    # ---------------- ACT IV: designing the pivotal trial ----------------
    {
        "id": "protocol", "act": "design", "phase": "phase3", "scene": "protocol", "focus": ["objectives", "population", "endpoints", "estimand"],
        "title": "Write the protocol: question, population, endpoint",
        "who": ["Clinical scientists", "Statisticians", "Patient representatives"],
        "what": "The protocol fixes the question in advance: who is eligible, what the treatment and comparator are, what the primary endpoint is, how and when it is measured, and how events such as stopping treatment are handled (the estimand, ICH E9(R1)). The SPIRIT checklist lists what a protocol must contain. For AX-101 the primary endpoint is the proportion of patients with a disease event within 12 months.",
        "why": "Everything later, from sample size to the label, depends on the endpoint. An endpoint that does not reflect how patients feel, function or survive can lead to approving a drug that does harm.",
        "case": {"name": "CAST", "year": 1989, "text": "Encainide and flecainide suppressed irregular heartbeats after heart attacks (a surrogate endpoint), so they were widely used. The Cardiac Arrhythmia Suppression Trial measured death instead and found more deaths on the drugs than on placebo."},
        "rules": _r("spirit", "ich_e"),
        "question": {"q": "What is a surrogate endpoint, and when is it acceptable?", "a": "A measure (blood pressure, viral load, tumour shrinkage) used in place of an outcome patients care about. It is acceptable when strong evidence shows that changing it changes the real outcome for that class of drug."},
    },
    {
        "id": "samplesize", "act": "design", "phase": "phase3", "scene": "power",
        "title": "Decide how many participants are needed",
        "who": ["Statisticians"],
        "what": "The sample size is calculated so that, if the drug truly has the expected effect, the trial will most likely detect it (power, usually 80 to 90%) while keeping the chance of a false positive at 5% (two-sided alpha). For AX-101 the team expects the event rate to fall from 25% to 15%. That needs 247 patients per arm; allowing for 8 to 10% dropouts gives 280 per arm, 560 in total.",
        "why": "An underpowered trial exposes patients to risk with little chance of a clear answer, and its 'negative' result is often misread as proof of no effect. An oversized trial delays the answer and exposes more people than necessary.",
        "case": {"name": "Underpowered 'negative' trials", "year": 1978, "text": "Freiman and colleagues reviewed 71 published 'negative' trials in the New England Journal of Medicine and found that most were too small to detect even a 25 to 50% improvement. Absence of evidence was being reported as evidence of absence."},
        "rules": _r("ich_e", "spirit"),
        "numbers": [
            {"label": "Patients per arm (two proportions, 25% vs 15%)", "value": "247", "status": "derived", "source": "n = (1.96 + 0.84)² × (0.25×0.75 + 0.15×0.85) ÷ 0.10²"},
            {"label": "Randomised, allowing for dropouts", "value": "2 × 280 = 560", "status": "hypothetical", "source": "Illustrative inflation of ~12%"},
        ],
        "link": {"label": "Explore cohort-size maths on Sub-Dashboard 04", "href": "/trials"},
        "question": {"q": "If the true effect were 25% to 20% instead of 25% to 15%, roughly how many patients would the trial need?", "a": "About four times as many: halving the difference roughly quadruples the sample size, because n scales with 1 / difference². The formula gives about 1,090 per arm."},
    },
    {
        "id": "ethics", "act": "design", "phase": "phase3", "scene": "protocol", "focus": ["consent", "risks", "population"],
        "title": "Independent ethics review",
        "who": ["Institutional Review Board / Ethics Committee"],
        "what": "An independent committee of scientists, clinicians and lay members reviews the protocol, the consent form and the investigators' qualifications before any site may enrol, and keeps reviewing the trial while it runs. It asks whether risks are minimised and reasonable relative to benefits, whether selection of participants is fair, and whether the consent form is understandable. In India ethics committees must be registered with the CDSCO.",
        "why": "Investigators and sponsors have conflicts of interest: they want the trial to happen. An independent body protects participants' rights, safety and well-being, the three principles of the Belmont Report: respect for persons, beneficence and justice.",
        "case": {"name": "Tuskegee syphilis study", "year": 1972, "text": "From 1932 the US Public Health Service followed hundreds of Black men with syphilis without effective treatment, and kept penicillin from them after it became standard in the 1940s. When the study was exposed in 1972, Congress passed the National Research Act (1974), which led to IRB requirements and the Belmont Report (1979)."},
        "rules": _r("cfr56", "belmont", "helsinki", "cdsco"),
        "question": {"q": "Can a trial start at a site while its ethics approval is still pending, if the regulator has already approved it?", "a": "No. Regulatory permission and ethics approval are both required before a site may enrol; in the EU they are given together in a single decision."},
    },
    {
        "id": "register", "act": "design", "phase": "phase3", "scene": "protocol", "focus": ["endpoints", "registration"],
        "title": "Register the trial publicly before the first patient",
        "who": ["Sponsor"],
        "what": "The trial and its primary outcome are entered in a public registry, such as ClinicalTrials.gov, the EU CTIS, or the Clinical Trials Registry – India (mandatory since 2009, before the first enrolment). US law requires registration within 21 days of enrolling the first participant, and medical journals (ICMJE, from 2005) will not publish trials that were not registered before enrolment.",
        "why": "Registration makes the planned question and endpoint a public, time-stamped record. Anyone can later check whether a trial was finished, whether it was published, and whether the reported outcome is the one that was planned.",
        "case": {"name": "Selective publication of antidepressant trials", "year": 2008, "text": "Turner and colleagues compared 74 FDA-registered antidepressant trials with the published literature: 94% of published trials looked positive, but FDA judged only 51% of all the trials positive. Negative trials were mostly unpublished or reported as positive."},
        "rules": _r("ctgov", "ctri", "ictrp", "ctr"),
        "question": {"q": "A trial's publication reports a secondary outcome as the main result. How can a reader detect this?", "a": "Compare the paper's primary outcome with the one in the registry entry made before enrolment, and check the registry's change history."},
    },
    {
        "id": "sites", "act": "design", "phase": "phase3", "scene": "cohort", "stage": "empty",
        "title": "Choose sites and train teams in Good Clinical Practice",
        "who": ["Sponsor / CRO", "Site investigators", "Pharmacy"],
        "what": "The sponsor or its contract research organisation chooses hospitals and clinics that can actually find eligible patients, trains staff in the protocol and in Good Clinical Practice (ICH E6, revised as E6(R3) in 2025), sets up the delegation log, the randomisation system and the drug supply, including cold-chain storage and accountability of every pack. A multi-regional trial follows ICH E17 so results apply across populations.",
        "why": "Most trials are delayed by recruitment, not by science. Sites that cannot enrol, or that make protocol errors, add cost and can make the data unusable. Hospital pharmacists are responsible for receiving, storing, dispensing and accounting for the investigational product.",
        "link": {"label": "Multi-regional trial design on Sub-Dashboard 05", "href": "/global-trials"},
        "rules": _r("ich_e", "ctr", "cdsco"),
        "question": {"q": "What does investigational product accountability mean for a site pharmacy?", "a": "Every unit received, dispensed, returned and destroyed is recorded and reconciled, so the sponsor and inspectors can confirm who received which drug and that none was diverted or lost."},
    },
    # ---------------- ACT V: running the trial ----------------
    {
        "id": "screen", "act": "conduct", "phase": "phase3", "scene": "cohort", "stage": "screen",
        "title": "Recruit and screen against the eligibility criteria",
        "who": ["Site investigators", "Research nurses"],
        "what": "Potential participants are identified and screened against inclusion and exclusion criteria: diagnosis, age, organ function, other medicines, pregnancy. In this simulation 800 people are screened and 200 (25%) do not qualify. Every screened person is logged with the reason for exclusion.",
        "why": "Eligibility protects people for whom the drug may be unsafe, and keeps the population close to the question. But criteria that are too narrow make the result less applicable to the patients who will actually use the drug.",
        "case": {"name": "Zolpidem dosing in women", "year": 2013, "text": "Twenty years after approval, FDA lowered the recommended starting dose of zolpidem for women because women clear the drug more slowly and had higher next-morning blood levels. Representative enrolment and sex-specific analysis can find such differences before approval."},
        "rules": _r("ich_e", "cfr312"),
        "question": {"q": "Why keep a screening log of people who were not enrolled?", "a": "It shows how selected the trial population is compared with real patients (generalisability), and lets reviewers detect biased selection."},
    },
    {
        "id": "consent", "act": "conduct", "phase": "phase3", "scene": "cohort", "stage": "consent",
        "title": "Obtain informed consent",
        "who": ["Investigator", "Participant", "Legally acceptable representative where needed"],
        "what": "Each eligible person is told, in language they understand, the purpose, procedures, risks, possible benefits, alternatives, how data are used, compensation for injury, and that they may leave at any time without losing care. They sign only after their questions are answered. In this simulation 40 eligible people decline. In India the consent process for vulnerable participants in trials of new chemical entities must also be audio-visually recorded.",
        "why": "Consent is the participant's protection against being used as a means to an end, the first principle of the Nuremberg Code. It is a continuing process: if new risks emerge, participants are re-consented.",
        "case": {"name": "Willowbrook hepatitis studies", "year": 1971, "text": "From 1956 to 1971, children with intellectual disabilities at the Willowbrook State School in New York were deliberately infected with hepatitis. Parents were told about the study when overcrowded admissions were limited, so places came with consent attached. It is a standard example of consent that is neither free nor fully informed."},
        "rules": _r("cfr50", "helsinki", "cdsco"),
        "question": {"q": "A participant wants to leave the trial halfway. What happens to their care and their data?", "a": "They may leave at any time without penalty and continue to receive standard care. Data collected until withdrawal are usually retained as described in the consent form; with their agreement, follow-up of the outcome may continue."},
    },
    {
        "id": "randomise", "act": "conduct", "phase": "phase3", "scene": "cohort", "stage": "randomise",
        "title": "Randomise, with the allocation concealed",
        "who": ["Central randomisation system (IWRS)", "Statistician"],
        "what": "Each consented participant is assigned to AX-101 or placebo by a computer-generated schedule, often in blocks and stratified by key factors such as site or disease severity. The site learns the assignment only after the participant is irreversibly enrolled, through a central web or phone system. Here 560 people are randomised, 280 to each arm.",
        "why": "Randomisation makes the two groups alike in everything, measured or not, except the treatment, so a difference in outcomes can be attributed to the drug. Concealment stops anyone from steering sicker or healthier patients into one arm.",
        "case": {"name": "Unconcealed allocation", "year": 1995, "text": "Schulz and colleagues analysed 250 trials and found that those with inadequate or unclear allocation concealment reported treatment effects 30 to 41% larger than adequately concealed trials. The first widely cited properly randomised trial, the UK Medical Research Council's 1948 streptomycin trial in tuberculosis, used sealed envelopes held centrally for this reason."},
        "rules": _r("ich_e", "consort"),
        "question": {"q": "What is the difference between allocation concealment and blinding?", "a": "Concealment protects the assignment until the moment of randomisation, so nobody can choose who goes where. Blinding hides the assignment after randomisation, so that care and outcome assessment are not influenced. A trial can be unblinded (surgery vs pills) but still concealed."},
    },
    {
        "id": "blind", "act": "conduct", "phase": "phase3", "scene": "cohort", "stage": "blind",
        "title": "Blind everyone with a matching placebo",
        "who": ["Manufacturing (matching placebo)", "Pharmacy", "Everyone at the site"],
        "what": "AX-101 and its placebo look, taste and are packed identically, labelled only with kit numbers. Participants, investigators and outcome assessors do not know who receives which. In the simulation both arms are drawn in the same colour from now until unblinding. The code can be broken for one participant in a medical emergency, and every unblinding is recorded.",
        "why": "Knowing the treatment changes behaviour: how symptoms are reported, how hard outcomes are looked for, which extra treatments are given. Blinding protects the comparison. Placebo is ethical when no proven treatment exists, or when it is needed for sound methods and adds no risk of serious harm (Declaration of Helsinki); otherwise the comparator is the best proven treatment.",
        "case": {"name": "Sham surgery", "year": 1959, "text": "Internal mammary artery ligation was a popular operation for angina until a 1959 trial (Cobb et al., NEJM) compared it with a sham skin incision: patients improved just as much after the sham. In 2002, arthroscopic knee surgery for osteoarthritis did no better than a sham procedure (Moseley et al., NEJM)."},
        "rules": _r("ich_e", "helsinki"),
        "question": {"q": "Why is a placebo-controlled trial unethical for a new antibiotic for bacterial meningitis?", "a": "Effective treatment exists and withholding it risks death or permanent harm, so the new drug must be compared with standard treatment (often as a non-inferiority trial)."},
    },
    {
        "id": "followup", "act": "conduct", "phase": "phase3", "scene": "cohort", "stage": "followup",
        "title": "Dose, follow up and keep participants in the trial",
        "who": ["Site teams", "Participants", "Pharmacy"],
        "what": "Participants take the study drug and return for scheduled visits for 12 months: outcome assessments, blood tests, adherence checks (pill counts), new medicines and adverse events are recorded on case report forms. The simulation is shown halfway through: some participants have had the outcome event (solid dots) and some have been lost to follow-up (dashed).",
        "why": "Missing outcome data is the most common threat to a trial's conclusion: if people who drop out differ between arms, the comparison is biased. Retention (reminders, travel support, flexible visits) matters as much as recruitment. Long follow-up also catches harms that appear late.",
        "case": {"name": "Fialuridine", "year": 1993, "text": "In a US National Institutes of Health trial of fialuridine for hepatitis B, severe liver failure appeared only after weeks of dosing. Seven of 15 participants developed it; five died and two needed liver transplants. Delayed toxicity, not seen in the animal species tested, is why follow-up continues after dosing stops."},
        "rules": _r("ich_e", "cfr312"),
        "question": {"q": "Why can a 10% dropout rate bias a trial even if it is equal in both arms?", "a": "If different kinds of people drop out of each arm (for example, side effects in the drug arm and lack of benefit in the placebo arm), the remaining groups are no longer comparable, even though the numbers match."},
    },
    {
        "id": "monitoring", "act": "conduct", "phase": "phase3", "scene": "cohort", "stage": "monitoring",
        "title": "Monitor data quality at the sites",
        "who": ["Clinical research associates (monitors)", "Auditors", "Data managers"],
        "what": "Monitors check that every participant gave consent, met eligibility, and that the data entered match the medical records (source data verification). Modern trials use risk-based monitoring: central statistical checks flag sites with unusual data patterns, and on-site checks focus on the data that matter most (ICH E6(R2) and E6(R3)). Queries (shown as rings) are raised and resolved.",
        "why": "A trial's result is only as good as its data. Errors, protocol deviations and occasionally fraud are found by monitoring; regulators inspect sites before approval and can reject data from a site that fails.",
        "case": {"name": "Bezwoda high-dose chemotherapy", "year": 2000, "text": "A South African trial reporting that high-dose chemotherapy with stem-cell rescue improved breast cancer survival made the treatment widely used. An on-site audit in 2000 found that the data were fabricated; trials elsewhere had found no benefit."},
        "rules": _r("ich_e", "cfr312"),
        "question": {"q": "Why do central statistical checks catch fabricated data that site visits can miss?", "a": "Invented data tend to be too regular: too little variation, odd digit preferences, implausible visit dates. Comparing distributions across sites exposes patterns no single record shows."},
    },
    {
        "id": "safety", "act": "conduct", "phase": "phase3", "scene": "cohort", "stage": "safety",
        "title": "Report serious adverse events fast",
        "who": ["Investigators", "Sponsor pharmacovigilance", "Regulators and ethics committees"],
        "what": "Any serious adverse event (death, life-threatening, hospitalisation, disability, birth defect) is reported by the site to the sponsor at once, usually within 24 hours. Suspected unexpected serious adverse reactions (SUSARs) go to regulators within 7 days if fatal or life-threatening and 15 days otherwise (ICH E2A; US 21 CFR 312.32; EU CTR). India requires SAE reports within 24 hours and the sponsor's analysis within 14 days. A yearly Development Safety Update Report summarises everything.",
        "why": "Individual events are hard to interpret; patterns across sites and trials are not. Fast reporting lets the sponsor, regulators and ethics committees protect participants in this and every other trial of the drug.",
        "case": {"name": "Jesse Gelsinger", "year": 1999, "text": "An 18-year-old died four days after receiving an experimental gene therapy at the University of Pennsylvania. FDA found that serious side effects in earlier participants and animal deaths had not been reported as required, and that investigators had financial conflicts of interest. The trial was halted and the investigators were sanctioned."},
        "rules": _r("ich_e", "cfr312", "ctr", "cdsco"),
        "question": {"q": "Is every serious adverse event a SUSAR?", "a": "No. A SUSAR must be serious, suspected to be caused by the drug, and unexpected (not consistent with the Investigator's Brochure). An expected or unrelated serious event is reported but not expedited."},
    },
    {
        "id": "dsmb", "act": "conduct", "phase": "phase3", "scene": "cohort", "stage": "interim",
        "title": "Independent data monitoring committee and the interim look",
        "who": ["Data Monitoring Committee (DMC / DSMB)", "Independent statistician"],
        "what": "A small committee of clinicians and statisticians who are independent of the sponsor sees unblinded results while the trial is running. At pre-specified points it can recommend stopping for overwhelming benefit, for harm, or for futility. To keep the overall false-positive rate at 5%, an early stop for benefit needs a much stronger result than the final analysis: with an O'Brien-Fleming boundary and one interim look at half the data, z ≥ 2.80 instead of 1.98.",
        "why": "It would be unethical to keep randomising people to placebo once benefit is clear, or to the drug once harm is clear, but looking at the data repeatedly inflates false positives. The DMC resolves both while the sponsor and sites stay blinded.",
        "case": {"name": "Women's Health Initiative", "year": 2002, "text": "The DSMB stopped the oestrogen-plus-progestin arm of the WHI trial early because the risk of invasive breast cancer had crossed its stopping boundary and the overall risks outweighed the benefits. Millions of women were taking hormone therapy at the time."},
        "rules": _r("ich_e", "fda_guid"),
        "question": {"q": "Why should the sponsor not see interim results?", "a": "Knowing the trend could change how the sponsor runs or analyses the trial (recruitment, endpoints, business decisions), undermining its integrity. Only the independent committee and its statistician see unblinded data."},
    },
    # ---------------- ACT VI: finding the answer ----------------
    {
        "id": "lock", "act": "answer", "phase": "phase3", "scene": "cohort", "stage": "lock",
        "title": "Clean and lock the database, finalise the analysis plan",
        "who": ["Data managers", "Statisticians", "Medical coders"],
        "what": "After the last participant's last visit, all queries are resolved, adverse events are coded in MedDRA, and the database is locked so no data can change. The statistical analysis plan, written before unblinding, fixes exactly how the primary endpoint, missing data, subgroups and multiple comparisons will be analysed.",
        "why": "If analysts could see results before choosing methods, they could try analyses until one 'works'. Locking first and unblinding second makes the analysis a test of a hypothesis, not a search for one.",
        "case": {"name": "Outcome switching (COMPare)", "year": 2016, "text": "The COMPare project checked every trial published over six weeks in five top medical journals against its protocol or registry entry: only 9 of 67 reported their pre-specified outcomes correctly, and hundreds of outcomes were silently added or dropped."},
        "rules": _r("ich_e", "consort"),
        "question": {"q": "Why must the statistical analysis plan be finished before unblinding, even if the protocol already names the primary endpoint?", "a": "The protocol rarely fixes every analytic choice (covariates, handling of missing data, censoring, multiplicity). Each choice can move the result, so all must be fixed while the analysts are still blind."},
    },
    {
        "id": "unblind", "act": "answer", "phase": "phase3", "scene": "cohort", "stage": "result",
        "title": "Unblind and run the primary analysis",
        "who": ["Statisticians", "Sponsor", "Steering committee"],
        "what": "The allocation codes are released and the pre-specified analysis is run: Arm A was AX-101 and Arm B placebo. The primary analysis is by intention to treat, comparing participants in the groups they were randomised to whatever they actually took. The result is reported with an effect size and a 95% confidence interval, not just a p-value.",
        "why": "Intention to treat preserves the comparability that randomisation created and answers the practical question: what happens when you decide to prescribe the drug. The confidence interval shows the range of effects compatible with the data.",
        "case": {"name": "ISIS-2 and star signs", "year": 1988, "text": "The ISIS-2 trial showed that aspirin reduced deaths after heart attack. To show the danger of subgroup analyses, the authors reported that aspirin appeared not to help patients born under Gemini or Libra. Subgroup findings that were not pre-specified are hypotheses, not results."},
        "rules": _r("ich_e", "consort"),
        "question": {"q": "From the simulated result, what is the number needed to treat?", "a": "One divided by the absolute risk reduction shown in the result panel. At the design assumption (a 10-point reduction) it is 10: treat about 10 patients for a year to prevent one event. A simulated run differs from 10 by chance."},
    },
    {
        "id": "csr", "act": "answer", "phase": "phase3", "scene": "dossier", "focus": ["m5", "m2"],
        "title": "Write the clinical study report",
        "who": ["Medical writers", "Statisticians", "Clinicians"],
        "what": "Each trial is written up as a clinical study report (ICH E3): often thousands of pages, including the protocol and amendments, the analysis plan, every table and listing, narratives for deaths and serious events, and individual patient data listings. It goes into Module 5 of the submission dossier.",
        "why": "Journal articles summarise a trial in a few pages; regulators decide on the full report. Access to clinical study reports is what allows independent experts to check a drug's evidence.",
        "case": {"name": "Tamiflu", "year": 2014, "text": "Cochrane reviewers spent years asking Roche for full clinical study reports of oseltamivir; after they were released, the 2014 review concluded that its effects on complications and hospitalisation were smaller and less certain than published papers had suggested. The case drove the EMA's policy of publishing clinical data."},
        "rules": _r("ich_e", "ich_m"),
        "question": {"q": "Why are narratives written for every death and serious adverse event?", "a": "Counts alone hide context. A narrative (timeline, doses, other illnesses, investigator's judgement) lets reviewers judge whether the drug plausibly caused each event."},
    },
    # ---------------- ACT VII: regulatory review ----------------
    {
        "id": "submit", "act": "review", "phase": "regulatory", "scene": "dossier", "focus": ["m1", "m2", "m3", "m4", "m5"],
        "title": "Submit the marketing application",
        "who": ["Sponsor regulatory affairs"],
        "what": "All evidence is assembled in the ICH Common Technical Document (CTD): Module 1 regional information (including the proposed label), Module 2 summaries, Module 3 quality (manufacturing and controls), Module 4 non-clinical reports, Module 5 clinical study reports. It is filed as a New Drug Application or Biologics License Application in the US, a Marketing Authorisation Application to the EMA, and an application for permission to market a new drug to the CDSCO in India.",
        "why": "The same core dossier can be filed in many countries, which speeds global access. The quality module matters as much as the clinical data: the product sold must be the product that was tested.",
        "rules": _r("ich_m", "cfr314", "ema_central", "cdsco"),
        "question": {"q": "Which CTD module is not harmonised across regions, and why?", "a": "Module 1, because it holds region-specific content: application forms, the local label and patient leaflet, and national requirements."},
    },
    {
        "id": "review", "act": "review", "phase": "regulatory", "scene": "regclock", "clock": "review",
        "title": "Review, questions and inspections",
        "who": ["FDA review divisions", "EMA CHMP rapporteurs", "CDSCO and its Subject Expert Committee", "Inspectors"],
        "what": "Reviewers in medicine, statistics, pharmacology, chemistry and clinical pharmacology re-analyse the data and send questions. Inspectors visit selected trial sites (FDA Bioresearch Monitoring) and the manufacturing plants (pre-approval inspection). FDA aims to act within 10 months for a standard review (6 for priority) after its 60-day filing review. The EMA has 210 active days, paused while the company answers questions. The CDSCO consults a Subject Expert Committee.",
        "why": "Independent re-analysis catches errors and over-interpretation; inspections confirm the data were real and the factory can make the drug consistently.",
        "case": {"name": "Contaminated heparin", "year": 2008, "text": "Heparin made with a raw ingredient from China was contaminated with oversulfated chondroitin sulfate, which mimicked heparin in standard tests. It was linked to severe allergic reactions and deaths in the US. The crisis led to new heparin tests and closer inspection of overseas suppliers."},
        "rules": _r("cfr314", "ema_central", "cdsco"),
        "question": {"q": "Why does the EMA's timetable count only 'active' days?", "a": "The clock stops while the company prepares answers to the committee's lists of questions, so the 210 days measure assessment time, not total calendar time, which is usually much longer."},
    },
    {
        "id": "adcomm", "act": "review", "phase": "regulatory", "scene": "decision",
        "title": "Expert committee opinion",
        "who": ["FDA advisory committee", "EMA CHMP", "India Subject Expert Committee"],
        "what": "Difficult or first-in-class applications are discussed by experts. In the US an advisory committee of outside experts, a consumer representative and a patient representative votes in a public meeting, but FDA is not bound by the vote. In the EU the CHMP adopts an opinion, and the European Commission issues the legally binding decision. In India the Subject Expert Committee's recommendation informs the Drugs Controller General's decision.",
        "why": "Open expert debate tests whether the benefit outweighs the risk for the intended patients, and makes the reasoning visible to doctors and the public.",
        "case": {"name": "Aducanumab", "year": 2021, "text": "In November 2020, FDA's advisory committee voted 10 to 0 (one uncertain) that a key trial did not show that aducanumab slowed Alzheimer's disease. FDA granted accelerated approval in June 2021 on amyloid reduction, a surrogate endpoint; three committee members resigned. The EMA refused authorisation, and the drug was later discontinued."},
        "rules": _r("fda_adcomm", "ema_central", "cdsco"),
        "question": {"q": "Two regulators reach opposite decisions on the same data. Name two legitimate reasons this can happen.", "a": "Different legal standards (for example US accelerated approval on a surrogate versus EU requirements), different weighting of uncertainty and unmet need, or different evidence (one regulator may require a confirmatory trial or local data)."},
    },
    {
        "id": "approval", "act": "review", "phase": "regulatory", "scene": "decision", "decision": "label",
        "title": "Approval, label and conditions",
        "who": ["Regulator", "Sponsor"],
        "what": "Approval comes with the label (US Prescribing Information, EU Summary of Product Characteristics), which states the indication, dose, contraindications, warnings including any boxed warning, and the trial evidence. It may also carry conditions: a risk management plan, a US REMS, or confirmatory trials when approval rests on a surrogate endpoint (US accelerated approval, EU conditional marketing authorisation). In India a new drug may be required to run a Phase 4 study in Indian patients.",
        "why": "The label is the legal and clinical summary of what the trials showed. Pharmacists counsel from it, and everything outside it is off-label. Conditions keep uncertainty that remains at approval from being forgotten.",
        "case": {"name": "Confirmatory trials that never finished", "year": 2022, "text": "Several US accelerated approvals stayed on the market for years while confirmatory trials were delayed or failed. The Food and Drug Omnibus Reform Act of 2022 gave FDA power to require confirmatory trials to be under way before approval and to withdraw approvals faster."},
        "rules": _r("cfr314", "ema_central", "cdsco"),
        "question": {"q": "What is the practical difference for a patient between an indication on the label and off-label use?", "a": "On-label use is backed by the evidence the regulator reviewed. Off-label use can be legitimate but relies on other evidence, and may affect reimbursement and the prescriber's liability."},
    },
    # ---------------- ACT VIII: after approval ----------------
    {
        "id": "hta", "act": "after", "phase": "market", "scene": "hta",
        "title": "Price and health technology assessment",
        "who": ["HTA bodies (e.g. NICE)", "Payers", "Price regulators (e.g. NPPA)"],
        "what": "Approval says a drug works and is acceptably safe; it does not say it is worth its price. Health technology assessment bodies compare extra benefit, often in quality-adjusted life years (QALYs), with extra cost. NICE has historically recommended medicines costing up to about £20,000 to £30,000 per QALY gained. In India, the NPPA caps prices of medicines on the National List of Essential Medicines under the Drug Price Control Order 2013.",
        "why": "A drug that patients and health systems cannot afford does not help them. Price and value assessment decide whether the trial's benefit reaches patients.",
        "link": {"label": "Compare real prices of 50 essential medicines on the Drug Atlas", "href": "/drugs"},
        "numbers": [
            {"label": "Extra cost per patient (hypothetical)", "value": "£10,000", "status": "hypothetical", "source": "Illustration"},
            {"label": "Extra QALYs per patient (hypothetical)", "value": "0.40", "status": "hypothetical", "source": "Illustration"},
            {"label": "Incremental cost-effectiveness ratio", "value": "£25,000 per QALY", "status": "derived", "source": "£10,000 ÷ 0.40"},
        ],
        "rules": _r("nice", "nppa"),
        "question": {"q": "AX-101's ICER is £25,000 per QALY. If the company doubles its price, what happens to the ICER?", "a": "If the extra cost is mostly drug cost, the ICER roughly doubles to about £50,000 per QALY, above the usual threshold, so a recommendation becomes unlikely without a discount."},
    },
    {
        "id": "pv", "act": "after", "phase": "market", "scene": "postmarket",
        "title": "Pharmacovigilance and Phase 4",
        "who": ["Doctors, pharmacists, patients (reporting)", "Sponsor", "FDA / EMA / PvPI"],
        "what": "Once thousands or millions of people use the drug, rare and long-term harms appear. Health professionals and patients report suspected reactions (FDA FAERS, EU EudraVigilance, India's PvPI); companies submit periodic safety update reports (in India every six months for the first two years) and run Phase 4 studies. Regulators can add warnings, restrict use or withdraw the drug.",
        "why": "Trials are too small to see rare harms. If no case of a reaction is seen in 280 treated patients, the true rate could still be as high as about 1 in 93 (the rule of three: 3 ÷ 280). To have a 95% chance of seeing one case of a 1-in-10,000 reaction, about 30,000 people must be exposed.",
        "case": {"name": "Rofecoxib (Vioxx)", "year": 2004, "text": "Approved in 1999 for arthritis pain, rofecoxib was withdrawn worldwide in 2004 after the APPROVe trial confirmed a higher risk of heart attack and stroke, after millions of people had taken it. The case led to the 2007 FDA Amendments Act, which strengthened FDA's post-marketing powers."},
        "rules": _r("faers", "ema_pv", "pvpi"),
        "numbers": [
            {"label": "Upper 95% bound when 0 of 280 have a reaction", "value": "3 ÷ 280 ≈ 1 in 93", "status": "derived", "source": "Rule of three"},
            {"label": "Exposures for a 95% chance to see a 1-in-10,000 reaction", "value": "≈ 29,960 (2,994 for 1 in 1,000)", "status": "derived", "source": "ln(0.05) ÷ ln(1 − 1/10,000)"},
        ],
        "question": {"q": "Why does a pharmacist's report of a suspected reaction matter even if the reaction is already on the label?", "a": "Reports reveal changes in frequency or severity, at-risk groups, interactions and quality problems (for example, a bad batch); a known reaction becoming more common is itself a signal."},
    },
    {
        "id": "results", "act": "after", "phase": "market", "scene": "cohort", "stage": "result",
        "title": "Report the results to everyone",
        "who": ["Sponsor", "Investigators", "Journals"],
        "what": "Summary results are posted to the registry within 12 months of the primary completion date (US FDAAA 801; EU CTR, which also requires a plain-language summary for participants). The full trial is published following the CONSORT guideline, whatever the result, and participants are told what was found. Increasingly, anonymised individual participant data are shared for re-analysis.",
        "why": "Participants accepted risk to answer a question for others; an unpublished result betrays that and distorts the evidence doctors rely on. Negative results stop others repeating failed experiments.",
        "case": {"name": "Study 329", "year": 2015, "text": "A 2001 paper reported paroxetine as effective and safe for adolescent depression. A 2015 BMJ reanalysis of the full study data (the RIAT initiative) found no efficacy on the pre-specified outcomes and an increase in suicidal and self-harm events. The original publication was never retracted."},
        "rules": _r("ctgov", "ctr", "ctri", "consort"),
        "question": {"q": "Who benefits when a negative trial is published?", "a": "Patients and prescribers (accurate evidence), future participants (fewer repeat trials of a failed idea), researchers (meta-analyses are not biased) and the sponsor's own credibility."},
    },
]
# fmt: on

SCENES = {"pipeline", "dosecalc", "regclock", "phase1", "protocol", "power", "cohort", "dossier", "decision", "hta", "postmarket"}

REG_CLOCKS = {
    "first_dose": {
        "title": "Earliest date a first trial can start after filing (days)",
        "bars": [
            {"label": "US IND", "days": 30, "note": "30 calendar days after FDA receives the IND, unless on clinical hold", "status": "sourced"},
            {"label": "EU CTA (CTR 536/2014)", "days": 60, "note": "10 days validation + 45 assessment + 5 decision; up to 31 more for questions", "status": "derived"},
            {"label": "India (drug developed in India)", "days": 42, "note": "30 working days (≈ 6 weeks), NDCT Rules 2019", "status": "derived"},
            {"label": "India (drug developed abroad)", "days": 126, "note": "90 working days (≈ 18 weeks), NDCT Rules 2019", "status": "derived"},
        ],
    },
    "review": {
        "title": "Review clock targets for a new medicine (days)",
        "bars": [
            {"label": "US priority review", "days": 60 + 183, "note": "60-day filing review + 6-month PDUFA goal (new molecular entities)", "status": "derived"},
            {"label": "US standard review", "days": 60 + 304, "note": "60-day filing review + 10-month PDUFA goal (new molecular entities)", "status": "derived"},
            {"label": "EU centralised (active days only)", "days": 210, "note": "210 active days (clock stops for answers), then ≈ 67 days for the Commission decision", "status": "sourced"},
            {"label": "India new drug application", "days": 126, "note": "90 working days (≈ 18 weeks), NDCT Rules 2019", "status": "derived"},
        ],
    },
}


META = {
    "slug": "trial",
    "title": "Clinical Trial Playback",
    "kicker": "PLAYBACK · CLINICAL TRIALS",
    "h2": "Every step of a drug trial, in order, and why each one exists.",
    "lead": "Most rules in clinical research were written after something went wrong. Follow AX-101 from the first experiments to the pharmacy shelf; in the pivotal trial, the scene panel follows 800 simulated people through screening, consent, randomisation, blinded follow-up, the interim look and unblinding.",
}


def payload() -> dict[str, Any]:
    phases = [
        {k: p[k] for k in ("id", "name", "baseline_years", "baseline_oop_m", "pass_prob")}
        for p in catalog.CLINICAL_PHASES
    ]
    return {
        "meta": META,
        "acts": ACTS,
        "steps": STEPS,
        "sim": SIM,
        "phases": phases,
        "phases_source": catalog.CLINICAL_PHASES_SOURCE,
        "reg_clocks": REG_CLOCKS,
        "disclaimer": "Educational walk-through. AX-101, its trial and its numbers are hypothetical; historical cases and rules are real and summarised. Not for clinical or regulatory decisions.",
    }
