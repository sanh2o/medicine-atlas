/* Sub-Dashboard 13: Hospital Simulator (/hospital-sim).
 * Model data: /api/hospital-sim (medicineatlas/hospitalsim.py; simulate() there is the unit-tested reference — keep in sync).
 * URL state: ?t=&e=&p=&a=&w= (0–100 each) or ?m=<master 0–100>
 * Cost categories: 4 validated hues (green/ochre/blue/pink); pink↔green at the CVD floor → admin segments also hatched and
 * every segment directly labelled. Seniority grid and flow boxes use one-hue ramps. */
(function () {
  "use strict";

  const C = { ink: "#1F272D", ink2: "#4C5760", muted: "#6C767E", border: "#D3CEC2", strong: "#B8B2A4", surface: "#F2EFE8", alt: "#EBE7DE", teal: "#1A6B6D" };
  const CAT = {
    staff: { label: "Clinical staff time", colour: "#22916C" },
    supplies: { label: "Supplies & devices", colour: "#B8661F" },
    facility: { label: "Facility, equipment & room", colour: "#4A62B0" },
    admin: { label: "Admin, billing & overhead", colour: "#D0679A", hatch: true },
  };
  const RAMP = ["#ECE8DF", "#CFE3DF", "#97C6BE", "#4E9D93", "#1A6B6D", "#0F4B4C"];
  const tip = window.AtlasCharts;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  const usd = (v) => (v >= 10000 ? `$${Math.round(v / 1000)}k` : v >= 1000 ? `$${(v / 1000).toFixed(1)}k` : `$${Math.round(v)}`);
  const usdFull = (v) => `$${Math.round(v).toLocaleString("en-US")}`;
  const KEYS = ["t", "e", "p", "a", "w"];

  const params = new URLSearchParams(window.location.search);
  const state = { data: null, v: { t: 0, e: 0, p: 0, a: 0, w: 0 }, master: 0, linked: true, timer: null };
  if (KEYS.some((k) => params.has(k))) {
    KEYS.forEach((k) => (state.v[k] = Math.max(0, Math.min(1, (+params.get(k) || 0) / 100))));
    state.linked = false;
  } else if (params.has("m")) {
    state.master = Math.max(0, Math.min(1, +params.get("m") / 100));
    KEYS.forEach((k) => (state.v[k] = state.master));
  }

  function syncURL() {
    const p = new URLSearchParams();
    if (state.linked) { if (state.master) p.set("m", Math.round(state.master * 100)); }
    else KEYS.forEach((k) => p.set(k, Math.round(state.v[k] * 100)));
    history.replaceState(null, "", `${window.location.pathname}${p.toString() ? "?" + p : ""}`);
  }
  function showError(msg) { const el = document.getElementById("global-alert"); el.textContent = msg; el.hidden = !msg; }

  /* ------------------------------------------------------------------ the model (mirror of hospitalsim.simulate) */
  const lerp = (a, b, x) => a + (b - a) * x;
  const logerp = (a, b, x) => (a > 0 && b > 0 ? Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * x) : lerp(a, b, x));
  const bilog = (tab, q, w) => { const [a, b, c, d] = tab.map(Math.log); return Math.exp(a * (1 - q) * (1 - w) + b * q * (1 - w) + c * (1 - q) * w + d * q * w); };

  function simulate(v) {
    const D = state.data;
    const { t, e, p, a, w } = v;
    const wage = Object.fromEntries(D.roles.map((r) => [r.id, logerp(r.india, r.us, w)]));
    const casesDay = lerp(D.cases_per_or_day[0], D.cases_per_or_day[1], p);
    const orCapCase = bilog(D.or_capital_per_year, e, w) / (casesDay * D.or_days_per_year);
    const hotelDay = bilog(D.hotel_per_day, a, w), bedDay = bilog(D.bed_capital_per_day, e, w);
    const deviceIndex = 1 + D.device_price_us_premium * w;
    const minutesByRole = Object.fromEntries(D.roles.map((r) => [r.id, 0]));
    const costByRole = Object.fromEntries(D.roles.map((r) => [r.id, 0]));
    const stages = D.stages.map((s) => {
      const mins = {};
      Object.entries(s.min).forEach(([rid, [lo, hi]]) => (mins[rid] = lerp(lo, hi, rid === "admin" ? a : t)));
      let staff = 0;
      Object.entries(mins).forEach(([rid, m]) => { const c = (m / 60) * wage[rid]; staff += c; minutesByRole[rid] += m; costByRole[rid] += c; });
      const admin = ((mins.admin || 0) / 60) * wage.admin;
      const supplies = logerp(s.cons[0], s.cons[1], e) * deviceIndex;
      const days = lerp(s.days[0], s.days[1], t);
      const ward = s.inpatient && !s.or;
      const capital = (s.or ? orCapCase : 0) + (ward ? bedDay * days : 0);
      const hotel = ward ? hotelDay * days : 0;
      const direct = staff + supplies + capital + hotel;
      const kk = lerp(D.overhead_share[0], D.overhead_share[1], a);
      const overhead = (direct * kk) / (1 - kk); // hospital administration as share kk of full cost
      return { id: s.id, label: s.label, mins, staff: staff - admin, admin: admin + overhead, supplies, facility: capital + hotel, days, cost: direct + overhead, def: s };
    });
    const cost = stages.reduce((x, s) => x + s.cost, 0);
    const price = cost * lerp(D.markup[0], D.markup[1], w);
    const vol = lerp(D.surgeon_cases_per_year[0], D.surgeon_cases_per_year[1], p);
    const O = D.outcome;
    const mort = O.base * Math.pow(vol / 150, O.volume_exponent) * Math.pow(O.nurse_odds, 2 - t - 1) * (1 - O.senior * t) * (1 - O.equipment * e);
    const senior = D.roles.filter((r) => r.senior).reduce((x, r) => x + minutesByRole[r.id], 0);
    const total = Object.values(minutesByRole).reduce((x, m) => x + m, 0);
    const sum = (k) => stages.reduce((x, s) => x + s[k], 0);
    return { stages, cost, price, mort, vol, casesDay, senior, total, minutesByRole, costByRole, wage,
      experience: 40 + 35 * t + 25 * a, inpatientDays: stages.filter((s) => s.id === "icu" || s.id === "ward").reduce((x, s) => x + s.days, 0),
      parts: { staff: sum("staff"), supplies: sum("supplies"), facility: sum("facility"), admin: sum("admin") }, icuRatio: 2 - t };
  }

  // Shapley decomposition of log(cost) from the frugal-India corner to the current setting
  function shapley(v) {
    const base = Object.fromEntries(KEYS.map((k) => [k, 0]));
    const cache = {};
    const f = (mask) => {
      if (cache[mask] != null) return cache[mask];
      const vv = { ...base };
      KEYS.forEach((k, i) => { if (mask & (1 << i)) vv[k] = v[k]; });
      return (cache[mask] = Math.log(simulate(vv).cost));
    };
    const n = KEYS.length, fact = [1, 1, 2, 6, 24, 120];
    return KEYS.map((k, i) => {
      let phi = 0;
      for (let mask = 0; mask < 1 << n; mask++) {
        if (mask & (1 << i)) continue;
        const sz = [...Array(n).keys()].filter((j) => mask & (1 << j)).length;
        phi += (fact[sz] * fact[n - sz - 1] / fact[n]) * (f(mask | (1 << i)) - f(mask));
      }
      return { k, factor: Math.exp(phi) };
    });
  }

  /* ------------------------------------------------------------------ layout */
  function render() {
    const D = state.data;
    const el = document.getElementById("view-hs");
    el.innerHTML = `
      <div class="story-lead">
        <div>
          <div class="story-kicker">Sub-Dashboard 13 · one elective coronary bypass (CABG) · illustrative model</div>
          <h2>The same operation can cost about $2,000 or about $90,000. Most of the gap is not the surgery.</h2>
          <p>On the left is the <strong>frugal high-volume</strong> model that made Narayana Health famous: assembly-line operating rooms, the senior surgeon for the critical hour, protocols, one fixed package price. On the right is the <strong>premium academic</strong> model of a large Houston centre, where every touch comes from a top practitioner: senior consultants throughout, one-to-one ICU nursing, premium devices, private rooms, and an insurance and billing machine. Slide between them, or pull the five parameters apart to see which one drives the cost and which one drives outcomes.</p>
        </div>
        <div class="story-callout" id="hs-callout"></div>
      </div>

      <div class="card hs-controls">
        <div class="hs-master">
          <div class="hs-master-ends"><span>◀ Frugal high-volume<br><small>Narayana-style · Bengaluru</small></span><span>Premium academic ▶<br><small>top model at every touch · Houston</small></span></div>
          <input type="range" min="0" max="100" step="1" value="${Math.round(state.master * 100)}" id="hs-master" aria-label="Frugal to premium">
          <div class="hs-presets">${D.presets.map((p) => `<button class="lens-btn" data-preset="${p.id}">${esc(p.label)}</button>`).join("")}
            <label class="hs-link"><input type="checkbox" id="hs-linked" ${state.linked ? "checked" : ""}> master slider moves all five</label></div>
        </div>
        <div class="hs-params">${D.params.map((p) => `
          <label class="hs-param"><span><b>${esc(p.label)}</b> <em id="hs-pv-${p.id}">${Math.round(state.v[p.id] * 100)}</em></span>
            <input type="range" min="0" max="100" step="1" value="${Math.round(state.v[p.id] * 100)}" data-param="${p.id}" aria-label="${esc(p.label)}">
            <small><i>0:</i> ${esc(p.lo)}<br><i>100:</i> ${esc(p.hi)}</small></label>`).join("")}</div>
      </div>

      <div class="kpi-strip hs-kpis" id="hs-kpis"></div>

      <div class="card">
        <div class="card-head">
          <div><h3>The patient's journey</h3><p class="card-sub">Eight steps from referral to rehab. Box height = cost of that step for this patient. Moving dots are patients flowing through the hospital: more dots means more patients a day per operating room, and dots linger where the stay is long (ICU and ward). Hover a box for the step's breakdown.</p></div>
          <span class="viz-tag" id="hs-flow-tag"></span>
        </div>
        <div class="dt-legend" id="hs-cat-legend"></div>
        <div class="viz-box" id="hs-flow" style="min-height:360px"></div>
      </div>

      <div class="grid-asymmetric">
        <div class="card">
          <div class="card-head"><div><h3>Who touches the patient, and for how long</h3><p class="card-sub">Minutes of each kind of staff time at each step. Senior doctors are in bold. Right-hand columns give the total minutes and their cost at the chosen wage level.</p></div></div>
          <div class="viz-box" id="hs-touch" style="min-height:360px"></div>
        </div>
        <div class="card">
          <div class="card-head"><div><h3>Why it costs what it costs</h3><p class="card-sub">How each parameter multiplies the cost from the frugal-India corner to the current setting (Shapley split, so the factors multiply to the total).</p></div></div>
          <div class="viz-box" id="hs-shapley" style="min-height:250px"></div>
          <div class="dt-subh" style="margin-top:8px">Where each dollar goes</div>
          <div class="viz-box" id="hs-stack" style="min-height:90px"></div>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-head"><div><h3>Price ladder against real-world anchors</h3><p class="card-sub">Price per bypass on a log scale: the five presets, your setting (◆) and published figures (□).</p></div></div>
          <div class="viz-box" id="hs-ladder" style="min-height:300px"></div>
        </div>
        <div class="card">
          <div class="card-head"><div><h3>What changes for the patient</h3><p class="card-sub">Modelled operative mortality across the slider, with an uncertainty band (illustrative). Volume and ICU nurse staffing move it; amenities and billing do not.</p></div></div>
          <div class="viz-box" id="hs-outcome" style="min-height:300px"></div>
        </div>
      </div>

      <div class="card">
        <div class="card-head"><div><h3>Anchors, assumptions and caveats</h3></div></div>
        <table class="da-table dt-table hs-anchors"><thead><tr><th>Anchor</th><th>Value</th><th>Basis</th></tr></thead><tbody>
          ${D.anchors.map((x) => `<tr><td>${esc(x.label)}</td><td class="mono-cell">${esc(x.value)}</td><td><span class="pill ${x.basis === "sourced" ? "pill-teal" : "pill-ochre"}">${esc(x.basis)}</span> <a href="${esc(x.src)}" target="_blank" rel="noopener">source ↗</a></td></tr>`).join("")}
        </tbody></table>
        <ul class="pl-caveats" style="margin-top:12px">
          <li>The two ends are <b>archetypes</b> built from public descriptions; they are not Narayana Health's or any Houston hospital's internal costs.</li>
          <li>Staff costs are loaded hourly costs (pay + benefits + overhead) estimated for India and the US; every minute value, supply cost, capital cost and markup is an editorial assumption in <code>medicineatlas/hospitalsim.py</code>, and the model is calibrated so the corners land near the anchors.</li>
          <li>Mortality model: STS national isolated-CABG mortality (≈2.1%) adjusted for surgeon volume (modest volume–outcome effect), ICU patients per nurse (+7% odds per extra patient, Aiken 2002), senior oversight and devices. Case mix is assumed equal; in reality frugal centres often operate on younger patients with different risk.</li>
          <li>Admin includes patient-level paperwork plus hospital overhead (management, IT, compliance, billing systems) rising from 8% to 25% of cost with the admin parameter; US hospitals spend about 25% on administration, against about 12% in Canada and Scotland (Himmelstein et al. 2014).</li>
          <li>US prices depend heavily on the payer (Medicare ≈ cost; commercial insurers ≈ 2×). Physician professional fees are folded into staff time here.</li>
          <li>Rupee figures use ₹${D.inr_per_usd} per US$ (approximate).</li>
        </ul>
      </div>`;

    el.querySelector("#hs-master").addEventListener("input", (ev) => {
      state.master = +ev.target.value / 100;
      if (state.linked) KEYS.forEach((k) => (state.v[k] = state.master));
      update();
    });
    el.querySelector("#hs-linked").addEventListener("change", (ev) => {
      state.linked = ev.target.checked;
      if (state.linked) KEYS.forEach((k) => (state.v[k] = state.master));
      update();
    });
    el.querySelectorAll("[data-param]").forEach((inp) => inp.addEventListener("input", () => {
      state.v[inp.dataset.param] = +inp.value / 100;
      state.linked = false;
      document.getElementById("hs-linked").checked = false;
      update();
    }));
    el.querySelectorAll("[data-preset]").forEach((b) => b.addEventListener("click", () => {
      const p = D.presets.find((x) => x.id === b.dataset.preset);
      KEYS.forEach((k) => (state.v[k] = p.v[k]));
      const uniform = KEYS.every((k) => p.v[k] === p.v.t);
      state.linked = uniform;
      if (uniform) state.master = p.v.t;
      document.getElementById("hs-linked").checked = uniform;
      document.getElementById("hs-master").value = Math.round(state.master * 100);
      update();
    }));
    renderCatLegend();
    update();
  }

  function update() {
    KEYS.forEach((k) => {
      const inp = document.querySelector(`[data-param="${k}"]`);
      if (inp) inp.value = Math.round(state.v[k] * 100);
      const lab = document.getElementById(`hs-pv-${k}`);
      if (lab) lab.textContent = Math.round(state.v[k] * 100);
    });
    syncURL();
    const R = simulate(state.v);
    const F = simulate({ t: 0, e: 0, p: 0, a: 0, w: 0 });
    renderStats(R);
    renderCallout(R, F);
    renderKPIs(R);
    renderFlow(R);
    renderTouch(R);
    renderShapley(R, F);
    renderStack(R);
    renderLadder(R);
    renderOutcome(R);
    document.getElementById("footer-status").textContent = `cost ${usdFull(R.cost)} · price ${usdFull(R.price)} · model in medicineatlas/hospitalsim.py`;
  }

  function renderStats(R) {
    const D = state.data;
    document.getElementById("hs-stats").innerHTML = [
      ["Price per bypass", usdFull(R.price)],
      ["In rupees", `₹${(R.price * D.inr_per_usd / 1e5).toFixed(1)} lakh`],
      ["Patients per OR per day", R.casesDay.toFixed(1)],
      ["Modelled mortality", `${R.mort.toFixed(2)}%`],
    ].map(([k, v]) => `<div class="stat-pill"><span class="stat-label">${esc(k)}</span><span class="stat-val">${v}</span></div>`).join("");
  }

  function renderCallout(R, F) {
    document.getElementById("hs-callout").innerHTML = `<strong>Your setting vs the frugal corner</strong>
      This bypass costs <b>${usdFull(R.cost)}</b> to deliver and is priced at <b>${usdFull(R.price)}</b>: <b>${(R.price / F.price).toFixed(1)}×</b> the frugal price.
      Senior-doctor time is <b>${Math.round(R.senior / 60)} h</b> (frugal: ${Math.round(F.senior / 60)} h). Modelled mortality is <b>${R.mort.toFixed(2)}%</b> vs ${F.mort.toFixed(2)}%.
      For the cost of one patient here, the frugal model treats <b>${(R.price / F.price).toFixed(0)}</b>.`;
  }

  function renderKPIs(R) {
    const D = state.data;
    const k = (l, v, n) => `<div class="kpi-box"><div class="kpi-label">${l}</div><div class="kpi-value">${v}</div><div class="kpi-note">${n}</div></div>`;
    document.getElementById("hs-kpis").innerHTML =
      k("Cost to deliver", usdFull(R.cost), `price ${usdFull(R.price)} · ₹${(R.price * D.inr_per_usd / 1e5).toFixed(1)} lakh`) +
      k("Staff time per patient", `${Math.round(R.total / 60)} h`, `${Math.round(R.senior / 60)} h of it from senior doctors`) +
      k("Inpatient days", R.inpatientDays.toFixed(1), `ICU nurse 1:${R.icuRatio.toFixed(1)}`) +
      k("Throughput", `${R.casesDay.toFixed(1)} / OR / day`, `surgeon ≈${Math.round(R.vol)} cases a year`) +
      k("Patients per US$10M", Math.round(1e7 / R.price).toLocaleString(), "at this price") +
      k("Modelled mortality", `${R.mort.toFixed(2)}%`, `illustrative; range ≈ ${(R.mort * 0.7).toFixed(1)}–${(R.mort * 1.3).toFixed(1)}%`) +
      k("Experience index", Math.round(R.experience), "comfort, time with doctors (editorial 0–100)");
  }

  function renderCatLegend() {
    document.getElementById("hs-cat-legend").innerHTML = Object.entries(CAT).map(([k, c]) => `<span class="dt-lg"><svg width="14" height="12"><rect width="14" height="12" rx="2" fill="${c.colour}"/>${c.hatch ? '<path d="M0,12L12,0M6,12L14,4M-2,6L4,0" stroke="#F2EFE8" stroke-width="1.4"/>' : ""}</svg>${esc(c.label)}</span>`).join("") +
      `<span class="dt-lg"><svg width="12" height="12"><circle cx="6" cy="6" r="4" fill="${C.ink}"/></svg>patients flowing</span>`;
  }

  function hatchDefs(svg, id) {
    const pat = svg.append("defs").append("pattern").attr("id", id).attr("width", 6).attr("height", 6).attr("patternUnits", "userSpaceOnUse").attr("patternTransform", "rotate(45)");
    pat.append("rect").attr("width", 6).attr("height", 6).attr("fill", CAT.admin.colour);
    pat.append("line").attr("x1", 0).attr("y1", 0).attr("x2", 0).attr("y2", 6).attr("stroke", "#F2EFE8").attr("stroke-width", 1.6);
  }

  /* ------------------------------------------------------------------ Flow */
  function renderFlow(R) {
    if (state.timer) { state.timer.stop(); state.timer = null; }
    const host = d3.select("#hs-flow"); host.selectAll("*").remove();
    const width = 1100, height = 380, m = { top: 30, right: 20, bottom: 70, left: 20 };
    const n = R.stages.length, iw = width - m.left - m.right;
    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`).attr("role", "img").attr("aria-label", "Patient journey with cost per step and animated patient flow");
    hatchDefs(svg, "hs-hatch-flow");
    const g = svg.append("g").attr("transform", `translate(${m.left},${m.top})`);
    const step = iw / n, bw = Math.min(112, step - 22), axisY = 150;
    const maxCost = d3.max(R.stages, (s) => s.cost);
    const h = d3.scaleSqrt().domain([0, maxCost]).range([0, 196]);
    const laneY = 262;
    // flow line behind the boxes, and the patient lane under them
    g.append("line").attr("x1", step / 2).attr("x2", iw - step / 2).attr("y1", axisY).attr("y2", axisY).attr("stroke", C.strong).attr("stroke-width", 2).attr("stroke-dasharray", "6,4");
    g.append("rect").attr("x", 4).attr("y", laneY - 9).attr("width", iw - 8).attr("height", 18).attr("rx", 9).attr("fill", C.alt).attr("stroke", C.border);
    g.append("text").attr("x", 10).attr("y", laneY - 13).attr("font-size", 9.5).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.muted).text("patients moving through the hospital →");
    R.stages.forEach((s, i) => {
      const cx = step * i + step / 2, H = Math.max(18, h(s.cost));
      const top = axisY - H / 2;
      const node = g.append("g").on("mouseover", (ev) => {
        const mins = Object.entries(s.mins).filter(([, mm]) => mm > 0.5).sort((a, b) => b[1] - a[1]).map(([rid, mm]) => `${esc(state.data.roles.find((r) => r.id === rid).label)}: ${Math.round(mm)} min`).join("<br>");
        tip.showTip(ev, `<strong>${esc(s.label)}</strong><div class="tip-meta">${usdFull(s.cost)} · ${s.days >= 1 ? s.days.toFixed(1) + " days" : Math.round(s.days * 24) + " h"}</div>
          Staff ${usdFull(s.staff)} · supplies ${usdFull(s.supplies)} · facility ${usdFull(s.facility)} · admin ${usdFull(s.admin)}<br><br>${mins}<br><br><i>${esc(state.v.t < 0.5 ? s.def.frugal : s.def.premium)}</i>`);
      }).on("mousemove", tip.moveTip).on("mouseout", tip.hideTip);
      // stacked box
      let y = top;
      [["staff", s.staff], ["supplies", s.supplies], ["facility", s.facility], ["admin", s.admin]].forEach(([k, v]) => {
        const hh = (v / s.cost) * H;
        if (hh <= 0) return;
        node.append("rect").attr("x", cx - bw / 2).attr("y", y).attr("width", bw).attr("height", hh).attr("fill", k === "admin" ? "url(#hs-hatch-flow)" : CAT[k].colour);
        y += hh;
      });
      node.append("rect").attr("x", cx - bw / 2).attr("y", top).attr("width", bw).attr("height", H).attr("rx", 4).attr("fill", "none").attr("stroke", C.ink2).attr("stroke-width", 1);
      g.append("text").attr("x", cx).attr("y", top - 8).attr("text-anchor", "middle").attr("font-size", 11).attr("font-family", "JetBrains Mono, monospace").attr("font-weight", 600).attr("fill", C.ink).text(usd(s.cost));
      g.append("text").attr("x", cx).attr("y", 296).attr("text-anchor", "middle").attr("font-size", 11.5).attr("font-weight", 600).attr("fill", C.ink).text(s.label.replace(" (6 weeks)", ""));
      const dur = s.days >= 1 ? `${s.days.toFixed(1)} d` : `${Math.round(s.days * 24)} h`;
      const mins = Object.values(s.mins).reduce((x, v) => x + v, 0);
      g.append("text").attr("x", cx).attr("y", 312).attr("text-anchor", "middle").attr("font-size", 10).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.muted).text(`${dur} · ${Math.round(mins)} staff-min`);
      if (s.id === "followup") g.append("text").attr("x", cx).attr("y", 326).attr("text-anchor", "middle").attr("font-size", 9.5).attr("fill", C.muted).text("(outpatient, 6 weeks)");
    });
    // inpatient bracket
    const i0 = R.stages.findIndex((s) => s.id === "surgery"), i1 = R.stages.findIndex((s) => s.id === "ward");
    g.append("path").attr("d", `M${step * i0 + 10},-8 L${step * i0 + 10},-14 L${step * (i1 + 1) - 10},-14 L${step * (i1 + 1) - 10},-8`).attr("fill", "none").attr("stroke", C.muted);
    g.append("text").attr("x", (step * i0 + step * (i1 + 1)) / 2).attr("y", -18).attr("text-anchor", "middle").attr("font-size", 10).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.muted).text(`in hospital ≈ ${(R.stages[i0].days + R.inpatientDays).toFixed(1)} days`);
    // animated patients: spawn rate ∝ cases per OR per day; dwell per step ∝ log(1 + hours)
    const dwell = R.stages.map((s) => 500 + 900 * Math.log1p(s.days * 24) / Math.log1p(42 * 24) * 4);
    const tot = dwell.reduce((x, d) => x + d, 0);
    const cum = dwell.reduce((acc, d) => { acc.push((acc.length ? acc[acc.length - 1] : 0) + d); return acc; }, []);
    const gap = 1800 / R.casesDay;
    const dots = g.append("g");
    const patients = [];
    let last = -Infinity;
    document.getElementById("hs-flow-tag").textContent = `${R.casesDay.toFixed(1)} patients / OR / day`;
    state.timer = d3.timer((el) => {
      if (el - last > gap && patients.length < 80) { patients.push({ t0: el, j: (Math.random() - 0.5) * 10 }); last = el; }
      for (let k = patients.length - 1; k >= 0; k--) if (el - patients[k].t0 > tot) patients.splice(k, 1);
      const sel = dots.selectAll("circle").data(patients);
      sel.exit().remove();
      sel.enter().append("circle").attr("r", 4).attr("fill", C.ink).attr("stroke", C.surface).attr("stroke-width", 1).attr("opacity", 0.85).merge(sel)
        .attr("cx", (pt) => {
          const tt = el - pt.t0; let i = cum.findIndex((c) => tt < c); if (i < 0) i = n - 1;
          const f = (tt - (i ? cum[i - 1] : 0)) / dwell[i];
          return step * i + step / 2 - bw / 2 + 6 + f * (step - 12) - (i === n - 1 ? f * (step - bw) / 2 : 0);
        })
        .attr("cy", (pt) => laneY + pt.j * 0.5);
    });
  }

  /* ------------------------------------------------------------------ Touch grid */
  function renderTouch(R) {
    const D = state.data;
    const host = d3.select("#hs-touch"); host.selectAll("*").remove();
    const roles = D.roles;
    const cellW = 62, cellH = 24, m = { top: 84, right: 140, bottom: 6, left: 236 };
    const width = m.left + R.stages.length * cellW + m.right, height = m.top + roles.length * cellH + m.bottom;
    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`).attr("role", "img").attr("aria-label", "Minutes of each staff role at each step");
    const g = svg.append("g").attr("transform", `translate(${m.left},${m.top})`);
    const col = d3.scaleThreshold().domain([1, 15, 45, 120, 480]).range(RAMP);
    R.stages.forEach((s, j) => g.append("text").attr("transform", `translate(${j * cellW + cellW / 2},-8) rotate(-35)`).attr("font-size", 10).attr("fill", C.ink2).text(s.label.replace(" (6 weeks)", "").replace("Referral & ", "")));
    g.append("text").attr("x", R.stages.length * cellW + 12).attr("y", -10).attr("font-size", 10).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.muted).text("min");
    g.append("text").attr("x", R.stages.length * cellW + 70).attr("y", -10).attr("font-size", 10).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.muted).text("cost");
    roles.forEach((r, i) => {
      const y = i * cellH;
      g.append("text").attr("x", -8).attr("y", y + cellH / 2 + 4).attr("text-anchor", "end").attr("font-size", 11).attr("font-weight", r.senior ? 700 : 400).attr("fill", C.ink).text(r.label);
      R.stages.forEach((s, j) => {
        const mm = s.mins[r.id] || 0;
        g.append("rect").attr("x", j * cellW + 1).attr("y", y + 1).attr("width", cellW - 2).attr("height", cellH - 2).attr("rx", 2).attr("fill", col(mm))
          .on("mouseover", (ev) => tip.showTip(ev, `<strong>${esc(r.label)} · ${esc(s.label)}</strong><div class="tip-meta">${Math.round(mm)} minutes · $${R.wage[r.id].toFixed(0)}/h loaded</div>`)).on("mousemove", tip.moveTip).on("mouseout", tip.hideTip);
        if (mm >= 1) g.append("text").attr("x", j * cellW + cellW / 2).attr("y", y + cellH / 2 + 4).attr("text-anchor", "middle").attr("font-size", 9.5).attr("font-family", "JetBrains Mono, monospace")
          .attr("fill", mm >= 120 ? "#FAF8F3" : C.ink).attr("pointer-events", "none").text(Math.round(mm));
      });
      g.append("text").attr("x", R.stages.length * cellW + 12).attr("y", y + cellH / 2 + 4).attr("font-size", 10.5).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.ink).text(Math.round(R.minutesByRole[r.id]));
      g.append("text").attr("x", R.stages.length * cellW + 70).attr("y", y + cellH / 2 + 4).attr("font-size", 10.5).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.ink).text(usd(R.costByRole[r.id]));
    });
  }

  /* ------------------------------------------------------------------ Shapley + stack */
  function renderShapley(R, F) {
    const D = state.data;
    const sh = shapley(state.v);
    const host = d3.select("#hs-shapley"); host.selectAll("*").remove();
    const rowH = 34, width = 520, m = { top: 8, right: 70, bottom: 30, left: 150 };
    const height = m.top + m.bottom + (sh.length + 1) * rowH;
    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`).attr("role", "img").attr("aria-label", "Cost multiplier explained by each parameter");
    const g = svg.append("g").attr("transform", `translate(${m.left},${m.top})`);
    const maxF = Math.max(2, d3.max(sh, (s) => s.factor), R.cost / F.cost);
    const x = d3.scaleLog().domain([1, maxF * 1.1]).range([0, width - m.left - m.right]);
    [1, 2, 5, 10, 20, 50].filter((t) => t <= maxF * 1.1).forEach((t) => {
      g.append("line").attr("x1", x(t)).attr("x2", x(t)).attr("y1", 0).attr("y2", (sh.length + 1) * rowH).attr("stroke", C.border).attr("stroke-dasharray", "2,4");
      g.append("text").attr("x", x(t)).attr("y", (sh.length + 1) * rowH + 14).attr("text-anchor", "middle").attr("font-size", 9.5).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.muted).text(`×${t}`);
    });
    const rows = sh.map((s) => ({ label: D.params.find((p) => p.id === s.k).label, f: s.factor })).concat([{ label: "Total cost multiple", f: R.cost / F.cost, total: true }]);
    rows.forEach((r, i) => {
      const y = i * rowH;
      g.append("text").attr("x", -10).attr("y", y + rowH / 2 + 4).attr("text-anchor", "end").attr("font-size", 11.5).attr("font-weight", r.total ? 700 : 500).attr("fill", C.ink).text(r.label);
      g.append("rect").attr("x", 0).attr("y", y + 7).attr("width", Math.max(1.5, x(Math.max(1, r.f)))).attr("height", rowH - 14).attr("rx", 3).attr("fill", r.total ? C.ink2 : C.teal).attr("opacity", r.total ? 1 : 0.85);
      g.append("text").attr("x", x(Math.max(1, r.f)) + 6).attr("y", y + rowH / 2 + 4).attr("font-size", 10.5).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.ink).text(`×${r.f.toFixed(r.f < 10 ? 2 : 1)}`);
    });
  }

  function renderStack(R) {
    const host = d3.select("#hs-stack"); host.selectAll("*").remove();
    const width = 520, height = 70;
    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`).attr("role", "img").attr("aria-label", "Cost per patient by category");
    hatchDefs(svg, "hs-hatch-stack");
    const x = d3.scaleLinear().domain([0, R.cost]).range([0, width - 4]);
    let run = 0;
    Object.entries(CAT).forEach(([k, c]) => {
      const v = R.parts[k], w = x(v);
      svg.append("rect").attr("x", x(run) + 1).attr("y", 6).attr("width", Math.max(0, w - 2)).attr("height", 30).attr("rx", 3).attr("fill", c.hatch ? "url(#hs-hatch-stack)" : c.colour)
        .on("mouseover", (ev) => tip.showTip(ev, `<strong>${esc(c.label)}</strong><div class="tip-meta">${usdFull(v)} · ${(v / R.cost * 100).toFixed(0)}% of cost</div>`)).on("mousemove", tip.moveTip).on("mouseout", tip.hideTip);
      const pct = v / R.cost * 100;
      if (w > 34) svg.append("text").attr("x", x(run) + 5).attr("y", 26).attr("font-size", 10).attr("font-family", "JetBrains Mono, monospace").attr("fill", "#FAF8F3").attr("pointer-events", "none").text(`${pct.toFixed(0)}%`);
      if (w > 34) svg.append("text").attr("x", x(run) + 2).attr("y", 52).attr("font-size", 9.5).attr("fill", C.ink2).text(c.label.split(" ")[0].replace(",", ""));
      run += v;
    });
  }

  /* ------------------------------------------------------------------ Price ladder */
  function renderLadder(R) {
    const D = state.data;
    const host = d3.select("#hs-ladder"); host.selectAll("*").remove();
    const rows = D.presets.map((p) => ({ label: p.label, v: simulate(p.v).price, kind: "preset" }))
      .concat(D.anchors.filter((a) => a.usd).map((a) => ({ label: a.label, v: a.usd, kind: "anchor" })))
      .concat([{ label: "Your setting", v: R.price, kind: "you" }])
      .sort((a, b) => a.v - b.v);
    const rowH = 25, width = 540, m = { top: 6, right: 60, bottom: 28, left: 250 };
    const height = m.top + m.bottom + rows.length * rowH;
    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`).attr("role", "img").attr("aria-label", "Price per bypass, log scale");
    const g = svg.append("g").attr("transform", `translate(${m.left},${m.top})`);
    const x = d3.scaleLog().domain([1000, 150000]).range([0, width - m.left - m.right]);
    [1000, 3000, 10000, 30000, 100000].forEach((t) => {
      g.append("line").attr("x1", x(t)).attr("x2", x(t)).attr("y1", 0).attr("y2", rows.length * rowH).attr("stroke", C.border).attr("stroke-dasharray", "2,4");
      g.append("text").attr("x", x(t)).attr("y", rows.length * rowH + 15).attr("text-anchor", "middle").attr("font-size", 9.5).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.muted).text(usd(t));
    });
    rows.forEach((r, i) => {
      const y = i * rowH + rowH / 2;
      const lab = r.label.length > 44 ? r.label.slice(0, 42) + "…" : r.label;
      g.append("text").attr("x", -10).attr("y", y + 4).attr("text-anchor", "end").attr("font-size", 10.5).attr("font-weight", r.kind === "you" ? 700 : 400).attr("fill", r.kind === "anchor" ? C.ink2 : C.ink).text(lab).append("title").text(r.label);
      g.append("line").attr("x1", 0).attr("x2", x(r.v)).attr("y1", y).attr("y2", y).attr("stroke", r.kind === "you" ? C.ink : C.strong).attr("stroke-width", r.kind === "you" ? 2 : 1);
      const mk = g.append("g").attr("transform", `translate(${x(r.v)},${y})`);
      if (r.kind === "you") mk.append("path").attr("d", "M0,-7L7,0L0,7L-7,0Z").attr("fill", C.ink);
      else if (r.kind === "anchor") mk.append("rect").attr("x", -5).attr("y", -5).attr("width", 10).attr("height", 10).attr("fill", C.surface).attr("stroke", C.ink2).attr("stroke-width", 1.5);
      else mk.append("circle").attr("r", 5).attr("fill", C.teal);
      g.append("text").attr("x", x(r.v) + 10).attr("y", y + 4).attr("font-size", 10).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.ink).text(usd(r.v));
    });
  }

  /* ------------------------------------------------------------------ Outcome curve */
  function renderOutcome(R) {
    const host = d3.select("#hs-outcome"); host.selectAll("*").remove();
    const width = 540, height = 300, m = { top: 16, right: 20, bottom: 44, left: 46 };
    const iw = width - m.left - m.right, ih = height - m.top - m.bottom;
    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`).attr("role", "img").attr("aria-label", "Modelled operative mortality across the frugal-to-premium slider");
    const g = svg.append("g").attr("transform", `translate(${m.left},${m.top})`);
    const pts = d3.range(0, 1.0001, 0.05).map((s) => ({ s, m: simulate({ t: s, e: s, p: s, a: s, w: s }).mort }));
    const x = d3.scaleLinear().domain([0, 1]).range([0, iw]);
    const y = d3.scaleLinear().domain([0, 3.2]).range([ih, 0]);
    y.ticks(4).forEach((t) => {
      g.append("line").attr("x1", 0).attr("x2", iw).attr("y1", y(t)).attr("y2", y(t)).attr("stroke", C.border).attr("stroke-dasharray", t ? "2,4" : null);
      g.append("text").attr("x", -8).attr("y", y(t) + 3).attr("text-anchor", "end").attr("font-size", 9.5).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.muted).text(`${t}%`);
    });
    g.append("path").datum(pts).attr("fill", "#CFE3DF").attr("d", d3.area().x((p) => x(p.s)).y0((p) => y(p.m * 0.7)).y1((p) => y(p.m * 1.3)));
    g.append("path").datum(pts).attr("fill", "none").attr("stroke", C.teal).attr("stroke-width", 2).attr("d", d3.line().x((p) => x(p.s)).y((p) => y(p.m)));
    // anchors
    [[0, 1.4, "Narayana reported 1.4%"], [1, 2.1, "US national (STS) ≈2.1%"]].forEach(([sx, v, lab]) => {
      g.append("rect").attr("x", x(sx) - 5).attr("y", y(v) - 5).attr("width", 10).attr("height", 10).attr("fill", C.surface).attr("stroke", C.ink2).attr("stroke-width", 1.5);
      g.append("text").attr("x", x(sx) + (sx ? -9 : 9)).attr("y", y(v) + (sx ? -9 : 16)).attr("text-anchor", sx ? "end" : "start").attr("font-size", 10).attr("fill", C.ink2).text(lab);
    });
    // current
    const cur = state.v;
    const uniform = KEYS.every((k) => Math.abs(cur[k] - cur.t) < 1e-9);
    const sx = uniform ? cur.t : KEYS.reduce((s, k) => s + cur[k], 0) / KEYS.length;
    g.append("path").attr("transform", `translate(${x(sx)},${y(R.mort)})`).attr("d", "M0,-7L7,0L0,7L-7,0Z").attr("fill", C.ink);
    g.append("text").attr("x", x(sx) + (sx > 0.7 ? -10 : 10)).attr("y", y(R.mort) - 10).attr("text-anchor", sx > 0.7 ? "end" : "start").attr("font-size", 10.5).attr("font-weight", 700).attr("fill", C.ink).text(`you: ${R.mort.toFixed(2)}%${uniform ? "" : " (mixed setting)"}`);
    g.append("text").attr("x", 0).attr("y", ih + 30).attr("font-size", 10.5).attr("fill", C.muted).text("◀ frugal high-volume");
    g.append("text").attr("x", iw).attr("y", ih + 30).attr("text-anchor", "end").attr("font-size", 10.5).attr("fill", C.muted).text("premium academic ▶");
    g.append("text").attr("x", iw / 2).attr("y", ih + 30).attr("text-anchor", "middle").attr("font-size", 10.5).attr("fill", C.muted).text("master slider");
  }

  async function boot() {
    try {
      const res = await fetch("/api/hospital-sim");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      state.data = await res.json();
      render();
    } catch (err) {
      showError("Could not load the hospital model: " + err.message);
      document.getElementById("footer-status").textContent = "load error";
    }
  }
  boot();
})();
