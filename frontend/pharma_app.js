/* Sub-Dashboard 10: True R&D, big pharma ledger (/pharma-rd).
 * Data: /api/pharma-rd (SEC EDGAR XBRL via scripts/fetch_pharmafin.py + medicineatlas/pharmafin.py). All money in US$ billions.
 * URL state: ?c=<company>&y=<year|sum>&u=<usd|per100>&p4=&lx=&ai1=&ai2=&sc=<scenario|custom>&mix=rd-price-holders-legal-margin
 * Category palette (green/ochre/blue/pink) validated with the dataviz validator on #F2EFE8; green↔pink is at the CVD floor,
 * so "buying R&D" also gets a dashed line and square markers. */
(function () {
  "use strict";

  const C = { ink: "#1F272D", ink2: "#4C5760", muted: "#6C767E", border: "#D3CEC2", strong: "#B8B2A4", surface: "#F2EFE8", alt: "#EBE7DE", up: "#4B7957", down: "#C0553A" };
  const CAT = {
    rd: { label: "In-house R&D", colour: "#22916C", dash: null, shape: "circle" },
    sga: { label: "Selling, general & admin", colour: "#B8661F", dash: null, shape: "circle" },
    holders: { label: "Dividends + buybacks", colour: "#4A62B0", dash: null, shape: "circle" },
    bought: { label: "Buying R&D (deals)", colour: "#D0679A", dash: "6,4", shape: "square" },
  };
  const SEQ = ["#ECE8DF", "#D4E6E2", "#A9D0C8", "#6FAEA4", "#2F8079"];
  const BASIS = { sourced: "pill-teal", reported: "pill-ochre", editorial: "pill-indigo", derived: "pill-sage" };
  const tip = window.AtlasCharts;

  const params = new URLSearchParams(window.location.search);
  const state = {
    data: null,
    c: params.get("c") || "pfizer",
    y: params.get("y") || "2025",
    u: params.get("u") || "usd",
    p4: params.has("p4") ? +params.get("p4") : null,
    lx: params.has("lx") ? +params.get("lx") : null,
    ai1: params.has("ai1") ? +params.get("ai1") : null,
    ai2: params.has("ai2") ? +params.get("ai2") : null,
    sc: params.get("sc") || "recent",
    mix: params.get("mix") || null,
  };

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  const pill = (b) => `<span class="pill ${BASIS[b] || "pill-indigo"}">${esc(b)}</span>`;
  const link = (u, t) => (u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t || "source ↗")}</a>` : "");
  const B = (v) => (v == null || isNaN(v) ? "—" : (Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2)).replace(/\.?0+$/, (m) => (m.includes(".") ? "" : m)));
  const money = (v) => (v == null || isNaN(v) ? "—" : `$${Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2)}B`);
  const pct = (v) => (v == null || isNaN(v) ? "—" : `${v.toFixed(1)}%`);

  function showError(msg) {
    const el = document.getElementById("global-alert");
    el.textContent = msg;
    el.hidden = !msg;
  }

  function syncURL() {
    const p = new URLSearchParams();
    if (state.c !== "pfizer") p.set("c", state.c);
    if (state.y !== "2025") p.set("y", state.y);
    if (state.u !== "usd") p.set("u", state.u);
    const A = state.data.assumptions;
    if (state.p4 !== A.phase4_share.default) p.set("p4", state.p4);
    if (state.lx !== A.lineext_share.default) p.set("lx", state.lx);
    if (state.ai1 !== A.ai_sga.default) p.set("ai1", state.ai1);
    if (state.ai2 !== A.ai_cogs.default) p.set("ai2", state.ai2);
    if (state.sc !== "recent") p.set("sc", state.sc);
    if (state.sc === "custom") p.set("mix", state.mix);
    history.replaceState(null, "", `${window.location.pathname}${p.toString() ? "?" + p : ""}`);
  }

  /* ------------------------------------------------------------------ the ledger maths */
  const company = (id) => state.data.companies.find((c) => c.id === id);
  const yearsOf = (y) => (y === "sum" ? state.data.years.map(String) : [y]);
  function val(c, y, k) {
    return yearsOf(y).reduce((s, yy) => s + ((c.years[yy] || {})[k]?.v || 0), 0);
  }
  const has = (c, y, k) => yearsOf(y).some((yy) => Boolean((c.years[yy] || {})[k]));

  function ledger(c, y) {
    const g = (k) => val(c, y, k);
    const rev = g("rev"), amort = g("amort"), cogs = g("cogs");
    const cogsEx = c.amort_in_cogs ? cogs - amort : cogs;
    const upfront = g("upfront_in_rd"), iprd = g("iprd");
    const headline = g("rd_headline");
    const inhouse = g("rd_internal") - upfront;
    const p4 = (inhouse * state.p4) / 100, lx = (inhouse * state.lx) / 100;
    const taxcr = g("taxcr");
    const trueRD = inhouse - p4 - lx - taxcr;
    const sga = g("sga"), adv = g("adv");
    const div = g("div"), buy = g("buy"), acq = g("acq");
    const restr = g("restr"), ni = g("ni");
    return {
      rev, cogs, cogsEx, amort, sga, adv, headline, iprd, upfront, inhouse, p4, lx, taxcr, trueRD,
      restr, ni, div, buy, acq, lit: -g("lit"), holders: div + buy, bought: iprd + upfront + acq,
      taxcrKnown: has(c, y, "taxcr"),
    };
  }

  /* ------------------------------------------------------------------ layout */
  function render() {
    const d = state.data;
    const el = document.getElementById("view-pf");
    const A = d.assumptions;
    const c = company(state.c);
    const L = ledger(c, state.y);
    const yLabel = state.y === "sum" ? `${d.years[0]}–${d.years[d.years.length - 1]} total` : `FY${state.y}`;
    const compBtn = (x) => `<button class="lens-btn ${state.c === x.id ? "active" : ""}" data-c="${x.id}">${esc(x.name)}</button>`;
    const yBtn = (y, lab) => `<button class="lens-btn ${state.y === y ? "active" : ""}" data-y="${y}">${lab}</button>`;
    const slider = (key, k) => `<label class="pf-slider"><span>${esc(A[k].label)} <b id="pf-v-${key}">${state[key]}%</b> ${pill(A[k].basis)}</span>
        <input type="range" min="${A[k].min}" max="${A[k].max}" step="0.5" value="${state[key]}" data-slider="${key}" aria-label="${esc(A[k].label)}">
        <small>${esc(A[k].unit)} · ${esc(A[k].why)} ${link(A[k].src)}</small></label>`;

    el.innerHTML = `
      <div class="story-lead">
        <div>
          <div class="story-kicker">Sub-Dashboard 10 · SEC 10-K filings · ${esc(d.years[0])}–${esc(d.years[d.years.length - 1])} · built ${esc(d.built)}</div>
          <h2>Headline R&amp;D is not the same as research. Strip out the deals and the marketing studies, then compare.</h2>
          <p>The R&amp;D line in a 10-K mixes three things: <strong>in-house research</strong>, <strong>research bought from other companies</strong> (acquired IPR&amp;D and licensing upfronts), and <strong>post-marketing work</strong> that supports sales. Large acquisitions don't show up in R&amp;D at all; they show up as cash spent on acquisitions and as amortization in later years. This page rebuilds each company's spending from the filings, line by line, and sets it against selling and admin costs and payouts to shareholders. Then it asks the question that matters for the AI era: if AI automates a slice of the <em>non-research</em> company, where does that money go?</p>
        </div>
        <div class="story-callout" id="pf-callout"></div>
      </div>

      <div class="controls-panel">
        <div class="ctrl-group" style="flex:1 1 380px"><label>Company</label><div class="lens-bar" style="margin-bottom:0">${d.companies.map(compBtn).join("")}</div></div>
        <div class="ctrl-group" style="flex:1 1 420px"><label>Period</label><div class="lens-bar" style="margin-bottom:0">${d.years.map((y) => yBtn(String(y), y)).join("")}${yBtn("sum", "7-yr total")}</div></div>
      </div>

      <div class="grid-asymmetric">
        <div class="card">
          <div class="card-head">
            <div><h3>Where the revenue went · ${esc(c.name)} ${esc(yLabel)}</h3>
            <p class="card-sub">Income statement as a waterfall, with cash paid out to shareholders and for acquisitions on the right (cash-flow statement, so not part of the waterfall). Hover any bar for the XBRL tag and filing.</p></div>
            <div class="lens-bar" style="margin-bottom:0"><button class="lens-btn ${state.u === "usd" ? "active" : ""}" data-u="usd">US$ B</button><button class="lens-btn ${state.u === "per100" ? "active" : ""}" data-u="per100">per $100 revenue</button></div>
          </div>
          <div class="viz-box" id="pf-waterfall" style="min-height:380px"></div>
          <div class="da-note">${esc(c.note)}</div>
        </div>
        <div class="card">
          <div class="card-head"><div><h3>True R&amp;D ladder</h3><p class="card-sub">From the headline number down to in-house, pre-approval research net of tax credits. Move the assumptions to see how much they matter.</p></div></div>
          <div class="viz-box" id="pf-ladder" style="min-height:330px"></div>
          ${slider("p4", "phase4_share")}
          ${slider("lx", "lineext_share")}
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div><h3>Seven-year ledger: four companies side by side</h3><p class="card-sub">${esc(d.years[0])}–${esc(d.years[d.years.length - 1])} totals in US$ billions, shaded by share of revenue. Click a column to select that company.</p></div>
          <span class="viz-tag">SEC XBRL</span>
        </div>
        <div class="data-table-wrap"><table class="da-table pf-ledger" id="pf-ledger"></table></div>
      </div>

      <div class="card">
        <div class="card-head">
          <div><h3>Four flows per year: research, selling, shareholders, deals</h3><p class="card-sub">Same scale in every panel. Deals spike (Pfizer–Seagen 2023, AbbVie–Allergan 2020); payouts to shareholders run steadily at or above in-house R&amp;D at Pfizer and AbbVie.</p></div>
        </div>
        <div class="pf-legend" id="pf-legend"></div>
        <div class="pf-multiples" id="pf-multiples"></div>
      </div>

      <div class="card" id="pf-sim-card">
        <div class="card-head">
          <div><h3>The AI reallocation simulator: automate the rest of the company, then choose who gets the money</h3>
          <p class="card-sub">AI is usually pitched as a way to discover drugs faster. The underrated effect is cheaper selling, admin, quality paperwork and legal work, which together cost more than R&amp;D. Set how much gets automated and pick where the savings go. All defaults are editorial.</p></div>
        </div>
        <div class="pf-sim">
          <div class="pf-sim-in">
            ${slider("ai1", "ai_sga")}
            ${slider("ai2", "ai_cogs")}
            <div class="pf-sc-h">Where the savings go</div>
            <div class="lens-bar">${d.scenarios.map((s) => `<button class="lens-btn ${state.sc === s.id ? "active" : ""}" data-sc="${s.id}">${esc(s.label)}</button>`).join("")}<button class="lens-btn ${state.sc === "custom" ? "active" : ""}" data-sc="custom">Custom</button></div>
            <div class="da-note" id="pf-sc-why"></div>
            <div id="pf-mix"></div>
          </div>
          <div class="pf-sim-out">
            <div class="kpi-strip" id="pf-kpis"></div>
            <div class="viz-box" id="pf-alloc" style="min-height:220px;margin-top:10px"></div>
          </div>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-head"><div><h3>History check: what moved after the last cost programmes</h3><p class="card-sub">Change from FY2023 to FY2025, straight from the filings. Companies announce that savings will be reinvested; the filings show where they went.</p></div></div>
          <div id="pf-history"></div>
          <div id="pf-programmes"></div>
        </div>
        <div class="card">
          <div class="card-head"><div><h3>…hopefully not all on lawyers</h3><p class="card-sub">What the filings show about legal spending, and why AI could make patent thickets cheaper to build.</p></div></div>
          <div id="pf-lawyers"></div>
        </div>
      </div>

      <div class="card">
        <div class="card-head"><div><h3>Sources and method</h3><p class="card-sub">${esc(d.sources_note)}</p></div></div>
        <details class="dt-details" open><summary>Every number for ${esc(c.name)} ${esc(yLabel)}, with its XBRL tag and filing</summary>
          <div class="data-table-wrap"><table class="da-table dt-table" id="pf-sources"></table></div>
        </details>
      </div>
    `;

    el.querySelectorAll("[data-c]").forEach((b) => b.addEventListener("click", () => { state.c = b.dataset.c; syncURL(); render(); }));
    el.querySelectorAll("[data-y]").forEach((b) => b.addEventListener("click", () => { state.y = b.dataset.y; syncURL(); render(); }));
    el.querySelectorAll("[data-u]").forEach((b) => b.addEventListener("click", () => { state.u = b.dataset.u; syncURL(); render(); }));
    el.querySelectorAll("[data-sc]").forEach((b) => b.addEventListener("click", () => {
      if (b.dataset.sc === "custom" && state.sc !== "custom") state.mix = mixOf(state.sc).join("-");
      state.sc = b.dataset.sc; syncURL(); render();
    }));
    el.querySelectorAll("[data-slider]").forEach((inp) => inp.addEventListener("input", () => {
      const k = inp.dataset.slider;
      state[k] = +inp.value;
      document.getElementById(`pf-v-${k}`).textContent = `${state[k]}%`;
      syncURL();
      if (k === "p4" || k === "lx") { renderLadder(); renderLedger(); renderCallout(); }
      else renderSim();
    }));

    renderStats();
    renderCallout();
    renderWaterfall();
    renderLadder();
    renderLedger();
    renderMultiples();
    renderMix();
    renderSim();
    renderHistory();
    renderLawyers();
    renderSources();
    document.getElementById("footer-status").textContent = `${d.companies.length} companies · FY${d.years[0]}–${d.years[d.years.length - 1]} · data built ${d.built}`;
  }

  function renderStats() {
    const c = company(state.c);
    const L = ledger(c, "2025");
    document.getElementById("pf-stats").innerHTML = [
      ["FY2025 revenue", money(L.rev)],
      ["In-house R&D", money(L.inhouse)],
      ["SG&A", money(L.sga)],
      ["Dividends + buybacks", money(L.holders)],
    ].map(([k, v]) => `<div class="stat-pill"><span class="stat-label">${esc(c.name)} · ${esc(k)}</span><span class="stat-val">${v}</span></div>`).join("");
  }

  function renderCallout() {
    const c = company(state.c);
    const L = ledger(c, "sum");
    const d = state.data;
    document.getElementById("pf-callout").innerHTML = `<strong>${esc(c.name)}, ${d.years[0]}–${d.years[d.years.length - 1]}</strong>
      Headline R&amp;D <b>${money(L.headline)}</b>; in-house <b>${money(L.inhouse)}</b>; “true” R&amp;D on your assumptions <b>${money(L.trueRD)}</b>.<br>
      Against that: SG&amp;A <b>${money(L.sga)}</b>, dividends + buybacks <b>${money(L.holders)}</b>, buying R&amp;D through deals <b>${money(L.bought)}</b>.
      For every $1 of true in-house research, <b>$${(L.holders / L.trueRD).toFixed(2)}</b> went to shareholders and <b>$${(L.sga / L.trueRD).toFixed(2)}</b> to selling and admin.`;
  }

  /* ------------------------------------------------------------------ Chart 1: waterfall */
  function metaTip(c, k) {
    const ys = yearsOf(state.y);
    const m = (c.years[ys[ys.length - 1]] || {})[k];
    if (!m) return "not reported";
    if (m.tag) return `${esc(m.tag)} · 10-K filed ${esc(m.filed)}${ys.length > 1 ? " (latest year shown)" : ""}`;
    return esc(m.formula || m.basis);
  }

  function renderWaterfall() {
    const c = company(state.c);
    const L = ledger(c, state.y);
    const k = state.u === "per100" ? 100 / L.rev : 1;
    const unit = state.u === "per100" ? "$ per $100 revenue" : "US$ billions";
    const fmt = (v) => (state.u === "per100" ? `$${v.toFixed(1)}` : money(v));
    const other = L.rev - L.cogsEx - L.amort - L.sga - L.inhouse - (L.iprd + L.upfront) - L.restr - L.ni;
    const steps = [
      { key: "rev", label: "Revenue", v: L.rev, kind: "total", tip: metaTip(c, "rev") },
      { key: "cogs", label: "Cost of sales", v: -L.cogsEx, tip: `${metaTip(c, "cogs")}${c.amort_in_cogs ? " · amortization moved to its own bar" : ""}` },
      { key: "amort", label: "Amortization of bought intangibles", v: -L.amort, tip: `${metaTip(c, "amort")} · the slow P&L cost of past acquisitions` },
      { key: "sga", label: "SG&A", v: -L.sga, tip: `${metaTip(c, "sga")} · includes advertising ${money(L.adv)}`, cat: "sga" },
      { key: "rd", label: "In-house R&D", v: -L.inhouse, tip: "R&D line excluding acquired IPR&D and identified licensing upfronts", cat: "rd" },
      { key: "bought", label: "Bought R&D (IPR&D, upfronts)", v: -(L.iprd + L.upfront), tip: `${metaTip(c, "iprd")}${L.upfront ? ` + licensing upfront ${money(L.upfront)} (10-K narrative)` : ""}`, cat: "bought" },
      { key: "restr", label: "Restructuring", v: -L.restr, tip: metaTip(c, "restr") },
      { key: "other", label: "Other, interest and tax", v: -other, tip: "Residual: everything between the lines above and net income (interest, tax, other income/deductions, impairments, and any discontinued operations). Computed so the waterfall closes; it can be negative (a gain)." },
      { key: "ni", label: "Net income", v: L.ni, kind: "total", tip: metaTip(c, "ni") },
    ].filter((s) => s.kind === "total" || Math.abs(s.v) > 1e-6);
    const cash = [
      { key: "div", label: "Dividends", v: L.div, cat: "holders", tip: metaTip(c, "div") },
      { key: "buy", label: "Buybacks", v: L.buy, cat: "holders", tip: metaTip(c, "buy") },
      { key: "acq", label: "Acquisitions (cash)", v: L.acq, cat: "bought", tip: `${metaTip(c, "acq")} · includes products already on the market` },
    ];
    let run = 0;
    steps.forEach((s) => {
      if (s.kind === "total") { s.y0 = 0; s.y1 = s.v; run = s.v; }
      else { s.y0 = run; s.y1 = run + s.v; run = s.y1; }
    });
    const host = d3.select("#pf-waterfall"); host.selectAll("*").remove();
    const width = 820, height = 360, m = { top: 18, right: 12, bottom: 48, left: 52 };
    const iw = width - m.left - m.right, ih = height - m.top - m.bottom;
    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`).attr("role", "img").attr("aria-label", `Waterfall from revenue to net income for ${c.name}`);
    const g = svg.append("g").attr("transform", `translate(${m.left},${m.top})`);
    const all = steps.flatMap((s) => [s.y0, s.y1]).concat(cash.map((s) => s.v)).map((v) => v * k);
    const y = d3.scaleLinear().domain([Math.min(0, d3.min(all)), d3.max(all) * 1.08]).nice().range([ih, 0]);
    const names = steps.map((s) => s.key).concat(["_gap"], cash.map((s) => s.key));
    const x = d3.scaleBand().domain(names).range([0, iw]).padding(0.22);
    y.ticks(6).forEach((t) => {
      g.append("line").attr("x1", 0).attr("x2", iw).attr("y1", y(t)).attr("y2", y(t)).attr("stroke", t === 0 ? C.strong : C.border).attr("stroke-dasharray", t === 0 ? null : "2,4");
      g.append("text").attr("x", -8).attr("y", y(t) + 3.5).attr("text-anchor", "end").attr("font-size", 10).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.muted).text(state.u === "per100" ? t : t);
    });
    g.append("text").attr("transform", "rotate(-90)").attr("x", -ih / 2).attr("y", -40).attr("text-anchor", "middle").attr("font-size", 10.5).attr("fill", C.muted).text(unit);
    const colourOf = (s) => (s.cat ? CAT[s.cat].colour : s.kind === "total" ? C.ink2 : "#A9A293");
    const bars = g.selectAll("g.wf").data(steps).enter().append("g")
      .on("mouseover", (ev, s) => tip.showTip(ev, `<strong>${esc(s.label)}</strong><div class="tip-meta">${fmt(Math.abs(s.v) * k)}${state.u === "usd" ? ` · ${(Math.abs(s.v) / L.rev * 100).toFixed(1)}% of revenue` : ""}</div>${s.tip}`))
      .on("mousemove", tip.moveTip).on("mouseout", tip.hideTip);
    bars.append("rect").attr("x", (s) => x(s.key)).attr("width", x.bandwidth())
      .attr("y", (s) => y(Math.max(s.y0, s.y1) * k)).attr("height", (s) => Math.max(1, Math.abs(y(s.y0 * k) - y(s.y1 * k))))
      .attr("rx", 3).attr("fill", colourOf);
    // advertising inside SG&A
    const sg = steps.find((s) => s.key === "sga");
    if (sg && L.adv) g.append("rect").attr("x", x("sga") + 3).attr("width", x.bandwidth() - 6).attr("y", y(sg.y0 * k)).attr("height", Math.abs(y(sg.y0 * k) - y((sg.y0 - L.adv) * k))).attr("fill", "none").attr("stroke", C.surface).attr("stroke-width", 1.5).attr("stroke-dasharray", "3,2").attr("pointer-events", "none");
    // connectors
    steps.slice(0, -1).forEach((s, i) => {
      const n = steps[i + 1];
      g.append("line").attr("x1", x(s.key) + x.bandwidth()).attr("x2", x(n.key)).attr("y1", y(s.y1 * k)).attr("y2", y(s.y1 * k)).attr("stroke", C.strong).attr("stroke-dasharray", "2,2");
    });
    bars.append("text").attr("x", (s) => x(s.key) + x.bandwidth() / 2).attr("y", (s) => y(Math.max(s.y0, s.y1) * k) - 4).attr("text-anchor", "middle")
      .attr("font-size", 9.5).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.ink).text((s) => fmt(Math.abs(s.v) * k).replace("$", s.v < 0 && s.kind !== "total" ? "−$" : "$"));
    // cash side
    g.append("line").attr("x1", x("_gap") + x.bandwidth() / 2).attr("x2", x("_gap") + x.bandwidth() / 2).attr("y1", -10).attr("y2", ih + 60).attr("stroke", C.strong);
    g.append("text").attr("x", x("div")).attr("y", -6).attr("font-size", 9.5).attr("fill", C.muted).text("cash paid out →");
    const cb = g.selectAll("g.cash").data(cash).enter().append("g")
      .on("mouseover", (ev, s) => tip.showTip(ev, `<strong>${esc(s.label)}</strong><div class="tip-meta">${fmt(s.v * k)}</div>${s.tip}`))
      .on("mousemove", tip.moveTip).on("mouseout", tip.hideTip);
    cb.append("rect").attr("x", (s) => x(s.key)).attr("width", x.bandwidth()).attr("y", (s) => y(Math.max(0, s.v) * k)).attr("height", (s) => Math.max(1, Math.abs(y(0) - y(s.v * k))))
      .attr("rx", 3).attr("fill", (s) => CAT[s.cat].colour).attr("opacity", 0.85);
    cb.append("text").attr("x", (s) => x(s.key) + x.bandwidth() / 2).attr("y", (s) => y(Math.max(0, s.v) * k) - 4).attr("text-anchor", "middle")
      .attr("font-size", 9.5).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.ink).text((s) => fmt(s.v * k));
    // short two-line axis labels (full names in the tooltips)
    const AX = { rev: ["Revenue"], cogs: ["Cost of", "sales"], amort: ["Amortiz-", "ation"], sga: ["SG&A"], rd: ["In-house", "R&D"], bought: ["Bought", "R&D"],
      restr: ["Restruc-", "turing"], other: ["Other,", "tax"], ni: ["Net", "income"], div: ["Divi-", "dends"], buy: ["Buy-", "backs"], acq: ["Acquisi-", "tions"] };
    steps.concat(cash).forEach((s) => (AX[s.key] || [s.label]).forEach((ln, i) =>
      g.append("text").attr("x", x(s.key) + x.bandwidth() / 2).attr("y", ih + 16 + i * 12).attr("text-anchor", "middle").attr("font-size", 10).attr("fill", C.ink2).text(ln)));
  }

  /* ------------------------------------------------------------------ Chart 2: true R&D ladder */
  function renderLadder() {
    const c = company(state.c);
    const L = ledger(c, state.y);
    const rows = [
      { label: "Headline R&D (as reported)", v: L.headline, kind: "total", note: "R&D line plus acquired IPR&D, as the company presents it" },
      { label: "− acquired IPR&D", v: -L.iprd, note: "Pipeline bought from other companies, expensed on purchase" },
      { label: "− licensing upfronts in R&D", v: -L.upfront, note: L.upfront ? "Identified from 10-K narrative (reported)" : "None identified for this company and period" },
      { label: "= In-house R&D", v: L.inhouse, kind: "sub", cat: "rd" },
      { label: `− Phase IV (${state.p4}%)`, v: -L.p4, note: "Assumption: post-marketing share" },
      { label: `− line extensions (${state.lx}%)`, v: -L.lx, note: "Assumption: reformulations and new doses" },
      { label: "− R&D tax credits", v: -L.taxcr, note: L.taxcrKnown ? "From the tax-rate reconciliation" : "Not separately disclosed (taken as 0)" },
      { label: "= True R&D", v: L.trueRD, kind: "final", cat: "rd" },
    ];
    let run = 0;
    rows.forEach((r) => {
      if (r.kind) { r.a = 0; r.b = r.v; run = r.v; } else { r.a = run + r.v; r.b = run; run = run + r.v; }
    });
    const refs = [
      { label: "SG&A", v: L.sga, cat: "sga" },
      { label: "Dividends + buybacks", v: L.holders, cat: "holders" },
      { label: "Buying R&D (IPR&D + upfronts + acquisitions)", v: L.bought, cat: "bought" },
    ];
    const host = d3.select("#pf-ladder"); host.selectAll("*").remove();
    const rowH = 24, gap = 22, width = 560, m = { top: 6, right: 70, bottom: 8, left: 200 };
    const height = m.top + m.bottom + (rows.length + refs.length) * rowH + gap + 14;
    const iw = width - m.left - m.right;
    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`).attr("role", "img").attr("aria-label", "True R&D ladder");
    const g = svg.append("g").attr("transform", `translate(${m.left},${m.top})`);
    const maxV = d3.max(rows.map((r) => Math.max(r.a, r.b)).concat(refs.map((r) => r.v)));
    const x = d3.scaleLinear().domain([0, maxV]).range([0, iw]);
    rows.forEach((r, i) => {
      const yy = i * rowH;
      const rg = g.append("g").on("mouseover", (ev) => tip.showTip(ev, `<strong>${esc(r.label)}</strong><div class="tip-meta">${money(Math.abs(r.v))}</div>${esc(r.note || "")}`)).on("mousemove", tip.moveTip).on("mouseout", tip.hideTip);
      rg.append("rect").attr("x", -m.left).attr("y", yy).attr("width", width).attr("height", rowH).attr("fill", "transparent");
      rg.append("text").attr("x", -10).attr("y", yy + rowH / 2 + 4).attr("text-anchor", "end").attr("font-size", 11).attr("font-weight", r.kind ? 600 : 400).attr("fill", r.kind ? C.ink : C.ink2).text(r.label);
      const x0 = x(Math.min(r.a, r.b)), w = Math.max(r.v === 0 ? 0 : 1.5, Math.abs(x(r.b) - x(r.a)));
      rg.append("rect").attr("x", x0).attr("y", yy + 4).attr("width", w).attr("height", rowH - 8).attr("rx", 3)
        .attr("fill", r.kind ? CAT.rd.colour : "#C9C2B3").attr("opacity", r.kind === "final" ? 1 : r.kind ? 0.75 : 1);
      rg.append("text").attr("x", x(Math.max(r.a, r.b)) + 6).attr("y", yy + rowH / 2 + 4).attr("font-size", 10).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.ink).text(r.kind ? money(r.v) : r.v ? "−" + money(-r.v) : "0");
    });
    const top = rows.length * rowH + gap;
    g.append("text").attr("x", -m.left + 2).attr("y", top - 6).attr("font-size", 9.5).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.muted).text("FOR COMPARISON, SAME PERIOD");
    refs.forEach((r, i) => {
      const yy = top + i * rowH;
      g.append("text").attr("x", -10).attr("y", yy + rowH / 2 + 4).attr("text-anchor", "end").attr("font-size", 11).attr("fill", C.ink2).text(r.label.length > 30 ? r.label.slice(0, 29) + "…" : r.label).append("title").text(r.label);
      g.append("rect").attr("x", 0).attr("y", yy + 4).attr("width", Math.max(1.5, x(r.v))).attr("height", rowH - 8).attr("rx", 3).attr("fill", CAT[r.cat].colour);
      g.append("text").attr("x", x(r.v) + 6).attr("y", yy + rowH / 2 + 4).attr("font-size", 10).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.ink).text(money(r.v));
    });
  }

  /* ------------------------------------------------------------------ Ledger table */
  function renderLedger() {
    const d = state.data;
    const Ls = d.companies.map((c) => ({ c, L: ledger(c, "sum") }));
    const rows = [
      ["Revenue", (L) => L.rev, false],
      ["Headline R&D", (L) => L.headline, true],
      ["In-house R&D", (L) => L.inhouse, true],
      ["True R&D (your assumptions)", (L) => L.trueRD, true],
      ["Buying R&D: IPR&D + upfronts", (L) => L.iprd + L.upfront, true],
      ["Buying: acquisitions (cash)", (L) => L.acq, true],
      ["SG&A", (L) => L.sga, true],
      ["… of which advertising", (L) => L.adv, true],
      ["Dividends", (L) => L.div, true],
      ["Buybacks", (L) => L.buy, true],
      ["Net income", (L) => L.ni, true],
    ];
    const shade = (p) => SEQ[Math.max(0, Math.min(4, Math.floor(p / 10)))];
    document.getElementById("pf-ledger").innerHTML = `<thead><tr><th>${esc(d.years[0])}–${esc(d.years[d.years.length - 1])}</th>${Ls.map(({ c }) => `<th class="pf-col ${c.id === state.c ? "sel" : ""}" data-col="${c.id}">${esc(c.name)}</th>`).join("")}</tr></thead>
      <tbody>${rows.map(([lab, f, sh]) => `<tr><td>${esc(lab)}</td>${Ls.map(({ c, L }) => {
        const v = f(L), p = (v / L.rev) * 100;
        return `<td class="pf-cell ${c.id === state.c ? "sel" : ""}" data-col="${c.id}" style="${sh ? `background:${shade(p)};color:${p >= 30 ? "#FAF8F3" : C.ink}` : ""}"><b>${money(v)}</b>${sh ? `<span>${pct(p)}</span>` : ""}</td>`;
      }).join("")}</tr>`).join("")}</tbody>`;
    document.querySelectorAll("#pf-ledger [data-col]").forEach((td) => td.addEventListener("click", () => { state.c = td.dataset.col; syncURL(); render(); }));
  }

  /* ------------------------------------------------------------------ Small multiples */
  function renderMultiples() {
    const d = state.data;
    const yrs = d.years.map(String);
    const series = d.companies.map((c) => {
      const pts = (k) => yrs.map((y) => ({ y: +y, v: k(ledger(c, y)) }));
      return { c, lines: { rd: pts((L) => L.inhouse), sga: pts((L) => L.sga), holders: pts((L) => L.holders), bought: pts((L) => L.bought) } };
    });
    const maxV = d3.max(series.flatMap((s) => Object.values(s.lines).flat().map((p) => p.v)));
    const sym = (shape, col) => shape === "square" ? `<rect x="-4" y="-4" width="8" height="8" fill="${col}"/>` : `<circle r="4" fill="${col}"/>`;
    document.getElementById("pf-legend").innerHTML = Object.entries(CAT).map(([k, v]) =>
      `<span class="dt-lg"><svg width="30" height="12" viewBox="-15 -6 30 12"><line x1="-14" x2="14" stroke="${v.colour}" stroke-width="2" ${v.dash ? `stroke-dasharray="${v.dash}"` : ""}/>${sym(v.shape, v.colour)}</svg>${esc(v.label)}</span>`).join("");
    const host = d3.select("#pf-multiples"); host.selectAll("*").remove();
    series.forEach((s) => {
      const box = host.append("div").attr("class", `pf-mult ${s.c.id === state.c ? "sel" : ""}`).style("cursor", "pointer").on("click", () => { state.c = s.c.id; syncURL(); render(); });
      box.append("div").attr("class", "pf-mult-h").text(s.c.name);
      const width = 320, height = 210, m = { top: 10, right: 54, bottom: 22, left: 32 };
      const iw = width - m.left - m.right, ih = height - m.top - m.bottom;
      const svg = box.append("svg").attr("viewBox", `0 0 ${width} ${height}`).attr("role", "img").attr("aria-label", `${s.c.name}: R&D, SG&A, shareholder payouts and deal spending by year`);
      const g = svg.append("g").attr("transform", `translate(${m.left},${m.top})`);
      const x = d3.scaleLinear().domain([+yrs[0], +yrs[yrs.length - 1]]).range([0, iw]);
      const y = d3.scaleLinear().domain([0, maxV]).nice().range([ih, 0]);
      y.ticks(4).forEach((t) => {
        g.append("line").attr("x1", 0).attr("x2", iw).attr("y1", y(t)).attr("y2", y(t)).attr("stroke", t ? C.border : C.strong).attr("stroke-dasharray", t ? "2,4" : null);
        g.append("text").attr("x", -6).attr("y", y(t) + 3).attr("text-anchor", "end").attr("font-size", 9).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.muted).text(t);
      });
      [yrs[0], yrs[3], yrs[yrs.length - 1]].forEach((t) => g.append("text").attr("x", x(+t)).attr("y", ih + 15).attr("text-anchor", "middle").attr("font-size", 9).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.muted).text(t));
      const ends = [];
      Object.entries(s.lines).forEach(([k, pts]) => {
        const cat = CAT[k];
        g.append("path").datum(pts).attr("fill", "none").attr("stroke", cat.colour).attr("stroke-width", 2).attr("stroke-dasharray", cat.dash)
          .attr("d", d3.line().x((p) => x(p.y)).y((p) => y(p.v)));
        const dots = g.selectAll(null).data(pts).enter().append("g").attr("transform", (p) => `translate(${x(p.y)},${y(p.v)})`)
          .on("mouseover", (ev, p) => tip.showTip(ev, `<strong>${esc(s.c.name)} · FY${p.y}</strong><div class="tip-meta">${esc(cat.label)}</div>${money(p.v)}`))
          .on("mousemove", tip.moveTip).on("mouseout", tip.hideTip);
        dots.append("circle").attr("r", 8).attr("fill", "transparent");
        dots.append(cat.shape === "square" ? "rect" : "circle").attr("r", 3.2).attr("x", -3.2).attr("y", -3.2).attr("width", 6.4).attr("height", 6.4)
          .attr("fill", cat.colour).attr("stroke", C.surface).attr("stroke-width", 1.2);
        ends.push({ k, v: pts[pts.length - 1].v, label: { rd: "R&D", sga: "SG&A", holders: "payouts", bought: "deals" }[k] });
      });
      // end labels, de-collided
      ends.sort((a, b) => b.v - a.v);
      let last = -Infinity;
      ends.forEach((e) => {
        let yy = y(e.v) + 3;
        if (yy - last < 11) yy = last + 11;
        last = yy;
        g.append("text").attr("x", iw + 5).attr("y", yy).attr("font-size", 9.5).attr("fill", C.ink2).text(e.label);
      });
    });
  }

  /* ------------------------------------------------------------------ AI simulator */
  function mixOf(sc) {
    if (sc === "custom") return (state.mix || "20-0-45-5-30").split("-").map(Number);
    const s = state.data.scenarios.find((x) => x.id === sc) || state.data.scenarios[0];
    return state.data.destinations.map((d) => s.mix[d.id]);
  }

  function renderMix() {
    const d = state.data;
    const mix = mixOf(state.sc);
    const sc = d.scenarios.find((x) => x.id === state.sc);
    document.getElementById("pf-sc-why").textContent = sc ? sc.why : "Your own split. The shares are rescaled so they always add up to 100%.";
    const el = document.getElementById("pf-mix");
    if (state.sc !== "custom") {
      el.innerHTML = "";
      return;
    }
    el.innerHTML = d.destinations.map((dst, i) => `<label class="pf-slider pf-mixs"><span>${esc(dst.label)} <b id="pf-mixv-${i}">${mix[i]}</b></span>
      <input type="range" min="0" max="100" step="5" value="${mix[i]}" data-mix="${i}" aria-label="${esc(dst.label)}"></label>`).join("");
    el.querySelectorAll("[data-mix]").forEach((inp) => inp.addEventListener("input", () => {
      const m = mixOf("custom");
      m[+inp.dataset.mix] = +inp.value;
      state.mix = m.join("-");
      document.getElementById(`pf-mixv-${inp.dataset.mix}`).textContent = inp.value;
      syncURL();
      renderSim();
    }));
  }

  function renderSim() {
    const d = state.data;
    const c = company(state.c);
    const yr = state.y === "sum" ? String(d.years[d.years.length - 1]) : state.y;
    const L = ledger(c, yr);
    const freedSGA = (state.ai1 / 100) * (L.sga - L.adv);
    const freedCOGS = (state.ai2 / 100) * L.cogsEx;
    const freed = freedSGA + freedCOGS;
    const raw = mixOf(state.sc);
    const tot = raw.reduce((a, b) => a + b, 0) || 1;
    const share = raw.map((v) => v / tot);
    const to = Object.fromEntries(d.destinations.map((dst, i) => [dst.id, freed * share[i]]));
    const trials = (to.rd * 1e9) / d.pivotal_trial.usd;
    const kpi = (lab, v, note) => `<div class="kpi-box"><div class="kpi-label">${lab}</div><div class="kpi-value">${v}</div><div class="kpi-note">${note}</div></div>`;
    const litNote = L.lit > 0 ? `${(to.legal / L.lit).toFixed(1)}× ${esc(c.name)}'s FY${yr} litigation charges (${money(L.lit)})` : "legal spend is not disclosed separately";
    document.getElementById("pf-kpis").innerHTML =
      kpi(`Freed per year · ${esc(c.name)} FY${yr}`, money(freed), `${money(freedSGA)} from SG&amp;A, ${money(freedCOGS)} from cost of sales · ${pct((freed / L.rev) * 100)} of revenue`) +
      kpi("Extra to in-house R&D", money(to.rd), `true R&amp;D +${pct((to.rd / L.trueRD) * 100)} · ≈ ${Math.round(trials).toLocaleString()} pivotal trials at the $19M median`) +
      kpi("Price cut it could fund", pct((to.price / L.rev) * 100), `of revenue (${money(to.price)})`) +
      kpi("Extra to lawyers", money(to.legal), litNote);
    const host = d3.select("#pf-alloc"); host.selectAll("*").remove();
    const rows = d.destinations.map((dst, i) => ({ ...dst, v: freed * share[i], s: share[i] }));
    const rowH = 34, width = 600, m = { top: 4, right: 110, bottom: 4, left: 230 };
    const height = m.top + m.bottom + rows.length * rowH;
    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`).attr("role", "img").attr("aria-label", "Where the freed money goes");
    const g = svg.append("g").attr("transform", `translate(${m.left},${m.top})`);
    const x = d3.scaleLinear().domain([0, Math.max(freed, 0.01)]).range([0, width - m.left - m.right]);
    rows.forEach((r, i) => {
      const yy = i * rowH;
      g.append("text").attr("x", -10).attr("y", yy + rowH / 2 + 4).attr("text-anchor", "end").attr("font-size", 11.5).attr("fill", C.ink).text(r.label);
      g.append("rect").attr("x", 0).attr("y", yy + 7).attr("width", width - m.left - m.right).attr("height", rowH - 14).attr("rx", 4).attr("fill", C.alt);
      g.append("rect").attr("x", 0).attr("y", yy + 7).attr("width", Math.max(r.v > 0 ? 2 : 0, x(r.v))).attr("height", rowH - 14).attr("rx", 4).attr("fill", r.id === "legal" ? C.down : r.id === "rd" ? CAT.rd.colour : C.ink2);
      g.append("text").attr("x", x(r.v) + 6).attr("y", yy + rowH / 2 + 4).attr("font-size", 10.5).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.ink).text(`${money(r.v)} · ${Math.round(r.s * 100)}%`);
    });
  }

  /* ------------------------------------------------------------------ History, lawyers, sources */
  function renderHistory() {
    const d = state.data;
    const a = "2023", b = "2025";
    const rows = [["In-house R&D", (L) => L.inhouse], ["SG&A", (L) => L.sga], ["Dividends", (L) => L.div], ["Buybacks", (L) => L.buy]];
    const arrow = (x, y) => {
      const dlt = y - x;
      const col = Math.abs(dlt) < 0.05 ? C.muted : dlt > 0 ? C.up : C.down;
      return `<span style="color:${col}">${dlt >= 0 ? "▲" : "▼"} ${money(Math.abs(dlt))}</span>`;
    };
    document.getElementById("pf-history").innerHTML = `<table class="da-table dt-table pf-hist"><thead><tr><th>FY${a} → FY${b}</th>${d.companies.map((c) => `<th>${esc(c.name)}</th>`).join("")}</tr></thead><tbody>${rows.map(([lab, f]) => `<tr><td>${esc(lab)}</td>${d.companies.map((c) => {
      const x = f(ledger(c, a)), y = f(ledger(c, b));
      return `<td class="mono-cell">${money(x)} → ${money(y)}<br>${arrow(x, y)}</td>`;
    }).join("")}</tr>`).join("")}</tbody></table>
    <div class="da-note">Lilly's rise reflects a sales boom (tirzepatide); Pfizer's flat R&amp;D and rising dividends sit alongside a $9.7B cost-savings target.</div>`;
    document.getElementById("pf-programmes").innerHTML = d.programmes.map((p) => `<div class="dt-limit"><b>${esc(p.title)}</b><span>${esc(p.text)}</span> <span>${pill(p.basis)} ${link(p.src)}</span></div>`).join("");
  }

  function renderLawyers() {
    const d = state.data;
    const pf = company("pfizer");
    const lit = d.years.map((y) => ({ y, v: -(pf.years[String(y)]?.lit?.v || 0) }));
    document.getElementById("pf-lawyers").innerHTML = d.lawyers.map((l) => `<div class="dt-limit"><b>${esc(l.title)}</b><span>${esc(l.text)}</span> <span>${pill(l.basis)} ${link(l.src)}</span></div>`).join("") +
      `<div class="dt-subh" style="margin-top:10px">Pfizer litigation charges by year (XBRL GainLossRelatedToLitigationSettlement)</div><div id="pf-lit"></div>`;
    const host = d3.select("#pf-lit");
    const width = 520, height = 120, m = { top: 14, right: 10, bottom: 20, left: 10 };
    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`).attr("role", "img").attr("aria-label", "Pfizer litigation charges by year").style("width", "100%");
    const g = svg.append("g").attr("transform", `translate(${m.left},${m.top})`);
    const iw = width - m.left - m.right, ih = height - m.top - m.bottom;
    const x = d3.scaleBand().domain(lit.map((p) => p.y)).range([0, iw]).padding(0.3);
    const y = d3.scaleLinear().domain([0, d3.max(lit, (p) => p.v) * 1.2]).range([ih, 0]);
    lit.forEach((p) => {
      g.append("rect").attr("x", x(p.y)).attr("width", x.bandwidth()).attr("y", y(p.v)).attr("height", ih - y(p.v)).attr("rx", 3).attr("fill", C.down);
      g.append("text").attr("x", x(p.y) + x.bandwidth() / 2).attr("y", y(p.v) - 3).attr("text-anchor", "middle").attr("font-size", 9.5).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.ink).text(money(p.v));
      g.append("text").attr("x", x(p.y) + x.bandwidth() / 2).attr("y", ih + 13).attr("text-anchor", "middle").attr("font-size", 9.5).attr("font-family", "JetBrains Mono, monospace").attr("fill", C.muted).text(p.y);
    });
  }

  function renderSources() {
    const c = company(state.c);
    const cik = String(+c.cik);
    const ys = yearsOf(state.y);
    const labels = { rev: "Revenue", cogs: "Cost of sales", sga: "SG&A", adv: "Advertising (inside SG&A)", rd_line: "R&D line", iprd: "Acquired IPR&D", rd_internal: "R&D excl. acquired IPR&D", rd_headline: "Headline R&D", upfront_in_rd: "Licensing upfronts inside R&D", amort: "Amortization of intangibles", restr: "Restructuring", other_nonop: "Other (income)/deductions", pretax: "Pretax income", tax: "Income tax", ni: "Net income", ocf: "Operating cash flow", div: "Dividends paid", buy: "Share buybacks", acq: "Acquisitions (cash)", lit: "Litigation charges", taxcr: "R&D tax credits", sbc: "Share-based compensation" };
    const rows = [];
    ys.forEach((y) => Object.entries(labels).forEach(([k, lab]) => {
      const m = (c.years[y] || {})[k];
      if (!m) { rows.push(`<tr><td class="mono-cell">FY${y}</td><td>${esc(lab)}</td><td class="mono-cell">—</td><td>not reported in XBRL</td><td></td></tr>`); return; }
      const acc = m.accn ? `https://www.sec.gov/Archives/edgar/data/${cik}/${m.accn.replace(/-/g, "")}/` : "";
      rows.push(`<tr><td class="mono-cell">FY${y}</td><td>${esc(lab)}</td><td class="mono-cell">${money(m.v)}</td><td>${m.tag ? `<code>${esc(m.tag)}</code> · ${esc(m.form)} filed ${esc(m.filed)}` : esc(m.formula || "")}</td><td>${pill(m.basis)} ${link(acc, m.accn ? "filing ↗" : "")}</td></tr>`);
    }));
    document.getElementById("pf-sources").innerHTML = `<thead><tr><th>Year</th><th>Item</th><th>Value</th><th>XBRL tag / formula</th><th>Basis</th></tr></thead><tbody>${rows.join("")}</tbody>`;
  }

  async function boot() {
    try {
      const res = await fetch("/api/pharma-rd");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      state.data = await res.json();
      const d = state.data, A = d.assumptions;
      if (!d.companies.some((c) => c.id === state.c)) state.c = d.companies[0].id;
      if (state.y !== "sum" && !d.years.map(String).includes(state.y)) state.y = String(d.years[d.years.length - 1]);
      if (!["usd", "per100"].includes(state.u)) state.u = "usd";
      const clamp = (v, a) => (v == null || isNaN(v) ? a.default : Math.max(a.min, Math.min(a.max, v)));
      state.p4 = clamp(state.p4, A.phase4_share);
      state.lx = clamp(state.lx, A.lineext_share);
      state.ai1 = clamp(state.ai1, A.ai_sga);
      state.ai2 = clamp(state.ai2, A.ai_cogs);
      if (state.sc !== "custom" && !d.scenarios.some((s) => s.id === state.sc)) state.sc = "recent";
      if (state.sc === "custom") {
        const m = (state.mix || "").split("-").map(Number);
        state.mix = m.length === 5 && m.every((v) => v >= 0 && v <= 100) ? m.join("-") : "20-0-45-5-30";
      }
      render();
    } catch (err) {
      showError("Could not load the pharma financials: " + err.message);
      document.getElementById("footer-status").textContent = "load error";
    }
  }
  boot();
})();
