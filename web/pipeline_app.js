/* Sub-Dashboard 11: Winners & Failures, who paid for whom (/pipeline).
 * Data: /api/pipeline (scripts/fetch_pipeline.py: ClinicalTrials.gov + openFDA; medicineatlas/pipeline.py: FY2025 product revenue).
 * URL state: ?c=<all|company>&st=<all|approved|discontinued|active|lifecycle>&ph=<all|P1|P2|P3>&q=<text>&sort=<cost|patients|first|last|trials>&mx=<clinical|full|capital>
 * Status colours validated (dataviz validator, #F2EFE8 and #EBE7DE); approved↔discontinued sits at the CVD floor,
 * so status is also carried by shape: filled dot = approved, cross = discontinued, ring = active, small grey dot = lifecycle. */
(function () {
  "use strict";

  const C = { ink: "#1F272D", ink2: "#4C5760", muted: "#6C767E", border: "#D3CEC2", strong: "#B8B2A4", surface: "#F2EFE8", alt: "#EBE7DE" };
  const ST = {
    approved: { label: "Approved (new molecule)", colour: "#22916C", pill: "pill-teal" },
    discontinued: { label: "Discontinued (inferred)", colour: "#C0553A", pill: "pill-terracotta" },
    active: { label: "Still in trials", colour: "#4A62B0", pill: "pill-indigo" },
    lifecycle: { label: "Lifecycle (already approved before these trials)", colour: "#8C8577", pill: "pill-ochre" },
  };
  const ORIGIN = { "in-house": "#22916C", acquired: "#4A62B0", licensed: "#4A62B0", partnered: "#4A62B0" };
  const tip = window.AtlasCharts;
  const PAGE = 60;

  const params = new URLSearchParams(window.location.search);
  const state = {
    data: null,
    c: params.get("c") || "all",
    st: params.get("st") || "all",
    ph: params.get("ph") || "all",
    q: params.get("q") || "",
    sort: params.get("sort") || "cost",
    mx: params.get("mx") || "clinical",
    shown: PAGE,
  };

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  const money = (b) => (b == null || isNaN(b) ? "—" : b >= 1 ? `$${b >= 100 ? b.toFixed(0) : b.toFixed(1)}B` : `$${Math.round(b * 1000)}M`);
  const mult = () => (state.data.multipliers.find((m) => m.id === state.mx) || state.data.multipliers[0]).x;
  const statusOf = (x) => (x.status === "approved" && x.preexisting ? "lifecycle" : x.status);
  const costB = (x) => (x.cost_usd / 1e9) * mult();
  const ctgov = (code) => `https://clinicaltrials.gov/search?intr=${encodeURIComponent(code)}`;

  function showError(msg) {
    const el = document.getElementById("global-alert");
    el.textContent = msg;
    el.hidden = !msg;
  }

  function syncURL() {
    const p = new URLSearchParams();
    if (state.c !== "all") p.set("c", state.c);
    if (state.st !== "all") p.set("st", state.st);
    if (state.ph !== "all") p.set("ph", state.ph);
    if (state.q) p.set("q", state.q);
    if (state.sort !== "cost") p.set("sort", state.sort);
    if (state.mx !== "clinical") p.set("mx", state.mx);
    history.replaceState(null, "", `${window.location.pathname}${p.toString() ? "?" + p : ""}`);
  }

  const companies = () => state.data.companies.filter((c) => state.c === "all" || c.id === state.c);
  function allRows() {
    return companies().flatMap((c) => c.candidates.map((x) => ({ ...x, company: c.id, companyName: c.name, st: statusOf(x) })));
  }
  function matches(x) {
    if (state.st !== "all" && x.st !== state.st) return false;
    if (state.ph !== "all" && x.phase_max !== state.ph) return false;
    const q = state.q.trim().toLowerCase();
    if (!q) return true;
    const hay = [x.code, ...(x.aliases || []), x.inn, ...(x.names || []), ...(x.conditions || []), ...(x.why_stopped || []), x.companyName,
      x.approval ? x.approval.brand : ""].join(" ").toLowerCase();
    return q.split(/\s+/).every((w) => hay.includes(w));
  }

  // per-company coverage maths
  function coverage(c) {
    const cand = c.candidates.map((x) => ({ ...x, st: statusOf(x) }));
    const byCode = {};
    cand.forEach((x) => [x.code, ...(x.aliases || [])].forEach((k) => (byCode[k] = x)));
    const fail = cand.filter((x) => x.st === "discontinued");
    const wins = cand.filter((x) => x.st === "approved");
    const F = fail.reduce((s, x) => s + costB(x), 0);
    const S = wins.reduce((s, x) => s + costB(x), 0);
    const m = c.margin2025 || 0.75;
    const products = c.products.map((p) => {
      const linked = p.codes.map((k) => byCode[k]).filter(Boolean);
      const own = [...new Set(linked)].reduce((s, x) => s + costB(x), 0);
      return { ...p, gp: p.rev * m, linked, own, covers: F ? (p.rev * m) / F : null };
    });
    const listedRev = products.reduce((s, p) => s + p.rev, 0);
    const otherRev = Math.max(0, (c.rev2025 || 0) - listedRev);
    const nDec = fail.length, nWin = wins.length;
    return { F, S, m, products, otherRev, gpAll: (c.rev2025 || 0) * m, nDec, nWin, nAct: cand.filter((x) => x.st === "active").length,
      rate: nWin + nDec ? nWin / (nWin + nDec) : null, perWin: nWin ? (F + S) / nWin : null };
  }

  /* ------------------------------------------------------------------ layout */
  function render() {
    const d = state.data;
    const el = document.getElementById("view-pl");
    const btn = (k, v, lab, cur) => `<button class="lens-btn ${cur === v ? "active" : ""}" data-${k}="${v}">${lab}</button>`;
    el.innerHTML = `
      <div class="story-lead">
        <div>
          <div class="story-kicker">Sub-Dashboard 11 · ClinicalTrials.gov + openFDA + FY2025 results releases · built ${esc(d.built)}</div>
          <h2>Roughly one in ten candidates that reach people gets approved. The winners pay for the rest, and a few pay for most of it.</h2>
          <p>Each row below is a molecule a company put into human trials under its own research code. It is <strong>approved</strong>, <strong>discontinued</strong> (inferred: no trial running, none started recently, no FDA approval), or <strong>still in trials</strong>. Each has a ballpark trial cost: enrolled patients × the average per-patient cost for that phase. The charts then set the visible cost of the failures against what the winners earned in 2025. Search for a code (PF-04950615), a name (solanezumab), a disease or a reason for stopping (futility).</p>
        </div>
        <div class="story-callout" id="pl-callout"></div>
      </div>

      <div class="controls-panel">
        <div class="ctrl-group" style="flex:1 1 380px"><label>Company</label><div class="lens-bar" style="margin-bottom:0">${btn("c", "all", "All four", state.c)}${d.companies.map((c) => btn("c", c.id, esc(c.name), state.c)).join("")}</div></div>
        <div class="ctrl-group" style="flex:1 1 380px"><label>Failure cost counts</label><div class="lens-bar" style="margin-bottom:0">${d.multipliers.map((m) => `<button class="lens-btn ${state.mx === m.id ? "active" : ""}" data-mx="${m.id}" title="${esc(m.why)}">${esc(m.label)} ×${m.x}</button>`).join("")}</div></div>
      </div>

      <div class="card">
        <div class="card-head">
          <div><h3>Who paid for whom: one year of each winner against all visible failures</h3>
          <p class="card-sub">Top bar: estimated trial cost of every discontinued candidate since about 2000 (× the multiplier above). Bottom bar: FY2025 gross profit by product. Green products came from the company's own coded pipeline, blue ones were bought or partnered late, grey is everything else. Hover for details.</p></div>
        </div>
        <div class="pl-cover" id="pl-cover"></div>
      </div>

      <div class="card">
        <div class="card-head">
          <div><h3>The graveyard and the winners</h3><p class="card-sub">Each mark is a candidate: horizontal position is the year it first entered trials, height is its estimated trial cost (log scale). Shape and colour show its fate. Click a mark to find it in the list.</p></div>
          <span class="viz-tag" id="pl-count"></span>
        </div>
        <div class="dt-legend" id="pl-legend"></div>
        <div class="viz-box" id="pl-swarm" style="min-height:300px"></div>
      </div>

      <div class="card">
        <div class="card-head">
          <div><h3>Searchable list</h3><p class="card-sub">Filter, search and sort. Costs follow the multiplier above. Every code links to its ClinicalTrials.gov records.</p></div>
        </div>
        <div class="pl-filters">
          <input type="search" id="pl-q" placeholder="Search code, name, disease, reason stopped…" value="${esc(state.q)}" aria-label="Search candidates">
          <div class="lens-bar" style="margin:0">${btn("st", "all", "All", state.st)}${Object.entries(ST).map(([k, v]) => btn("st", k, v.label.split(" (")[0], state.st)).join("")}</div>
          <div class="lens-bar" style="margin:0">${btn("ph", "all", "Any phase", state.ph)}${btn("ph", "P1", "Reached P1", state.ph)}${btn("ph", "P2", "Reached P2", state.ph)}${btn("ph", "P3", "Reached P3", state.ph)}</div>
          <label class="pl-sort">Sort <select id="pl-sort">${[["cost", "Estimated cost"], ["patients", "Patients"], ["trials", "Trials"], ["first", "First trial (newest)"], ["last", "Last activity (newest)"]].map(([v, l]) => `<option value="${v}" ${state.sort === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>
        </div>
        <div class="data-table-wrap"><table class="da-table dt-table pl-table" id="pl-table"></table></div>
        <div class="pl-more" id="pl-more"></div>
      </div>

      <div class="card">
        <div class="card-head"><div><h3>The winners, product by product</h3><p class="card-sub">FY2025 revenue from each company's full-year results release; gross profit at the company's FY2025 gross margin (SEC filings). “Covers” = how many times one year of that product's gross profit pays for all the company's visible failures.</p></div></div>
        <div class="data-table-wrap"><table class="da-table dt-table" id="pl-products"></table></div>
      </div>

      <div class="card">
        <div class="card-head"><div><h3>How this was built, and what it misses</h3><p class="card-sub">Per-patient costs (2018 $, all therapeutic areas): Phase 1 $${d.per_patient_2018.PHASE1.toLocaleString()}, Phase 2 $${d.per_patient_2018.PHASE2.toLocaleString()}, Phase 3 $${d.per_patient_2018.PHASE3.toLocaleString()} (<a href="${esc(d.sources.sertkaya)}" target="_blank" rel="noopener">Sertkaya et al. 2024</a>), ×${d.cpi} for 2025 dollars. Trials: <a href="${esc(d.sources.ctgov)}" target="_blank" rel="noopener">ClinicalTrials.gov API</a>. Approvals: <a href="${esc(d.sources.openfda)}" target="_blank" rel="noopener">openFDA Drugs@FDA</a> plus a hand map for vaccines. The financial side is on <a href="/medicine-atlas/pharma-rd">Sub-10 · Pharma True R&amp;D</a>.</p></div></div>
        <ul class="pl-caveats">${d.caveats.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>
      </div>
    `;

    el.querySelectorAll("[data-c]").forEach((b) => b.addEventListener("click", () => { state.c = b.dataset.c; state.shown = PAGE; syncURL(); render(); }));
    el.querySelectorAll("[data-mx]").forEach((b) => b.addEventListener("click", () => { state.mx = b.dataset.mx; syncURL(); render(); }));
    el.querySelectorAll("[data-st]").forEach((b) => b.addEventListener("click", () => { state.st = b.dataset.st; state.shown = PAGE; syncURL(); render(); }));
    el.querySelectorAll("[data-ph]").forEach((b) => b.addEventListener("click", () => { state.ph = b.dataset.ph; state.shown = PAGE; syncURL(); render(); }));
    document.getElementById("pl-sort").addEventListener("change", (e) => { state.sort = e.target.value; syncURL(); renderTable(); });
    let t;
    document.getElementById("pl-q").addEventListener("input", (e) => {
      clearTimeout(t);
      t = setTimeout(() => { state.q = e.target.value; state.shown = PAGE; syncURL(); renderTable(); renderSwarm(); }, 180);
    });

    renderStats();
    renderCallout();
    renderCover();
    renderLegend();
    renderSwarm();
    renderTable();
    renderProducts();
    const n = allRows().length;
    document.getElementById("footer-status").textContent = `${n} candidates · ${companies().reduce((s, c) => s + c.studies, 0).toLocaleString()} trials · built ${d.built}`;
  }

  function renderStats() {
    const rows = allRows();
    const cnt = (s) => rows.filter((x) => x.st === s).length;
    const F = companies().reduce((s, c) => s + coverage(c).F, 0);
    document.getElementById("pl-stats").innerHTML = [
      ["Candidates", rows.length.toLocaleString()],
      ["Approved / discontinued", `${cnt("approved")} / ${cnt("discontinued")}`],
      ["Still in trials", cnt("active")],
      ["Visible failure cost", money(F)],
    ].map(([k, v]) => `<div class="stat-pill"><span class="stat-label">${esc(k)}</span><span class="stat-val">${v}</span></div>`).join("");
  }

  function renderCallout() {
    const cs = companies();
    const lines = cs.map((c) => {
      const cv = coverage(c);
      const top = cv.products.filter((p) => p.linked.length).sort((a, b) => b.gp - a.gp)[0];
      return `<div class="pl-co"><b>${esc(c.name)}</b>: ${cv.nWin} approved, ${cv.nDec} discontinued (${cv.rate != null ? Math.round(cv.rate * 100) + "% success" : "—"}); failures ≈ <b>${money(cv.F)}</b>.${top ? ` One year of ${esc(top.name.split(" (")[0])} ≈ <b>${top.covers.toFixed(1)}×</b> that.` : ""}</div>`;
    });
    document.getElementById("pl-callout").innerHTML = `<strong>Who paid for whom (${esc(state.data.multipliers.find((m) => m.id === state.mx).label.toLowerCase())})</strong>${lines.join("")}`;
  }

  /* ------------------------------------------------------------------ Chart: coverage bars */
  function renderCover() {
    const host = d3.select("#pl-cover"); host.selectAll("*").remove();
    const cs = companies();
    const cov = cs.map((c) => ({ c, cv: coverage(c) }));
    const maxV = d3.max(cov, ({ cv }) => Math.max(cv.F, cv.gpAll)) || 1;
    cov.forEach(({ c, cv }) => {
      const box = host.append("div").attr("class", "pl-cover-row");
      box.append("div").attr("class", "pl-cover-h").html(`${esc(c.name)} <span>${cv.nDec} failures · ${cv.nWin} new approvals · FY2025 gross margin ${(cv.m * 100).toFixed(0)}%</span>`);
      const width = 1100, height = 92, m = { top: 6, right: 120, bottom: 16, left: 150 };
      const iw = width - m.left - m.right;
      const svg = box.append("svg").attr("viewBox", `0 0 ${width} ${height}`).attr("role", "img").attr("aria-label", `${c.name}: failure cost versus FY2025 gross profit by product`);
      const g = svg.append("g").attr("transform", `translate(${m.left},${m.top})`);
      const x = d3.scaleLinear().domain([0, maxV]).range([0, iw]);
      const bh = 26;
      x.ticks(6).forEach((t) => {
        g.append("line").attr("x1", x(t)).attr("x2", x(t)).attr("y1", 0).attr("y2", bh * 2 + 10).attr("stroke", C.border).attr("stroke-dasharray", "2,4");
        g.append("text").attr("x", x(t)).attr("y", bh * 2 + 22).attr("text-anchor", "middle").attr("font-size", 9.5).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.muted).text(`$${t}B`);
      });
      // failures
      g.append("text").attr("x", -10).attr("y", bh / 2 + 4).attr("text-anchor", "end").attr("font-size", 11).attr("fill", C.ink).text("Visible failures (all years)");
      g.append("rect").attr("x", 0).attr("y", 0).attr("width", Math.max(2, x(cv.F))).attr("height", bh).attr("rx", 3).attr("fill", ST.discontinued.colour)
        .on("mouseover", (ev) => tip.showTip(ev, `<strong>${esc(c.name)}: discontinued candidates</strong><div class="tip-meta">${cv.nDec} candidates · ${money(cv.F)}</div>Trial footprint × per-patient cost${mult() !== 1 ? ` × ${mult()}` : ""}. Preclinical failures are not visible.`))
        .on("mousemove", tip.moveTip).on("mouseout", tip.hideTip);
      g.append("text").attr("x", x(cv.F) + 6).attr("y", bh / 2 + 4).attr("font-size", 10.5).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.ink).text(money(cv.F));
      // products
      const y2 = bh + 10;
      g.append("text").attr("x", -10).attr("y", y2 + bh / 2 + 4).attr("text-anchor", "end").attr("font-size", 11).attr("fill", C.ink).text("FY2025 gross profit");
      let run = 0;
      const segs = cv.products.slice().sort((a, b) => (b.linked.length > 0) - (a.linked.length > 0) || b.gp - a.gp)
        .concat([{ name: "Other products", gp: cv.otherRev * cv.m, rev: cv.otherRev, origin: "other", linked: [] }]);
      segs.forEach((p) => {
        const w = x(p.gp);
        const col = p.origin === "other" ? "#C9C2B3" : p.linked.length ? ORIGIN["in-house"] : ORIGIN.acquired;
        g.append("rect").attr("x", x(run)).attr("y", y2).attr("width", Math.max(0, w - 1.5)).attr("height", bh).attr("rx", 2).attr("fill", col)
          .attr("opacity", p.origin === "other" ? 1 : p.linked.length ? 1 : 0.75)
          .on("mouseover", (ev) => tip.showTip(ev, `<strong>${esc(p.name)}</strong><div class="tip-meta">FY2025 revenue ${money(p.rev)} · gross profit ≈ ${money(p.gp)}</div>${p.origin === "other" ? "Products not listed separately in the release" : `${esc(p.origin)}${p.note ? " · " + esc(p.note) : ""}${p.covers != null ? `<br>Covers <b>${p.covers.toFixed(2)}×</b> all visible failures` : ""}${p.linked.length ? `<br>Its own trials: ${money(p.own)}` : "<br>Not in the coded pipeline list (bought or partnered late)"}`}`))
          .on("mousemove", tip.moveTip).on("mouseout", tip.hideTip);
        if (w > 60 && p.origin !== "other") g.append("text").attr("x", x(run) + 5).attr("y", y2 + bh / 2 + 4).attr("font-size", 10).attr("fill", "#FAF8F3").attr("pointer-events", "none").text(p.name.split(" (")[0].split(" / ")[0].slice(0, Math.floor(w / 6.5)));
        run += p.gp;
      });
      g.append("text").attr("x", x(run) + 6).attr("y", y2 + bh / 2 + 4).attr("font-size", 10.5).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.ink).text(money(run));
      // failure line on product bar
      g.append("line").attr("x1", x(cv.F)).attr("x2", x(cv.F)).attr("y1", -2).attr("y2", y2 + bh + 3).attr("stroke", ST.discontinued.colour).attr("stroke-width", 1.5).attr("stroke-dasharray", "3,2");
    });
    const lg = host.append("div").attr("class", "dt-legend").style("margin-top", "4px");
    lg.html(`<span class="dt-lg"><span class="dt-sw" style="background:${ST.discontinued.colour}"></span>discontinued candidates (estimated trial cost)</span>
      <span class="dt-lg"><span class="dt-sw" style="background:${ORIGIN["in-house"]}"></span>product from the company's coded pipeline</span>
      <span class="dt-lg"><span class="dt-sw" style="background:${ORIGIN.acquired};opacity:.75"></span>product bought or partnered late</span>
      <span class="dt-lg"><span class="dt-sw" style="background:#C9C2B3"></span>other products</span>`);
  }

  /* ------------------------------------------------------------------ Chart: graveyard swarm */
  function renderLegend() {
    const sym = (k) => {
      const c = ST[k].colour;
      if (k === "discontinued") return `<path d="M-4,-4L4,4M4,-4L-4,4" stroke="${c}" stroke-width="2.4" stroke-linecap="round"/>`;
      if (k === "active") return `<circle r="4.2" fill="none" stroke="${c}" stroke-width="2"/>`;
      if (k === "lifecycle") return `<circle r="3" fill="${c}"/>`;
      return `<circle r="5" fill="${c}" stroke="${C.surface}" stroke-width="1.5"/>`;
    };
    document.getElementById("pl-legend").innerHTML = Object.keys(ST).map((k) => `<span class="dt-lg"><svg width="14" height="14" viewBox="-7 -7 14 14">${sym(k)}</svg>${esc(ST[k].label)}</span>`).join("");
  }

  function renderSwarm() {
    const cs = companies();
    const host = d3.select("#pl-swarm"); host.selectAll("*").remove();
    const rowH = cs.length === 1 ? 300 : 150, gap = 18;
    const width = 1100, m = { top: 10, right: 16, bottom: 28, left: 120 };
    const height = m.top + m.bottom + cs.length * rowH + (cs.length - 1) * gap;
    const iw = width - m.left - m.right;
    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`).attr("role", "img").attr("aria-label", "Candidates by first trial year and estimated cost");
    const g = svg.append("g").attr("transform", `translate(${m.left},${m.top})`);
    const x = d3.scaleLinear().domain([1996, 2027]).range([0, iw]);
    const all = allRows();
    const lo = 0.0005, hi = d3.max(all, costB) * 1.3 || 1;
    let shown = 0;
    cs.forEach((c, ci) => {
      const top = ci * (rowH + gap);
      const y = d3.scaleLog().domain([lo, hi]).range([top + rowH, top]).clamp(true);
      g.append("text").attr("x", -m.left + 4).attr("y", top + 14).attr("font-family", "Newsreader, Georgia, serif").attr("font-size", 15).attr("font-weight", 600).attr("fill", C.ink).text(c.name);
      [0.001, 0.01, 0.1, 1].filter((t) => t < hi).forEach((t) => {
        g.append("line").attr("x1", 0).attr("x2", iw).attr("y1", y(t)).attr("y2", y(t)).attr("stroke", C.border).attr("stroke-dasharray", "2,4");
        g.append("text").attr("x", -6).attr("y", y(t) + 3).attr("text-anchor", "end").attr("font-size", 9).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.muted).text(money(t));
      });
      const rows = c.candidates.map((x0) => ({ ...x0, company: c.id, companyName: c.name, st: statusOf(x0) })).filter((r) => r.first);
      const order = { lifecycle: 0, active: 1, discontinued: 2, approved: 3 };
      rows.sort((a, b) => order[a.st] - order[b.st]);
      const jit = (code) => { let h = 0; for (const ch of code) h = (h * 31 + ch.charCodeAt(0)) % 997; return (h / 997 - 0.5) * 0.8; };
      const nodes = g.selectAll(null).data(rows).enter().append("g")
        .attr("transform", (r) => `translate(${x(+r.first + 0.5 + jit(r.code))},${y(Math.max(lo, costB(r)))})`)
        .attr("opacity", (r) => (matches(r) ? 1 : 0.08)).style("cursor", "pointer")
        .on("mouseover", (ev, r) => tip.showTip(ev, `<strong>${esc(r.code)}${r.inn ? " · " + esc(r.inn) : ""}</strong><div class="tip-meta">${esc(ST[r.st].label)} · reached ${esc(r.phase_max)} · ${esc(r.first)}–${esc(r.last)}</div>${r.trials} trials, ${r.patients.toLocaleString()} patients · ≈ ${money(costB(r))}${r.approval ? `<br>FDA ${r.approval.year}${r.approval.brand ? " · " + esc(r.approval.brand) : ""}` : ""}${r.why_stopped && r.why_stopped[0] ? `<br>Stopped: ${esc(r.why_stopped[0].slice(0, 140))}` : ""}`))
        .on("mousemove", tip.moveTip).on("mouseout", tip.hideTip)
        .on("click", (ev, r) => { state.q = r.code; state.st = "all"; state.shown = PAGE; syncURL(); render(); document.getElementById("pl-table").scrollIntoView({ behavior: "smooth", block: "start" }); });
      shown += rows.filter(matches).length;
      nodes.append("circle").attr("r", 7).attr("fill", "transparent");
      nodes.each(function (r) {
        const n = d3.select(this), col = ST[r.st].colour;
        if (r.st === "discontinued") n.append("path").attr("d", "M-3.5,-3.5L3.5,3.5M3.5,-3.5L-3.5,3.5").attr("stroke", col).attr("stroke-width", 2).attr("stroke-linecap", "round");
        else if (r.st === "active") n.append("circle").attr("r", 3.8).attr("fill", "none").attr("stroke", col).attr("stroke-width", 1.6);
        else if (r.st === "lifecycle") n.append("circle").attr("r", 2.6).attr("fill", col);
        else n.append("circle").attr("r", 5).attr("fill", col).attr("stroke", C.surface).attr("stroke-width", 1.5);
      });
      // label the biggest approved and discontinued candidates; skip any label that would collide with one already placed
      const placed = [];
      const want = cs.length === 1 ? 4 : 2;
      ["approved", "discontinued"].forEach((st) => {
        let n = 0;
        rows.filter((r) => r.st === st && matches(r)).sort((a, b) => b.cost_usd - a.cost_usd).forEach((r) => {
          if (n >= want) return;
          const text = r.inn || r.code;
          const px = x(+r.first + 0.5 + jit(r.code)), py = y(Math.max(lo, costB(r)));
          const right = px <= iw - 120;
          const w = text.length * 5.6 + 4;
          const x0 = right ? px + 8 : px - 8 - w;
          if (placed.some((p) => x0 < p.x1 && x0 + w > p.x0 && Math.abs(py - p.y) < 12)) return;
          placed.push({ x0, x1: x0 + w, y: py });
          n += 1;
          g.append("text").attr("x", right ? px + 8 : px - 8).attr("y", py + 3.5).attr("text-anchor", right ? "start" : "end").attr("font-size", 9.8).attr("fill", C.ink)
            .attr("paint-order", "stroke").attr("stroke", C.surface).attr("stroke-width", 3).attr("pointer-events", "none").text(text);
        });
      });
    });
    const yb = height - m.top - m.bottom;
    [2000, 2005, 2010, 2015, 2020, 2025].forEach((t) => {
      g.append("line").attr("x1", x(t)).attr("x2", x(t)).attr("y1", 0).attr("y2", yb).attr("stroke", C.border).attr("stroke-dasharray", "2,4");
      g.append("text").attr("x", x(t)).attr("y", yb + 16).attr("text-anchor", "middle").attr("font-size", 10).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.muted).text(t);
    });
    document.getElementById("pl-count").textContent = `${shown} of ${all.length} shown`;
  }

  /* ------------------------------------------------------------------ Table */
  function renderTable() {
    const rows = allRows().filter(matches);
    const key = {
      cost: (x) => -x.cost_usd, patients: (x) => -x.patients, trials: (x) => -x.trials,
      first: (x) => -(+x.first || 0), last: (x) => -(+x.last || 0),
    }[state.sort] || ((x) => -x.cost_usd);
    rows.sort((a, b) => key(a) - key(b));
    const page = rows.slice(0, state.shown);
    const multiCo = state.c === "all";
    document.getElementById("pl-table").innerHTML = `<thead><tr><th>Code</th><th>Name</th>${multiCo ? "<th>Company</th>" : ""}<th>Fate</th><th>Reached</th><th>Trials (P1/P2/P3)</th><th>Patients</th><th>Years</th><th>Est. cost</th><th>Notes</th></tr></thead>
      <tbody>${page.map((x) => {
        const note = x.approval
          ? `FDA ${x.approval.year}${x.approval.brand ? " · " + esc(x.approval.brand) : ""}${x.approval.sponsor ? ` (${esc(x.approval.sponsor)})` : ""}${x.preexisting ? " · already marketed when these trials began" : ""}`
          : x.why_stopped && x.why_stopped.length ? `Stopped: ${esc(x.why_stopped[0].slice(0, 160))}` : x.conditions.length ? esc(x.conditions.slice(0, 2).join("; ")) : "";
        return `<tr><td class="mono-cell"><a href="${ctgov(x.code)}" target="_blank" rel="noopener">${esc(x.code)}</a>${x.aliases && x.aliases.length ? `<div class="dt-tnote">${esc(x.aliases.join(", "))}</div>` : ""}</td>
          <td>${x.inn ? `<b>${esc(x.inn)}</b>` : '<span class="dt-tnote">code only</span>'}${x.conditions.length ? `<div class="dt-tnote">${esc(x.conditions.slice(0, 2).join("; ").slice(0, 80))}</div>` : ""}</td>
          ${multiCo ? `<td>${esc(x.companyName)}</td>` : ""}
          <td><span class="pill ${ST[x.st].pill}">${esc(x.st)}</span></td>
          <td class="mono-cell">${esc(x.phase_max)}</td>
          <td class="mono-cell">${x.trials} <span class="dt-tnote">(${x.by_phase.P1}/${x.by_phase.P2}/${x.by_phase.P3})</span>${x.terminated ? `<div class="dt-tnote">${x.terminated} stopped early</div>` : ""}</td>
          <td class="mono-cell">${x.patients.toLocaleString()}</td>
          <td class="mono-cell">${esc(x.first)}–${esc(x.last)}</td>
          <td class="mono-cell"><b>${money(costB(x))}</b></td>
          <td class="pl-note">${note}</td></tr>`;
      }).join("")}</tbody>`;
    document.getElementById("pl-more").innerHTML = rows.length > state.shown
      ? `<button class="lens-btn" id="pl-more-btn">Show ${Math.min(PAGE, rows.length - state.shown)} more (${rows.length - state.shown} left)</button> <span class="dt-tnote">${rows.length} match · total ≈ ${money(rows.reduce((s, x) => s + costB(x), 0))}</span>`
      : `<span class="dt-tnote">${rows.length} match · total ≈ ${money(rows.reduce((s, x) => s + costB(x), 0))}</span>`;
    const mb = document.getElementById("pl-more-btn");
    if (mb) mb.addEventListener("click", () => { state.shown += PAGE; renderTable(); });
  }

  function renderProducts() {
    const rows = companies().flatMap((c) => { const cv = coverage(c); return cv.products.map((p) => ({ ...p, c, cv })); }).sort((a, b) => b.gp - a.gp);
    document.getElementById("pl-products").innerHTML = `<thead><tr><th>Product</th><th>Company</th><th>Origin</th><th>FY2025 revenue</th><th>≈ Gross profit</th><th>Covers failures</th><th>Its own trials</th><th>Codes</th></tr></thead>
      <tbody>${rows.map((p) => `<tr><td><b>${esc(p.name)}</b><div class="dt-tnote">${esc(p.inn)}</div></td><td>${esc(p.c.name)}</td>
        <td><span class="pill ${p.origin === "in-house" ? "pill-teal" : "pill-indigo"}">${esc(p.origin)}</span>${p.note ? `<div class="dt-tnote">${esc(p.note)}</div>` : ""}</td>
        <td class="mono-cell">${money(p.rev)}</td><td class="mono-cell">${money(p.gp)}</td>
        <td class="mono-cell"><b>${p.covers != null ? p.covers.toFixed(2) + "×" : "—"}</b></td>
        <td class="mono-cell">${p.linked.length ? money(p.own) : "—"}</td>
        <td class="mono-cell">${p.codes.length ? p.codes.map((k) => `<a href="#" data-code="${esc(k)}">${esc(k)}</a>`).join(", ") : '<span class="dt-tnote">not coded in-house</span>'}</td></tr>`).join("")}</tbody>
      <tfoot><tr><td colspan="8" class="dt-tnote">Revenue: <a href="${esc((companies()[0] || {}).release || "")}" target="_blank" rel="noopener">results release</a>${companies().length > 1 ? " (one per company; see the hover on each bar above)" : ""}. Lilly's release lists only Mounjaro, Zepbound and Verzenio separately.</td></tr></tfoot>`;
    document.querySelectorAll("#pl-products [data-code]").forEach((a) => a.addEventListener("click", (e) => {
      e.preventDefault(); state.q = a.dataset.code; state.st = "all"; state.shown = PAGE; syncURL(); render();
      document.getElementById("pl-table").scrollIntoView({ behavior: "smooth", block: "start" });
    }));
  }

  async function boot() {
    try {
      const res = await fetch("/api/pipeline");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      state.data = await res.json();
      const d = state.data;
      if (state.c !== "all" && !d.companies.some((c) => c.id === state.c)) state.c = "all";
      if (!["all", ...Object.keys(ST)].includes(state.st)) state.st = "all";
      if (!["all", "P1", "P2", "P3"].includes(state.ph)) state.ph = "all";
      if (!d.multipliers.some((m) => m.id === state.mx)) state.mx = "clinical";
      render();
    } catch (err) {
      showError("Could not load the pipeline data: " + err.message);
      document.getElementById("footer-status").textContent = "load error";
    }
  }
  boot();
})();
