/* Shared helpers for the Drug Atlas pages (/drugs and /drug/<id>). */
window.DA = (function () {
  "use strict";

  // Validated categorical palette for the three timeline series (dataviz validator, all checks
  // PASS on #F2EFE8, all-pairs): FDA teal, India terracotta, WHO EML violet. Each series also has
  // its own marker shape, so identity never depends on colour alone.
  const SERIES = {
    eml: { color: "#5B4F9E", label: "WHO EML first listed", shape: "square" },
    fda: { color: "#008F88", label: "US FDA first approval", shape: "circle" },
    india: { color: "#C0553A", label: "First entry in CDSCO new-drug lists", shape: "diamond" },
  };

  function esc(str) {
    return String(str ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  async function getJSON(url) {
    const res = await fetch(url);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  }

  function showError(msg) {
    const el = document.getElementById("global-alert");
    el.textContent = msg;
    el.hidden = !msg;
  }

  // Field accessors: every field is {value, status, source, url, as_of, note}
  const v = (f) => (f && f.value !== undefined ? f.value : null);

  function year(f) {
    const x = v(f);
    if (x === null || x === undefined) return null;
    if (typeof x === "number") return x;
    const m = String(x).match(/^(\d{4})/);
    return m ? +m[1] : null;
  }

  function money(x) {
    if (x === null || x === undefined) return "—";
    if (x >= 100) return "$" + x.toLocaleString("en-US", { maximumFractionDigits: 0 });
    if (x >= 1) return "$" + x.toFixed(2);
    if (x >= 0.1) return "$" + x.toFixed(3);
    return "$" + x.toFixed(4);
  }

  function pill(f) {
    return f && f.status ? AtlasCharts.provPill(f.status) : "";
  }

  // Compact provenance: pill + linked source, with as-of
  function srcLine(f) {
    if (!f) return "";
    const src = f.source ? (f.url ? `<a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.source)}</a>` : esc(f.source)) : "";
    return `${pill(f)} <span class="da-src">${src}${f.as_of ? ` · ${esc(f.as_of)}` : ""}</span>`;
  }

  function marker(sel, shape, size) {
    const s = size;
    if (shape === "square") return sel.append("rect").attr("x", -s / 2).attr("y", -s / 2).attr("width", s).attr("height", s).attr("rx", 1.5);
    if (shape === "diamond") return sel.append("path").attr("d", `M0,${-s * 0.68} L${s * 0.68},0 L0,${s * 0.68} L${-s * 0.68},0 Z`);
    return sel.append("circle").attr("r", s / 2);
  }

  function legendHTML() {
    const shapeSvg = (k) => {
      const c = SERIES[k].color;
      if (SERIES[k].shape === "square") return `<svg width="12" height="12"><rect x="1.5" y="1.5" width="9" height="9" rx="1.5" fill="${c}"/></svg>`;
      if (SERIES[k].shape === "diamond") return `<svg width="12" height="12"><path d="M6,0.5 L11.5,6 L6,11.5 L0.5,6 Z" fill="${c}"/></svg>`;
      return `<svg width="12" height="12"><circle cx="6" cy="6" r="5" fill="${c}"/></svg>`;
    };
    return `<div class="da-legend">${Object.keys(SERIES)
      .map((k) => `<span>${shapeSvg(k)} ${esc(SERIES[k].label)}</span>`)
      .join("")}<span><svg width="12" height="12"><path d="M6,0.5 L11.5,6 L6,11.5 L0.5,6 Z" fill="none" stroke="${SERIES.india.color}" stroke-width="1.6"/></svg> CDSCO entry is a combination / new formulation / added indication</span></div>`;
  }

  return { SERIES, esc, getJSON, showError, v, year, money, pill, srcLine, marker, legendHTML };
})();
