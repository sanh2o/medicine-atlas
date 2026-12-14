"""Sub-Dashboard 05: Expanding Clinical Trials to New Markets — Cost Arbitrage,
Limitations & The Ethnic Generalizability Elephant (ICH E5 / E17).

Quantitatively models:
  1. 10 Global Trial Markets (US, Canada, W. Europe, Poland, Brazil, China,
     South Africa, India, Kenya, Nigeria): direct per-patient cost, startup lag,
     recruitment velocity, GCP/FDA readiness & infrastructure limits.
  2. Interactive Multi-Regional Clinical Trial (MRCT) Portfolio Simulator:
     computes blended cost savings, enrollment duration, AND FDA/EMA/Health Canada
     ICH E17 acceptability risk (flagging the '2022 Sintilimab single-country rejection' trap!).
  3. Pharmacogenomic Allele Frequency Matrix across 5 Major Ancestries
     (European/Canadian, South Asian/Indian, West African/Nigerian, East Asian, LatAm)
     showing exactly WHICH genes cause cross-ethnic failure vs universal transfer.
  4. Bilateral Counter-Example Evidence Ledger (9 peer-reviewed landmark cases):
     proving it is NOT black-and-white — concrete examples where foreign/different-ethnicity
     data transferred cleanly AND concrete counter-examples where genetics, microbiome,
     or background standard-of-care broke generalizability!
"""

from __future__ import annotations

from typing import Any

TRIAL_MARKETS: list[dict[str, Any]] = [
    {
        "iso": "USA", "name": "United States", "tier": "High-Income Anchor",
        "cost_per_patient_usd": 62000, "startup_months": 5.5, "pts_per_site_mo": 0.60,
        "gcp_fda_trust": 96, "infra_score": 98, "ancestry_group": "European / Admixed",
        "strengths": "Gold-standard FDA familiarity, PET-CT/NGS imaging everywhere, highest US payer standard-of-care alignment.",
        "limitations": "Brutally expensive ($60k–$100k+/patient in oncology), severely saturated trial sites competing for the same patients.",
    },
    {
        "iso": "CAN", "name": "Canada", "tier": "High-Income Anchor",
        "cost_per_patient_usd": 48000, "startup_months": 5.5, "pts_per_site_mo": 0.72,
        "gcp_fda_trust": 95, "infra_score": 96, "ancestry_group": "European / Multi-Ethnic",
        "strengths": "Single-payer provincial registries, ~22% cheaper than US with identical FDA/Health Canada data acceptance & diverse urban hubs (Toronto/Vancouver).",
        "limitations": "Smaller absolute population (40M) and slower hospital contract/ethics queue in busy public centers.",
    },
    {
        "iso": "WEU", "name": "Western Europe (DEU / GBR)", "tier": "High-Income Anchor",
        "cost_per_patient_usd": 46000, "startup_months": 6.5, "pts_per_site_mo": 0.75,
        "gcp_fda_trust": 96, "infra_score": 97, "ancestry_group": "European",
        "strengths": "UK NHS/NIHR & Germany centralized trial networks, high retention, strong EMA/FDA acceptance.",
        "limitations": "EU CTIS harmonization still slow in multi-country startup; rising site overhead.",
    },
    {
        "iso": "POL", "name": "Eastern Europe (Poland / Czechia)", "tier": "Established Arbitrage",
        "cost_per_patient_usd": 28000, "startup_months": 5.0, "pts_per_site_mo": 1.45,
        "gcp_fda_trust": 89, "infra_score": 85, "ancestry_group": "European",
        "strengths": "55% cheaper than US, >2x faster enrollment, EU EMA-inspected sites, European ancestry minimizes FDA bridging friction.",
        "limitations": "Increasingly saturated by big pharma; regional geopolitical shocks (Ukraine war disrupted ~250 global trials!).",
    },
    {
        "iso": "BRA", "name": "Brazil", "tier": "Emerging MRCT Power",
        "cost_per_patient_usd": 21000, "startup_months": 7.0, "pts_per_site_mo": 1.90,
        "gcp_fda_trust": 82, "infra_score": 78, "ancestry_group": "Admixed (EU / African / Indigenous)",
        "strengths": "66% cheaper than US, massive genetic admixture (bridges European + African + Indigenous alleles in one country!), strong oncology/cardiology centers.",
        "limitations": "CONEP dual-layer ethics review historically added startup lag (reforming under 2024 clinical research law); customs import delays for lab kits.",
    },
    {
        "iso": "CHN", "name": "China", "tier": "High-Speed Biotech Hub",
        "cost_per_patient_usd": 18500, "startup_months": 4.5, "pts_per_site_mo": 2.80,
        "gcp_fda_trust": 74, "infra_score": 88, "ancestry_group": "East Asian",
        "strengths": "Fastest Phase I/II enrollment on Earth (4–5x US speed!) at 70% lower cost; huge tertiary cancer & metabolic hospitals.",
        "limitations": "2022 FDA Sintilimab 14–1 rejection proved China-only Phase IIIs will NOT win US/Canada approval; geopolitical biosecurity friction & East Asian EGFR/CYP skew.",
    },
    {
        "iso": "ZAF", "name": "South Africa", "tier": "African GCP Anchor",
        "cost_per_patient_usd": 19500, "startup_months": 6.0, "pts_per_site_mo": 2.00,
        "gcp_fda_trust": 85, "infra_score": 76, "ancestry_group": "Southern African / Multi-Ethnic",
        "strengths": "Gold-standard African FDA/EMA-audited GCP hub (proved by HIV PURPOSE-1 Lenacapavir, TB & vaccine trials!); English-speaking investigators.",
        "limitations": "SAHPRA regulatory timelines & electricity/cold-chain backup costs; small total population vs Nigeria/India.",
    },
    {
        "iso": "IND", "name": "India", "tier": "Scale Arbitrage Frontier",
        "cost_per_patient_usd": 14500, "startup_months": 5.5, "pts_per_site_mo": 2.40,
        "gcp_fda_trust": 76, "infra_score": 74, "ancestry_group": "South Asian",
        "strengths": "76% cheaper than US; 1.44B population with massive treatment-naive diabetes/oncology/rare cohorts; elite hubs (Tata Memorial, AIIMS, Apollo, CMC Vellore); NDCT 2019 rules modernized CDSCO timelines.",
        "limitations": "Historical FDA BIMO data-integrity scrutiny requires rock-solid independent QA; rural imaging/pathology gaps; South Asian CYP2C19/HLA-B*15:02/standard-of-care differences require MRCT mixing.",
    },
    {
        "iso": "KEN", "name": "Kenya", "tier": "East African Frontier",
        "cost_per_patient_usd": 12500, "startup_months": 7.5, "pts_per_site_mo": 1.60,
        "gcp_fda_trust": 72, "infra_score": 60, "ancestry_group": "East African",
        "strengths": "80% cheaper than US; world-class KEMRI-Wellcome infectious/malaria/vaccine clinical research infrastructure.",
        "limitations": "Limited oncology PET-CT, central molecular pathology & Phase I ICU telemetry outside Nairobi/Kilifi.",
    },
    {
        "iso": "NGA", "name": "Nigeria", "tier": "West African Frontier",
        "cost_per_patient_usd": 11500, "startup_months": 8.5, "pts_per_site_mo": 1.80,
        "gcp_fda_trust": 62, "infra_score": 52, "ancestry_group": "West African",
        "strengths": "81% cheaper than US; world's largest Sickle Cell Disease pool + unmatched African genomic diversity (critical to fix the <2% African bias in global genomics!) + Lagos/Ibadan/Abuja academic centers.",
        "limitations": "NAFDAC/multi-ethics lag, fragile -80°C cold chain & power reliability, scarce advanced imaging/biopsy labs, and high FDA bridging scrutiny unless paired with HIC MRCT sites.",
    },
]

# Pharmacogenomic & Disease-Modifier Allele Frequency Matrix (% carriers/prevalence across 5 ancestries)
# Grounded in PharmGKB / CPIC / gnomAD / FDA Drug Labels
PGX_MATRIX: list[dict[str, Any]] = [
    {
        "marker": "CYP2C19 Poor/Int Metabolizer",
        "affected_drugs": "Clopidogrel (Plavix), Voriconazole, PPIs, SSRIs",
        "clinical_impact": "Prodrug fails to activate → fatal stent blood clots in carriers!",
        "freqs": {"EUR_CAN": 28, "SOUTH_ASIAN_IND": 56, "WEST_AFRICAN_NGA": 34, "EAST_ASIAN_CHN": 61, "ADMIXED_LATAM": 24},
        "transfer_risk": "HIGH — India/China trial underestimates US/Canada Clopidogrel benefit!",
    },
    {
        "marker": "ABCG2 / SLCO1B1 High-Exposure",
        "affected_drugs": "Rosuvastatin (Crestor), Simvastatin, Methotrexate",
        "clinical_impact": "2× higher blood statin levels in Asians → myopathy risk (FDA half-dose rule!)",
        "freqs": {"EUR_CAN": 11, "SOUTH_ASIAN_IND": 19, "WEST_AFRICAN_NGA": 3, "EAST_ASIAN_CHN": 31, "ADMIXED_LATAM": 14},
        "transfer_risk": "HIGH — Asian-only dose under-doses Canadians/Europeans!",
    },
    {
        "marker": "HLA-B*15:02 (Fatal SJS/TEN)",
        "affected_drugs": "Carbamazepine, Phenytoin, Oxcarbazepine",
        "clinical_impact": "50× higher risk of fatal Stevens-Johnson skin necrosis!",
        "freqs": {"EUR_CAN": 0.1, "SOUTH_ASIAN_IND": 5.5, "WEST_AFRICAN_NGA": 0.1, "EAST_ASIAN_CHN": 11.0, "ADMIXED_LATAM": 0.4},
        "transfer_risk": "EXTREME — Western trial misses fatal Asian toxicity; Asian trial could kill safe EU/African drug!",
    },
    {
        "marker": "HLA-B*57:01 (Hypersensitivity)",
        "affected_drugs": "Abacavir (HIV), Flucloxacillin",
        "clinical_impact": "Severe multi-organ hypersensitivity reaction (mandatory pre-screen).",
        "freqs": {"EUR_CAN": 6.5, "SOUTH_ASIAN_IND": 7.8, "WEST_AFRICAN_NGA": 0.6, "EAST_ASIAN_CHN": 1.2, "ADMIXED_LATAM": 2.8},
        "transfer_risk": "HIGH — Nigeria-only trial would miss 10× higher Canadian/European hypersensitivity!",
    },
    {
        "marker": "CYP2D6 Ultra-Rapid / Reduced",
        "affected_drugs": "Codeine, Tamoxifen, Tramadol, Antipsychotics",
        "clinical_impact": "Codeine fails in poor metabolizers OR causes fatal morphine overdose in ultra-rapid!",
        "freqs": {"EUR_CAN": 26, "SOUTH_ASIAN_IND": 18, "WEST_AFRICAN_NGA": 39, "EAST_ASIAN_CHN": 42, "ADMIXED_LATAM": 21},
        "transfer_risk": "HIGH — Strong ancestry PK divergence across Africa/Asia/Europe.",
    },
    {
        "marker": "G6PD Enzyme Deficiency",
        "affected_drugs": "Primaquine, Tafenoquine, Rasburicase, Dapsone",
        "clinical_impact": "Acute hemolytic anemia crisis upon oxidative drug exposure.",
        "freqs": {"EUR_CAN": 0.8, "SOUTH_ASIAN_IND": 6.2, "WEST_AFRICAN_NGA": 18.5, "EAST_ASIAN_CHN": 4.5, "ADMIXED_LATAM": 3.5},
        "transfer_risk": "HIGH — Nigeria/India safety signal critical; low-prevalence in Canada except diaspora.",
    },
    {
        "marker": "EGFR Lung Cancer Driver Mutation",
        "affected_drugs": "Osimertinib, Gefitinib, Pembrolizumab vs Chemo",
        "clinical_impact": "Non-smoking lung adenocarcinoma EGFR rate is 3× higher in Asia vs North America!",
        "freqs": {"EUR_CAN": 14, "SOUTH_ASIAN_IND": 32, "WEST_AFRICAN_NGA": 15, "EAST_ASIAN_CHN": 48, "ADMIXED_LATAM": 26},
        "transfer_risk": "MODERATE-HIGH — Unstratified Asian oncology trial skews response rates vs US/Canada!",
    },
    {
        "marker": "Somatic BCR-ABL / Renal SGLT2 / GLP-1R",
        "affected_drugs": "Imatinib, Semaglutide, Empagliflozin, Dolutegravir",
        "clinical_impact": "Conserved molecular target mechanism — virtually identical relative efficacy across ALL ancestries!",
        "freqs": {"EUR_CAN": 95, "SOUTH_ASIAN_IND": 95, "WEST_AFRICAN_NGA": 95, "EAST_ASIAN_CHN": 95, "ADMIXED_LATAM": 95},
        "transfer_risk": "LOW (UNIVERSAL BIOLOGY) — Transfers cleanly across Nigeria, India, Canada & US!",
    },
]

# 9 Concrete Bilateral Counter-Examples (Proving Generalizability Is NOT Black-and-White!)
GENERALIZABILITY_CASES: list[dict[str, Any]] = [
    {
        "id": "pcsk9_case",
        "name": "PCSK9 Inhibitors (Evolocumab / Alirocumab)",
        "verdict": "transferred_cleanly",
        "transfer_score": 95,
        "driver_type": "Universal Target Biology (Discovered in African Ancestry → Global)",
        "origin_context": "Loss-of-function PCSK9 mutations cutting heart attacks 88% were discovered in African-American / African-ancestry cohorts (Dallas Heart Study, NEJM 2006).",
        "us_canada_translation": "Translated with near-identical ~55–60% LDL reduction and CV event protection across White Canadian, European, South Asian, and East Asian Phase III populations!",
        "lesson": "PRO-GLOBAL PROOF: Human biology discovered in African-ancestry genomes regularly produces blockbuster universal cures for US & Canadian patients.",
        "source_label": "Cohen et al. — PCSK9 Sequence Variations & Low LDL (NEJM 2006)",
        "source_url": "https://pubmed.ncbi.nlm.nih.gov/16554528/",
    },
    {
        "id": "lenacapavir_purpose1",
        "name": "Lenacapavir HIV PrEP (PURPOSE-1: 100% African Trial)",
        "verdict": "transferred_cleanly",
        "transfer_score": 92,
        "driver_type": "Universal Pathogen Target (Viral Capsid)",
        "origin_context": "Landmark 5,338-woman Phase III PURPOSE-1 trial was conducted 100% in South Africa & Uganda (zero HIV infections in Lenacapavir arm!).",
        "us_canada_translation": "Because the drug binds a conserved HIV-1 viral capsid hexamer (not a variable human liver enzyme), efficacy transferred cleanly — confirmed by multi-regional PURPOSE-2 including US sites!",
        "lesson": "PRO-GLOBAL PROOF: Antivirals, antibiotics & direct somatic-target drugs conducted in Africa/India generalize cleanly when paired with a modest Western PK bridge.",
        "source_label": "Bekker et al. — Twice-Yearly Lenacapavir PURPOSE-1 (NEJM 2024)",
        "source_url": "https://pubmed.ncbi.nlm.nih.gov/39046157/",
    },
    {
        "id": "imatinib_global",
        "name": "Imatinib (BCR-ABL Targeted CML Oncology)",
        "verdict": "transferred_cleanly",
        "transfer_score": 94,
        "driver_type": "Exact Somatic Driver Mutation (Genomically Stratified)",
        "origin_context": "Targets the Philadelphia chromosome BCR-ABL fusion kinase — identical molecular lesion regardless of patient ethnicity.",
        "us_canada_translation": "Large Indian (Tata Memorial / Max Foundation) & global cohorts replicate Western IRIS 85–90% survival once patients actually receive continuous dosing.",
        "lesson": "PRO-GLOBAL PROOF: When genomic stratification defines the target exactly (e.g., AlphaGenome / CDx), ethnicity fades into background noise!",
        "source_label": "IRIS 10-Year Imatinib Outcomes (NEJM 2017)",
        "source_url": "https://pubmed.ncbi.nlm.nih.gov/28273028/",
    },
    {
        "id": "sglt2_glp1_global",
        "name": "SGLT2i (Empagliflozin) & GLP-1 (Semaglutide)",
        "verdict": "transferred_cleanly",
        "transfer_score": 88,
        "driver_type": "Conserved Metabolic / Renal Receptor Pathway",
        "origin_context": "Multi-regional EMPA-REG, DAPA-HF & SELECT trials enrolled thousands across North America, Europe, India, East Asia & Latin America.",
        "us_canada_translation": "Relative cardiovascular & renal risk reductions remained strikingly consistent across White, Black, South Asian & East Asian subgroups (though Asian BMI thresholds differ!).",
        "lesson": "PRO-GLOBAL PROOF: Multi-regional trials (MRCTs) mixing 40% HIC + 60% India/LatAm/Asia cut cost dramatically while producing rock-solid FDA/Health Canada evidence.",
        "source_label": "SELECT Trial Subgroup Analysis — Semaglutide (NEJM 2023)",
        "source_url": "https://pubmed.ncbi.nlm.nih.gov/37952131/",
    },
    {
        "id": "clopidogrel_counter",
        "name": "Clopidogrel / Plavix (CYP2C19 Prodrug Cliff)",
        "verdict": "broke_generalizability",
        "transfer_score": 26,
        "driver_type": "Intrinsic Pharmacogenomics (Liver Prodrug Enzyme)",
        "origin_context": "~56% of Indians & ~61% of East Asians carry CYP2C19 loss-of-function alleles vs ~28% of Europeans/Canadians.",
        "us_canada_translation": "COUNTER-EXAMPLE: An India-only Clopidogrel trial would falsely understate efficacy for Canadians — while Western-only trials missed massive stent-clot mortality in Asian patients (prompting a 2010 FDA Black Box Warning!).",
        "lesson": "ANTI-NAIVE WARNING: Whenever a drug is a prodrug or cleared by polymorphic CYP450 enzymes, ethnicity-blind trials in one region can fail another!",
        "source_label": "CPIC Guideline for CYP2C19 & Clopidogrel (Clin Pharmacol Ther 2022)",
        "source_url": "https://pubmed.ncbi.nlm.nih.gov/35034351/",
    },
    {
        "id": "rosuvastatin_counter",
        "name": "Rosuvastatin / Crestor (2× Asian Blood Exposure)",
        "verdict": "broke_generalizability",
        "transfer_score": 32,
        "driver_type": "Intrinsic Pharmacogenomics (Hepatic Transporter ABCG2/SLCO1B1)",
        "origin_context": "Healthy PK studies discovered Asian subjects absorb & retain ~2.0× higher plasma levels of Rosuvastatin than White subjects at identical milligram doses.",
        "us_canada_translation": "COUNTER-EXAMPLE: FDA explicitly mandates a 5 mg starting dose for Asian patients vs 10–20 mg for White patients — proving Phase I/II dosing established solely in India/China can under-dose North Americans (or vice versa cause muscle breakdown!).",
        "lesson": "ANTI-NAIVE WARNING: Small multi-ancestry Phase I PK bridging studies (N=30–60) are cheap and mandatory before assuming identical mg/kg dosing!",
        "source_label": "Lee et al. — Ethnic Differences in Rosuvastatin PK (Clin Pharmacol Ther 2005)",
        "source_url": "https://pubmed.ncbi.nlm.nih.gov/16198652/",
    },
    {
        "id": "acei_allhat_counter",
        "name": "ACE Inhibitors (Lisinopril) in ALLHAT Hypertension Trial",
        "verdict": "broke_generalizability",
        "transfer_score": 35,
        "driver_type": "Intrinsic Physiology (Low-Renin Salt-Sensitive BP)",
        "origin_context": "ALLHAT (33,357 patients) proved ACE inhibitor Lisinopril had 40% HIGHER stroke rate than thiazide Chlorthalidone specifically in Black/African-ancestry patients, while matching thiazides in White patients.",
        "us_canada_translation": "COUNTER-EXAMPLE: A Nigeria-only blood-pressure trial of an ACE inhibitor would look much weaker than in White Canadians — and a White-only Canadian trial missed inferior stroke prevention in African-ancestry patients!",
        "lesson": "ANTI-NAIVE WARNING: Renin-angiotensin & cardiac physiology varies meaningfully by ancestry; multi-ancestry MRCTs actually PROTECT both US/Canada AND Nigeria!",
        "source_label": "ALLHAT Officers — Major Outcomes in High-Risk Hypertensive Patients (JAMA 2002)",
        "source_url": "https://pubmed.ncbi.nlm.nih.gov/12479763/",
    },
    {
        "id": "rotavirus_extrinsic",
        "name": "Oral Rotavirus Vaccines (95% US/Canada vs 50% India/Africa)",
        "verdict": "broke_generalizability",
        "transfer_score": 22,
        "driver_type": "EXTRINSIC Environment (Gut Microbiome & Enteropathy — NOT Genes!)",
        "origin_context": "Identical oral Rotarix/RotaTeq vaccines achieved 90–98% efficacy in Finland/US/Canada, yet dropped to 48–58% in rural India, Malawi & Ghana!",
        "us_canada_translation": "COUNTER-EXAMPLE: This divergence was NOT ethnic genetics — it was environmental enteropathy, gut microbiome interference, maternal breast-milk antibodies & co-infections! Proves extrinsic geography matters just as much as DNA.",
        "lesson": "EXTRINSIC LESSON: Oral vaccines & gut-absorbed drugs tested in high-enteropathy environments behave differently from clean-water Canadian cohorts.",
        "source_label": "Parker et al. — Causes of Impaired Oral Vaccine Efficacy in LMICs (Lancet Infect Dis 2018)",
        "source_url": "https://pubmed.ncbi.nlm.nih.gov/29398386/",
    },
    {
        "id": "sintilimab_fda_2022",
        "name": "Sintilimab PD-1 (Feb 2022 FDA 14–1 Rejection of China-Only Trial)",
        "verdict": "regulatory_rejection",
        "transfer_score": 18,
        "driver_type": "EXTRINSIC Standard-of-Care Drift + Regulatory Policy",
        "origin_context": "Innovent & Eli Lilly ran a low-cost, clean Phase III lung-cancer trial (ORIENT-11) 100% in China, hoping to launch in the US at a 40% discount to Keytruda.",
        "us_canada_translation": "REGULATORY LANDMARK: FDA's ODAC voted 14–1 to REJECT it — citing outdated chemo control arm (not US Keytruda standard of care), single-country homogeneity, and zero US/multi-ethnic validation!",
        "lesson": "THE STRATEGIC PLAYBOOK: Never run a 100% single-LMIC Phase III hoping for FDA/Health Canada approval! Run an ICH E17 Multi-Regional Trial (~30% US/Canada/EU + ~70% India/Brazil/Nigeria) to cut cost ~50% AND sail past FDA!",
        "source_label": "FDA ODAC Briefing Document — Sintilimab ORIENT-11 (Feb 2022)",
        "source_url": "https://pubmed.ncbi.nlm.nih.gov/35468482/",
    },
]

LIMITATIONS_AUDIT = [
    {
        "title": "1. The 'Sintilimab Wall' (ICH E17 Multi-Regional Rule)",
        "severity": "Critical Regulatory Gate",
        "detail": "FDA, EMA, and Health Canada routinely reject 100% single-country foreign Phase IIIs (e.g., Sintilimab 2022). However, blending ~25–35% North American/EU sites with ~65–75% Indian, Brazilian, or African sites satisfies ICH E17 while cutting direct site costs 45–55%!",
    },
    {
        "title": "2. Background Standard-of-Care (SoC) Drift",
        "severity": "High Scientific Bias",
        "detail": "If an oncology trial in Nigeria or Tier-2 India compares a new drug against 1990s chemotherapy because modern immunotherapy isn't reimbursed locally, the survival gain won't prove superiority over Canadian/US standard of care — AND may be unethical unless the sponsor funds modern SoC for the control arm!",
    },
    {
        "title": "3. Pharmacogenomics & Extrinsic Cofactors (ICH E5)",
        "severity": "Solvable via Genomic Bridging",
        "detail": "Not black-and-white: drugs metabolized by CYP2C19/CYP2D6/UGT1A1 or carrying HLA toxicity (Carbamazepine, Abacavir) MUST run small multi-ancestry Phase I PK bridges (N=30–60) + genotype stratification. Conserved somatic/viral targets transfer cleanly.",
    },
    {
        "title": "4. Diagnostic, Imaging & -80°C Cold-Chain Gaps",
        "severity": "Physical Infrastructure Limit",
        "detail": "Running a diabetes HbA1c or oral hypertension trial in India/Nigeria is straightforward; running an Alzheimer's amyloid-PET + lumbar-puncture trial or autologous -196°C CAR-T trial requires elite tertiary hubs (AIIMS, Tata Memorial, UCH Ibadan, Wits Johannesburg).",
    },
    {
        "title": "5. FDA BIMO Inspection & Data-Integrity Scrutiny",
        "severity": "Operational QA Barrier",
        "detail": "Following historical CRO audit scandals (e.g., Semler/GVK Bio bioequivalence data integrity findings in India), FDA inspects LMIC pivotal sites aggressively. Requires independent remote EHR/EDC audit trails and zero-tolerance source-data integrity.",
    },
    {
        "title": "6. Ethics of 'Helicopter Trials' (Declaration of Helsinki)",
        "severity": "Moral & Political Imperative",
        "detail": "Running a cheap trial in Nigeria or rural India to register a $250,000 US drug that local trial volunteers will NEVER be able to afford violates Helsinki ethical standards. Legitimate expansion pairs low-cost MRCTs with guaranteed local post-trial access or tiered licensing!",
    },
]


def compute_global_trial_portfolio(
    total_n: int = 1200,
    pct_us_can_eu: float = 35.0,
    pct_india: float = 35.0,
    pct_africa: float = 15.0,
    pct_china_latam: float = 15.0,
    pgx_sensitive: bool = False,
) -> dict[str, Any]:
    """Simulate a Multi-Regional Clinical Trial (MRCT) cost, speed & FDA acceptability portfolio."""
    n = max(60, min(10000, int(total_n)))
    w_hic = max(0.0, float(pct_us_can_eu))
    w_ind = max(0.0, float(pct_india))
    w_afr = max(0.0, float(pct_africa))
    w_cl = max(0.0, float(pct_china_latam))
    s = w_hic + w_ind + w_afr + w_cl
    if s <= 0:
        w_hic, w_ind, w_afr, w_cl, s = 100.0, 0.0, 0.0, 0.0, 100.0

    f_hic = w_hic / s
    f_ind = w_ind / s
    f_afr = w_afr / s
    f_cl = w_cl / s

    # Blended regional cost/pt & velocity benchmarks
    cost_hic = 54000.0    # US/Canada/WEU blend
    cost_ind = 14500.0    # India
    cost_afr = 14200.0    # Nigeria/Kenya/South Africa blend
    cost_cl = 19750.0     # China/Brazil blend

    vel_hic = 0.68
    vel_ind = 2.40
    vel_afr = 1.80
    vel_cl = 2.35

    us_only_cost_m = round((n * 62000.0) / 1e6, 1)
    blended_cost_per_pt = f_hic * cost_hic + f_ind * cost_ind + f_afr * cost_afr + f_cl * cost_cl
    # Add modest QA/cold-chain/monitoring overhead when operating heavily in emerging LMIC sites (+$3.5k/pt non-HIC)
    qa_overhead_per_pt = (1.0 - f_hic) * 3500.0
    # Add small multi-ancestry Phase I PK bridging cost ($1.8M) if drug is pharmacogenomically sensitive
    pk_bridge_m = 1.8 if (pgx_sensitive and f_hic < 0.5) else 0.0

    mrct_cost_m = round(((n * (blended_cost_per_pt + qa_overhead_per_pt)) / 1e6) + pk_bridge_m, 1)
    savings_m = round(us_only_cost_m - mrct_cost_m, 1)
    savings_pct = round((savings_m / max(0.1, us_only_cost_m)) * 100.0, 1)

    # Enrollment time proxy assuming ~60 active clinical sites across the trial
    sites = max(12.0, n / 20.0)
    blended_vel = f_hic * vel_hic + f_ind * vel_ind + f_afr * vel_afr + f_cl * vel_cl
    us_only_months = round(5.5 + (n / (sites * 0.60)), 1)
    startup_blend = f_hic * 5.5 + f_ind * 5.5 + f_afr * 7.5 + f_cl * 5.8
    mrct_months = round(startup_blend + (n / (sites * max(0.5, blended_vel))), 1)

    # ICH E17 / FDA & Health Canada Acceptability Assessment
    max_single_non_hic = max(f_ind, f_afr, f_cl)
    if f_hic >= 0.25 and max_single_non_hic <= 0.65:
        fda_status = "HIGH ACCEPTABILITY (ICH E17 Optimal MRCT)"
        fda_score = 92 if not pgx_sensitive else 86
        fda_note = "Meets ICH E17 multi-regional diversity & US/Canada/EU bridging threshold while capturing major LMIC cost & speed arbitrage."
    elif f_hic >= 0.15:
        fda_status = "MODERATE — Needs Pre-Specified Regional Consistency & PK Bridge"
        fda_score = 72 if not pgx_sensitive else 60
        fda_note = "FDA/Health Canada will scrutinize background Standard-of-Care parity and demand pre-specified regional subgroup consistency."
    else:
        fda_status = "HIGH REJECTION RISK (2022 Sintilimab Single-Region Trap!)"
        fda_score = 28 if not pgx_sensitive else 18
        fda_note = "With <15% North American/European enrollment, FDA & Health Canada are highly likely to reject for Western registration (exact failure mode of Sintilimab 2022), even if biologically sound!"

    return {
        "inputs": {
            "total_n": n,
            "pct_us_can_eu": round(f_hic * 100, 1),
            "pct_india": round(f_ind * 100, 1),
            "pct_africa": round(f_afr * 100, 1),
            "pct_china_latam": round(f_cl * 100, 1),
            "pgx_sensitive": pgx_sensitive,
        },
        "portfolio": {
            "us_only_cost_m": us_only_cost_m,
            "mrct_cost_m": mrct_cost_m,
            "savings_m": savings_m,
            "savings_pct": savings_pct,
            "us_only_months": us_only_months,
            "mrct_months": mrct_months,
            "months_saved": round(us_only_months - mrct_months, 1),
            "fda_status": fda_status,
            "fda_score": fda_score,
            "fda_note": fda_note,
            "pk_bridge_added_m": pk_bridge_m,
        },
        "markets": TRIAL_MARKETS,
        "pgx_matrix": PGX_MATRIX,
        "cases": GENERALIZABILITY_CASES,
        "limitations": LIMITATIONS_AUDIT,
    }
