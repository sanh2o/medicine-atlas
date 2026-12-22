/* Standalone Sub-Dashboard 02: Historical Archaeology & Price Floors (/archaeology) */
(function () {
  "use strict";

  const params = new URLSearchParams(window.location.search);

  const state = {
    data: null,
    archetype: params.get("archetype") || "all",
    xMode: params.get("xmode") || "years_since", // 'years_since' | 'calendar'
    selectedId: params.get("item") || "insulin_arch",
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
    q.set("archetype", state.archetype);
    q.set("xmode", state.xMode);
    q.set("item", state.selectedId);
    window.history.replaceState(null, "", `${window.location.pathname}?${q.toString()}`);
  }

  async function fetchData(arch) {
    const res = await fetch(`/api/archaeology?archetype=${encodeURIComponent(arch)}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  function render() {
    const el = document.getElementById("view-archaeology");
    const d = state.data;
    if (!d) return;

    const items = d.items;
    let sel = items.find((i) => i.id === state.selectedId) || items[0];
    if (sel) state.selectedId = sel.id;

    const statCount = document.getElementById("stat-arch-count");
    if (statCount) statCount.textContent = `${d.total_items} Cases`;

    el.innerHTML = `
      <div class="story-lead" id="top-arch">
        <div>
          <div class="story-kicker">SUB-DASHBOARD 02 · NOVELTY → COMMODITISATION ARCHAEOLOGY (1899–2026)</div>
          <h2>Why some breakthroughs fall 99.9% to pennies — while others reverse or stall at a physical floor.</h2>
          <p>Commoditisation is not automatic. Every drug or medical procedure sits above a <strong>Physical Price Floor (<code>P_floor</code>)</strong> dictated by fermentation, sterile consumables, magnets, or human labor — and above that sits <strong>legal &amp; commercial rent</strong> (patents, device evergreening, PBM rebates). Explore 127 years of inflation-adjusted price trajectories and global availability diffusion.</p>
        </div>
        <div class="story-callout">
          <strong>Selected Excavation · Introduced ${sel ? sel.year_introduced : ""}</strong>
          <span style="font-family:var(--font-serif);font-size:18px;color:var(--teal)">${sel ? esc(sel.name) : ""}</span>
          <div style="font-size:12.5px;margin-top:4px">${sel ? esc(sel.breaking_event) : ""}</div>
        </div>
      </div>

      <!-- Archetype & Axis Controls -->
      <div class="controls-panel">
        <div class="ctrl-group" style="flex:2 1 380px">
          <label>Filter by Commoditisation Archetype</label>
          <div class="lens-bar" style="margin-bottom:0">
            <button class="lens-btn ${state.archetype === "all" ? "active" : ""}" data-arch="all">All (${d.total_items})</button>
            <button class="lens-btn ${state.archetype === "classic_collapse" ? "active" : ""}" data-arch="classic_collapse">Collapse to Pennies</button>
            <button class="lens-btn ${state.archetype === "reverse_evergreened" ? "active" : ""}" data-arch="reverse_evergreened">Evergreened / Reversed</button>
            <button class="lens-btn ${state.archetype === "physical_floor" ? "active" : ""}" data-arch="physical_floor">Hard Physical Floor</button>
            <button class="lens-btn ${state.archetype === "live_frontier" ? "active" : ""}" data-arch="live_frontier">Live 2026 Cliff</button>
          </div>
        </div>
        <div class="ctrl-group">
          <label>Timeline X-Axis Mode</label>
          <div class="lens-bar" style="margin-bottom:0">
            <button class="lens-btn ${state.xMode === "years_since" ? "active" : ""}" data-xmode="years_since">Years Since Launch (Yr 0 →)</button>
            <button class="lens-btn ${state.xMode === "calendar" ? "active" : ""}" data-xmode="calendar">Calendar Year (1899–2026)</button>
          </div>
        </div>
      </div>

      <!-- Quick Excavation Picker Strip -->
      <div class="case-strip">
        ${items
          .map(
            (it) => `
          <button class="case-chip ${sel && it.id === sel.id ? "selected" : ""}" data-pick-item="${it.id}">
            <div style="display:flex;justify-content:space-between;gap:6px;align-items:center">
              <span class="mono" style="font-size:10.5px;color:var(--ink-muted)">${it.year_introduced}</span>
              <span class="pill" style="background:${it.archetype_color}22;color:${it.archetype_color}">${esc(it.kind.split(" ")[0])}</span>
            </div>
            <div class="case-chip-title">${esc(it.name.split("(")[0].trim())}</div>
            <div class="case-chip-sub">Peak ${AtlasCharts.fmtUSD(it.novelty_peak_usd)} → Floor ${AtlasCharts.fmtUSD(it.physical_floor_usd)}</div>
          </button>`
          )
          .join("")}
      </div>

      ${
        sel
          ? `
      <!-- KPI Strip for Selected Treatment -->
      <div class="kpi-strip">
        <div class="kpi-box accent-terracotta">
          <div class="kpi-label">Novelty Peak (2025 USD)</div>
          <div class="kpi-value">${AtlasCharts.fmtUSD(sel.novelty_peak_usd)}</div>
          <div class="kpi-note">${esc(sel.price_unit)}</div>
        </div>
        <div class="kpi-box accent-teal">
          <div class="kpi-label">Physical Price Floor (P_floor)</div>
          <div class="kpi-value">${AtlasCharts.fmtUSD(sel.physical_floor_usd)}</div>
          <div class="kpi-note">LMIC now ${AtlasCharts.fmtUSD(sel.current_lmic_usd)} (${sel.lmic_to_floor_multiple}× floor)</div>
        </div>
        <div class="kpi-box accent-indigo">
          <div class="kpi-label">US Current vs Physical Floor</div>
          <div class="kpi-value">${AtlasCharts.fmtUSD(sel.current_us_usd)}</div>
          <div class="kpi-note">${sel.us_to_floor_multiple}× above physical marginal floor</div>
        </div>
        <div class="kpi-box accent-ochre">
          <div class="kpi-label">Peak → LMIC Price Collapse</div>
          <div class="kpi-value">${sel.peak_to_lmic_drop_pct > 0 ? "-" + sel.peak_to_lmic_drop_pct.toFixed(1) + "%" : "Live"}</div>
          <div class="kpi-note">LMIC diffusion lag: ~${sel.diffusion_lag_lmic_yrs} yrs · Rural now ${sel.regional_availability_now.lic_rural_pct}%</div>
        </div>
      </div>
      `
          : ""
      }

      <!-- MAIN VISUALIZATION: Multi-Decade Log-Price Decay & Re-Monopolisation Curves -->
      <div class="card">
        <div class="card-head">
          <div>
            <h3>Historical Price Trajectories: Novelty → Commoditisation (2025 Inflation-Adjusted USD)</h3>
            <p class="card-sub">Every curve traces real-world price evolution on a logarithmic scale (<code>$0.10</code> → <code>$3M</code>). Click any curve to lock its dashed Physical Price Floor and milestone points.</p>
          </div>
          <span class="viz-tag">D3 Log-Decay Horizon</span>
        </div>
        <div class="legend-row">
          <span class="legend-item"><span class="swatch" style="background:#1A6B6D"></span>Classic Collapse to Pennies</span>
          <span class="legend-item"><span class="swatch" style="background:#C0553A"></span>Evergreened / Reverse-Commoditised</span>
          <span class="legend-item"><span class="swatch" style="background:#B58129"></span>Hard Physical Service / Hardware Floor</span>
          <span class="legend-item"><span class="swatch" style="background:#445B7E"></span>Live 2026 Frontier Cliff</span>
        </div>
        <div id="viz-arch-curves" class="viz-box" style="min-height:450px"></div>
      </div>

      <!-- PAIRED VISUALIZATIONS: Price-Floor Dumbbell Spectrum + Global Diffusion Ribbon -->
      <div class="grid-asymmetric">
        <div class="card">
          <div class="card-head">
            <div>
              <h3>Physical Price Floor vs. Legal Rent Spectrum (All Cases)</h3>
              <p class="card-sub">Separates <strong>Physical Floor (teal tick)</strong> from <strong>LMIC Competitive (ochre)</strong>, <strong>US Now (indigo)</strong>, and <strong>Novelty Peak (terracotta diamond)</strong>. Click any row to focus.</p>
            </div>
            <span class="viz-tag">D3 Log-Range Dumbbell</span>
          </div>
          <div class="legend-row">
            <span class="legend-item"><span class="swatch" style="background:#1A6B6D;width:4px"></span>Physical Floor P_floor</span>
            <span class="legend-item"><span class="swatch circle" style="background:#B58129"></span>LMIC Competitive Now</span>
            <span class="legend-item"><span class="swatch circle" style="background:#445B7E"></span>US Current Price</span>
            <span class="legend-item"><span class="swatch" style="background:#C0553A;transform:rotate(45deg)"></span>Novelty Launch Peak</span>
          </div>
          <div id="viz-floor-dumbbell" class="viz-box"></div>
        </div>

        ${
          sel
            ? `
        <div class="card">
          <div class="card-head">
            <div>
              <h3>Global Availability Diffusion — ${esc(sel.name.split("(")[0].trim())}</h3>
              <p class="card-sub">Estimated % of needy population with reliable access over decades since ${sel.year_introduced}.</p>
            </div>
            <span class="viz-tag">D3 3-Tier Diffusion Ribbon</span>
          </div>
          <div class="legend-row">
            <span class="legend-item"><span class="swatch" style="background:#1A6B6D"></span>High-Income (${sel.regional_availability_now.hic_pct}%)</span>
            <span class="legend-item"><span class="swatch" style="background:#B58129"></span>Middle-Income (${sel.regional_availability_now.mic_pct}%)</span>
            <span class="legend-item"><span class="swatch" style="background:#C0553A"></span>Low-Income Rural (${sel.regional_availability_now.lic_rural_pct}%)</span>
          </div>
          <div id="viz-diffusion" class="viz-box" style="min-height:270px"></div>

          <div class="inspector-box" style="margin-top:12px;font-size:12.5px">
            <strong style="color:var(--teal);display:block;margin-bottom:4px">What Physically Sets the Price Floor (~${AtlasCharts.fmtUSD(sel.physical_floor_usd)})?</strong>
            <p style="margin:0 0 8px;color:var(--ink-secondary)">${esc(sel.floor_driver)}</p>
            <strong style="color:var(--terracotta);display:block;margin-bottom:4px">Current Global Availability Reality</strong>
            <p style="margin:0;color:var(--ink-secondary)">${esc(sel.regional_availability_now.note)}</p>
          </div>
        </div>
        `
            : ""
        }
      </div>

      <!-- SCROLLABLE HISTORICAL EXCAVATION CHRONICLE AT BOTTOM -->
      ${
        sel
          ? `
      <section class="guide-section" id="chronicle-root">
        <div class="guide-stage-card active-guide">
          <div class="guide-stage-head">
            <div>
              <span class="pill pill-indigo">ARCHAEOLOGICAL CHRONICLE · ${sel.year_introduced} – 2026</span>
              <span class="pill" style="background:${sel.archetype_color}22;color:${sel.archetype_color}">${esc(sel.archetype_label)}</span>
              <h3>${esc(sel.name)}</h3>
            </div>
            <a href="#top-arch" class="btn secondary small" style="text-decoration:none">↑ Back to Curves</a>
          </div>

          <div class="guide-subtasks-grid" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr));margin-bottom:16px">
            ${sel.chronicle
              .map(
                (ch) => `
              <div class="guide-subtask-item is-open">
                <div class="mono" style="font-size:11px;color:var(--teal);font-weight:700;margin-bottom:4px">${esc(ch.year)}</div>
                <strong style="display:block;font-size:14px;margin-bottom:5px">${esc(ch.title)}</strong>
                <div style="color:var(--ink-secondary)">${esc(ch.detail)}</div>
              </div>`
              )
              .join("")}
          </div>

          <div style="margin-bottom:14px">
            <div class="mono" style="font-size:10.5px;color:var(--ink-muted);margin-bottom:6px">INFLATION-ADJUSTED PRICE MILESTONES (${esc(sel.price_unit)})</div>
            <div class="data-table-wrap">
              <table class="atlas-table">
                <thead><tr><th>Year</th><th>Elapsed</th><th>2025 USD</th><th>Historical Turning Point</th></tr></thead>
                <tbody>
                  ${sel.price_curve
                    .map(
                      (pt) => `
                    <tr>
                      <td class="mono" style="font-weight:600">${pt.year}</td>
                      <td class="mono" style="color:var(--ink-muted)">Yr +${pt.years_since}</td>
                      <td class="mono" style="color:var(--teal);font-weight:600">${AtlasCharts.fmtUSD(pt.usd)}</td>
                      <td>${esc(pt.event)}</td>
                    </tr>`
                    )
                    .join("")}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <strong style="font-size:13px">Primary Historical &amp; Economic Sources</strong>
            <div class="source-links">
              ${sel.sources.map((s) => `<a class="source-chip" href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)} ↗</a>`).join("")}
            </div>
          </div>
        </div>
      </section>
      `
          : ""
      }
    `;

    AtlasCharts.renderArchaeologyCurves("#viz-arch-curves", items, sel ? sel.id : null, state.xMode, (clicked) => {
      state.selectedId = clicked.id;
      syncURL();
      render();
    });

    AtlasCharts.renderPriceFloorAnatomy("#viz-floor-dumbbell", items, sel ? sel.id : null, (clicked) => {
      state.selectedId = clicked.id;
      syncURL();
      render();
    });

    if (sel) {
      AtlasCharts.renderDiffusionTimeline("#viz-diffusion", sel);
    }

    el.querySelectorAll(".lens-btn[data-arch]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        state.archetype = btn.dataset.arch;
        state.data = await fetchData(state.archetype);
        syncURL();
        render();
      });
    });

    el.querySelectorAll(".lens-btn[data-xmode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.xMode = btn.dataset.xmode;
        syncURL();
        render();
      });
    });

    el.querySelectorAll(".case-chip[data-pick-item]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedId = btn.dataset.pickItem;
        syncURL();
        render();
      });
    });

    document.getElementById("footer-status").textContent = `Loaded ${items.length} historical excavations (${state.archetype})`;
  }

  window.addEventListener("DOMContentLoaded", async () => {
    try {
      state.data = await fetchData(state.archetype);
      render();
    } catch (err) {
      showError("Failed to load Archaeology API: " + err.message);
    }
  });
})();
