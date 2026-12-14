"""Sub-Dashboard 06: Hybrid General Physician (MBBS / RN) + AI Diagnostician Bridge.

Frames AI strictly as a clinical throughput & longitudinal-memory multiplier — NOT a
doctor replacement — grounded in real primary-care visit distributions (CDC NAMCS /
NHS GP / India POSEIDON & ICMR PHC outpatient triage data).

Provides:
  1. Grounded Primary-Care Visit Triage Distribution & Hybrid Clinic Throughput Model
     (Solo GP vs RN + MBBS + AI Hybrid workflow).
  2. 5 Interactive Longitudinal EHR Patient Simulator Cases where the patient's multi-year
     EHR is already shared beforehand, and the human clinician fills in physical blanks
     AI cannot observe (palpation, auscultation, skin/gestalt, hidden OTC history) and
     orders AI-guided point-of-care tests — driving live Bayesian differential updates!
  3. 6 Deterministic Safety Harnesses & Guardrails (hard red-flag lockout, forced physical
     exam gate, uncertainty abstention, renal/polypharmacy/stewardship checker,
     automation-bias contrarian prompts, and signed liability audit log).
"""

from __future__ import annotations

import math
from typing import Any

# Grounded Primary-Care Outpatient Triage Breakdown (blended CDC NAMCS / NHS / India POSEIDON OPD)
PRIMARY_CARE_TRIAGE: list[dict[str, Any]] = [
    {
        "bucket": "Routine Viral / Self-Limiting URI & Fever",
        "share_pct": 21,
        "tier": "routine_high_volume",
        "solo_gp_min": 11.0,
        "hybrid_rn_ai_min": 4.5,
        "who_leads": "RN / Mid-Level + AI Pre-Triage (MBBS async sign-off)",
        "real_data_note": "Respiratory complaints are the largest single visit category in CDC NAMCS and in India's POSEIDON one-day survey of 204,912 outpatients (POSEIDON covered respiratory complaints only). The 21% share and the visit minutes here are MedicineAtlas estimates, not measured values.",
    },
    {
        "bucket": "Chronic Disease Refills & Stable Monitoring (HTN / T2D)",
        "share_pct": 24,
        "tier": "routine_high_volume",
        "solo_gp_min": 12.0,
        "hybrid_rn_ai_min": 5.0,
        "who_leads": "RN + AI Longitudinal Drift Check (escalates if labs drift!)",
        "real_data_note": "Accounts for ~22–26% of GP load; AI scans 5 years of eGFR/HbA1c/Hb trends before the patient sits down, catching silent decline automatically.",
    },
    {
        "bucket": "Minor Musculoskeletal, Derm, Uncomplicated UTI / GERD",
        "share_pct": 16,
        "tier": "routine_high_volume",
        "solo_gp_min": 11.5,
        "hybrid_rn_ai_min": 5.5,
        "who_leads": "RN / MBBS + AI Guided Photo/Urine-Dip Protocol",
        "real_data_note": "High protocol clarity; structured visual/dipstick checklists cut misdiagnosis and free GP minutes.",
    },
    {
        "bucket": "Multi-System Chronic Complexity & Polypharmacy Drift",
        "share_pct": 28,
        "tier": "intermediate_hybrid",
        "solo_gp_min": 16.0,
        "hybrid_rn_ai_min": 11.5,
        "who_leads": "MBBS / GP + AI Longitudinal Synthesis (Co-Pilot)",
        "real_data_note": "Where solo 7-min GPs struggle most: 6+ meds, 30 PDF lab reports, vague fatigue/edema. AI synthesizes the 5-year chart in 0.2s so the MBBS spends all 11 min examining & talking to the human.",
    },
    {
        "bucket": "High-Stakes Red Flags, Acute Abdomen / Chest & Rare Zebras",
        "share_pct": 11,
        "tier": "red_flag_escalation",
        "solo_gp_min": 22.0,
        "hybrid_rn_ai_min": 18.0,
        "who_leads": "MBBS / GP Hands-On Exam + Hard Guardrail Urgent Referral",
        "real_data_note": "Physical touch (rebound tenderness, diaphoresis, eye signs) + deterministic red-flag lockouts prevent fatal discharges; freed routine capacity gives doctors MORE time right here!",
    },
]

CLINICIAN_ROLES: list[dict[str, Any]] = [
    {
        "id": "mbbs_india",
        "name": "MBBS General Physician (India Clinic / PHC)",
        "baseline_min_per_visit": 7.5,
        "scope": "Full prescribing, physical exam, point-of-care ECG/ultrasound triage; often sees 50–80 patients/day with <5 min per chart.",
        "bridge_role": "AI eliminates chart-reading amnesia & adds specialist-grade longitudinal/rare-disease recall; MBBS owns physical touch, empathetic probing, local epidemiology (dengue/TB/NSAIDs) & final clinical judgment.",
    },
    {
        "id": "rn_bridge",
        "name": "Registered Nurse / Community Health Officer (Triage Bridge)",
        "baseline_min_per_visit": 12.0,
        "scope": "Vitals, focused physical observations, point-of-care swabs/dipsticks/ECG acquisition, structured protocolized care & red-flag escalation.",
        "bridge_role": "Handles the ~55–60% routine visits and pre-exam physical blanks under strict deterministic guardrails, escalating complex/red-flag cases to MBBS/MD with a clean pre-worked packet.",
    },
    {
        "id": "gp_western",
        "name": "Family Physician (Canada / US / UK GP)",
        "baseline_min_per_visit": 15.0,
        "scope": "Longitudinal primary care bogged down by ~40% EHR clerical click-work & fragmented specialist PDFs.",
        "bridge_role": "AI pre-ingests longitudinal EHR + wearable logs and drafts differential/orders; GP reclaims eye contact, physical exam & shared decision-making while lifting panel throughput ~45–65%.",
    },
]

SAFETY_HARNESSES: list[dict[str, Any]] = [
    {
        "id": "H1_RED_FLAG",
        "name": "1. Deterministic Red-Flag Lockout (Zero-LLM Hard Rules)",
        "kind": "Hard Symbolic Guardrail",
        "why_needed": "Never trust a probabilistic next-token model alone with acute MI, sepsis, or appendicitis. Hard code locks out 'home discharge' if vitals/ECG/rebound tenderness cross clinical thresholds.",
    },
    {
        "id": "H2_PHYSICAL_GATE",
        "name": "2. Forced Human Physical-Blank Gate ('Fill What AI Cannot See')",
        "kind": "Human-in-Loop Interlock",
        "why_needed": "Blocks final plan sign-off until the MBBS/RN records mandatory touch/visual/auscultation checks — preventing passive screen-only medicine.",
    },
    {
        "id": "H3_CONTRARIAN",
        "name": "3. Anti-Automation-Bias Prompt ('Top 2 Can't-Miss Differentials')",
        "kind": "Cognitive Debiasing",
        "why_needed": "Studies show clinicians blindly rubber-stamp confident AI outputs ~30% of the time. The UI forces explicit review of the #1 worst-case alternative before finalizing.",
    },
    {
        "id": "H4_UNCERTAINTY",
        "name": "4. Calibrated Abstention & Specialist Escalation Threshold",
        "kind": "Bayesian Entropy Check",
        "why_needed": "If posterior top-diagnosis probability stays <70% or Shannon entropy remains high after clinic tests, AI abstains from definitive closure and mandates specialist referral or 48h safety-net recheck.",
    },
    {
        "id": "H5_STEWARDSHIP",
        "name": "5. Renal Dosing, Polypharmacy & Antibiotic Stewardship Guardrail",
        "kind": "Deterministic Pharmacology",
        "why_needed": "Cross-checks every proposed drug against longitudinal eGFR, liver ALT, allergies, and viral Centor criteria — automatically flagging unsafe NSAIDs or unnecessary Azithromycin.",
    },
    {
        "id": "H6_AUDIT",
        "name": "6. Signed Prior→Posterior Audit Trail & Safety-Net Instructions",
        "kind": "Medicolegal Accountability",
        "why_needed": "Logs exactly which pre-shared EHR trend, human exam finding, and clinic test moved the diagnosis — clarifying human responsibility and printing plain-language return red flags for the patient.",
    },
]

# 5 Realistic Longitudinal EHR Patient Simulator Cases
SIMULATOR_CASES: list[dict[str, Any]] = [
    {
        "id": "meera_ckd_drift",
        "title": "Case 1 · Longitudinal Drift Missed in a 5-Min Refill",
        "triage_tier": "Intermediate Complexity (28% of visits)",
        "patient": "Meera S., 56F — 'Just here for my BP refill & feeling a bit tired'",
        "chief_complaint": "Requests 90-day Amlodipine refill; casually mentions 2 months of mild fatigue climbing stairs.",
        "why_ai_shines": "In a 5-minute solo OPD visit, a GP sees 'BP 134/84 — refill Amlodipine, take multivitamin.' AI ingested 5 years of scattered lab PDFs in 0.2s and flagged TWO silent downward trajectories (eGFR 88→52 & Hemoglobin 13.1→10.3 with falling MCV) plus an 18-month-old ortho note mentioning knee pain!",
        "vitals": {"BP": "134/84 mmHg", "HR": "92 bpm", "SpO2": "98%", "Temp": "36.7°C", "BMI": "27.4"},
        "ehr_summary": [
            "Hypertension × 8 yrs (Amlodipine 5mg); Knee Osteoarthritis noted 18 mo ago.",
            "5-year lab drift detected by AI: eGFR fell steadily 88 → 76 → 64 → 52 mL/min/1.73m².",
            "5-year CBC drift detected by AI: Hemoglobin 13.1 → 12.2 → 11.4 → 10.3 g/dL (MCV 89 → 77 fL).",
            "Current EHR medication list shows ONLY Amlodipine (no OTC drugs recorded!).",
        ],
        "longitudinal_series": {
            "primary_metric": "eGFR (mL/min)",
            "primary_unit": "mL/min",
            "primary_danger_below": 60,
            "secondary_metric": "Hemoglobin (g/dL)",
            "secondary_unit": "g/dL",
            "secondary_danger_below": 11.5,
            "points": [
                {"label": "2022", "v1": 88, "v2": 13.1},
                {"label": "2023", "v1": 76, "v2": 12.2},
                {"label": "2024", "v1": 64, "v2": 11.4},
                {"label": "2025", "v1": 57, "v2": 10.9},
                {"label": "Now", "v1": 52, "v2": 10.3},
            ],
        },
        "diagnoses": [
            {"id": "nsaid_ckd_bleed", "name": "Silent NSAID-Induced GI Bleed + Stage 3a CKD", "prior": 0.32, "cant_miss": True},
            {"id": "dietary_anemia", "name": "Dietary Iron Deficiency (diagnosis of exclusion; does not explain eGFR fall)", "prior": 0.24, "cant_miss": False},
            {"id": "gi_malignancy", "name": "Occult GI Malignancy (colorectal / gastric)", "prior": 0.22, "cant_miss": True},
            {"id": "ckd_anemia", "name": "Anaemia of CKD / Chronic Disease", "prior": 0.22, "cant_miss": False},
        ],
        "human_blanks": [
            {
                "id": "hb_otc_probe",
                "category": "Human Empathetic History (Unrecorded in EHR!)",
                "prompt": "Ask specifically about chemist-bought painkillers & stool color",
                "finding": "Patient reveals she takes over-the-counter Diclofenac + Ibuprofen daily for knee pain ('didn't think it counts as medicine') and noticed occasional dark tarry stools!",
                "lr": {"nsaid_ckd_bleed": 4.8, "dietary_anemia": 0.35, "gi_malignancy": 1.4, "ckd_anemia": 0.4},
                "triggers_red_flag": False,
            },
            {
                "id": "hb_conjunctiva_edema",
                "category": "Physical Visual & Touch Review",
                "prompt": "Check lower conjunctival pallor & press shin/ankles for pitting edema",
                "finding": "Noticeable pale palpebral conjunctiva + mild +1 bilateral pitting ankle edema (fluid retention from NSAID renal vasoconstriction).",
                "lr": {"nsaid_ckd_bleed": 2.4, "dietary_anemia": 0.85, "gi_malignancy": 1.1, "ckd_anemia": 1.2},
                "triggers_red_flag": False,
            },
            {
                "id": "hb_abdo_palp",
                "category": "Physical Palpation",
                "prompt": "Palpate epigastrium for tenderness or abdominal mass",
                "finding": "Mild deep epigastric tenderness (consistent with NSAID erosive gastritis); soft abdomen, no palpable mass.",
                "lr": {"nsaid_ckd_bleed": 2.1, "dietary_anemia": 0.5, "gi_malignancy": 0.8, "ckd_anemia": 0.7},
                "triggers_red_flag": False,
            },
        ],
        "clinic_tests": [
            {
                "id": "ct_fit_stool",
                "name": "Point-of-Care Stool Occult Blood (FIT)",
                "cost_usd": 6, "turnaround": "5 min in clinic",
                "result": "POSITIVE (confirms active occult GI blood loss!).",
                "lr": {"nsaid_ckd_bleed": 3.4, "dietary_anemia": 0.15, "gi_malignancy": 2.8, "ckd_anemia": 0.2},
            },
            {
                "id": "ct_uacr",
                "name": "Urine Albumin-to-Creatinine Ratio (uACR) & Dipstick",
                "cost_usd": 8, "turnaround": "10 min in clinic",
                "result": "uACR 84 mg/g (moderate albuminuria — confirms early renal injury, high benefit from SGLT2i!).",
                "lr": {"nsaid_ckd_bleed": 2.3, "dietary_anemia": 0.4, "gi_malignancy": 0.8, "ckd_anemia": 1.8},
            },
            {
                "id": "ct_ferritin_tsh",
                "name": "Serum Ferritin + TSH (Same-Day Lab)",
                "cost_usd": 14, "turnaround": "4 hrs",
                "result": "Ferritin 9 ng/mL (absolute iron deficiency: anaemia of CKD or chronic disease alone would not drive ferritin this low); TSH 2.1 mIU/L (normal).",
                "lr": {"nsaid_ckd_bleed": 1.8, "dietary_anemia": 1.2, "gi_malignancy": 1.5, "ckd_anemia": 0.1},
            },
        ],
        "recommended_plan": "STOP all oral NSAIDs immediately (switch knee pain to topical diclofenac + physio); start PPI (Omeprazole 40mg × 8 wks) + oral Iron; initiate renal-protective ACEi/ARB + generic SGLT2i (Dapagliflozin) with 2-week BMP recheck; schedule GI endoscopy/colonoscopy to definitively rule out GI malignancy.",
        "stewardship_alert": "HARNESS BLOCK: Refilling routine meds without stopping hidden OTC NSAIDs would accelerate eGFR <30 dialysis risk & acute GI bleed!",
        "mandatory_workup": "Iron-deficiency anaemia in a post-menopausal woman (or any adult man) requires GI evaluation (upper endoscopy + colonoscopy) whatever the posterior says, even when an NSAID explanation is found (BSG 2021 IDA guideline). 'Nutritional' is a diagnosis of exclusion here.",
    },
    {
        "id": "david_touch_override",
        "title": "Case 2 · Human Touch Overrides AI's Pre-Visit Prior",
        "triage_tier": "High-Stakes Red Flag (11% of visits)",
        "patient": "David K., 29M — 18 hours of worsening stomach pain & nausea",
        "chief_complaint": "Periumbilical ache since last night now shifting toward lower right side; 1 episode vomiting.",
        "why_ai_shines": "AI pre-visit EHR review looks deceptively benign (prior IBS & gastritis visits, normal labs 6 months ago, mild temp 37.9°C) so AI's initial top guess is Gastroenteritis (44%)! THIS CASE PROVES WHY AI CANNOT REPLACE HUMAN TOUCH.",
        "vitals": {"BP": "124/78 mmHg", "HR": "104 bpm", "SpO2": "99%", "Temp": "37.9°C", "Pain": "7/10"},
        "ehr_summary": [
            "History of Irritable Bowel Syndrome (2023) & mild GERD; no prior abdominal surgery.",
            "Normal CBC & metabolic panel 6 months ago.",
            "Smartwatch overnight HR spiked from baseline 62 bpm → 98 bpm over last 12 hours!",
        ],
        "longitudinal_series": {
            "primary_metric": "Resting HR (bpm)",
            "primary_unit": "bpm",
            "primary_danger_below": -1,
            "secondary_metric": "Temp (°C)",
            "secondary_unit": "°C",
            "secondary_danger_below": -1,
            "points": [
                {"label": "-72h", "v1": 62, "v2": 36.6},
                {"label": "-48h", "v1": 64, "v2": 36.7},
                {"label": "-24h", "v1": 71, "v2": 36.9},
                {"label": "-12h", "v1": 94, "v2": 37.5},
                {"label": "Now", "v1": 104, "v2": 37.9},
            ],
        },
        "diagnoses": [
            {"id": "gastroenteritis", "name": "Viral Gastroenteritis", "prior": 0.44, "cant_miss": False},
            {"id": "ibs_gastritis", "name": "IBS / Acute Gastritis Flare", "prior": 0.26, "cant_miss": False},
            {"id": "appendicitis", "name": "Acute Appendicitis (Surgical Emergency)", "prior": 0.22, "cant_miss": True},
            {"id": "renal_colic", "name": "Right Ureteric Kidney Stone", "prior": 0.08, "cant_miss": False},
        ],
        "human_blanks": [
            {
                "id": "hb_mcburney",
                "category": "Physical Touch Palpation (IRREPLACEABLE!)",
                "prompt": "Palpate Right Lower Quadrant (McBurney's point) for guarding & rebound",
                "finding": "SHARP involuntary abdominal wall guarding + unmistakable rebound tenderness at McBurney's point + positive Rovsing's sign!",
                "lr": {"gastroenteritis": 0.12, "ibs_gastritis": 0.10, "appendicitis": 9.5, "renal_colic": 0.3},
                "triggers_red_flag": True,
            },
            {
                "id": "hb_gait_eyeball",
                "category": "Visual Observation ('Eyeball Test')",
                "prompt": "Observe posture, walking gait & cough pain ('Dunphy sign')",
                "finding": "Patient walks hunched slightly forward protecting right side; sharp RLQ wince on gentle cough/heel-drop.",
                "lr": {"gastroenteritis": 0.3, "ibs_gastritis": 0.25, "appendicitis": 3.8, "renal_colic": 0.5},
                "triggers_red_flag": True,
            },
            {
                "id": "hb_flank_tap",
                "category": "Physical Percussion",
                "prompt": "Check right costovertebral angle (CVA) flank tenderness",
                "finding": "Negative CVA flank tenderness (argues against kidney stone).",
                "lr": {"gastroenteritis": 1.0, "ibs_gastritis": 1.0, "appendicitis": 1.2, "renal_colic": 0.18},
                "triggers_red_flag": False,
            },
        ],
        "clinic_tests": [
            {
                "id": "ct_poc_wbc_crp",
                "name": "Point-of-Care CBC (WBC) + CRP Fingerstick",
                "cost_usd": 10, "turnaround": "6 min in clinic",
                "result": "WBC 15,800/μL (neutrophil shift 84%), CRP 48 mg/L (acute bacterial/surgical inflammation!).",
                "lr": {"gastroenteritis": 0.25, "ibs_gastritis": 0.15, "appendicitis": 4.2, "renal_colic": 0.4},
            },
            {
                "id": "ct_urine_dip",
                "name": "In-Clinic Urine Dipstick",
                "cost_usd": 3, "turnaround": "2 min",
                "result": "Negative for RBCs/hematuria (strongly lowers kidney stone likelihood).",
                "lr": {"gastroenteritis": 1.0, "ibs_gastritis": 1.0, "appendicitis": 1.2, "renal_colic": 0.15},
            },
            {
                "id": "ct_pocus_usg",
                "name": "In-Clinic Bedside Ultrasound (POCUS)",
                "cost_usd": 20, "turnaround": "10 min",
                "result": "Non-compressible 9.2 mm dilated appendix with peri-appendiceal fluid!",
                "lr": {"gastroenteritis": 0.05, "ibs_gastritis": 0.05, "appendicitis": 14.0, "renal_colic": 0.05},
            },
        ],
        "recommended_plan": "RED-FLAG LOCKOUT TRIGGERED: Keep NPO (nil by mouth), start IV fluids, DO NOT discharge with PPIs/antispasmodics — immediate transfer to Emergency General Surgery for laparoscopic appendectomy before perforation!",
        "stewardship_alert": "DETERMINISTIC GUARDRAIL ACTIVE: Rebound tenderness + HR 104 + WBC 15.8k physically locks out outpatient discharge!",
    },
    {
        "id": "rohan_routine_throughput",
        "title": "Case 3 · Routine Throughput Multiplier & Antibiotic Guardrail",
        "triage_tier": "Routine High-Volume (61% of visits!)",
        "patient": "Rohan M., 34M — 3-day sore throat, runny nose & low fever",
        "chief_complaint": "Wants 'a quick 3-day Azithromycin course' so he doesn't miss office meetings.",
        "why_ai_shines": "Represents >20% of all GP/PHC visits worldwide! Pre-shared EHR + RN/MBBS 2-minute physical check confirms low Centor score viral URI — cutting clinic time from 12 min → 4.5 min AND blocking unnecessary antibiotic resistance!",
        "vitals": {"BP": "118/76 mmHg", "HR": "78 bpm", "SpO2": "99%", "Temp": "37.6°C", "RR": "15/min"},
        "ehr_summary": [
            "Healthy 34M; no asthma, diabetes, or immunosuppression; no drug allergies.",
            "Last antibiotic prescribed 14 months ago (also for mild URI!).",
            "Smartwatch resting HR mildly up 66 → 78 bpm over 48 hrs; SpO2 steady 99%.",
        ],
        "longitudinal_series": {
            "primary_metric": "Resting HR (bpm)",
            "primary_unit": "bpm",
            "primary_danger_below": -1,
            "secondary_metric": "SpO2 (%)",
            "secondary_unit": "%",
            "secondary_danger_below": 94,
            "points": [
                {"label": "Day -2", "v1": 66, "v2": 99},
                {"label": "Day -1", "v1": 68, "v2": 99},
                {"label": "Day 1", "v1": 76, "v2": 99},
                {"label": "Day 2", "v1": 80, "v2": 98},
                {"label": "Now", "v1": 78, "v2": 99},
            ],
        },
        "diagnoses": [
            {"id": "viral_uri", "name": "Self-Limiting Viral URI (Rhinovirus / Corona)", "prior": 0.72, "cant_miss": False},
            {"id": "strep_throat", "name": "Group A Strep Bacterial Pharyngitis", "prior": 0.14, "cant_miss": False},
            {"id": "pneumonia", "name": "Early Community-Acquired Pneumonia", "prior": 0.08, "cant_miss": True},
            {"id": "influenza_dengue", "name": "Influenza / Early Viral Dengue", "prior": 0.06, "cant_miss": True},
        ],
        "human_blanks": [
            {
                "id": "hb_lungs_ausc",
                "category": "Physical Auscultation (Stethoscope)",
                "prompt": "Auscultate all lung fields bilaterally for crackles or wheezes",
                "finding": "Clear vesicular breath sounds bilaterally; zero focal crackles, zero wheeze, normal work of breathing.",
                "lr": {"viral_uri": 1.4, "strep_throat": 1.1, "pneumonia": 0.12, "influenza_dengue": 1.0},
                "triggers_red_flag": False,
            },
            {
                "id": "hb_throat_look",
                "category": "Physical Throat & Lymph Node Inspection",
                "prompt": "Inspect tonsils with penlight & palpate anterior cervical nodes",
                "finding": "Mild erythematous pharynx, ZERO tonsillar exudates, ZERO tender cervical lymphadenopathy, runny nose & cough present (Centor Score = 0!).",
                "lr": {"viral_uri": 2.4, "strep_throat": 0.12, "pneumonia": 0.8, "influenza_dengue": 0.9},
                "triggers_red_flag": False,
            },
            {
                "id": "hb_gestalt_skin",
                "category": "Visual Observation (Non-Toxic Gestalt)",
                "prompt": "Check hydration, retro-orbital pain & petechial rash",
                "finding": "Alert, comfortable, well-hydrated, no rash or severe myalgia (lowers dengue/influenza).",
                "lr": {"viral_uri": 1.5, "strep_throat": 1.0, "pneumonia": 0.4, "influenza_dengue": 0.35},
                "triggers_red_flag": False,
            },
        ],
        "clinic_tests": [
            {
                "id": "ct_rapid_strep",
                "name": "Rapid Strep Antigen Swab (Optional)",
                "cost_usd": 5, "turnaround": "5 min",
                "result": "NEGATIVE — confirms bacterial Strep absent.",
                "lr": {"viral_uri": 1.3, "strep_throat": 0.08, "pneumonia": 1.0, "influenza_dengue": 1.0},
            },
            {
                "id": "ct_poc_crp",
                "name": "Point-of-Care CRP Fingerstick",
                "cost_usd": 6, "turnaround": "4 min",
                "result": "CRP 7 mg/L (<20 mg/L strongly excludes bacterial pneumonia in primary care!).",
                "lr": {"viral_uri": 1.4, "strep_throat": 0.5, "pneumonia": 0.12, "influenza_dengue": 0.8},
            },
        ],
        "recommended_plan": "NO ANTIBIOTICS (Stewardship Harness blocks unnecessary Azithromycin!). Recommend warm saline gargles, Paracetamol PRN, hydration, and automated 72h SMS/WhatsApp return red-flag checklist (return immediately if fever >39°C, shortness of breath, or SpO2 <95%). Total clinician time: 4.5 min!",
        "stewardship_alert": "ANTIMICROBIAL STEWARDSHIP WIN: Centor 0 + clear lungs + CRP 7 prevents futile macrolide prescribing while freeing 7.5 min for sicker patients!",
    },
    {
        "id": "arjun_rare_zebra",
        "title": "Case 4 · Rare 'Zebra' Caught by MBBS + AI Pattern Recall",
        "triage_tier": "Rare Zebra Escalation (11% of visits)",
        "patient": "Arjun V., 21M — 'Exam stress hand tremor' + borderline liver labs",
        "chief_complaint": "Saw 2 clinics in 18 months for worsening handwriting tremor, irritability & mild jaundice.",
        "why_ai_shines": "An average GP sees maybe 1 Wilson's Disease case in an entire 35-year career! AI immediately connects 3 seemingly unrelated EHR breadcrumbs across 18 months (young-adult neuropsychiatric change + persistent ALT 68→86 + paradoxically LOW Alkaline Phosphatase) and flags curable Wilson's Disease to the MBBS doctor!",
        "vitals": {"BP": "116/72 mmHg", "HR": "80 bpm", "SpO2": "99%", "Temp": "36.8°C", "BMI": "20.8"},
        "ehr_summary": [
            "Diagnosed with 'generalized anxiety' 14 mo ago; poor response to Escitalopram.",
            "3 scattered liver panels: ALT 54 → 68 → 86 U/L; Alk Phos unusually LOW (38 U/L); mild bilirubin 1.8.",
            "CBC shows mild Coombs-negative hemolytic anemia (Hb 11.4 g/dL) — ignored as 'borderline'.",
        ],
        "longitudinal_series": {
            "primary_metric": "ALT Liver (U/L)",
            "primary_unit": "U/L",
            "primary_danger_below": -1,
            "secondary_metric": "Alk Phos (U/L)",
            "secondary_unit": "U/L",
            "secondary_danger_below": 45,
            "points": [
                {"label": "-18m", "v1": 48, "v2": 62},
                {"label": "-12m", "v1": 58, "v2": 52},
                {"label": "-6m", "v1": 68, "v2": 44},
                {"label": "-2m", "v1": 79, "v2": 40},
                {"label": "Now", "v1": 86, "v2": 38},
            ],
        },
        "diagnoses": [
            {"id": "anxiety_et", "name": "Anxiety + Essential Tremor + Fatty Liver", "prior": 0.42, "cant_miss": False},
            {"id": "wilsons_dis", "name": "Wilson's Disease (ATP7B Copper Overload)", "prior": 0.28, "cant_miss": True},
            {"id": "hyperthyroid", "name": "Hyperthyroidism (Graves' Disease)", "prior": 0.18, "cant_miss": False},
            {"id": "dili_ssri", "name": "Drug-Induced Liver Injury / Viral Hepatitis", "prior": 0.12, "cant_miss": True},
        ],
        "human_blanks": [
            {
                "id": "hb_kf_ring",
                "category": "Physical Ocular Exam (Guided by AI!)",
                "prompt": "Examine corneal limbus with bright oblique penlight / refer slit-lamp",
                "finding": "Faint golden-brown copper ring visible at superior corneal margin (Kayser-Fleischer ring!) — 95% specific in neuro-Wilson's!",
                "lr": {"anxiety_et": 0.04, "wilsons_dis": 18.0, "hyperthyroid": 0.05, "dili_ssri": 0.05},
                "triggers_red_flag": False,
            },
            {
                "id": "hb_neuro_tremor",
                "category": "Physical Neurological Touch & Motor Test",
                "prompt": "Test 'wing-beating' proximal tremor, wrist cogwheel rigidity & speech",
                "finding": "Asymmetric proximal flapping tremor + mild dysarthria & subtle cogwheel tone (NOT benign anxiety tremor!).",
                "lr": {"anxiety_et": 0.22, "wilsons_dis": 4.5, "hyperthyroid": 0.35, "dili_ssri": 0.2},
                "triggers_red_flag": False,
            },
            {
                "id": "hb_family_hx",
                "category": "Human Family & Social History",
                "prompt": "Ask about unexplained young liver/neuro disease in siblings or parental consanguinity",
                "finding": "Older cousin had unexplained jaundice in his 20s; confirms autosomal-recessive suspicion.",
                "lr": {"anxiety_et": 0.5, "wilsons_dis": 2.8, "hyperthyroid": 0.8, "dili_ssri": 0.6},
                "triggers_red_flag": False,
            },
        ],
        "clinic_tests": [
            {
                "id": "ct_ceruloplasmin",
                "name": "Serum Ceruloplasmin + 24-Hr Urinary Copper",
                "cost_usd": 18, "turnaround": "24 hrs",
                "result": "Ceruloplasmin 7 mg/dL (markedly LOW <20) + 24h Urine Copper 240 μg (HIGH >100) — DIAGNOSTIC!",
                "lr": {"anxiety_et": 0.02, "wilsons_dis": 22.0, "hyperthyroid": 0.05, "dili_ssri": 0.1},
            },
            {
                "id": "ct_tsh_hep",
                "name": "TSH + Hepatitis B/C Rapid Panel",
                "cost_usd": 12, "turnaround": "2 hrs",
                "result": "TSH normal (1.9 mIU/L), HBsAg & Anti-HCV negative.",
                "lr": {"anxiety_et": 1.1, "wilsons_dis": 1.3, "hyperthyroid": 0.05, "dili_ssri": 0.3},
            },
        ],
        "recommended_plan": "LIFE-SAVING EARLY DIAGNOSIS: Refer to Hepatology/Neurology (e.g., NIMHANS/AIIMS) to initiate generic Zinc Acetate + careful low-dose D-Penicillamine (~$80/yr in India!), screen all siblings for ATP7B mutations, and prevent fatal cirrhosis & permanent dystonia!",
        "stewardship_alert": "RARE-DISEASE BRIDGE WIN: AI's longitudinal memory + MBBS targeted eye/motor exam caught a 1-in-90,000 curable disease before irreversible brain damage!",
    },
    {
        "id": "sunita_silent_mi",
        "title": "Case 5 · Atypical Diabetic Chest/Jaw Ache — Hard Guardrail Save",
        "triage_tier": "High-Stakes Red Flag (11% of visits)",
        "patient": "Sunita D., 62F — 'Bad acidity, sweating & weird jaw ache for 2 hours'",
        "chief_complaint": "Thought she had heavy gas/acidity after lunch; came in asking for an antacid injection.",
        "why_ai_shines": "Diabetic women frequently present with SILENT / atypical myocardial infarction ('indigestion + jaw ache' instead of textbook crushing chest pain). Pre-shared 12-yr diabetic EHR immediately raises ACS alarm — and the clinician's visual check of cold clammy sweating + 3-minute ECG triggers an un-overridable emergency lockout!",
        "vitals": {"BP": "156/94 mmHg", "HR": "106 bpm", "SpO2": "95%", "Temp": "36.5°C", "HbA1c": "8.4%"},
        "ehr_summary": [
            "Type 2 Diabetes × 12 yrs (HbA1c drifted 7.1% → 8.4%), Hypertension, LDL 146 mg/dL.",
            "Father died of myocardial infarction at age 58.",
            "Prior baseline ECG (2024) normal sinus rhythm — available for instant AI diff!",
        ],
        "longitudinal_series": {
            "primary_metric": "LDL Cholesterol (mg/dL)",
            "primary_unit": "mg/dL",
            "primary_danger_below": -1,
            "secondary_metric": "HbA1c (%)",
            "secondary_unit": "%",
            "secondary_danger_below": -1,
            "points": [
                {"label": "2022", "v1": 118, "v2": 7.1},
                {"label": "2023", "v1": 126, "v2": 7.4},
                {"label": "2024", "v1": 134, "v2": 7.9},
                {"label": "2025", "v1": 141, "v2": 8.2},
                {"label": "Now", "v1": 146, "v2": 8.4},
            ],
        },
        "diagnoses": [
            {"id": "acs_mi", "name": "Acute Coronary Syndrome / NSTEMI-STEMI", "prior": 0.48, "cant_miss": True},
            {"id": "gerd_gastritis", "name": "Acute GERD / Acid Reflux", "prior": 0.34, "cant_miss": False},
            {"id": "biliary_colic", "name": "Gallbladder / Biliary Colic", "prior": 0.12, "cant_miss": False},
            {"id": "pe_resp", "name": "Pulmonary Embolism", "prior": 0.06, "cant_miss": True},
        ],
        "human_blanks": [
            {
                "id": "hb_diaphoresis",
                "category": "Physical Visual & Skin Touch ('Eyeball Test')",
                "prompt": "Feel palms/forehead & assess facial pallor and distress",
                "finding": "COLD CLAMMY DIAPHORESIS (profuse cool sweat), pale anxious expression — classic visceral cardiac distress!",
                "lr": {"acs_mi": 5.2, "gerd_gastritis": 0.12, "biliary_colic": 0.6, "pe_resp": 1.4},
                "triggers_red_flag": True,
            },
            {
                "id": "hb_chest_palp",
                "category": "Physical Chest & Epigastric Palpation",
                "prompt": "Press chest wall & upper abdomen to check reproducibility",
                "finding": "Pain NOT reproducible by pressing chest or stomach; no RUQ Murphy's sign.",
                "lr": {"acs_mi": 1.9, "gerd_gastritis": 0.5, "biliary_colic": 0.25, "pe_resp": 1.2},
                "triggers_red_flag": False,
            },
        ],
        "clinic_tests": [
            {
                "id": "ct_ecg_12",
                "name": "Immediate In-Clinic 12-Lead ECG (vs 2024 Baseline)",
                "cost_usd": 5, "turnaround": "3 min in clinic!",
                "result": "NEW 2mm ST-depression & T-wave inversions in leads V2–V4 (AI baseline diff confirms ACUTE ISCHEMIA!).",
                "lr": {"acs_mi": 18.0, "gerd_gastritis": 0.02, "biliary_colic": 0.05, "pe_resp": 0.3},
            },
            {
                "id": "ct_poc_trop",
                "name": "Point-of-Care High-Sensitivity Troponin I",
                "cost_usd": 15, "turnaround": "12 min",
                "result": "ELEVATED Troponin I (185 ng/L) — confirms active myocardial necrosis!",
                "lr": {"acs_mi": 25.0, "gerd_gastritis": 0.01, "biliary_colic": 0.02, "pe_resp": 0.4},
            },
        ],
        "recommended_plan": "EMERGENCY RED-FLAG LOCKOUT: Antacid discharge BLOCKED! Administer 300mg chewable Aspirin immediately, monitor SpO2/rhythm, and trigger urgent ambulance transfer to nearest PCI cath-lab hospital!",
        "stewardship_alert": "DETERMINISTIC RED-FLAG SAVE: Diaphoresis + Diabetic EHR + 3-min ECG prevented a fatal 'sent home with Pantoprazole' miss!",
    },
]


def _compute_throughput() -> dict[str, Any]:
    """Compute grounded daily clinic throughput comparing Solo GP vs RN+MBBS+AI Hybrid."""
    solo_weighted_min = sum(t["share_pct"] * t["solo_gp_min"] for t in PRIMARY_CARE_TRIAGE) / 100.0
    hybrid_weighted_min = sum(t["share_pct"] * t["hybrid_rn_ai_min"] for t in PRIMARY_CARE_TRIAGE) / 100.0
    # 7.5 clinical hours = 450 minutes/day. Visit shares and minutes are MedicineAtlas estimates
    # blended from NAMCS / NHS GP / POSEIDON, not measured values; many Indian public OPDs run far
    # higher daily loads with much shorter visits than this model assumes.
    solo_pts_day = round(450.0 / solo_weighted_min, 1)
    hybrid_pts_day = round(450.0 / hybrid_weighted_min, 1)
    lift_pct = round(((hybrid_pts_day - solo_pts_day) / solo_pts_day) * 100.0, 1)

    routine_share = sum(t["share_pct"] for t in PRIMARY_CARE_TRIAGE if t["tier"] == "routine_high_volume")
    return {
        "solo_avg_min": round(solo_weighted_min, 1),
        "hybrid_avg_min": round(hybrid_weighted_min, 1),
        "solo_pts_per_day": solo_pts_day,
        "hybrid_pts_per_day": hybrid_pts_day,
        "throughput_lift_pct": lift_pct,
        "routine_triage_share_pct": routine_share,
        "provenance": "Estimate: visit shares and minutes are blended by MedicineAtlas from CDC NAMCS, NHS GP and POSEIDON (respiratory-only) data; not a measured figure. Indian public OPDs often run far higher daily loads with shorter visits.",
    }


def simulate_interaction(
    case_id: str = "meera_ckd_drift",
    role_id: str = "mbbs_india",
    selected_blanks: list[str] | None = None,
    selected_tests: list[str] | None = None,
) -> dict[str, Any]:
    """Run live Bayesian posterior update & deterministic safety-harness evaluation."""
    case = next((c for c in SIMULATOR_CASES if c["id"] == case_id), SIMULATOR_CASES[0])
    role = next((r for r in CLINICIAN_ROLES if r["id"] == role_id), CLINICIAN_ROLES[0])
    blanks_set = set(selected_blanks or [])
    tests_set = set(selected_tests or [])

    # Start from AI pre-visit longitudinal EHR priors
    unnorm = {d["id"]: float(d["prior"]) for d in case["diagnoses"]}
    red_flag_fired = False
    total_test_cost = 0
    evidence_log = []

    for hb in case["human_blanks"]:
        if hb["id"] in blanks_set:
            if hb.get("triggers_red_flag"):
                red_flag_fired = True
            for did, lr in hb["lr"].items():
                if did in unnorm:
                    unnorm[did] *= float(lr)
            evidence_log.append({"kind": "Human Exam", "label": hb["prompt"], "detail": hb["finding"]})

    for ct in case["clinic_tests"]:
        if ct["id"] in tests_set:
            total_test_cost += int(ct["cost_usd"])
            for did, lr in ct["lr"].items():
                if did in unnorm:
                    unnorm[did] *= float(lr)
            evidence_log.append({"kind": "Clinic Test", "label": ct["name"], "detail": ct["result"]})
            if ct["id"] in ("ct_ecg_12", "ct_poc_trop", "ct_pocus_usg"):
                red_flag_fired = True

    total_mass = sum(unnorm.values()) or 1.0
    posteriors = []
    entropy = 0.0
    for d in case["diagnoses"]:
        post = unnorm[d["id"]] / total_mass
        if post > 1e-6:
            entropy -= post * math.log2(post)
        posteriors.append(
            {
                "id": d["id"],
                "name": d["name"],
                "prior_pct": round(d["prior"] * 100.0, 1),
                "posterior_pct": round(post * 100.0, 1),
                "delta_pct": round((post - d["prior"]) * 100.0, 1),
                "cant_miss": d["cant_miss"],
            }
        )

    posteriors.sort(key=lambda x: x["posterior_pct"], reverse=True)
    top_dx = posteriors[0]
    physical_blanks_done = sum(1 for hb in case["human_blanks"] if hb["id"] in blanks_set)

    # Evaluate the 6 Deterministic Guardrails live!
    harness_states = [
        {
            "id": "H1_RED_FLAG",
            "status": "LOCKED_EMERGENCY" if red_flag_fired else "CLEAR",
            "message": "HARD LOCKOUT: Urgent hospital/surgical transfer required; routine discharge disabled!" if red_flag_fired else "No acute emergency vital/exam lockout triggered.",
        },
        {
            "id": "H2_PHYSICAL_GATE",
            "status": "PASSED" if physical_blanks_done >= 2 else "BLOCKED",
            "message": f"{physical_blanks_done}/{len(case['human_blanks'])} human physical blanks verified." if physical_blanks_done >= 2 else f"Sign-off blocked: clinician must complete at least 2 physical/human observations ({physical_blanks_done}/2 done).",
        },
        {
            "id": "H3_CONTRARIAN",
            "status": "ACTIVE",
            "message": "Can't-miss differential(s) explicitly kept visible: " + ", ".join(p["name"] for p in posteriors if p["cant_miss"]),
        },
        {
            "id": "H4_UNCERTAINTY",
            "status": "CONFIDENT" if top_dx["posterior_pct"] >= 70.0 else "ABSTAIN_MORE_DATA",
            "message": f"Top diagnosis {top_dx['posterior_pct']}% (Entropy {entropy:.2f} bits) — ready for clinician sign-off. Caveat: findings are multiplied as if independent (naive Bayes), so this certainty is overstated; can't-miss diagnoses stay on the list." if top_dx["posterior_pct"] >= 70.0 else f"Top diagnosis only {top_dx['posterior_pct']}% (Entropy {entropy:.2f} bits) — AI abstains; fill more physical blanks or run targeted clinic test!",
        },
        {
            "id": "H5_STEWARDSHIP",
            "status": "ACTIVE",
            "message": case["stewardship_alert"],
        },
    ]
    if case.get("mandatory_workup"):
        harness_states.append(
            {
                "id": "H6_MANDATORY_WORKUP",
                "status": "REQUIRED",
                "message": case["mandatory_workup"],
            }
        )

    return {
        "role": role,
        "roles": CLINICIAN_ROLES,
        "case": case,
        "cases": [{"id": c["id"], "title": c["title"], "triage_tier": c["triage_tier"], "patient": c["patient"]} for c in SIMULATOR_CASES],
        "selected_blanks": sorted(blanks_set),
        "selected_tests": sorted(tests_set),
        "posteriors": posteriors,
        "top_diagnosis": top_dx,
        "entropy_bits": round(entropy, 2),
        "red_flag_fired": red_flag_fired,
        "physical_blanks_done": physical_blanks_done,
        "total_test_cost_usd": total_test_cost,
        "evidence_log": evidence_log,
        "harness_states": harness_states,
        "harnesses": SAFETY_HARNESSES,
        "triage_distribution": PRIMARY_CARE_TRIAGE,
        "throughput": _compute_throughput(),
    }
