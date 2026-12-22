/* Sub-Dashboard 08: Playbacks (/playback/<slug>?step=<id>; /trial-playback is the clinical-trial playback).
 * A player that walks through every step of a drug's clinical development, centred on one
 * hypothetical pivotal trial whose simulated cohort moves through screening, consent,
 * randomisation, blinding, follow-up, the interim look and unblinding. */
(function () {
  "use strict";

  const C = {
    ink: "#1F272D", ink2: "#4C5760", muted: "#6C767E", border: "#D3CEC2", strong: "#B8B2A4",
    surface: "#F2EFE8", alt: "#EBE7DE", teal: "#1A6B6D", tealSoft: "#D6E7E6", ochre: "#B58129",
    // Validated categorical pair (dataviz validator, PASS on #F2EFE8): drug vs placebo after unblinding
    drug: "#008F88", placebo: "#C0553A", blinded: "#445B7E",
  };
  const W = 660, H = 400;
  const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const DUR = reduceMotion ? 0 : 750;

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pill = (st) => (window.AtlasCharts && AtlasCharts.provPill ? AtlasCharts.provPill(st) : "");
  const tip = (ev, html) => AtlasCharts.showTip(ev, html);
  const moveTip = (ev) => AtlasCharts.moveTip && AtlasCharts.moveTip(ev);
  const hideTip = () => AtlasCharts.hideTip();
  const fmtInt = (x) => Math.round(x).toLocaleString("en-US");

  let D = null; // payload
  let idx = 0;
  let playing = false;
  let speed = 1;
  let timer = null;
  let stepStart = 0;
  let SIMR = null; // simulated cohort

  /* ------------------------------------------------------------------ simulation */
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, rnd) {
    for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
    return arr;
  }
  function normCdf(z) {
    // Abramowitz-Stegun 7.1.26 via erf
    const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2);
    const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-(z * z) / 2);
    return z >= 0 ? (1 + y) / 2 : (1 - y) / 2;
  }
  function compare(group) {
    const a = group.filter((p) => p.arm === "A"), b = group.filter((p) => p.arm === "B");
    const ea = a.filter((p) => p.event).length, eb = b.filter((p) => p.event).length;
    const ra = ea / a.length, rb = eb / b.length;
    const pooled = (ea + eb) / (a.length + b.length);
    const seP = Math.sqrt(pooled * (1 - pooled) * (1 / a.length + 1 / b.length));
    const z = (rb - ra) / seP;
    const seU = Math.sqrt((ra * (1 - ra)) / a.length + (rb * (1 - rb)) / b.length);
    const arr = rb - ra;
    return { na: a.length, nb: b.length, ea, eb, ra, rb, z, p: 2 * (1 - normCdf(Math.abs(z))), arr, lo: arr - 1.96 * seU, hi: arr + 1.96 * seU, rr: ra / rb };
  }

  function simulate(sim) {
    const rnd = mulberry32(sim.seed);
    const N = sim.screened;
    const people = d3.range(N).map((i) => ({ id: i, status: "screened" }));
    const order = shuffle(d3.range(N), rnd);
    order.slice(0, sim.screen_fail).forEach((i) => (people[i].status = "ineligible"));
    order.slice(sim.screen_fail, sim.screen_fail + sim.declined).forEach((i) => (people[i].status = "declined"));
    const rand = people.filter((p) => p.status === "screened");
    // permuted blocks of 4 (2 A, 2 B)
    rand.forEach((p, k) => (p.enrol = k));
    for (let k = 0; k < rand.length; k += 4) {
      const block = shuffle(["A", "A", "B", "B"], rnd);
      block.forEach((arm, j) => rand[k + j] && (rand[k + j].arm = arm));
    }
    rand.forEach((p) => {
      p.status = "randomised";
      const risk = p.arm === "A" ? sim.treated_risk : sim.control_risk;
      const ev = rnd() < risk, evT = rnd();
      const drop = rnd() < sim.dropout, dropT = rnd();
      p.lost = drop && (!ev || dropT < evT);
      p.lostT = dropT;
      p.event = ev && !p.lost;
      p.eventT = evT;
      p.query = rnd() < 0.1;
      p.sae = rnd() < 0.035;
    });
    const analysed = rand.filter((p) => !p.lost);
    const half = Math.round(rand.length * sim.interim_fraction);
    const interim = compare(rand.filter((p) => p.enrol < half && !p.lost));
    const final = compare(analysed);
    return { seed: sim.seed, people, rand, interim, final, half, lost: rand.length - analysed.length };
  }

  window.__tpSimulate = (sim) => { const r = simulate(sim); return { interim: r.interim, final: r.final, lost: r.lost }; };

  /* ------------------------------------------------------------------ layout helpers */
  function svgFor(el, label) {
    const host = d3.select(el);
    let svg = host.select("svg.tp-svg");
    if (svg.empty()) {
      svg = host.append("svg").attr("class", "tp-svg").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img");
    }
    svg.attr("aria-label", label);
    return svg;
  }
  function clearScene(svg, keep) {
    svg.selectAll(":scope > g").filter(function () { return this.dataset.scene !== keep; }).remove();
  }
  function layer(svg, name) {
    let g = svg.select(`g[data-scene="${name}"]`);
    if (g.empty()) g = svg.append("g").attr("data-scene", name);
    return g;
  }

  /* ------------------------------------------------------------------ scene: cohort */
  const CELL = 9, R = 3.4;
  function gridPos(k, cols, x0, y0, cell) {
    return [x0 + (k % cols) * cell + cell / 2, y0 + Math.floor(k / cols) * cell + cell / 2];
  }
  function cohortScene(svg, stage) {
    clearScene(svg, "cohort");
    const g = layer(svg, "cohort");
    const S = SIMR;
    const revealed = stage === "result";
    const armColor = (p) => (revealed ? (p.arm === "A" ? C.drug : C.placebo) : C.blinded);
    const t = { screen: 0, consent: 0, randomise: 0, blind: 0, followup: 0.5, monitoring: 0.5, safety: 0.5, interim: 1, lock: 1, result: 1, empty: 0 }[stage];
    const armsStage = ["randomise", "blind", "followup", "monitoring", "safety", "interim", "lock", "result"].includes(stage);

    // positions
    const byArm = { A: [], B: [] };
    S.rand.forEach((p) => byArm[p.arm].push(p));
    const posOf = new Map();
    if (!armsStage) {
      let kPool = 0, kIn = 0, kDec = 0;
      S.people.forEach((p) => {
        if (stage === "empty") { posOf.set(p.id, gridPos(p.id, 40, 20, 52, CELL)); return; }
        if (p.status === "ineligible") posOf.set(p.id, gridPos(kIn++, 20, 440, 52, CELL));
        else if (p.status === "declined" && stage === "consent") posOf.set(p.id, gridPos(kDec++, 20, 440, 190, CELL));
        else if (stage === "screen") posOf.set(p.id, gridPos(kPool++, 40, 20, 52, CELL));
        else posOf.set(p.id, gridPos(kPool++, 40, 20, 52, CELL));
      });
      // in screen stage keep pool positions stable by original index for non-ineligible
      if (stage === "screen") {
        let k = 0;
        S.people.forEach((p) => { if (p.status !== "ineligible") posOf.set(p.id, gridPos(k++, 40, 20, 52, CELL)); });
      }
    } else {
      ["A", "B"].forEach((arm, ai) => byArm[arm].forEach((p, k) => posOf.set(p.id, gridPos(k, 20, 20 + ai * 210, 66, CELL))));
      let kIn = 0, kDec = 0;
      S.people.forEach((p) => {
        if (p.status === "ineligible") posOf.set(p.id, gridPos(kIn++, 20, 462, 66, 6));
        if (p.status === "declined") posOf.set(p.id, gridPos(kDec++, 20, 462, 158, 6));
      });
    }

    const visibleEvent = (p) => p.event && p.eventT <= t;
    const visibleLost = (p) => p.lost && p.lostT <= t;
    const faded = (p) => stage === "interim" && p.enrol >= S.half;

    const dots = g.selectAll("circle.tp-dot").data(S.people, (p) => p.id);
    const enter = dots.enter().append("circle").attr("class", "tp-dot")
      .attr("cx", (p) => (posOf.get(p.id) || [0, 0])[0]).attr("cy", (p) => (posOf.get(p.id) || [0, 0])[1]).attr("r", R)
      .attr("fill", C.strong).attr("opacity", 0);
    const all = enter.merge(dots);
    all.on("mouseenter", (ev, p) => tip(ev, dotTip(p, stage, t, revealed))).on("mousemove", moveTip).on("mouseleave", hideTip);

    all.transition().duration(DUR)
      .attr("cx", (p) => posOf.get(p.id)[0]).attr("cy", (p) => posOf.get(p.id)[1])
      .attr("r", (p) => (armsStage && p.status !== "randomised" ? 2.2 : R))
      .attr("opacity", (p) => {
        if (stage === "empty") return 1;
        if (p.status === "ineligible" || p.status === "declined") return stage === "screen" && p.status === "declined" ? 1 : 0.55;
        return faded(p) ? 0.18 : 1;
      })
      .attr("fill", (p) => {
        if (stage === "empty") return "none";
        if (p.status === "ineligible" || p.status === "declined") return stage === "screen" && p.status === "declined" ? C.blinded : C.strong;
        if (!armsStage) return C.blinded;
        if (visibleLost(p)) return C.surface;
        return armColor(p);
      })
      .attr("fill-opacity", (p) => {
        if (!armsStage || p.status !== "randomised") return 1;
        if (visibleLost(p)) return 1;
        return visibleEvent(p) || t === 0 ? 1 : 0.32;
      })
      .attr("stroke", (p) => {
        if (stage === "empty") return C.strong;
        if (armsStage && p.status === "randomised") {
          if (visibleLost(p)) return C.muted;
          if (stage === "monitoring" && p.query) return C.ochre;
          if (stage === "safety" && p.sae) return C.ink;
        }
        return "none";
      })
      .attr("stroke-width", (p) => (stage === "monitoring" && p.query) || (stage === "safety" && p.sae) ? 2 : 1)
      .attr("stroke-dasharray", (p) => (armsStage && visibleLost(p) ? "2,1.5" : null));

    // labels
    const L = [];
    if (stage === "empty") L.push({ x: 20, y: 36, t: "Recruitment target: 560 randomised from about 800 screened" });
    else if (!armsStage) {
      const nPool = S.people.filter((p) => p.status !== "ineligible" && (stage === "screen" || p.status !== "declined")).length;
      L.push({ x: 20, y: 36, t: stage === "screen" ? `Eligible: ${nPool}` : `Consented: ${nPool}` });
      L.push({ x: 440, y: 36, t: `Not eligible: ${D.sim.screen_fail}` });
      if (stage === "consent") L.push({ x: 440, y: 176, t: `Declined consent: ${D.sim.declined}` });
    } else {
      const name = (arm) => (revealed ? (arm === "A" ? "Arm A · AX-101" : "Arm B · placebo") : `Arm ${arm} · blinded`);
      L.push({ x: 20, y: 50, t: `${name("A")} (${byArm.A.length})`, sw: revealed ? C.drug : C.blinded });
      L.push({ x: 230, y: 50, t: `${name("B")} (${byArm.B.length})`, sw: revealed ? C.placebo : C.blinded });
      L.push({ x: 462, y: 50, t: `Not eligible ${D.sim.screen_fail}`, small: true });
      L.push({ x: 462, y: 150, t: `Declined ${D.sim.declined}`, small: true });
      if (stage === "interim") L.push({ x: 20, y: 214, t: `Interim look: first ${S.half} participants to finish 12 months (others faded)`, small: true });
    }
    const lab = g.selectAll("g.tp-lab").data(L, (d) => d.t + d.x);
    lab.exit().remove();
    const le = lab.enter().append("g").attr("class", "tp-lab");
    le.append("rect").attr("class", "sw");
    le.append("text");
    const lm = le.merge(lab).attr("transform", (d) => `translate(${d.x},${d.y})`);
    lm.select("rect").attr("width", (d) => (d.sw ? 10 : 0)).attr("height", 10).attr("y", -9).attr("rx", 2).attr("fill", (d) => d.sw || "none");
    lm.select("text").attr("x", (d) => (d.sw ? 15 : 0)).attr("fill", C.ink).attr("font-size", (d) => (d.small ? 11 : 12.5)).attr("font-weight", (d) => (d.small ? 400 : 600)).text((d) => d.t);

    // legend row along the bottom
    const legend = [];
    if (armsStage) {
      if (t > 0) legend.push({ k: "Outcome event", fill: revealed ? C.ink2 : C.blinded, op: 1 });
      if (t > 0) legend.push({ k: "No event yet", fill: revealed ? C.ink2 : C.blinded, op: 0.32 });
      if (t > 0) legend.push({ k: "Lost to follow-up", fill: C.surface, stroke: C.muted, dash: true });
      if (stage === "monitoring") legend.push({ k: "Data query", fill: C.surface, stroke: C.ochre, sw: 2 });
      if (stage === "safety") legend.push({ k: "Serious adverse event", fill: C.surface, stroke: C.ink, sw: 2 });
      legend.push({ k: "Not randomised", fill: C.strong, op: 0.55, r: 2.2 });
    } else if (stage !== "empty") {
      legend.push({ k: "Screened person", fill: C.blinded });
      legend.push({ k: stage === "screen" ? "Did not meet criteria" : "Not eligible", fill: C.strong, op: 0.55 });
    }
    const lg = g.selectAll("g.tp-leg").data([0]).join("g").attr("class", "tp-leg").attr("transform", `translate(20,${H - 24})`);
    lg.selectAll("*").remove();
    let x = 0;
    legend.forEach((d) => {
      lg.append("circle").attr("cx", x + 5).attr("cy", 0).attr("r", d.r || R + 0.6).attr("fill", d.fill).attr("fill-opacity", d.op ?? 1)
        .attr("stroke", d.stroke || "none").attr("stroke-width", d.sw || 1).attr("stroke-dasharray", d.dash ? "2,1.5" : null);
      const tx = lg.append("text").attr("x", x + 14).attr("y", 4).attr("font-size", 11).attr("fill", C.ink2).text(d.k);
      x += 22 + tx.node().getComputedTextLength() + 8;
    });

    // interim / result panels on the right-bottom
    const panel = g.selectAll("g.tp-panel").data(["interim", "result", "lock"].includes(stage) ? [stage] : []);
    panel.exit().remove();
    const pe = panel.enter().append("g").attr("class", "tp-panel");
    const pm = pe.merge(panel).attr("transform", "translate(20,232)");
    pm.selectAll("*").remove();
    if (stage === "interim") interimPanel(pm);
    if (stage === "result") resultPanel(pm);
    if (stage === "lock") pm.append("text").attr("x", 0).attr("y", 14).attr("font-size", 12.5).attr("fill", C.ink)
      .text(`Database locked: ${S.rand.length - S.lost} participants with a primary outcome, ${S.lost} lost to follow-up. Arms still blinded.`);
  }

  function dotTip(p, stage, t, revealed) {
    if (stage === "empty") return "<strong>Empty screening slot</strong><div class='tip-meta'>Sites are being set up</div>";
    if (p.status === "ineligible") return "<strong>Screen failure</strong><div class='tip-meta'>Did not meet inclusion/exclusion criteria</div>";
    if (p.status === "declined") return "<strong>Eligible, declined consent</strong><div class='tip-meta'>Free to say no without affecting care</div>";
    if (!p.arm || ["screen", "consent"].includes(stage)) return "<strong>Eligible participant</strong>";
    const arm = revealed ? (p.arm === "A" ? "AX-101" : "placebo") : `Arm ${p.arm} (blinded)`;
    let s = `<strong>Participant ${p.enrol + 1}</strong><div class="tip-meta">${arm}</div>`;
    if (p.lost && p.lostT <= t) s += "Lost to follow-up before the outcome was known";
    else if (p.event && p.eventT <= t) s += `Outcome event at month ${Math.max(1, Math.round(p.eventT * 12))}`;
    else if (t > 0) s += "No event so far";
    if (stage === "monitoring" && p.query) s += "<br>Data query: record differs from source document";
    if (stage === "safety" && p.sae) s += "<br>Serious adverse event: reported to sponsor within 24 h";
    return s + `<div class="tip-meta">${pill("hypothetical")} simulated participant</div>`;
  }

  function interimPanel(g) {
    const I = SIMR.interim, b = D.sim.obf_interim_z, f = D.sim.obf_final_z;
    const x = d3.scaleLinear().domain([0, 4]).range([0, 600]);
    g.append("text").attr("y", 12).attr("font-size", 12.5).attr("font-weight", 600).attr("fill", C.ink)
      .text(`DMC sees (unblinded): z = ${I.z.toFixed(2)}. Stop for benefit only if z ≥ ${b.toFixed(2)}.`);
    const y0 = 30;
    g.append("rect").attr("x", 0).attr("y", y0).attr("width", x(4)).attr("height", 14).attr("rx", 3).attr("fill", C.alt);
    g.append("rect").attr("x", 0).attr("y", y0).attr("width", x(Math.max(0, Math.min(4, I.z)))).attr("height", 14).attr("rx", 3).attr("fill", C.blinded);
    [[b, "interim boundary"], [f, "final boundary"]].forEach(([z, lab]) => {
      g.append("line").attr("x1", x(z)).attr("x2", x(z)).attr("y1", y0 - 6).attr("y2", y0 + 20).attr("stroke", C.ink).attr("stroke-width", 1.5).attr("stroke-dasharray", lab.startsWith("final") ? "3,2" : null);
      g.append("text").attr("x", x(z)).attr("y", y0 + 34).attr("text-anchor", "middle").attr("font-size", 10.5).attr("fill", C.ink2).text(`${lab} ${z.toFixed(2)}`);
    });
    g.append("text").attr("y", y0 + 62).attr("font-size", 12).attr("fill", C.ink2)
      .text(I.z >= b ? "Boundary crossed: the DMC would recommend stopping early for benefit." : "Boundary not crossed: the DMC recommends continuing. Nobody else learns the trend.");
    g.append("text").attr("y", y0 + 80).attr("font-size", 11).attr("fill", C.muted).text(`Interim events: Arm A ${I.ea}/${I.na}, Arm B ${I.eb}/${I.nb} (hypothetical).`);
  }

  function resultPanel(g) {
    const F = SIMR.final;
    const rows = [
      { k: "AX-101", v: F.ra, n: `${F.ea} / ${F.na}`, c: C.drug },
      { k: "Placebo", v: F.rb, n: `${F.eb} / ${F.nb}`, c: C.placebo },
    ];
    const x = d3.scaleLinear().domain([0, 0.3]).range([0, 330]);
    rows.forEach((r, i) => {
      const y = i * 26;
      g.append("text").attr("x", 0).attr("y", y + 11).attr("font-size", 12).attr("fill", C.ink).text(r.k);
      g.append("rect").attr("x", 70).attr("y", y).attr("height", 14).attr("width", Math.max(2, x(r.v))).attr("rx", 3).attr("fill", r.c);
      g.append("text").attr("x", 76 + x(r.v)).attr("y", y + 11).attr("font-size", 11.5).attr("fill", C.ink2).text(`${(r.v * 100).toFixed(1)}%  (${r.n})`);
    });
    const nnt = 1 / F.arr;
    const lines = [
      `Absolute risk reduction ${(F.arr * 100).toFixed(1)} points (95% CI ${(F.lo * 100).toFixed(1)} to ${(F.hi * 100).toFixed(1)})`,
      `Relative risk ${F.rr.toFixed(2)} · z = ${F.z.toFixed(2)} · p = ${F.p < 0.001 ? "< 0.001" : F.p.toFixed(3)} · ${F.arr > 0 ? `number needed to treat ≈ ${Math.round(nnt)}` : "no benefit seen"}`,
      F.z >= D.sim.obf_final_z
        ? `Crosses the final boundary (z ≥ ${D.sim.obf_final_z.toFixed(2)}): the trial is positive. One simulated run of a hypothetical trial.`
        : `Does not cross the final boundary (z ≥ ${D.sim.obf_final_z.toFixed(2)}): this run missed a real effect, which ${Math.round((1 - D.sim.empirical_power) * 100)}% of runs do.`,
    ];
    lines.forEach((t, i) => g.append("text").attr("x", 0).attr("y", 70 + i * 18).attr("font-size", i === 2 ? 11 : 12).attr("fill", i === 2 ? C.muted : C.ink).text(t));
  }

  /* ------------------------------------------------------------------ scene: pipeline */
  function pipelineScene(svg, phaseId) {
    clearScene(svg, "pipeline");
    const g = layer(svg, "pipeline");
    g.selectAll("*").remove();
    const ph = D.phases;
    const cols = ph.map((p, i) => ({ ...p, n: 24 * ph.slice(0, i).reduce((a, q) => a * q.pass_prob, 1) }));
    cols.push({ id: "approved", name: "Approved", n: 24 * ph.reduce((a, q) => a * q.pass_prob, 1), pass_prob: null });
    const cur = ph.findIndex((p) => p.id === phaseId);
    const cw = (W - 40) / cols.length;
    const short = { discovery: "Discovery", preclinical: "Preclinical", phase1: "Phase 1", phase2: "Phase 2", phase3: "Phase 3", regulatory: "Review", approved: "Approved" };
    g.append("text").attr("x", 20).attr("y", 26).attr("font-size", 12.5).attr("font-weight", 600).attr("fill", C.ink)
      .text("Of 24 projects that start discovery, how many are still alive at each stage?");
    cols.forEach((c, i) => {
      const x0 = 20 + i * cw;
      const n = Math.round(c.n);
      const isCur = i === cur, past = i < cur;
      for (let k = 0; k < n; k++) {
        const cx = x0 + cw / 2 - 8 + (k % 2) * 16, cy = 300 - Math.floor(k / 2) * 18;
        g.append("rect").attr("x", cx - 6).attr("y", cy - 6).attr("width", 12).attr("height", 12).attr("rx", 2.5)
          .attr("fill", isCur ? C.teal : past ? C.ink2 : C.strong).attr("opacity", i > cur && cur >= 0 ? 0.45 : 1);
      }
      g.append("text").attr("x", x0 + cw / 2).attr("y", 334).attr("text-anchor", "middle").attr("font-size", 12).attr("font-weight", isCur ? 700 : 500).attr("fill", C.ink).text(short[c.id] || c.id);
      g.append("text").attr("x", x0 + cw / 2).attr("y", 350).attr("text-anchor", "middle").attr("font-size", 11).attr("fill", C.ink2).text(`≈ ${c.n.toFixed(c.n < 2 ? 1 : 0)} alive`);
      if (c.pass_prob) g.append("text").attr("x", x0 + cw / 2).attr("y", 366).attr("text-anchor", "middle").attr("font-size", 10.5).attr("fill", C.muted).text(`${Math.round(c.pass_prob * 100)}% pass`);
      g.append("rect").attr("x", x0 + 2).attr("y", 40).attr("width", cw - 4).attr("height", 340).attr("rx", 6).attr("fill", "transparent")
        .on("mouseenter", (ev) => tip(ev, `<strong>${esc(c.name)}</strong><div class="tip-meta">${pill("sourced")} Paul et al. 2010</div>≈ ${c.n.toFixed(1)} of 24 projects reach this stage${c.pass_prob ? `<br>${Math.round(c.pass_prob * 100)}% of those pass it` : ""}`))
        .on("mousemove", moveTip).on("mouseleave", hideTip);
    });
    g.append("text").attr("x", 20).attr("y", H - 8).attr("font-size", 10.5).attr("fill", C.muted)
      .text("Pass rates from Paul et al. 2010; counts derived by multiplying them. Teal: current stage.");
  }

  /* ------------------------------------------------------------------ scene: first dose */
  function dosecalcScene(svg) {
    clearScene(svg, "dosecalc");
    const g = layer(svg, "dosecalc");
    g.selectAll("*").remove();
    const x = d3.scaleLog().domain([0.005, 100]).range([40, W - 40]);
    const pts = [
      { v: 50, k: "Rat NOAEL", s: "50 mg/kg", st: "hypothetical" },
      { v: 8.06, k: "Human-equivalent dose", s: "8.1 mg/kg", st: "derived" },
      { v: 0.806, k: "Max. recommended start dose", s: "0.81 mg/kg", st: "derived" },
      { v: 0.02, k: "MABEL-based start (high-risk molecule)", s: "illustrative", st: "hypothetical" },
    ];
    const y = 200;
    g.append("text").attr("x", 20).attr("y", 30).attr("font-size", 12.5).attr("font-weight", 600).attr("fill", C.ink).text("From animal safety data to the first human dose (log scale, mg/kg)");
    g.append("line").attr("x1", x.range()[0]).attr("x2", x.range()[1]).attr("y1", y).attr("y2", y).attr("stroke", C.strong);
    [0.01, 0.1, 1, 10, 100].forEach((v) => {
      g.append("line").attr("x1", x(v)).attr("x2", x(v)).attr("y1", y - 4).attr("y2", y + 4).attr("stroke", C.strong);
      g.append("text").attr("x", x(v)).attr("y", y + 20).attr("text-anchor", "middle").attr("font-size", 10.5).attr("fill", C.muted).text(v);
    });
    const arcs = [[0, 1, "÷ 6.2 body surface area"], [1, 2, "÷ 10 safety factor"]];
    arcs.forEach(([a, b, lab], i) => {
      const xa = x(pts[a].v), xb = x(pts[b].v), mid = (xa + xb) / 2;
      g.append("path").attr("d", `M${xa},${y - 12} Q${mid},${y - 80} ${xb},${y - 12}`).attr("fill", "none").attr("stroke", C.teal).attr("stroke-width", 2).attr("marker-end", "url(#tp-arrow)");
      g.append("text").attr("x", mid).attr("y", y - 66 + i * 14).attr("text-anchor", "middle").attr("font-size", 11.5).attr("fill", C.ink).text(lab);
    });
    const defs = svg.select("defs").empty() ? svg.insert("defs", ":first-child") : svg.select("defs");
    if (defs.select("#tp-arrow").empty()) {
      defs.append("marker").attr("id", "tp-arrow").attr("viewBox", "0 0 10 10").attr("refX", 8).attr("refY", 5).attr("markerWidth", 7).attr("markerHeight", 7).attr("orient", "auto-start-reverse")
        .append("path").attr("d", "M0,0 L10,5 L0,10 z").attr("fill", C.teal);
    }
    pts.forEach((p, i) => {
      const gg = g.append("g").attr("transform", `translate(${x(p.v)},${y})`);
      gg.append("circle").attr("r", 7).attr("fill", i === 3 ? C.surface : C.teal).attr("stroke", C.teal).attr("stroke-width", 2).attr("stroke-dasharray", i === 3 ? "3,2" : null);
      const ty = i % 2 === 0 ? 52 : 86;
      gg.append("line").attr("y1", 10).attr("y2", ty - 14).attr("stroke", C.border);
      gg.append("text").attr("y", ty).attr("text-anchor", "middle").attr("font-size", 11.5).attr("font-weight", 600).attr("fill", C.ink).text(p.k);
      gg.append("text").attr("y", ty + 15).attr("text-anchor", "middle").attr("font-size", 11).attr("fill", C.ink2).text(p.s);
      gg.append("circle").attr("r", 14).attr("fill", "transparent")
        .on("mouseenter", (ev) => tip(ev, `<strong>${esc(p.k)}</strong><div class="tip-meta">${pill(p.st)}</div>${esc(p.s)}`)).on("mousemove", moveTip).on("mouseleave", hideTip);
    });
    g.append("text").attr("x", 20).attr("y", H - 8).attr("font-size", 10.5).attr("fill", C.muted).text("Factors from FDA's 2005 starting-dose guidance. NOAEL and MABEL values are hypothetical.");
  }

  /* ------------------------------------------------------------------ scene: regulatory clocks */
  function regclockScene(svg, key) {
    clearScene(svg, "regclock");
    const g = layer(svg, "regclock");
    g.selectAll("*").remove();
    const spec = D.reg_clocks[key];
    const max = d3.max(spec.bars, (b) => b.days);
    const x = d3.scaleLinear().domain([0, max * 1.08]).range([0, W - 260]);
    g.append("text").attr("x", 20).attr("y", 30).attr("font-size", 12.5).attr("font-weight", 600).attr("fill", C.ink).text(spec.title);
    spec.bars.forEach((b, i) => {
      const y = 62 + i * 76;
      g.append("text").attr("x", 20).attr("y", y + 15).attr("font-size", 12).attr("font-weight", 600).attr("fill", C.ink).text(b.label);
      g.append("rect").attr("x", 210).attr("y", y).attr("height", 22).attr("width", 0).attr("rx", 4).attr("fill", C.teal)
        .transition().duration(DUR).attr("width", x(b.days));
      g.append("text").attr("x", 218 + x(b.days)).attr("y", y + 15).attr("font-size", 12).attr("fill", C.ink).text(`${b.days} days`);
      g.append("text").attr("x", 210).attr("y", y + 40).attr("font-size", 10.5).attr("fill", C.ink2).text(b.note.length > 78 ? b.note.slice(0, 76) + "…" : b.note);
      g.append("rect").attr("x", 14).attr("y", y - 6).attr("width", W - 28).attr("height", 54).attr("fill", "transparent")
        .on("mouseenter", (ev) => tip(ev, `<strong>${esc(b.label)}</strong><div class="tip-meta">${pill(b.status)}</div>${esc(b.note)}`)).on("mousemove", moveTip).on("mouseleave", hideTip);
    });
    g.append("text").attr("x", 20).attr("y", H - 8).attr("font-size", 10.5).attr("fill", C.muted).text("Legal or goal timelines, not typical totals. Working days converted at 5 per week.");
  }

  /* ------------------------------------------------------------------ scene: Phase 1 cohorts */
  function phase1Scene(svg, mode) {
    clearScene(svg, "phase1");
    const g = layer(svg, "phase1");
    g.selectAll("*").remove();
    const doses = ["1 mg", "3 mg", "10 mg", "30 mg", "100 mg"];
    const nC = mode === "sentinel" ? 1 : 5;
    g.append("text").attr("x", 20).attr("y", 30).attr("font-size", 12.5).attr("font-weight", 600).attr("fill", C.ink)
      .text(mode === "sentinel" ? "Cohort 1: two sentinels dosed first, six wait" : "Single ascending dose: each cohort only after the last was reviewed");
    const cw = mode === "sentinel" ? 300 : 118;
    for (let c = 0; c < nC; c++) {
      const x0 = mode === "sentinel" ? 180 : 20 + c * (cw + 8);
      const y0 = mode === "sentinel" ? 120 : 110;
      const cell = mode === "sentinel" ? 56 : 26, r = mode === "sentinel" ? 16 : 8.5;
      g.append("rect").attr("x", x0 - 8).attr("y", y0 - 34).attr("width", mode === "sentinel" ? cell * 4 + 16 : cw - 4).attr("height", cell * 2 + 58).attr("rx", 8).attr("fill", C.alt).attr("stroke", C.border);
      g.append("text").attr("x", x0).attr("y", y0 - 16).attr("font-size", 11.5).attr("font-weight", 600).attr("fill", C.ink).text(`Cohort ${c + 1} · ${doses[c]}`);
      const place = [1, 0, 0, 0, 1, 0, 0, 0]; // 1 = placebo
      for (let k = 0; k < 8; k++) {
        const cx = x0 + (k % 4) * cell + cell / 2 - (mode === "sentinel" ? 0 : 2), cy = y0 + Math.floor(k / 4) * cell + cell / 2;
        const sentinel = mode === "sentinel" && (k === 0 || k === 1);
        const waiting = mode === "sentinel" && !sentinel;
        const isPl = place[k] === 1;
        g.append("circle").attr("cx", cx).attr("cy", cy).attr("r", r)
          .attr("fill", isPl ? C.surface : C.blinded).attr("stroke", C.blinded).attr("stroke-width", 2)
          .attr("opacity", waiting ? 0.3 : 1)
          .on("mouseenter", (ev) => tip(ev, `<strong>${isPl ? "Placebo" : "AX-101"}</strong><div class="tip-meta">${pill("hypothetical")}</div>${sentinel ? "Sentinel: dosed first" : waiting ? "Waiting for the sentinel observation period" : "Dosed after safety review"}`))
          .on("mousemove", moveTip).on("mouseleave", hideTip);
        if (sentinel) g.append("circle").attr("cx", cx).attr("cy", cy).attr("r", r + 6).attr("fill", "none").attr("stroke", C.ochre).attr("stroke-width", 2);
      }
      if (mode !== "sentinel" && c < nC - 1) {
        g.append("text").attr("x", x0 + cw - 6).attr("y", y0 + cell * 2 + 40).attr("text-anchor", "middle").attr("font-size", 10).attr("fill", C.ink2).text("review ✓");
      }
    }
    if (mode === "sentinel") {
      g.append("text").attr("x", 180).attr("y", 300).attr("font-size", 12).attr("fill", C.ink).text("Observe the two sentinels (often 24–48 h), then dose the other six.");
    } else {
      g.append("text").attr("x", 20).attr("y", 230).attr("font-size", 12).attr("fill", C.ink).text("Then multiple ascending dose (MAD) cohorts repeat the pattern with daily dosing.");
      g.append("text").attr("x", 20).attr("y", 250).attr("font-size", 11.5).attr("fill", C.ink2).text("Each review looks at adverse events, vital signs, ECGs, labs and blood levels before the next dose level.");
    }
    // legend
    const lg = g.append("g").attr("transform", `translate(20,${H - 30})`);
    [[C.blinded, C.blinded, "AX-101"], [C.surface, C.blinded, "Placebo"]].forEach(([f, s, k], i) => {
      lg.append("circle").attr("cx", i * 110 + 6).attr("cy", 0).attr("r", 6).attr("fill", f).attr("stroke", s).attr("stroke-width", 2);
      lg.append("text").attr("x", i * 110 + 18).attr("y", 4).attr("font-size", 11).attr("fill", C.ink2).text(k);
    });
    if (mode === "sentinel") {
      lg.append("circle").attr("cx", 226).attr("cy", 0).attr("r", 7).attr("fill", "none").attr("stroke", C.ochre).attr("stroke-width", 2);
      lg.append("text").attr("x", 240).attr("y", 4).attr("font-size", 11).attr("fill", C.ink2).text("Sentinel");
    }
    lg.append("text").attr("x", 0).attr("y", 22).attr("font-size", 10.5).attr("fill", C.muted).text("Assignments shown for teaching; participants and staff are blinded. Doses hypothetical.");
  }

  /* ------------------------------------------------------------------ scene: protocol */
  const PROTOCOL = [
    ["objectives", "Objectives and hypothesis"], ["population", "Population: inclusion and exclusion criteria"], ["interventions", "Intervention and comparator"],
    ["endpoints", "Primary and secondary endpoints"], ["estimand", "Estimand: handling of stopping treatment, rescue medicine"], ["samplesize", "Sample size and power"],
    ["randomisation", "Randomisation, concealment and blinding"], ["risks", "Risks, safety monitoring, stopping rules"], ["consent", "Consent process, confidentiality, compensation"],
    ["registration", "Registry entry (time-stamped)"], ["paediatric", "Paediatric plan (EU PIP / US iPSP)"],
  ];
  function protocolScene(svg, focus) {
    clearScene(svg, "protocol");
    const g = layer(svg, "protocol");
    g.selectAll("*").remove();
    g.append("text").attr("x", 20).attr("y", 26).attr("font-size", 12.5).attr("font-weight", 600).attr("fill", C.ink).text("Protocol sections in play at this step (after the SPIRIT checklist)");
    PROTOCOL.forEach(([k, lab], i) => {
      const on = focus.includes(k), y = 40 + i * 31;
      g.append("rect").attr("x", 20).attr("y", y).attr("width", W - 40).attr("height", 25).attr("rx", 5).attr("fill", on ? C.tealSoft : C.alt).attr("stroke", on ? C.teal : C.border);
      if (on) g.append("rect").attr("x", 20).attr("y", y).attr("width", 5).attr("height", 25).attr("rx", 2).attr("fill", C.teal);
      g.append("text").attr("x", 36).attr("y", y + 17).attr("font-size", 12).attr("font-weight", on ? 700 : 400).attr("fill", on ? C.ink : C.muted).text(`${String(i + 1).padStart(2, "0")}  ${lab}`);
    });
  }

  /* ------------------------------------------------------------------ scene: power curve */
  function powerScene(svg) {
    clearScene(svg, "power");
    const g = layer(svg, "power");
    g.selectAll("*").remove();
    const za = 1.959964;
    const pw = (p1, p2, n) => normCdf(Math.abs(p1 - p2) * Math.sqrt(n) / Math.sqrt(p1 * (1 - p1) + p2 * (1 - p2)) - za);
    const m = { l: 56, r: 24, t: 44, b: 52 };
    const x = d3.scaleLinear().domain([0, 1200]).range([m.l, W - m.r]);
    const y = d3.scaleLinear().domain([0, 1]).range([H - m.b, m.t]);
    g.append("text").attr("x", 20).attr("y", 24).attr("font-size", 12.5).attr("font-weight", 600).attr("fill", C.ink).text("Power to detect the effect vs patients per arm (two-sided alpha 0.05)");
    y.ticks(5).forEach((v) => {
      g.append("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y(v)).attr("y2", y(v)).attr("stroke", C.border).attr("stroke-width", v === 0 ? 1 : 0.6);
      g.append("text").attr("x", m.l - 8).attr("y", y(v) + 4).attr("text-anchor", "end").attr("font-size", 10.5).attr("fill", C.muted).text(`${Math.round(v * 100)}%`);
    });
    x.ticks(6).forEach((v) => g.append("text").attr("x", x(v)).attr("y", H - m.b + 18).attr("text-anchor", "middle").attr("font-size", 10.5).attr("fill", C.muted).text(v));
    g.append("text").attr("x", (m.l + W - m.r) / 2).attr("y", H - 14).attr("text-anchor", "middle").attr("font-size", 11).attr("fill", C.ink2).text("Patients per arm");
    const series = [
      { k: "25% → 15% (AX-101 assumption)", p2: 0.15, c: C.teal, dash: null },
      { k: "25% → 20% (half the effect)", p2: 0.2, c: C.ochre, dash: "5,4" },
    ];
    const ns = d3.range(10, 1201, 10);
    series.forEach((s) => {
      g.append("path").datum(ns).attr("fill", "none").attr("stroke", s.c).attr("stroke-width", 2).attr("stroke-dasharray", s.dash)
        .attr("d", d3.line().x((n) => x(n)).y((n) => y(pw(0.25, s.p2, n))));
    });
    g.append("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y(0.8)).attr("y2", y(0.8)).attr("stroke", C.ink2).attr("stroke-dasharray", "2,3");
    [[247, "247 per arm"], [1091, "≈ 1,090"]].forEach(([n, lab]) => {
      g.append("circle").attr("cx", x(n)).attr("cy", y(0.8)).attr("r", 5).attr("fill", C.surface).attr("stroke", C.ink).attr("stroke-width", 2);
      g.append("text").attr("x", x(n) + 8).attr("y", y(0.8) + 18).attr("font-size", 11).attr("fill", C.ink).text(lab);
    });
    // legend
    series.forEach((s, i) => {
      const lx = m.l + 10 + i * 250;
      g.append("line").attr("x1", lx).attr("x2", lx + 22).attr("y1", m.t - 4).attr("y2", m.t - 4).attr("stroke", s.c).attr("stroke-width", 2).attr("stroke-dasharray", s.dash);
      g.append("text").attr("x", lx + 28).attr("y", m.t).attr("font-size", 11).attr("fill", C.ink2).text(s.k);
    });
    // crosshair
    const ch = g.append("line").attr("y1", m.t).attr("y2", H - m.b).attr("stroke", C.ink2).attr("opacity", 0);
    g.append("rect").attr("x", m.l).attr("y", m.t).attr("width", W - m.l - m.r).attr("height", H - m.t - m.b).attr("fill", "transparent")
      .on("mousemove", function (ev) {
        const [px] = d3.pointer(ev, this);
        const n = Math.max(10, Math.round(x.invert(px) / 10) * 10);
        ch.attr("x1", x(n)).attr("x2", x(n)).attr("opacity", 0.5);
        tip(ev, `<strong>${n} per arm</strong><div class="tip-meta">${pill("derived")} normal approximation</div>25% → 15%: ${(pw(0.25, 0.15, n) * 100).toFixed(0)}% power<br>25% → 20%: ${(pw(0.25, 0.2, n) * 100).toFixed(0)}% power`);
      })
      .on("mouseleave", () => { ch.attr("opacity", 0); hideTip(); });
  }

  /* ------------------------------------------------------------------ scene: CTD dossier */
  function dossierScene(svg, focus) {
    clearScene(svg, "dossier");
    const g = layer(svg, "dossier");
    g.selectAll("*").remove();
    g.append("text").attr("x", 20).attr("y", 26).attr("font-size", 12.5).attr("font-weight", 600).attr("fill", C.ink).text("ICH Common Technical Document (CTD)");
    const cx = W / 2, top = 120, base = 350, halfBase = 250;
    const on = (k) => focus.includes(k);
    const fill = (k) => (on(k) ? C.tealSoft : C.alt), stroke = (k) => (on(k) ? C.teal : C.border), ink = (k) => (on(k) ? C.ink : C.muted);
    // Module 1 above the triangle
    g.append("rect").attr("x", cx - 150).attr("y", 46).attr("width", 300).attr("height", 52).attr("rx", 6).attr("fill", fill("m1")).attr("stroke", stroke("m1"));
    g.append("text").attr("x", cx).attr("y", 68).attr("text-anchor", "middle").attr("font-size", 12.5).attr("font-weight", 700).attr("fill", ink("m1")).text("Module 1 · Regional administrative");
    g.append("text").attr("x", cx).attr("y", 86).attr("text-anchor", "middle").attr("font-size", 11).attr("fill", ink("m1")).text("Forms, proposed label and leaflet (not harmonised)");
    const midY = 215;
    const xAt = (y) => halfBase * ((y - top) / (base - top));
    g.append("path").attr("d", `M${cx},${top} L${cx + xAt(midY)},${midY} L${cx - xAt(midY)},${midY} Z`).attr("fill", fill("m2")).attr("stroke", stroke("m2"));
    g.append("text").attr("x", cx).attr("y", midY - 22).attr("text-anchor", "middle").attr("font-size", 12.5).attr("font-weight", 700).attr("fill", ink("m2")).text("Module 2 · Summaries");
    const xl = cx - xAt(midY), xr = cx + xAt(midY);
    const parts = [["m3", "Module 3", "Quality (CMC)"], ["m4", "Module 4", "Non-clinical reports"], ["m5", "Module 5", "Clinical study reports"]];
    const bl = cx - halfBase, bw = (2 * halfBase) / 3, tw = (xr - xl) / 3;
    parts.forEach(([k, a, b], i) => {
      const p = `M${xl + i * tw},${midY + 4} L${xl + (i + 1) * tw},${midY + 4} L${bl + (i + 1) * bw},${base} L${bl + i * bw},${base} Z`;
      g.append("path").attr("d", p).attr("fill", fill(k)).attr("stroke", stroke(k));
      const mx = (xl + (i + 0.5) * tw + bl + (i + 0.5) * bw) / 2;
      g.append("text").attr("x", mx).attr("y", 285).attr("text-anchor", "middle").attr("font-size", 12.5).attr("font-weight", 700).attr("fill", ink(k)).text(a);
      g.append("text").attr("x", mx).attr("y", 302).attr("text-anchor", "middle").attr("font-size", 11).attr("fill", ink(k)).text(b);
    });
    g.append("text").attr("x", 20).attr("y", H - 8).attr("font-size", 10.5).attr("fill", C.muted).text("Highlighted modules are the ones this step produces or uses. Structure from ICH M4.");
  }

  /* ------------------------------------------------------------------ scene: decision */
  function decisionScene(svg, variant) {
    clearScene(svg, "decision");
    const g = layer(svg, "decision");
    g.selectAll("*").remove();
    const cols = [
      { k: "United States", a: "Advisory committee", a2: "public vote, not binding", b: "FDA decides", c: "Prescribing Information, REMS, confirmatory trials (accelerated approval)" },
      { k: "European Union", a: "CHMP opinion", a2: "rapporteurs, EPAR published", b: "European Commission decides", c: "SmPC, risk management plan, conditional authorisation obligations" },
      { k: "India", a: "Subject Expert Committee", a2: "recommendation to CDSCO", b: "DCGI decides", c: "Prescribing information, possible Phase 4 study in Indian patients" },
    ];
    const cw = (W - 60) / 3;
    g.append("text").attr("x", 20).attr("y", 26).attr("font-size", 12.5).attr("font-weight", 600).attr("fill", C.ink)
      .text(variant === "label" ? "What an approval comes with" : "Who advises and who decides");
    cols.forEach((c, i) => {
      const x0 = 20 + i * (cw + 10);
      g.append("text").attr("x", x0 + cw / 2).attr("y", 56).attr("text-anchor", "middle").attr("font-size", 12.5).attr("font-weight", 700).attr("fill", C.ink).text(c.k);
      const box = (y, h, t1, t2, on) => {
        g.append("rect").attr("x", x0).attr("y", y).attr("width", cw).attr("height", h).attr("rx", 7).attr("fill", on ? C.tealSoft : C.alt).attr("stroke", on ? C.teal : C.border);
        wrapText(g, t1, x0 + cw / 2, y + 22, cw - 16, 12, 700, on ? C.ink : C.muted);
        if (t2) wrapText(g, t2, x0 + cw / 2, y + 42, cw - 16, 11, 400, on ? C.ink2 : C.muted);
      };
      const lab = variant === "label";
      box(72, 70, c.a, c.a2, !lab);
      g.append("path").attr("d", `M${x0 + cw / 2},146 L${x0 + cw / 2},170`).attr("stroke", C.ink2).attr("stroke-width", 1.5).attr("marker-end", "url(#tp-arrow2)");
      box(174, 56, c.b, null, true);
      g.append("path").attr("d", `M${x0 + cw / 2},234 L${x0 + cw / 2},258`).attr("stroke", C.ink2).attr("stroke-width", 1.5).attr("marker-end", "url(#tp-arrow2)");
      box(262, 96, "Label and conditions", c.c, lab);
    });
    const defs = svg.select("defs").empty() ? svg.insert("defs", ":first-child") : svg.select("defs");
    if (defs.select("#tp-arrow2").empty()) {
      defs.append("marker").attr("id", "tp-arrow2").attr("viewBox", "0 0 10 10").attr("refX", 8).attr("refY", 5).attr("markerWidth", 6).attr("markerHeight", 6).attr("orient", "auto")
        .append("path").attr("d", "M0,0 L10,5 L0,10 z").attr("fill", C.ink2);
    }
  }
  function wrapText(g, text, cx, y, width, size, weight, fill) {
    const t = g.append("text").attr("x", cx).attr("y", y).attr("text-anchor", "middle").attr("font-size", size).attr("font-weight", weight).attr("fill", fill);
    const words = text.split(" ");
    let line = [], ts = t.append("tspan").attr("x", cx), lines = 0;
    words.forEach((w) => {
      line.push(w); ts.text(line.join(" "));
      if (ts.node().getComputedTextLength() > width && line.length > 1) {
        line.pop(); ts.text(line.join(" ")); line = [w]; lines++;
        ts = t.append("tspan").attr("x", cx).attr("dy", size * 1.3).text(w);
      }
    });
    return lines;
  }

  /* ------------------------------------------------------------------ scene: HTA plane */
  function htaScene(svg) {
    clearScene(svg, "hta");
    const g = layer(svg, "hta");
    g.selectAll("*").remove();
    const m = { l: 70, r: 30, t: 44, b: 50 };
    const x = d3.scaleLinear().domain([-0.2, 1]).range([m.l, W - m.r]);
    const y = d3.scaleLinear().domain([-5000, 40000]).range([H - m.b, m.t]);
    g.append("text").attr("x", 20).attr("y", 24).attr("font-size", 12.5).attr("font-weight", 600).attr("fill", C.ink).text("Cost-effectiveness plane: AX-101 vs current care, per patient");
    g.append("line").attr("x1", x(0)).attr("x2", x(0)).attr("y1", m.t).attr("y2", H - m.b).attr("stroke", C.strong);
    g.append("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y(0)).attr("y2", y(0)).attr("stroke", C.strong);
    [0, 10000, 20000, 30000, 40000].forEach((v) => g.append("text").attr("x", m.l - 8).attr("y", y(v) + 4).attr("text-anchor", "end").attr("font-size", 10.5).attr("fill", C.muted).text(`£${v / 1000}k`));
    [0, 0.25, 0.5, 0.75, 1].forEach((v) => g.append("text").attr("x", x(v)).attr("y", y(0) + 16).attr("text-anchor", "middle").attr("font-size", 10.5).attr("fill", C.muted).text(v));
    g.append("text").attr("x", (m.l + W - m.r) / 2).attr("y", H - 14).attr("text-anchor", "middle").attr("font-size", 11).attr("fill", C.ink2).text("Extra quality-adjusted life years (QALYs) gained");
    g.append("text").attr("transform", `translate(18,${(m.t + H - m.b) / 2}) rotate(-90)`).attr("text-anchor", "middle").attr("font-size", 11).attr("fill", C.ink2).text("Extra cost (£)");
    [[20000, "£20k / QALY"], [30000, "£30k / QALY"]].forEach(([k, lab]) => {
      const qEnd = Math.min(1, 40000 / k);
      g.append("line").attr("x1", x(0)).attr("y1", y(0)).attr("x2", x(qEnd)).attr("y2", y(k * qEnd)).attr("stroke", C.ink2).attr("stroke-dasharray", "4,3");
      g.append("text").attr("x", x(qEnd) - 4).attr("y", y(k * qEnd) - 6).attr("text-anchor", "end").attr("font-size", 10.5).attr("fill", C.ink2).text(lab);
    });
    g.append("text").attr("x", x(0.98)).attr("y", y(2500)).attr("text-anchor", "end").attr("font-size", 10.5).attr("fill", C.muted).text("below the lines: usually recommended");
    const pts = [{ q: 0.4, c: 10000, k: "AX-101 at list price", st: "hypothetical" }, { q: 0.4, c: 20000, k: "If the price doubled", st: "hypothetical", hollow: true }];
    pts.forEach((p) => {
      g.append("circle").attr("cx", x(p.q)).attr("cy", y(p.c)).attr("r", 7).attr("fill", p.hollow ? C.surface : C.teal).attr("stroke", C.teal).attr("stroke-width", 2)
        .on("mouseenter", (ev) => tip(ev, `<strong>${esc(p.k)}</strong><div class="tip-meta">${pill(p.st)}</div>+${p.q} QALY, +£${fmtInt(p.c)}<br>ICER £${fmtInt(p.c / p.q)} per QALY`)).on("mousemove", moveTip).on("mouseleave", hideTip);
      g.append("text").attr("x", x(p.q) + (p.hollow ? -12 : 12)).attr("y", y(p.c) + 4).attr("text-anchor", p.hollow ? "end" : "start").attr("font-size", 11.5).attr("fill", C.ink).attr("paint-order", "stroke").attr("stroke", C.surface).attr("stroke-width", 5).attr("stroke-linejoin", "round").text(`${p.k}: £${fmtInt(p.c / p.q)} / QALY`);
    });
  }

  /* ------------------------------------------------------------------ scene: post-market */
  function postmarketScene(svg) {
    clearScene(svg, "postmarket");
    const g = layer(svg, "postmarket");
    g.selectAll("*").remove();
    const need = (rate) => Math.log(0.05) / Math.log(1 - rate);
    const bars = [
      { k: "Treated with AX-101 in the pivotal trial", v: D.sim.per_arm, st: "hypothetical", note: "Arm A of the simulated trial", c: C.ink2 },
      { k: "Needed to see a 1-in-1,000 reaction", v: need(1e-3), st: "derived", note: "95% chance of at least one case", c: C.teal },
      { k: "Needed to see a 1-in-10,000 reaction", v: need(1e-4), st: "derived", note: "95% chance of at least one case", c: C.teal },
      { k: "Needed to see a 1-in-100,000 reaction", v: need(1e-5), st: "derived", note: "95% chance of at least one case", c: C.teal },
    ];
    const x = d3.scaleLog().domain([100, 1e6]).range([0, W - 300]);
    g.append("text").attr("x", 20).attr("y", 26).attr("font-size", 12.5).attr("font-weight", 600).attr("fill", C.ink).text("Why trials cannot find rare harms (people exposed, log scale)");
    bars.forEach((b, i) => {
      const yy = 60 + i * 64;
      g.append("text").attr("x", 20).attr("y", yy + 14).attr("font-size", 11.5).attr("fill", C.ink).text(b.k);
      g.append("rect").attr("x", 20).attr("y", yy + 22).attr("height", 18).attr("rx", 4).attr("fill", b.c).attr("width", 0).transition().duration(DUR).attr("width", x(b.v));
      g.append("text").attr("x", 28 + x(b.v)).attr("y", yy + 36).attr("font-size", 12).attr("fill", C.ink).text(fmtInt(b.v));
      g.append("rect").attr("x", 14).attr("y", yy).attr("width", W - 28).attr("height", 48).attr("fill", "transparent")
        .on("mouseenter", (ev) => tip(ev, `<strong>${esc(b.k)}</strong><div class="tip-meta">${pill(b.st)}</div>${fmtInt(b.v)} people · ${esc(b.note)}`)).on("mousemove", moveTip).on("mouseleave", hideTip);
    });
    [100, 1000, 10000, 100000, 1e6].forEach((v) => g.append("text").attr("x", 20 + x(v)).attr("y", 330).attr("text-anchor", "middle").attr("font-size", 10.5).attr("fill", C.muted).text(fmtInt(v)));
    g.append("text").attr("x", 20).attr("y", 362).attr("font-size", 11.5).attr("fill", C.ink2).text(`Zero cases in ${D.sim.per_arm} treated patients still allows a true rate up to about 1 in ${Math.round(D.sim.per_arm / 3)} (rule of three).`);
    g.append("text").attr("x", 20).attr("y", H - 8).attr("font-size", 10.5).attr("fill", C.muted).text("n = ln(0.05) ÷ ln(1 − rate). Only post-marketing data reach these numbers.");
  }

  /* ------------------------------------------------------------------ rendering */
  /* ================================================================== generic scenes (data-driven) */
  function title(g, t) { g.append("text").attr("x", 20).attr("y", 26).attr("font-size", 12.5).attr("font-weight", 600).attr("fill", C.ink).text(t); }
  function footer(g, t) { if (t) g.append("text").attr("x", 20).attr("y", H - 8).attr("font-size", 10.5).attr("fill", C.muted).text(t); }
  function hit(g, x, y, w, h, html) {
    g.append("rect").attr("x", x).attr("y", y).attr("width", w).attr("height", h).attr("fill", "transparent")
      .on("mouseenter", (ev) => tip(ev, html)).on("mousemove", moveTip).on("mouseleave", hideTip);
  }

  // Highlighted checklist: step.list = {title, items: [[key, label]]}, step.focus = [keys]
  function listScene(svg, spec, focus) {
    clearScene(svg, "list");
    const g = layer(svg, "list"); g.selectAll("*").remove();
    title(g, spec.title);
    const n = spec.items.length, rowH = Math.min(36, (H - 60) / n), boxH = Math.min(28, rowH - 6);
    spec.items.forEach(([k, lab], i) => {
      const on = focus.includes(k), y = 42 + i * rowH;
      g.append("rect").attr("x", 20).attr("y", y).attr("width", W - 40).attr("height", boxH).attr("rx", 5).attr("fill", on ? C.tealSoft : C.alt).attr("stroke", on ? C.teal : C.border);
      if (on) g.append("rect").attr("x", 20).attr("y", y).attr("width", 5).attr("height", boxH).attr("rx", 2).attr("fill", C.teal);
      g.append("text").attr("x", 36).attr("y", y + boxH / 2 + 4).attr("font-size", 12).attr("font-weight", on ? 700 : 400).attr("fill", on ? C.ink : C.muted).text(lab);
    });
  }

  // Columns of boxes: step.lanes = {title, cols: [{k, boxes: [{t, s, on}]}]}
  function lanesScene(svg, spec) {
    clearScene(svg, "lanes");
    const g = layer(svg, "lanes"); g.selectAll("*").remove();
    title(g, spec.title);
    const nc = spec.cols.length, gap = 12, cw = (W - 40 - gap * (nc - 1)) / nc;
    const maxB = d3.max(spec.cols, (c) => c.boxes.length), top = 66, arrow = 18;
    const bh = Math.min(84, (H - top - 16 - arrow * (maxB - 1)) / maxB);
    ensureArrow(svg);
    spec.cols.forEach((c, i) => {
      const x0 = 20 + i * (cw + gap);
      g.append("text").attr("x", x0 + cw / 2).attr("y", 52).attr("text-anchor", "middle").attr("font-size", 12.5).attr("font-weight", 700).attr("fill", C.ink).text(c.k);
      c.boxes.forEach((b, j) => {
        const y = top + j * (bh + arrow);
        g.append("rect").attr("x", x0).attr("y", y).attr("width", cw).attr("height", bh).attr("rx", 7).attr("fill", b.on ? C.tealSoft : C.alt).attr("stroke", b.on ? C.teal : C.border);
        const lines = wrapText(g, b.t, x0 + cw / 2, y + 20, cw - 16, 12, 700, b.on ? C.ink : C.ink2);
        if (b.s) wrapText(g, b.s, x0 + cw / 2, y + 38 + lines * 15.6, cw - 16, 11, 400, b.on ? C.ink2 : C.muted);
        if (j < c.boxes.length - 1) g.append("path").attr("d", `M${x0 + cw / 2},${y + bh + 2} L${x0 + cw / 2},${y + bh + arrow - 4}`).attr("stroke", C.ink2).attr("stroke-width", 1.5).attr("marker-end", "url(#tp-arrow2)");
      });
    });
  }
  function ensureArrow(svg) {
    const defs = svg.select("defs").empty() ? svg.insert("defs", ":first-child") : svg.select("defs");
    if (defs.select("#tp-arrow2").empty()) {
      defs.append("marker").attr("id", "tp-arrow2").attr("viewBox", "0 0 10 10").attr("refX", 8).attr("refY", 5).attr("markerWidth", 6).attr("markerHeight", 6).attr("orient", "auto")
        .append("path").attr("d", "M0,0 L10,5 L0,10 z").attr("fill", C.ink2);
    }
  }

  // Horizontal bars: step.bars = {title, unit, items: [{label, value, status, note}], max, fmt, footer}
  function barsScene(svg, spec) {
    clearScene(svg, "bars");
    const g = layer(svg, "bars"); g.selectAll("*").remove();
    title(g, spec.title);
    const fmtV = (v) => (spec.fmt === "inr" ? "₹" + v.toLocaleString("en-IN") : String(spec.unit || "").startsWith("%") || spec.unit === "%" ? `${v}%` : v.toLocaleString("en-US"));
    const max = spec.max || d3.max(spec.items, (b) => b.value) * 1.1;
    const x = d3.scaleLinear().domain([0, max]).range([0, W - 160]);
    const rowH = Math.min(76, (H - 70) / spec.items.length);
    spec.items.forEach((b, i) => {
      const y = 50 + i * rowH;
      g.append("text").attr("x", 20).attr("y", y + 12).attr("font-size", 12).attr("font-weight", 600).attr("fill", C.ink).text(b.label);
      g.append("rect").attr("x", 20).attr("y", y + 20).attr("height", 20).attr("rx", 4).attr("fill", C.teal).attr("width", 0).transition().duration(DUR).attr("width", Math.max(2, x(b.value)));
      g.append("text").attr("x", 28 + x(b.value)).attr("y", y + 35).attr("font-size", 12).attr("fill", C.ink).text(fmtV(b.value));
      hit(g, 14, y, W - 28, rowH - 4, `<strong>${esc(b.label)}</strong><div class="tip-meta">${pill(b.status)}</div>${esc(fmtV(b.value))}${b.note ? `<br>${esc(b.note)}` : ""}`);
    });
    footer(g, spec.footer);
  }

  // Spans on a time axis: step.timeline = {title, start, end, spans: [{label, from, to, status, note}], footer}
  function timelineScene(svg, spec) {
    clearScene(svg, "timeline");
    const g = layer(svg, "timeline"); g.selectAll("*").remove();
    title(g, spec.title);
    const x = d3.scaleLinear().domain([spec.start, spec.end]).range([24, W - 24]);
    const rowH = Math.min(60, (H - 120) / spec.spans.length), axisY = 52 + spec.spans.length * rowH + 6;
    spec.spans.forEach((s, i) => {
      const y = 48 + i * rowH, hyp = s.status === "hypothetical";
      const x1 = x(s.from), x2 = x(s.to);
      const lx = Math.min(x1, W - 24 - 6.2 * s.label.length);
      g.append("text").attr("x", Math.max(24, lx)).attr("y", y + 12).attr("font-size", 12).attr("font-weight", 600).attr("fill", C.ink).text(s.label);
      g.append("rect").attr("x", x1).attr("y", y + 20).attr("height", 16).attr("rx", 4).attr("width", Math.max(3, x2 - x1))
        .attr("fill", hyp ? C.surface : C.teal).attr("stroke", C.teal).attr("stroke-width", hyp ? 2 : 0).attr("stroke-dasharray", hyp ? "4,3" : null);
      hit(g, 14, y, W - 28, rowH - 4, `<strong>${esc(s.label)}</strong><div class="tip-meta">${pill(s.status)} ${s.from} to ${s.to}</div>${esc(s.note || "")}`);
    });
    g.append("line").attr("x1", 24).attr("x2", W - 24).attr("y1", axisY).attr("y2", axisY).attr("stroke", C.strong);
    x.ticks(Math.min(12, spec.end - spec.start)).forEach((t) => {
      g.append("line").attr("x1", x(t)).attr("x2", x(t)).attr("y1", axisY).attr("y2", axisY + 4).attr("stroke", C.strong);
      g.append("text").attr("x", x(t)).attr("y", axisY + 17).attr("text-anchor", "middle").attr("font-size", 10.5).attr("fill", C.muted).text(t);
    });
    const lg = g.append("g").attr("transform", `translate(24,${Math.min(axisY + 34, H - 40)})`);
    lg.append("rect").attr("width", 18).attr("height", 10).attr("rx", 3).attr("fill", C.teal);
    lg.append("text").attr("x", 24).attr("y", 9).attr("font-size", 11).attr("fill", C.ink2).text("Rule or recorded event");
    if (spec.spans.some((s) => s.status === "hypothetical")) {
      lg.append("rect").attr("x", 180).attr("width", 18).attr("height", 10).attr("rx", 3).attr("fill", C.surface).attr("stroke", C.teal).attr("stroke-width", 1.5).attr("stroke-dasharray", "3,2");
      lg.append("text").attr("x", 204).attr("y", 9).attr("font-size", 11).attr("fill", C.ink2).text("Example (hypothetical)");
    }
    footer(g, spec.footer);
  }

  /* ================================================================== bioequivalence scenes */
  function pkScene(svg) {
    clearScene(svg, "pk");
    const g = layer(svg, "pk"); g.selectAll("*").remove();
    title(g, "Plasma concentration after one 50 mg dose (hypothetical, mean of 36 volunteers)");
    const conc = (t, F, ka, ke) => (F * 100 * ka) / (ka - ke) * (Math.exp(-ke * t) - Math.exp(-ka * t));
    const prods = [
      { k: "Reference", F: 1.0, ka: 1.3, ke: 0.14, c: C.placebo, dash: "5,4" },
      { k: "Test (generic)", F: 0.97, ka: 1.1, ke: 0.14, c: C.drug, dash: null },
    ];
    const ts = d3.range(0, 48.01, 0.25);
    const m = { l: 56, r: 24, t: 50, b: 50 };
    const x = d3.scaleLinear().domain([0, 48]).range([m.l, W - m.r]);
    const ymax = d3.max(prods, (p) => d3.max(ts, (t) => conc(t, p.F, p.ka, p.ke))) * 1.12;
    const y = d3.scaleLinear().domain([0, ymax]).range([H - m.b, m.t]);
    const ref = prods[0];
    g.append("path").datum(ts).attr("fill", C.placebo).attr("fill-opacity", 0.1)
      .attr("d", d3.area().x((t) => x(t)).y0(y(0)).y1((t) => y(conc(t, ref.F, ref.ka, ref.ke))));
    y.ticks(5).forEach((v) => {
      g.append("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y(v)).attr("y2", y(v)).attr("stroke", C.border).attr("stroke-width", v === 0 ? 1 : 0.6);
      g.append("text").attr("x", m.l - 8).attr("y", y(v) + 4).attr("text-anchor", "end").attr("font-size", 10.5).attr("fill", C.muted).text(Math.round(v));
    });
    [0, 6, 12, 24, 36, 48].forEach((v) => g.append("text").attr("x", x(v)).attr("y", H - m.b + 17).attr("text-anchor", "middle").attr("font-size", 10.5).attr("fill", C.muted).text(v));
    g.append("text").attr("x", (m.l + W - m.r) / 2).attr("y", H - 14).attr("text-anchor", "middle").attr("font-size", 11).attr("fill", C.ink2).text("Hours after the dose");
    g.append("text").attr("transform", `translate(16,${(m.t + H - m.b) / 2}) rotate(-90)`).attr("text-anchor", "middle").attr("font-size", 11).attr("fill", C.ink2).text("Concentration (ng/mL)");
    prods.forEach((p) => g.append("path").datum(ts).attr("fill", "none").attr("stroke", p.c).attr("stroke-width", 2).attr("stroke-dasharray", p.dash)
      .attr("d", d3.line().x((t) => x(t)).y((t) => y(conc(t, p.F, p.ka, p.ke)))));
    [0.5, 1, 1.5, 2, 3, 4, 6, 8, 12, 16, 24, 36, 48].forEach((t) => g.append("circle").attr("cx", x(t)).attr("cy", y(conc(t, ref.F, ref.ka, ref.ke))).attr("r", 3).attr("fill", C.surface).attr("stroke", C.placebo).attr("stroke-width", 1.5));
    // Cmax / Tmax annotation for the reference
    const tmax = ts.reduce((b, t) => (conc(t, ref.F, ref.ka, ref.ke) > conc(b, ref.F, ref.ka, ref.ke) ? t : b), 0);
    const cmax = conc(tmax, ref.F, ref.ka, ref.ke);
    g.append("line").attr("x1", x(tmax)).attr("x2", x(tmax)).attr("y1", y(cmax)).attr("y2", y(0)).attr("stroke", C.ink2).attr("stroke-dasharray", "2,3");
    g.append("text").attr("x", x(tmax) + 8).attr("y", y(cmax) - 6).attr("font-size", 11.5).attr("font-weight", 600).attr("fill", C.ink).text("Cmax (peak)");
    g.append("text").attr("x", x(tmax) + 4).attr("y", y(0) - 6).attr("font-size", 11).attr("fill", C.ink2).text("Tmax");
    g.append("text").attr("x", x(16)).attr("y", y(cmax * 0.18)).attr("font-size", 11.5).attr("fill", C.ink).text("AUC = shaded area (total exposure)");
    // legend (two series, direct-labelled too)
    prods.forEach((p, i) => {
      const lx = m.l + 250 + i * 150;
      g.append("line").attr("x1", lx).attr("x2", lx + 22).attr("y1", 42).attr("y2", 42).attr("stroke", p.c).attr("stroke-width", 2).attr("stroke-dasharray", p.dash);
      g.append("text").attr("x", lx + 28).attr("y", 46).attr("font-size", 11).attr("fill", C.ink2).text(p.k);
    });
    const ch = g.append("line").attr("y1", m.t).attr("y2", H - m.b).attr("stroke", C.ink2).attr("opacity", 0);
    g.append("rect").attr("x", m.l).attr("y", m.t).attr("width", W - m.l - m.r).attr("height", H - m.t - m.b).attr("fill", "transparent")
      .on("mousemove", function (ev) {
        const [px] = d3.pointer(ev, this);
        const t = Math.max(0, Math.min(48, Math.round(x.invert(px) * 4) / 4));
        ch.attr("x1", x(t)).attr("x2", x(t)).attr("opacity", 0.5);
        tip(ev, `<strong>${t} h after the dose</strong><div class="tip-meta">${pill("hypothetical")} one-compartment model</div>${prods.map((p) => `${p.k}: ${conc(t, p.F, p.ka, p.ke).toFixed(1)} ng/mL`).join("<br>")}`);
      })
      .on("mouseleave", () => { ch.attr("opacity", 0); hideTip(); });
  }

  function beciScene(svg, mode) {
    clearScene(svg, "beci");
    const g = layer(svg, "beci"); g.selectAll("*").remove();
    const special = mode === "nti";
    title(g, special ? "Same four studies against tighter (NTI) and widened (highly variable) limits" : "90% confidence intervals of the test/reference ratio (four hypothetical generics)");
    const x = d3.scaleLog().domain([0.64, 1.56]).range([110, W - 30]);
    const top = 64, bottom = H - 70;
    const band = (lo, hi, fill, label, dy, dash) => {
      g.append("rect").attr("x", x(lo)).attr("y", top).attr("width", x(hi) - x(lo)).attr("height", bottom - top).attr("fill", fill).attr("stroke", dash ? C.ink2 : "none").attr("stroke-dasharray", dash || null);
      g.append("text").attr("x", (x(lo) + x(hi)) / 2).attr("y", top - 8 - dy).attr("text-anchor", "middle").attr("font-size", 10.5).attr("fill", C.ink2).text(label);
    };
    if (special) band(0.6984, 1.4319, "none", "widened Cmax limits for highly variable drugs (EMA): 69.84–143.19%", 16, "4,3");
    band(0.8, 1.25, C.tealSoft, special ? "standard: 80–125%" : "acceptance range: 80.00–125.00%", 0);
    if (special) band(0.9, 1.1111, "#B9D8D6", "", 0);
    if (special) g.append("text").attr("x", x(1)).attr("y", bottom + 34).attr("text-anchor", "middle").attr("font-size", 10.5).attr("fill", C.ink2).text("darker band: narrow therapeutic index AUC limits (EMA) 90.00–111.11%");
    g.append("line").attr("x1", x(1)).attr("x2", x(1)).attr("y1", top).attr("y2", bottom).attr("stroke", C.ink2).attr("stroke-width", 1);
    [0.7, 0.8, 0.9, 1, 1.1, 1.25, 1.4].forEach((v) => g.append("text").attr("x", x(v)).attr("y", bottom + 16).attr("text-anchor", "middle").attr("font-size", 10.5).attr("fill", C.muted).text(`${Math.round(v * 100)}%`));
    const prods = [
      { k: "Generic A", pe: 0.99, lo: 0.94, hi: 1.05 }, { k: "Generic B", pe: 0.97, lo: 0.78, hi: 1.18 },
      { k: "Generic C", pe: 1.12, lo: 1.04, hi: 1.21 }, { k: "Generic D", pe: 0.88, lo: 0.79, hi: 0.98 },
    ];
    const rowH = (bottom - top) / prods.length;
    prods.forEach((p, i) => {
      const cy = top + rowH * (i + 0.5);
      const ok = p.lo >= 0.8 && p.hi <= 1.25, okN = p.lo >= 0.9 && p.hi <= 1.1111;
      g.append("text").attr("x", 20).attr("y", cy - 2).attr("font-size", 12).attr("font-weight", 600).attr("fill", C.ink).text(p.k);
      g.append("text").attr("x", 20).attr("y", cy + 13).attr("font-size", 11).attr("fill", C.ink2).text(special ? `${ok ? "✓" : "✗"} standard · ${okN ? "✓" : "✗"} NTI` : ok ? "✓ passes" : "✗ fails");
      g.append("line").attr("x1", x(p.lo)).attr("x2", x(p.hi)).attr("y1", cy).attr("y2", cy).attr("stroke", C.ink).attr("stroke-width", 2);
      [p.lo, p.hi].forEach((v) => g.append("line").attr("x1", x(v)).attr("x2", x(v)).attr("y1", cy - 6).attr("y2", cy + 6).attr("stroke", C.ink).attr("stroke-width", 2));
      g.append("path").attr("transform", `translate(${x(p.pe)},${cy})`).attr("d", "M0,-6 L6,0 L0,6 L-6,0 Z").attr("fill", C.drug).attr("stroke", C.surface).attr("stroke-width", 1.5);
      hit(g, 14, cy - rowH / 2, W - 28, rowH, `<strong>${p.k}</strong><div class="tip-meta">${pill("hypothetical")}</div>Point estimate ${(p.pe * 100).toFixed(0)}%, 90% CI ${(p.lo * 100).toFixed(0)}–${(p.hi * 100).toFixed(0)}%<br>${ok ? "Whole interval inside 80–125%: bioequivalent" : "Interval crosses a limit: not shown bioequivalent"}${special ? `<br>NTI limits (90–111.11%): ${okN ? "pass" : "fail"}` : ""}`);
    });
    footer(g, "Diamond: point estimate. Line: 90% CI. Log scale: 80% and 125% are equally far from 100%.");
  }

  /* ================================================================== India ceiling-price scene */
  function ceilingScene(svg, stage) {
    clearScene(svg, "ceiling");
    const g = layer(svg, "ceiling"); g.selectAll("*").remove();
    const S = D.ceiling;
    const brands = S.brands.slice().sort((a, b) => b.share - a.share);
    const inc = brands.filter((b) => b.share >= S.threshold_share);
    const avg = d3.mean(inc, (b) => b.ptr), ceil = avg * (1 + S.retailer_margin);
    title(g, `${S.formulation}: price to retailer, ${S.unit}`);
    const m = { l: 120, r: 30, t: 48, b: 56 };
    const x = d3.scaleLinear().domain([0, 45]).range([m.l, W - m.r]);
    const rowH = (H - m.t - m.b) / brands.length;
    const r = d3.scaleSqrt().domain([0, 25]).range([2.5, 10]);
    [0, 10, 20, 30, 40].forEach((v) => {
      g.append("line").attr("x1", x(v)).attr("x2", x(v)).attr("y1", m.t).attr("y2", H - m.b).attr("stroke", C.border).attr("stroke-width", 0.6);
      g.append("text").attr("x", x(v)).attr("y", H - m.b + 16).attr("text-anchor", "middle").attr("font-size", 10.5).attr("fill", C.muted).text(`₹${v}`);
    });
    if (stage !== "market") {
      g.append("line").attr("x1", x(avg)).attr("x2", x(avg)).attr("y1", m.t - 6).attr("y2", H - m.b).attr("stroke", C.ink2).attr("stroke-dasharray", "4,3");
      g.append("text").attr("x", x(avg) - 4).attr("y", H - m.b + 32).attr("text-anchor", "end").attr("font-size", 11).attr("fill", C.ink2).text(`average ₹${avg.toFixed(2)}`);
      g.append("line").attr("x1", x(ceil)).attr("x2", x(ceil)).attr("y1", m.t - 6).attr("y2", H - m.b).attr("stroke", C.ink).attr("stroke-width", 2);
      g.append("text").attr("x", x(ceil) + 4).attr("y", H - m.b + 32).attr("font-size", 11.5).attr("font-weight", 700).attr("fill", C.ink).text(`ceiling ₹${ceil.toFixed(2)} (+16%)`);
    }
    brands.forEach((b, i) => {
      const cy = m.t + rowH * (i + 0.5), counts = b.share >= S.threshold_share, above = b.ptr > ceil;
      g.append("text").attr("x", 20).attr("y", cy + 4).attr("font-size", 11.5).attr("fill", counts ? C.ink : C.muted).text(`${b.n} · ${b.share}%`);
      const newP = stage === "comply" && above ? ceil : b.ptr;
      if (stage === "comply" && above) {
        g.append("line").attr("x1", x(b.ptr)).attr("x2", x(ceil) + r(b.share) + 3).attr("y1", cy).attr("y2", cy).attr("stroke", C.ink2).attr("stroke-width", 1.5).attr("marker-end", "url(#tp-arrow2)");
        g.append("circle").attr("cx", x(b.ptr)).attr("cy", cy).attr("r", r(b.share)).attr("fill", "none").attr("stroke", C.muted).attr("stroke-dasharray", "2,2");
      }
      g.append("circle").attr("cx", x(newP)).attr("cy", cy).attr("r", r(b.share)).attr("fill", counts ? C.teal : C.surface).attr("stroke", C.teal).attr("stroke-width", counts ? 0 : 1.5);
      hit(g, 14, cy - rowH / 2, W - 28, rowH, `<strong>${b.n}</strong><div class="tip-meta">${pill("hypothetical")}</div>Price to retailer ₹${b.ptr.toFixed(2)} · market share ${b.share}%<br>${counts ? "Counts towards the average (≥ 1% share)" : "Below 1% share: not in the average, but must still respect the ceiling"}${stage !== "market" && above ? `<br>Above the ceiling: must cut to ₹${ceil.toFixed(2)}` : ""}`);
    });
    ensureArrow(svg);
    const lg = g.append("g").attr("transform", `translate(20,${H - 8})`);
    lg.append("circle").attr("cx", 5).attr("cy", -4).attr("r", 5).attr("fill", C.teal);
    lg.append("text").attr("x", 14).attr("y", 0).attr("font-size", 10.5).attr("fill", C.ink2).text("≥ 1% share (counted)");
    lg.append("circle").attr("cx", 150).attr("cy", -4).attr("r", 5).attr("fill", C.surface).attr("stroke", C.teal).attr("stroke-width", 1.5);
    lg.append("text").attr("x", 159).attr("y", 0).attr("font-size", 10.5).attr("fill", C.ink2).text("< 1% share (not counted)");
    lg.append("text").attr("x", 320).attr("y", 0).attr("font-size", 10.5).attr("fill", C.muted).text("Dot size = market share. Brands hypothetical.");
  }

  /* ================================================================== disproportionality scene */
  function prrScene(svg) {
    clearScene(svg, "prr");
    const g = layer(svg, "prr"); g.selectAll("*").remove();
    const P = D.prr, a = P.a, b = P.b, c = P.c, d = P.d, N = a + b + c + d;
    const prr = (a / (a + b)) / (c / (c + d)), ror = (a * d) / (b * c);
    const chi = (N * Math.pow(Math.max(0, Math.abs(a * d - b * c) - N / 2), 2)) / ((a + b) * (c + d) * (a + c) * (b + d));
    title(g, `Reports in a (hypothetical) database: ${P.drug} and ${P.event}`);
    const x0 = 150, y0 = 50, cw = 200, ch = 50;
    const cells = [[`${P.event}`, "a", a, "c", c], ["all other events", "b", b, "d", d]];
    g.append("text").attr("x", x0 + cw / 2).attr("y", y0 + 4).attr("text-anchor", "middle").attr("font-size", 11.5).attr("font-weight", 600).attr("fill", C.ink).text(P.drug);
    g.append("text").attr("x", x0 + cw * 1.5).attr("y", y0 + 4).attr("text-anchor", "middle").attr("font-size", 11.5).attr("font-weight", 600).attr("fill", C.ink).text("all other drugs");
    cells.forEach(([lab, k1, v1, k2, v2], i) => {
      const y = y0 + 14 + i * ch;
      g.append("text").attr("x", x0 - 10).attr("y", y + ch / 2 + 4).attr("text-anchor", "end").attr("font-size", 11.5).attr("fill", C.ink).text(lab);
      [[k1, v1, 0], [k2, v2, 1]].forEach(([k, v, j]) => {
        const hot = k === "a";
        g.append("rect").attr("x", x0 + j * cw).attr("y", y).attr("width", cw - 4).attr("height", ch - 4).attr("rx", 5).attr("fill", hot ? C.tealSoft : C.alt).attr("stroke", hot ? C.teal : C.border);
        g.append("text").attr("x", x0 + j * cw + cw / 2).attr("y", y + ch / 2 + 3).attr("text-anchor", "middle").attr("font-family", "var(--font-mono)").attr("font-size", 14).attr("font-weight", 600).attr("fill", C.ink).text(`${k} = ${v.toLocaleString("en-US")}`);
      });
    });
    const yb = y0 + 14 + 2 * ch + 26;
    const shares = [{ k: `${P.drug}: liver injury share of its reports`, v: a / (a + b), c: C.drug }, { k: "All other drugs: same share", v: c / (c + d), c: C.placebo }];
    const xs = d3.scaleLinear().domain([0, 0.03]).range([0, 300]);
    shares.forEach((s, i) => {
      const y = yb + i * 34;
      g.append("text").attr("x", 20).attr("y", y + 12).attr("font-size", 11.5).attr("fill", C.ink).text(s.k);
      g.append("rect").attr("x", 300).attr("y", y).attr("height", 16).attr("rx", 3).attr("width", Math.max(2, xs(s.v))).attr("fill", s.c);
      g.append("text").attr("x", 306 + xs(s.v)).attr("y", y + 12).attr("font-size", 11.5).attr("fill", C.ink).text(`${(s.v * 100).toFixed(2)}%`);
    });
    const yr = yb + 86;
    const rows = [
      [`PRR = (a / (a+b)) ÷ (c / (c+d)) = ${prr.toFixed(1)}`, prr >= 2, "PRR ≥ 2"],
      [`Cases with ${P.drug}: a = ${a}`, a >= 3, "at least 3 cases"],
      [`χ² (Yates) = ${chi.toFixed(0)}`, chi >= 4, "χ² ≥ 4"],
      [`ROR = (a × d) ÷ (b × c) = ${ror.toFixed(1)}`, null, "reporting odds ratio, used by many centres"],
    ];
    rows.forEach(([t, ok, crit], i) => {
      const y = yr + i * 22;
      g.append("text").attr("x", 20).attr("y", y).attr("font-family", "var(--font-mono)").attr("font-size", 12).attr("fill", C.ink).text(t);
      g.append("text").attr("x", 400).attr("y", y).attr("font-size", 11.5).attr("fill", C.ink2).text(ok === null ? crit : `${ok ? "✓" : "✗"} ${crit}`);
    });
    hit(g, x0, y0, cw * 2, ch * 2 + 14, `<strong>2 × 2 table of reports</strong><div class="tip-meta">${pill("hypothetical")}</div>a: ${P.drug} with ${P.event}<br>b: ${P.drug} with other events<br>c: other drugs with ${P.event}<br>d: other drugs with other events`);
    footer(g, `Screening rule: Evans et al. 2001. ${prr >= 2 && a >= 3 && chi >= 4 ? "All three criteria met: a signal to investigate, not proof." : "Criteria not met."}`);
  }


  let runNo = 0;
  function simBar(step) {
    const bar = document.getElementById("tp-simbar");
    if (!D.sim) { bar.hidden = true; return; }
    const show = step.scene === "cohort" && !["empty", "screen", "consent"].includes(step.stage);
    bar.hidden = !show;
    if (!show) return;
    const ref = SIMR.seed === D.sim.seed;
    bar.innerHTML = `<span>${pill("hypothetical")} ${ref ? "Reference run" : `Re-run #${runNo}`} · seed ${SIMR.seed}</span>
      <button type="button" class="tp-btn tp-btn-quiet" id="tp-rerun">Run the trial again</button>
      ${ref ? "" : `<button type="button" class="tp-btn tp-btn-quiet" id="tp-reref">Back to reference run</button>`}
      <span class="tp-simnote">${ref ? esc(D.sim.seed_note) : `Same drug, same design, new random patients. With ${Math.round(D.sim.power * 100)}% power, about 1 run in 5 misses the real effect.`}</span>`;
    document.getElementById("tp-rerun").onclick = () => { runNo++; SIMR = simulate({ ...D.sim, seed: Math.floor(Math.random() * 1e9) }); renderScene(D.steps[idx]); };
    const back = document.getElementById("tp-reref");
    if (back) back.onclick = () => { SIMR = simulate(D.sim); renderScene(D.steps[idx]); };
  }

  function renderScene(step) {
    simBar(step);
    const el = document.getElementById("tp-scene");
    const svg = svgFor(el, `Scene for step: ${step.title}`);
    switch (step.scene) {
      case "cohort": cohortScene(svg, step.stage); break;
      case "pipeline": pipelineScene(svg, step.phase); break;
      case "dosecalc": dosecalcScene(svg); break;
      case "regclock": regclockScene(svg, step.clock); break;
      case "phase1": phase1Scene(svg, step.p1); break;
      case "protocol": protocolScene(svg, step.focus || []); break;
      case "power": powerScene(svg); break;
      case "dossier": dossierScene(svg, step.focus || []); break;
      case "decision": decisionScene(svg, step.decision); break;
      case "hta": htaScene(svg); break;
      case "postmarket": postmarketScene(svg); break;
      case "list": listScene(svg, step.list, step.focus || []); break;
      case "lanes": lanesScene(svg, step.lanes); break;
      case "bars": barsScene(svg, step.bars); break;
      case "timeline": timelineScene(svg, step.timeline); break;
      case "pkcurve": pkScene(svg); break;
      case "beci": beciScene(svg, step.beci); break;
      case "ceiling": ceilingScene(svg, step.ceiling); break;
      case "prr": prrScene(svg); break;
      default: clearScene(svg, "");
    }
  }

  function meters(step) {
    const ph = D.phases;
    if (!ph) return "";
    const i = ph.findIndex((p) => p.id === step.phase);
    const total = d3.sum(ph, (p) => p.baseline_years);
    const src = `${pill("sourced")} <span class="da-src">Paul et al. 2010</span>`;
    if (i < 0) {
      return `<div class="tp-meter"><div class="tp-mk">Stage</div><div class="tp-mv">On the market</div><div class="tp-mn">after ≈ ${total.toFixed(1)} years of development</div></div>
        <div class="tp-meter"><div class="tp-mk">Chance of approval</div><div class="tp-mv">Approved</div><div class="tp-mn">safety monitoring never ends</div></div>
        <div class="tp-meter"><div class="tp-mk">Projects started per approval</div><div class="tp-mv">≈ ${(1 / ph.reduce((a, p) => a * p.pass_prob, 1)).toFixed(0)}</div><div class="tp-mn">${pill("derived")} product of pass rates</div></div>`;
    }
    const p = ph[i];
    const startY = d3.sum(ph.slice(0, i), (q) => q.baseline_years);
    const chance = ph.slice(i).reduce((a, q) => a * q.pass_prob, 1);
    return `<div class="tp-meter"><div class="tp-mk">Stage · typical years</div><div class="tp-mv">${esc(p.name.split("(")[0].trim())}</div><div class="tp-mn">year ${startY.toFixed(1)} to ${(startY + p.baseline_years).toFixed(1)} of ≈ ${total.toFixed(1)} · ${src}</div></div>
      <div class="tp-meter"><div class="tp-mk">Out-of-pocket cost per project in this stage</div><div class="tp-mv">$${p.baseline_oop_m}M</div><div class="tp-mn">${src}</div></div>
      <div class="tp-meter"><div class="tp-mk">Chance a project here is eventually approved</div><div class="tp-mv">${(chance * 100).toFixed(chance < 0.1 ? 1 : 0)}%</div><div class="tp-mn">${pill("derived")} product of remaining pass rates</div></div>`;
  }

  function stepCard(step, i) {
    const act = D.acts.find((a) => a.id === step.act);
    const rules = (step.rules || []).map((r) => `<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.label)}</a>`).join("");
    const nums = (step.numbers || []).map((n) => `<div class="tp-num"><div class="da-k">${esc(n.label)}</div><div class="tp-numv">${esc(n.value)}</div><div class="da-p">${pill(n.status)} <span class="da-src">${esc(n.source)}</span></div></div>`).join("");
    return `
      <div class="tp-kicker">ACT ${esc(act.num)} · ${esc(act.title.toUpperCase())} · STEP ${i + 1} OF ${D.steps.length}</div>
      <h2 class="tp-title">${esc(step.title)}</h2>
      <div class="tp-who">${step.who.map((w) => `<span>${esc(w)}</span>`).join("")}</div>
      <div class="tp-block"><div class="tp-h">What happens</div><p>${esc(step.what)}</p></div>
      <div class="tp-block tp-why"><div class="tp-h">Why it matters</div><p>${esc(step.why)}</p></div>
      ${nums ? `<div class="tp-nums">${nums}</div>` : ""}
      ${step.case ? `<div class="tp-block tp-case"><div class="tp-h">When it went wrong · ${esc(step.case.name)}, ${step.case.year}</div><p>${esc(step.case.text)}</p></div>` : ""}
      ${rules ? `<div class="tp-block"><div class="tp-h">Rules and guidance</div><div class="tp-rules">${rules}</div></div>` : ""}
      ${step.link ? `<p class="tp-link"><a href="${esc(step.link.href)}" target="_blank" rel="noopener">${esc(step.link.label)} ↗</a></p>` : ""}
      <div class="tp-block tp-q"><div class="tp-h">Check yourself</div><p>${esc(step.question.q)}</p>
        <details><summary>Show answer</summary><div>${esc(step.question.a)}</div></details></div>
      <div class="tp-cardnav">${i > 0 ? `<button type="button" class="tp-btn" data-go="${i - 1}">◀ ${esc(D.steps[i - 1].title)}</button>` : "<span></span>"}${
        i < D.steps.length - 1 ? `<button type="button" class="tp-btn" data-go="${i + 1}">${esc(D.steps[i + 1].title)} ▶</button>` : ""}</div>`;
  }

  function renderRail() {
    const rail = document.getElementById("tp-rail");
    rail.innerHTML = D.acts.map((a) => {
      const steps = D.steps.map((s, i) => ({ s, i })).filter((x) => x.s.act === a.id);
      return `<div class="tp-act" data-act="${esc(a.id)}"><div class="tp-act-name"><b>${esc(a.num)}</b> ${esc(a.title)}</div><div class="tp-dots">${steps
        .map(({ s, i }) => `<button type="button" class="tp-dot-btn" data-i="${i}" title="${i + 1}. ${esc(s.title)}" aria-label="Step ${i + 1}: ${esc(s.title)}"></button>`)
        .join("")}</div></div>`;
    }).join("");
    rail.querySelectorAll(".tp-dot-btn").forEach((b) => b.addEventListener("click", () => go(+b.dataset.i, true)));
  }

  function updateRail() {
    document.querySelectorAll(".tp-dot-btn").forEach((b) => {
      const i = +b.dataset.i;
      b.classList.toggle("is-current", i === idx);
      b.classList.toggle("is-done", i < idx);
      if (i === idx) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
    });
    const curAct = D.steps[idx].act;
    document.querySelectorAll(".tp-act").forEach((a) => a.classList.toggle("is-current", a.dataset.act === curAct));
    document.querySelectorAll(".tp-tr-item").forEach((li) => li.classList.toggle("is-current", +li.dataset.i === idx));
  }

  function go(i, user) {
    idx = Math.max(0, Math.min(D.steps.length - 1, i));
    const step = D.steps[idx];
    const card = document.getElementById("tp-card");
    card.innerHTML = stepCard(step, idx);
    card.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => {
      go(+b.dataset.go, true);
      if (card.getBoundingClientRect().top < 0) card.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    }));
    const mt = document.getElementById("tp-meters");
    mt.innerHTML = meters(step);
    mt.hidden = !mt.innerHTML;
    document.getElementById("tp-count").textContent = `Step ${idx + 1} of ${D.steps.length}`;
    renderScene(step);
    updateRail();
    const url = new URL(window.location.href);
    url.searchParams.set("step", step.id);
    if (!playing) url.searchParams.delete("autoplay");
    history.replaceState(null, "", url);
    document.title = `${step.title} · ${D.meta.title} · MedicineAtlas`;
    stepStart = performance.now();
    if (user && playing && idx === D.steps.length - 1) setPlaying(false);
  }

  function dwellMs() {
    const s = D.steps[idx];
    const words = (s.what + " " + s.why + " " + (s.case ? s.case.text : "")).split(/\s+/).length;
    return Math.max(10000, Math.min(40000, words * 200)) / speed; // 1× ≈ 300 words per minute
  }

  function tick() {
    if (!playing) return;
    const el = performance.now() - stepStart;
    const frac = Math.min(1, el / dwellMs());
    document.getElementById("tp-progress").style.width = `${frac * 100}%`;
    if (frac >= 1) {
      if (idx >= D.steps.length - 1) { setPlaying(false); return; }
      go(idx + 1);
    }
    timer = requestAnimationFrame(tick);
  }

  function setPlaying(on) {
    playing = on;
    const btn = document.getElementById("tp-play");
    btn.textContent = on ? "❚❚ Pause" : "▶ Play";
    btn.setAttribute("aria-pressed", on ? "true" : "false");
    cancelAnimationFrame(timer);
    if (on) {
      if (idx >= D.steps.length - 1) go(0);
      stepStart = performance.now();
      timer = requestAnimationFrame(tick);
    } else {
      document.getElementById("tp-progress").style.width = "0%";
    }
    const url = new URL(window.location.href);
    if (on) url.searchParams.set("autoplay", "1"); else url.searchParams.delete("autoplay");
    history.replaceState(null, "", url);
  }

  function firstSentence(t) {
    const m = t.match(/^.*?[^l]\.(?=\s+[A-Z(])/); // first full stop followed by a capital, skipping "et al."
    return m ? m[0] : t;
  }

  function transcript() {
    return D.acts.map((a) => {
      const items = D.steps.map((s, i) => ({ s, i })).filter((x) => x.s.act === a.id);
      return `<div class="tp-tr-act"><h4>Act ${esc(a.num)} · ${esc(a.title)}</h4><ol start="${items[0].i + 1}">${items
        .map(({ s, i }) => `<li class="tp-tr-item" data-i="${i}"><button type="button" class="tp-tr-go" data-i="${i}">${esc(s.title)}</button>
          <span class="tp-tr-why">${esc(firstSentence(s.why))}</span>${s.case ? ` <span class="tp-tr-case">${esc(s.case.name)} (${s.case.year})</span>` : ""}</li>`)
        .join("")}</ol></div>`;
    }).join("");
  }

  function render() {
    const root = document.getElementById("view-trial");
    const M = D.meta;
    document.getElementById("tp-h1").textContent = M.title;
    document.getElementById("tp-sub").textContent = M.lead;
    let stats = M.stats || [];
    if (D.phases) {
      const ph = D.phases;
      const total = d3.sum(ph, (p) => p.baseline_years);
      const perLaunch = 1 / ph.reduce((a, p) => a * p.pass_prob, 1);
      stats = [["Steps", `${D.steps.length} in ${D.acts.length} acts`], ["Typical duration", `≈ ${total.toFixed(1)} years`], ["Projects per approval", `≈ ${perLaunch.toFixed(0)}`], ["Simulated trial", `${D.sim.per_arm * 2} randomised`]];
    }
    document.getElementById("tp-stats").innerHTML = stats.map(([k, v]) => `<div class="stat-pill"><span class="stat-label">${esc(k)}</span><span class="stat-val">${esc(v)}</span></div>`).join("");
    const others = (PB_INDEX || []).filter((p) => p.slug !== M.slug);
    root.innerHTML = `
      <div class="story-lead">
        <div>
          <div class="story-kicker">SUB-DASHBOARD 08 · ${esc(M.kicker)}</div>
          <h2>${esc(M.h2)}</h2>
          <p>Press play, or click any dot on the timeline to jump to a step. Each step says what happens, who does it, why it matters, what went wrong when it was skipped, and which rules apply.${D.sim ? ` In the pivotal trial, the scene panel follows ${D.sim.screened} simulated people through screening, consent, randomisation, blinded follow-up, the interim look and unblinding.` : ""}</p>
          ${others.length ? `<p class="tp-more">More playbacks: ${others.map((p) => `<a href="${esc(p.href)}">${esc(p.title)}</a>`).join(" · ")} · <a href="/medicine-atlas/playbacks">all playbacks</a></p>` : ""}
        </div>
        <div class="story-callout">
          <strong>How to use it</strong>
          <kbd>Space</kbd> play or pause · <kbd>←</kbd> <kbd>→</kbd> previous or next step. Every step has its own address (<code>?step=${esc(D.steps[1] ? D.steps[1].id : D.steps[0].id)}</code>), so you can link a class straight to it. Each step ends with a self-check question. <em>${esc(D.disclaimer)}</em>
        </div>
      </div>

      <div class="card tp-player">
        <div class="tp-controls">
          <button type="button" id="tp-first" class="tp-btn" aria-label="First step">⏮</button>
          <button type="button" id="tp-prev" class="tp-btn" aria-label="Previous step">◀</button>
          <button type="button" id="tp-play" class="tp-btn tp-btn-main" aria-pressed="false">▶ Play</button>
          <button type="button" id="tp-next" class="tp-btn" aria-label="Next step">▶</button>
          <label class="tp-speed">Speed <select id="tp-speed"><option value="0.5">0.5×</option><option value="1" selected>1×</option><option value="1.5">1.5×</option><option value="2">2×</option><option value="3">3×</option></select></label>
          <span class="mono tp-count" id="tp-count"></span>
          <button type="button" id="tp-share" class="tp-btn tp-btn-quiet">Copy link to this step</button>
        </div>
        <div class="tp-progress-track"><div class="tp-progress" id="tp-progress"></div></div>
        <div class="tp-rail" id="tp-rail"></div>
      </div>

      <div class="tp-stage">
        <div class="card tp-card" id="tp-card" aria-live="polite"></div>
        <div class="tp-right">
          <div class="card"><div id="tp-scene" class="tp-scene"></div><div class="tp-simbar" id="tp-simbar" hidden></div></div>
          <div class="tp-meters" id="tp-meters"></div>
        </div>
      </div>

      <div class="card">
        <div class="card-head"><div>
          <h3>All ${D.steps.length} steps at a glance</h3>
          <p class="card-sub">The whole playback as a list: the first reason each step matters, and the historical case attached to it. Click a step to open it in the player.</p>
        </div><span class="viz-tag">Transcript</span></div>
        <div class="tp-transcript">${transcript()}</div>
      </div>`;

    renderRail();
    document.getElementById("tp-first").onclick = () => go(0, true);
    document.getElementById("tp-prev").onclick = () => go(idx - 1, true);
    document.getElementById("tp-next").onclick = () => go(idx + 1, true);
    document.getElementById("tp-play").onclick = () => setPlaying(!playing);
    document.getElementById("tp-speed").onchange = (e) => { speed = +e.target.value; };
    document.getElementById("tp-share").onclick = async (e) => {
      const btn = e.currentTarget;
      const url = new URL(window.location.href); url.searchParams.delete("autoplay");
      try { await navigator.clipboard.writeText(url.toString()); btn.textContent = "Link copied"; } catch (_) { btn.textContent = url.search; }
      setTimeout(() => (btn.textContent = "Copy link to this step"), 1800);
    };
    root.querySelectorAll(".tp-tr-go").forEach((b) => b.addEventListener("click", () => {
      go(+b.dataset.i, true);
      document.querySelector(".tp-player").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    }));
    document.addEventListener("keydown", (e) => {
      if (["INPUT", "SELECT", "TEXTAREA", "BUTTON", "SUMMARY"].includes(document.activeElement.tagName) && e.key === " ") return;
      if (e.key === " ") { e.preventDefault(); setPlaying(!playing); }
      else if (e.key === "ArrowRight") go(idx + 1, true);
      else if (e.key === "ArrowLeft") go(idx - 1, true);
    });

    const params = new URLSearchParams(window.location.search);
    const start = D.steps.findIndex((s) => s.id === params.get("step"));
    go(start >= 0 ? start : 0);
    if (params.get("autoplay") === "1") setPlaying(true);
  }

  let PB_INDEX = [];
  function slugFromPath() {
    const m = window.location.pathname.match(/\/playback\/([a-z0-9-]+)\/?$/);
    return m ? m[1] : "trial";
  }

  async function boot() {
    try {
      const [res, idxRes] = await Promise.all([fetch(`/api/playback/${slugFromPath()}`), fetch("/api/playbacks")]);
      D = await res.json();
      if (!res.ok) throw new Error(D.error || `HTTP ${res.status}`);
      if (idxRes.ok) PB_INDEX = (await idxRes.json()).playbacks;
      if (D.sim) SIMR = simulate(D.sim);
      render();
      document.getElementById("footer-status").textContent = `${D.steps.length} steps${D.sim ? ` · simulated trial seed ${D.sim.seed}` : ""}`;
    } catch (err) {
      const el = document.getElementById("global-alert");
      el.textContent = `Could not load this playback: ${err.message}`;
      el.hidden = false;
      document.getElementById("footer-status").textContent = "Load error";
    }
  }
  boot();
})();
