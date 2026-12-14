"""Registry of playbacks (step-by-step educational walk-throughs) served at /playbacks and /playback/<slug>."""
from __future__ import annotations

from typing import Any

from . import pb_generic, pb_patents, pb_pricing, pb_signal, trial_playback

# Order = suggested learning order on the index page
PLAYBACKS = {
    "trial": trial_playback,
    "generic-approval": pb_generic,
    "side-effect-signal": pb_signal,
    "india-pricing": pb_pricing,
    "india-patents": pb_patents,
}


def get(slug: str) -> dict[str, Any] | None:
    mod = PLAYBACKS.get(slug)
    return mod.payload() if mod else None


def index() -> list[dict[str, Any]]:
    out = []
    for slug, mod in PLAYBACKS.items():
        d = mod.payload()
        m = d["meta"]
        out.append({
            "slug": slug, "href": "/trial-playback" if slug == "trial" else f"/playback/{slug}",
            "title": m["title"], "kicker": m["kicker"], "h2": m["h2"], "lead": m["lead"],
            "steps": len(d["steps"]), "acts": [{"num": a["num"], "title": a["title"], "n": sum(1 for s in d["steps"] if s["act"] == a["id"])} for a in d["acts"]],
            "cases": sum(1 for s in d["steps"] if s.get("case")),
        })
    return out
