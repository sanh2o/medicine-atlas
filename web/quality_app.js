/* Sub-Dashboard 20: Quality & shortages (/quality).
 * Data: /api/quality (openFDA shortages + enforcement reports via scripts/fetch_quality.py, classified in medicineatlas/quality.py;
 * India testing and syrup timeline hand-checked there). URL state: ?k=<india|other|notmaker>&sf=<all|inj|oral>&ev=<event id>
 * Three-series palette (terracotta / indigo / ochre) is an adjacent run of the validated group palette used on /burden. */
(function () {
  "use strict";

  const C = { ink: "#1F272D", ink2: "#4C5760", muted: "#6C767E", border: "#D3CEC2", strong: "#B8B2A4", surface: "#F2EFE8", grid: "#E2DED4" };
  const KIND = {
    india: { label: "Indian-owned or India-based makers", colour: "#C0553A" },
    other: { label: "Other manufacturers", colour: "#4A62B0" },
    notmaker: { label: "Compounders, repackagers, shops", colour: "#A8701A" },
  };
  const FORM = { inj: { label: "Injections", colour: "#4A62B0" }, oral: { label: "Tablets and capsules", colour: "#C0553A" }, other: { label: "Other forms", colour: "#A8701A" } };
  const tip = window.AtlasCharts;
  const params = new URLSearchParams(location.search);
  const state = { d: null, sf: params.get("sf") || "all", stacked: params.get("rv") !== "share" };

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  const num = (v) => (v == null ? "—" : d3.format(",")(v));
  const pct = (v, dp = 0) => (v == null || isNaN(v) ? "—" : `${(v * 100).toFixed(dp)}%`);
  const narrow = () => window.innerWidth < 640;
  const formOf = (f) => (/inject/i.test(f || "") ? "inj" : /tablet|capsule/i.test(f || "") ? "oral" : "other");
  const pill = (b) => `<span class="pill ${b === "sourced" ? "pill-teal" : b === "reported" ? "pill-indigo" : "pill-ochre"}">${esc(b)}</span>`;

  function syncURL() {
    const p = new URLSearchParams();
    if (state.sf !== "all") p.set("sf", state.sf);
    if (!state.stacked) p.set("rv", "share");
    history.replaceState(null, "", `${location.pathname}${p.toString() ? "?" + p : ""}`);
  }

  function render() {
    const d = state.d, R = d.recalls, S = d.shortages;
    const shareInd = R.india_share_of_makers;
    const rIn = R.reasons.india, rOt = R.reasons.other;
    const nIn = d3.sum(rIn, (x) => x.n), nOt = d3.sum(rOt, (x) => x.n);
    const impIn = (rIn.find((x) => x.id === "impurity")?.n || 0) / nIn, impOt = (rOt.find((x) => x.id === "impurity")?.n || 0) / nOt;
    const c1In = (R.classes.india["Class I"] || 0) / nIn, c1Ot = (R.classes.other["Class I"] || 0) / nOt;
    const long = S.medicines.filter((m) => (m.years || 0) >= 5).length;
    const y0 = R.years[0], y1 = R.years[R.years.length - 1];

    document.getElementById("ql-stats").innerHTML = [
      ["US medicines in shortage now", num(S.medicines.length)],
      [`FDA drug-recall records ${y0}–${y1}`, num(R.kinds.india + R.kinds.other + R.kinds.notmaker)],
      ["Indian firms' share of maker recalls", pct(shareInd)],
    ].map(([k, v]) => `<div class="stat-pill"><span class="stat-label">${esc(k)}</span><span class="stat-val">${v}</span></div>`).join("");

    const el = document.getElementById("view-ql");
    el.innerHTML = `
      <div class="story-lead">
        <div>
          <div class="story-kicker">Sub-Dashboard 20 · openFDA shortages (${esc(d.sources.shortages.last_updated)}) and enforcement reports (${esc(d.sources.recalls.last_updated)}) · built ${esc(d.built)}</div>
          <h2>Indian firms make ${pct(d.us_generic_share.value)} of America's generic prescriptions and account for ${pct(shareInd)} of its drug recalls by manufacturers since ${esc(y0)}. A quarter of theirs are for impurities.</h2>
          <p>Every recall of a medicine sold in the US goes into the FDA's enforcement reports, and every shortage onto its shortage list. Read together, they show two different problems. <strong>Recalls</strong> are about quality: ${pct(impIn)} of recalls by Indian-owned firms are for impurities (mostly nitrosamines in blood-pressure, heartburn and diabetes pills since 2018), against ${pct(impOt)} for other manufacturers; fewer of theirs are in the most dangerous class (${pct(c1In, 1)} Class I against ${pct(c1Ot, 1)}). <strong>Shortages</strong> are about money: most are cheap sterile injections with few makers, some short for more than a decade. India's own inspectors find about 3% of the samples they test substandard, and contaminated syrups keep killing children.</p>
        </div>
        <div class="story-callout"><strong>${num(S.medicines.length)} medicines</strong> are in short supply in the US today; ${pct(S.injectable_share)} of the affected packages are injections, and ${num(long)} of the medicines have been on the list for five years or more. Recalls and shortages meet when a plant that makes a cheap injection fails an inspection and nobody else makes it.</div>
      </div>

      <div class="grid-asymmetric">
        <div class="card">
          <div class="card-head">
            <div><h3>US drug recalls per year, by who made the product</h3>
            <p class="card-sub">One record per recalled product. Compounding pharmacies and repackagers make up a large share of all recalls but do not make approved generics, so they are shown separately. Hover a bar for the year.</p></div>
            <div class="lens-bar" style="margin-bottom:0"><button class="lens-btn ${state.stacked ? "active" : ""}" data-rv="n">Records</button><button class="lens-btn ${!state.stacked ? "active" : ""}" data-rv="share">Share</button></div>
          </div>
          <div class="ql-legend">${Object.values(KIND).map((k) => `<span><i style="background:${k.colour}"></i>${esc(k.label)}</span>`).join("")}</div>
          <div class="viz-box" id="ql-years" style="min-height:300px"></div>
        </div>
        <div class="card">
          <div class="card-head"><div><h3>Why they were recalled</h3><p class="card-sub">Share of each group's recall records by reason (classified from the FDA's reason text; patterns under Method).</p></div></div>
          <div class="ql-legend"><span><i style="background:${KIND.india.colour}"></i>Indian makers</span><span><i style="background:${KIND.other.colour}"></i>other makers</span></div>
          <div class="viz-box" id="ql-reasons"></div>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-head"><div><h3>Indian groups behind the recalls</h3><p class="card-sub">Recall records ${esc(y0)}–${esc(y1)} by group (US subsidiaries included). Bigger groups sell more products, so more recalls partly mean more sales.</p></div></div>
          <div class="viz-box" id="ql-groups"></div>
        </div>
        <div class="card">
          <div class="card-head"><div><h3>The largest recalls by Indian firms</h3><p class="card-sub">Recall events covering the most products. Class I = could cause serious harm or death.</p></div></div>
          <div class="data-table-wrap"><table class="atlas-table ql-ev" id="ql-events"></table></div>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div><h3>How long US shortages last</h3>
          <p class="card-sub">Each dot is a medicine on the FDA shortage list today, placed at the date its shortage was first posted. Hover for details; the table lists them all.</p></div>
          <div class="lens-bar" style="margin-bottom:0">${[["all", "All"], ["inj", "Injections"], ["oral", "Tablets and capsules"], ["other", "Other"]].map(([k, l]) => `<button class="lens-btn ${state.sf === k ? "active" : ""}" data-sf="${k}">${l}</button>`).join("")}</div>
        </div>
        <div class="ql-legend">${Object.values(FORM).map((k) => `<span><i style="background:${k.colour}"></i>${esc(k.label)}</span>`).join("")}</div>
        <div class="viz-box" id="ql-strip" style="min-height:200px"></div>
        <details class="ql-more"><summary>All ${num(S.medicines.length)} medicines in shortage</summary><div class="data-table-wrap"><table class="atlas-table" id="ql-short"></table></div></details>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-head"><div><h3>India's own drug tests</h3><p class="card-sub">Samples tested by central and state drug inspectors each financial year, as reported to Parliament.</p></div><span class="viz-tag">Parliament answers</span></div>
          <div class="data-table-wrap"><table class="atlas-table" id="ql-india"></table></div>
          <p class="da-note">${esc(d.india_testing_note)}</p>
        </div>
        <div class="card">
          <div class="card-head"><div><h3>Poisoned syrups, 1972–2025</h3><p class="card-sub">Deaths from medicines made with diethylene glycol instead of a pharmaceutical solvent, India-made.</p></div></div>
          <ol class="ql-syr">${d.syrups.map((s) => `<li><b>${s.y}</b><div><strong>${esc(s.where)}</strong> · ${esc(s.deaths)}<br><span>${esc(s.what)}</span> ${pill(s.basis)} <a href="${esc(s.src)}" target="_blank" rel="noopener">source ↗</a></div></li>`).join("")}</ol>
          <p class="da-note">${esc(d.syrup_note)}</p>
        </div>
      </div>

      <div class="card">
        <div class="card-head"><div><h3>Drug Atlas medicines in these lists</h3><p class="card-sub">The Drug Atlas's essential medicines that appear in today's US shortage list, or in recall records whose product description names them (combination products included). Click a name for its Drug Atlas page.</p></div></div>
        <div class="data-table-wrap"><table class="atlas-table" id="ql-mols"></table></div>
      </div>

      <div class="card">
        <div class="card-head"><div><h3>Method and sources</h3></div></div>
        <ul class="bd-caveats">
          <li>${esc(d.method.unit)} Recalls are counted by the date the firm started them, ${esc(y0)} onwards.</li>
          <li><b>Indian makers:</b> ${esc(d.method.india)}</li>
          <li><b>Compounders, repackagers, shops:</b> ${esc(d.method.notmaker)}</li>
          <li><b>Reasons:</b> the first matching pattern wins, in this order: ${d.method.reasons.map((r) => `${esc(r.label)} (<code>${esc(r.pattern)}</code>)`).join("; ")}.</li>
          <li>A recall share is not a quality rate: firms that sell more products have more to recall, and the FDA inspects foreign plants less often than US ones.</li>
        </ul>
        <p class="da-note">${pill("sourced")} <a href="${esc(d.sources.recalls.page)}" target="_blank" rel="noopener">FDA Enforcement Reports</a> and <a href="${esc(d.sources.shortages.page)}" target="_blank" rel="noopener">FDA Drug Shortages</a>, both through openFDA (<code>${esc(d.sources.recalls.url)}</code>, <code>${esc(d.sources.shortages.url)}</code>). ${pill(d.us_generic_share.basis)} ${esc(d.us_generic_share.note)} <a href="${esc(d.us_generic_share.src)}" target="_blank" rel="noopener">IQVIA ↗</a>. ${pill("editorial")} Firm and reason classification. Refresh with <code>python3 scripts/fetch_quality.py</code>.</p>
      </div>`;

    el.querySelectorAll("[data-rv]").forEach((b) => b.addEventListener("click", () => { state.stacked = b.dataset.rv === "n"; syncURL(); el.querySelectorAll("[data-rv]").forEach((k) => k.classList.toggle("active", k === b)); renderYears(); }));
    el.querySelectorAll("[data-sf]").forEach((b) => b.addEventListener("click", () => { state.sf = b.dataset.sf; syncURL(); el.querySelectorAll("[data-sf]").forEach((k) => k.classList.toggle("active", k === b)); renderStrip(); renderShortTable(); }));
    renderYears(); renderReasons(); renderGroups(); renderEvents(); renderStrip(); renderShortTable(); renderIndia(); renderMols();
    document.getElementById("footer-status").textContent = `${num(R.kinds.india + R.kinds.other + R.kinds.notmaker)} recall records · ${num(S.packages)} shortage packages · built ${d.built}`;
  }

  function axisStyle(g) { g.selectAll("text").attr("fill", C.muted); g.selectAll("line,path").attr("stroke", C.strong); }

  function renderYears() {
    const d = state.d, rows = d.recalls.per_year;
    const box = document.getElementById("ql-years");
    const W = box.clientWidth || 700, H = 300, m = { t: 10, r: 10, b: 28, l: 48 };
    const keys = ["india", "other", "notmaker"];
    const data = rows.map((r) => {
      const tot = keys.reduce((s, k) => s + (r[k] || 0), 0);
      return { y: r.y, tot, ...Object.fromEntries(keys.map((k) => [k, state.stacked ? r[k] || 0 : tot ? (r[k] || 0) / tot : 0])) };
    });
    const st = d3.stack().keys(keys)(data);
    const x = d3.scaleBand().domain(data.map((r) => r.y)).range([m.l, W - m.r]).padding(0.18);
    const y = d3.scaleLinear().domain([0, state.stacked ? d3.max(data, (r) => r.tot) * 1.05 : 1]).range([H - m.b, m.t]).nice();
    const svg = d3.select(box).html("").append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("width", "100%");
    svg.append("g").attr("transform", `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(x.domain().filter((v, i) => !narrow() || i % 3 === 0)).tickFormat((v) => (narrow() ? `’${v.slice(2)}` : v)).tickSizeOuter(0)).call(axisStyle);
    svg.append("g").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(state.stacked ? d3.format(",") : d3.format(".0%")).tickSize(-(W - m.l - m.r)))
      .call((g) => g.selectAll("line").attr("stroke", C.grid)).call((g) => g.select(".domain").remove()).call((g) => g.selectAll("text").attr("fill", C.muted));
    svg.append("g").selectAll("g").data(st).join("g").attr("fill", (s) => KIND[s.key].colour)
      .selectAll("rect").data((s) => s.map((v) => ({ v, key: s.key }))).join("rect")
      .attr("x", (p) => x(p.v.data.y)).attr("width", x.bandwidth()).attr("y", (p) => y(p.v[1]) + 1).attr("height", (p) => Math.max(0, y(p.v[0]) - y(p.v[1]) - 1))
      .on("mouseenter", (ev, p) => {
        const r = rows.find((q) => q.y === p.v.data.y), tot = keys.reduce((s, k) => s + (r[k] || 0), 0);
        tip.showTip(ev, `<strong>${r.y}</strong> · ${num(tot)} recall records<br>` + keys.map((k) => `<span style="color:${KIND[k].colour}">■</span> ${esc(KIND[k].label)}: ${num(r[k] || 0)} (${pct((r[k] || 0) / tot)})`).join("<br>"));
      }).on("mousemove", (ev) => tip.moveTip(ev)).on("mouseleave", () => tip.hideTip());
  }

  function hbars(boxId, items, opts) {
    const box = document.getElementById(boxId);
    const W = box.clientWidth || 500, rh = opts.rh || 22, lw = narrow() ? 120 : opts.lw || 190;
    const m = { t: 6, r: 48, b: 6, l: lw };
    const H = m.t + m.b + items.length * rh;
    const mx = d3.max(items, (it) => d3.max(it.vals, (v) => v.v));
    const x = d3.scaleLinear().domain([0, mx]).range([m.l, W - m.r]);
    const svg = d3.select(box).html("").append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("width", "100%");
    items.forEach((it, i) => {
      const y0 = m.t + i * rh, bh = (rh - 6) / it.vals.length;
      const lab = narrow() && it.label.length > 17 ? it.label.slice(0, 16) + "…" : it.label;
      svg.append("text").attr("x", m.l - 8).attr("y", y0 + rh / 2 - 1).attr("dy", "0.35em").attr("text-anchor", "end").attr("class", "bd-rowlab").text(lab);
      it.vals.forEach((v, j) => {
        const g = svg.append("g").on("mouseenter", (ev) => tip.showTip(ev, opts.tip(it, v))).on("mousemove", (ev) => tip.moveTip(ev)).on("mouseleave", () => tip.hideTip());
        g.append("rect").attr("x", m.l).attr("y", y0 + 2 + j * bh).attr("width", Math.max(1, x(v.v) - m.l)).attr("height", bh - 1).attr("rx", 2).attr("fill", v.colour);
        g.append("text").attr("x", x(v.v) + 4).attr("y", y0 + 2 + j * bh + bh / 2).attr("dy", "0.35em").attr("class", "ql-val").text(opts.fmt(v.v));
      });
    });
  }

  function renderReasons() {
    const R = state.d.recalls.reasons;
    const nIn = d3.sum(R.india, (x) => x.n), nOt = d3.sum(R.other, (x) => x.n);
    const ids = R.india.map((x) => x.id).concat(R.other.map((x) => x.id)).filter((v, i, a) => a.indexOf(v) === i && v !== "other");
    const items = ids.map((id) => {
      const a = R.india.find((x) => x.id === id), b = R.other.find((x) => x.id === id);
      return { label: (a || b).label, vals: [{ v: (a?.n || 0) / nIn, n: a?.n || 0, who: "Indian makers", colour: KIND.india.colour }, { v: (b?.n || 0) / nOt, n: b?.n || 0, who: "Other makers", colour: KIND.other.colour }] };
    }).sort((p, q) => q.vals[0].v - p.vals[0].v);
    hbars("ql-reasons", items, { rh: 30, lw: 230, fmt: (v) => pct(v), tip: (it, v) => `<strong>${esc(it.label)}</strong><br>${esc(v.who)}: ${num(v.n)} records (${pct(v.v, 1)})` });
  }

  function renderGroups() {
    const G = state.d.recalls.groups;
    hbars("ql-groups", G.map((g) => ({ label: g.name.replace(/ \(.*\)/, ""), full: g.name, vals: [{ v: g.n, colour: KIND.india.colour }] })),
      { rh: 22, lw: 200, fmt: (v) => num(v), tip: (it, v) => `<strong>${esc(it.full)}</strong><br>${num(v.v)} recall records` });
  }

  function renderEvents() {
    const E = state.d.recalls.top_events;
    document.getElementById("ql-events").innerHTML = `<thead><tr><th>Started</th><th>Firm</th><th>Products</th><th>Class</th><th>Reason</th></tr></thead><tbody>${E.map((e) =>
      `<tr><td class="mono">${esc(e.date)}</td><td>${esc(e.firm)}</td><td>${num(e.products)}</td><td>${esc((e.cls || "").replace("Class ", ""))}</td><td title="${esc(e.example)}">${esc(e.reason.length > 110 ? e.reason.slice(0, 108) + "…" : e.reason)}</td></tr>`).join("")}</tbody>`;
  }

  function shortRows() {
    return state.d.shortages.medicines.filter((m) => state.sf === "all" || formOf(m.form) === state.sf);
  }

  function renderStrip() {
    const rows = shortRows().filter((m) => m.first);
    const box = document.getElementById("ql-strip");
    const W = box.clientWidth || 900, r = narrow() ? 4.5 : 6, m = { t: 10, r: 16, b: 28, l: 16 };
    const t0 = new Date(2011, 6, 1), t1 = new Date(state.d.built);
    const x = d3.scaleTime().domain([t0, t1]).range([m.l, W - m.r]);
    // stack dots in columns per quarter
    const col = (dte) => Math.round(x(new Date(dte)) / (2 * r + 1));
    const stacks = new Map();
    const pts = rows.map((mm) => {
      const c = col(mm.first), k = stacks.get(c) || 0;
      stacks.set(c, k + 1);
      return { mm, cx: c * (2 * r + 1), k };
    });
    const maxK = d3.max(pts, (p) => p.k) || 0;
    const H = m.t + m.b + (maxK + 1) * (2 * r + 1) + 6;
    const svg = d3.select(box).html("").append("svg").attr("viewBox", `0 0 ${W} ${Math.max(H, 120)}`).attr("width", "100%");
    const base = Math.max(H, 120) - m.b;
    svg.append("g").attr("transform", `translate(0,${base})`).call(d3.axisBottom(x).ticks(d3.timeYear.every(narrow() ? 3 : 1)).tickFormat(d3.timeFormat(narrow() ? "’%y" : "%Y")).tickSizeOuter(0)).call(axisStyle);
    svg.append("g").selectAll("circle").data(pts).join("circle")
      .attr("cx", (p) => p.cx).attr("cy", (p) => base - r - 2 - p.k * (2 * r + 1)).attr("r", r)
      .attr("fill", (p) => FORM[formOf(p.mm.form)].colour).attr("stroke", C.surface).attr("stroke-width", 1)
      .on("mouseenter", (ev, p) => tip.showTip(ev, `<strong>${esc(p.mm.name)}</strong><br>First posted ${esc(p.mm.first)} · ${p.mm.years} years<br>${num(p.mm.packages)} packages from ${num(p.mm.firms)} firms; ${num(p.mm.unavailable)} unavailable, ${num(p.mm.limited)} limited<br><span style="opacity:.75">${esc(p.mm.cats.join(", "))}${p.mm.reason ? " · reason given: " + esc(p.mm.reason) : ""}</span>`))
      .on("mousemove", (ev) => tip.moveTip(ev)).on("mouseleave", () => tip.hideTip());
  }

  function renderShortTable() {
    const rows = shortRows();
    document.getElementById("ql-short").innerHTML = `<thead><tr><th>Medicine</th><th>Form</th><th>Short since</th><th>Years</th><th>Packages</th><th>Unavailable</th><th>Firms</th><th>Area</th></tr></thead><tbody>${rows.map((m) =>
      `<tr><td>${esc(m.name)}</td><td>${esc(m.form)}</td><td class="mono">${esc(m.first)}</td><td>${m.years ?? "—"}</td><td>${num(m.packages)}</td><td>${num(m.unavailable)}</td><td>${num(m.firms)}</td><td>${esc(m.cats.join(", "))}</td></tr>`).join("")}</tbody>`;
  }

  function renderIndia() {
    const T = state.d.india_testing;
    document.getElementById("ql-india").innerHTML = `<thead><tr><th>Year</th><th>Samples tested</th><th>Not of standard quality</th><th>Spurious or adulterated</th><th>Prosecutions</th></tr></thead><tbody>${T.map((t) =>
      `<tr><td><a href="${esc(t.src)}" target="_blank" rel="noopener" title="${esc(t.where)}">${esc(t.fy)}</a></td><td>${num(t.tested)}</td><td>${num(t.nsq)} <span class="muted">(${pct(t.nsq / t.tested, 1)})</span></td><td>${num(t.spurious)} <span class="muted">(${pct(t.spurious / t.tested, 2)})</span></td><td>${num(t.prosecutions)}</td></tr>`).join("")}</tbody>`;
  }

  function renderMols() {
    const M = state.d.molecules;
    document.getElementById("ql-mols").innerHTML = `<thead><tr><th>Medicine</th><th>In US shortage now</th><th>Recall records naming it</th><th>of which Indian makers</th><th>Latest</th></tr></thead><tbody>${M.map((m) =>
      `<tr><td><a href="/medicine-atlas/drug/${esc(m.id)}">${esc(m.name)}</a></td><td>${m.shortages.length ? esc(m.shortages.join("; ")) : "—"}</td><td>${num(m.recalls)}</td><td>${num(m.recalls_india)}</td><td class="mono">${m.last_recall ? esc(m.last_recall.slice(0, 4)) : "—"}</td></tr>`).join("")}</tbody>`;
  }

  fetch("/api/quality").then((r) => r.json().then((j) => ({ ok: r.ok, j }))).then(({ ok, j }) => {
    if (!ok) throw new Error(j.error || "could not load /api/quality");
    state.d = j;
    render();
    let w = innerWidth;
    addEventListener("resize", () => { if (Math.abs(innerWidth - w) > 40) { w = innerWidth; render(); } });
  }).catch((e) => {
    const el = document.getElementById("global-alert");
    el.textContent = `Could not load the data: ${e.message}`;
    el.hidden = false;
    document.getElementById("footer-status").textContent = "error";
  });
})();
