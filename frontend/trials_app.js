/* Standalone Sub-Dashboard 04: Clinical Trials, Power/N, AI Interpolation & AlphaGenome (/trials) */
(function () {
  "use strict";

  const params = new URLSearchParams(window.location.search);

  const state = {
    data: null,
    d: Number(params.get("d") || 0.35),
    alpha: Number(params.get("alpha") || 0.05),
    power: Number(params.get("power") || 0.85),
    dropout: Number(params.get("dropout") || 15),
    alphagenome: Number(params.get("alphagenome") || 0.5),
    r2: Number(params.get("r2") || 0.35),
    borrow: Number(params.get("borrow") || 20),
    rare: params.get("rare") === "1",
    selectedStepId: params.get("step") || "CT11",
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
    q.set("d", String(state.d));
    q.set("alphagenome", String(state.alphagenome));
    q.set("r2", String(state.r2));
    q.set("borrow", String(state.borrow));
    q.set("rare", state.rare ? "1" : "0");
    q.set("step", state.selectedStepId);
    window.history.replaceState(null, "", `${window.location.pathname}?${q.toString()}`);
  }

  async function load() {
    const url = `/api/trials?d=${state.d}&alpha=${state.alpha}&power=${state.power}&dropout=${state.dropout}&alphagenome=${state.alphagenome}&r2=${state.r2}&borrow=${state.borrow}&rare=${state.rare ? 1 : 0}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    state.data = await res.json();
    syncURL();
    render();
  }

  function render() {
    const el = document.getElementById("view-trials");
    const data = state.data;
    if (!data) return;

    const sum = data.summary;
    const p3 = data.phases[2];
    const selStep = data.substeps.find((s) => s.id === state.selectedStepId) || data.substeps[0];

    el.innerHTML = `
      <div class="story-lead">
        <div>
          <div class="story-kicker">SUB-DASHBOARD 04 · DATA SCIENTIST'S CLINICAL TRIAL &amp; ALPHAGENOME AUDIT</div>
          <h2>Experimental design IS largely commoditisable math — but human variance &amp; the Rule of Three are not.</h2>
          <p>Classical two-arm frequentist powering (<code>N ∝ (Z_α + Z_β)² / d²</code>), block randomization, and 1950s 3+3 escalation are indeed overrated priesthood that modern software &amp; Bayesian adaptive designs can commoditise. Where clinical trials stay genuinely brutal is <strong>biological noise, recruitment trust, distribution shift, and the mathematical Rule of Three (3/N)</strong> for catching 1-in-1,000 fatal side-effects.</p>
        </div>
        <div class="story-callout">
          <strong>Live Powering Result (Phase III)</strong>
          Classical N: <strong class="mono">${p3.n_baseline.toLocaleString()}</strong> → AI + AlphaGenome N: <strong class="mono" style="color:var(--teal)">${p3.n_ai.toLocaleString()}</strong> (-${sum.p3_n_reduction_pct}%).<br>
          ${sum.safety_floor_binding ? `<span style="color:var(--terracotta);font-weight:600">⚠ SAFETY FLOOR BINDING:</span> Efficacy math only needed ${p3.n_ai_efficacy_only}, but ICH E1 / Rule-of-3 locks N ≥ ${p3.safety_floor_n}!` : `Rule-of-3 max unseen adverse event risk: <b>${sum.rule3_risk_ai_pct}%</b>.`}
        </div>
      </div>

      <!-- INTERACTIVE MINIMUM VIABLE COHORT (N) & AI INTERPOLATION SIMULATOR -->
      <div class="controls-panel">
        <div class="ctrl-group">
          <label>Baseline Effect Size (Cohen's d) <span class="mono" id="lbl-d">${state.d.toFixed(2)}</span></label>
          <input type="range" id="rng-d" min="0.15" max="1.00" step="0.05" value="${state.d}">
        </div>
        <div class="ctrl-group">
          <label>AlphaGenome Patient Enrichment <span class="mono" id="lbl-ag">${Math.round(state.alphagenome * 100)}% (d → ${data.inputs.effective_d_after_alphagenome})</span></label>
          <input type="range" id="rng-ag" min="0" max="100" step="5" value="${Math.round(state.alphagenome * 100)}">
        </div>
        <div class="ctrl-group">
          <label>AI Digital Twin / PROCOVA R² <span class="mono" id="lbl-r2">${state.r2.toFixed(2)} (var ×${(1 - state.r2).toFixed(2)})</span></label>
          <input type="range" id="rng-r2" min="0" max="75" step="5" value="${Math.round(state.r2 * 100)}">
        </div>
        <div class="ctrl-group">
          <label>Bayesian Control Borrowing <span class="mono" id="lbl-br">${state.borrow}%</span></label>
          <input type="range" id="rng-br" min="0" max="50" step="5" value="${state.borrow}">
        </div>
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
          <label style="font-size:12.5px;font-weight:600;display:flex;gap:6px;align-items:center;cursor:pointer">
            <input type="checkbox" id="chk-rare" ${state.rare ? "checked" : ""}> Lethal Ultra-Rare Waiver (Lowers safety floor 300 → 30)
          </label>
        </div>
      </div>

      <!-- KPI STRIP -->
      <div class="kpi-strip">
        <div class="kpi-box accent-terracotta">
          <div class="kpi-label">Classical Total Cohort (Ph I–III)</div>
          <div class="kpi-value">${sum.total_n_baseline.toLocaleString()}</div>
          <div class="kpi-note">Est. direct clinical ops: $${sum.est_direct_ops_cost_base_m}M</div>
        </div>
        <div class="kpi-box accent-teal">
          <div class="kpi-label">AI + AlphaGenome Total Cohort</div>
          <div class="kpi-value">${sum.total_n_ai.toLocaleString()}</div>
          <div class="kpi-note">Est. direct ops: $${sum.est_direct_ops_cost_ai_m}M (Phase III -${sum.p3_n_reduction_pct}%)</div>
        </div>
        <div class="kpi-box accent-ochre">
          <div class="kpi-label">Rule of Three (Max Unseen SAE Risk)</div>
          <div class="kpi-value">${sum.rule3_risk_ai_pct}%</div>
          <div class="kpi-note">At N_treated=${Math.floor(p3.n_ai / 2)}, 0 SAEs only proves risk &lt; 3/N!</div>
        </div>
        <div class="kpi-box accent-indigo">
          <div class="kpi-label">Effective Effect Size (d_eff)</div>
          <div class="kpi-value">${data.inputs.effective_d_after_alphagenome}</div>
          <div class="kpi-note">vs baseline d=${state.d.toFixed(2)} (recall N ∝ 1/d²!)</div>
        </div>
      </div>

      <!-- PHASE-BY-PHASE MINIMUM VIABLE COHORT TABLE -->
      <div class="card">
        <div class="card-head">
          <div>
            <h3>Minimum Viable Cohort (N) by Phase &amp; How It Is Mathematically Decided</h3>
            <p class="card-sub">Comparing Classical Frequentist powering against AI Digital Twins (FDA PROCOVA) + AlphaGenome enrichment + Bayesian dynamic borrowing.</p>
          </div>
          <span class="viz-tag">Exact Powering Table</span>
        </div>
        <div class="data-table-wrap">
          <table class="atlas-table">
            <thead><tr><th>Clinical Phase</th><th>Design Method</th><th>Classical Min N</th><th>AI + Genomics Min N</th><th>Rule-of-3 Safety Bound</th><th>What Actually Decides N</th></tr></thead>
            <tbody>
              ${data.phases
                .map(
                  (p) => `
                <tr>
                  <td><strong>${esc(p.phase)}</strong></td>
                  <td style="font-size:12px">${esc(p.method)}</td>
                  <td class="mono">${p.n_baseline.toLocaleString()}</td>
                  <td class="mono" style="color:var(--teal);font-weight:700">${p.n_ai.toLocaleString()}${p.safety_floor_binding ? ' <span class="pill pill-ochre">FLOOR</span>' : ""}</td>
                  <td class="mono">&lt; ${p.rule_of_3_max_unseen_risk_pct}%</td>
                  <td style="font-size:12.5px;color:var(--ink-secondary)">${esc(p.deciding_rule)}</td>
                </tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </div>

      <!-- PAIRED D3 CHARTS: POWER CURVE + DATA SCIENTIST 16-STEP CRITIQUE QUADRANT -->
      <div class="grid-2">
        <div class="card">
          <div class="card-head">
            <div>
              <h3>Phase III Minimum Cohort (N) vs Effect Size (d) &amp; Safety Floor</h3>
              <p class="card-sub">Terracotta = Classical N. Bold Teal = AI + AlphaGenome N (clamped at ICH E1 safety floor). Dashed Teal = Efficacy-only interpolation before hitting the safety wall!</p>
            </div>
            <span class="viz-tag">D3 Log-Power Curve</span>
          </div>
          <div id="viz-power-curve" class="viz-box" style="min-height:335px"></div>
        </div>

        <div class="card">
          <div class="card-head">
            <div>
              <h3>16 Trial Sub-Steps: Overrated Math vs Genuinely Hard Biology</h3>
              <p class="card-sub">Right = Commoditisable software/math today. Top-Left = Genuinely hard human biology, recruitment trust &amp; rare-event ethics. Click any step to inspect.</p>
            </div>
            <span class="viz-tag">D3 DS Audit Quadrant</span>
          </div>
          <div id="viz-trial-scatter" class="viz-box" style="min-height:355px"></div>
        </div>
      </div>

      <!-- SELECTED SUB-STEP INSPECTOR + ALL 16 GRANULAR SUB-STEPS -->
      <div class="card">
        <div class="card-head">
          <div>
            <h3>Selected Trial Sub-Step Audit — ${esc(selStep.id)}: ${esc(selStep.name)}</h3>
            <p class="card-sub">Stage: ${esc(selStep.stage)} · Commoditisable Today: <strong>${selStep.commoditisable_pct}%</strong> · Real-World Trickiness: <strong>${selStep.trickiness}/100</strong></p>
          </div>
          <span class="pill ${selStep.difficulty_class === "commoditisable_math" ? "pill-teal" : selStep.difficulty_class === "bureaucratic_friction" ? "pill-ochre" : "pill-terracotta"}">${esc(selStep.difficulty_class.replaceAll("_", " ").toUpperCase())}</span>
        </div>
        <div class="inspector-box" style="margin-bottom:14px">
          <p style="margin:0 0 8px;font-size:14px"><strong>Data Scientist Verdict:</strong> ${esc(selStep.ds_verdict)}</p>
          <p style="margin:0 0 8px;font-size:13px;color:var(--ink-secondary)"><strong>What Physically Happens:</strong> ${esc(selStep.what_happens)}</p>
          <div class="mono" style="font-size:11.5px;color:var(--indigo)"><strong>AlphaGenome Fit Here:</strong> ${esc(selStep.alphagenome_role)}</div>
        </div>

        <div class="guide-subtasks-grid">
          ${data.substeps
            .map(
              (s) => `
            <div class="guide-subtask-item ${s.difficulty_class === "commoditisable_math" ? "is-open" : s.difficulty_class === "bureaucratic_friction" ? "is-cap" : "is-secret"}" data-pick-step="${s.id}" style="cursor:pointer;${s.id === selStep.id ? "outline:2px solid var(--teal)" : ""}">
              <div style="display:flex;justify-content:space-between;gap:6px;margin-bottom:4px">
                <strong>${esc(s.id)} · ${esc(s.name)}</strong>
                <span class="mono" style="font-size:10.5px;color:var(--teal)">Comm ${s.commoditisable_pct}% · Hard ${s.trickiness}</span>
              </div>
              <div style="font-size:12px;color:var(--ink-secondary)">${esc(s.ds_verdict)}</div>
            </div>`
            )
            .join("")}
        </div>
      </div>

      <!-- WHERE ALPHAGENOME (1 Mb / 11 MODALITIES) ACTUALLY FITS IN THE PIPELINE -->
      <div class="card">
        <div class="card-head">
          <div>
            <h3>Where Does Google DeepMind's AlphaGenome Fit in This Pipeline? (Zero-Hype Audit)</h3>
            <p class="card-sub">AlphaGenome ingests <strong>1 Megabase (1,000,000 bp)</strong> of DNA at single-base resolution to predict <strong>11 regulatory modalities</strong> (RNA-seq/CAGE/PRO-cap, splice junctions/usage, DNase/ATAC chromatin, ChIP-Histone/TF, 3D Hi-C contacts) + precomputed AVI variant impact scores. Here is exactly where it creates massive leverage — and where it hits a physiology wall.</p>
          </div>
          <span class="viz-tag">AlphaGenome Pipeline Map</span>
        </div>
        <div class="guide-subtasks-grid">
          ${data.alphagenome_fit
            .map(
              (ag) => `
            <div class="guide-subtask-item ${ag.fit_score >= 70 ? "is-open" : "is-secret"}">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px">
                <strong>${esc(ag.stage)}</strong>
                <span class="pill ${ag.fit_score >= 70 ? "pill-teal" : "pill-terracotta"}">${ag.fit_score}/100 · ${esc(ag.verdict)}</span>
              </div>
              <p style="margin:0 0 6px;color:var(--ink-secondary)">${esc(ag.mechanism)}</p>
              <div style="font-size:11.5px;color:var(--indigo)"><strong>Concrete Pipeline Example:</strong> ${esc(ag.concrete_example)}</div>
            </div>`
            )
            .join("")}
        </div>
      </div>
    `;

    AtlasCharts.renderTrialPowerCurve("#viz-power-curve", data);
    AtlasCharts.renderTrialSubstepScatter("#viz-trial-scatter", data.substeps, selStep.id, (clicked) => {
      state.selectedStepId = clicked.id;
      syncURL();
      render();
    });

    const bind = (id, lblId, transform, fmt, key) => {
      const inp = document.getElementById(id);
      inp.addEventListener("input", (e) => {
        document.getElementById(lblId).textContent = fmt(transform(Number(e.target.value)));
      });
      inp.addEventListener("change", (e) => {
        state[key] = transform(Number(e.target.value));
        load();
      });
    };

    bind("rng-d", "lbl-d", (v) => v, (v) => v.toFixed(2), "d");
    bind("rng-ag", "lbl-ag", (v) => v / 100, (v) => `${Math.round(v * 100)}%`, "alphagenome");
    bind("rng-r2", "lbl-r2", (v) => v / 100, (v) => v.toFixed(2), "r2");
    bind("rng-br", "lbl-br", (v) => v, (v) => `${v}%`, "borrow");

    document.getElementById("chk-rare").addEventListener("change", (e) => {
      state.rare = e.target.checked;
      load();
    });

    el.querySelectorAll("[data-pick-step]").forEach((card) => {
      card.addEventListener("click", () => {
        state.selectedStepId = card.dataset.pickStep;
        syncURL();
        render();
      });
    });

    document.getElementById("footer-status").textContent = `Phase III N=${p3.n_ai.toLocaleString()} (Classical ${p3.n_baseline.toLocaleString()}) · d_eff=${data.inputs.effective_d_after_alphagenome}`;
  }

  window.addEventListener("DOMContentLoaded", () => {
    load().catch((err) => showError("Failed to load Clinical Trials API: " + err.message));
  });
})();
