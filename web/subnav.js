/* MedicineAtlas shared sub-dashboard registry + navigation.
 * Single source of truth for every standalone sub-dashboard route. The Orchestrator tab bar and directory (app.js)
 * and every sub-dashboard masthead render their links from this list, so adding a sub-dashboard here updates
 * navigation everywhere. Sub-dashboards are grouped into sections; the masthead shows one menu per section.
 * `seed: true` marks pages whose figures are mostly unchecked seed estimates from the first build (a notice is shown). */
(function () {
  "use strict";

  const GROUPS = [
    { id: "discover", label: "Discover & test", what: "How a medicine is found, tested and paid for, and who it is tested on" },
    { id: "access", label: "Medicines & access", what: "Approval, price, quality and supply of the medicines themselves" },
    { id: "care", label: "Care & training", what: "Clinics, hospitals and the people who work in them" },
  ];

  const SUBS = [
    { slug: "lifecycle", num: "01", grp: "discover", label: "Lifecycle", href: "/medicine-atlas/lifecycle", what: "From target to Phase 4: 40 tasks, 17 drugs, where robots and AI help", seed: true },
    { slug: "trials", num: "04", grp: "discover", label: "Trial size & AI", href: "/medicine-atlas/trials", what: "How many patients a trial needs, and what AI can and cannot cut", seed: true },
    { slug: "global-trials", num: "05", grp: "discover", label: "Global trials", href: "/medicine-atlas/global-trials", what: "Running trials across countries: cost, speed and genetic differences", seed: true },
    { slug: "burden", num: "19", grp: "discover", label: "Trials vs burden", href: "/medicine-atlas/burden", what: "Where the disease is vs where the drug trials go, world and India (WHO, ClinicalTrials.gov)", isNew: true },
    { slug: "pharma-rd", num: "10", grp: "discover", label: "Pharma true R&D", href: "/medicine-atlas/pharma-rd", what: "What four big companies really spend on research, from SEC filings" },
    { slug: "pipeline", num: "11", grp: "discover", label: "Winners & failures", href: "/medicine-atlas/pipeline", what: "1,081 drug candidates: who paid for the failures" },
    { slug: "ultra-rare", num: "03", grp: "discover", label: "Ultra-rare prices", href: "/medicine-atlas/ultra-rare", what: "Why medicines for tiny populations cost $1M–$5M", seed: true },
    { slug: "drugs", num: "07", grp: "access", label: "Drug Atlas", href: "/medicine-atlas/drugs", what: "50 essential medicines across six regulators, with US and UK prices" },
    { slug: "playbacks", num: "08", grp: "access", label: "Playbacks", href: "/medicine-atlas/playbacks", what: "Step-by-step: a trial, a generic approval, a safety signal, India's price control and patents" },
    { slug: "quality", num: "20", grp: "access", label: "Quality & shortages", href: "/medicine-atlas/quality", what: "US recalls and shortages, Indian makers' recalls, India's own tests, poisoned syrups", isNew: true },
    { slug: "medweb", num: "21", grp: "access", label: "Medicine Web", href: "/medicine-atlas/medweb", what: "Endless 4-key web of medicines, cross-border brands, patents, generics, manufacturing & study quiz", isNew: true },
    { slug: "archaeology", num: "02", grp: "access", label: "Price history", href: "/medicine-atlas/archaeology", what: "How medicines fell from novelty prices to pennies, 1899–2026", seed: true },
    { slug: "gp-bridge", num: "06", grp: "care", label: "GP + AI clinic", href: "/medicine-atlas/gp-bridge", what: "A clinic simulator: what the doctor's hands add to AI", seed: true },
    { slug: "med-school", num: "12", grp: "care", label: "How doctors are made", href: "/medicine-atlas/med-school", what: "Medical training in India, the US and the UK, and 19 specialties" },
    { slug: "hospital-sim", num: "13", grp: "care", label: "Hospital simulator", href: "/medicine-atlas/hospital-sim", what: "One bypass operation, frugal vs premium" },
    { slug: "hospital-coo", num: "14", grp: "care", label: "Hospital COO", href: "/medicine-atlas/hospital-coo", what: "A simulated hospital month you can zoom into" },
    { slug: "day-in-the-life", num: "15", grp: "care", label: "A day in the life", href: "/medicine-atlas/day-in-the-life", what: "Play a shift as a nurse, an ED doctor or a night resident" },
    { slug: "disability-tech", num: "09", grp: "care", label: "Disability tech", href: "/medicine-atlas/disability-tech", what: "Vision, hearing and mobility technology: then, now, next" },
  ];
  window.MA_SUBS = SUBS;
  window.MA_GROUPS = GROUPS;

  const escHtml = (s) =>
    String(s).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));

  // Normalise /sub/<slug>/ and /<slug>/ to <slug>
  function currentSlug() {
    const parts = window.location.pathname.replace("/medicine-atlas", "").split("/").filter(Boolean);
    if (parts[0] === "sub") parts.shift();
    if (parts[0] === "drug") return "drugs"; // per-molecule pages belong to the Drug Atlas
    if (parts[0] === "playback" || parts[0] === "trial-playback") return "playbacks";
    return parts[0] || "";
  }

  // One <details> menu per section. Used in sub-dashboard mastheads and in the Orchestrator tab bar.
  function groupMenus(here, opts) {
    const o = opts || {};
    return GROUPS.map((g) => {
      const subs = SUBS.filter((s) => s.grp === g.id);
      const cur = subs.find((s) => s.slug === here);
      const items = subs.map((s) => {
        const lab = `<span class="sn-num">${s.num}</span>${escHtml(s.label)}${s.isNew ? ' <span class="sn-new">new</span>' : ""}${s.external ? " ↗" : ""}`;
        return s.slug === here
          ? `<span class="sn-item sn-cur" aria-current="page">${lab}</span>`
          : `<a class="sn-item" href="${s.href}"${o.newTab || s.external ? ' target="_blank" rel="noopener"' : ""}>${lab}<small>${escHtml(s.what)}</small></a>`;
      }).join("");
      return `<details class="sn-grp${cur ? " sn-here" : ""}"><summary>${escHtml(g.label)}${cur ? `<b>: ${escHtml(cur.label)}</b>` : ""} <span aria-hidden="true">▾</span></summary><div class="sn-pop">${items}</div></details>`;
    }).join("");
  }
  window.MA_groupMenus = groupMenus;

  function wireMenus(root) {
    const menus = [...root.querySelectorAll("details.sn-grp")];
    menus.forEach((d) => d.addEventListener("toggle", () => { if (d.open) menus.forEach((x) => { if (x !== d) x.open = false; }); }));
    document.addEventListener("click", (e) => { menus.forEach((d) => { if (d.open && !d.contains(e.target)) d.open = false; }); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") menus.forEach((d) => { d.open = false; }); });
  }
  window.MA_wireMenus = wireMenus;

  function renderSubMastheadNav() {
    const kicker = document.querySelector("[data-subnav]");
    if (!kicker) return;
    const here = currentSlug();
    kicker.innerHTML = `<a class="subnav-home" href="/medicine-atlas/">← ORCHESTRATOR</a>${groupMenus(here)}`;
    kicker.classList.add("sn-bar");
    wireMenus(kicker);
    const me = SUBS.find((s) => s.slug === here);
    if (me && me.seed) {
      const main = document.querySelector("main");
      if (main && !main.querySelector(".sn-seed")) {
        const n = document.createElement("div");
        n.className = "sn-seed";
        n.setAttribute("role", "note");
        n.innerHTML = "<strong>Not yet checked.</strong> Most figures on this page are seed estimates from the first build (November 2026) and have not been checked against sources; treat them as illustrative. Pages built on checked data: <a href=\"/medicine-atlas/drugs\">Drug Atlas</a>, <a href=\"/medicine-atlas/pharma-rd\">Pharma true R&amp;D</a>, <a href=\"/medicine-atlas/pipeline\">Winners &amp; failures</a>, <a href=\"/medicine-atlas/burden\">Trials vs burden</a>, <a href=\"/medicine-atlas/quality\">Quality &amp; shortages</a>.";
        main.insertBefore(n, main.firstChild);
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", renderSubMastheadNav);
  } else {
    renderSubMastheadNav();
  }
})();
