"""Sub-Dashboard 04: Clinical Trial Granular Flow, Statistical Power (Min N),
AI Interpolation / Digital Twins & AlphaGenome Pipeline Integration.

Built specifically for a Data Scientist auditing clinical biostatistics:
  - 16 granular sub-steps inside Clinical Trials (Design -> Ops -> Execution -> Analysis)
    tagged by 'Commoditisable Math / Overrated Priesthood' vs 'Bureaucratic Friction'
    vs 'Genuinely Hard Biology / Safety / Ethics'
  - Exact closed-form Minimum Viable Cohort (N) calculator for Phase I, Phase II, and
    Phase III (two-arm Cohen's d power formula + Rule-of-Three safety floor p_max = 3/N!)
  - Live AI Interpolation Levers:
      1. AlphaGenome Regulatory Variant Enrichment (boosts effective Cohen's d!)
      2. AI Digital Twin / FDA PROCOVA Prognostic R^2 (shrinks variance by 1 - R^2!)
      3. Bayesian Dynamic Historical Control Borrowing (shrinks control arm!)
  - Concrete AlphaGenome (1 Mb context, 11 regulatory modalities) Pipeline Fit vs Limits.
"""

from __future__ import annotations

import math
from statistics import NormalDist
from typing import Any

_NORM = NormalDist(0.0, 1.0)

TRIAL_SUBSTEPS: list[dict[str, Any]] = [
    # ---- PHASE A: EXPERIMENTAL DESIGN & STATISTICAL ARCHITECTURE ----
    {
        "id": "CT01", "stage": "Design & Power", "name": "Endpoint Selection & Surrogate Validation",
        "difficulty_class": "genuinely_hard_bio", "trickiness": 88, "commoditisable_pct": 25,
        "ds_verdict": "GENUINELY HARD: Picking the wrong Y-variable ruins everything. Survival takes 5 years; surrogate biomarkers (e.g., amyloid plaque) often fail to correlate with actual patient benefit!",
        "what_happens": "Define primary clinical endpoint (OS, PFS, HbA1c, 6-minute walk, seizure count) and align with FDA/EMA that it proves clinical meaningfulness.",
        "alphagenome_role": "Medium — links causal regulatory pathways to measurable molecular pharmacodynamic readouts.",
    },
    {
        "id": "CT02", "stage": "Design & Power", "name": "Frequentist Powering, Alpha-Spending & Sample Size (N)",
        "difficulty_class": "commoditisable_math", "trickiness": 22, "commoditisable_pct": 92,
        "ds_verdict": "OVERRATED / COMMODITISABLE: Standard two-arm power math, group-sequential O'Brien-Fleming boundaries, and adaptive Bayesian simulations are textbook software — NOT mystical art.",
        "what_happens": "Compute minimum viable cohort N given target effect size (Cohen's d or Hazard Ratio), two-sided alpha (0.05), power (80–90%), and expected dropout rate.",
        "alphagenome_role": "High Indirect Impact — genomic patient enrichment increases Cohen's d, which quadratically shrinks N (N ∝ 1/d²).",
    },
    {
        "id": "CT03", "stage": "Design & Power", "name": "Inclusion / Exclusion & Genomic Cohort Stratification",
        "difficulty_class": "genuinely_hard_bio", "trickiness": 78, "commoditisable_pct": 48,
        "ds_verdict": "HIGH-LEVERAGE DS GOLDMINE: Over-broad criteria dilute effect size with non-responders; overly narrow criteria make recruitment impossible! Genomic stratification is the optimal frontier.",
        "what_happens": "Define exact patient phenotype, age, lab cutoffs, prior therapies, and genetic/biomarker criteria determining who enters the trial.",
        "alphagenome_role": "PRIMARY FIT (10/10): AlphaGenome AVI scores stratify non-coding regulatory & cryptic-splice patients so only biologically causal responders enter Phase II/III!",
    },
    {
        "id": "CT04", "stage": "Design & Power", "name": "Randomization Scheme, Blinding & Placebo Engineering",
        "difficulty_class": "commoditisable_math", "trickiness": 34, "commoditisable_pct": 85,
        "ds_verdict": "MOSTLY COMMODITISABLE: Stratified block randomization & minimization algorithms are trivial code; the only tricky part is physically matching placebo side-effects/injection sting so patients don't guess their arm!",
        "what_happens": "Configure Interactive Response Technology (IRT) randomization and manufacture indistinguishable blinded active & placebo kits.",
        "alphagenome_role": "Low — purely operational/statistical blinding.",
    },

    # ---- PHASE B: SITE OPERATIONS, ETHICS & RECRUITMENT ----
    {
        "id": "CT05", "stage": "Site Ops & Recruiting", "name": "Multi-Country IRB / Ethics & Hospital Legal Contracting",
        "difficulty_class": "bureaucratic_friction", "trickiness": 74, "commoditisable_pct": 65,
        "ds_verdict": "PURE INSTITUTIONAL BLOAT: Not intellectually hard — just 100 hospitals negotiating indemnification clauses and local ethics reviews sequentially for 6–12 months!",
        "what_happens": "Secure Institutional Review Board approval, clinical trial liability insurance, and hospital budget contracts at every site.",
        "alphagenome_role": "None — institutional governance bottleneck.",
    },
    {
        "id": "CT06", "stage": "Site Ops & Recruiting", "name": "Patient Finding, EHR Screening & Informed Consent",
        "difficulty_class": "genuinely_hard_bio", "trickiness": 90, "commoditisable_pct": 38,
        "ds_verdict": "THE #1 REAL-WORLD BOTTLENECK: >80% of trials miss enrollment deadlines. Even with AI EHR matching, convincing scared human patients & busy oncologists to join a blinded trial takes real human trust.",
        "what_happens": "Identify eligible patients across fragmented hospital records, screen biopsies/labs, and obtain ethical informed consent.",
        "alphagenome_role": "Moderate — automated genomic interpretation flags rare cryptic-variant patients sitting undiagnosed in hospital exome/WGS databases.",
    },
    {
        "id": "CT07", "stage": "Site Ops & Recruiting", "name": "Clinical Supply Cold Chain & Kit Overage Logistics",
        "difficulty_class": "bureaucratic_friction", "trickiness": 52, "commoditisable_pct": 78,
        "ds_verdict": "SOLVABLE SUPPLY-CHAIN OPTIMIZATION: Pharma routinely incinerates 50–100% extra blinded kits due to naive inventory forecasting — a textbook operations-research problem!",
        "what_happens": "Distribute temperature-monitored, multi-language blinded drug kits to 100+ global clinics without exposing treatment arms.",
        "alphagenome_role": "None — physical logistics.",
    },
    {
        "id": "CT08", "stage": "Site Ops & Recruiting", "name": "Global Ancestry Representation & Bridging Mandates",
        "difficulty_class": "genuinely_hard_bio", "trickiness": 76, "commoditisable_pct": 35,
        "ds_verdict": "REAL DISTRIBUTION-SHIFT HAZARD: Western trials enroll >80% European ancestry, missing South Asian/African CYP450 & HLA variants (forcing Japan PMDA / China NMPA / India CDSCO bridging trials).",
        "what_happens": "Balance geographic recruitment so PK/efficacy holds across diverse genetic ancestries and local standards of care.",
        "alphagenome_role": "High — models ancestry-specific regulatory variant effects across diverse population haplotypes.",
    },

    # ---- PHASE C: EXECUTION, SAFETY & AI INTERPOLATION ----
    {
        "id": "CT09", "stage": "Execution & Safety", "name": "Phase I Staggered Dose Escalation (3+3 vs BOIN / CRM)",
        "difficulty_class": "commoditisable_math", "trickiness": 46, "commoditisable_pct": 76,
        "ds_verdict": "BIO-TRADITION LAGS STATS: Bioscientists clung to naive '3+3' rules for 50 years despite inferior operating characteristics vs Bayesian BOIN/CRM designs — though sentinel human safety waits remain ethically mandatory!",
        "what_happens": "Escalate human doses cautiously while monitoring dose-limiting toxicities (DLTs), ECG QT intervals, and LC-MS/MS blood kinetics.",
        "alphagenome_role": "Low — systemic human PK/DLT is whole-body physiology beyond DNA sequence tracks.",
    },
    {
        "id": "CT10", "stage": "Execution & Safety", "name": "Human Biological Noise, Adherence & Placebo Drift",
        "difficulty_class": "genuinely_hard_bio", "trickiness": 92, "commoditisable_pct": 20,
        "ds_verdict": "GENUINELY HARD SIGNAL-TO-NOISE PROBLEM: Patients secretly skip pills, eat varying diets, take unreported supplements, and exhibit huge psychological placebo responses in pain/CNS trials!",
        "what_happens": "Monitor medication adherence, concomitant meds, and standardized rater scoring over months/years.",
        "alphagenome_role": "Low — behavioral & neurobiological variance; wearables/CGMs help reduce measurement noise.",
    },
    {
        "id": "CT11", "stage": "Execution & Safety", "name": "AI Digital Twins (PROCOVA) & Bayesian Historical Borrowing",
        "difficulty_class": "commoditisable_math", "trickiness": 64, "commoditisable_pct": 72,
        "ds_verdict": "WHERE AI INTERPOLATION ACTUALLY WORKS TODAY: FDA & EMA already accept AI prognostic scores (Unlearn PROCOVA) as a baseline covariate — cutting control-arm N by 20–40% with ZERO Type-I error inflation!",
        "what_happens": "Train ML models on historical placebo arms to predict each enrolled patient's expected trajectory, removing baseline variance (or dynamically borrowing control priors).",
        "alphagenome_role": "High Synergy — combining AlphaGenome polygenic/regulatory features with clinical baseline covariates raises prognostic R²!",
    },
    {
        "id": "CT12", "stage": "Execution & Safety", "name": "DSMB Safety Monitoring & Rare 1-in-1,000 Adverse Events",
        "difficulty_class": "genuinely_hard_bio", "trickiness": 94, "commoditisable_pct": 18,
        "ds_verdict": "HARD MATHEMATICAL LIMIT OF INTERPOLATION: Rule of Three proves 0 events in N patients only bounds true risk < 3/N. No AI interpolation can observe a rare 1-in-500 fatal liver failure without real exposed humans!",
        "what_happens": "Independent Data Safety Monitoring Board reviews unblinded serious adverse events (SAEs) and holds authority to halt a trial overnight.",
        "alphagenome_role": "Limited — helps flag genetic off-target splicing/CRISPR risks, NOT idiosyncratic immune/liver tox.",
    },

    # ---- PHASE D: AUDITING, CAUSAL LOCK & REGULATORY REVIEW ----
    {
        "id": "CT13", "stage": "Audit & Causal Lock", "name": "On-Site CRA Source-Data Verification (SDV) & EDC Cleaning",
        "difficulty_class": "bureaucratic_friction", "trickiness": 44, "commoditisable_pct": 84,
        "ds_verdict": "MASSIVELY OVERRATED & BLOATED: Sending humans on airplanes to visually compare PDF hospital charts against eCRFs burns ~25–30% of Phase III budgets! Direct EHR-to-EDC FHIR pipes should obliterate this.",
        "what_happens": "Audit patient records across every hospital site to verify data integrity and catch site fraud or protocol deviations.",
        "alphagenome_role": "None — health-IT interoperability & auditing problem.",
    },
    {
        "id": "CT14", "stage": "Audit & Causal Lock", "name": "Missing Data, Intercurrent Events & Estimands (ICH E9 R1)",
        "difficulty_class": "commoditisable_math", "trickiness": 62, "commoditisable_pct": 74,
        "ds_verdict": "REAL CAUSAL INFERENCE (NOT SIMPLE ML): When sick patients drop out or switch to rescue chemo mid-trial, naive imputation lies. Modern causal estimands & sensitivity analyses are genuine data-science craft.",
        "what_happens": "Handle treatment discontinuations, rescue medications, and death-as-competing-risks before unblinding the Statistical Analysis Plan (SAP).",
        "alphagenome_role": "None — causal biostatistics.",
    },
    {
        "id": "CT15", "stage": "Audit & Causal Lock", "name": "Database Lock, Pre-Specified SAP & Multiplicity Control",
        "difficulty_class": "commoditisable_math", "trickiness": 32, "commoditisable_pct": 90,
        "ds_verdict": "STRICT ANTI-P-HACKING DISCIPLINE (RESPECT THIS!): Unlike Kaggle notebooks, locking the exact code & primary hypothesis BEFORE unblinding stops post-hoc subgroup torture — easy to automate, vital to enforce.",
        "what_happens": "Freeze trial database, run pre-registered primary hypothesis test with strict family-wise alpha control, and check secondary endpoints.",
        "alphagenome_role": "None — statistical integrity governance.",
    },
    {
        "id": "CT16", "stage": "Audit & Causal Lock", "name": "FDA/EMA Statistical Re-Analysis & Benefit-Risk Adjudication",
        "difficulty_class": "genuinely_hard_bio", "trickiness": 78, "commoditisable_pct": 30,
        "ds_verdict": "HUMAN POLICY JUDGMENT: FDA statisticians re-run raw CDISC patient-level data independently, then weigh modest efficacy vs severe toxicity (e.g., Elevidys / Aduhelm controversies).",
        "what_happens": "Submit raw patient-level datasets (SDTM/ADaM) for independent agency statistical verification and Advisory Committee benefit-risk vote.",
        "alphagenome_role": "Emerging — regulatory acceptance of in-silico regulatory variant scores for label expansion (like Vertex CFTR in-vitro genetics precedent!).",
    },
]

ALPHAGENOME_FIT = [
    {
        "stage": "1. Target Causal Fine-Mapping (GWAS → Gene)",
        "fit_score": 95,
        "verdict": "TRANSFORMATIVE FIT",
        "mechanism": "90% of GWAS disease signals sit in non-coding DNA! AlphaGenome's 1 Mb window & 11 tracks (CAGE, RNA-seq, ATAC, ChIP-Histone/TF, Hi-C 3D contacts) link distant enhancers to true causal target genes — replacing years of blind wet-lab guessing.",
        "concrete_example": "Prioritizing non-coding autoimmune & cardiometabolic risk loci where traditional exon-only models are completely blind.",
    },
    {
        "stage": "2. Rare Cryptic-Splice Diagnosis & N-of-1 ASO Design",
        "fit_score": 94,
        "verdict": "TRANSFORMATIVE FIT",
        "mechanism": "Single-base-resolution splice-site, splice-usage & splice-junction prediction pinpoints deep intronic pathogenic mutations missed by exome sequencing — directly nominating custom splice-switching ASO sequences (Milasen archetype!).",
        "concrete_example": "Detecting cryptic exons in Batten disease, DMD, and inherited retinal dystrophies directly from whole-genome sequences.",
    },
    {
        "stage": "3. Clinical Trial Patient Stratification (Shrinking N!)",
        "fit_score": 82,
        "verdict": "HIGH DATA-SCIENCE LEVERAGE",
        "mechanism": "AlphaGenome Variant Impact (AVI) scores filter heterogeneous trial populations to enrich causal genetic responders — lifting Cohen's d from ~0.25 to ~0.45+, which mathematically slashes Phase II/III sample size N by 40–65% (N ∝ 1/d²)!",
        "concrete_example": "Combining AVI scores with baseline EHR labs to boost PROCOVA prognostic R² in Phase II/III cardiovascular or neuro trials.",
    },
    {
        "stage": "4. Non-Coding CRISPR Enhancer & Gene-Therapy Design",
        "fit_score": 86,
        "verdict": "STRONG FIT",
        "mechanism": "Therapies like Casgevy edit non-coding regulatory enhancers (BCL11A erythroid enhancer), NOT protein-coding exons! AlphaGenome predicts both desired tissue-specific knockdown and unintended 3D chromatin disruption.",
        "concrete_example": "Designing synthetic tissue-specific promoters for AAV9 gene therapies so expression turns ON in spinal neurons and OFF in liver (preventing hepatotoxicity!).",
    },
    {
        "stage": "5. Systemic PK/ADME, Liver Tox & Immune Cytokine Storms",
        "fit_score": 18,
        "verdict": "DOES NOT SOLVE (PHYSIOLOGY WALL)",
        "mechanism": "AlphaGenome maps DNA sequence → molecular RNA/chromatin tracks inside cells. It does NOT model blood-brain barrier drug transport, gut absorption, whole-body kidney clearance, or systemic human T-cell cytokine storms.",
        "concrete_example": "An AI-designed drug with a 100% genetically validated target can STILL fail Phase I/II due to hERG cardiac arrhythmia or reactive liver metabolites.",
    },
    {
        "stage": "6. Trial Recruitment, Placebo Drift & 1-in-1,000 Clinical Safety",
        "fit_score": 12,
        "verdict": "DOES NOT SOLVE (HUMAN/STATISTICS WALL)",
        "mechanism": "Genomic models cannot eliminate hospital IRB delays, human adherence noise, CNS placebo inflation, or the mathematical Rule of Three for observing rare clinical safety events.",
        "concrete_example": "Even with perfect genomic stratification, chronic common drugs still require real exposed human patient-years to rule out 1-in-500 adverse events.",
    },
]


def compute_trial_power(
    effect_size_d: float = 0.35,
    alpha: float = 0.05,
    power: float = 0.85,
    dropout_pct: float = 15.0,
    alphagenome_enrichment: float = 0.0,
    ai_procova_r2: float = 0.0,
    bayesian_borrowing_pct: float = 0.0,
    rare_lethal_override: bool = False,
) -> dict[str, Any]:
    """Compute exact Minimum Viable Cohort (N) per Phase + AI Interpolation & Safety Floor."""
    d_base = max(0.10, min(1.50, float(effect_size_d)))
    a = max(0.005, min(0.20, float(alpha)))
    pwr = max(0.60, min(0.98, float(power)))
    drop = max(0.0, min(0.45, float(dropout_pct) / 100.0))
    ag = max(0.0, min(1.0, float(alphagenome_enrichment)))
    r2 = max(0.0, min(0.75, float(ai_procova_r2)))
    borrow = max(0.0, min(0.50, float(bayesian_borrowing_pct) / 100.0))

    z_alpha = _NORM.inv_cdf(1.0 - a / 2.0)
    z_beta = _NORM.inv_cdf(pwr)
    z_sum_sq = (z_alpha + z_beta) ** 2

    # 1. Classical Baseline Cohort Sizes (No AI, No AlphaGenome)
    # Phase I: standard 5-6 dose cohorts (BOIN/3+3 ~ 24-36 subjects)
    p1_base = 24 if rare_lethal_override else 36

    # Phase II (Proof-of-Concept): typically 80% power, relaxed alpha=0.10 or 1.25x surrogate effect
    z_a2 = _NORM.inv_cdf(1.0 - 0.10 / 2.0)
    z_b2 = _NORM.inv_cdf(0.80)
    n_arm_p2_base = math.ceil((2.0 * ((z_a2 + z_b2) ** 2)) / ((d_base * 1.15) ** 2))
    p2_base = int(math.ceil((2 * max(12, n_arm_p2_base)) / (1.0 - drop)))
    if rare_lethal_override:
        p2_base = min(p2_base, 45)

    # Phase III (Confirmatory): strict two-sided alpha, full target power, 2 arms
    n_arm_p3_base = math.ceil((2.0 * z_sum_sq) / (d_base ** 2))
    p3_base_eff = int(math.ceil((2 * max(20, n_arm_p3_base)) / (1.0 - drop)))
    # ICH E1 Safety floor for common chronic drugs is ~300–1,500 exposed; ultra-rare lethal waives it!
    safety_floor_n = 30 if rare_lethal_override else 300
    p3_base = max(p3_base_eff, safety_floor_n)

    # 2. AI + AlphaGenome Enhanced Cohort Sizes
    # (a) AlphaGenome causal patient enrichment increases effective Cohen's d up to +45% by removing non-causal noise!
    d_eff = d_base * (1.0 + 0.45 * ag)
    # (b) FDA PROCOVA / AI Digital Twin baseline covariate adjustment reduces residual variance by (1 - R^2)!
    var_factor = 1.0 - r2
    # (c) Bayesian Dynamic Borrowing shrinks ONLY the control arm by `borrow` (so total 2 arms -> (1 + (1 - borrow))/2)
    arm_factor = (1.0 + (1.0 - borrow)) / 2.0

    p1_ai = max(12, int(round(p1_base * (1.0 - 0.25 * r2))))

    n_arm_p2_ai = math.ceil(((2.0 * ((z_a2 + z_b2) ** 2)) * var_factor) / ((d_eff * 1.15) ** 2))
    p2_ai = int(math.ceil((2 * max(8, n_arm_p2_ai) * arm_factor) / (1.0 - drop)))
    if rare_lethal_override:
        p2_ai = min(p2_ai, 32)

    n_arm_p3_ai_eff = math.ceil(((2.0 * z_sum_sq) * var_factor) / (d_eff ** 2))
    p3_ai_efficacy_only = int(math.ceil((2 * max(12, n_arm_p3_ai_eff) * arm_factor) / (1.0 - drop)))
    p3_ai_final = max(p3_ai_efficacy_only, safety_floor_n)
    safety_floor_binding = p3_ai_efficacy_only < safety_floor_n

    # Rule of Three safety detection limit: with N/2 treated patients, 0 observed events bounds true risk at 3 / (N/2)
    treated_base = max(1, p3_base // 2)
    treated_ai = max(1, p3_ai_final // 2)
    rule3_risk_base_pct = round(min(100.0, (3.0 / treated_base) * 100.0), 2)
    rule3_risk_ai_pct = round(min(100.0, (3.0 / treated_ai) * 100.0), 2)

    # Build sensitivity curve across Cohen's d from 0.15 to 1.00 (Baseline vs AI+AlphaGenome) for D3 Power Curve!
    curve = []
    for k in range(18):
        dv = round(0.15 + k * 0.05, 2)
        nb = int(math.ceil((2 * math.ceil((2.0 * z_sum_sq) / (dv ** 2))) / (1.0 - drop)))
        dv_enr = dv * (1.0 + 0.45 * ag)
        na_eff = int(math.ceil((2 * math.ceil(((2.0 * z_sum_sq) * var_factor) / (dv_enr ** 2)) * arm_factor) / (1.0 - drop)))
        curve.append(
            {
                "d": dv,
                "n_baseline": nb,
                "n_ai_efficacy": na_eff,
                "n_ai_with_safety_floor": max(na_eff, safety_floor_n),
            }
        )

    # Direct clinical operational cost proxy (~$55k/patient in Phase III, $42k Phase II, $35k Phase I)
    cost_base_m = round((p1_base * 0.035) + (p2_base * 0.045) + (p3_base * 0.058), 1)
    cost_ai_m = round((p1_ai * 0.035) + (p2_ai * 0.045) + (p3_ai_final * 0.058), 1)
    n_saved_pct = round(((p3_base - p3_ai_final) / max(1, p3_base)) * 100.0, 1)

    return {
        "inputs": {
            "effect_size_d": d_base,
            "effective_d_after_alphagenome": round(d_eff, 3),
            "alpha": a,
            "power": pwr,
            "dropout_pct": round(drop * 100, 1),
            "alphagenome_enrichment": ag,
            "ai_procova_r2": r2,
            "bayesian_borrowing_pct": round(borrow * 100, 1),
            "rare_lethal_override": rare_lethal_override,
        },
        "phases": [
            {
                "phase": "Phase I (Safety / MTD)",
                "method": "BOIN / CRM Bayesian Escalation (beats legacy 3+3)",
                "n_baseline": p1_base,
                "n_ai": p1_ai,
                "rule_of_3_max_unseen_risk_pct": round(min(100.0, (3.0 / max(1, p1_ai)) * 100.0), 1),
                "deciding_rule": "Dose-Limiting Toxicity (DLT) ceiling & human PK clearance; ethically staggered.",
            },
            {
                "phase": "Phase II (Proof-of-Concept)",
                "method": "Two-Arm Surrogate Biomarker Powering (α=0.10, 80% pwr)",
                "n_baseline": p2_base,
                "n_ai": p2_ai,
                "rule_of_3_max_unseen_risk_pct": round(min(100.0, (3.0 / max(1, p2_ai // 2)) * 100.0), 1),
                "deciding_rule": "Prove biological PoC & optimize dose; ~67% fail here without genomic stratification.",
            },
            {
                "phase": "Phase III (Confirmatory Pivotal)",
                "method": "Strict Two-Sided α + PROCOVA Variance Reduction + Safety Floor",
                "n_baseline": p3_base,
                "n_ai_efficacy_only": p3_ai_efficacy_only,
                "n_ai": p3_ai_final,
                "safety_floor_n": safety_floor_n,
                "safety_floor_binding": safety_floor_binding,
                "rule_of_3_max_unseen_risk_pct": rule3_risk_ai_pct,
                "deciding_rule": "N ∝ (1 - R²) / d², HARD-CAPPED below by Rule-of-Three / ICH E1 rare-safety exposure floor!",
            },
        ],
        "summary": {
            "total_n_baseline": p1_base + p2_base + p3_base,
            "total_n_ai": p1_ai + p2_ai + p3_ai_final,
            "p3_n_reduction_pct": n_saved_pct,
            "safety_floor_binding": safety_floor_binding,
            "rule3_risk_base_pct": rule3_risk_base_pct,
            "rule3_risk_ai_pct": rule3_risk_ai_pct,
            "est_direct_ops_cost_base_m": cost_base_m,
            "est_direct_ops_cost_ai_m": cost_ai_m,
        },
        "power_curve": curve,
        "substeps": TRIAL_SUBSTEPS,
        "alphagenome_fit": ALPHAGENOME_FIT,
    }
