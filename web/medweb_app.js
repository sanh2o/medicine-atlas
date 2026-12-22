/* Medicine Web — Endless 4-Key Atlas of Pharmacology, Law & Manufacturing
 * Sub-Dashboard 21 of MedicineAtlas (/medweb)
 * Zero external CDN dependencies — uses local /vendor/d3.v7.min.js and /api/medweb/*
 */
(function () {
  "use strict";

  const STORAGE_EXPLORED = "medweb_explored_v1";
  const STORAGE_QUIZ = "medweb_quiz_stats_v1";

  const MODALITY_META = {
    small_molecule: {
      label: "Small Molecule",
      color: "#1A6B6D",
      soft: "#D6E7E6",
      pill: "pill-teal",
      shape: "circle",
      lane: 1,
      laneLabel: "Small Molecules & Topicals",
    },
    semisynthetic: {
      label: "Semisynthetic",
      color: "#2B7A68",
      soft: "#D8EAE5",
      pill: "pill-teal",
      shape: "roundedSquare",
      lane: 1,
      laneLabel: "Small Molecules & Topicals",
    },
    botanical_natural: {
      label: "Botanical / Natural",
      color: "#4B7957",
      soft: "#DCE8DE",
      pill: "pill-sage",
      shape: "diamond",
      lane: 0,
      laneLabel: "Botanical & Natural Origins",
    },
    peptide_hormone: {
      label: "Peptide / Hormone",
      color: "#B58129",
      soft: "#F2E7CF",
      pill: "pill-ochre",
      shape: "diamond",
      lane: 2,
      laneLabel: "Peptides & Hormones",
    },
    biologic_mab: {
      label: "Monoclonal Antibody",
      color: "#445B7E",
      soft: "#DCE2EC",
      pill: "pill-indigo",
      shape: "hexagon",
      lane: 3,
      laneLabel: "Biologic mAbs & Proteins",
    },
    biologic_protein: {
      label: "Biologic Protein",
      color: "#3A547A",
      soft: "#DCE2EC",
      pill: "pill-indigo",
      shape: "roundedSquare",
      lane: 3,
      laneLabel: "Biologic mAbs & Proteins",
    },
    vaccine: {
      label: "Vaccine",
      color: "#C0553A",
      soft: "#F2DDD6",
      pill: "pill-terracotta",
      shape: "triangle",
      lane: 4,
      laneLabel: "Vaccines, mRNA & Nucleic",
    },
    mrna_nucleic: {
      label: "mRNA / Nucleic Acid",
      color: "#A43E2B",
      soft: "#F2DDD6",
      pill: "pill-terracotta",
      shape: "triangle",
      lane: 4,
      laneLabel: "Vaccines, mRNA & Nucleic",
    },
    gene_cell_therapy: {
      label: "Gene / Cell Therapy",
      color: "#6E476E",
      soft: "#EAE0EC",
      pill: "pill-plum",
      shape: "octagon",
      lane: 5,
      laneLabel: "Gene & Cell Therapies",
    },
  };

  const TIMELINE_LANES = [
    { id: 0, label: "Botanical & Natural", color: "#4B7957" },
    { id: 1, label: "Small Molecules & Topicals", color: "#1A6B6D" },
    { id: 2, label: "Peptides & Hormones", color: "#B58129" },
    { id: 3, label: "Biologic mAbs & Proteins", color: "#445B7E" },
    { id: 4, label: "Vaccines, mRNA & Nucleic", color: "#C0553A" },
    { id: 5, label: "Gene & Cell Therapies", color: "#6E476E" },
  ];

  const AXES = {
    north: { dir: "north", key: "↑ / W", shortKey: "↑", title: "Cross-Border / Sibling", color: "#C0553A" },
    east:  { dir: "east",  key: "→ / D", shortKey: "→", title: "Future / Successor", color: "#1A6B6D" },
    west:  { dir: "west",  key: "← / A", shortKey: "←", title: "Past / Ancestor", color: "#445B7E" },
    south: { dir: "south", key: "↓ / S", shortKey: "↓", title: "Mfg / Route / IP Twin", color: "#B58129" },
  };

  const COUNTRIES = [
    { key: "US", label: "United States", cls: "highlight-us" },
    { key: "FR", label: "France", cls: "highlight-fr" },
    { key: "UK", label: "United Kingdom", cls: "" },
    { key: "IN", label: "India", cls: "highlight-in" },
    { key: "JP", label: "Japan", cls: "" },
    { key: "CA", label: "Canada", cls: "" },
  ];

  const QUIZ_CATEGORIES = [
    { id: "all", label: "All Domains" },
    { id: "cross_border", label: "Cross-Border Brands" },
    { id: "law", label: "IP & Law Doctrines" },
    { id: "patents", label: "Patent Cliffs" },
    { id: "generics", label: "Generics & Biosimilars" },
    { id: "manufacturing", label: "Manufacturing" },
    { id: "application", label: "Application & Delivery" },
    { id: "history", label: "History & Discovery" },
    { id: "multihop", label: "Multi-Hop Web" },
  ];

  const CHOICE_KEYS = [
    { arrow: "↑", wasd: "W", letter: "A" },
    { arrow: "→", wasd: "D", letter: "B" },
    { arrow: "↓", wasd: "S", letter: "C" },
    { arrow: "←", wasd: "A", letter: "D" },
  ];

  // =========================================================================
  // STATE
  // =========================================================================
  const state = {
    data: null,
    nodeById: new Map(),
    doctrineById: new Map(),
    platformById: new Map(),
    methodById: new Map(),
    nodesByDoctrine: new Map(),
    nodesByPlatform: new Map(),
    mode: "web",
    activeId: null,
    graphView: "halo",
    compassIdx: { north: 0, south: 0, east: 0, west: 0 },
    trail: [],
    lastStep: null,
    pathResult: null,
    fullLayout: new Map(),
    zoomBehavior: null,
    svgSelection: null,
    zoomG: null,
    explored: {
      nodes: new Set(),
      doctrines: new Set(),
      countries: new Set(),
    },
    tlFilter: "all",
    tlActiveId: null,
    tlLaneNodes: new Map(),
    atlasTab: "medicines",
    atlasFilters: {
      q: "",
      modality: "all",
      form: "all",
      route: "all",
      platform: "all",
      doctrine: "all",
      cliff: "all",
      view: "table",
    },
    quiz: {
      category: "all",
      focusNodeId: null,
      questions: [],
      index: 0,
      answered: false,
      selectedIdx: null,
      deckCorrect: 0,
      loading: false,
      stats: {
        total: 0,
        correct: 0,
        streak: 0,
        bestStreak: 0,
        byCat: {},
      },
    },
  };

  // =========================================================================
  // DEFENSIVE UTILITIES
  // =========================================================================
  function esc(val) {
    if (val === null || val === undefined) return "";
    return String(val).replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[ch]));
  }

  function highlightMatch(text, query) {
    const safe = esc(text);
    const q = (query || "").trim();
    if (!q) return safe;
    const escapedQ = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    try {
      return safe.replace(new RegExp(`(${escapedQ})`, "ig"), '<mark class="mw-match-hl">$1</mark>');
    } catch (_) {
      return safe;
    }
  }

  function shortNodeName(raw, maxLen) {
    const cap = maxLen || 22;
    let s = String(raw || "")
      .replace(/\s*\([^)]*\)\s*/g, " ")
      .replace(/\s+[—–-]\s+.*$/, "")
      .replace(/\s+/g, " ")
      .trim();
    if (!s) s = String(raw || "").trim();
    if (s.length > cap) return `${s.slice(0, cap - 1).trimEnd()}…`;
    return s;
  }

  function modMeta(modality) {
    return MODALITY_META[modality] || {
      label: modality ? String(modality).replace(/_/g, " ") : "Medicine",
      color: "#1A6B6D",
      soft: "#D6E7E6",
      pill: "pill-teal",
      shape: "circle",
      lane: 1,
      laneLabel: "Small Molecules & Topicals",
    };
  }

  function nodeShapePath(shape, r) {
    if (shape === "circle") {
      return `M ${-r},0 A ${r},${r} 0 1,0 ${r},0 A ${r},${r} 0 1,0 ${-r},0 Z`;
    }
    if (shape === "diamond") {
      const d = r * 1.24;
      return `M 0,${-d} L ${d},0 L 0,${d} L ${-d},0 Z`;
    }
    if (shape === "hexagon") {
      const pts = [];
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i - Math.PI / 6;
        pts.push(`${(Math.cos(a) * r * 1.15).toFixed(1)},${(Math.sin(a) * r * 1.15).toFixed(1)}`);
      }
      return `M ${pts.join(" L ")} Z`;
    }
    if (shape === "triangle") {
      const h = r * 1.25;
      const w = r * 1.22;
      return `M 0,${-h} L ${w},${h * 0.85} L ${-w},${h * 0.85} Z`;
    }
    if (shape === "octagon") {
      const pts = [];
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI / 4) * i + Math.PI / 8;
        pts.push(`${(Math.cos(a) * r * 1.16).toFixed(1)},${(Math.sin(a) * r * 1.16).toFixed(1)}`);
      }
      return `M ${pts.join(" L ")} Z`;
    }
    // roundedSquare
    const s = r * 0.96;
    const c = Math.max(3, r * 0.34);
    return `M ${-s + c},${-s} H ${s - c} Q ${s},${-s} ${s},${-s + c} V ${s - c} Q ${s},${s} ${s - c},${s} H ${-s + c} Q ${-s},${s} ${-s},${s - c} V ${-s + c} Q ${-s},${-s} ${-s + c},${-s} Z`;
  }

  function showTooltip(evt, html) {
    const tip = document.getElementById("d3-tooltip");
    if (!tip) return;
    tip.innerHTML = html;
    tip.hidden = false;
    const pad = 14;
    let x = evt.clientX + pad;
    let y = evt.clientY + pad;
    const rect = tip.getBoundingClientRect();
    if (x + rect.width > window.innerWidth - 10) x = evt.clientX - rect.width - pad;
    if (y + rect.height > window.innerHeight - 10) y = evt.clientY - rect.height - pad;
    tip.style.left = `${Math.max(8, x)}px`;
    tip.style.top = `${Math.max(8, y)}px`;
  }

  function hideTooltip() {
    const tip = document.getElementById("d3-tooltip");
    if (tip) tip.hidden = true;
  }

  function getCountryCliff(node, codeVariants) {
    const list = Array.isArray(node.patent_cliff) ? node.patent_cliff : [];
    const upper = codeVariants.map((c) => c.toUpperCase());
    return list.find((c) => upper.includes(String(c.country || "").toUpperCase())) || null;
  }

  function getAllBrandStrings(node) {
    const out = [];
    const byC = node.brands_by_country || {};
    Object.keys(byC).forEach((cc) => {
      const entry = byC[cc];
      if (entry && Array.isArray(entry.brands)) {
        entry.brands.forEach((b) => {
          if (b) out.push({ country: cc, brand: b, status: entry.status || "", note: entry.formulation_note || "" });
        });
      }
    });
    return out;
  }

  function loadPersistence() {
    try {
      const rawE = localStorage.getItem(STORAGE_EXPLORED);
      if (rawE) {
        const parsed = JSON.parse(rawE);
        if (Array.isArray(parsed.nodes)) parsed.nodes.forEach((id) => state.explored.nodes.add(id));
        if (Array.isArray(parsed.doctrines)) parsed.doctrines.forEach((id) => state.explored.doctrines.add(id));
        if (Array.isArray(parsed.countries)) parsed.countries.forEach((c) => state.explored.countries.add(c));
      }
    } catch (_) {}
    try {
      const rawQ = localStorage.getItem(STORAGE_QUIZ);
      if (rawQ) {
        const parsed = JSON.parse(rawQ);
        if (parsed && typeof parsed === "object") {
          state.quiz.stats = {
            total: Number(parsed.total) || 0,
            correct: Number(parsed.correct) || 0,
            streak: Number(parsed.streak) || 0,
            bestStreak: Number(parsed.bestStreak) || 0,
            byCat: parsed.byCat && typeof parsed.byCat === "object" ? parsed.byCat : {},
          };
        }
      }
    } catch (_) {}
  }

  function saveExplored() {
    try {
      localStorage.setItem(STORAGE_EXPLORED, JSON.stringify({
        nodes: [...state.explored.nodes],
        doctrines: [...state.explored.doctrines],
        countries: [...state.explored.countries],
      }));
    } catch (_) {}
  }

  function saveQuizStats() {
    try {
      localStorage.setItem(STORAGE_QUIZ, JSON.stringify(state.quiz.stats));
    } catch (_) {}
  }

  function markNodeExplored(node) {
    if (!node) return;
    state.explored.nodes.add(node.id);
    const docs = (node.ip_protection && Array.isArray(node.ip_protection.doctrine_ids)) ? node.ip_protection.doctrine_ids : [];
    docs.forEach((d) => state.explored.doctrines.add(d));
    const bbc = node.brands_by_country || {};
    Object.keys(bbc).forEach((cc) => {
      if (bbc[cc] && Array.isArray(bbc[cc].brands) && bbc[cc].brands.length) {
        state.explored.countries.add(cc);
      }
    });
    saveExplored();
  }

  function syncUrl() {
    try {
      const url = new URL(window.location.href);
      if (state.activeId) url.searchParams.set("node", state.activeId);
      url.searchParams.set("mode", state.mode);
      window.history.replaceState({}, "", url.toString());
    } catch (_) {}
  }

  function updateMastheadAndHud() {
    const statsEl = document.getElementById("mw-stats");
    const totalNodes = state.data ? state.data.nodes.length : 0;
    const totalEdges = state.data ? (state.data.edges || []).length : 0;
    const totalDocs = state.data ? (state.data.doctrines || []).length : 0;
    const expNodes = [...state.explored.nodes].filter((id) => state.nodeById.has(id)).length;
    const expDocs = [...state.explored.doctrines].filter((id) => state.doctrineById.has(id)).length;
    const expCountries = state.explored.countries.size;
    const qStats = state.quiz.stats;
    const acc = qStats.total > 0 ? Math.round((qStats.correct / qStats.total) * 100) : 0;

    if (statsEl) {
      statsEl.innerHTML = `
        <div class="stat-pill"><span class="stat-label">Explored</span><span class="stat-val">${expNodes} / ${totalNodes}</span></div>
        <div class="stat-pill"><span class="stat-label">Curated Links</span><span class="stat-val">${totalEdges}</span></div>
        <div class="stat-pill"><span class="stat-label">IP Doctrines</span><span class="stat-val">${expDocs} / ${totalDocs}</span></div>
        <div class="stat-pill"><span class="stat-label">Quiz Mastery</span><span class="stat-val">${qStats.total ? `${acc}% · 🔥${qStats.streak}` : "Ready"}</span></div>
      `;
    }

    const fogText = document.getElementById("mw-fog-text");
    const fogFill = document.getElementById("mw-fog-fill");
    if (fogText) {
      fogText.textContent = `Explored ${expNodes} / ${totalNodes} medicines · ${expDocs} doctrines · ${expCountries} countries`;
    }
    if (fogFill && totalNodes > 0) {
      fogFill.style.width = `${Math.min(100, Math.round((expNodes / totalNodes) * 100))}%`;
    }

    renderTrailStrip();
  }

  function renderTrailStrip() {
    const el = document.getElementById("mw-trail-strip");
    if (!el) return;
    const recent = state.trail.slice(-5);
    if (!recent.length) {
      el.innerHTML = "";
      return;
    }
    const parts = recent.map((id, i) => {
      const n = state.nodeById.get(id);
      if (!n) return "";
      const isCur = i === recent.length - 1;
      return `<button type="button" class="mw-trail-chip${isCur ? " current" : ""}" data-jump-node="${esc(id)}" title="${esc(n.name)}">${esc(shortNodeName(n.name, 20))}</button>`;
    }).filter(Boolean);
    el.innerHTML = parts.join('<span class="mw-trail-sep">→</span>');
  }

  // =========================================================================
  // PRECOMPUTE DETERMINISTIC FULL-WEB SPATIAL LAYOUT
  // =========================================================================
  function computeFullWebLayout(nodes, edges) {
    const sorted = [...nodes].sort((a, b) => (a.discovery_year || 1950) - (b.discovery_year || 1950) || a.id.localeCompare(b.id));
    const rankMap = new Map();
    sorted.forEach((n, idx) => rankMap.set(n.id, idx / Math.max(1, sorted.length - 1)));

    const W = 1520;
    const H = 860;
    const simNodes = nodes.map((n) => {
      const r = rankMap.get(n.id) || 0.5;
      const lane = modMeta(n.modality).lane;
      const targetX = 110 + r * (W - 220);
      const targetY = 100 + (lane / 5) * (H - 200);
      // Deterministic tiny jitter from id hash
      let hash = 0;
      for (let i = 0; i < n.id.length; i++) hash = ((hash << 5) - hash + n.id.charCodeAt(i)) | 0;
      const jx = ((hash & 31) - 16) * 0.8;
      const jy = (((hash >> 5) & 31) - 16) * 0.8;
      return { id: n.id, x: targetX + jx, y: targetY + jy, targetX, targetY };
    });

    const nodeSet = new Set(nodes.map((n) => n.id));
    const simLinks = (edges || [])
      .filter((e) => nodeSet.has(e.source) && nodeSet.has(e.target))
      .map((e) => ({ source: e.source, target: e.target }));

    const sim = d3.forceSimulation(simNodes)
      .force("x", d3.forceX((d) => d.targetX).strength(0.55))
      .force("y", d3.forceY((d) => d.targetY).strength(0.42))
      .force("collide", d3.forceCollide(36).strength(0.95))
      .force("link", d3.forceLink(simLinks).id((d) => d.id).distance(110).strength(0.06))
      .stop();

    for (let i = 0; i < 150; i++) sim.tick();

    state.fullLayout.clear();
    simNodes.forEach((n) => {
      state.fullLayout.set(n.id, { x: n.x, y: n.y });
    });
  }

  // =========================================================================
  // NAVIGATION & MODE SWITCHING
  // =========================================================================
  function setMode(mode) {
    if (!["web", "timeline", "atlas", "quiz"].includes(mode)) mode = "web";
    state.mode = mode;

    document.querySelectorAll(".mw-mode-tabs .nav-tab").forEach((btn) => {
      const on = btn.dataset.mode === mode;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
    });

    ["web", "timeline", "atlas", "quiz"].forEach((m) => {
      const sec = document.getElementById(`view-${m}`);
      if (sec) {
        sec.hidden = m !== mode;
        sec.classList.toggle("active", m === mode);
      }
    });

    syncUrl();
    hideTooltip();

    if (mode === "web") {
      renderWebGraph({ animateCamera: false });
      renderCompassHud();
    } else if (mode === "timeline") {
      if (!state.tlActiveId) state.tlActiveId = state.activeId;
      renderTimeline();
    } else if (mode === "atlas") {
      renderAtlas();
    } else if (mode === "quiz") {
      if (!state.quiz.questions.length && !state.quiz.loading) {
        fetchQuizDeck(state.quiz.category, state.quiz.focusNodeId);
      } else {
        renderQuizArena();
      }
    }
  }

  function selectNode(nodeId, opts) {
    const o = opts || {};
    const node = state.nodeById.get(nodeId);
    if (!node) return;
    const prevId = state.activeId;
    state.activeId = node.id;
    state.tlActiveId = node.id;
    state.compassIdx = { north: 0, south: 0, east: 0, west: 0 };

    if (!o.skipTrail) {
      if (state.trail[state.trail.length - 1] !== node.id) {
        state.trail.push(node.id);
        if (state.trail.length > 40) state.trail.shift();
      }
    }

    if (prevId && prevId !== node.id) {
      state.lastStep = { fromId: prevId, toId: node.id, dir: o.dir || null, ts: Date.now() };
    }

    markNodeExplored(node);
    syncUrl();
    updateMastheadAndHud();

    if (o.switchToWeb && state.mode !== "web") {
      setMode("web");
    }

    renderDossier(node);
    if (state.mode === "web") {
      renderCompassHud();
      renderWebGraph({ animateCamera: true, pulseDir: o.dir || null });
    } else if (state.mode === "timeline") {
      renderTimeline();
    }

    // Sync Pathfinder "From" selector if open and untouched
    const fromSel = document.getElementById("mw-path-from");
    if (fromSel && !state.pathResult) {
      fromSel.value = node.id;
    }
  }

  function getCompassExits(node, dir) {
    if (!node || !node.compass || !Array.isArray(node.compass[dir])) return [];
    return node.compass[dir].filter((ex) => ex && ex.target_id && state.nodeById.has(ex.target_id));
  }

  function stepDirection(dir) {
    const node = state.nodeById.get(state.activeId);
    if (!node) return;
    const exits = getCompassExits(node, dir);
    if (!exits.length) return;
    const idx = (state.compassIdx[dir] || 0) % exits.length;
    const target = exits[idx];
    flashCompassCard(dir);
    selectNode(target.target_id, { dir });
  }

  function cycleAxis(dir, delta) {
    const node = state.nodeById.get(state.activeId);
    if (!node) return;
    const dirs = dir === "all" ? ["north", "east", "south", "west"] : [dir];
    dirs.forEach((d) => {
      const exits = getCompassExits(node, d);
      if (exits.length > 1) {
        state.compassIdx[d] = ((state.compassIdx[d] || 0) + delta + exits.length) % exits.length;
      }
    });
    renderCompassHud();
    if (state.mode === "web") {
      renderWebGraph({ animateCamera: false });
    }
  }

  function stepBack() {
    if (state.trail.length < 2) return;
    state.trail.pop();
    const prevId = state.trail[state.trail.length - 1];
    selectNode(prevId, { skipTrail: true });
  }

  function randomWarp() {
    if (!state.data || !state.data.nodes.length) return;
    const pool = state.data.nodes.filter((n) => n.id !== state.activeId);
    const unexplored = pool.filter((n) => !state.explored.nodes.has(n.id));
    const list = unexplored.length ? unexplored : pool;
    const pick = list[Math.floor(Math.random() * list.length)];
    if (pick) selectNode(pick.id, { switchToWeb: state.mode !== "web" });
  }

  function flashCompassCard(dir) {
    const card = document.querySelector(`.mw-dir-card.dir-${dir}`);
    if (!card) return;
    card.classList.add("flash");
    setTimeout(() => card.classList.remove("flash"), 190);
  }

  // =========================================================================
  // MODE 1: WEB GRAPH RENDERING (D3 v7)
  // =========================================================================
  function initGraphSvg() {
    const svg = d3.select("#mw-graph-svg");
    svg.selectAll("*").remove();

    const defs = svg.append("defs");
    const markerSpecs = [
      { id: "arrow-west", color: "#445B7E" },
      { id: "arrow-east", color: "#1A6B6D" },
      { id: "arrow-north", color: "#C0553A" },
      { id: "arrow-south", color: "#B58129" },
      { id: "arrow-trail", color: "#C78A2C" },
      { id: "arrow-path", color: "#C0553A" },
      { id: "arrow-muted", color: "#7C8790" },
    ];
    markerSpecs.forEach((m) => {
      defs.append("marker")
        .attr("id", m.id)
        .attr("viewBox", "0 -5 10 10")
        .attr("refX", 22)
        .attr("refY", 0)
        .attr("markerWidth", 6)
        .attr("markerHeight", 6)
        .attr("orient", "auto")
        .append("path")
        .attr("d", "M0,-4.5L9,0L0,4.5Z")
        .attr("fill", m.color);
    });

    const zoomG = svg.append("g").attr("class", "mw-zoom-layer");
    zoomG.append("g").attr("class", "mw-layer-guides");
    zoomG.append("g").attr("class", "mw-layer-edges");
    zoomG.append("g").attr("class", "mw-layer-nodes");
    zoomG.append("g").attr("class", "mw-layer-badges");

    const zoom = d3.zoom()
      .scaleExtent([0.32, 2.8])
      .on("zoom", (event) => {
        zoomG.attr("transform", event.transform);
      });

    svg.call(zoom);
    state.svgSelection = svg;
    state.zoomG = zoomG;
    state.zoomBehavior = zoom;
  }

  function buildHaloScene(activeNode) {
    const positions = new Map();
    const visibleIds = new Set([activeNode.id]);
    const primaryExits = {};
    const cardinalEdges = [];
    const frontierNodes = [];
    const dirs = ["west", "east", "north", "south"];

    positions.set(activeNode.id, { x: 0, y: 0, role: "active" });

    // Compact compass-quadrant geometry tuned for unobstructed framing between top & bottom HUDs
    const dirConfigs = {
      west:  { base: [-240, 0],  altOffsets: [[-238, -100], [-238, 100]], frontier: [-348, 0] },
      east:  { base: [240, 0],   altOffsets: [[238, -100], [238, 100]],   frontier: [348, 0] },
      north: { base: [0, -146],  altOffsets: [[-148, -142], [148, -142]], frontier: [94, -190] },
      south: { base: [0, 146],   altOffsets: [[-148, 142], [148, 142]],   frontier: [-94, 190] },
    };

    const exitsByDir = {};
    const selIdxByDir = {};
    dirs.forEach((dir) => {
      const exits = getCompassExits(activeNode, dir);
      exitsByDir[dir] = exits;
      selIdxByDir[dir] = exits.length ? (state.compassIdx[dir] || 0) % exits.length : 0;
    });

    // PASS 1: Place ALL 4 primary exits FIRST so no alternate/trail node ever steals a cardinal slot
    dirs.forEach((dir) => {
      const exits = exitsByDir[dir];
      if (!exits.length) return;
      const primary = exits[selIdxByDir[dir]];
      primaryExits[dir] = primary;
      const cfg = dirConfigs[dir];
      if (!positions.has(primary.target_id)) {
        positions.set(primary.target_id, { x: cfg.base[0], y: cfg.base[1], role: "primary", dir });
        visibleIds.add(primary.target_id);
      }
      cardinalEdges.push({
        source: activeNode.id,
        target: primary.target_id,
        dir,
        primary: true,
        inferred: Boolean(primary.inferred),
        label: primary.label || primary.relation || "",
        detail: primary.detail || "",
      });
    });

    // PASS 2: Place up to 2 alternate exits + 2-hop frontier ghost per axis
    dirs.forEach((dir) => {
      const exits = exitsByDir[dir];
      if (!exits.length) return;
      const selIdx = selIdxByDir[dir];
      const primary = primaryExits[dir];
      const cfg = dirConfigs[dir];

      const alts = exits.filter((_, i) => i !== selIdx).slice(0, 2);
      alts.forEach((alt, idx) => {
        if (!positions.has(alt.target_id)) {
          const pt = cfg.altOffsets[idx];
          positions.set(alt.target_id, { x: pt[0], y: pt[1], role: "alternate", dir });
          visibleIds.add(alt.target_id);
        }
        cardinalEdges.push({
          source: activeNode.id,
          target: alt.target_id,
          dir,
          primary: false,
          inferred: Boolean(alt.inferred),
          label: alt.label || alt.relation || "",
          detail: alt.detail || "",
        });
      });

      const primaryNode = primary && state.nodeById.get(primary.target_id);
      if (primaryNode) {
        const nextExits = getCompassExits(primaryNode, dir);
        const hop2 = nextExits.find((e) => !visibleIds.has(e.target_id));
        if (hop2) {
          positions.set(hop2.target_id, { x: cfg.frontier[0], y: cfg.frontier[1], role: "frontier", dir });
          visibleIds.add(hop2.target_id);
          frontierNodes.push({ source: primary.target_id, target: hop2.target_id, dir });
        }
      }
    });

    // Include recent walked trail nodes (up to 3 not already placed) in a tidy outer arc
    const extraTrail = state.trail.slice(-6, -1).filter((id) => !visibleIds.has(id)).slice(-2);
    extraTrail.forEach((id, idx) => {
      const xOff = -332;
      const yOff = idx === 0 ? -128 : -64;
      positions.set(id, { x: xOff, y: yOff, role: "trail" });
      visibleIds.add(id);
    });

    // Include pathfinder hops if active
    if (state.pathResult && Array.isArray(state.pathResult.nodeIds)) {
      const extraPath = state.pathResult.nodeIds.filter((id) => !visibleIds.has(id));
      extraPath.forEach((id, idx) => {
        const xOff = 332;
        const yOff = -126 + idx * 58;
        positions.set(id, { x: xOff, y: yOff, role: "path" });
        visibleIds.add(id);
      });
    }

    return { positions, visibleIds, primaryExits, cardinalEdges, frontierNodes };
  }

  function renderWebGraph(opts) {
    const o = opts || {};
    if (!state.data || !state.activeId || !state.zoomG) return;
    const activeNode = state.nodeById.get(state.activeId);
    if (!activeNode) return;

    const wrap = document.getElementById("mw-canvas-wrap");
    const width = Math.max(420, wrap ? wrap.clientWidth : 800);
    const height = Math.max(460, wrap ? wrap.clientHeight : 640);

    const guidesG = state.zoomG.select(".mw-layer-guides");
    const edgesG = state.zoomG.select(".mw-layer-edges");
    const nodesG = state.zoomG.select(".mw-layer-nodes");
    const badgesG = state.zoomG.select(".mw-layer-badges");

    guidesG.selectAll("*").remove();
    edgesG.selectAll("*").remove();
    nodesG.selectAll("*").remove();
    badgesG.selectAll("*").remove();

    const isHalo = state.graphView === "halo";
    let positions = new Map();
    let visibleNodeList = [];
    let renderEdges = [];
    let primaryExits = {};

    const trailPairs = new Set();
    for (let i = 0; i < state.trail.length - 1; i++) {
      trailPairs.add(`${state.trail[i]}->${state.trail[i + 1]}`);
      trailPairs.add(`${state.trail[i + 1]}->${state.trail[i]}`);
    }
    const pathPairs = state.pathResult ? state.pathResult.edgeKeys : new Set();

    if (isHalo) {
      const scene = buildHaloScene(activeNode);
      positions = scene.positions;
      primaryExits = scene.primaryExits;
      visibleNodeList = [...scene.visibleIds].map((id) => state.nodeById.get(id)).filter(Boolean);

      // Subtle compass rose crosshair guides
      guidesG.append("line").attr("x1", -390).attr("y1", 0).attr("x2", 390).attr("y2", 0)
        .attr("stroke", "rgba(42,52,59,0.09)").attr("stroke-dasharray", "4 6");
      guidesG.append("line").attr("x1", 0).attr("y1", -205).attr("x2", 0).attr("y2", 205)
        .attr("stroke", "rgba(42,52,59,0.09)").attr("stroke-dasharray", "4 6");
      guidesG.append("circle").attr("cx", 0).attr("cy", 0).attr("r", 172)
        .attr("fill", "none").attr("stroke", "rgba(42,52,59,0.07)").attr("stroke-dasharray", "3 5");

      // Subtle quadrant labels kept strictly inside the safe Halo envelope
      const qLabels = [
        { x: -378, y: -18, txt: "← PAST / ANCESTORS", fill: "#445B7E", anchor: "start" },
        { x: 378, y: -18, txt: "FUTURE / SUCCESSORS →", fill: "#1A6B6D", anchor: "end" },
        { x: 0, y: -192, txt: "↑ CROSS-BORDER & SIBLINGS", fill: "#C0553A", anchor: "middle" },
        { x: 0, y: 204, txt: "↓ MFG, ROUTE & IP TWINS", fill: "#B58129", anchor: "middle" },
      ];
      qLabels.forEach((q) => {
        guidesG.append("text")
          .attr("x", q.x).attr("y", q.y)
          .attr("text-anchor", q.anchor)
          .attr("fill", q.fill)
          .attr("opacity", 0.58)
          .attr("font-family", "var(--font-mono)")
          .attr("font-size", "9.5px")
          .attr("letter-spacing", "0.08em")
          .text(q.txt);
      });

      // Edges: cardinal + frontier + trail + pathfinder
      scene.cardinalEdges.forEach((e) => {
        renderEdges.push({
          source: e.source,
          target: e.target,
          kind: "cardinal",
          dir: e.dir,
          primary: e.primary,
          inferred: e.inferred,
          label: e.label,
          detail: e.detail,
        });
      });
      scene.frontierNodes.forEach((f) => {
        renderEdges.push({ source: f.source, target: f.target, kind: "frontier", dir: f.dir });
      });

      // Trail edges between visible nodes
      for (let i = 0; i < state.trail.length - 1; i++) {
        const a = state.trail[i];
        const b = state.trail[i + 1];
        if (positions.has(a) && positions.has(b)) {
          renderEdges.push({ source: a, target: b, kind: "trail" });
        }
      }

      // Pathfinder edges between visible nodes
      if (state.pathResult && state.pathResult.nodeIds.length > 1) {
        const pIds = state.pathResult.nodeIds;
        for (let i = 0; i < pIds.length - 1; i++) {
          if (positions.has(pIds[i]) && positions.has(pIds[i + 1])) {
            renderEdges.push({ source: pIds[i], target: pIds[i + 1], kind: "path" });
          }
        }
      }
    } else {
      // FULL ENDLESS WEB MODE
      visibleNodeList = state.data.nodes;
      visibleNodeList.forEach((n) => {
        const pt = state.fullLayout.get(n.id) || { x: 400, y: 300 };
        positions.set(n.id, { x: pt.x, y: pt.y, role: n.id === activeNode.id ? "active" : "world" });
      });

      // Era guide stripes in Full Web
      const eraGuides = [
        { x: 140, txt: "1796–1920s · BOTANICAL & EARLY" },
        { x: 520, txt: "1940s–1970s · SYNTHETIC BOOM" },
        { x: 960, txt: "1980s–2000s · TARGETED & mAbs" },
        { x: 1360, txt: "2010s–2026 · GLP-1, mRNA & GENE" },
      ];
      eraGuides.forEach((g) => {
        guidesG.append("line").attr("x1", g.x).attr("y1", 30).attr("x2", g.x).attr("y2", 830)
          .attr("stroke", "rgba(42,52,59,0.07)").attr("stroke-dasharray", "4 6");
        guidesG.append("text").attr("x", g.x + 8).attr("y", 46)
          .attr("font-family", "var(--font-mono)").attr("font-size", "10px")
          .attr("fill", "#6C767E").attr("opacity", 0.72).text(g.txt);
      });

      // Background curated edges
      (state.data.edges || []).forEach((e) => {
        if (positions.has(e.source) && positions.has(e.target)) {
          renderEdges.push({
            source: e.source,
            target: e.target,
            kind: "world",
            label: e.label || "",
            detail: e.detail || "",
          });
        }
      });

      // Active node's 4 primary cardinal exits highlighted
      ["west", "east", "north", "south"].forEach((dir) => {
        const exits = getCompassExits(activeNode, dir);
        if (!exits.length) return;
        const selIdx = (state.compassIdx[dir] || 0) % exits.length;
        const primary = exits[selIdx];
        primaryExits[dir] = primary;
        renderEdges.push({
          source: activeNode.id,
          target: primary.target_id,
          kind: "cardinal",
          dir,
          primary: true,
          inferred: Boolean(primary.inferred),
          label: primary.label || "",
          detail: primary.detail || "",
        });
      });

      // Trail & Pathfinder edges
      for (let i = 0; i < state.trail.length - 1; i++) {
        const a = state.trail[i];
        const b = state.trail[i + 1];
        if (positions.has(a) && positions.has(b)) {
          renderEdges.push({ source: a, target: b, kind: "trail" });
        }
      }
      if (state.pathResult && state.pathResult.nodeIds.length > 1) {
        const pIds = state.pathResult.nodeIds;
        for (let i = 0; i < pIds.length - 1; i++) {
          if (positions.has(pIds[i]) && positions.has(pIds[i + 1])) {
            renderEdges.push({ source: pIds[i], target: pIds[i + 1], kind: "path" });
          }
        }
      }
    }

    // Assign distinct curve offsets if multiple cardinal edges share the same endpoint pair
    const pairCount = new Map();
    renderEdges.forEach((e) => {
      const k = `${e.source}->${e.target}`;
      const seen = pairCount.get(k) || 0;
      pairCount.set(k, seen + 1);
      if (e.kind === "cardinal" && e.primary) {
        e._curve = seen === 0 ? 0.10 : (seen === 1 ? -0.28 : 0.30);
      } else if (e.kind === "cardinal") {
        e._curve = seen === 0 ? 0.18 : -0.22;
      } else {
        e._curve = 0.14;
      }
    });

    // Helper for curved Bezier path & exact midpoint between two points
    function edgeGeometry(e) {
      const p1 = positions.get(e.source);
      const p2 = positions.get(e.target);
      if (!p1 || !p2) return null;
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const dist = Math.hypot(dx, dy) || 1;
      const curve = e._curve !== undefined ? e._curve : 0.14;
      const nx = -dy / dist;
      const ny = dx / dist;
      const cx = (p1.x + p2.x) / 2 + nx * dist * curve;
      const cy = (p1.y + p2.y) / 2 + ny * dist * curve;
      const mx = 0.25 * p1.x + 0.5 * cx + 0.25 * p2.x;
      const my = 0.25 * p1.y + 0.5 * cy + 0.25 * p2.y;
      return {
        d: `M ${p1.x.toFixed(1)},${p1.y.toFixed(1)} Q ${cx.toFixed(1)},${cy.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`,
        mx,
        my,
      };
    }

    function edgePathD(e) {
      const g = edgeGeometry(e);
      return g ? g.d : "";
    }

    // Render edges
    edgesG.selectAll("path")
      .data(renderEdges)
      .join("path")
      .attr("class", (d) => {
        const cls = ["mw-edge"];
        if (d.kind === "cardinal") cls.push("cardinal");
        if (d.inferred) cls.push("inferred");
        if (d.kind === "trail") cls.push("trail-edge");
        if (d.kind === "path") cls.push("path-edge");
        if (state.lastStep && ((d.source === state.lastStep.fromId && d.target === state.lastStep.toId) || (d.target === state.lastStep.fromId && d.source === state.lastStep.toId))) {
          if (Date.now() - state.lastStep.ts < 1200) cls.push("pulse");
        }
        return cls.join(" ");
      })
      .attr("d", edgePathD)
      .attr("stroke", (d) => {
        if (d.kind === "path") return "#C0553A";
        if (d.kind === "trail") return "#C78A2C";
        if (d.kind === "cardinal") return AXES[d.dir] ? AXES[d.dir].color : "#1A6B6D";
        if (d.kind === "frontier") return "rgba(76,87,96,0.22)";
        return "rgba(76,87,96,0.18)";
      })
      .attr("stroke-opacity", (d) => {
        if (d.kind === "cardinal" && !d.primary) return 0.42;
        if (d.kind === "frontier") return 0.35;
        return null;
      })
      .attr("marker-end", (d) => {
        if (d.kind === "path") return "url(#arrow-path)";
        if (d.kind === "cardinal" && d.primary && d.dir) return `url(#arrow-${d.dir})`;
        return null;
      });

    // Render primary cardinal direction badges on Halo edges with collision-free placement
    if (isHalo) {
      const placedBadges = [];
      ["west", "east", "north", "south"].forEach((dir) => {
        const ex = primaryExits[dir];
        if (!ex) return;
        const matchEdge = renderEdges.find((re) => re.kind === "cardinal" && re.primary && re.dir === dir);
        const geom = matchEdge ? edgeGeometry(matchEdge) : null;
        if (!geom) return;

        const ax = AXES[dir];
        const shortLbl = shortNodeName(ex.label || ax.title, 22);
        const textW = Math.max(54, shortLbl.length * 5.7 + 24);
        let mx = geom.mx;
        let my = geom.my;

        // Keep N/S badges neatly clear of the central active node label directly below (0,0)
        if (dir === "south" && Math.abs(mx) < 40 && my < 74) my = 78;
        if (dir === "north" && Math.abs(mx) < 40 && my > -64) my = -68;

        // Repel against any already-placed cardinal badge so two badges never stack
        for (let iter = 0; iter < 4; iter++) {
          let bumped = false;
          for (const prev of placedBadges) {
            const minDx = (textW + prev.w) / 2 + 8;
            if (Math.abs(mx - prev.x) < minDx && Math.abs(my - prev.y) < 25) {
              my += (my >= prev.y ? 26 : -26);
              bumped = true;
            }
          }
          if (!bumped) break;
        }
        placedBadges.push({ x: mx, y: my, w: textW });

        const g = badgesG.append("g")
          .attr("transform", `translate(${mx.toFixed(1)}, ${my.toFixed(1)})`)
          .style("cursor", "pointer")
          .on("click", () => stepDirection(dir));

        g.append("rect")
          .attr("class", "mw-dir-badge-bg")
          .attr("x", -textW / 2)
          .attr("y", -10)
          .attr("width", textW)
          .attr("height", 20)
          .attr("fill", ax.color)
          .attr("stroke", "#F2EFE8");

        g.append("text")
          .attr("class", "mw-dir-badge-txt")
          .attr("text-anchor", "middle")
          .attr("dy", "0.35em")
          .text(`${ax.shortKey} ${shortLbl}`);
      });
    }

    // Active node ripple pulse
    const activePt = positions.get(activeNode.id);
    if (activePt) {
      nodesG.append("circle")
        .attr("class", "mw-active-ripple")
        .attr("cx", activePt.x)
        .attr("cy", activePt.y)
        .attr("stroke", modMeta(activeNode.modality).color);
    }

    // Path node set for glow ring
    const pathNodeSet = new Set(state.pathResult ? state.pathResult.nodeIds : []);
    const primaryTargetSet = new Set(Object.values(primaryExits).map((e) => e.target_id));

    // Render Nodes
    const nodeSel = nodesG.selectAll("g.mw-node")
      .data(visibleNodeList, (d) => d.id)
      .join("g")
      .attr("class", (d) => {
        const cls = ["mw-node"];
        if (d.id === activeNode.id) cls.push("active");
        const meta = positions.get(d.id);
        if (meta && meta.role === "frontier") cls.push("unvisited-dim");
        if (!isHalo && !state.explored.nodes.has(d.id) && d.id !== activeNode.id && !primaryTargetSet.has(d.id) && !pathNodeSet.has(d.id)) {
          cls.push("unvisited-dim");
        }
        return cls.join(" ");
      })
      .attr("transform", (d) => {
        const pt = positions.get(d.id) || { x: 0, y: 0 };
        return `translate(${pt.x.toFixed(1)},${pt.y.toFixed(1)})`;
      })
      .on("click", (evt, d) => {
        evt.stopPropagation();
        if (d.id !== state.activeId) selectNode(d.id);
      })
      .on("mouseenter", (evt, d) => {
        const mm = modMeta(d.modality);
        const usB = (d.brands_by_country && d.brands_by_country.US && d.brands_by_country.US.brands) ? d.brands_by_country.US.brands.slice(0, 2).join(", ") : "—";
        const frB = (d.brands_by_country && d.brands_by_country.FR && d.brands_by_country.FR.brands) ? d.brands_by_country.FR.brands.slice(0, 2).join(", ") : "—";
        showTooltip(evt, `
          <div class="tip-meta">${esc(mm.label)} · ${esc(d.discovery_year || "")} · ${esc(d.therapeutic_class || "")}</div>
          <strong>${esc(d.name)}</strong>
          <div>US: ${esc(usB)} · FR: ${esc(frB)}</div>
          <div style="margin-top:4px;opacity:.85">${esc((d.summary || "").slice(0, 130))}${(d.summary || "").length > 130 ? "…" : ""}</div>
        `);
      })
      .on("mousemove", (evt) => {
        const tip = document.getElementById("d3-tooltip");
        if (tip && !tip.hidden) {
          tip.style.left = `${Math.min(window.innerWidth - tip.offsetWidth - 10, evt.clientX + 14)}px`;
          tip.style.top = `${Math.min(window.innerHeight - tip.offsetHeight - 10, evt.clientY + 14)}px`;
        }
      })
      .on("mouseleave", hideTooltip);

    // Outer halo ring for active / path / explored nodes
    nodeSel.each(function (d) {
      const g = d3.select(this);
      const mm = modMeta(d.modality);
      const posInfo = positions.get(d.id) || {};
      const isActive = d.id === activeNode.id;
      const isPrimary = primaryTargetSet.has(d.id);
      const isPath = pathNodeSet.has(d.id);
      const isExplored = state.explored.nodes.has(d.id);
      const r = isActive ? 20 : (isPrimary ? 15 : (posInfo.role === "frontier" ? 9 : (isHalo ? 12 : 10.5)));

      if (isActive) {
        g.append("circle").attr("r", r + 7).attr("fill", mm.soft).attr("stroke", mm.color).attr("stroke-width", 2.2);
      } else if (isPath) {
        g.append("circle").attr("r", r + 5).attr("fill", "none").attr("stroke", "#C0553A").attr("stroke-width", 2.2).attr("stroke-dasharray", "3 2");
      } else if (isExplored) {
        g.append("circle").attr("r", r + 3.5).attr("fill", "none").attr("stroke", "#C78A2C").attr("stroke-width", 1.3).attr("opacity", 0.75);
      }

      g.append("path")
        .attr("d", nodeShapePath(mm.shape, r))
        .attr("fill", isActive ? mm.color : (isExplored || isPrimary ? mm.color : "#FAF8F3"))
        .attr("fill-opacity", isActive ? 1 : (isExplored || isPrimary ? 0.92 : 0.96))
        .attr("stroke", isActive ? "#FAF8F3" : mm.color)
        .attr("stroke-width", isActive ? 2.5 : 2.1);

      // Node Label (concise short name to prevent overlap; full name shown in tooltip & dossier)
      const showLabel = isHalo || isActive || isPrimary || isPath || isExplored;
      if (showLabel) {
        const lblMax = isActive ? 24 : (isPrimary ? 21 : 17);
        g.append("text")
          .attr("class", "mw-node-label")
          .attr("y", r + 14)
          .attr("text-anchor", "middle")
          .text(shortNodeName(d.name, lblMax));

        if (isActive || (isHalo && isPrimary)) {
          g.append("text")
            .attr("class", "mw-node-sublabel")
            .attr("y", r + 26)
            .attr("text-anchor", "middle")
            .text(`${d.discovery_year || ""} · ${mm.label}`);
        }
      }
    });

    // Camera framing — measure unobstructed safe box between top HUD and bottom Compass HUD
    if (isHalo) {
      const stageEl = document.getElementById("mw-stage");
      const fogEl = document.getElementById("mw-discovery-hud");
      const compEl = document.getElementById("mw-compass-hud");
      let safeTop = 108;
      let safeBottom = height - 156;
      if (stageEl) {
        const sr = stageEl.getBoundingClientRect();
        if (fogEl) {
          const fr = fogEl.getBoundingClientRect();
          if (fr.height > 0) safeTop = Math.max(96, Math.round(fr.bottom - sr.top) + 12);
        }
        if (compEl) {
          const cr = compEl.getBoundingClientRect();
          if (cr.height > 0) safeBottom = Math.min(height - 120, Math.round(cr.top - sr.top) - 10);
        }
      }
      const safeW = Math.max(360, width - 56);
      const safeH = Math.max(250, safeBottom - safeTop);
      // Halo visual extent: x in [-405, +405] (810), y in [-208, +218] (426)
      const scale = Math.max(0.55, Math.min(1.04, Math.min(safeW / 810, safeH / 428)));
      const tx = width / 2;
      const ty = safeTop + safeH / 2 - 4;
      const transform = d3.zoomIdentity.translate(tx, ty).scale(scale);
      if (o.animateCamera) {
        state.svgSelection.transition().duration(380).ease(d3.easeCubicOut).call(state.zoomBehavior.transform, transform);
      } else {
        state.svgSelection.call(state.zoomBehavior.transform, transform);
      }
    } else if (o.animateCamera && activePt) {
      const scale = Math.max(0.75, Math.min(1.15, width / 1100));
      const tx = width / 2 - activePt.x * scale;
      const ty = height / 2 - activePt.y * scale - 16;
      const transform = d3.zoomIdentity.translate(tx, ty).scale(scale);
      state.svgSelection.transition().duration(480).ease(d3.easeCubicOut).call(state.zoomBehavior.transform, transform);
    } else if (o.fitFull) {
      const scale = Math.min(width / 1580, height / 920) * 0.94;
      const tx = (width - 1520 * scale) / 2;
      const ty = (height - 860 * scale) / 2;
      const transform = d3.zoomIdentity.translate(tx, ty).scale(scale);
      state.svgSelection.transition().duration(420).ease(d3.easeCubicOut).call(state.zoomBehavior.transform, transform);
    }
  }

  function renderCompassHud() {
    const el = document.getElementById("mw-compass-hud");
    const node = state.nodeById.get(state.activeId);
    if (!el || !node) return;

    const order = ["north", "east", "west", "south"];
    const cards = order.map((dir) => {
      const ax = AXES[dir];
      const exits = getCompassExits(node, dir);
      const idx = exits.length ? (state.compassIdx[dir] || 0) % exits.length : 0;
      const cur = exits[idx];
      if (!cur) {
        return `
          <div class="mw-dir-card dir-${dir}">
            <div class="mw-dir-main">
              <div class="mw-dir-top"><span class="mw-dir-key">${ax.key}</span><span>${ax.title}</span></div>
              <div class="mw-dir-name">No exit</div>
            </div>
          </div>
        `;
      }
      const yr = cur.discovery_year ? ` (${cur.discovery_year})` : "";
      const tag = cur.inferred ? "bridge" : "curated";
      return `
        <div class="mw-dir-card dir-${dir}">
          <button type="button" class="mw-dir-main" data-step-dir="${dir}" title="${esc(cur.detail || cur.label || "")}">
            <div class="mw-dir-top">
              <span class="mw-dir-key">${ax.key}</span>
              <span>${ax.title}</span>
            </div>
            <div class="mw-dir-name">${esc(shortNodeName(cur.target_name || cur.target_id, 26))}${esc(yr)}</div>
            <div class="mw-dir-rel">${esc(cur.label || cur.relation || "")} · <span class="mono">${tag}</span></div>
          </button>
          ${exits.length > 1 ? `
            <div class="mw-dir-cycle">
              <button type="button" class="mw-cycle-btn" data-cycle-dir="${dir}" data-cycle-delta="-1" title="Previous alternate exit">▴</button>
              <span class="mw-cycle-idx">${idx + 1}/${exits.length}</span>
              <button type="button" class="mw-cycle-btn" data-cycle-dir="${dir}" data-cycle-delta="1" title="Next alternate exit">▾</button>
            </div>
          ` : ""}
        </div>
      `;
    }).join("");

    el.innerHTML = `
      <div class="mw-compass-grid">${cards}</div>
      <div class="mw-compass-foot">
        <span>Active: <strong>${esc(shortNodeName(node.name, 24))}</strong> · <kbd>Q</kbd>/<kbd>E</kbd> cycle exits</span>
        <div class="mw-compass-foot-btns">
          <button type="button" class="mw-mini-action" id="mw-btn-back" ${state.trail.length < 2 ? "disabled" : ""}>⌫ Back</button>
          <button type="button" class="mw-mini-action" id="mw-btn-warp">R Warp</button>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // RIGHT STICKY DOSSIER INSPECTOR
  // =========================================================================
  function renderDossier(node) {
    const el = document.getElementById("mw-dossier");
    if (!el || !node) return;

    const mm = modMeta(node.modality);
    const app = node.application || {};
    const mfg = node.manufacturing || {};
    const ip = node.ip_protection || {};
    const bbc = node.brands_by_country || {};
    const cliffs = Array.isArray(node.patent_cliff) ? node.patent_cliff : [];
    const timeline = Array.isArray(node.timeline) ? node.timeline : [];
    const hooks = Array.isArray(node.quiz_hooks) ? node.quiz_hooks : [];

    // Country Equivalence Grid
    const countryTiles = COUNTRIES.map((c) => {
      const info = bbc[c.key] || {};
      const brands = Array.isArray(info.brands) && info.brands.length ? info.brands.join(" / ") : "Generic INN";
      return `
        <div class="mw-country-tile ${c.cls}">
          <div class="mw-country-head">
            <span class="mw-country-code">${c.key} · ${c.label}</span>
            ${info.status ? `<span class="mw-rx-tag">${esc(info.status)}</span>` : ""}
          </div>
          <div class="mw-brand-list">${esc(brands)}</div>
          ${info.formulation_note ? `<div class="mw-form-note">${esc(info.formulation_note)}</div>` : ""}
        </div>
      `;
    }).join("");

    // Doctrine Chips
    const docIds = Array.isArray(ip.doctrine_ids) ? ip.doctrine_ids : [];
    const docChips = docIds.map((did) => {
      const d = state.doctrineById.get(did);
      const label = d ? d.name : did.replace(/_/g, " ");
      return `<button type="button" class="mw-doc-chip" data-open-doctrine="${esc(did)}">⚖ ${esc(label)}</button>`;
    }).join("");

    // Manufacturing Platform Chips
    const platIds = Array.isArray(mfg.platform_ids) ? mfg.platform_ids : [];
    const platChips = platIds.map((pid) => {
      const p = state.platformById.get(pid);
      const label = p ? p.name : pid.replace(/_/g, " ");
      return `<button type="button" class="mw-plat-chip" data-open-platform="${esc(pid)}">⚙ ${esc(label)}</button>`;
    }).join("");

    // Patent Cliff Table Rows
    const cliffRows = cliffs.map((c) => {
      const makers = Array.isArray(c.first_generic_makers) && c.first_generic_makers.length
        ? c.first_generic_makers.join(", ")
        : "—";
      const drop = (c.price_drop_pct !== null && c.price_drop_pct !== undefined)
        ? `<span class="mw-drop-pill">−${esc(c.price_drop_pct)}%</span>`
        : "—";
      return `
        <tr>
          <td class="mono"><strong>${esc(c.country || "")}</strong></td>
          <td class="mono">${c.patent_expiry || "—"}</td>
          <td class="mono"><strong>${c.effective_loe || "—"}</strong></td>
          <td class="mono">${c.first_generic_year || "—"}</td>
          <td>${drop}</td>
          <td>
            <div>${esc(makers)}</div>
            ${c.note ? `<small class="muted">${esc(c.note)}</small>` : ""}
          </td>
        </tr>
      `;
    }).join("");

    // Difficulty meter (1..5)
    const diff = Math.max(1, Math.min(5, Number(mfg.difficulty_tier) || 2));
    const diffBars = [1, 2, 3, 4, 5].map((i) => `<i class="${i <= diff ? "on" : ""}"></i>`).join("");

    // Connected compass exits grouped by direction
    const exitsHtml = ["west", "east", "north", "south"].map((dir) => {
      const ax = AXES[dir];
      const list = getCompassExits(node, dir).slice(0, 4);
      if (!list.length) return "";
      const btns = list.map((ex) => `
        <button type="button" class="mw-exit-btn" data-jump-node="${esc(ex.target_id)}" data-jump-dir="${dir}">
          <strong>${esc(ex.target_name || ex.target_id)}</strong>
          <small>${esc(ex.label || ex.relation || "")}</small>
        </button>
      `).join("");
      return `
        <div class="mw-exits-group">
          <div class="mw-exits-head">${ax.shortKey} ${ax.title}</div>
          <div class="mw-exit-chips">${btns}</div>
        </div>
      `;
    }).join("");

    el.innerHTML = `
      <div class="mw-dossier-head">
        <div class="mw-dossier-pills">
          <span class="pill ${mm.pill}">${esc(node.modality_label || mm.label)}</span>
          ${node.era ? `<span class="pill pill-ochre">${esc(node.era)}</span>` : ""}
          ${node.therapeutic_class ? `<span class="viz-tag">${esc(node.therapeutic_class)}</span>` : ""}
        </div>
        <h2>${esc(node.name)}</h2>
        <div class="mw-dossier-inn">
          <span>INN: <strong>${esc(node.inn || node.name)}</strong></span>
          ${node.chem_formula ? `<span>${esc(node.chem_formula)}</span>` : ""}
          <span>Discovered ${esc(node.discovery_year || "—")} · Approved ${esc(node.first_approval_year || "—")} ${node.first_approval_agency ? `(${esc(node.first_approval_agency)})` : ""}</span>
        </div>
        ${node.origin ? `<p class="mw-dossier-origin"><strong>Origin:</strong> ${esc(node.origin)}</p>` : ""}
        <div class="mw-dossier-actions">
          <button type="button" class="btn small" id="mw-dossier-quiz-btn">Quiz Me on This</button>
          <button type="button" class="btn small secondary" id="mw-dossier-tl-btn">View in Timeline</button>
          <button type="button" class="btn small secondary" id="mw-dossier-path-btn">Path from Here</button>
          ${node.drugatlas_slug ? `<a class="btn small secondary" href="/medicine-atlas/drug/${encodeURIComponent(node.drugatlas_slug)}" target="_blank" rel="noopener">Drug Atlas ↗</a>` : ""}
        </div>
      </div>

      <div class="mw-dossier-jump" role="navigation" aria-label="Dossier sections">
        <button type="button" class="mw-jump-btn" data-scroll-sec="mw-sec-overview">Overview</button>
        <button type="button" class="mw-jump-btn" data-scroll-sec="mw-sec-brands">Cross-Border</button>
        <button type="button" class="mw-jump-btn" data-scroll-sec="mw-sec-ip">IP &amp; Cliffs</button>
        <button type="button" class="mw-jump-btn" data-scroll-sec="mw-sec-lab">Mfg &amp; Route</button>
        <button type="button" class="mw-jump-btn" data-scroll-sec="mw-sec-tl">Timeline</button>
        <button type="button" class="mw-jump-btn" data-scroll-sec="mw-sec-exits">Exits</button>
      </div>

      <section class="mw-dossier-sec" id="mw-sec-overview">
        <h3 class="mw-sec-title">Clinical &amp; Historical Monograph</h3>
        <p class="mw-summary-text">${esc(node.summary || "")}</p>
      </section>

      <section class="mw-dossier-sec" id="mw-sec-brands">
        <h3 class="mw-sec-title">Cross-Border Equivalence Grid <span>6 Markets</span></h3>
        <div class="mw-country-grid">${countryTiles}</div>
      </section>

      <section class="mw-dossier-sec" id="mw-sec-ip">
        <h3 class="mw-sec-title">IP Shield &amp; Country Patent Cliffs <span>Click Doctrines</span></h3>
        <div class="mw-ip-meta">
          <div class="mw-ip-row"><b>Originator &amp; Primary Patent</b>${esc(ip.originator || "—")} · ${esc(ip.primary_patent || "—")}</div>
          ${Array.isArray(ip.secondary_ip) && ip.secondary_ip.length ? `<div class="mw-ip-row"><b>Secondary / Evergreening IP</b>${esc(ip.secondary_ip.join(" · "))}</div>` : ""}
          ${Array.isArray(ip.exclusivity_types) && ip.exclusivity_types.length ? `<div class="mw-ip-row"><b>Regulatory Exclusivities</b>${esc(ip.exclusivity_types.join(" · "))}</div>` : ""}
        </div>
        ${docChips ? `<div class="mw-chip-list">${docChips}</div>` : ""}
        ${ip.legal_story ? `<div class="mw-legal-story">${esc(ip.legal_story)}</div>` : ""}
        <div class="mw-cliff-chart-box" id="mw-cliff-chart-box"></div>
        ${cliffRows ? `
          <div class="data-table-wrap">
            <table class="mw-cliff-table">
              <thead>
                <tr><th>Mkt</th><th>Pat.</th><th>LOE</th><th>Gen.</th><th>Drop</th><th>First Makers &amp; Note</th></tr>
              </thead>
              <tbody>${cliffRows}</tbody>
            </table>
          </div>
        ` : ""}
      </section>

      <section class="mw-dossier-sec" id="mw-sec-lab">
        <h3 class="mw-sec-title">Application &amp; Manufacturing Lab</h3>
        <div class="mw-lab-facts">
          <div class="mw-lab-fact"><span>Primary Route</span><strong>${esc(app.primary_route || "—")}</strong>${Array.isArray(app.routes) && app.routes.length > 1 ? `<br><small class="muted">${esc(app.routes.join(", "))}</small>` : ""}</div>
          <div class="mw-lab-fact"><span>Dosage Forms</span><strong>${esc((app.dosage_forms || []).join(", ") || "—")}</strong></div>
          <div class="mw-lab-fact"><span>Bioavailability &amp; Cadence</span>${esc(app.bioavailability || "—")}${app.dosing_cadence ? `<br><small class="muted">${esc(app.dosing_cadence)}</small>` : ""}</div>
          <div class="mw-lab-fact"><span>Storage &amp; Cold Chain</span>${esc(app.storage || "—")}</div>
        </div>
        ${app.vehicle_and_excipients ? `<div class="mw-ip-row" style="margin-bottom:8px"><b>Vehicle &amp; Excipient Science</b>${esc(app.vehicle_and_excipients)}</div>` : ""}
        <div class="mw-process-grid">
          ${mfg.api_process ? `<div class="mw-process-card"><b>API / Upstream Synthesis</b>${esc(mfg.api_process)}</div>` : ""}
          ${mfg.formulation_process ? `<div class="mw-process-card formulation"><b>Formulation &amp; Fill-Finish</b>${esc(mfg.formulation_process)}</div>` : ""}
        </div>
        ${platChips ? `<div class="mw-chip-list">${platChips}</div>` : ""}
        <div class="mw-diff-row">
          <div><span class="mono muted">COMPLEXITY TIER</span> <span class="mw-diff-bars">${diffBars}</span> <strong class="mono">${diff}/5</strong></div>
          <div class="mono muted">${esc(mfg.cost_profile || "")}</div>
        </div>
        ${Array.isArray(mfg.key_hubs) && mfg.key_hubs.length ? `<div class="mw-ip-row"><b>Global Supply Hubs</b>${esc(mfg.key_hubs.join(" · "))}</div>` : ""}
      </section>

      <section class="mw-dossier-sec" id="mw-sec-tl">
        <h3 class="mw-sec-title">Chronology &amp; Quiz Hooks</h3>
        ${timeline.length ? `<ul class="mw-mini-tl">${timeline.map((t) => `<li><b>${esc(t.year)}</b><span>${esc(t.event)}</span></li>`).join("")}</ul>` : ""}
        ${hooks.length ? `<div class="mw-ip-row"><b>Grandmaster Quiz Hooks</b><ul class="mw-hooks-list">${hooks.map((h) => `<li>${esc(h)}</li>`).join("")}</ul></div>` : ""}
      </section>

      <section class="mw-dossier-sec" id="mw-sec-exits">
        <h3 class="mw-sec-title">Connected Compass Exits</h3>
        ${exitsHtml}
      </section>
    `;

    renderPatentCliffChart(node);
  }

  function renderPatentCliffChart(node) {
    const box = document.getElementById("mw-cliff-chart-box");
    if (!box) return;
    const cliffs = (Array.isArray(node.patent_cliff) ? node.patent_cliff : []).filter(
      (c) => c.patent_expiry || c.effective_loe || c.first_generic_year
    );
    if (!cliffs.length) {
      box.innerHTML = `<div class="mono muted" style="font-size:11px;padding:4px">Open / Unpatented or no country patent-cliff timeline recorded.</div>`;
      return;
    }

    const years = [];
    if (node.first_approval_year) years.push(node.first_approval_year);
    cliffs.forEach((c) => {
      if (c.patent_expiry) years.push(c.patent_expiry);
      if (c.effective_loe) years.push(c.effective_loe);
      if (c.first_generic_year) years.push(c.first_generic_year);
    });
    const minY = Math.min(...years) - 2;
    const maxY = Math.max(...years) + 3;

    const W = 440;
    const rowH = 26;
    const margin = { top: 20, right: 20, bottom: 22, left: 48 };
    const H = margin.top + cliffs.length * rowH + margin.bottom;

    box.innerHTML = "";
    const svg = d3.select(box).append("svg")
      .attr("viewBox", `0 0 ${W} ${H}`)
      .style("width", "100%")
      .style("height", "auto")
      .style("display", "block");

    const x = d3.scaleLinear().domain([minY, maxY]).range([margin.left, W - margin.right]);

    // Axis ticks
    const xAxis = d3.axisBottom(x).ticks(5).tickFormat(d3.format("d"));
    svg.append("g")
      .attr("transform", `translate(0, ${H - margin.bottom})`)
      .call(xAxis)
      .selectAll("text")
      .style("font-family", "var(--font-mono)")
      .style("font-size", "9.5px")
      .style("fill", "#6C767E");

    // Approval vertical line
    if (node.first_approval_year) {
      svg.append("line")
        .attr("x1", x(node.first_approval_year)).attr("x2", x(node.first_approval_year))
        .attr("y1", margin.top - 4).attr("y2", H - margin.bottom)
        .attr("stroke", "#4C5760").attr("stroke-dasharray", "3 3").attr("opacity", 0.55);
      svg.append("text")
        .attr("x", x(node.first_approval_year) + 3).attr("y", 11)
        .attr("font-family", "var(--font-mono)").attr("font-size", "9px").attr("fill", "#4C5760")
        .text(`Appr ${node.first_approval_year}`);
    }

    const countryColors = { US: "#1A6B6D", EU_FR: "#445B7E", FR: "#445B7E", UK: "#586A80", IN: "#B58129", JP: "#C0553A", CA: "#4B7957" };

    cliffs.forEach((c, idx) => {
      const y = margin.top + idx * rowH + rowH / 2;
      const col = countryColors[String(c.country || "").toUpperCase()] || "#1A6B6D";
      const startY = node.first_approval_year || (c.patent_expiry ? c.patent_expiry - 10 : minY);
      const loeY = c.effective_loe || c.patent_expiry || c.first_generic_year;

      svg.append("text")
        .attr("x", margin.left - 7).attr("y", y + 3.5)
        .attr("text-anchor", "end")
        .attr("font-family", "var(--font-mono)").attr("font-size", "10px").attr("font-weight", "600")
        .attr("fill", "#1F272D")
        .text(c.country || "");

      // Exclusivity bar
      if (loeY && loeY >= startY) {
        svg.append("rect")
          .attr("x", x(startY)).attr("y", y - 5)
          .attr("width", Math.max(4, x(loeY) - x(startY))).attr("height", 10)
          .attr("rx", 3).attr("fill", col).attr("opacity", 0.72);
      }

      // Patent expiry tick
      if (c.patent_expiry) {
        svg.append("circle").attr("cx", x(c.patent_expiry)).attr("cy", y).attr("r", 3.5)
          .attr("fill", "#FAF8F3").attr("stroke", col).attr("stroke-width", 1.8);
      }

      // First generic/biosimilar diamond
      if (c.first_generic_year) {
        const gx = x(c.first_generic_year);
        svg.append("path")
          .attr("d", `M ${gx},${y - 5.5} L ${gx + 5.5},${y} L ${gx},${y + 5.5} L ${gx - 5.5},${y} Z`)
          .attr("fill", "#C0553A").attr("stroke", "#FAF8F3").attr("stroke-width", 1);
      }
    });
  }

  // =========================================================================
  // SEARCH & PATHFINDER
  // =========================================================================
  function searchNodes(query) {
    const q = (query || "").trim().toLowerCase();
    if (!q || !state.data) return [];
    const scored = [];
    state.data.nodes.forEach((n) => {
      let score = 0;
      let matchWhy = "";
      const nameL = (n.name || "").toLowerCase();
      const innL = (n.inn || "").toLowerCase();
      if (nameL === q || innL === q) {
        score = 100;
        matchWhy = n.therapeutic_class || "";
      } else if (nameL.startsWith(q) || innL.startsWith(q)) {
        score = 80;
        matchWhy = n.therapeutic_class || "";
      } else if (nameL.includes(q) || innL.includes(q)) {
        score = 60;
        matchWhy = n.therapeutic_class || "";
      }

      // Search cross-border brands
      const brands = getAllBrandStrings(n);
      for (const b of brands) {
        const bl = b.brand.toLowerCase();
        if (bl === q) {
          score = Math.max(score, 95);
          matchWhy = `${b.country} brand: ${b.brand}`;
          break;
        } else if (bl.includes(q)) {
          score = Math.max(score, 75);
          matchWhy = `${b.country} brand: ${b.brand}`;
        }
      }

      // Search therapeutic class & tags
      if (!score && (n.therapeutic_class || "").toLowerCase().includes(q)) {
        score = 40;
        matchWhy = n.therapeutic_class;
      }
      if (!score && Array.isArray(n.tags) && n.tags.some((t) => String(t).toLowerCase().includes(q))) {
        score = 35;
        matchWhy = `Tag match`;
      }

      if (score > 0) scored.push({ node: n, score, matchWhy });
    });

    scored.sort((a, b) => b.score - a.score || a.node.name.localeCompare(b.node.name));
    return scored.slice(0, 10);
  }

  async function runPathfinder(fromId, toId) {
    const out = document.getElementById("mw-path-output");
    if (!fromId || !toId) return;
    if (out) out.innerHTML = `<span class="mono muted">Tracing shortest web path…</span>`;
    try {
      const resp = await fetch(`/api/medweb/path?from=${encodeURIComponent(fromId)}&to=${encodeURIComponent(toId)}`);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const res = await resp.json();
      if (!res.found) {
        state.pathResult = null;
        if (out) out.innerHTML = `<span class="muted">No path found between those two medicines.</span>`;
        renderWebGraph({ animateCamera: false });
        return;
      }

      // Use backend node_ids directly when present, otherwise derive from hops
      const hops = Array.isArray(res.hops) ? res.hops : [];
      const nodeIds = Array.isArray(res.node_ids) && res.node_ids.length
        ? [...res.node_ids]
        : [res.from || fromId];
      const hopDetails = [];
      hops.forEach((h) => {
        const nextId = h.to_id || h.to || h.target_id || h.node_id || h.id;
        if (!Array.isArray(res.node_ids) && nextId && nextId !== nodeIds[nodeIds.length - 1]) {
          nodeIds.push(nextId);
        }
        hopDetails.push({
          from: h.from_id || h.from || "",
          to: nextId || "",
          label: h.label || h.relation || "",
          detail: h.detail || "",
          dir: h.axis || h.direction || "",
          inferred: Boolean(h.inferred),
        });
      });

      const edgeKeys = new Set();
      for (let i = 0; i < nodeIds.length - 1; i++) {
        edgeKeys.add(`${nodeIds[i]}->${nodeIds[i + 1]}`);
        edgeKeys.add(`${nodeIds[i + 1]}->${nodeIds[i]}`);
      }

      state.pathResult = { from: fromId, to: toId, nodeIds, hops: hopDetails, edgeKeys };

      if (out) {
        const pieces = nodeIds.map((nid, idx) => {
          const n = state.nodeById.get(nid);
          const lbl = n ? n.name : nid;
          const btn = `<button type="button" class="mw-path-hop-btn${nid === state.activeId ? " current" : ""}" data-jump-node="${esc(nid)}">${esc(lbl)}</button>`;
          if (idx < hopDetails.length) {
            const hd = hopDetails[idx];
            const dirGlyph = AXES[hd.dir] ? AXES[hd.dir].shortKey : "→";
            const rel = hd.label ? `<span class="mw-path-rel" title="${esc(hd.detail)}">${dirGlyph} ${esc(hd.label)}</span>` : `<span class="mw-path-rel">${dirGlyph}</span>`;
            return `${btn}${rel}`;
          }
          return btn;
        }).join("");
        const hopCount = typeof res.hop_count === "number" ? res.hop_count : Math.max(0, nodeIds.length - 1);
        out.innerHTML = `
          <div><strong>${hopCount} hop${hopCount === 1 ? "" : "s"}</strong> connecting the web${res.uses_inferred ? " <span class=\"mono muted\">(includes bridge)</span>" : ""}:</div>
          <div class="mw-path-hops">${pieces}</div>
        `;
      }

      // Switch to Full Web or keep Halo with path visible
      renderWebGraph({ animateCamera: true });
    } catch (err) {
      if (out) out.innerHTML = `<span class="muted">Pathfinder error: ${esc(err.message)}</span>`;
    }
  }

  // =========================================================================
  // MODE 2: CHRONO-PATENT RIVER (1796–2035 TIMELINE)
  // =========================================================================
  function getFilteredTimelineNodes() {
    if (!state.data) return [];
    return state.data.nodes.filter((n) => {
      if (state.tlFilter === "all") return true;
      if (state.tlFilter === "cliff_2025_2035") {
        return (n.patent_cliff || []).some((c) => {
          const y = c.effective_loe || c.patent_expiry;
          return y && y >= 2025 && y <= 2035;
        });
      }
      if (state.tlFilter === "topicals") {
        const r = ((n.application && n.application.primary_route) || "").toLowerCase();
        const forms = ((n.application && n.application.dosage_forms) || []).join(" ").toLowerCase();
        return r.includes("topical") || forms.includes("cream") || forms.includes("gel") || forms.includes("ointment");
      }
      if (state.tlFilter === "biologics") {
        return ["biologic_mab", "biologic_protein", "peptide_hormone", "vaccine", "mrna_nucleic", "gene_cell_therapy"].includes(n.modality);
      }
      if (state.tlFilter === "divergent") {
        const us = getCountryCliff(n, ["US"]);
        const eu = getCountryCliff(n, ["EU_FR", "EU", "FR"]);
        const ind = getCountryCliff(n, ["IN"]);
        const uy = us && (us.effective_loe || us.first_generic_year);
        const ey = eu && (eu.effective_loe || eu.first_generic_year);
        const iy = ind && (ind.effective_loe || ind.first_generic_year);
        return (uy && ey && Math.abs(uy - ey) >= 2) || (uy && iy && Math.abs(uy - iy) >= 3);
      }
      return true;
    });
  }

  function renderTimeline() {
    const wrap = document.getElementById("mw-tl-svg-wrap");
    if (!wrap || !state.data) return;

    const nodes = getFilteredTimelineNodes();
    if (!nodes.length) {
      wrap.innerHTML = `<div class="mw-loading-state">No medicines match this timeline filter.</div>`;
      return;
    }

    if (!state.tlActiveId || !nodes.some((n) => n.id === state.tlActiveId)) {
      state.tlActiveId = nodes[0].id;
    }

    // Group into swimlanes sorted chronologically
    const laneGroups = new Map();
    TIMELINE_LANES.forEach((l) => laneGroups.set(l.id, []));
    nodes.forEach((n) => {
      const lid = modMeta(n.modality).lane;
      laneGroups.get(lid).push(n);
    });
    state.tlLaneNodes.clear();
    laneGroups.forEach((arr, lid) => {
      arr.sort((a, b) => (a.discovery_year || 1950) - (b.discovery_year || 1950) || a.name.localeCompare(b.name));
      if (arr.length) state.tlLaneNodes.set(lid, arr);
    });

    const W = Math.max(1220, wrap.clientWidth || 1260);
    const margin = { top: 34, right: 168, bottom: 32, left: 190 };
    const x = d3.scaleLinear()
      .domain([1795, 1920, 1960, 1995, 2036])
      .range([
        margin.left,
        margin.left + (W - margin.left - margin.right) * 0.16,
        margin.left + (W - margin.left - margin.right) * 0.36,
        margin.left + (W - margin.left - margin.right) * 0.68,
        W - margin.right,
      ])
      .clamp(true);

    // Pack rows per swimlane reserving full horizontal pixel width for each bar + label
    const laneLayouts = [];
    let cursorY = margin.top;
    const rowH = 24;

    TIMELINE_LANES.forEach((lane) => {
      const list = state.tlLaneNodes.get(lane.id);
      if (!list || !list.length) return;
      const subRows = [];
      const placed = [];

      list.forEach((n) => {
        const discY = n.discovery_year || n.first_approval_year || 1950;
        const usC = getCountryCliff(n, ["US"]);
        const euC = getCountryCliff(n, ["EU_FR", "EU", "FR"]);
        const inC = getCountryCliff(n, ["IN"]);
        const endYear = Math.max(
          n.first_approval_year || discY,
          (usC && (usC.effective_loe || usC.patent_expiry)) || discY,
          (euC && (euC.effective_loe || euC.patent_expiry)) || discY,
          (inC && (inC.effective_loe || inC.patent_expiry)) || discY
        );
        const shortLbl = shortNodeName(n.name, 22);
        const xLeft = x(discY) - 8;
        const labelStart = Math.max(x(endYear), x(discY)) + 8;
        const estLabelPx = shortLbl.length * 7.0 + 18;
        const xRight = labelStart + estLabelPx;

        let rowIdx = subRows.findIndex((lastRight) => xLeft > lastRight + 14);
        if (rowIdx === -1) {
          rowIdx = subRows.length;
          subRows.push(xRight);
        } else {
          subRows[rowIdx] = xRight;
        }
        placed.push({ node: n, rowIdx, discY, endYear, usC, euC, inC, shortLbl, xLeft, xRight });
      });

      const laneH = Math.max(46, subRows.length * rowH + 18);
      laneLayouts.push({ lane, y: cursorY, h: laneH, placed });
      cursorY += laneH + 8;
    });

    const totalH = cursorY + margin.bottom;
    wrap.innerHTML = "";
    const svg = d3.select(wrap).append("svg")
      .attr("viewBox", `0 0 ${W} ${totalH}`)
      .style("width", "100%")
      .style("min-width", "1040px")
      .style("height", "auto")
      .style("display", "block");

    // Vertical gridlines
    const ticks = [1800, 1850, 1900, 1920, 1940, 1960, 1975, 1995, 2005, 2015, 2026, 2035];
    ticks.forEach((yr) => {
      const gx = x(yr);
      const isNow = yr === 2026;
      svg.append("line")
        .attr("x1", gx).attr("x2", gx)
        .attr("y1", margin.top - 10).attr("y2", totalH - margin.bottom + 4)
        .attr("stroke", isNow ? "#C0553A" : "#D3CEC2")
        .attr("stroke-width", isNow ? 1.5 : 1)
        .attr("stroke-dasharray", isNow ? "4 3" : null);

      svg.append("text")
        .attr("x", gx).attr("y", 18)
        .attr("text-anchor", "middle")
        .attr("font-family", "var(--font-mono)")
        .attr("font-size", isNow ? "10.5px" : "10px")
        .attr("font-weight", isNow ? "700" : "500")
        .attr("fill", isNow ? "#C0553A" : "#6C767E")
        .text(isNow ? "2026 NOW" : String(yr));
    });

    // Draw swimlanes
    laneLayouts.forEach((ll, idx) => {
      svg.append("rect")
        .attr("x", 0).attr("y", ll.y)
        .attr("width", W).attr("height", ll.h)
        .attr("fill", idx % 2 === 0 ? "rgba(235,231,222,0.45)" : "rgba(250,248,243,0.6)")
        .attr("stroke", "#E0DBD0");

      svg.append("rect")
        .attr("x", 0).attr("y", ll.y)
        .attr("width", 5).attr("height", ll.h)
        .attr("fill", ll.lane.color);

      svg.append("text")
        .attr("x", 14).attr("y", ll.y + 22)
        .attr("font-family", "var(--font-serif)")
        .attr("font-size", "14px")
        .attr("font-weight", "600")
        .attr("fill", "#1F272D")
        .text(ll.lane.label);

      svg.append("text")
        .attr("x", 14).attr("y", ll.y + 37)
        .attr("font-family", "var(--font-mono)")
        .attr("font-size", "10px")
        .attr("fill", "#6C767E")
        .text(`${ll.placed.length} medicines`);

      // Draw each medicine chrono-patent span
      ll.placed.forEach((p) => {
        const n = p.node;
        const isSel = n.id === state.tlActiveId;
        const cy = ll.y + 16 + p.rowIdx * rowH;
        const xDisc = x(p.discY);
        const xAppr = x(n.first_approval_year || p.discY);
        const xEnd = x(p.endYear);
        const g = svg.append("g")
          .style("cursor", "pointer")
          .on("click", () => {
            state.tlActiveId = n.id;
            renderTimeline();
          })
          .on("dblclick", () => {
            selectNode(n.id, { switchToWeb: true });
          })
          .on("mouseenter", (evt) => {
            const usLoe = p.usC ? (p.usC.effective_loe || p.usC.patent_expiry || "—") : "—";
            const euLoe = p.euC ? (p.euC.effective_loe || p.euC.patent_expiry || "—") : "—";
            const inLoe = p.inC ? (p.inC.effective_loe || p.inC.patent_expiry || "—") : "—";
            showTooltip(evt, `
              <div class="tip-meta">${esc(n.modality_label || ll.lane.label)} · Disc ${p.discY} · Appr ${n.first_approval_year || "—"}</div>
              <strong>${esc(n.name)}</strong>
              <div>LOE — US: ${esc(usLoe)} · EU/FR: ${esc(euLoe)} · IN: ${esc(inLoe)}</div>
              <div style="margin-top:3px;opacity:.85">Click to inspect · Double-click or press Enter to open in Web</div>
            `);
          })
          .on("mouseleave", hideTooltip);

        if (isSel) {
          g.append("rect")
            .attr("x", p.xLeft).attr("y", cy - 10)
            .attr("width", Math.max(96, p.xRight - p.xLeft)).attr("height", 20)
            .attr("rx", 4).attr("fill", "#F4DA9C").attr("fill-opacity", 0.45)
            .attr("stroke", "#B58129").attr("stroke-width", 1.2);
        }

        // Discovery -> Approval thin line
        if (xAppr > xDisc) {
          g.append("line")
            .attr("x1", xDisc).attr("x2", xAppr).attr("y1", cy).attr("y2", cy)
            .attr("stroke", "#6C767E").attr("stroke-width", 1.3).attr("stroke-dasharray", "2 2");
        }

        // Approval -> LOE exclusivity bar
        if (xEnd > xAppr) {
          g.append("rect")
            .attr("x", xAppr).attr("y", cy - 3.5)
            .attr("width", Math.max(4, xEnd - xAppr)).attr("height", 7)
            .attr("rx", 3)
            .attr("fill", ll.lane.color)
            .attr("opacity", isSel ? 0.95 : 0.55);
        }

        // Discovery dot
        g.append("circle")
          .attr("cx", xDisc).attr("cy", cy).attr("r", isSel ? 4.5 : 3.2)
          .attr("fill", isSel ? "#1F272D" : ll.lane.color);

        // US / EU / IN LOE markers
        const markers = [
          { yr: p.usC && (p.usC.effective_loe || p.usC.patent_expiry), col: "#1A6B6D" },
          { yr: p.euC && (p.euC.effective_loe || p.euC.patent_expiry), col: "#445B7E" },
          { yr: p.inC && (p.inC.effective_loe || p.inC.patent_expiry), col: "#B58129" },
        ];
        markers.forEach((mk) => {
          if (!mk.yr) return;
          const mx = x(mk.yr);
          g.append("path")
            .attr("d", `M ${mx},${cy - 4.5} L ${mx + 4.5},${cy} L ${mx},${cy + 4.5} L ${mx - 4.5},${cy} Z`)
            .attr("fill", mk.col)
            .attr("stroke", "#FAF8F3")
            .attr("stroke-width", 0.8);
        });

        // Concise bar label (full name in tooltip & detail card below)
        g.append("text")
          .attr("x", Math.max(xEnd, xDisc) + 8).attr("y", cy + 3.5)
          .attr("font-family", "var(--font-sans)")
          .attr("font-size", isSel ? "11.5px" : "10.5px")
          .attr("font-weight", isSel ? "700" : "500")
          .attr("fill", isSel ? "#1F272D" : "#4C5760")
          .text(p.shortLbl);
      });
    });

    renderTimelineDetail(state.nodeById.get(state.tlActiveId));
  }

  function renderTimelineDetail(node) {
    const el = document.getElementById("mw-tl-detail");
    if (!el || !node) return;
    const mm = modMeta(node.modality);
    const cliffs = Array.isArray(node.patent_cliff) ? node.patent_cliff : [];
    const tl = Array.isArray(node.timeline) ? node.timeline : [];

    el.innerHTML = `
      <div class="mw-tl-detail-grid">
        <div>
          <div class="mw-dossier-pills">
            <span class="pill ${mm.pill}">${esc(node.modality_label || mm.label)}</span>
            <span class="pill pill-ochre">${esc(node.era || "")}</span>
            <span class="viz-tag">Discovered ${esc(node.discovery_year || "—")} · Approved ${esc(node.first_approval_year || "—")}</span>
          </div>
          <h3 style="font-family:var(--font-serif);font-size:24px;margin:4px 0 6px">${esc(node.name)} <span class="mono" style="font-size:13px;color:var(--teal);font-weight:500">${esc(node.inn || "")}</span></h3>
          <p style="margin:0 0 10px;color:var(--ink-secondary);font-size:13.5px">${esc(node.summary || "")}</p>
          ${node.ip_protection && node.ip_protection.legal_story ? `<div class="mw-legal-story">${esc(node.ip_protection.legal_story)}</div>` : ""}
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">
            <button type="button" class="btn small" data-warp-web="${esc(node.id)}">Open in Web Mode (Enter)</button>
            <button type="button" class="btn small secondary" data-quiz-node="${esc(node.id)}">Quiz on ${esc(node.name)}</button>
          </div>
        </div>
        <div>
          <div class="mw-sec-title">Country Patent Cliffs &amp; Milestones</div>
          ${cliffs.length ? `
            <table class="mw-cliff-table" style="margin-bottom:10px">
              <thead><tr><th>Mkt</th><th>Pat.</th><th>LOE</th><th>Gen.</th><th>Drop</th></tr></thead>
              <tbody>
                ${cliffs.map((c) => `
                  <tr>
                    <td class="mono"><strong>${esc(c.country)}</strong></td>
                    <td class="mono">${c.patent_expiry || "—"}</td>
                    <td class="mono"><strong>${c.effective_loe || "—"}</strong></td>
                    <td class="mono">${c.first_generic_year || "—"}</td>
                    <td>${c.price_drop_pct != null ? `<span class="mw-drop-pill">−${esc(c.price_drop_pct)}%</span>` : "—"}</td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          ` : ""}
          ${tl.length ? `<ul class="mw-mini-tl">${tl.map((t) => `<li><b>${esc(t.year)}</b><span>${esc(t.event)}</span></li>`).join("")}</ul>` : ""}
        </div>
      </div>
    `;
  }

  function stepTimeline(dir) {
    const laneIds = [...state.tlLaneNodes.keys()].sort((a, b) => a - b);
    if (!laneIds.length) return;
    const curNode = state.nodeById.get(state.tlActiveId);
    let curLane = curNode ? modMeta(curNode.modality).lane : laneIds[0];
    if (!state.tlLaneNodes.has(curLane)) curLane = laneIds[0];
    const laneArr = state.tlLaneNodes.get(curLane) || [];
    const curIdx = Math.max(0, laneArr.findIndex((n) => n.id === state.tlActiveId));

    if (dir === "left" || dir === "right") {
      const nextIdx = dir === "right"
        ? (curIdx + 1) % laneArr.length
        : (curIdx - 1 + laneArr.length) % laneArr.length;
      state.tlActiveId = laneArr[nextIdx].id;
      renderTimeline();
    } else if (dir === "up" || dir === "down") {
      const lPos = laneIds.indexOf(curLane);
      const nextLPos = dir === "down"
        ? (lPos + 1) % laneIds.length
        : (lPos - 1 + laneIds.length) % laneIds.length;
      const targetLane = state.tlLaneNodes.get(laneIds[nextLPos]) || [];
      const curYear = (curNode && curNode.discovery_year) || 1980;
      let best = targetLane[0];
      let bestDiff = Infinity;
      targetLane.forEach((n) => {
        const diff = Math.abs((n.discovery_year || 1980) - curYear);
        if (diff < bestDiff) { bestDiff = diff; best = n; }
      });
      if (best) {
        state.tlActiveId = best.id;
        renderTimeline();
      }
    }
  }

  // =========================================================================
  // MODE 3: REFERENCE ATLAS WORKBENCH
  // =========================================================================
  function matchesDosageForm(node, filterVal) {
    if (filterVal === "all") return true;
    const forms = ((node.application && node.application.dosage_forms) || []).join(" ").toLowerCase();
    const route = ((node.application && node.application.primary_route) || "").toLowerCase();
    if (filterVal === "topical") return /cream|ointment|gel|lotion|foam|shampoo/.test(forms) || route.includes("topical");
    if (filterVal === "syrup") return /syrup|suspension|solution|elixir|liquid|drop/.test(forms);
    if (filterVal === "capsule") return /capsule/.test(forms);
    if (filterVal === "tablet") return /tablet|caplet|pill|chewable/.test(forms);
    if (filterVal === "inhaler") return /inhaler|mdi|dpi|nebul/.test(forms) || route.includes("inhal");
    if (filterVal === "biologic_pen") return /pen|autoinjector|syringe|vial|infusion|injection/.test(forms) || /subcutaneous|intravenous|intramuscular/.test(route);
    if (filterVal === "gene_patch") return /gene|cell|car-t|patch|intrathecal|intravitreal/.test(forms + " " + route);
    return true;
  }

  function matchesCliffWindow(node, win) {
    if (win === "all") return true;
    const cliffs = Array.isArray(node.patent_cliff) ? node.patent_cliff : [];
    const loes = cliffs.map((c) => c.effective_loe || c.patent_expiry).filter((y) => typeof y === "number");
    const docs = (node.ip_protection && node.ip_protection.doctrine_ids) || [];
    if (win === "unpatented") return docs.includes("open_unpatented_public") || loes.length === 0;
    if (win === "2025_2031") return loes.some((y) => y >= 2025 && y <= 2031);
    if (win === "off_patent") return loes.length > 0 && Math.max(...loes) <= 2024;
    if (win === "long_excl") return loes.some((y) => y >= 2032);
    return true;
  }

  function renderAtlas() {
    const body = document.getElementById("mw-atlas-body");
    if (!body || !state.data) return;

    document.querySelectorAll("#mw-atlas-subtabs .mw-pill-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.atlasTab === state.atlasTab);
    });

    if (state.atlasTab === "medicines") renderAtlasMedicines(body);
    else if (state.atlasTab === "doctrines") renderAtlasDoctrines(body);
    else if (state.atlasTab === "platforms") renderAtlasPlatforms(body);
    else if (state.atlasTab === "routes") renderAtlasRoutes(body);
    else if (state.atlasTab === "stems") renderAtlasStems(body);
  }

  function renderAtlasMedicines(body) {
    const f = state.atlasFilters;
    const allNodes = state.data.nodes || [];
    const routes = [...new Set(allNodes.map((n) => (n.application && n.application.primary_route) || "").filter(Boolean))].sort();
    const modalities = [...new Set(allNodes.map((n) => n.modality).filter(Boolean))];
    const platforms = state.data.manufacturing_platforms || [];
    const doctrines = state.data.doctrines || [];

    const filtered = allNodes.filter((n) => {
      if (f.modality !== "all" && n.modality !== f.modality) return false;
      if (!matchesDosageForm(n, f.form)) return false;
      if (f.route !== "all" && ((n.application && n.application.primary_route) || "") !== f.route) return false;
      if (f.platform !== "all" && !((n.manufacturing && n.manufacturing.platform_ids) || []).includes(f.platform)) return false;
      if (f.doctrine !== "all" && !((n.ip_protection && n.ip_protection.doctrine_ids) || []).includes(f.doctrine)) return false;
      if (!matchesCliffWindow(n, f.cliff)) return false;

      const q = (f.q || "").trim().toLowerCase();
      if (q) {
        const hay = [
          n.name, n.inn, n.therapeutic_class, n.summary,
          ...(n.tags || []),
          ...getAllBrandStrings(n).map((b) => `${b.brand} ${b.note}`),
        ].join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const examples = ["Doliprane", "Voltarène", "Mopral", "Veenat", "Effederm", "Alostil", "RoActemra", "Ozempic"];

    const resultsHtml = f.view === "table" ? `
      <div class="card" style="padding:14px 16px">
        <div class="data-table-wrap">
          <table class="atlas-table mw-atlas-table">
            <thead>
              <tr>
                <th>Medicine &amp; INN</th>
                <th>US</th>
                <th>France (FR)</th>
                <th>UK</th>
                <th>India (IN)</th>
                <th>Japan / Canada</th>
                <th>Route &amp; Form</th>
                <th>US / EU / IN LOE</th>
              </tr>
            </thead>
            <tbody>
              ${filtered.map((n) => {
                const mm = modMeta(n.modality);
                const b = n.brands_by_country || {};
                const fmtB = (k) => (b[k] && Array.isArray(b[k].brands) && b[k].brands.length) ? highlightMatch(b[k].brands.slice(0, 2).join(", "), f.q) : "—";
                const usL = getCountryCliff(n, ["US"]);
                const euL = getCountryCliff(n, ["EU_FR", "EU", "FR"]);
                const inL = getCountryCliff(n, ["IN"]);
                const loeStr = `${(usL && (usL.effective_loe || usL.patent_expiry)) || "—"} / ${(euL && (euL.effective_loe || euL.patent_expiry)) || "—"} / ${(inL && (inL.effective_loe || inL.patent_expiry)) || "—"}`;
                return `
                  <tr data-node-id="${esc(n.id)}">
                    <td>
                      <strong>${highlightMatch(n.name, f.q)}</strong>
                      <div class="mono muted" style="font-size:11px">${highlightMatch(n.inn || "", f.q)}</div>
                      <span class="pill ${mm.pill}" style="margin-top:3px">${esc(mm.label)}</span>
                    </td>
                    <td>${fmtB("US")}</td>
                    <td><strong>${fmtB("FR")}</strong></td>
                    <td>${fmtB("UK")}</td>
                    <td>${fmtB("IN")}</td>
                    <td><small>JP:</small> ${fmtB("JP")}<br><small>CA:</small> ${fmtB("CA")}</td>
                    <td><div>${esc((n.application && n.application.primary_route) || "—")}</div><small class="muted">${esc(((n.application && n.application.dosage_forms) || []).slice(0, 2).join(", "))}</small></td>
                    <td class="mono">${esc(loeStr)}</td>
                  </tr>
                `;
              }).join("")}
            </tbody>
          </table>
        </div>
      </div>
    ` : `
      <div class="mw-ref-grid">
        ${filtered.map((n) => {
          const mm = modMeta(n.modality);
          const b = n.brands_by_country || {};
          const fr = (b.FR && b.FR.brands) ? b.FR.brands.join(", ") : "—";
          const us = (b.US && b.US.brands) ? b.US.brands.join(", ") : "—";
          const ind = (b.IN && b.IN.brands) ? b.IN.brands.join(", ") : "—";
          return `
            <div class="mw-ref-card" style="border-top:3px solid ${mm.color}">
              <div class="mw-dossier-pills">
                <span class="pill ${mm.pill}">${esc(mm.label)}</span>
                <span class="viz-tag">${esc(n.discovery_year || "")} · ${esc(n.therapeutic_class || "")}</span>
              </div>
              <h3>${highlightMatch(n.name, f.q)}</h3>
              <div class="mono muted" style="font-size:11.5px">${highlightMatch(n.inn || "", f.q)} · ${esc((n.application && n.application.primary_route) || "")}</div>
              <div style="font-size:12.5px;background:var(--bg-surface-alt);padding:8px 10px;border-radius:6px">
                <div><strong>US:</strong> ${highlightMatch(us, f.q)}</div>
                <div><strong>FR:</strong> ${highlightMatch(fr, f.q)}</div>
                <div><strong>IN:</strong> ${highlightMatch(ind, f.q)}</div>
              </div>
              <p>${esc((n.summary || "").slice(0, 145))}…</p>
              <div><button type="button" class="btn small secondary" data-warp-web="${esc(n.id)}">Walk to Node in Web →</button></div>
            </div>
          `;
        }).join("")}
      </div>
    `;

    body.innerHTML = `
      <div class="mw-translator-bar">
        <div class="mw-translator-top">
          <input type="text" id="mw-atlas-q" class="mw-translator-input" value="${esc(f.q)}" placeholder="Cross-Border Brand Translator — type Doliprane, Voltarène, Mopral, Veenat, Ozempic, INN, or class…">
          <div class="mw-translator-examples">
            <span>Try:</span>
            ${examples.map((ex) => `<button type="button" class="mw-example-chip" data-try-brand="${esc(ex)}">${esc(ex)}</button>`).join("")}
          </div>
        </div>
        <div class="mw-atlas-filters">
          <div class="mw-atlas-filter">
            <label for="af-mod">Modality</label>
            <select id="af-mod">
              <option value="all">All Modalities</option>
              ${modalities.map((m) => `<option value="${esc(m)}" ${f.modality === m ? "selected" : ""}>${esc(modMeta(m).label)}</option>`).join("")}
            </select>
          </div>
          <div class="mw-atlas-filter">
            <label for="af-form">Dosage Form</label>
            <select id="af-form">
              <option value="all" ${f.form === "all" ? "selected" : ""}>All Forms</option>
              <option value="topical" ${f.form === "topical" ? "selected" : ""}>Cream / Ointment / Gel</option>
              <option value="syrup" ${f.form === "syrup" ? "selected" : ""}>Syrup / Suspension / Liquid</option>
              <option value="capsule" ${f.form === "capsule" ? "selected" : ""}>Capsule</option>
              <option value="tablet" ${f.form === "tablet" ? "selected" : ""}>Tablet</option>
              <option value="inhaler" ${f.form === "inhaler" ? "selected" : ""}>Inhaler</option>
              <option value="biologic_pen" ${f.form === "biologic_pen" ? "selected" : ""}>Injection / Biologic Pen</option>
              <option value="gene_patch" ${f.form === "gene_patch" ? "selected" : ""}>Gene / Cell / Specialized</option>
            </select>
          </div>
          <div class="mw-atlas-filter">
            <label for="af-route">Route of Application</label>
            <select id="af-route">
              <option value="all">All Routes</option>
              ${routes.map((r) => `<option value="${esc(r)}" ${f.route === r ? "selected" : ""}>${esc(r)}</option>`).join("")}
            </select>
          </div>
          <div class="mw-atlas-filter">
            <label for="af-plat">Manufacturing Platform</label>
            <select id="af-plat">
              <option value="all">All Platforms</option>
              ${platforms.map((p) => `<option value="${esc(p.id)}" ${f.platform === p.id ? "selected" : ""}>${esc(p.name)}</option>`).join("")}
            </select>
          </div>
          <div class="mw-atlas-filter">
            <label for="af-doc">IP Legal Doctrine</label>
            <select id="af-doc">
              <option value="all">All Doctrines</option>
              ${doctrines.map((d) => `<option value="${esc(d.id)}" ${f.doctrine === d.id ? "selected" : ""}>${esc(d.name)}</option>`).join("")}
            </select>
          </div>
          <div class="mw-atlas-filter">
            <label for="af-cliff">Patent Cliff Window</label>
            <select id="af-cliff">
              <option value="all" ${f.cliff === "all" ? "selected" : ""}>All Windows</option>
              <option value="2025_2031" ${f.cliff === "2025_2031" ? "selected" : ""}>2025–2031 Cliff Wave!</option>
              <option value="off_patent" ${f.cliff === "off_patent" ? "selected" : ""}>Already Off-Patent (≤2024)</option>
              <option value="long_excl" ${f.cliff === "long_excl" ? "selected" : ""}>2032+ Long Exclusivity</option>
              <option value="unpatented" ${f.cliff === "unpatented" ? "selected" : ""}>Unpatented / Public Domain</option>
            </select>
          </div>
        </div>
      </div>

      <div class="mw-atlas-toolbar">
        <div>Showing <strong>${filtered.length}</strong> of ${allNodes.length} medicines · Click any row to walk to it in Web Mode</div>
        <div style="display:flex;gap:8px;align-items:center">
          <button type="button" class="btn small secondary" id="af-reset">Reset Filters</button>
          <div class="mw-seg-toggle">
            <button type="button" class="mw-seg-btn ${f.view === "table" ? "active" : ""}" data-atlas-view="table">Cross-Border Matrix</button>
            <button type="button" class="mw-seg-btn ${f.view === "cards" ? "active" : ""}" data-atlas-view="cards">Cards</button>
          </div>
        </div>
      </div>

      ${filtered.length ? resultsHtml : `<div class="card"><p class="muted">No medicines match these filters. Try resetting filters or searching another brand name.</p></div>`}
    `;

    // Wire inputs
    const qInput = document.getElementById("mw-atlas-q");
    if (qInput) {
      qInput.addEventListener("input", () => {
        state.atlasFilters.q = qInput.value;
        renderAtlasMedicines(body);
        const refocused = document.getElementById("mw-atlas-q");
        if (refocused) {
          refocused.focus();
          refocused.setSelectionRange(refocused.value.length, refocused.value.length);
        }
      });
    }
    const bindSel = (id, key) => {
      const s = document.getElementById(id);
      if (s) s.addEventListener("change", () => { state.atlasFilters[key] = s.value; renderAtlasMedicines(body); });
    };
    bindSel("af-mod", "modality");
    bindSel("af-form", "form");
    bindSel("af-route", "route");
    bindSel("af-plat", "platform");
    bindSel("af-doc", "doctrine");
    bindSel("af-cliff", "cliff");

    const resetBtn = document.getElementById("af-reset");
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        state.atlasFilters = { q: "", modality: "all", form: "all", route: "all", platform: "all", doctrine: "all", cliff: "all", view: state.atlasFilters.view };
        renderAtlasMedicines(body);
      });
    }
  }

  function renderAtlasDoctrines(body) {
    const docs = state.data.doctrines || [];
    body.innerHTML = `
      <div class="mw-atlas-toolbar"><strong>${docs.length} IP Legal Doctrines</strong> governing drug patents, generics, biosimilars, compulsory licenses &amp; evergreening across US, EU, India &amp; WTO.</div>
      <div class="mw-ref-grid">
        ${docs.map((d) => {
          const linked = state.nodesByDoctrine.get(d.id) || [];
          return `
            <div class="mw-ref-card" style="border-top:3px solid var(--indigo)">
              <div class="mw-dossier-pills">
                <span class="pill pill-indigo">${esc(d.jurisdiction || "")}</span>
                ${d.year ? `<span class="viz-tag">${esc(d.year)}</span>` : ""}
                ${d.category ? `<span class="viz-tag">${esc(d.category)}</span>` : ""}
              </div>
              <h3>${esc(d.name)}</h3>
              <p>${esc(d.summary || "")}</p>
              ${d.mechanism ? `<div class="mw-ip-row"><b>Mechanism</b>${esc(d.mechanism)}</div>` : ""}
              ${d.landmark_case ? `<div class="mw-ip-row"><b>Landmark Case</b>${esc(d.landmark_case)}</div>` : ""}
              ${d.quiz_tip ? `<div class="mw-legal-story" style="margin:2px 0"><strong>Quiz Tip:</strong> ${esc(d.quiz_tip)}</div>` : ""}
              ${linked.length ? `<div class="mw-chip-list">${linked.slice(0, 8).map((n) => `<button type="button" class="mw-trail-chip" data-warp-web="${esc(n.id)}">${esc(n.name)}</button>`).join("")}</div>` : ""}
            </div>
          `;
        }).join("")}
      </div>
    `;
  }

  function renderAtlasPlatforms(body) {
    const plats = state.data.manufacturing_platforms || [];
    body.innerHTML = `
      <div class="mw-atlas-toolbar"><strong>${plats.length} Pharmaceutical Manufacturing Platforms</strong> — from chemical catalysis and topical emulsions to CHO bioreactors, IVT mRNA-LNP &amp; autologous CAR-T.</div>
      <div class="mw-ref-grid">
        ${plats.map((p) => {
          const linked = state.nodesByPlatform.get(p.id) || [];
          const steps = Array.isArray(p.key_steps) ? p.key_steps : [];
          return `
            <div class="mw-ref-card" style="border-top:3px solid var(--teal)">
              <div class="mw-dossier-pills">
                <span class="pill pill-teal">${esc(p.category || "Platform")}</span>
                ${Array.isArray(p.typical_forms) && p.typical_forms.length ? `<span class="viz-tag">${esc(p.typical_forms.slice(0, 2).join(", "))}</span>` : ""}
              </div>
              <h3>${esc(p.name)}</h3>
              <p>${esc(p.summary || "")}</p>
              ${steps.length ? `<div class="mw-ip-row"><b>Key Process Steps</b><ol style="margin:4px 0 0;padding-left:16px;font-size:12px">${steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol></div>` : ""}
              ${p.scale_and_capex ? `<div class="mw-ip-row"><b>Scale &amp; CapEx</b>${esc(p.scale_and_capex)}</div>` : ""}
              ${p.quality_risks ? `<div class="mw-ip-row"><b>Quality &amp; GMP Risks</b>${esc(p.quality_risks)}</div>` : ""}
              ${linked.length ? `<div class="mw-chip-list">${linked.slice(0, 8).map((n) => `<button type="button" class="mw-trail-chip" data-warp-web="${esc(n.id)}">${esc(n.name)}</button>`).join("")}</div>` : ""}
            </div>
          `;
        }).join("")}
      </div>
    `;
  }

  function renderAtlasRoutes(body) {
    const methods = state.data.application_methods || [];
    body.innerHTML = `
      <div class="mw-atlas-toolbar"><strong>${methods.length} Routes of Application &amp; Formulation Science</strong> — why creams, emulsions, enteric capsules, inhalers &amp; subcutaneous pens behave differently.</div>
      <div class="mw-ref-grid">
        ${methods.map((m) => `
          <div class="mw-ref-card" style="border-top:3px solid var(--sage)">
            <div class="mw-dossier-pills">
              <span class="pill pill-sage">Onset: ${esc(m.onset || "—")}</span>
              <span class="viz-tag">Bioavail: ${esc(m.bioavailability_range || "—")}</span>
            </div>
            <h3>${esc(m.name)}</h3>
            ${m.key_advantages ? `<div class="mw-ip-row"><b>Key Advantages</b>${esc(m.key_advantages)}</div>` : ""}
            ${m.limitations ? `<div class="mw-ip-row"><b>Limitations</b>${esc(m.limitations)}</div>` : ""}
            ${m.excipient_science ? `<div class="mw-ip-row"><b>Vehicle &amp; Excipient Science</b>${esc(m.excipient_science)}</div>` : ""}
          </div>
        `).join("")}
      </div>
    `;
  }

  function renderAtlasStems(body) {
    const stems = state.data.inn_stems || [];
    body.innerHTML = `
      <div class="mw-atlas-toolbar"><strong>${stems.length} WHO INN Naming Stems</strong> — decode a medicine's mechanism and class straight from its generic suffix.</div>
      <div class="card" style="padding:14px 16px">
        <div class="data-table-wrap">
          <table class="atlas-table">
            <thead>
              <tr><th>INN Stem</th><th>Pharmacological Class</th><th>Mechanism</th><th>Atlas Examples</th></tr>
            </thead>
            <tbody>
              ${stems.map((s) => {
                const exs = (Array.isArray(s.example_ids) ? s.example_ids : [])
                  .map((id) => state.nodeById.get(id))
                  .filter(Boolean);
                return `
                  <tr>
                    <td class="mono"><strong style="font-size:15px;color:var(--teal)">${esc(s.stem)}</strong></td>
                    <td><strong>${esc(s.class_name || "")}</strong></td>
                    <td>${esc(s.mechanism || "")}</td>
                    <td>
                      <div class="mw-chip-list" style="margin:0">
                        ${exs.length ? exs.map((n) => `<button type="button" class="mw-trail-chip" data-warp-web="${esc(n.id)}">${esc(n.name)}</button>`).join("") : `<span class="muted">—</span>`}
                      </div>
                    </td>
                  </tr>
                `;
              }).join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // MODE 4: GRANDMASTER STUDY QUIZ ARENA (100% 4-KEY PLAYABLE)
  // =========================================================================
  function buildNodeFocusedQuestion(node) {
    const questions = [];
    const bbc = node.brands_by_country || {};
    const frBrands = (bbc.FR && Array.isArray(bbc.FR.brands) && bbc.FR.brands.length) ? bbc.FR.brands[0] : null;
    const usBrands = (bbc.US && Array.isArray(bbc.US.brands) && bbc.US.brands.length) ? bbc.US.brands[0] : null;
    if (frBrands && usBrands && frBrands.toLowerCase() !== usBrands.toLowerCase()) {
      const distractors = state.data.nodes
        .filter((n) => n.id !== node.id && n.brands_by_country && n.brands_by_country.FR && n.brands_by_country.FR.brands && n.brands_by_country.FR.brands[0])
        .map((n) => n.brands_by_country.FR.brands[0])
        .filter((b) => b.toLowerCase() !== frBrands.toLowerCase());
      const uniqueD = [...new Set(distractors)].sort(() => Math.random() - 0.5).slice(0, 3);
      if (uniqueD.length === 3) {
        const choices = [frBrands, ...uniqueD].sort(() => Math.random() - 0.5);
        questions.push({
          id: `local-cb-${node.id}`,
          category: "cross_border",
          difficulty: "focused",
          prompt: `If a US patient uses ${usBrands} (${node.inn || node.name}), which French pharmacy brand contains the same active ingredient?`,
          choices,
          correct_index: choices.indexOf(frBrands),
          explanation: `${node.name} (${node.inn}) is marketed as ${usBrands} in the US and as ${(bbc.FR.brands || []).join(" / ")} in France. ${(bbc.FR.formulation_note || "")}`,
          node_ids: [node.id],
          doctrine_ids: (node.ip_protection && node.ip_protection.doctrine_ids) || [],
        });
      }
    }
    return questions;
  }

  async function fetchQuizDeck(category, focusNodeId) {
    state.quiz.category = category || "all";
    state.quiz.focusNodeId = focusNodeId || null;
    state.quiz.loading = true;
    state.quiz.answered = false;
    state.quiz.selectedIdx = null;
    state.quiz.index = 0;
    state.quiz.deckCorrect = 0;
    renderQuizArena();

    try {
      const seed = Math.floor(Math.random() * 1000000);
      const nodeParam = focusNodeId ? `&node=${encodeURIComponent(focusNodeId)}` : "";
      const url = `/api/medweb/quiz?category=${encodeURIComponent(state.quiz.category)}&count=12&seed=${seed}${nodeParam}`;
      const resp = await fetch(url);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const payload = await resp.json();
      let qs = Array.isArray(payload.questions) ? payload.questions : [];
      state.quiz.poolSize = typeof payload.pool_size === "number" ? payload.pool_size : null;

      if (focusNodeId) {
        const focusNode = state.nodeById.get(focusNodeId);
        if (focusNode && !qs.some((q) => Array.isArray(q.node_ids) && q.node_ids.includes(focusNodeId))) {
          const localQ = buildNodeFocusedQuestion(focusNode);
          qs = [...localQ, ...qs].slice(0, 12);
        }
      }

      state.quiz.questions = qs;
      state.quiz.loading = false;
      renderQuizArena();
    } catch (err) {
      state.quiz.loading = false;
      const stage = document.getElementById("mw-quiz-stage");
      if (stage) {
        stage.innerHTML = `<div class="mw-quiz-card"><p class="muted">Could not load quiz deck (${esc(err.message)}).</p><button type="button" class="btn small" id="mw-quiz-retry">Retry</button></div>`;
      }
    }
  }

  function masteryRank(correct, acc) {
    if (correct >= 40 && acc >= 80) return "Atlas Grandmaster";
    if (correct >= 24 && acc >= 70) return "Chief Pharmacologist";
    if (correct >= 12) return "Patent & Formulary Counsel";
    if (correct >= 4) return "Clinical Apothecary";
    return "Initiate Explorer";
  }

  function renderQuizArena() {
    const catBar = document.getElementById("mw-quiz-cat-bar");
    const masteryBox = document.getElementById("mw-quiz-mastery-box");
    const stage = document.getElementById("mw-quiz-stage");
    const domStrip = document.getElementById("mw-quiz-domain-strip");
    if (!stage) return;

    const s = state.quiz.stats;
    const acc = s.total ? Math.round((s.correct / s.total) * 100) : 0;
    const rank = masteryRank(s.correct, acc);

    if (masteryBox) {
      masteryBox.innerHTML = `
        <div class="mw-mastery-row">
          <span class="mw-mastery-rank">${esc(rank)}</span>
          <span class="mono"><strong>${acc}%</strong> (${s.correct}/${s.total})</span>
        </div>
        <div class="mw-mastery-bar"><div style="width:${Math.min(100, Math.round((s.correct / 40) * 100))}%"></div></div>
        <div class="mw-mastery-row mono muted" style="font-size:11px">
          <span>Streak: 🔥 ${s.streak} (Best ${s.bestStreak})</span>
          <button type="button" class="mw-mini-action" id="mw-quiz-reset-stats">Reset</button>
        </div>
      `;
    }

    if (catBar) {
      catBar.innerHTML = QUIZ_CATEGORIES.map((c) => `
        <button type="button" class="mw-pill-btn ${state.quiz.category === c.id ? "active" : ""}" data-quiz-cat="${esc(c.id)}">${esc(c.label)}</button>
      `).join("");
    }

    if (state.quiz.loading) {
      stage.innerHTML = `<div class="mw-quiz-card"><div class="mw-loading-state">Assembling fresh study deck from the live Medicine Web…</div></div>`;
      return;
    }

    const qs = state.quiz.questions;
    if (!qs.length) {
      stage.innerHTML = `
        <div class="mw-quiz-card">
          <h3>No questions available for this category</h3>
          <button type="button" class="btn small" data-quiz-cat="all">Load All Domains</button>
        </div>
      `;
      return;
    }

    // End of Deck Summary
    if (state.quiz.index >= qs.length) {
      const pct = Math.round((state.quiz.deckCorrect / qs.length) * 100);
      stage.innerHTML = `
        <div class="mw-quiz-card">
          <div class="story-kicker">DECK COMPLETE</div>
          <h3 style="font-family:var(--font-serif);font-size:30px;margin:4px 0 8px">${state.quiz.deckCorrect} / ${qs.length} Correct (${pct}%)</h3>
          <p style="color:var(--ink-secondary)">Rank: <strong>${esc(rank)}</strong> · Best Streak: <strong>${s.bestStreak}</strong>. Every question is generated dynamically from the live graph, so a fresh deck brings new cross-border brands, patent cliffs, and multi-hop connections.</p>
          <div style="display:flex;gap:10px;margin-top:16px;flex-wrap:wrap">
            <button type="button" class="btn" id="mw-quiz-new-deck">Start Fresh Deck (Enter)</button>
            <button type="button" class="btn secondary" data-mode-switch="web">Return to Web Explorer</button>
          </div>
        </div>
      `;
    } else {
      const q = qs[state.quiz.index];
      const choices = Array.isArray(q.choices) ? q.choices : [];
      const answered = state.quiz.answered;
      const isRight = answered && state.quiz.selectedIdx === q.correct_index;

      const choicesHtml = choices.map((ch, idx) => {
        const k = CHOICE_KEYS[idx] || { arrow: String(idx + 1), wasd: "", letter: String(idx + 1) };
        let cls = "mw-choice-btn";
        if (answered) {
          if (idx === q.correct_index) cls += " correct";
          else if (idx === state.quiz.selectedIdx) cls += " wrong";
        }
        return `
          <button type="button" class="${cls}" data-quiz-choice="${idx}" ${answered ? "disabled" : ""}>
            <span class="mw-choice-key">${k.arrow}<small>${k.wasd}</small></span>
            <span><strong>${k.letter}.</strong> ${esc(ch)}</span>
          </button>
        `;
      }).join("");

      let fbHtml = "";
      if (answered) {
        const linkedNodes = (Array.isArray(q.node_ids) ? q.node_ids : [])
          .map((id) => state.nodeById.get(id))
          .filter(Boolean);
        const linkedDocs = (Array.isArray(q.doctrine_ids) ? q.doctrine_ids : [])
          .map((id) => state.doctrineById.get(id))
          .filter(Boolean);

        fbHtml = `
          <div class="mw-quiz-feedback ${isRight ? "good" : "bad"}">
            <div class="mw-quiz-fb-head">
              <strong style="font-size:15px">${isRight ? "✓ Correct!" : `✗ Not quite — Answer is ${CHOICE_KEYS[q.correct_index] ? CHOICE_KEYS[q.correct_index].letter : ""}`}</strong>
              <button type="button" class="btn small" id="mw-quiz-next">Next Question (Arrow / Enter) →</button>
            </div>
            <p style="margin:0;font-size:13.5px;color:var(--ink-primary)">${esc(q.explanation || "")}</p>
            ${(linkedNodes.length || linkedDocs.length) ? `
              <div class="mw-quiz-fb-links">
                ${linkedNodes.map((n) => `<button type="button" class="btn small secondary" data-warp-web="${esc(n.id)}">Walk to ${esc(n.name)} in Web →</button>`).join("")}
                ${linkedDocs.map((d) => `<button type="button" class="mw-doc-chip" data-open-doctrine="${esc(d.id)}">⚖ ${esc(d.name)}</button>`).join("")}
              </div>
            ` : ""}
          </div>
        `;
      }

      const focusTag = state.quiz.focusNodeId && state.nodeById.get(state.quiz.focusNodeId)
        ? `<span class="pill pill-ochre">Focused: ${esc(state.nodeById.get(state.quiz.focusNodeId).name)}</span>`
        : "";

      stage.innerHTML = `
        <div class="mw-quiz-card">
          <div class="mw-quiz-meta">
            <div class="mw-dossier-pills" style="margin:0">
              <span class="pill pill-teal">${esc((q.category || "general").replace(/_/g, " "))}</span>
              ${q.difficulty ? `<span class="viz-tag">${esc(q.difficulty)}</span>` : ""}
              ${focusTag}
            </div>
            <span class="mono muted">Question ${state.quiz.index + 1} / ${qs.length} · Deck Score ${state.quiz.deckCorrect}${state.quiz.poolSize ? ` · ${state.quiz.poolSize} in pool` : ""}</span>
          </div>
          <h3 class="mw-quiz-prompt">${esc(q.prompt || "")}</h3>
          <div class="mw-quiz-choices">${choicesHtml}</div>
          ${fbHtml}
        </div>
      `;
    }

    if (domStrip) {
      const catEntries = QUIZ_CATEGORIES.filter((c) => c.id !== "all").map((c) => {
        const rec = s.byCat[c.id] || { correct: 0, total: 0 };
        const pct = rec.total ? `${Math.round((rec.correct / rec.total) * 100)}%` : "—";
        return `
          <div class="mw-domain-card">
            <b>${esc(c.label)}</b>
            <div class="mw-domain-val">${pct}</div>
            <div class="mono muted" style="font-size:10.5px">${rec.correct} / ${rec.total} answered</div>
          </div>
        `;
      }).join("");
      domStrip.innerHTML = catEntries;
    }
  }

  function answerQuiz(choiceIdx) {
    if (state.quiz.answered || state.quiz.loading) return;
    const q = state.quiz.questions[state.quiz.index];
    if (!q || choiceIdx < 0 || choiceIdx >= (q.choices || []).length) return;

    state.quiz.answered = true;
    state.quiz.selectedIdx = choiceIdx;
    const correct = choiceIdx === q.correct_index;

    const s = state.quiz.stats;
    s.total += 1;
    if (correct) {
      s.correct += 1;
      s.streak += 1;
      s.bestStreak = Math.max(s.bestStreak, s.streak);
      state.quiz.deckCorrect += 1;
    } else {
      s.streak = 0;
    }
    const cat = q.category || "all";
    if (!s.byCat[cat]) s.byCat[cat] = { correct: 0, total: 0 };
    s.byCat[cat].total += 1;
    if (correct) s.byCat[cat].correct += 1;

    saveQuizStats();
    updateMastheadAndHud();
    renderQuizArena();
  }

  function nextQuizQuestion() {
    if (state.quiz.index >= state.quiz.questions.length) {
      fetchQuizDeck(state.quiz.category, null);
      return;
    }
    if (!state.quiz.answered) return;
    state.quiz.index += 1;
    state.quiz.answered = false;
    state.quiz.selectedIdx = null;
    renderQuizArena();
  }

  // =========================================================================
  // REFERENCE MODAL (DOCTRINES, PLATFORMS, 4-KEY GUIDE)
  // =========================================================================
  function openModal(kicker, title, bodyHtml) {
    const modal = document.getElementById("mw-modal");
    if (!modal) return;
    document.getElementById("mw-modal-kicker").textContent = kicker;
    document.getElementById("mw-modal-title").textContent = title;
    document.getElementById("mw-modal-body").innerHTML = bodyHtml;
    modal.hidden = false;
  }

  function closeModal() {
    const modal = document.getElementById("mw-modal");
    if (modal) modal.hidden = true;
  }

  function isModalOpen() {
    const modal = document.getElementById("mw-modal");
    return Boolean(modal && !modal.hidden);
  }

  function openDoctrineModal(doctrineId) {
    const d = state.doctrineById.get(doctrineId);
    if (!d) return;
    state.explored.doctrines.add(d.id);
    saveExplored();
    updateMastheadAndHud();
    const linked = state.nodesByDoctrine.get(d.id) || [];
    openModal(
      `IP LEGAL DOCTRINE · ${d.jurisdiction || "GLOBAL"} ${d.year ? `(${d.year})` : ""}`,
      d.name,
      `
        <p>${esc(d.summary || "")}</p>
        ${d.mechanism ? `<h4>Legal Mechanism</h4><p>${esc(d.mechanism)}</p>` : ""}
        ${d.landmark_case ? `<h4>Landmark Case / Precedent</h4><p>${esc(d.landmark_case)}</p>` : ""}
        ${d.quiz_tip ? `<div class="mw-legal-story"><strong>Grandmaster Quiz Tip:</strong> ${esc(d.quiz_tip)}</div>` : ""}
        ${linked.length ? `
          <h4>Medicines Governed by This Doctrine (${linked.length})</h4>
          <div class="mw-chip-list">
            ${linked.map((n) => `<button type="button" class="mw-trail-chip" data-modal-warp="${esc(n.id)}">${esc(n.name)} (${esc(n.discovery_year || "")})</button>`).join("")}
          </div>
        ` : ""}
      `
    );
  }

  function openPlatformModal(platformId) {
    const p = state.platformById.get(platformId);
    if (!p) return;
    const linked = state.nodesByPlatform.get(p.id) || [];
    const steps = Array.isArray(p.key_steps) ? p.key_steps : [];
    openModal(
      `MANUFACTURING PLATFORM · ${p.category || "PROCESS"}`,
      p.name,
      `
        <p>${esc(p.summary || "")}</p>
        ${steps.length ? `<h4>Key Process Steps</h4><ol>${steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>` : ""}
        ${p.scale_and_capex ? `<h4>Scale &amp; CapEx</h4><p>${esc(p.scale_and_capex)}</p>` : ""}
        ${p.quality_risks ? `<h4>Quality &amp; GMP Risks</h4><p>${esc(p.quality_risks)}</p>` : ""}
        ${linked.length ? `
          <h4>Medicines Built on This Platform (${linked.length})</h4>
          <div class="mw-chip-list">
            ${linked.map((n) => `<button type="button" class="mw-trail-chip" data-modal-warp="${esc(n.id)}">${esc(n.name)}</button>`).join("")}
          </div>
        ` : ""}
      `
    );
  }

  function openKeysHelpModal() {
    openModal(
      "KEYBOARD NAVIGATION · 4-KEY ENGINE",
      "How to Walk the Medicine Web",
      `
        <p>Every mode of Medicine Web is designed to feel snappy with just four directional keys (Arrows or WASD), plus instant mode switching.</p>
        <h4>Global Keys</h4>
        <table class="mw-key-table">
          <tr><td>1 / 2 / 3 / 4</td><td>Switch modes: Web Explorer · Chrono-Patent River · Reference Atlas · Grandmaster Quiz</td></tr>
          <tr><td>/</td><td>Focus search / cross-border brand translator</td></tr>
          <tr><td>Escape</td><td>Close modal or search dropdown and return focus to 4-key game</td></tr>
          <tr><td>?</td><td>Toggle this keyboard guide</td></tr>
        </table>
        <h4>Web Explorer (Mode 1)</h4>
        <table class="mw-key-table">
          <tr><td>← / A (West)</td><td>Step to Past / Ancestor / Earlier Era medicine</td></tr>
          <tr><td>→ / D (East)</td><td>Step to Future / Successor / Next-Gen medicine</td></tr>
          <tr><td>↑ / W (North)</td><td>Step to Cross-Border Twin / Same-Ingredient / Class Sibling</td></tr>
          <tr><td>↓ / S (South)</td><td>Step to Manufacturing / Route / IP Doctrine Twin</td></tr>
          <tr><td>Q / E</td><td>Cycle alternate exits on all 4 compass axes</td></tr>
          <tr><td>Backspace</td><td>Step back along your walked trail</td></tr>
          <tr><td>R / Space</td><td>Random Warp to an unexplored medicine</td></tr>
        </table>
        <h4>Timeline (Mode 2) &amp; Quiz Arena (Mode 4)</h4>
        <table class="mw-key-table">
          <tr><td>Timeline ← / →</td><td>Move chronologically along the active swimlane</td></tr>
          <tr><td>Timeline ↑ / ↓</td><td>Switch modality swimlanes at the nearest year</td></tr>
          <tr><td>Timeline Enter</td><td>Warp directly to the selected medicine in Web Mode</td></tr>
          <tr><td>Quiz ↑ → ↓ ←</td><td>Select Choice A (↑/W), B (→/D), C (↓/S), D (←/A); then press any arrow or Enter for Next</td></tr>
        </table>
      `
    );
  }

  // =========================================================================
  // GLOBAL EVENTS & 4-KEY HANDLER
  // =========================================================================
  function isTypingTarget(el) {
    if (!el) return false;
    const tag = el.tagName;
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
  }

  function wireGlobalEvents() {
    // Mode tabs
    document.querySelectorAll(".mw-mode-tabs .nav-tab").forEach((btn) => {
      btn.addEventListener("click", () => setMode(btn.dataset.mode));
    });

    // Masthead utility buttons
    const rwBtn = document.getElementById("mw-random-warp");
    if (rwBtn) rwBtn.addEventListener("click", randomWarp);
    const helpBtn = document.getElementById("mw-keys-help-btn");
    if (helpBtn) helpBtn.addEventListener("click", openKeysHelpModal);

    // Graph view density toggle (Local Halo vs Full Web)
    document.querySelectorAll("[data-graph-view]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.graphView = btn.dataset.graphView;
        document.querySelectorAll("[data-graph-view]").forEach((b) => b.classList.toggle("active", b === btn));
        renderWebGraph({ animateCamera: state.graphView === "halo", fitFull: state.graphView === "full" });
      });
    });

    // Zoom controls
    const zIn = document.getElementById("mw-zoom-in");
    const zOut = document.getElementById("mw-zoom-out");
    const zReset = document.getElementById("mw-zoom-reset");
    if (zIn) zIn.addEventListener("click", () => state.svgSelection && state.svgSelection.transition().duration(220).call(state.zoomBehavior.scaleBy, 1.3));
    if (zOut) zOut.addEventListener("click", () => state.svgSelection && state.svgSelection.transition().duration(220).call(state.zoomBehavior.scaleBy, 0.77));
    if (zReset) zReset.addEventListener("click", () => renderWebGraph({ animateCamera: state.graphView === "halo", fitFull: state.graphView === "full" }));

    // Web Search Box
    const searchInput = document.getElementById("mw-web-search");
    const searchDrop = document.getElementById("mw-web-search-results");
    if (searchInput && searchDrop) {
      const renderDrop = () => {
        const hits = searchNodes(searchInput.value);
        if (!hits.length) {
          searchDrop.hidden = true;
          return;
        }
        searchDrop.innerHTML = hits.map((h) => {
          const mm = modMeta(h.node.modality);
          return `
            <button type="button" class="mw-search-item" data-search-pick="${esc(h.node.id)}">
              <div class="mw-search-item-main">
                <b>${esc(h.node.name)} <span class="mono muted" style="font-weight:400;font-size:11px">${esc(h.node.inn || "")}</span></b>
                <small>${esc(h.matchWhy)}</small>
              </div>
              <span class="pill ${mm.pill}">${esc(h.node.discovery_year || "")}</span>
            </button>
          `;
        }).join("");
        searchDrop.hidden = false;
      };
      searchInput.addEventListener("input", renderDrop);
      searchInput.addEventListener("focus", renderDrop);
      searchInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          const first = searchDrop.querySelector("[data-search-pick]");
          if (first) {
            e.preventDefault();
            selectNode(first.dataset.searchPick);
            searchInput.value = "";
            searchDrop.hidden = true;
            searchInput.blur();
          }
        } else if (e.key === "Escape") {
          searchDrop.hidden = true;
          searchInput.blur();
        }
      });
      document.addEventListener("click", (e) => {
        if (!searchInput.contains(e.target) && !searchDrop.contains(e.target)) {
          searchDrop.hidden = true;
        }
      });
    }

    // Pathfinder Toggle & Controls
    const pathToggle = document.getElementById("mw-path-toggle");
    const pathBar = document.getElementById("mw-path-bar");
    const fogHud = document.getElementById("mw-discovery-hud");
    if (pathToggle && pathBar) {
      pathToggle.addEventListener("click", () => {
        const opening = pathBar.hidden;
        pathBar.hidden = !opening;
        pathToggle.classList.toggle("active", opening);
        pathToggle.setAttribute("aria-expanded", opening ? "true" : "false");
        if (fogHud) fogHud.classList.toggle("shifted", opening);
        if (opening) {
          const fromSel = document.getElementById("mw-path-from");
          if (fromSel && state.activeId) fromSel.value = state.activeId;
        }
        if (state.mode === "web" && state.graphView === "halo") {
          renderWebGraph({ animateCamera: true });
        }
      });
    }
    const pathRun = document.getElementById("mw-path-run");
    if (pathRun) {
      pathRun.addEventListener("click", () => {
        const f = document.getElementById("mw-path-from").value;
        const t = document.getElementById("mw-path-to").value;
        runPathfinder(f, t);
      });
    }
    const pathClear = document.getElementById("mw-path-clear");
    if (pathClear) {
      pathClear.addEventListener("click", () => {
        state.pathResult = null;
        const out = document.getElementById("mw-path-output");
        if (out) out.innerHTML = "";
        renderWebGraph({ animateCamera: false });
      });
    }

    // Timeline filter pills
    document.querySelectorAll("#mw-tl-filters .mw-pill-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.tlFilter = btn.dataset.tlFilter;
        document.querySelectorAll("#mw-tl-filters .mw-pill-btn").forEach((b) => b.classList.toggle("active", b === btn));
        renderTimeline();
      });
    });

    // Atlas subtabs
    document.querySelectorAll("#mw-atlas-subtabs .mw-pill-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.atlasTab = btn.dataset.atlasTab;
        renderAtlas();
      });
    });

    // Delegated clicks inside document for dynamic elements
    document.addEventListener("click", (e) => {
      const target = e.target;

      // Modal close
      if (target.closest("[data-modal-close]")) {
        closeModal();
        return;
      }

      // Modal warp to node
      const modalWarp = target.closest("[data-modal-warp]");
      if (modalWarp) {
        closeModal();
        selectNode(modalWarp.dataset.modalWarp, { switchToWeb: true });
        return;
      }

      // Search dropdown pick
      const pick = target.closest("[data-search-pick]");
      if (pick) {
        selectNode(pick.dataset.searchPick);
        if (searchInput) { searchInput.value = ""; searchInput.blur(); }
        if (searchDrop) searchDrop.hidden = true;
        return;
      }

      // Compass HUD clicks
      const stepBtn = target.closest("[data-step-dir]");
      if (stepBtn) {
        stepDirection(stepBtn.dataset.stepDir);
        return;
      }
      const cycBtn = target.closest("[data-cycle-dir]");
      if (cycBtn) {
        cycleAxis(cycBtn.dataset.cycleDir, Number(cycBtn.dataset.cycleDelta) || 1);
        return;
      }
      if (target.closest("#mw-btn-back")) { stepBack(); return; }
      if (target.closest("#mw-btn-warp")) { randomWarp(); return; }

      // Jump node buttons (trail, path hops, dossier exits)
      const jumpBtn = target.closest("[data-jump-node]");
      if (jumpBtn) {
        selectNode(jumpBtn.dataset.jumpNode, { dir: jumpBtn.dataset.jumpDir || null });
        return;
      }

      // Warp to web from Timeline / Atlas / Quiz
      const warpBtn = target.closest("[data-warp-web]");
      if (warpBtn) {
        selectNode(warpBtn.dataset.warpWeb, { switchToWeb: true });
        return;
      }

      // Atlas table row click
      const atlasRow = target.closest(".mw-atlas-table tr[data-node-id]");
      if (atlasRow) {
        selectNode(atlasRow.dataset.nodeId, { switchToWeb: true });
        return;
      }

      // Atlas try-brand example chip
      const tryB = target.closest("[data-try-brand]");
      if (tryB) {
        state.atlasFilters.q = tryB.dataset.tryBrand;
        renderAtlas();
        return;
      }

      // Atlas view toggle
      const atlasView = target.closest("[data-atlas-view]");
      if (atlasView) {
        state.atlasFilters.view = atlasView.dataset.atlasView;
        renderAtlas();
        return;
      }

      // Doctrine & Platform modals
      const docBtn = target.closest("[data-open-doctrine]");
      if (docBtn) { openDoctrineModal(docBtn.dataset.openDoctrine); return; }
      const platBtn = target.closest("[data-open-platform]");
      if (platBtn) { openPlatformModal(platBtn.dataset.openPlatform); return; }

      // Dossier quick actions & jump anchors
      const jumpSec = target.closest("[data-scroll-sec]");
      if (jumpSec) {
        const sec = document.getElementById(jumpSec.dataset.scrollSec);
        if (sec) sec.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      if (target.closest("#mw-dossier-quiz-btn")) {
        setMode("quiz");
        fetchQuizDeck("all", state.activeId);
        return;
      }
      const quizNodeBtn = target.closest("[data-quiz-node]");
      if (quizNodeBtn) {
        setMode("quiz");
        fetchQuizDeck("all", quizNodeBtn.dataset.quizNode);
        return;
      }
      if (target.closest("#mw-dossier-tl-btn")) {
        state.tlActiveId = state.activeId;
        setMode("timeline");
        return;
      }
      if (target.closest("#mw-dossier-path-btn")) {
        if (pathBar && pathBar.hidden && pathToggle) pathToggle.click();
        const fromSel = document.getElementById("mw-path-from");
        if (fromSel && state.activeId) fromSel.value = state.activeId;
        return;
      }

      // Quiz Arena controls
      const qCat = target.closest("[data-quiz-cat]");
      if (qCat) { fetchQuizDeck(qCat.dataset.quizCat, null); return; }
      const qChoice = target.closest("[data-quiz-choice]");
      if (qChoice) { answerQuiz(Number(qChoice.dataset.quizChoice)); return; }
      if (target.closest("#mw-quiz-next")) { nextQuizQuestion(); return; }
      if (target.closest("#mw-quiz-new-deck") || target.closest("#mw-quiz-retry")) { fetchQuizDeck(state.quiz.category, null); return; }
      if (target.closest("#mw-quiz-reset-stats")) {
        state.quiz.stats = { total: 0, correct: 0, streak: 0, bestStreak: 0, byCat: {} };
        saveQuizStats();
        updateMastheadAndHud();
        renderQuizArena();
        return;
      }
      const modeSwitch = target.closest("[data-mode-switch]");
      if (modeSwitch) { setMode(modeSwitch.dataset.modeSwitch); return; }
    });

    // Global 4-Key Keyboard Engine
    document.addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      // Escape always closes modal first
      if (e.key === "Escape") {
        if (isModalOpen()) {
          e.preventDefault();
          closeModal();
          return;
        }
        if (isTypingTarget(document.activeElement)) {
          document.activeElement.blur();
          return;
        }
      }

      // Ignore game keys while typing in inputs/selects or while modal is open
      if (isTypingTarget(document.activeElement) || isModalOpen()) return;

      const k = e.key;
      const kl = k.toLowerCase();

      // Quick search shortcut '/'
      if (k === "/") {
        e.preventDefault();
        if (state.mode === "web") {
          const inp = document.getElementById("mw-web-search");
          if (inp) inp.focus();
        } else if (state.mode === "atlas") {
          const inp = document.getElementById("mw-atlas-q");
          if (inp) inp.focus();
        }
        return;
      }

      // Help modal '?'
      if (k === "?") {
        e.preventDefault();
        openKeysHelpModal();
        return;
      }

      // Mode switching 1/2/3/4
      if (k === "1") { e.preventDefault(); setMode("web"); return; }
      if (k === "2") { e.preventDefault(); setMode("timeline"); return; }
      if (k === "3") { e.preventDefault(); setMode("atlas"); return; }
      if (k === "4") { e.preventDefault(); setMode("quiz"); return; }

      // Mode 1: Web Explorer 4-Key Traversal
      if (state.mode === "web") {
        if (k === "ArrowLeft" || kl === "a") { e.preventDefault(); stepDirection("west"); return; }
        if (k === "ArrowRight" || kl === "d") { e.preventDefault(); stepDirection("east"); return; }
        if (k === "ArrowUp" || kl === "w") { e.preventDefault(); stepDirection("north"); return; }
        if (k === "ArrowDown" || kl === "s") { e.preventDefault(); stepDirection("south"); return; }
        if (kl === "q") { e.preventDefault(); cycleAxis("all", -1); return; }
        if (kl === "e") { e.preventDefault(); cycleAxis("all", 1); return; }
        if (k === "Backspace") { e.preventDefault(); stepBack(); return; }
        if (kl === "r" || k === " ") { e.preventDefault(); randomWarp(); return; }
        return;
      }

      // Mode 2: Timeline 4-Key Traversal
      if (state.mode === "timeline") {
        if (k === "ArrowLeft" || kl === "a") { e.preventDefault(); stepTimeline("left"); return; }
        if (k === "ArrowRight" || kl === "d") { e.preventDefault(); stepTimeline("right"); return; }
        if (k === "ArrowUp" || kl === "w") { e.preventDefault(); stepTimeline("up"); return; }
        if (k === "ArrowDown" || kl === "s") { e.preventDefault(); stepTimeline("down"); return; }
        if (k === "Enter" || k === " ") {
          e.preventDefault();
          if (state.tlActiveId) selectNode(state.tlActiveId, { switchToWeb: true });
          return;
        }
        return;
      }

      // Mode 4: Quiz Arena 4-Key Controls
      if (state.mode === "quiz") {
        const isDeckEnd = state.quiz.index >= state.quiz.questions.length;
        if (isDeckEnd && (k === "Enter" || k === " ")) {
          e.preventDefault();
          fetchQuizDeck(state.quiz.category, null);
          return;
        }
        if (state.quiz.answered) {
          if (["ArrowUp", "ArrowRight", "ArrowDown", "ArrowLeft", "Enter", " ", "w", "a", "s", "d"].includes(k) || ["w", "a", "s", "d"].includes(kl)) {
            e.preventDefault();
            nextQuizQuestion();
          }
          return;
        }
        if (k === "ArrowUp" || kl === "w") { e.preventDefault(); answerQuiz(0); return; }
        if (k === "ArrowRight" || kl === "d") { e.preventDefault(); answerQuiz(1); return; }
        if (k === "ArrowDown" || kl === "s") { e.preventDefault(); answerQuiz(2); return; }
        if (k === "ArrowLeft" || kl === "a") { e.preventDefault(); answerQuiz(3); return; }
      }
    });

    // Resize listener for graph & timeline responsiveness
    let resizeTimer = null;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (state.mode === "web") renderWebGraph({ animateCamera: false });
        else if (state.mode === "timeline") renderTimeline();
      }, 140);
    });
  }

  // =========================================================================
  // BOOTSTRAP
  // =========================================================================
  function populateStaticUi() {
    // Populate Pathfinder selects
    const sorted = [...state.data.nodes].sort((a, b) => a.name.localeCompare(b.name));
    const optsHtml = sorted.map((n) => `<option value="${esc(n.id)}">${esc(n.name)} (${esc(n.discovery_year || "")})</option>`).join("");
    const fromSel = document.getElementById("mw-path-from");
    const toSel = document.getElementById("mw-path-to");
    if (fromSel) fromSel.innerHTML = optsHtml;
    if (toSel) {
      toSel.innerHTML = optsHtml;
      const defaultTarget = state.nodeById.has("semaglutide") ? "semaglutide" : (sorted[sorted.length - 1] ? sorted[sorted.length - 1].id : "");
      if (defaultTarget) toSel.value = defaultTarget;
    }

    // Populate Modality Legend
    const leg = document.getElementById("mw-modality-legend");
    if (leg) {
      const seen = new Set(state.data.nodes.map((n) => n.modality));
      const rows = Object.keys(MODALITY_META)
        .filter((k) => seen.has(k))
        .map((k) => {
          const m = MODALITY_META[k];
          return `
            <div class="mw-legend-row">
              <svg width="16" height="16" viewBox="-10 -10 20 20"><path d="${nodeShapePath(m.shape, 7)}" fill="${m.color}"></path></svg>
              <span>${esc(m.label)}</span>
            </div>
          `;
        }).join("");
      leg.innerHTML = rows;
    }
  }

  async function init() {
    loadPersistence();
    wireGlobalEvents();
    initGraphSvg();

    const alertEl = document.getElementById("mw-alert");
    const footerStatus = document.getElementById("mw-footer-status");

    try {
      const resp = await fetch("/api/medweb");
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const payload = await resp.json();

      if (!payload || !Array.isArray(payload.nodes) || !payload.nodes.length) {
        throw new Error("Medicine Web graph returned zero nodes.");
      }

      state.data = payload;
      payload.nodes.forEach((n) => state.nodeById.set(n.id, n));
      (payload.doctrines || []).forEach((d) => state.doctrineById.set(d.id, d));
      (payload.manufacturing_platforms || []).forEach((p) => state.platformById.set(p.id, p));
      (payload.application_methods || []).forEach((m) => state.methodById.set(m.id, m));

      // Reverse index nodes by doctrine & manufacturing platform
      payload.nodes.forEach((n) => {
        ((n.ip_protection && n.ip_protection.doctrine_ids) || []).forEach((did) => {
          if (!state.nodesByDoctrine.has(did)) state.nodesByDoctrine.set(did, []);
          state.nodesByDoctrine.get(did).push(n);
        });
        ((n.manufacturing && n.manufacturing.platform_ids) || []).forEach((pid) => {
          if (!state.nodesByPlatform.has(pid)) state.nodesByPlatform.set(pid, []);
          state.nodesByPlatform.get(pid).push(n);
        });
      });

      computeFullWebLayout(payload.nodes, payload.edges || []);
      populateStaticUi();

      // Determine starting node & mode from URL query
      const params = new URLSearchParams(window.location.search);
      const qNode = params.get("node");
      const qMode = params.get("mode");
      const metaDefault = payload.meta && payload.meta.default_start_node;
      const defaultId = (qNode && state.nodeById.has(qNode))
        ? qNode
        : (metaDefault && state.nodeById.has(metaDefault))
          ? metaDefault
          : (state.nodeById.has("aspirin") ? "aspirin" : payload.nodes[0].id);

      selectNode(defaultId, { skipTrail: false });
      setMode(["web", "timeline", "atlas", "quiz"].includes(qMode) ? qMode : "web");

      if (footerStatus) {
        footerStatus.textContent = `${payload.nodes.length} medicines · ${(payload.edges || []).length} curated links · ${(payload.doctrines || []).length} IP doctrines · ${(payload.manufacturing_platforms || []).length} platforms`;
      }
    } catch (err) {
      if (alertEl) {
        alertEl.textContent = `Could not load Medicine Web data: ${err.message}`;
        alertEl.hidden = false;
      }
      if (footerStatus) footerStatus.textContent = "Error loading /api/medweb";
      const dossier = document.getElementById("mw-dossier");
      if (dossier) dossier.innerHTML = `<div class="mw-loading-state">Failed to load /api/medweb: ${esc(err.message)}</div>`;
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
