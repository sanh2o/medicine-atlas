/* Sub-Dashboard 15: A Day in the Life (/day-in-the-life).
 * Shift scripts from /api/roleplay/script (medicineatlas/roleplay.py, built from the Hospital COO simulation).
 * The clock only moves when you act: doing an item takes its duration; new items arrive as the clock passes them.
 * URL state: ?shift=<id>. Colours: priority uses one terracotta ramp (critical darkest) plus text labels. */
(function () {
  "use strict";

  const DAY = 1440;
  const C = { ink: "#1F272D", ink2: "#4C5760", muted: "#6C767E", border: "#D3CEC2", strong: "#B8B2A4", surface: "#F2EFE8", alt: "#EBE7DE", teal: "#1A6B6D", good: "#22916C", bad: "#C0553A" };
  const PRIO = { critical: { n: 4, label: "Critical", colour: "#7A2414", limit: 5, pen: 2, max: 30, undone: 20 },
    high: { n: 3, label: "High", colour: "#C0553A", limit: 30, pen: 0.3, max: 15, undone: 8 },
    routine: { n: 2, label: "Routine", colour: "#D98B6E", limit: 60, pen: 0.1, max: 8, undone: 3 },
    low: { n: 1, label: "Low", colour: "#E8BBA8", limit: 120, pen: 0.03, max: 3, undone: 1 } };
  const ICON = { handover: "🗣", obs: "🩺", meds: "💊", admission: "🛏", discharge: "🏠", deteriorate: "🚨", round: "👥", break: "☕", misc: "📋", notes: "📝",
    see: "🩺", results: "📄", clerk: "📝", rrt: "🚨", verify: "🕯", bleep: "📟", escalate: "🚨" };
  const tip = window.AtlasCharts;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  const hm = (t) => { const m = ((Math.floor(t) % DAY) + DAY) % DAY; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
  const mins = (m) => (m < 90 ? `${Math.round(m)} min` : `${(m / 60).toFixed(1)} h`);

  const params = new URLSearchParams(window.location.search);
  const G = { cat: null, shiftId: params.get("shift"), sc: null, clock: 0, items: [], done: [], log: [], score: null, pending: null, over: false, hints: true };

  function showError(msg) { const el = document.getElementById("global-alert"); el.textContent = msg; el.hidden = !msg; }
  function syncURL() { history.replaceState(null, "", `${window.location.pathname}${G.shiftId ? "?shift=" + encodeURIComponent(G.shiftId) : ""}`); }

  /* ------------------------------------------------------------------ page */
  function layout() {
    const el = document.getElementById("view-dl");
    const roles = [
      ["nurse", "Ward nurse", "Early shift 07:00–15:00. Four to seven patients, observation and medicine rounds, the consultant round, admissions and discharges, and anything that goes wrong."],
      ["ed", "ED doctor", "Evening shift 16:00–24:00. Triaged patients keep arriving. Choose who to see next, which tests to order, and whether to admit or send home."],
      ["night", "Night resident", "20:00 → 08:00, covering every ward. New admissions to clerk, rapid-response calls and a steady stream of bleeps. What can wait for the morning?"],
      ["patient", "Patient", "Walk through one patient's journey from their side: who came, when, and how long they waited in between."],
    ];
    el.innerHTML = `
      <div class="story-lead">
        <div>
          <div class="story-kicker">Sub-Dashboard 15 · role-play · built from the simulated month at Atlas General</div>
          <h2>Everyone in a hospital is making the same decision all day: what next?</h2>
          <p>Pick a person and a shift. Each shift is a real one from the Hospital COO simulation, with the same patients, tasks, admissions and emergencies that simulated colleague faced. The clock moves only when you act. Every task takes time, and more arrive while you work. Some tasks need a clinical decision. At the end you get a debrief: what was late, what was safe, and how you compare with the simulated colleague.</p>
        </div>
        <div class="story-callout"><strong>How scoring works</strong>Critical items should start within 5 minutes, high within 30, routine within 60, low within 2 hours. Lateness, wrong clinical calls, patients who leave and work left at handover cost points; correct escalations and taking your break earn them. Clinical answers follow NEWS2 (Royal College of Physicians); ED decisions are compared with the simulated senior decision.</div>
      </div>
      <div class="dl-roles" id="dl-roles">${roles.map(([id, name, text]) => `<div class="dl-role" data-role="${id}"><div class="dl-role-h">${esc(name)}</div><p>${esc(text)}</p><div class="dl-shifts" id="dl-shifts-${id}"><span class="da-note">loading…</span></div></div>`).join("")}</div>
      <div id="dl-play"></div>`;
  }

  function renderCatalogue() {
    Object.entries(G.cat).forEach(([role, list]) => {
      const host = document.getElementById(`dl-shifts-${role}`);
      const maxLoad = Math.max(1, ...list.map((x) => x.load || 0));
      host.innerHTML = list.map((x) => `<button class="dl-shift ${G.shiftId === x.id ? "sel" : ""}" data-shift="${esc(x.id)}"><b>${esc(x.label)}</b><span>${esc(x.who)} · ${esc(x.unit)}</span><span class="mono">${esc(x.when)}${x.load != null ? ` · ${x.load} ${role === "ed" ? "patients" : role === "night" ? "admissions" : "patients"}` : ""}${x.rrt ? ` · ${x.rrt} emergency` : ""}</span>${x.load != null ? `<svg class="dl-load" viewBox="0 0 100 6" role="img" aria-label="relative workload"><rect width="100" height="6" rx="3" fill="#E4DFD4"/><rect width="${Math.max(4, (100 * x.load) / maxLoad)}" height="6" rx="3" fill="${x.rrt ? "#C0553A" : "#1A6B6D"}"/></svg>` : ""}</button>`).join("");
    });
    document.querySelectorAll("[data-shift]").forEach((b) => b.addEventListener("click", () => start(b.dataset.shift)));
  }

  async function start(id) {
    G.shiftId = id; syncURL(); renderCatalogue();
    const res = await fetch(`/api/roleplay/script?id=${encodeURIComponent(id)}`);
    if (!res.ok) { showError("Could not load that shift."); return; }
    G.sc = await res.json();
    if (G.sc.role === "patient") return startPatient();
    G.clock = G.sc.start; G.done = []; G.log = []; G.over = false; G.pending = null;
    G.items = G.sc.items.map((it) => ({ ...it, state: "future" }));
    G.events = []; // scoring events
    G.breakTaken = false;
    renderPlay();
    advance(0);
    document.getElementById("dl-play").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* ------------------------------------------------------------------ engine */
  function available() { return G.items.filter((it) => it.state === "open"); }
  function advance(dt) {
    G.clock += dt;
    // patients who give up waiting (ED)
    G.items.forEach((it) => {
      if (it.state === "open" && it.leaves_at && G.clock >= it.leaves_at) {
        it.state = "left";
        const pen = it.esi === 3 ? 8 : 3;
        G.events.push({ t: it.leaves_at, kind: "lwbs", pen, text: `${it.title.split(" · ")[0]} left without being seen after ${mins(it.leaves_at - it.arrive)}` });
        G.log.unshift({ t: it.leaves_at, text: `🚶 ${it.title.split(" · ")[0]} gave up waiting and left (ESI ${it.esi}).`, cls: "bad" });
      }
    });
    G.items.forEach((it) => { if (it.state === "future" && it.arrive <= G.clock) { it.state = "open"; if (it.arrive > G.sc.start) G.log.unshift({ t: it.arrive, text: `${ICON[it.kind] || "•"} New: ${it.title}`, cls: it.prio === "critical" ? "bad" : "" }); } });
    renderState();
  }

  function lateness(it, startT) { return Math.max(0, startT - it.due); }
  function timePenalty(it, startT) {
    const P = PRIO[it.prio]; const over = Math.max(0, startT - it.due - P.limit);
    return Math.min(P.max, over * P.pen);
  }

  function doItem(it) {
    if (G.over || G.pending) return;
    const startT = G.clock;
    if (it.kind === "see") return openAssessment(it, startT);
    if (it.kind === "results") return openDecision(it, startT);
    if (it.choice) return openChoice(it, startT, it.choice);
    finish(it, startT, it.dur);
  }

  function finish(it, startT, dur, extra) {
    it.state = "done";
    const late = lateness(it, startT), pen = timePenalty(it, startT);
    G.done.push({ id: it.id, title: it.title, kind: it.kind, prio: it.prio, start: startT, end: startT + dur, due: it.due, late, pen, ...(extra || {}) });
    if (pen > 0) G.events.push({ t: startT, kind: "late", pen, text: `${it.title}: started ${mins(late)} after due` });
    if (it.kind === "break") { G.breakTaken = true; G.events.push({ t: startT, kind: "break", pen: -5, text: "Took a proper break" }); }
    if (it.bed_bonus && startT + dur < Math.floor(startT / DAY) * DAY + 12 * 60) G.events.push({ t: startT, kind: "bed", pen: -3, text: `${it.title} done before noon: the bed frees up for a waiting ED patient` });
    G.log.unshift({ t: startT, text: `${ICON[it.kind] || "•"} ${it.title} (${mins(dur)})${late > PRIO[it.prio].limit ? ` · ${mins(late)} late` : ""}`, cls: pen > 0 ? "warn" : "" });
    // observation rounds can reveal a sick patient
    if (it.kind === "obs" && it.reveal) {
      it.reveal.filter((r) => r.choice).forEach((r) => {
        const name = (G.sc.patients.find((p) => p.pid === r.pid) || {}).name || r.pid;
        G.items.push({ id: `esc${r.pid}${startT}`, kind: "escalate", title: `${name}: NEWS2 ${r.news} on observations`, detail: `HR ${r.vitals.hr} · BP ${r.vitals.sbp} · RR ${r.vitals.rr} · SpO₂ ${r.vitals.spo2}% · T ${r.vitals.temp}`,
          arrive: startT + dur, due: startT + dur + 5, dur: 15, prio: r.news >= 7 ? "critical" : "high", state: "future", choice: r.choice });
      });
    }
    advance(dur);
  }

  /* ------------------------------------------------------------------ modals */
  function modal(html) {
    const m = document.getElementById("dl-modal");
    m.innerHTML = `<div class="dl-modal-card">${html}</div>`;
    m.hidden = false;
    return m;
  }
  function closeModal() { const m = document.getElementById("dl-modal"); m.hidden = true; m.innerHTML = ""; G.pending = null; }

  function openChoice(it, startT, ch) {
    G.pending = it;
    const m = modal(`<div class="dt-subh">${ICON[it.kind] || ""} ${esc(PRIO[it.prio].label)} · ${hm(G.clock)}</div><h3>${esc(it.title)}</h3><p>${esc(it.detail || "")}</p><p class="dl-q">${esc(ch.prompt)}</p>
      <div class="dl-opts">${ch.options.map((o, i) => `<button class="dl-opt" data-i="${i}">${esc(o.label)}</button>`).join("")}</div>${ch.source ? `<p class="da-note">Guideline: <a href="${esc(ch.source)}" target="_blank" rel="noopener">NEWS2, Royal College of Physicians ↗</a></p>` : ""}`);
    m.querySelectorAll(".dl-opt").forEach((b) => b.addEventListener("click", () => {
      const o = ch.options[+b.dataset.i];
      const ok = o.correct === true, neutral = o.correct == null;
      m.querySelector(".dl-opts").innerHTML = `<div class="dl-fb ${ok ? "good" : neutral ? "" : "bad"}"><b>${ok ? "Good call." : neutral ? "OK." : "Careful."}</b> ${esc(o.feedback)}</div><button class="lens-btn dl-go">Continue</button>`;
      m.querySelector(".dl-go").addEventListener("click", () => {
        closeModal();
        if (ok) G.events.push({ t: startT, kind: "good", pen: -3, text: `${it.title}: correct decision` });
        else if (!neutral) G.events.push({ t: startT, kind: "wrong", pen: 10, text: `${it.title}: ${o.label.toLowerCase()} (not the safe choice)` });
        // deferring a bleep takes 2 minutes; acting takes the full duration
        const deferred = o.id === "defer";
        let dur = deferred ? 2 : it.dur;
        if (!ok && !neutral && (it.kind === "deteriorate" || it.kind === "rrt" || it.kind === "escalate")) {
          // the patient gets worse; you will be called back
          G.items.push({ id: it.id + "b", kind: it.kind === "rrt" ? "rrt" : "deteriorate", title: `Called back: ${it.title.replace(/^.*?: /, "")} is worse`, detail: "Falling blood pressure, oxygen dropping. This now needs the emergency team.",
            arrive: startT + 30, due: startT + 35, dur: 40, prio: "critical", state: "future", choice: { prompt: "What now?", options: [{ id: "go", label: "Emergency call: rapid-response team to the bedside now", correct: true, feedback: "Yes. Escalation delayed by 30 minutes; document it and debrief later." }, { id: "wait", label: "Wait for the next observations", correct: false, feedback: "Unsafe: this patient may now need intensive care." }] } });
          G.events.push({ t: startT, kind: "safety", pen: 5, text: "Delayed escalation for a deteriorating patient" });
          dur = 10;
        }
        finish(it, startT, dur, { choice: o.label, correct: ok, deferred });
      });
    }));
  }

  function openAssessment(it, startT) {
    G.pending = it;
    const T = G.sc.tests;
    const m = modal(`<div class="dt-subh">🩺 ESI ${it.esi} · waited ${mins(G.clock - it.arrive)} since triage · ${hm(G.clock)}</div><h3>${esc(it.title)}</h3><p>${esc(it.detail)}</p>
      <p class="da-note">History and examination take ${it.dur} minutes. Then: which tests, if any?</p>
      <div class="dl-tests">${Object.entries(T).map(([k, v]) => `<label><input type="checkbox" value="${esc(k)}"> ${esc(v.label)} <span class="da-note">results in ~${v.tat} min</span></label>`).join("")}</div>
      <div class="dl-opts"><button class="dl-opt" id="dl-order">Order the ticked tests</button><button class="dl-opt" id="dl-notest">No tests: decide now</button></div>`);
    const go = (tests) => {
      closeModal();
      const end = startT + it.dur + (tests.length ? 3 : 0);
      if (tests.length) {
        const tat = Math.max(...tests.map((k) => T[k].tat));
        const sim = new Set(it.tests_sim);
        const extra = tests.filter((k) => !sim.has(k)), missed = it.tests_sim.filter((k) => !tests.includes(k));
        G.items.push({ id: `res${it.id}`, kind: "results", title: `Results back: ${it.title.split(" · ")[0]}`, detail: tests.map((k) => it.results[k].join("; ")).join(" · "), arrive: end + tat, due: end + tat + 30, dur: 5, prio: it.esi <= 2 ? "critical" : "high", state: "future", parent: it, tests, extra, missed });
        finish(it, startT, it.dur + 3, { tests });
      } else {
        finish(it, startT, it.dur, { tests: [] });
        const res = { id: `res${it.id}`, kind: "results", title: `Decision: ${it.title.split(" · ")[0]}`, detail: "No tests ordered.", parent: it, tests: [], extra: [], missed: it.tests_sim.slice(), prio: "high", due: G.clock, arrive: G.clock, dur: 5, state: "open" };
        G.items.push(res);
        openDecision(res, G.clock);
      }
    };
    m.querySelector("#dl-order").addEventListener("click", () => { const t = [...m.querySelectorAll(".dl-tests input:checked")].map((x) => x.value); go(t); });
    m.querySelector("#dl-notest").addEventListener("click", () => go([]));
  }

  function openDecision(it, startT) {
    G.pending = it;
    const p = it.parent;
    const m = modal(`<div class="dt-subh">📄 ${hm(G.clock)}</div><h3>${esc(it.title)}</h3><p>${esc(it.detail)}</p>
      <p class="dl-q">Working diagnosis: <b>${esc(p.dx)}</b>. Admit or discharge?</p>
      <div class="dl-opts"><button class="dl-opt" data-a="1">Admit${p.admit_unit ? "" : ""}</button><button class="dl-opt" data-a="0">Discharge home with advice and follow-up</button></div>`);
    m.querySelectorAll("[data-a]").forEach((b) => b.addEventListener("click", () => {
      const admit = b.dataset.a === "1", ok = admit === p.admit;
      const testNote = (it.extra.length ? `Extra tests your senior would not have ordered: ${it.extra.join(", ")}. ` : "") + (it.missed.length ? `Tests your senior did order: ${it.missed.join(", ")}.` : "");
      m.querySelector(".dl-opts").innerHTML = `<div class="dl-fb ${ok ? "good" : "bad"}"><b>${ok ? "Agrees with the senior decision." : "Your senior decided differently."}</b> They ${p.admit ? `admitted to ${esc(p.admit_unit)}` : "sent the patient home"}. ${esc(testNote)}</div><button class="lens-btn dl-go">Continue</button>`;
      m.querySelector(".dl-go").addEventListener("click", () => {
        closeModal();
        G.events.push(ok ? { t: startT, kind: "good", pen: -2, text: `${p.title.split(" · ")[0]}: disposition matches the senior` } : { t: startT, kind: "wrong", pen: p.admit ? 10 : 5, text: `${p.title.split(" · ")[0]}: ${admit ? "admitted" : "sent home"} (senior: ${p.admit ? "admit" : "discharge"})` });
        if (it.extra.includes("CT scan")) G.events.push({ t: startT, kind: "cost", pen: 2, text: `${p.title.split(" · ")[0]}: CT not needed (radiation, cost, queue)` });
        finish(it, startT, it.dur, { decision: admit ? "admit" : "discharge", correct: ok });
      });
    }));
  }

  /* ------------------------------------------------------------------ play view */
  function renderPlay() {
    const sc = G.sc;
    document.getElementById("dl-play").innerHTML = `
      <div class="card dl-head"><div><div class="dt-subh">You are</div><h3>${esc(sc.title)}</h3><p class="card-sub">${esc(sc.rules)}</p></div>
        <div class="dl-clockbox"><div class="dl-clock" id="dl-clock"></div><div class="dl-bar"><div id="dl-bar"></div></div><svg id="dl-ticks" viewBox="0 0 300 14" role="img" aria-label="When work arrived during the shift"></svg><div class="mono" id="dl-left"></div></div></div>
      <div class="dl-grid">
        <div class="card"><div class="dt-subh">${sc.role === "nurse" ? "Your patients" : sc.role === "ed" ? "Your queue (triaged, waiting for you)" : "Your wards tonight"}</div><div id="dl-pts"></div></div>
        <div class="card"><div class="card-head"><div><h3>What's waiting</h3><p class="card-sub">Click what you will do next. The clock moves by the time it takes.</p></div>
          <label class="hc-link"><input type="checkbox" id="dl-hints" ${G.hints ? "checked" : ""}> hints</label></div>
          <div id="dl-avail"></div>
          <div class="dl-actions"><button class="lens-btn" id="dl-wait">Nothing to do: wait 10 min</button><button class="lens-btn hc-play" id="dl-end">Hand over and finish the shift</button></div></div>
        <div class="card"><div class="dt-subh">Score so far</div><div id="dl-score"></div><div class="dt-subh" style="margin-top:10px">Your shift so far</div><ol class="dl-log" id="dl-log"></ol></div>
      </div>
      <div id="dl-modal" class="dl-modal" hidden></div>
      <div id="dl-debrief"></div>`;
    document.getElementById("dl-wait").addEventListener("click", () => { if (!G.pending && !G.over) { G.log.unshift({ t: G.clock, text: "⏳ Waited 10 minutes" }); advance(10); } });
    document.getElementById("dl-end").addEventListener("click", () => endShift());
    document.getElementById("dl-hints").addEventListener("change", (e) => { G.hints = e.target.checked; renderState(); });
  }

  function currentScore() {
    let s = 100;
    G.events.forEach((e) => (s -= e.pen));
    const over = Math.max(0, G.clock - G.sc.end);
    s -= Math.min(10, over * 0.1);
    return Math.max(0, Math.min(100, Math.round(s)));
  }

  function renderState() {
    const sc = G.sc;
    if (!sc || sc.role === "patient") return;
    const frac = Math.min(1, (G.clock - sc.start) / (sc.end - sc.start));
    document.getElementById("dl-clock").textContent = hm(G.clock);
    document.getElementById("dl-bar").style.width = `${frac * 100}%`;
    document.getElementById("dl-bar").classList.toggle("over", G.clock > sc.end);
    document.getElementById("dl-left").textContent = G.clock > sc.end ? `${mins(G.clock - sc.end)} past the end of your shift` : `${mins(sc.end - G.clock)} left · shift ends ${hm(sc.end)}`;
    const ticks = d3.select("#dl-ticks"); ticks.selectAll("*").remove();
    G.items.filter((it) => it.state !== "future").forEach((it) => {
      const xx = 300 * Math.max(0, Math.min(1, (it.arrive - sc.start) / (sc.end - sc.start)));
      ticks.append("line").attr("x1", xx).attr("x2", xx).attr("y1", 2).attr("y2", 12).attr("stroke", PRIO[it.prio].colour).attr("stroke-width", PRIO[it.prio].n >= 3 ? 2 : 1.2);
    });
    document.getElementById("dl-stats").innerHTML = [["Clock", hm(G.clock)], ["Done", G.done.length], ["Waiting", available().length], ["Score", currentScore()]]
      .map(([k, v]) => `<div class="stat-pill"><span class="stat-label">${esc(k)}</span><span class="stat-val">${v}</span></div>`).join("");
    // patients panel
    const pts = document.getElementById("dl-pts");
    if (sc.role === "nurse") {
      pts.innerHTML = sc.patients.map((p) => `<div class="dl-pt"><b>Bed ${p.bed}</b> ${esc(p.name)}, ${p.age}<span>${esc(p.dx)}${p.vitals ? ` · NEWS ${p.vitals.news}` : ""}${p.arrives ? ` · arrives ${hm(p.arrives)}` : ""}${p.leaves ? ` · going home ${hm(p.leaves)}` : ""}</span></div>`).join("");
    } else if (sc.role === "ed") {
      const q = G.items.filter((it) => it.kind === "see" && it.state === "open").sort((a, b) => a.esi - b.esi || a.arrive - b.arrive);
      pts.innerHTML = q.length ? q.map((it) => `<div class="dl-pt"><span class="dl-esi" style="background:${PRIO[it.prio].colour}">${it.esi}</span><b>${esc(it.title.split(" · ")[0])}</b><span>${esc(it.title.split(" · ")[1] || "")} · waiting ${mins(G.clock - it.arrive)}</span></div>`).join("") : `<p class="da-note">Nobody waiting for you right now.</p>`;
    } else {
      pts.innerHTML = `<p class="da-note">Medicine A and B, CCU, Surgical and ICU. Admissions, emergencies and bleeps appear on the right as they happen.</p>`;
    }
    // available items
    const av = available().sort((a, b) => PRIO[b.prio].n - PRIO[a.prio].n || a.due - b.due);
    const best = av[0];
    document.getElementById("dl-avail").innerHTML = av.length ? av.map((it) => {
      const late = G.clock - it.due;
      return `<button class="dl-item" data-item="${esc(it.id)}" style="border-left-color:${PRIO[it.prio].colour}">
        <span class="dl-item-h">${ICON[it.kind] || "•"} ${esc(it.title)} ${G.hints && it === best ? '<span class="pill pill-teal">suggested next</span>' : ""}</span>
        <span class="dl-item-d">${esc(it.detail || "")}</span>
        <span class="dl-item-m"><span class="pill" style="background:${PRIO[it.prio].colour};color:${PRIO[it.prio].n >= 3 ? "#FAF8F3" : C.ink}">${PRIO[it.prio].label}</span> due ${hm(it.due)}${late > 0 ? ` · <b class="${late > PRIO[it.prio].limit ? "hc-worse" : ""}">${mins(late)} overdue</b>` : ` · in ${mins(-late)}`} · takes ${it.kind === "see" ? it.dur + " min + tests" : mins(it.dur)}${it.leaves_at ? ` · may leave around ${hm(it.leaves_at)}` : ""}</span></button>`;
    }).join("") : `<p class="da-note">${G.clock >= sc.end ? "Your shift is over. Hand over and finish." : "Nothing waiting. Wait for the next thing to happen."}</p>`;
    document.querySelectorAll("[data-item]").forEach((b) => b.addEventListener("click", () => doItem(G.items.find((x) => x.id === b.dataset.item))));
    document.getElementById("dl-score").innerHTML = `<div class="dl-big">${currentScore()}</div><div class="da-note">${G.events.slice(-4).reverse().map((e) => `<div class="${e.pen > 0 ? "hc-worse" : "hc-better"}">${e.pen > 0 ? "−" : "+"}${Math.abs(Math.round(e.pen))} ${esc(e.text)}</div>`).join("")}</div>`;
    document.getElementById("dl-log").innerHTML = G.log.slice(0, 30).map((l) => `<li class="${l.cls || ""}"><span class="mono">${hm(l.t)}</span> ${esc(l.text)}</li>`).join("");
    // auto-advance when nothing to do and future items exist (saves clicks)
    if (!av.length && !G.pending && !G.over && G.clock < sc.end) {
      const next = G.items.filter((x) => x.state === "future").reduce((m, x) => Math.min(m, x.arrive), Infinity);
      if (next < Infinity && next > G.clock) setTimeout(() => { if (!available().length && !G.pending) { G.log.unshift({ t: G.clock, text: `⏳ Quiet until ${hm(next)}` }); advance(next - G.clock); } }, 600);
    }
  }

  /* ------------------------------------------------------------------ debrief */
  function endShift() {
    if (G.over || G.pending) return;
    G.over = true;
    // everything still open, or due before the end, counts as handed over
    G.items.filter((it) => it.state === "open" || (it.state === "future" && it.arrive < G.sc.end)).forEach((it) => {
      it.state = "handed";
      if (it.kind === "break") { G.events.push({ t: G.clock, kind: "nobreak", pen: 5, text: "No break taken" }); return; }
      if (it.kind === "handover" && G.sc.role === "night") { G.events.push({ t: G.clock, kind: "nohandover", pen: 8, text: "Left without a proper handover" }); return; }
      const P = PRIO[it.prio];
      G.events.push({ t: G.clock, kind: "undone", pen: P.undone, text: `Left for the next shift: ${it.title}` });
    });
    renderState();
    const sc = G.sc, score = currentScore();
    const byPrio = {};
    G.done.forEach((d) => { (byPrio[d.prio] = byPrio[d.prio] || []).push(d.late); });
    const onTime = G.done.filter((d) => d.late <= PRIO[d.prio].limit).length;
    const decisions = G.done.filter((d) => d.correct != null && !d.deferred || d.decision);
    const right = decisions.filter((d) => d.correct).length;
    const lwbs = G.events.filter((e) => e.kind === "lwbs").length;
    const grade = score >= 90 ? "Excellent" : score >= 75 ? "Safe and solid" : score >= 55 ? "Got through it, with some risks" : "A hard shift: several safety issues";
    let compare = "";
    if (sc.role === "nurse") {
      const rows = G.done.filter((d) => sc.counterpart.obs_meds_median_delay[d.id] != null);
      compare = rows.length ? `<table class="da-table dt-table"><thead><tr><th>Round</th><th>You started</th><th>${esc(sc.counterpart.name)} (simulated)</th></tr></thead><tbody>${rows.map((d) => `<tr><td>${esc(d.title)}</td><td class="mono-cell">${d.late ? mins(d.late) + " late" : "on time"}</td><td class="mono-cell">median ${mins(sc.counterpart.obs_meds_median_delay[d.id])} late per patient</td></tr>`).join("")}</tbody></table>` : "";
    } else if (sc.role === "ed") {
      const seen = G.done.filter((d) => d.kind === "see");
      compare = `<table class="da-table dt-table"><thead><tr><th>Patient</th><th>ESI</th><th>You saw them after</th><th>${esc(sc.counterpart.name)} (simulated)</th></tr></thead><tbody>${sc.items.map((it) => {
        const mine = seen.find((d) => d.id === it.id); const gone = G.items.find((x) => x.id === it.id && x.state === "left");
        return `<tr><td>${esc(it.title.split(" · ")[0])}</td><td class="mono-cell">${it.esi}</td><td class="mono-cell ${gone ? "hc-worse" : ""}">${mine ? mins(mine.start - it.arrive) : gone ? "left without being seen" : "not seen"}</td><td class="mono-cell">${mins(it.sim_seen_after)}</td></tr>`;
      }).join("")}</tbody></table>`;
    }
    document.getElementById("dl-debrief").innerHTML = `
      <div class="card dl-debrief">
        <div class="card-head"><div><div class="dt-subh">Debrief</div><h3>${score} / 100 · ${esc(grade)}</h3></div><button class="lens-btn" id="dl-again">Play this shift again</button></div>
        <div class="kpi-strip">
          <div class="kpi-box"><div class="kpi-label">Tasks done</div><div class="kpi-value">${G.done.length}</div><div class="kpi-note">${onTime} started on time</div></div>
          <div class="kpi-box"><div class="kpi-label">Critical items</div><div class="kpi-value">${(byPrio.critical || []).length ? mins(Math.max(...byPrio.critical)) : "—"}</div><div class="kpi-note">longest wait before you started one</div></div>
          <div class="kpi-box"><div class="kpi-label">Clinical decisions</div><div class="kpi-value">${right} / ${decisions.length}</div><div class="kpi-note">matched the guideline or senior</div></div>
          <div class="kpi-box"><div class="kpi-label">${sc.role === "ed" ? "Left without being seen" : "Break"}</div><div class="kpi-value">${sc.role === "ed" ? lwbs : G.breakTaken ? "taken" : "missed"}</div><div class="kpi-note">${sc.role === "ed" ? "patients who gave up" : "30 minutes"}</div></div>
          <div class="kpi-box"><div class="kpi-label">Finished</div><div class="kpi-value">${hm(G.clock)}</div><div class="kpi-note">${G.clock > sc.end ? mins(G.clock - sc.end) + " overtime" : "on time"}</div></div>
        </div>
        <div class="dt-subh" style="margin-top:14px">Your shift on a timeline (bar = time spent; colour = priority; a dot to the left marks when it became due)</div>
        <div class="viz-box" id="dl-gantt" style="min-height:200px"></div>
        <div class="grid-2" style="margin-top:12px"><div><div class="dt-subh">What cost or earned points</div><ul class="dl-events">${G.events.map((e) => `<li class="${e.pen > 0 ? "hc-worse" : "hc-better"}">${e.pen > 0 ? "−" : "+"}${Math.abs(Math.round(e.pen))} · ${esc(e.text)}</li>`).join("")}</ul></div>
        <div><div class="dt-subh">You vs your simulated colleague</div>${compare || '<p class="da-note">The simulation doesn\'t record comparable timings for this role.</p>'}</div></div>
      </div>`;
    document.getElementById("dl-again").addEventListener("click", () => start(G.shiftId));
    renderGantt();
    document.getElementById("dl-debrief").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function renderGantt() {
    const sc = G.sc, rows = G.done.slice().sort((a, b) => a.start - b.start);
    const host = d3.select("#dl-gantt"); host.selectAll("*").remove();
    const rowH = 18, width = 1100, m = { top: 20, right: 20, bottom: 24, left: 300 };
    const height = m.top + m.bottom + rows.length * rowH;
    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`).attr("role", "img").attr("aria-label", "Your shift timeline");
    const g = svg.append("g").attr("transform", `translate(${m.left},${m.top})`);
    const end = Math.max(sc.end, G.clock);
    const x = d3.scaleLinear().domain([sc.start, end]).range([0, width - m.left - m.right]);
    for (let t = Math.ceil(sc.start / 60) * 60; t <= end; t += 60) {
      g.append("line").attr("x1", x(t)).attr("x2", x(t)).attr("y1", -4).attr("y2", rows.length * rowH).attr("stroke", C.border).attr("stroke-dasharray", "2,4");
      g.append("text").attr("x", x(t)).attr("y", -8).attr("text-anchor", "middle").attr("font-size", 9.5).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.muted).text(hm(t));
    }
    g.append("line").attr("x1", x(sc.end)).attr("x2", x(sc.end)).attr("y1", -4).attr("y2", rows.length * rowH).attr("stroke", C.ink).attr("stroke-width", 1.5);
    rows.forEach((d, i) => {
      const y = i * rowH;
      g.append("text").attr("x", -8).attr("y", y + rowH / 2 + 4).attr("text-anchor", "end").attr("font-size", 10).attr("fill", C.ink).text(d.title.length > 46 ? d.title.slice(0, 45) + "…" : d.title);
      if (d.due < d.start) g.append("line").attr("x1", x(Math.max(sc.start, d.due))).attr("x2", x(d.start)).attr("y1", y + rowH / 2).attr("y2", y + rowH / 2).attr("stroke", d.late > PRIO[d.prio].limit ? C.bad : C.strong).attr("stroke-dasharray", "3,2");
      g.append("circle").attr("cx", x(Math.max(sc.start, d.due))).attr("cy", y + rowH / 2).attr("r", 3).attr("fill", C.ink2);
      g.append("rect").attr("x", x(d.start)).attr("y", y + 3).attr("width", Math.max(2, x(d.end) - x(d.start))).attr("height", rowH - 6).attr("rx", 3).attr("fill", PRIO[d.prio].colour)
        .on("mouseover", (ev) => tip.showTip(ev, `<strong>${esc(d.title)}</strong><div class="tip-meta">${hm(d.start)}–${hm(d.end)} · due ${hm(d.due)}</div>${d.late ? mins(d.late) + " after due" : "on time"}${d.choice ? `<br>Decision: ${esc(d.choice)}` : ""}${d.decision ? `<br>Decision: ${esc(d.decision)}` : ""}`)).on("mousemove", tip.moveTip).on("mouseout", tip.hideTip);
    });
  }

  /* ------------------------------------------------------------------ patient walkthrough */
  function startPatient() {
    const sc = G.sc;
    G.step = 0;
    document.getElementById("dl-play").innerHTML = `
      <div class="card dl-head"><div><div class="dt-subh">You are the patient</div><h3>${esc(sc.title)}</h3><p class="card-sub">Step through your time in hospital. Each step shows what happened, who came, and what it felt like from the bed or the waiting-room chair.</p></div>
        <div class="dl-clockbox"><div class="dl-clock" id="dl-clock"></div><div class="mono" id="dl-left"></div></div></div>
      <div class="grid-asymmetric"><div class="card"><div id="dl-story"></div><div class="dl-actions"><button class="lens-btn" id="dl-prev">◀ Back</button><button class="lens-btn hc-play" id="dl-next">Next ▶</button><button class="lens-btn" id="dl-all">Show it all</button></div></div>
        <div class="card"><div class="dt-subh">Your time, so far</div><div id="dl-ptstats"></div><div class="viz-box" id="dl-ptchart" style="min-height:140px"></div></div></div>`;
    document.getElementById("dl-next").addEventListener("click", () => { G.step = Math.min(sc.steps.length - 1, G.step + 1); renderPatient(); });
    document.getElementById("dl-prev").addEventListener("click", () => { G.step = Math.max(0, G.step - 1); renderPatient(); });
    document.getElementById("dl-all").addEventListener("click", () => { G.step = sc.steps.length - 1; renderPatient(); });
    renderPatient();
    document.getElementById("dl-play").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const CONTACT = { triage: 7, seen: 20, decision: 5, admit: 25, round: 5, surgery: 0, rrt: 30, discharge: 20, order: 5 };
  function renderPatient() {
    const sc = G.sc, steps = sc.steps.slice(0, G.step + 1), cur = steps[steps.length - 1];
    const t0 = sc.steps[0].t;
    const elapsed = cur.t - t0;
    const contact = steps.reduce((x, s) => x + (CONTACT[s.kind] || 0), 0) + (steps.some((s) => s.kind === "surgery") ? 120 : 0);
    document.getElementById("dl-clock").textContent = `${cur.clock.dow} ${cur.clock.hhmm}`;
    document.getElementById("dl-left").textContent = `${mins(elapsed)} since you arrived`;
    document.getElementById("dl-stats").innerHTML = [["Clock", `${cur.clock.dow} ${cur.clock.hhmm}`], ["Since arrival", mins(elapsed)], ["Staff met", new Set(steps.filter((s) => s.by).map((s) => s.by.sid)).size], ["Step", `${G.step + 1} / ${sc.steps.length}`]]
      .map(([k, v]) => `<div class="stat-pill"><span class="stat-label">${esc(k)}</span><span class="stat-val">${v}</span></div>`).join("");
    document.getElementById("dl-story").innerHTML = steps.map((s, i) => {
      const gap = i ? s.t - steps[i - 1].t : 0;
      return `${gap > 20 ? `<div class="dl-gap">… ${mins(gap)} pass${gap > 120 ? " · you wait, watch the clock, ask when someone is coming" : ""}</div>` : ""}<div class="dl-step ${i === steps.length - 1 ? "cur" : ""}"><span class="mono">${esc(s.clock.dow)} ${esc(s.clock.hhmm)}</span><div><b>${esc(s.text)}</b>${s.by ? ` <span class="dt-tnote">— ${esc(s.by.name)}, ${esc(s.by.title)}</span>` : ""}<p>${esc(s.feel)}</p></div></div>`;
    }).join("") + (G.step === sc.steps.length - 1 ? `<div class="dl-fb good"><b>Outcome:</b> ${esc(sc.patient.disposition || "")}. ${sc.patient.boarding_min ? `You waited ${mins(sc.patient.boarding_min)} in the ED for a ward bed.` : ""} You met ${sc.nurse_count} nurses on the ward and ${sc.doctor_count} other staff along the way.</div>` : "");
    document.getElementById("dl-ptstats").innerHTML = `<div class="hc-facts"><div><span>Time in hospital so far</span>${mins(elapsed)}</div><div><span>Face-to-face time (estimate)</span>${mins(contact)}</div><div><span>Share spent with staff</span>${elapsed ? Math.round(100 * contact / elapsed) : 100}%</div><div><span>Diagnosis</span>${esc(sc.patient.dx)}</div></div>`;
    const host = d3.select("#dl-ptchart"); host.selectAll("*").remove();
    const width = 420, height = 130;
    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`).attr("role", "img").attr("aria-label", "Waiting versus staff time");
    const total = Math.max(1, elapsed), w = width - 20;
    svg.append("rect").attr("x", 10).attr("y", 30).attr("width", w).attr("height", 28).attr("rx", 4).attr("fill", C.alt);
    svg.append("rect").attr("x", 10).attr("y", 30).attr("width", Math.max(2, (w * Math.min(contact, total)) / total)).attr("height", 28).attr("rx", 4).attr("fill", C.teal);
    svg.append("text").attr("x", 10).attr("y", 22).attr("font-size", 10.5).attr("fill", C.ink2).text("Your time: with staff (teal) vs waiting, resting or alone");
    sc.steps.slice(0, G.step + 1).forEach((s) => svg.append("line").attr("x1", 10 + (w * (s.t - t0)) / total).attr("x2", 10 + (w * (s.t - t0)) / total).attr("y1", 62).attr("y2", 74).attr("stroke", C.ink2));
    svg.append("text").attr("x", 10).attr("y", 92).attr("font-size", 9.5).attr("fill", C.muted).text("ticks = moments something happened");
  }

  async function boot() {
    try {
      layout();
      const res = await fetch("/api/roleplay/catalogue");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      G.cat = await res.json();
      renderCatalogue();
      document.getElementById("footer-status").textContent = `${Object.values(G.cat).reduce((x, l) => x + l.length, 0)} playable days · synthetic`;
      document.getElementById("dl-stats").innerHTML = [["Roles", 4], ["Shifts to play", Object.values(G.cat).reduce((x, l) => x + l.length, 0)], ["Source", "Hospital COO sim"]]
        .map(([k, v]) => `<div class="stat-pill"><span class="stat-label">${esc(k)}</span><span class="stat-val">${v}</span></div>`).join("");
      if (G.shiftId) start(G.shiftId);
    } catch (err) {
      showError("Could not load the shifts: " + err.message);
      document.getElementById("footer-status").textContent = "load error";
    }
  }
  boot();
})();
