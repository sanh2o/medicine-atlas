/* MedicineAtlas D3.js v7 Unconventional Visualization Suite
 * Inspired by observablehq.com/@d3/gallery:
 * 1. Zoomable Circle Packing (d3.pack) — Orchestrator Coverage & Readiness
 * 2. Alluvial Clinical Attrition & Cost Sankey (custom layout + cubic ribbons)
 * 3. Ridgeline / Joyplot Density (PSR B1919+21 inspired) — Global Affordability Cliff
 * 4. Multivariate Parallel Coordinates — CoGS vs US/India Prices vs Patents vs Exclusivity
 * 5. Marimekko / Proportional Band Chart — Pharmacy & PBM Gross-to-Net Chains
 * 6. Force-Directed Patent Thicket Beeswarm (d3.forceSimulation) + Exclusivity Dumbbell
 * 7. Force-Directed SETI@home Work-Unit DAG (interactive draggable graph)
 * 8. Radial Bipartite Arc Flow — 5% Mechanistic Ayurveda & Placebo Neurobiology
 * 9. Delaunay Voronoi Tessellation (d3.Delaunay) — Crowdsourcing vs Market Gap Landscape
 */

window.AtlasCharts = (function () {
  "use strict";

  // Provenance status pill (sourced / derived / estimate / assumption / hypothetical)
  const PROV_COLORS = { sourced: "#1A6B6D", derived: "#445B7E", estimate: "#B58129", assumption: "#6C767E", hypothetical: "#C0553A" };
  function provPill(status) {
    if (!status) return "";
    const col = PROV_COLORS[status] || "#6C767E";
    return `<span class="prov-pill" style="border-color:${col};color:${col}">${status}</span>`;
  }

  const COLORS = {
    teal: "#1A6B6D",
    terracotta: "#C0553A",
    ochre: "#B58129",
    sage: "#4B7957",
    indigo: "#445B7E",
    slate: "#2A343B",
    ink: "#1F272D",
    muted: "#6C767E",
    border: "#C9C3B5",
    surface: "#F2EFE8",
    canvas: "#E6E2D9",
  };

  const STATUS_COLOR = {
    ingested_spine: COLORS.indigo,
    synthesized_v01: COLORS.teal,
    crowdsource_ready: COLORS.sage,
    hard_market_gap: COLORS.terracotta,
  };

  const tipEl = () => document.getElementById("d3-tooltip");

  function showTip(event, html) {
    const el = tipEl();
    if (!el) return;
    el.innerHTML = html;
    el.hidden = false;
    moveTip(event);
  }

  function moveTip(event) {
    const el = tipEl();
    if (!el || el.hidden) return;
    const pad = 14;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rect = el.getBoundingClientRect();
    let x = event.clientX + pad;
    let y = event.clientY + pad;
    if (x + rect.width > vw - 12) x = event.clientX - rect.width - pad;
    if (y + rect.height > vh - 12) y = event.clientY - rect.height - pad;
    el.style.left = Math.max(8, x) + "px";
    el.style.top = Math.max(8, y) + "px";
  }

  function hideTip() {
    const el = tipEl();
    if (el) el.hidden = true;
  }

  function fmtUSD(v) {
    if (v === null || v === undefined) return "N/A";
    if (v >= 1_000_000) return "$" + (v / 1_000_000).toFixed(2) + "M";
    if (v >= 10_000) return "$" + Math.round(v / 1000) + "k";
    if (v >= 1000) return "$" + Math.round(v).toLocaleString();
    return "$" + (v < 20 ? v.toFixed(1) : Math.round(v));
  }

  /* -----------------------------------------------------------------------
   * 1. ZOOMABLE CIRCLE PACKING (d3.pack) — Master Orchestrator Coverage
   * ----------------------------------------------------------------------- */
  function renderOrchestratorPack(container, hierarchyData, onSelectNode) {
    const host = d3.select(container);
    host.selectAll("*").remove();

    const width = 620;
    const height = 560;

    const root = d3
      .pack()
      .size([width - 12, height - 12])
      .padding(6)(
      d3
        .hierarchy(hierarchyData)
        .sum((d) => d.value || 0)
        .sort((a, b) => b.value - a.value)
    );

    const svg = host
      .append("svg")
      .attr("viewBox", `-${width / 2} -${height / 2} ${width} ${height}`)
      .style("cursor", "pointer")
      .style("max-height", "540px");

    let focus = root;
    let view;

    const node = svg
      .append("g")
      .selectAll("circle")
      .data(root.descendants().slice(1))
      .join("circle")
      .attr("fill", (d) => {
        if (d.children) {
          return d.data.pillar === "traditional" ? "rgba(75, 121, 87, 0.16)" : "rgba(26, 107, 109, 0.11)";
        }
        return STATUS_COLOR[d.data.status] || COLORS.teal;
      })
      .attr("fill-opacity", (d) => (d.children ? 1 : 0.86))
      .attr("stroke", (d) => {
        if (d.children) return d.data.pillar === "traditional" ? COLORS.sage : COLORS.teal;
        return "#F6F3EC";
      })
      .attr("stroke-width", (d) => (d.children ? 1.8 : 1.3))
      .on("mouseover", function (event, d) {
        d3.select(this).attr("stroke", COLORS.ink).attr("stroke-width", 2.4);
        const meta = d.children
          ? `Pillar · Budget Share ${d.data.budget_share || ""}% · Click to zoom`
          : `${(d.data.status || "").replaceAll("_", " ").toUpperCase()} · Upstream: ${d.data.upstream || "Atlas"}`;
        showTip(
          event,
          `<strong>${d.data.name}</strong><div class="tip-meta">${meta}</div>${d.data.desc || "Click to zoom in and inspect sub-modules."}`
        );
      })
      .on("mousemove", moveTip)
      .on("mouseout", function (event, d) {
        d3.select(this)
          .attr("stroke", d.children ? (d.data.pillar === "traditional" ? COLORS.sage : COLORS.teal) : "#F6F3EC")
          .attr("stroke-width", d.children ? 1.8 : 1.3);
        hideTip();
      })
      .on("click", (event, d) => {
        if (onSelectNode) onSelectNode(d.data);
        if (focus !== d && d.children) {
          zoom(event, d);
          event.stopPropagation();
        } else if (!d.children && focus !== d.parent) {
          zoom(event, d.parent);
          event.stopPropagation();
        }
      });

    const label = svg
      .append("g")
      .style("pointer-events", "none")
      .attr("text-anchor", "middle")
      .selectAll("text")
      .data(root.descendants().slice(1))
      .join("text")
      .style("fill", (d) => (d.children ? COLORS.ink : "#FAF8F3"))
      .style("font-weight", (d) => (d.children ? "600" : "500"))
      .style("font-size", (d) => (d.children ? "12.5px" : "10.5px"))
      .style("fill-opacity", (d) => (d.parent === root ? 1 : 0))
      .style("display", (d) => (d.parent === root ? "inline" : "none"))
      .each(function (d) {
        const words = d.data.name.split(/\s+/);
        const lines = [];
        let cur = "";
        words.forEach((w) => {
          if ((cur + " " + w).trim().length > 17 && cur) {
            lines.push(cur);
            cur = w;
          } else {
            cur = (cur + " " + w).trim();
          }
        });
        if (cur) lines.push(cur);
        const sel = d3.select(this);
        lines.slice(0, 3).forEach((ln, idx) => {
          sel
            .append("tspan")
            .attr("x", 0)
            .attr("dy", idx === 0 ? `${-((lines.slice(0, 3).length - 1) * 0.55)}em` : "1.12em")
            .text(ln);
        });
      });

    svg.on("click", (event) => {
      zoom(event, root);
      if (onSelectNode) onSelectNode(root.data);
    });

    zoomTo([root.x, root.y, root.r * 2.06]);

    function zoomTo(v) {
      const k = width / v[2];
      view = v;
      label.attr("transform", (d) => `translate(${(d.x - v[0]) * k},${(d.y - v[1]) * k})`);
      node.attr("transform", (d) => `translate(${(d.x - v[0]) * k},${(d.y - v[1]) * k})`);
      node.attr("r", (d) => d.r * k);
    }

    function zoom(event, d) {
      focus = d;
      const transition = svg
        .transition()
        .duration(650)
        .tween("zoom", () => {
          const i = d3.interpolateZoom(view, [focus.x, focus.y, focus.r * 2.12]);
          return (t) => zoomTo(i(t));
        });

      label
        .filter(function (n) {
          return n.parent === focus || this.style.display === "inline";
        })
        .transition(transition)
        .style("fill-opacity", (n) => (n.parent === focus ? 1 : 0))
        .on("start", function (n) {
          if (n.parent === focus) this.style.display = "inline";
        })
        .on("end", function (n) {
          if (n.parent !== focus) this.style.display = "none";
        });
    }
  }

  /* -----------------------------------------------------------------------
   * 2. ALLUVIAL / SANKEY CLINICAL ATTRITION & AMDAHL'S LAW FLOW
   * ----------------------------------------------------------------------- */
  function renderBottleneckSankey(container, bottleneckData) {
    const host = d3.select(container);
    host.selectAll("*").remove();

    const width = 920;
    const height = 390;
    const margin = { top: 28, right: 150, bottom: 88, left: 44 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`);
    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    const phases = bottleneckData.scenario.phases;
    const basePhases = bottleneckData.baseline.phases;

    // X positions proportional to cumulative duration? Even clearer: 7 columns (Start + 6 stages + Approved)
    const cols = phases.length + 1;
    const colX = (i) => (i / (cols - 1)) * (innerW - 24);

    // Log-compressed visual height so Phase III -> Approved stays clearly visible alongside 10,000 hits!
    const hScale = (val) => Math.max(8, Math.pow(Math.max(1, val) / 10000, 0.36) * (innerH * 0.72));

    const yTop = 26;
    const nodeW = 20;

    // Compute ribbon paths
    phases.forEach((p, i) => {
      const x0 = colX(i);
      const x1 = colX(i + 1);
      const hIn = hScale(p.candidates_in);
      const hOut = hScale(p.candidates_out);
      const hFail = Math.max(6, hIn - hOut);

      // Advance ribbon (teal)
      const advPath = d3.path();
      const midX = (x0 + nodeW + x1) / 2;
      advPath.moveTo(x0 + nodeW, yTop);
      advPath.bezierCurveTo(midX, yTop, midX, yTop, x1, yTop);
      advPath.lineTo(x1, yTop + hOut);
      advPath.bezierCurveTo(midX, yTop + hOut, midX, yTop + hOut, x0 + nodeW, yTop + hOut);
      advPath.closePath();

      g.append("path")
        .attr("d", advPath.toString())
        .attr("fill", i === 3 ? COLORS.ochre : COLORS.teal)
        .attr("fill-opacity", 0.34)
        .attr("stroke", i === 3 ? COLORS.ochre : COLORS.teal)
        .attr("stroke-opacity", 0.5)
        .on("mouseover", (ev) => {
          const bp = basePhases[i];
          showTip(
            ev,
            `<strong>${p.name}</strong>
             <div class="tip-meta">Pass rate: ${p.pass_prob_pct}% · Duration: ${p.years}y (Baseline ${bp.years}y)</div>
             Candidates in: <b>${Math.round(p.candidates_in).toLocaleString()}</b> → advancing: <b>${Math.round(p.candidates_out).toLocaleString()}</b>.<br>
             Expected capitalized cost share: <b>$${p.expected_cap_per_nme_m}M</b>.<br>
             <em>${p.concrete_example}</em>`
          );
        })
        .on("mousemove", moveTip)
        .on("mouseout", hideTip);

      // Attrition drop-out ribbon (terracotta downward swoop)
      const failX = x0 + (x1 - x0) * 0.56;
      const failY = innerH + 10;
      const failPath = d3.path();
      const startY0 = yTop + hOut;
      const startY1 = yTop + hIn;
      failPath.moveTo(x0 + nodeW, startY0);
      failPath.bezierCurveTo(x0 + nodeW + 32, startY0, failX - 18, failY - 38, failX - hFail * 0.35, failY);
      failPath.lineTo(failX + hFail * 0.35, failY);
      failPath.bezierCurveTo(failX + 10, failY - 40, x0 + nodeW + 40, startY1, x0 + nodeW, startY1);
      failPath.closePath();

      const dropped = Math.round(p.candidates_in - p.candidates_out);
      g.append("path")
        .attr("d", failPath.toString())
        .attr("fill", COLORS.terracotta)
        .attr("fill-opacity", i === 3 ? 0.52 : 0.25)
        .on("mouseover", (ev) => {
          showTip(
            ev,
            `<strong>Attrition at ${p.name}</strong>
             <div class="tip-meta">${dropped.toLocaleString()} candidates fail (${(100 - p.pass_prob_pct).toFixed(1)}% attrition)</div>
             ${p.cost_drivers}`
          );
        })
        .on("mousemove", moveTip)
        .on("mouseout", hideTip);

      // Attrition label underneath
      g.append("text")
        .attr("x", failX)
        .attr("y", failY + 14)
        .attr("text-anchor", "middle")
        .attr("font-family", "JetBrains Mono, monospace")
        .attr("font-size", 10)
        .attr("fill", COLORS.terracotta)
        .text(`-${(100 - p.pass_prob_pct).toFixed(0)}% fail`);

      // Stage vertical block
      const timeDelta = (basePhases[i].years - p.years).toFixed(1);
      g.append("rect")
        .attr("x", x0)
        .attr("y", yTop)
        .attr("width", nodeW)
        .attr("height", hIn)
        .attr("rx", 3)
        .attr("fill", i === 3 || i === 4 ? COLORS.terracotta : COLORS.slate)
        .on("mouseover", (ev) => {
          showTip(
            ev,
            `<strong>${p.name}</strong>
             <div class="tip-meta">${p.years} yrs (${timeDelta > 0 ? "-" + timeDelta + "y saved" : "unchanged"}) · Cap Cost $${p.expected_cap_per_nme_m}M</div>
             ${p.cost_drivers}`
          );
        })
        .on("mousemove", moveTip)
        .on("mouseout", hideTip);

      // Top label
      const shortNames = ["Discovery", "Preclinical", "Phase I", "Phase II", "Phase III", "Regulatory"];
      g.append("text")
        .attr("x", x0 + nodeW / 2)
        .attr("y", yTop - 14)
        .attr("text-anchor", "middle")
        .attr("font-size", 11.5)
        .attr("font-weight", 600)
        .attr("fill", COLORS.ink)
        .text(shortNames[i] || p.id);

      g.append("text")
        .attr("x", x0 + nodeW / 2)
        .attr("y", yTop - 3)
        .attr("text-anchor", "middle")
        .attr("font-family", "JetBrains Mono, monospace")
        .attr("font-size", 10)
        .attr("fill", COLORS.teal)
        .text(`${p.years}y · $${Math.round(p.expected_cap_per_nme_m)}M`);
    });

    // Final Approved Node
    const lastP = phases[phases.length - 1];
    const endX = colX(cols - 1);
    const endH = hScale(lastP.candidates_out);
    g.append("rect")
      .attr("x", endX)
      .attr("y", yTop)
      .attr("width", nodeW)
      .attr("height", endH)
      .attr("rx", 3)
      .attr("fill", COLORS.sage);

    g.append("text")
      .attr("x", endX + nodeW + 8)
      .attr("y", yTop + endH / 2 - 2)
      .attr("font-size", 12)
      .attr("font-weight", 700)
      .attr("fill", COLORS.sage)
      .text(`${bottleneckData.scenario.approved_per_10k_hits} Approved`);

    g.append("text")
      .attr("x", endX + nodeW + 8)
      .attr("y", yTop + endH / 2 + 12)
      .attr("font-family", "JetBrains Mono, monospace")
      .attr("font-size", 10)
      .attr("fill", COLORS.muted)
      .text(`per 10,000 programs`);

    // Bottom comparative timeline bar (Baseline vs Scenario)
    const barY = innerH + 44;
    const maxYrs = Math.max(14, bottleneckData.baseline.total_years);
    const tScale = d3.scaleLinear().domain([0, maxYrs]).range([0, innerW]);

    g.append("text").attr("x", 0).attr("y", barY - 6).attr("font-size", 11).attr("font-weight", 600).attr("fill", COLORS.ink).text("Amdahl's Law Timeline Comparison (Years from Target ID → Patient Launch)");

    // Baseline bar
    let bx = 0;
    const stageCols = ["#445B7E", "#647B94", "#1A6B6D", "#B58129", "#C0553A", "#4B7957"];
    basePhases.forEach((bp, idx) => {
      const w = tScale(bp.years);
      g.append("rect").attr("x", bx).attr("y", barY).attr("width", Math.max(1, w - 1.5)).attr("height", 13).attr("fill", stageCols[idx]).attr("opacity", 0.42);
      bx += w;
    });
    g.append("text").attr("x", bx + 6).attr("y", barY + 10).attr("font-family", "JetBrains Mono, monospace").attr("font-size", 10.5).attr("fill", COLORS.muted).text(`Baseline: ${bottleneckData.baseline.total_years} yrs`);

    // Scenario bar
    let sx = 0;
    phases.forEach((sp, idx) => {
      const w = tScale(sp.years);
      g.append("rect").attr("x", sx).attr("y", barY + 17).attr("width", Math.max(1, w - 1.5)).attr("height", 15).attr("fill", stageCols[idx]).attr("opacity", 0.92);
      sx += w;
    });
    g.append("text").attr("x", sx + 6).attr("y", barY + 28).attr("font-family", "JetBrains Mono, monospace").attr("font-size", 11).attr("font-weight", 600).attr("fill", COLORS.ink).text(`Scenario: ${bottleneckData.scenario.total_years} yrs (-${bottleneckData.delta.time_saved_pct}%)`);
  }

  /* -----------------------------------------------------------------------
   * 3. RIDGELINE / JOYPLOT DENSITY — Global Affordability Cliff
   * ----------------------------------------------------------------------- */
  function renderAffordabilityRidgeline(container, affData) {
    const host = d3.select(container);
    host.selectAll("*").remove();

    const countries = affData.countries;
    const width = 880;
    const rowH = 42;
    const overlap = 1.9;
    const margin = { top: 34, right: 175, bottom: 42, left: 132 };
    const height = margin.top + margin.bottom + countries.length * rowH;

    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`);
    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    const innerW = width - margin.left - margin.right;
    const x = d3.scaleLinear().domain([2.5, 5.7]).range([0, innerW]);
    const yBand = d3.scaleBand().domain(countries.map((c) => c.iso)).range([0, countries.length * rowH]);

    const maxDens = d3.max(countries, (c) => d3.max(c.curve, (p) => p.density)) || 1.5;
    const yDens = d3.scaleLinear().domain([0, maxDens]).range([0, -rowH * overlap]);

    // X-axis ticks in USD annual household income
    const ticks = [3, 3.5, 4, 4.5, 5, 5.5];
    const xAxis = d3
      .axisBottom(x)
      .tickValues(ticks)
      .tickFormat((d) => fmtUSD(Math.pow(10, d)));

    g.append("g")
      .attr("transform", `translate(0, ${countries.length * rowH})`)
      .call(xAxis)
      .selectAll("text")
      .attr("font-family", "JetBrains Mono, monospace")
      .attr("font-size", 10.5)
      .attr("fill", COLORS.muted);

    // Subtle vertical gridlines
    ticks.forEach((t) => {
      g.append("line")
        .attr("x1", x(t))
        .attr("x2", x(t))
        .attr("y1", -12)
        .attr("y2", countries.length * rowH)
        .attr("stroke", COLORS.border)
        .attr("stroke-dasharray", "2,3")
        .attr("opacity", 0.65);
    });

    g.append("text")
      .attr("x", innerW / 2)
      .attr("y", countries.length * rowH + 34)
      .attr("text-anchor", "middle")
      .attr("font-size", 11.5)
      .attr("fill", COLORS.muted)
      .text("Annual Household Income or Consumption (US$ at market rates, log scale) — Left of tick = catastrophic / priced out");

    const areaGen = d3
      .area()
      .curve(d3.curveBasis)
      .x((d) => x(d.log10_inc))
      .y0(0)
      .y1((d) => yDens(d.density));

    const lineGen = d3
      .line()
      .curve(d3.curveBasis)
      .x((d) => x(d.log10_inc))
      .y((d) => yDens(d.density));

    const defs = svg.append("defs");

    countries.forEach((c) => {
      const baseY = yBand(c.iso) + rowH * 0.85;
      const missing = c.price_source === "missing";
      const cutX = missing ? 0 : Math.max(0, Math.min(innerW, x(c.required_log10_inc || 0)));

      // Clip paths for Priced Out (left of cutX) vs Affordable (right of cutX)
      const idLeft = `clip-out-${c.iso}`;
      const idRight = `clip-ok-${c.iso}`;
      defs.append("clipPath").attr("id", idLeft).append("rect").attr("x", 0).attr("y", -rowH * 2.5).attr("width", cutX).attr("height", rowH * 3);
      defs.append("clipPath").attr("id", idRight).append("rect").attr("x", cutX).attr("y", -rowH * 2.5).attr("width", innerW - cutX).attr("height", rowH * 3);

      const row = g.append("g").attr("transform", `translate(0, ${baseY})`).style("cursor", "pointer");

      // Baseline rule
      row.append("line").attr("x1", 0).attr("x2", innerW).attr("y1", 0).attr("y2", 0).attr("stroke", COLORS.border);

      // Excluded region (Terracotta)
      row.append("path").datum(c.curve).attr("d", areaGen).attr("clip-path", `url(#${idLeft})`).attr("fill", COLORS.terracotta).attr("fill-opacity", 0.58);

      // Affordable region (Clinical Teal)
      row.append("path").datum(c.curve).attr("d", areaGen).attr("clip-path", `url(#${idRight})`).attr("fill", missing ? COLORS.border : COLORS.teal).attr("fill-opacity", missing ? 0.5 : 0.36);

      // Crisp ridge outline
      row.append("path").datum(c.curve).attr("d", lineGen).attr("fill", "none").attr("stroke", COLORS.slate).attr("stroke-width", 1.35);

      // Threshold tick on ridge
      if (!missing && c.required_log10_inc >= 2.5 && c.required_log10_inc <= 5.7) {
        row.append("line").attr("x1", cutX).attr("x2", cutX).attr("y1", 2).attr("y2", -rowH * 0.95).attr("stroke", COLORS.terracotta).attr("stroke-width", 2);
      }

      // Country label (left)
      row
        .append("text")
        .attr("x", -10)
        .attr("y", -4)
        .attr("text-anchor", "end")
        .attr("font-size", 12.5)
        .attr("font-weight", 600)
        .attr("fill", COLORS.ink)
        .text(c.name);

      row
        .append("text")
        .attr("x", -10)
        .attr("y", 9)
        .attr("text-anchor", "end")
        .attr("font-family", "JetBrains Mono, monospace")
        .attr("font-size", 9.5)
        .attr("fill", COLORS.muted)
        .text(`med ${fmtUSD(c.median_hh_income_usd)} · OOP ${Math.round(c.oop_share * 100)}%`);

      // Excluded % + millions callout (right)
      row
        .append("text")
        .attr("x", innerW + 10)
        .attr("y", -3)
        .attr("font-family", "JetBrains Mono, monospace")
        .attr("font-size", 12)
        .attr("font-weight", 600)
        .attr("fill", missing ? COLORS.muted : c.excluded_pct > 75 ? COLORS.terracotta : c.excluded_pct > 30 ? COLORS.ochre : COLORS.teal)
        .text(missing ? "no local price" : `${c.excluded_pct.toFixed(1)}% out`);

      row
        .append("text")
        .attr("x", innerW + 10)
        .attr("y", 10)
        .attr("font-family", "JetBrains Mono, monospace")
        .attr("font-size", 10)
        .attr("fill", COLORS.muted)
        .text(missing ? `left out of totals · ${c.pop_m.toFixed(0)}M` : `${c.excluded_m.toFixed(1)}M / ${c.pop_m.toFixed(0)}M`);

      // Price this country was modelled at (local price, or the uniform price as a flagged fallback)
      if (c.price_used_usd !== undefined && c.price_used_usd !== null) {
        row
          .append("text")
          .attr("x", innerW + 10)
          .attr("y", 22)
          .attr("font-family", "JetBrains Mono, monospace")
          .attr("font-size", 9.5)
          .attr("fill", COLORS.muted)
          .text(`@ ${fmtUSD(c.price_used_usd)}/yr${c.price_source === "local" ? " local" : ""}${c.price_provenance ? " · " + c.price_provenance.status : ""}`);
      }

      // Transparent hover capture
      row
        .append("rect")
        .attr("x", -margin.left)
        .attr("y", -rowH * 0.78)
        .attr("width", width)
        .attr("height", rowH)
        .attr("fill", "transparent")
        .on("mouseover", (ev) => {
          const pv = c.provenance || {};
          const provLine = (label, field, fmt) => {
            const r = pv[field];
            if (!r) return "";
            const rng = r.range ? ` <span style="opacity:.75">(${fmt(r.range[0])}–${fmt(r.range[1])})</span>` : "";
            return `<div>${label}: <b>${fmt(c[field])}</b>${rng} ${provPill(r.status)} <span style="opacity:.75">${r.source || ""}</span></div>`;
          };
          const pct = (v) => `${Math.round(v * 100)}%`;
          const num = (v) => (+v).toFixed(3);
          const mill = (v) => `${(+v).toFixed(0)}M`;
          let priceLine = "";
          if (c.price_source === "missing") {
            priceLine = `<div style="margin-top:4px">No local price on file for this drug, so this country is left out of the totals.</div>`;
          } else if (c.price_used_usd !== undefined && c.price_used_usd !== null) {
            const pp = c.price_provenance;
            priceLine = `<div style="margin-top:4px">Price modelled: <b>${fmtUSD(c.price_used_usd)}/yr</b> ${
              c.price_source === "local" ? "(local price)" : "(same slider price in every country)"
            } ${pp ? provPill(pp.status) + ` <span style="opacity:.75">${pp.source || ""}</span>` : ""}</div>`;
          }
          const head = c.price_source === "missing"
            ? ""
            : `<div class="tip-meta">${c.excluded_pct.toFixed(1)}% priced out (${c.excluded_m.toFixed(1)}M people)</div>
               Effective household OOP burden: <b>${fmtUSD(c.effective_oop_usd)}/yr</b><br>
               Required household income: <b>${fmtUSD(c.required_income_usd)}/yr</b><br>`;
          showTip(
            ev,
            `<strong>${c.name} (${c.iso})</strong>
             ${head}
             <div style="margin-top:6px;font-size:11.5px">
               ${provLine("Median household income", "median_hh_income_usd", fmtUSD)}
               ${provLine("Gini", "gini", num)}
               ${provLine("Population", "pop_m", mill)}
               ${provLine("Out-of-pocket share", "oop_share", pct)}
             </div>
             ${priceLine}
             <div style="margin-top:4px;opacity:.8">Pricing regime: ${c.regime}</div>`
          );
        })
        .on("mousemove", moveTip)
        .on("mouseout", hideTip);
    });
  }

  /* -----------------------------------------------------------------------
   * 4. PARALLEL COORDINATES — CoGS vs US Price vs India Price vs Patents
   * ----------------------------------------------------------------------- */
  function renderPricingParallelCoords(container, medicines) {
    const host = d3.select(container);
    host.selectAll("*").remove();

    const activeMeds = medicines.filter((m) => m.prices_usd_yr.USA > 0 && m.pillar === "modern");
    const width = 880;
    const height = 340;
    const margin = { top: 38, right: 42, bottom: 26, left: 42 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`);
    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    const dims = [
      { key: "cogs", label: "Est. CoGS ($/yr)", scale: d3.scaleLog().domain([3, 400000]).range([innerH, 0]), get: (m) => Math.max(3, m.estimated_cogs_usd_yr), fmt: fmtUSD },
      { key: "india", label: "India Price ($/yr)", scale: d3.scaleLog().domain([5, 2500000]).range([innerH, 0]), get: (m) => Math.max(5, m.prices_usd_yr.IND), fmt: fmtUSD },
      { key: "usa", label: "US Price ($/yr)", scale: d3.scaleLog().domain([20, 2500000]).range([innerH, 0]), get: (m) => Math.max(20, m.prices_usd_yr.USA), fmt: fmtUSD },
      { key: "patents", label: "Secondary Patents", scale: d3.scaleLinear().domain([0, 140]).range([innerH, 0]), get: (m) => m.secondary_patents, fmt: (v) => v },
      { key: "excl", label: "US Exclusivity (yrs)", scale: d3.scaleLinear().domain([0, 22]).range([innerH, 0]), get: (m) => m.exclusivity_years.USA || 0, fmt: (v) => v + "y" },
    ];

    const x = d3.scalePoint().domain(dims.map((d) => d.key)).range([0, innerW]).padding(0.15);

    const lineGen = (m) =>
      d3.line()(dims.map((d) => [x(d.key), d.scale(d.get(m))]));

    const colorByModality = (mod) => {
      if (mod.includes("Gene") || mod.includes("CRISPR")) return COLORS.terracotta;
      if (mod.includes("Antibody") || mod.includes("Peptide") || mod.includes("Biologic")) return COLORS.ochre;
      return COLORS.teal;
    };

    const paths = g
      .append("g")
      .selectAll("path")
      .data(activeMeds)
      .join("path")
      .attr("d", lineGen)
      .attr("fill", "none")
      .attr("stroke", (m) => colorByModality(m.modality))
      .attr("stroke-width", 2.1)
      .attr("stroke-opacity", 0.58)
      .style("cursor", "pointer")
      .on("mouseover", function (ev, m) {
        paths.attr("stroke-opacity", 0.12).attr("stroke-width", 1.5);
        d3.select(this).attr("stroke-opacity", 1).attr("stroke-width", 3.6).raise();
        const ratio = Math.round(m.prices_usd_yr.USA / Math.max(1, m.estimated_cogs_usd_yr));
        showTip(
          ev,
          `<strong>${m.name} (${m.modality})</strong>
           <div class="tip-meta">US/CoGS Ratio: ${ratio.toLocaleString()}x · US/India Ratio: ${(m.prices_usd_yr.USA / Math.max(1, m.prices_usd_yr.IND)).toFixed(1)}x</div>
           CoGS: <b>${fmtUSD(m.estimated_cogs_usd_yr)}</b> · India: <b>${fmtUSD(m.prices_usd_yr.IND)}</b> · US: <b>${fmtUSD(m.prices_usd_yr.USA)}</b><br>
           Secondary patents: <b>${m.secondary_patents}</b> · ${m.archetype}`
        );
      })
      .on("mousemove", moveTip)
      .on("mouseout", function () {
        paths.attr("stroke-opacity", 0.58).attr("stroke-width", 2.1);
        hideTip();
      });

    // Axes
    dims.forEach((d) => {
      const ag = g.append("g").attr("transform", `translate(${x(d.key)},0)`);
      ag.call(d3.axisLeft(d.scale).ticks(4, d.key === "patents" || d.key === "excl" ? "d" : "~s"))
        .selectAll("text")
        .attr("font-family", "JetBrains Mono, monospace")
        .attr("font-size", 9.5)
        .attr("fill", COLORS.muted);

      ag.append("text")
        .attr("y", -14)
        .attr("text-anchor", "middle")
        .attr("font-size", 11.5)
        .attr("font-weight", 600)
        .attr("fill", COLORS.ink)
        .text(d.label);
    });
  }

  /* -----------------------------------------------------------------------
   * 5. MARIMEKKO / STACKED PROPORTIONAL RIBBON — Pharmacy & PBM Chains
   * ----------------------------------------------------------------------- */
  function renderPharmacyChains(container, chains) {
    const host = d3.select(container);
    host.selectAll("*").remove();

    const width = 880;
    const height = 285;
    const margin = { top: 20, right: 20, bottom: 20, left: 265 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`);
    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    const y = d3.scaleBand().domain(chains.map((c) => c.id)).range([0, innerH]).padding(0.28);
    const x = d3.scaleLinear().domain([0, 100]).range([0, innerW]);

    chains.forEach((c) => {
      const cy = y(c.id);
      const bh = y.bandwidth();

      // Label
      g.append("text")
        .attr("x", -12)
        .attr("y", cy + bh * 0.42)
        .attr("text-anchor", "end")
        .attr("font-size", 12)
        .attr("font-weight", 600)
        .attr("fill", COLORS.ink)
        .text(c.name.length > 36 ? c.name.slice(0, 35) + "…" : c.name);

      g.append("text")
        .attr("x", -12)
        .attr("y", cy + bh * 0.78)
        .attr("text-anchor", "end")
        .attr("font-size", 10)
        .attr("fill", COLORS.muted)
        .text(c.example.length > 38 ? c.example.slice(0, 37) + "…" : c.example);

      let acc = 0;
      c.segments.forEach((seg) => {
        const sx = x(acc);
        const sw = x(seg.pct);
        acc += seg.pct;

        g.append("rect")
          .attr("x", sx)
          .attr("y", cy)
          .attr("width", Math.max(1, sw - 1.5))
          .attr("height", bh)
          .attr("rx", 3)
          .attr("fill", seg.color)
          .style("cursor", "pointer")
          .on("mouseover", (ev) => {
            showTip(
              ev,
              `<strong>${seg.stage} (${seg.pct}%)</strong>
               <div class="tip-meta">${c.name}</div>
               ${seg.note}`
            );
          })
          .on("mousemove", moveTip)
          .on("mouseout", hideTip);

        if (sw > 38) {
          g.append("text")
            .attr("x", sx + sw / 2)
            .attr("y", cy + bh / 2 + 4)
            .attr("text-anchor", "middle")
            .attr("font-family", "JetBrains Mono, monospace")
            .attr("font-size", 10.5)
            .attr("font-weight", 600)
            .attr("fill", "#FAF8F3")
            .style("pointer-events", "none")
            .text(`${seg.pct}%`);
        }
      });
    });
  }

  /* -----------------------------------------------------------------------
   * 6. FORCE-DIRECTED PATENT THICKET BEESWARM + EXCLUSIVITY DUMBBELL
   * ----------------------------------------------------------------------- */
  function renderPatentBeeswarm(container, thickets) {
    const host = d3.select(container);
    host.selectAll("*").remove();

    const width = 920;
    const height = 400;
    const margin = { top: 34, right: 205, bottom: 32, left: 175 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`);
    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    const yBand = d3.scaleBand().domain(thickets.map((t) => t.drug)).range([0, innerH]).padding(0.18);

    // Flatten each patent into an individual dot for the tactile beeswarm!
    const catColors = {
      primary: COLORS.teal,
      formulation: COLORS.ochre,
      method_of_use: COLORS.indigo,
      manufacturing: "#7E6752",
      device: COLORS.terracotta,
    };
    const catOrder = ["primary", "formulation", "method_of_use", "manufacturing", "device"];
    const dots = [];
    thickets.forEach((t) => {
      let idx = 0;
      catOrder.forEach((cat) => {
        const count = t[cat] || 0;
        for (let k = 0; k < count; k++) {
          dots.push({
            drug: t.drug,
            cat,
            idx: idx++,
            total: t.primary + t.formulation + t.method_of_use + t.manufacturing + t.device,
            us: t.us_exclusivity_yr,
            eu: t.eu_exclusivity_yr,
            ind: t.india_exclusivity_yr,
          });
        }
      });
    });

    const maxCount = d3.max(dots, (d) => d.total) || 140;
    const xCount = d3.scaleLinear().domain([0, maxCount + 6]).range([0, innerW - 24]);

    // Pre-compute beeswarm positions synchronously with forceSimulation (fast, crisp, zero jitter)
    dots.forEach((d) => {
      d.x = xCount(d.idx);
      d.y = yBand(d.drug) + yBand.bandwidth() / 2;
    });

    const sim = d3
      .forceSimulation(dots)
      .force("x", d3.forceX((d) => xCount(d.idx)).strength(0.85))
      .force("y", d3.forceY((d) => yBand(d.drug) + yBand.bandwidth() / 2).strength(0.9))
      .force("collide", d3.forceCollide(3.6))
      .stop();
    for (let i = 0; i < 65; i++) sim.tick();

    // Row guides & labels
    thickets.forEach((t) => {
      const cy = yBand(t.drug) + yBand.bandwidth() / 2;
      g.append("line").attr("x1", 0).attr("x2", innerW - 20).attr("y1", cy).attr("y2", cy).attr("stroke", COLORS.border).attr("stroke-dasharray", "2,3");
      g.append("text").attr("x", -10).attr("y", cy + 4).attr("text-anchor", "end").attr("font-size", 12).attr("font-weight", 600).attr("fill", COLORS.ink).text(t.drug);
    });

    // Draw individual patent dots
    g.append("g")
      .selectAll("circle")
      .data(dots)
      .join("circle")
      .attr("cx", (d) => d.x)
      .attr("cy", (d) => d.y)
      .attr("r", (d) => (d.cat === "primary" ? 4.2 : 3.2))
      .attr("fill", (d) => catColors[d.cat])
      .attr("stroke", "#F4F1EA")
      .attr("stroke-width", 0.6)
      .style("cursor", "pointer")
      .on("mouseover", (ev, d) => {
        showTip(
          ev,
          `<strong>${d.drug}</strong>
           <div class="tip-meta">Patent Class: ${d.cat.replaceAll("_", " ").toUpperCase()} · Total Filings: ${d.total}</div>
           Effective Exclusivity: US <b>${d.us} yrs</b> · EU <b>${d.eu} yrs</b> · India <b>${d.ind} yrs</b>`
        );
      })
      .on("mousemove", moveTip)
      .on("mouseout", hideTip);

    // Right-hand side Dumbbell Chart: US vs EU vs India Exclusivity Years!
    const dbX0 = innerW + 14;
    const dbW = 172;
    const xExcl = d3.scaleLinear().domain([0, 22]).range([dbX0, dbX0 + dbW]);

    g.append("text").attr("x", dbX0 + dbW / 2).attr("y", -14).attr("text-anchor", "middle").attr("font-size", 11).attr("font-weight", 600).attr("fill", COLORS.ink).text("Exclusivity: IND ● vs EU ● vs US ●");
    g.append("g")
      .attr("transform", `translate(0, ${innerH})`)
      .call(d3.axisBottom(xExcl).ticks(5).tickFormat((d) => d + "y"))
      .selectAll("text")
      .attr("font-family", "JetBrains Mono, monospace")
      .attr("font-size", 9.5)
      .attr("fill", COLORS.muted);

    thickets.forEach((t) => {
      const cy = yBand(t.drug) + yBand.bandwidth() / 2;
      g.append("line")
        .attr("x1", xExcl(t.india_exclusivity_yr))
        .attr("x2", xExcl(t.us_exclusivity_yr))
        .attr("y1", cy)
        .attr("y2", cy)
        .attr("stroke", COLORS.slate)
        .attr("stroke-width", 2)
        .attr("opacity", 0.55);

      [
        { yr: t.india_exclusivity_yr, col: COLORS.sage, lbl: "India" },
        { yr: t.eu_exclusivity_yr, col: COLORS.indigo, lbl: "EU" },
        { yr: t.us_exclusivity_yr, col: COLORS.terracotta, lbl: "US" },
      ].forEach((pt) => {
        g.append("circle")
          .attr("cx", xExcl(pt.yr))
          .attr("cy", cy)
          .attr("r", 4.5)
          .attr("fill", pt.col)
          .attr("stroke", "#FAF8F4")
          .attr("stroke-width", 1)
          .on("mouseover", (ev) => showTip(ev, `<strong>${t.drug} — ${pt.lbl}</strong><div class="tip-meta">${pt.yr} years effective monopoly</div>`))
          .on("mousemove", moveTip)
          .on("mouseout", hideTip);
      });
    });

    // Bottom X axis for patent count
    g.append("g")
      .attr("transform", `translate(0, ${innerH})`)
      .call(d3.axisBottom(xCount).ticks(6))
      .selectAll("text")
      .attr("font-family", "JetBrains Mono, monospace")
      .attr("font-size", 10)
      .attr("fill", COLORS.muted);

    g.append("text").attr("x", innerW / 2 - 12).attr("y", -14).attr("text-anchor", "middle").attr("font-size", 11.5).attr("font-weight", 600).attr("fill", COLORS.ink).text("Each Dot = 1 Patent in Category Count (Estimated; Not Yet Linked to Patent Numbers)");
  }

  /* -----------------------------------------------------------------------
   * 7. FORCE-DIRECTED WORK-UNIT DAG (SETI@home / GRH Proof Dissection)
   * ----------------------------------------------------------------------- */
  function renderSwarmDAG(container, workUnits, selectedId, onSelect) {
    const host = d3.select(container);
    host.selectAll("*").remove();

    const width = 760;
    const height = 430;

    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`);

    // Arrow marker
    svg
      .append("defs")
      .append("marker")
      .attr("id", "dag-arrow")
      .attr("viewBox", "0 -5 10 10")
      .attr("refX", 25)
      .attr("refY", 0)
      .attr("markerWidth", 6)
      .attr("markerHeight", 6)
      .attr("orient", "auto")
      .append("path")
      .attr("d", "M0,-5L10,0L0,5")
      .attr("fill", COLORS.muted);

    const nodes = workUnits.map((w, i) => ({
      ...w,
      x: 100 + (i % 4) * 180,
      y: 90 + Math.floor(i / 4) * 120,
    }));
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const links = [];
    nodes.forEach((n) => {
      (n.depends_on || []).forEach((dep) => {
        if (byId.has(dep)) links.push({ source: dep, target: n.id });
      });
    });

    const statusCol = (st) => {
      if (st === "verified") return COLORS.sage;
      if (st === "in_progress") return COLORS.ochre;
      return COLORS.indigo;
    };

    const link = svg
      .append("g")
      .selectAll("line")
      .data(links)
      .join("line")
      .attr("stroke", COLORS.muted)
      .attr("stroke-width", 1.6)
      .attr("stroke-opacity", 0.65)
      .attr("marker-end", "url(#dag-arrow)");

    const nodeG = svg
      .append("g")
      .selectAll("g")
      .data(nodes)
      .join("g")
      .style("cursor", "pointer")
      .on("click", (ev, d) => {
        if (onSelect) onSelect(d);
      })
      .on("mouseover", (ev, d) => {
        showTip(
          ev,
          `<strong>${d.id}: ${d.title}</strong>
           <div class="tip-meta">${d.domain} · ${d.status.toUpperCase()} · Quorum ${d.quorum_done}/${d.quorum_needed}${d.offline_required ? " · OFFLINE FIELD WORK" : ""}</div>
           ${d.summary}`
        );
      })
      .on("mousemove", moveTip)
      .on("mouseout", hideTip);

    // Offline dashed ring
    nodeG
      .filter((d) => d.offline_required)
      .append("circle")
      .attr("r", 24)
      .attr("fill", "none")
      .attr("stroke", COLORS.terracotta)
      .attr("stroke-width", 1.8)
      .attr("stroke-dasharray", "4,3");

    // Main circle
    nodeG
      .append("circle")
      .attr("r", 18)
      .attr("fill", (d) => statusCol(d.status))
      .attr("stroke", (d) => (d.id === selectedId ? COLORS.ink : "#FAF8F4"))
      .attr("stroke-width", (d) => (d.id === selectedId ? 3.2 : 1.8));

    // Quorum arc overlay
    const qArc = d3.arc().innerRadius(18.5).outerRadius(21.5).startAngle(0);
    nodeG
      .append("path")
      .attr("d", (d) => qArc({ endAngle: (d.quorum_done / Math.max(1, d.quorum_needed)) * Math.PI * 2 }))
      .attr("fill", COLORS.teal);

    nodeG
      .append("text")
      .attr("text-anchor", "middle")
      .attr("dy", "0.35em")
      .attr("font-family", "JetBrains Mono, monospace")
      .attr("font-size", 9.5)
      .attr("font-weight", 600)
      .attr("fill", "#FFF")
      .text((d) => d.id);

    nodeG
      .append("text")
      .attr("text-anchor", "middle")
      .attr("y", 34)
      .attr("font-size", 10)
      .attr("font-weight", 500)
      .attr("fill", COLORS.ink)
      .text((d) => (d.title.length > 24 ? d.title.slice(0, 23) + "…" : d.title));

    const sim = d3
      .forceSimulation(nodes)
      .force("link", d3.forceLink(links).id((d) => d.id).distance(125))
      .force("charge", d3.forceManyBody().strength(-360))
      .force("center", d3.forceCenter(width / 2, height / 2))
      .force("collide", d3.forceCollide(42))
      .on("tick", () => {
        nodes.forEach((n) => {
          n.x = Math.max(46, Math.min(width - 46, n.x));
          n.y = Math.max(42, Math.min(height - 48, n.y));
        });
        link
          .attr("x1", (d) => d.source.x)
          .attr("y1", (d) => d.source.y)
          .attr("x2", (d) => d.target.x)
          .attr("y2", (d) => d.target.y);
        nodeG.attr("transform", (d) => `translate(${d.x},${d.y})`);
      });

    // Enable drag
    nodeG.call(
      d3
        .drag()
        .on("start", (event, d) => {
          if (!event.active) sim.alphaTarget(0.3).restart();
          d.fx = d.x;
          d.fy = d.y;
        })
        .on("drag", (event, d) => {
          d.fx = event.x;
          d.fy = event.y;
        })
        .on("end", (event, d) => {
          if (!event.active) sim.alphaTarget(0);
          d.fx = null;
          d.fy = null;
        })
    );
  }

  /* -----------------------------------------------------------------------
   * 8. RADIAL BIPARTITE ARC FLOW — 5% Mechanistic Ayurveda & Placebo
   * ----------------------------------------------------------------------- */
  function renderTraditionalRadial(container, entries, onSelect) {
    const host = d3.select(container);
    host.selectAll("*").remove();

    const width = 620;
    const height = 430;
    const cx = width / 2;
    const cy = height / 2 + 6;
    const R = 152;

    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`);
    const g = svg.append("g").attr("transform", `translate(${cx},${cy})`);

    const buckets = [
      { key: "active_pharma", label: "Active Phytochemical", color: COLORS.teal },
      { key: "bioenhancer_matrix", label: "Bioenhancer / Matrix PK", color: COLORS.ochre },
      { key: "lifestyle_co", label: "Lifestyle & Diet Confounder", color: COLORS.indigo },
      { key: "placebo_ritual", label: "Placebo, Ritual & Regression", color: COLORS.terracotta },
    ];

    // Left semicircle: 6 Traditional / Placebo entries; Right semicircle: 4 Mechanism Buckets
    const leftAngles = entries.map((e, i) => Math.PI * 0.65 + (i / (entries.length - 1)) * (Math.PI * 0.7));
    const rightAngles = buckets.map((b, i) => -Math.PI * 0.35 + (i / (buckets.length - 1)) * (Math.PI * 0.7));

    const pos = (ang, r = R) => [Math.cos(ang) * r, Math.sin(ang) * r];

    // Draw subtle guide circle
    g.append("circle").attr("r", R).attr("fill", "none").attr("stroke", COLORS.border).attr("stroke-dasharray", "3,4");

    // Draw chords connecting each formulation to its 4 mechanistic buckets
    const chordGroup = g.append("g");
    entries.forEach((e, ei) => {
      const [x1, y1] = pos(leftAngles[ei]);
      buckets.forEach((b, bi) => {
        const val = e.effect_buckets[b.key] || 0;
        if (val <= 0) return;
        const [x2, y2] = pos(rightAngles[bi]);
        const path = `M ${x1},${y1} Q 0,0 ${x2},${y2}`;
        chordGroup
          .append("path")
          .attr("d", path)
          .attr("fill", "none")
          .attr("stroke", b.color)
          .attr("stroke-width", Math.max(1.2, (val / 100) * 14))
          .attr("stroke-opacity", 0.38)
          .attr("data-entry", e.id)
          .style("cursor", "pointer")
          .on("mouseover", function (ev) {
            d3.select(this).attr("stroke-opacity", 0.92);
            showTip(
              ev,
              `<strong>${e.traditional_name} → ${b.label}</strong>
               <div class="tip-meta">Estimated contribution: ~${val}% of perceived effect</div>
               ${e.why_it_feels_like_it_works}`
            );
          })
          .on("mousemove", moveTip)
          .on("mouseout", function () {
            d3.select(this).attr("stroke-opacity", 0.38);
            hideTip();
          });
      });
    });

    // Left nodes (Entries)
    entries.forEach((e, i) => {
      const [x, y] = pos(leftAngles[i]);
      const [lx, ly] = pos(leftAngles[i], R + 14);
      const col = e.grade_tier === "Placebo" ? COLORS.terracotta : e.grade_tier === "A" ? COLORS.teal : COLORS.sage;

      g.append("circle")
        .attr("cx", x)
        .attr("cy", y)
        .attr("r", 8)
        .attr("fill", col)
        .attr("stroke", "#FAF8F4")
        .attr("stroke-width", 2)
        .style("cursor", "pointer")
        .on("click", () => onSelect && onSelect(e))
        .on("mouseover", (ev) => {
          chordGroup.selectAll("path").attr("stroke-opacity", function () {
            return d3.select(this).attr("data-entry") === e.id ? 0.92 : 0.08;
          });
          showTip(ev, `<strong>${e.traditional_name}</strong><div class="tip-meta">Grade ${e.grade_tier} · ${e.phytochemical}</div>Click to open full mechanistic audit.`);
        })
        .on("mousemove", moveTip)
        .on("mouseout", () => {
          chordGroup.selectAll("path").attr("stroke-opacity", 0.38);
          hideTip();
        });

      g.append("text")
        .attr("x", lx)
        .attr("y", ly + 3)
        .attr("text-anchor", "end")
        .attr("font-size", 11)
        .attr("font-weight", 600)
        .attr("fill", COLORS.ink)
        .style("cursor", "pointer")
        .text(e.traditional_name.split("(")[0].trim())
        .on("click", () => onSelect && onSelect(e));
    });

    // Right nodes (4 Mechanistic Buckets)
    buckets.forEach((b, i) => {
      const [x, y] = pos(rightAngles[i]);
      const [lx, ly] = pos(rightAngles[i], R + 14);
      g.append("circle").attr("cx", x).attr("cy", y).attr("r", 9).attr("fill", b.color).attr("stroke", "#FAF8F4").attr("stroke-width", 2);
      g.append("text").attr("x", lx).attr("y", ly + 4).attr("text-anchor", "start").attr("font-size", 11.5).attr("font-weight", 600).attr("fill", b.color).text(b.label);
    });
  }

  /* -----------------------------------------------------------------------
   * 9. DELAUNAY VORONOI TESSELLATION — Impossible to Crowdsource & Markets
   * ----------------------------------------------------------------------- */
  function renderMarketGapVoronoi(container, gaps, selectedId, onSelect) {
    const host = d3.select(container);
    host.selectAll("*").remove();

    const width = 760;
    const height = 470;
    const margin = { top: 28, right: 24, bottom: 48, left: 56 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`);
    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    const x = d3.scaleLinear().domain([0, 100]).range([0, innerW]);
    const y = d3.scaleLinear().domain([40, 102]).range([innerH, 0]);

    const zoneFill = {
      impossible_market: "#C0553A",
      hard_market: "#B58129",
      crowd_ready: "#4B7957",
    };

    const pts = gaps.map((d) => [x(d.crowd_feasibility), y(d.market_value)]);
    const delaunay = d3.Delaunay.from(pts);
    const voronoi = delaunay.voronoi([0, 0, innerW, innerH]);

    // Voronoi cells
    g.append("g")
      .selectAll("path")
      .data(gaps)
      .join("path")
      .attr("d", (d, i) => voronoi.renderCell(i))
      .attr("fill", (d) => zoneFill[d.zone] || COLORS.teal)
      .attr("fill-opacity", (d) => (d.id === selectedId ? 0.34 : 0.16))
      .attr("stroke", COLORS.surface)
      .attr("stroke-width", 2)
      .style("cursor", "pointer")
      .on("click", (ev, d) => onSelect && onSelect(d))
      .on("mouseover", function (ev, d) {
        d3.select(this).attr("fill-opacity", 0.36);
        showTip(
          ev,
          `<strong>${d.name}</strong>
           <div class="tip-meta">Crowd Feasibility: ${d.crowd_feasibility}/100 · Market Value: ${d.market_value}/100 · ${d.capital_intensity}</div>
           <b>Wall:</b> ${d.barrier}<br>
           <b>Market:</b> ${d.market_opportunity}`
        );
      })
      .on("mousemove", moveTip)
      .on("mouseout", function (ev, d) {
        d3.select(this).attr("fill-opacity", d.id === selectedId ? 0.34 : 0.16);
        hideTip();
      });

    // Dividing frontier line (Crowd Wall at feasibility = 45)
    g.append("line")
      .attr("x1", x(45))
      .attr("x2", x(45))
      .attr("y1", 0)
      .attr("y2", innerH)
      .attr("stroke", COLORS.slate)
      .attr("stroke-dasharray", "5,4")
      .attr("stroke-width", 1.5);

    g.append("text")
      .attr("x", x(22))
      .attr("y", 15)
      .attr("text-anchor", "middle")
      .attr("font-family", "JetBrains Mono, monospace")
      .attr("font-size", 10.5)
      .attr("font-weight", 600)
      .attr("fill", COLORS.terracotta)
      .text("◀ HARD / IMPOSSIBLE TO CROWDSOURCE (VENTURE MARKETS)");

    g.append("text")
      .attr("x", x(74))
      .attr("y", 15)
      .attr("text-anchor", "middle")
      .attr("font-family", "JetBrains Mono, monospace")
      .attr("font-size", 10.5)
      .attr("font-weight", 600)
      .attr("fill", COLORS.sage)
      .text("SETI@HOME SWARM READY NOW ▶");

    // Points & labels
    gaps.forEach((d, i) => {
      const [px, py] = pts[i];
      g.append("circle")
        .attr("cx", px)
        .attr("cy", py)
        .attr("r", d.id === selectedId ? 8 : 6)
        .attr("fill", zoneFill[d.zone])
        .attr("stroke", d.id === selectedId ? COLORS.ink : "#FAF8F4")
        .attr("stroke-width", d.id === selectedId ? 2.5 : 1.5)
        .style("pointer-events", "none");

      const anchor = d.crowd_feasibility > 72 ? "end" : "start";
      const dx = anchor === "end" ? -10 : 10;
      g.append("text")
        .attr("x", px + dx)
        .attr("y", py + 4)
        .attr("text-anchor", anchor)
        .attr("font-size", 10.5)
        .attr("font-weight", 600)
        .attr("fill", COLORS.ink)
        .style("pointer-events", "none")
        .text(d.name.length > 26 ? d.name.slice(0, 25) + "…" : d.name);
    });

    // Axes
    g.append("g")
      .attr("transform", `translate(0,${innerH})`)
      .call(d3.axisBottom(x).ticks(5))
      .selectAll("text")
      .attr("font-family", "JetBrains Mono, monospace")
      .attr("font-size", 10);

    g.append("g")
      .call(d3.axisLeft(y).ticks(5))
      .selectAll("text")
      .attr("font-family", "JetBrains Mono, monospace")
      .attr("font-size", 10);

    g.append("text").attr("x", innerW / 2).attr("y", innerH + 38).attr("text-anchor", "middle").attr("font-size", 12).attr("fill", COLORS.ink).text("Crowdsourcing Feasibility Today (0 = Physically/Legally Impossible · 100 = Embarrassingly Parallel Online)");
    g.append("text").attr("transform", "rotate(-90)").attr("x", -innerH / 2).attr("y", -40).attr("text-anchor", "middle").attr("font-size", 12).attr("fill", COLORS.ink).text("Economic & Clinical Market Value (0–100)");
  }

  /* -----------------------------------------------------------------------
   * 10. LOGARITHMIC COMMON-TO-RARE DISEASE SPECTRUM & CONFIDENCE HORIZON
   *     Includes background 10,350-disease Long-Tail Density Envelope,
   *     per-stratum sampling ratio badges, horizontal uncertainty whiskers,
   *     and 4-tier equity-gap color coding.
   * ----------------------------------------------------------------------- */
  function renderDiseaseSpectrum(container, spectrumData, selectedId, onSelect) {
    const host = d3.select(container);
    host.selectAll("*").remove();

    const width = 980;
    const height = 470;
    const margin = { top: 56, right: 32, bottom: 58, left: 62 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`);
    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    const strata = spectrumData.strata;
    const diseases = spectrumData.diseases;
    const isRareZoom = spectrumData.mode === "rare_zoom";

    // Inverted Log10 scale: Left = Most Common (high prevalence/100k), Right = Rarest (low prevalence/100k)
    const xDomain = isRareZoom ? [1.15, -3.1] : [4.6, -3.1];
    const x = d3.scaleLinear().domain(xDomain).range([0, innerW]);
    const y = d3.scaleLinear().domain([24, 100]).range([innerH, 0]);

    const gapColor = {
      broad_generic: COLORS.teal,
      mic_par_rural_gap: COLORS.ochre,
      frontier_cliff: COLORS.terracotta,
      no_cure_anywhere: COLORS.indigo,
    };

    const gapLabel = {
      broad_generic: "Broad Generic Access",
      mic_par_rural_gap: "1st-World & Top MIC High · Rural Gap",
      frontier_cliff: "Extreme 1st-World Frontier Cliff ($300k–$2.2M)",
      no_cure_anywhere: "No Disease-Modifying Cure Anywhere Yet",
    };

    // 1. Shaded logarithmic stratum columns + explicit Sampling Ratio header badges
    const maxTotalInStratum = d3.max(strata, (s) => s.est_total_diseases) || 4200;
    strata.forEach((s, i) => {
      const xL = Math.max(0, Math.min(innerW, x(s.log10_max)));
      const xR = Math.max(0, Math.min(innerW, x(s.log10_min)));
      const bw = Math.max(2, xR - xL);

      g.append("rect")
        .attr("x", xL)
        .attr("y", 0)
        .attr("width", bw)
        .attr("height", innerH)
        .attr("fill", i % 2 === 0 ? "rgba(42,52,59,0.035)" : "rgba(26,107,109,0.025)")
        .attr("stroke", COLORS.border)
        .attr("stroke-width", 0.6);

      // Subtle bottom density histogram bar showing how ~10,350 total diseases explode in the rare tail!
      const tailH = (Math.sqrt(s.est_total_diseases) / Math.sqrt(maxTotalInStratum)) * (innerH * 0.24);
      g.append("rect")
        .attr("x", xL + 2)
        .attr("y", innerH - tailH)
        .attr("width", Math.max(1, bw - 4))
        .attr("height", tailH)
        .attr("fill", COLORS.slate)
        .attr("fill-opacity", 0.08);

      // Bottom total count watermark inside each stratum
      if (bw > 70) {
        g.append("text")
          .attr("x", xL + bw / 2)
          .attr("y", innerH - 7)
          .attr("text-anchor", "middle")
          .attr("font-family", "JetBrains Mono, monospace")
          .attr("font-size", 9.5)
          .attr("fill", COLORS.muted)
          .text(`~${s.est_total_diseases.toLocaleString()} diseases`);
      }

      // Top Stratum Label + Sampling Ratio Pill
      if (bw > 64) {
        g.append("text")
          .attr("x", xL + bw / 2)
          .attr("y", -28)
          .attr("text-anchor", "middle")
          .attr("font-size", 11)
          .attr("font-weight", 600)
          .attr("fill", COLORS.ink)
          .text(s.label);

        g.append("text")
          .attr("x", xL + bw / 2)
          .attr("y", -12)
          .attr("text-anchor", "middle")
          .attr("font-family", "JetBrains Mono, monospace")
          .attr("font-size", 9.5)
          .attr("fill", COLORS.teal)
          .text(`sample ${s.effective_sampling_ratio} (${s.shown_n} shown)`);
      }
    });

    // 2. EU/US Rare Orphan Threshold Marker (1 in 2,000 = 50 per 100k -> log10 = 1.699)
    if (!isRareZoom) {
      const xOrphan = x(Math.log10(50));
      g.append("line")
        .attr("x1", xOrphan)
        .attr("x2", xOrphan)
        .attr("y1", 0)
        .attr("y2", innerH)
        .attr("stroke", COLORS.terracotta)
        .attr("stroke-dasharray", "4,3")
        .attr("stroke-width", 1.3)
        .attr("opacity", 0.75);

      g.append("text")
        .attr("x", xOrphan + 5)
        .attr("y", 14)
        .attr("font-family", "JetBrains Mono, monospace")
        .attr("font-size", 9.5)
        .attr("font-weight", 600)
        .attr("fill", COLORS.terracotta)
        .text("Orphan Rare Cutoff (<1 in 2,000) ▶");
    }

    // Horizontal Y gridlines (Measurement Confidence)
    [40, 60, 80, 95].forEach((pct) => {
      g.append("line")
        .attr("x1", 0)
        .attr("x2", innerW)
        .attr("y1", y(pct))
        .attr("y2", y(pct))
        .attr("stroke", COLORS.border)
        .attr("stroke-dasharray", "2,4")
        .attr("opacity", 0.7);
    });

    // 3. Plot Diseases: Horizontal Uncertainty Whisker + Ringed Circle
    const labelNodes = diseases.map((d) => ({
      d,
      px: x(d.log10_prev),
      py: y(d.data_confidence_pct),
      lx: x(d.log10_prev),
      ly: y(d.data_confidence_pct) - 13,
    }));

    // Light synchronous label anti-collision relaxation
    for (let iter = 0; iter < 35; iter++) {
      for (let i = 0; i < labelNodes.length; i++) {
        for (let j = i + 1; j < labelNodes.length; j++) {
          const a = labelNodes[i];
          const b = labelNodes[j];
          const dx = a.lx - b.lx;
          const dy = a.ly - b.ly;
          if (Math.abs(dx) < 88 && Math.abs(dy) < 13) {
            const push = (13 - Math.abs(dy)) * 0.52;
            if (dy >= 0) {
              a.ly += push;
              b.ly -= push;
            } else {
              a.ly -= push;
              b.ly += push;
            }
          }
        }
        labelNodes[i].ly = Math.max(12, Math.min(innerH - 18, labelNodes[i].ly));
      }
    }

    // Whiskers first (behind circles)
    diseases.forEach((d) => {
      const xLow = Math.max(0, Math.min(innerW, x(d.log10_high))); // higher prev = further left
      const xHigh = Math.max(0, Math.min(innerW, x(d.log10_low))); // lower prev = further right
      const cy = y(d.data_confidence_pct);
      const col = gapColor[d.equity_gap_tier] || COLORS.teal;
      const isSel = d.id === selectedId;

      g.append("line")
        .attr("x1", xLow)
        .attr("x2", xHigh)
        .attr("y1", cy)
        .attr("y2", cy)
        .attr("stroke", col)
        .attr("stroke-width", isSel ? 2.6 : 1.5)
        .attr("opacity", isSel ? 0.95 : 0.55);

      [xLow, xHigh].forEach((capX) => {
        g.append("line")
          .attr("x1", capX)
          .attr("x2", capX)
          .attr("y1", cy - 3.5)
          .attr("y2", cy + 3.5)
          .attr("stroke", col)
          .attr("stroke-width", 1.3)
          .attr("opacity", 0.65);
      });
    });

    // Circles & interactive hit targets
    diseases.forEach((d) => {
      const cx = x(d.log10_prev);
      const cy = y(d.data_confidence_pct);
      const col = gapColor[d.equity_gap_tier] || COLORS.teal;
      const isSel = d.id === selectedId;
      const leap = Math.max(0, d.treatments.first_world.outcome_pct - d.treatments.historical.outcome_pct);
      const r = 5.5 + (leap / 100) * 5.2;

      const node = g
        .append("g")
        .style("cursor", "pointer")
        .on("click", () => onSelect && onSelect(d))
        .on("mouseover", (ev) => {
          showTip(
            ev,
            `<strong>${d.name} (${d.occurrence_ratio})</strong>
             <div class="tip-meta">${d.global_cases_est} · Measurement Confidence: ${d.data_confidence_pct}% · ${gapLabel[d.equity_gap_tier]}</div>
             <b>Historical:</b> ${d.treatments.historical.outcome_pct}% (${d.treatments.historical.era})<br>
             <b>1st-World Now:</b> ${d.treatments.first_world.outcome_pct}% · <b>Top MIC:</b> ${d.treatments.top_mic_hospital.outcome_pct}% · <b>No-Option:</b> ${d.treatments.no_option_area.outcome_pct}%<br>
             <em>Click to inspect full 4-tier treatments &amp; primary sources (ICD-11 ${d.sources.icd11}).</em>`
          );
        })
        .on("mousemove", moveTip)
        .on("mouseout", hideTip);

      if (isSel) {
        node
          .append("circle")
          .attr("cx", cx)
          .attr("cy", cy)
          .attr("r", r + 5)
          .attr("fill", "none")
          .attr("stroke", COLORS.ink)
          .attr("stroke-width", 2)
          .attr("stroke-dasharray", "3,2");
      }

      node
        .append("circle")
        .attr("cx", cx)
        .attr("cy", cy)
        .attr("r", r)
        .attr("fill", col)
        .attr("fill-opacity", isSel ? 1 : 0.86)
        .attr("stroke", isSel ? COLORS.ink : "#FAF8F4")
        .attr("stroke-width", isSel ? 2.2 : 1.4);

      // Inner white dot indicates a disease-modifying therapy exists today
      if (d.disease_modifying) {
        node.append("circle").attr("cx", cx).attr("cy", cy).attr("r", 2.1).attr("fill", "#FAF8F4");
      }
    });

    // Crisp anti-collided short labels
    labelNodes.forEach((ln) => {
      const short = ln.d.name.replace(/\s*\(.*?\)\s*/g, "").trim();
      const disp = short.length > 21 ? short.slice(0, 20) + "…" : short;
      const isSel = ln.d.id === selectedId;
      g.append("text")
        .attr("x", ln.lx)
        .attr("y", ln.ly)
        .attr("text-anchor", ln.lx > innerW - 75 ? "end" : ln.lx < 65 ? "start" : "middle")
        .attr("font-size", isSel ? 11 : 9.8)
        .attr("font-weight", isSel ? 700 : 500)
        .attr("fill", isSel ? COLORS.ink : "#364148")
        .style("cursor", "pointer")
        .text(disp)
        .on("click", () => onSelect && onSelect(ln.d));
    });

    // Bottom X Axis (Occurrence Ratio labels)
    const xTicks = isRareZoom ? [1, 0, -1, -2, -3] : [4, 3, 2, 1, 0, -1, -2, -3];
    const ratioFmt = (logVal) => {
      const per100k = Math.pow(10, logVal);
      const denom = Math.round(100000 / per100k);
      if (denom >= 1_000_000) return `1 in ${Math.round(denom / 1_000_000)}M`;
      if (denom >= 1000) return `1 in ${Math.round(denom / 1000)}k`;
      return `1 in ${denom}`;
    };

    g.append("g")
      .attr("transform", `translate(0,${innerH})`)
      .call(d3.axisBottom(x).tickValues(xTicks).tickFormat(ratioFmt))
      .selectAll("text")
      .attr("font-family", "JetBrains Mono, monospace")
      .attr("font-size", 10)
      .attr("fill", COLORS.muted);

    g.append("g")
      .call(d3.axisLeft(y).ticks(5).tickFormat((d) => d + "%"))
      .selectAll("text")
      .attr("font-family", "JetBrains Mono, monospace")
      .attr("font-size", 10)
      .attr("fill", COLORS.muted);

    g.append("text")
      .attr("x", innerW / 2)
      .attr("y", innerH + 40)
      .attr("text-anchor", "middle")
      .attr("font-size", 12)
      .attr("fill", COLORS.ink)
      .text("Global Occurrence / Prevalence (Log Scale: Most Common Left ──▶ Ultra-Rare & N-of-Few Right · Horizontal Whiskers = Uncertainty CI)");

    g.append("text")
      .attr("transform", "rotate(-90)")
      .attr("x", -innerH / 2)
      .attr("y", -44)
      .attr("text-anchor", "middle")
      .attr("font-size", 12)
      .attr("fill", COLORS.ink)
      .text("Data Measurement Confidence (%)");
  }

  /* -----------------------------------------------------------------------
   * 11. 4-TIER TREATMENT EVOLUTION SLOPEGRAPH (Historical -> No-Option -> Top MIC -> 1st-World)
   * ----------------------------------------------------------------------- */
  function renderTreatmentEvolutionLadder(container, diseases, selectedId, onSelect) {
    const host = d3.select(container);
    host.selectAll("*").remove();

    const width = 560;
    const height = 315;
    const margin = { top: 34, right: 34, bottom: 26, left: 44 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`);
    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    const cols = [
      { key: "historical", label: "Historical Era", col: COLORS.muted },
      { key: "no_option_area", label: "No-Option / Rural", col: COLORS.terracotta },
      { key: "top_mic_hospital", label: "Top MIC Hospital", col: COLORS.ochre },
      { key: "first_world", label: "1st-World Standard", col: COLORS.teal },
    ];

    const x = d3.scalePoint().domain(cols.map((c) => c.key)).range([16, innerW - 16]);
    const y = d3.scaleLinear().domain([0, 100]).range([innerH, 0]);

    // Vertical axes for all 4 tiers
    cols.forEach((c) => {
      const cx = x(c.key);
      g.append("line").attr("x1", cx).attr("x2", cx).attr("y1", 0).attr("y2", innerH).attr("stroke", COLORS.border).attr("stroke-width", 1.3);
      g.append("text").attr("x", cx).attr("y", -14).attr("text-anchor", "middle").attr("font-size", 11).attr("font-weight", 600).attr("fill", c.col).text(c.label);
    });

    g.append("g")
      .call(d3.axisLeft(y).ticks(5).tickFormat((d) => d + "%"))
      .selectAll("text")
      .attr("font-family", "JetBrains Mono, monospace")
      .attr("font-size", 9.5)
      .attr("fill", COLORS.muted);

    const lineGen = d3
      .line()
      .curve(d3.curveMonotoneX)
      .x((pt) => x(pt.key))
      .y((pt) => y(pt.val));

    // Background ghost trajectories for all sampled diseases
    diseases.forEach((d) => {
      if (d.id === selectedId) return;
      const pts = cols.map((c) => ({ key: c.key, val: d.treatments[c.key].outcome_pct }));
      g.append("path")
        .datum(pts)
        .attr("d", lineGen)
        .attr("fill", "none")
        .attr("stroke", COLORS.slate)
        .attr("stroke-width", 1.25)
        .attr("stroke-opacity", 0.14)
        .style("cursor", "pointer")
        .on("click", () => onSelect && onSelect(d))
        .on("mouseover", function (ev) {
          d3.select(this).attr("stroke-opacity", 0.65).attr("stroke-width", 2.2);
          showTip(ev, `<strong>${d.name}</strong><div class="tip-meta">Hist ${d.treatments.historical.outcome_pct}% → No-Option ${d.treatments.no_option_area.outcome_pct}% → Top MIC ${d.treatments.top_mic_hospital.outcome_pct}% → 1st-World ${d.treatments.first_world.outcome_pct}%</div>Click to focus.`);
        })
        .on("mousemove", moveTip)
        .on("mouseout", function () {
          d3.select(this).attr("stroke-opacity", 0.14).attr("stroke-width", 1.25);
          hideTip();
        });
    });

    // Selected disease foreground trajectory
    const sel = diseases.find((d) => d.id === selectedId) || diseases[0];
    if (sel) {
      const pts = cols.map((c) => ({ key: c.key, val: sel.treatments[c.key].outcome_pct, col: c.col }));
      g.append("path")
        .datum(pts)
        .attr("d", lineGen)
        .attr("fill", "none")
        .attr("stroke", COLORS.teal)
        .attr("stroke-width", 3.4);

      pts.forEach((pt) => {
        g.append("circle")
          .attr("cx", x(pt.key))
          .attr("cy", y(pt.val))
          .attr("r", 6.5)
          .attr("fill", pt.col)
          .attr("stroke", "#FAF8F4")
          .attr("stroke-width", 2);

        g.append("text")
          .attr("x", x(pt.key))
          .attr("y", y(pt.val) - 11)
          .attr("text-anchor", "middle")
          .attr("font-family", "JetBrains Mono, monospace")
          .attr("font-size", 11)
          .attr("font-weight", 700)
          .attr("fill", COLORS.ink)
          .text(pt.val + "%");
      });
    }
  }

  /* -----------------------------------------------------------------------
   * 12. 10-STAGE x 40-SUBTASK GRANULAR LIFECYCLE MATRIX (Conception -> Phase 4)
   *     Switchable live across 4 lenses: Robotics, Trade Secrets, Genomics, Cost/Time
   * ----------------------------------------------------------------------- */
  function renderLifecycleMatrix(container, data, lens, selectedTaskId, onSelectTask) {
    const host = d3.select(container);
    host.selectAll("*").remove();

    const stages = data.stages;
    const tasks = data.subtasks;

    const width = 1140;
    const height = 475;
    const margin = { top: 82, right: 14, bottom: 26, left: 14 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`);
    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    const colW = innerW / stages.length;
    const tileGap = 7;
    const tileW = colW - 8;
    const tileH = (innerH - tileGap * 3) / 4;

    const phaseBandColor = {
      Discovery: COLORS.indigo,
      Preclinical: "#607082",
      Formulation: COLORS.ochre,
      Clinical: COLORS.terracotta,
      Regulatory: "#7A5B7B",
      Manufacturing: COLORS.teal,
      "Post-Market": COLORS.sage,
    };

    const maxCost = d3.max(tasks, (t) => t.adj_cost_m) || 150;

    function tileColors(t) {
      if (lens === "robotics") {
        if (t.robotics_tier === "automatable_today") return { bg: "#DCE8DE", border: COLORS.sage, badge: COLORS.sage, badgeTxt: `${t.adj_robotics}% AUTO` };
        if (t.robotics_tier === "human_in_loop") return { bg: "#F2E7CF", border: COLORS.ochre, badge: COLORS.ochre, badgeTxt: `${t.adj_robotics}% HIL` };
        return { bg: "#F2DDD6", border: COLORS.terracotta, badge: COLORS.terracotta, badgeTxt: `${t.adj_robotics}% WALL` };
      }
      if (lens === "secrets") {
        if (t.access_regime === "trade_secret") return { bg: "#F2DDD6", border: COLORS.terracotta, badge: COLORS.terracotta, badgeTxt: "SECRET MOAT" };
        if (t.access_regime === "capital_gated") return { bg: "#DCE2EC", border: COLORS.indigo, badge: COLORS.indigo, badgeTxt: "CRO / CAPEX" };
        return { bg: "#D6E7E6", border: COLORS.teal, badge: COLORS.teal, badgeTxt: "MORTAL OPEN" };
      }
      if (lens === "genomics") {
        const isPhase4 = t.stage === "S10";
        const hasGen = t.genomics_role && !t.genomics_role.startsWith("None");
        if (isPhase4) return { bg: "#DCE8DE", border: COLORS.sage, badge: COLORS.sage, badgeTxt: "PHASE 4 LOG" };
        if (hasGen) return { bg: "#D6E7E6", border: COLORS.teal, badge: COLORS.teal, badgeTxt: "GENOMICS" };
        return { bg: "#EBE7DE", border: COLORS.border, badge: COLORS.muted, badgeTxt: "NON-GENOMIC" };
      }
      // cost_time lens
      const ratio = Math.sqrt(t.adj_cost_m / maxCost);
      const col = ratio > 0.55 ? COLORS.terracotta : ratio > 0.25 ? COLORS.ochre : COLORS.teal;
      const bg = ratio > 0.55 ? "#F2DDD6" : ratio > 0.25 ? "#F2E7CF" : "#E3ECEB";
      return { bg, border: col, badge: col, badgeTxt: `$${t.adj_cost_m}M · ${t.adj_months}m` };
    }

    // Draw connecting spine arrow across the 10 stage headers
    g.append("line")
      .attr("x1", colW * 0.5)
      .attr("x2", innerW - colW * 0.5)
      .attr("y1", -52)
      .attr("y2", -52)
      .attr("stroke", COLORS.border)
      .attr("stroke-width", 2.5);

    stages.forEach((s, si) => {
      const cx = si * colW;
      const midX = cx + colW / 2;
      const pCol = phaseBandColor[s.phase_group] || COLORS.slate;

      // Stage header pill & number circle
      g.append("rect")
        .attr("x", cx + 3)
        .attr("y", -74)
        .attr("width", tileW)
        .attr("height", 64)
        .attr("rx", 6)
        .attr("fill", s.id === "S10" ? "#263D34" : COLORS.slate);

      g.append("rect")
        .attr("x", cx + 3)
        .attr("y", -74)
        .attr("width", tileW)
        .attr("height", 4)
        .attr("rx", 2)
        .attr("fill", pCol);

      g.append("text")
        .attr("x", midX)
        .attr("y", -56)
        .attr("text-anchor", "middle")
        .attr("font-family", "JetBrains Mono, monospace")
        .attr("font-size", 9.5)
        .attr("font-weight", 600)
        .attr("fill", "#9DD1D0")
        .text(`${s.id} · ${s.phase_group.toUpperCase()}`);

      g.append("text")
        .attr("x", midX)
        .attr("y", -41)
        .attr("text-anchor", "middle")
        .attr("font-size", 10.5)
        .attr("font-weight", 600)
        .attr("fill", "#FAF8F3")
        .text(s.short.length > 16 ? s.short.slice(0, 15) + "…" : s.short);

      g.append("text")
        .attr("x", midX)
        .attr("y", -22)
        .attr("text-anchor", "middle")
        .attr("font-family", "JetBrains Mono, monospace")
        .attr("font-size", 9)
        .attr("fill", "#CBD4D9")
        .text(`$${Math.round(s.total_cost_m)}M · Rob ${Math.round(s.avg_robotics)}%`);

      // Render 4 atomic sub-tasks under this stage
      const stageTasks = tasks.filter((t) => t.stage === s.id);
      stageTasks.forEach((t, ti) => {
        const tx = cx + 3;
        const ty = ti * (tileH + tileGap);
        const sty = tileColors(t);
        const isSel = t.id === selectedTaskId;

        const tg = g
          .append("g")
          .style("cursor", "pointer")
          .on("click", () => onSelectTask && onSelectTask(t))
          .on("mouseover", (ev) => {
            showTip(
              ev,
              `<strong>${t.id}: ${t.name}</strong>
               <div class="tip-meta">Robotics: ${t.adj_robotics}% (${t.robotics_tier.replaceAll("_", " ")}) · Access: ${t.access_regime.replaceAll("_", " ").toUpperCase()}</div>
               <b>Physics/Bio Primitive:</b> ${t.robot_primitive}<br>
               <b>Genomics / Data:</b> ${t.genomics_role}<br>
               <b>1-in-1,000 Risk:</b> ${t.one_in_1000_risk}<br>
               <em>Click to open full trade-secret &amp; robotics dossier below.</em>`
            );
          })
          .on("mousemove", moveTip)
          .on("mouseout", hideTip);

        tg.append("rect")
          .attr("x", tx)
          .attr("y", ty)
          .attr("width", tileW)
          .attr("height", tileH)
          .attr("rx", 6)
          .attr("fill", sty.bg)
          .attr("stroke", isSel ? COLORS.ink : sty.border)
          .attr("stroke-width", isSel ? 2.6 : 1.2);

        // Top micro-bar: Task ID + Status Badge
        tg.append("text")
          .attr("x", tx + 7)
          .attr("y", ty + 14)
          .attr("font-family", "JetBrains Mono, monospace")
          .attr("font-size", 9)
          .attr("font-weight", 600)
          .attr("fill", sty.badge)
          .text(t.id);

        if (t.access_regime === "trade_secret") {
          tg.append("text")
            .attr("x", tx + tileW - 6)
            .attr("y", ty + 14)
            .attr("text-anchor", "end")
            .attr("font-family", "JetBrains Mono, monospace")
            .attr("font-size", 8.5)
            .attr("font-weight", 700)
            .attr("fill", COLORS.terracotta)
            .text("SECRET");
        }

        // Wrapped task name (up to 3 short lines)
        const words = t.name.split(/\s+/);
        const lines = [];
        let cur = "";
        words.forEach((w) => {
          if ((cur + " " + w).trim().length > 16 && cur) {
            lines.push(cur);
            cur = w;
          } else {
            cur = (cur + " " + w).trim();
          }
        });
        if (cur) lines.push(cur);
        lines.slice(0, 3).forEach((ln, li) => {
          tg.append("text")
            .attr("x", tx + 7)
            .attr("y", ty + 29 + li * 12)
            .attr("font-size", 9.8)
            .attr("font-weight", isSel ? 700 : 600)
            .attr("fill", COLORS.ink)
            .text(li === 2 && lines.length > 3 ? ln.slice(0, 14) + "…" : ln);
        });

        // Bottom metric pill + mini robotics readiness bar
        const barY = ty + tileH - 16;
        tg.append("rect")
          .attr("x", tx + 7)
          .attr("y", barY + 6)
          .attr("width", tileW - 14)
          .attr("height", 4)
          .attr("rx", 2)
          .attr("fill", "rgba(31,39,45,0.12)");

        const fillFrac = lens === "cost_time" ? Math.min(1, Math.sqrt(t.adj_cost_m / maxCost)) : t.adj_robotics / 100;
        tg.append("rect")
          .attr("x", tx + 7)
          .attr("y", barY + 6)
          .attr("width", Math.max(3, (tileW - 14) * fillFrac))
          .attr("height", 4)
          .attr("rx", 2)
          .attr("fill", sty.badge);

        tg.append("text")
          .attr("x", tx + 7)
          .attr("y", barY + 2)
          .attr("font-family", "JetBrains Mono, monospace")
          .attr("font-size", 8.5)
          .attr("font-weight", 600)
          .attr("fill", sty.badge)
          .text(sty.badgeTxt);
      });
    });

    // Bottom continuous Phase 4 feedback loop cue
    g.append("text")
      .attr("x", innerW / 2)
      .attr("y", innerH + 18)
      .attr("text-anchor", "middle")
      .attr("font-family", "JetBrains Mono, monospace")
      .attr("font-size", 10)
      .attr("fill", COLORS.sage)
      .text("◀── CONTINUOUS PHASE 4 REAL-WORLD TELEMETRY & REPURPOSING LOOP FEEDS BACK INTO STAGE S01 TARGET GENOMICS ──▶");
  }

  /* -----------------------------------------------------------------------
   * 13. BILLION-DOLLAR MYTH DECOMPOSER (Direct OOP vs Failed Trials vs WACC)
   * ----------------------------------------------------------------------- */
  function renderBillionDollarAnatomy(container, modalities, activeId, onSelect) {
    const host = d3.select(container);
    host.selectAll("*").remove();

    const width = 620;
    const height = 285;
    const margin = { top: 24, right: 76, bottom: 32, left: 215 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`);
    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    const maxTot = d3.max(modalities, (m) => m.cost_breakdown_m.direct_oop + m.cost_breakdown_m.failed_attrition + m.cost_breakdown_m.wacc_capitalization) || 2400;
    const x = d3.scaleLinear().domain([0, maxTot * 1.06]).range([0, innerW]);
    const y = d3.scaleBand().domain(modalities.map((m) => m.id)).range([0, innerH]).padding(0.26);

    g.append("g")
      .attr("transform", `translate(0,${innerH})`)
      .call(d3.axisBottom(x).ticks(5).tickFormat((d) => (d >= 1000 ? "$" + (d / 1000).toFixed(1) + "B" : "$" + d + "M")))
      .selectAll("text")
      .attr("font-family", "JetBrains Mono, monospace")
      .attr("font-size", 9.5)
      .attr("fill", COLORS.muted);

    modalities.forEach((m) => {
      const cy = y(m.id);
      const bh = y.bandwidth();
      const cb = m.cost_breakdown_m;
      const tot = cb.direct_oop + cb.failed_attrition + cb.wacc_capitalization;
      const isSel = m.id === activeId;

      const row = g
        .append("g")
        .style("cursor", "pointer")
        .on("click", () => onSelect && onSelect(m.id))
        .on("mouseover", (ev) => {
          showTip(
            ev,
            `<strong>${m.name}</strong>
             <div class="tip-meta">Headline Capitalized: ${tot >= 1000 ? "$" + (tot / 1000).toFixed(2) + "B" : "$" + tot.toFixed(1) + "M"} · Typical ${m.typical_years} yrs</div>
             Direct Out-of-Pocket R&amp;D: <b>$${cb.direct_oop}M</b> (${Math.round((cb.direct_oop / tot) * 100)}%)<br>
             Failed Sister Trials (Attrition): <b>$${cb.failed_attrition}M</b><br>
             Wall Street 10.5% WACC Time-Value: <b>$${cb.wacc_capitalization}M</b><br>
             <em>Click to switch the 40-subtask lifecycle matrix to this modality.</em>`
          );
        })
        .on("mousemove", moveTip)
        .on("mouseout", hideTip);

      row
        .append("text")
        .attr("x", -10)
        .attr("y", cy + bh / 2 + 4)
        .attr("text-anchor", "end")
        .attr("font-size", 11)
        .attr("font-weight", isSel ? 700 : 500)
        .attr("fill", isSel ? COLORS.teal : COLORS.ink)
        .text(m.name.length > 31 ? m.name.slice(0, 30) + "…" : m.name);

      const segs = [
        { val: cb.direct_oop, col: COLORS.teal },
        { val: cb.failed_attrition, col: COLORS.ochre },
        { val: cb.wacc_capitalization, col: COLORS.terracotta },
      ];
      let acc = 0;
      segs.forEach((s) => {
        const sx = x(acc);
        const sw = Math.max(tot < 20 ? 3 : 1, x(acc + s.val) - sx);
        acc += s.val;
        row
          .append("rect")
          .attr("x", sx)
          .attr("y", cy)
          .attr("width", sw)
          .attr("height", bh)
          .attr("fill", s.col)
          .attr("opacity", isSel ? 0.96 : 0.65);
      });

      if (isSel) {
        row
          .append("rect")
          .attr("x", 0)
          .attr("y", cy - 2)
          .attr("width", Math.max(12, x(tot)) + 2)
          .attr("height", bh + 4)
          .attr("rx", 3)
          .attr("fill", "none")
          .attr("stroke", COLORS.ink)
          .attr("stroke-width", 1.8);
      }

      row
        .append("text")
        .attr("x", Math.max(14, x(tot)) + 8)
        .attr("y", cy + bh / 2 + 4)
        .attr("font-family", "JetBrains Mono, monospace")
        .attr("font-size", 10.5)
        .attr("font-weight", isSel ? 700 : 500)
        .attr("fill", COLORS.ink)
        .text(tot >= 1000 ? `$${(tot / 1000).toFixed(2)}B` : `$${tot.toFixed(1)}M`);
    });
  }

  /* -----------------------------------------------------------------------
   * 14. 7-AXIS FORM FACTOR ENGINEERING RADAR (d3.lineRadial)
   * ----------------------------------------------------------------------- */
  function renderFormFactorRadar(container, formFactors, selectedId, compareId) {
    const host = d3.select(container);
    host.selectAll("*").remove();

    const width = 440;
    const height = 320;
    const cx = width / 2;
    const cy = height / 2 + 4;
    const R = 112;

    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`);
    const g = svg.append("g").attr("transform", `translate(${cx},${cy})`);

    const axes = [
      { key: "convenience", label: "Patient Ease" },
      { key: "bioavailability", label: "Bioavailability" },
      { key: "mfg_scalability", label: "Mfg Scale" },
      { key: "robotics_fill", label: "Robotic Fill" },
      { key: "cold_chain_ease", label: "No Cold Chain" },
      { key: "lmic_readiness", label: "LMIC Ready" },
      { key: "evergreening_leverage", label: "IP Evergreening" },
    ];

    const angleSlice = (Math.PI * 2) / axes.length;
    const rScale = d3.scaleLinear().domain([0, 100]).range([0, R]);

    // Concentric rings
    [25, 50, 75, 100].forEach((lvl) => {
      g.append("circle").attr("r", rScale(lvl)).attr("fill", "none").attr("stroke", COLORS.border).attr("stroke-dasharray", lvl === 100 ? "none" : "2,3");
    });

    // Spokes & labels
    axes.forEach((a, i) => {
      const ang = i * angleSlice - Math.PI / 2;
      g.append("line").attr("x1", 0).attr("y1", 0).attr("x2", Math.cos(ang) * R).attr("y2", Math.sin(ang) * R).attr("stroke", COLORS.border);
      const lx = Math.cos(ang) * (R + 20);
      const ly = Math.sin(ang) * (R + 20);
      g.append("text")
        .attr("x", lx)
        .attr("y", ly + 3)
        .attr("text-anchor", Math.abs(lx) < 12 ? "middle" : lx > 0 ? "start" : "end")
        .attr("font-size", 10.5)
        .attr("font-weight", 600)
        .attr("fill", COLORS.ink)
        .text(a.label);
    });

    const radarLine = d3
      .lineRadial()
      .radius((d) => rScale(d.val))
      .angle((d, i) => i * angleSlice)
      .curve(d3.curveLinearClosed);

    const drawPoly = (ff, col, fillOp, strokeW) => {
      if (!ff) return;
      const pts = axes.map((a) => ({ key: a.key, label: a.label, val: ff.scores[a.key] || 0 }));
      g.append("path")
        .datum(pts)
        .attr("d", radarLine)
        .attr("fill", col)
        .attr("fill-opacity", fillOp)
        .attr("stroke", col)
        .attr("stroke-width", strokeW);
      pts.forEach((pt, i) => {
        const ang = i * angleSlice - Math.PI / 2;
        g.append("circle")
          .attr("cx", Math.cos(ang) * rScale(pt.val))
          .attr("cy", Math.sin(ang) * rScale(pt.val))
          .attr("r", 3.5)
          .attr("fill", col)
          .on("mouseover", (ev) => showTip(ev, `<strong>${ff.name}</strong><div class="tip-meta">${pt.label}: ${pt.val}/100</div>`))
          .on("mousemove", moveTip)
          .on("mouseout", hideTip);
      });
    };

    const comp = formFactors.find((f) => f.id === compareId);
    const sel = formFactors.find((f) => f.id === selectedId) || formFactors[0];
    if (comp && comp.id !== sel.id) drawPoly(comp, COLORS.muted, 0.12, 1.5);
    drawPoly(sel, COLORS.teal, 0.28, 2.6);
  }

  /* -----------------------------------------------------------------------
   * 15. FLOWING SERPENTINE PROCESS FLOWCHART (S01 -> S05 -> U-Turn -> S06 -> S10 -> Loop S01)
   *     Includes decision diamonds, Valley-of-Death drop-out, FDA CRL rework loop,
   *     N-of-1 fast-track bypass arc, animated flowing river spine, and lens coloring.
   * ----------------------------------------------------------------------- */
  function renderLifecycleFlowchart(container, data, lens, selectedStageId, onSelectStage) {
    const host = d3.select(container);
    host.selectAll("*").remove();

    const stages = data.stages;
    const isNof1 = data.modality.id === "aso_amateur_n1";

    const width = 1140;
    const height = 560;
    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`);

    const defs = svg.append("defs");
    const addMarker = (id, color) => {
      defs
        .append("marker")
        .attr("id", id)
        .attr("viewBox", "0 -5 10 10")
        .attr("refX", 8)
        .attr("refY", 0)
        .attr("markerWidth", 6.5)
        .attr("markerHeight", 6.5)
        .attr("orient", "auto")
        .append("path")
        .attr("d", "M0,-4.5L9,0L0,4.5Z")
        .attr("fill", color);
    };
    addMarker("fl-arrow-teal", COLORS.teal);
    addMarker("fl-arrow-terra", COLORS.terracotta);
    addMarker("fl-arrow-ochre", COLORS.ochre);
    addMarker("fl-arrow-sage", COLORS.sage);
    addMarker("fl-arrow-slate", COLORS.slate);

    const g = svg.append("g");

    // Serpentine layout coordinates:
    // Top Row (Left -> Right): S01..S05 at y = 132
    // Bottom Row (Right -> Left): S06..S10 at y = 372 (so S10 sits right below S01!)
    const nodeW = 166;
    const nodeH = 104;
    const colXs = [155, 360, 565, 770, 975];
    const topY = 138;
    const botY = 382;

    const pos = {};
    stages.forEach((s, i) => {
      if (i < 5) {
        pos[s.id] = { x: colXs[i], y: topY, row: "top" };
      } else {
        // i=5 (S06) -> colXs[4], i=6 (S07) -> colXs[3], ..., i=9 (S10) -> colXs[0]
        pos[s.id] = { x: colXs[9 - i], y: botY, row: "bottom" };
      }
    });

    // Subtle Phase Zone Labels
    g.append("text")
      .attr("x", 72)
      .attr("y", 34)
      .attr("font-family", "JetBrains Mono, monospace")
      .attr("font-size", 10.5)
      .attr("font-weight", 600)
      .attr("fill", COLORS.indigo)
      .text("UPPER RIVER: DISCOVERY, PRECLINICAL & FORM FACTOR  ──▶");

    g.append("text")
      .attr("x", width - 48)
      .attr("y", 538)
      .attr("text-anchor", "end")
      .attr("font-family", "JetBrains Mono, monospace")
      .attr("font-size", 10.5)
      .attr("font-weight", 600)
      .attr("fill", COLORS.teal)
      .text("◀──  LOWER RIVER: CLINICAL TRIALS, REGULATORY, cGMP FACTORY & CONTINUOUS PHASE 4");

    // 1. Main Continuous Serpentine River Path (S01 -> S05 -> right bend -> S06 -> S10)
    const river = d3.path();
    river.moveTo(colXs[0], topY);
    river.lineTo(colXs[4], topY);
    // Smooth wide U-turn on the right margin connecting S05 -> S06
    river.bezierCurveTo(width - 28, topY, width - 28, botY, colXs[4], botY);
    river.lineTo(colXs[0], botY);

    // Base soft river halo
    g.append("path")
      .attr("d", river.toString())
      .attr("fill", "none")
      .attr("stroke", COLORS.teal)
      .attr("stroke-opacity", 0.16)
      .attr("stroke-width", 16)
      .attr("stroke-linecap", "round");

    // Animated flowing center stream
    g.append("path")
      .attr("d", river.toString())
      .attr("class", "flow-river-anim")
      .attr("fill", "none")
      .attr("stroke", COLORS.teal)
      .attr("stroke-width", 2.6)
      .attr("stroke-dasharray", "10,8");

    // 2. Continuous Phase 4 Feedback Loop (Left Margin: S10 sweeping straight UP into S01!)
    const loopPath = d3.path();
    loopPath.moveTo(colXs[0] - nodeW / 2, botY);
    loopPath.bezierCurveTo(22, botY, 22, topY, colXs[0] - nodeW / 2 - 4, topY);

    g.append("path")
      .attr("d", loopPath.toString())
      .attr("fill", "none")
      .attr("stroke", COLORS.sage)
      .attr("stroke-opacity", 0.2)
      .attr("stroke-width", 10);

    g.append("path")
      .attr("d", loopPath.toString())
      .attr("class", "flow-loop-anim")
      .attr("fill", "none")
      .attr("stroke", COLORS.sage)
      .attr("stroke-width", 2.4)
      .attr("stroke-dasharray", "8,6")
      .attr("marker-end", "url(#fl-arrow-sage)");

    g.append("text")
      .attr("transform", `translate(22, ${(topY + botY) / 2}) rotate(-90)`)
      .attr("text-anchor", "middle")
      .attr("font-family", "JetBrains Mono, monospace")
      .attr("font-size", 9.8)
      .attr("font-weight", 600)
      .attr("fill", COLORS.sage)
      .text("PHASE 4 TELEMETRY & REPURPOSING LOOP ▲");

    // 3. Real-World Iterative / Failure / Rework / Parallel Branches!
    // (a) DMTA SAR Loop above S03
    const s3 = pos.S03;
    g.append("path")
      .attr("d", `M ${s3.x + 28},${s3.y - nodeH / 2} C ${s3.x + 42},${s3.y - nodeH / 2 - 42} ${s3.x - 42},${s3.y - nodeH / 2 - 42} ${s3.x - 28},${s3.y - nodeH / 2 - 3}`)
      .attr("fill", "none")
      .attr("stroke", COLORS.indigo)
      .attr("stroke-width", 1.7)
      .attr("stroke-dasharray", "4,3")
      .attr("marker-end", "url(#fl-arrow-slate)");
    g.append("text")
      .attr("x", s3.x)
      .attr("y", s3.y - nodeH / 2 - 34)
      .attr("text-anchor", "middle")
      .attr("font-family", "JetBrains Mono, monospace")
      .attr("font-size", 9)
      .attr("fill", COLORS.indigo)
      .text("DMTA Loop (500–3,000 analogs)");

    // (b) Parallel Overlap S04 -> S06 (Formulation & GLP Tox run in parallel into Phase I!)
    const s4 = pos.S04;
    const s6 = pos.S06;
    g.append("path")
      .attr("d", `M ${s4.x},${s4.y + nodeH / 2} C ${s4.x},${(topY + botY) / 2 + 12} ${s6.x - 40},${(topY + botY) / 2 - 12} ${s6.x - 36},${s6.y - nodeH / 2 - 3}`)
      .attr("fill", "none")
      .attr("stroke", COLORS.ochre)
      .attr("stroke-width", 1.6)
      .attr("stroke-dasharray", "5,4")
      .attr("marker-end", "url(#fl-arrow-ochre)");
    g.append("text")
      .attr("x", (s4.x + s6.x) / 2 - 30)
      .attr("y", (topY + botY) / 2 + 4)
      .attr("text-anchor", "middle")
      .attr("font-family", "JetBrains Mono, monospace")
      .attr("font-size", 9)
      .attr("fill", COLORS.ochre)
      .text("Parallel CMC + IND");

    // (c) Valley of Death Failure Drop-Out below S06
    g.append("path")
      .attr("d", `M ${s6.x},${s6.y + nodeH / 2} L ${s6.x},${s6.y + nodeH / 2 + 44}`)
      .attr("fill", "none")
      .attr("stroke", COLORS.terracotta)
      .attr("stroke-width", 2.2)
      .attr("marker-end", "url(#fl-arrow-terra)");
    g.append("text")
      .attr("x", s6.x)
      .attr("y", s6.y + nodeH / 2 + 58)
      .attr("text-anchor", "middle")
      .attr("font-family", "JetBrains Mono, monospace")
      .attr("font-size", 9.5)
      .attr("font-weight", 600)
      .attr("fill", COLORS.terracotta)
      .text("▼ ~67% FAIL IN VALLEY OF DEATH");

    // (d) FDA CRL / Plant Inspection Rework Loop between S08 and S09
    const s8 = pos.S08;
    const s9 = pos.S09;
    g.append("path")
      .attr("d", `M ${s8.x - 16},${s8.y + nodeH / 2} C ${s8.x - 24},${s8.y + nodeH / 2 + 44} ${s9.x + 24},${s9.y + nodeH / 2 + 44} ${s9.x + 16},${s9.y + nodeH / 2 + 4}`)
      .attr("fill", "none")
      .attr("stroke", COLORS.ochre)
      .attr("stroke-width", 1.7)
      .attr("stroke-dasharray", "4,3")
      .attr("marker-end", "url(#fl-arrow-ochre)");
    g.append("text")
      .attr("x", (s8.x + s9.x) / 2)
      .attr("y", s8.y + nodeH / 2 + 45)
      .attr("text-anchor", "middle")
      .attr("font-family", "JetBrains Mono, monospace")
      .attr("font-size", 9)
      .attr("fill", COLORS.ochre)
      .text("40% FDA CRLs = Plant / CMC Rework Loop");

    // (e) N-of-1 / Repurposing Fast-Track Bypass Arc (S04 -> S08 skipping Phase III!)
    const bypassPath = `M ${s4.x - 22},${s4.y + nodeH / 2} C ${s4.x - 60},${(topY + botY) / 2 + 18} ${s8.x + 40},${(topY + botY) / 2 - 18} ${s8.x + 14},${s8.y - nodeH / 2 - 4}`;
    g.append("path")
      .attr("d", bypassPath)
      .attr("fill", "none")
      .attr("stroke", COLORS.sage)
      .attr("stroke-width", isNof1 ? 3.2 : 1.5)
      .attr("stroke-opacity", isNof1 ? 0.95 : 0.35)
      .attr("stroke-dasharray", isNof1 ? "8,5" : "3,4")
      .attr("class", isNof1 ? "flow-river-anim" : "")
      .attr("marker-end", "url(#fl-arrow-sage)");
    g.append("text")
      .attr("x", (s4.x + s8.x) / 2 - 8)
      .attr("y", (topY + botY) / 2 - 6)
      .attr("text-anchor", "middle")
      .attr("font-family", "JetBrains Mono, monospace")
      .attr("font-size", isNof1 ? 10 : 8.8)
      .attr("font-weight", isNof1 ? 700 : 500)
      .attr("fill", COLORS.sage)
      .attr("opacity", isNof1 ? 1 : 0.72)
      .text(isNof1 ? "★ ACTIVE N-of-1 / REPURPOSING BYPASS (SKIPS PHASE III!)" : "N-of-1 / Repurposing Fast-Track Bypass");

    // 4. Decision Gate Diamonds between key stages
    const gates = [
      { x: (colXs[0] + colXs[1]) / 2, y: topY, lbl: "Target\nOK?" },
      { x: (colXs[3] + colXs[4]) / 2, y: topY, lbl: "IND\nOK?" },
      { x: (colXs[4] + colXs[3]) / 2, y: botY, lbl: "PoC\nPass?" },
      { x: (colXs[2] + colXs[1]) / 2, y: botY, lbl: "FDA &\nPlant?" },
    ];
    gates.forEach((gt) => {
      const dg = g.append("g").attr("transform", `translate(${gt.x},${gt.y})`);
      dg.append("rect")
        .attr("x", -13)
        .attr("y", -13)
        .attr("width", 26)
        .attr("height", 26)
        .attr("rx", 3)
        .attr("transform", "rotate(45)")
        .attr("fill", "#FAF8F4")
        .attr("stroke", COLORS.terracotta)
        .attr("stroke-width", 1.6);
      const parts = gt.lbl.split("\n");
      parts.forEach((p, idx) => {
        dg.append("text")
          .attr("y", idx === 0 ? -2 : 8)
          .attr("text-anchor", "middle")
          .attr("font-family", "JetBrains Mono, monospace")
          .attr("font-size", 7.8)
          .attr("font-weight", 700)
          .attr("fill", COLORS.terracotta)
          .text(p);
      });
    });

    // Helper for stage node coloring based on active lens
    const maxStageCost = d3.max(stages, (s) => s.total_cost_m) || 350;
    function stageStyle(s) {
      if (lens === "robotics") {
        if (s.avg_robotics >= 70) return { bg: "#DCE8DE", border: COLORS.sage, accent: COLORS.sage, tag: `ROB ${Math.round(s.avg_robotics)}% AUTO` };
        if (s.avg_robotics >= 40) return { bg: "#F2E7CF", border: COLORS.ochre, accent: COLORS.ochre, tag: `ROB ${Math.round(s.avg_robotics)}% HIL` };
        return { bg: "#F2DDD6", border: COLORS.terracotta, accent: COLORS.terracotta, tag: `ROB ${Math.round(s.avg_robotics)}% WALL` };
      }
      if (lens === "secrets") {
        if (s.secret_count >= 2) return { bg: "#F2DDD6", border: COLORS.terracotta, accent: COLORS.terracotta, tag: `${s.secret_count} SECRETS` };
        if (s.secret_count === 1) return { bg: "#F2E7CF", border: COLORS.ochre, accent: COLORS.ochre, tag: `1 SECRET` };
        return { bg: "#D6E7E6", border: COLORS.teal, accent: COLORS.teal, tag: `OPEN / CRO` };
      }
      if (lens === "genomics") {
        if (s.id === "S10") return { bg: "#DCE8DE", border: COLORS.sage, accent: COLORS.sage, tag: "PHASE 4 DATA" };
        if (["S01", "S02", "S03", "S06", "S07"].includes(s.id)) return { bg: "#D6E7E6", border: COLORS.teal, accent: COLORS.teal, tag: "GENOMICS CORE" };
        return { bg: "#EBE7DE", border: COLORS.indigo, accent: COLORS.indigo, tag: "CMC / REG OPS" };
      }
      const frac = Math.sqrt(s.total_cost_m / maxStageCost);
      const col = frac > 0.62 ? COLORS.terracotta : frac > 0.34 ? COLORS.ochre : COLORS.teal;
      const bg = frac > 0.62 ? "#F2DDD6" : frac > 0.34 ? "#F2E7CF" : "#E3ECEB";
      return { bg, border: col, accent: col, tag: `$${Math.round(s.total_cost_m)}M · ${Math.round(s.total_months)}m` };
    }

    // 5. Render the 10 Interactive Stage Flowchart Cards
    stages.forEach((s) => {
      const p = pos[s.id];
      const sty = stageStyle(s);
      const isSel = s.id === selectedStageId;
      const isDimmedByN1 = isNof1 && s.id === "S07";

      const ng = g
        .append("g")
        .attr("transform", `translate(${p.x - nodeW / 2}, ${p.y - nodeH / 2})`)
        .style("cursor", "pointer")
        .attr("opacity", isDimmedByN1 ? 0.45 : 1)
        .on("click", () => onSelectStage && onSelectStage(s))
        .on("mouseover", (ev) => {
          showTip(
            ev,
            `<strong>${s.id}: ${s.name}</strong>
             <div class="tip-meta">${s.total_months} mo · $${s.total_cost_m}M · Avg Robotics ${s.avg_robotics}% · ${s.secret_count} Company Secrets</div>
             ${s.guide_narrative.slice(0, 210)}…<br>
             <em>Click to inspect its 4 atomic sub-tasks &amp; jump to the full guide below.</em>`
          );
        })
        .on("mousemove", moveTip)
        .on("mouseout", hideTip);

      // Card body
      ng.append("rect")
        .attr("width", nodeW)
        .attr("height", nodeH)
        .attr("rx", 8)
        .attr("fill", sty.bg)
        .attr("stroke", isSel ? COLORS.ink : sty.border)
        .attr("stroke-width", isSel ? 3 : 1.5);

      // Top colored header strip
      ng.append("rect")
        .attr("width", nodeW)
        .attr("height", 23)
        .attr("rx", 7)
        .attr("fill", s.id === "S10" ? "#263D34" : COLORS.slate);

      ng.append("text")
        .attr("x", 9)
        .attr("y", 15)
        .attr("font-family", "JetBrains Mono, monospace")
        .attr("font-size", 10)
        .attr("font-weight", 700)
        .attr("fill", "#9DD1D0")
        .text(`${s.id} · ${s.phase_group.toUpperCase()}`);

      if (s.secret_count > 0) {
        ng.append("text")
          .attr("x", nodeW - 8)
          .attr("y", 15)
          .attr("text-anchor", "end")
          .attr("font-family", "JetBrains Mono, monospace")
          .attr("font-size", 9)
          .attr("font-weight", 700)
          .attr("fill", "#F0A98F")
          .text(`★${s.secret_count} SEC`);
      }

      // Stage Title
      ng.append("text")
        .attr("x", 9)
        .attr("y", 42)
        .attr("font-size", 12)
        .attr("font-weight", 700)
        .attr("fill", COLORS.ink)
        .text(s.short);

      // Cost & Time Line
      ng.append("text")
        .attr("x", 9)
        .attr("y", 60)
        .attr("font-family", "JetBrains Mono, monospace")
        .attr("font-size", 10.5)
        .attr("fill", COLORS.ink)
        .text(`$${Math.round(s.total_cost_m)}M · ~${Math.round(s.total_months)} mo`);

      // Lens Tag + Mini Robotics Gauge
      ng.append("text")
        .attr("x", 9)
        .attr("y", 81)
        .attr("font-family", "JetBrains Mono, monospace")
        .attr("font-size", 9.5)
        .attr("font-weight", 700)
        .attr("fill", sty.accent)
        .text(sty.tag);

      ng.append("rect")
        .attr("x", 9)
        .attr("y", 89)
        .attr("width", nodeW - 18)
        .attr("height", 5)
        .attr("rx", 2.5)
        .attr("fill", "rgba(31,39,45,0.12)");

      ng.append("rect")
        .attr("x", 9)
        .attr("y", 89)
        .attr("width", Math.max(4, ((nodeW - 18) * s.avg_robotics) / 100))
        .attr("height", 5)
        .attr("rx", 2.5)
        .attr("fill", sty.accent);
    });
  }

  /* -----------------------------------------------------------------------
   * 16. HISTORICAL ARCHAEOLOGY LOG-PRICE DECAY & RE-MONOPOLISATION CURVES
   *     Toggleable X-axis: Years Since Novelty Launch (0..126) vs Calendar Year (1899..2026)
   *     Log10 Y-axis: $0.10 to $3,000,000 (2025 USD) + Physical Price Floor line
   * ----------------------------------------------------------------------- */
  function renderArchaeologyCurves(container, items, selectedId, xMode, onSelect) {
    const host = d3.select(container);
    host.selectAll("*").remove();

    const width = 1040;
    const height = 470;
    const margin = { top: 34, right: 175, bottom: 52, left: 74 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`);
    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    const isCal = xMode === "calendar";
    const xDomain = isCal ? [1895, 2027] : [0, 110];
    const x = d3.scaleLinear().domain(xDomain).range([0, innerW]).clamp(true);
    const y = d3.scaleLog().domain([0.1, 3500000]).range([innerH, 0]).clamp(true);

    // Subtle horizontal log gridlines ($0.10 .. $1M)
    const yTicks = [0.1, 1, 10, 100, 1000, 10000, 100000, 1000000];
    yTicks.forEach((v) => {
      g.append("line")
        .attr("x1", 0)
        .attr("x2", innerW)
        .attr("y1", y(v))
        .attr("y2", y(v))
        .attr("stroke", COLORS.border)
        .attr("stroke-dasharray", v === 100 || v === 10000 ? "4,3" : "2,4")
        .attr("opacity", 0.72);
    });

    // Commodity pennies zone highlight at bottom ($0.10 - $20)
    g.append("rect")
      .attr("x", 0)
      .attr("y", y(20))
      .attr("width", innerW)
      .attr("height", y(0.1) - y(20))
      .attr("fill", COLORS.teal)
      .attr("fill-opacity", 0.055);
    g.append("text")
      .attr("x", innerW - 6)
      .attr("y", y(0.28))
      .attr("text-anchor", "end")
      .attr("font-family", "JetBrains Mono, monospace")
      .attr("font-size", 9.5)
      .attr("fill", COLORS.teal)
      .text("MASS COMMODITY ZONE (< $20/yr or course)");

    const lineGen = d3
      .line()
      .curve(d3.curveMonotoneX)
      .x((pt) => x(isCal ? pt.year : pt.years_since))
      .y((pt) => y(Math.max(0.1, pt.usd)));

    // Draw background trajectories first
    items.forEach((item) => {
      if (item.id === selectedId) return;
      const pts = item.price_curve;
      const last = pts[pts.length - 1];
      g.append("path")
        .datum(pts)
        .attr("d", lineGen)
        .attr("fill", "none")
        .attr("stroke", item.archetype_color)
        .attr("stroke-width", 1.8)
        .attr("stroke-opacity", 0.34)
        .style("cursor", "pointer")
        .on("click", () => onSelect && onSelect(item))
        .on("mouseover", function (ev) {
          d3.select(this).attr("stroke-opacity", 0.92).attr("stroke-width", 3.2).raise();
          showTip(
            ev,
            `<strong>${item.name} (${item.year_introduced})</strong>
             <div class="tip-meta">${item.archetype_label} · Peak ${fmtUSD(item.novelty_peak_usd)} → LMIC ${fmtUSD(item.current_lmic_usd)} (-${item.peak_to_lmic_drop_pct}%)</div>
             Physical Floor: <b>${fmtUSD(item.physical_floor_usd)}</b> · US Now: <b>${fmtUSD(item.current_us_usd)}</b><br>
             <em>Click to excavate full historical timeline &amp; diffusion curve.</em>`
          );
        })
        .on("mousemove", moveTip)
        .on("mouseout", function () {
          d3.select(this).attr("stroke-opacity", 0.34).attr("stroke-width", 1.8);
          hideTip();
        });

      // Tiny end-label for quick scanning
      g.append("text")
        .attr("x", x(isCal ? last.year : last.years_since) + 6)
        .attr("y", y(Math.max(0.1, last.usd)) + 3)
        .attr("font-size", 9.2)
        .attr("fill", COLORS.muted)
        .style("cursor", "pointer")
        .text(item.name.split("(")[0].split("/")[0].trim().slice(0, 18))
        .on("click", () => onSelect && onSelect(item));
    });

    // Selected item: Physical Floor horizontal line + bold trajectory + milestone event nodes!
    const sel = items.find((i) => i.id === selectedId) || items[0];
    if (sel) {
      const floorY = y(Math.max(0.1, sel.physical_floor_usd));
      g.append("line")
        .attr("x1", 0)
        .attr("x2", innerW)
        .attr("y1", floorY)
        .attr("y2", floorY)
        .attr("stroke", COLORS.teal)
        .attr("stroke-width", 1.7)
        .attr("stroke-dasharray", "6,4");

      g.append("text")
        .attr("x", 8)
        .attr("y", floorY - 6)
        .attr("font-family", "JetBrains Mono, monospace")
        .attr("font-size", 10)
        .attr("font-weight", 700)
        .attr("fill", COLORS.teal)
        .text(`PHYSICAL FLOOR P_floor ≈ ${fmtUSD(sel.physical_floor_usd)} (${sel.name.split("(")[0].trim()})`);

      // Highlighted line
      g.append("path")
        .datum(sel.price_curve)
        .attr("d", lineGen)
        .attr("fill", "none")
        .attr("stroke", sel.archetype_color)
        .attr("stroke-width", 4)
        .attr("stroke-linecap", "round");

      // Milestone points along selected curve
      sel.price_curve.forEach((pt, idx) => {
        const px = x(isCal ? pt.year : pt.years_since);
        const py = y(Math.max(0.1, pt.usd));
        g.append("circle")
          .attr("cx", px)
          .attr("cy", py)
          .attr("r", idx === 0 || idx === sel.price_curve.length - 1 ? 6.5 : 5)
          .attr("fill", sel.archetype_color)
          .attr("stroke", "#FAF8F4")
          .attr("stroke-width", 2)
          .style("cursor", "pointer")
          .on("mouseover", (ev) => {
            showTip(
              ev,
              `<strong>${sel.name} · ${pt.year} (Year +${pt.years_since})</strong>
               <div class="tip-meta">Inflation-Adjusted Price: ${fmtUSD(pt.usd)} (${sel.price_unit})</div>
               ${pt.event}`
            );
          })
          .on("mousemove", moveTip)
          .on("mouseout", hideTip);

        // Callout annotation on start, peak, and end points
        if (idx === 0 || idx === sel.price_curve.length - 1 || pt.event.includes("REVERSE") || pt.event.includes("CIPLA") || pt.event.includes("AUROLAB") || pt.event.includes("BIFURCATION") || pt.event.includes("LIVE 2026")) {
          const dy = idx % 2 === 0 ? -12 : 16;
          g.append("text")
            .attr("x", Math.min(innerW - 8, px + 4))
            .attr("y", Math.max(12, Math.min(innerH - 8, py + dy)))
            .attr("text-anchor", px > innerW * 0.72 ? "end" : "start")
            .attr("font-family", "JetBrains Mono, monospace")
            .attr("font-size", 9.5)
            .attr("font-weight", 700)
            .attr("fill", COLORS.ink)
            .text(`${pt.year}: ${fmtUSD(pt.usd)}`);
        }
      });
    }

    // Axes
    g.append("g")
      .attr("transform", `translate(0,${innerH})`)
      .call(d3.axisBottom(x).ticks(8).tickFormat((d) => (isCal ? String(d) : `Yr +${d}`)))
      .selectAll("text")
      .attr("font-family", "JetBrains Mono, monospace")
      .attr("font-size", 10)
      .attr("fill", COLORS.muted);

    g.append("g")
      .call(d3.axisLeft(y).tickValues(yTicks).tickFormat((v) => (v < 1 ? "$" + v.toFixed(1) : fmtUSD(v))))
      .selectAll("text")
      .attr("font-family", "JetBrains Mono, monospace")
      .attr("font-size", 10)
      .attr("fill", COLORS.muted);

    g.append("text")
      .attr("x", innerW / 2)
      .attr("y", innerH + 38)
      .attr("text-anchor", "middle")
      .attr("font-size", 12)
      .attr("fill", COLORS.ink)
      .text(isCal ? "Calendar Year (1895 – 2026) · Click any trajectory to inspect its archaeology" : "Years Elapsed Since First Clinical Novelty (Year 0 = Launch) · Click any trajectory to inspect");

    g.append("text")
      .attr("transform", "rotate(-90)")
      .attr("x", -innerH / 2)
      .attr("y", -56)
      .attr("text-anchor", "middle")
      .attr("font-size", 12)
      .attr("fill", COLORS.ink)
      .text("Inflation-Adjusted Price (2025 USD, Log Scale)");
  }

  /* -----------------------------------------------------------------------
   * 17. PRICE-FLOOR ANATOMY DUMBBELL (Physical Floor vs LMIC vs US vs Novelty Peak)
   * ----------------------------------------------------------------------- */
  function renderPriceFloorAnatomy(container, items, selectedId, onSelect) {
    const host = d3.select(container);
    host.selectAll("*").remove();

    const width = 660;
    const rowH = 30;
    const margin = { top: 34, right: 26, bottom: 38, left: 205 };
    const height = margin.top + margin.bottom + items.length * rowH;
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`);
    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    const x = d3.scaleLog().domain([0.1, 3500000]).range([0, innerW]).clamp(true);
    const y = d3.scaleBand().domain(items.map((i) => i.id)).range([0, innerH]).padding(0.25);

    const ticks = [0.1, 1, 10, 100, 1000, 10000, 100000, 1000000];
    ticks.forEach((t) => {
      g.append("line").attr("x1", x(t)).attr("x2", x(t)).attr("y1", 0).attr("y2", innerH).attr("stroke", COLORS.border).attr("stroke-dasharray", "2,3").attr("opacity", 0.65);
    });

    g.append("g")
      .attr("transform", `translate(0,${innerH})`)
      .call(d3.axisBottom(x).tickValues(ticks).tickFormat((v) => (v < 1 ? "$0.1" : fmtUSD(v))))
      .selectAll("text")
      .attr("font-family", "JetBrains Mono, monospace")
      .attr("font-size", 9.5)
      .attr("fill", COLORS.muted);

    items.forEach((item) => {
      const cy = y(item.id) + y.bandwidth() / 2;
      const isSel = item.id === selectedId;

      const xFloor = x(Math.max(0.1, item.physical_floor_usd));
      const xLmic = x(Math.max(0.1, item.current_lmic_usd));
      const xUs = x(Math.max(0.1, item.current_us_usd));
      const xPeak = x(Math.max(0.1, item.novelty_peak_usd));

      const rg = g
        .append("g")
        .style("cursor", "pointer")
        .on("click", () => onSelect && onSelect(item))
        .on("mouseover", (ev) => {
          showTip(
            ev,
            `<strong>${item.name}</strong>
             <div class="tip-meta">Floor ${fmtUSD(item.physical_floor_usd)} · LMIC ${fmtUSD(item.current_lmic_usd)} · US ${fmtUSD(item.current_us_usd)} · Peak ${fmtUSD(item.novelty_peak_usd)}</div>
             US is <b>${item.us_to_floor_multiple}x</b> above physical floor; LMIC is <b>${item.lmic_to_floor_multiple}x</b>.<br>
             <b>What sets floor:</b> ${item.floor_driver}`
          );
        })
        .on("mousemove", moveTip)
        .on("mouseout", hideTip);

      if (isSel) {
        rg.append("rect").attr("x", -margin.left + 4).attr("y", cy - rowH / 2 + 2).attr("width", width - 10).attr("height", rowH - 4).attr("rx", 4).attr("fill", "rgba(26,107,109,0.09)");
      }

      // Label
      rg.append("text")
        .attr("x", -10)
        .attr("y", cy + 4)
        .attr("text-anchor", "end")
        .attr("font-size", 11)
        .attr("font-weight", isSel ? 700 : 500)
        .attr("fill", isSel ? COLORS.teal : COLORS.ink)
        .text(`${item.year_introduced} · ${item.name.split("(")[0].split("/")[0].trim().slice(0, 22)}`);

      // Span bar from Physical Floor -> Novelty Peak
      const xMin = Math.min(xFloor, xLmic, xUs, xPeak);
      const xMax = Math.max(xFloor, xLmic, xUs, xPeak);
      rg.append("line").attr("x1", xMin).attr("x2", xMax).attr("y1", cy).attr("y2", cy).attr("stroke", COLORS.slate).attr("stroke-width", isSel ? 2.6 : 1.6).attr("opacity", 0.45);

      // Physical Floor vertical teal bar
      rg.append("line").attr("x1", xFloor).attr("x2", xFloor).attr("y1", cy - 7).attr("y2", cy + 7).attr("stroke", COLORS.teal).attr("stroke-width", 2.8);
      // Novelty Peak diamond (terracotta)
      rg.append("rect").attr("x", xPeak - 4).attr("y", cy - 4).attr("width", 8).attr("height", 8).attr("transform", `rotate(45,${xPeak},${cy})`).attr("fill", COLORS.terracotta).attr("stroke", "#FAF8F4").attr("stroke-width", 0.9);
      // Current US dot (indigo)
      rg.append("circle").attr("cx", xUs).attr("cy", cy).attr("r", 4.8).attr("fill", COLORS.indigo).attr("stroke", "#FAF8F4").attr("stroke-width", 1);
      // Current LMIC dot (ochre)
      rg.append("circle").attr("cx", xLmic).attr("cy", cy).attr("r", 4.6).attr("fill", COLORS.ochre).attr("stroke", "#FAF8F4").attr("stroke-width", 1);
    });
  }

  /* -----------------------------------------------------------------------
   * 18. GLOBAL AVAILABILITY DIFFUSION RIBBON (HIC vs MIC vs Rural LIC)
   * ----------------------------------------------------------------------- */
  function renderDiffusionTimeline(container, item) {
    const host = d3.select(container);
    host.selectAll("*").remove();

    const width = 520;
    const height = 280;
    const margin = { top: 24, right: 24, bottom: 38, left: 46 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`);
    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    const pts = item.diffusion_curve;
    const maxYr = Math.max(10, d3.max(pts, (p) => p.years_since) || 20);
    const x = d3.scaleLinear().domain([0, maxYr]).range([0, innerW]);
    const y = d3.scaleLinear().domain([0, 100]).range([innerH, 0]);

    [25, 50, 75, 100].forEach((v) => {
      g.append("line").attr("x1", 0).attr("x2", innerW).attr("y1", y(v)).attr("y2", y(v)).attr("stroke", COLORS.border).attr("stroke-dasharray", "2,3").attr("opacity", 0.7);
    });

    const series = [
      { key: "hic", label: "High-Income Countries", col: COLORS.teal, op: 0.16 },
      { key: "mic", label: "Middle-Income Tertiary", col: COLORS.ochre, op: 0.18 },
      { key: "lic", label: "Low-Income / Rural", col: COLORS.terracotta, op: 0.22 },
    ];

    series.forEach((s) => {
      const area = d3
        .area()
        .curve(d3.curveMonotoneX)
        .x((p) => x(p.years_since))
        .y0(innerH)
        .y1((p) => y(p[s.key]));
      const line = d3
        .line()
        .curve(d3.curveMonotoneX)
        .x((p) => x(p.years_since))
        .y((p) => y(p[s.key]));

      g.append("path").datum(pts).attr("d", area).attr("fill", s.col).attr("fill-opacity", s.op);
      g.append("path").datum(pts).attr("d", line).attr("fill", "none").attr("stroke", s.col).attr("stroke-width", 2.6);

      const last = pts[pts.length - 1];
      g.append("circle").attr("cx", x(last.years_since)).attr("cy", y(last[s.key])).attr("r", 4.5).attr("fill", s.col).attr("stroke", "#FAF8F4").attr("stroke-width", 1.5);
      g.append("text")
        .attr("x", x(last.years_since) - 6)
        .attr("y", y(last[s.key]) - 8)
        .attr("text-anchor", "end")
        .attr("font-family", "JetBrains Mono, monospace")
        .attr("font-size", 10)
        .attr("font-weight", 700)
        .attr("fill", s.col)
        .text(`${last[s.key]}%`);
    });

    g.append("g")
      .attr("transform", `translate(0,${innerH})`)
      .call(d3.axisBottom(x).ticks(6).tickFormat((d) => `Yr +${d}`))
      .selectAll("text")
      .attr("font-family", "JetBrains Mono, monospace")
      .attr("font-size", 9.5)
      .attr("fill", COLORS.muted);

    g.append("g")
      .call(d3.axisLeft(y).ticks(4).tickFormat((d) => d + "%"))
      .selectAll("text")
      .attr("font-family", "JetBrains Mono, monospace")
      .attr("font-size", 9.5)
      .attr("fill", COLORS.muted);

    g.append("text").attr("x", innerW / 2).attr("y", innerH + 32).attr("text-anchor", "middle").attr("font-size", 11).attr("fill", COLORS.ink).text(`Years Since ${item.year_introduced} Novelty Launch (% Population With Reliable Access)`);
  }

  /* -----------------------------------------------------------------------
   * 19. ULTRA-RARE '$100k -> 10x VOLUME?' ELASTICITY & PROFIT PARADOX CURVE
   * ----------------------------------------------------------------------- */
  function renderUltraRareElasticity(container, data) {
    const host = d3.select(container);
    host.selectAll("*").remove();

    const sweep = data.price_sweep;
    const drug = data.drug;
    const width = 660;
    const height = 340;
    const margin = { top: 30, right: 64, bottom: 48, left: 66 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`);
    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    const x = d3.scaleLog().domain([20000, Math.max(4500000, drug.list_price_usd * 1.05)]).range([0, innerW]).clamp(true);
    const minProf = Math.min(0, d3.min(sweep, (s) => s.contrib_profit_m) || 0);
    const maxProf = Math.max(100, d3.max(sweep, (s) => s.contrib_profit_m) || 100);
    const yProf = d3.scaleLinear().domain([minProf * 1.15, maxProf * 1.12]).range([innerH, 0]);
    const maxPat = Math.max(50, d3.max(sweep, (s) => s.total_patients) || 50);
    const yPat = d3.scaleLinear().domain([0, maxPat * 1.15]).range([innerH, 0]);

    // Shaded LOSS zone where price < unit_cogs_usd!
    const xCogs = x(Math.max(20000, drug.unit_cogs_usd));
    g.append("rect")
      .attr("x", 0)
      .attr("y", 0)
      .attr("width", xCogs)
      .attr("height", innerH)
      .attr("fill", COLORS.terracotta)
      .attr("fill-opacity", 0.11);

    g.append("line").attr("x1", xCogs).attr("x2", xCogs).attr("y1", 0).attr("y2", innerH).attr("stroke", COLORS.terracotta).attr("stroke-dasharray", "4,3").attr("stroke-width", 1.5);
    g.append("text").attr("x", xCogs + 5).attr("y", 14).attr("font-family", "JetBrains Mono, monospace").attr("font-size", 9.5).attr("font-weight", 700).attr("fill", COLORS.terracotta).text(`◀ Below CoGS (${fmtUSD(drug.unit_cogs_usd)})`);

    // Zero profit line
    g.append("line").attr("x1", 0).attr("x2", innerW).attr("y1", yProf(0)).attr("y2", yProf(0)).attr("stroke", COLORS.border).attr("stroke-width", 1.3);

    // Treated patients line (Teal dashed, right Y axis)
    const patLine = d3.line().curve(d3.curveMonotoneX).x((s) => x(s.price_usd)).y((s) => yPat(s.total_patients));
    g.append("path").datum(sweep).attr("d", patLine).attr("fill", "none").attr("stroke", COLORS.teal).attr("stroke-width", 2.2).attr("stroke-dasharray", "6,4");

    // Operating Contribution Profit curve (Indigo/Terracotta bold, left Y axis)
    const profLine = d3.line().curve(d3.curveMonotoneX).x((s) => x(s.price_usd)).y((s) => yProf(s.contrib_profit_m));
    g.append("path").datum(sweep).attr("d", profLine).attr("fill", "none").attr("stroke", COLORS.indigo).attr("stroke-width", 3.4);

    // Interactive points
    sweep.forEach((s) => {
      g.append("circle")
        .attr("cx", x(s.price_usd))
        .attr("cy", yProf(s.contrib_profit_m))
        .attr("r", s.price_usd === Math.round(data.test_price_usd) ? 6.5 : 4)
        .attr("fill", s.below_cogs ? COLORS.terracotta : COLORS.indigo)
        .attr("stroke", "#FAF8F4")
        .attr("stroke-width", 1.5)
        .style("cursor", "pointer")
        .on("mouseover", (ev) => {
          showTip(
            ev,
            `<strong>At Price ${fmtUSD(s.price_usd)}</strong>
             <div class="tip-meta">Treated: ${s.total_patients.toLocaleString()}/yr (${s.hic_patients} HIC + ${s.lmic_patients} LMIC)</div>
             Gross Revenue: <b>$${s.gross_rev_m}M</b> · CoGS: <b>$${s.total_cogs_m}M</b><br>
             Annual Contribution Profit: <b style="color:${s.contrib_profit_m < 0 ? "#F0A98F" : "#9DD1D0"}">$${s.contrib_profit_m}M</b>${s.below_cogs ? "<br><b>LOSS: Price is below physical manufacturing CoGS!</b>" : ""}`
          );
        })
        .on("mousemove", moveTip)
        .on("mouseout", hideTip);
    });

    // Vertical marker for Test Price ($100k default)
    const xTest = x(Math.max(20000, data.test_price_usd));
    g.append("line").attr("x1", xTest).attr("x2", xTest).attr("y1", 0).attr("y2", innerH).attr("stroke", COLORS.ochre).attr("stroke-width", 2);
    g.append("text").attr("x", xTest).attr("y", -8).attr("text-anchor", "middle").attr("font-family", "JetBrains Mono, monospace").attr("font-size", 10).attr("font-weight", 700).attr("fill", COLORS.ochre).text(`Test: ${fmtUSD(data.test_price_usd)}`);

    // Axes
    const xTicks = [25000, 50000, 100000, 250000, 500000, 1000000, 2000000, 4000000];
    g.append("g").attr("transform", `translate(0,${innerH})`).call(d3.axisBottom(x).tickValues(xTicks).tickFormat(fmtUSD)).selectAll("text").attr("font-family", "JetBrains Mono, monospace").attr("font-size", 9);
    g.append("g").call(d3.axisLeft(yProf).ticks(5).tickFormat((d) => `$${d}M`)).selectAll("text").attr("font-family", "JetBrains Mono, monospace").attr("font-size", 9.5).attr("fill", COLORS.indigo);
    g.append("g").attr("transform", `translate(${innerW},0)`).call(d3.axisRight(yPat).ticks(5)).selectAll("text").attr("font-family", "JetBrains Mono, monospace").attr("font-size", 9.5).attr("fill", COLORS.teal);

    g.append("text").attr("x", innerW / 2).attr("y", innerH + 36).attr("text-anchor", "middle").attr("font-size", 11.5).attr("fill", COLORS.ink).text("Uniform Global Treatment Price (Log USD) — Left Axis: Contribution Profit ($M) · Right Axis: Patients/Yr");
  }

  /* -----------------------------------------------------------------------
   * 20. HONEST R&D vs M&A FINANCIAL RENT vs PEAK REVENUE ACCOUNTING CHART
   * ----------------------------------------------------------------------- */
  function renderRdAccountingBars(container, drugs, selectedId, onSelect) {
    const host = d3.select(container);
    host.selectAll("*").remove();

    const width = 620;
    const rowH = 38;
    const margin = { top: 24, right: 64, bottom: 34, left: 160 };
    const height = margin.top + margin.bottom + drugs.length * rowH;
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`);
    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    // Log-ish / sqrt scale so $10B Trikafta & $8.7B AveXis M&A don't crush $160M real clinical R&D!
    const x = d3.scaleSqrt().domain([0, 10500]).range([0, innerW]);
    const y = d3.scaleBand().domain(drugs.map((d) => d.id)).range([0, innerH]).padding(0.24);

    g.append("g").attr("transform", `translate(0,${innerH})`).call(d3.axisBottom(x).tickValues([0, 500, 1500, 4000, 8000, 10000]).tickFormat((d) => (d >= 1000 ? `$${d / 1000}B` : `$${d}M`))).selectAll("text").attr("font-family", "JetBrains Mono, monospace").attr("font-size", 9.5);

    drugs.forEach((d) => {
      const cy = y(d.id);
      const bh = y.bandwidth();
      const rd = d.rd_accounting;
      const realRd = rd.public_academic_m + rd.direct_clinical_rd_m + rd.failed_portfolio_attrition_m;
      const isSel = d.id === selectedId;

      const rg = g
        .append("g")
        .style("cursor", "pointer")
        .on("click", () => onSelect && onSelect(d))
        .on("mouseover", (ev) => {
          showTip(
            ev,
            `<strong>${d.name}</strong>
             <div class="tip-meta">Real Portfolio R&amp;D: $${realRd}M (Public $${rd.public_academic_m}M + Clinical $${rd.direct_clinical_rd_m}M + Failed Drugs $${rd.failed_portfolio_attrition_m}M)</div>
             M&amp;A Buyout / License (Financial Rent ≠ R&amp;D!): <b>$${rd.ma_buyout_financial_m}M</b><br>
             Peak Annual Revenue: <b>$${rd.est_peak_annual_rev_m}M/yr</b> · Est Op Margin: <b>${rd.est_operating_margin_pct}%</b><br>
             <em>${rd.opacity_note}</em>`
          );
        })
        .on("mousemove", moveTip)
        .on("mouseout", hideTip);

      rg.append("text").attr("x", -10).attr("y", cy + bh / 2 + 4).attr("text-anchor", "end").attr("font-size", 11).attr("font-weight", isSel ? 700 : 500).attr("fill", isSel ? COLORS.teal : COLORS.ink).text(d.name.split("(")[0].trim().slice(0, 22));

      // Top half-bar: Real Portfolio R&D (stacked: Public + Direct Clinical + Failed Sister Drugs)
      const hHalf = bh * 0.48;
      let acc = 0;
      [
        { v: rd.public_academic_m, c: COLORS.sage },
        { v: rd.direct_clinical_rd_m, c: COLORS.teal },
        { v: rd.failed_portfolio_attrition_m, c: COLORS.ochre },
      ].forEach((seg) => {
        const sx = x(acc);
        const sw = Math.max(1, x(acc + seg.v) - sx);
        acc += seg.v;
        rg.append("rect").attr("x", sx).attr("y", cy).attr("width", sw).attr("height", hHalf).attr("fill", seg.c).attr("opacity", isSel ? 1 : 0.72);
      });

      // Bottom half-bar: Peak Annual Revenue (Indigo) + M&A Buyout tick (Terracotta diamond!)
      rg.append("rect").attr("x", 0).attr("y", cy + hHalf + 2).attr("width", Math.max(2, x(rd.est_peak_annual_rev_m))).attr("height", hHalf).attr("fill", COLORS.indigo).attr("opacity", isSel ? 0.92 : 0.55);

      if (rd.ma_buyout_financial_m > 0) {
        const mx = x(rd.ma_buyout_financial_m);
        rg.append("rect").attr("x", mx - 4).attr("y", cy + bh / 2 - 4).attr("width", 8).attr("height", 8).attr("transform", `rotate(45,${mx},${cy + bh / 2})`).attr("fill", COLORS.terracotta).attr("stroke", "#FAF8F4").attr("stroke-width", 1.2);
      }
    });
  }

  /* -----------------------------------------------------------------------
   * 21. 90% AI DISCOVERY COST STRESS TEST WATERFALL
   * ----------------------------------------------------------------------- */
  function renderAi90Test(container, aiTest) {
    const host = d3.select(container);
    host.selectAll("*").remove();

    const width = 560;
    const height = 180;
    const margin = { top: 24, right: 72, bottom: 26, left: 112 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`);
    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    const rows = [
      { label: "Current Baseline", sub: "today", d: aiTest.baseline },
      { label: "AI Scenario", sub: `discovery −${aiTest.ai_discovery_cut_pct}%`, d: aiTest.scenario },
    ];
    const x = d3.scaleLinear().domain([0, aiTest.baseline.total_m * 1.05]).range([0, innerW]);
    const y = d3.scaleBand().domain(rows.map((r) => r.label)).range([0, innerH]).padding(0.32);

    rows.forEach((r) => {
      const cy = y(r.label);
      const bh = y.bandwidth();
      g.append("text").attr("x", -10).attr("y", cy + bh / 2 - 1).attr("text-anchor", "end").attr("font-size", 11).attr("font-weight", 600).attr("fill", COLORS.ink).text(r.label);
      g.append("text").attr("x", -10).attr("y", cy + bh / 2 + 11).attr("text-anchor", "end").attr("font-family", "JetBrains Mono, monospace").attr("font-size", 9).attr("fill", COLORS.muted).text(r.sub);

      let acc = 0;
      [
        { v: r.d.discovery_m, c: COLORS.teal, lbl: `Disc $${r.d.discovery_m}M` },
        { v: r.d.clinical_m, c: COLORS.terracotta, lbl: `Clin $${r.d.clinical_m}M` },
        { v: r.d.cmc_reg_m, c: COLORS.ochre, lbl: `CMC $${r.d.cmc_reg_m}M` },
      ].forEach((seg) => {
        const sx = x(acc);
        const sw = Math.max(2, x(acc + seg.v) - sx);
        acc += seg.v;
        g.append("rect").attr("x", sx).attr("y", cy).attr("width", sw).attr("height", bh).attr("rx", 3).attr("fill", seg.c);
        if (sw > 46) {
          g.append("text").attr("x", sx + sw / 2).attr("y", cy + bh / 2 + 4).attr("text-anchor", "middle").attr("font-family", "JetBrains Mono, monospace").attr("font-size", 9.5).attr("font-weight", 600).attr("fill", "#FAF8F3").text(seg.lbl);
        }
      });

      g.append("text").attr("x", x(r.d.total_m) + 8).attr("y", cy + bh / 2 + 4).attr("font-family", "JetBrains Mono, monospace").attr("font-size", 11).attr("font-weight", 700).attr("fill", COLORS.ink).text(`$${r.d.total_m}M`);
    });
  }

  /* -----------------------------------------------------------------------
   * 22. CLINICAL TRIAL POWER CURVE: MIN VIABLE COHORT N vs COHEN'S d + SAFETY FLOOR
   * ----------------------------------------------------------------------- */
  function renderTrialPowerCurve(container, data) {
    const host = d3.select(container);
    host.selectAll("*").remove();

    const pts = data.power_curve;
    const p3 = data.phases[2];
    const width = 660;
    const height = 340;
    const margin = { top: 28, right: 34, bottom: 48, left: 64 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`);
    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    const x = d3.scaleLinear().domain([0.15, 1.0]).range([0, innerW]);
    const y = d3.scaleLog().domain([20, 4500]).range([innerH, 0]).clamp(true);

    // Horizontal log grid
    [30, 100, 300, 1000, 3000].forEach((v) => {
      g.append("line").attr("x1", 0).attr("x2", innerW).attr("y1", y(v)).attr("y2", y(v)).attr("stroke", COLORS.border).attr("stroke-dasharray", "2,4").attr("opacity", 0.7);
    });

    // Hard ICH E1 / Rule-of-Three Safety Floor band!
    const yFloor = y(p3.safety_floor_n);
    g.append("rect").attr("x", 0).attr("y", yFloor).attr("width", innerW).attr("height", innerH - yFloor).attr("fill", COLORS.ochre).attr("fill-opacity", 0.12);
    g.append("line").attr("x1", 0).attr("x2", innerW).attr("y1", yFloor).attr("y2", yFloor).attr("stroke", COLORS.ochre).attr("stroke-width", 2).attr("stroke-dasharray", "6,4");
    g.append("text").attr("x", innerW - 6).attr("y", yFloor - 6).attr("text-anchor", "end").attr("font-family", "JetBrains Mono, monospace").attr("font-size", 9.5).attr("font-weight", 700).attr("fill", COLORS.ochre).text(`SAFETY EXPOSURE FLOOR (N ≥ ${p3.safety_floor_n} — AI interpolation cannot replace rare-event safety!)`);

    const lineBase = d3.line().curve(d3.curveMonotoneX).x((p) => x(p.d)).y((p) => y(Math.max(20, p.n_baseline)));
    const lineAiEff = d3.line().curve(d3.curveMonotoneX).x((p) => x(p.d)).y((p) => y(Math.max(20, p.n_ai_efficacy)));
    const lineAiFinal = d3.line().curve(d3.curveMonotoneX).x((p) => x(p.d)).y((p) => y(Math.max(20, p.n_ai_with_safety_floor)));

    g.append("path").datum(pts).attr("d", lineBase).attr("fill", "none").attr("stroke", COLORS.terracotta).attr("stroke-width", 2.8);
    g.append("path").datum(pts).attr("d", lineAiEff).attr("fill", "none").attr("stroke", COLORS.teal).attr("stroke-width", 1.8).attr("stroke-dasharray", "4,4").attr("opacity", 0.7);
    g.append("path").datum(pts).attr("d", lineAiFinal).attr("fill", "none").attr("stroke", COLORS.teal).attr("stroke-width", 3.2);

    // Current selected d vertical line + dots
    const curD = data.inputs.effect_size_d;
    const cx = x(Math.max(0.15, Math.min(1.0, curD)));
    g.append("line").attr("x1", cx).attr("x2", cx).attr("y1", 0).attr("y2", innerH).attr("stroke", COLORS.slate).attr("stroke-dasharray", "3,3");

    g.append("circle").attr("cx", cx).attr("cy", y(Math.max(20, p3.n_baseline))).attr("r", 6).attr("fill", COLORS.terracotta).attr("stroke", "#FAF8F4").attr("stroke-width", 2);
    g.append("circle").attr("cx", cx).attr("cy", y(Math.max(20, p3.n_ai))).attr("r", 6).attr("fill", COLORS.teal).attr("stroke", "#FAF8F4").attr("stroke-width", 2);

    g.append("text").attr("x", cx + 8).attr("y", y(Math.max(20, p3.n_baseline)) - 4).attr("font-family", "JetBrains Mono, monospace").attr("font-size", 10).attr("font-weight", 700).attr("fill", COLORS.terracotta).text(`Classical N = ${p3.n_baseline.toLocaleString()}`);
    g.append("text").attr("x", cx + 8).attr("y", y(Math.max(20, p3.n_ai)) + 13).attr("font-family", "JetBrains Mono, monospace").attr("font-size", 10).attr("font-weight", 700).attr("fill", COLORS.teal).text(`AI+Genomics N = ${p3.n_ai.toLocaleString()}`);

    g.append("g").attr("transform", `translate(0,${innerH})`).call(d3.axisBottom(x).ticks(8)).selectAll("text").attr("font-family", "JetBrains Mono, monospace").attr("font-size", 10);
    g.append("g").call(d3.axisLeft(y).tickValues([30, 100, 300, 1000, 3000]).tickFormat((d) => d.toLocaleString())).selectAll("text").attr("font-family", "JetBrains Mono, monospace").attr("font-size", 10);

    g.append("text").attr("x", innerW / 2).attr("y", innerH + 38).attr("text-anchor", "middle").attr("font-size", 11.5).attr("fill", COLORS.ink).text("Target Clinical Effect Size (Cohen's d — Small Noise Left ◀──▶ Huge Miracle Effect Right)");
    g.append("text").attr("transform", "rotate(-90)").attr("x", -innerH / 2).attr("y", -48).attr("text-anchor", "middle").attr("font-size", 11.5).attr("fill", COLORS.ink).text("Minimum Viable Phase III Cohort N (Log Scale)");
  }

  /* -----------------------------------------------------------------------
   * 23. DATA-SCIENTIST CRITIQUE QUADRANT: COMMODITISABLE MATH vs GENUINE BIOLOGY HARDNESS
   * ----------------------------------------------------------------------- */
  function renderTrialSubstepScatter(container, substeps, selectedId, onSelect) {
    const host = d3.select(container);
    host.selectAll("*").remove();

    const width = 640;
    const height = 370;
    const margin = { top: 28, right: 24, bottom: 48, left: 56 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`);
    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    const x = d3.scaleLinear().domain([10, 100]).range([0, innerW]);
    const y = d3.scaleLinear().domain([10, 100]).range([innerH, 0]);

    const colMap = {
      commoditisable_math: COLORS.teal,
      bureaucratic_friction: COLORS.ochre,
      genuinely_hard_bio: COLORS.terracotta,
    };

    // Quadrant guides
    g.append("line").attr("x1", x(55)).attr("x2", x(55)).attr("y1", 0).attr("y2", innerH).attr("stroke", COLORS.border).attr("stroke-dasharray", "4,4");
    g.append("line").attr("x1", 0).attr("x2", innerW).attr("y1", y(60)).attr("y2", y(60)).attr("stroke", COLORS.border).attr("stroke-dasharray", "4,4");

    g.append("text").attr("x", 8).attr("y", 14).attr("font-family", "JetBrains Mono, monospace").attr("font-size", 9.5).attr("font-weight", 700).attr("fill", COLORS.terracotta).text("GENUINELY HARD BIOLOGY / ETHICS");
    g.append("text").attr("x", innerW - 6).attr("y", innerH - 8).attr("text-anchor", "end").attr("font-family", "JetBrains Mono, monospace").attr("font-size", 9.5).attr("font-weight", 700).attr("fill", COLORS.teal).text("OVERRATED / COMMODITISABLE MATH TODAY ▶");

    substeps.forEach((s) => {
      const px = x(s.commoditisable_pct);
      const py = y(s.trickiness);
      const isSel = s.id === selectedId;
      const col = colMap[s.difficulty_class] || COLORS.indigo;

      g.append("circle")
        .attr("cx", px)
        .attr("cy", py)
        .attr("r", isSel ? 9 : 6.5)
        .attr("fill", col)
        .attr("fill-opacity", isSel ? 1 : 0.82)
        .attr("stroke", isSel ? COLORS.ink : "#FAF8F4")
        .attr("stroke-width", isSel ? 2.5 : 1.4)
        .style("cursor", "pointer")
        .on("click", () => onSelect && onSelect(s))
        .on("mouseover", (ev) => {
          showTip(
            ev,
            `<strong>${s.id}: ${s.name}</strong>
             <div class="tip-meta">${s.stage} · Commoditisable: ${s.commoditisable_pct}% · Real Trickiness: ${s.trickiness}/100</div>
             ${s.ds_verdict}`
          );
        })
        .on("mousemove", moveTip)
        .on("mouseout", hideTip);

      g.append("text")
        .attr("x", px + (s.commoditisable_pct > 78 ? -10 : 10))
        .attr("y", py + 3)
        .attr("text-anchor", s.commoditisable_pct > 78 ? "end" : "start")
        .attr("font-family", "JetBrains Mono, monospace")
        .attr("font-size", isSel ? 10 : 8.8)
        .attr("font-weight", isSel ? 700 : 600)
        .attr("fill", COLORS.ink)
        .style("cursor", "pointer")
        .text(`${s.id} ${s.name.split(" ")[0]}`)
        .on("click", () => onSelect && onSelect(s));
    });

    g.append("g").attr("transform", `translate(0,${innerH})`).call(d3.axisBottom(x).ticks(5).tickFormat((d) => d + "%")).selectAll("text").attr("font-family", "JetBrains Mono, monospace").attr("font-size", 9.5);
    g.append("g").call(d3.axisLeft(y).ticks(5)).selectAll("text").attr("font-family", "JetBrains Mono, monospace").attr("font-size", 9.5);

    g.append("text").attr("x", innerW / 2).attr("y", innerH + 38).attr("text-anchor", "middle").attr("font-size", 11.5).attr("fill", COLORS.ink).text("How Commoditisable / Automatable Is This Step Today? (0% → 100%)");
    g.append("text").attr("transform", "rotate(-90)").attr("x", -innerH / 2).attr("y", -40).attr("text-anchor", "middle").attr("font-size", 11.5).attr("fill", COLORS.ink).text("Real-World Scientific / Operational Trickiness");
  }

  /* -----------------------------------------------------------------------
   * 24. GLOBAL TRIAL COST vs RECRUITMENT VELOCITY FRONTIER (10 Markets)
   * ----------------------------------------------------------------------- */
  function renderTrialGeoFrontier(container, markets, selectedIso, onSelect) {
    const host = d3.select(container);
    host.selectAll("*").remove();

    const width = 640;
    const height = 355;
    const margin = { top: 28, right: 30, bottom: 48, left: 68 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`);
    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    const x = d3.scaleLinear().domain([8000, 68000]).range([0, innerW]);
    const y = d3.scaleLinear().domain([0.3, 3.1]).range([innerH, 0]);
    const r = d3.scaleLinear().domain([55, 100]).range([7, 16]);

    // Grid
    [15000, 30000, 45000, 60000].forEach((v) => {
      g.append("line").attr("x1", x(v)).attr("x2", x(v)).attr("y1", 0).attr("y2", innerH).attr("stroke", COLORS.border).attr("stroke-dasharray", "2,4").attr("opacity", 0.7);
    });
    [1.0, 1.5, 2.0, 2.5].forEach((v) => {
      g.append("line").attr("x1", 0).attr("x2", innerW).attr("y1", y(v)).attr("y2", y(v)).attr("stroke", COLORS.border).attr("stroke-dasharray", "2,4").attr("opacity", 0.7);
    });

    // Arbitrage sweet spot highlight (top-left: low cost, fast enrollment!)
    g.append("rect").attr("x", 0).attr("y", 0).attr("width", x(26000)).attr("height", y(1.5)).attr("fill", COLORS.sage).attr("fill-opacity", 0.08);
    g.append("text").attr("x", 8).attr("y", 15).attr("font-family", "JetBrains Mono, monospace").attr("font-size", 9.5).attr("font-weight", 700).attr("fill", COLORS.sage).text("COST + SPEED ARBITRAGE ZONE (MRCT ENGINE)");

    const tierCol = (m) => {
      if (m.gcp_fda_trust >= 90) return COLORS.indigo;
      if (m.gcp_fda_trust >= 75) return COLORS.teal;
      return COLORS.ochre;
    };

    markets.forEach((m) => {
      const cx = x(m.cost_per_patient_usd);
      const cy = y(m.pts_per_site_mo);
      const isSel = m.iso === selectedIso;
      const col = tierCol(m);

      g.append("circle")
        .attr("cx", cx)
        .attr("cy", cy)
        .attr("r", r(m.gcp_fda_trust))
        .attr("fill", col)
        .attr("fill-opacity", isSel ? 0.98 : 0.74)
        .attr("stroke", isSel ? COLORS.ink : "#FAF8F4")
        .attr("stroke-width", isSel ? 2.6 : 1.5)
        .style("cursor", "pointer")
        .on("click", () => onSelect && onSelect(m))
        .on("mouseover", (ev) => {
          showTip(
            ev,
            `<strong>${m.name} (${m.tier})</strong>
             <div class="tip-meta">${fmtUSD(m.cost_per_patient_usd)}/patient · ${m.pts_per_site_mo} pts/site/mo · Startup ${m.startup_months} mo</div>
             FDA/GCP Trust: <b>${m.gcp_fda_trust}/100</b> · Infra: <b>${m.infra_score}/100</b> · Ancestry: ${m.ancestry_group}<br>
             <b>Limits:</b> ${m.limitations}`
          );
        })
        .on("mousemove", moveTip)
        .on("mouseout", hideTip);

      const anchor = m.cost_per_patient_usd > 52000 ? "end" : "start";
      const dx = anchor === "end" ? -r(m.gcp_fda_trust) - 5 : r(m.gcp_fda_trust) + 5;
      g.append("text")
        .attr("x", cx + dx)
        .attr("y", cy + 4)
        .attr("text-anchor", anchor)
        .attr("font-size", isSel ? 11 : 10)
        .attr("font-weight", isSel ? 700 : 600)
        .attr("fill", COLORS.ink)
        .style("cursor", "pointer")
        .text(m.name.split("(")[0].trim())
        .on("click", () => onSelect && onSelect(m));
    });

    g.append("g").attr("transform", `translate(0,${innerH})`).call(d3.axisBottom(x).ticks(6).tickFormat(fmtUSD)).selectAll("text").attr("font-family", "JetBrains Mono, monospace").attr("font-size", 9.5);
    g.append("g").call(d3.axisLeft(y).ticks(6)).selectAll("text").attr("font-family", "JetBrains Mono, monospace").attr("font-size", 9.5);

    g.append("text").attr("x", innerW / 2).attr("y", innerH + 38).attr("text-anchor", "middle").attr("font-size", 11.5).attr("fill", COLORS.ink).text("Direct Phase III Cost per Patient (USD) · Bubble Size = FDA/EMA GCP Trust");
    g.append("text").attr("transform", "rotate(-90)").attr("x", -innerH / 2).attr("y", -48).attr("text-anchor", "middle").attr("font-size", 11.5).attr("fill", COLORS.ink).text("Enrollment Velocity (Patients / Site / Month)");
  }

  /* -----------------------------------------------------------------------
   * 25. 5-ANCESTRY PHARMACOGENOMIC ALLELE FREQUENCY HEATMAP
   * ----------------------------------------------------------------------- */
  function renderAncestryAlleleHeatmap(container, pgxMatrix) {
    const host = d3.select(container);
    host.selectAll("*").remove();

    const cols = [
      { key: "EUR_CAN", label: "European / Canada" },
      { key: "SOUTH_ASIAN_IND", label: "South Asian / India" },
      { key: "WEST_AFRICAN_NGA", label: "West African / Nigeria" },
      { key: "EAST_ASIAN_CHN", label: "East Asian / China" },
      { key: "ADMIXED_LATAM", label: "Admixed / Latin America" },
    ];

    const width = 660;
    const rowH = 38;
    const margin = { top: 44, right: 16, bottom: 16, left: 215 };
    const height = margin.top + margin.bottom + pgxMatrix.length * rowH;
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`);
    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    const x = d3.scaleBand().domain(cols.map((c) => c.key)).range([0, innerW]).padding(0.08);
    const y = d3.scaleBand().domain(pgxMatrix.map((r) => r.marker)).range([0, innerH]).padding(0.12);

    // Column Headers
    cols.forEach((c) => {
      g.append("text")
        .attr("x", x(c.key) + x.bandwidth() / 2)
        .attr("y", -14)
        .attr("text-anchor", "middle")
        .attr("font-size", 9.8)
        .attr("font-weight", 700)
        .attr("fill", COLORS.ink)
        .text((c.label.split("/")[1] || c.label).trim());
      g.append("text")
        .attr("x", x(c.key) + x.bandwidth() / 2)
        .attr("y", -26)
        .attr("text-anchor", "middle")
        .attr("font-family", "JetBrains Mono, monospace")
        .attr("font-size", 8.5)
        .attr("fill", COLORS.muted)
        .text(c.label.split("/")[0].trim());
    });

    pgxMatrix.forEach((row) => {
      const isUniversal = row.transfer_risk.startsWith("LOW");
      const cy = y(row.marker);
      const bh = y.bandwidth();

      g.append("text")
        .attr("x", -10)
        .attr("y", cy + bh / 2 + 3)
        .attr("text-anchor", "end")
        .attr("font-size", 10.5)
        .attr("font-weight", 600)
        .attr("fill", isUniversal ? COLORS.teal : COLORS.ink)
        .text(row.marker.length > 30 ? row.marker.slice(0, 29) + "…" : row.marker);

      cols.forEach((c) => {
        const val = row.freqs[c.key];
        const cellFill = isUniversal
          ? "#D6E7E6"
          : val >= 40
          ? "#C0553A"
          : val >= 15
          ? "#D98A5F"
          : val >= 5
          ? "#E9C58B"
          : "#EFECE4";
        const txtCol = !isUniversal && val >= 40 ? "#FAF8F3" : COLORS.ink;

        g.append("rect")
          .attr("x", x(c.key))
          .attr("y", cy)
          .attr("width", x.bandwidth())
          .attr("height", bh)
          .attr("rx", 4)
          .attr("fill", cellFill)
          .attr("stroke", isUniversal ? COLORS.teal : COLORS.border)
          .attr("stroke-width", isUniversal ? 1.2 : 0.7)
          .style("cursor", "pointer")
          .on("mouseover", (ev) => {
            showTip(
              ev,
              `<strong>${row.marker} · ${c.label}</strong>
               <div class="tip-meta">Estimated Carrier / Prevalence: ${val}% · Drugs: ${row.affected_drugs}</div>
               <b>Clinical Impact:</b> ${row.clinical_impact}<br>
               <b>Cross-Region Transfer:</b> ${row.transfer_risk}`
            );
          })
          .on("mousemove", moveTip)
          .on("mouseout", hideTip);

        g.append("text")
          .attr("x", x(c.key) + x.bandwidth() / 2)
          .attr("y", cy + bh / 2 + 4)
          .attr("text-anchor", "middle")
          .attr("font-family", "JetBrains Mono, monospace")
          .attr("font-size", 10.5)
          .attr("font-weight", 700)
          .attr("fill", txtCol)
          .style("pointer-events", "none")
          .text(isUniversal ? "≈ Equal" : `${val}%`);
      });
    });
  }

  /* -----------------------------------------------------------------------
   * 26. BILATERAL COUNTER-EXAMPLE GENERALIZABILITY SPECTRUM (Lollipop Tug-of-War)
   * ----------------------------------------------------------------------- */
  function renderGeneralizabilitySpectrum(container, cases, selectedId, onSelect) {
    const host = d3.select(container);
    host.selectAll("*").remove();

    const sorted = [...cases].sort((a, b) => b.transfer_score - a.transfer_score);
    const width = 960;
    const rowH = 36;
    const margin = { top: 34, right: 32, bottom: 36, left: 265 };
    const height = margin.top + margin.bottom + sorted.length * rowH;
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`);
    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    const x = d3.scaleLinear().domain([0, 100]).range([0, innerW]);
    const y = d3.scaleBand().domain(sorted.map((c) => c.id)).range([0, innerH]).padding(0.28);

    // Midline at 50
    g.append("line").attr("x1", x(50)).attr("x2", x(50)).attr("y1", -6).attr("y2", innerH).attr("stroke", COLORS.slate).attr("stroke-dasharray", "4,3").attr("stroke-width", 1.4);
    g.append("text").attr("x", x(24)).attr("y", -14).attr("text-anchor", "middle").attr("font-family", "JetBrains Mono, monospace").attr("font-size", 10).attr("font-weight", 700).attr("fill", COLORS.terracotta).text("◀ BROKE GENERALIZABILITY / REJECTED");
    g.append("text").attr("x", x(76)).attr("y", -14).attr("text-anchor", "middle").attr("font-family", "JetBrains Mono, monospace").attr("font-size", 10).attr("font-weight", 700).attr("fill", COLORS.teal).text("TRANSFERRED CLEANLY ACROSS ETHNICITIES ▶");

    sorted.forEach((c) => {
      const cy = y(c.id) + y.bandwidth() / 2;
      const isSel = c.id === selectedId;
      const col = c.verdict === "transferred_cleanly" ? COLORS.teal : c.verdict === "regulatory_rejection" ? COLORS.ochre : COLORS.terracotta;

      const rg = g
        .append("g")
        .style("cursor", "pointer")
        .on("click", () => onSelect && onSelect(c))
        .on("mouseover", (ev) => {
          showTip(
            ev,
            `<strong>${c.name}</strong>
             <div class="tip-meta">Transferability Score: ${c.transfer_score}/100 · ${c.driver_type}</div>
             ${c.us_canada_translation}<br>
             <em>Click to read full dossier &amp; primary PubMed/FDA citation.</em>`
          );
        })
        .on("mousemove", moveTip)
        .on("mouseout", hideTip);

      if (isSel) {
        rg.append("rect").attr("x", -margin.left + 4).attr("y", cy - rowH / 2 + 2).attr("width", width - 10).attr("height", rowH - 4).attr("rx", 4).attr("fill", "rgba(26,107,109,0.09)");
      }

      rg.append("text")
        .attr("x", -10)
        .attr("y", cy + 4)
        .attr("text-anchor", "end")
        .attr("font-size", 11.5)
        .attr("font-weight", isSel ? 700 : 500)
        .attr("fill", isSel ? col : COLORS.ink)
        .text(c.name.length > 36 ? c.name.slice(0, 35) + "…" : c.name);

      // Stem from 50 -> score
      rg.append("line")
        .attr("x1", x(50))
        .attr("x2", x(c.transfer_score))
        .attr("y1", cy)
        .attr("y2", cy)
        .attr("stroke", col)
        .attr("stroke-width", isSel ? 4 : 2.6)
        .attr("opacity", 0.85);

      rg.append("circle")
        .attr("cx", x(c.transfer_score))
        .attr("cy", cy)
        .attr("r", isSel ? 7.5 : 5.8)
        .attr("fill", col)
        .attr("stroke", isSel ? COLORS.ink : "#FAF8F4")
        .attr("stroke-width", isSel ? 2.2 : 1.4);

      rg.append("text")
        .attr("x", x(c.transfer_score) + (c.transfer_score >= 50 ? 11 : -11))
        .attr("y", cy + 4)
        .attr("text-anchor", c.transfer_score >= 50 ? "start" : "end")
        .attr("font-family", "JetBrains Mono, monospace")
        .attr("font-size", 9.5)
        .attr("font-weight", 600)
        .attr("fill", COLORS.muted)
        .text(`${c.transfer_score}/100 · ${c.driver_type.split("(")[0].trim().slice(0, 26)}`);
    });

    g.append("g").attr("transform", `translate(0,${innerH})`).call(d3.axisBottom(x).ticks(5)).selectAll("text").attr("font-family", "JetBrains Mono, monospace").attr("font-size", 9.5);
  }

  /* -----------------------------------------------------------------------
   * 27. LONGITUDINAL EHR 5-YEAR LAB / WEARABLE DRIFT CHART (Dual-Axis)
   * ----------------------------------------------------------------------- */
  function renderLongitudinalEHR(container, series) {
    const host = d3.select(container);
    host.selectAll("*").remove();

    const pts = series.points;
    const width = 540;
    const height = 225;
    const margin = { top: 26, right: 54, bottom: 32, left: 52 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`);
    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    const x = d3.scalePoint().domain(pts.map((p) => p.label)).range([10, innerW - 10]);
    const v1Ext = d3.extent(pts, (p) => p.v1);
    const v2Ext = d3.extent(pts, (p) => p.v2);
    const y1 = d3.scaleLinear().domain([Math.min(v1Ext[0] * 0.85, series.primary_danger_below > 0 ? series.primary_danger_below * 0.85 : v1Ext[0] * 0.85), v1Ext[1] * 1.1]).range([innerH, 0]);
    const y2 = d3.scaleLinear().domain([v2Ext[0] * 0.9, v2Ext[1] * 1.08]).range([innerH, 0]);

    // Optional danger zone below threshold on primary axis
    if (series.primary_danger_below > 0) {
      const yd = y1(series.primary_danger_below);
      g.append("rect").attr("x", 0).attr("y", yd).attr("width", innerW).attr("height", Math.max(0, innerH - yd)).attr("fill", COLORS.terracotta).attr("fill-opacity", 0.12);
      g.append("line").attr("x1", 0).attr("x2", innerW).attr("y1", yd).attr("y2", yd).attr("stroke", COLORS.terracotta).attr("stroke-dasharray", "4,3");
      g.append("text").attr("x", innerW - 4).attr("y", yd - 4).attr("text-anchor", "end").attr("font-family", "JetBrains Mono, monospace").attr("font-size", 8.8).attr("fill", COLORS.terracotta).text(`Risk threshold <${series.primary_danger_below}`);
    }

    const line1 = d3.line().curve(d3.curveMonotoneX).x((p) => x(p.label)).y((p) => y1(p.v1));
    const line2 = d3.line().curve(d3.curveMonotoneX).x((p) => x(p.label)).y((p) => y2(p.v2));

    g.append("path").datum(pts).attr("d", line1).attr("fill", "none").attr("stroke", COLORS.teal).attr("stroke-width", 2.8);
    g.append("path").datum(pts).attr("d", line2).attr("fill", "none").attr("stroke", COLORS.terracotta).attr("stroke-width", 2.4).attr("stroke-dasharray", "5,3");

    pts.forEach((p) => {
      g.append("circle").attr("cx", x(p.label)).attr("cy", y1(p.v1)).attr("r", 4.2).attr("fill", COLORS.teal).attr("stroke", "#FAF8F4").attr("stroke-width", 1.3);
      g.append("circle").attr("cx", x(p.label)).attr("cy", y2(p.v2)).attr("r", 4.0).attr("fill", COLORS.terracotta).attr("stroke", "#FAF8F4").attr("stroke-width", 1.3);
    });

    g.append("g").attr("transform", `translate(0,${innerH})`).call(d3.axisBottom(x)).selectAll("text").attr("font-family", "JetBrains Mono, monospace").attr("font-size", 9.5);
    g.append("g").call(d3.axisLeft(y1).ticks(4)).selectAll("text").attr("font-family", "JetBrains Mono, monospace").attr("font-size", 9.2).attr("fill", COLORS.teal);
    g.append("g").attr("transform", `translate(${innerW},0)`).call(d3.axisRight(y2).ticks(4)).selectAll("text").attr("font-family", "JetBrains Mono, monospace").attr("font-size", 9.2).attr("fill", COLORS.terracotta);

    g.append("text").attr("x", 0).attr("y", -10).attr("font-family", "JetBrains Mono, monospace").attr("font-size", 9.5).attr("font-weight", 700).attr("fill", COLORS.teal).text(`● ${series.primary_metric}`);
    g.append("text").attr("x", innerW).attr("y", -10).attr("text-anchor", "end").attr("font-family", "JetBrains Mono, monospace").attr("font-size", 9.5).attr("font-weight", 700).attr("fill", COLORS.terracotta).text(`-- ${series.secondary_metric}`);
  }

  /* -----------------------------------------------------------------------
   * 28. LIVE BAYESIAN PRIOR -> POSTERIOR DIFFERENTIAL SHIFT CHART
   * ----------------------------------------------------------------------- */
  function renderBayesianDifferential(container, posteriors) {
    const host = d3.select(container);
    host.selectAll("*").remove();

    const width = 560;
    const rowH = 52;
    const margin = { top: 20, right: 88, bottom: 26, left: 215 };
    const height = margin.top + margin.bottom + posteriors.length * rowH;
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`);
    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    const x = d3.scaleLinear().domain([0, 100]).range([0, innerW]);
    const y = d3.scaleBand().domain(posteriors.map((p) => p.id)).range([0, innerH]).padding(0.24);

    // 70% confidence threshold line
    g.append("line").attr("x1", x(70)).attr("x2", x(70)).attr("y1", -6).attr("y2", innerH).attr("stroke", COLORS.sage).attr("stroke-dasharray", "4,3").attr("stroke-width", 1.3);
    g.append("text").attr("x", x(70)).attr("y", -9).attr("text-anchor", "middle").attr("font-family", "JetBrains Mono, monospace").attr("font-size", 8.5).attr("font-weight", 700).attr("fill", COLORS.sage).text("70% Sign-Off Cutoff");

    posteriors.forEach((p, idx) => {
      const cy = y(p.id);
      const bh = y.bandwidth();
      const col = p.cant_miss && p.posterior_pct >= 25 ? COLORS.terracotta : idx === 0 ? COLORS.teal : COLORS.indigo;

      // Label
      g.append("text")
        .attr("x", -10)
        .attr("y", cy + bh * 0.44)
        .attr("text-anchor", "end")
        .attr("font-size", 11)
        .attr("font-weight", idx === 0 ? 700 : 500)
        .attr("fill", COLORS.ink)
        .text(p.name.length > 31 ? p.name.slice(0, 30) + "…" : p.name);

      if (p.cant_miss) {
        g.append("text")
          .attr("x", -10)
          .attr("y", cy + bh * 0.85)
          .attr("text-anchor", "end")
          .attr("font-family", "JetBrains Mono, monospace")
          .attr("font-size", 8.5)
          .attr("font-weight", 700)
          .attr("fill", COLORS.terracotta)
          .text("CAN'T-MISS DIFFERENTIAL");
      }

      // Track
      g.append("rect").attr("x", 0).attr("y", cy + 2).attr("width", innerW).attr("height", bh - 4).attr("rx", 4).attr("fill", "#E2DDD2");

      // Prior bar (ghost outline)
      g.append("rect").attr("x", 0).attr("y", cy + 2).attr("width", Math.max(2, x(p.prior_pct))).attr("height", bh - 4).attr("rx", 4).attr("fill", COLORS.slate).attr("fill-opacity", 0.18);

      // Posterior bar (bold live)
      g.append("rect").attr("x", 0).attr("y", cy + 6).attr("width", Math.max(3, x(p.posterior_pct))).attr("height", bh - 12).attr("rx", 3).attr("fill", col);

      // Prior vertical tick mark
      g.append("line").attr("x1", x(p.prior_pct)).attr("x2", x(p.prior_pct)).attr("y1", cy).attr("y2", cy + bh).attr("stroke", COLORS.ink).attr("stroke-width", 1.6);

      // Value & delta callout
      const sign = p.delta_pct > 0 ? "+" : "";
      g.append("text")
        .attr("x", innerW + 8)
        .attr("y", cy + bh * 0.48)
        .attr("font-family", "JetBrains Mono, monospace")
        .attr("font-size", 11.5)
        .attr("font-weight", 700)
        .attr("fill", col)
        .text(`${p.posterior_pct.toFixed(1)}%`);

      g.append("text")
        .attr("x", innerW + 8)
        .attr("y", cy + bh * 0.86)
        .attr("font-family", "JetBrains Mono, monospace")
        .attr("font-size", 9)
        .attr("fill", p.delta_pct > 0 ? COLORS.teal : COLORS.muted)
        .text(`(${sign}${p.delta_pct.toFixed(1)} vs prior)`);
    });

    g.append("g").attr("transform", `translate(0,${innerH})`).call(d3.axisBottom(x).ticks(5).tickFormat((d) => d + "%")).selectAll("text").attr("font-family", "JetBrains Mono, monospace").attr("font-size", 9);
  }

  /* -----------------------------------------------------------------------
   * 29. GROUNDED PRIMARY-CARE TRIAGE MIX & THROUGHPUT COMPARISON
   * ----------------------------------------------------------------------- */
  function renderPrimaryCareTriage(container, triageDist) {
    const host = d3.select(container);
    host.selectAll("*").remove();

    const width = 920;
    const height = 270;
    const margin = { top: 28, right: 24, bottom: 44, left: 265 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`);
    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    const y = d3.scaleBand().domain(triageDist.map((t) => t.bucket)).range([0, innerH]).padding(0.24);
    const xShare = d3.scaleLinear().domain([0, 32]).range([0, innerW * 0.46]);
    const xMin0 = innerW * 0.54;
    const xMin = d3.scaleLinear().domain([0, 25]).range([xMin0, innerW]);

    const tierCol = {
      routine_high_volume: COLORS.teal,
      intermediate_hybrid: COLORS.ochre,
      red_flag_escalation: COLORS.terracotta,
    };

    g.append("text").attr("x", xShare(15)).attr("y", -10).attr("text-anchor", "middle").attr("font-family", "JetBrains Mono, monospace").attr("font-size", 10).attr("font-weight", 700).attr("fill", COLORS.ink).text("SHARE OF PRIMARY-CARE VISITS (%)");
    g.append("text").attr("x", (xMin0 + innerW) / 2).attr("y", -10).attr("text-anchor", "middle").attr("font-family", "JetBrains Mono, monospace").attr("font-size", 10).attr("font-weight", 700).attr("fill", COLORS.ink).text("CLINICIAN MINUTES: SOLO GP (●) → HYBRID RN/MBBS+AI (●)");

    triageDist.forEach((t) => {
      const cy = y(t.bucket);
      const bh = y.bandwidth();
      const midY = cy + bh / 2;
      const col = tierCol[t.tier] || COLORS.teal;

      g.append("text")
        .attr("x", -10)
        .attr("y", midY + 4)
        .attr("text-anchor", "end")
        .attr("font-size", 11)
        .attr("font-weight", 600)
        .attr("fill", COLORS.ink)
        .text(t.bucket.length > 38 ? t.bucket.slice(0, 37) + "…" : t.bucket);

      // Left bar: Visit Share %
      g.append("rect")
        .attr("x", 0)
        .attr("y", cy + 2)
        .attr("width", xShare(t.share_pct))
        .attr("height", bh - 4)
        .attr("rx", 3)
        .attr("fill", col)
        .attr("opacity", 0.85)
        .style("cursor", "pointer")
        .on("mouseover", (ev) => showTip(ev, `<strong>${t.bucket} (${t.share_pct}% of visits)</strong><div class="tip-meta">${t.who_leads}</div>Solo GP: ${t.solo_gp_min} min → Hybrid: ${t.hybrid_rn_ai_min} min<br>${t.real_data_note}`))
        .on("mousemove", moveTip)
        .on("mouseout", hideTip);

      g.append("text").attr("x", xShare(t.share_pct) + 6).attr("y", midY + 4).attr("font-family", "JetBrains Mono, monospace").attr("font-size", 10.5).attr("font-weight", 700).attr("fill", col).text(`${t.share_pct}%`);

      // Right dumbbell: Solo GP min -> Hybrid RN+AI min
      g.append("line").attr("x1", xMin(t.hybrid_rn_ai_min)).attr("x2", xMin(t.solo_gp_min)).attr("y1", midY).attr("y2", midY).attr("stroke", COLORS.slate).attr("stroke-width", 2.2).attr("opacity", 0.5);
      g.append("circle").attr("cx", xMin(t.solo_gp_min)).attr("cy", midY).attr("r", 5.5).attr("fill", COLORS.muted).attr("stroke", "#FAF8F4").attr("stroke-width", 1.3);
      g.append("circle").attr("cx", xMin(t.hybrid_rn_ai_min)).attr("cy", midY).attr("r", 6.0).attr("fill", col).attr("stroke", "#FAF8F4").attr("stroke-width", 1.5);
      g.append("text").attr("x", xMin(t.solo_gp_min) + 8).attr("y", midY + 4).attr("font-family", "JetBrains Mono, monospace").attr("font-size", 9.5).attr("fill", COLORS.muted).text(`${t.solo_gp_min}m→${t.hybrid_rn_ai_min}m`);
    });

    g.append("g").attr("transform", `translate(0,${innerH})`).call(d3.axisBottom(xShare).ticks(4).tickFormat((d) => d + "%")).selectAll("text").attr("font-family", "JetBrains Mono, monospace").attr("font-size", 9.5);
    g.append("g").attr("transform", `translate(0,${innerH})`).call(d3.axisBottom(xMin).ticks(5).tickFormat((d) => d + "m")).selectAll("text").attr("font-family", "JetBrains Mono, monospace").attr("font-size", 9.5);
  }

  return {
    renderOrchestratorPack,
    renderBottleneckSankey,
    renderAffordabilityRidgeline,
    provPill,
    showTip,
    moveTip,
    hideTip,
    PROV_COLORS,
    renderPricingParallelCoords,
    renderPharmacyChains,
    renderPatentBeeswarm,
    renderSwarmDAG,
    renderTraditionalRadial,
    renderMarketGapVoronoi,
    renderDiseaseSpectrum,
    renderTreatmentEvolutionLadder,
    renderLifecycleMatrix,
    renderLifecycleFlowchart,
    renderBillionDollarAnatomy,
    renderFormFactorRadar,
    renderArchaeologyCurves,
    renderPriceFloorAnatomy,
    renderDiffusionTimeline,
    renderUltraRareElasticity,
    renderRdAccountingBars,
    renderAi90Test,
    renderTrialPowerCurve,
    renderTrialSubstepScatter,
    renderTrialGeoFrontier,
    renderAncestryAlleleHeatmap,
    renderGeneralizabilitySpectrum,
    renderLongitudinalEHR,
    renderBayesianDifferential,
    renderPrimaryCareTriage,
    fmtUSD,
  };
})();
