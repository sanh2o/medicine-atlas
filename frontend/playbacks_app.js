/* Sub-Dashboard 08 index (/playbacks): the playback series with each one's act structure. */
(function () {
  "use strict";
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const C = { teal: "#1A6B6D", ink: "#1F272D", ink2: "#4C5760", border: "#D3CEC2" };

  // Act structure strip: one segment per act, one dot per step
  function strip(el, p) {
    const w = 460, h = 46, gap = 6, total = d3.sum(p.acts, (a) => a.n);
    const svg = d3.select(el).append("svg").attr("viewBox", `0 0 ${w} ${h}`).attr("role", "img")
      .attr("aria-label", `${p.title}: ${p.acts.length} acts, ${total} steps`);
    const unit = (w - gap * (p.acts.length - 1)) / total;
    let x = 0;
    p.acts.forEach((a) => {
      const aw = a.n * unit;
      svg.append("rect").attr("x", x).attr("y", 0).attr("width", aw).attr("height", 3).attr("rx", 1.5).attr("fill", C.teal);
      for (let i = 0; i < a.n; i++) svg.append("circle").attr("cx", x + unit * (i + 0.5)).attr("cy", 16).attr("r", Math.min(5, unit / 2 - 1.5)).attr("fill", C.ink2);
      const g = svg.append("g");
      g.append("rect").attr("x", x).attr("y", 0).attr("width", aw).attr("height", h).attr("fill", "transparent")
        .on("mouseenter", (ev) => AtlasCharts.showTip(ev, `<strong>Act ${esc(a.num)}: ${esc(a.title)}</strong><div class="tip-meta">${a.n} step${a.n > 1 ? "s" : ""}</div>`))
        .on("mousemove", (ev) => AtlasCharts.moveTip(ev)).on("mouseleave", () => AtlasCharts.hideTip());
      if (aw > 50) svg.append("text").attr("x", x).attr("y", 40).attr("font-size", 11).attr("fill", C.ink2).attr("font-family", "var(--font-sans)").text(a.num);
      x += aw + gap;
    });
  }

  async function boot() {
    try {
      const res = await fetch("/api/playbacks");
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || `HTTP ${res.status}`);
      const P = d.playbacks;
      const steps = d3.sum(P, (p) => p.steps), cases = d3.sum(P, (p) => p.cases);
      document.getElementById("tp-stats").innerHTML = [["Playbacks", P.length], ["Steps", steps], ["Historical cases", cases], ["Regions", "US · EU · UK · India"]]
        .map(([k, v]) => `<div class="stat-pill"><span class="stat-label">${k}</span><span class="stat-val">${v}</span></div>`).join("");
      const root = document.getElementById("view-playbacks");
      root.innerHTML = `
        <div class="story-lead">
          <div>
            <div class="story-kicker">SUB-DASHBOARD 08 · PLAYBACKS</div>
            <h2>How medicines are tested, copied, watched and priced, one step at a time.</h2>
            <p>Each playback follows one hypothetical medicine through a real process. Every step explains what happens, who does it and why it matters, attaches the historical case that made the rule necessary, links the US, EU and Indian rules, and ends with a self-check question. They are written for pharmacy students and work best in this order: the trial that proves a medicine works, the generic that copies it, the safety signal that changes its label, and the price a patient pays.</p>
          </div>
          <div class="story-callout">
            <strong>For teaching</strong>
            Every step has its own address, so a class can be sent straight to it, and <code>&amp;autoplay=1</code> starts the player. Space plays or pauses, arrow keys step. <em>Educational use only; not for clinical, regulatory or pricing decisions.</em>
          </div>
        </div>
        <div class="tp-index">${P.map((p, i) => `
          <a class="card tp-index-card" href="${esc(p.href)}">
            <div class="tp-kicker">${i + 1} · ${esc(p.kicker)}</div>
            <h3 class="tp-index-title">${esc(p.title)}</h3>
            <p class="tp-index-h2">${esc(p.h2)}</p>
            <p class="card-sub">${esc(p.lead)}</p>
            <div class="tp-index-strip" data-i="${i}"></div>
            <div class="tp-index-meta">${p.steps} steps · ${p.acts.length} acts · ${p.cases} historical cases <span class="tp-index-go">Open ▶</span></div>
          </a>`).join("")}</div>`;
      root.querySelectorAll(".tp-index-strip").forEach((el) => strip(el, P[+el.dataset.i]));
      document.getElementById("footer-status").textContent = `${P.length} playbacks · ${steps} steps`;
    } catch (err) {
      const el = document.getElementById("global-alert");
      el.textContent = `Could not load the playbacks: ${err.message}`;
      el.hidden = false;
    }
  }
  boot();
})();
