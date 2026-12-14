/* Sub-Dashboard 19: Trials vs burden (/burden).
 * Data: /api/burden (WHO Global Health Estimates + ClinicalTrials.gov counts, scripts/fetch_burden.py + medicineatlas/burden.py).
 * URL state: ?c=<WHO cause code>&lens=<WLD|IND>&cmp=<IND|CHN|NGA|BRA|USA>&g=<group,group>&sort=<key>
 * Group palette validated with the dataviz validator on #F2EFE8 (green↔terracotta pair sits in the 6–8 CVD band, so
 * every chart also has direct labels, a legend that filters, and the full table below). */
(function () {
  "use strict";

  const C = { ink: "#1F272D", ink2: "#4C5760", muted: "#6C767E", border: "#D3CEC2", strong: "#B8B2A4", surface: "#F2EFE8", grid: "#E2DED4" };
  const SERIES = { NGA: "#22916C", IND: "#C0553A", CHN: "#4A62B0", BRA: "#A8701A", USA: "#A0509A" };
  const tip = window.AtlasCharts;
  const params = new URLSearchParams(window.location.search);
  const state = {
    d: null,
    c: +(params.get("c") || 1110),
    lens: params.get("lens") === "IND" ? "IND" : "WLD",
    cmp: params.get("cmp") || "IND",
    g: params.get("g") ? new Set(params.get("g").split(",")) : null,
    sort: params.get("sort") || "vs_ref",
    tm: params.get("tm") === "share" ? "share" : "count",
  };

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  const M = (v) => (v == null ? "—" : v >= 100e6 ? `${(v / 1e6).toFixed(0)} M` : v >= 10e6 ? `${(v / 1e6).toFixed(1)} M` : v >= 1e6 ? `${(v / 1e6).toFixed(2)} M` : `${(v / 1e3).toFixed(0)} k`);
  const pct = (v, dp) => (v == null || isNaN(v) ? "—" : `${(v * 100).toFixed(dp ?? (v < 0.1 ? 1 : 0))}%`);
  const num = (v) => (v == null ? "—" : d3.format(",")(v));
  const ratio = (v) => (v == null ? "—" : v >= 10 ? `${v.toFixed(0)}×` : v >= 1 ? `${v.toFixed(1)}×` : `1/${(1 / v).toFixed(v < 0.1 ? 0 : 1)}`);
  const narrow = () => window.innerWidth < 640;

  function syncURL() {
    const p = new URLSearchParams();
    if (state.c !== 1110) p.set("c", state.c);
    if (state.lens !== "WLD") p.set("lens", state.lens);
    if (state.cmp !== "IND") p.set("cmp", state.cmp);
    if (state.g) p.set("g", [...state.g].join(","));
    if (state.sort !== "vs_ref") p.set("sort", state.sort);
    if (state.tm !== "count") p.set("tm", state.tm);
    history.replaceState(null, "", `${location.pathname}${p.toString() ? "?" + p : ""}`);
  }

  const groupOf = (id) => state.d.groups.find((g) => g.id === id);
  const visible = (c) => !state.g || state.g.has(c.group);
  const cause = (code) => state.d.causes.find((c) => c.code === code) || state.d.causes[0];

  /* ------------------------------------------------------------------ layout */
  function render() {
    const d = state.d;
    const IN = d.countries.IND, CN = d.countries.CHN;
    const t0 = d.trend[0], t1 = d.trend[d.trend.length - 1];
    const rhd = cause(1110);
    document.getElementById("bd-stats").innerHTML = [
      ["India · share of world disease burden", pct(IN.share_dalys, 1)],
      ["India · share of world drug trials", pct(IN.share_trials, 1)],
      [`China · trial starts ${t0.y} → ${t1.y}`, `${num(t0.CHN)} → ${num(t1.CHN)}`],
    ].map(([k, v]) => `<div class="stat-pill"><span class="stat-label">${esc(k)}</span><span class="stat-val">${v}</span></div>`).join("");

    const el = document.getElementById("view-bd");
    el.innerHTML = `
      <div class="story-lead">
        <div>
          <div class="story-kicker">Sub-Dashboard 19 · WHO Global Health Estimates ${esc(d.who.year)} · ClinicalTrials.gov, trials started ${esc(d.ctg.window[0].slice(0, 4))}–${esc(d.ctg.window[1].slice(0, 4))} · built ${esc(d.built)}</div>
          <h2>India carries ${pct(IN.share_dalys, 0)} of the world's disease burden but hosts ${pct(IN.share_trials, 1)} of the drug trials started since ${esc(d.ctg.window[0].slice(0, 4))}.</h2>
          <p>Disease burden is measured in <strong>DALYs</strong>: years of healthy life lost to early death or illness. Trials are the registered studies that test a drug or a biologic. Worldwide, there are about <strong>${d.world.per_mdaly.toFixed(0)} drug trials for every million DALYs</strong>. Diseases far above that line are where the money is; diseases far below it are where the patients are. Newborn conditions, rheumatic heart disease and diarrhoea sit at the bottom, blood cancers and multiple sclerosis at the top. India's trial count halved after 2013 and has not regained its 2008 level, while China's grew ${(t1.CHN / t0.CHN).toFixed(0)}-fold.</p>
        </div>
        <div class="story-callout"><strong>Rheumatic heart disease</strong> takes ${M(rhd.dalys.WLD.v)} healthy years a year, ${pct(rhd.share.IND.dalys)} of them in India. Since ${esc(d.ctg.window[0].slice(0, 4))}, ${num(rhd.trials.WLD)} drug trials have been registered for it worldwide, ${num(rhd.trials.IND)} with a site in India. Multiple sclerosis takes ${M(cause(980).dalys.WLD.v)} and got ${num(cause(980).trials.WLD)}.</div>
      </div>

      <div class="grid-asymmetric">
        <div class="card">
          <div class="card-head">
            <div><h3>Burden against trials, ${state.lens === "IND" ? "India" : "the world"}</h3>
            <p class="card-sub">Each dot is a disease. Right = more healthy years lost; up = more drug trials. The solid line is the average for all diseases together; dashed lines are 10 times above and below it. Both axes are logarithmic. Click a dot or a legend item.</p></div>
            <div class="lens-bar" style="margin-bottom:0"><button class="lens-btn ${state.lens === "WLD" ? "active" : ""}" data-lens="WLD">World</button><button class="lens-btn ${state.lens === "IND" ? "active" : ""}" data-lens="IND">India</button></div>
          </div>
          <div class="bd-legend" id="bd-legend"></div>
          <div class="viz-box" id="bd-scatter" style="min-height:420px"></div>
        </div>
        <div class="card" id="bd-card"></div>
      </div>

      <div class="card">
        <div class="card-head">
          <div><h3>Share of the world's burden vs share of the world's trials</h3>
          <p class="card-sub">For each disease, the selected country's share of all DALYs from it (filled dot) and its share of all drug trials for it (open dot). A long line to the left means the country has the patients but not the trials. Vertical guides: the same two shares for all diseases together.</p></div>
          <div class="lens-bar" style="margin-bottom:0">${Object.entries(d.countries).map(([iso, c]) => `<button class="lens-btn ${state.cmp === iso ? "active" : ""}" data-cmp="${iso}">${esc(c.name)}</button>`).join("")}</div>
        </div>
        <div class="viz-box" id="bd-dumbbell"></div>
      </div>

      <div class="card">
        <div class="card-head">
          <div><h3>Who hosts the world's new drug trials, ${esc(d.trend[0].y)}–${esc(d.trend[d.trend.length - 1].y)}</h3>
          <p class="card-sub">Drug and biologic trials started each year with at least one site in the country (a trial with sites in several countries counts for each). Markers are rule changes; hover them for what happened.</p></div>
          <div class="lens-bar" style="margin-bottom:0"><button class="lens-btn ${state.tm === "count" ? "active" : ""}" data-tm="count">Trials (log scale)</button><button class="lens-btn ${state.tm === "share" ? "active" : ""}" data-tm="share">Share of world</button></div>
        </div>
        <div class="viz-box" id="bd-trend" style="min-height:330px"></div>
      </div>

      <div class="card">
        <div class="card-head"><div><h3>All 43 diseases</h3><p class="card-sub">Click a column heading to sort, a row to select. "× average" compares trials per million DALYs with the all-disease average.</p></div></div>
        <div class="data-table-wrap"><table class="atlas-table bd-table" id="bd-table"></table></div>
      </div>

      <div class="card">
        <div class="card-head"><div><h3>How to read these counts</h3></div></div>
        <ul class="bd-caveats">${d.caveats.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>
        <p class="da-note"><span class="pill pill-teal">sourced</span> DALYs: <a href="${esc(d.who.page)}" target="_blank" rel="noopener">WHO Global Health Estimates</a> (${esc(d.who.year)}, ${esc(d.who.countries)} countries, via the <a href="${esc(d.who.source)}?$top=1" target="_blank" rel="noopener">WHO data API</a>). <span class="pill pill-teal">sourced</span> Trials: <a href="${esc(d.ctg.page)}" target="_blank" rel="noopener">ClinicalTrials.gov API v2</a>, filter <code>${esc(d.ctg.filter)}</code>, start date ${esc(d.ctg.window[0])} to ${esc(d.ctg.window[1])}; each row's condition query is in its tooltip. <span class="pill pill-indigo">reported</span> Rule-change markers: see each marker's link. Refresh with <code>python3 scripts/fetch_burden.py --refresh</code>.</p>
      </div>`;

    el.querySelectorAll("[data-lens]").forEach((b) => b.addEventListener("click", () => { state.lens = b.dataset.lens; syncURL(); render(); }));
    el.querySelectorAll("[data-tm]").forEach((b) => b.addEventListener("click", () => { state.tm = b.dataset.tm; syncURL(); el.querySelectorAll("[data-tm]").forEach((k) => k.classList.toggle("active", k === b)); renderTrend(); }));
    el.querySelectorAll("[data-cmp]").forEach((b) => b.addEventListener("click", () => { state.cmp = b.dataset.cmp; syncURL(); render(); }));
    renderLegend();
    renderScatter();
    renderCard();
    renderDumbbell();
    renderTrend();
    renderTable();
    document.getElementById("footer-status").textContent = `${d.causes.length} diseases · ${num(d.world.trials)} trials · built ${d.built}`;
  }

  function select(code) {
    state.c = code;
    syncURL();
    renderScatter();
    renderCard();
    renderDumbbell();
    renderTable();
  }

  function renderLegend() {
    const box = document.getElementById("bd-legend");
    box.innerHTML = state.d.groups.map((g) => `<button class="bd-lg ${!state.g || state.g.has(g.id) ? "" : "off"}" data-g="${g.id}"><i style="background:${g.colour}"></i>${esc(g.label)}</button>`).join("") +
      (state.g ? `<button class="bd-lg" data-g="*">show all</button>` : "");
    box.querySelectorAll("[data-g]").forEach((b) => b.addEventListener("click", () => {
      const id = b.dataset.g;
      if (id === "*") state.g = null;
      else if (!state.g) state.g = new Set([id]);
      else if (state.g.has(id)) { state.g.delete(id); if (!state.g.size) state.g = null; }
      else state.g.add(id);
      syncURL(); renderLegend(); renderScatter(); renderTable();
    }));
  }

  /* ------------------------------------------------------------------ scatter */
  function renderScatter() {
    const d = state.d, L = state.lens;
    const box = document.getElementById("bd-scatter");
    const W = box.clientWidth || 700, H = narrow() ? 360 : 430;
    const m = { t: 14, r: narrow() ? 14 : 24, b: 44, l: 52 };
    const rows = d.causes.filter(visible).map((c) => ({ c, x: (c.dalys[L]?.v || 0) / 1e6, y: c.trials[L] || 0 })).filter((p) => p.x > 0);
    const all = d.causes.map((c) => ({ x: (c.dalys[L]?.v || 0) / 1e6, y: c.trials[L] || 0 })).filter((p) => p.x > 0);
    const x = d3.scaleLog().domain([d3.min(all, (p) => p.x) / 1.6, d3.max(all, (p) => p.x) * 1.6]).range([m.l, W - m.r]);
    const y = d3.scaleLog().domain([0.6, d3.max(all, (p) => p.y) * 1.8]).range([H - m.b, m.t]).clamp(true);
    const yv = (v) => y(Math.max(v, 0.6));
    const ref = L === "WLD" ? d.world.per_mdaly : d.countries.IND.trials / (d.countries.IND.dalys / 1e6);
    const svg = d3.select(box).html("").append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("width", "100%").attr("role", "img")
      .attr("aria-label", "Scatter plot of disease burden against number of drug trials");
    const xt = x.ticks(narrow() ? 4 : 6).filter((v) => [1, 2, 5].includes(+String(v)[0]) || v === 0.1);
    svg.append("g").attr("transform", `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(xt).tickFormat((v) => d3.format("~g")(v)).tickSizeOuter(0))
      .call((g) => g.selectAll("text").attr("fill", C.muted)).call((g) => g.selectAll("line,path").attr("stroke", C.strong));
    const ytv = [1, 3, 10, 30, 100, 300, 1000, 3000].filter((v) => v <= y.domain()[1]);
    svg.append("g").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).tickValues([0.6, ...ytv]).tickFormat((v) => (v < 1 ? "0" : d3.format(",")(v))).tickSize(-(W - m.l - m.r)))
      .call((g) => g.selectAll("line").attr("stroke", C.grid)).call((g) => g.select(".domain").remove()).call((g) => g.selectAll("text").attr("fill", C.muted));
    svg.append("text").attr("x", W - m.r).attr("y", H - 8).attr("text-anchor", "end").attr("class", "bd-axis").text(`Disease burden, million DALYs (${L === "IND" ? "India" : "world"}, WHO ${d.who.year})`);
    svg.append("text").attr("x", m.l).attr("y", m.t - 2).attr("class", "bd-axis").attr("dy", "0.9em").attr("dx", 6).text(L === "IND" ? "Drug trials with a site in India" : "Drug trials registered");

    const clip = svg.append("clipPath").attr("id", "bd-clip").append("rect").attr("x", m.l).attr("y", m.t).attr("width", W - m.l - m.r).attr("height", H - m.t - m.b);
    void clip;
    const lines = svg.append("g").attr("clip-path", "url(#bd-clip)");
    const [x0, x1] = x.domain();
    [[1, null], [10, "4,4"], [0.1, "4,4"]].forEach(([k, dash]) => {
      lines.append("line").attr("x1", x(x0)).attr("x2", x(x1)).attr("y1", y(ref * k * x0)).attr("y2", y(ref * k * x1))
        .attr("stroke", k === 1 ? C.ink2 : C.strong).attr("stroke-width", k === 1 ? 1.5 : 1).attr("stroke-dasharray", dash);
    });
    const lx = x1 / 1.8;
    svg.append("text").attr("class", "bd-ref").attr("x", x(lx) - 4).attr("y", y(ref * lx) - 6).attr("text-anchor", "end")
      .text(`average: ${ref.toFixed(0)} trials per M DALYs`);

    // dots
    const g = svg.append("g");
    const sel = rows.find((p) => p.c.code === state.c);
    g.selectAll("circle").data(rows).join("circle")
      .attr("cx", (p) => x(p.x)).attr("cy", (p) => yv(p.y)).attr("r", (p) => (p.c.code === state.c ? 8 : 6))
      .attr("fill", (p) => groupOf(p.c.group).colour).attr("stroke", (p) => (p.c.code === state.c ? C.ink : C.surface)).attr("stroke-width", (p) => (p.c.code === state.c ? 2.5 : 1.5))
      .style("cursor", "pointer")
      .on("mouseenter", (ev, p) => tip.showTip(ev, tipHtml(p.c, L)))
      .on("mousemove", (ev) => tip.moveTip(ev)).on("mouseleave", () => tip.hideTip())
      .on("click", (ev, p) => select(p.c.code));
    // hit targets bigger than the marks
    g.selectAll("circle.hit").data(rows).join("circle").attr("class", "hit").attr("cx", (p) => x(p.x)).attr("cy", (p) => yv(p.y)).attr("r", 12)
      .attr("fill", "transparent").style("cursor", "pointer")
      .on("mouseenter", (ev, p) => tip.showTip(ev, tipHtml(p.c, L))).on("mousemove", (ev) => tip.moveTip(ev)).on("mouseleave", () => tip.hideTip())
      .on("click", (ev, p) => select(p.c.code));

    // direct labels: the selected dot plus the furthest above and below the average line
    const dev = (p) => Math.log10(Math.max(p.y, 0.6) / (ref * p.x));
    const byDev = [...rows].sort((a, b) => dev(b) - dev(a));
    const k = narrow() ? 2 : 4;
    const pick = [...(sel ? [sel] : []), ...byDev.slice(0, k), ...byDev.slice(-k).reverse()];
    const placed = [];
    const lab = svg.append("g").attr("class", "bd-labels");
    pick.forEach((p) => {
      if (placed.some((q) => q.p === p)) return;
      const text = p.c.label.length > 26 ? p.c.label.slice(0, 24) + "…" : p.c.label;
      const w = text.length * 6.3, h = 13;
      const px = x(p.x), py = yv(p.y);
      const right = px + 10 + w < W - m.r;
      const bx = right ? px + 10 : px - 10 - w, by = py - h / 2;
      const hit = placed.some((q) => bx < q.bx + q.w && bx + w > q.bx && by < q.by + q.h && by + h > q.by);
      if (hit && p !== sel) return;
      placed.push({ p, bx, by, w, h });
      lab.append("text").attr("x", right ? px + 10 : px - 10).attr("y", py).attr("dy", "0.35em").attr("text-anchor", right ? "start" : "end")
        .attr("class", p === sel ? "bd-lab sel" : "bd-lab").text(text);
    });
  }

  function tipHtml(c, L) {
    const dl = c.dalys[L] || {};
    const where = L === "IND" ? "India" : "World";
    const perM = L === "IND" ? (c.trials.IND / (dl.v / 1e6)) : c.per_mdaly;
    return `<strong>${esc(c.label)}</strong><br>${where}: ${M(dl.v)} DALYs <span style="opacity:.7">(range ${M(dl.lo)}–${M(dl.hi)})</span><br>
      Drug trials ${L === "IND" ? "with an Indian site" : ""}: <b>${num(c.trials[L])}</b> · ${perM.toFixed(1)} per M DALYs${L === "WLD" ? ` (${ratio(c.vs_ref)} average)` : ""}<br>
      <span style="opacity:.7">Query: ${esc(c.cond)}</span>`;
  }

  /* ------------------------------------------------------------------ selected disease */
  function renderCard() {
    const d = state.d, c = cause(state.c), g = groupOf(c.group);
    const ctg = `https://clinicaltrials.gov/search?cond=${encodeURIComponent(c.cond)}`;
    const rowsC = Object.entries(d.countries).map(([iso, k]) => {
      const s = c.share[iso];
      return `<tr><td>${esc(k.name)}</td><td>${M(c.dalys[iso]?.v)}</td><td>${pct(s.dalys)}</td><td>${num(c.trials[iso])}</td><td>${pct(s.trials)}</td></tr>`;
    }).join("");
    document.getElementById("bd-card").innerHTML = `
      <div class="card-head"><div><div class="story-kicker" style="color:${g.colour}">${esc(g.label)}</div><h3>${esc(c.label)}</h3></div></div>
      <div class="bd-big"><div><span>World burden</span><b>${M(c.dalys.WLD.v)}</b><small>DALYs, range ${M(c.dalys.WLD.lo)}–${M(c.dalys.WLD.hi)}</small></div>
        <div><span>Drug trials</span><b>${num(c.trials.WLD)}</b><small>${c.per_mdaly.toFixed(1)} per M DALYs · ${ratio(c.vs_ref)} average</small></div></div>
      <table class="atlas-table bd-mini"><thead><tr><th></th><th>DALYs</th><th>share</th><th>trials</th><th>share</th></tr></thead><tbody>${rowsC}</tbody></table>
      <p class="da-note">"Share" is the country's part of the world total for this disease. Trial query: <code>${esc(c.cond)}</code>. <a href="${ctg}" target="_blank" rel="noopener">See these trials on ClinicalTrials.gov ↗</a></p>`;
  }

  /* ------------------------------------------------------------------ dumbbell */
  function renderDumbbell() {
    const d = state.d, iso = state.cmp, K = d.countries[iso];
    const box = document.getElementById("bd-dumbbell");
    const rows = [...d.causes].sort((a, b) => (b.share[iso].dalys || 0) - (a.share[iso].dalys || 0));
    const W = box.clientWidth || 900, rh = 19, lw = narrow() ? 128 : 230;
    const m = { t: 34, r: 56, b: 30, l: lw };
    const H = m.t + m.b + rows.length * rh;
    const mx = Math.max(d3.max(rows, (c) => Math.max(c.share[iso].dalys || 0, c.share[iso].trials || 0)), K.share_dalys) * 1.05;
    const x = d3.scaleLinear().domain([0, mx]).range([m.l, W - m.r]).nice();
    const svg = d3.select(box).html("").append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("width", "100%");
    svg.append("g").attr("transform", `translate(0,${m.t - 6})`).call(d3.axisTop(x).ticks(narrow() ? 4 : 8).tickFormat(d3.format(".0%")).tickSize(-(H - m.t - m.b + 6)))
      .call((g) => g.selectAll("line").attr("stroke", C.grid)).call((g) => g.select(".domain").remove()).call((g) => g.selectAll("text").attr("fill", C.muted));
    [[K.share_dalys, `${K.name}: ${pct(K.share_dalys, 1)} of all DALYs`, C.ink2], [K.share_trials, `${pct(K.share_trials, 1)} of all trials`, "#22916C"]].forEach(([v, t, col], i) => {
      svg.append("line").attr("x1", x(v)).attr("x2", x(v)).attr("y1", m.t - 6).attr("y2", H - m.b).attr("stroke", col).attr("stroke-dasharray", "3,3");
      svg.append("text").attr("x", x(v) + (i ? -4 : 4)).attr("y", H - m.b + 16).attr("text-anchor", i ? "end" : "start").attr("class", "bd-ref").text(t);
    });
    const g = svg.append("g");
    rows.forEach((c, i) => {
      const yy = m.t + i * rh + rh / 2, s = c.share[iso];
      const row = g.append("g").attr("class", "bd-row" + (c.code === state.c ? " sel" : "")).style("cursor", "pointer")
        .on("click", () => select(c.code))
        .on("mouseenter", (ev) => tip.showTip(ev, `<strong>${esc(c.label)}</strong><br>${esc(K.name)}: ${pct(s.dalys)} of world DALYs (${M(c.dalys[iso]?.v)})<br>${pct(s.trials)} of world drug trials (${num(c.trials[iso])} of ${num(c.trials.WLD)})`))
        .on("mousemove", (ev) => tip.moveTip(ev)).on("mouseleave", () => tip.hideTip());
      row.append("rect").attr("x", 0).attr("y", yy - rh / 2).attr("width", W).attr("height", rh).attr("fill", c.code === state.c ? "#E6E0D2" : "transparent");
      const lbl = narrow() && c.label.length > 19 ? c.label.slice(0, 18) + "…" : c.label;
      row.append("text").attr("x", m.l - 8).attr("y", yy).attr("dy", "0.35em").attr("text-anchor", "end").attr("class", "bd-rowlab").text(lbl);
      row.append("line").attr("x1", x(s.trials || 0)).attr("x2", x(s.dalys || 0)).attr("y1", yy).attr("y2", yy).attr("stroke", C.strong).attr("stroke-width", 2);
      row.append("circle").attr("cx", x(s.dalys || 0)).attr("cy", yy).attr("r", 5).attr("fill", C.ink);
      row.append("circle").attr("cx", x(s.trials || 0)).attr("cy", yy).attr("r", 5).attr("fill", C.surface).attr("stroke", "#22916C").attr("stroke-width", 2);
    });
    svg.append("g").attr("transform", `translate(${m.l},12)`).call((lg) => {
      lg.append("circle").attr("cx", 4).attr("cy", 0).attr("r", 5).attr("fill", C.ink);
      lg.append("text").attr("x", 13).attr("y", 0).attr("dy", "0.35em").attr("class", "bd-ref").text("share of world DALYs");
      lg.append("circle").attr("cx", 154).attr("cy", 0).attr("r", 5).attr("fill", C.surface).attr("stroke", "#22916C").attr("stroke-width", 2);
      lg.append("text").attr("x", 163).attr("y", 0).attr("dy", "0.35em").attr("class", "bd-ref").text("share of world drug trials");
    });
  }

  /* ------------------------------------------------------------------ trend */
  function renderTrend() {
    const d = state.d;
    const box = document.getElementById("bd-trend");
    const W = box.clientWidth || 900, H = narrow() ? 300 : 340;
    const m = { t: 26, r: narrow() ? 70 : 136, b: 30, l: 48 };
    const share = state.tm === "share";
    const val = (r, iso) => (share ? r.share[iso] : Math.max(r[iso], 0.8));
    const yrs = d.trend.map((r) => r.y);
    const x = d3.scaleLinear().domain(d3.extent(yrs)).range([m.l, W - m.r]);
    const isos = ["USA", "CHN", "IND", "BRA", "NGA"];
    const y = share
      ? d3.scaleLinear().domain([0, d3.max(d.trend, (r) => d3.max(isos, (i) => r.share[i])) * 1.08]).range([H - m.b, m.t]).nice()
      : d3.scaleLog().domain([0.8, d3.max(d.trend, (r) => d3.max(isos, (i) => r[i])) * 1.5]).range([H - m.b, m.t]);
    const svg = d3.select(box).html("").append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("width", "100%");
    svg.append("g").attr("transform", `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(narrow() ? 5 : 10).tickFormat(d3.format("d")).tickSizeOuter(0))
      .call((g) => g.selectAll("text").attr("fill", C.muted)).call((g) => g.selectAll("line,path").attr("stroke", C.strong));
    const yAxis = share ? d3.axisLeft(y).ticks(6).tickFormat(d3.format(".0%")) : d3.axisLeft(y).tickValues([1, 3, 10, 30, 100, 300, 1000, 3000]).tickFormat(d3.format(","));
    svg.append("g").attr("transform", `translate(${m.l},0)`).call(yAxis.tickSize(-(W - m.l - m.r)))
      .call((g) => g.selectAll("line").attr("stroke", C.grid)).call((g) => g.select(".domain").remove()).call((g) => g.selectAll("text").attr("fill", C.muted));
    // events
    d.events.forEach((e, i) => {
      const ex = x(e.y), col = SERIES[e.iso];
      svg.append("line").attr("x1", ex).attr("x2", ex).attr("y1", m.t - 4).attr("y2", H - m.b).attr("stroke", col).attr("stroke-dasharray", "2,3").attr("opacity", 0.7);
      svg.append("circle").attr("cx", ex).attr("cy", m.t - 10 + (i % 2) * 0).attr("r", 6).attr("fill", col).style("cursor", "help")
        .on("mouseenter", (ev) => tip.showTip(ev, `<strong>${e.y} · ${esc(e.label)}</strong><br>${esc(e.note)}${e.src ? `<br><span style="opacity:.7">Source: ${esc(new URL(e.src).hostname)}</span>` : ""}`))
        .on("mousemove", (ev) => tip.moveTip(ev)).on("mouseleave", () => tip.hideTip());
    });
    const line = (iso) => d3.line().x((r) => x(r.y)).y((r) => y(val(r, iso)));
    isos.forEach((iso) => {
      svg.append("path").datum(d.trend).attr("d", line(iso)).attr("fill", "none").attr("stroke", SERIES[iso]).attr("stroke-width", iso === "IND" ? 2.6 : 2);
    });
    // end labels, nudged apart
    const last = d.trend[d.trend.length - 1];
    const ends = isos.map((iso) => ({ iso, v: share ? pct(last.share[iso], 1) : num(last[iso]), yy: y(val(last, iso)) })).sort((a, b) => a.yy - b.yy);
    for (let i = 1; i < ends.length; i++) if (ends[i].yy - ends[i - 1].yy < 13) ends[i].yy = ends[i - 1].yy + 13;
    ends.forEach((e) => svg.append("text").attr("x", W - m.r + 6).attr("y", e.yy).attr("dy", "0.35em").attr("class", "bd-end").attr("fill", C.ink)
      .text(`${narrow() ? e.iso : d.countries[e.iso].name} ${e.v}`));
    ends.forEach((e) => svg.append("rect").attr("x", W - m.r + 1).attr("y", e.yy - 1.5).attr("width", 4).attr("height", 3).attr("fill", SERIES[e.iso]));
    // crosshair
    const ch = svg.append("line").attr("y1", m.t).attr("y2", H - m.b).attr("stroke", C.ink2).attr("opacity", 0);
    svg.append("rect").attr("x", m.l).attr("y", m.t).attr("width", W - m.l - m.r).attr("height", H - m.t - m.b).attr("fill", "transparent")
      .on("mousemove", (ev) => {
        const [mx] = d3.pointer(ev);
        const yr = Math.round(x.invert(mx)), r = d.trend.find((t) => t.y === yr);
        if (!r) return;
        ch.attr("x1", x(yr)).attr("x2", x(yr)).attr("opacity", 0.5);
        tip.showTip(ev, `<strong>${yr}</strong> · ${num(r.WLD)} drug trials started worldwide<br>` +
          isos.map((i) => `<span style="color:${SERIES[i]}">■</span> ${esc(d.countries[i].name)}: ${num(r[i])} (${pct(r.share[i], 1)})`).join("<br>"));
      })
      .on("mouseleave", () => { ch.attr("opacity", 0); tip.hideTip(); });
  }

  /* ------------------------------------------------------------------ table */
  function renderTable() {
    const d = state.d;
    const cols = [
      ["label", "Disease", (c) => c.label, (c) => `<span class="bd-dot" style="background:${groupOf(c.group).colour}"></span>${esc(c.label)}`],
      ["dw", "World DALYs", (c) => c.dalys.WLD.v, (c) => M(c.dalys.WLD.v)],
      ["tw", "Trials", (c) => c.trials.WLD, (c) => num(c.trials.WLD)],
      ["per", "per M DALYs", (c) => c.per_mdaly, (c) => c.per_mdaly.toFixed(1)],
      ["vs_ref", "× average", (c) => c.vs_ref, (c) => ratio(c.vs_ref)],
      ["di", "India DALYs", (c) => c.dalys.IND?.v, (c) => M(c.dalys.IND?.v)],
      ["ti", "India trials", (c) => c.trials.IND, (c) => num(c.trials.IND)],
      ["sd", "India share of burden", (c) => c.share.IND.dalys, (c) => pct(c.share.IND.dalys)],
      ["st", "India share of trials", (c) => c.share.IND.trials, (c) => pct(c.share.IND.trials)],
    ];
    const col = cols.find((k) => k[0] === state.sort) || cols[4];
    const asc = ["label", "per", "vs_ref", "st"].includes(col[0]);
    const rows = d.causes.filter(visible).sort((a, b) => (asc ? d3.ascending : d3.descending)(col[2](a) ?? -1, col[2](b) ?? -1));
    const t = document.getElementById("bd-table");
    t.innerHTML = `<thead><tr>${cols.map((k) => `<th data-sort="${k[0]}" class="${k[0] === col[0] ? "sorted" : ""}">${esc(k[1])}${k[0] === col[0] ? (asc ? " ▲" : " ▼") : ""}</th>`).join("")}</tr></thead>
      <tbody>${rows.map((c) => `<tr data-code="${c.code}" class="${c.code === state.c ? "sel" : ""}">${cols.map((k) => `<td>${k[3](c)}</td>`).join("")}</tr>`).join("")}</tbody>`;
    t.querySelectorAll("th[data-sort]").forEach((th) => th.addEventListener("click", () => { state.sort = th.dataset.sort; syncURL(); renderTable(); }));
    t.querySelectorAll("tr[data-code]").forEach((tr) => tr.addEventListener("click", () => select(+tr.dataset.code)));
  }

  /* ------------------------------------------------------------------ boot */
  fetch("/api/burden").then((r) => r.json().then((j) => ({ ok: r.ok, j }))).then(({ ok, j }) => {
    if (!ok) throw new Error(j.error || "could not load /api/burden");
    state.d = j;
    if (!j.causes.some((c) => c.code === state.c)) state.c = 1110;
    render();
    let w = window.innerWidth;
    window.addEventListener("resize", () => { if (Math.abs(window.innerWidth - w) > 40) { w = window.innerWidth; render(); } });
  }).catch((e) => {
    const el = document.getElementById("global-alert");
    el.textContent = `Could not load the data: ${e.message}`;
    el.hidden = false;
    document.getElementById("footer-status").textContent = "error";
  });
})();
