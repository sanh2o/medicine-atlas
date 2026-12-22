/* Sub-Dashboard 14: Hospital COO (/hospital-coo).
 * Synthetic hospital month from medicineatlas/hospitalcoo.py via /api/coo/*.
 * URL state: ?sc=e0r0d0&t=<minute>&w0=&w1=&sel=<P#####|S###>
 * Colour: bed status uses the validated green/terracotta/blue trio plus shape cues ("!" for NEWS ≥5, ring for due discharge);
 * ESI uses a one-hue ordinal ramp; everything else is ink/teal. */
(function () {
  "use strict";

  const DAY = 1440;
  const C = { ink: "#1F272D", ink2: "#4C5760", muted: "#6C767E", border: "#D3CEC2", strong: "#B8B2A4", surface: "#F2EFE8", alt: "#EBE7DE", teal: "#1A6B6D",
    ok: "#22916C", alert: "#C0553A", due: "#4A62B0", empty: "#E4DFD4" };
  const ESI = { 1: "#7A2414", 2: "#C0553A", 3: "#D98B6E", 4: "#E8BBA8", 5: "#F2DDD6" };
  const tip = window.AtlasCharts;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  const WD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const clock = (t) => { const d = Math.floor(t / DAY), m = Math.floor(t - d * DAY); return `Week ${Math.floor(d / 7) + 1} · ${WD[((d % 7) + 7) % 7]} (day ${d + 1}) · ${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
  const hhmm = (t) => { const m = ((Math.floor(t) % DAY) + DAY) % DAY; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
  const dshort = (t) => { const d = Math.floor(t / DAY); return `${WD[((d % 7) + 7) % 7]} d${d + 1}`; };
  const mins = (m) => (m == null ? "—" : m < 120 ? `${Math.round(m)} min` : `${(m / 60).toFixed(1)} h`);

  const params = new URLSearchParams(window.location.search);
  const state = {
    sc: /^e[01]r[01]d[01]$/.test(params.get("sc") || "") ? params.get("sc") : "e0r0d0",
    t: params.has("t") ? +params.get("t") : 9 * DAY + 11 * 60,
    w0: params.has("w0") ? +params.get("w0") : 7 * DAY, w1: params.has("w1") ? +params.get("w1") : 14 * DAY,
    sel: params.get("sel") || null,
    meta: null, series: null, snap: null, board: null, boardTab: "nurse", boardSort: "hours_per_week", playing: false, speed: 60, zoomK: 1,
  };

  const api = (p) => fetch(`/api/coo/${p}${p.includes("?") ? "&" : "?"}sc=${state.sc}`).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); });
  function syncURL() {
    const p = new URLSearchParams();
    if (state.sc !== "e0r0d0") p.set("sc", state.sc);
    p.set("t", Math.round(state.t));
    p.set("w0", Math.round(state.w0)); p.set("w1", Math.round(state.w1));
    if (state.sel) p.set("sel", state.sel);
    history.replaceState(null, "", `${window.location.pathname}?${p}`);
  }
  function showError(msg) { const el = document.getElementById("global-alert"); el.textContent = msg; el.hidden = !msg; }

  /* ------------------------------------------------------------------ layout */
  function layout() {
    const el = document.getElementById("view-hc");
    const lever = (k, i, label, note) => `<label class="hc-lever"><input type="checkbox" data-lever="${i}" ${state.sc[i] === "1" ? "checked" : ""}><span><b>${label}</b><small>${note}</small></span></label>`;
    el.innerHTML = `
      <div class="story-lead">
        <div>
          <div class="story-kicker">Sub-Dashboard 14 · synthetic discrete-event simulation · 28 days · every person fictional</div>
          <h2>Run the hospital for a month. Then zoom in on any ward, any hour, any patient or any nurse.</h2>
          <p>Atlas General is an invented 164-place hospital: a 24-bay emergency department, ICU, cardiology/CCU, two medical wards and a surgical ward, about 230 staff on rotating shifts. The simulation generates each patient's arrival, triage, doctor, tests, bed, nurses, medicine rounds, vital signs and discharge, and each staff member's shifts and workload. Use the scrubber to move through time, the map to zoom into wards (scroll or pinch), and the levers to see what a COO's decisions change.</p>
        </div>
        <div class="story-callout" id="hc-callout"><strong>Loading the month…</strong></div>
      </div>

      <div class="card hc-controls">
        <div class="hc-levers"><div class="dt-subh">COO levers (re-runs the month)</div>
          ${lever("ed", 1, "Extra ED doctor, 16:00–24:00", "evening peak: 2 → 3 doctors")}
          ${lever("ratio", 3, "Better ward nurse ratio", "1:5 → 1:4 early shift, 1:6 → 1:5 late")}
          ${lever("disc", 5, "Discharge before noon, 7 days", "frees beds for the morning list and ED")}
        </div>
        <div class="hc-time">
          <div class="hc-clock" id="hc-clock"></div>
          <div class="hc-buttons">
            <button class="lens-btn" data-step="-1440">−1 day</button><button class="lens-btn" data-step="-60">−1 h</button>
            <button class="lens-btn hc-play" id="hc-play">▶ Play</button>
            <button class="lens-btn" data-step="60">+1 h</button><button class="lens-btn" data-step="1440">+1 day</button>
            <select id="hc-speed" aria-label="Playback speed"><option value="15">15 min / s</option><option value="60" selected>1 h / s</option><option value="240">4 h / s</option></select>
          </div>
          <div class="hc-buttons"><span class="dt-subh">Window</span>
            <button class="lens-btn" data-win="month">Month</button><button class="lens-btn" data-win="week">Week</button><button class="lens-btn" data-win="day">Day</button><button class="lens-btn" data-win="shift">8 h</button></div>
        </div>
      </div>

      <div class="card">
        <div class="card-head"><div><h3>The month at a glance</h3><p class="card-sub">Top: whole month (inpatients and ED waiting). Drag on it to choose a window; click to jump the clock. Bottom: the chosen window, hour by hour, with the clock as a vertical line.</p></div><span class="viz-tag" id="hc-wintag"></span></div>
        <div class="viz-box" id="hc-overview" style="min-height:110px"></div>
        <div class="viz-box" id="hc-detail" style="min-height:200px"></div>
      </div>

      <div class="kpi-strip hc-kpis" id="hc-kpis"></div>

      <div class="hc-main">
        <div class="card hc-mapcard">
          <div class="card-head"><div><h3>The hospital, live at the clock</h3><p class="card-sub">Scroll or pinch to zoom: names appear as you zoom in. Click a bed, a patient dot or a staff badge. Beds: <span class="hc-key" style="background:${C.ok}"></span>occupied · <span class="hc-key" style="background:${C.alert}"></span>NEWS ≥ 5 (!) · <span class="hc-key hc-key-ring"></span>discharge due within 6 h · <span class="hc-key" style="background:${C.empty}"></span>empty/cleaning. ED dots coloured by triage level (ESI 1 darkest).</p></div>
            <button class="lens-btn" id="hc-reset">Reset zoom</button></div>
          <div class="viz-box" id="hc-map" style="min-height:560px"></div>
        </div>
        <div class="card hc-side" id="hc-side"><div class="dt-subh">Inspector</div><p class="da-note">Click a patient or a staff member on the map, in the records, or on the workload board.</p></div>
      </div>

      <div class="card">
        <div class="card-head"><div><h3>Workload board</h3><p class="card-sub">Everyone who worked in the chosen window. Flags: over 48 h a week, ward nurses with more than 6 patients on average, over 20% of tasks more than an hour late, 7+ night shifts. ED nurses' patient counts are everyone who passed through during the shift. Click a name to open their profile; click a column header to sort.</p></div>
          <div class="lens-bar" style="margin-bottom:0"><button class="lens-btn" data-tab="nurse">Nurses</button><button class="lens-btn" data-tab="doctor">Doctors</button></div></div>
        <div class="data-table-wrap hc-board"><table class="da-table dt-table" id="hc-board"></table></div>
      </div>

      <div class="card">
        <div class="card-head"><div><h3>How the simulation works</h3></div></div>
        <ul class="pl-caveats">
          <li>Emergency arrivals follow a daily curve (peak late morning and evening) and a weekly one (Mondays busiest), about 110 a day. Triage gives each patient an ESI level 1–5; ED doctors on shift see patients by priority, order labs, X-ray or CT, review results and decide to admit or discharge. Low-priority patients may leave if they wait too long.</li>
          <li>Admitted patients need a bed on the right ward; if none is free they wait in the ED ("boarding"). Freed beds need about an hour of cleaning. ICU patients step down to a ward bed when one frees. Planned surgery (8 cases a weekday) is cancelled if no post-operative bed is free by 15:00. Discharges cluster in the afternoon and slow at weekends unless the discharge lever is on.</li>
          <li>Nurses are rostered on 8-hour shifts with at least 11 hours' rest and at most 48 hours a week (agency staff fill gaps). At each shift start, the ward's patients are shared among the nurses on duty. Vital signs and medicine rounds are tasks for the assigned nurse, and their delay grows with the nurse's patient load. A deterioration triggers a rapid-response call to the doctor on duty; its risk rises with patients per nurse.</li>
          <li>Ward consultants round on weekdays; an on-call consultant sees new and unwell patients at weekends; residents admit patients by day, and two night residents cover all wards.</li>
          <li>All names, records, vital signs and outcomes are generated by a seeded random process (<code>medicineatlas/hospitalcoo.py</code>). The parameters are editorial and roughly typical of a busy Indian or UK district hospital; this is not any real hospital's data.</li>
        </ul>
      </div>`;

    el.querySelectorAll("[data-lever]").forEach((cb) => cb.addEventListener("change", () => {
      const s = state.sc.split("");
      s[+cb.dataset.lever] = cb.checked ? "1" : "0";
      state.sc = s.join("");
      loadScenario();
    }));
    el.querySelectorAll("[data-step]").forEach((b) => b.addEventListener("click", () => setTime(state.t + +b.dataset.step)));
    el.querySelector("#hc-play").addEventListener("click", togglePlay);
    el.querySelector("#hc-speed").addEventListener("change", (e) => (state.speed = +e.target.value));
    el.querySelectorAll("[data-win]").forEach((b) => b.addEventListener("click", () => {
      const span = { month: 28 * DAY, week: 7 * DAY, day: DAY, shift: 480 }[b.dataset.win];
      if (span === 28 * DAY) { state.w0 = 0; state.w1 = 28 * DAY; }
      else { state.w0 = Math.max(0, Math.min(28 * DAY - span, state.t - span / 2)); state.w1 = state.w0 + span; }
      windowChanged(true);
    }));
    el.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => { state.boardTab = b.dataset.tab; state.boardSort = "hours_per_week"; renderBoard(); }));
  }

  /* ------------------------------------------------------------------ data flow */
  async function loadScenario() {
    document.getElementById("hc-callout").innerHTML = "<strong>Running the month…</strong>";
    const [meta, series] = await Promise.all([api("meta"), api("series")]);
    state.meta = meta; state.series = series;
    state.staffById = Object.fromEntries(meta.staff.map((s) => [s.id, s]));
    renderOverview();
    document.getElementById("footer-status").textContent = `${meta.staff_count} staff · ${meta.days} days · scenario ${meta.key} · synthetic`;
    windowChanged(false);
    await setTime(state.t, true);
    if (state.sel) openSelection(state.sel);
  }

  let snapSeq = 0;
  async function setTime(t, force) {
    state.t = Math.max(0, Math.min(28 * DAY - 1, t));
    const my = ++snapSeq;
    const snap = await api(`snapshot?t=${Math.round(state.t)}`);
    if (my !== snapSeq && !force) return;
    state.snap = snap;
    syncURL();
    document.getElementById("hc-clock").textContent = clock(state.t);
    renderStats();
    renderMap();
    moveCursor();
  }

  function togglePlay() {
    state.playing = !state.playing;
    document.getElementById("hc-play").textContent = state.playing ? "❚❚ Pause" : "▶ Play";
    if (!state.playing) return;
    let last = performance.now(), busy = false;
    const tick = async (now) => {
      if (!state.playing) return;
      const dt = (now - last) / 1000;
      if (!busy && dt > 0.35) {
        last = now; busy = true;
        const next = state.t + state.speed * dt;
        if (next >= 28 * DAY - 1) { state.playing = false; document.getElementById("hc-play").textContent = "▶ Play"; }
        await setTime(next);
        busy = false;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  async function windowChanged(redrawOverviewBrush) {
    const tag = document.getElementById("hc-wintag");
    tag.textContent = `${dshort(state.w0)} ${hhmm(state.w0)} → ${dshort(state.w1)} ${hhmm(state.w1)}`;
    if (redrawOverviewBrush && state.brushG) state.brushG.call(state.brush.move, [state.xo(state.w0), state.xo(state.w1)]);
    renderDetail();
    syncURL();
    const [k, base, board] = await Promise.all([
      api(`kpis?t0=${Math.round(state.w0)}&t1=${Math.round(state.w1)}`),
      state.sc === "e0r0d0" ? Promise.resolve(null) : fetch(`/api/coo/kpis?sc=e0r0d0&t0=${Math.round(state.w0)}&t1=${Math.round(state.w1)}`).then((r) => r.json()),
      api(`board?t0=${Math.round(state.w0)}&t1=${Math.round(state.w1)}`),
    ]);
    state.kpis = k; state.board = board.rows;
    renderKPIs(k, base);
    renderCallout(k, base);
    renderBoard();
  }

  /* ------------------------------------------------------------------ header bits */
  function renderStats() {
    const s = state.snap, m = state.meta;
    const beds = m.units.filter((u) => u.kind !== "ed").reduce((x, u) => x + u.beds, 0);
    const waiting = s.ed.filter((p) => p.state.startsWith("waiting")).length;
    const boarding = s.ed.filter((p) => p.state.startsWith("boarding")).length;
    document.getElementById("hc-stats").innerHTML = [
      ["Clock", `${WD[((Math.floor(state.t / DAY) % 7) + 7) % 7]} ${hhmm(state.t)}`],
      ["Inpatient beds", `${s.beds.length} / ${beds}`],
      ["In ED (waiting / boarding)", `${s.ed.length} (${waiting} / ${boarding})`],
      ["Staff on duty", s.duty.length],
    ].map(([k, v]) => `<div class="stat-pill"><span class="stat-label">${esc(k)}</span><span class="stat-val">${v}</span></div>`).join("");
  }

  function renderCallout(k, base) {
    const d = (x, y, lowerBetter = true, unit = "") => (base == null || y == null || x == null ? "" : ` <span class="${(lowerBetter ? x < y : x > y) ? "hc-better" : x === y ? "" : "hc-worse"}">(baseline ${Math.round(y)}${unit})</span>`);
    document.getElementById("hc-callout").innerHTML = `<strong>In this window</strong>
      ${k.ed_arrivals} ED arrivals; median wait to see a doctor <b>${mins(k.door_to_doctor_median)}</b>${d(k.door_to_doctor_median, base && base.door_to_doctor_median, true, " min")};
      <b>${k.lwbs}</b> left without being seen${d(k.lwbs, base && base.lwbs)}; <b>${k.elective_cancelled}</b> operations cancelled for lack of a bed${d(k.elective_cancelled, base && base.elective_cancelled)};
      <b>${k.rrt_calls}</b> rapid-response calls${d(k.rrt_calls, base && base.rrt_calls)}.`;
  }

  function renderKPIs(k, base) {
    const cmp = (x, y, lowerBetter = true, fmt = (v) => Math.round(v)) => (base == null || y == null || x == null ? "" : `<span class="${(lowerBetter ? x < y : x > y) ? "hc-better" : x === y ? "" : "hc-worse"}">baseline ${fmt(y)}</span>`);
    const box = (l, v, n) => `<div class="kpi-box"><div class="kpi-label">${l}</div><div class="kpi-value">${v}</div><div class="kpi-note">${n}</div></div>`;
    document.getElementById("hc-kpis").innerHTML =
      box("Door to doctor", `${mins(k.door_to_doctor_median)}`, `median · slowest 10% ${mins(k.door_to_doctor_p90)} ${cmp(k.door_to_doctor_p90, base && base.door_to_doctor_p90, true, mins)}`) +
      box("ED stay ≤ 4 h", `${k.ed_4h_pct ?? "—"}%`, `of ED patients ${cmp(k.ed_4h_pct, base && base.ed_4h_pct, false, (v) => v + "%")}`) +
      box("Left without being seen", k.lwbs, `${k.lwbs_pct ?? 0}% of arrivals ${cmp(k.lwbs, base && base.lwbs)}`) +
      box("Waiting for a bed", mins(k.boarding_p90), `slowest 10% of admissions ${cmp(k.boarding_p90, base && base.boarding_p90, true, mins)}`) +
      box("Operations cancelled", k.elective_cancelled, `no post-op bed by 15:00 ${cmp(k.elective_cancelled, base && base.elective_cancelled)}`) +
      box("Nursing tasks > 1 h late", `${k.late_tasks_pct ?? "—"}%`, `vitals and medicine rounds ${cmp(k.late_tasks_pct, base && base.late_tasks_pct, true, (v) => v + "%")}`) +
      box("Rapid-response calls", k.rrt_calls, `deteriorations on the wards ${cmp(k.rrt_calls, base && base.rrt_calls)}`) +
      box("Discharged before noon", `${k.discharges_before_noon_pct ?? "—"}%`, `${k.agency_shifts} agency shifts · ${k.deaths} deaths`);
  }

  /* ------------------------------------------------------------------ time charts */
  function renderOverview() {
    const S = state.series;
    const host = d3.select("#hc-overview"); host.selectAll("*").remove();
    const width = 1100, height = 110, m = { top: 8, right: 14, bottom: 20, left: 46 };
    const iw = width - m.left - m.right, ih = height - m.top - m.bottom;
    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`).attr("role", "img").attr("aria-label", "Inpatients and ED waiting over the month; drag to choose a window");
    const g = svg.append("g").attr("transform", `translate(${m.left},${m.top})`);
    const inpatients = d3.range(S.hours).map((h) => Object.values(S.occupancy).reduce((x, a) => x + a[h], 0));
    const totalBeds = Object.values(S.beds).reduce((x, b) => x + b, 0);
    const x = d3.scaleLinear().domain([0, 28 * DAY]).range([0, iw]);
    const y = d3.scaleLinear().domain([0, totalBeds]).range([ih, 0]);
    state.xo = x;
    for (let d = 0; d <= 28; d++) {
      g.append("line").attr("x1", x(d * DAY)).attr("x2", x(d * DAY)).attr("y1", 0).attr("y2", ih).attr("stroke", d % 7 ? C.border : C.strong).attr("stroke-dasharray", d % 7 ? "1,3" : null);
      if (d < 28 && d % 7 === 0) g.append("text").attr("x", x(d * DAY) + 4).attr("y", ih + 14).attr("font-size", 9.5).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.muted).text(`Week ${d / 7 + 1}`);
      if (d < 28 && (d % 7 === 5)) g.append("rect").attr("x", x(d * DAY)).attr("y", 0).attr("width", x(2 * DAY) - x(0)).attr("height", ih).attr("fill", C.alt).attr("opacity", 0.6);
    }
    g.append("path").datum(inpatients).attr("fill", "#CFE3DF").attr("d", d3.area().x((v, h) => x(h * 60)).y0(ih).y1((v) => y(v)));
    g.append("line").attr("x1", 0).attr("x2", iw).attr("y1", y(totalBeds)).attr("y2", y(totalBeds)).attr("stroke", C.alert).attr("stroke-dasharray", "4,3");
    g.append("text").attr("x", 4).attr("y", y(totalBeds) + 11).attr("font-size", 9.5).attr("fill", C.alert).text(`${totalBeds} beds`);
    const yw = d3.scaleLinear().domain([0, Math.max(10, d3.max(S.ed_waiting))]).range([ih, ih * 0.35]);
    g.append("path").datum(S.ed_waiting).attr("fill", "none").attr("stroke", C.ink2).attr("stroke-width", 1).attr("d", d3.line().x((v, h) => x(h * 60)).y((v) => yw(v)));
    g.append("text").attr("x", -6).attr("y", 10).attr("text-anchor", "end").attr("font-size", 9).attr("fill", C.muted).text("beds");
    state.brush = d3.brushX().extent([[0, 0], [iw, ih]]).on("end", (ev) => {
      if (!ev.sourceEvent) return;
      if (!ev.selection) { // a click: jump the clock
        const [mx] = d3.pointer(ev.sourceEvent, g.node());
        setTime(x.invert(mx));
        state.brushG.call(state.brush.move, [x(state.w0), x(state.w1)]);
        return;
      }
      const [a, b] = ev.selection.map(x.invert);
      if (b - a < 60) return;
      state.w0 = a; state.w1 = b;
      if (state.t < a || state.t > b) setTime(a + (b - a) / 2);
      windowChanged(false);
    });
    state.brushG = g.append("g").call(state.brush);
    state.brushG.call(state.brush.move, [x(state.w0), x(state.w1)]);
    state.ovCursor = g.append("line").attr("y1", 0).attr("y2", ih).attr("stroke", C.ink).attr("stroke-width", 1.5).attr("pointer-events", "none");
  }

  function renderDetail() {
    const S = state.series;
    if (!S) return;
    const host = d3.select("#hc-detail"); host.selectAll("*").remove();
    const width = 1100, height = 210, m = { top: 14, right: 120, bottom: 26, left: 46 };
    const iw = width - m.left - m.right, ih = height - m.top - m.bottom;
    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`).attr("role", "img").attr("aria-label", "Hourly ED waiting, boarding and arrivals in the selected window");
    const g = svg.append("g").attr("transform", `translate(${m.left},${m.top})`);
    const h0 = Math.max(0, Math.floor(state.w0 / 60)), h1 = Math.min(S.hours, Math.ceil(state.w1 / 60));
    const idx = d3.range(h0, h1);
    const x = d3.scaleLinear().domain([state.w0, state.w1]).range([0, iw]);
    const lines = [
      { k: "ed_waiting", label: "ED waiting", colour: C.alert, dash: null },
      { k: "boarding", label: "Boarding in ED", colour: C.due, dash: "5,3" },
      { k: "arrivals", label: "Arrivals / h", colour: C.ink2, dash: "2,2" },
    ];
    const ymax = Math.max(8, d3.max(lines.flatMap((l) => idx.map((h) => S[l.k][h]))));
    const y = d3.scaleLinear().domain([0, ymax]).nice().range([ih, 0]);
    y.ticks(4).forEach((t) => {
      g.append("line").attr("x1", 0).attr("x2", iw).attr("y1", y(t)).attr("y2", y(t)).attr("stroke", t ? C.border : C.strong).attr("stroke-dasharray", t ? "2,4" : null);
      g.append("text").attr("x", -6).attr("y", y(t) + 3).attr("text-anchor", "end").attr("font-size", 9.5).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.muted).text(t);
    });
    const span = state.w1 - state.w0;
    const step = span > 14 * DAY ? 2 * DAY : span > 3 * DAY ? DAY : span > 1.5 * DAY ? DAY / 2 : span > 12 * 60 ? 180 : 60;
    for (let t = Math.ceil(state.w0 / step) * step; t <= state.w1; t += step) {
      g.append("line").attr("x1", x(t)).attr("x2", x(t)).attr("y1", 0).attr("y2", ih).attr("stroke", C.border).attr("stroke-dasharray", "1,4");
      g.append("text").attr("x", x(t)).attr("y", ih + 16).attr("text-anchor", "middle").attr("font-size", 9.5).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.muted).text(step >= DAY / 2 ? `${dshort(t)}${step < DAY ? " " + hhmm(t) : ""}` : hhmm(t));
    }
    const ends = [];
    lines.forEach((l) => {
      const pts = idx.map((h) => [h * 60 + 30, S[l.k][h]]);
      g.append("path").datum(pts).attr("fill", "none").attr("stroke", l.colour).attr("stroke-width", 2).attr("stroke-dasharray", l.dash).attr("d", d3.line().x((p) => x(p[0])).y((p) => y(p[1])).curve(d3.curveMonotoneX));
      const last = pts[pts.length - 1];
      if (last) ends.push({ y: y(last[1]) + 4, l });
    });
    ends.sort((a, b) => a.y - b.y);
    ends.forEach((e, i) => { if (i && e.y - ends[i - 1].y < 13) e.y = ends[i - 1].y + 13; });
    ends.forEach((e) => {
      g.append("line").attr("x1", iw + 4).attr("x2", iw + 16).attr("y1", e.y - 4).attr("y2", e.y - 4).attr("stroke", e.l.colour).attr("stroke-width", 2).attr("stroke-dasharray", e.l.dash);
      g.append("text").attr("x", iw + 20).attr("y", e.y).attr("font-size", 10.5).attr("fill", C.ink2).text(e.l.label);
    });
    // hover readout + click to set time
    const focus = g.append("g").style("display", "none");
    focus.append("line").attr("y1", 0).attr("y2", ih).attr("stroke", C.strong);
    g.append("rect").attr("width", iw).attr("height", ih).attr("fill", "transparent").style("cursor", "crosshair")
      .on("mousemove", (ev) => {
        const [mx] = d3.pointer(ev); const t = x.invert(mx); const h = Math.floor(t / 60);
        focus.style("display", null).attr("transform", `translate(${mx},0)`);
        tip.showTip(ev, `<strong>${esc(clock(t))}</strong>${lines.map((l) => `${esc(l.label)}: <b>${S[l.k][h] ?? "—"}</b>`).join("<br>")}<br>Median door-to-doctor (arrivals this hour): <b>${mins(S.door_to_doc_median[h])}</b><div style="opacity:.7;margin-top:3px">click to move the clock here</div>`);
      })
      .on("mouseout", () => { focus.style("display", "none"); tip.hideTip(); })
      .on("click", (ev) => { const [mx] = d3.pointer(ev); setTime(x.invert(mx)); });
    state.detailX = x;
    state.dtCursor = g.append("line").attr("y1", -6).attr("y2", ih).attr("stroke", C.ink).attr("stroke-width", 1.5).attr("pointer-events", "none");
    moveCursor();
  }

  function moveCursor() {
    if (state.ovCursor) state.ovCursor.attr("x1", state.xo(state.t)).attr("x2", state.xo(state.t));
    if (state.dtCursor) {
      const inside = state.t >= state.w0 && state.t <= state.w1;
      state.dtCursor.style("display", inside ? null : "none").attr("x1", state.detailX(state.t)).attr("x2", state.detailX(state.t));
    }
  }

  /* ------------------------------------------------------------------ the floor map */
  const LAYOUT = { // unit -> [x, y, cols]
    ED: [20, 40, 0], ICU: [400, 40, 7], CCU: [690, 40, 8], MEDA: [400, 230, 12], MEDB: [400, 420, 12], SURG: [400, 610, 14],
  };
  const BED = 30, GAP = 6;

  function renderMap() {
    const host = d3.select("#hc-map");
    const s = state.snap, m = state.meta;
    let svg = host.select("svg");
    if (svg.empty()) {
      svg = host.append("svg").attr("viewBox", "0 0 1000 800").attr("role", "img").attr("aria-label", "Hospital floor map at the current time");
      state.mapRoot = svg.append("g");
      state.zoom = d3.zoom().scaleExtent([0.8, 8]).on("zoom", (ev) => {
        state.mapRoot.attr("transform", ev.transform);
        const prev = state.zoomK; state.zoomK = ev.transform.k;
        if ((prev < 1.8) !== (state.zoomK < 1.8) || (prev < 3) !== (state.zoomK < 3)) drawMap();
      });
      svg.call(state.zoom);
      document.getElementById("hc-reset").addEventListener("click", () => svg.transition().duration(400).call(state.zoom.transform, d3.zoomIdentity));
    }
    drawMap();
  }

  function drawMap() {
    const s = state.snap, m = state.meta, root = state.mapRoot, k = state.zoomK;
    root.selectAll("*").remove();
    const dutyBy = d3.group(s.duty, (d) => d.unit);
    const bedsBy = d3.group(s.beds, (b) => b.unit);
    const staffBadges = (g, list, x0, y0, maxW) => {
      let x = x0, y = y0;
      list.sort((a, b) => (a.role === b.role ? a.name.localeCompare(b.name) : a.role === "doctor" ? -1 : 1)).forEach((st) => {
        if (x > x0 + maxW - 20) { x = x0; y += 22; }
        const b = g.append("g").attr("transform", `translate(${x},${y})`).style("cursor", "pointer")
          .on("click", (ev) => { ev.stopPropagation(); openSelection(st.sid); })
          .on("mouseover", (ev) => tip.showTip(ev, `<strong>${esc(st.name)}</strong><div class="tip-meta">${esc(st.title)} · on duty until ${hhmm(st.until)}</div>${st.load != null ? `${st.load} patients this shift` : ""}${st.agency ? "<br>Agency cover" : ""}`)).on("mousemove", tip.moveTip).on("mouseout", tip.hideTip);
        b.append("circle").attr("r", 9).attr("fill", st.role === "doctor" ? C.ink : C.surface).attr("stroke", C.ink).attr("stroke-width", 1.4).attr("stroke-dasharray", st.agency ? "2,2" : null)
          .attr("stroke", state.sel === st.sid ? C.alert : C.ink).attr("stroke-width", state.sel === st.sid ? 3 : 1.4);
        b.append("text").attr("text-anchor", "middle").attr("y", 3.2).attr("font-size", 7.5).attr("font-weight", 700).attr("fill", st.role === "doctor" ? "#FAF8F3" : C.ink).attr("pointer-events", "none")
          .text(st.name.split(" ").map((w) => w[0]).join(""));
        if (k >= 3) b.append("text").attr("x", 11).attr("y", 3).attr("font-size", 5.5).attr("fill", C.ink2).attr("pointer-events", "none").text(`${st.name}${st.load != null ? ` (${st.load})` : ""}`);
        x += k >= 3 ? 70 : 22;
      });
      return y + 22;
    };
    // wards
    m.units.filter((u) => u.kind !== "ed").forEach((u) => {
      const [x0, y0, cols] = LAYOUT[u.id];
      const rows = Math.ceil(u.beds / cols);
      const w = cols * (BED + GAP) + 14, hBeds = rows * (BED + GAP);
      const g = root.append("g").attr("transform", `translate(${x0},${y0})`);
      const occ = (bedsBy.get(u.id) || []).length;
      const frame = g.append("rect").attr("x", -8).attr("y", -30).attr("width", w).attr("height", hBeds + 58).attr("rx", 8).attr("fill", C.surface).attr("stroke", C.strong);
      g.append("text").attr("x", 0).attr("y", -14).attr("font-family", "Newsreader, Georgia, serif").attr("font-size", 14).attr("font-weight", 600).attr("fill", C.ink).text(u.name);
      g.append("text").attr("x", w - 18).attr("y", -14).attr("text-anchor", "end").attr("font-size", 10).attr("font-family", "JetBrains Mono, monospace").attr("fill", occ >= u.beds ? C.alert : C.muted).text(`${occ}/${u.beds}`);
      const byBed = new Map((bedsBy.get(u.id) || []).map((b) => [b.bed, b]));
      for (let i = 0; i < u.beds; i++) {
        const bx = (i % cols) * (BED + GAP), by = Math.floor(i / cols) * (BED + GAP);
        const b = byBed.get(i + 1);
        const alert = b && b.news != null && b.news >= 5;
        const cell = g.append("g").attr("transform", `translate(${bx},${by})`).style("cursor", b ? "pointer" : "default");
        cell.append("rect").attr("width", BED).attr("height", BED).attr("rx", 4)
          .attr("fill", !b ? C.empty : alert ? C.alert : C.ok)
          .attr("stroke", b && state.sel === b.pid ? C.ink : b && b.discharge_due ? C.due : "none").attr("stroke-width", b && (state.sel === b.pid || b.discharge_due) ? 3 : 0);
        if (alert) cell.append("text").attr("x", BED - 6).attr("y", 10).attr("text-anchor", "middle").attr("font-size", 10).attr("font-weight", 800).attr("fill", "#FAF8F3").text("!");
        if (k >= 1.8) cell.append("text").attr("x", 3).attr("y", 9).attr("font-size", 6).attr("font-family", "JetBrains Mono, monospace").attr("fill", b ? "#FAF8F3" : C.muted).text(i + 1);
        if (b && k >= 1.8) cell.append("text").attr("x", BED / 2).attr("y", 21).attr("text-anchor", "middle").attr("font-size", k >= 3 ? 4.6 : 7).attr("font-weight", 700).attr("fill", "#FAF8F3")
          .text(k >= 3 ? b.name.split(" ")[0] : b.name.split(" ").map((w) => w[0]).join(""));
        if (k >= 3 && b) cell.append("text").attr("x", BED / 2).attr("y", 27).attr("text-anchor", "middle").attr("font-size", 3.4).attr("fill", "#FAF8F3").text(b.dx.slice(0, 18));
        if (b) cell.on("click", (ev) => { ev.stopPropagation(); openSelection(b.pid); })
          .on("mouseover", (ev) => tip.showTip(ev, `<strong>${esc(b.name)}, ${b.age}</strong><div class="tip-meta">${esc(u.name)} · bed ${b.bed} · since ${esc(dshort(b.since))} ${hhmm(b.since)}</div>${esc(b.dx)}<br>Latest NEWS: <b>${b.news ?? "—"}</b>${b.discharge_due ? "<br>Discharge due within 6 h" : ""}`))
          .on("mousemove", tip.moveTip).on("mouseout", tip.hideTip);
      }
      const yEnd = staffBadges(g, (dutyBy.get(u.id) || []).slice(), 0, hBeds + 6, w - 20);
      frame.attr("height", Math.max(hBeds + 58, yEnd + 30 - 4));
    });
    // ward-wide doctors (night residents, on-call) and theatre staff
    const extra = (s.duty || []).filter((d) => d.unit === "WARDS" || d.unit === "OR");
    if (extra.length) {
      const g = root.append("g").attr("transform", "translate(858,230)");
      g.append("rect").attr("x", -8).attr("y", -30).attr("width", 140).attr("height", 150).attr("rx", 8).attr("fill", C.surface).attr("stroke", C.strong);
      g.append("text").attr("y", -14).attr("font-family", "Newsreader, Georgia, serif").attr("font-size", 12.5).attr("font-weight", 600).attr("fill", C.ink).text("Theatres & cover");
      staffBadges(g, extra.slice(), 4, 2, 120);
    }
    // ED
    const ed = root.append("g").attr("transform", `translate(${LAYOUT.ED[0]},${LAYOUT.ED[1]})`);
    ed.append("rect").attr("x", -8).attr("y", -30).attr("width", 360).attr("height", 760).attr("rx", 8).attr("fill", C.surface).attr("stroke", C.strong);
    ed.append("text").attr("y", -14).attr("font-family", "Newsreader, Georgia, serif").attr("font-size", 14).attr("font-weight", 600).attr("fill", C.ink).text("Emergency Department");
    const zones = [
      ["waiting triage", "Arrived, waiting for triage", 0],
      ["waiting doctor", "Triaged, waiting for a doctor", 110],
      ["being seen / tests", "Being seen / waiting for results", 260],
      ["boarding (waiting for bed)", "Admitted, waiting for a ward bed", 420],
    ];
    zones.forEach(([key, label, zy]) => {
      const pts = s.ed.filter((p) => p.state === key).sort((a, b) => a.esi - b.esi || a.arrive - b.arrive);
      ed.append("rect").attr("x", 0).attr("y", zy).attr("width", 344).attr("height", key === "boarding (waiting for bed)" ? 120 : key === "being seen / tests" ? 150 : 100).attr("rx", 6).attr("fill", C.alt);
      ed.append("text").attr("x", 8).attr("y", zy + 14).attr("font-size", 10.5).attr("font-weight", 600).attr("fill", C.ink2).text(`${label} · ${pts.length}`);
      pts.forEach((p, i) => {
        const px = 16 + (i % 14) * 23, py = zy + 32 + Math.floor(i / 14) * 23;
        const wait = state.t - p.arrive;
        const dot = ed.append("g").attr("transform", `translate(${px},${py})`).style("cursor", "pointer")
          .on("click", (ev) => { ev.stopPropagation(); openSelection(p.pid); })
          .on("mouseover", (ev) => tip.showTip(ev, `<strong>${esc(p.name)}, ${p.age}</strong><div class="tip-meta">ESI ${p.esi ?? "—"} · in ED ${mins(wait)}</div>${esc(p.complaint)} · ${esc(p.state)}`)).on("mousemove", tip.moveTip).on("mouseout", tip.hideTip);
        dot.append("circle").attr("r", 9).attr("fill", ESI[p.esi] || C.strong).attr("stroke", state.sel === p.pid ? C.ink : wait > 240 ? C.ink : "none").attr("stroke-width", state.sel === p.pid ? 3 : 1.2).attr("stroke-dasharray", wait > 240 && state.sel !== p.pid ? "2,1.5" : null);
        dot.append("text").attr("text-anchor", "middle").attr("y", 3).attr("font-size", 7).attr("font-weight", 700).attr("fill", p.esi <= 2 ? "#FAF8F3" : C.ink).attr("pointer-events", "none").text(k >= 1.8 ? p.name.split(" ").map((w) => w[0]).join("") : p.esi);
      });
    });
    ed.append("text").attr("x", 8).attr("y", 556).attr("font-size", 9).attr("fill", C.muted).text("Dashed ring: in the ED for over 4 hours. Dot number: triage level (zoom in for initials).");
    staffBadges(ed, (dutyBy.get("ED") || []).slice(), 8, 578, 330);
    const legend = root.append("g").attr("transform", "translate(400,782)");
    [1, 2, 3, 4, 5].forEach((e, i) => {
      legend.append("circle").attr("cx", i * 70 + 8).attr("cy", 0).attr("r", 7).attr("fill", ESI[e]);
      legend.append("text").attr("x", i * 70 + 20).attr("y", 4).attr("font-size", 10).attr("fill", C.ink2).text(`ESI ${e}`);
    });
    legend.append("circle").attr("cx", 380).attr("cy", 0).attr("r", 8).attr("fill", C.ink); legend.append("text").attr("x", 392).attr("y", 4).attr("font-size", 10).attr("fill", C.ink2).text("doctor");
    legend.append("circle").attr("cx", 450).attr("cy", 0).attr("r", 8).attr("fill", C.surface).attr("stroke", C.ink); legend.append("text").attr("x", 462).attr("y", 4).attr("font-size", 10).attr("fill", C.ink2).text("nurse (dashed: agency)");
  }

  /* ------------------------------------------------------------------ inspector */
  async function openSelection(id) {
    state.sel = id;
    syncURL();
    drawMap();
    const side = document.getElementById("hc-side");
    side.innerHTML = `<div class="dt-subh">Loading…</div>`;
    try {
      if (id.startsWith("P")) renderPatient(await api(`patient/${id}`));
      else renderStaff(await api(`staff/${id}`));
    } catch (e) {
      side.innerHTML = `<div class="dt-subh">Not found</div><p class="da-note">${esc(e.message)}</p>`;
    }
  }
  const staffLink = (b) => (b ? `<a href="#" class="hc-link" data-open="${b.sid}">${esc(b.name)}</a> <span class="dt-tnote">${esc(b.title)}</span>` : "");
  function wireLinks(root) {
    root.querySelectorAll("[data-open]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); openSelection(a.dataset.open); }));
    root.querySelectorAll("[data-jump]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); setTime(+a.dataset.jump); }));
  }

  function renderPatient(p) {
    const side = document.getElementById("hc-side");
    const icon = { arrive: "🚪", triage: "🏷", seen: "🩺", order: "🧪", result: "📄", decision: "⚖", admit: "🛏", transfer: "↪", surgery: "🔪", round: "👥", rrt: "🚨", plan: "📝", discharge: "🏠", depart: "🏠", lwbs: "🚶", cancel: "✖" };
    const evs = p.events.filter((e) => e.t >= -7 * DAY);
    side.innerHTML = `
      <div class="dt-subh">Patient record · synthetic</div>
      <h3 class="hc-h">${esc(p.name)}</h3>
      <div class="hc-sub">${p.age} y · ${p.sex === "M" ? "male" : "female"} · MRN ${esc(p.mrn)} · ${esc(p.route === "ED" ? "Emergency" : "Planned admission")}</div>
      <div class="hc-facts">
        <div><span>Presenting</span>${esc(p.complaint)}</div>
        <div><span>Triage</span>${p.esi ? `ESI ${p.esi}` : "planned"}${p.triage_nurse ? ` · ${staffLink(p.triage_nurse)}` : ""}</div>
        <div><span>Working diagnosis</span>${esc(p.dx)}</div>
        <div><span>Outcome</span>${esc(p.disposition || "In hospital at end of month")}</div>
        ${p.boarding_min != null ? `<div><span>Waited for a bed</span>${mins(p.boarding_min)}</div>` : ""}
        ${p.surgeon ? `<div><span>Surgeon</span>${staffLink(p.surgeon)}</div><div><span>Anaesthetist</span>${staffLink(p.anaesthetist)}</div>` : ""}
      </div>
      <div class="dt-subh">Vital signs and early-warning score</div>
      <div id="hc-vitals"></div>
      <div class="dt-subh">Timeline (click a time to move the clock)</div>
      <ol class="hc-timeline">${evs.map((e) => `<li class="hc-ev hc-ev-${e.kind}"><a href="#" data-jump="${e.t}" class="hc-t">${esc(e.clock.dow)} ${esc(e.clock.hhmm)}</a><span class="hc-i">${icon[e.kind] || "•"}</span><span>${esc(e.text)}${e.by ? ` · ${staffLink(e.by)}` : ""}</span></li>`).join("")}</ol>
      ${p.meds.length ? `<div class="dt-subh">Medicines given (${p.meds.length})</div><table class="da-table dt-table hc-mini"><tbody>${p.meds.slice(0, 40).map((m) => `<tr><td class="mono-cell">${esc(m.clock.dow)} ${esc(m.clock.hhmm)}</td><td>${esc(m.drugs)}</td><td>${staffLink(m.by)}</td><td class="mono-cell ${m.delay > 60 ? "hc-worse" : ""}">${m.delay > 60 ? `+${m.delay} min late` : "on time"}</td></tr>`).join("")}</tbody></table>` : ""}
      ${p.nurses.length ? `<div class="dt-subh">Nurses by shift</div><div class="hc-chips">${[...new Map(p.nurses.map((n) => [n.nurse.sid, n.nurse])).values()].map((n) => `<a href="#" class="hc-chip" data-open="${n.sid}">${esc(n.name)}</a>`).join("")}</div>` : ""}`;
    wireLinks(side);
    renderVitals(p);
  }

  function renderVitals(p) {
    const host = d3.select("#hc-vitals");
    if (!p.vitals.length) { host.append("p").attr("class", "da-note").text("No ward observations (ED-only visit)."); return; }
    const v = p.vitals.slice(0, 400);
    const width = 420, rowH = 46, m = { left: 44, right: 8, top: 4 };
    const rows = [["news", "NEWS", [0, 12], 5], ["hr", "Heart rate", [40, 160], 110], ["spo2", "SpO₂ %", [80, 100], null], ["sbp", "Systolic BP", [70, 180], null]];
    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${rows.length * rowH + 20}`).attr("role", "img").attr("aria-label", "Vital-signs trend");
    const x = d3.scaleLinear().domain(d3.extent(v, (d) => d.t)).range([m.left, width - m.right]);
    rows.forEach(([k, lab, dom, thr], i) => {
      const y = d3.scaleLinear().domain(dom).range([i * rowH + rowH - 6, i * rowH + 6]);
      svg.append("text").attr("x", 0).attr("y", i * rowH + rowH / 2 + 3).attr("font-size", 9.5).attr("fill", C.ink2).text(lab);
      if (thr != null) svg.append("line").attr("x1", m.left).attr("x2", width - m.right).attr("y1", y(thr)).attr("y2", y(thr)).attr("stroke", C.alert).attr("stroke-dasharray", "3,3");
      svg.append("path").datum(v).attr("fill", "none").attr("stroke", k === "news" ? C.alert : C.teal).attr("stroke-width", 1.5).attr("d", d3.line().x((d) => x(d.t)).y((d) => y(Math.max(dom[0], Math.min(dom[1], d[k])))));
      const lastV = v[v.length - 1][k];
      svg.append("text").attr("x", width - m.right).attr("y", i * rowH + 12).attr("text-anchor", "end").attr("font-size", 9.5).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.ink).text(lastV);
    });
    const cx = svg.append("line").attr("y1", 0).attr("y2", rows.length * rowH).attr("stroke", C.ink).attr("stroke-width", 1);
    if (state.t >= v[0].t && state.t <= v[v.length - 1].t) cx.attr("x1", x(state.t)).attr("x2", x(state.t)); else cx.remove();
    svg.append("text").attr("x", m.left).attr("y", rows.length * rowH + 14).attr("font-size", 9).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.muted).text(`${dshort(v[0].t)} ${hhmm(v[0].t)}`);
    svg.append("text").attr("x", width - m.right).attr("y", rows.length * rowH + 14).attr("text-anchor", "end").attr("font-size", 9).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.muted).text(`${dshort(v[v.length - 1].t)} ${hhmm(v[v.length - 1].t)}`);
  }

  function renderStaff(d) {
    const side = document.getElementById("hc-side");
    const st = d.staff, mt = d.metrics || {};
    const isN = st.role === "nurse";
    const facts = isN
      ? [["Shifts", mt.shifts], ["Hours / week", mt.hours_per_week], ["Night shifts", mt.nights], ["Patients per shift", `${mt.avg_patients ?? "—"} avg · ${mt.max_patients ?? "—"} max`], ["Tasks", mt.tasks], ["Over 1 h late", `${mt.late_pct ?? "—"}%`]]
      : [["Shifts", mt.shifts], ["Hours / week", mt.hours_per_week], ["Night shifts", mt.nights], ["ED patients seen", mt.patients_seen], ["Decisions", mt.decisions], ["Admissions clerked", mt.admissions_clerked], ["Ward-round reviews", mt.rounds], ["Rapid-response calls", mt.rrt_calls], ["Median wait before I saw them", mins(mt.median_wait_to_me)]];
    side.innerHTML = `
      <div class="dt-subh">Staff profile · synthetic</div>
      <h3 class="hc-h">${esc(st.name)}</h3>
      <div class="hc-sub">${esc(st.title)} · ${esc(st.unit)}${st.agency ? " · agency" : ""}</div>
      <div class="hc-facts">${facts.filter(([, v]) => v != null).map(([k, v]) => `<div><span>${esc(k)}</span>${esc(v)}</div>`).join("")}</div>
      <div class="dt-subh">Roster for the month ${isN ? "(number = patients that shift)" : ""}</div>
      <div id="hc-roster"></div>
      ${isN && d.task_delays.length ? `<div class="dt-subh">How late were my tasks? (minutes after due)</div><div id="hc-delays"></div>` : ""}
      <div class="dt-subh">Patients I touched (${d.patients_total})</div>
      <div class="hc-pts">${d.patients.slice(0, 60).map((p) => `<a href="#" data-open="${p.pid}" class="hc-chip" title="${esc(p.kinds.join(", "))}">${esc(p.name)} <span>${esc(p.complaint)} · ${p.touches}</span></a>`).join("")}</div>`;
    wireLinks(side);
    // roster strip
    const host = d3.select("#hc-roster");
    const width = 420, cell = 14, m = { left: 26, top: 14 };
    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${m.top + 3 * (cell + 2) + 16}`).attr("role", "img").attr("aria-label", "Shifts worked over the month");
    ["E", "L", "N"].forEach((c, i) => svg.append("text").attr("x", 0).attr("y", m.top + i * (cell + 2) + 10).attr("font-size", 9).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.muted).text({ E: "early", L: "late", N: "night" }[c].slice(0, 5)));
    for (let dd = 0; dd < 28; dd++) {
      svg.append("text").attr("x", m.left + dd * cell + cell / 2).attr("y", 9).attr("text-anchor", "middle").attr("font-size", 7).attr("font-family", "JetBrains Mono, monospace").attr("fill", dd % 7 >= 5 ? C.alert : C.muted).text(WD[dd % 7][0]);
      for (let i = 0; i < 3; i++) svg.append("rect").attr("x", m.left + dd * cell + 1).attr("y", m.top + i * (cell + 2)).attr("width", cell - 2).attr("height", cell).attr("rx", 2).attr("fill", C.alt);
    }
    d.shifts.forEach((sh) => {
      const dd = Math.floor(sh.from / DAY), mm = sh.from - dd * DAY;
      const row = sh.code === "N" || mm >= 20 * 60 ? 2 : mm >= 15 * 60 ? 1 : 0;
      if (dd < 0 || dd >= 28) return;
      const g = svg.append("g").style("cursor", "pointer").on("click", () => setTime(sh.from + 60))
        .on("mouseover", (ev) => tip.showTip(ev, `<strong>${esc(dshort(sh.from))} ${hhmm(sh.from)}–${hhmm(sh.to)}</strong><div class="tip-meta">${esc(sh.unit)}</div>${sh.patients != null ? `${sh.patients} patients` : ""}<div style="opacity:.7">click to jump the clock</div>`)).on("mousemove", tip.moveTip).on("mouseout", tip.hideTip);
      const heavy = sh.patients != null && sh.patients > 6;
      g.append("rect").attr("x", m.left + dd * cell + 1).attr("y", m.top + row * (cell + 2)).attr("width", cell - 2).attr("height", cell).attr("rx", 2).attr("fill", heavy ? C.alert : C.teal);
      if (sh.patients != null) g.append("text").attr("x", m.left + dd * cell + cell / 2).attr("y", m.top + row * (cell + 2) + 10).attr("text-anchor", "middle").attr("font-size", 7.5).attr("fill", "#FAF8F3").attr("pointer-events", "none").text(sh.patients);
    });
    const nowD = Math.floor(state.t / DAY);
    svg.append("rect").attr("x", m.left + nowD * cell).attr("y", m.top - 2).attr("width", cell).attr("height", 3 * (cell + 2) + 2).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 1.2);
    // delays histogram
    if (isN && d.task_delays.length) {
      const bins = d3.bin().domain([0, 180]).thresholds(d3.range(0, 181, 15))(d.task_delays.map((x) => Math.min(x, 179)));
      const w2 = 420, h2 = 90, mm2 = { left: 30, bottom: 16, top: 6 };
      const s2 = d3.select("#hc-delays").append("svg").attr("viewBox", `0 0 ${w2} ${h2}`).attr("role", "img").attr("aria-label", "Distribution of task delays");
      const x = d3.scaleLinear().domain([0, 180]).range([mm2.left, w2 - 6]);
      const y = d3.scaleLinear().domain([0, d3.max(bins, (b) => b.length)]).range([h2 - mm2.bottom, mm2.top]);
      bins.forEach((b) => s2.append("rect").attr("x", x(b.x0) + 1).attr("width", Math.max(0, x(b.x1) - x(b.x0) - 2)).attr("y", y(b.length)).attr("height", y(0) - y(b.length)).attr("rx", 2).attr("fill", b.x0 >= 60 ? C.alert : C.teal));
      [0, 60, 120, 180].forEach((t) => s2.append("text").attr("x", x(t)).attr("y", h2 - 3).attr("text-anchor", "middle").attr("font-size", 8.5).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.muted).text(t === 180 ? "180+" : t));
    }
  }

  /* ------------------------------------------------------------------ workload board */
  function renderBoard() {
    if (!state.board) return;
    document.querySelectorAll("[data-tab]").forEach((b) => b.classList.toggle("active", b.dataset.tab === state.boardTab));
    const nurse = state.boardTab === "nurse";
    const cols = nurse
      ? [["name", "Name"], ["title", "Role"], ["unit", "Unit"], ["shifts", "Shifts"], ["hours_per_week", "h / week"], ["nights", "Nights"], ["avg_patients", "Avg patients"], ["max_patients", "Max"], ["tasks", "Tasks"], ["late_pct", "% > 1 h late"], ["median_delay", "Median delay"]]
      : [["name", "Name"], ["title", "Role"], ["unit", "Unit"], ["shifts", "Shifts"], ["hours_per_week", "h / week"], ["nights", "Nights"], ["patients_seen", "ED seen"], ["decisions", "Decisions"], ["admissions_clerked", "Admissions"], ["rounds", "Round reviews"], ["rrt_calls", "RRT calls"], ["median_wait_to_me", "Median wait to me"]];
    const rows = state.board.filter((r) => r.role === state.boardTab).sort((a, b) => {
      const k = state.boardSort, x = a[k], y = b[k];
      if (typeof x === "string") return x.localeCompare(y);
      return (y ?? -1) - (x ?? -1);
    });
    const flag = (r) => {
      const f = [];
      if (r.hours_per_week > 48) f.push("over 48 h/wk");
      if (r.nights >= 7) f.push(`${r.nights} nights`);
      if (nurse && r.unit !== "ED" && r.avg_patients > 6) f.push("heavy load");
      if (nurse && r.late_pct > 20) f.push("tasks late");
      if (r.agency) f.push("agency");
      return f;
    };
    const fmt = (k, v) => (v == null ? "—" : k === "median_wait_to_me" || k === "median_delay" ? mins(v) : k === "late_pct" ? `${v}%` : v);
    document.getElementById("hc-board").innerHTML = `<thead><tr>${cols.map(([k, l]) => `<th data-sort="${k}" class="${state.boardSort === k ? "hc-sorted" : ""}">${esc(l)}</th>`).join("")}<th>Flags</th></tr></thead>
      <tbody>${rows.map((r) => `<tr class="${state.sel === r.sid ? "hc-selrow" : ""}">${cols.map(([k]) => k === "name" ? `<td><a href="#" data-open="${r.sid}" class="hc-link">${esc(r.name)}</a></td>` : `<td class="${["name", "title", "unit"].includes(k) ? "" : "mono-cell"} ${k === "late_pct" && r[k] > 20 ? "hc-worse" : ""}">${esc(fmt(k, r[k]))}</td>`).join("")}<td>${flag(r).map((f) => `<span class="pill pill-terracotta">${esc(f)}</span>`).join(" ")}</td></tr>`).join("")}</tbody>`;
    const tbl = document.getElementById("hc-board");
    tbl.querySelectorAll("[data-sort]").forEach((th) => th.addEventListener("click", () => { state.boardSort = th.dataset.sort; renderBoard(); }));
    wireLinks(tbl);
  }

  async function boot() {
    try {
      layout();
      await loadScenario();
    } catch (err) {
      showError("Could not load the hospital simulation: " + err.message);
      document.getElementById("footer-status").textContent = "load error";
    }
  }
  boot();
})();
