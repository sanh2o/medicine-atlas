/* Standalone Sub-Dashboard 01: Conception -> Manufacturing -> Phase 4 (/lifecycle)
 * Includes:
 *   - Flowing Serpentine Process Flowchart View (with loops, failure exits & N-of-1 bypass)
 *   - Granular 10x40 Sub-Task Matrix View (toggleable or side-by-side)
 *   - 17 Concrete Real-World Drugs (Common -> Rare -> AI/Antibiotic -> Long-Tail Amateur/N-of-1)
 *   - Billion-Dollar Myth Decomposer & 7-Axis Form Factor Radar
 *   - Comprehensive Scrollable Step-by-Step Field Guide (Stages S01-S10) at the bottom
 */
(function () {
  "use strict";

  const params = new URLSearchParams(window.location.search);

  const state = {
    data: null,
    modality: params.get("modality") || "peptide_glp1",
    example: params.get("example") || "semaglutide_case",
    viewMode: params.get("view") || "flowchart", // 'flowchart' | 'matrix' | 'both'
    lens: params.get("lens") || "robotics",
    drugFilter: "all",
    selectedStageId: params.get("stage") || "S09",
    selectedSubtaskId: params.get("task") || "T34",
    selectedFormFactorId: params.get("ff") || "oral_peptide_enhancer",
    compareFormFactorId: "oral_tablet",
  };

  function esc(str) {
    return String(str ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  function showError(msg) {
    const el = document.getElementById("global-alert");
    el.textContent = msg;
    el.hidden = !msg;
  }

  function syncURL() {
    const q = new URLSearchParams();
    q.set("modality", state.modality);
    if (state.example) q.set("example", state.example);
    q.set("view", state.viewMode);
    q.set("lens", state.lens);
    q.set("stage", state.selectedStageId);
    q.set("task", state.selectedSubtaskId);
    q.set("ff", state.selectedFormFactorId);
    window.history.replaceState(null, "", `${window.location.pathname}?${q.toString()}`);
  }

  async function fetchLifecycle(modId, exId) {
    const url = `/api/lifecycle?modality=${encodeURIComponent(modId)}${exId ? "&example=" + encodeURIComponent(exId) : ""}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  function matchesDrugFilter(item, filter) {
    if (filter === "all") return true;
    const t = item.tier.toLowerCase();
    if (filter === "common") return t.includes("common") || t.includes("baseline");
    if (filter === "rare") return t.includes("rare") || t.includes("moderate") || t.includes("oncology");
    if (filter === "longtail") return t.includes("long-tail") || t.includes("ai") || t.includes("antibiotic") || t.includes("n-of-1");
    return true;
  }

  function render() {
    const el = document.getElementById("view-lifecycle");
    const d = state.data;
    if (!d) return;

    const sum = d.summary;
    const selStage = d.stages.find((s) => s.id === state.selectedStageId) || d.stages[0];
    const selTask = d.subtasks.find((t) => t.id === state.selectedSubtaskId) || d.subtasks[0];
    const stageSubtasks = d.subtasks.filter((t) => t.stage === selStage.id);
    const selFF = d.form_factors.find((f) => f.id === state.selectedFormFactorId) || d.form_factors[0];
    const ex = d.example;
    const visibleExamples = d.examples.filter((item) => matchesDrugFilter(item, state.drugFilter));

    const statCases = document.getElementById("stat-cases");
    if (statCases) statCases.textContent = `${d.examples.length} Drugs`;

    const lensLegend = {
      robotics: `<span class="legend-item"><span class="swatch" style="background:#4B7957"></span>Automatable Today (≥70%)</span>
                 <span class="legend-item"><span class="swatch" style="background:#B58129"></span>Human-in-Loop Robotics (40–69%)</span>
                 <span class="legend-item"><span class="swatch" style="background:#C0553A"></span>Cannot Be Overcome by Robotics Today (&lt;40%)</span>`,
      secrets: `<span class="legend-item"><span class="swatch" style="background:#1A6B6D"></span>Open / Accessible to Mortals Today</span>
                <span class="legend-item"><span class="swatch" style="background:#445B7E"></span>Capital-Gated / Rentable via CROs (Not Secret)</span>
                <span class="legend-item"><span class="swatch" style="background:#C0553A"></span>True Company Secret / Proprietary Moat</span>`,
      genomics: `<span class="legend-item"><span class="swatch" style="background:#1A6B6D"></span>Genomics / CDx / Pharmacogenomics Core Touchpoint</span>
                 <span class="legend-item"><span class="swatch" style="background:#4B7957"></span>Phase 4 Continuous Telemetry &amp; RWE Feedback Loop</span>
                 <span class="legend-item"><span class="swatch" style="background:#C9C3B5"></span>Pure Chemistry / Physical Ops</span>`,
      cost_time: `<span class="legend-item"><span class="swatch" style="background:#1A6B6D"></span>Lower Direct Spend</span>
                  <span class="legend-item"><span class="swatch" style="background:#B58129"></span>Medium Direct Spend</span>
                  <span class="legend-item"><span class="swatch" style="background:#C0553A"></span>Major Capital / Timeline Sink</span>`,
    };

    el.innerHTML = `
      <div class="story-lead" id="top-anchor">
        <div>
          <div class="story-kicker">SUB-DASHBOARD 01 · FLOWING PROCESS FLOWCHART · 17 CONCRETE DRUGS · FULL FIELD GUIDE</div>
          <h2>From Genomic Conception to cGMP Factory &amp; Continuous Phase 4 Telemetry.</h2>
          <p>Follow the flowing serpentine process river from <strong>Stage S01</strong> through decision gates, failure drop-outs, rework loops, and <strong>Phase 4 continuous telemetry</strong> looping straight back into discovery — or switch to the 40-subtask matrix. Scroll down for a complete, plain-English step-by-step explanation of every stage.</p>
        </div>
        <div class="story-callout">
          <strong>Selected Case Study · ${esc(ex.tier)}</strong>
          <span style="font-family:var(--font-serif);font-size:17px;color:var(--teal)">${esc(ex.name)}</span>
          <div style="font-size:12.5px;margin-top:4px">${esc(ex.dev_cost_note)}</div>
        </div>
      </div>

      <!-- 1. Drug Modality Selector -->
      <div class="controls-panel">
        <div class="ctrl-group">
          <label>1. Pick Drug Modality / Class</label>
          <select id="sel-lc-modality">
            ${d.modalities.map((m) => `<option value="${m.id}" ${m.id === d.modality.id ? "selected" : ""}>${esc(m.name)} (${esc(m.mw_typical)})</option>`).join("")}
          </select>
        </div>
        <div class="ctrl-group" style="flex:2 1 340px">
          <label>Modality Reality Summary</label>
          <div style="font-size:12.5px;color:var(--ink-secondary)">${esc(d.modality.summary)}</div>
        </div>
        <div style="display:flex;gap:8px;align-items:center">
          <a href="#field-guide-root" class="btn secondary small" style="text-decoration:none">↓ Scroll to 10-Stage Guide</a>
        </div>
      </div>

      <!-- 2. Concrete Real-World Drug Case Studies (17 Drugs with Quick Filter) -->
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:8px">
        <div style="font-family:var(--font-mono);font-size:11px;color:var(--ink-muted);text-transform:uppercase;letter-spacing:0.05em">2. Pick Any of ${d.examples.length} Real-World Drugs (Common → Rare → AI/Antibiotic → Long-Tail Amateur/N-of-1):</div>
        <div class="lens-bar" style="margin-bottom:0">
          <button class="lens-btn ${state.drugFilter === "all" ? "active" : ""}" data-dfilter="all">All (${d.examples.length})</button>
          <button class="lens-btn ${state.drugFilter === "common" ? "active" : ""}" data-dfilter="common">Common &amp; Curative</button>
          <button class="lens-btn ${state.drugFilter === "rare" ? "active" : ""}" data-dfilter="rare">Rare &amp; Precision</button>
          <button class="lens-btn ${state.drugFilter === "longtail" ? "active" : ""}" data-dfilter="longtail">AI / Antibiotic / N-of-1</button>
        </div>
      </div>
      <div class="case-strip">
        ${visibleExamples
          .map(
            (item) => `
          <button class="case-chip ${item.id === ex.id ? "selected" : ""}" data-ex="${item.id}" data-mod="${item.modality}" data-ff="${item.form_factor}">
            <span class="pill ${item.tier.includes("Long-Tail") || item.tier.includes("AI") ? "pill-sage" : item.tier.includes("Frontier") || item.tier.includes("Antibiotic") ? "pill-terracotta" : "pill-indigo"}">${esc(item.tier)}</span>
            <div class="case-chip-title">${esc(item.name.split("(")[0].trim())}</div>
            <div class="case-chip-sub">${esc(item.modality.replaceAll("_", " "))} · ${esc(item.form_factor.replaceAll("_", " "))}</div>
          </button>`
          )
          .join("")}
      </div>

      <!-- Case Study Spotlight Strip -->
      <div class="card" style="padding:14px 18px">
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px;font-size:12.5px">
          <div><strong style="color:var(--teal);display:block;font-family:var(--font-mono);font-size:10.5px">GENOMICS ROLE</strong>${esc(ex.genomics_note)}</div>
          <div><strong style="color:var(--terracotta);display:block;font-family:var(--font-mono);font-size:10.5px">TRADE SECRETS vs MORTAL ACCESS</strong>${esc(ex.trade_secret_note)}</div>
          <div><strong style="color:var(--ochre);display:block;font-family:var(--font-mono);font-size:10.5px">ROBOTICS &amp; MFG REALITY</strong>${esc(ex.robotics_highlight)}</div>
          <div><strong style="color:var(--sage);display:block;font-family:var(--font-mono);font-size:10.5px">PHASE 4 CONTINUOUS DATA</strong>${esc(ex.phase4_highlight)}</div>
        </div>
      </div>

      <!-- KPI Strip -->
      <div class="kpi-strip">
        <div class="kpi-box accent-teal">
          <div class="kpi-label">Direct Out-of-Pocket R&amp;D</div>
          <div class="kpi-value">${sum.direct_oop_m >= 1000 ? "$" + (sum.direct_oop_m / 1000).toFixed(2) + "B" : "$" + sum.direct_oop_m + "M"}</div>
          <div class="kpi-note">Only ${sum.direct_share_pct}% of ${sum.total_headline_m >= 1000 ? "$" + (sum.total_headline_m / 1000).toFixed(2) + "B" : "$" + sum.total_headline_m + "M"} headline!</div>
        </div>
        <div class="kpi-box accent-sage">
          <div class="kpi-label">Robotics-Ready Sub-Tasks</div>
          <div class="kpi-value">${sum.automatable_today} / 40</div>
          <div class="kpi-note">${sum.human_in_loop} human-in-loop · ${sum.cannot_automate_today} robotics walls today</div>
        </div>
        <div class="kpi-box accent-terracotta">
          <div class="kpi-label">True Company Secrets</div>
          <div class="kpi-value">${sum.trade_secret_count} / 40</div>
          <div class="kpi-note">${sum.open_mortal_count} open to mortals · ${sum.capital_gated_count} rentable via CROs</div>
        </div>
        <div class="kpi-box accent-indigo">
          <div class="kpi-label">Phase 4 Continuous Era</div>
          <div class="kpi-value">Stage S10</div>
          <div class="kpi-note">Loops real-world data straight back to Stage S01</div>
        </div>
      </div>

      <!-- MAIN VISUALIZATION CARD: Flowing Flowchart + 10x4 Matrix Switcher -->
      <div class="card">
        <div class="card-head">
          <div>
            <h3>${state.viewMode === "matrix" ? "40-Sub-Task Granular Lifecycle Matrix" : state.viewMode === "both" ? "Flowing Process Flowchart + 40-Sub-Task Matrix" : "Flowing Conception → Manufacturing → Phase 4 Process Flowchart"}</h3>
            <p class="card-sub">Follow the animated serpentine river, decision gates, failure drop-outs, FDA CRL rework loops &amp; Phase 4 feedback arc. Click any stage or sub-task to inspect or jump to its deep guide below.</p>
          </div>
          <div class="lens-bar" style="margin-bottom:0">
            <button class="lens-btn ${state.viewMode === "flowchart" ? "active" : ""}" data-vmode="flowchart">Flowing Flowchart</button>
            <button class="lens-btn ${state.viewMode === "matrix" ? "active" : ""}" data-vmode="matrix">10×4 Matrix</button>
            <button class="lens-btn ${state.viewMode === "both" ? "active" : ""}" data-vmode="both">Both Stacked</button>
          </div>
        </div>

        <div class="lens-bar">
          <button class="lens-btn ${state.lens === "robotics" ? "active" : ""}" data-lens="robotics">1. Robotics Bottlenecks (RobotAtlas)</button>
          <button class="lens-btn ${state.lens === "secrets" ? "active" : ""}" data-lens="secrets">2. Company Secrets vs Mortal Access</button>
          <button class="lens-btn ${state.lens === "genomics" ? "active" : ""}" data-lens="genomics">3. Genomics &amp; Phase 4 Telemetry</button>
          <button class="lens-btn ${state.lens === "cost_time" ? "active" : ""}" data-lens="cost_time">4. Modality Cost &amp; Time Weight</button>
        </div>
        <div class="legend-row">${lensLegend[state.lens]}</div>

        ${state.viewMode === "flowchart" || state.viewMode === "both" ? `<div id="viz-lifecycle-flowchart" class="viz-box" style="min-height:480px"></div>` : ""}

        ${
          state.viewMode === "flowchart"
            ? `
          <div style="margin-top:12px;padding-top:12px;border-top:1px dashed var(--border-strong)">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px">
              <div class="mono" style="font-size:11.5px;color:var(--teal);font-weight:600">ATOMIC SUB-TASKS INSIDE ${esc(selStage.id)}: ${esc(selStage.name.toUpperCase())}</div>
              <a href="#guide-${esc(selStage.id)}" class="btn secondary small" style="text-decoration:none">↓ Read Full ${esc(selStage.id)} Explanation Below</a>
            </div>
            <div class="case-strip" style="margin-bottom:0">
              ${stageSubtasks
                .map(
                  (t) => `
                <button class="case-chip ${t.id === selTask.id ? "selected" : ""}" data-pick-task="${t.id}">
                  <div style="display:flex;justify-content:space-between;gap:6px">
                    <span class="mono" style="font-size:10.5px;color:var(--teal);font-weight:600">${esc(t.id)} · Rob ${t.adj_robotics}%</span>
                    ${t.access_regime === "trade_secret" ? '<span class="pill pill-terracotta">SECRET</span>' : t.access_regime === "open_mortal" ? '<span class="pill pill-teal">OPEN</span>' : '<span class="pill pill-indigo">CRO</span>'}
                  </div>
                  <div class="case-chip-title">${esc(t.name)}</div>
                  <div class="case-chip-sub">$${t.adj_cost_m}M · ${t.adj_months} mo · ${esc(t.liability_tier)}</div>
                </button>`
                )
                .join("")}
            </div>
          </div>`
            : ""
        }

        ${state.viewMode === "matrix" || state.viewMode === "both" ? `<div id="viz-lifecycle-matrix" class="viz-box" style="margin-top:${state.viewMode === "both" ? "18px" : "0"}"></div>` : ""}

        <!-- Atomic Sub-Task Deep Inspector -->
        <div class="inspector-box" style="margin-top:16px">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:10px;margin-bottom:8px">
            <div>
              <span class="pill pill-indigo">${esc(selTask.stage)} · ${esc(selTask.id)}</span>
              <span class="pill ${selTask.robotics_tier === "automatable_today" ? "pill-sage" : selTask.robotics_tier === "human_in_loop" ? "pill-ochre" : "pill-terracotta"}">Robotics ${selTask.adj_robotics}% (${esc(selTask.robotics_tier.replaceAll("_", " "))})</span>
              <span class="pill ${selTask.access_regime === "trade_secret" ? "pill-terracotta" : selTask.access_regime === "open_mortal" ? "pill-teal" : "pill-indigo"}">${esc(selTask.access_regime.replaceAll("_", " ").toUpperCase())}</span>
              <span class="pill pill-ochre">Liability: ${esc(selTask.liability_tier)}</span>
            </div>
            <div class="mono" style="font-size:12px;color:var(--teal);font-weight:600">Modality Est: ${selTask.adj_months} mo · $${selTask.adj_cost_m}M</div>
          </div>
          <h4>${esc(selTask.name)}</h4>
          <p style="margin:0 0 10px;font-size:13.5px;color:var(--ink-secondary)">${esc(selTask.description)}</p>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;font-size:12.5px">
            <div style="background:var(--bg-surface);padding:10px 12px;border-radius:6px;border:1px solid var(--border-hairline)">
              <strong style="color:var(--ink-primary)">RobotAtlas Physics Primitive &amp; 1-in-1,000 Risk</strong>
              <div class="mono" style="font-size:11px;color:var(--teal);margin:3px 0">${esc(selTask.robot_primitive)}</div>
              <div style="color:var(--ink-secondary)">${esc(selTask.one_in_1000_risk)}</div>
            </div>
            <div style="background:var(--bg-surface);padding:10px 12px;border-radius:6px;border:1px solid var(--border-hairline)">
              <strong style="color:var(--terracotta)">Company Secret vs Mortal Access</strong>
              <div style="color:var(--ink-secondary);margin-top:4px">${esc(selTask.trade_secret_example)}</div>
            </div>
            <div style="background:var(--bg-surface);padding:10px 12px;border-radius:6px;border:1px solid var(--border-hairline)">
              <strong style="color:var(--indigo)">Genomics Role &amp; What Outsiders Miss</strong>
              <div class="mono" style="font-size:11px;color:var(--indigo);margin:3px 0">${esc(selTask.genomics_role)}</div>
              <div style="color:var(--ink-secondary)">${esc(selTask.overlooked_aspect)}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Billion-Dollar Myth Decomposer + 7-Axis Form Factor Radar -->
      <div class="grid-2">
        <div class="card">
          <div class="card-head">
            <div>
              <h3>Does a Drug Really Cost $2 Billion? (Myth vs Reality)</h3>
              <p class="card-sub">Only ~15–28% of the headline $2B figure is direct out-of-pocket R&amp;D for the winning drug. The rest is 9-in-10 failed trials + Wall Street 10.5% WACC time-value — and N-of-1 / repurposed cures cost ~$2M–$5M! Click any bar to switch modality.</p>
            </div>
            <span class="viz-tag">D3 Cost Anatomy</span>
          </div>
          <div class="legend-row">
            <span class="legend-item"><span class="swatch" style="background:#1A6B6D"></span>Direct Out-of-Pocket R&amp;D</span>
            <span class="legend-item"><span class="swatch" style="background:#B58129"></span>Failed Sister Trials (Attrition)</span>
            <span class="legend-item"><span class="swatch" style="background:#C0553A"></span>Wall Street 10.5% WACC Time-Value</span>
          </div>
          <div id="viz-billion-anatomy" class="viz-box" style="min-height:285px"></div>
        </div>

        <div class="card">
          <div class="card-head">
            <div>
              <h3>How Form Factor Is Decided (Physics, Biology &amp; Patents)</h3>
              <p class="card-sub">Compare any delivery form factor against a benchmark across 7 engineering, LMIC-readiness &amp; evergreening axes.</p>
            </div>
            <span class="viz-tag">D3 7-Axis Radial Radar</span>
          </div>
          <div class="form-row" style="margin-bottom:10px">
            <select id="sel-ff-primary">
              ${d.form_factors.map((f) => `<option value="${f.id}" ${f.id === selFF.id ? "selected" : ""}>Primary: ${esc(f.name)}</option>`).join("")}
            </select>
            <select id="sel-ff-compare">
              ${d.form_factors.map((f) => `<option value="${f.id}" ${f.id === state.compareFormFactorId ? "selected" : ""}>Benchmark: ${esc(f.name)}</option>`).join("")}
            </select>
          </div>
          <div id="viz-ff-radar" class="viz-box" style="min-height:310px"></div>
          <div class="inspector-box" style="margin-top:8px;padding:12px 14px;font-size:12.5px">
            <div class="mono" style="font-size:11px;color:var(--teal);margin-bottom:4px">MW: ${esc(selFF.mw_rule)} · GI: ${esc(selFF.gi_survival)} · Cold Chain: ${esc(selFF.cold_chain)}</div>
            <div><strong>Why chosen:</strong> ${esc(selFF.why_chosen)}</div>
            <div style="color:var(--ink-muted);margin-top:4px"><strong>Examples:</strong> ${esc(selFF.examples)}</div>
          </div>
        </div>
      </div>

      <!-- SCROLLABLE DEEP STEP-BY-STEP FIELD GUIDE (STAGES S01 -> S10) -->
      <section class="guide-section" id="field-guide-root">
        <div class="story-lead" style="border-bottom:none;margin-bottom:14px;padding-bottom:6px">
          <div>
            <div class="story-kicker">COMPLETE STEP-BY-STEP FIELD GUIDE · SCROLL THROUGH EVERY STAGE (S01 → S10)</div>
            <h2>Detailed Anatomy of Each Step for ${esc(d.modality.name)}</h2>
            <p>Read straight down from Stage S01 to Phase 4 — every duration, dollar estimate, robotics readiness score, and trade-secret flag below is live-calibrated to your selected drug modality (<strong>${esc(d.modality.name)}</strong>).</p>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;justify-content:flex-end">
            ${d.stages.map((s) => `<a href="#guide-${s.id}" class="pill ${s.id === selStage.id ? "pill-teal" : "pill-indigo"}" style="text-decoration:none">${s.id}</a>`).join("")}
          </div>
        </div>

        ${d.stages
          .map((s) => {
            const subs = d.subtasks.filter((t) => t.stage === s.id);
            return `
            <article class="guide-stage-card ${s.id === selStage.id ? "active-guide" : ""}" id="guide-${esc(s.id)}">
              <div class="guide-stage-head">
                <div>
                  <span class="pill pill-indigo">${esc(s.id)} · STAGE ${s.num} OF 10 · ${esc(s.phase_group.toUpperCase())}</span>
                  <span class="pill pill-teal">Gate: ${esc(s.gate_label)}</span>
                  ${s.secret_count > 0 ? `<span class="pill pill-terracotta">${s.secret_count} Company Secret${s.secret_count > 1 ? "s" : ""}</span>` : `<span class="pill pill-sage">Open / CRO Transparent</span>`}
                  <h3>${esc(s.name)}</h3>
                </div>
                <div style="text-align:right">
                  <div class="mono" style="font-size:13px;font-weight:600;color:var(--teal)">$${s.total_cost_m}M · ~${s.total_months} mo</div>
                  <div class="mono" style="font-size:11px;color:var(--ink-muted)">Avg Robotics Readiness: ${s.avg_robotics}%</div>
                  <a href="#top-anchor" style="font-size:11px;color:var(--ink-muted);text-decoration:none">↑ Back to Flowchart</a>
                </div>
              </div>

              <div class="guide-prose-grid">
                <div>
                  <div class="mono" style="font-size:10.5px;color:var(--teal);font-weight:600;margin-bottom:4px">WHAT ACTUALLY HAPPENS ON THE GROUND</div>
                  <p style="margin:0;font-size:14px;color:var(--ink-primary)">${esc(s.guide_narrative)}</p>
                </div>
                <div style="display:flex;flex-direction:column;gap:10px">
                  <div style="background:var(--terracotta-soft);border-left:3px solid var(--terracotta);padding:10px 12px;border-radius:4px;font-size:12.5px;color:#6E2614">
                    <strong>Why It Fails or Balloons Costs:</strong> ${esc(s.guide_why_hard)}
                  </div>
                  <div style="background:var(--bg-surface-alt);border-left:3px solid var(--indigo);padding:10px 12px;border-radius:4px;font-size:12.5px;color:var(--ink-secondary)">
                    <strong>Robotics Reality Today:</strong> ${esc(s.guide_robotics_summary)}
                  </div>
                </div>
              </div>

              <div class="guide-subtasks-grid">
                ${subs
                  .map(
                    (t) => `
                  <div class="guide-subtask-item ${t.access_regime === "trade_secret" ? "is-secret" : t.access_regime === "open_mortal" ? "is-open" : "is-cap"}">
                    <div style="display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap;margin-bottom:5px">
                      <strong>${esc(t.id)} · ${esc(t.name)}</strong>
                      <span class="mono" style="font-size:10.5px;color:var(--teal)">Rob ${t.adj_robotics}% · $${t.adj_cost_m}M · ${t.adj_months}m</span>
                    </div>
                    <p style="margin:0 0 6px;color:var(--ink-secondary)">${esc(t.description)}</p>
                    <div style="font-size:11.5px;margin-bottom:4px"><strong style="color:var(--indigo)">Genomics / Data:</strong> ${esc(t.genomics_role)}</div>
                    <div style="font-size:11.5px;margin-bottom:4px"><strong style="color:var(--terracotta)">Secret vs Mortal Access:</strong> ${esc(t.trade_secret_example)}</div>
                    <div style="font-size:11.5px;color:var(--ink-muted)"><strong>What Outsiders Miss:</strong> ${esc(t.overlooked_aspect)}</div>
                  </div>`
                  )
                  .join("")}
              </div>
            </article>`;
          })
          .join("")}
      </section>
    `;

    if (state.viewMode === "flowchart" || state.viewMode === "both") {
      AtlasCharts.renderLifecycleFlowchart("#viz-lifecycle-flowchart", d, state.lens, selStage.id, (clickedStage) => {
        state.selectedStageId = clickedStage.id;
        const firstTask = d.subtasks.find((t) => t.stage === clickedStage.id);
        if (firstTask) state.selectedSubtaskId = firstTask.id;
        syncURL();
        render();
      });
    }

    if (state.viewMode === "matrix" || state.viewMode === "both") {
      AtlasCharts.renderLifecycleMatrix("#viz-lifecycle-matrix", d, state.lens, selTask.id, (clickedTask) => {
        state.selectedSubtaskId = clickedTask.id;
        state.selectedStageId = clickedTask.stage;
        syncURL();
        render();
      });
    }

    AtlasCharts.renderBillionDollarAnatomy("#viz-billion-anatomy", d.modalities, d.modality.id, async (modId) => {
      await reload(modId, null);
    });

    AtlasCharts.renderFormFactorRadar("#viz-ff-radar", d.form_factors, selFF.id, state.compareFormFactorId);

    document.getElementById("sel-lc-modality").addEventListener("change", (e) => reload(e.target.value, null));
    el.querySelectorAll(".case-chip[data-ex]").forEach((btn) => {
      btn.addEventListener("click", () => reload(btn.dataset.mod, btn.dataset.ex));
    });
    el.querySelectorAll(".case-chip[data-pick-task]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedSubtaskId = btn.dataset.pickTask;
        syncURL();
        render();
      });
    });
    el.querySelectorAll(".lens-btn[data-lens]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.lens = btn.dataset.lens;
        syncURL();
        render();
      });
    });
    el.querySelectorAll(".lens-btn[data-vmode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.viewMode = btn.dataset.vmode;
        syncURL();
        render();
      });
    });
    el.querySelectorAll(".lens-btn[data-dfilter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.drugFilter = btn.dataset.dfilter;
        render();
      });
    });
    document.getElementById("sel-ff-primary").addEventListener("change", (e) => {
      state.selectedFormFactorId = e.target.value;
      syncURL();
      render();
    });
    document.getElementById("sel-ff-compare").addEventListener("change", (e) => {
      state.compareFormFactorId = e.target.value;
      render();
    });

    document.getElementById("footer-status").textContent = `Loaded ${d.modality.name} · ${d.examples.length} drugs · ${d.subtasks.length} sub-tasks`;
  }

  async function reload(modId, exId) {
    try {
      state.data = await fetchLifecycle(modId, exId);
      state.modality = state.data.modality.id;
      state.example = state.data.example.id;
      state.selectedFormFactorId = state.data.example.form_factor || state.data.modality.default_form_factor;
      syncURL();
      render();
    } catch (err) {
      showError("Failed to load lifecycle API: " + err.message);
    }
  }

  window.addEventListener("DOMContentLoaded", async () => {
    try {
      state.data = await fetchLifecycle(state.modality, state.example);
      if (!params.get("ff")) {
        state.selectedFormFactorId = state.data.example.form_factor || state.data.modality.default_form_factor;
      }
      render();
    } catch (err) {
      showError("Failed to initialize Sub-Dashboard 01: " + err.message);
    }
  });
})();
