/* MedicineAtlas Orchestrator Dashboard Application */
(function () {
  "use strict";

  const CHAPTERS = [
    { id: "orchestrator", num: "01", label: "Orchestrator & Spine" },
    { id: "diseases", num: "02", label: "Common → Rare Diseases" },
    { id: "bottlenecks", num: "03", label: "Molecules & AI Bottlenecks" },
    { id: "economics", num: "04", label: "Pricing & Affordability Cliff" },
    { id: "legal", num: "05", label: "Legal, Patents & Geography" },
    { id: "swarm", num: "06", label: "Volunteer Biology" },
    { id: "traditional", num: "07", label: "Traditional & Placebo (5%)" },
    { id: "markets", num: "08", label: "Hard to Crowdsource" },
  ];
  // Standalone sub-dashboards come from the shared registry in subnav.js (grouped menus + directory)

  const state = {
    atlas: null,
    activeChapter: "orchestrator",
    selectedMedId: "semaglutide",
    lifecycleData: null,
    lifecycleModality: "peptide_glp1",
    lifecycleExample: "semaglutide_case",
    lifecycleLens: "robotics",
    selectedSubtaskId: "T34",
    selectedFormFactorId: "oral_peptide_enhancer",
    compareFormFactorId: "oral_tablet",
    selectedDiseaseId: "sickle_cell",
    diseaseMode: "stratified",
    diseaseCategory: "all",
    diseaseSeed: 1,
    diseaseSpectrum: null,
    selectedWorkUnitId: "WU-03",
    selectedTradId: "haldi_pepper",
    selectedGapId: "phase3_recruitment",
    aiAdoption: 0.85,
    trialReform: 0.0,
    priceUSD: 11600,
    catastrophicPct: 0.2,
    insuranceShield: 0.5,
    affordabilityData: null,
    bottleneckData: null,
  };

  function esc(str) {
    return String(str ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  async function apiGet(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return res.json();
  }

  // Writes over the public tunnel need the write token (stored in main/data/.write_token on
  // the server). It is asked for once and kept in this browser's localStorage.
  async function apiPost(url, body, retried = false) {
    const headers = { "Content-Type": "application/json" };
    const token = localStorage.getItem("ma_write_token");
    if (token) headers["X-Atlas-Token"] = token;
    const res = await fetch(url, { method: "POST", headers, body: JSON.stringify(body) });
    const data = await res.json();
    if (res.status === 403 && data.code === "write_token_required" && !retried) {
      const entered = window.prompt("This MedicineAtlas link is read-only. Enter the write token to save changes:");
      if (entered) {
        localStorage.setItem("ma_write_token", entered.trim());
        return apiPost(url, body, true);
      }
    }
    if (res.status === 403 && retried) localStorage.removeItem("ma_write_token");
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  }

  function showError(msg) {
    const el = document.getElementById("global-alert");
    el.textContent = msg;
    el.hidden = !msg;
  }

  function renderNav() {
    const nav = document.getElementById("chapter-nav");
    const menus = window.MA_groupMenus ? `<span class="nav-break" aria-hidden="true"></span><div class="sn-tabs"><span class="nav-group-label">Sub-dashboards</span>${window.MA_groupMenus("", { newTab: true })}</div>` : "";
    nav.innerHTML = CHAPTERS.map((c) => {
      return `
      <button class="nav-tab ${c.id === state.activeChapter ? "active" : ""}" role="tab" data-chapter="${c.id}">
        <span class="tab-num">${c.num}</span>${esc(c.label)}
      </button>`;
    }).join("") + menus;
    if (window.MA_wireMenus) window.MA_wireMenus(nav);

    nav.querySelectorAll("button.nav-tab").forEach((btn) => {
      btn.addEventListener("click", () => switchChapter(btn.dataset.chapter));
    });
  }

  function switchChapter(id) {
    state.activeChapter = id;
    // Bookmarkable chapter state (e.g. /#economics)
    if (window.location.hash !== `#${id}`) history.replaceState(null, "", `#${id}`);
    document.querySelectorAll(".nav-tab").forEach((b) => b.classList.toggle("active", b.dataset.chapter === id));
    document.querySelectorAll(".chapter-view").forEach((sec) => {
      sec.hidden = sec.id !== `view-${id}`;
    });
    renderActiveChapter();
  }

  function renderActiveChapter() {
    if (!state.atlas) return;
    switch (state.activeChapter) {
      case "orchestrator":
        renderOrchestratorChapter();
        break;
      case "lifecycle":
        renderLifecycleChapter();
        break;
      case "diseases":
        renderDiseasesChapter();
        break;
      case "bottlenecks":
        renderBottlenecksChapter();
        break;
      case "economics":
        renderEconomicsChapter();
        break;
      case "legal":
        renderLegalChapter();
        break;
      case "swarm":
        renderSwarmChapter();
        break;
      case "traditional":
        renderTraditionalChapter();
        break;
      case "markets":
        renderMarketsChapter();
        break;
    }
  }

  /* =====================================================================
   * CHAPTER 1: ORCHESTRATOR & FEDERATED SPINE
   * ===================================================================== */
  /* Provenance ledger: where every number in the priority datasets comes from */
  const PROV_STATUS_TEXT = {
    sourced: "taken directly from a named primary source",
    derived: "computed from sourced inputs by a stated formula",
    estimate: "seed value not yet checked against a source",
    assumption: "a scenario setting, not a claim about the world",
    hypothetical: "a number for something that does not exist yet",
  };

  // People counts given in millions: show billions above 1,000M, otherwise millions
  function fmtPeople(m) {
    if (m === null || m === undefined) return "—";
    if (m >= 1000) return `${(m / 1000).toFixed(2)} billion`;
    if (m >= 1) return `${m.toFixed(m >= 100 ? 0 : 1)} million`;
    return m > 0 ? "under 1 million" : "0";
  }

  function provFmtValue(v) {
    if (v === null || v === undefined) return "—";
    if (typeof v !== "number") return esc(String(v));
    if (Number.isInteger(v)) return v.toLocaleString("en-US");
    return Math.abs(v) >= 100 ? v.toLocaleString("en-US", { maximumFractionDigits: 0 }) : String(+v.toFixed(3));
  }

  function provDot(medId, field) {
    const prov = state.atlas && state.atlas.provenance;
    if (!prov) return "";
    const r = prov.records.find((x) => x.dataset === "medicines" && x.key === medId && x.field === field);
    if (!r) return "";
    const tip = [r.status, r.source, r.method, r.note].filter(Boolean).join(" · ");
    return `<span class="prov-dot" title="${esc(tip)}" style="background:${AtlasCharts.PROV_COLORS[r.status]}"></span>`;
  }

  function renderProvenanceLedger() {
    const host = document.getElementById("prov-ledger-card");
    const prov = state.atlas && state.atlas.provenance;
    if (!host || !prov) return;
    const f = state.provFilter || (state.provFilter = { dataset: "all", status: "all", q: "" });
    const colors = AtlasCharts.PROV_COLORS;
    const names = {};
    (state.atlas.medicines || []).forEach((m) => (names[`medicines.${m.id}`] = m.name));
    (state.atlas.countries || []).forEach((c) => (names[`countries.${c.iso}`] = c.name));
    (state.atlas.patent_thickets || []).forEach((t) => (names[`patent_thickets.${t.drug_id}`] = t.drug));
    (state.atlas.clinical_phases || []).forEach((p) => (names[`clinical_phases.${p.id}`] = p.name));

    const bars = prov.summary
      .map((d) => {
        const segs = prov.statuses
          .filter((st) => d.counts[st] > 0)
          .map((st) => `<span title="${st}: ${d.counts[st]}" style="width:${(100 * d.counts[st]) / d.total}%;background:${colors[st]}"></span>`)
          .join("");
        return `<div class="prov-bar-row">
            <div><strong>${esc(d.label)}</strong> <span class="mono" style="color:var(--ink-muted);font-size:11px">${d.total}</span></div>
            <div class="prov-bar">${segs}</div>
            <div class="mono" style="font-size:12px">${d.checked_pct}% checked</div>
          </div>`;
      })
      .join("");

    const q = f.q.trim().toLowerCase();
    const rows = prov.records.filter(
      (r) =>
        (f.dataset === "all" || r.dataset === f.dataset) &&
        (f.status === "all" || r.status === f.status) &&
        (!q || `${names[r.dataset + "." + r.key] || r.key} ${r.field} ${r.source || ""}`.toLowerCase().includes(q))
    );

    host.innerHTML = `
      <div class="card-head">
        <div>
          <h3>Provenance Ledger: Where Every Number Comes From</h3>
          <p class="card-sub">Each value in the country, medicine, patent and R&amp;D-model datasets is tagged. Checked values replaced the seed catalogue; the old value is shown as <em>was</em>. Sources fetched ${esc(prov.sources_fetched || "—")} · NADAC weekly file ${esc(prov.nadac_as_of || "—")} · <a href="/medicine-atlas/provenance.json" target="_blank" rel="noopener">raw JSON</a></p>
        </div>
        <span class="viz-tag">Per-Number Provenance</span>
      </div>
      <div class="prov-legend">
        ${prov.statuses.map((st) => `<span title="${PROV_STATUS_TEXT[st]}"><i style="background:${colors[st]}"></i>${st} <span style="color:var(--ink-muted)">— ${PROV_STATUS_TEXT[st]}</span></span>`).join("")}
      </div>
      <div class="prov-bars">${bars}</div>
      <div class="prov-filters">
        <select id="prov-ds">
          <option value="all">All datasets</option>
          ${prov.summary.map((d) => `<option value="${d.dataset}" ${f.dataset === d.dataset ? "selected" : ""}>${esc(d.label)}</option>`).join("")}
        </select>
        <select id="prov-st">
          <option value="all">All statuses</option>
          ${prov.statuses.map((st) => `<option value="${st}" ${f.status === st ? "selected" : ""}>${st}</option>`).join("")}
        </select>
        <input id="prov-q" type="search" placeholder="Filter by name, field or source" value="${esc(f.q)}" style="min-width:240px">
        <span class="mono" style="font-size:12px;color:var(--ink-muted);align-self:center">${rows.length} of ${prov.records.length} values</span>
      </div>
      <div class="prov-table-wrap">
        <table class="prov-table">
          <thead><tr><th>Entity</th><th>Field</th><th>Value</th><th>Status</th><th>Source, method &amp; notes</th></tr></thead>
          <tbody>
            ${rows
              .map((r) => {
                const seed = r.seed_value !== null && r.seed_value !== undefined && r.seed_value !== r.value ? `<div class="prov-detail">was ${provFmtValue(r.seed_value)}</div>` : "";
                const rng = r.range ? `<div class="prov-detail">range ${provFmtValue(r.range[0])}–${provFmtValue(r.range[1])}</div>` : "";
                const src = r.source ? (r.url ? `<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.source)}</a>` : esc(r.source)) : "";
                return `<tr>
                  <td>${esc(names[r.dataset + "." + r.key] || r.key)}</td>
                  <td class="mono">${esc(r.field)}</td>
                  <td class="mono">${provFmtValue(r.value)}${seed}${rng}</td>
                  <td>${AtlasCharts.provPill(r.status)}</td>
                  <td>${src}${r.method ? `<div class="prov-detail">${esc(r.method)}</div>` : ""}${r.note ? `<div class="prov-detail">${esc(r.note)}</div>` : ""}</td>
                </tr>`;
              })
              .join("")}
          </tbody>
        </table>
      </div>
    `;
    const upd = (k, v) => {
      state.provFilter[k] = v;
      renderProvenanceLedger();
      if (k === "q") {
        const el = document.getElementById("prov-q");
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      }
    };
    document.getElementById("prov-ds").addEventListener("change", (e) => upd("dataset", e.target.value));
    document.getElementById("prov-st").addEventListener("change", (e) => upd("status", e.target.value));
    document.getElementById("prov-q").addEventListener("input", (e) => upd("q", e.target.value));
  }

  function renderOrchestratorChapter() {
    const el = document.getElementById("view-orchestrator");
    const a = state.atlas;
    const offlineCount = a.work_units.filter((w) => w.offline_required).length;
    const marketWallCount = a.market_gaps.filter((g) => g.zone !== "crowd_ready").length;

    el.innerHTML = `
      <div class="story-lead">
        <div>
          <div class="story-kicker">CHAPTER 01 · ORCHESTRATION WITHOUT DUPLICATION</div>
          <h2>Build the missing joins, never rebuild the silos.</h2>
          <p>MedicineAtlas treats PubChem, ChEMBL, ClinicalTrials.gov, FDA Orange Book, India NPPA, World Bank PIP, and IMPPAT as an upstream <strong>Federated Spine</strong>. Our effort focuses strictly on the Pareto 20% nobody joins: molecular cost-of-goods vs list price, AI-era Phase II/III bottlenecks, cross-country patent thickets, global affordability cliffs, and offline field truth.</p>
        </div>
        <div class="story-callout">
          <strong>Strict Epistemic &amp; Pareto Guardrails</strong>
          <div class="budget-bar">
            <div class="budget-modern" style="width:${a.epistemic_verified.modern_pct}%">95% Modern Medicine</div>
            <div class="budget-trad" style="width:${a.epistemic_verified.traditional_pct}%">5%</div>
          </div>
          <span>${esc(a.meta.epistemic_budget.homeopathy_policy)}</span>
        </div>
      </div>

      <div class="kpi-strip">
        <div class="kpi-box accent-teal">
          <div class="kpi-label">Pareto Wave 1 Corpus</div>
          <div class="kpi-value">${a.medicines.length} Archetypes</div>
          <div class="kpi-note">Small molecules, mAbs, GLP-1, AAV9, CRISPR, AI drugs &amp; 5% Ayurveda</div>
        </div>
        <div class="kpi-box accent-indigo">
          <div class="kpi-label">Upstream Open Databases</div>
          <div class="kpi-value">${a.federated_spine.length} Linked</div>
          <div class="kpi-note">Keyed by InChIKey, NCT ID, Patent Family, ISO-3166</div>
        </div>
        <div class="kpi-box accent-sage">
          <div class="kpi-label">Active Swarm Packets</div>
          <div class="kpi-value">${a.work_units.length} Units</div>
          <div class="kpi-note">${offlineCount} explicitly target offline / non-digital field truth</div>
        </div>
        <div class="kpi-box accent-terracotta">
          <div class="kpi-label">Hard-to-Crowdsource Walls</div>
          <div class="kpi-value">${marketWallCount} Markets</div>
          <div class="kpi-note">GLP tox, cGMP vectors, Phase III ops, negative-result dark matter</div>
        </div>
      </div>

      <div class="grid-asymmetric">
        <div class="card">
          <div class="card-head">
            <div>
              <h3>Interactive Atlas Coverage &amp; Readiness Map</h3>
              <p class="card-sub">Click any pillar sphere to zoom smoothly into sub-modules; click background to zoom back out.</p>
            </div>
            <span class="viz-tag">D3 Zoomable Circle Packing</span>
          </div>
          <div class="legend-row">
            <span class="legend-item"><span class="swatch circle" style="background:#445B7E"></span>Ingested Open Spine</span>
            <span class="legend-item"><span class="swatch circle" style="background:#1A6B6D"></span>Synthesized in v0.1</span>
            <span class="legend-item"><span class="swatch circle" style="background:#4B7957"></span>SETI@home Crowdsource-Ready</span>
            <span class="legend-item"><span class="swatch circle" style="background:#C0553A"></span>Hard / Impossible Market Gap</span>
          </div>
          <div id="viz-pack" class="viz-box"></div>
        </div>

        <div class="card">
          <div class="card-head">
            <div>
              <h3>Selected Module &amp; Field Notebook</h3>
              <p class="card-sub">Click a circle or log an offline discovery directly to SQLite.</p>
            </div>
            <span class="viz-tag">Live Orchestrator</span>
          </div>
          <div id="pack-inspector" class="inspector-box" style="margin-bottom:16px">
            <h4>MedicineAtlas Root</h4>
            <p style="margin:0;color:var(--ink-secondary);font-size:13.5px">Click any circle in the Zoomable Pack on the left to inspect its upstream open source, readiness status, and synthesis plan.</p>
          </div>
          <h4 style="font-family:var(--font-serif);margin:10px 0 8px;font-size:17px">Offline / Field Research Log</h4>
          <form id="note-form" class="form-stack" style="margin-bottom:14px">
            <div class="form-row">
              <input type="text" id="note-author" placeholder="Your name / handle" value="Lead Cartographer">
              <input type="text" id="note-topic" placeholder="Topic (e.g., Pune pharmacy bill)">
            </div>
            <textarea id="note-body" rows="2" placeholder="Record offline observations not available online (receipt markups, clinic notes, patent filings)..."></textarea>
            <div style="display:flex;justify-content:space-between;align-items:center">
              <label style="font-size:12.5px;display:flex;gap:6px;align-items:center"><input type="checkbox" id="note-offline" checked> Offline / non-digital field observation</label>
              <button type="submit" class="btn small">Log Note</button>
            </div>
          </form>
          <div id="notes-list" style="max-height:195px;overflow-y:auto;display:flex;flex-direction:column;gap:8px"></div>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <h3>All ${(window.MA_SUBS || []).length} sub-dashboards</h3>
            <p class="card-sub">Each deep dive has its own address. Pages marked "seed figures" still show mostly unchecked estimates from the first build.</p>
          </div>
          <span class="viz-tag">Directory</span>
        </div>
        <div class="sn-dir">${(window.MA_GROUPS || []).map((g) => `
          <div class="sn-dir-grp"><h4>${esc(g.label)}</h4><p>${esc(g.what)}</p>
            ${(window.MA_SUBS || []).filter((x) => x.grp === g.id).map((x) => `<a class="sn-dir-item" href="${esc(x.href)}" target="_blank" rel="noopener"><b><span class="sn-num">${esc(x.num)}</span>${esc(x.label)}${x.isNew ? ' <span class="sn-new">new</span>' : ""}${x.seed ? ' <span class="sn-seedtag">seed figures</span>' : ""}${x.external ? " ↗" : ""}</b><small>${esc(x.what)}</small></a>`).join("")}
          </div>`).join("")}
        </div>
      </div>

      <div class="card" id="prov-ledger-card"></div>

      <div class="card">
        <div class="card-head">
          <div>
            <h3>Federated Open-Data Spine (Zero-Duplication Policy)</h3>
            <p class="card-sub">Authoritative upstream databases we link by canonical IDs rather than scraping or rebuilding from scratch.</p>
          </div>
          <span class="viz-tag">Deduplication Ledger</span>
        </div>
        <div class="data-table-wrap">
          <table class="atlas-table">
            <thead>
              <tr><th>Upstream Authority</th><th>Layer</th><th>License</th><th>Integration Rule</th><th>Why We Do Not Rebuild It</th></tr>
            </thead>
            <tbody>
              ${a.federated_spine
                .map(
                  (s) => `
                <tr>
                  <td><strong>${esc(s.name)}</strong></td>
                  <td><span class="pill pill-indigo">${esc(s.layer)}</span></td>
                  <td class="mono" style="font-size:11.5px">${esc(s.license)}</td>
                  <td style="font-weight:500">${esc(s.action)}</td>
                  <td style="color:var(--ink-secondary)">${esc(s.why_not_rebuild)}</td>
                </tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;

    renderProvenanceLedger();

    AtlasCharts.renderOrchestratorPack("#viz-pack", a.orchestrator_hierarchy, (nodeData) => {
      const box = document.getElementById("pack-inspector");
      if (!box) return;
      const badge = nodeData.status
        ? `<span class="pill pill-teal">${esc(nodeData.status.replaceAll("_", " "))}</span>`
        : nodeData.budget_share
        ? `<span class="pill pill-indigo">Budget Share: ${nodeData.budget_share}%</span>`
        : "";
      box.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px">
          <h4 style="margin:0">${esc(nodeData.name)}</h4>${badge}
        </div>
        ${nodeData.upstream ? `<div class="mono" style="font-size:11.5px;color:var(--teal);margin-bottom:6px">Upstream: ${esc(nodeData.upstream)}</div>` : ""}
        <p style="margin:0;font-size:13.5px;color:var(--ink-secondary)">${esc(nodeData.desc || "Top-level orchestrator domain containing sub-modules sized by Pareto impact.")}</p>
      `;
    });

    renderNotesList();

    document.getElementById("note-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const body = document.getElementById("note-body").value.trim();
      if (!body) return;
      try {
        const res = await apiPost("/api/notes", {
          author: document.getElementById("note-author").value,
          topic: document.getElementById("note-topic").value,
          body,
          is_offline_data: document.getElementById("note-offline").checked,
        });
        state.atlas.field_notes = res.notes;
        document.getElementById("note-body").value = "";
        document.getElementById("note-topic").value = "";
        renderNotesList();
      } catch (err) {
        showError(err.message);
      }
    });
  }

  function renderNotesList() {
    const list = document.getElementById("notes-list");
    if (!list) return;
    list.innerHTML = state.atlas.field_notes
      .map(
        (n) => `
      <div style="background:var(--bg-surface);border:1px solid var(--border-hairline);border-radius:6px;padding:9px 11px;font-size:12.5px">
        <div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:3px">
          <strong>${esc(n.topic)}</strong>
          ${n.is_offline_data ? '<span class="pill pill-terracotta">OFFLINE FIELD</span>' : '<span class="pill pill-teal">DESK</span>'}
        </div>
        <div style="color:var(--ink-secondary)">${esc(n.body)}</div>
        <div class="mono" style="font-size:10.5px;color:var(--ink-muted);margin-top:4px">${esc(n.author)} · ${esc(n.created_at.slice(0, 10))}</div>
      </div>`
      )
      .join("");
  }

  /* =====================================================================
   * SUB-DASHBOARD #1: GRANULAR CONCEPTION → MANUFACTURING → PHASE 4 LIFECYCLE
   * ===================================================================== */
  function renderLifecycleChapter() {
    const el = document.getElementById("view-lifecycle");
    const d = state.lifecycleData;
    if (!d) return;

    const sum = d.summary;
    const selTask = d.subtasks.find((t) => t.id === state.selectedSubtaskId) || d.subtasks[0];
    const selFF = d.form_factors.find((f) => f.id === state.selectedFormFactorId) || d.form_factors[0];
    const ex = d.example;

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
      <div class="story-lead">
        <div>
          <div class="story-kicker">SUB-DASHBOARD #1 · 10 STAGES · 40 ATOMIC SUB-TASKS · ROBOTICS &amp; TRADE-SECRET ANATOMY</div>
          <h2>From Genomic Conception to cGMP Factory &amp; Continuous Phase 4 Telemetry.</h2>
          <p>Dissect the complete lifecycle of any drug modality across <strong>40 granular sub-tasks</strong> — inspecting where <strong>Genomics</strong> enters, how <strong>Form Factor</strong> is engineered, which bottlenecks <strong>Robotics today can or cannot overcome</strong> (inspired by RobotAtlas), what sits inside <strong>Company Trade-Secret Vaults</strong> that mortals cannot touch, and why the <strong>$2B headline</strong> is mostly failed-trial attrition &amp; Wall Street WACC rather than single-drug physics.</p>
        </div>
        <div class="story-callout">
          <strong>Selected Case Study · ${esc(ex.tier)}</strong>
          <span style="font-family:var(--font-serif);font-size:17px;color:var(--teal)">${esc(ex.name)}</span>
          <div style="font-size:12.5px;margin-top:4px">${esc(ex.dev_cost_note)}</div>
        </div>
      </div>

      <!-- Drug Class / Modality & Concrete Named Example Picker -->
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
      </div>

      <div style="font-family:var(--font-mono);font-size:11px;color:var(--ink-muted);margin-bottom:6px;text-transform:uppercase;letter-spacing:0.05em">2. Pick a Concrete Real-World Example (Common → Rare → Long-Tail Amateur / N-of-1):</div>
      <div class="case-strip">
        ${d.examples
          .map(
            (item) => `
          <button class="case-chip ${item.id === ex.id ? "selected" : ""}" data-ex="${item.id}" data-mod="${item.modality}" data-ff="${item.form_factor}">
            <span class="pill ${item.tier.includes("Long-Tail") ? "pill-sage" : item.tier.includes("Frontier") ? "pill-terracotta" : "pill-indigo"}">${esc(item.tier)}</span>
            <div class="case-chip-title">${esc(item.name.split("(")[0].trim())}</div>
            <div class="case-chip-sub">${esc(item.modality.replaceAll("_", " "))} · ${esc(item.form_factor.replaceAll("_", " "))}</div>
          </button>`
          )
          .join("")}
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
          <div class="kpi-note">Wearables/CGM, EHR RWE, 15-yr safety &amp; label loop</div>
        </div>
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

      <!-- MAIN VISUALIZATION: 10-Stage x 40-Subtask Interactive Matrix -->
      <div class="card">
        <div class="card-head">
          <div>
            <h3>40-Sub-Task Conception → Manufacturing → Phase 4 Matrix</h3>
            <p class="card-sub">Switch the color lens to expose robotics bottlenecks, proprietary company secrets, genomic touchpoints, or capital sinks. Click any tile to inspect its atomic physics &amp; trade-secret dossier.</p>
          </div>
          <span class="viz-tag">D3 10×4 Granular Swimlane</span>
        </div>
        <div class="lens-bar">
          <button class="lens-btn ${state.lifecycleLens === "robotics" ? "active" : ""}" data-lens="robotics">1. Robotics Bottlenecks (RobotAtlas)</button>
          <button class="lens-btn ${state.lifecycleLens === "secrets" ? "active" : ""}" data-lens="secrets">2. Company Secrets vs Mortal Access</button>
          <button class="lens-btn ${state.lifecycleLens === "genomics" ? "active" : ""}" data-lens="genomics">3. Genomics &amp; Phase 4 Telemetry</button>
          <button class="lens-btn ${state.lifecycleLens === "cost_time" ? "active" : ""}" data-lens="cost_time">4. Modality Cost &amp; Time Weight</button>
        </div>
        <div class="legend-row">${lensLegend[state.lifecycleLens]}</div>
        <div id="viz-lifecycle-matrix" class="viz-box"></div>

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

      <!-- LOWER PAIR: Billion-Dollar Myth Decomposer + Form Factor Engineering Decision Radar -->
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
    `;

    AtlasCharts.renderLifecycleMatrix("#viz-lifecycle-matrix", d, state.lifecycleLens, selTask.id, (clickedTask) => {
      state.selectedSubtaskId = clickedTask.id;
      renderLifecycleChapter();
    });

    AtlasCharts.renderBillionDollarAnatomy("#viz-billion-anatomy", d.modalities, d.modality.id, async (modId) => {
      await reloadLifecycle(modId, null);
    });

    AtlasCharts.renderFormFactorRadar("#viz-ff-radar", d.form_factors, selFF.id, state.compareFormFactorId);

    async function reloadLifecycle(modId, exId) {
      state.lifecycleModality = modId;
      state.lifecycleExample = exId || "";
      try {
        const q = `/api/lifecycle?modality=${encodeURIComponent(modId)}${exId ? "&example=" + encodeURIComponent(exId) : ""}`;
        state.lifecycleData = await apiGet(q);
        state.lifecycleExample = state.lifecycleData.example.id;
        state.selectedFormFactorId = state.lifecycleData.example.form_factor || state.lifecycleData.modality.default_form_factor;
        renderLifecycleChapter();
      } catch (err) {
        showError(err.message);
      }
    }

    document.getElementById("sel-lc-modality").addEventListener("change", (e) => reloadLifecycle(e.target.value, null));
    el.querySelectorAll(".case-chip").forEach((btn) => {
      btn.addEventListener("click", () => reloadLifecycle(btn.dataset.mod, btn.dataset.ex));
    });
    el.querySelectorAll(".lens-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.lifecycleLens = btn.dataset.lens;
        renderLifecycleChapter();
      });
    });
    document.getElementById("sel-ff-primary").addEventListener("change", (e) => {
      state.selectedFormFactorId = e.target.value;
      renderLifecycleChapter();
    });
    document.getElementById("sel-ff-compare").addEventListener("change", (e) => {
      state.compareFormFactorId = e.target.value;
      renderLifecycleChapter();
    });
  }

  /* =====================================================================
   * CHAPTER 3: COMMON → RARE DISEASE SPECTRUM, CONFIDENCE & 4-TIER CARE
   * ===================================================================== */
  function renderDiseasesChapter() {
    const el = document.getElementById("view-diseases");
    const sp = state.diseaseSpectrum;
    if (!sp) return;

    const list = sp.diseases;
    let sel = list.find((d) => d.id === state.selectedDiseaseId) || list[0];
    if (sel) state.selectedDiseaseId = sel.id;

    const rareTailTotal = sp.strata
      .filter((s) => ["rare", "ultra_rare", "hyper_rare"].includes(s.id))
      .reduce((acc, s) => acc + s.est_total_diseases, 0);

    el.innerHTML = `
      <div class="story-lead">
        <div>
          <div class="story-kicker">CHAPTER 02 · COMMON TO ULTRA-RARE DISEASE SPECTRUM · LOG-STRATIFIED SAMPLING</div>
          <h2>From 1.28 billion to 70 families: how measurement confidence &amp; standard of care diverge across ~10,350 diseases.</h2>
          <p>Humanity recognizes over <strong>10,350 distinct diseases</strong> (WHO ICD-11 + Orphanet rare syndromes). Because >90% sit in the rare tail, this horizon uses <strong>progressive logarithmic sampling</strong> (showing near-census hyper-common burdens on the left, sampling progressively sparser down to <code>1:1050</code> on the right). Click any disease to trace how treatment jumped from historical eras to <strong>1st-World</strong>, <strong>Top Middle-Income Hospitals</strong>, and <strong>No-Option Areas</strong> — and dig directly into primary sources.</p>
        </div>
        <div class="story-callout">
          <strong>The Double Cliff in Global Medicine</strong>
          As occurrence gets rarer (left → right), <strong>measurement confidence drops</strong> and uncertainty whiskers widen sharply — while treatment inequality splits into <em>generic victories</em> (CML, HIV, Hep C) vs <em>\$2M frontier cliffs</em> (SMA, Cystic Fibrosis, Sickle Cell) vs <em>unsolved biology</em> (ALS, FOP, FFI).
        </div>
      </div>

      <div class="controls-panel">
        <div class="ctrl-group">
          <label>Logarithmic Sampling Mode</label>
          <select id="sel-dis-mode">
            <option value="stratified" ${state.diseaseMode === "stratified" ? "selected" : ""}>Log-Stratified Progressive Sample (${sp.shown_count} of ~10,350)</option>
            <option value="rare_zoom" ${state.diseaseMode === "rare_zoom" ? "selected" : ""}>Zoom Rare &amp; Ultra-Rare Tail (&lt;1 in 2,000)</option>
            <option value="all" ${state.diseaseMode === "all" ? "selected" : ""}>All ${sp.total_curated_anchors} Curated Anchors</option>
          </select>
        </div>
        <div class="ctrl-group">
          <label>Disease Domain Filter</label>
          <select id="sel-dis-cat">
            <option value="all" ${state.diseaseCategory === "all" ? "selected" : ""}>All Medical Domains</option>
            ${sp.categories.map((c) => `<option value="${esc(c)}" ${state.diseaseCategory === c ? "selected" : ""}>${esc(c)}</option>`).join("")}
          </select>
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          <button class="btn small" id="btn-dis-resample">Resample Rare Tail (Seed #${state.diseaseSeed})</button>
          <span class="mono" style="font-size:11.5px;color:var(--ink-muted)">Showing ${sp.shown_count} sampled anchors across ${sp.strata.length} strata</span>
        </div>
      </div>

      <div class="kpi-strip">
        <div class="kpi-box accent-teal">
          <div class="kpi-label">Recognized Global Diseases</div>
          <div class="kpi-value">~${sp.total_est_global_diseases.toLocaleString()}</div>
          <div class="kpi-note">~${rareTailTotal.toLocaleString()} sit in the Rare / Ultra-Rare / N-of-Few tail</div>
        </div>
        <div class="kpi-box accent-ochre">
          <div class="kpi-label">Selected Occurrence</div>
          <div class="kpi-value">${sel ? esc(sel.occurrence_ratio) : "—"}</div>
          <div class="kpi-note">${sel ? esc(sel.global_cases_est) : ""}</div>
        </div>
        <div class="kpi-box accent-indigo">
          <div class="kpi-label">Data Measurement Confidence</div>
          <div class="kpi-value">${sel ? sel.data_confidence_pct + "%" : "—"}</div>
          <div class="kpi-note">${sel ? `CI: ${sel.prevalence_low_per_100k}–${sel.prevalence_high_per_100k} per 100k` : ""}</div>
        </div>
        <div class="kpi-box accent-terracotta">
          <div class="kpi-label">HIC vs No-Option Gap</div>
          <div class="kpi-value">${sel ? (sel.treatments.first_world.outcome_pct - sel.treatments.no_option_area.outcome_pct) + " pts" : "—"}</div>
          <div class="kpi-note">${sel ? `${sel.treatments.first_world.outcome_pct}% 1st-World vs ${sel.treatments.no_option_area.outcome_pct}% No-Option` : ""}</div>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <h3>Common-to-Rare Occurrence, Uncertainty Whiskers &amp; Confidence Horizon</h3>
            <p class="card-sub">Background bars depict total estimated diseases per logarithmic decade. Circle size = historical-to-modern efficacy leap; white core dot = disease-modifying therapy exists today. Click any point to dig in.</p>
          </div>
          <span class="viz-tag">D3 Log-Confidence Horizon</span>
        </div>
        <div class="legend-row">
          <span class="legend-item"><span class="swatch circle" style="background:#1A6B6D"></span>Broad Generic Access</span>
          <span class="legend-item"><span class="swatch circle" style="background:#B58129"></span>1st-World &amp; Top MIC High · Rural Gap</span>
          <span class="legend-item"><span class="swatch circle" style="background:#C0553A"></span>Extreme Frontier Cliff ($300k–$2.2M)</span>
          <span class="legend-item"><span class="swatch circle" style="background:#445B7E"></span>No Disease-Modifying Cure Anywhere Yet</span>
          <span class="legend-item"><span class="mono" style="font-size:11px">├──●──┤</span> Prevalence CI Whisker</span>
        </div>
        <div id="viz-disease-spectrum" class="viz-box"></div>
      </div>

      ${
        sel
          ? `
      <div class="grid-asymmetric">
        <div class="card">
          <div class="card-head">
            <div>
              <h3>4-Tier Treatment Evolution &amp; Equity Audit — ${esc(sel.name)}</h3>
              <p class="card-sub"><strong>Outcome metric:</strong> ${esc(sel.outcome_metric)} · <strong>Why confidence is ${sel.data_confidence_pct}%:</strong> ${esc(sel.confidence_basis)}</p>
            </div>
            <span class="viz-tag">${esc(sel.category)}</span>
          </div>

          <div class="tier-grid-4">
            <div class="tier-card t-hist">
              <div class="tier-head"><span class="tier-title">1. Historical (${esc(sel.treatments.historical.era)})</span><span class="tier-pct">${sel.treatments.historical.outcome_pct}%</span></div>
              <div style="font-size:12.5px;color:var(--ink-secondary)">${esc(sel.treatments.historical.regimen)}</div>
              <div class="mono" style="font-size:10.5px;color:var(--ink-muted);margin-top:auto">${esc(sel.treatments.historical.cost_note)}</div>
            </div>
            <div class="tier-card t-hic">
              <div class="tier-head"><span class="tier-title">2. First-World Standard</span><span class="tier-pct">${sel.treatments.first_world.outcome_pct}%</span></div>
              <div style="font-size:12.5px;color:var(--ink-secondary)">${esc(sel.treatments.first_world.regimen)}</div>
              <div class="mono" style="font-size:10.5px;color:var(--teal);margin-top:auto">${esc(sel.treatments.first_world.cost_note)}</div>
            </div>
            <div class="tier-card t-mic">
              <div class="tier-head"><span class="tier-title">3. Top MIC Hospital</span><span class="tier-pct">${sel.treatments.top_mic_hospital.outcome_pct}%</span></div>
              <div style="font-size:12.5px;color:var(--ink-secondary)">${esc(sel.treatments.top_mic_hospital.regimen)}</div>
              <div class="mono" style="font-size:10.5px;color:var(--ochre);margin-top:auto">${esc(sel.treatments.top_mic_hospital.cost_note)}</div>
            </div>
            <div class="tier-card t-none">
              <div class="tier-head"><span class="tier-title">4. No-Option / Rural</span><span class="tier-pct">${sel.treatments.no_option_area.outcome_pct}%</span></div>
              <div style="font-size:12.5px;color:var(--ink-secondary)">${esc(sel.treatments.no_option_area.regimen)}</div>
              <div class="mono" style="font-size:10.5px;color:var(--terracotta);margin-top:auto">${esc(sel.treatments.no_option_area.cost_note)}</div>
            </div>
          </div>

          <div class="inspector-box" style="margin-top:16px">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
              <strong style="font-size:13.5px">Dig Into Primary Sources &amp; Registries</strong>
              <button class="btn secondary small" id="btn-flag-audit">Create Swarm Audit Packet for ${esc(sel.name)}</button>
            </div>
            <div style="font-size:12.5px;color:var(--ink-secondary);margin-top:6px">
              <div><strong>Epidemiology Source:</strong> ${esc(sel.sources.epi_citation)}</div>
              <div><strong>Landmark Clinical Reference:</strong> ${esc(sel.sources.landmark_citation)}</div>
            </div>
            <div class="source-links">
              <a class="source-chip" href="${esc(sel.sources.icd11_url)}" target="_blank" rel="noopener">WHO ICD-11: ${esc(sel.sources.icd11)} ↗</a>
              <a class="source-chip" href="${esc(sel.sources.epi_url)}" target="_blank" rel="noopener">Epidemiology / GBD Source ↗</a>
              <a class="source-chip" href="${esc(sel.sources.landmark_url)}" target="_blank" rel="noopener">Landmark Trial / PubMed ↗</a>
              <a class="source-chip" href="${esc(sel.sources.clinical_trials_url)}" target="_blank" rel="noopener">Live ClinicalTrials.gov ↗</a>
              ${sel.sources.orpha ? `<a class="source-chip" href="${esc(sel.sources.orpha_url)}" target="_blank" rel="noopener">Orphanet ORPHA:${esc(sel.sources.orpha)} ↗</a>` : ""}
              ${sel.sources.omim ? `<a class="source-chip" href="${esc(sel.sources.omim_url)}" target="_blank" rel="noopener">OMIM #${esc(sel.sources.omim)} ↗</a>` : ""}
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-head">
            <div>
              <h3>4-Tier Treatment Trajectory Slopegraph</h3>
              <p class="card-sub">Highlighted curve = <strong>${esc(sel.name)}</strong> against all ${list.length} sampled diseases in gray. Hover/click any curve to switch.</p>
            </div>
            <span class="viz-tag">D3 Connected Slopegraph</span>
          </div>
          <div id="viz-treatment-ladder" class="viz-box" style="min-height:310px"></div>
          <div style="margin-top:12px;font-size:12px;color:var(--ink-muted)">
            <strong>Reading the shape:</strong> Steep climb from <em>Historical</em> → <em>Top MIC</em> (e.g., CML, HIV, Hep C) signals a <strong>generic access victory</strong>. Steep jump ONLY at <em>1st-World</em> (e.g., SMA, Cystic Fibrosis) marks a <strong>patent/biologic affordability cliff</strong>. Flat bottom line across all 4 columns (ALS, FOP, FFI) marks an <strong>unsolved biology frontier</strong>.
          </div>
        </div>
      </div>
      `
          : ""
      }

      <div class="card">
        <div class="card-head">
          <div>
            <h3>Sampled Stratum Ledger (${sp.shown_count} Diseases Displayed)</h3>
            <p class="card-sub">Click any row to open its 4-tier treatment audit and clickable primary source links above.</p>
          </div>
          <span class="viz-tag">Progressive Tail Table</span>
        </div>
        <div class="data-table-wrap">
          <table class="atlas-table">
            <thead><tr><th>Disease</th><th>Occurrence</th><th>Confidence</th><th>Historical → 1st-World</th><th>Top MIC → No-Option</th><th>Primary IDs</th></tr></thead>
            <tbody>
              ${list
                .map(
                  (d) => `
                <tr data-dis="${d.id}" style="cursor:pointer;${sel && d.id === sel.id ? "background:rgba(26,107,109,0.08)" : ""}">
                  <td><strong>${esc(d.name)}</strong><div style="font-size:11px;color:var(--ink-muted)">${esc(d.category)}</div></td>
                  <td class="mono" style="font-size:11.5px">${esc(d.occurrence_ratio)}<div style="font-size:10.5px;color:var(--ink-muted)">${esc(d.global_cases_est)}</div></td>
                  <td class="mono">${d.data_confidence_pct}%</td>
                  <td class="mono" style="font-size:11.5px">${d.treatments.historical.outcome_pct}% → <strong style="color:var(--teal)">${d.treatments.first_world.outcome_pct}%</strong></td>
                  <td class="mono" style="font-size:11.5px"><span style="color:var(--ochre)">${d.treatments.top_mic_hospital.outcome_pct}%</span> · <span style="color:var(--terracotta)">${d.treatments.no_option_area.outcome_pct}%</span></td>
                  <td class="mono" style="font-size:11px">ICD ${esc(d.sources.icd11)}${d.sources.orpha ? " · ORPHA:" + esc(d.sources.orpha) : ""}</td>
                </tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;

    AtlasCharts.renderDiseaseSpectrum("#viz-disease-spectrum", sp, sel ? sel.id : null, (clicked) => {
      state.selectedDiseaseId = clicked.id;
      renderDiseasesChapter();
    });

    if (sel) {
      AtlasCharts.renderTreatmentEvolutionLadder("#viz-treatment-ladder", list, sel.id, (clicked) => {
        state.selectedDiseaseId = clicked.id;
        renderDiseasesChapter();
      });

      const auditBtn = document.getElementById("btn-flag-audit");
      if (auditBtn) {
        auditBtn.addEventListener("click", async () => {
          try {
            const res = await apiPost("/api/work-units/create", {
              title: `Verify prevalence CI & 4-tier care for ${sel.name} (ICD ${sel.sources.icd11})`,
              domain: "Rare Disease Swarm",
              type: "Source & Prevalence Audit",
              offline_required: sel.data_confidence_pct < 65,
              output_schema: "Disease_ID, Registry_Source_URL, MIC_Hospital_Cost, Rural_Availability_Score",
              summary: `Dig into ${sel.sources.epi_citation} and hospital formularies to tighten the ${sel.data_confidence_pct}% measurement confidence band.`,
            });
            state.atlas.work_units = res.work_units;
            state.selectedWorkUnitId = res.created.id;
            document.getElementById("stat-wu").textContent = res.work_units.length;
            auditBtn.textContent = `Added ${res.created.id} to Swarm!`;
            auditBtn.disabled = true;
          } catch (err) {
            showError(err.message);
          }
        });
      }
    }

    const reloadSpectrum = async (mode, cat, seed) => {
      state.diseaseMode = mode;
      state.diseaseCategory = cat;
      state.diseaseSeed = seed;
      try {
        state.diseaseSpectrum = await apiGet(
          `/api/diseases?mode=${encodeURIComponent(mode)}&category=${encodeURIComponent(cat)}&seed=${seed}`
        );
        renderDiseasesChapter();
      } catch (err) {
        showError(err.message);
      }
    };

    document.getElementById("sel-dis-mode").addEventListener("change", (e) =>
      reloadSpectrum(e.target.value, state.diseaseCategory, state.diseaseSeed)
    );
    document.getElementById("sel-dis-cat").addEventListener("change", (e) =>
      reloadSpectrum(state.diseaseMode, e.target.value, state.diseaseSeed)
    );
    document.getElementById("btn-dis-resample").addEventListener("click", () =>
      reloadSpectrum("stratified", state.diseaseCategory, state.diseaseSeed + 1)
    );

    el.querySelectorAll("tr[data-dis]").forEach((row) => {
      row.addEventListener("click", () => {
        state.selectedDiseaseId = row.dataset.dis;
        renderDiseasesChapter();
      });
    });
  }

  /* =====================================================================
   * CHAPTER 3: MOLECULES & AI CLINICAL BOTTLENECKS
   * ===================================================================== */
  function renderBottlenecksChapter() {
    const el = document.getElementById("view-bottlenecks");
    const b = state.bottleneckData;

    el.innerHTML = `
      <div class="story-lead">
        <div>
          <div class="story-kicker">CHAPTER 03 · AMDAHL'S LAW OF AI DRUG DISCOVERY</div>
          <h2>AI can cut what discovery costs — but the clinic still sets the clock.</h2>
          <p>Generative chemistry and AlphaFold-class models make target-to-lead work much faster (Insilico's <code>INS018_055</code> reached Phase I in ~18 months), yet <strong>Exscientia's DSP-1181</strong> was still dropped after Phase I. In the current scenario, launch time falls <strong>${b.delta.time_saved_pct}%</strong> (${b.baseline.total_years} → ${b.scenario.total_years} yrs) while capitalised cost falls <strong>${b.delta.cap_cost_saved_pct}%</strong>. Cost falls further than time because discovery through lead optimisation is ~38% of capitalised cost: many cheap programs failing early, compounding for a decade. Time is set by Phase I–III and review, which molecule design barely touches. <span class="mono" style="font-size:12px">Baseline: <a href="https://doi.org/10.1038/nrd3078" target="_blank" rel="noopener">Paul et al. 2010</a> · AI/reform multipliers are scenario assumptions.</span></p>
        </div>
        <div class="story-callout">
          <strong>Dominant Remaining Bottleneck</strong>
          <span style="font-family:var(--font-serif);font-size:18px;color:var(--terracotta)">${esc(b.delta.dominant_bottleneck)}</span>
          <div class="mono" style="font-size:12px;margin-top:4px">$${b.delta.dominant_bottleneck_cap_m}M risk-adjusted capitalized cost share</div>
        </div>
      </div>

      <div class="controls-panel">
        <div class="ctrl-group">
          <label>AI Discovery Adoption (2027–2028 Norm) <span class="mono" id="lbl-ai">${Math.round(state.aiAdoption * 100)}%</span></label>
          <input type="range" id="rng-ai" min="0" max="100" value="${Math.round(state.aiAdoption * 100)}">
        </div>
        <div class="ctrl-group">
          <label>Trial &amp; Regulatory Reform (Biomarkers, DCT, NAMs) <span class="mono" id="lbl-ref">${Math.round(state.trialReform * 100)}%</span></label>
          <input type="range" id="rng-ref" min="0" max="100" value="${Math.round(state.trialReform * 100)}">
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn secondary small" id="preset-base">2022 Baseline</button>
          <button class="btn small" id="preset-ai">2027–28 AI Discovery Only</button>
          <button class="btn secondary small" id="preset-both">AI + Trial &amp; FDA Reform</button>
        </div>
      </div>

      <div class="kpi-strip">
        <div class="kpi-box accent-teal">
          <div class="kpi-label">Time to Patient Launch</div>
          <div class="kpi-value">${b.scenario.total_years} yrs</div>
          <div class="kpi-note">vs ${b.baseline.total_years} yrs baseline (-${b.delta.time_saved_years}y / -${b.delta.time_saved_pct}%)</div>
        </div>
        <div class="kpi-box accent-terracotta">
          <div class="kpi-label">Risk-Adjusted Capitalized Cost</div>
          <div class="kpi-value">$${(b.scenario.total_cap_per_nme_m / 1000).toFixed(2)}B</div>
          <div class="kpi-note">vs $${(b.baseline.total_cap_per_nme_m / 1000).toFixed(2)}B baseline (-${b.delta.cap_cost_saved_pct}%)</div>
        </div>
        <div class="kpi-box accent-ochre">
          <div class="kpi-label">Clinical Success (Phase I → Launch)</div>
          <div class="kpi-value">${b.scenario.clinical_pos_pct}%</div>
          <div class="kpi-note">vs ${b.baseline.clinical_pos_pct}% baseline · Phase II = ~67% failure wall</div>
        </div>
        <div class="kpi-box accent-indigo">
          <div class="kpi-label">Out-of-Pocket R&amp;D per Approval</div>
          <div class="kpi-value">$${(b.scenario.total_oop_per_nme_m / 1000).toFixed(2)}B</div>
          <div class="kpi-note">Includes cost of failed sister candidates</div>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <h3>Clinical Attrition Funnel &amp; Amdahl's Law Timeline Flow</h3>
            <p class="card-sub">Traces 10,000 discovery programs through all 6 gates (stage costs and pass rates calibrated to Paul et al. 2010). Hover any stage or terracotta attrition stream for concrete real-world cost drivers.</p>
          </div>
          <span class="viz-tag">D3 Alluvial Sankey Flow</span>
        </div>
        <div id="viz-sankey" class="viz-box"></div>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <h3>Concrete Anchor Medicines — Formulas, Cost Drivers &amp; AI Reality Checks</h3>
            <p class="card-sub">Pareto Wave 1 corpus (${state.atlas.medicines.length} medicines). Click any card to simulate its price in the Affordability Cliff chapter. The dot after each price shows where it comes from (teal sourced · indigo derived · ochre estimate · red hypothetical); hover it for the source. US prices marked derived are CMS NADAC pharmacy acquisition costs for the cheapest version at a stated dose.</p>
          </div>
          <span class="viz-tag">Formula &amp; Modality Dossiers</span>
        </div>
        <div class="med-grid">
          ${state.atlas.medicines
            .map(
              (m) => `
            <article class="med-card ${m.id === state.selectedMedId ? "selected" : ""}" data-med="${m.id}">
              <div style="display:flex;justify-content:space-between;gap:6px;align-items:center">
                <span class="pill ${m.pillar === "traditional" ? "pill-sage" : "pill-teal"}">${esc(m.modality)}</span>
                <span class="mono" style="font-size:10.5px;color:var(--ink-muted)">CAS ${esc(m.cas)}</span>
              </div>
              <h4>${esc(m.name)}</h4>
              <div class="med-formula">${esc(m.formula)}</div>
              <div style="font-size:12px;color:var(--ink-muted);margin-top:2px">${esc(m.indication)} · <em>${esc(m.archetype)}</em></div>
              <div class="med-meta-row">
                <span>CoGS: <strong class="mono">${AtlasCharts.fmtUSD(m.estimated_cogs_usd_yr)}</strong></span>
                <span>US: <strong class="mono">${m.prices_usd_yr.USA ? AtlasCharts.fmtUSD(m.prices_usd_yr.USA) : "Failed"}</strong>${provDot(m.id, "prices_usd_yr.USA")}</span>
                <span>IND: <strong class="mono">${m.prices_usd_yr.IND ? AtlasCharts.fmtUSD(m.prices_usd_yr.IND) : "—"}</strong>${provDot(m.id, "prices_usd_yr.IND")}</span>
              </div>
              <p style="margin:6px 0 0;font-size:12.5px;color:var(--ink-secondary)"><strong>AI &amp; Cost Reality:</strong> ${esc(m.ai_impact_note)}</p>
            </article>`
            )
            .join("")}
        </div>
      </div>
    `;

    AtlasCharts.renderBottleneckSankey("#viz-sankey", b);

    const updateSim = async (aiVal, refVal) => {
      state.aiAdoption = aiVal;
      state.trialReform = refVal;
      try {
        state.bottleneckData = await apiGet(`/api/bottleneck?ai=${aiVal.toFixed(2)}&reform=${refVal.toFixed(2)}`);
        renderBottlenecksChapter();
      } catch (err) {
        showError(err.message);
      }
    };

    document.getElementById("rng-ai").addEventListener("change", (e) => updateSim(Number(e.target.value) / 100, state.trialReform));
    document.getElementById("rng-ref").addEventListener("change", (e) => updateSim(state.aiAdoption, Number(e.target.value) / 100));
    document.getElementById("rng-ai").addEventListener("input", (e) => {
      document.getElementById("lbl-ai").textContent = e.target.value + "%";
    });
    document.getElementById("rng-ref").addEventListener("input", (e) => {
      document.getElementById("lbl-ref").textContent = e.target.value + "%";
    });

    document.getElementById("preset-base").addEventListener("click", () => updateSim(0.0, 0.0));
    document.getElementById("preset-ai").addEventListener("click", () => updateSim(0.85, 0.0));
    document.getElementById("preset-both").addEventListener("click", () => updateSim(0.95, 0.85));

    el.querySelectorAll(".med-card").forEach((card) => {
      card.addEventListener("click", async () => {
        const med = state.atlas.medicines.find((m) => m.id === card.dataset.med);
        if (!med) return;
        state.selectedMedId = med.id;
        if (med.prices_usd_yr.USA > 0) {
          state.priceUSD = med.prices_usd_yr.USA;
          state.affordabilityData = await apiGet(
            `/api/affordability?price=${state.priceUSD}&threshold=${state.catastrophicPct}&shield=${state.insuranceShield}&medicine_id=${med.id}`
          );
          switchChapter("economics");
        }
      });
    });
  }

  /* =====================================================================
   * CHAPTER 3: GLOBAL PRICING & AFFORDABILITY CLIFF
   * ===================================================================== */
  // KPI value + note for one country row (handles "no local price" rows)
  function kpiCountry(row) {
    if (!row) return `<div class="kpi-value">—</div>`;
    if (row.price_source === "missing") {
      return `<div class="kpi-value">—</div><div class="kpi-note">No local price on file for this drug</div>`;
    }
    return `<div class="kpi-value">${row.excluded_pct.toFixed(1)}%</div>
      <div class="kpi-note">${fmtPeople(row.excluded_m)} of ${fmtPeople(row.pop_m)} · Eff. OOP ${AtlasCharts.fmtUSD(row.effective_oop_usd)}/yr</div>`;
  }

  function renderEconomicsChapter() {
    const el = document.getElementById("view-economics");
    const aff = state.affordabilityData;
    const indiaRow = aff.countries.find((c) => c.iso === "IND");
    const usaRow = aff.countries.find((c) => c.iso === "USA");
    const ngaRow = aff.countries.find((c) => c.iso === "NGA");

    // Log slider maps 0..1000 -> $10 .. $2,200,000
    const priceToSlider = (p) => Math.round(((Math.log10(Math.max(10, p)) - 1) / (Math.log10(2200000) - 1)) * 1000);
    const sliderToPrice = (s) => Math.round(Math.pow(10, 1 + (s / 1000) * (Math.log10(2200000) - 1)));

    el.innerHTML = `
      <div class="story-lead">
        <div>
          <div class="story-kicker">CHAPTER 04 · THE GLOBAL AFFORDABILITY CLIFF &amp; PHARMACY ANATOMY</div>
          <h2>${aff.pricing_mode === "local"
            ? `At local ${esc(aff.medicine_name)} prices, ${fmtPeople(aff.total_excluded_m)} of ${fmtPeople(aff.total_modeled_pop_m)} people would be priced out.`
            : `At ${AtlasCharts.fmtUSD(aff.annual_price_usd)}/year everywhere, ${fmtPeople(aff.total_excluded_m)} of ${fmtPeople(aff.total_modeled_pop_m)} people would be priced out.`}</h2>
          <p>Using household income or consumption distributions (log-normal fitted to World Bank PIP medians &amp; Gini, converted at market exchange rates — the same way drug prices are converted; hover a country for sources) combined with each country's out-of-pocket (OOP) pharmaceutical share, watch the catastrophic-spending cliff sweep across 10 countries. Pick a medicine to model each country at <strong>its own local price</strong>; move the price slider to ask “what if every country paid <strong>$X</strong>?” Counts are people in households that could not pay <em>if they needed</em> the drug — not patients, and not scaled up to the world.</p>
        </div>
        <div class="story-callout">
          <strong>Key Policy Contrast</strong>
          In the US, patients paying coinsurance often pay off an inflated <em>list price</em> while PBMs collect ~34% confidential rebates. In India and Nigeria, where most medicine spending is out of pocket, a price around $1,000/yr already excludes most households (Nigeria passes that point near $500/yr) unless generics, Section 3(d), or voluntary licences intervene.
        </div>
      </div>

      <div class="controls-panel">
        <div class="ctrl-group">
          <label>Quick Anchor Medicine Preset</label>
          <select id="sel-med-price">
            <option value="">— Custom Treatment Price —</option>
            ${state.atlas.medicines
              .filter((m) => m.prices_usd_yr.USA > 0)
              .map(
                (m) =>
                  `<option value="${m.id}" ${m.id === state.selectedMedId ? "selected" : ""}>${esc(m.name)} (US ${AtlasCharts.fmtUSD(m.prices_usd_yr.USA)} / IND ${AtlasCharts.fmtUSD(m.prices_usd_yr.IND)})</option>`
              )
              .join("")}
          </select>
        </div>
        <div class="ctrl-group">
          <label>${aff.pricing_mode === "local" ? "Uniform Price (moving it switches off local prices)" : "Uniform Price in Every Country ($X, Log Scale)"} <span class="mono" id="lbl-price">${AtlasCharts.fmtUSD(state.priceUSD)}/yr</span></label>
          <input type="range" id="rng-price" min="0" max="1000" value="${priceToSlider(state.priceUSD)}">
        </div>
        <div class="ctrl-group">
          <label>Insurance / Public Shield <span class="mono" id="lbl-shield">${Math.round(state.insuranceShield * 100)}%</span></label>
          <input type="range" id="rng-shield" min="0" max="100" value="${Math.round(state.insuranceShield * 100)}">
        </div>
        <div class="ctrl-group">
          <label>Catastrophic Spending Cutoff <span class="mono" id="lbl-thresh">${Math.round(state.catastrophicPct * 100)}% income</span></label>
          <input type="range" id="rng-thresh" min="5" max="45" value="${Math.round(state.catastrophicPct * 100)}">
        </div>
      </div>

      <div class="kpi-strip">
        <div class="kpi-box accent-terracotta">
          <div class="kpi-label">Excluded · ${aff.pricing_mode === "local" ? `${aff.countries_with_local_price} Countries With a Local Price` : "10 Modelled Countries"}</div>
          <div class="kpi-value">${fmtPeople(aff.total_excluded_m)}</div>
          <div class="kpi-note">${aff.total_excluded_pct}% of ${(aff.total_modeled_pop_m / 1000).toFixed(2)}B · ${aff.pricing_mode === "local" ? `local prices for ${aff.countries_with_local_price}/10 countries` : "uniform price"}</div>
        </div>
        <div class="kpi-box accent-indigo">
          <div class="kpi-label">United States Excluded</div>
          ${kpiCountry(usaRow)}
        </div>
        <div class="kpi-box accent-ochre">
          <div class="kpi-label">India Excluded (${indiaRow ? Math.round(indiaRow.oop_share * 100) : "—"}% OOP)</div>
          ${kpiCountry(indiaRow)}
        </div>
        <div class="kpi-box accent-sage">
          <div class="kpi-label">Nigeria Excluded (${ngaRow ? Math.round(ngaRow.oop_share * 100) : "—"}% OOP)</div>
          ${kpiCountry(ngaRow)}
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <h3>Country Income Density Ridgelines &amp; Affordability Cliff</h3>
            <p class="card-sub">Terracotta = households facing catastrophic spend (> ${Math.round(state.catastrophicPct * 100)}% of annual income). Teal = households able to afford treatment. Hover any ridge for regime details.</p>
          </div>
          <span class="viz-tag">D3 Ridgeline Joyplot</span>
        </div>
        <div id="viz-ridgeline" class="viz-box"></div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-head">
            <div>
              <h3>Where Does Every $100 of Pharmacy Price Go?</h3>
              <p class="card-sub">Comparing US PBM rebate distortion vs India retail markups vs UK/EU single-payer vs Cost-Plus.</p>
            </div>
            <span class="viz-tag">D3 Proportional Ribbon</span>
          </div>
          <div id="viz-chains" class="viz-box" style="min-height:285px"></div>
        </div>

        <div class="card">
          <div class="card-head">
            <div>
              <h3>CoGS vs India Price vs US Price vs Patent Thicket</h3>
              <p class="card-sub">Hover any trajectory to trace a single molecule across 5 axes (Teal = Small Molecule, Ochre = Biologic/Peptide, Terracotta = Gene/CRISPR).</p>
            </div>
            <span class="viz-tag">D3 Parallel Coordinates</span>
          </div>
          <div id="viz-parcoords" class="viz-box" style="min-height:320px"></div>
        </div>
      </div>
    `;

    AtlasCharts.renderAffordabilityRidgeline("#viz-ridgeline", aff);
    AtlasCharts.renderPharmacyChains("#viz-chains", state.atlas.pharmacy_chains);
    AtlasCharts.renderPricingParallelCoords("#viz-parcoords", state.atlas.medicines);

    const refreshAff = async (price, thresh, shield, medId) => {
      state.priceUSD = price;
      state.catastrophicPct = thresh;
      state.insuranceShield = shield;
      state.selectedMedId = medId;
      try {
        const q = `/api/affordability?price=${price}&threshold=${thresh.toFixed(2)}&shield=${shield.toFixed(2)}${medId ? "&medicine_id=" + encodeURIComponent(medId) : ""}`;
        state.affordabilityData = await apiGet(q);
        renderEconomicsChapter();
      } catch (err) {
        showError(err.message);
      }
    };

    document.getElementById("sel-med-price").addEventListener("change", (e) => {
      const med = state.atlas.medicines.find((m) => m.id === e.target.value);
      if (med) refreshAff(med.prices_usd_yr.USA, state.catastrophicPct, state.insuranceShield, med.id);
    });
    document.getElementById("rng-price").addEventListener("input", (e) => {
      document.getElementById("lbl-price").textContent = AtlasCharts.fmtUSD(sliderToPrice(Number(e.target.value))) + "/yr";
    });
    document.getElementById("rng-price").addEventListener("change", (e) => {
      refreshAff(sliderToPrice(Number(e.target.value)), state.catastrophicPct, state.insuranceShield, "");
    });
    document.getElementById("rng-shield").addEventListener("input", (e) => {
      document.getElementById("lbl-shield").textContent = e.target.value + "%";
    });
    document.getElementById("rng-shield").addEventListener("change", (e) => {
      refreshAff(state.priceUSD, state.catastrophicPct, Number(e.target.value) / 100, state.selectedMedId);
    });
    document.getElementById("rng-thresh").addEventListener("input", (e) => {
      document.getElementById("lbl-thresh").textContent = e.target.value + "% income";
    });
    document.getElementById("rng-thresh").addEventListener("change", (e) => {
      refreshAff(state.priceUSD, Number(e.target.value) / 100, state.insuranceShield, state.selectedMedId);
    });
  }

  /* =====================================================================
   * CHAPTER 4: LEGAL, PATENT THICKETS & GEOGRAPHY
   * ===================================================================== */
  function renderLegalChapter() {
    const el = document.getElementById("view-legal");
    const a = state.atlas;

    el.innerHTML = `
      <div class="story-lead">
        <div>
          <div class="story-kicker">CHAPTER 05 · PATENT THICKETS, EVERGREENING &amp; LEGAL DIVERGENCE</div>
          <h2>Before US generics arrived, the same molecule cost ~$142,000 a year in the US and ~$320 in India — purely due to IP law.</h2>
          <p>Original drug innovation rests on 1–4 <strong>primary composition-of-matter patents</strong>. Real-world monopoly extensions come from <em>secondary patent thickets</em> (formulations, salts, pen devices, manufacturing steps). Compare how US patent thickets extended Humira's monopoly to 20 years while India's <strong>Section 3(d)</strong> and <strong>Section 84 Compulsory Licensing</strong> collapsed Imatinib and Sorafenib prices by 97%+.</p>
        </div>
        <div class="story-callout">
          <strong>2026: semaglutide goes generic in India</strong>
          Semaglutide's Indian patent expired on <b>20 March 2026</b>; Indian makers launched copies the next day at prices reported up to 90% lower, and Novo Nordisk cut its Indian prices by up to 48% (<a href="https://www.businesstoday.in/industry/pharma/story/indias-weight-loss-drug-moment-what-happens-when-semaglutide-goes-generic-521612-2026-03-20" target="_blank" rel="noopener">Business Today</a>). US exclusivity runs to about 2031–2032.
          <br><a href="/medicine-atlas/playback/india-patents" target="_blank" rel="noopener">Playback: how India said no to medicine patents ↗</a> · <a href="https://manufacturing-atlas.aih2o.workers.dev/cliffs.html" target="_blank" rel="noopener">Patent-cliff calendar for 21 big medicines ↗</a>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <h3>Patent Thicket Beeswarm &amp; Cross-Country Exclusivity Dumbbell</h3>
            <p class="card-sub">Each dot is one patent in a hand-compiled count per category: estimates, not yet linked to individual patent numbers (the FDA Orange Book refuses this server, so the counts wait for a browser download; see the Provenance Ledger). The monopoly years on the right were checked on 2026-12-10 against dated approvals and first-copy launches for Humira, Lantus, Gleevec, semaglutide (India) and Casgevy. Teal = core molecule; warm inks = secondary evergreening shield. Right side shows resulting monopoly years in India vs EU vs US.</p>
          </div>
          <span class="viz-tag">D3 Force Beeswarm + Dumbbell</span>
        </div>
        <div class="legend-row">
          <span class="legend-item"><span class="swatch circle" style="background:#1A6B6D"></span>Primary Composition</span>
          <span class="legend-item"><span class="swatch circle" style="background:#B58129"></span>Formulation / Salt</span>
          <span class="legend-item"><span class="swatch circle" style="background:#445B7E"></span>Method of Use</span>
          <span class="legend-item"><span class="swatch circle" style="background:#7E6752"></span>Manufacturing Process</span>
          <span class="legend-item"><span class="swatch circle" style="background:#C0553A"></span>Delivery Device / Pen</span>
        </div>
        <div id="viz-beeswarm" class="viz-box"></div>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <h3>Six-Jurisdiction Legal &amp; Regulatory Regime Matrix</h3>
            <p class="card-sub">How statutory patent bars, data exclusivity, Bolar exemptions, and price-control law diverge across major pharmaceutical blocs.</p>
          </div>
          <span class="viz-tag">Comparative IP Law</span>
        </div>
        <div class="data-table-wrap">
          <table class="atlas-table">
            <thead>
              <tr>
                <th>Jurisdiction</th>
                <th>Patent Term</th>
                <th>Data Exclusivity</th>
                <th>Evergreening Barrier</th>
                <th>Price Control Mechanism</th>
                <th>Compulsory License</th>
                <th>Primary Access Friction</th>
              </tr>
            </thead>
            <tbody>
              ${a.legal_regimes
                .map(
                  (r) => `
                <tr>
                  <td><strong>${esc(r.jurisdiction)}</strong></td>
                  <td class="mono" style="font-size:11.5px">${esc(r.primary_term)}</td>
                  <td>${esc(r.data_exclusivity)}</td>
                  <td><span class="pill ${r.evergreening_barrier.includes("Very High") ? "pill-sage" : r.evergreening_barrier.includes("Low") ? "pill-terracotta" : "pill-ochre"}">${esc(r.evergreening_barrier)}</span></td>
                  <td>${esc(r.price_control)}</td>
                  <td style="font-size:12px">${esc(r.compulsory_license)}</td>
                  <td style="color:var(--ink-secondary)">${esc(r.key_friction)}</td>
                </tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;

    AtlasCharts.renderPatentBeeswarm("#viz-beeswarm", a.patent_thickets);
  }

  /* =====================================================================
   * CHAPTER 5: SETI@HOME BIO SWARM & WORK-UNIT ORCHESTRATOR
   * ===================================================================== */
  function renderSwarmChapter() {
    const el = document.getElementById("view-swarm");
    const wus = state.atlas.work_units;
    const sel = wus.find((w) => w.id === state.selectedWorkUnitId) || wus[0];
    const verifiedCount = wus.filter((w) => w.status === "verified").length;
    const inProgCount = wus.filter((w) => w.status === "in_progress").length;

    el.innerHTML = `
      <div class="story-lead">
        <div>
          <div class="story-kicker">CHAPTER 06 · SETI@HOME + GRH-STYLE PROOF DISSECTION FOR BIOLOGY</div>
          <h2>Decompose monumental medicine &amp; rare-disease problems into atomic, quorum-verified packets.</h2>
          <p>Just as volunteers dissect massive mathematical proofs online or donate compute to SETI@home / Folding@home, rare-disease drug repurposing, patent-thicket audits, trial red-flag detection, and local pharmacy receipt verification can be broken into bounded 30–90 minute <strong>Atomic Work Units</strong> with deterministic JSON outputs and peer quorum (≥2).</p>
        </div>
        <div class="story-callout">
          <strong>Live SQLite Orchestrator</strong>
          Claim, verify, or propose new work units below — every action persists to <code>main/data/medicineatlas.db</code>. Dashed terracotta halos flag <strong>offline physical-world work</strong> that cannot be scraped online.
        </div>
      </div>

      <div class="kpi-strip">
        <div class="kpi-box accent-indigo"><div class="kpi-label">Total Work Units</div><div class="kpi-value">${wus.length}</div><div class="kpi-note">Interconnected verification DAG</div></div>
        <div class="kpi-box accent-ochre"><div class="kpi-label">In Progress</div><div class="kpi-value">${inProgCount}</div><div class="kpi-note">Active contributor sessions</div></div>
        <div class="kpi-box accent-sage"><div class="kpi-label">Quorum Verified</div><div class="kpi-value">${verifiedCount}</div><div class="kpi-note">Passed independent review</div></div>
        <div class="kpi-box accent-terracotta"><div class="kpi-label">Offline Field Packets</div><div class="kpi-value">${wus.filter((w) => w.offline_required).length}</div><div class="kpi-note">Data not available online</div></div>
      </div>

      <div class="grid-asymmetric">
        <div class="card">
          <div class="card-head">
            <div>
              <h3>Collaborative Work-Unit Dependency Graph</h3>
              <p class="card-sub">Drag nodes to explore; click any node to claim, verify quorum, or inspect its deterministic output schema.</p>
            </div>
            <span class="viz-tag">D3 Force-Directed DAG</span>
          </div>
          <div class="legend-row">
            <span class="legend-item"><span class="swatch circle" style="background:#445B7E"></span>Open Packet</span>
            <span class="legend-item"><span class="swatch circle" style="background:#B58129"></span>In Progress</span>
            <span class="legend-item"><span class="swatch circle" style="background:#4B7957"></span>Quorum Verified</span>
            <span class="legend-item"><span class="swatch circle" style="border:2px dashed #C0553A;background:transparent"></span>Offline Field Work Needed</span>
          </div>
          <div id="viz-dag" class="viz-box"></div>
        </div>

        <div class="card">
          <div class="card-head">
            <div>
              <h3>Packet Inspector &amp; Live Quorum Controls</h3>
              <p class="card-sub">Asymmetric verification: hard to produce, cheap for peers to verify.</p>
            </div>
            <span class="viz-tag">${esc(sel.id)}</span>
          </div>
          <div class="inspector-box" style="margin-bottom:16px">
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">
              <span class="pill pill-indigo">${esc(sel.domain)}</span>
              <span class="pill pill-teal">${esc(sel.type)}</span>
              ${sel.offline_required ? '<span class="pill pill-terracotta">OFFLINE FIELD WORK</span>' : '<span class="pill pill-sage">ONLINE / COMPUTE</span>'}
            </div>
            <h4>${esc(sel.title)}</h4>
            <p style="font-size:13.5px;color:var(--ink-secondary);margin:0 0 10px">${esc(sel.summary)}</p>
            <div class="mono" style="font-size:11.5px;background:var(--bg-surface);padding:8px 10px;border-radius:5px;border:1px solid var(--border-hairline);margin-bottom:10px">
              <strong>Schema:</strong> ${esc(sel.output_schema)}
            </div>
            <div style="font-size:12.5px;display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:12px">
              <div>Status: <strong>${esc(sel.status.toUpperCase())}</strong></div>
              <div>Quorum: <strong class="mono">${sel.quorum_done} / ${sel.quorum_needed}</strong></div>
              <div>Verifiability: <strong class="mono">${sel.verifiability}/100</strong></div>
              <div>Claimed by: <strong>${esc(sel.claimed_by || "Unassigned")}</strong></div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
              <input type="text" id="wu-handle" value="volunteer-node-1" style="flex:1;min-width:130px">
              <button class="btn small" id="btn-wu-claim">Claim</button>
              <button class="btn small" style="background:var(--sage);border-color:var(--sage)" id="btn-wu-verify">+1 Verify</button>
              <button class="btn secondary small" id="btn-wu-reopen">Reset</button>
            </div>
          </div>

          <h4 style="font-family:var(--font-serif);margin:12px 0 8px;font-size:17px">Propose New Atomic Work Unit</h4>
          <form id="wu-create-form" class="form-stack">
            <input type="text" id="new-wu-title" placeholder="Bounded task title (e.g., Audit 20 orphan drug prices in Brazil)">
            <div class="form-row">
              <select id="new-wu-domain">
                <option>Rare Disease Swarm</option>
                <option>Clinical Trials</option>
                <option>Legal &amp; IP</option>
                <option>Pricing &amp; Access</option>
                <option>Traditional (5%)</option>
              </select>
              <input type="text" id="new-wu-deps" placeholder="Depends on (e.g., WU-01)">
            </div>
            <input type="text" id="new-wu-schema" placeholder="Deterministic JSON columns (e.g., Drug, Price, Source_URL)">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <label style="font-size:12px;display:flex;gap:6px;align-items:center"><input type="checkbox" id="new-wu-offline"> Requires offline field collection</label>
              <button type="submit" class="btn small">Add to DAG</button>
            </div>
          </form>
        </div>
      </div>
    `;

    AtlasCharts.renderSwarmDAG("#viz-dag", wus, sel.id, (clicked) => {
      state.selectedWorkUnitId = clicked.id;
      renderSwarmChapter();
    });

    const act = async (action) => {
      try {
        const res = await apiPost("/api/work-units/action", {
          id: sel.id,
          action,
          contributor: document.getElementById("wu-handle").value,
        });
        state.atlas.work_units = res.work_units;
        document.getElementById("stat-wu").textContent = res.work_units.length;
        renderSwarmChapter();
      } catch (err) {
        showError(err.message);
      }
    };

    document.getElementById("btn-wu-claim").addEventListener("click", () => act("claim"));
    document.getElementById("btn-wu-verify").addEventListener("click", () => act("verify"));
    document.getElementById("btn-wu-reopen").addEventListener("click", () => act("reopen"));

    document.getElementById("wu-create-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const title = document.getElementById("new-wu-title").value.trim();
      if (!title) return;
      try {
        const res = await apiPost("/api/work-units/create", {
          title,
          domain: document.getElementById("new-wu-domain").value,
          depends_on: document.getElementById("new-wu-deps").value,
          output_schema: document.getElementById("new-wu-schema").value || "Entity_ID, Metric, Source_URL",
          offline_required: document.getElementById("new-wu-offline").checked,
        });
        state.atlas.work_units = res.work_units;
        state.selectedWorkUnitId = res.created.id;
        document.getElementById("stat-wu").textContent = res.work_units.length;
        renderSwarmChapter();
      } catch (err) {
        showError(err.message);
      }
    });
  }

  /* =====================================================================
   * CHAPTER 6: TRADITIONAL & PLACEBO SCIENCE (STRICT 5% BUDGET)
   * ===================================================================== */
  function renderTraditionalChapter() {
    const el = document.getElementById("view-traditional");
    const entries = state.atlas.traditional_entries;
    const sel = entries.find((e) => e.id === state.selectedTradId) || entries[0];

    el.innerHTML = `
      <div class="story-lead">
        <div>
          <div class="story-kicker">CHAPTER 07 · THE 5% MECHANISTIC TRADITIONAL &amp; PLACEBO SLICE</div>
          <h2>Why do we feel certain traditional methods work? Decomposing chemistry from ritual.</h2>
          <p>MedicineAtlas allocates a strict <strong>5% epistemic budget</strong> to Ayurveda, Indian traditional systems, and Placebo Neurobiology. Rather than blindly validating or dismissing claims, every method is decomposed into four scientific buckets: <strong>Active Phytochemicals</strong>, <strong>Pharmacokinetic Bioenhancers</strong>, <strong>Lifestyle/Diet Co-interventions</strong>, and <strong>Placebo &amp; Ritual Neurobiology</strong> (where Homeopathy sits entirely).</p>
        </div>
        <div class="story-callout" style="border-left-color:var(--sage)">
          <strong>Epistemic Stance on Homeopathy</strong>
          Ultra-high dilutions (>12C) contain zero active molecules. Yet people genuinely report relief because <strong>placebo neurobiology is physically real</strong>: expectation triggers measurable endogenous μ-opioids, endocannabinoids (CB1), and dopamine — alongside therapeutic listening and regression to the mean.
        </div>
      </div>

      <div class="grid-asymmetric">
        <div class="card">
          <div class="card-head">
            <div>
              <h3>Formulation → Mechanistic Pathway Radial Flow</h3>
              <p class="card-sub">Ribbon thickness shows estimated share of perceived effect across the 4 buckets. Click any node on the left for its full scientific &amp; caveat dossier.</p>
            </div>
            <span class="viz-tag">D3 Radial Bipartite Flow</span>
          </div>
          <div id="viz-trad" class="viz-box"></div>
        </div>

        <div class="card">
          <div class="card-head">
            <div>
              <h3>Mechanistic Audit Dossier</h3>
              <p class="card-sub">Separating validated pharmacology from PAINS artifacts &amp; placebo.</p>
            </div>
            <span class="viz-tag">Grade ${esc(sel.grade_tier)}</span>
          </div>
          <div class="inspector-box">
            <h4>${esc(sel.traditional_name)}</h4>
            <div class="mono" style="font-size:11.5px;color:var(--teal);margin-bottom:6px">${esc(sel.phytochemical)}</div>
            <div style="font-size:12.5px;color:var(--ink-muted);margin-bottom:10px"><strong>Target / Pathway:</strong> ${esc(sel.target_pathway)} · <strong>Evidence:</strong> ${esc(sel.evidence_grade)}</div>
            <div class="mini-bar-track">
              <div style="width:${sel.effect_buckets.active_pharma}%;background:var(--teal)" title="Active Phytochemical"></div>
              <div style="width:${sel.effect_buckets.bioenhancer_matrix}%;background:var(--ochre)" title="Bioenhancer/Matrix"></div>
              <div style="width:${sel.effect_buckets.lifestyle_co}%;background:var(--indigo)" title="Lifestyle Confounder"></div>
              <div style="width:${sel.effect_buckets.placebo_ritual}%;background:var(--terracotta)" title="Placebo/Ritual"></div>
            </div>
            <div class="mono" style="font-size:11px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;margin-bottom:12px">
              <span style="color:var(--teal)">Active ${sel.effect_buckets.active_pharma}%</span>
              <span style="color:var(--ochre)">Bioenhancer ${sel.effect_buckets.bioenhancer_matrix}%</span>
              <span style="color:var(--indigo)">Lifestyle ${sel.effect_buckets.lifestyle_co}%</span>
              <span style="color:var(--terracotta)">Placebo ${sel.effect_buckets.placebo_ritual}%</span>
            </div>
            <p style="font-size:13.5px;margin:0 0 10px"><strong>Why it feels like it works:</strong> ${esc(sel.why_it_feels_like_it_works)}</p>
            <div style="background:var(--terracotta-soft);border-left:3px solid var(--terracotta);padding:9px 11px;border-radius:4px;font-size:12.5px;color:#6E2614">
              <strong>Critical Scientific Caveat:</strong> ${esc(sel.caveat)}
            </div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <h3>Comparative Evidence &amp; 4-Bucket Matrix (Ayurveda + Placebo Benchmark)</h3>
            <p class="card-sub">Click any row to highlight it in the inspector above.</p>
          </div>
          <span class="viz-tag">5% Epistemic Cap</span>
        </div>
        <div class="data-table-wrap">
          <table class="atlas-table">
            <thead><tr><th>Formulation / Method</th><th>Active Compound</th><th>Evidence Tier</th><th>Active / Matrix / Lifestyle / Placebo</th><th>Key Lesson</th></tr></thead>
            <tbody>
              ${entries
                .map(
                  (e) => `
                <tr data-trad="${e.id}" style="cursor:pointer;${e.id === sel.id ? "background:rgba(26,107,109,0.08)" : ""}">
                  <td><strong>${esc(e.traditional_name)}</strong></td>
                  <td class="mono" style="font-size:11.5px">${esc(e.phytochemical)}</td>
                  <td><span class="pill ${e.grade_tier === "A" ? "pill-teal" : e.grade_tier === "Placebo" ? "pill-terracotta" : "pill-sage"}">${esc(e.grade_tier)} · ${esc(e.evidence_grade.split("(")[0])}</span></td>
                  <td class="mono" style="font-size:11.5px">${e.effect_buckets.active_pharma}% / ${e.effect_buckets.bioenhancer_matrix}% / ${e.effect_buckets.lifestyle_co}% / ${e.effect_buckets.placebo_ritual}%</td>
                  <td style="font-size:12.5px;color:var(--ink-secondary)">${esc(e.caveat)}</td>
                </tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;

    AtlasCharts.renderTraditionalRadial("#viz-trad", entries, (item) => {
      state.selectedTradId = item.id;
      renderTraditionalChapter();
    });

    el.querySelectorAll("tr[data-trad]").forEach((row) => {
      row.addEventListener("click", () => {
        state.selectedTradId = row.dataset.trad;
        renderTraditionalChapter();
      });
    });
  }

  /* =====================================================================
   * CHAPTER 7: IMPOSSIBLE TO CROWDSOURCE & WHERE REAL MARKETS EXIST
   * ===================================================================== */
  function renderMarketsChapter() {
    const el = document.getElementById("view-markets");
    const gaps = state.atlas.market_gaps;
    const sel = gaps.find((g) => g.id === state.selectedGapId) || gaps[0];
    const walls = gaps.filter((g) => g.zone !== "crowd_ready");

    el.innerHTML = `
      <div class="story-lead">
        <div>
          <div class="story-kicker">CHAPTER 08 · THE CROWDSOURCING FRONTIER &amp; REAL MARKET OPPORTUNITIES</div>
          <h2>Where volunteer swarms hit physical &amp; legal walls — and why real markets exist there.</h2>
          <p>Online volunteers can map patents, audit trials, collect pharmacy bills, and run docking packets at near-zero cost. Yet <strong>10 massive pharmaceutical bottlenecks</strong> remain difficult or legally impossible to crowdsource today (GLP toxicology, sterile cGMP viral vectors, Phase III patient recruitment, privacy-locked EHRs, and unpublished negative-result dark matter). Every wall defines a high-value commercial or institutional market.</p>
        </div>
        <div class="story-callout">
          <strong>Strategic Rule for MedicineAtlas</strong>
          Use the <strong>Swarm (Green Voronoi Zone)</strong> to map the entire information &amp; hypothesis space for free; direct capital, cloud-lab bounties, and future ventures squarely at the <strong>Terracotta/Ochre Market Walls</strong>.
        </div>
      </div>

      <div class="grid-asymmetric">
        <div class="card">
          <div class="card-head">
            <div>
              <h3>Crowdsourcing Feasibility vs. Market Value Voronoi Landscape</h3>
              <p class="card-sub">Click any Voronoi territory to inspect why crowds cannot cross the wall and what specific business/utility market exists.</p>
            </div>
            <span class="viz-tag">D3 Delaunay Voronoi</span>
          </div>
          <div id="viz-voronoi" class="viz-box"></div>
        </div>

        <div class="card">
          <div class="card-head">
            <div>
              <h3>Market-Gap Deep Dive</h3>
              <p class="card-sub">Physical, legal, privacy, or capital barrier analysis.</p>
            </div>
            <span class="viz-tag">${sel.zone === "crowd_ready" ? "SWARM READY" : "MARKET WALL"}</span>
          </div>
          <div class="inspector-box">
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">
              <span class="pill ${sel.zone === "impossible_market" ? "pill-terracotta" : sel.zone === "hard_market" ? "pill-ochre" : "pill-sage"}">${esc(sel.capital_intensity)}</span>
              <span class="pill pill-indigo">Feasibility ${sel.crowd_feasibility}/100</span>
              <span class="pill pill-teal">Market Value ${sel.market_value}/100</span>
            </div>
            <h4>${esc(sel.name)}</h4>
            <p style="font-size:13px;margin:0 0 8px"><strong>Core Structural Wall:</strong> ${esc(sel.barrier)}</p>
            <p style="font-size:13.5px;color:var(--ink-secondary);margin:0 0 12px"><strong>Why Crowds Alone Fail Here:</strong> ${esc(sel.why_not_crowd)}</p>
            <div style="background:var(--teal-soft);border-left:3px solid var(--teal);padding:10px 12px;border-radius:4px;font-size:13px;color:#114648">
              <strong>Market Opportunity That Exists:</strong><br>${esc(sel.market_opportunity)}
            </div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <h3>The 10 Structural Walls (Difficult or Impossible to Crowdsource Today)</h3>
            <p class="card-sub">Click any row to focus its Voronoi territory above.</p>
          </div>
          <span class="viz-tag">Venture &amp; Policy Map</span>
        </div>
        <div class="data-table-wrap">
          <table class="atlas-table">
            <thead><tr><th>Problem Space</th><th>Crowd Score</th><th>Market Value</th><th>Capital / Wall</th><th>Why Crowds Hit a Wall</th><th>Real Market Opportunity</th></tr></thead>
            <tbody>
              ${walls
                .map(
                  (g) => `
                <tr data-gap="${g.id}" style="cursor:pointer;${g.id === sel.id ? "background:rgba(192,85,58,0.08)" : ""}">
                  <td><strong>${esc(g.name)}</strong></td>
                  <td class="mono">${g.crowd_feasibility}/100</td>
                  <td class="mono" style="color:var(--teal);font-weight:600">${g.market_value}/100</td>
                  <td><span class="pill ${g.zone === "impossible_market" ? "pill-terracotta" : "pill-ochre"}">${esc(g.capital_intensity)}</span></td>
                  <td style="font-size:12.5px;color:var(--ink-secondary)">${esc(g.why_not_crowd)}</td>
                  <td style="font-size:12.5px;font-weight:500">${esc(g.market_opportunity)}</td>
                </tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;

    AtlasCharts.renderMarketGapVoronoi("#viz-voronoi", gaps, sel.id, (clicked) => {
      state.selectedGapId = clicked.id;
      renderMarketsChapter();
    });

    el.querySelectorAll("tr[data-gap]").forEach((row) => {
      row.addEventListener("click", () => {
        state.selectedGapId = row.dataset.gap;
        renderMarketsChapter();
      });
    });
  }

  /* =====================================================================
   * BOOTSTRAP
   * ===================================================================== */
  async function boot() {
    const fromHash = window.location.hash.replace("#", "");
    if (CHAPTERS.some((c) => c.id === fromHash && !c.href)) {
      state.activeChapter = fromHash;
      document.querySelectorAll(".chapter-view").forEach((sec) => {
        sec.hidden = sec.id !== `view-${fromHash}`;
      });
    }
    renderNav();
    try {
      const data = await apiGet("/api/atlas");
      state.atlas = data;
      state.affordabilityData = data.default_affordability;
      state.bottleneckData = data.default_bottleneck;
      state.diseaseSpectrum = data.default_disease_spectrum;
      state.lifecycleData = data.default_lifecycle;

      document.getElementById("stat-split").textContent = `${data.epistemic_verified.modern_pct}% / ${data.epistemic_verified.traditional_pct}%`;
      document.getElementById("stat-meds").textContent = data.medicines.length;
      document.getElementById("stat-spine").textContent = data.federated_spine.length;
      document.getElementById("stat-wu").textContent = data.work_units.length;
      document.getElementById("footer-status").textContent = `MedicineAtlas API healthy · ${data.medicines.length} anchor medicines · ${data.work_units.length} work units`;

      renderActiveChapter();
    } catch (err) {
      showError("Failed to load MedicineAtlas API: " + err.message);
    }
  }

  window.addEventListener("DOMContentLoaded", boot);
  // Back/forward and hand-edited #chapter links switch chapters without a reload
  window.addEventListener("hashchange", () => {
    const id = window.location.hash.replace("#", "") || "orchestrator";
    if (id !== state.activeChapter && CHAPTERS.some((c) => c.id === id && !c.href)) switchChapter(id);
  });
})();
