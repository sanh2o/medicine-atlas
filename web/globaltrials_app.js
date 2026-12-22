/* Standalone Sub-Dashboard 05: Global Trial Expansion & Ethnic Generalizability (/global-trials) */
(function () {
  "use strict";

  const params = new URLSearchParams(window.location.search);

  const state = {
    data: null,
    n: Number(params.get("n") || 1200),
    hic: Number(params.get("hic") || 35),
    india: Number(params.get("india") || 35),
    africa: Number(params.get("africa") || 15),
    china_latam: Number(params.get("china_latam") || 15),
    pgx: params.get("pgx") === "1",
    selectedMarketIso: params.get("mkt") || "IND",
    selectedCaseId: params.get("case") || "clopidogrel_counter",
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
    q.set("n", String(state.n));
    q.set("hic", String(state.hic));
    q.set("india", String(state.india));
    q.set("africa", String(state.africa));
    q.set("china_latam", String(state.china_latam));
    q.set("pgx", state.pgx ? "1" : "0");
    q.set("mkt", state.selectedMarketIso);
    q.set("case", state.selectedCaseId);
    window.history.replaceState(null, "", `${window.location.pathname}?${q.toString()}`);
  }

  async function load() {
    const url = `/api/global-trials?n=${state.n}&hic=${state.hic}&india=${state.india}&africa=${state.africa}&china_latam=${state.china_latam}&pgx=${state.pgx ? 1 : 0}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    state.data = await res.json();
    syncURL();
    render();
  }

  function render() {
    const el = document.getElementById("view-globaltrials");
    const d = state.data;
    if (!d) return;

    const pf = d.portfolio;
    const inp = d.inputs;
    const selMkt = d.markets.find((m) => m.iso === state.selectedMarketIso) || d.markets[0];
    const selCase = d.cases.find((c) => c.id === state.selectedCaseId) || d.cases[0];
    const fdaAccent = pf.fda_score >= 80 ? "accent-sage" : pf.fda_score >= 55 ? "accent-ochre" : "accent-terracotta";

    el.innerHTML = `
      <div class="story-lead">
        <div>
          <div class="story-kicker">SUB-DASHBOARD 05 · ICH E5 / E17 GLOBAL TRIALS &amp; THE ETHNIC GENERALIZABILITY ELEPHANT</div>
          <h2>Can a cheaper trial in Nigeria or India prove a drug for Canada or the US? It is NOT black and white.</h2>
          <p>Per-patient Phase III costs in <strong>India ($14.5k)</strong> and <strong>Nigeria ($11.5k)</strong> are <strong>75–81% lower</strong> than the US ($62k), with 3–4× faster enrollment. Yet the generalizability question splits sharply on mechanism: <strong>conserved somatic/viral targets</strong> transfer cleanly across ethnicities (<em>PCSK9, Lenacapavir PURPOSE-1, Imatinib</em>), whereas <strong>polymorphic liver enzymes, HLA immunity, gut microbiomes, and background Standard-of-Care</strong> create real failures (<em>Clopidogrel, Rosuvastatin, ALLHAT ACEi, Rotavirus, Sintilimab 2022</em>).</p>
        </div>
        <div class="story-callout">
          <strong>The Winning Playbook (ICH E17 MRCT)</strong>
          Running a <strong>100% single-LMIC trial</strong> fails at FDA/Health Canada (<em>2022 Sintilimab 14–1 rejection</em>). Blending <strong>~30–35% US/Canada/EU + ~65–70% India/Brazil/Africa</strong> cuts cost ~45–55%, speeds recruitment by >1 year, AND strengthens pharmacogenomic safety for everyone!
        </div>
      </div>

      <!-- INTERACTIVE MRCT PORTFOLIO OPTIMIZER -->
      <div class="controls-panel">
        <div class="ctrl-group">
          <label>US / Canada / W. Europe Share <span class="mono" id="lbl-hic">${inp.pct_us_can_eu}%</span></label>
          <input type="range" id="rng-hic" min="0" max="100" step="5" value="${state.hic}">
        </div>
        <div class="ctrl-group">
          <label>India Share <span class="mono" id="lbl-ind">${inp.pct_india}%</span></label>
          <input type="range" id="rng-ind" min="0" max="100" step="5" value="${state.india}">
        </div>
        <div class="ctrl-group">
          <label>Nigeria / Kenya / S. Africa Share <span class="mono" id="lbl-afr">${inp.pct_africa}%</span></label>
          <input type="range" id="rng-afr" min="0" max="100" step="5" value="${state.africa}">
        </div>
        <div class="ctrl-group">
          <label>Brazil / China Share <span class="mono" id="lbl-cl">${inp.pct_china_latam}%</span></label>
          <input type="range" id="rng-cl" min="0" max="100" step="5" value="${state.china_latam}">
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;width:100%;padding-top:6px;border-top:1px dashed var(--border-strong)">
          <button class="btn secondary small" id="pre-us">100% US Baseline</button>
          <button class="btn small" id="pre-mrct">Optimal ICH E17 MRCT (35/35/15/15)</button>
          <button class="btn warn small" id="pre-sintilimab">100% India/Nigeria (Sintilimab Trap!)</button>
          <label style="font-size:12.5px;font-weight:600;display:flex;gap:6px;align-items:center;margin-left:auto;cursor:pointer">
            <input type="checkbox" id="chk-pgx" ${state.pgx ? "checked" : ""}> Drug hits CYP2C19 / CYP2D6 / HLA PGx pathway (+$1.8M PK Bridge)
          </label>
        </div>
      </div>

      <!-- MRCT PORTFOLIO KPI STRIP -->
      <div class="kpi-strip">
        <div class="kpi-box accent-teal">
          <div class="kpi-label">MRCT Direct Site Cost (N=${inp.total_n.toLocaleString()})</div>
          <div class="kpi-value">$${pf.mrct_cost_m}M</div>
          <div class="kpi-note">vs $${pf.us_only_cost_m}M US-only (saves $${pf.savings_m}M / ${pf.savings_pct}%)</div>
        </div>
        <div class="kpi-box accent-indigo">
          <div class="kpi-label">Enrollment Timeline</div>
          <div class="kpi-value">${pf.mrct_months} mo</div>
          <div class="kpi-note">vs ${pf.us_only_months} mo US-only (${pf.months_saved >= 0 ? "-" + pf.months_saved + " mo faster!" : "+" + Math.abs(pf.months_saved) + " mo slower"})</div>
        </div>
        <div class="kpi-box ${fdaAccent}">
          <div class="kpi-label">FDA / Health Canada Acceptability</div>
          <div class="kpi-value">${pf.fda_score} / 100</div>
          <div class="kpi-note">${esc(pf.fda_status)}</div>
        </div>
        <div class="kpi-box accent-ochre">
          <div class="kpi-label">Regulatory / Bridging Note</div>
          <div class="kpi-note" style="margin-top:6px;color:var(--ink-primary)">${esc(pf.fda_note)}</div>
        </div>
      </div>

      <!-- PAIRED D3 CHARTS: 10-COUNTRY COST-SPEED FRONTIER + 5-ANCESTRY PGx HEATMAP -->
      <div class="grid-2">
        <div class="card">
          <div class="card-head">
            <div>
              <h3>10 Global Trial Markets: Cost vs. Recruitment Speed Frontier</h3>
              <p class="card-sub">Indigo = High-Income Anchor, Teal = High-Trust Emerging Hub, Ochre = Frontier. Click any country bubble for site reality &amp; limitations.</p>
            </div>
            <span class="viz-tag">D3 Geo-Cost Frontier</span>
          </div>
          <div id="viz-geo-frontier" class="viz-box" style="min-height:350px"></div>
          <div class="inspector-box" style="margin-top:10px;font-size:12.5px">
            <div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:4px">
              <strong>${esc(selMkt.name)} (${esc(selMkt.tier)})</strong>
              <span class="mono" style="color:var(--teal);font-weight:600">${AtlasCharts.fmtUSD(selMkt.cost_per_patient_usd)}/pt · ${selMkt.pts_per_site_mo} pts/site/mo</span>
            </div>
            <div style="color:var(--ink-secondary);margin-bottom:4px"><strong>Strengths:</strong> ${esc(selMkt.strengths)}</div>
            <div style="color:var(--terracotta)"><strong>Hard Limitations:</strong> ${esc(selMkt.limitations)}</div>
          </div>
        </div>

        <div class="card">
          <div class="card-head">
            <div>
              <h3>Why Ethnicity Matters for SOME Drugs &amp; NOT Others (PGx Matrix)</h3>
              <p class="card-sub">Carrier / prevalence % across 5 major ancestries (PharmGKB/CPIC/gnomAD). Warm red cells flag sharp genetic cliffs between India/Nigeria and Canada/US; bottom teal row shows conserved universal targets.</p>
            </div>
            <span class="viz-tag">D3 5-Ancestry Heatmap</span>
          </div>
          <div id="viz-pgx-heatmap" class="viz-box" style="min-height:360px"></div>
        </div>
      </div>

      <!-- THE ELEPHANT IN THE ROOM: BILATERAL COUNTER-EXAMPLES SPECTRUM -->
      <div class="card">
        <div class="card-head">
          <div>
            <h3>Bilateral Evidence Ledger: Counter-Examples in BOTH Directions</h3>
            <p class="card-sub">Left = Foreign/ethnic differences BROKE generalizability or triggered FDA rejection. Right = Foreign/African/Indian biology TRANSFERRED CLEANLY to US &amp; Canada. Click any case to read the full peer-reviewed dossier.</p>
          </div>
          <span class="viz-tag">D3 Bilateral Spectrum</span>
        </div>
        <div id="viz-gen-spectrum" class="viz-box"></div>

        <div class="inspector-box" style="margin-top:14px">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:6px">
            <h4 style="margin:0">${esc(selCase.name)}</h4>
            <span class="pill ${selCase.verdict === "transferred_cleanly" ? "pill-teal" : selCase.verdict === "regulatory_rejection" ? "pill-ochre" : "pill-terracotta"}">Transfer Score ${selCase.transfer_score}/100 · ${esc(selCase.driver_type)}</span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:12px;font-size:13px;margin-bottom:10px">
            <div><strong style="color:var(--indigo);display:block;font-size:11.5px;font-family:var(--font-mono)">ORIGIN &amp; MECHANISM</strong>${esc(selCase.origin_context)}</div>
            <div><strong style="color:var(--teal);display:block;font-size:11.5px;font-family:var(--font-mono)">US / CANADA TRANSLATION REALITY</strong>${esc(selCase.us_canada_translation)}</div>
            <div><strong style="color:var(--terracotta);display:block;font-size:11.5px;font-family:var(--font-mono)">BOTTOM-LINE LESSON</strong>${esc(selCase.lesson)}</div>
          </div>
          <div class="source-links">
            <a class="source-chip" href="${esc(selCase.source_url)}" target="_blank" rel="noopener">${esc(selCase.source_label)} ↗</a>
          </div>
        </div>
      </div>

      <!-- 6 REAL-WORLD LIMITATIONS OF CHEAPER LMIC TRIAL EXPANSION -->
      <div class="card">
        <div class="card-head">
          <div>
            <h3>6 Honest Limitations &amp; Ethical Guardrails of Low-Cost Market Expansion</h3>
            <p class="card-sub">Why trial expansion isn't a free lunch — and how high-integrity global MRCTs avoid both FDA rejection and "helicopter research".</p>
          </div>
          <span class="viz-tag">Limitations Audit</span>
        </div>
        <div class="guide-subtasks-grid">
          ${d.limitations
            .map(
              (lim) => `
            <div class="guide-subtask-item is-secret">
              <div style="display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap;margin-bottom:5px">
                <strong>${esc(lim.title)}</strong>
                <span class="pill pill-ochre">${esc(lim.severity)}</span>
              </div>
              <div style="color:var(--ink-secondary)">${esc(lim.detail)}</div>
            </div>`
            )
            .join("")}
        </div>
      </div>
    `;

    AtlasCharts.renderTrialGeoFrontier("#viz-geo-frontier", d.markets, selMkt.iso, (clicked) => {
      state.selectedMarketIso = clicked.iso;
      syncURL();
      render();
    });

    AtlasCharts.renderAncestryAlleleHeatmap("#viz-pgx-heatmap", d.pgx_matrix);

    AtlasCharts.renderGeneralizabilitySpectrum("#viz-gen-spectrum", d.cases, selCase.id, (clicked) => {
      state.selectedCaseId = clicked.id;
      syncURL();
      render();
    });

    const bind = (id, lblId, key) => {
      const inpEl = document.getElementById(id);
      inpEl.addEventListener("input", (e) => {
        document.getElementById(lblId).textContent = e.target.value + "% (raw)";
      });
      inpEl.addEventListener("change", (e) => {
        state[key] = Number(e.target.value);
        load();
      });
    };
    bind("rng-hic", "lbl-hic", "hic");
    bind("rng-ind", "lbl-ind", "india");
    bind("rng-afr", "lbl-afr", "africa");
    bind("rng-cl", "lbl-cl", "china_latam");

    document.getElementById("chk-pgx").addEventListener("change", (e) => {
      state.pgx = e.target.checked;
      load();
    });

    document.getElementById("pre-us").addEventListener("click", () => {
      state.hic = 100; state.india = 0; state.africa = 0; state.china_latam = 0;
      load();
    });
    document.getElementById("pre-mrct").addEventListener("click", () => {
      state.hic = 35; state.india = 35; state.africa = 15; state.china_latam = 15;
      load();
    });
    document.getElementById("pre-sintilimab").addEventListener("click", () => {
      state.hic = 0; state.india = 60; state.africa = 40; state.china_latam = 0;
      load();
    });

    document.getElementById("footer-status").textContent = `MRCT $${pf.mrct_cost_m}M (-${pf.savings_pct}% vs US) · FDA Acceptability ${pf.fda_score}/100`;
  }

  window.addEventListener("DOMContentLoaded", () => {
    load().catch((err) => showError("Failed to load Global Trials API: " + err.message));
  });
})();
