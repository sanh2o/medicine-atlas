"""Sub-Dashboard 15: role-play one person's day at Atlas General (/day-in-the-life).

Builds playable shift scripts from the Hospital COO simulation (hospitalcoo.py, baseline scenario): the real patients,
tasks, admissions, deteriorations and discharges that one simulated staff member had in one shift, turned into
"items" the player chooses between. Each item has an arrival time, a due time, a duration and a priority; some carry
a clinical decision with a guideline-based answer (NEWS2 escalation; ED admit/discharge against the simulated
senior decision). The front end (frontend/dayinlife_app.js) runs the clock and scores the shift.
Also a patient-journey walkthrough built from a patient record. Everything is synthetic.
"""
from __future__ import annotations

import random
from functools import lru_cache

from . import hospitalcoo as H

DAY = H.DAY
NEWS2_SRC = "https://www.rcp.ac.uk/improving-care/resources/national-early-warning-score-news-2/"
PRIO = {"critical": 4, "high": 3, "routine": 2, "low": 1}


def _hm(t):
    return H.clock(t)["hhmm"]


def _vital_at(s, pid, t):
    best = None
    for v in s.vitals.get(pid, []):
        if v[0] <= t + 30:
            best = v
    return {"hr": best[1], "sbp": best[2], "rr": best[4], "spo2": best[5], "temp": best[6], "news": best[7]} if best else None


def news_choice(news, context="observations"):
    """NEWS2 clinical response (Royal College of Physicians 2017)."""
    opts = [
        {"id": "emergency", "label": "Call the rapid-response team now and stay with the patient"},
        {"id": "urgent", "label": "Ask the doctor to review within the hour; repeat observations hourly"},
        {"id": "ward", "label": "Inform the nurse in charge; repeat observations in 4 hours"},
        {"id": "routine", "label": "Continue routine observations"},
    ]
    right = "emergency" if news >= 7 else "urgent" if news >= 5 else "ward" if news >= 1 else "routine"
    why = {"emergency": "NEWS2 of 7 or more means an emergency response: continuous monitoring and a critical-care-competent team.",
           "urgent": "NEWS2 of 5–6 is the key threshold: urgent review by a clinician who can assess acute illness; at least hourly observations.",
           "ward": "NEWS2 of 1–4: ward-based response; inform the registered nurse in charge, observations at least every 4–6 hours.",
           "routine": "NEWS2 of 0: routine observations at least every 12 hours."}
    for o in opts:
        o["correct"] = o["id"] == right
        o["feedback"] = why[right] if o["correct"] else f"Not quite. {why[right]}"
    return {"prompt": f"NEWS2 score on these {context} is {news}. What do you do?", "options": opts, "source": NEWS2_SRC}


# ------------------------------------------------------------------ shift catalogue
@lru_cache(maxsize=2)
def catalogue(key="e0r0d0") -> dict:
    s = H.run(key)
    out = {"nurse": [], "ed": [], "night": [], "patient": []}
    # ward nurse early shifts: pick a quiet, a typical and a busy one, plus one with a deterioration
    cands = []
    for u in ("MEDA", "MEDB", "SURG", "CCU"):
        for d in range(2, 27):
            for sid in s.on_duty.get((u, d, "E"), []):
                t0 = d * DAY + 7 * 60
                load = next((n for (a, n) in s.nurse_shift_load.get(sid, []) if a == t0), 0)
                pts = {pid for pid, rows in s.pt_nurses.items() for (a, b, ss) in rows if ss == sid and t0 <= a < t0 + 480}
                rrt = sum(1 for (pid, t, uu, doc) in s.rrt if pid in pts and t0 <= t < t0 + 480)
                cands.append((load, rrt, d, u, sid))
    cands.sort()
    picks = [cands[len(cands) // 6], cands[len(cands) // 2], cands[-3]]
    with_rrt = [c for c in cands if c[1] > 0]
    if with_rrt:
        picks.append(with_rrt[len(with_rrt) // 2])
    labels = ["Quieter shift", "Typical shift", "Busy shift", "A patient deteriorates"]
    for lab, (load, rrt, d, u, sid) in zip(labels, picks):
        out["nurse"].append({"id": f"nurse:{sid}:{d}", "label": lab, "who": s.staff[sid]["name"], "unit": H.UNIT[u]["name"],
                             "when": f"{H.WEEKDAYS[d % 7]} (day {d + 1}) 07:00–15:00", "load": load, "rrt": rrt})
    # ED doctor evening shifts
    eds = []
    for d in range(2, 27):
        for sid in s.on_duty.get(("EDDOC", d, "E"), []):
            mine = [p for p in s.patients.values() if p.get("ed_doc") == sid and d * DAY + 960 <= p.get("seen_t", -1) < d * DAY + 1440]
            work = sum(H.ASSESS_MIN[p["esi"]] + (5 if p.get("tests") else 0) for p in mine)  # minutes of doctor time the shift demands
            eds.append((work, len(mine), d, sid))
    eds.sort()
    # keep shifts playable by one doctor: the busiest evenings needed a colleague's help in the simulation
    q = lambda f: eds[int(len(eds) * f)]
    for lab, (work, n, d, sid) in zip(["Lighter evening", "Typical evening", "Hardest playable evening"], [q(0.12), q(0.35), q(0.55)]):
        out["ed"].append({"id": f"ed:{sid}:{d}", "label": f"{lab} · {work / 60:.1f} h of doctor work", "who": s.staff[sid]["name"], "unit": "Emergency Department",
                          "when": f"{H.WEEKDAYS[d % 7]} (day {d + 1}) 16:00–24:00", "load": n, "rrt": 0, "work_h": round(work / 60, 1)})
    # night residents
    nights = []
    for d in range(2, 27):
        for sid in s.on_duty.get(("WARDS", d, "NIGHT"), []):
            t0, t1 = d * DAY + 1200, d * DAY + 1920
            rr = sum(1 for (pid, t, u, doc) in s.rrt if doc == sid and t0 <= t < t1)
            adm = sum(1 for (pid, u, bed, a, b) in s.stays if t0 <= a < t1 and s.ward_doctor(u, a) == sid)
            nights.append((adm + 3 * rr, rr, adm, d, sid))
    nights.sort()
    for lab, (_, rr, adm, d, sid) in zip(["Calmer night", "Typical night", "Heavy night"], [nights[len(nights) // 5], nights[len(nights) // 2], nights[-2]]):
        out["night"].append({"id": f"night:{sid}:{d}", "label": lab, "who": s.staff[sid]["name"], "unit": "All wards (cross-cover)",
                             "when": f"{H.WEEKDAYS[d % 7]} (day {d + 1}) 20:00 → 08:00", "load": adm, "rrt": rr})
    # patients: an admitted ED patient, a quick ED visit, a planned operation, a long wait
    pts = [p for p in s.patients.values() if 2 * DAY < p["arrive"] < 25 * DAY]
    adm = sorted([p for p in pts if p["route"] == "ED" and p.get("admit_t") and p.get("discharge_t")], key=lambda p: p["discharge_t"] - p["arrive"])
    quick = [p for p in pts if p["route"] == "ED" and not p.get("admit_unit") and not p.get("left") and p.get("depart")]
    elect = [p for p in pts if p["route"] == "Elective" and p.get("discharge_t")]
    board = sorted([p for p in pts if p.get("boarding_min")], key=lambda p: p["boarding_min"])
    for lab, p in [("Admitted through the ED", adm[len(adm) // 2] if adm else None), ("A quick ED visit", quick[len(quick) // 3] if quick else None),
                   ("Planned operation", elect[len(elect) // 2] if elect else None), ("A long wait for a bed", board[-5] if len(board) > 5 else None)]:
        if p:
            out["patient"].append({"id": f"patient:{p['id']}", "label": lab, "who": p["name"], "unit": p["complaint"],
                                   "when": f"{H.WEEKDAYS[(p['arrive'] // DAY) % 7]} (day {p['arrive'] // DAY + 1}) {_hm(p['arrive'])}", "load": None, "rrt": 0})
    return out


# ------------------------------------------------------------------ scripts
def _nurse_script(s, sid, d):
    t0, t1 = d * DAY + 7 * 60, d * DAY + 15 * 60
    R = random.Random(f"nurse{sid}{d}")
    rows = [(pid, a, b) for pid, rr in s.pt_nurses.items() for (a, b, ss) in rr if ss == sid and t0 <= a < t1]
    pids = sorted({pid for pid, a, b in rows}, key=lambda p: next(st[2] for st in s.stays if st[0] == p and st[3] < t1 and (st[4] is None or st[4] > t0)))
    patients = []
    for pid in pids:
        p = s.patients[pid]
        st = next(st for st in s.stays if st[0] == pid and st[3] < t1 and (st[4] is None or st[4] > t0))
        patients.append({"pid": pid, "name": p["name"], "age": p["age"], "bed": st[2], "unit": st[1], "dx": p["dx"],
                         "arrives": st[3] if st[3] > t0 else None, "leaves": st[4] if st[4] is not None and st[4] < t1 else None,
                         "vitals": _vital_at(s, pid, t0)})
    items = [{"id": "handover", "kind": "handover", "title": "Handover from the night nurse", "detail": f"{len(patients)} patients; hear overnight events and plans.",
              "arrive": t0, "due": t0, "dur": 20, "prio": "high", "pids": pids}]
    tasks = [x for x in s.tasks.get(sid, []) if t0 <= x[0] < t1]
    by_round = {}
    for (t, pid, kind, delay) in tasks:
        by_round.setdefault((kind, t), []).append((pid, delay))
    sim_delays = {}
    for (kind, t), lst in sorted(by_round.items(), key=lambda kv: kv[0][1]):
        if kind == "vitals":
            news = {pid: (_vital_at(s, pid, t) or {}).get("news", 0) for pid, _ in lst}
            iid = f"obs{t}"
            items.append({"id": iid, "kind": "obs", "title": f"{_hm(t)} observations round", "detail": f"{len(lst)} patients: pulse, BP, breathing, SpO₂, temperature, NEWS2.",
                          "arrive": t - 30, "due": t, "dur": 6 * len(lst), "prio": "routine", "pids": [pid for pid, _ in lst],
                          "reveal": [{"pid": pid, "news": news[pid], "vitals": _vital_at(s, pid, t),
                                      "choice": news_choice(news[pid], f"observations for {s.patients[pid]['name']}") if news[pid] >= 5 else None} for pid, _ in lst]})
            sim_delays[iid] = sorted(dl for _, dl in lst)[len(lst) // 2]
        elif kind == "meds":
            drugs = {pid: ", ".join(sorted({m[1] for m in s.meds.get(pid, []) if abs(m[0] - m[3] - t) < 5})) or "regular medicines" for pid, _ in lst}
            iv = any("IV" in v for v in drugs.values())
            iid = f"meds{t}"
            items.append({"id": iid, "kind": "meds", "title": f"{_hm(t)} medicine round", "detail": f"{len(lst)} patients" + (" · includes time-critical IV antibiotics" if iv else ""),
                          "arrive": t - 30, "due": t, "dur": 7 * len(lst), "prio": "high" if iv else "routine", "pids": [pid for pid, _ in lst], "drugs": drugs})
            sim_delays[iid] = sorted(dl for _, dl in lst)[len(lst) // 2]
    for pt in patients:
        p = s.patients[pt["pid"]]
        if pt["arrives"]:
            items.append({"id": f"adm{pt['pid']}", "kind": "admission", "title": f"New admission: {pt['name']}, {pt['age']}", "detail": f"From {'theatre' if p['route'] == 'Elective' else 'the ED'} · {pt['dx']}. Settle, admission assessment, risk scores, care plan.",
                          "arrive": pt["arrives"], "due": pt["arrives"] + 15, "dur": 35, "prio": "high", "pids": [pt["pid"]]})
        if pt["leaves"] and p.get("disposition") == "Discharged home":
            items.append({"id": f"dis{pt['pid']}", "kind": "discharge", "title": f"Discharge {pt['name']}", "detail": "Medicines to take home, teaching, follow-up letter. The bed is needed: an ED patient is waiting.",
                          "arrive": max(t0 + 150, pt["leaves"] - 180), "due": max(pt["leaves"], max(t0 + 150, pt["leaves"] - 180) + 60), "dur": 25, "prio": "routine", "pids": [pt["pid"]], "bed_bonus": True})
    for (pid, t, unit, doc) in s.rrt:
        if pid in pids and t0 <= t < t1:
            v = _vital_at(s, pid, t + 10) or {"news": 7}
            news = max(7, v.get("news", 7))
            items.append({"id": f"det{pid}{t}", "kind": "deteriorate", "title": f"Call bell: {s.patients[pid]['name']} looks unwell", "detail": "Pale, sweaty, breathing fast. Their relative is worried.",
                          "arrive": t, "due": t + 5, "dur": 30, "prio": "critical", "pids": [pid], "choice": news_choice(news, "fresh observations")})
    rounds = [(t, pid) for doc, lst in s.rounds.items() for (t, pid) in lst if pid in pids and t0 <= t < t1]
    if rounds:
        tr = min(t for t, _ in rounds)
        items.append({"id": "round", "kind": "round", "title": "Consultant ward round reaches your bay", "detail": "Join for your patients: plans, discharges, new orders.",
                      "arrive": tr - 10, "due": tr, "dur": 10 + 5 * len({p for _, p in rounds}), "prio": "high", "pids": sorted({p for _, p in rounds})})
    items.append({"id": "break", "kind": "break", "title": "Your 30-minute break", "detail": "Eat, drink, sit down. Skipping breaks raises error rates late in the shift.",
                  "arrive": d * DAY + 11 * 60, "due": d * DAY + 13 * 60 + 30, "dur": 30, "prio": "low", "pids": []})
    for k, (title, detail) in enumerate(R.sample([("Relative asks for an update", "Wants to know the plan and when discharge might be."),
                                                  ("Pharmacy query", "Interaction warning on a new prescription; needs a quick check."),
                                                  ("Patient needs help to the bathroom", "Falls risk; needs a hand."),
                                                  ("Doctor asks for a blood test to be sent", "Venepuncture and labelling."),
                                                  ("Pressure-area check overdue", "Turn and check skin of a bed-bound patient.")], 3)):
        ta = t0 + R.randint(60, 420)
        items.append({"id": f"misc{k}", "kind": "misc", "title": title, "detail": detail, "arrive": ta, "due": ta + 45, "dur": 10, "prio": "low" if k else "routine",
                      "pids": [R.choice(pids)] if pids else []})
    items.append({"id": "notes", "kind": "notes", "title": "Write up nursing notes and handover sheet", "detail": "Document care, update charts, prepare handover.",
                  "arrive": t1 - 90, "due": t1 - 10, "dur": 20, "prio": "routine", "pids": []})
    who = s.staff[sid]
    return {"role": "nurse", "title": f"{who['name']}, staff nurse, {H.UNIT[patients[0]['unit']]['name'] if patients else ''}", "start": t0, "end": t1,
            "patients": patients, "items": items, "counterpart": {"name": who["name"], "obs_meds_median_delay": sim_delays},
            "rules": "Pick what to do next. Each task takes time; new things keep arriving. Critical items should start within 5 minutes, high within 30, routine within 60."}


TEST_INFO = {"labs": ("Blood tests", 60, 2), "X-ray": ("X-ray", 45, 3), "CT scan": ("CT scan", 110, 10)}


def _results(p, tests):
    dx = p["dx"].lower()
    out = []
    if "labs" in tests:
        if "coronary" in dx or "angina" in dx:
            out.append("Troponin raised (68 ng/L); Hb 13.2; creatinine normal")
        elif "sepsis" in dx or "pneumonia" in dx or "urinary" in dx:
            out.append("WBC 17.8; CRP 142; lactate 2.6")
        elif "dengue" in dx:
            out.append("Platelets 62,000; haematocrit rising; NS1 antigen positive")
        elif "appendicitis" in dx or "biliary" in dx:
            out.append("WBC 14.1; CRP 88; LFTs " + ("raised" if "biliary" in dx else "normal"))
        elif "poison" in dx or "overdose" in dx:
            out.append("Cholinesterase low" if "organo" in dx else "Paracetamol level above the treatment line")
        else:
            out.append("Full blood count and kidney function within normal limits")
    if "X-ray" in tests:
        out.append("Chest X-ray: right lower-lobe consolidation" if "pneumonia" in dx else "X-ray: fracture of the distal radius" if "fracture" in dx else "X-ray: no acute abnormality")
    if "CT scan" in tests:
        out.append("CT: inflamed appendix" if "appendicitis" in dx else "CT head: no bleed, early ischaemic change" if "stroke" in dx else "CT: no acute abnormality")
    return out


def _ed_script(s, sid, d):
    t0, t1 = d * DAY + 960, d * DAY + 1440
    pts = sorted([p for p in s.patients.values() if p.get("ed_doc") == sid and t0 <= p.get("seen_t", -1) < t1], key=lambda p: p["triage_t"])
    R = random.Random(f"ed{sid}{d}")
    items, patients = [], []
    for p in pts:
        admit = bool(p.get("admit_unit"))
        tests = [k for k, _ in p.get("tests", [])]
        patience = R.lognormvariate(2.3 if p["esi"] >= 4 else 2.9, 0.4) * 30 if p["esi"] >= 3 else None
        target = {1: 0, 2: 10, 3: 30, 4: 60, 5: 120}[p["esi"]]
        v = _vital_at(s, p["id"], p["triage_t"]) or {"hr": R.randint(70, 110), "sbp": R.randint(100, 150), "rr": R.randint(14, 24), "spo2": R.randint(93, 99), "temp": round(R.uniform(36.5, 38.5), 1)}
        patients.append({"pid": p["id"], "name": p["name"], "age": p["age"], "esi": p["esi"], "complaint": p["complaint"], "triage_t": p["triage_t"]})
        items.append({"id": f"see{p['id']}", "kind": "see", "title": f"{p['name']}, {p['age']}{p['sex']} · {p['complaint']}", "detail": f"ESI {p['esi']} · triaged {_hm(p['triage_t'])} · HR {v.get('hr')} · BP {v.get('sbp')} · RR {v.get('rr')} · SpO₂ {v.get('spo2')}% · T {v.get('temp')}",
                      "arrive": p["triage_t"], "due": p["triage_t"] + target, "dur": H.ASSESS_MIN[p["esi"]], "prio": {1: "critical", 2: "high", 3: "high", 4: "routine", 5: "low"}[p["esi"]],
                      "pids": [p["id"]], "esi": p["esi"], "leaves_at": (p["triage_t"] + patience) if patience else None,
                      "tests_sim": tests, "results": {k: _results(p, [k]) for k in TEST_INFO}, "dx": p["dx"], "admit": admit,
                      "admit_unit": H.UNIT[p["admit_unit"]]["name"] if admit else None, "sim_seen_after": round(p["seen_t"] - p["triage_t"])})
    who = s.staff[sid]
    return {"role": "ed", "title": f"{who['name']}, {who['title']}, Emergency Department", "start": t0, "end": t1, "patients": patients, "items": items,
            "tests": {k: {"label": v[0], "tat": v[1], "cost_min": v[2]} for k, v in TEST_INFO.items()},
            "counterpart": {"name": who["name"], "seen": len(pts)},
            "rules": "Choose who to see next. After assessing, choose tests (or none); results come back later as new items. Then admit or discharge. Typical time-to-doctor targets: ESI 1 now, ESI 2 within 10 min, ESI 3 within 30, ESI 4 within 60, ESI 5 within 120. Waiting patients with lower priority may leave."}


def _night_script(s, sid, d):
    t0, t1 = d * DAY + 1200, d * DAY + 1920
    R = random.Random(f"night{sid}{d}")
    items = []
    for (pid, u, bed, a, b) in s.stays:
        if t0 <= a < t1 and s.ward_doctor(u, a) == sid and not any(st[0] == pid and st[4] == a for st in s.stays):
            p = s.patients[pid]
            items.append({"id": f"clerk{pid}", "kind": "clerk", "title": f"New admission to {H.UNIT[u]['name']}: {p['name']}, {p['age']}", "detail": f"{p['dx']}. Clerk: history, examination, drug chart, investigations, plan.",
                          "arrive": a, "due": a + 120, "dur": 40, "prio": "high", "pids": [pid]})
    for (pid, t, u, doc) in s.rrt:
        if doc == sid and t0 <= t < t1:
            p = s.patients[pid]
            v = _vital_at(s, pid, t + 10) or {"news": 7}
            items.append({"id": f"rrt{pid}{t}", "kind": "rrt", "title": f"Bleep: {H.UNIT[u]['name']} — {p['name']} deteriorating", "detail": f"Nurse reports NEWS2 {max(7, v.get('news', 7))}, {p['dx']}.",
                          "arrive": t, "due": t + 10, "dur": 45, "prio": "critical", "pids": [pid], "choice": {
                              "prompt": "The nurse is worried and NEWS2 is 7 or more. How do you respond?",
                              "options": [{"id": "go", "label": "Go now; ask for ICU outreach on the way", "correct": True, "feedback": "Right: a score of 7+ needs a bedside emergency assessment by a clinician with critical-care skills."},
                                          {"id": "phone", "label": "Give phone advice: fluids and paracetamol, recheck in an hour", "correct": False, "feedback": "Risky: NEWS2 ≥7 needs a bedside emergency response, not phone advice."},
                                          {"id": "later", "label": "Finish your current admission first", "correct": False, "feedback": "Risky: a deteriorating patient comes before a stable admission."}], "source": NEWS2_SRC}})
    for p in s.patients.values():
        if p.get("disposition") == "Died in hospital" and t0 <= p.get("discharge_t", -1) < t1 and s.ward_doctor(next((st[1] for st in s.stays if st[0] == p["id"]), "MEDA"), p["discharge_t"]) == sid:
            items.append({"id": f"vod{p['id']}", "kind": "verify", "title": f"Verification of death: {p['name']}", "detail": "Confirm death, document, speak to the family, inform the consultant in the morning.",
                          "arrive": p["discharge_t"], "due": p["discharge_t"] + 60, "dur": 30, "prio": "high", "pids": [p["id"]]})
    bleeps = [("IV cannula tissued; IV antibiotics due", "high", 20, False), ("Drug chart needs rewriting", "low", 15, True), ("Patient can't sleep, asks for a sleeping tablet", "low", 10, True),
              ("Potassium 3.1 on evening bloods", "routine", 10, False), ("Fluid prescription running out", "routine", 10, False), ("Family member wants an update on the phone", "low", 15, True),
              ("Warfarin dose not prescribed", "routine", 10, False), ("Patient fell, no injury apparent", "high", 25, False), ("Chest pain, ECG unchanged", "high", 20, False)]
    for k, (title, pr, dur, deferrable) in enumerate(R.sample(bleeps, 6)):
        ta = t0 + R.randint(30, 640)
        ch = {"prompt": "Do this now, or leave it for the day team?", "options": [
            {"id": "now", "label": "Do it now", "correct": not deferrable or None, "feedback": "Done." if not deferrable else "Fine, though it could have waited for the morning."},
            {"id": "defer", "label": "Hand over to the day team", "correct": deferrable, "feedback": "Sensible: this can safely wait." if deferrable else "Not safe to defer: this affects treatment or safety tonight."}]}
        items.append({"id": f"bleep{k}", "kind": "bleep", "title": f"Bleep: {title}", "detail": "From one of your wards.", "arrive": ta, "due": ta + (30 if pr == "high" else 90 if pr == "routine" else 240),
                      "dur": dur, "prio": pr, "pids": [], "choice": ch, "deferrable": deferrable})
    items.append({"id": "break", "kind": "break", "title": "Grab 30 minutes' rest", "detail": "Night shifts without a break raise error rates after 03:00.", "arrive": t0 + 300, "due": t0 + 600, "dur": 30, "prio": "low", "pids": []})
    items.append({"id": "handover", "kind": "handover", "title": "Morning handover to the day team", "detail": "Unwell patients, new admissions, jobs outstanding.", "arrive": t1 - 30, "due": t1 - 15, "dur": 20, "prio": "high", "pids": []})
    who = s.staff[sid]
    return {"role": "night", "title": f"{who['name']}, night resident (cross-cover)", "start": t0, "end": t1, "patients": [], "items": items,
            "counterpart": {"name": who["name"]}, "rules": "Your bleep goes off all night. New admissions should be clerked within 2 hours; deteriorating patients come first; some jobs can safely wait for the day team."}


def _patient_script(s, pid):
    rec = H.patient("e0r0d0", pid)
    feel = {"arrive": "You arrive at the front desk, worried and in pain.", "triage": "A nurse checks your pulse and blood pressure and asks a few questions.",
            "seen": "A doctor finally comes. Ten minutes of questions and examination.", "order": "Bloods are taken; you're told results take about an hour.",
            "result": "Results are back, but nobody has told you yet.", "decision": "The doctor explains the plan.", "admit": "You are wheeled to a ward. A new nurse introduces themselves.",
            "transfer": "You are moved to another ward.", "surgery": "Theatre: cold room, bright lights, then sleep.", "round": "A group of doctors stops by your bed for a few minutes.",
            "rrt": "Suddenly several people are around your bed. You feel awful.", "plan": "Someone mentions a plan for you.", "discharge": "You're going home with a bag of medicines and a letter.",
            "depart": "You leave the hospital.", "lwbs": "You give up waiting and leave.", "cancel": "Your operation is cancelled: no bed. You go home and wait for a new date."}
    steps = []
    last_triage = None
    for e in rec["events"]:
        f = feel.get(e["kind"], "")
        if e["kind"] == "triage":
            last_triage = e["t"]
        if e["kind"] == "seen" and last_triage is not None:
            w = e["t"] - last_triage
            f = ("A doctor comes within minutes." if w < 15 else "A doctor comes after a while: questions and an examination." if w < 60
                 else f"A doctor finally comes, {w // 60} h {w % 60} min after triage. Ten minutes of questions and examination.")
        steps.append({"t": e["t"], "clock": e["clock"], "kind": e["kind"], "text": e["text"], "by": e["by"], "feel": f})
    return {"role": "patient", "title": f"{rec['name']}, {rec['age']}: {rec['complaint']}", "patient": {k: rec.get(k) for k in ("id", "name", "age", "sex", "complaint", "dx", "disposition", "esi", "boarding_min")},
            "steps": steps, "vitals": rec["vitals"][:200], "meds": rec["meds"][:60],
            "nurse_count": len({n["nurse"]["sid"] for n in rec["nurses"]}), "doctor_count": len({e["by"]["sid"] for e in rec["events"] if e["by"] and "nurse" not in e["by"]["title"].lower()})}


@lru_cache(maxsize=64)
def script(shift_id: str) -> dict | None:
    s = H.run("e0r0d0")
    parts = shift_id.split(":")
    try:
        if parts[0] == "patient" and parts[1] in s.patients:
            return _patient_script(s, parts[1])
        role, sid, d = parts[0], parts[1], int(parts[2])
        if sid not in s.staff or not (0 <= d < H.DAYS):
            return None
        if role == "nurse":
            return _nurse_script(s, sid, d)
        if role == "ed":
            return _ed_script(s, sid, d)
        if role == "night":
            return _night_script(s, sid, d)
    except (IndexError, ValueError, StopIteration):
        return None
    return None
