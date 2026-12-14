"""Sub-Dashboard 13: hospital simulator, frugal high-volume ↔ premium academic (/hospital-sim).

One patient journey (elective isolated CABG, coronary bypass) through 8 stages. Five parameters run 0 → 1:
  t  touch & staffing       protocolised task-shifting, nurse 1:2 in ICU → senior at every touch, 1:1 ICU nursing, consults
  e  equipment & supplies   reprocessed/locally made where permitted, basic OR → single-use premium devices, hybrid OR
  p  pace                   assembly-line (2 shifts, 3 cases/OR/day, surgeon ≈500/yr) → bespoke scheduling (1.2/day, ≈150/yr)
  a  admin & amenities      flat package price, general ward → claims/coding/prior-auth/compliance, private hotel-grade room
  w  wage & price level     India → United States (loaded cost per staff hour, construction, device prices)
The endpoints are archetypes inspired by public descriptions of Narayana Health (Bengaluru) and large Houston academic
centres (Texas Medical Center); they are NOT either hospital's internal data. Anchor facts are listed with sources so the
model can be checked against them. All model inputs are editorial; the JS front end implements the same formulas
(medicineatlas/hospitalsim.py is the reference and is unit-tested).
"""
from __future__ import annotations

import math

PARAMS = [
    {"id": "t", "label": "Touch & staffing", "lo": "Protocols, task-shifting, senior surgeon for the critical hour; ICU nurse 1:2",
     "hi": "Senior consultant at every step, co-surgeon, physician assistants, specialist consults; ICU nurse 1:1"},
    {"id": "e", "label": "Equipment & supplies", "lo": "Locally made devices, reprocessing where permitted, standard OR",
     "hi": "Premium single-use devices, more imaging and blood products, hybrid OR"},
    {"id": "p", "label": "Pace & volume", "lo": "Two OR shifts, 3 cases per OR per day, each surgeon ≈500 cases a year",
     "hi": "One shift, 1.2 cases per OR per day, slack for emergencies and teaching, ≈150 cases a year"},
    {"id": "a", "label": "Admin & amenities", "lo": "Flat package price, little billing work, general ward bed",
     "hi": "Insurance claims, coding, prior authorisation, compliance; private hotel-grade room"},
    {"id": "w", "label": "Wage & price level", "lo": "India: loaded staff costs, construction and device prices",
     "hi": "United States: loaded staff costs, construction and device prices"},
]

# Loaded cost per working hour, US$ (salary + benefits + overhead), India vs US. Editorial estimates.
ROLES = [
    {"id": "surgeon", "label": "Senior cardiac surgeon", "senior": True, "india": 45, "us": 330},
    {"id": "physician", "label": "Consultant cardiologist / physician", "senior": True, "india": 40, "us": 280},
    {"id": "anaes", "label": "Consultant anaesthetist / intensivist", "senior": True, "india": 35, "us": 230},
    {"id": "junior", "label": "Resident / fellow / junior doctor", "senior": False, "india": 7, "us": 40},
    {"id": "app", "label": "Physician assistant / nurse practitioner", "senior": False, "india": 8, "us": 75},
    {"id": "nurse", "label": "Nurse", "senior": False, "india": 3.5, "us": 65},
    {"id": "tech", "label": "Perfusionist / technician", "senior": False, "india": 5, "us": 70},
    {"id": "allied", "label": "Physio, dietitian, pharmacist", "senior": False, "india": 4, "us": 55},
    {"id": "coord", "label": "Counsellor / care coordinator", "senior": False, "india": 3, "us": 40},
    {"id": "admin", "label": "Admin, billing, coding", "senior": False, "india": 3, "us": 38},
]

# Per stage: minutes per role [frugal, premium] (admin minutes follow parameter a; all others follow t),
# consumables US$ [frugal, premium] at India device prices, inpatient days [frugal, premium], whether it uses the OR.
STAGES = [
    {"id": "consult", "label": "Referral & consult", "days": [0.3, 0.3], "inpatient": False,
     "min": {"surgeon": [10, 45], "junior": [20, 30], "nurse": [10, 20], "coord": [15, 45], "app": [0, 30], "admin": [10, 60]}, "cons": [5, 60],
     "frugal": "One short consult; a counsellor explains the fixed package price.", "premium": "A long consult with the senior surgeon, a nurse navigator and insurance verification."},
    {"id": "diag", "label": "Diagnostics", "days": [1, 1], "inpatient": False,
     "min": {"physician": [30, 60], "tech": [60, 90], "nurse": [30, 60], "junior": [20, 30], "admin": [10, 90]}, "cons": [120, 1500],
     "frugal": "Angiogram, echo and labs done the same day in a high-throughput cath lab.", "premium": "Angiogram plus extra imaging (CT, viability scan); each test separately authorised and billed."},
    {"id": "preop", "label": "Pre-op workup", "days": [1, 1], "inpatient": False,
     "min": {"physician": [0, 30], "anaes": [10, 45], "junior": [30, 60], "nurse": [30, 90], "allied": [10, 60], "coord": [20, 60], "admin": [10, 120]}, "cons": [40, 400],
     "frugal": "Protocolised checklist run by junior doctors and nurses.", "premium": "Anaesthesia, cardiology and other specialist consults; prehabilitation; prior authorisation."},
    {"id": "surgery", "label": "Surgery", "days": [0.2, 0.25], "inpatient": True, "or": True,
     "min": {"surgeon": [90, 240], "anaes": [180, 300], "junior": [240, 300], "nurse": [480, 900], "tech": [240, 300], "app": [0, 300]}, "cons": [600, 7000],
     "frugal": "Juniors open and close; the senior surgeon does the grafting, then moves to the next table.", "premium": "Senior surgeon present throughout with a co-surgeon or PA; premium oxygenator, sealants and single-use devices."},
    {"id": "icu", "label": "ICU", "days": [1.5, 2], "inpatient": True,
     "min": {"nurse": [1080, 2880], "anaes": [30, 180], "junior": [120, 240], "physician": [0, 60], "allied": [20, 90], "app": [0, 120]}, "cons": [150, 2000],
     "frugal": "Glass-walled ICU, one nurse to two patients, protocols, cameras.", "premium": "One nurse per patient, intensivist rounds, more labs and drugs."},
    {"id": "ward", "label": "Ward / step-down", "days": [4, 4], "inpatient": True,
     "min": {"nurse": [960, 1440], "surgeon": [20, 120], "junior": [120, 240], "allied": [60, 360], "app": [0, 180], "physician": [0, 90]}, "cons": [60, 1500],
     "frugal": "General ward; family members trained to help with care; one nurse to six patients.", "premium": "Private room, daily senior rounds, physiotherapy twice a day, one nurse to four patients."},
    {"id": "discharge", "label": "Discharge & billing", "days": [0.25, 0.5], "inpatient": False,
     "min": {"nurse": [30, 60], "coord": [30, 90], "allied": [10, 45], "junior": [20, 40], "admin": [20, 600]}, "cons": [10, 100],
     "frugal": "One bill, already agreed; discharge teaching for the patient and family.", "premium": "Coding, claims, denials and appeals; discharge planning; medicines reconciliation."},
    {"id": "followup", "label": "Follow-up & rehab (6 weeks)", "days": [42, 42], "inpatient": False,
     "min": {"surgeon": [10, 30], "physician": [15, 60], "allied": [60, 600], "nurse": [20, 120], "coord": [10, 90], "admin": [10, 180]}, "cons": [20, 400],
     "frugal": "One clinic visit and phone follow-up; home exercise plan.", "premium": "12 supervised cardiac-rehab sessions, several clinic visits, remote monitoring."},
]

# Bilinear-in-log tables over (quality/amenity parameter, wage level). Keys: (lo,India), (hi,India), (lo,US), (hi,US)
HOTEL_PER_DAY = (8, 60, 400, 1200)           # room, food, facilities per inpatient day, by (a, w)
BED_CAPITAL_PER_DAY = (15, 60, 200, 400)      # ICU/ward equipment and building per inpatient day, by (e, w)
OR_CAPITAL_PER_YEAR = (150e3, 600e3, 800e3, 2.0e6)  # OR suite equipment + building per year, by (e, w)
DEVICE_PRICE_US_PREMIUM = 0.6                  # same device costs up to 60% more at US prices
OR_DAYS_PER_YEAR = 300
CASES_PER_OR_DAY = (3.0, 1.2)
SURGEON_CASES_PER_YEAR = (500, 150)
MARKUP = (1.2, 1.3)                            # price ÷ cost, by w (payer environment); editorial
OVERHEAD_SHARE = (0.08, 0.25)                  # hospital administration (management, IT, compliance, billing systems) as a
                                               # share of total cost, by a. US ≈25%, Canada/Scotland ≈12% (Himmelstein 2014)
INR_PER_USD = 88                               # approximate late-2026 rate; editorial

# Outcome model (illustrative). Base = STS national isolated-CABG operative mortality 2023–24 (≈2.1%).
BASE_MORTALITY = 2.1
VOLUME_EXPONENT = -0.12      # mortality ∝ (surgeon volume / 150)^-0.12  (volume–outcome literature, modest effect)
NURSE_ODDS_PER_PATIENT = 1.07  # Aiken et al. 2002: +7% odds of death per extra patient per nurse
SENIOR_EFFECT = 0.06         # up to −6% with senior oversight at every step (editorial)
EQUIPMENT_EFFECT = 0.03      # up to −3% from premium devices (editorial)

ANCHORS = [
    {"label": "Hospital administration share of US hospital spending (vs Canada ≈12%)", "value": "≈ 25%", "end": "premium", "basis": "sourced",
     "src": "https://doi.org/10.1377/hlthaff.2013.1327"},
    {"label": "Narayana Health CABG price (ward package)", "value": "≈ US$2,000", "usd": 2000, "end": "frugal", "basis": "reported",
     "src": "https://enhancehc.com/indian-hospital-provides-low-cost-cardio-surgery/"},
    {"label": "Narayana cardiac surgeries per day (Bengaluru campus)", "value": "≈ 30–35", "end": "frugal", "basis": "reported",
     "src": "https://fittour.in/hospitals/narayana-health-bengaluru/"},
    {"label": "Surgeon annual volume: Narayana vs typical US", "value": "400–600 vs 100–200", "end": "both", "basis": "reported",
     "src": "https://ikanabusinessreview.com/2025/03/how-narayana-healths-revolutionary-business-model-is-saving-hearts-and-making-profits/"},
    {"label": "Narayana 30-day CABG mortality vs US average (2008)", "value": "1.4% vs 1.9%", "end": "both", "basis": "reported",
     "src": "http://mjperry.blogspot.com/2009/11/2000-open-heart-surgery-in-india-henry.html"},
    {"label": "US Medicare payment per CABG hospital stay (2022–23)", "value": "≈ US$41,000–44,000", "usd": 44000, "end": "premium", "basis": "sourced",
     "src": "https://www.phc4.org/wp-content/uploads/CardiacProceduresReport_KeyFindings_CABG_2022Q1-2023Q4.pdf"},
    {"label": "US commercial CABG hospital rate, median (544 hospitals)", "value": "≈ US$57,000–75,000 (≈2× Medicare)", "usd": 66000, "end": "premium", "basis": "sourced",
     "src": "https://pmc.ncbi.nlm.nih.gov/articles/PMC11010067"},
    {"label": "US national isolated-CABG operative mortality (STS, 2023–24)", "value": "≈ 2.1–2.2%", "end": "premium", "basis": "sourced",
     "src": "https://sts.org/sites/default/files/2025-03/ACSD%2024H4%20Multipliers%20and%20Annual%20Rates.pdf"},
]

PRESETS = [
    {"id": "frugal", "label": "Frugal high-volume (Narayana-style)", "v": {"t": 0, "e": 0, "p": 0, "a": 0, "w": 0}},
    {"id": "frugal_us", "label": "Same frugal process at US wages", "v": {"t": 0, "e": 0, "p": 0, "a": 0, "w": 1}},
    {"id": "india_premium", "label": "Indian corporate premium", "v": {"t": 0.4, "e": 0.4, "p": 0.3, "a": 0.4, "w": 0}},
    {"id": "us_community", "label": "US community hospital", "v": {"t": 0.45, "e": 0.5, "p": 0.5, "a": 0.8, "w": 1}},
    {"id": "premium", "label": "Houston academic premium (top model at every touch)", "v": {"t": 1, "e": 1, "p": 1, "a": 1, "w": 1}},
]


def _lerp(a, b, x):
    return a + (b - a) * x


def _logerp(a, b, x):
    return math.exp(math.log(a) + (math.log(b) - math.log(a)) * x) if a > 0 and b > 0 else _lerp(a, b, x)


def _bilog(tab, q, w):
    a, b, c, d = (math.log(v) for v in tab)
    return math.exp(a * (1 - q) * (1 - w) + b * q * (1 - w) + c * (1 - q) * w + d * q * w)


def simulate(v: dict) -> dict:
    """Reference implementation of the model (the front end mirrors it)."""
    t, e, p, a, w = (v[k] for k in ("t", "e", "p", "a", "w"))
    wage = {r["id"]: _logerp(r["india"], r["us"], w) for r in ROLES}
    cases_day = _lerp(*CASES_PER_OR_DAY, p)
    or_cap_case = _bilog(OR_CAPITAL_PER_YEAR, e, w) / (cases_day * OR_DAYS_PER_YEAR)
    hotel_day, bed_day = _bilog(HOTEL_PER_DAY, a, w), _bilog(BED_CAPITAL_PER_DAY, e, w)
    device_index = 1 + DEVICE_PRICE_US_PREMIUM * w
    stages, minutes_by_role = [], {r["id"]: 0.0 for r in ROLES}
    for s in STAGES:
        mins = {rid: _lerp(lo, hi, a if rid == "admin" else t) for rid, (lo, hi) in s["min"].items()}
        staff = sum(m / 60 * wage[rid] for rid, m in mins.items())
        cons = _logerp(*s["cons"], e) * device_index
        days = _lerp(*s["days"], t)
        capital = (or_cap_case if s.get("or") else 0) + (bed_day * days if s["inpatient"] and not s.get("or") else 0)
        hotel = hotel_day * days if s["inpatient"] and not s.get("or") else 0
        admin_cost = mins.get("admin", 0) / 60 * wage["admin"]
        for rid, m in mins.items():
            minutes_by_role[rid] += m
        direct = staff + cons + capital + hotel
        k = _lerp(*OVERHEAD_SHARE, a)
        overhead = direct * k / (1 - k)  # so overhead is share k of the stage's full cost
        stages.append({"id": s["id"], "minutes": mins, "staff": staff - admin_cost, "admin": admin_cost + overhead, "consumables": cons,
                       "capital": capital, "hotel": hotel, "days": days, "cost": direct + overhead})
    cost = sum(s["cost"] for s in stages)
    price = cost * _lerp(*MARKUP, w)
    vol = _lerp(*SURGEON_CASES_PER_YEAR, p)
    icu_ratio = 2 - t
    mort = (BASE_MORTALITY * (vol / 150) ** VOLUME_EXPONENT * NURSE_ODDS_PER_PATIENT ** (icu_ratio - 1)
            * (1 - SENIOR_EFFECT * t) * (1 - EQUIPMENT_EFFECT * e))
    senior = sum(minutes_by_role[r["id"]] for r in ROLES if r["senior"])
    return {"cost": cost, "price": price, "stages": stages, "minutes_by_role": minutes_by_role, "senior_minutes": senior,
            "cases_per_or_day": cases_day, "surgeon_volume": vol, "mortality": mort,
            "experience": 40 + 35 * t + 25 * a, "inpatient_days": sum(s["days"] for s in stages if s["id"] in ("icu", "ward"))}


def payload() -> dict:
    return {"params": PARAMS, "roles": ROLES, "stages": STAGES, "hotel_per_day": HOTEL_PER_DAY, "bed_capital_per_day": BED_CAPITAL_PER_DAY,
            "or_capital_per_year": OR_CAPITAL_PER_YEAR, "device_price_us_premium": DEVICE_PRICE_US_PREMIUM, "or_days_per_year": OR_DAYS_PER_YEAR,
            "cases_per_or_day": CASES_PER_OR_DAY, "surgeon_cases_per_year": SURGEON_CASES_PER_YEAR, "markup": MARKUP, "inr_per_usd": INR_PER_USD,
            "overhead_share": OVERHEAD_SHARE,
            "outcome": {"base": BASE_MORTALITY, "volume_exponent": VOLUME_EXPONENT, "nurse_odds": NURSE_ODDS_PER_PATIENT,
                        "senior": SENIOR_EFFECT, "equipment": EQUIPMENT_EFFECT},
            "anchors": ANCHORS, "presets": PRESETS,
            "reference": {p["id"]: {k: round(v, 4) for k, v in simulate(p["v"]).items() if isinstance(v, (int, float))} for p in PRESETS}}
