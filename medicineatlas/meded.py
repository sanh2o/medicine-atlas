"""Sub-Dashboard 12: how doctors are made (/med-school).

What medical students learn year by year (India MBBS under NMC CBME, US MD, UK MBBS/MBChB), what comes after
(internship, residency, super-specialty), and how 19 specialties differ, with one illustrative case each.
basis: sourced (official/primary page linked) · reported (secondary or typical figures that vary by programme) ·
editorial (MedicineAtlas judgement, e.g. positions on the specialty map) · illustrative (made-up teaching case).
Educational overview, not career or clinical advice.
"""
from __future__ import annotations

SOURCES = {
    "nmc_cbme": "https://medicaldialogues.in/health-news/nmc/mbbs-curriculum-nmc-releases-cbme-guidelines-2024-details-134177",
    "nmc": "https://www.nmc.org.in/",
    "next": "https://en.wikipedia.org/wiki/National_Exit_Test",
    "usmle": "https://www.usmle.org/",
    "nrmp": "https://www.nrmp.org/",
    "acgme": "https://www.acgme.org/",
    "ukmla": "https://www.gmc-uk.org/education/medical-licensing-assessment",
    "ukfpo": "https://foundationprogramme.nhs.uk/",
    "nhs_careers": "https://www.healthcareers.nhs.uk/",
}

# Ordered stages (an ordinal scale, drawn light → dark)
STAGES = [
    {"id": "premed", "label": "Pre-medical / college"},
    {"id": "preclin", "label": "Pre-clinical science"},
    {"id": "clin", "label": "Clinical years"},
    {"id": "intern", "label": "Internship / foundation"},
    {"id": "res", "label": "Residency / specialty training"},
    {"id": "super", "label": "Super-specialty / fellowship"},
]

# Segments in years after leaving school (age ≈ 17–18). Typical paths; many people take longer.
ROADS = [
    {"id": "india", "label": "India", "segments": [
        {"stage": "preclin", "a": 0, "b": 1, "name": "MBBS Phase I", "text": "Anatomy, physiology, biochemistry; one-week foundation course; early clinical exposure; family adoption programme begins."},
        {"stage": "clin", "a": 1, "b": 2, "name": "MBBS Phase II", "text": "Pathology, pharmacology, microbiology; ward postings begin in the afternoons."},
        {"stage": "clin", "a": 2, "b": 4.5, "name": "MBBS Phase III (parts 1 and 2)", "text": "Community medicine, forensic medicine, ENT, ophthalmology; then medicine, surgery, obstetrics and gynaecology, paediatrics and their allied subjects."},
        {"stage": "intern", "a": 4.5, "b": 5.5, "name": "Compulsory rotating internship", "text": "One year across departments, including a rural/community posting; provisional registration until it is complete."},
        {"stage": "res", "a": 6, "b": 9, "name": "MD / MS / DNB (3 years)", "text": "Entry by NEET-PG rank (NExT is planned to replace it but is deferred). Many spend 6–24 months preparing for the exam first. A thesis is required."},
        {"stage": "super", "a": 9.5, "b": 12.5, "name": "DM / MCh (3 years)", "text": "Super-specialty (cardiology, neurology, neurosurgery…) by NEET-SS rank."},
    ], "exams": [
        {"at": 0, "name": "NEET-UG", "text": "National entrance exam for MBBS seats, taken after Class 12 (more than 2 million candidates a year)."},
        {"at": 4.5, "name": "Final MBBS", "text": "University exams at the end of each phase; NExT Step 1 is meant to replace the final exam and NEET-PG once implemented."},
        {"at": 6, "name": "NEET-PG", "text": "Rank decides which specialty and which college. Clinical branches with good private practice (radiology, dermatology, medicine) fill first."},
        {"at": 9.5, "name": "NEET-SS", "text": "Entrance exam for DM/MCh seats."},
    ]},
    {"id": "us", "label": "United States", "segments": [
        {"stage": "premed", "a": 0, "b": 4, "name": "College (pre-med)", "text": "A bachelor's degree in any subject plus prerequisite sciences; research and clinical volunteering count for admission."},
        {"stage": "preclin", "a": 4, "b": 5.5, "name": "MD years 1–2 (often 18 months)", "text": "Organ-system blocks that teach normal and abnormal together; doctoring and communication courses."},
        {"stage": "clin", "a": 5.5, "b": 8, "name": "Core clerkships and sub-internships", "text": "Internal medicine, surgery, paediatrics, OB/GYN, psychiatry, family medicine, neurology; then a sub-internship acting as an intern, electives and away rotations."},
        {"stage": "res", "a": 8, "b": 11, "name": "Residency (3–7 years)", "text": "Internal medicine 3, general surgery 5, neurosurgery 7. The first year (PGY-1) is the intern year."},
        {"stage": "super", "a": 11, "b": 14, "name": "Fellowship (1–3 years)", "text": "Cardiology, gastroenterology, oncology, etc. after internal medicine; surgical fellowships after surgery."},
    ], "exams": [
        {"at": 3.5, "name": "MCAT", "text": "Admission test for MD/DO programmes."},
        {"at": 5.5, "name": "USMLE Step 1", "text": "Basic-science licensing exam, pass/fail since January 2022."},
        {"at": 7, "name": "Step 2 CK", "text": "Clinical-knowledge exam; its score now weighs heavily in residency selection."},
        {"at": 8, "name": "The Match", "text": "NRMP algorithm matches graduates to residency programmes each March."},
        {"at": 9, "name": "Step 3 → boards", "text": "Final licensing step in residency; specialty board certification after training."},
    ]},
    {"id": "uk", "label": "United Kingdom", "segments": [
        {"stage": "preclin", "a": 0, "b": 2, "name": "Medical school years 1–2", "text": "Science and clinical skills, often integrated by system; many schools use problem-based learning."},
        {"stage": "clin", "a": 2, "b": 5, "name": "Medical school years 3–5", "text": "Hospital and GP placements; optional intercalated degree (+1 year); 4-year graduate-entry courses exist."},
        {"stage": "intern", "a": 5, "b": 7, "name": "Foundation Programme FY1–FY2", "text": "FY1 with provisional registration, full GMC registration after FY1; rotations of about four months each."},
        {"stage": "res", "a": 7, "b": 10, "name": "Core / run-through training", "text": "GP 3 years; internal medicine training 3 years; core surgical training 2 years; some specialties are run-through."},
        {"stage": "super", "a": 10, "b": 14, "name": "Higher specialty training to CCT", "text": "ST3+ years leading to the Certificate of Completion of Training and consultant posts."},
    ], "exams": [
        {"at": 0, "name": "UCAT + A-levels", "text": "Aptitude test and school grades for entry."},
        {"at": 5, "name": "UKMLA", "text": "UK Medical Licensing Assessment, required of UK graduates from 2024/25."},
        {"at": 8, "name": "Royal College exams", "text": "MRCP, MRCS, MRCGP, FRCR and others during training."},
    ]},
]

# What fills each year — India MBBS under CBME. Columns: Phase I, II, III-1, III-2, internship.
# 3 = taught and examined that phase · 2 = substantial teaching / postings · 1 = introduced or continuing · 0 = none
PHASES = ["Phase I (yr 1)", "Phase II (yr 2)", "Phase III-1 (yr 3)", "Phase III-2 (yr 4–4.5)", "Internship (yr 5)"]
SUBJECTS = [
    {"name": "Anatomy", "kind": "Normal body", "w": [3, 0, 0, 0, 0], "eg": "Dissecting the brachial plexus, so a broken humerus with a dropped wrist points at the radial nerve."},
    {"name": "Physiology", "kind": "Normal body", "w": [3, 0, 0, 0, 0], "eg": "Why a standing person does not faint: baroreceptors, heart rate and vessel tone in a feedback loop."},
    {"name": "Biochemistry", "kind": "Normal body", "w": [3, 0, 0, 0, 0], "eg": "Reading a lipid profile and knowing which pathway each number comes from."},
    {"name": "Pathology", "kind": "Disease mechanisms", "w": [0, 3, 1, 1, 0], "eg": "Looking at a liver biopsy under the microscope and naming fatty change versus cirrhosis."},
    {"name": "Microbiology", "kind": "Disease mechanisms", "w": [0, 3, 1, 0, 0], "eg": "Gram-staining a sputum sample, and why TB needs a different stain."},
    {"name": "Pharmacology", "kind": "Disease mechanisms", "w": [0, 3, 1, 1, 1], "eg": "Writing a safe prescription; why paracetamol overdose damages the liver hours later."},
    {"name": "Forensic medicine & toxicology", "kind": "Population & law", "w": [0, 2, 3, 0, 1], "eg": "Writing an injury certificate, and attending a post-mortem."},
    {"name": "Community medicine", "kind": "Population & law", "w": [1, 2, 3, 0, 2], "eg": "Following an adopted family for years; calculating a village's vaccination coverage."},
    {"name": "Ophthalmology", "kind": "Clinical: smaller subjects", "w": [0, 1, 3, 0, 1], "eg": "Using a direct ophthalmoscope to see diabetic changes in the retina."},
    {"name": "ENT", "kind": "Clinical: smaller subjects", "w": [0, 1, 3, 0, 1], "eg": "Telling a harmless earwax plug from a perforated eardrum with an otoscope."},
    {"name": "General medicine", "kind": "Clinical: major subjects", "w": [1, 2, 2, 3, 3], "eg": "Taking a 30-minute history from a breathless patient and presenting it on the ward round."},
    {"name": "General surgery", "kind": "Clinical: major subjects", "w": [1, 2, 2, 3, 3], "eg": "Examining a lump in the neck; scrubbing in to hold retractors for a hernia repair."},
    {"name": "Obstetrics & gynaecology", "kind": "Clinical: major subjects", "w": [0, 2, 2, 3, 3], "eg": "Monitoring a woman in labour on the partograph and assisting a normal delivery."},
    {"name": "Paediatrics", "kind": "Clinical: major subjects", "w": [0, 1, 2, 3, 2], "eg": "Plotting a child on a growth chart and spotting malnutrition early."},
    {"name": "Orthopaedics", "kind": "Clinical: allied", "w": [0, 1, 1, 3, 1], "eg": "Splinting a fracture and checking the pulse below it."},
    {"name": "Psychiatry", "kind": "Clinical: allied", "w": [0, 1, 1, 3, 1], "eg": "Asking about suicide safely and directly."},
    {"name": "Dermatology", "kind": "Clinical: allied", "w": [0, 1, 1, 3, 1], "eg": "Telling scabies from eczema by where the rash is."},
    {"name": "Anaesthesiology", "kind": "Clinical: allied", "w": [0, 0, 1, 2, 1], "eg": "Opening an airway with a bag-valve mask on a mannequin, then in theatre."},
    {"name": "Radiodiagnosis", "kind": "Clinical: allied", "w": [0, 0, 1, 2, 0], "eg": "A systematic read of a chest X-ray: is that white patch pneumonia or fluid?"},
    {"name": "Emergency medicine", "kind": "Clinical: allied", "w": [0, 0, 1, 1, 2], "eg": "Triage in casualty: who needs treatment in five minutes and who can wait an hour."},
    {"name": "AETCOM (ethics & communication)", "kind": "Professionalism", "w": [2, 2, 2, 2, 1], "eg": "Role-playing how to break bad news, and how to handle a request for a false certificate."},
]

YEAR_STORIES = [
    {"phase": "Phase I", "title": "Learning the normal body", "day": "Morning lectures, afternoon dissection hall and physiology lab; a fortnightly visit to the adopted families' village.",
     "feel": "It feels far from patients, which is why early clinical exposure now puts students on wards in year 1."},
    {"phase": "Phase II", "title": "How things go wrong, and what drugs do", "day": "Pathology and microbiology practicals in the morning, clinical postings in the afternoon (history-taking on real patients).",
     "feel": "The first time disease makes sense: a symptom, the mechanism behind it, and the drug that targets it."},
    {"phase": "Phase III-1", "title": "Populations, law and the smaller specialties", "day": "Community medicine field visits, forensic post-mortems, ENT and eye clinics; ward postings continue.",
     "feel": "Students learn that the district hospital and the police station are part of medicine too."},
    {"phase": "Phase III-2", "title": "The big four", "day": "Ward rounds, case presentations, labour room nights, theatre; then the final exams with long and short clinical cases.",
     "feel": "This is the clinical heart of the degree: medicine, surgery, obstetrics and paediatrics, examined at the bedside."},
    {"phase": "Internship", "title": "Hands on, with supervision", "day": "Shifts in casualty, wards and the labour room; a rural primary health centre posting; first prescriptions and discharge summaries.",
     "feel": "Now doing things, not watching them: cannulas, catheters, sutures, deliveries, death certificates."},
]

# Specialty types; each specialty belongs to one. x = how long the patient relationship lasts (0 one moment … 10 lifelong);
# y = how procedural the work is (0 thinking/talking … 10 operating). Positions are editorial.
TYPES = [
    {"id": "medical", "label": "Medical (thinking)", "text": "Diagnosis from history, examination and tests; treatment with drugs; long follow-up."},
    {"id": "surgical", "label": "Surgical (operating)", "text": "Decide who needs an operation, do it, and manage the recovery."},
    {"id": "acute", "label": "Acute & perioperative", "text": "Minutes-to-hours medicine: resuscitation, anaesthesia, intensive care."},
    {"id": "family", "label": "Mothers & children", "text": "Whole stages of life: pregnancy, birth, childhood growth."},
    {"id": "diagnostic", "label": "Diagnostic", "text": "Images and tissue: often never meets the patient, but shapes every decision."},
    {"id": "mind_community", "label": "Mind & community", "text": "Talking treatments, whole families, whole populations."},
]


def _s(id, name, type_, x, y, india, us, uk, learn, skills, day, case, ai):
    return {"id": id, "name": name, "type": type_, "x": x, "y": y, "india": india, "us": us, "uk": uk,
            "learn": learn, "skills": skills, "day": day, "case": case, "ai": ai}


# Training: india = (degree, years after MBBS+internship); us = residency(+fellowship) years; uk = years after FY2 to CCT (typical)
SPECIALTIES = [
    _s("im", "Internal medicine", "medical", 6.5, 2.5, ("MD General Medicine", 3), (3, 0), 7,
       "Every organ system in adults; how diseases interact in one patient with five conditions.",
       ["Diagnostic reasoning", "Reading ECGs and blood results", "Pleural tap, lumbar puncture"],
       "Ward round with 20 patients, outpatient clinic, on-call admissions overnight.",
       {"who": "68-year-old woman, diabetic, confused and feverish for two days", "think": "Infection? Low sodium? Stroke? A drug effect?", "do": "Blood cultures, sodium 118, urine infection; stop the diuretic, treat the infection, correct sodium slowly.", "lesson": "Older patients seldom have one problem; correcting sodium too fast can injure the brain."},
       "Notes summarised by AI, risk scores, chart review; the reasoning stays with the doctor."),
    _s("cardio", "Cardiology", "medical", 7, 5.5, ("DM Cardiology after MD Medicine", 6), (3, 3), 7,
       "Heart failure, rhythm, coronary disease, echocardiography; angioplasty for those who go interventional.",
       ["Echocardiography", "Coronary angiography and stents", "Pacemakers"],
       "Cath lab mornings, echo reporting, heart-failure clinic, emergency calls for heart attacks.",
       {"who": "52-year-old man with crushing chest pain for 40 minutes", "think": "ECG shows ST elevation: a blocked coronary artery, time is muscle.", "do": "Primary angioplasty within 90 minutes; a stent opens the artery; start four medicines for life.", "lesson": "Systems (ambulance, cath lab on call) save more heart muscle than brilliance does."},
       "AI ECG and echo reading; wearables find atrial fibrillation; the cath lab stays hands-on."),
    _s("neuro", "Neurology", "medical", 7.5, 2.5, ("DM Neurology after MD Medicine/Paediatrics", 6), (4, 0), 7,
       "Localisation: from symptoms to the exact place in the nervous system; stroke, epilepsy, movement disorders.",
       ["Neurological examination", "EEG and EMG interpretation", "Stroke thrombolysis"],
       "Stroke calls, epilepsy and Parkinson's clinics, long consultations.",
       {"who": "34-year-old woman with blurred vision in one eye last year, now tingling legs", "think": "Two episodes in different places at different times suggests multiple sclerosis.", "do": "MRI shows white-matter lesions; spinal fluid confirms; start disease-modifying therapy.", "lesson": "In neurology the history and the examination still find the answer; the scan confirms it."},
       "AI triage of stroke scans; seizure detection from wearables."),
    _s("onc", "Medical oncology", "medical", 8, 3, ("DM Medical Oncology", 6), (3, 3), 7,
       "Cancer biology, chemotherapy, immunotherapy, targeted drugs; the tumour board.",
       ["Choosing and dosing regimens", "Managing toxicity", "Conversations about prognosis"],
       "Day-care chemotherapy unit, multidisciplinary tumour board, long talks with families.",
       {"who": "58-year-old non-smoker with lung cancer that has spread to bone", "think": "Test the tumour's genes before choosing treatment.", "do": "An EGFR mutation is found; a daily tablet instead of chemotherapy controls the disease for years.", "lesson": "Molecular testing changed oncology from 'chemo for all' to matching the drug to the tumour."},
       "Genomic matching and trial matching by software; pathology AI."),
    _s("derm", "Dermatology", "medical", 6, 4.5, ("MD Dermatology, Venereology & Leprosy", 3), (4, 0), 6,
       "Over 2,000 skin conditions, sexually transmitted infections and (in India) leprosy; procedures and cosmetics.",
       ["Pattern recognition", "Skin biopsy", "Lasers and minor surgery"],
       "Busy outpatient clinics of 60–100 patients in India; few emergencies.",
       {"who": "40-year-old farmer with pale, numb patches on the forearm", "think": "Loss of sensation in a skin patch is leprosy until proven otherwise.", "do": "Slit-skin smear, multidrug therapy for 6–12 months, screen the household.", "lesson": "India still records over 100,000 new leprosy cases a year; it is cured if caught early."},
       "Image classifiers for moles and rashes are among the most advanced medical AI."),
    _s("gs", "General surgery", "surgical", 3.5, 8.5, ("MS General Surgery", 3), (5, 0), 8,
       "Abdomen, breast, thyroid, hernias, trauma; deciding when to operate and when not to.",
       ["Laparoscopy", "Bowel resection and anastomosis", "Trauma laparotomy"],
       "Operating days, ward rounds at 7 a.m., emergency theatre at night.",
       {"who": "22-year-old student with pain moving to the lower right abdomen", "think": "Classic appendicitis; risk of rupture if delayed.", "do": "Laparoscopic appendicectomy; home in two days.", "lesson": "The commonest emergency operation; deciding correctly matters more than technique."},
       "Robotic assistance, video-based skill assessment; judgement and hands remain."),
    _s("ortho", "Orthopaedics", "surgical", 4, 9, ("MS Orthopaedics", 3), (5, 0), 8,
       "Bones, joints, fractures, spine; trauma and joint replacement.",
       ["Fracture fixation", "Joint replacement", "Arthroscopy"],
       "Fracture clinic, trauma lists after road accidents, elective knee and hip lists.",
       {"who": "75-year-old woman who fell at home and cannot stand", "think": "Hip fracture; surgery within 36 hours saves lives.", "do": "Hemiarthroplasty the next day, walking with a frame on day 2, falls and osteoporosis assessment.", "lesson": "The operation is the easy part; getting an elderly patient up and safe is the outcome."},
       "AI fracture detection on X-rays; navigation and robotic joint replacement."),
    _s("nsurg", "Neurosurgery", "surgical", 5, 9.5, ("MCh Neurosurgery (3 after MS, or 6-year after MBBS)", 6), (7, 0), 8,
       "Brain and spine surgery: tumours, bleeds, trauma, hydrocephalus.",
       ["Craniotomy", "Spine fixation", "Shunts"],
       "Long operations, intensive care rounds, head-injury emergencies.",
       {"who": "Motorcyclist, no helmet, lucid then drowsy", "think": "A lucid interval suggests an extradural bleed pressing on the brain.", "do": "Emergency CT and craniotomy to evacuate the clot within the hour.", "lesson": "Some of the fastest life-or-death decisions in medicine; helmets prevent most of them."},
       "AI bleed detection on CT; neuronavigation."),
    _s("ophth", "Ophthalmology", "surgical", 5.5, 7.5, ("MS Ophthalmology", 3), (4, 0), 7,
       "The eye and vision: cataract, glaucoma, retina, children's eyes.",
       ["Slit-lamp examination", "Cataract surgery (phaco/SICS)", "Retinal lasers and injections"],
       "High-volume clinics and surgery lists; in Aravind-style hospitals, dozens of cataracts per surgeon per day.",
       {"who": "65-year-old with slowly misting vision in both eyes", "think": "Mature cataract; vision should come back fully.", "do": "Small-incision cataract surgery with a lens implant; 6/6 vision the next week.", "lesson": "Fifteen minutes and a few thousand rupees reverse blindness; access, not technique, is the gap."},
       "Autonomous diabetic-retinopathy screening; OCT reading."),
    _s("ent", "ENT (otorhinolaryngology)", "surgical", 5, 7.5, ("MS ENT", 3), (5, 0), 8,
       "Ear, nose, throat, head and neck cancer, hearing, airway.",
       ["Endoscopic sinus surgery", "Ear surgery", "Tracheostomy"],
       "Clinics with scopes, ear and sinus lists, head-and-neck cancer surgery.",
       {"who": "Child with repeated ear discharge and poor school performance", "think": "Chronic otitis media with hearing loss.", "do": "Treat the infection, then repair the eardrum (tympanoplasty); hearing improves.", "lesson": "A common, fixable cause of disability in India; see Sub-09 for hearing technology."},
       "Hearing tests on phones; AI otoscopy."),
    _s("obg", "Obstetrics & gynaecology", "family", 5.5, 7, ("MS Obstetrics & Gynaecology", 3), (4, 0), 7,
       "Pregnancy, childbirth, women's health and gynaecological surgery.",
       ["Normal and assisted delivery", "Caesarean section", "Gynaecological laparoscopy"],
       "Labour ward shifts, antenatal clinics, operating lists; nights are busy.",
       {"who": "First pregnancy, 36 weeks, headache and swollen feet", "think": "Blood pressure 160/110 with protein in the urine: pre-eclampsia.", "do": "Magnesium sulphate to prevent fits, control blood pressure, deliver the baby.", "lesson": "Magnesium sulphate is cheap and on the essential medicines list; delay kills mothers."},
       "AI fetal-monitoring (CTG) alerts; ultrasound guidance."),
    _s("peds", "Paediatrics", "family", 7, 3, ("MD Paediatrics", 3), (3, 0), 7,
       "Newborns to adolescents: growth, development, infections, vaccination.",
       ["Neonatal resuscitation", "Developmental assessment", "Paediatric IV access"],
       "Neonatal unit, children's wards, well-baby and vaccine clinics.",
       {"who": "Newborn who did not breathe at birth", "think": "Golden minute: warm, dry, open the airway, breathe for the baby.", "do": "Bag-mask ventilation; heart rate rises; baby pinks up and goes to the mother.", "lesson": "Simple newborn resuscitation skills save lives in every labour room."},
       "Growth and developmental screening apps; neonatal early-warning scores."),
    _s("em", "Emergency medicine", "acute", 1, 6.5, ("MD Emergency Medicine", 3), (3, 0), 6,
       "Everything that arrives undifferentiated; resuscitation and triage.",
       ["Airway management", "Point-of-care ultrasound", "Trauma resuscitation"],
       "Shift work: eight to twelve hours, then off; no clinics, no continuity.",
       {"who": "45-year-old brought in sweaty and confused, blood sugar 1.8 mmol/L", "think": "Hypoglycaemia: treat now, ask why later.", "do": "IV dextrose; awake in two minutes; find the sulfonylurea overdose and admit for monitoring.", "lesson": "Emergency medicine treats first and diagnoses second."},
       "Triage algorithms and sepsis alerts; ambient scribing in busy departments."),
    _s("anaes", "Anaesthesiology & critical care", "acute", 1.5, 8, ("MD Anaesthesiology", 3), (4, 0), 7,
       "Keeping patients asleep, pain-free and alive during surgery; intensive care; pain medicine.",
       ["Intubation and airway", "Spinal and epidural blocks", "Ventilator management"],
       "Theatre lists, ICU rounds, labour epidurals, emergency airway calls.",
       {"who": "Mother needing an emergency caesarean section", "think": "Spinal anaesthesia avoids airway risk and lets her see the baby.", "do": "A spinal block within minutes; mother awake, baby delivered.", "lesson": "Safe surgery depends on anaesthesia; much of the world lacks anaesthetists."},
       "Closed-loop anaesthesia and AI early-warning in ICU."),
    _s("rad", "Radiology", "diagnostic", 0.5, 4, ("MD Radiodiagnosis", 3), (5, 0), 5,
       "Reading X-ray, ultrasound, CT and MRI; image-guided procedures (interventional radiology).",
       ["Systematic image reading", "Ultrasound", "Image-guided biopsy and drains"],
       "Reporting workstation for hours; ultrasound sessions; interventional lists.",
       {"who": "CT of a smoker with a cough", "think": "A 2 cm spiculated nodule in the right upper lobe.", "do": "Report it as suspicious for cancer and recommend a PET scan and biopsy; the CT-guided biopsy confirms it.", "lesson": "The radiologist often makes the diagnosis without ever meeting the patient."},
       "The specialty most exposed to AI: triage, detection, auto-measurement. Most expect radiologists to supervise AI, not vanish."),
    _s("path", "Pathology", "diagnostic", 0, 3, ("MD Pathology", 3), (4, 0), 5,
       "Diagnosing disease from tissue, cells and blood: biopsies, lab medicine, blood banking.",
       ["Histopathology reporting", "Fine-needle aspiration", "Lab quality control"],
       "Microscope or slide-scanner work, frozen sections during surgery, lab sign-off.",
       {"who": "Breast lump biopsy", "think": "Invasive ductal carcinoma; grade and receptor status decide treatment.", "do": "Report ER+, HER2-negative, grade 2; this sets the oncologist's plan.", "lesson": "Every cancer treatment starts with a pathology report."},
       "Digital pathology with AI grading and counting; the second most AI-exposed specialty."),
    _s("psych", "Psychiatry", "mind_community", 8.5, 0.5, ("MD Psychiatry", 3), (4, 0), 6,
       "Mental illness, addiction, child and old-age psychiatry; talking treatments and medicines.",
       ["Mental-state examination", "Risk assessment", "Psychotherapy and medicines"],
       "Long outpatient consultations, inpatient wards, community teams; few procedures.",
       {"who": "19-year-old student hearing voices, stopped attending classes", "think": "First-episode psychosis; rule out drugs and medical causes.", "do": "Antipsychotic medicine, family education and an early-intervention team; back in college within months.", "lesson": "Early treatment changes the long-term course; India has fewer than one psychiatrist per 100,000 people."},
       "Chatbot-based support and screening; prescribing and judgement stay human."),
    _s("fm", "Family medicine / general practice", "mind_community", 10, 2, ("MD Family Medicine (few seats)", 3), (3, 0), 3,
       "Everything common, in context: families, chronic disease, prevention, knowing when to refer.",
       ["Managing uncertainty", "Chronic disease care", "Minor procedures"],
       "Ten-minute appointments, home visits, the same families for decades.",
       {"who": "Mother brings her 3-year-old with fever for one day", "think": "Most fevers are viral; look for the red flags that are not.", "do": "Examine; no red flags; explain fluids, fever control and when to come back. The child recovers.", "lesson": "The skill is safety-netting: what to watch for, and when to return."},
       "AI scribes and triage free time for patients; the relationship is the treatment."),
    _s("cm", "Community medicine / public health", "mind_community", 9, 1, ("MD Community Medicine", 3), (3, 0), 5,
       "Epidemiology, biostatistics, health programmes, outbreaks and health systems.",
       ["Outbreak investigation", "Survey design and statistics", "Programme management"],
       "District health office, field surveys, data review, training health workers.",
       {"who": "Five children with jaundice in one village in a week", "think": "A common-source outbreak, probably hepatitis A or E through water.", "do": "Map the cases, test the water source, fix the pipeline leak, chlorinate; cases stop.", "lesson": "One repaired pipe prevents more disease than many clinicians treat."},
       "Disease surveillance from digital signals; modelling."),
]

CAVEATS = [
    "Training years are typical minimums. Many doctors take longer (exam preparation, research years, repeats), and rules change.",
    "India: MBBS is 4.5 years plus a 1-year internship under NMC's competency-based curriculum; seats, fees and the quality of clinical exposure differ widely between colleges. NExT is planned but deferred, so NEET-PG still decides postgraduate places.",
    "US: osteopathic (DO) schools follow a similar path, and international graduates usually need ECFMG certification and often repeat residency.",
    "UK: lengths shown are years after the two-year Foundation Programme to CCT; less-than-full-time training is common.",
    "Specialty-map positions and the 'AI' lines are editorial judgements. Cases are invented for teaching, not real patients.",
]


def payload() -> dict:
    return {"stages": STAGES, "roads": ROADS, "phases": PHASES, "subjects": SUBJECTS, "year_stories": YEAR_STORIES,
            "types": TYPES, "specialties": SPECIALTIES, "sources": SOURCES, "caveats": CAVEATS}
