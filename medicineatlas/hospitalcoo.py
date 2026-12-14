"""Sub-Dashboard 14: Hospital COO — a synthetic hospital month you can zoom into (/hospital-coo).

A seeded discrete-event simulation (stdlib only) of a fictional 164-place hospital ("Atlas General", an invented
mid-size Indian city hospital) over 28 days (+7 days warm-up): emergency arrivals with daily and weekly rhythm,
triage, an ED doctor queue by priority, labs and imaging, admission decisions, bed waits ("boarding"), ICU step-down,
elective surgery lists with cancellations when no bed, daily ward rounds, nursing tasks (vitals, medicine rounds)
assigned to the nurse on shift, deteriorations with rapid-response calls, and discharges.
Staff are rostered across shifts with rest rules; every patient record says who did what and when.

Everything here is synthetic: names, patients, vital signs and notes are generated. Parameters are editorial and
roughly typical of a busy Indian or UK district hospital; they are not any real hospital's data.
COO levers (scenario): ed_evening (extra ED doctor 16:00–24:00), ward_ratio (ward nurse:patient 1:5 → 1:4 early, 1:6 → 1:5 late),
early_discharge (discharges before noon and on weekends).
"""
from __future__ import annotations

import heapq
import math
import random
from collections import defaultdict
from functools import lru_cache

DAY = 1440
DAYS = 28
WARM = 7 * DAY
HORIZON = DAYS * DAY
WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

UNITS = [
    {"id": "ED", "name": "Emergency Department", "beds": 24, "kind": "ed"},
    {"id": "ICU", "name": "Intensive Care", "beds": 14, "kind": "icu", "vitals_every": 60, "ratio": (2, 2, 2)},
    {"id": "CCU", "name": "Cardiology / CCU", "beds": 16, "kind": "ward", "vitals_every": 120, "ratio": (3, 3, 4)},
    {"id": "MEDA", "name": "Medicine A", "beds": 34, "kind": "ward", "vitals_every": 240, "ratio": (5, 6, 8)},
    {"id": "MEDB", "name": "Medicine B", "beds": 34, "kind": "ward", "vitals_every": 240, "ratio": (5, 6, 8)},
    {"id": "SURG", "name": "Surgical & Orthopaedic Ward", "beds": 42, "kind": "ward", "vitals_every": 240, "ratio": (5, 6, 8)},
]
UNIT = {u["id"]: u for u in UNITS}
WARDS = [u["id"] for u in UNITS if u["kind"] != "ed"]
NURSE_SHIFTS = [("E", 7 * 60, 15 * 60), ("L", 15 * 60, 23 * 60), ("N", 23 * 60, 31 * 60)]  # early, late, night (8 h)
ED_DOC_SHIFTS = [("D", 8 * 60, 16 * 60, 3), ("E", 16 * 60, 24 * 60, 2), ("N", 24 * 60, 32 * 60, 2)]

COMPLAINTS = [  # name, weight, esi weights 1..5, admit unit, tests bias, working diagnoses
    ("Chest pain", 12, [2, 25, 50, 20, 3], "CCU", 1.2, ["Acute coronary syndrome", "Non-cardiac chest pain", "Unstable angina"]),
    ("Breathlessness", 11, [3, 25, 50, 18, 4], "MEDA", 1.1, ["Community-acquired pneumonia", "COPD exacerbation", "Heart failure"]),
    ("Fever", 14, [1, 10, 45, 34, 10], "MEDB", 1.0, ["Dengue fever", "Urinary tract infection", "Viral fever", "Sepsis"]),
    ("Abdominal pain", 13, [1, 12, 50, 30, 7], "SURG", 1.1, ["Acute appendicitis", "Gastritis", "Biliary colic", "Renal colic"]),
    ("Injury / fall", 15, [2, 8, 35, 40, 15], "SURG", 0.9, ["Wrist fracture", "Soft-tissue injury", "Head injury", "Hip fracture"]),
    ("Weakness / stroke signs", 6, [5, 40, 40, 13, 2], "MEDA", 1.3, ["Ischaemic stroke", "Transient ischaemic attack", "Hypoglycaemia"]),
    ("Vomiting / diarrhoea", 10, [1, 6, 40, 40, 13], "MEDB", 0.8, ["Acute gastroenteritis", "Dehydration"]),
    ("Headache", 6, [1, 6, 30, 45, 18], "MEDB", 0.8, ["Migraine", "Tension headache", "Hypertensive urgency"]),
    ("Poisoning", 3, [8, 40, 40, 10, 2], "ICU", 1.2, ["Organophosphate poisoning", "Paracetamol overdose"]),
    ("Minor complaint", 10, [0, 1, 10, 49, 40], "MEDB", 0.3, ["Upper respiratory infection", "Minor laceration", "Prescription request"]),
]
ADMIT_P = {1: 0.92, 2: 0.6, 3: 0.28, 4: 0.05, 5: 0.01}
ASSESS_MIN = {1: 45, 2: 35, 3: 25, 4: 15, 5: 10}
LAB_P = {1: 1, 2: 0.95, 3: 0.8, 4: 0.3, 5: 0.05}
XRAY_P = {1: 0.4, 2: 0.4, 3: 0.35, 4: 0.25, 5: 0.05}
CT_P = {1: 0.5, 2: 0.35, 3: 0.15, 4: 0.03, 5: 0}
HOURLY = [3, 2.4, 2, 1.8, 1.8, 2, 2.8, 4, 5.6, 6.4, 6.8, 6.8, 6.6, 6.2, 6, 5.8, 5.8, 6, 6.2, 6.2, 5.6, 5, 4.4, 3.6]
DOW = [1.15, 1.05, 1.0, 1.0, 1.0, 0.92, 0.88]
ED_PER_DAY = 112

FIRST = ["Aarav", "Vivaan", "Aditya", "Arjun", "Sai", "Reyansh", "Ishaan", "Krishna", "Rohan", "Kabir", "Anaya", "Diya", "Saanvi", "Aadhya",
         "Kiara", "Myra", "Ira", "Meera", "Priya", "Sneha", "Pooja", "Neha", "Rahul", "Amit", "Suresh", "Ramesh", "Lakshmi", "Sunita", "Kavita",
         "Farhan", "Ayesha", "Imran", "Zoya", "Joseph", "Mary", "Thomas", "Gurpreet", "Harpreet", "Manoj", "Deepa", "Anil", "Shalini", "Vikram",
         "Nikhil", "Asha", "Ganesh", "Parvati", "Sanjay", "Rekha", "Tanvi"]
LAST = ["Patil", "Kulkarni", "Deshpande", "Joshi", "Sharma", "Verma", "Gupta", "Iyer", "Nair", "Menon", "Reddy", "Rao", "Shaikh", "Khan",
        "D'Souza", "Fernandes", "Singh", "Kaur", "Bhosale", "Pawar", "Jadhav", "Shinde", "Chavan", "Mehta", "Shah", "Banerjee", "Das", "Mishra"]
DRUGS = {"Chest pain": ["Aspirin 75 mg", "Atorvastatin 40 mg", "Enoxaparin 60 mg SC", "Metoprolol 25 mg"],
         "Breathlessness": ["Amoxicillin-clavulanate 625 mg", "Salbutamol nebulisation", "Prednisolone 40 mg", "Furosemide 40 mg"],
         "Fever": ["Paracetamol 1 g", "Ceftriaxone 1 g IV", "IV fluids (Ringer lactate)"],
         "Abdominal pain": ["Paracetamol 1 g IV", "Pantoprazole 40 mg IV", "Ceftriaxone 1 g IV", "Metronidazole 500 mg IV"],
         "Injury / fall": ["Paracetamol 1 g", "Tramadol 50 mg", "Enoxaparin 40 mg SC"],
         "Weakness / stroke signs": ["Aspirin 150 mg", "Atorvastatin 80 mg", "IV fluids"],
         "Vomiting / diarrhoea": ["Ondansetron 4 mg IV", "IV fluids (Ringer lactate)", "ORS"],
         "Headache": ["Paracetamol 1 g", "Amlodipine 5 mg"],
         "Poisoning": ["Atropine IV", "Pralidoxime IV", "N-acetylcysteine IV"],
         "Minor complaint": ["Paracetamol 500 mg"]}
ELECTIVE = [("Laparoscopic cholecystectomy", 90, 2), ("Inguinal hernia repair", 70, 1), ("Total knee replacement", 120, 4),
            ("Hip replacement", 130, 4), ("CABG (coronary bypass)", 240, 6), ("Thyroidectomy", 110, 2), ("Hysterectomy", 120, 3)]


def scenario_key(ed_evening: int = 0, ward_ratio: int = 0, early_discharge: int = 0) -> str:
    return f"e{int(bool(ed_evening))}r{int(bool(ward_ratio))}d{int(bool(early_discharge))}"


class Sim:
    def __init__(self, ed_evening=0, ward_ratio=0, early_discharge=0, seed=20261102):
        self.sc = {"ed_evening": int(bool(ed_evening)), "ward_ratio": int(bool(ward_ratio)), "early_discharge": int(bool(early_discharge))}
        self.R = random.Random(seed)            # patient-stream randomness: identical across scenarios
        self.Rs = random.Random(seed + 7)       # staffing / service randomness
        self.heap, self.seq = [], 0
        self.patients, self.staff = {}, {}
        self.shifts = defaultdict(list)          # sid -> [(start, end, unit, code)]
        self.events = defaultdict(list)          # pid -> [(t, kind, text, sid)]
        self.free_beds = {u: list(range(1, UNIT[u]["beds"] + 1)) for u in WARDS}
        self.bed_queue = {u: [] for u in WARDS}
        self.bed_of = {}
        self.stays = []                          # (pid, unit, bed, start, end)
        self.ed_queue, self.triage_queue = [], []
        self.ed_docs_free, self.ed_docs_busy = set(), {}
        self.triage_busy_until = -10 ** 9
        self.metrics = defaultdict(int)
        self.cancelled = []
        self.rrt = []
        self._build_staff()

    # ------------------------------------------------------------------ helpers
    def push(self, t, kind, *data):
        self.seq += 1
        heapq.heappush(self.heap, (t, self.seq, kind, data))

    def log(self, pid, t, kind, text, sid=None):
        self.events[pid].append((round(t), kind, text, sid))

    def name(self, rnd):
        return f"{rnd.choice(FIRST)} {rnd.choice(LAST)}"

    def _add_staff(self, role, unit, title, n):
        out = []
        for _ in range(n):
            sid = f"S{len(self.staff) + 1:03d}"
            self.staff[sid] = {"id": sid, "name": self.name(self.Rs), "role": role, "unit": unit, "title": title}
            out.append(sid)
        return out

    def _build_staff(self):
        sc = self.sc
        self.pool = {}
        self.pool["ed_doc"] = self._add_staff("doctor", "ED", "ED consultant", 5) + self._add_staff("doctor", "ED", "ED resident", 13 + 2 * sc["ed_evening"])
        self.pool["ed_nurse"] = self._add_staff("nurse", "ED", "ED nurse", 30)
        self.pool["triage"] = self._add_staff("nurse", "ED", "Triage nurse", 6)
        for u in WARDS:
            ratio = self.ratio(u, 0)
            need = sum(math.ceil(UNIT[u]["beds"] * 0.9 / self.ratio(u, k)) for k in range(3))
            self.pool[f"nurse_{u}"] = self._add_staff("nurse", u, "Staff nurse", math.ceil(need * 7 / 5 * 1.08))
            self.pool[f"cons_{u}"] = self._add_staff("doctor", u, "Consultant", 1)
            self.pool[f"res_{u}"] = self._add_staff("doctor", u, "Resident", 3)
        self.pool["night_res"] = self._add_staff("doctor", "WARDS", "Night resident", 6)
        self.pool["oncall_cons"] = self._add_staff("doctor", "WARDS", "On-call consultant", 3)
        self.pool["surgeon"] = self._add_staff("doctor", "OR", "Surgeon", 5)
        self.pool["anaes"] = self._add_staff("doctor", "OR", "Anaesthetist", 4)

    def ratio(self, unit, shift_idx):
        r = UNIT[unit]["ratio"][shift_idx]
        if self.sc["ward_ratio"] and UNIT[unit]["kind"] == "ward" and shift_idx in (0, 1):
            r = max(2, r - 1)
        return r

    def roster(self, pool_key, day, start, end, n, unit, code):
        """Pick n staff for a shift: rested ≥11 h, fewest hours this week; agency cover if the pool runs dry."""
        t0, t1 = day * DAY + start, day * DAY + end
        week = (day * DAY) // (7 * DAY)
        cands = []
        for sid in self.pool[pool_key]:
            sh = self.shifts[sid]
            if sh and sh[-1][1] > t0 - 11 * 60:
                continue
            hrs = sum((b - a) for a, b, *_ in sh if (a // (7 * DAY)) == week) / 60
            if hrs + (end - start) / 60 > 48:
                continue
            cands.append((hrs + self.Rs.random(), sid))
        cands.sort()
        chosen = [sid for _, sid in cands[:n]]
        while len(chosen) < n:
            sid = self._add_staff(self.staff[self.pool[pool_key][0]]["role"], unit, "Agency " + self.staff[self.pool[pool_key][0]]["title"].lower(), 1)[0]
            self.staff[sid]["agency"] = True
            self.pool[pool_key].append(sid)
            chosen.append(sid)
        for sid in chosen:
            self.shifts[sid].append((t0, t1, unit, code))
        return chosen

    # ------------------------------------------------------------------ build rosters for the whole horizon
    def build_rosters(self):
        first, last = -WARM // DAY, DAYS + 1
        self.on_duty = defaultdict(list)  # (unit, day, shiftcode) -> [sid]
        for d in range(first, last):
            wd = d % 7
            for code, a, b, n in ED_DOC_SHIFTS:
                n2 = n + (1 if code == "E" and self.sc["ed_evening"] else 0)
                self.on_duty[("EDDOC", d, code)] = self.roster("ed_doc", d, a, b, n2, "ED", code)
            for i, (code, a, b) in enumerate(NURSE_SHIFTS):
                self.on_duty[("TRIAGE", d, code)] = self.roster("triage", d, a, b, 1, "ED", code)
                self.on_duty[("ED", d, code)] = self.roster("ed_nurse", d, a, b, 5 if code != "N" else 4, "ED", code)
                for u in WARDS:
                    n = math.ceil(UNIT[u]["beds"] * 0.9 / self.ratio(u, i))
                    self.on_duty[(u, d, code)] = self.roster(f"nurse_{u}", d, a, b, n, u, code)
            for u in WARDS:
                if wd < 5:
                    self.on_duty[(u, d, "CONS")] = self.roster(f"cons_{u}", d, 8 * 60, 17 * 60, 1, u, "D")
                self.on_duty[(u, d, "RES")] = self.roster(f"res_{u}", d, 8 * 60, 20 * 60, 1 if wd >= 5 else 2, u, "D")
            self.on_duty[("WARDS", d, "NIGHT")] = self.roster("night_res", d, 20 * 60, 32 * 60, 2, "WARDS", "N")
            if wd >= 5:
                self.on_duty[("WARDS", d, "ONCALL")] = self.roster("oncall_cons", d, 9 * 60, 17 * 60, 1, "WARDS", "D")
            if wd < 5:
                self.on_duty[("OR", d, "SURG")] = self.roster("surgeon", d, 8 * 60, 18 * 60, 4, "OR", "D")
                self.on_duty[("OR", d, "ANAES")] = self.roster("anaes", d, 8 * 60, 18 * 60, 4, "OR", "D")

    def duty(self, key, t):
        d = math.floor(t / DAY)
        m = t - d * DAY
        if key == "EDDOC":
            code = "D" if 480 <= m < 960 else "E" if m >= 960 else "N"
            return self.on_duty.get(("EDDOC", d - 1 if code == "N" else d, code), [])
        code = "E" if 420 <= m < 900 else "L" if 900 <= m < 1380 else "N"
        dd = d - 1 if (code == "N" and m < 420) else d
        return self.on_duty.get((key, dd, code), [])

    def ward_doctor(self, unit, t):
        d = math.floor(t / DAY)
        m = t - d * DAY
        if 480 <= m < 1200:
            return (self.on_duty.get((unit, d, "RES")) or [None])[0]
        dd = d - 1 if m < 480 else d
        n = self.on_duty.get(("WARDS", dd, "NIGHT"), [None, None])
        return n[0] if unit in ("MEDA", "MEDB", "CCU") else n[-1]

    # ------------------------------------------------------------------ arrivals
    def gen_arrivals(self):
        R = self.R
        t = -WARM
        while t < HORIZON:
            d = math.floor(t / DAY)
            h = int((t - d * DAY) // 60)
            rate = ED_PER_DAY * DOW[d % 7] * HOURLY[h] / sum(HOURLY) / 60  # per minute
            t += R.expovariate(max(rate, 1e-6))
            if t >= HORIZON:
                break
            pid = f"P{len(self.patients) + 1:05d}"
            cw = [c[1] for c in COMPLAINTS]
            c = R.choices(COMPLAINTS, weights=cw)[0]
            esi = R.choices([1, 2, 3, 4, 5], weights=c[2])[0]
            age = max(1, min(95, int(R.gauss(48 if c[0] not in ("Minor complaint", "Injury / fall") else 36, 20))))
            self.patients[pid] = {"id": pid, "name": self.name(R), "age": age, "sex": R.choice("MF"), "mrn": f"AG{R.randint(100000, 999999)}",
                                  "complaint": c[0], "esi": esi, "arrive": round(t), "route": "ED", "dx": R.choice(c[5]), "c": c,
                                  "rng": R.random(), "seed": R.randint(0, 10 ** 9)}
            self.push(t, "arrive", pid)
        # elective lists: weekdays, 4 theatres × 3 slots
        for d in range(-WARM // DAY, DAYS):
            if d % 7 >= 5:
                continue
            for th in range(4):
                for slot in range(2):
                    proc = R.choice(ELECTIVE)
                    pid = f"P{len(self.patients) + 1:05d}"
                    self.patients[pid] = {"id": pid, "name": self.name(R), "age": int(R.gauss(58, 12)), "sex": R.choice("MF"),
                                          "mrn": f"AG{R.randint(100000, 999999)}", "complaint": proc[0], "esi": None, "route": "Elective",
                                          "arrive": d * DAY + 6 * 60 + 30, "dx": proc[0], "proc": proc, "theatre": th + 1, "slot": slot,
                                          "rng": R.random(), "seed": R.randint(0, 10 ** 9)}
                    self.push(d * DAY + 6 * 60 + 30, "elective", pid)

    # ------------------------------------------------------------------ ED flow
    def handle_arrive(self, t, pid):
        p = self.patients[pid]
        self.log(pid, t, "arrive", f"Arrived at the Emergency Department: {p['complaint'].lower()}")
        if p["esi"] == 1:
            self.log(pid, t + 1, "triage", "Taken straight to resuscitation (ESI 1)", (self.duty("TRIAGE", t) or [None])[0])
            p["triage_t"] = t + 1
            self.queue_doc(t + 1, pid)
            return
        start = max(t, self.triage_busy_until)
        dur = max(3, self.Rs.gauss(7, 2))
        self.triage_busy_until = start + dur
        self.push(start + dur, "triaged", pid)

    def handle_triaged(self, t, pid):
        p = self.patients[pid]
        nurse = (self.duty("TRIAGE", t) or [None])[0]
        p["triage_t"] = t
        p["triage_nurse"] = nurse
        self.log(pid, t, "triage", f"Triaged: ESI {p['esi']}", nurse)
        self.queue_doc(t, pid)
        if p["esi"] >= 3:
            patience = self.R.lognormvariate(math.log(200 if p["esi"] >= 4 else 330), 0.45)
            self.push(t + patience, "lwbs_check", pid)

    def queue_doc(self, t, pid, review=False):
        p = self.patients[pid]
        pri = (0 if review else p["esi"])
        heapq.heappush(self.ed_queue, (pri, t, pid, review))
        self.try_docs(t)

    def try_docs(self, t):
        on = self.duty("EDDOC", t)  # a list, in roster order: iterating a set of IDs would vary between processes
        free = [s for s in on if s not in self.ed_docs_busy]
        while free and self.ed_queue:
            pri, tq, pid, review = heapq.heappop(self.ed_queue)
            p = self.patients[pid]
            if p.get("left"):
                continue
            doc = min(free, key=lambda s: self.staff[s].get("_load", 0))
            free.remove(doc)
            self.staff[doc]["_load"] = self.staff[doc].get("_load", 0) + 1
            if review:
                dur = max(5, self.Rs.gauss(10, 3))
                self.ed_docs_busy[doc] = t + dur
                self.push(t + dur, "decided", pid, doc)
            else:
                dur = max(5, self.Rs.gauss(ASSESS_MIN[p["esi"]], ASSESS_MIN[p["esi"]] * 0.3))
                p["seen_t"], p["ed_doc"] = t, doc
                self.log(pid, t, "seen", "Assessed by ED doctor", doc)
                self.ed_docs_busy[doc] = t + dur
                self.push(t + dur, "assessed", pid, doc)
        # wake up at next shift boundary if work is waiting
        if self.ed_queue and not free:
            pass

    def doc_free(self, t, doc):
        self.ed_docs_busy.pop(doc, None)
        self.try_docs(t)

    def handle_lwbs(self, t, pid):
        p = self.patients[pid]
        if "seen_t" not in p and not p.get("left"):
            p["left"] = True
            p["depart"] = t
            p["disposition"] = "Left without being seen"
            self.metrics["lwbs"] += 1
            self.log(pid, t, "lwbs", "Left without being seen after a long wait")

    def handle_assessed(self, t, pid, doc):
        p = self.patients[pid]
        R = random.Random(p["seed"])
        esi, bias = p["esi"], p["c"][4]
        tests, ready = [], t
        if R.random() < min(1, LAB_P[esi] * bias):
            tat = max(25, R.gauss(65, 20)); tests.append(("labs", t + tat)); ready = max(ready, t + tat)
        if R.random() < min(1, XRAY_P[esi] * bias):
            tat = max(20, R.gauss(45, 15)); tests.append(("X-ray", t + tat)); ready = max(ready, t + tat)
        if R.random() < min(1, CT_P[esi] * bias):
            tat = max(40, R.gauss(110, 40)); tests.append(("CT scan", t + tat)); ready = max(ready, t + tat)
        p["tests"] = [(k, round(x)) for k, x in tests]
        for k, x in tests:
            self.log(pid, t + 2, "order", f"Ordered: {k}", doc)
            self.log(pid, x, "result", f"Result available: {k}")
        self.doc_free(t, doc)
        if tests:
            self.push(ready, "results", pid)
        else:
            self.push(t, "decided", pid, doc)

    def handle_results(self, t, pid):
        self.queue_doc(t, pid, review=True)

    def handle_decided(self, t, pid, doc):
        p = self.patients[pid]
        self.doc_free(t, doc) if doc in self.ed_docs_busy else None
        R = random.Random(p["seed"] + 1)
        p["decide_t"] = t
        if R.random() < ADMIT_P[p["esi"]]:
            unit = p["c"][3]
            if p["esi"] == 1 and R.random() < 0.6:
                unit = "ICU"
            elif p["esi"] == 2 and p["complaint"] in ("Breathlessness", "Fever") and R.random() < 0.15:
                unit = "ICU"
            if unit in ("MEDA", "MEDB"):  # the medical take goes to whichever medical ward has more room
                room = {u: len(self.free_beds[u]) - len(self.bed_queue[u]) for u in ("MEDA", "MEDB")}
                unit = max(room, key=lambda u: (room[u], R.random()))
            p["admit_unit"] = unit
            p["disposition"] = f"Admitted to {UNIT[unit]['name']}"
            self.log(pid, t, "decision", f"Decision to admit to {UNIT[unit]['name']} ({p['dx']})", doc)
            self.request_bed(t, pid, unit)
        else:
            p["depart"] = t + max(10, R.gauss(25, 10))
            p["disposition"] = "Discharged home from ED"
            self.log(pid, t, "decision", f"Discharge from ED: {p['dx']}", doc)
            self.log(pid, p["depart"], "depart", "Left the department")

    # ------------------------------------------------------------------ beds
    def request_bed(self, t, pid, unit, prio=1):
        self.bed_queue[unit].append((prio, t, pid))
        self.bed_queue[unit].sort()
        self.assign_beds(t, unit)

    def assign_beds(self, t, unit):
        while self.free_beds[unit] and self.bed_queue[unit]:
            prio, tq, pid = self.bed_queue[unit].pop(0)
            p = self.patients[pid]
            if p.get("cancelled"):
                continue
            bed = self.free_beds[unit].pop(0)
            self.admit(t, pid, unit, bed)

    def admit(self, t, pid, unit, bed):
        p = self.patients[pid]
        R = random.Random(p["seed"] + 2)
        prev = self.bed_of.get(pid)
        if prev:
            self.release(t, pid)
        else:
            if p["route"] == "ED":
                p["depart"] = t
                p["boarding_min"] = round(t - p["decide_t"])
            p["admit_t"] = t
        self.bed_of[pid] = (unit, bed, t)
        doc = self.ward_doctor(unit, t)
        self.log(pid, t, "admit" if not prev else "transfer", f"{'Admitted' if not prev else 'Transferred'} to {UNIT[unit]['name']}, bed {bed}", doc)
        if p["route"] == "Elective" and not prev:
            day = math.floor(t / DAY)
            start = max(t + 60, day * DAY + 8 * 60 + p["slot"] * 160)
            surgeons = self.on_duty.get(("OR", day, "SURG"), [None] * 4)
            anaes = self.on_duty.get(("OR", day, "ANAES"), [None] * 4)
            p["surgeon"], p["anaesthetist"] = surgeons[(p["theatre"] - 1) % len(surgeons)], anaes[(p["theatre"] - 1) % len(anaes)]
            dur = max(40, R.gauss(p["proc"][1], p["proc"][1] * 0.2))
            self.log(pid, start, "surgery", f"Theatre {p['theatre']}: {p['proc'][0]} started", p["surgeon"])
            self.log(pid, start + dur, "surgery", f"Surgery finished ({round(dur)} min); anaesthesia by", p["anaesthetist"])
            p["los_plan"] = (start + dur - t) + p["proc"][2] * DAY * R.lognormvariate(0, 0.3)
            if p["proc"][2] >= 4 and R.random() < 0.5:
                self.push(start + dur + 30, "to_icu", pid)
        elif unit == "ICU" and not prev:
            p["los_plan"] = DAY * R.lognormvariate(math.log(2.0), 0.5)
            self.push(t + p["los_plan"], "stepdown", pid)
            return
        elif not prev:
            med = {"CCU": 2.8, "MEDA": 3.4, "MEDB": 3.0, "SURG": 2.8}[unit]
            p["los_plan"] = DAY * R.lognormvariate(math.log(med), 0.55)
        elif unit == "ICU":
            self.push(t + DAY * R.lognormvariate(math.log(2), 0.5), "stepdown", pid)
            return
        else:
            p["los_plan"] = DAY * R.lognormvariate(math.log(2.5), 0.5)
        # deterioration risk rises with patients per nurse
        ratio = self.ratio(unit, 0) if unit != "ICU" else 2
        days = p["los_plan"] / DAY
        risk = 1 - (1 - 0.010 * (ratio / 5) ** 1.2) ** days
        if R.random() < risk:
            self.push(t + R.random() * p["los_plan"], "deteriorate", pid)
        self.schedule_discharge(t, pid)

    def schedule_discharge(self, t, pid):
        p = self.patients[pid]
        R = random.Random(p["seed"] + 3)
        target = t + p["los_plan"]
        d = math.floor(target / DAY)
        if self.sc["early_discharge"]:
            tod = R.uniform(9.5 * 60, 13 * 60)
        else:
            tod = R.uniform(11 * 60, 19 * 60)
            while d % 7 >= 5 and R.random() < 0.6:  # weekend: fewer senior decisions, more patients wait for Monday
                d += 1
        when = max(t + 6 * 60, d * DAY + tod)
        p["discharge_plan"] = when
        self.push(when, "discharge", pid, p.get("_gen", 0))

    def release(self, t, pid):
        unit, bed, t0 = self.bed_of.pop(pid)
        self.stays.append((pid, unit, bed, t0, t))
        clean = max(30, self.Rs.gauss(60, 15))
        self.push(t + clean, "bed_free", unit, bed)

    def handle_bed_free(self, t, unit, bed):
        self.free_beds[unit].append(bed)
        self.free_beds[unit].sort()
        self.assign_beds(t, unit)

    def handle_discharge(self, t, pid, gen):
        p = self.patients[pid]
        if pid not in self.bed_of or p.get("_gen", 0) != gen:
            return
        unit = self.bed_of[pid][0]
        R = random.Random(p["seed"] + 4)
        died = R.random() < (0.12 if unit == "ICU" else 0.012 if p.get("esi") in (1, 2) else 0.003)
        p["discharge_t"] = t
        p["disposition"] = "Died in hospital" if died else "Discharged home"
        self.log(pid, t, "discharge", "Died in hospital" if died else "Discharged home with summary and follow-up", self.ward_doctor(unit, t))
        self.release(t, pid)

    def handle_stepdown(self, t, pid):
        p = self.patients[pid]
        if pid not in self.bed_of or self.bed_of[pid][0] != "ICU":
            return
        target = p.get("admit_unit") if p.get("admit_unit") not in (None, "ICU") else ("SURG" if p["route"] == "Elective" or p["complaint"] in ("Injury / fall", "Abdominal pain") else "MEDA")
        p["_gen"] = p.get("_gen", 0) + 1
        if random.Random(p["seed"] + 6).random() < 0.10:  # ICU mortality
            p["discharge_t"] = t
            p["disposition"] = "Died in hospital"
            self.log(pid, t, "discharge", "Died in intensive care", self.ward_doctor("ICU", t))
            self.release(t, pid)
            return
        p["stepdown_wait_from"] = t
        self.log(pid, t, "plan", f"Fit for step-down to {UNIT[target]['name']}; waiting for a bed")
        self.request_bed(t, pid, target, prio=0)

    def handle_to_icu(self, t, pid):
        p = self.patients[pid]
        if pid not in self.bed_of:
            return
        p["_gen"] = p.get("_gen", 0) + 1
        self.request_bed(t, pid, "ICU", prio=0)

    def handle_deteriorate(self, t, pid):
        p = self.patients[pid]
        if pid not in self.bed_of:
            return
        unit = self.bed_of[pid][0]
        doc = self.ward_doctor(unit, t)
        self.rrt.append((pid, round(t), unit, doc))
        self.log(pid, t, "rrt", "Early-warning score 7: rapid-response call", doc)
        R = random.Random(p["seed"] + 5)
        if unit != "ICU" and R.random() < 0.35:
            p["_gen"] = p.get("_gen", 0) + 1
            self.log(pid, t + 20, "plan", "Referred to ICU", doc)
            self.request_bed(t + 20, pid, "ICU", prio=0)

    def handle_elective(self, t, pid):
        self.request_bed(t, pid, "SURG", prio=0)  # planned admissions get the first free surgical bed
        self.push(t + 510, "cancel_check", pid)  # day-of-surgery admission: cancelled if no post-op bed by 15:00

    def handle_cancel_check(self, t, pid):
        p = self.patients[pid]
        if pid not in self.bed_of and "admit_t" not in p:
            p["cancelled"] = True
            p["disposition"] = "Operation cancelled: no bed"
            self.cancelled.append((pid, round(t)))
            self.log(pid, t, "cancel", "Operation cancelled on the day: no surgical bed")
            self.bed_queue["SURG"] = [q for q in self.bed_queue["SURG"] if q[2] != pid]

    def handle_shift(self, t):
        self.try_docs(t)

    # ------------------------------------------------------------------ run
    def run(self):
        self.build_rosters()
        self.gen_arrivals()
        for d in range(-WARM // DAY, DAYS + 1):
            for _, a, _, _ in ED_DOC_SHIFTS:
                self.push(d * DAY + a, "shift")
        H = {"arrive": self.handle_arrive, "triaged": self.handle_triaged, "lwbs_check": self.handle_lwbs, "assessed": self.handle_assessed,
             "results": self.handle_results, "decided": self.handle_decided, "bed_free": self.handle_bed_free, "discharge": self.handle_discharge,
             "stepdown": self.handle_stepdown, "to_icu": self.handle_to_icu, "deteriorate": self.handle_deteriorate, "elective": self.handle_elective,
             "cancel_check": self.handle_cancel_check, "shift": self.handle_shift}
        while self.heap:
            t, _, kind, data = heapq.heappop(self.heap)
            if t > HORIZON + 2 * DAY:
                break
            H[kind](t, *data)
            freed = False
            for doc, until in list(self.ed_docs_busy.items()):
                if until <= t:
                    self.ed_docs_busy.pop(doc)
                    freed = True
            if freed or kind in ("decided", "assessed"):
                self.try_docs(t)
        for pid, (unit, bed, t0) in list(self.bed_of.items()):
            self.stays.append((pid, unit, bed, t0, None))
        self.post_process()
        return self

    # ------------------------------------------------------------------ nursing, rounds, vitals (post-hoc)
    def post_process(self):
        self.tasks = defaultdict(list)       # sid -> [(t, pid, kind, delay)]
        self.nurse_shift_load = defaultdict(list)  # sid -> [(shift_start, patients)]
        self.pt_nurses = defaultdict(list)   # pid -> [(t0, t1, sid)]
        self.vitals = defaultdict(list)      # pid -> [(t, hr, sbp, dbp, rr, spo2, temp, news)]
        self.meds = defaultdict(list)        # pid -> [(t, drug, sid, delay)]
        self.rounds = defaultdict(list)      # sid -> [(t, pid)]
        rrt_times = defaultdict(list)
        for pid, t, unit, doc in self.rrt:
            rrt_times[pid].append(t)
        by_unit_day = defaultdict(list)  # (unit, day) -> stays overlapping that day
        for s in self.stays:
            end = s[4] if s[4] is not None else HORIZON + DAY
            for d in range(math.floor(s[3] / DAY), math.floor(end / DAY) + 1):
                by_unit_day[(s[1], d)].append(s)
        for unit in WARDS:
            for d in range(-WARM // DAY, DAYS + 1):
                cand = {id(x): x for x in by_unit_day.get((unit, d), []) + by_unit_day.get((unit, d + 1), [])}.values()
                for i, (code, a, b) in enumerate(NURSE_SHIFTS):
                    t0, t1 = d * DAY + a, d * DAY + b
                    nurses = self.on_duty.get((unit, d, code), [])
                    if not nurses:
                        continue
                    present = [s for s in cand if s[3] < t1 and (s[4] is None or s[4] > t0)]
                    present.sort(key=lambda s: s[2])
                    load = defaultdict(list)
                    for k, s in enumerate(present):
                        load[nurses[k % len(nurses)]].append(s)
                    for sid, ss in load.items():
                        self.nurse_shift_load[sid].append((t0, len(ss)))
                    for sid in nurses:
                        if sid not in load:
                            self.nurse_shift_load[sid].append((t0, 0))
                    ideal = self.ratio(unit, i) if unit != "ICU" else 2
                    for sid, ss in load.items():
                        n = len(ss)
                        for (pid, _, bed, s0, s1) in ss:
                            a0, a1 = max(t0, s0), min(t1, s1 if s1 is not None else t1)
                            self.pt_nurses[pid].append((a0, a1, sid))
                            p = self.patients[pid]
                            R = random.Random(p["seed"] + t0)
                            every = UNIT[unit]["vitals_every"]
                            tt = (a0 // every + 1) * every
                            while tt < a1:
                                delay = R.lognormvariate(math.log(6 + 5 * n + 15 * max(0, n - ideal)), 0.7)
                                self.tasks[sid].append((tt, pid, "vitals", round(delay)))
                                self.vitals[pid].append(self._vital(p, tt + delay, rrt_times[pid], R))
                                tt += every
                            for hr in (8, 14, 20):
                                for base in (d * DAY + hr * 60, (d + 1) * DAY + hr * 60):
                                    if a0 <= base < a1:
                                        delay = R.lognormvariate(math.log(8 + 5 * n + 15 * max(0, n - ideal)), 0.7)
                                        drugs = DRUGS.get(p["complaint"], ["Paracetamol 1 g", "Enoxaparin 40 mg SC"])
                                        self.tasks[sid].append((base, pid, "meds", round(delay)))
                                        self.meds[pid].append((round(base + delay), ", ".join(drugs[:3]), sid, round(delay)))
        # ED nursing: patients in the department share the ED nurses on shift; hourly observations are their tasks
        ed_pts = [p for p in self.patients.values() if p["route"] == "ED" and p.get("triage_t") is not None]
        for d in range(-WARM // DAY, DAYS + 1):
            for code, a, b in NURSE_SHIFTS:
                t0, t1 = d * DAY + a, d * DAY + b
                nurses = self.on_duty.get(("ED", d, code), [])
                if not nurses:
                    continue
                present = sorted((p for p in ed_pts if p["triage_t"] < t1 and p.get("depart", HORIZON + DAY) > t0), key=lambda p: p["arrive"])
                load = defaultdict(list)
                for k, p in enumerate(present):
                    load[nurses[k % len(nurses)]].append(p)
                for sid in nurses:
                    ps = load.get(sid, [])
                    self.nurse_shift_load[sid].append((t0, len(ps)))
                    for p in ps:
                        a0, a1 = max(t0, p["triage_t"]), min(t1, p.get("depart", t1))
                        self.pt_nurses[p["id"]].append((a0, a1, sid))
                        R = random.Random(p["seed"] + t0)
                        tt = a0 + 60
                        while tt < a1:
                            delay = R.lognormvariate(math.log(5 + 2.5 * len(ps)), 0.7)
                            self.tasks[sid].append((tt, p["id"], "obs", round(delay)))
                            self.vitals[p["id"]].append(self._vital(p, tt + delay, rrt_times[p["id"]], R))
                            tt += 60
        # ward rounds: consultant weekdays 09–12, on-call consultant on weekends for new and unwell patients
        for (pid, unit, bed, s0, s1) in self.stays:
            for d in range(math.floor(s0 / DAY), math.floor((s1 if s1 is not None else HORIZON) / DAY) + 1):
                t = d * DAY + 9 * 60 + random.Random(f"{pid}-{d}").uniform(0, 180)
                if not (s0 + 120 < t < (s1 if s1 is not None else HORIZON + DAY)):
                    continue
                if d % 7 < 5:
                    doc = (self.on_duty.get((unit, d, "CONS")) or [None])[0]
                elif t - s0 < DAY or rrt_times[pid]:
                    doc = (self.on_duty.get(("WARDS", d, "ONCALL")) or [None])[0]
                else:
                    continue
                if doc:
                    self.rounds[doc].append((round(t), pid))
                    self.log(pid, t, "round", "Ward round: reviewed, plan updated", doc)
        for pid in self.events:
            self.events[pid].sort()
        for pid in self.vitals:
            self.vitals[pid].sort()
        for pid in self.meds:
            self.meds[pid].sort()
        for sid in self.tasks:
            self.tasks[sid].sort()

    def _vital(self, p, t, rrts, R):
        sick = 1 if (p.get("esi") or 3) <= 2 else 0
        near = any(0 <= t - r < 360 for r in rrts) or any(0 <= r - t < 120 for r in rrts)
        hr = R.gauss(84 + 10 * sick + (30 if near else 0), 8)
        sbp = R.gauss(124 - (25 if near else 0), 12)
        rr = R.gauss(17 + 2 * sick + (8 if near else 0), 2)
        spo2 = min(100, R.gauss(96 - sick - (5 if near else 0), 1.5))
        temp = R.gauss(37.0 + (0.4 if p["complaint"] == "Fever" else 0) + (0.8 if near else 0), 0.35)
        news = (3 if rr >= 25 else 2 if rr >= 21 else 0) + (3 if spo2 <= 91 else 2 if spo2 <= 93 else 1 if spo2 <= 95 else 0) + \
               (3 if sbp <= 90 else 2 if sbp <= 100 else 1 if sbp <= 110 else 0) + (3 if hr >= 131 else 2 if hr >= 111 else 1 if hr >= 91 else 0) + \
               (2 if temp >= 39.1 else 1 if temp >= 38.1 else 0)
        return (round(t), round(hr), round(sbp), round(sbp * 0.62 + R.gauss(0, 5)), round(rr), round(spo2), round(temp, 1), news)


# ------------------------------------------------------------------ public API (cached per scenario)
@lru_cache(maxsize=8)
def run(key: str = "e0r0d0") -> Sim:
    e, r, d = int(key[1]), int(key[3]), int(key[5])
    return Sim(ed_evening=e, ward_ratio=r, early_discharge=d).run()


def clock(t: float) -> dict:
    d = math.floor(t / DAY)
    m = int(t - d * DAY)
    return {"day": d + 1, "dow": WEEKDAYS[d % 7], "hhmm": f"{m // 60:02d}:{m % 60:02d}"}


def meta(key: str) -> dict:
    s = run(key)
    return {"scenario": s.sc, "key": key, "days": DAYS, "horizon": HORIZON, "units": [{k: v for k, v in u.items()} for u in UNITS],
            "weekdays": WEEKDAYS, "staff_count": len(s.staff), "fictional": True,
            "staff": [{k: v for k, v in st.items() if not k.startswith("_")} for st in s.staff.values()]}


def _ed_state(p, t):
    if p["route"] != "ED" or p["arrive"] > t:
        return None
    dep = p.get("depart")
    if dep is not None and dep <= t:
        return None
    if "triage_t" not in p or p["triage_t"] > t:
        return "waiting triage"
    if p.get("left") and p["depart"] <= t:
        return None
    if "seen_t" not in p or p["seen_t"] > t:
        return "waiting doctor"
    if "decide_t" not in p or p["decide_t"] > t:
        return "being seen / tests"
    if p.get("admit_unit"):
        return "boarding (waiting for bed)"
    return "leaving"


def series(key: str) -> dict:
    """Hourly time series over the report window."""
    s = run(key)
    H = HORIZON // 60
    occ = {u: [0] * H for u in WARDS}
    for (pid, unit, bed, a, b) in s.stays:
        b = HORIZON if b is None else b
        for h in range(max(0, math.ceil(a / 60)), min(H, math.ceil(b / 60))):
            occ[unit][h] += 1
    wait_doc, in_ed, boarding = [0] * H, [0] * H, [0] * H
    arrivals, d2d = [0] * H, [[] for _ in range(H)]
    for p in s.patients.values():
        if p["route"] != "ED":
            continue
        a = p["arrive"]
        if 0 <= a < HORIZON:
            arrivals[a // 60] += 1
            if "seen_t" in p:
                d2d[a // 60].append(p["seen_t"] - a)
        end = p.get("depart", HORIZON)
        for h in range(max(0, math.ceil(a / 60)), min(H, math.ceil(end / 60))):
            in_ed[h] += 1
            tt = h * 60
            st = _ed_state(p, tt)
            if st == "waiting doctor" or st == "waiting triage":
                wait_doc[h] += 1
            elif st and st.startswith("boarding"):
                boarding[h] += 1
    med = [round(sorted(x)[len(x) // 2]) if x else None for x in d2d]
    return {"hours": H, "occupancy": occ, "beds": {u: UNIT[u]["beds"] for u in WARDS}, "ed_waiting": wait_doc, "ed_census": in_ed,
            "boarding": boarding, "arrivals": arrivals, "door_to_doc_median": med}


def snapshot(key: str, t: int) -> dict:
    s = run(key)
    beds = []
    for (pid, unit, bed, a, b) in s.stays:
        if a <= t and (b is None or b > t):
            p = s.patients[pid]
            news = None
            for v in s.vitals.get(pid, []):
                if v[0] <= t:
                    news = v[7]
            beds.append({"unit": unit, "bed": bed, "pid": pid, "name": p["name"], "age": p["age"], "dx": p["dx"],
                         "news": news, "since": a, "discharge_due": p.get("discharge_t") is not None and p.get("discharge_t", 1e9) - t < 6 * 60})
    ed = []
    for p in s.patients.values():
        st = _ed_state(p, t)
        if st:
            ed.append({"pid": p["id"], "name": p["name"], "age": p["age"], "esi": p["esi"], "state": st, "arrive": p["arrive"], "complaint": p["complaint"]})
    duty = []
    for sid, sh in s.shifts.items():
        for (a, b, unit, code) in sh:
            if a <= t < b:
                st = s.staff[sid]
                load = None
                if st["role"] == "nurse" and unit in WARDS:
                    load = next((n for (t0, n) in reversed(s.nurse_shift_load.get(sid, [])) if t0 <= t), None)
                duty.append({"sid": sid, "name": st["name"], "title": st["title"], "unit": unit, "role": st["role"], "until": b, "load": load,
                             "agency": bool(st.get("agency"))})
                break
    return {"t": t, "clock": clock(t), "beds": beds, "ed": ed, "duty": duty}


def patient(key: str, pid: str) -> dict | None:
    s = run(key)
    p = s.patients.get(pid)
    if not p:
        return None
    staff = lambda sid: ({"sid": sid, "name": s.staff[sid]["name"], "title": s.staff[sid]["title"]} if sid in s.staff else None)
    rec = {k: v for k, v in p.items() if k not in ("c", "rng", "seed", "_gen", "proc", "los_plan", "discharge_plan")}
    rec["events"] = [{"t": t, "clock": clock(t), "kind": k, "text": x, "by": staff(sid)} for (t, k, x, sid) in s.events.get(pid, [])]
    rec["vitals"] = [{"t": v[0], "hr": v[1], "sbp": v[2], "dbp": v[3], "rr": v[4], "spo2": v[5], "temp": v[6], "news": v[7]} for v in s.vitals.get(pid, [])]
    rec["meds"] = [{"t": m[0], "clock": clock(m[0]), "drugs": m[1], "by": staff(m[2]), "delay": m[3]} for m in s.meds.get(pid, [])]
    rec["nurses"] = [{"from": a, "to": b, "nurse": staff(sid)} for (a, b, sid) in s.pt_nurses.get(pid, [])]
    rec["stays"] = [{"unit": u, "bed": bd, "from": a, "to": b} for (pp, u, bd, a, b) in s.stays if pp == pid]
    for k in ("triage_nurse", "ed_doc", "surgeon", "anaesthetist"):
        if p.get(k):
            rec[k] = staff(p[k])
    rec["arrive_clock"] = clock(p["arrive"])
    return rec


def _window(t0, t1):
    return lambda t: t0 <= t < t1


@lru_cache(maxsize=64)
def staff_board(key: str, t0: int = 0, t1: int = HORIZON) -> list[dict]:
    s = run(key)
    inw = _window(t0, t1)
    seen, decided = defaultdict(int), defaultdict(int)
    wait_by_doc = defaultdict(list)
    clerked = defaultdict(int)
    rrt_by = defaultdict(int)
    for p in s.patients.values():
        if p.get("ed_doc") and inw(p.get("seen_t", -1)):
            seen[p["ed_doc"]] += 1
            wait_by_doc[p["ed_doc"]].append(p["seen_t"] - p.get("triage_t", p["arrive"]))
    for pid, evs in s.events.items():
        for (t, k, x, sid) in evs:
            if sid and inw(t):
                if k == "decision":
                    decided[sid] += 1
                elif k == "admit":
                    clerked[sid] += 1
                elif k == "rrt":
                    rrt_by[sid] += 1
    out = []
    for sid, st in s.staff.items():
        sh = [x for x in s.shifts.get(sid, []) if inw(x[0])]
        if not sh:
            continue
        hours = sum((b - a) for a, b, *_ in sh) / 60
        weeks = max(1, (t1 - t0) / (7 * DAY))
        row = {"sid": sid, "name": st["name"], "title": st["title"], "unit": st["unit"], "role": st["role"], "agency": bool(st.get("agency")),
               "shifts": len(sh), "hours": round(hours), "hours_per_week": round(hours / weeks, 1),
               "nights": sum(1 for x in sh if x[3] == "N")}
        if st["role"] == "nurse":
            loads = [n for (a, n) in s.nurse_shift_load.get(sid, []) if inw(a)]
            tasks = [x for x in s.tasks.get(sid, []) if inw(x[0])]
            row.update({"avg_patients": round(sum(loads) / len(loads), 1) if loads else None, "max_patients": max(loads) if loads else None,
                        "tasks": len(tasks), "late_pct": round(100 * sum(1 for x in tasks if x[3] > 60) / len(tasks), 1) if tasks else None,
                        "median_delay": sorted(x[3] for x in tasks)[len(tasks) // 2] if tasks else None})
        else:
            w = wait_by_doc.get(sid, [])
            row.update({"patients_seen": seen.get(sid, 0), "decisions": decided.get(sid, 0), "admissions_clerked": clerked.get(sid, 0),
                        "rrt_calls": rrt_by.get(sid, 0), "rounds": sum(1 for (t, pid) in s.rounds.get(sid, []) if inw(t)),
                        "median_wait_to_me": round(sorted(w)[len(w) // 2]) if w else None})
        out.append(row)
    return out


def staff_detail(key: str, sid: str) -> dict | None:
    s = run(key)
    st = s.staff.get(sid)
    if not st:
        return None
    shifts = [{"from": a, "to": b, "unit": u, "code": c, "clock": clock(a)} for (a, b, u, c) in s.shifts.get(sid, []) if b > 0 and a < HORIZON]
    loads = {a: n for (a, n) in s.nurse_shift_load.get(sid, [])}
    for x in shifts:
        x["patients"] = loads.get(x["from"])
    touched = defaultdict(lambda: {"n": 0, "kinds": set()})
    for (t, pid, kind, delay) in s.tasks.get(sid, []):
        if 0 <= t < HORIZON:
            touched[pid]["n"] += 1
            touched[pid]["kinds"].add(kind)
    for pid, evs in s.events.items():
        for (t, k, x, who) in evs:
            if who == sid and 0 <= t < HORIZON:
                touched[pid]["n"] += 1
                touched[pid]["kinds"].add(k)
    for (t, pid) in s.rounds.get(sid, []):
        if 0 <= t < HORIZON:
            touched[pid]["kinds"].add("round")
    pts = sorted(({"pid": pid, "name": s.patients[pid]["name"], "complaint": s.patients[pid]["complaint"], "touches": v["n"], "kinds": sorted(v["kinds"])}
                  for pid, v in touched.items()), key=lambda x: -x["touches"])
    board = next((r for r in staff_board(key) if r["sid"] == sid), None)
    tasks = [{"t": t, "pid": pid, "kind": k, "delay": dl} for (t, pid, k, dl) in s.tasks.get(sid, []) if 0 <= t < HORIZON]
    return {"staff": {k: v for k, v in st.items() if not k.startswith("_")}, "shifts": shifts, "patients": pts[:200], "patients_total": len(pts),
            "metrics": board, "task_delays": [x["delay"] for x in tasks][:4000]}


def kpis(key: str, t0: int = 0, t1: int = HORIZON) -> dict:
    s = run(key)
    inw = _window(t0, t1)
    ed = [p for p in s.patients.values() if p["route"] == "ED" and inw(p["arrive"])]
    d2d = sorted(p["seen_t"] - p["arrive"] for p in ed if "seen_t" in p)
    los_ed = [p["depart"] - p["arrive"] for p in ed if p.get("depart") is not None]
    board = [p["boarding_min"] for p in ed if p.get("boarding_min") is not None]
    adm = [p for p in s.patients.values() if inw(p.get("admit_t", -1))]
    tasks = [x for v in s.tasks.values() for x in v if inw(x[0])]
    disc = [p for p in s.patients.values() if inw(p.get("discharge_t", -1)) and p["disposition"] == "Discharged home"]
    q = lambda xs, f: (sorted(xs)[int(len(xs) * f)] if xs else None)
    return {"ed_arrivals": len(ed), "door_to_doctor_median": q(d2d, 0.5), "door_to_doctor_p90": q(d2d, 0.9),
            "ed_4h_pct": round(100 * sum(1 for x in los_ed if x <= 240) / len(los_ed), 1) if los_ed else None,
            "lwbs": sum(1 for p in ed if p.get("left")), "lwbs_pct": round(100 * sum(1 for p in ed if p.get("left")) / len(ed), 1) if ed else None,
            "boarding_median": q(board, 0.5), "boarding_p90": q(board, 0.9), "admissions": len(adm),
            "elective_cancelled": sum(1 for (pid, t) in s.cancelled if inw(t)),
            "rrt_calls": sum(1 for (pid, t, u, d) in s.rrt if inw(t)),
            "late_tasks_pct": round(100 * sum(1 for x in tasks if x[3] > 60) / len(tasks), 1) if tasks else None,
            "discharges_before_noon_pct": round(100 * sum(1 for p in disc if (p["discharge_t"] % DAY) < 12 * 60) / len(disc), 1) if disc else None,
            "agency_shifts": sum(1 for sid, st in s.staff.items() if st.get("agency") for x in s.shifts[sid] if inw(x[0])),
            "deaths": sum(1 for p in s.patients.values() if inw(p.get("discharge_t", -1)) and p["disposition"] == "Died in hospital")}
