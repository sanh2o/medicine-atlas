"""Playback: from one suspected side effect to a label change (pharmacovigilance signal management).

Continues the story of AX-101 from the Clinical Trial Playback: after approval, a patient develops suspected
liver injury. Follows the report from the pharmacy counter to the national and WHO databases, through
disproportionality analysis, signal assessment and regulatory action, in India, the EU, the UK and the US.
AX-101 and the report counts are hypothetical; rules and historical cases are real and summarised.
"""
from __future__ import annotations

from typing import Any

from .trial_playback import R as BASE

R = dict(BASE)
R.update({
    "umc": {"label": "Uppsala Monitoring Centre (WHO, VigiBase)", "url": "https://who-umc.org/"},
    "yellow": {"label": "MHRA Yellow Card scheme", "url": "https://yellowcard.mhra.gov.uk/"},
    "ema_signal": {"label": "EMA signal management", "url": "https://www.ema.europa.eu/en/human-regulatory-overview/pharmacovigilance-overview/signal-management"},
    "sentinel": {"label": "FDA Sentinel Initiative", "url": "https://www.fda.gov/safety/fdas-sentinel-initiative"},
})


def _r(*keys: str) -> list[dict[str, str]]:
    return [R[k] for k in keys]


# Hypothetical 2x2 table for the disproportionality scene (counts of reports in a database)
PRR = {"drug": "AX-101", "event": "acute liver injury", "a": 24, "b": 976, "c": 600, "d": 399400}

ACTS = [
    {"id": "notice", "num": "I", "title": "Someone notices"},
    {"id": "collect", "num": "II", "title": "Reports become data"},
    {"id": "detect", "num": "III", "title": "From data to a signal"},
    {"id": "act", "num": "IV", "title": "Deciding and acting"},
]

# fmt: off
STEPS: list[dict[str, Any]] = [
    {
        "id": "patient", "act": "notice", "scene": "list", "focus": ["time", "dechallenge"],
        "title": "A patient develops a suspected reaction",
        "who": ["Patient", "Pharmacist", "Doctor"],
        "what": "Eight weeks after starting AX-101, a 58-year-old woman returns to her pharmacy with tiredness, dark urine and yellowish eyes. Her doctor finds raised liver enzymes. Nothing else has changed: no alcohol, no new medicines or herbal products. AX-101 is stopped, and her liver tests improve over the next month.",
        "why": "Pharmacovigilance begins with someone asking 'could this be the medicine?'. The timing of onset after starting the drug and improvement after stopping it (positive dechallenge) are the strongest everyday clues.",
        "list": {"title": "Clues that a medicine caused the event", "items": [
            ["time", "Plausible time from starting the drug to onset"], ["dechallenge", "Improves when the drug is stopped (dechallenge)"],
            ["rechallenge", "Returns if the drug is restarted (rechallenge, rarely done deliberately)"], ["other", "No better explanation: disease, other drugs, alcohol, herbal products"],
            ["known", "Known effect of the drug or its class (label, literature)"], ["level", "Supported by blood levels or tests"]]},
        "rules": _r("umc"),
        "question": {"q": "Why are herbal and over-the-counter products part of the medication history here?", "a": "Many cause liver injury (for example some herbal supplements and paracetamol overdose), and patients often do not mention them unless asked."},
    },
    {
        "id": "report", "act": "notice", "scene": "bars",
        "title": "Report it: four facts are enough",
        "who": ["Pharmacist", "Doctor", "Patient (directly, in many countries)"],
        "what": "A valid individual case safety report (ICSR) needs only four things: an identifiable patient, an identifiable reporter, a suspect medicine and an adverse event (ICH E2D). Certainty is not required; suspicion is enough. In India reports go through the Pharmacovigilance Programme of India (PvPI) by form or app; in the UK through the Yellow Card scheme; in the US through MedWatch. Companies must forward serious reports they receive to regulators within 15 days.",
        "why": "Most reactions are never reported. A systematic review estimated that over 90% of adverse drug reactions go unreported. Every report a pharmacist files can be the one that completes a pattern.",
        "bars": {"title": "Of 100 adverse drug reactions, how many get reported? (median estimate)", "unit": "reactions", "items": [
            {"label": "Reactions that occur", "value": 100, "status": "derived", "note": "Reference: 100 reactions"},
            {"label": "Reactions reported (median ≈ 6%)", "value": 6, "status": "sourced", "note": "Hazell & Shakir, Drug Saf 2006: median under-reporting 94% across 37 studies"}],
            "max": 100, "footer": "Under-reporting varies widely by country, drug and reaction; serious and new reactions are reported more often."},
        "case": {"name": "The Yellow Card", "year": 1964, "text": "After thalidomide, the UK set up a voluntary reporting scheme for doctors, printed on yellow cards. Pharmacists, nurses and, since 2005, patients can report too. The same disaster led WHO to start its international drug monitoring programme in 1968, now run by the Uppsala Monitoring Centre."},
        "rules": _r("pvpi", "yellow", "faers"),
        "question": {"q": "Should a pharmacist wait until the doctor confirms the drug caused the reaction before reporting?", "a": "No. A suspicion is enough. Waiting for certainty is a main cause of under-reporting; causality is assessed later, with other cases."},
    },
    {
        "id": "causality", "act": "collect", "scene": "list", "focus": ["probable"],
        "title": "Assess causality for the single case",
        "who": ["Pharmacovigilance associate at the monitoring centre", "Clinical reviewer"],
        "what": "Each report is coded (the drug, and the reaction in MedDRA terms) and its causality assessed. The WHO-UMC system grades cases as certain, probable/likely, possible, unlikely, conditional/unclassified, or unassessable/unclassifiable. The Naranjo scale scores ten questions instead. Our case, with a plausible time course, positive dechallenge and no alternative cause, is 'probable'.",
        "why": "Single-case assessment separates well-documented cases from weak ones, so the later pattern analysis rests on the strongest evidence. It also shows what follow-up information is missing.",
        "list": {"title": "WHO-UMC causality categories", "items": [
            ["certain", "Certain: plausible timing, no other cause, positive dechallenge and definitive rechallenge or pharmacology"],
            ["probable", "Probable / likely: plausible timing, unlikely other cause, positive dechallenge"],
            ["possible", "Possible: plausible timing, but disease or other drugs could explain it"],
            ["unlikely", "Unlikely: timing improbable, other explanations plausible"],
            ["conditional", "Conditional / unclassified: more data needed and being sought"],
            ["unassessable", "Unassessable: information insufficient or contradictory"]]},
        "rules": _r("umc", "pvpi"),
        "question": {"q": "What single piece of information would most strengthen a 'possible' case?", "a": "Usually the outcome after stopping the drug (dechallenge), or ruling out the main alternative cause; for liver injury, tests excluding viral hepatitis and other causes."},
    },
    {
        "id": "database", "act": "collect", "scene": "lanes",
        "title": "Into national and global databases",
        "who": ["Adverse drug reaction monitoring centres", "National coordinating centre", "WHO-UMC"],
        "what": "In India, an ADR Monitoring Centre (often in a medical college) enters the report into VigiFlow; the National Coordination Centre at the Indian Pharmacopoeia Commission reviews it and shares it with CDSCO and with WHO's global database, VigiBase, which holds tens of millions of reports from over 150 countries. The EU pools reports in EudraVigilance; the US in FAERS.",
        "why": "A rare reaction may appear once in a country's data and dozens of times worldwide. Pooling is what makes rare signals detectable.",
        "lanes": {"title": "Where a report goes", "cols": [
            {"k": "India", "boxes": [{"t": "ADR Monitoring Centre", "s": "enters the case (VigiFlow)", "on": True}, {"t": "NCC, Indian Pharmacopoeia Commission", "s": "reviews, informs CDSCO"}, {"t": "VigiBase (WHO)", "s": "global pool", "on": True}]},
            {"k": "European Union / UK", "boxes": [{"t": "National authority", "s": "or the company", "on": True}, {"t": "EudraVigilance / MHRA", "s": "regional databases"}, {"t": "VigiBase (WHO)", "s": "global pool", "on": True}]},
            {"k": "United States", "boxes": [{"t": "MedWatch report", "s": "or the company", "on": True}, {"t": "FAERS", "s": "FDA's database"}, {"t": "Sentinel", "s": "health-record data for follow-up studies"}]},
        ]},
        "rules": _r("pvpi", "umc", "ema_pv", "faers"),
        "question": {"q": "Why do databases try to detect duplicate reports?", "a": "The same case may be reported by the doctor, the pharmacist, the patient and the company; counting it four times would create a false pattern."},
    },
    {
        "id": "disproportion", "act": "detect", "scene": "prr",
        "title": "Look for disproportionate reporting",
        "who": ["Signal detection team", "Statisticians"],
        "what": "Databases cannot say how often a reaction happens, because nobody knows how many people took the drug. Instead they ask whether this reaction is reported more often with this drug than with all other drugs. In the hypothetical database, 24 of 1,000 AX-101 reports describe liver injury, against 600 of 400,000 reports for everything else: a proportional reporting ratio (PRR) of 16. A common screening rule flags PRR ≥ 2 with at least 3 cases and chi-squared ≥ 4 (Evans et al., 2001).",
        "why": "Disproportionality screens millions of drug-event pairs automatically, so human reviewers can focus on the few that stand out. It finds candidates for investigation, not proof.",
        "numbers": [
            {"label": "PRR = (24 / 1,000) ÷ (600 / 400,000)", "value": "16.0", "status": "derived", "source": "Hypothetical counts"},
            {"label": "Screening threshold", "value": "PRR ≥ 2, n ≥ 3, χ² ≥ 4", "status": "sourced", "source": "Evans, Waller & Davis, Pharmacoepidemiol Drug Saf 2001"},
        ],
        "rules": _r("ema_signal", "umc"),
        "question": {"q": "Why can't a PRR of 16 be read as 'AX-101 makes liver injury 16 times more likely'?", "a": "It compares proportions of reports, not rates in patients. Reporting is influenced by publicity, how new the drug is, who uses it and what else is reported, so a high PRR is a reason to investigate, not a risk estimate."},
    },
    {
        "id": "validate", "act": "detect", "scene": "list", "focus": ["cases", "confound", "notoriety"],
        "title": "Validate the signal: read the cases",
        "who": ["Signal assessors", "Clinical experts"],
        "what": "Reviewers read every case: are they real, complete and independent? Do they show a consistent pattern (timing, dechallenge, type of liver injury)? Could the disease being treated, other medicines or alcohol explain them (confounding)? Did media attention cause a burst of reports (notoriety bias)? In the EU, validated signals go to the Pharmacovigilance Risk Assessment Committee (PRAC).",
        "why": "Statistical flags include many false alarms. Careful case review stops unnecessary alarms and focuses resources on real risks.",
        "list": {"title": "Questions in signal validation", "items": [
            ["cases", "Are the cases well documented and independent (no duplicates)?"], ["pattern", "Is the clinical picture consistent across cases?"],
            ["confound", "Confounding by indication: could the disease itself explain it?"], ["notoriety", "Notoriety bias: did publicity drive reporting?"],
            ["known", "Is it already in the label? If so, is it more frequent or severe than stated?"], ["mechanism", "Is there a plausible mechanism or a class effect?"]]},
        "rules": _r("ema_signal"),
        "question": {"q": "A drug for heart failure shows a disproportionate number of sudden-death reports. Why be cautious?", "a": "Sudden death is common in heart failure itself (confounding by indication); the drug may simply be used in the sickest patients. Comparative studies are needed."},
    },
    {
        "id": "assess", "act": "detect", "scene": "timeline",
        "title": "Assess with stronger evidence",
        "who": ["Epidemiologists", "Regulators", "Company"],
        "what": "Assessment brings in other evidence: clinical trial data (including pooled analyses), the literature, mechanism, and observational studies in large health-record databases such as FDA's Sentinel system or the UK's CPRD, which can estimate how often the reaction occurs in exposed versus unexposed patients.",
        "why": "Spontaneous reports are good at spotting rare, unusual reactions; they are poor at detecting an increase in common events such as heart attacks, which needs comparative data.",
        "timeline": {"title": "Rosiglitazone: a common event that reports could not settle (years)", "start": 1999, "end": 2014,
            "spans": [
                {"label": "US marketed without cardiac restriction", "from": 1999, "to": 2010, "status": "sourced", "note": "Approved 1999"},
                {"label": "Meta-analysis signals heart attack risk", "from": 2007, "to": 2008, "status": "sourced", "note": "Nissen & Wolski, NEJM 2007"},
                {"label": "EU authorisation, then suspended", "from": 2000, "to": 2010, "status": "sourced", "note": "EMA recommended suspension in September 2010"},
                {"label": "US restricted access (REMS)", "from": 2010, "to": 2013, "status": "sourced", "note": "Restrictions eased in 2013 after a re-adjudication of the RECORD trial"}],
            "footer": "Different regulators reached different decisions on the same evidence."},
        "rules": _r("sentinel", "ema_pv"),
        "question": {"q": "Why did a meta-analysis of trials, not spontaneous reports, raise the rosiglitazone heart-attack question?", "a": "Heart attacks are common in people with diabetes, so a moderate increase is invisible among individual reports; only comparison with a control group, as in randomised trials, can show it."},
    },
    {
        "id": "action", "act": "act", "scene": "list", "focus": ["label", "dhpc", "monitor"],
        "title": "Decide on regulatory action",
        "who": ["Regulators (CDSCO, PRAC/EMA, MHRA, FDA)", "Marketing authorisation holder"],
        "what": "Possible actions form a ladder, from updating the label (new warning, monitoring advice), through direct letters to health professionals, restricting use to certain patients or specialists, and formal risk-minimisation programmes, to suspension or withdrawal. For AX-101, regulators require a label warning and liver-function monitoring during the first three months.",
        "why": "The goal is to keep the benefit for patients who need the medicine while reducing harm, so the action should be as strong as needed and no stronger.",
        "list": {"title": "The ladder of regulatory actions", "items": [
            ["label", "Update the label and patient leaflet (warning, monitoring)"], ["dhpc", "Direct healthcare professional communication (DHPC letter)"],
            ["monitor", "Required monitoring or tests before and during treatment"], ["restrict", "Restrict indication, patients or prescribers"],
            ["programme", "Risk-minimisation programme (e.g. pregnancy prevention, REMS)"], ["suspend", "Suspend or withdraw the marketing authorisation"]]},
        "case": {"name": "Pioglitazone in India", "year": 2013, "text": "In June 2013 India suspended pioglitazone over bladder-cancer concerns. After protests from doctors and a review by an expert committee, the suspension was revoked in July 2013, and the drug returned with a boxed warning and advice not to use it as first-line therapy or in patients with bladder cancer."},
        "rules": _r("cdsco", "ema_signal", "fda_guid"),
        "question": {"q": "Why might regulators choose monitoring rather than withdrawal for a drug with a liver-injury signal?", "a": "If injury is rare, detectable early with blood tests and reversible on stopping, monitoring can keep the drug's benefit while preventing serious harm; withdrawal is for risks that cannot be managed."},
    },
    {
        "id": "communicate", "act": "act", "scene": "lanes",
        "title": "Tell prescribers, pharmacists and patients",
        "who": ["Regulators", "Company", "Professional bodies", "Pharmacists"],
        "what": "The updated label and leaflet are published; letters go to health professionals; regulators publish safety alerts (EMA's PRAC highlights, MHRA Drug Safety Update, FDA Drug Safety Communications, and drug safety alerts from PvPI and CDSCO in India). Pharmacists update counselling: for AX-101, telling patients which symptoms of liver injury mean they should stop and seek care.",
        "why": "A warning only protects patients if it changes what happens at the prescribing and dispensing moment. Pharmacists are often the last check before the patient takes the medicine.",
        "lanes": {"title": "Where the new warning appears", "cols": [
            {"k": "Professionals", "boxes": [{"t": "Label / SmPC update", "s": "warnings, monitoring", "on": True}, {"t": "DHPC letter", "s": "sent directly"}]},
            {"k": "Patients", "boxes": [{"t": "Patient leaflet", "s": "symptoms to watch for", "on": True}, {"t": "Pharmacist counselling", "s": "at every dispensing", "on": True}]},
            {"k": "Systems", "boxes": [{"t": "Prescribing software alerts", "s": "monitoring reminders"}, {"t": "Formularies", "s": "place in therapy reviewed"}]},
        ]},
        "case": {"name": "Fluoroquinolone restrictions", "year": 2018, "text": "After reviewing reports of disabling, long-lasting and potentially irreversible effects on tendons, muscles, nerves and mental health, the EMA's PRAC recommended in 2018 that fluoroquinolone antibiotics no longer be used for mild or self-limiting infections. FDA had already added boxed warnings and restricted their use for uncomplicated infections in 2016."},
        "rules": _r("ema_pv", "pvpi", "faers"),
        "question": {"q": "What three things should counselling on a new liver-injury warning cover?", "a": "Which symptoms to look for (tiredness, dark urine, yellow eyes or skin, abdominal pain), what to do (stop and seek care urgently), and keeping any monitoring blood tests that have been scheduled."},
    },
    {
        "id": "followup", "act": "act", "scene": "list", "focus": ["measure", "loop"],
        "title": "Check that the action worked",
        "who": ["Regulators", "Researchers", "Company"],
        "what": "Regulators then check whether the measures changed practice: are liver tests actually being done, have cases fallen? Drug utilisation studies and continued reporting answer this. The person who reported the first case should be told what happened. The signal stays under review in periodic safety update reports.",
        "why": "Warnings often have less effect than intended. Without follow-up, a risk can look 'managed' on paper while patients keep being harmed.",
        "list": {"title": "Closing the loop", "items": [
            ["measure", "Measure whether practice changed (drug utilisation studies)"], ["cases", "Watch whether new cases fall"],
            ["loop", "Tell reporters what their reports led to"], ["psur", "Keep the risk in periodic safety update reports"], ["escalate", "Escalate if measures are not working"]]},
        "case": {"name": "Valproate in pregnancy", "year": 2018, "text": "Valproate causes birth defects and developmental problems when taken in pregnancy. Earlier warnings did not reduce exposure enough, so in 2018 the EMA banned its use in pregnancy for migraine and bipolar disorder, and required a pregnancy prevention programme for women who can become pregnant, with further measures later."},
        "rules": _r("ema_pv", "pvpi"),
        "question": {"q": "How could you tell whether a requirement for liver-function monitoring is being followed?", "a": "Study prescribing and laboratory records (drug utilisation studies) to see what share of patients had the tests at the required times, and compare reported case rates before and after."},
    },
]
# fmt: on

META = {
    "slug": "side-effect-signal",
    "title": "From one side-effect report to a label change",
    "kicker": "PLAYBACK · PHARMACOVIGILANCE",
    "h2": "How one pharmacist's report can change how a medicine is used worldwide.",
    "lead": "AX-101, from the Clinical Trial Playback, is now on the market. A patient develops suspected liver injury. Follow the report from the pharmacy counter to the national and WHO databases, through the statistics that flag a signal, to the warning on the label, and see whether it worked.",
    "stats": [["Steps", "10 in 4 acts"], ["Minimum report", "4 facts"], ["Reactions reported", "≈ 6%"], ["Signal screen", "PRR ≥ 2"]],
}


def payload() -> dict[str, Any]:
    return {"meta": META, "acts": ACTS, "steps": STEPS, "prr": PRR,
            "disclaimer": "Educational walk-through. AX-101 and the report counts are hypothetical; rules and historical cases are real and summarised. Not for clinical or regulatory decisions."}
