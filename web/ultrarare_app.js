/* Standalone Sub-Dashboard 03: $1M-$5M Ultra-Rare & GoFundMe Economics (/ultra-rare) */
(function () {
  "use strict";

  const params = new URLSearchParams(window.location.search);

  const state = {
    data: null,
    drugId: params.get("drug") || "zolgensma_ur",
    testPrice: Number(params.get("test_price") || 100000),
    aiDisc: Number(params.get("ai_disc") || 90),
    aiClin: Number(params.get("ai_clin") || 0),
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
    q.set("drug", state.drugId);
    q.set("test_price", String(state.testPrice));
    q.set("ai_disc", String(state.aiDisc));
    q.set("ai_clin", String(state.aiClin));
    window.history.replaceState(null, "", `${window.location.pathname}?${q.toString()}`);
  }

  async function load() {
    const url = `/api/ultrarare?drug=${encodeURIComponent(state.drugId)}&test_price=${state.testPrice}&ai_disc=${state.aiDisc}&ai_clin=${state.aiClin}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    state.data = await res.json();
    syncURL();
    render();
  }

  function render() {
    const el = document.getElementById("view-ultrarare");
    const d = state.data;
    if (!d) return;

    const drug = d.drug;
    const rd = drug.rd_accounting;
    const realRd = rd.public_academic_m + rd.direct_clinical_rd_m + rd.failed_portfolio_attrition_m;
    const cur = d.at_current_net;
    const tst = d.at_test_price;

    el.innerHTML = `
      <div class="story-lead">
        <div>
          <div class="story-kicker">SUB-DASHBOARD 03 · HONEST ECONOMICS OF $1M–$5M ULTRA-RARE DRUGS</div>
          <h2>Why don't they price ${esc(drug.name.split("(")[0].trim())} at ${AtlasCharts.fmtUSD(state.testPrice)} and sell 10× volume?</h2>
          <p>${esc(drug.why_not_100k)}</p>
        </div>
        <div class="story-callout">
          <strong>The GoFundMe / Milaap Reality</strong>
          ${esc(drug.gofundme_dynamic)}
        </div>
      </div>

      <!-- Drug Picker Strip -->
      <div class="case-strip">
        ${d.drugs
          .map(
            (item) => `
          <button class="case-chip ${item.id === drug.id ? "selected" : ""}" data-drug="${item.id}">
            <div style="display:flex;justify-content:space-between;gap:6px">
              <span class="pill ${item.rd_accounting.est_operating_margin_pct < 0 ? "pill-terracotta" : "pill-indigo"}">${AtlasCharts.fmtUSD(item.list_price_usd)}</span>
              <span class="mono" style="font-size:10px;color:var(--ink-muted)">CoGS ${AtlasCharts.fmtUSD(item.unit_cogs_usd)}</span>
            </div>
            <div class="case-chip-title">${esc(item.name.split("(")[0].trim())}</div>
            <div class="case-chip-sub">${esc(item.disease)} · ${item.hic_eligible_yr} HIC / ${item.global_eligible_yr.toLocaleString()} Global/yr</div>
          </button>`
          )
          .join("")}
      </div>

      <!-- Interactive Stress-Test Controls -->
      <div class="controls-panel">
        <div class="ctrl-group">
          <label>Hypothetical Lower Price Test <span class="mono" id="lbl-tp">${AtlasCharts.fmtUSD(state.testPrice)}</span></label>
          <input type="range" id="rng-tp" min="25000" max="1500000" step="25000" value="${Math.min(1500000, state.testPrice)}">
        </div>
        <div class="ctrl-group">
          <label>AI Cut to Conception→Discovery Cost <span class="mono" id="lbl-aid">${state.aiDisc}%</span></label>
          <input type="range" id="rng-aid" min="0" max="95" step="5" value="${state.aiDisc}">
        </div>
        <div class="ctrl-group">
          <label>AI Cut to Phase II/III Clinical Cost <span class="mono" id="lbl-aic">${state.aiClin}%</span></label>
          <input type="range" id="rng-aic" min="0" max="70" step="5" value="${state.aiClin}">
        </div>
      </div>

      <!-- KPI Strip comparing Current Net Price vs $100k Test -->
      <div class="kpi-strip">
        <div class="kpi-box accent-indigo">
          <div class="kpi-label">At Current Net (${AtlasCharts.fmtUSD(drug.estimated_net_price_usd)})</div>
          <div class="kpi-value">$${cur.contrib_profit_m}M/yr</div>
          <div class="kpi-note">${cur.total_patients.toLocaleString()} patients/yr (${cur.hic_patients} HIC + ${cur.lmic_patients} LMIC)</div>
        </div>
        <div class="kpi-box ${tst.below_cogs ? "accent-terracotta" : "accent-ochre"}">
          <div class="kpi-label">At Test Price (${AtlasCharts.fmtUSD(state.testPrice)})</div>
          <div class="kpi-value" style="color:${tst.contrib_profit_m < 0 ? "var(--terracotta)" : "var(--ink-primary)"}">$${tst.contrib_profit_m}M/yr</div>
          <div class="kpi-note">${tst.total_patients.toLocaleString()} patients/yr (${d.volume_multiple}× vol · ${tst.below_cogs ? "BELOW PHYSICAL CoGS!" : d.profit_vs_current_pct + "% of current profit"})</div>
        </div>
        <div class="kpi-box accent-teal">
          <div class="kpi-label">Real Portfolio R&amp;D (incl. Failures)</div>
          <div class="kpi-value">$${realRd}M</div>
          <div class="kpi-note">Public $${rd.public_academic_m}M + Clin $${rd.direct_clinical_rd_m}M + Failed $${rd.failed_portfolio_attrition_m}M</div>
        </div>
        <div class="kpi-box accent-terracotta">
          <div class="kpi-label">M&amp;A Buyout (≠ R&amp;D!) vs Peak Sales</div>
          <div class="kpi-value">${rd.ma_buyout_financial_m > 0 ? "$" + (rd.ma_buyout_financial_m >= 1000 ? (rd.ma_buyout_financial_m / 1000).toFixed(1) + "B" : rd.ma_buyout_financial_m + "M") : "$0 (Internal)"}</div>
          <div class="kpi-note">Peak sales $${rd.est_peak_annual_rev_m}M/yr · Op margin ${rd.est_operating_margin_pct}%</div>
        </div>
      </div>

      <!-- CHARTS ROW 1: Price Elasticity Paradox + Honest R&D vs M&A Accounting -->
      <div class="grid-2">
        <div class="card">
          <div class="card-head">
            <div>
              <h3>The "$100k → 10× Market?" Profit &amp; Volume Curve</h3>
              <p class="card-sub">Indigo = Annual Contribution Profit ($M, left). Dashed Teal = Patients Treated/yr (right). Terracotta zone = losing money below physical CoGS (${AtlasCharts.fmtUSD(drug.unit_cogs_usd)}).</p>
            </div>
            <span class="viz-tag">D3 Elasticity Audit</span>
          </div>
          <div id="viz-ur-elasticity" class="viz-box" style="min-height:335px"></div>
          <div class="inspector-box" style="margin-top:10px;font-size:12.5px">
            <strong>Why the Benchmark Anchor Is ${AtlasCharts.fmtUSD(drug.list_price_usd)}:</strong> ${esc(drug.anchor_benchmark)}
          </div>
        </div>

        <div class="card">
          <div class="card-head">
            <div>
              <h3>Honest R&amp;D Accounting vs M&amp;A Rent vs Peak Revenue</h3>
              <p class="card-sub">Top half-bar = Real Portfolio R&amp;D (Sage = Public, Teal = Clinical, Ochre = Failed Drugs). Bottom = Peak Annual Sales (Indigo). Terracotta Diamond = M&amp;A Buyout (Financial Rent, NOT R&amp;D!). Click any drug.</p>
            </div>
            <span class="viz-tag">D3 Accounting Audit</span>
          </div>
          <div id="viz-ur-rd" class="viz-box" style="min-height:310px"></div>
          <div class="inspector-box" style="margin-top:10px;font-size:12.5px">
            <strong style="color:var(--terracotta)">R&amp;D Opacity &amp; Profit Reality (${esc(drug.company)}):</strong><br>${esc(rd.opacity_note)}
          </div>
        </div>
      </div>

      <!-- AI 90% CONCEPTION-TO-DISCOVERY STRESS TEST -->
      <div class="card">
        <div class="card-head">
          <div>
            <h3>Can AI Cut Conception-to-Discovery Cost by 90% in Theory?</h3>
            <p class="card-sub">${esc(d.ai_90pct_test.verdict)}</p>
          </div>
          <span class="viz-tag">Amdahl's Law Cost Audit</span>
        </div>
        <div id="viz-ai-90" class="viz-box" style="min-height:175px"></div>
        <div style="font-size:13px;color:var(--ink-secondary);margin-top:8px">
          <strong>Honest Bottom Line:</strong> Yes — AI (AlphaFold3, AlphaGenome, generative chemistry, automated synthesis) can theoretically slash <em>Discovery &amp; Preclinical</em> spend by <strong>75–90%</strong> ($300M → $30M). Yet because <strong>Clinical Phase I–III + failure attrition ($640M)</strong> and <strong>cGMP viral/cell CMC ($210M)</strong> dominate ~74% of real portfolio spend, a 90% discovery cut alone only trims total drug cost by <strong>~23.5%</strong>! Try dragging the <em>AI Cut to Phase II/III Clinical Cost</em> slider above to see how much bigger the clinical leverage is (explored deeply in <a href="/medicine-atlas/trials" style="color:var(--teal);font-weight:600">Sub-Dashboard 04: /trials ↗</a>).
        </div>
      </div>

      <!-- 5 STRUCTURAL REFORMS THAT ACTUALLY BREAK THE GOFUNDME REGIME -->
      <div class="card">
        <div class="card-head">
          <div>
            <h3>What Actually Breaks the $1M–$5M GoFundMe Regime? (5 Structural Levers)</h3>
            <p class="card-sub">Outrage alone doesn't move inelastic monopoly pricing or $280k autologous physical floors — these 5 engineering &amp; institutional mechanisms do.</p>
          </div>
          <span class="viz-tag">Structural Solutions</span>
        </div>
        <div class="guide-subtasks-grid">
          ${d.reforms
            .map(
              (r) => `
            <div class="guide-subtask-item is-open">
              <strong style="display:block;font-size:14px;margin-bottom:4px">${esc(r.title)}</strong>
              <span class="pill pill-teal" style="margin-bottom:6px">${esc(r.impact)}</span>
              <div style="color:var(--ink-secondary)">${esc(r.mechanism)}</div>
            </div>`
            )
            .join("")}
        </div>
        <div class="source-links" style="margin-top:14px">
          ${drug.sources.map((s) => `<a class="source-chip" href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)} ↗</a>`).join("")}
        </div>
      </div>
    `;

    AtlasCharts.renderUltraRareElasticity("#viz-ur-elasticity", d);
    AtlasCharts.renderRdAccountingBars("#viz-ur-rd", d.drugs, drug.id, (clicked) => {
      state.drugId = clicked.id;
      load();
    });
    AtlasCharts.renderAi90Test("#viz-ai-90", d.ai_90pct_test);

    el.querySelectorAll(".case-chip[data-drug]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.drugId = btn.dataset.drug;
        load();
      });
    });

    const bindSlider = (id, lblId, fmtFn, stateKey) => {
      const inp = document.getElementById(id);
      inp.addEventListener("input", (e) => {
        document.getElementById(lblId).textContent = fmtFn(Number(e.target.value));
      });
      inp.addEventListener("change", (e) => {
        state[stateKey] = Number(e.target.value);
        load();
      });
    };

    bindSlider("rng-tp", "lbl-tp", AtlasCharts.fmtUSD, "testPrice");
    bindSlider("rng-aid", "lbl-aid", (v) => v + "%", "aiDisc");
    bindSlider("rng-aic", "lbl-aic", (v) => v + "%", "aiClin");

    document.getElementById("footer-status").textContent = `Auditing ${drug.name} · Test price ${AtlasCharts.fmtUSD(state.testPrice)}`;
  }

  window.addEventListener("DOMContentLoaded", () => {
    load().catch((err) => showError("Failed to load Ultra-Rare API: " + err.message));
  });
})();
