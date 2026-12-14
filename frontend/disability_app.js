/* Sub-Dashboard 09: Disability Tech, then → now → next (/disability-tech).
 * Data: /api/disability-tech (medicineatlas/disability_tech.py). URL state: ?d=<domain>&h=<2026|2035>&lens=<all|ai|hybrid|setback>&m=<milestone id>
 * Domain colours validated with the dataviz palette validator on #F2EFE8 and #EBE7DE (all checks pass). */
(function () {
  "use strict";

  const C = { ink: "#1F272D", ink2: "#4C5760", muted: "#6C767E", border: "#D3CEC2", strong: "#B8B2A4", surface: "#F2EFE8", alt: "#EBE7DE", future: "#E9E4D8" };
  const SEQ = ["#E7E2D6", "#CFE3DF", "#97C6BE", "#4E9D93", "#1A6B6D"]; // one hue, light → dark: level 0..4
  const BASIS = {
    sourced: ["pill-teal", "sourced"],
    reported: ["pill-ochre", "reported"],
    editorial: ["pill-indigo", "editorial"],
    history: ["pill-sage", "history"],
  };
  const tip = window.AtlasCharts;

  const params = new URLSearchParams(window.location.search);
  const state = {
    data: null,
    d: params.get("d") || "all",
    h: params.get("h") || "2026",
    lens: params.get("lens") || "all",
    m: params.get("m") || null,
  };

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  const pill = (b) => {
    const [cls, lab] = BASIS[b] || ["pill-indigo", b];
    return `<span class="pill ${cls}" title="${esc(basisText(b))}">${esc(lab)}</span>`;
  };
  const basisText = (b) =>
    ({
      sourced: "Primary or peer-reviewed source linked",
      reported: "Company statement or secondary press; may be revised",
      editorial: "MedicineAtlas judgement, not a measurement",
      history: "Well-documented history; no single source linked",
    }[b] || "");
  const link = (u, t) => (u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t || "source ↗")}</a>` : "");
  const yearText = (y) => (y < 0 ? `${-y} BCE` : y < 1000 ? `${y} CE` : String(y));
  const fmtPeople = (n) => (n >= 1e9 ? +(n / 1e9).toFixed(1) + " bn" : n >= 1e6 ? Math.round(n / 1e6) + " M" : n >= 1e3 ? Math.round(n / 1e3) + "k" : String(n));

  function showError(msg) {
    const el = document.getElementById("global-alert");
    el.textContent = msg;
    el.hidden = !msg;
  }

  function syncURL() {
    const p = new URLSearchParams();
    if (state.d !== "all") p.set("d", state.d);
    if (state.h !== "2026") p.set("h", state.h);
    if (state.lens !== "all") p.set("lens", state.lens);
    if (state.m) p.set("m", state.m);
    history.replaceState(null, "", `${window.location.pathname}${p.toString() ? "?" + p : ""}`);
  }

  const domainsShown = () => state.data.domains.filter((d) => state.d === "all" || d.id === state.d);
  const colourOf = (id) => (state.data.domains.find((d) => d.id === id) || {}).colour || C.muted;
  const lensMatch = (m) => state.lens === "all" || (state.lens === "ai" && m.ai) || (state.lens === "hybrid" && m.hybrid) || (state.lens === "setback" && m.setback);

  /* ------------------------------------------------------------------ layout */
  function render() {
    const d = state.data;
    const el = document.getElementById("view-dt");
    const shown = domainsShown();
    const lensBtn = (k, lab) => `<button class="lens-btn ${state.lens === k ? "active" : ""}" data-lens="${k}">${lab}</button>`;
    const domBtn = (k, lab) => `<button class="lens-btn ${state.d === k ? "active" : ""}" data-dom="${k}">${lab}</button>`;
    el.innerHTML = `
      <div class="story-lead">
        <div>
          <div class="story-kicker">Sub-Dashboard 09 · Vision · Hearing · Locomotor · as of ${esc(d.as_of)}</div>
          <h2>Two revolutions at once: the ceiling is rising fast, and the floor is still unreached.</h2>
          <p>For centuries disability technology meant <strong>amplifying</strong> what was left or <strong>substituting</strong> another route: lenses, ear trumpets, braille, crutches, wooden legs. Since 2015 three new things have arrived together. <strong>AI</strong> now cleans signals and describes the world. <strong>Electronic bypasses</strong> talk to nerves and brain: cochlear and retinal implants, spinal stimulation, brain-computer interfaces. <strong>Repair biology</strong> has started to work: the first gene therapies for blindness (2017) and deafness (2026). The most powerful results are <em>hybrids</em> of old and new. Yet over a billion people still lack the 100-year-old fixes: glasses, cataract surgery, hearing aids, a fitted wheelchair.</p>
        </div>
        <div class="story-callout">
          <strong>How to read this page</strong>
          Every item sits on a rung of the <em>intervention ladder</em>, from Prevent to Repair. Pills mark what each claim rests on: ${pill("sourced")} ${pill("reported")} ${pill("history")} ${pill("editorial")}. Future items and solvability scores are judgements, labelled as such.
        </div>
      </div>

      <div class="controls-panel">
        <div class="ctrl-group" style="flex:1 1 360px">
          <label>Disability</label>
          <div class="lens-bar" style="margin-bottom:0">${domBtn("all", "All three")}${d.domains.map((x) => domBtn(x.id, x.label)).join("")}</div>
        </div>
        <div class="ctrl-group" style="flex:1 1 420px">
          <label>Highlight on the timeline</label>
          <div class="lens-bar" style="margin-bottom:0">${lensBtn("all", "Everything")}${lensBtn("ai", "AI-driven")}${lensBtn("hybrid", "Hybrids")}${lensBtn("setback", "Setbacks")}</div>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <h3>Rivers of time: 2,300 years of disability technology on the intervention ladder</h3>
            <p class="card-sub">Each lane is a disability; each row a rung of the ladder. Time is compressed before 1950 so the last decade gets room. Hollow markers with whiskers are expected developments (likely year and plausible range). Click any marker for details.</p>
          </div>
          <span class="viz-tag">${d.milestones.length} milestones</span>
        </div>
        <div class="dt-legend" id="dt-legend"></div>
        <div class="viz-box" id="dt-river" style="min-height:300px"></div>
        <div class="inspector-box" id="dt-inspector" style="margin-top:12px"></div>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <h3>Then · Now · Next</h3>
            <p class="card-sub">The story per disability in three columns, plus what stays unsolved.</p>
          </div>
        </div>
        <div id="dt-eras"></div>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <h3>Not everything is solvable: the solvability matrix</h3>
            <p class="card-sub">The best available option for each condition on each rung of the ladder. Switch to 2035 to see where the Atlas expects movement (▲). Blank cells mean the rung does not apply. These are editorial judgements.</p>
          </div>
          <div class="lens-bar" style="margin-bottom:0">
            <button class="lens-btn ${state.h === "2026" ? "active" : ""}" data-h="2026">Today (2026)</button>
            <button class="lens-btn ${state.h === "2035" ? "active" : ""}" data-h="2035">Expected 2035</button>
          </div>
        </div>
        <div class="dt-legend" id="dt-matrix-legend"></div>
        <div class="viz-box" id="dt-matrix" style="min-height:320px"></div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-head"><div><h3>Where AI actually helps</h3><p class="card-sub">Six jobs AI does in disability tech today, by disability. The bar shows maturity, from research to routine.</p></div></div>
          <div id="dt-ai"></div>
        </div>
        <div class="card">
          <div class="card-head"><div><h3>…and where it does not</h3><p class="card-sub">Limits that better algorithms will not remove.</p></div></div>
          <div id="dt-ai-limits"></div>
        </div>
      </div>

      <div class="card">
        <div class="card-head"><div><h3>Hybrids: old function + new technology</h3><p class="card-sub">The biggest gains combine what the body still has with electronics, biology and AI, rather than replacing it.</p></div><span class="viz-tag">${d.hybrids.length} examples</span></div>
        <div class="dt-hybrids" id="dt-hybrids"></div>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <h3>The brain-computer interface race: is Neuralink going faster than expected?</h3>
            <p class="card-sub">${esc(d.neuralink.context)}</p>
          </div>
          <span class="viz-tag">${pill("reported")} counts</span>
        </div>
        <div class="grid-2" style="margin-bottom:12px">
          <div><div class="dt-subh">Neuralink: people implanted (cumulative)</div><div class="viz-box" id="dt-nl-count" style="min-height:260px"></div></div>
          <div><div class="dt-subh">Promise drift: date said vs date delivered</div><div class="viz-box" id="dt-nl-promise" style="min-height:260px"></div></div>
        </div>
        <div class="data-table-wrap"><table class="da-table dt-table" id="dt-bci"></table></div>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <h3>Exoskeletons: what the Chinese consumer wave is, and is not</h3>
            <p class="card-sub">“Exoskeleton” now names two different products. A US$1,000, 2 kg hip-assist unit helps people who can already walk. A US$100,000, 25 kg medical exoskeleton lets some people with spinal cord injury stand and step under supervision. China leads the first market and is catching up in the second.</p>
          </div>
        </div>
        <div class="dt-exo" id="dt-exo"></div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-head"><div><h3>Reach ladder: people each technology reaches</h3><p class="card-sub">Log scale; each gridline is ten times the last. Headline technologies reach tens to thousands of people; old technologies reach millions to billions. Orders of magnitude only.</p></div></div>
          <div class="viz-box" id="dt-reach" style="min-height:380px"></div>
        </div>
        <div class="card">
          <div class="card-head"><div><h3>The unreached: people still without an old, cheap fix</h3><p class="card-sub">Where most disability-years can be won this decade. The binding constraint is delivery, not invention.</p></div></div>
          <div class="viz-box" id="dt-unreached" style="min-height:380px"></div>
        </div>
      </div>

      <div class="card">
        <div class="card-head"><div><h3>India lens</h3><p class="card-sub">Where India stands, and what it could copy or lead.</p></div></div>
        <div class="dt-india" id="dt-india"></div>
      </div>

      <div class="card">
        <div class="card-head"><div><h3>Sources and method</h3><p class="card-sub">${esc(d.sources_note)}</p></div></div>
        <details class="dt-details"><summary>All ${d.milestones.length} milestones as a table (with sources)</summary>
          <div class="data-table-wrap"><table class="da-table dt-table" id="dt-mtable"></table></div>
        </details>
      </div>
    `;

    el.querySelectorAll("[data-dom]").forEach((b) => b.addEventListener("click", () => { state.d = b.dataset.dom; syncURL(); render(); }));
    el.querySelectorAll("[data-lens]").forEach((b) => b.addEventListener("click", () => { state.lens = b.dataset.lens; syncURL(); render(); }));
    el.querySelectorAll("[data-h]").forEach((b) => b.addEventListener("click", () => { state.h = b.dataset.h; syncURL(); render(); }));

    renderLegend();
    renderRiver(document.getElementById("dt-river"), shown);
    renderInspector();
    renderEras(shown);
    renderMatrix(document.getElementById("dt-matrix"), shown);
    renderAI(shown);
    renderHybrids(shown);
    renderNeuralinkCount(document.getElementById("dt-nl-count"));
    renderPromises(document.getElementById("dt-nl-promise"));
    renderBCI();
    renderExo();
    renderReach(document.getElementById("dt-reach"), shown);
    renderUnreached(document.getElementById("dt-unreached"), shown);
    renderIndia();
    renderMilestoneTable(shown);
    document.getElementById("footer-status").textContent = `${d.milestones.length} milestones · ${d.conditions.length} conditions · as of ${d.as_of}`;
  }

  function renderStats() {
    document.getElementById("dt-stats").innerHTML = state.data.burden
      .map((b) => `<div class="stat-pill" title="${esc(b.note)} (${esc(b.src_label)})"><span class="stat-label">${esc(b.label.split(" (")[0].replace("people ", ""))}</span><span class="stat-val">${esc(b.value)}</span></div>`)
      .join("");
  }

  function renderLegend() {
    const sw = (shape, col, lab) => `<span class="dt-lg"><svg width="16" height="16" viewBox="-8 -8 16 16">${shape(col)}</svg>${lab}</span>`;
    const dot = (c) => `<circle r="5.5" fill="${c}" stroke="${C.surface}" stroke-width="2"/>`;
    const ring = (c) => `<circle r="5" fill="${C.surface}" stroke="${c}" stroke-width="2" stroke-dasharray="2.5,1.6"/>`;
    const cross = (c) => `<path d="M-5,-5L5,5M5,-5L-5,5" stroke="${c}" stroke-width="2.6" stroke-linecap="round"/>`;
    document.getElementById("dt-legend").innerHTML =
      domainsShown().map((d) => `<span class="dt-lg"><span class="dt-sw" style="background:${d.colour}"></span>${esc(d.label)}</span>`).join("") +
      `<span class="dt-lg-sep"></span>` +
      sw(dot, C.ink2, "happened") + sw(ring, C.ink2, "expected (range)") + sw(cross, C.ink2, "setback / failure");
    document.getElementById("dt-matrix-legend").innerHTML = state.data.levels
      .map((l) => `<span class="dt-lg"><span class="dt-sw" style="background:${SEQ[l.v]};border:1px solid ${C.strong}"></span>${l.v} · ${esc(l.label)}</span>`)
      .join("") + `<span class="dt-lg"><span class="dt-sw dt-sw-na"></span>not applicable</span>`;
  }

  /* ------------------------------------------------------------------ Chart 1: rivers of time */
  const xDomain = [-300, 1800, 1950, 2000, 2015, 2026.9, 2045];
  const xFrac = [0, 0.05, 0.17, 0.33, 0.5, 0.74, 1];

  function renderRiver(el, shown) {
    const d = state.data;
    const host = d3.select(el);
    host.selectAll("*").remove();
    const rungs = d.rungs;
    const rowH = 21, laneGap = 26, laneHead = 22;
    const laneH = laneHead + rungs.length * rowH;
    const width = 1120, margin = { top: 26, right: 18, bottom: 30, left: 108 };
    const iw = width - margin.left - margin.right;
    const height = margin.top + margin.bottom + shown.length * laneH + (shown.length - 1) * laneGap;
    const x = d3.scaleLinear().domain(xDomain).range(xFrac.map((f) => f * iw));
    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`).attr("role", "img")
      .attr("aria-label", "Timeline of disability technology milestones by disability and intervention rung, from 300 BCE to 2045");
    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);
    const totalH = height - margin.top - margin.bottom;

    // future region + now line
    g.append("rect").attr("x", x(2026.9)).attr("y", -8).attr("width", iw - x(2026.9)).attr("height", totalH + 8).attr("fill", C.future);
    g.append("line").attr("x1", x(2026.9)).attr("x2", x(2026.9)).attr("y1", -14).attr("y2", totalH).attr("stroke", C.ink).attr("stroke-width", 1.2);
    g.append("text").attr("x", x(2026.9) + 5).attr("y", -14).attr("font-size", 10.5).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.ink).text("NOW · Nov 2026 → expected");
    g.append("text").attr("x", x(2015) + 4).attr("y", -14).attr("font-size", 10.5).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.muted).text("the AI decade →");
    // axis breaks
    const ticks = [-300, 1800, 1900, 1950, 1975, 2000, 2010, 2015, 2020, 2025, 2030, 2035, 2040, 2045];
    ticks.forEach((t) => g.append("line").attr("x1", x(t)).attr("x2", x(t)).attr("y1", 0).attr("y2", totalH).attr("stroke", C.border).attr("stroke-dasharray", "2,4"));
    const ax = g.append("g").attr("transform", `translate(0,${totalH + 4})`);
    ticks.forEach((t) => ax.append("text").attr("x", x(t)).attr("y", 14).attr("text-anchor", "middle").attr("font-size", 9.5)
      .attr("font-family", "JetBrains Mono, monospace").attr("fill", C.muted).text(t < 0 ? "300 BCE" : t));
    [[-300, 1800], [1800, 1950]].forEach(([a, b]) => ax.append("text").attr("x", (x(a) + x(b)) / 2).attr("y", 26).attr("text-anchor", "middle").attr("font-size", 9).attr("fill", C.muted).text("compressed"));

    const placedLabels = [];
    shown.forEach((dom, li) => {
      const top = li * (laneH + laneGap);
      const lane = g.append("g").attr("transform", `translate(0,${top})`);
      lane.append("text").attr("x", -margin.left + 4).attr("y", 13).attr("font-family", "Newsreader, Georgia, serif").attr("font-size", 16).attr("font-weight", 600).attr("fill", C.ink).text(dom.label);
      lane.append("rect").attr("x", -margin.left + 4).attr("y", 17).attr("width", 34).attr("height", 3).attr("rx", 1.5).attr("fill", dom.colour);
      rungs.forEach((r, ri) => {
        const ry = laneHead + ri * rowH + rowH / 2;
        lane.append("line").attr("x1", 0).attr("x2", iw).attr("y1", ry).attr("y2", ry).attr("stroke", C.border).attr("stroke-width", 0.8);
        lane.append("text").attr("x", -8).attr("y", ry + 3.5).attr("text-anchor", "end").attr("font-size", 10).attr("fill", C.muted).text(r.short);
      });
      const items = d.milestones.filter((m) => m.domain === dom.id).sort((a, b) => a.y - b.y);
      // dodge collisions within a row
      // cluster markers that would overlap in a row: alternate up/down, then step right
      const cluster = {};
      const DY = [0, -6, 6];
      items.forEach((m) => {
        const ri = rungs.findIndex((r) => r.id === m.rung);
        const px = x(Math.max(-300, m.y));
        const c = cluster[m.rung];
        const idx = c && px - c.x0 < 12 ? c.n : 0;
        cluster[m.rung] = idx ? { x0: c.x0, n: idx + 1 } : { x0: px, n: 1 };
        m._x = px + Math.floor(idx / 3) * 10;
        m._y = laneHead + ri * rowH + rowH / 2 + DY[idx % 3];
      });
      // whiskers for future ranges
      items.filter((m) => m.status === "future" && m.y_lo != null).forEach((m) => {
        lane.append("line").attr("x1", x(m.y_lo)).attr("x2", x(m.y_hi)).attr("y1", m._y).attr("y2", m._y).attr("stroke", dom.colour).attr("stroke-width", 2).attr("stroke-linecap", "round")
          .attr("opacity", lensMatch(m) ? 0.55 : 0.12);
      });
      const nodes = lane.selectAll("g.ms").data(items).enter().append("g").attr("class", "ms")
        .attr("transform", (m) => `translate(${m._x},${m._y})`).style("cursor", "pointer")
        .attr("opacity", (m) => (lensMatch(m) ? 1 : 0.16))
        .on("click", (ev, m) => { state.m = m.id; syncURL(); renderInspector(); highlightSel(); })
        .on("mouseover", (ev, m) => tip.showTip(ev, `<strong>${esc(m.name)}</strong><div class="tip-meta">${esc(dom.label)} · ${esc(rungName(m.rung))} · ${m.status === "future" ? `expected ~${m.y} (${m.y_lo}–${m.y_hi}), confidence ${esc(m.conf)}` : yearText(m.y)}</div>${esc(m.note)}<div style="margin-top:5px;opacity:.75">${esc(m.basis)}${m.ai ? " · AI" : ""}${m.hybrid ? " · hybrid" : ""} · click for details</div>`))
        .on("mousemove", tip.moveTip).on("mouseout", tip.hideTip);
      nodes.append("circle").attr("r", 10).attr("fill", "transparent");
      nodes.each(function (m) {
        const n = d3.select(this);
        if (m.setback) {
          n.append("path").attr("d", "M-5,-5L5,5M5,-5L-5,5").attr("stroke", C.surface).attr("stroke-width", 5.5).attr("stroke-linecap", "round");
          n.append("path").attr("d", "M-5,-5L5,5M5,-5L-5,5").attr("stroke", dom.colour).attr("stroke-width", 2.6).attr("stroke-linecap", "round");
        } else if (m.status === "future") {
          n.append("circle").attr("r", 5.5).attr("fill", C.future).attr("stroke", dom.colour).attr("stroke-width", 2).attr("stroke-dasharray", "2.5,1.6");
        } else {
          n.append("circle").attr("r", 5.5).attr("fill", dom.colour).attr("stroke", C.surface).attr("stroke-width", 2);
        }
        n.append("circle").attr("class", "sel-ring").attr("r", 9).attr("fill", "none").attr("stroke", C.ink).attr("stroke-width", 1.5).attr("opacity", 0);
      });
      // selective labels, greedy, no collisions
      items.filter((m) => m.short && lensMatch(m)).forEach((m) => {
        const w = m.short.length * 5.6 + 6;
        const lx = Math.min(Math.max(m._x, w / 2), iw - w / 2);
        const ly = top + m._y - 9;
        if (placedLabels.some((p) => Math.abs(p.x - lx) < (p.w + w) / 2 && Math.abs(p.y - ly) < 11)) return;
        placedLabels.push({ x: lx, y: ly, w });
        lane.append("text").attr("x", lx).attr("y", m._y - 9).attr("text-anchor", "middle").attr("font-size", 9.8).attr("fill", C.ink)
          .attr("paint-order", "stroke").attr("stroke", m.status === "future" ? C.future : C.surface).attr("stroke-width", 3).attr("pointer-events", "none").text(m.short);
      });
    });
    highlightSel();
  }

  const rungName = (id) => (state.data.rungs.find((r) => r.id === id) || {}).label || id;

  function highlightSel() {
    d3.selectAll("#dt-river g.ms .sel-ring").attr("opacity", (m) => (m.id === state.m ? 1 : 0));
  }

  function renderInspector() {
    const el = document.getElementById("dt-inspector");
    const d = state.data;
    let m = d.milestones.find((x) => x.id === state.m && (state.d === "all" || x.domain === state.d));
    if (!m) {
      el.innerHTML = `<div class="dt-insp-empty"><div class="dt-insp-hint">Select a marker to see what happened, why it mattered and the source. The six rungs of the intervention ladder:</div>${d.rungs.map((r) => `<div class="dt-rung"><b>${esc(r.label)}</b> ${esc(r.text)}</div>`).join("")}</div>`;
      return;
    }
    const dom = d.domains.find((x) => x.id === m.domain);
    const when = m.status === "future" ? `Expected ~${m.y} · plausible ${m.y_lo}–${m.y_hi} · confidence ${esc(m.conf)}` : yearText(m.y);
    el.innerHTML = `
      <div class="dt-insp-k"><span class="dt-sw" style="background:${dom.colour}"></span>${esc(dom.label)} · ${esc(rungName(m.rung))} · ${when}</div>
      <h4>${esc(m.name)}</h4>
      <p style="margin:0 0 8px">${esc(m.note)}</p>
      <div class="dt-insp-tags">${pill(m.basis)} ${m.ai ? '<span class="pill pill-ochre">AI-driven</span>' : ""} ${m.hybrid ? '<span class="pill pill-sage">hybrid</span>' : ""} ${m.setback ? '<span class="pill pill-terracotta">setback</span>' : ""} ${link(m.src)}</div>`;
  }

  /* ------------------------------------------------------------------ Then / Now / Next */
  function renderEras(shown) {
    const d = state.data;
    const col = (title, items, cls) => `<div class="dt-era ${cls}"><div class="dt-era-h">${title}</div>${items.map(([h, t]) => `<div class="dt-era-item"><b>${esc(h)}</b><span>${esc(t)}</span></div>`).join("")}</div>`;
    document.getElementById("dt-eras").innerHTML = shown.map((dom) => {
      const e = d.eras[dom.id];
      return `<div class="dt-era-block">
        <div class="dt-era-title"><span class="dt-sw" style="background:${dom.colour}"></span>${esc(dom.label)}</div>
        <div class="dt-era-grid">${col("How it used to be", e.then, "then")}${col("What is happening now", e.now, "now")}${col("What to expect (editorial)", e.next, "next")}</div>
        <div class="dt-unsolved"><b>Still unsolved:</b> ${esc(e.unsolved)}</div>
      </div>`;
    }).join("");
  }

  /* ------------------------------------------------------------------ Chart 2: solvability matrix */
  function renderMatrix(el, shown) {
    const d = state.data;
    const host = d3.select(el);
    host.selectAll("*").remove();
    const ids = new Set(shown.map((x) => x.id));
    const rows = d.conditions.filter((c) => ids.has(c.domain));
    const rungs = d.rungs;
    const key = state.h === "2035" ? "v35" : "v26";
    const cellW = 128, cellH = 30, gap = 2;
    const margin = { top: 34, right: 10, bottom: 8, left: 262 };
    // group spacing
    let yPos = 0; const ys = []; let lastDom = null;
    rows.forEach((r) => { if (lastDom && r.domain !== lastDom) yPos += 14; ys.push(yPos); yPos += cellH + gap; lastDom = r.domain; });
    const width = margin.left + rungs.length * (cellW + gap) + margin.right;
    const height = margin.top + yPos + margin.bottom;
    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`).attr("role", "img").attr("aria-label", `Solvability matrix, ${state.h}`);
    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);
    rungs.forEach((r, i) => g.append("text").attr("x", i * (cellW + gap) + cellW / 2).attr("y", -12).attr("text-anchor", "middle").attr("font-size", 11.5).attr("font-weight", 600).attr("fill", C.ink2).text(r.short).append("title").text(r.label + ": " + r.text));
    const short = ["None", "Lab", "Trials", "Approved", "Routine"];
    rows.forEach((row, ri) => {
      const y = ys[ri];
      g.append("rect").attr("x", -margin.left + 2).attr("y", y + 6).attr("width", 3).attr("height", cellH - 12).attr("rx", 1.5).attr("fill", colourOf(row.domain));
      g.append("text").attr("x", -margin.left + 12).attr("y", y + 13).attr("font-size", 11.5).attr("font-weight", 600).attr("fill", C.ink).text(row.name);
      g.append("text").attr("x", -margin.left + 12).attr("y", y + 25).attr("font-size", 9.5).attr("fill", C.muted).text(row.people.length > 52 ? row.people.slice(0, 50) + "…" : row.people);
      rungs.forEach((r, ci) => {
        const cell = row.cells[r.id];
        const cx = ci * (cellW + gap);
        const cg = g.append("g").attr("transform", `translate(${cx},${y})`);
        if (!cell) {
          cg.append("rect").attr("width", cellW).attr("height", cellH).attr("rx", 4).attr("fill", "url(#dt-hatch)").attr("stroke", C.border);
          return;
        }
        const v = cell[key];
        const up = state.h === "2035" && cell.v35 > cell.v26;
        cg.append("rect").attr("width", cellW).attr("height", cellH).attr("rx", 4).attr("fill", SEQ[v]).attr("stroke", up ? C.ink : "none").attr("stroke-width", up ? 1.5 : 0);
        cg.append("text").attr("x", 8).attr("y", cellH / 2 + 4).attr("font-size", 10.5).attr("font-family", "JetBrains Mono, monospace").attr("fill", v >= 3 ? "#FAF8F3" : C.ink).text(`${v} ${short[v]}${up ? "  ▲" : ""}`);
        cg.append("rect").attr("width", cellW).attr("height", cellH).attr("fill", "transparent").style("cursor", "default")
          .on("mouseover", (ev) => tip.showTip(ev, `<strong>${esc(row.name)} · ${esc(r.label)}</strong><div class="tip-meta">2026: ${cell.v26} ${short[cell.v26]} → 2035: ${cell.v35} ${short[cell.v35]}</div>${esc(cell.ex)}<div style="margin-top:4px;opacity:.7">editorial judgement</div>`))
          .on("mousemove", tip.moveTip).on("mouseout", tip.hideTip);
      });
    });
    const defs = svg.append("defs");
    const pat = defs.append("pattern").attr("id", "dt-hatch").attr("width", 6).attr("height", 6).attr("patternUnits", "userSpaceOnUse").attr("patternTransform", "rotate(45)");
    pat.append("rect").attr("width", 6).attr("height", 6).attr("fill", C.surface);
    pat.append("line").attr("x1", 0).attr("y1", 0).attr("x2", 0).attr("y2", 6).attr("stroke", C.border).attr("stroke-width", 1.5);
  }

  /* ------------------------------------------------------------------ AI jobs, limits, hybrids */
  function renderAI(shown) {
    const d = state.data;
    const lab = ["", "research", "trials", "early products", "routine"];
    document.getElementById("dt-ai").innerHTML = `<div class="dt-ai">${d.ai_jobs.map((j) => `
      <div class="dt-ai-row">
        <div class="dt-ai-job"><b>${esc(j.job)}</b>
          <div class="dt-meter" title="maturity ${j.maturity}/4: ${lab[j.maturity]}">${[1, 2, 3, 4].map((i) => `<span class="${i <= j.maturity ? "on" : ""}"></span>`).join("")}<em>${lab[j.maturity]}</em></div></div>
        <div class="dt-ai-cells">${shown.map((dom) => `<div><span class="dt-sw" style="background:${dom.colour}"></span>${esc(j[dom.id])}</div>`).join("")}</div>
      </div>`).join("")}</div><div class="da-note" style="margin-top:6px">Maturity is an editorial judgement.</div>`;
    document.getElementById("dt-ai-limits").innerHTML = d.ai_limits.map((l) => `<div class="dt-limit"><b>${esc(l.title)}</b><span>${esc(l.text)}</span></div>`).join("");
  }

  function renderHybrids(shown) {
    const ids = new Set(shown.map((x) => x.id));
    document.getElementById("dt-hybrids").innerHTML = state.data.hybrids.filter((h) => ids.has(h.domain)).map((h) => `
      <div class="dt-hyb" style="border-top-color:${colourOf(h.domain)}">
        <div class="dt-hyb-n">${esc(h.name)}</div>
        <div class="dt-hyb-m">${esc(h.mix)}</div>
        <div class="dt-hyb-s">${esc(h.status)}</div>
      </div>`).join("");
  }

  /* ------------------------------------------------------------------ Chart 3: Neuralink count + promise drift */
  const parseYM = d3.timeParse("%Y-%m");

  function renderNeuralinkCount(el) {
    const pts = state.data.neuralink.count.map((p) => ({ t: parseYM(p.ym), n: p.n, ym: p.ym }));
    const host = d3.select(el); host.selectAll("*").remove();
    const width = 540, height = 270, m = { top: 16, right: 20, bottom: 30, left: 40 };
    const iw = width - m.left - m.right, ih = height - m.top - m.bottom;
    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`).attr("role", "img").attr("aria-label", "Neuralink cumulative implants by month, 2022 to 2026");
    const g = svg.append("g").attr("transform", `translate(${m.left},${m.top})`);
    const x = d3.scaleTime().domain([parseYM("2022-01"), parseYM("2027-01")]).range([0, iw]);
    const y = d3.scaleLinear().domain([0, 35]).range([ih, 0]);
    y.ticks(5).forEach((t) => g.append("line").attr("x1", 0).attr("x2", iw).attr("y1", y(t)).attr("y2", y(t)).attr("stroke", C.border).attr("stroke-dasharray", t ? "2,4" : null));
    g.append("g").attr("transform", `translate(0,${ih})`).call(d3.axisBottom(x).ticks(d3.timeYear.every(1)).tickFormat(d3.timeFormat("%Y")).tickSize(0).tickPadding(8))
      .call((a) => a.select(".domain").remove()).selectAll("text").attr("font-family", "JetBrains Mono, monospace").attr("font-size", 10).attr("fill", C.muted);
    g.append("g").call(d3.axisLeft(y).ticks(5).tickSize(0).tickPadding(6)).call((a) => a.select(".domain").remove())
      .selectAll("text").attr("font-family", "JetBrains Mono, monospace").attr("font-size", 10).attr("fill", C.muted);
    // events
    // [date, label, anchor side, label y]
    const ev = [["2022-03", "FDA rejects first application (reported)", "start", 10], ["2023-05", "FDA allows first human trial", "start", 26], ["2026-03", "China approves NEO", "end", 10], ["2026-11", "LINK pivotal trial cleared", "end", ih - 34]];
    ev.forEach(([ym, lab, anchor, ly]) => {
      const xx = x(parseYM(ym));
      g.append("line").attr("x1", xx).attr("x2", xx).attr("y1", 0).attr("y2", ih).attr("stroke", C.strong).attr("stroke-dasharray", "3,3");
      g.append("text").attr("x", xx + (anchor === "end" ? -4 : 4)).attr("y", ly).attr("text-anchor", anchor).attr("font-size", 9.5).attr("fill", C.ink2)
        .attr("paint-order", "stroke").attr("stroke", C.surface).attr("stroke-width", 3).text(lab);
    });
    const line = d3.line().x((p) => x(p.t)).y((p) => y(p.n)).curve(d3.curveStepAfter);
    const ext = pts.concat([{ t: parseYM("2026-12"), n: pts[pts.length - 1].n }]);
    g.append("path").datum(ext).attr("d", line).attr("fill", "none").attr("stroke", colourOf("locomotor")).attr("stroke-width", 2);
    const dots = g.selectAll("g.p").data(pts).enter().append("g").attr("transform", (p) => `translate(${x(p.t)},${y(p.n)})`)
      .on("mouseover", (e, p) => tip.showTip(e, `<strong>${p.n}${p.ym === "2026-11" ? "+" : ""} people implanted</strong><div class="tip-meta">${p.ym} · company or secondary report</div>`))
      .on("mousemove", tip.moveTip).on("mouseout", tip.hideTip);
    dots.append("circle").attr("r", 10).attr("fill", "transparent");
    dots.append("circle").attr("r", 4.5).attr("fill", colourOf("locomotor")).attr("stroke", C.surface).attr("stroke-width", 2);
    dots.filter((p) => [1, 12, 21, 30].includes(p.n)).append("text").attr("x", -7).attr("y", -6).attr("text-anchor", "end").attr("font-size", 10).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.ink)
      .attr("paint-order", "stroke").attr("stroke", C.surface).attr("stroke-width", 3).text((p) => (p.ym === "2026-11" ? "30+" : p.n));
    g.append("text").attr("x", 4).attr("y", ih - 8).attr("font-size", 10).attr("fill", C.muted).text("Nov 2022: zero humans");
  }

  function renderPromises(el) {
    const pr = state.data.neuralink.promises;
    const host = d3.select(el); host.selectAll("*").remove();
    const width = 540, height = 270, m = { top: 22, right: 20, bottom: 30, left: 20 };
    const iw = width - m.left - m.right;
    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`).attr("role", "img").attr("aria-label", "Neuralink promised dates versus delivered dates");
    const g = svg.append("g").attr("transform", `translate(${m.left},${m.top})`);
    const x = d3.scaleTime().domain([parseYM("2019-01"), parseYM("2027-06")]).range([0, iw]);
    const ih = height - m.top - m.bottom;
    d3.timeYear.range(parseYM("2019-01"), parseYM("2027-06")).forEach((t) => g.append("line").attr("x1", x(t)).attr("x2", x(t)).attr("y1", 0).attr("y2", ih).attr("stroke", C.border).attr("stroke-dasharray", "2,4"));
    g.append("g").attr("transform", `translate(0,${ih})`).call(d3.axisBottom(x).ticks(d3.timeYear.every(1)).tickFormat(d3.timeFormat("%Y")).tickSize(0).tickPadding(8))
      .call((a) => a.select(".domain").remove()).selectAll("text").attr("font-family", "JetBrains Mono, monospace").attr("font-size", 10).attr("fill", C.muted);
    const now = parseYM("2026-11");
    g.append("line").attr("x1", x(now)).attr("x2", x(now)).attr("y1", 0).attr("y2", ih).attr("stroke", C.ink).attr("stroke-width", 1);
    g.append("text").attr("x", x(now) - 4).attr("y", -8).attr("text-anchor", "end").attr("font-size", 9.5).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.ink).text("now");
    const rowH = ih / pr.length;
    pr.forEach((p, i) => {
      const yy = i * rowH + rowH / 2 + 4;
      const said = x(parseYM(p.said)), tgt = x(parseYM(p.target)), act = p.actual ? x(parseYM(p.actual)) : x(now);
      g.append("text").attr("x", 0).attr("y", yy - 16).attr("font-size", 11).attr("font-weight", 600).attr("fill", C.ink).text(`“${p.claim}” (said ${p.said})`);
      g.append("line").attr("x1", said).attr("x2", tgt).attr("y1", yy).attr("y2", yy).attr("stroke", C.strong).attr("stroke-width", 1.5).attr("stroke-dasharray", "2,3");
      g.append("line").attr("x1", tgt).attr("x2", act).attr("y1", yy).attr("y2", yy).attr("stroke", "#C0553A").attr("stroke-width", 3).attr("stroke-linecap", "round").attr("stroke-dasharray", p.actual ? null : "5,3");
      g.append("circle").attr("cx", said).attr("cy", yy).attr("r", 3.5).attr("fill", C.muted);
      g.append("circle").attr("cx", tgt).attr("cy", yy).attr("r", 5.5).attr("fill", C.surface).attr("stroke", C.ink2).attr("stroke-width", 2);
      if (p.actual) g.append("circle").attr("cx", act).attr("cy", yy).attr("r", 5.5).attr("fill", "#C0553A").attr("stroke", C.surface).attr("stroke-width", 2);
      else g.append("path").attr("d", `M${act - 1},${yy - 5}L${act + 7},${yy}L${act - 1},${yy + 5}Z`).attr("fill", "#C0553A");
      g.append("text").attr("x", 0).attr("y", yy + 19).attr("font-size", 10).attr("fill", C.ink2).text(p.outcome);
    });
    const lg = g.append("g").attr("transform", "translate(0,-10)");
    lg.append("circle").attr("cx", 3).attr("cy", -3).attr("r", 3.5).attr("fill", C.muted);
    lg.append("text").attr("x", 10).attr("y", 0).attr("font-size", 9.5).attr("fill", C.ink2).text("said");
    lg.append("circle").attr("cx", 46).attr("cy", -3).attr("r", 4.5).attr("fill", C.surface).attr("stroke", C.ink2).attr("stroke-width", 2);
    lg.append("text").attr("x", 55).attr("y", 0).attr("font-size", 9.5).attr("fill", C.ink2).text("promised date");
    lg.append("line").attr("x1", 128).attr("x2", 146).attr("y1", -3).attr("y2", -3).attr("stroke", "#C0553A").attr("stroke-width", 3);
    lg.append("text").attr("x", 151).attr("y", 0).attr("font-size", 9.5).attr("fill", C.ink2).text("delay to delivery (dashed: still waiting)");
  }

  function renderBCI() {
    document.getElementById("dt-bci").innerHTML = `<thead><tr><th>Who</th><th>Approach</th><th>Status (Nov 2026)</th><th>People</th><th>Basis</th></tr></thead><tbody>${state.data.bci
      .map((b) => `<tr><td><b>${esc(b.org)}</b></td><td>${esc(b.approach)}</td><td>${esc(b.status)}</td><td class="mono-cell">${esc(b.people)}</td><td>${pill(b.basis)} ${link(b.src, "↗")}</td></tr>`).join("")}</tbody>`;
  }

  function renderExo() {
    const money = (v) => "US$" + d3.format(",")(v);
    document.getElementById("dt-exo").innerHTML = state.data.exo.map((e) => `
      <div class="dt-exo-card">
        <div class="dt-exo-cls">${esc(e.cls)}</div>
        <div class="dt-exo-price">${e.price_usd ? `${money(e.price_usd[0])}–${money(e.price_usd[1])}` : "price not public"} · ${esc(e.weight_kg)} kg</div>
        <div class="dt-exo-row"><b>Examples</b> ${esc(e.example)}</div>
        <div class="dt-exo-row"><b>Who it is for</b> ${esc(e.who)}</div>
        <div class="dt-exo-row"><b>Evidence</b> ${esc(e.evidence)}</div>
        <div>${pill(e.basis)}</div>
      </div>`).join("");
  }

  /* ------------------------------------------------------------------ Chart 4: reach ladder (log) */
  function renderReach(el, shown) {
    const ids = new Set(shown.map((x) => x.id));
    const rows = state.data.reach.filter((r) => ids.has(r.domain)).sort((a, b) => a.people - b.people);
    const host = d3.select(el); host.selectAll("*").remove();
    const rowH = 28, width = 560, m = { top: 10, right: 58, bottom: 34, left: 214 };
    const height = m.top + m.bottom + rows.length * rowH;
    const iw = width - m.left - m.right;
    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`).attr("role", "img").attr("aria-label", "People reached by each technology, log scale");
    const g = svg.append("g").attr("transform", `translate(${m.left},${m.top})`);
    const x = d3.scaleLog().domain([10, 1e10]).range([0, iw]);
    const ih = rows.length * rowH;
    [10, 100, 1e3, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9, 1e10].forEach((t, ti) => {
      g.append("line").attr("x1", x(t)).attr("x2", x(t)).attr("y1", 0).attr("y2", ih).attr("stroke", C.border).attr("stroke-dasharray", "2,4");
      if (ti % 2 === 0) g.append("text").attr("x", x(t)).attr("y", ih + 14).attr("text-anchor", "middle").attr("font-size", 9.5).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.muted).text(fmtPeople(t));
    });
    g.append("text").attr("x", iw / 2).attr("y", ih + 30).attr("text-anchor", "middle").attr("font-size", 10.5).attr("fill", C.muted).text("people reached (log scale)");
    rows.forEach((r, i) => {
      const yy = i * rowH + rowH / 2;
      const row = g.append("g")
        .on("mouseover", (e) => tip.showTip(e, `<strong>${esc(r.name)}</strong><div class="tip-meta">~${fmtPeople(r.people)} · ${esc(r.basis)}</div>${esc(r.note)}`))
        .on("mousemove", tip.moveTip).on("mouseout", tip.hideTip);
      row.append("rect").attr("x", -m.left).attr("y", yy - rowH / 2).attr("width", width).attr("height", rowH).attr("fill", "transparent");
      row.append("text").attr("x", -10).attr("y", yy + 4).attr("text-anchor", "end").attr("font-size", 11).attr("fill", C.ink).text(r.name);
      row.append("line").attr("x1", 0).attr("x2", x(r.people)).attr("y1", yy).attr("y2", yy).attr("stroke", colourOf(r.domain)).attr("stroke-width", 2).attr("opacity", 0.55);
      row.append("circle").attr("cx", x(r.people)).attr("cy", yy).attr("r", 5.5).attr("fill", colourOf(r.domain)).attr("stroke", C.surface).attr("stroke-width", 2);
      row.append("text").attr("x", x(r.people) + 9).attr("y", yy + 4).attr("font-size", 10).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.ink2).text("~" + fmtPeople(r.people));
    });
  }

  function renderUnreached(el, shown) {
    const ids = new Set(shown.map((x) => x.id));
    const rows = state.data.unreached.filter((r) => ids.has(r.domain)).sort((a, b) => b.people - a.people);
    const host = d3.select(el); host.selectAll("*").remove();
    const rowH = 54, width = 560, m = { top: 8, right: 66, bottom: 10, left: 8 };
    const height = m.top + m.bottom + rows.length * rowH;
    const iw = width - m.left - m.right;
    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`).attr("role", "img").attr("aria-label", "People without access to established low-cost fixes");
    const g = svg.append("g").attr("transform", `translate(${m.left},${m.top})`);
    const x = d3.scaleLinear().domain([0, d3.max(rows, (r) => r.people) || 1]).range([0, iw]);
    rows.forEach((r, i) => {
      const yy = i * rowH;
      const row = g.append("g")
        .on("mouseover", (e) => tip.showTip(e, `<strong>${esc(r.name)}</strong><div class="tip-meta">~${fmtPeople(r.people)} · ${esc(r.basis)}</div>Fix: ${esc(r.fix)}`))
        .on("mousemove", tip.moveTip).on("mouseout", tip.hideTip);
      row.append("text").attr("x", 0).attr("y", yy + 13).attr("font-size", 11.5).attr("font-weight", 600).attr("fill", C.ink).text(r.name);
      row.append("rect").attr("x", 0).attr("y", yy + 20).attr("width", iw).attr("height", 12).attr("rx", 4).attr("fill", C.alt);
      row.append("rect").attr("x", 0).attr("y", yy + 20).attr("width", Math.max(4, x(r.people))).attr("height", 12).attr("rx", 4).attr("fill", colourOf(r.domain));
      row.append("text").attr("x", Math.max(4, x(r.people)) + 6).attr("y", yy + 30).attr("font-size", 10.5).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.ink).text("~" + fmtPeople(r.people));
      row.append("text").attr("x", 0).attr("y", yy + 46).attr("font-size", 10).attr("fill", C.muted).text("Fix: " + r.fix);
    });
  }

  function renderIndia() {
    document.getElementById("dt-india").innerHTML = state.data.india.map((x) => `
      <div class="dt-india-card"><div class="dt-india-t">${esc(x.title)}</div><p>${esc(x.text)}</p><div>${pill(x.basis)} ${link(x.src)}</div></div>`).join("");
  }

  function renderMilestoneTable(shown) {
    const ids = new Set(shown.map((x) => x.id));
    const rows = state.data.milestones.filter((m) => ids.has(m.domain)).slice().sort((a, b) => a.domain.localeCompare(b.domain) || a.y - b.y);
    document.getElementById("dt-mtable").innerHTML = `<thead><tr><th>Year</th><th>Disability</th><th>Rung</th><th>Milestone</th><th>Basis</th></tr></thead><tbody>${rows
      .map((m) => `<tr><td class="mono-cell">${m.status === "future" ? `~${m.y} (${m.y_lo}–${m.y_hi})` : yearText(m.y)}</td><td>${esc(m.domain)}</td><td>${esc(rungName(m.rung))}</td><td><b>${esc(m.name)}</b><div class="dt-tnote">${esc(m.note)}</div></td><td>${pill(m.basis)} ${link(m.src, "↗")}</td></tr>`).join("")}</tbody>`;
  }

  async function boot() {
    try {
      const res = await fetch("/api/disability-tech");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      state.data = await res.json();
      if (!["all", ...state.data.domains.map((d) => d.id)].includes(state.d)) state.d = "all";
      if (!["2026", "2035"].includes(state.h)) state.h = "2026";
      if (!["all", "ai", "hybrid", "setback"].includes(state.lens)) state.lens = "all";
      renderStats();
      render();
    } catch (err) {
      showError("Could not load the disability tech data: " + err.message);
      document.getElementById("footer-status").textContent = "load error";
    }
  }
  boot();
})();
