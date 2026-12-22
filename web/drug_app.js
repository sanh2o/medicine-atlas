/* Drug Atlas molecule page (/drug/<id>): one essential medicine across regulators and markets. */
(function () {
  "use strict";
  const { esc, v, year, money, pill, srcLine, getJSON, showError } = window.DA;
  const C = { ink: "#1F272D", muted: "#6C767E", border: "#D3CEC2", teal: "#1A6B6D", surface: "#F2EFE8" };

  function molId() {
    const m = window.location.pathname.match(/\/drug\/([a-z0-9_]+)\/?$/);
    return m ? m[1] : new URLSearchParams(window.location.search).get("id") || "metformin";
  }

  function card(title, body, tag) {
    return `<div class="card da-sys"><div class="card-head"><div><h3>${title}</h3></div>${tag ? `<span class="viz-tag">${tag}</span>` : ""}</div>${body}</div>`;
  }

  function kv(label, f, fmt) {
    const val = v(f);
    const shown = val === null || val === undefined || (Array.isArray(val) && !val.length) ? "—" : fmt ? fmt(val) : esc(String(val));
    return `<div class="da-kv"><div class="da-k">${label}</div><div class="da-v">${shown}</div><div class="da-p">${srcLine(f)}</div>${
      f && f.note ? `<div class="da-note">${esc(f.note)}</div>` : ""
    }</div>`;
  }

  /* ---------------- Price per unit (log bars) ---------------- */
  function renderPrices(el, prices) {
    const items = [
      { k: "United States (NADAC)", f: prices.us },
      { k: "United Kingdom (NHS Drug Tariff)", f: prices.uk },
      { k: "India (NPPA / Jan Aushadhi)", f: prices.india },
    ];
    const vals = items.map((i) => v(i.f)).filter((x) => x);
    const host = d3.select(el);
    host.selectAll("*").remove();
    if (!vals.length) {
      host.append("p").attr("class", "card-sub").text("No comparable unit price could be matched in the US or UK sources for this molecule.");
      return;
    }
    const width = 620, rowH = 44, margin = { top: 8, right: 90, bottom: 30, left: 210 };
    const height = margin.top + margin.bottom + items.length * rowH;
    const iw = width - margin.left - margin.right;
    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`).attr("role", "img").attr("aria-label", "Price per unit by market");
    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);
    const lo = Math.min(...vals) / 4, hi = Math.max(...vals) * 2;
    const x = d3.scaleLog().domain([lo, hi]).range([0, iw]);
    const decades = [0.001, 0.01, 0.1, 1, 10, 100, 1000].filter((t) => t >= lo && t <= hi);
    // Narrow ranges get 1-2-5 steps so the axis always has several ticks
    const ticks = decades.length >= 3 ? decades : [0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].filter((t) => t >= lo && t <= hi);
    ticks.forEach((t) => g.append("line").attr("x1", x(t)).attr("x2", x(t)).attr("y1", 0).attr("y2", items.length * rowH).attr("stroke", C.border).attr("stroke-dasharray", "2,4"));
    g.append("g").attr("transform", `translate(0,${items.length * rowH})`).call(d3.axisBottom(x).tickValues(ticks).tickFormat((d) => money(d)))
      .call((a) => a.selectAll("text").attr("font-family", "JetBrains Mono, monospace").attr("font-size", 10).attr("fill", C.muted))
      .call((a) => a.selectAll("line,path").attr("stroke", C.border));
    items.forEach((it, i) => {
      const y = i * rowH + 10, val = v(it.f);
      g.append("text").attr("x", -12).attr("y", y + 14).attr("text-anchor", "end").attr("font-size", 12).attr("fill", C.ink).text(it.k);
      if (!val) {
        g.append("text").attr("x", 0).attr("y", y + 14).attr("font-size", 11.5).attr("fill", C.muted).attr("font-style", "italic")
          .text(it.f && it.f.status === "estimate" && /India/.test(it.k) ? "not collected yet (browser job pack)" : "not in this source");
        return;
      }
      const bar = g.append("rect").attr("x", 0).attr("y", y).attr("height", 20).attr("width", Math.max(3, x(val))).attr("rx", 4).attr("fill", C.teal);
      g.append("text").attr("x", x(val) + 8).attr("y", y + 14).attr("font-family", "JetBrains Mono, monospace").attr("font-size", 12).attr("fill", C.ink).text(money(val));
      g.append("rect").attr("x", -margin.left).attr("y", y - 8).attr("width", width).attr("height", rowH - 4).attr("fill", "transparent")
        .on("mouseover", (ev) => AtlasCharts.showTip(ev, `<strong>${esc(it.k)}</strong><div class="tip-meta">${esc(it.f.source || "")} · ${esc(it.f.as_of || "")}</div>${esc(it.f.note || "")}`))
        .on("mousemove", AtlasCharts.moveTip).on("mouseout", AtlasCharts.hideTip);
      void bar;
    });
  }

  /* ---------------- Excipients across US labels ---------------- */
  function renderExcipients(el, f, nLabels) {
    const list = v(f) || [];
    const host = d3.select(el);
    host.selectAll("*").remove();
    if (!list.length) {
      host.append("p").attr("class", "card-sub").text(nLabels ? "US labels found, but none listed inactive ingredients in a form the parser could read." : "No US labels: this molecule is not marketed in the US.");
      return;
    }
    const maxN = d3.max(list, (d) => d.labels);
    const width = 620, rowH = 21, margin = { top: 6, right: 50, bottom: 6, left: 230 };
    const height = margin.top + margin.bottom + list.length * rowH;
    const iw = width - margin.left - margin.right;
    const svg = host.append("svg").attr("viewBox", `0 0 ${width} ${height}`).attr("role", "img").attr("aria-label", "Most common inactive ingredients across US labels");
    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);
    const x = d3.scaleLinear().domain([0, maxN]).range([0, iw]);
    list.forEach((d, i) => {
      const y = i * rowH;
      g.append("text").attr("x", -10).attr("y", y + 13).attr("text-anchor", "end").attr("font-size", 11.5).attr("fill", C.ink).text(d.name.length > 34 ? d.name.slice(0, 33) + "…" : d.name);
      g.append("rect").attr("x", 0).attr("y", y + 3).attr("height", rowH - 7).attr("width", Math.max(2, x(d.labels))).attr("rx", 3).attr("fill", C.teal);
      g.append("text").attr("x", x(d.labels) + 6).attr("y", y + 13).attr("font-family", "JetBrains Mono, monospace").attr("font-size", 10.5).attr("fill", C.muted).text(d.labels);
    });
  }

  /* ---------------- Review questions (generated from the data, answers revealable) ---------------- */
  function questions(m) {
    const s = m.src, qs = [];
    const name = m.inn.split(" (")[0];
    const us = v(s.prices.us), uk = v(s.prices.uk);
    if (us && uk) {
      const r = us / uk;
      qs.push([`Which pays less per ${s.prices.label || "unit"} of ${name}: a US pharmacy or the NHS? By roughly what factor?`,
        `${r >= 1 ? "The NHS" : "US pharmacies"} (US ${money(us)} vs UK ${money(uk)}, about ${(r >= 1 ? r : 1 / r).toFixed(1)}×). ${s.prices.note ? s.prices.note + " " : ""}Remember the two numbers measure different things: NADAC is what pharmacies pay to acquire the drug; the Drug Tariff is what the NHS reimburses pharmacies.`]);
    }
    const apps = v(s.fda.applications) || {};
    const fy = year(s.fda.first_approval);
    if (!fy && !(apps.NDA || apps.ANDA || apps.BLA)) {
      qs.push([`Can a US pharmacy dispense an FDA-approved version of ${name}?`,
        `No: Drugs@FDA has no application for it, yet it is on the WHO Essential Medicines List and sold in the UK, Canada and India. Essential-medicine status and US approval are independent decisions.`]);
    } else {
      qs.push([`When was ${name} first approved in the US, and how many generic (ANDA) applications exist?`,
        `${fy ? `First original NDA/BLA approval in Drugs@FDA: ${v(s.fda.first_approval)}.` : "No original approval date in Drugs@FDA (records before 1984 are incomplete)."} ${apps.ANDA ?? 0} ANDA, ${apps.NDA ?? 0} NDA${apps.BLA ? `, ${apps.BLA} BLA (biologic)` : ""} applications. Many ANDAs usually means strong generic competition.`]);
    }
    const ex = v(s.labels.excipients) || [];
    if (ex.length >= 3) {
      qs.push([`Name three inactive ingredients that appear in many US labels for ${name}. Why might excipients matter to a particular patient?`,
        `Most frequent: ${ex.slice(0, 3).map((e) => `${e.name} (${e.labels} labels)`).join(", ")}. Different manufacturers use different excipients, so two "identical" generics can differ for someone with, for example, lactose intolerance or a dye sensitivity.`]);
    }
    const bw = v(s.labels.boxed_warning_labels), nl = v(s.labels.n_labels);
    if (nl) {
      qs.push([`Do US labels for ${name} carry a boxed warning?`,
        `${bw} of ${nl} US labels read include a boxed warning section${bw ? " (the FDA's strongest label warning)." : "."}`]);
    }
    const ema = v(s.ema.central_products) ?? 0;
    if (!ema) {
      qs.push([`The EMA database lists no centrally authorised single-ingredient ${name} product. Does that mean it is unavailable in the EU?`,
        `No. Most older generics are authorised country by country (national or decentralised procedures), which the EMA's central register does not list. The central procedure is mandatory mainly for biotech, cancer, HIV, diabetes and other newer medicines.`]);
    } else {
      qs.push([`How many centrally authorised EU products contain only ${name}, and are any generics or biosimilars?`,
        `${ema} centrally authorised (${v(s.ema.generics) ?? 0} generic, ${v(s.ema.biosimilars) ?? 0} biosimilar), e.g. ${(v(s.ema.names) || []).slice(0, 3).join(", ")}.`]);
    }
    const iy = v(s.india.cdsco_first), kind = v(s.india.cdsco_first_kind);
    if (iy) {
      qs.push([`When does ${name} first appear in India's CDSCO new-drug lists, and was that the molecule itself or a variant?`,
        `${iy}, as ${kind === "molecule" ? "the molecule itself" : `a ${kind}`}. ${fy ? `That is ${Math.abs(iy - fy)} years ${iy >= fy ? "after" : "before"} its first US approval. ` : ""}India's lists treat every new combination, formulation and added indication as a new drug, which is why old molecules often first appear as variants.`]);
    }
    const ey = year(s.eml?.first_added);
    if (ey) {
      qs.push([`In which year was ${name} first added to the WHO Model List of Essential Medicines?`, `${ey}.${(v(s.eml.sections) || []).length ? ` Listed under: ${(v(s.eml.sections) || []).map((x) => x.section).join("; ")}.` : ""}`]);
    }
    return qs;
  }

  function render(d) {
    const m = d.molecule, s = m.src;
    const name = m.inn;
    document.title = `MedicineAtlas · Drug Atlas: ${name}`;
    document.getElementById("da-title").textContent = name;
    document.getElementById("da-sub").innerHTML = `${esc(m.area)} · ATC ${esc((v(s.eml?.atc) || []).join(", ") || "—")} · ${
      s.chem ? `<span class="mono">${esc(v(s.chem.formula))}</span> · ${v(s.chem.mw)} g/mol` : esc(v(s.eml?.type) || "")
    }`;
    // Provenance summary across all fields of this molecule
    const fields = [];
    Object.values(s).forEach((sec) => Object.values(sec).forEach((f) => f && f.status && fields.push(f)));
    const counts = {};
    fields.forEach((f) => (counts[f.status] = (counts[f.status] || 0) + 1));
    document.getElementById("da-stats").innerHTML = `
      <div class="stat-pill"><span class="stat-label">Fields</span><span class="stat-val">${fields.length}</span></div>
      <div class="stat-pill"><span class="stat-label">Sourced / derived</span><span class="stat-val">${(counts.sourced || 0) + (counts.derived || 0)}</span></div>
      <div class="stat-pill"><span class="stat-label">Missing / estimate</span><span class="stat-val">${counts.estimate || 0}</span></div>`;

    const apps = v(s.fda.applications) || {};
    const prods = v(s.fda.products) || {};
    const fdaBody = `${kv("Applications", s.fda.applications, (a) => `${a.NDA} NDA · ${a.ANDA} ANDA${a.BLA ? ` · ${a.BLA} BLA` : ""}`)}
      ${kv("First approval (original NDA/BLA)", s.fda.first_approval)}
      ${kv("First generic (ANDA)", s.fda.first_generic)}
      ${kv("Product entries", s.fda.products, (p) => `${p.prescription} Rx · ${p.otc} OTC · ${p.discontinued} discontinued`)}
      ${kv("US labels read", s.labels.n_labels)}
      ${kv("Labels with a boxed warning", s.labels.boxed_warning_labels)}`;
    const emlBody = s.eml
      ? `${kv("First added", s.eml.first_added)}${kv("Type", s.eml.type)}${kv("Therapeutic equivalent for", s.eml.equivalent_for, (x) => esc(x.join(", ")))}
         <div class="da-kv"><div class="da-k">Listed formulations</div><div class="da-v da-forms">${(v(s.eml.sections) || [])
           .map((x) => `<div><strong>${esc(x.section)}</strong>${x.formulations.map((f) => `<div class="da-note">${esc(f)}</div>`).join("")}</div>`)
           .join("")}</div><div class="da-p">${srcLine(s.eml.sections)}</div></div>`
      : `<p class="card-sub">Not matched in the WHO eEML.</p>`;
    const emaBody = `${kv("Centrally authorised products", s.ema.central_products)}${kv("Generics · biosimilars", s.ema.generics, () => `${v(s.ema.generics)} · ${v(s.ema.biosimilars)}`)}
      ${kv("First central authorisation", s.ema.first_central)}${kv("Product names", s.ema.names, (x) => esc(x.join(", ")))}`;
    const caBody = `${kv("Products (any status)", s.canada.products)}${kv("Marketed now", s.canada.marketed)}${kv("Earliest market date", s.canada.first_marketed)}`;
    const inBody = `${kv("First entry in CDSCO new-drug lists", s.india.cdsco_first)}${kv("Entry type", s.india.cdsco_first_kind)}${kv("First entry as the molecule alone", s.india.cdsco_first_plain)}
      ${kv("Price (NPPA ceiling / Jan Aushadhi)", s.prices.india)}`;
    const ukBody = `${kv("Drug Tariff price per unit", s.prices.uk, money)}`;
    const qs = questions(m);

    const el = document.getElementById("view-drug");
    el.innerHTML = `
      <div class="da-nav">
        <a href="/medicine-atlas/drugs">← All 50 molecules</a>
        <span><a href="/medicine-atlas/drug/${d.prev.id}">‹ ${esc(d.prev.inn.split(" (")[0])}</a> · <a href="/medicine-atlas/drug/${d.next.id}">${esc(d.next.inn.split(" (")[0])} ›</a></span>
        <select id="da-jump">${d.index.map((x) => `<option value="${x.id}" ${x.id === m.id ? "selected" : ""}>${esc(x.inn)}</option>`).join("")}</select>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-head"><div>
            <h3>Price per unit: ${esc(s.prices.label || "no comparable unit")}</h3>
            <p class="card-sub">Log scale. ${s.prices.note ? esc(s.prices.note) + " " : ""}US = pharmacy acquisition cost; UK = NHS reimbursement price converted at the World Bank exchange rate. Hover a bar for the exact product.</p>
          </div><span class="viz-tag">Market Comparison</span></div>
          <div id="viz-da-prices" class="viz-box"></div>
          <div class="da-p" style="margin-top:6px">${s.prices.us ? "US: " + srcLine(s.prices.us) : ""} ${s.prices.uk ? "<br>UK: " + srcLine(s.prices.uk) : ""}</div>
        </div>
        <div class="card">
          <div class="card-head"><div>
            <h3>Inactive ingredients across US labels</h3>
            <p class="card-sub">How many US labels mention each excipient. ${esc(s.labels.excipients.note || "")}</p>
          </div><span class="viz-tag">Formulation Variety</span></div>
          <div id="viz-da-excipients" class="viz-box"></div>
          <div class="da-p" style="margin-top:6px">${srcLine(s.labels.excipients)}</div>
        </div>
      </div>

      <h3 class="da-section">Status across regulators</h3>
      <div class="da-sys-grid">
        ${card("WHO Essential Medicines List", emlBody, "Global")}
        ${card("United States · FDA", fdaBody, "US")}
        ${card("European Union · EMA (central)", emaBody, "EU")}
        ${card("United Kingdom · NHS", ukBody, "UK")}
        ${card("Canada · Health Canada", caBody, "CA")}
        ${card("India · CDSCO", inBody, "IN")}
      </div>

      <div class="card">
        <div class="card-head"><div>
          <h3>Review questions</h3>
          <p class="card-sub">Generated from this page's data, so each answer is traceable to a source above. Try each one before revealing the answer.</p>
        </div><span class="viz-tag">${qs.length} Questions</span></div>
        <ol class="da-questions">${qs.map(([q, a]) => `<li><div>${esc(q)}</div><details><summary>Show answer</summary><div>${esc(a)}</div></details></li>`).join("")}</ol>
      </div>

      <p class="da-disclaimer">Educational use only. This page compares public regulatory and price records; it is not prescribing information and must not be used for clinical decisions. Check the linked primary source for anything you rely on.</p>
    `;
    renderPrices(document.getElementById("viz-da-prices"), s.prices);
    renderExcipients(document.getElementById("viz-da-excipients"), s.labels.excipients, v(s.labels.n_labels));
    document.getElementById("da-jump").addEventListener("change", (e) => (window.location.href = `/medicine-atlas/drug/${e.target.value}`));
    document.getElementById("footer-status").textContent = `Built ${d.meta.built} · NADAC ${d.meta.sources.nadac_as_of} · ${d.meta.sources.drug_tariff}`;
  }

  window.addEventListener("DOMContentLoaded", async () => {
    try {
      render(await getJSON(`/api/drug/${encodeURIComponent(molId())}`));
    } catch (err) {
      showError("Failed to load this molecule: " + err.message);
    }
  });
})();
