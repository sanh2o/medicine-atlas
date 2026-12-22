/* Standalone Sub-Dashboard 06: Hybrid GP / RN + AI Longitudinal Diagnostic Simulator (/gp-bridge) */
(function () {
  "use strict";

  const params = new URLSearchParams(window.location.search);

  const state = {
    data: null,
    caseId: params.get("case") || "meera_ckd_drift",
    roleId: params.get("role") || "mbbs_india",
    blanks: new Set((params.get("blanks") || "").split(",").filter(Boolean)),
    tests: new Set((params.get("tests") || "").split(",").filter(Boolean)),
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
    q.set("case", state.caseId);
    q.set("role", state.roleId);
    if (state.blanks.size > 0) q.set("blanks", [...state.blanks].join(","));
    if (state.tests.size > 0) q.set("tests", [...state.tests].join(","));
    window.history.replaceState(null, "", `${window.location.pathname}?${q.toString()}`);
  }

  async function load() {
    const b = [...state.blanks].join(",");
    const t = [...state.tests].join(",");
    const url = `/api/gp-bridge?case=${encodeURIComponent(state.caseId)}&role=${encodeURIComponent(state.roleId)}&blanks=${encodeURIComponent(b)}&tests=${encodeURIComponent(t)}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    state.data = await res.json();
    syncURL();
    render();
  }

  function render() {
    const el = document.getElementById("view-gpbridge");
    const d = state.data;
    if (!d) return;

    const c = d.case;
    const role = d.role;
    const tp = d.throughput;
    const top = d.top_diagnosis;

    const statLift = document.getElementById("stat-lift");
    if (statLift) statLift.textContent = `+${tp.throughput_lift_pct}%`;

    const physicalGatePassed = d.physical_blanks_done >= 2;
    const canSignOff = physicalGatePassed && (top.posterior_pct >= 70 || d.red_flag_fired);

    el.innerHTML = `
      <div class="story-lead">
        <div>
          <div class="story-kicker">SUB-DASHBOARD 06 · INTERACTIVE HYBRID CLINIC ENCOUNTER SIMULATOR</div>
          <h2>AI reads 5 years of scattered EHRs in 0.2s — the MBBS / RN fills in the human blanks AI cannot perceive.</h2>
          <p>Our estimate, blended from CDC NAMCS, NHS GP and India POSEIDON data, is that <strong>~${tp.routine_triage_share_pct}% of primary-care visits</strong> are routine viral infections, stable chronic refills, or protocolized minor complaints. Pairing an <strong>MBBS doctor or Registered Nurse</strong> with pre-visit longitudinal AI lifts clinic throughput from <strong>${tp.solo_pts_per_day} → ${tp.hybrid_pts_per_day} patients/day (+${tp.throughput_lift_pct}%)</strong> while giving clinicians <em>more</em> time for hands-on physical exams and catching silent drifts &amp; rare zebras!</p>
        </div>
        <div class="story-callout">
          <strong>Active Clinician Bridge: ${esc(role.name)}</strong>
          <div style="font-size:12.5px;margin-top:4px">${esc(role.bridge_role)}</div>
        </div>
      </div>

      <!-- 1. ROLE & PATIENT ENCOUNTER SELECTOR -->
      <div class="controls-panel">
        <div class="ctrl-group">
          <label>1. Clinician Role Bridging the Patient</label>
          <select id="sel-role">
            ${d.roles.map((r) => `<option value="${r.id}" ${r.id === role.id ? "selected" : ""}>${esc(r.name)}</option>`).join("")}
          </select>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          <button class="btn secondary small" id="btn-reset-exam">Reset Encounter (EHR Prior Only)</button>
          <button class="btn small" id="btn-complete-all">Run Full Physical Exam + Guided Tests</button>
        </div>
      </div>

      <div style="font-family:var(--font-mono);font-size:11px;color:var(--ink-muted);margin-bottom:6px;text-transform:uppercase;letter-spacing:0.05em">2. Select a Patient Encounter (Pre-Shared Longitudinal EHR Already Loaded Before Walk-In):</div>
      <div class="case-strip">
        ${d.cases
          .map(
            (item) => `
          <button class="case-chip ${item.id === c.id ? "selected" : ""}" data-case="${item.id}">
            <span class="pill ${item.triage_tier.includes("Red Flag") || item.triage_tier.includes("Zebra") ? "pill-terracotta" : item.triage_tier.includes("Routine") ? "pill-sage" : "pill-ochre"}">${esc(item.triage_tier)}</span>
            <div class="case-chip-title">${esc(item.title)}</div>
            <div class="case-chip-sub">${esc(item.patient)}</div>
          </button>`
          )
          .join("")}
      </div>

      <!-- STEP 1 + LIVE BAYESIAN DIFFERENTIAL: PRE-SHARED EHR vs LIVE POSTERIOR -->
      <div class="grid-2">
        <div class="card">
          <div class="card-head">
            <div>
              <h3>Step 1 · Pre-Shared Longitudinal EHR (Ingested Before Visit)</h3>
              <p class="card-sub"><strong>${esc(c.patient)}</strong> — ${esc(c.chief_complaint)}</p>
            </div>
            <span class="viz-tag">Pre-Visit AI Brief</span>
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px">
            ${Object.entries(c.vitals)
              .map(([k, v]) => `<span class="pill pill-indigo">${esc(k)}: ${esc(v)}</span>`)
              .join("")}
          </div>

          <div id="viz-ehr-drift" class="viz-box" style="min-height:220px"></div>

          <ul style="margin:10px 0 10px 18px;padding:0;font-size:12.5px;color:var(--ink-secondary)">
            ${c.ehr_summary.map((line) => `<li style="margin-bottom:4px">${esc(line)}</li>`).join("")}
          </ul>

          <div style="background:var(--teal-soft);border-left:3px solid var(--teal);padding:9px 11px;border-radius:4px;font-size:12.5px;color:#114648">
            <strong>Why Longitudinal AI Helps Here:</strong> ${esc(c.why_ai_shines)}
          </div>
        </div>

        <div class="card">
          <div class="card-head">
            <div>
              <h3>Live Bayesian Differential (Prior → Updated Posterior)</h3>
              <p class="card-sub">Grey tick = AI pre-visit EHR prior. Bold bar = live probability after YOUR physical exam findings &amp; in-clinic tests.</p>
            </div>
            <span class="viz-tag">Entropy ${d.entropy_bits} bits</span>
          </div>

          <div id="viz-bayes-diff" class="viz-box" style="min-height:240px"></div>

          <div class="inspector-box" style="margin-top:12px">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:6px">
              <strong>Live Deterministic Safety Harness Status</strong>
              <span class="pill ${d.red_flag_fired ? "pill-terracotta" : canSignOff ? "pill-sage" : "pill-ochre"}">
                ${d.red_flag_fired ? "EMERGENCY LOCKOUT ACTIVE" : canSignOff ? "READY FOR CLINICIAN SIGN-OFF" : "GATHER MORE HUMAN / TEST DATA"}
              </span>
            </div>
            <div style="display:flex;flex-direction:column;gap:6px;font-size:12px">
              ${d.harness_states
                .map(
                  (h) => `
                <div style="display:flex;gap:8px;align-items:flex-start">
                  <span class="pill ${h.status.includes("LOCKED") || h.status === "BLOCKED" ? "pill-terracotta" : h.status === "ABSTAIN_MORE_DATA" || h.status === "REQUIRED" ? "pill-ochre" : "pill-teal"}" style="min-width:98px;text-align:center">${esc(h.status.replaceAll("_", " "))}</span>
                  <span style="color:var(--ink-secondary)">${esc(h.message)}</span>
                </div>`
                )
                .join("")}
            </div>
          </div>
        </div>
      </div>

      <!-- STEP 2 & STEP 3: INTERACTIVE HUMAN BLANKS + AI-GUIDED CLINIC TESTS -->
      <div class="grid-2">
        <div class="card">
          <div class="card-head">
            <div>
              <h3>Step 2 · Fill in Human Blanks AI Cannot Perceive (Touch / Visual / Empathy)</h3>
              <p class="card-sub">Click each bedside exam or empathetic probe to perform it — watch the Bayesian differential and Red-Flag Harnesses react instantly!</p>
            </div>
            <span class="viz-tag">${d.physical_blanks_done} / ${c.human_blanks.length} Done</span>
          </div>
          <div style="display:flex;flex-direction:column;gap:10px">
            ${c.human_blanks
              .map((hb) => {
                const done = state.blanks.has(hb.id);
                return `
                <button class="case-chip ${done ? "selected" : ""}" data-toggle-blank="${hb.id}" style="width:100%;border-left:4px solid ${done ? (hb.triggers_red_flag ? "var(--terracotta)" : "var(--teal)") : "var(--border-strong)"}">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                    <span class="pill ${hb.triggers_red_flag && done ? "pill-terracotta" : "pill-indigo"}">${esc(hb.category)}</span>
                    <span class="mono" style="font-size:11px;font-weight:700;color:${done ? "var(--teal)" : "var(--ink-muted)"}">${done ? "✓ EXAMINED" : "+ CLICK TO EXAMINE"}</span>
                  </div>
                  <div class="case-chip-title" style="margin-top:5px">${esc(hb.prompt)}</div>
                  ${done ? `<div style="font-size:12.5px;color:${hb.triggers_red_flag ? "var(--terracotta)" : "var(--ink-primary)"};margin-top:5px;font-weight:500"><strong>Bedside Finding:</strong> ${esc(hb.finding)}</div>` : `<div class="case-chip-sub">AI cannot touch, auscultate, or smell this patient — click to perform physical exam.</div>`}
                </button>`;
              })
              .join("")}
          </div>
        </div>

        <div class="card">
          <div class="card-head">
            <div>
              <h3>Step 3 · Targeted In-Clinic Tests (Guided by AI &amp; Experience)</h3>
              <p class="card-sub">Order high-signal point-of-care tests only when they actually move the differential (Total clinic test spend so far: <strong class="mono">$${d.total_test_cost_usd}</strong>).</p>
            </div>
            <span class="viz-tag">Point-of-Care Lab</span>
          </div>
          <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:14px">
            ${c.clinic_tests
              .map((ct) => {
                const done = state.tests.has(ct.id);
                return `
                <button class="case-chip ${done ? "selected" : ""}" data-toggle-test="${ct.id}" style="width:100%;border-left:4px solid ${done ? "var(--sage)" : "var(--border-strong)"}">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                    <span class="pill pill-ochre">$${ct.cost_usd} · ${esc(ct.turnaround)}</span>
                    <span class="mono" style="font-size:11px;font-weight:700;color:${done ? "var(--sage)" : "var(--ink-muted)"}">${done ? "✓ RESULT IN" : "+ ORDER TEST"}</span>
                  </div>
                  <div class="case-chip-title" style="margin-top:5px">${esc(ct.name)}</div>
                  ${done ? `<div style="font-size:12.5px;color:var(--ink-primary);margin-top:5px;font-weight:500"><strong>Result:</strong> ${esc(ct.result)}</div>` : `<div class="case-chip-sub">Click to run point-of-care test and update posterior probability.</div>`}
                </button>`;
              })
              .join("")}
          </div>

          <!-- Step 4: Final Hybrid Clinical Disposition -->
          <div class="inspector-box" style="border-left:4px solid ${d.red_flag_fired ? "var(--terracotta)" : canSignOff ? "var(--sage)" : "var(--ochre)"}">
            <div class="mono" style="font-size:10.5px;font-weight:700;color:${d.red_flag_fired ? "var(--terracotta)" : canSignOff ? "var(--sage)" : "var(--ochre)"};margin-bottom:4px">
              STEP 4 · HYBRID DISPOSITION &amp; HUMAN SIGN-OFF (${esc(role.name.toUpperCase())})
            </div>
            ${
              canSignOff
                ? `<div style="font-size:13px;color:var(--ink-primary)"><strong>Leading Diagnosis (${top.posterior_pct}%): ${esc(top.name)}</strong><br><br><strong>Action Plan:</strong> ${esc(c.recommended_plan)}</div>`
                : `<div style="font-size:13px;color:var(--ink-secondary)"><strong>Sign-off currently held by Safety Harnesses:</strong> Complete at least <strong>2 human physical observations</strong> in Step 2 (and targeted clinic tests in Step 3 if posterior &lt;70%) to unlock the final hybrid care plan.</div>`
            }
          </div>
        </div>
      </div>

      <!-- GROUNDED DATA: WHY HYBRID MULTIPLIES THROUGHPUT WITHOUT REPLACING DOCTORS -->
      <div class="card">
        <div class="card-head">
          <div>
            <h3>Grounded Primary-Care Data: Why Hybrid Triage Multiplies Throughput (+${tp.throughput_lift_pct}%)</h3>
            <p class="card-sub">Estimated from CDC NAMCS, NHS GP and India POSEIDON (a one-day survey of 204,912 outpatients that covered respiratory complaints only): ~${tp.routine_triage_share_pct}% of clinic load is routine viral/refill/minor care. Shares and minutes are MedicineAtlas estimates, not measured values; many Indian public OPDs run far higher daily loads. Delegating pre-charting &amp; protocolized triage to RN + AI lifts daily capacity from <strong>${tp.solo_pts_per_day} → ${tp.hybrid_pts_per_day} patients/day</strong> while expanding safety on complex/red-flag visits.</p>
          </div>
          <span class="viz-tag">D3 Triage &amp; Time Budget</span>
        </div>
        <div id="viz-triage-mix" class="viz-box" style="min-height:265px"></div>
      </div>

      <!-- 6 MANDATORY AI-CLINICIAN HARNESSES & GUARDRAILS ARCHITECTURE -->
      <div class="card">
        <div class="card-head">
          <div>
            <h3>The 6 Mandatory Harnesses &amp; Guardrails for Clinical AI Deployment</h3>
            <p class="card-sub">An LLM chat box is NOT a safe medical tool. Safe high-throughput primary care requires deterministic symbolic guardrails wrapped around the probabilistic model.</p>
          </div>
          <span class="viz-tag">Safety Harness Spec</span>
        </div>
        <div class="guide-subtasks-grid">
          ${d.harnesses
            .map(
              (h) => `
            <div class="guide-subtask-item is-open">
              <div style="display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap;margin-bottom:5px">
                <strong>${esc(h.name)}</strong>
                <span class="pill pill-indigo">${esc(h.kind)}</span>
              </div>
              <div style="color:var(--ink-secondary)">${esc(h.why_needed)}</div>
            </div>`
            )
            .join("")}
        </div>
      </div>
    `;

    AtlasCharts.renderLongitudinalEHR("#viz-ehr-drift", c.longitudinal_series);
    AtlasCharts.renderBayesianDifferential("#viz-bayes-diff", d.posteriors);
    AtlasCharts.renderPrimaryCareTriage("#viz-triage-mix", d.triage_distribution);

    document.getElementById("sel-role").addEventListener("change", (e) => {
      state.roleId = e.target.value;
      load();
    });

    el.querySelectorAll("[data-case]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.caseId = btn.dataset.case;
        state.blanks.clear();
        state.tests.clear();
        load();
      });
    });

    el.querySelectorAll("[data-toggle-blank]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.toggleBlank;
        if (state.blanks.has(id)) state.blanks.delete(id);
        else state.blanks.add(id);
        load();
      });
    });

    el.querySelectorAll("[data-toggle-test]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.toggleTest;
        if (state.tests.has(id)) state.tests.delete(id);
        else state.tests.add(id);
        load();
      });
    });

    document.getElementById("btn-reset-exam").addEventListener("click", () => {
      state.blanks.clear();
      state.tests.clear();
      load();
    });

    document.getElementById("btn-complete-all").addEventListener("click", () => {
      c.human_blanks.forEach((hb) => state.blanks.add(hb.id));
      c.clinic_tests.forEach((ct) => state.tests.add(ct.id));
      load();
    });

    document.getElementById("footer-status").textContent = `Case: ${c.id} · Top Posterior: ${top.name} (${top.posterior_pct}%)`;
  }

  window.addEventListener("DOMContentLoaded", () => {
    load().catch((err) => showError("Failed to load GP Bridge Simulator API: " + err.message));
  });
})();
