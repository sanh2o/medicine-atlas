# MedicineAtlas (v0.1 — Orchestrator Dashboard)

**Live page:** https://sanh2o.github.io/medicine-atlas/. It needs no server: answers are prepared in advance, and custom inputs run this repository's own Python in your browser (Pyodide). Anything you add there stays in your browser tab.

A comprehensive, Pareto-disciplined **Atlas of Medicines** and **Orchestrator Dashboard** built with Python (stdlib + SQLite) and **D3.js v7** unconventional visualizations.

## Quick Start

```bash
cd .
./scripts/medctl.sh start     # starts server on 127.0.0.1:8769 (+ optional tunnel)
./scripts/medctl.sh test      # runs unit tests and data invariant checks
./scripts/medctl.sh status    # checks server/tunnel status
```

## Architecture
- `medicineatlas/catalog.py` — Canonical Pareto seed corpus (18 anchor medicines across all archetypes, 10 country economic profiles, 6 legal jurisdictions, federated open-data spine, 5% mechanistic Ayurveda & placebo neurobiology corpus, SETI@home work-unit templates, and 14 Crowdsourcing-vs-Market-Gap entries).
- `medicineatlas/engine.py` — Quantitative engines:
  - **Affordability Cliff Engine** (log-normal country income distributions + OOP ratios + catastrophic threshold → exact millions & % priced out at price `$X`).
  - **AI-Era Clinical Bottleneck Engine** (Amdahl's Law phase-by-phase time, attrition, out-of-pocket, and capitalized cost model).
  - **SQLite Work-Unit & Field-Notes Store** (`data/medicineatlas.db`).
- `medicineatlas/server.py` — HTTP API & static file server on `127.0.0.1:8769`.
- `frontend/` — Mid-tone editorial mineral-slate UI with 8 interactive D3.js v7 visualizations (`charts.js` + `app.js` + vendored `vendor/d3.v7.min.js`).
- `docs/FRAMEWORK.md` — No-duplication federated architecture & Pareto roadmap.
- `docs/CROWDSOURCING_FRONTIER_AND_MARKETS.md` — Deep analysis of what is difficult/impossible to crowdsource and where real markets exist.

## Provenance (where every number comes from)
- `medicineatlas/provenance.py` tags every value in the country, medicine, patent-thicket and R&D-phase datasets as
  **sourced**, **derived**, **estimate**, **assumption** or **hypothetical**, with source, as-of date, method and range.
- `python3 scripts/fetch_sources.py` refreshes `data/sources/sources_snapshot.json` from the World Bank WDI and PIP
  APIs and the CMS NADAC weekly file. On the next server start, checked values replace seed values (seed values stay in
  the records as `seed_value`). Then run `./scripts/medctl.sh restart-server`.
- See it in the Orchestrator chapter ("Provenance Ledger"), in tooltips, or at `/api/provenance`.

## Playbacks (`/playbacks`, `/playback/<slug>?step=<id>&autoplay=1`)
Registry: `medicineatlas/playbacks.py` (`PLAYBACKS`, order = learning order). Content modules: `trial_playback.py` (`/trial-playback`, has `SIM` + Paul-2010 `phases`), `pb_generic.py`, `pb_signal.py`, `pb_pricing.py`; each exposes `payload()` = `{meta, acts, steps, disclaimer, ...}`. API: `/api/playbacks`, `/api/playback/<slug>`. One player for all: `frontend/playback.html` + `playback_app.js`; index `playbacks.html` + `playbacks_app.js`.
Scenes are chosen per step by `scene`. Data-driven, reusable for new playbacks without JS: `list` (`list` + `focus`), `lanes` (`lanes.cols[].boxes[]`), `bars` (`bars.items[]` with status), `timeline` (`timeline.spans[]`). Custom: trial scenes (`cohort`, `pipeline`, `power`, ...), `pkcurve`, `beci` (`standard`/`nti`), `ceiling` (`market`/`compute`/`comply`, data in `pb_pricing.CEILING`), `prr` (data in `pb_signal.PRR`).
The simulated pivotal trial (800 screened, 280 per arm, 25% vs 15%, O'Brien-Fleming interim) runs client-side with a seeded PRNG; seed 98 is the reference run and "Run the trial again" draws new seeds (82% of 2,000 runs cross the final boundary). `tests/test_engine.py::test_playback_series_content` checks structure and the worked examples (ceiling ₹20.56, PRR 16).

## Drug Atlas pilot (`/drugs`, `/drug/<id>`)
- 50 WHO essential medicines (`medicineatlas/drugatlas_spec.py`) compared across WHO EML, US FDA (Drugs@FDA + labels),
  EU EMA (central), UK NHS Drug Tariff, Health Canada DPD and India's CDSCO new-drug lists, with US/UK price per unit,
  inactive ingredients and data-generated review questions. Every field carries a provenance status and source.
- Build: `python3 scripts/build_drugatlas.py` (raw cache in `data/drugatlas/raw/`, `--refresh` to re-fetch) ->
  `data/drugatlas/drugatlas.json`; the server reloads it automatically.
- India prices: `python3 scripts/make_india_jobpack.py` writes a browser job pack; the returned
  `data/drugatlas/incoming/india_prices*.csv` is imported on the next build.
- Check every page (also through the tunnel): `python3 scripts/check_pages.py [base_url]`.

## Trials vs burden (`/burden`) and Quality & shortages (`/quality`), since 2026-12-10
- `/burden`: `python3 scripts/fetch_burden.py [--refresh]` -> `data/burden/burden.json` (raw API answers cached in `data/burden/raw/`).
  WHO GHE via `xmart-api-public.who.int/DEX_CMS/GHE_FULL`; ClinicalTrials.gov v2 counts with
  `AREA[StudyType]INTERVENTIONAL AND AREA[InterventionType](DRUG OR BIOLOGICAL)` and `AREA[LocationCountry]`. Ratios and
  editorial pieces (groups, rule-change events, caveats) in `medicineatlas/burden.py`; API `/api/burden`.
- `/quality`: `python3 scripts/fetch_quality.py` -> `data/quality/quality.json` (openFDA shortages + enforcement reports).
  Classification (recall reason regexes, Indian-owned firm names, compounders/repackagers) and the hand-checked India
  testing table and syrup timeline live in `medicineatlas/quality.py`; API `/api/quality`.
- Patent thickets: `provenance.THICKET_CHECKED` holds hand-checked monopoly years (sourced dates). Patent counts wait for
  a browser download of the FDA Orange Book: save it as `data/sources/orangebook/EOBZIP.zip`, run
  `python3 scripts/import_orangebook.py`, restart.
- Navigation: `frontend/subnav.js` holds `GROUPS` and `SUBS` (section, one-line description, `seed`, `isNew`); add a page there.
