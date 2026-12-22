/* Drug Atlas index (/drugs): 50 WHO essential medicines across regulators and markets. */
(function () {
  "use strict";
  const { esc, v, year, money, pill, getJSON, showError, SERIES, marker, legendHTML } = window.DA;
  const C = { ink: "#1F272D", muted: "#6C767E", border: "#D3CEC2", teal: "#1A6B6D", surface: "#F2EFE8" };

  const params = new URLSearchParams(window.location.search);
  const state = { data: null, area: params.get("area") || "all", q: params.get("q") || "", sort: params.get("sort") || "fda" };

  function syncURL() {
    const p = new URLSearchParams();
    if (state.area !== "all") p.set("area", state.area);
    if (state.q) p.set("q", state.q);
    if (state.sort !== "fda") p.set("sort", state.sort);
    history.replaceState(null, "", `${window.location.pathname}${p.toString() ? "?" + p : ""}`);
  }

  const areaOf = (m) => m.area.split(" (")[0].split(" / ")[0];
  const fmtRatio = (r) => (r >= 10 ? r.toFixed(0) : r >= 1 ? r.toFixed(1) : r.toFixed(2)) + "×";

  function filtered() {
    const q = state.q.trim().toLowerCase();
    return state.data.molecules.filter(
      (m) => (state.area === "all" || areaOf(m) === state.area) && (!q || `${m.inn} ${m.area} ${(v(m.src.eml?.atc) || []).join(" ")}`.toLowerCase().includes(q))
    );
  }

  function row(m) {
    const s = m.src;
    const us = v(s.prices.us), uk = v(s.prices.uk);
    return {
      m,
      us,
      uk,
      ratio: us && uk ? us / uk : null,
      fda: year(s.fda.first_approval),
      eml: year(s.eml?.first_added),
      india: v(s.india.cdsco_first),
      indiaKind: v(s.india.cdsco_first_kind),
      anda: v(s.fda.applications)?.ANDA ?? 0,
      ema: v(s.ema.central_products) ?? 0,
      ca: v(s.canada.marketed) ?? 0,
    };
  }

  /* ---------------- Chart 1: US vs UK price per unit (log-log) ---------------- */
  function renderPriceScatter(el, rows) {
    const pts = rows.filter((r) => r.us && r.uk);
    const host = d3.select(el);
    host.selectAll("*").remove();
    const width = 640, height = 430, margin = { top: 18, right: 22, bottom: 50, left: 62 };
    const iw = width - margin.left - margin.right, ih = height - margin.top - margin.bottom;
    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`).attr("role", "img")
      .attr("aria-label", "Scatter of US versus UK price per unit, log scales");
    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);
    const all = pts.flatMap((p) => [p.us, p.uk]);
    const lo = Math.max(0.003, d3.min(all) / 1.6), hi = d3.max(all) * 1.6;
    const x = d3.scaleLog().domain([lo, hi]).range([0, iw]);
    const y = d3.scaleLog().domain([lo, hi]).range([ih, 0]);
    const ticks = [0.01, 0.1, 1, 10, 100, 1000].filter((t) => t >= lo && t <= hi);
    ticks.forEach((t) => {
      g.append("line").attr("x1", x(t)).attr("x2", x(t)).attr("y1", 0).attr("y2", ih).attr("stroke", C.border).attr("stroke-dasharray", "2,4");
      g.append("line").attr("y1", y(t)).attr("y2", y(t)).attr("x1", 0).attr("x2", iw).attr("stroke", C.border).attr("stroke-dasharray", "2,4");
    });
    g.append("g").attr("transform", `translate(0,${ih})`).call(d3.axisBottom(x).tickValues(ticks).tickFormat((d) => money(d)))
      .call((a) => a.selectAll("text").attr("font-family", "JetBrains Mono, monospace").attr("font-size", 10).attr("fill", C.muted))
      .call((a) => a.selectAll("line,path").attr("stroke", C.border));
    g.append("g").call(d3.axisLeft(y).tickValues(ticks).tickFormat((d) => money(d)))
      .call((a) => a.selectAll("text").attr("font-family", "JetBrains Mono, monospace").attr("font-size", 10).attr("fill", C.muted))
      .call((a) => a.selectAll("line,path").attr("stroke", C.border));
    // Parity and 3x bands
    [[1, "same price"], [3, "US 3× UK"], [1 / 3, "UK 3× US"]].forEach(([k, lab]) => {
      const a = Math.max(lo, lo / k), b = Math.min(hi, hi / k);
      g.append("line").attr("x1", x(a * k) < 0 ? 0 : x(a)).attr("y1", y(a * k)).attr("x2", x(b)).attr("y2", y(b * k))
        .attr("stroke", k === 1 ? C.muted : C.border).attr("stroke-width", k === 1 ? 1.2 : 1).attr("stroke-dasharray", k === 1 ? "5,4" : "2,3");
      const lx = k >= 1 ? b / 1.4 : b / 1.4;
      g.append("text").attr("x", x(lx)).attr("y", y(lx * k) - 6).attr("text-anchor", "end").attr("font-size", 10).attr("fill", C.muted).text(lab);
    });
    g.append("text").attr("x", iw / 2).attr("y", ih + 40).attr("text-anchor", "middle").attr("font-size", 11.5).attr("fill", C.muted)
      .text("UK: NHS Drug Tariff price per unit (US$, log scale)");
    g.append("text").attr("transform", "rotate(-90)").attr("x", -ih / 2).attr("y", -48).attr("text-anchor", "middle").attr("font-size", 11.5).attr("fill", C.muted)
      .text("US: NADAC price per unit (US$, log scale)");
    // Selective labels: the six biggest gaps
    // Greedy: biggest gaps first, skip any label that would collide with one already placed
    const placed = [];
    const labelled = new Set();
    pts.slice().sort((a, b) => Math.abs(Math.log(b.ratio)) - Math.abs(Math.log(a.ratio))).forEach((p) => {
      if (labelled.size >= 6) return;
      const px = x(p.uk), py = y(p.us);
      if (placed.some(([qx, qy]) => Math.abs(qx - px) < 95 && Math.abs(qy - py) < 15)) return;
      placed.push([px, py]);
      labelled.add(p.m.id);
    });
    const dots = g.selectAll("g.pt").data(pts).enter().append("g").attr("class", "pt")
      .attr("transform", (p) => `translate(${x(p.uk)},${y(p.us)})`).style("cursor", "pointer")
      .on("click", (ev, p) => (window.location.href = `/medicine-atlas/drug/${p.m.id}`))
      .on("mouseover", (ev, p) => {
        const s = p.m.src.prices;
        AtlasCharts.showTip(ev, `<strong>${esc(p.m.inn)}</strong><div class="tip-meta">${esc(s.label || "")}</div>
          US (NADAC): <b>${money(p.us)}</b><br>UK (Drug Tariff): <b>${money(p.uk)}</b><br>
          US ÷ UK: <b>${fmtRatio(p.ratio)}</b>
          ${s.note ? `<div style="margin-top:4px;opacity:.85">${esc(s.note)}</div>` : ""}<div style="margin-top:4px;opacity:.7">Click to open the molecule page</div>`);
      })
      .on("mousemove", AtlasCharts.moveTip)
      .on("mouseout", AtlasCharts.hideTip);
    dots.append("circle").attr("r", 12).attr("fill", "transparent");
    dots.append("circle").attr("r", 5).attr("fill", C.teal).attr("stroke", C.surface).attr("stroke-width", 2);
    // Labels flip to the left of the dot near the right edge so they never clip
    dots.filter((p) => labelled.has(p.m.id)).append("text")
      .attr("x", (p) => (x(p.uk) > iw - 90 ? -8 : 8)).attr("text-anchor", (p) => (x(p.uk) > iw - 90 ? "end" : "start"))
      .attr("y", 4).attr("font-size", 10.5).attr("fill", C.ink)
      .text((p) => p.m.inn.split(" (")[0]);
  }

  /* ---------------- Chart 2: when each system first acted ---------------- */
  function renderTimeline(el, rows) {
    const data = rows.slice().sort((a, b) => (a.fda ?? 9999) - (b.fda ?? 9999) || a.m.inn.localeCompare(b.m.inn));
    const host = d3.select(el);
    host.selectAll("*").remove();
    const rowH = 17, width = 640, margin = { top: 26, right: 16, bottom: 30, left: 168 };
    const height = margin.top + margin.bottom + data.length * rowH;
    const iw = width - margin.left - margin.right;
    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`).attr("role", "img")
      .attr("aria-label", "Timeline per molecule of WHO EML listing, FDA first approval and first CDSCO entry");
    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);
    const x = d3.scaleLinear().domain([1950, 2026]).range([0, iw]);
    [1960, 1970, 1980, 1990, 2000, 2010, 2020].forEach((t) => {
      g.append("line").attr("x1", x(t)).attr("x2", x(t)).attr("y1", -6).attr("y2", data.length * rowH).attr("stroke", C.border).attr("stroke-dasharray", "2,4");
      g.append("text").attr("x", x(t)).attr("y", -10).attr("text-anchor", "middle").attr("font-family", "JetBrains Mono, monospace").attr("font-size", 10).attr("fill", C.muted).text(t);
    });
    data.forEach((r, i) => {
      const cy = i * rowH + rowH / 2;
      const row = g.append("g").attr("transform", `translate(0,${cy})`);
      row.append("a").attr("href", `/medicine-atlas/drug/${r.m.id}`).append("text").attr("x", -8).attr("y", 4).attr("text-anchor", "end").attr("font-size", 11)
        .attr("fill", C.ink).text(r.m.inn.split(" (")[0]);
      const yrs = [r.eml, r.fda, r.india].filter((y) => y);
      if (yrs.length > 1) {
        row.append("line").attr("x1", x(d3.min(yrs))).attr("x2", x(d3.max(yrs))).attr("stroke", C.border).attr("stroke-width", 2);
      }
      const marks = [
        ["eml", r.eml, true],
        ["fda", r.fda, true],
        ["india", r.india, r.indiaKind === "molecule"],
      ];
      marks.forEach(([k, yv, filled]) => {
        if (!yv) return;
        const mk = row.append("g").attr("transform", `translate(${x(Math.max(1950, yv))},0)`).style("cursor", "pointer");
        mk.append("circle").attr("r", 8).attr("fill", "transparent");
        marker(mk, SERIES[k].shape, 9)
          .attr("fill", filled ? SERIES[k].color : C.surface)
          .attr("stroke", filled ? C.surface : SERIES[k].color)
          .attr("stroke-width", filled ? 1.5 : 1.8);
        mk.on("mouseover", (ev) => {
          const extra = k === "india" ? `<br>Entry type: <b>${esc(r.indiaKind || "")}</b>` : k === "fda" && yv < 1985 ? "<br>Drugs@FDA records before 1984 can be incomplete." : "";
          AtlasCharts.showTip(ev, `<strong>${esc(r.m.inn)}</strong><div class="tip-meta">${esc(SERIES[k].label)}</div><b>${yv < 1950 ? yv + " (before chart start)" : yv}</b>${extra}`);
        }).on("mousemove", AtlasCharts.moveTip).on("mouseout", AtlasCharts.hideTip)
          .on("click", () => (window.location.href = `/medicine-atlas/drug/${r.m.id}`));
      });
      if (!r.fda) {
        row.append("text").attr("x", iw).attr("y", 4).attr("text-anchor", "end").attr("font-size", 9.5).attr("fill", C.muted).text("not FDA-approved");
      }
    });
  }

  function render() {
    const d = state.data;
    const rows = filtered().map(row);
    const allRows = d.molecules.map(row);
    const areas = [...new Set(d.molecules.map(areaOf))].sort();
    const el = document.getElementById("view-drugs");
    const nUS = allRows.filter((r) => r.us).length, nUK = allRows.filter((r) => r.uk).length, nBoth = allRows.filter((r) => r.ratio).length;
    const ukCheaper = allRows.filter((r) => r.ratio && r.ratio > 1.15).length, usCheaper = allRows.filter((r) => r.ratio && r.ratio < 1 / 1.15).length;
    const noFda = allRows.filter((r) => !r.fda && !(v(r.m.src.fda.applications)?.NDA || v(r.m.src.fda.applications)?.ANDA || v(r.m.src.fda.applications)?.BLA)).map((r) => r.m.inn.split(" (")[0]);

    document.getElementById("da-stats").innerHTML = `
      <div class="stat-pill"><span class="stat-label">Molecules</span><span class="stat-val">${d.molecules.length}</span></div>
      <div class="stat-pill"><span class="stat-label">US · UK prices</span><span class="stat-val">${nUS} · ${nUK}</span></div>
      <div class="stat-pill"><span class="stat-label">India prices</span><span class="stat-val">0 (pending)</span></div>
      <div class="stat-pill"><span class="stat-label">Built</span><span class="stat-val">${esc(d.meta.built)}</span></div>`;

    el.innerHTML = `
      <div class="story-lead">
        <div>
          <div class="story-kicker">SUB-DASHBOARD 07 · COMPARATIVE DRUG ATLAS · PILOT</div>
          <h2>Same molecule, five regulators, different prices: 50 essential medicines side by side.</h2>
          <p>Every medicine here is on the WHO Model List of Essential Medicines. For each one the atlas pulls the US FDA record (applications, first approval, generics, label ingredients), EU central authorisations, the UK NHS Drug Tariff, Health Canada's product database and India's CDSCO new-drug lists, and compares what a pharmacy pays per unit. Of the ${nBoth} medicines priced in both the US and the UK, the UK pays clearly less for ${ukCheaper} and the US for ${usCheaper}. Open any molecule for its full record and review questions.</p>
        </div>
        <div class="story-callout">
          <strong>How to read the numbers</strong>
          Every value carries a source and date (hover the pills). US prices are what pharmacies pay (CMS NADAC ${esc(d.meta.sources.nadac_as_of)}); UK prices are NHS reimbursement (${esc(d.meta.sources.drug_tariff)}). India prices are not collected yet: NPPA and Jan Aushadhi cannot be reached from the server. ${noFda.length ? `Not approved in the US: ${esc(noFda.join(", "))}.` : ""} <em>Educational use only — not for clinical decisions.</em>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-head"><div>
            <h3>Same tablet, two health systems</h3>
            <p class="card-sub">Price per unit at a comparable strength. Dots above the dashed line cost more in the US. Hover for the exact products; click to open a molecule.</p>
          </div><span class="viz-tag">Log–Log Parity Scatter</span></div>
          <div id="viz-da-scatter" class="viz-box"></div>
        </div>
        <div class="card">
          <div class="card-head"><div>
            <h3>When each system first acted</h3>
            <p class="card-sub">Sorted by US first approval. India's lists record every new combination, formulation and indication as a "new drug", so a hollow diamond means the first entry was a variant, not the molecule itself.</p>
          </div><span class="viz-tag">Regulatory Timeline</span></div>
          ${legendHTML()}
          <div id="viz-da-timeline" class="viz-box"></div>
        </div>
      </div>

      <div class="card">
        <div class="card-head"><div>
          <h3>All ${d.molecules.length} molecules</h3>
          <p class="card-sub">Filter by therapeutic area or search by name or ATC code. The filters are saved in the page address, so a filtered view can be bookmarked or shared.</p>
        </div><span class="viz-tag">Comparative Table</span></div>
        <div class="prov-filters">
          <select id="da-area"><option value="all">All areas</option>${areas.map((a) => `<option ${a === state.area ? "selected" : ""}>${esc(a)}</option>`).join("")}</select>
          <input id="da-q" type="search" placeholder="Search molecule or ATC code" value="${esc(state.q)}" style="min-width:240px">
          <span class="mono" style="font-size:12px;color:var(--ink-muted);align-self:center">${rows.length} of ${d.molecules.length}</span>
        </div>
        <div class="data-table-wrap">
          <table class="atlas-table da-table">
            <thead><tr>
              <th>Molecule</th><th>Area</th><th>Unit compared</th><th>US $/unit</th><th>UK $/unit</th><th>US ÷ UK</th>
              <th>WHO EML</th><th>US first approval</th><th>India first CDSCO entry</th><th>US generics (ANDA)</th><th>EU central</th><th>Canada marketed</th><th>ATC</th>
            </tr></thead>
            <tbody>
              ${rows
                .sort((a, b) => (a.fda ?? 9999) - (b.fda ?? 9999))
                .map((r) => `<tr>
                  <td><a href="/medicine-atlas/drug/${r.m.id}"><strong>${esc(r.m.inn)}</strong></a></td>
                  <td class="da-wrap">${esc(r.m.area)}</td>
                  <td class="da-wrap">${esc(r.m.src.prices.label || "—")}</td>
                  <td class="mono">${money(r.us)}</td>
                  <td class="mono">${money(r.uk)}</td>
                  <td class="mono">${r.ratio ? fmtRatio(r.ratio) : "—"}</td>
                  <td class="mono">${r.eml ?? "equiv."}</td>
                  <td class="mono">${r.fda ?? "—"}</td>
                  <td class="mono">${r.india ? `${r.india} <span class="da-kind">${esc(r.indiaKind)}</span>` : "—"}</td>
                  <td class="mono">${r.anda}</td>
                  <td class="mono">${r.ema}</td>
                  <td class="mono">${r.ca}</td>
                  <td class="mono">${esc((v(r.m.src.eml?.atc) || []).join(" "))}</td>
                </tr>`)
                .join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
    renderPriceScatter(document.getElementById("viz-da-scatter"), rows);
    renderTimeline(document.getElementById("viz-da-timeline"), rows);

    document.getElementById("da-area").addEventListener("change", (e) => {
      state.area = e.target.value;
      syncURL();
      render();
    });
    document.getElementById("da-q").addEventListener("input", (e) => {
      state.q = e.target.value;
      syncURL();
      render();
      const inp = document.getElementById("da-q");
      inp.focus();
      inp.setSelectionRange(inp.value.length, inp.value.length);
    });
    document.getElementById("footer-status").textContent =
      `Built ${d.meta.built} · NADAC ${d.meta.sources.nadac_as_of} · ${d.meta.sources.drug_tariff} · ${d.meta.sources.cdsco_lists} CDSCO lists · ${d.meta.sources.ema_records} EMA records`;
  }

  window.addEventListener("DOMContentLoaded", async () => {
    try {
      state.data = await getJSON("/api/drugatlas");
      render();
    } catch (err) {
      showError("Failed to load the Drug Atlas: " + err.message);
    }
  });
})();
