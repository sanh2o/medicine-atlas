/* Sub-Dashboard 12: How Doctors Are Made (/med-school).
 * Data: /api/med-school (medicineatlas/meded.py). URL state: ?sp=<specialty>&co=<india|us|uk>&ty=<type|all>&subj=<subject index>
 * Colour: stages and subject intensity use one-hue ordinal ramps; countries use the validated vision/hearing/locomotor trio
 * (#4A62B0/#22916C/#B8661F) plus shapes; specialty types are NOT colour-coded (six hues cannot pass CVD checks):
 * every bubble is labelled and type chips highlight one group at a time. */
(function () {
  "use strict";

  const C = { ink: "#1F272D", ink2: "#4C5760", muted: "#6C767E", border: "#D3CEC2", strong: "#B8B2A4", surface: "#F2EFE8", alt: "#EBE7DE", teal: "#1A6B6D", dim: "#C9C2B3" };
  const STAGE_RAMP = ["#D9E8E5", "#B3D4CE", "#86BAB2", "#559C93", "#2B7E76", "#14595A"];
  const SUBJ_RAMP = ["#ECE8DF", "#CFE3DF", "#86BAB2", "#2B7E76"];
  const CO = {
    india: { label: "India", colour: "#B8661F", shape: "circle" },
    us: { label: "United States", colour: "#4A62B0", shape: "square" },
    uk: { label: "United Kingdom", colour: "#22916C", shape: "triangle" },
  };
  const tip = window.AtlasCharts;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));

  const params = new URLSearchParams(window.location.search);
  const state = { data: null, sp: params.get("sp") || "im", co: params.get("co") || "india", ty: params.get("ty") || "all", subj: params.has("subj") ? +params.get("subj") : 0 };

  function syncURL() {
    const p = new URLSearchParams();
    if (state.sp !== "im") p.set("sp", state.sp);
    if (state.co !== "india") p.set("co", state.co);
    if (state.ty !== "all") p.set("ty", state.ty);
    if (state.subj) p.set("subj", state.subj);
    history.replaceState(null, "", `${window.location.pathname}${p.toString() ? "?" + p : ""}`);
  }
  function showError(msg) { const el = document.getElementById("global-alert"); el.textContent = msg; el.hidden = !msg; }

  // years after leaving school until independent specialist practice (typical minimum)
  function yearsToSpecialist(s, co) {
    if (co === "india") return 5.5 + s.india[1];
    if (co === "us") return 8 + s.us[0] + s.us[1];
    return 7 + s.uk;
  }
  const typeOf = (id) => state.data.types.find((t) => t.id === id);
  const spec = () => state.data.specialties.find((s) => s.id === state.sp) || state.data.specialties[0];

  function symbol(sel, shape, r, fill, stroke) {
    if (shape === "square") return sel.append("rect").attr("x", -r).attr("y", -r).attr("width", 2 * r).attr("height", 2 * r).attr("fill", fill).attr("stroke", stroke).attr("stroke-width", 1.5);
    if (shape === "triangle") return sel.append("path").attr("d", `M0,${-r * 1.2}L${r * 1.1},${r * 0.8}L${-r * 1.1},${r * 0.8}Z`).attr("fill", fill).attr("stroke", stroke).attr("stroke-width", 1.5);
    return sel.append("circle").attr("r", r).attr("fill", fill).attr("stroke", stroke).attr("stroke-width", 1.5);
  }

  /* ------------------------------------------------------------------ layout */
  function render() {
    const d = state.data;
    const el = document.getElementById("view-ms");
    const coBtn = (k) => `<button class="lens-btn ${state.co === k ? "active" : ""}" data-co="${k}">${esc(CO[k].label)}</button>`;
    el.innerHTML = `
      <div class="story-lead">
        <div>
          <div class="story-kicker">Sub-Dashboard 12 · India (NMC CBME) · United States · United Kingdom</div>
          <h2>Medical school teaches the normal body, then how it breaks, then how to look after people. A specialty decides what you do with that for the next thirty years.</h2>
          <p>Every country follows the same arc: <strong>normal structure and function</strong> → <strong>mechanisms of disease and drugs</strong> → <strong>clinical apprenticeship</strong> on the wards → <strong>supervised practice</strong> as an intern → <strong>specialty training</strong>. The routes differ in age at entry, length and the exams that act as gates. Specialties then split doctors by how long they know their patients and how much they use their hands. Pick any specialty below to see what is learned, a typical day, and one worked case.</p>
        </div>
        <div class="story-callout"><strong>Reading the tags</strong>Curriculum structure and exams are from official sources (linked at the bottom). Training years are <em>typical minimums</em>. Positions on the specialty map are editorial, and the cases are invented for teaching.</div>
      </div>

      <div class="card">
        <div class="card-head"><div><h3>Three roads to becoming a specialist</h3><p class="card-sub">Years after leaving school (about age 17–18). Shade shows the stage, from pre-medical (light) to super-specialty (dark); diamonds are the exams that act as gates. Hover any segment.</p></div></div>
        <div class="dt-legend" id="ms-stage-legend"></div>
        <div class="viz-box" id="ms-roads" style="min-height:250px"></div>
      </div>

      <div class="card">
        <div class="card-head"><div><h3>What fills each year of MBBS in India</h3><p class="card-sub">Under NMC's competency-based curriculum. Darker cells: subjects that are taught and examined in that phase; lighter cells: postings or continuing teaching. Click a subject to see an example of what students actually learn.</p></div></div>
        <div class="ms-stories" id="ms-stories"></div>
        <div class="grid-asymmetric" style="margin-bottom:0">
          <div class="viz-box" id="ms-weave" style="min-height:520px"></div>
          <div class="inspector-box" id="ms-subject"></div>
        </div>
      </div>

      <div class="card">
        <div class="card-head"><div><h3>Six types of specialty, one example each</h3><p class="card-sub">Click a type to highlight its members on the map below, or a case to open that specialty.</p></div></div>
        <div class="ms-types" id="ms-types"></div>
      </div>

      <div class="grid-asymmetric">
        <div class="card">
          <div class="card-head">
            <div><h3>The specialty map</h3><p class="card-sub">Left to right: how long the patient relationship lasts. Bottom to top: how procedural the work is. Bubble size: years from leaving school to independent practice in the chosen country. Positions are editorial.</p></div>
            <div class="lens-bar" style="margin-bottom:0">${Object.keys(CO).map(coBtn).join("")}</div>
          </div>
          <div class="viz-box" id="ms-map" style="min-height:470px"></div>
        </div>
        <div class="card ms-detail" id="ms-detail"></div>
      </div>

      <div class="card">
        <div class="card-head"><div><h3>How long it takes, specialty by specialty</h3><p class="card-sub">Years after leaving school to independent specialist practice, typical minimum. India counts 5.5 years of MBBS and internship plus MD/MS (and DM/MCh), without the 6–24 months many spend preparing for NEET-PG; the US counts 4 years of college; the UK counts the 2 Foundation years.</p></div></div>
        <div class="dt-legend" id="ms-len-legend"></div>
        <div class="viz-box" id="ms-length" style="min-height:520px"></div>
      </div>

      <div class="card">
        <div class="card-head"><div><h3>Notes and sources</h3></div></div>
        <ul class="pl-caveats">${d.caveats.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>
        <div class="ms-sources">${[["NMC CBME 2024 (news summary)", "nmc_cbme"], ["National Medical Commission", "nmc"], ["NExT (deferred; overview)", "next"], ["USMLE", "usmle"], ["NRMP Match", "nrmp"], ["ACGME", "acgme"], ["GMC: UKMLA", "ukmla"], ["UK Foundation Programme", "ukfpo"], ["NHS Health Careers", "nhs_careers"]]
          .map(([l, k]) => `<a href="${esc(d.sources[k])}" target="_blank" rel="noopener">${esc(l)} ↗</a>`).join("")}</div>
      </div>`;

    el.querySelectorAll("[data-co]").forEach((b) => b.addEventListener("click", () => { state.co = b.dataset.co; syncURL(); render(); }));
    renderStats();
    renderRoads();
    renderStories();
    renderWeave();
    renderSubject();
    renderTypes();
    renderMap();
    renderDetail();
    renderLength();
    document.getElementById("footer-status").textContent = `${d.specialties.length} specialties · ${d.subjects.length} MBBS subjects · 3 countries`;
  }

  function renderStats() {
    const d = state.data;
    document.getElementById("ms-stats").innerHTML = [
      ["India: MBBS + internship", "5.5 yrs"],
      ["US: college + MD", "8 yrs"],
      ["UK: degree + foundation", "7 yrs"],
      ["Specialties compared", d.specialties.length],
    ].map(([k, v]) => `<div class="stat-pill"><span class="stat-label">${esc(k)}</span><span class="stat-val">${v}</span></div>`).join("");
  }

  /* ------------------------------------------------------------------ Chart 1: roads */
  function renderRoads() {
    const d = state.data;
    const idx = Object.fromEntries(d.stages.map((s, i) => [s.id, i]));
    document.getElementById("ms-stage-legend").innerHTML = d.stages.map((s, i) => `<span class="dt-lg"><span class="dt-sw" style="background:${STAGE_RAMP[i]};border:1px solid ${C.strong}"></span>${esc(s.label)}</span>`).join("") +
      `<span class="dt-lg"><svg width="12" height="12" viewBox="-6 -6 12 12"><path d="M0,-5L5,0L0,5L-5,0Z" fill="${C.ink}"/></svg>exam / gate</span>`;
    const host = d3.select("#ms-roads"); host.selectAll("*").remove();
    const laneH = 64, width = 1100, m = { top: 14, right: 16, bottom: 30, left: 130 };
    const height = m.top + m.bottom + d.roads.length * laneH;
    const iw = width - m.left - m.right;
    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`).attr("role", "img").attr("aria-label", "Training timelines in India, the US and the UK");
    const g = svg.append("g").attr("transform", `translate(${m.left},${m.top})`);
    const x = d3.scaleLinear().domain([0, 15]).range([0, iw]);
    d3.range(0, 16, 1).forEach((t) => {
      g.append("line").attr("x1", x(t)).attr("x2", x(t)).attr("y1", 0).attr("y2", d.roads.length * laneH).attr("stroke", C.border).attr("stroke-dasharray", t % 5 ? "1,4" : "2,3");
      g.append("text").attr("x", x(t)).attr("y", d.roads.length * laneH + 16).attr("text-anchor", "middle").attr("font-size", 9.5).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.muted).text(t === 0 ? "school" : `+${t}`);
    });
    d.roads.forEach((r, i) => {
      const y0 = i * laneH;
      g.append("text").attr("x", -12).attr("y", y0 + 30).attr("text-anchor", "end").attr("font-family", "Newsreader, Georgia, serif").attr("font-size", 15).attr("font-weight", 600).attr("fill", C.ink).text(r.label);
      r.segments.forEach((s) => {
        const k = idx[s.stage];
        const seg = g.append("g").on("mouseover", (ev) => tip.showTip(ev, `<strong>${esc(s.name)}</strong><div class="tip-meta">${esc(r.label)} · years +${s.a}–+${s.b} · ${esc(d.stages[k].label)}</div>${esc(s.text)}`)).on("mousemove", tip.moveTip).on("mouseout", tip.hideTip);
        seg.append("rect").attr("x", x(s.a) + 1).attr("y", y0 + 16).attr("width", Math.max(2, x(s.b) - x(s.a) - 2)).attr("height", 26).attr("rx", 4).attr("fill", STAGE_RAMP[k]);
        const w = x(s.b) - x(s.a);
        const short = s.name.replace(/ \(.*\)/, "");
        if (w > short.length * 5.6 + 8) seg.append("text").attr("x", x(s.a) + 6).attr("y", y0 + 33).attr("font-size", 10).attr("fill", k >= 3 ? "#FAF8F3" : C.ink).attr("pointer-events", "none").text(short);
      });
      r.exams.forEach((e, j) => {
        const ex = g.append("g").attr("transform", `translate(${x(e.at)},${y0 + 10})`).style("cursor", "default")
          .on("mouseover", (ev) => tip.showTip(ev, `<strong>${esc(e.name)}</strong><div class="tip-meta">${esc(r.label)} · around year +${e.at}</div>${esc(e.text)}`)).on("mousemove", tip.moveTip).on("mouseout", tip.hideTip);
        ex.append("path").attr("d", "M0,-5L5,0L0,5L-5,0Z").attr("fill", C.ink).attr("stroke", C.surface).attr("stroke-width", 1.2);
        ex.append("text").attr("x", 0).attr("y", 46 + (j % 2) * 11).attr("text-anchor", "middle").attr("font-size", 9).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.ink2).text(e.name);
      });
    });
  }

  /* ------------------------------------------------------------------ MBBS weave */
  function renderStories() {
    document.getElementById("ms-stories").innerHTML = state.data.year_stories.map((s) => `
      <div class="ms-story"><div class="ms-story-k">${esc(s.phase)}</div><div class="ms-story-t">${esc(s.title)}</div><p>${esc(s.day)}</p><p class="ms-story-f">${esc(s.feel)}</p></div>`).join("");
  }

  function renderWeave() {
    const d = state.data;
    const host = d3.select("#ms-weave"); host.selectAll("*").remove();
    const cellW = 92, cellH = 23, gap = 2, m = { top: 46, right: 6, bottom: 6, left: 210 };
    const width = m.left + d.phases.length * (cellW + gap) + m.right;
    const height = m.top + d.subjects.length * (cellH + gap) + m.bottom;
    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`).attr("role", "img").attr("aria-label", "MBBS subjects by phase");
    const g = svg.append("g").attr("transform", `translate(${m.left},${m.top})`);
    d.phases.forEach((p, j) => {
      const [a, b] = p.split(" (");
      g.append("text").attr("x", j * (cellW + gap) + cellW / 2).attr("y", -24).attr("text-anchor", "middle").attr("font-size", 10.5).attr("font-weight", 600).attr("fill", C.ink2).text(a);
      g.append("text").attr("x", j * (cellW + gap) + cellW / 2).attr("y", -11).attr("text-anchor", "middle").attr("font-size", 9.5).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.muted).text("(" + b);
    });
    const lab = ["", "continuing", "postings", "taught + examined"];
    d.subjects.forEach((s, i) => {
      const y = i * (cellH + gap);
      const row = g.append("g").style("cursor", "pointer").on("click", () => { state.subj = i; syncURL(); renderWeave(); renderSubject(); });
      row.append("rect").attr("x", -m.left).attr("y", y).attr("width", m.left - 6).attr("height", cellH).attr("fill", i === state.subj ? C.alt : "transparent").attr("rx", 3);
      row.append("text").attr("x", -10).attr("y", y + cellH / 2 + 4).attr("text-anchor", "end").attr("font-size", 11).attr("font-weight", i === state.subj ? 700 : 500).attr("fill", C.ink).text(s.name);
      s.w.forEach((w, j) => {
        row.append("rect").attr("x", j * (cellW + gap)).attr("y", y).attr("width", cellW).attr("height", cellH).attr("rx", 3).attr("fill", SUBJ_RAMP[w])
          .attr("stroke", i === state.subj ? C.ink : "none").attr("stroke-width", 1.2)
          .on("mouseover", (ev) => tip.showTip(ev, `<strong>${esc(s.name)} · ${esc(d.phases[j])}</strong><div class="tip-meta">${w ? lab[w] : "not taught in this phase"}</div>${esc(s.kind)}`)).on("mousemove", tip.moveTip).on("mouseout", tip.hideTip);
        if (w === 3) row.append("text").attr("x", j * (cellW + gap) + cellW / 2).attr("y", y + cellH / 2 + 4).attr("text-anchor", "middle").attr("font-size", 9).attr("font-family", "JetBrains Mono, monospace").attr("fill", "#FAF8F3").attr("pointer-events", "none").text("EXAM");
      });
    });
  }

  function renderSubject() {
    const d = state.data;
    const s = d.subjects[state.subj] || d.subjects[0];
    const when = s.w.map((w, j) => (w ? `${d.phases[j].split(" (")[0]}${w === 3 ? " (exam)" : ""}` : null)).filter(Boolean).join(" → ");
    document.getElementById("ms-subject").innerHTML = `
      <div class="dt-subh">${esc(s.kind)}</div><h4>${esc(s.name)}</h4>
      <div class="ms-when">${esc(when)}</div>
      <div class="ms-eg"><b>What students actually do</b>${esc(s.eg)}</div>
      <div class="dt-legend" style="margin-top:14px">${["not taught", "continuing / introduced", "postings or substantial teaching", "taught and examined"].map((l, i) => `<span class="dt-lg"><span class="dt-sw" style="background:${SUBJ_RAMP[i]};border:1px solid ${C.strong}"></span>${l}</span>`).join("")}</div>
      <p class="da-note">Pattern from the CBME phase structure; exact hours and postings vary by university.</p>`;
  }

  /* ------------------------------------------------------------------ Types strip */
  const EXAMPLE = { medical: "im", surgical: "gs", acute: "em", family: "obg", diagnostic: "rad", mind_community: "fm" };
  function renderTypes() {
    const d = state.data;
    document.getElementById("ms-types").innerHTML = d.types.map((t) => {
      const ex = d.specialties.find((s) => s.id === EXAMPLE[t.id]);
      const members = d.specialties.filter((s) => s.type === t.id).map((s) => s.name.split(" (")[0]).join(", ");
      return `<div class="ms-type ${state.ty === t.id ? "sel" : ""}">
        <button class="ms-type-h" data-ty="${t.id}">${esc(t.label)}</button>
        <p>${esc(t.text)}</p>
        <div class="ms-type-m">${esc(members)}</div>
        <button class="ms-case-btn" data-sp="${ex.id}"><span>Example · ${esc(ex.name)}</span>${esc(ex.case.who)} → ${esc(ex.case.do.split(";")[0].replace(/\.$/, ""))}.</button>
      </div>`;
    }).join("");
    document.querySelectorAll("#ms-types [data-ty]").forEach((b) => b.addEventListener("click", () => { state.ty = state.ty === b.dataset.ty ? "all" : b.dataset.ty; syncURL(); renderTypes(); renderMap(); }));
    document.querySelectorAll("#ms-types [data-sp]").forEach((b) => b.addEventListener("click", () => {
      state.sp = b.dataset.sp; syncURL(); renderMap(); renderDetail(); renderLength();
      document.getElementById("ms-detail").scrollIntoView({ behavior: "smooth", block: "start" });
    }));
  }

  /* ------------------------------------------------------------------ Chart: specialty map */
  function renderMap() {
    const d = state.data;
    const host = d3.select("#ms-map"); host.selectAll("*").remove();
    const width = 700, height = 520, m = { top: 18, right: 24, bottom: 46, left: 46 };
    const iw = width - m.left - m.right, ih = height - m.top - m.bottom;
    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`).attr("role", "img").attr("aria-label", "Specialties by patient continuity and procedural intensity");
    const g = svg.append("g").attr("transform", `translate(${m.left},${m.top})`);
    const x = d3.scaleLinear().domain([-0.8, 10.8]).range([0, iw]);
    const y = d3.scaleLinear().domain([-0.8, 10.6]).range([ih, 0]);
    const yrs = d.specialties.map((s) => yearsToSpecialist(s, state.co));
    const r = d3.scaleSqrt().domain([d3.min(yrs) - 1, d3.max(yrs)]).range([6, 17]);
    // quadrant guides
    g.append("line").attr("x1", x(5)).attr("x2", x(5)).attr("y1", 0).attr("y2", ih).attr("stroke", C.border).attr("stroke-dasharray", "3,4");
    g.append("line").attr("x1", 0).attr("x2", iw).attr("y1", y(5)).attr("y2", y(5)).attr("stroke", C.border).attr("stroke-dasharray", "3,4");
    [["One episode, hands-on", 0.2, 10.3, "start"], ["Long relationship, hands-on", 10.6, 10.3, "end"], ["One episode, thinking", 0.2, -0.5, "start"], ["Long relationship, thinking / talking", 10.6, -0.5, "end"]]
      .forEach(([t, a, b, an]) => g.append("text").attr("x", x(a)).attr("y", y(b)).attr("text-anchor", an).attr("font-size", 10).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.muted).text(t));
    g.append("text").attr("x", iw / 2).attr("y", ih + 30).attr("text-anchor", "middle").attr("font-size", 11).attr("fill", C.ink2).text("Patient relationship: a single encounter  →  lifelong");
    g.append("text").attr("transform", "rotate(-90)").attr("x", -ih / 2).attr("y", -30).attr("text-anchor", "middle").attr("font-size", 11).attr("fill", C.ink2).text("Work: thinking and talking  →  procedures and operating");
    const placed = [];
    const nodes = g.selectAll("g.sp").data(d.specialties).enter().append("g").attr("class", "sp")
      .attr("transform", (s) => `translate(${x(s.x)},${y(s.y)})`).style("cursor", "pointer")
      .on("click", (ev, s) => { state.sp = s.id; syncURL(); renderMap(); renderDetail(); renderLength(); })
      .on("mouseover", (ev, s) => tip.showTip(ev, `<strong>${esc(s.name)}</strong><div class="tip-meta">${esc(typeOf(s.type).label)} · ${yearsToSpecialist(s, state.co)} years after school (${esc(CO[state.co].label)})</div>${esc(s.learn)}`))
      .on("mousemove", tip.moveTip).on("mouseout", tip.hideTip);
    nodes.append("circle").attr("r", (s) => r(yearsToSpecialist(s, state.co)))
      .attr("fill", (s) => (state.ty === "all" || s.type === state.ty ? C.teal : C.dim))
      .attr("fill-opacity", (s) => (s.id === state.sp ? 1 : state.ty === "all" || s.type === state.ty ? 0.75 : 0.35))
      .attr("stroke", (s) => (s.id === state.sp ? C.ink : C.surface)).attr("stroke-width", (s) => (s.id === state.sp ? 2.5 : 1.5));
    // labels: try right, left, above, below; skip overlaps
    d.specialties.slice().sort((a, b) => (a.id === state.sp ? -1 : 0) - (b.id === state.sp ? -1 : 0)).forEach((s) => {
      const name = s.name.split(" (")[0].replace("Anaesthesiology & critical care", "Anaesthesia & ICU").replace("Family medicine / general practice", "Family medicine / GP").replace("Community medicine / public health", "Public health");
      const w = name.length * 5.9, cx = x(s.x), cy = y(s.y), rr = r(yearsToSpecialist(s, state.co));
      const opts = [[cx + rr + 4, cy + 4, "start"], [cx - rr - 4, cy + 4, "end"], [cx, cy - rr - 5, "middle"], [cx, cy + rr + 13, "middle"]];
      for (const [lx, ly, an] of opts) {
        const x0 = an === "start" ? lx : an === "end" ? lx - w : lx - w / 2;
        if (x0 < -m.left + 2 || x0 + w > iw + m.right - 2) continue;
        if (placed.some((p) => x0 < p.x1 && x0 + w > p.x0 && Math.abs(ly - p.y) < 12)) continue;
        if (d.specialties.some((o) => o !== s && Math.hypot(x(o.x) - Math.min(Math.max(x(o.x), x0), x0 + w), y(o.y) - (ly - 4)) < r(yearsToSpecialist(o, state.co)) + 2)) continue;
        placed.push({ x0, x1: x0 + w, y: ly });
        g.append("text").attr("x", lx).attr("y", ly).attr("text-anchor", an).attr("font-size", 10.5).attr("font-weight", s.id === state.sp ? 700 : 500)
          .attr("fill", state.ty === "all" || s.type === state.ty ? C.ink : C.muted).attr("pointer-events", "none")
          .attr("paint-order", "stroke").attr("stroke", C.surface).attr("stroke-width", 3).text(name);
        break;
      }
    });
  }

  /* ------------------------------------------------------------------ Specialty detail */
  function renderDetail() {
    const s = spec();
    const t = typeOf(s.type);
    const yr = (co) => yearsToSpecialist(s, co);
    document.getElementById("ms-detail").innerHTML = `
      <div class="dt-subh">${esc(t.label)}</div>
      <h3 class="ms-d-h">${esc(s.name)}</h3>
      <p class="ms-d-learn">${esc(s.learn)}</p>
      <div class="ms-train">
        <div><b>India</b>${esc(s.india[0])}<span>${s.india[1]} yrs after internship · ≈${yr("india")} yrs after school</span></div>
        <div><b>US</b>${s.us[0]}-yr residency${s.us[1] ? ` + ${s.us[1]}-yr fellowship` : ""}<span>≈${yr("us")} yrs after school</span></div>
        <div><b>UK</b>${s.uk} yrs after Foundation to CCT<span>≈${yr("uk")} yrs after school</span></div>
      </div>
      <div class="ms-skills">${s.skills.map((k) => `<span class="pill pill-teal">${esc(k)}</span>`).join(" ")}</div>
      <div class="ms-day"><b>A typical day</b>${esc(s.day)}</div>
      <div class="ms-case">
        <div class="ms-case-k">Worked case (illustrative)</div>
        <div class="ms-step"><span>Patient</span>${esc(s.case.who)}</div>
        <div class="ms-step"><span>Thinking</span>${esc(s.case.think)}</div>
        <div class="ms-step"><span>Action</span>${esc(s.case.do)}</div>
        <div class="ms-step ms-lesson"><span>Lesson</span>${esc(s.case.lesson)}</div>
      </div>
      <div class="ms-day"><b>Where AI is changing it</b>${esc(s.ai)}</div>`;
  }

  /* ------------------------------------------------------------------ Chart: training length */
  function renderLength() {
    const d = state.data;
    document.getElementById("ms-len-legend").innerHTML = Object.entries(CO).map(([k, c]) => {
      const sh = c.shape === "square" ? `<rect x="-4.5" y="-4.5" width="9" height="9" fill="${c.colour}"/>` : c.shape === "triangle" ? `<path d="M0,-5.4L5,3.6L-5,3.6Z" fill="${c.colour}"/>` : `<circle r="4.5" fill="${c.colour}"/>`;
      return `<span class="dt-lg"><svg width="12" height="12" viewBox="-6 -6 12 12">${sh}</svg>${esc(c.label)}</span>`;
    }).join("");
    const rows = d.specialties.slice().sort((a, b) => yearsToSpecialist(a, "us") - yearsToSpecialist(b, "us") || a.name.localeCompare(b.name));
    const host = d3.select("#ms-length"); host.selectAll("*").remove();
    const rowH = 25, width = 1100, m = { top: 10, right: 30, bottom: 32, left: 250 };
    const height = m.top + m.bottom + rows.length * rowH;
    const iw = width - m.left - m.right;
    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`).attr("role", "img").attr("aria-label", "Years to independent specialist practice by specialty and country");
    const g = svg.append("g").attr("transform", `translate(${m.left},${m.top})`);
    const x = d3.scaleLinear().domain([8, 18]).range([0, iw]);
    d3.range(8, 19).forEach((t) => {
      g.append("line").attr("x1", x(t)).attr("x2", x(t)).attr("y1", 0).attr("y2", rows.length * rowH).attr("stroke", C.border).attr("stroke-dasharray", "2,4");
      g.append("text").attr("x", x(t)).attr("y", rows.length * rowH + 16).attr("text-anchor", "middle").attr("font-size", 9.5).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.muted).text(t);
    });
    g.append("text").attr("x", iw / 2).attr("y", rows.length * rowH + 30).attr("text-anchor", "middle").attr("font-size", 10.5).attr("fill", C.muted).text("years after leaving school (typical minimum)");
    rows.forEach((s, i) => {
      const yy = i * rowH + rowH / 2;
      const vals = Object.keys(CO).map((k) => ({ k, v: yearsToSpecialist(s, k) }));
      const row = g.append("g").style("cursor", "pointer").on("click", () => { state.sp = s.id; syncURL(); renderMap(); renderDetail(); renderLength(); });
      row.append("rect").attr("x", -m.left).attr("y", yy - rowH / 2).attr("width", width).attr("height", rowH).attr("fill", s.id === state.sp ? C.alt : "transparent");
      row.append("text").attr("x", -12).attr("y", yy + 4).attr("text-anchor", "end").attr("font-size", 11).attr("font-weight", s.id === state.sp ? 700 : 500).attr("fill", C.ink).text(s.name);
      row.append("line").attr("x1", x(d3.min(vals, (v) => v.v))).attr("x2", x(d3.max(vals, (v) => v.v))).attr("y1", yy).attr("y2", yy).attr("stroke", C.strong).attr("stroke-width", 2);
      // nudge coincident marks so all three stay visible
      const seen = {};
      vals.forEach(({ k, v }) => {
        const n = (seen[v] = (seen[v] || 0) + 1) - 1;
        const mk = row.append("g").attr("transform", `translate(${x(v)},${yy + (n ? (n === 1 ? -6 : 6) : 0)})`)
          .on("mouseover", (ev) => tip.showTip(ev, `<strong>${esc(s.name)} · ${esc(CO[k].label)}</strong><div class="tip-meta">≈${v} years after school</div>${k === "india" ? esc(s.india[0]) : k === "us" ? `${s.us[0]}-yr residency${s.us[1] ? ` + ${s.us[1]}-yr fellowship` : ""}` : `${s.uk} yrs after Foundation`}`))
          .on("mousemove", tip.moveTip).on("mouseout", tip.hideTip);
        symbol(mk, CO[k].shape, 5, CO[k].colour, C.surface);
      });
    });
  }

  async function boot() {
    try {
      const res = await fetch("/api/med-school");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      state.data = await res.json();
      const d = state.data;
      if (!d.specialties.some((s) => s.id === state.sp)) state.sp = "im";
      if (!CO[state.co]) state.co = "india";
      if (state.ty !== "all" && !d.types.some((t) => t.id === state.ty)) state.ty = "all";
      if (!(state.subj >= 0 && state.subj < d.subjects.length)) state.subj = 0;
      render();
    } catch (err) {
      showError("Could not load the medical education data: " + err.message);
      document.getElementById("footer-status").textContent = "load error";
    }
  }
  boot();
})();
