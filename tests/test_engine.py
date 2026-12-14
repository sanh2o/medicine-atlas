"""Automated verification tests for MedicineAtlas engines, invariants, and SQLite store."""

from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

from medicineatlas import archaeology, catalog, diseases, engine, globaltrials, gpbridge, lifecycle, trials, ultrarare


class MedicineAtlasEngineTests(unittest.TestCase):
    def test_epistemic_95_5_budget_invariant(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            store = engine.AtlasStore(Path(td) / "test.db")
            snap = engine.build_atlas_snapshot(store)
            self.assertEqual(snap["epistemic_verified"]["modern_pct"], 95)
            self.assertEqual(snap["epistemic_verified"]["traditional_pct"], 5)
            self.assertGreaterEqual(len(snap["medicines"]), 18)

    def test_affordability_monotonicity_and_bounds(self) -> None:
        cheap = engine.compute_affordability(annual_price_usd=20, catastrophic_pct=0.20, insurance_shield=0.5)
        mid = engine.compute_affordability(annual_price_usd=11600, catastrophic_pct=0.20, insurance_shield=0.5)
        gene = engine.compute_affordability(annual_price_usd=2200000, catastrophic_pct=0.20, insurance_shield=0.5)

        self.assertLess(cheap["total_excluded_pct"], mid["total_excluded_pct"])
        self.assertLess(mid["total_excluded_pct"], gene["total_excluded_pct"])
        self.assertGreater(gene["total_excluded_pct"], 85.0)
        # India must have higher exclusion than Germany at $11,600/yr
        by_iso = {c["iso"]: c for c in mid["countries"]}
        self.assertGreater(by_iso["IND"]["excluded_pct"], by_iso["DEU"]["excluded_pct"])
        self.assertGreater(by_iso["NGA"]["excluded_pct"], by_iso["USA"]["excluded_pct"])

    def test_amdahl_ai_bottleneck_physics(self) -> None:
        ai_only = engine.compute_ai_bottleneck(ai_discovery_adoption=0.85, trial_reform_adoption=0.0)
        ai_reform = engine.compute_ai_bottleneck(ai_discovery_adoption=0.95, trial_reform_adoption=0.85)

        # AI discovery alone should save meaningful time (~15-30%), NOT 80%!
        self.assertGreater(ai_only["delta"]["time_saved_pct"], 14.0)
        self.assertLess(ai_only["delta"]["time_saved_pct"], 35.0)
        # Adding Phase II/III & regulatory reform should unlock much larger savings
        self.assertGreater(ai_reform["delta"]["time_saved_pct"], ai_only["delta"]["time_saved_pct"] + 12.0)
        self.assertGreater(ai_reform["delta"]["cap_cost_saved_pct"], ai_only["delta"]["cap_cost_saved_pct"] + 15.0)

    def test_work_unit_lifecycle_and_notes(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            store = engine.AtlasStore(Path(td) / "test.db")
            initial = store.list_work_units()
            self.assertEqual(len(initial), len(catalog.INITIAL_WORK_UNITS))

            claimed = store.update_work_unit("WU-03", "claim", "alice")
            self.assertEqual(claimed["status"], "in_progress")
            self.assertEqual(claimed["claimed_by"], "alice")

            store.update_work_unit("WU-03", "verify", "bob")
            verified = store.update_work_unit("WU-03", "verify", "carol")
            self.assertEqual(verified["status"], "verified")

            created = store.create_work_unit({"title": "Audit 10 cancer generics", "offline_required": True})
            self.assertTrue(created["id"].startswith("WU-"))
            self.assertTrue(created["offline_required"])

            note = store.add_note("dev", "Pune audit", "Retail Rs 420 vs Jan Aushadhi Rs 65", True)
            self.assertEqual(note["topic"], "Pune audit")
            self.assertTrue(note["is_offline_data"])

    def test_disease_spectrum_sampling_and_sources(self) -> None:
        strat1 = diseases.sample_disease_spectrum(mode="stratified", category="all", seed=1)
        strat2 = diseases.sample_disease_spectrum(mode="stratified", category="all", seed=7)
        rare_only = diseases.sample_disease_spectrum(mode="rare_zoom", category="all", seed=1)
        all_d = diseases.sample_disease_spectrum(mode="all", category="all", seed=1)

        self.assertEqual(len(strat1["strata"]), 6)
        self.assertGreater(strat1["total_est_global_diseases"], 10000)
        self.assertLess(strat1["shown_count"], all_d["shown_count"])
        self.assertEqual(len(rare_only["strata"]), 3)
        # Different seeds should produce different rare-tail selection order/membership
        ids1 = [d["id"] for d in strat1["diseases"]]
        ids2 = [d["id"] for d in strat2["diseases"]]
        self.assertNotEqual(ids1, ids2)

        # Every curated disease must carry all 4 treatment tiers, confidence bounds, and clickable sources
        for d in all_d["diseases"]:
            self.assertLessEqual(d["prevalence_low_per_100k"], d["prevalence_per_100k"])
            self.assertGreaterEqual(d["prevalence_high_per_100k"], d["prevalence_per_100k"])
            self.assertGreater(d["data_confidence_pct"], 20)
            self.assertLessEqual(d["data_confidence_pct"], 100)
            for tier in ("historical", "first_world", "top_mic_hospital", "no_option_area"):
                self.assertIn(tier, d["treatments"])
                self.assertTrue(d["treatments"][tier]["regimen"])
            self.assertTrue(d["sources"]["icd11_url"].startswith("https://"))
            self.assertTrue(d["sources"]["epi_url"].startswith("https://"))
            self.assertTrue(d["sources"]["clinical_trials_url"].startswith("https://"))

    def test_granular_lifecycle_robotics_secrets_and_n1(self) -> None:
        sm = lifecycle.compute_lifecycle_model("small_molecule", "imatinib_case")
        gene = lifecycle.compute_lifecycle_model("gene_crispr", "casgevy_case")
        n1 = lifecycle.compute_lifecycle_model("aso_amateur_n1", "milasen_case")

        self.assertEqual(len(sm["stages"]), 10)
        self.assertEqual(sm["summary"]["total_subtasks"], 40)
        # Must include Phase 4 continuous logging stage
        self.assertEqual(sm["stages"][-1]["id"], "S10")
        # Gene/CRISPR must have lower manufacturing robotics readiness than oral small molecule
        sm_s09 = next(s for s in sm["stages"] if s["id"] == "S09")
        gene_s09 = next(s for s in gene["stages"] if s["id"] == "S09")
        self.assertGreater(sm_s09["avg_robotics"], gene_s09["avg_robotics"])
        # N-of-1 pathway must have dramatically lower headline cost than standard pharma
        self.assertLess(n1["summary"]["total_headline_m"], 10.0)
        self.assertGreater(sm["summary"]["total_headline_m"], 1500.0)
        # Trade secrets, form factors, 17 concrete drugs, and 10 stage guide narratives tracked
        self.assertGreaterEqual(sm["summary"]["trade_secret_count"], 7)
        self.assertGreaterEqual(len(sm["form_factors"]), 8)
        self.assertGreaterEqual(len(sm["examples"]), 17)
        for s in sm["stages"]:
            self.assertTrue(s.get("guide_narrative"))
            self.assertTrue(s.get("guide_why_hard"))
            self.assertTrue(s.get("gate_label"))

    def test_archaeology_price_floors_and_diffusion(self) -> None:
        all_arch = archaeology.build_archaeology_payload("all")
        self.assertGreaterEqual(all_arch["shown_items"], 12)
        by_id = {x["id"]: x for x in all_arch["items"]}
        # Penicillin & HIV ART must show >99% collapse from novelty peak to LMIC price
        self.assertGreater(by_id["penicillin"]["peak_to_lmic_drop_pct"], 99.0)
        self.assertGreater(by_id["hiv_art_arch"]["peak_to_lmic_drop_pct"], 99.0)
        # Physical floor must never exceed novelty peak
        for item in all_arch["items"]:
            self.assertLessEqual(item["physical_floor_usd"], item["novelty_peak_usd"])
            self.assertGreaterEqual(len(item["price_curve"]), 3)
            self.assertGreaterEqual(len(item["diffusion_curve"]), 3)
            self.assertGreaterEqual(len(item["sources"]), 2)

    def test_ultrarare_100k_paradox_and_ai_90pct(self) -> None:
        zolg = ultrarare.compute_ultrarare_model("zolgensma_ur", 100000, 90, 0)
        casg = ultrarare.compute_ultrarare_model("casgevy_ur", 100000, 90, 0)
        # Casgevy at $100k is strictly below marginal ex-vivo CoGS ($280k)!
        self.assertTrue(casg["at_test_price"]["below_cogs"])
        # Cutting discovery 90% alone must cut total portfolio cost by <35% (Amdahl reality)
        self.assertGreater(zolg["ai_90pct_test"]["total_cost_reduction_pct"], 18.0)
        self.assertLess(zolg["ai_90pct_test"]["total_cost_reduction_pct"], 32.0)

    def test_trials_min_cohort_power_and_safety_floor(self) -> None:
        base = trials.compute_trial_power(effect_size_d=0.35, alphagenome_enrichment=0.0, ai_procova_r2=0.0, bayesian_borrowing_pct=0.0)
        ai = trials.compute_trial_power(effect_size_d=0.35, alphagenome_enrichment=0.8, ai_procova_r2=0.5, bayesian_borrowing_pct=30.0)
        # AI + AlphaGenome must drastically reduce required Phase III N
        self.assertLess(ai["phases"][2]["n_ai"], base["phases"][2]["n_baseline"])
        # High effect size + AI should trigger the Rule-of-Three / ICH E1 safety floor binding flag
        small_n = trials.compute_trial_power(effect_size_d=0.80, alphagenome_enrichment=0.8, ai_procova_r2=0.6, bayesian_borrowing_pct=30.0, rare_lethal_override=False)
        self.assertTrue(small_n["summary"]["safety_floor_binding"])
        self.assertEqual(len(base["substeps"]), 16)
        self.assertGreaterEqual(len(base["alphagenome_fit"]), 6)

    def test_global_trials_mrct_and_bilateral_counterexamples(self) -> None:
        mrct = globaltrials.compute_global_trial_portfolio(1200, 35, 35, 15, 15, False)
        single_lmic = globaltrials.compute_global_trial_portfolio(1200, 0, 60, 40, 0, True)
        # Blended MRCT saves >35% vs US-only AND stays high FDA acceptability
        self.assertGreater(mrct["portfolio"]["savings_pct"], 35.0)
        self.assertGreaterEqual(mrct["portfolio"]["fda_score"], 85)
        # 0% HIC triggers the Sintilimab rejection warning (<35 score)
        self.assertLess(single_lmic["portfolio"]["fda_score"], 35)
        # Must include bilateral counter-examples in BOTH directions!
        verdicts = {c["verdict"] for c in mrct["cases"]}
        self.assertIn("transferred_cleanly", verdicts)
        self.assertIn("broke_generalizability", verdicts)
        self.assertIn("regulatory_rejection", verdicts)
        self.assertGreaterEqual(len(mrct["pgx_matrix"]), 8)

    def test_gp_bridge_bayesian_update_and_guardrails(self) -> None:
        # Before human physical palpation, AI pre-visit prior for David guesses Gastroenteritis!
        pre = gpbridge.simulate_interaction("david_touch_override", "mbbs_india", [], [])
        self.assertEqual(pre["top_diagnosis"]["id"], "gastroenteritis")
        self.assertFalse(pre["red_flag_fired"])
        # After human touch exam (McBurney's guarding + rebound), Appendicitis MUST jump to #1 and fire red-flag lockout!
        post = gpbridge.simulate_interaction("david_touch_override", "mbbs_india", ["hb_mcburney", "hb_gait_eyeball"], ["ct_poc_wbc_crp"])
        self.assertEqual(post["top_diagnosis"]["id"], "appendicitis")
        self.assertGreater(post["top_diagnosis"]["posterior_pct"], 85.0)
        self.assertTrue(post["red_flag_fired"])
        # Throughput model must show meaningful lift from routine triage delegation
        self.assertGreater(post["throughput"]["throughput_lift_pct"], 40.0)
        self.assertGreaterEqual(post["throughput"]["routine_triage_share_pct"], 55)


    def test_affordability_uses_local_prices(self) -> None:
        local = engine.compute_affordability(11600, 0.20, 0.5, "semaglutide")
        uniform = engine.compute_affordability(11600, 0.20, 0.5, "semaglutide", "uniform")
        self.assertEqual(local["pricing_mode"], "local")
        loc = {c["iso"]: c for c in local["countries"]}
        uni = {c["iso"]: c for c in uniform["countries"]}
        # India pays its own ~$1,400 local price, not the US price
        self.assertEqual(loc["IND"]["price_used_usd"], 1400.0)
        self.assertEqual(loc["IND"]["price_source"], "local")
        self.assertLess(loc["IND"]["excluded_pct"], uni["IND"]["excluded_pct"])
        # Countries with no local price are left out of the totals, not given a guessed price
        self.assertEqual(loc["JPN"]["price_source"], "missing")
        self.assertIsNone(loc["JPN"]["excluded_m"])
        covered = sum(c["pop_m"] for c in local["countries"] if c["price_source"] == "local")
        self.assertAlmostEqual(local["total_modeled_pop_m"], covered, delta=0.2)
        # No extrapolation to the world population
        self.assertNotIn("global_extrapolated_excluded_bn", local)
        self.assertLessEqual(local["total_excluded_m"], local["total_modeled_pop_m"])
        with self.assertRaises(ValueError):
            engine.compute_affordability(100, 0.2, 0.5, "no_such_drug")

    def test_bottleneck_baseline_calibrated_to_paul_2010(self) -> None:
        base = engine.compute_ai_bottleneck(0.0, 0.0, 0.11)["baseline"]
        # Paul et al. 2010: $873M out-of-pocket, ~$1.78B capitalised (11%), 13.5 years per launch
        self.assertAlmostEqual(base["total_years"], 13.5, delta=0.3)
        self.assertAlmostEqual(base["total_oop_per_nme_m"], 873, delta=30)
        self.assertAlmostEqual(base["total_cap_per_nme_m"], 1778, delta=120)
        # With strong AI discovery, the remaining bottleneck must be clinical, not discovery
        ai = engine.compute_ai_bottleneck(0.85, 0.0)
        self.assertIn("Phase", ai["delta"]["dominant_bottleneck"])

    def test_gp_bridge_ida_case_requires_gi_workup(self) -> None:
        d = gpbridge.simulate_interaction("meera_ckd_drift", "mbbs_india", [], [])
        names = " ".join(p["name"] for p in d["posteriors"])
        self.assertNotIn("B12", names)  # B12 deficiency is macrocytic; this anaemia is microcytic
        self.assertNotIn("Simple Nutritional", names)
        self.assertIn("H6_MANDATORY_WORKUP", [h["id"] for h in d["harness_states"]])

    def test_public_tunnel_writes_need_token(self) -> None:
        import json as _json
        import tempfile
        import threading
        import urllib.error
        import urllib.request

        from medicineatlas import server

        with tempfile.TemporaryDirectory() as tmp:
            store = engine.AtlasStore(Path(tmp) / "t.db")
            httpd = server.MedicineAtlasServer(("127.0.0.1", 0), store)
            httpd.write_token = "test-token"
            port = httpd.server_address[1]
            t = threading.Thread(target=httpd.serve_forever, daemon=True)
            t.start()
            try:
                body = _json.dumps({"author": "t", "topic": "t", "body": "x"}).encode()

                def post(headers):
                    req = urllib.request.Request(
                        f"http://127.0.0.1:{port}/api/notes", data=body, method="POST",
                        headers={"Content-Type": "application/json", **headers},
                    )
                    try:
                        with urllib.request.urlopen(req) as r:
                            return r.status
                    except urllib.error.HTTPError as e:
                        return e.code

                self.assertEqual(post({"Cf-Connecting-Ip": "203.0.113.9"}), 403)
                self.assertEqual(post({"Cf-Connecting-Ip": "203.0.113.9", "X-Atlas-Token": "wrong"}), 403)
                self.assertEqual(post({"Cf-Connecting-Ip": "203.0.113.9", "X-Atlas-Token": "test-token"}), 201)
                self.assertEqual(post({}), 201)  # direct local request
            finally:
                httpd.shutdown()
                httpd.server_close()


    def test_provenance_every_value_tagged_and_checked_values_cited(self) -> None:
        from medicineatlas import provenance

        prov = engine.get_provenance()
        recs = prov["records"]
        self.assertGreater(len(recs), 300)
        for r in recs:
            self.assertIn(r["status"], provenance.STATUSES, r["id"])
            if r["status"] in ("sourced", "derived"):
                self.assertTrue(r["source"] and r["as_of"], f"{r['id']} is {r['status']} without source/as_of")
            if r["status"] == "derived":
                self.assertTrue(r["method"], f"{r['id']} is derived without a method")
        # Every price of a drug that has never been sold must be flagged hypothetical
        for r in recs:
            if r["key"] in ("rentosertib", "dsp1181") and r["field"].startswith("prices_usd_yr"):
                self.assertEqual(r["status"], "hypothetical")
        # Scenario multipliers are assumptions, Paul et al. baselines are sourced
        by_id = {r["id"]: r for r in recs}
        self.assertEqual(by_id["clinical_phases.phase2.ai_pass_boost"]["status"], "assumption")
        self.assertEqual(by_id["clinical_phases.phase2.pass_prob"]["status"], "sourced")

    def test_provenance_overlay_matches_snapshot(self) -> None:
        from medicineatlas import provenance

        snap = provenance.load_snapshot()
        if not snap:
            self.skipTest("no data/sources/sources_snapshot.json (run scripts/fetch_sources.py)")
        recs = {r["id"]: r for r in engine.get_provenance()["records"]}
        ind = {c["iso"]: c for c in catalog.COUNTRIES}["IND"]
        r = recs["countries.IND.median_hh_income_usd"]
        self.assertEqual(r["status"], "derived")
        self.assertEqual(ind["median_hh_income_usd"], r["value"])
        lo, hi = r["range"]
        self.assertLess(lo, r["value"])
        self.assertGreater(hi, r["value"])
        # Population is the World Bank figure, within 0.1M after rounding
        self.assertAlmostEqual(ind["pop_m"], snap["countries"]["IND"]["pop"]["value"] / 1e6, delta=0.1)
        # US metformin price is derived from NADAC and is far below the seed value
        met = recs["medicines.metformin.prices_usd_yr.USA"]
        self.assertEqual(met["status"], "derived")
        self.assertLess(met["value"], met["seed_value"])


    def test_drugatlas_spec_and_built_data(self) -> None:
        import json as _json

        from medicineatlas import drugatlas_spec, provenance

        self.assertEqual(len(drugatlas_spec.MOLECULES), 50)
        path = Path(__file__).resolve().parent.parent / "data" / "drugatlas" / "drugatlas.json"
        if not path.is_file():
            self.skipTest("drug atlas not built (run scripts/build_drugatlas.py)")
        d = _json.loads(path.read_text())
        self.assertEqual(len(d["molecules"]), 50)
        for m in d["molecules"]:
            for sec, fields in m["src"].items():
                for name, f in fields.items():
                    if not isinstance(f, dict) or "status" not in f:
                        continue
                    self.assertIn(f["status"], provenance.STATUSES, f"{m['id']}.{sec}.{name}")
                    if f["status"] in ("sourced", "derived") and f["value"] not in (None, [], {}):
                        self.assertTrue(f["source"], f"{m['id']}.{sec}.{name} has no source")
        by = {m["id"]: m for m in d["molecules"]}
        # Gliclazide is on the WHO list but has no US application: the atlas must say so, not invent one
        g = by["gliclazide"]["src"]["fda"]["applications"]["value"]
        self.assertEqual(g["NDA"] + g["ANDA"] + g["BLA"], 0)
        # Word-boundary matching: prednisolone must not match Methylprednisolone
        self.assertNotIn("Methylprednisolone", by["prednisolone"]["src"]["india"]["cdsco_first"]["note"] or "")

    def test_drugatlas_india_price_import(self) -> None:
        import csv as _csv
        import importlib.util
        import tempfile

        spec = importlib.util.spec_from_file_location("build_drugatlas", Path(__file__).resolve().parent.parent / "scripts" / "build_drugatlas.py")
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        with tempfile.TemporaryDirectory() as tmp:
            inc = Path(tmp) / "data" / "drugatlas" / "incoming"
            inc.mkdir(parents=True)
            with open(inc / "india_prices.csv", "w", newline="") as fh:
                w = _csv.DictWriter(fh, fieldnames=["id", "source", "product_or_formulation", "strength", "pack_size", "price_inr", "price_basis",
                                                     "unit_price_inr", "notification_or_list_date", "url", "collected_on"])
                w.writeheader()
                w.writerow({"id": "metformin", "source": "JanAushadhi", "pack_size": "10", "price_inr": "8.7", "price_basis": "per pack",
                            "url": "https://example.org/list", "collected_on": "2026-12-01"})
                w.writerow({"id": "metformin", "source": "NPPA", "unit_price_inr": "1.53", "url": "https://example.org/nppa"})
            mod.ROOT = Path(tmp)
            rows = mod.load_india_prices()
            f = mod.india_price({"id": "metformin"}, {"india_prices": rows, "inr_per_usd": 87.0, "fx_year_in": 2025})
        self.assertEqual(f["status"], "sourced")
        self.assertAlmostEqual(f["value"], 0.87 / 87.0, places=4)  # Jan Aushadhi preferred, per-pack price divided by pack
        self.assertIn("NPPA", f["note"])

    def test_drugatlas_api_routes(self) -> None:
        import json as _json
        import tempfile
        import threading
        import urllib.request

        from medicineatlas import server

        if not server.DRUGATLAS_PATH.is_file():
            self.skipTest("drug atlas not built")
        with tempfile.TemporaryDirectory() as tmp:
            httpd = server.MedicineAtlasServer(("127.0.0.1", 0), engine.AtlasStore(Path(tmp) / "t.db"))
            port = httpd.server_address[1]
            threading.Thread(target=httpd.serve_forever, daemon=True).start()
            try:
                with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/drug/metformin") as r:
                    d = _json.load(r)
                self.assertEqual(d["molecule"]["id"], "metformin")
                self.assertEqual(len(d["index"]), 50)
                for route in ("/drugs", "/drug/metformin"):
                    with urllib.request.urlopen(f"http://127.0.0.1:{port}{route}") as r:
                        self.assertIn(b"drugatlas_common.js", r.read())
            finally:
                httpd.shutdown()
                httpd.server_close()

    def test_trial_playback_content(self) -> None:
        from medicineatlas import trial_playback as tp

        d = tp.payload()
        acts = {a["id"] for a in d["acts"]}
        phases = {p["id"] for p in d["phases"]} | {"market"}
        ids = [s["id"] for s in d["steps"]]
        self.assertEqual(len(ids), len(set(ids)))
        self.assertGreaterEqual(len(ids), 30)
        for s in d["steps"]:
            self.assertIn(s["act"], acts, s["id"])
            self.assertIn(s["phase"], phases, s["id"])
            self.assertIn(s["scene"], tp.SCENES, s["id"])
            for k in ("title", "what", "why", "who", "question"):
                self.assertTrue(s.get(k), (s["id"], k))
            self.assertTrue(s["question"]["q"] and s["question"]["a"])
            for r in s.get("rules", []):
                self.assertTrue(r["url"].startswith("https://"), r)
            for n in s.get("numbers", []):
                self.assertIn(n["status"], ("sourced", "derived", "estimate", "assumption", "hypothetical"))
            if s["scene"] == "regclock":
                self.assertIn(s["clock"], d["reg_clocks"])
        # every act has at least one step, in order
        self.assertEqual([a["id"] for a in d["acts"]], list(dict.fromkeys(s["act"] for s in d["steps"])))
        # the sample-size step's 247 per arm follows from the simulation's design assumptions
        sim = d["sim"]
        p1, p2 = sim["control_risk"], sim["treated_risk"]
        n = (1.959964 + 0.841621) ** 2 * (p1 * (1 - p1) + p2 * (1 - p2)) / (p1 - p2) ** 2
        self.assertEqual(round(n), 247)
        self.assertGreaterEqual(sim["per_arm"], n)

    def test_playback_series_content(self) -> None:
        from medicineatlas import playbacks, pb_pricing, pb_signal

        scenes = {"list", "lanes", "bars", "timeline", "pkcurve", "beci", "ceiling", "prr"}
        for slug, mod in playbacks.PLAYBACKS.items():
            d = mod.payload()
            self.assertEqual(d["meta"]["slug"], slug)
            acts = [a["id"] for a in d["acts"]]
            self.assertEqual(acts, list(dict.fromkeys(s["act"] for s in d["steps"])), slug)
            ids = [s["id"] for s in d["steps"]]
            self.assertEqual(len(ids), len(set(ids)), slug)
            for s in d["steps"]:
                for k in ("title", "what", "why", "who", "question", "scene"):
                    self.assertTrue(s.get(k), (slug, s["id"], k))
                if slug != "trial":
                    self.assertIn(s["scene"], scenes, (slug, s["id"]))
                    if s["scene"] in ("list", "lanes", "bars", "timeline"):
                        self.assertIn(s["scene"], s, (slug, s["id"]))
                for r in s.get("rules", []):
                    self.assertTrue(r["url"].startswith("https://"))
                for n in s.get("numbers", []) + s.get("bars", {}).get("items", []) + s.get("timeline", {}).get("spans", []):
                    self.assertIn(n["status"], ("sourced", "derived", "estimate", "assumption", "hypothetical"))
            stat = dict(d["meta"].get("stats", []))
            if "Steps" in stat:
                self.assertTrue(stat["Steps"].startswith(f"{len(ids)} in {len(acts)} acts"), slug)
        # worked examples match the text
        c = pb_pricing.CEILING
        inc = [b["ptr"] for b in c["brands"] if b["share"] >= c["threshold_share"]]
        avg = sum(inc) / len(inc)
        self.assertEqual(f"{avg:.2f}", "17.73")
        self.assertEqual(f"{avg * 1.16:.2f}", "20.56")
        p = pb_signal.PRR
        self.assertAlmostEqual((p["a"] / (p["a"] + p["b"])) / (p["c"] / (p["c"] + p["d"])), 16.0)

    def test_trial_playback_routes(self) -> None:
        import json as _json
        import tempfile
        import threading
        import urllib.request

        from medicineatlas import server

        with tempfile.TemporaryDirectory() as tmp:
            httpd = server.MedicineAtlasServer(("127.0.0.1", 0), engine.AtlasStore(Path(tmp) / "t.db"))
            port = httpd.server_address[1]
            threading.Thread(target=httpd.serve_forever, daemon=True).start()
            try:
                with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/trial-playback") as r:
                    self.assertGreaterEqual(len(_json.load(r)["steps"]), 30)
                for route in ("/trial-playback", "/sub/trial-playback/", "/playback/india-pricing"):
                    with urllib.request.urlopen(f"http://127.0.0.1:{port}{route}") as r:
                        self.assertIn(b"playback_app.js", r.read())
                with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/playbacks") as r:
                    self.assertEqual(len(_json.load(r)["playbacks"]), 5)
                try:
                    urllib.request.urlopen(f"http://127.0.0.1:{port}/api/playback/nope")
                    self.fail("unknown playback should 404")
                except urllib.error.HTTPError as e:
                    self.assertEqual(e.code, 404)
            finally:
                httpd.shutdown()
                httpd.server_close()

    def test_disability_tech_content_and_routes(self) -> None:
        import json as _json
        import threading
        import urllib.request

        from medicineatlas import disability_tech as dt, server

        p = dt.payload()
        rungs = {r["id"] for r in p["rungs"]}
        doms = {d["id"] for d in p["domains"]}
        self.assertEqual(doms, {"vision", "hearing", "locomotor"})
        ids = [m["id"] for m in p["milestones"]]
        self.assertEqual(len(ids), len(set(ids)))
        for m in p["milestones"]:
            self.assertIn(m["domain"], doms, m["name"])
            self.assertIn(m["rung"], rungs, m["name"])
            self.assertIn(m["basis"], {"sourced", "reported", "editorial", "history"}, m["name"])
            if m["basis"] == "sourced":
                self.assertTrue(m["src"].startswith("https://"), m["name"])
            if m["status"] == "future":
                # every expectation is labelled as judgement and carries a plausible range
                self.assertIn(m["basis"], {"editorial", "sourced"}, m["name"])
                self.assertLessEqual(m["y_lo"], m["y"], m["name"])
                self.assertLessEqual(m["y"], m["y_hi"], m["name"])
                self.assertIn("conf", m)
        for d in doms:  # each domain spans past, now and future
            self.assertEqual({m["status"] for m in p["milestones"] if m["domain"] == d}, {"past", "now", "future"})
            self.assertTrue(p["eras"][d]["unsolved"])
        for c in p["conditions"]:
            self.assertEqual(set(c["cells"]), rungs)
            for cell in c["cells"].values():
                if cell:
                    self.assertTrue(0 <= cell["v26"] <= cell["v35"] <= 4, c["name"])
        counts = [x["n"] for x in p["neuralink"]["count"]]
        self.assertEqual(counts, sorted(counts))
        with tempfile.TemporaryDirectory() as tmp:
            httpd = server.MedicineAtlasServer(("127.0.0.1", 0), engine.AtlasStore(Path(tmp) / "t.db"))
            port = httpd.server_address[1]
            threading.Thread(target=httpd.serve_forever, daemon=True).start()
            try:
                with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/disability-tech") as r:
                    self.assertEqual(len(_json.load(r)["milestones"]), len(ids))
                for route in ("/disability-tech", "/sub/disability-tech/"):
                    with urllib.request.urlopen(f"http://127.0.0.1:{port}{route}") as r:
                        self.assertIn(b"disability_app.js", r.read())
            finally:
                httpd.shutdown()
                httpd.server_close()

    def test_pharmafin_ledger_and_routes(self) -> None:
        import json as _json
        import threading
        import urllib.request

        from medicineatlas import pharmafin, server

        p = pharmafin.payload()
        self.assertIsNotNone(p, "run scripts/fetch_pharmafin.py first")
        self.assertEqual({c["id"] for c in p["companies"]}, {"pfizer", "merck", "abbvie", "lilly"})
        for c in p["companies"]:
            for y, r in c["years"].items():
                for k in ("rev", "cogs", "sga", "rd_line", "rd_internal", "rd_headline", "pretax", "ni"):
                    self.assertIn(k, r, f"{c['id']} {y} {k}")
                # headline R&D = in-house (excl. acquired IPR&D) + acquired IPR&D, whatever the company's presentation
                self.assertAlmostEqual(r["rd_headline"]["v"], r["rd_internal"]["v"] + r["iprd"]["v"], places=6)
                for k, v in r.items():
                    self.assertIn(v["basis"], {"sourced", "derived", "reported"}, f"{c['id']} {y} {k}")
                    if v["basis"] == "sourced":
                        self.assertRegex(v["accn"], r"^\d{10}-\d{2}-\d{6}$")
                self.assertGreater(r["rev"]["v"], r["rd_internal"]["v"])
        merck = next(c for c in p["companies"] if c["id"] == "merck")
        self.assertEqual(merck["years"]["2023"]["upfront_in_rd"]["v"], 5.5)  # Daiichi Sankyo, inside Merck's R&D line
        self.assertGreater(merck["years"]["2023"]["rd_headline"]["v"], 30)
        for s in p["scenarios"]:
            self.assertEqual(sum(s["mix"].values()), 100, s["id"])
            self.assertEqual(set(s["mix"]), {d["id"] for d in p["destinations"]})
        for a in p["assumptions"].values():
            self.assertTrue(a["min"] <= a["default"] <= a["max"])
        with tempfile.TemporaryDirectory() as tmp:
            httpd = server.MedicineAtlasServer(("127.0.0.1", 0), engine.AtlasStore(Path(tmp) / "t.db"))
            port = httpd.server_address[1]
            threading.Thread(target=httpd.serve_forever, daemon=True).start()
            try:
                with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/pharma-rd") as r:
                    self.assertEqual(len(_json.load(r)["companies"]), 4)
                for route in ("/pharma-rd", "/sub/pharma-rd/"):
                    with urllib.request.urlopen(f"http://127.0.0.1:{port}{route}") as r:
                        self.assertIn(b"pharma_app.js", r.read())
            finally:
                httpd.shutdown()
                httpd.server_close()

    def test_pipeline_candidates_and_routes(self) -> None:
        import json as _json
        import threading
        import urllib.request

        from medicineatlas import pipeline, server

        p = pipeline.payload()
        self.assertIsNotNone(p, "run scripts/fetch_pipeline.py first")
        self.assertEqual({c["id"] for c in p["companies"]}, {"pfizer", "merck", "abbvie", "lilly"})
        allcodes = {}
        for c in p["companies"]:
            codes = set()
            for x in c["candidates"]:
                self.assertIn(x["status"], {"approved", "discontinued", "active"})
                self.assertGreaterEqual(x["cost_usd"], 0)
                self.assertNotIn(x["code"], codes)  # aliases merged, no duplicate rows
                codes.add(x["code"])
                for k in [x["code"], *x["aliases"]]:
                    allcodes[(c["id"], k)] = x
                if x["status"] == "approved":
                    self.assertIsNotNone(x["approval"])
            for prod in c["products"]:  # every product-code link points at a real candidate
                for k in prod["codes"]:
                    self.assertIn((c["id"], k), allcodes, f"{prod['name']} -> {k}")
        # well-known anchors
        self.assertEqual(allcodes[("merck", "MK-3475")]["status"], "approved")
        self.assertIn("SCH-900475", allcodes[("merck", "MK-3475")]["aliases"] + [allcodes[("merck", "MK-3475")]["code"]])
        self.assertEqual(allcodes[("pfizer", "CP-690550")]["inn"], "tofacitinib")
        self.assertEqual(allcodes[("pfizer", "CP-526555")]["approval"]["year"], 2006)  # NDA, not a later generic
        self.assertEqual(allcodes[("lilly", "LY-2062430")]["status"], "discontinued")  # solanezumab
        self.assertEqual([m["x"] for m in p["multipliers"]], [1.0, 1.7, 2.8])
        with tempfile.TemporaryDirectory() as tmp:
            httpd = server.MedicineAtlasServer(("127.0.0.1", 0), engine.AtlasStore(Path(tmp) / "t.db"))
            port = httpd.server_address[1]
            threading.Thread(target=httpd.serve_forever, daemon=True).start()
            try:
                with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/pipeline") as r:
                    self.assertEqual(len(_json.load(r)["companies"]), 4)
                for route in ("/pipeline", "/sub/pipeline/"):
                    with urllib.request.urlopen(f"http://127.0.0.1:{port}{route}") as r:
                        self.assertIn(b"pipeline_app.js", r.read())
            finally:
                httpd.shutdown()
                httpd.server_close()

    def test_med_school_content_and_routes(self) -> None:
        import threading
        import urllib.request

        from medicineatlas import meded, server

        p = meded.payload()
        types = {t["id"] for t in p["types"]}
        stages = {s["id"] for s in p["stages"]}
        self.assertEqual({r["id"] for r in p["roads"]}, {"india", "us", "uk"})
        for r in p["roads"]:
            ends = [seg["b"] for seg in r["segments"]]
            self.assertEqual(ends, sorted(ends), r["id"])  # segments in time order
            for seg in r["segments"]:
                self.assertIn(seg["stage"], stages)
                self.assertLess(seg["a"], seg["b"])
        india = next(r for r in p["roads"] if r["id"] == "india")
        self.assertEqual(india["segments"][3]["b"], 5.5)  # 4.5-year MBBS + 1-year internship
        for s in p["subjects"]:
            self.assertEqual(len(s["w"]), len(p["phases"]), s["name"])
            self.assertTrue(all(0 <= w <= 3 for w in s["w"]))
            self.assertTrue(s["eg"])
        ids = [s["id"] for s in p["specialties"]]
        self.assertEqual(len(ids), len(set(ids)))
        self.assertEqual({s["type"] for s in p["specialties"]}, types)  # every type has members
        for s in p["specialties"]:
            self.assertTrue(0 <= s["x"] <= 10 and 0 <= s["y"] <= 10, s["id"])
            self.assertEqual(set(s["case"]), {"who", "think", "do", "lesson"})
            self.assertGreaterEqual(s["us"][0], 3)
        with tempfile.TemporaryDirectory() as tmp:
            httpd = server.MedicineAtlasServer(("127.0.0.1", 0), engine.AtlasStore(Path(tmp) / "t.db"))
            port = httpd.server_address[1]
            threading.Thread(target=httpd.serve_forever, daemon=True).start()
            try:
                for route in ("/med-school", "/sub/med-school/"):
                    with urllib.request.urlopen(f"http://127.0.0.1:{port}{route}") as r:
                        self.assertIn(b"medschool_app.js", r.read())
                with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/med-school") as r:
                    self.assertIn(b"specialties", r.read())
            finally:
                httpd.shutdown()
                httpd.server_close()

    def test_hospital_sim_calibration_and_routes(self) -> None:
        import threading
        import urllib.request

        from medicineatlas import hospitalsim as h, server

        sim = {p["id"]: h.simulate(p["v"]) for p in h.PRESETS}
        # corners land near the published anchors
        self.assertTrue(1500 <= sim["frugal"]["price"] <= 3000, sim["frugal"]["price"])           # Narayana ≈ $2,000
        self.assertTrue(35000 <= sim["us_community"]["price"] <= 55000)                           # Medicare ≈ $41–44k
        self.assertTrue(60000 <= sim["premium"]["price"] <= 120000)                               # commercial median $57–75k, billed ≈$120k
        self.assertTrue(3 * 1e5 / 88 <= sim["india_premium"]["price"] <= 7 * 1e5 / 88)          # Indian corporate ≈ ₹3–7 lakh
        prem = sim["premium"]
        self.assertAlmostEqual(sum(st["admin"] for st in prem["stages"]) / prem["cost"], 0.25, delta=0.03)  # US admin ≈25%
        # price rises monotonically along the master slider; mortality stays in a plausible band
        prices = [h.simulate({k: x / 10 for k in "tepaw"})["price"] for x in range(11)]
        self.assertEqual(prices, sorted(prices))
        for r in sim.values():
            self.assertTrue(1.0 < r["mortality"] < 3.0)
            self.assertAlmostEqual(r["cost"], sum(st["cost"] for st in r["stages"]), places=6)
        # wages alone explain a large share: same frugal process at US wages costs several times more
        self.assertGreater(sim["frugal_us"]["cost"] / sim["frugal"]["cost"], 4)
        with tempfile.TemporaryDirectory() as tmp:
            httpd = server.MedicineAtlasServer(("127.0.0.1", 0), engine.AtlasStore(Path(tmp) / "t.db"))
            port = httpd.server_address[1]
            threading.Thread(target=httpd.serve_forever, daemon=True).start()
            try:
                for route in ("/hospital-sim", "/sub/hospital-sim/"):
                    with urllib.request.urlopen(f"http://127.0.0.1:{port}{route}") as r:
                        self.assertIn(b"hospitalsim_app.js", r.read())
                with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/hospital-sim") as r:
                    self.assertIn(b"overhead_share", r.read())
            finally:
                httpd.shutdown()
                httpd.server_close()

    def test_hospital_coo_simulation_and_routes(self) -> None:
        import json as _json
        import threading
        import urllib.request

        from medicineatlas import hospitalcoo as H, server

        k0 = H.kpis("e0r0d0")
        # a busy but functioning hospital
        self.assertTrue(2500 <= k0["ed_arrivals"] <= 3800)
        self.assertTrue(5 <= k0["door_to_doctor_median"] <= 45)
        self.assertTrue(70 <= k0["ed_4h_pct"] <= 99)
        self.assertTrue(0 < k0["late_tasks_pct"] < 40)
        # each COO lever moves its own metric the right way
        self.assertLess(H.kpis("e1r0d0")["lwbs"], k0["lwbs"])
        self.assertLess(H.kpis("e0r1d0")["rrt_calls"], k0["rrt_calls"])
        k_d = H.kpis("e0r0d1")
        self.assertLess(k_d["elective_cancelled"], k0["elective_cancelled"])
        self.assertGreater(k_d["discharges_before_noon_pct"], k0["discharges_before_noon_pct"])
        # deterministic: same scenario, same month — also across processes with different hash seeds
        import os
        import subprocess
        import sys as _sys
        code = "import json;from medicineatlas import hospitalcoo as H;print(json.dumps(H.kpis('e0r0d0'), sort_keys=True))"
        outs = {subprocess.run([_sys.executable, "-c", code], capture_output=True, text=True, cwd=str(Path(__file__).resolve().parents[1]),
                               env={**os.environ, "PYTHONHASHSEED": hs}).stdout for hs in ("1", "2")}
        self.assertEqual(len(outs), 1, "simulation differs between processes")
        self.assertEqual(_json.loads(outs.pop()), _json.loads(_json.dumps(k0)))
        # records are internally consistent
        s = H.run("e0r0d0")
        beds = {u["id"]: u["beds"] for u in H.UNITS if u["kind"] != "ed"}
        snap = H.snapshot("e0r0d0", 12 * H.DAY + 600)
        for u, n in beds.items():
            occupied = [b["bed"] for b in snap["beds"] if b["unit"] == u]
            self.assertLessEqual(len(occupied), n)
            self.assertEqual(len(occupied), len(set(occupied)), u)  # no bed holds two patients
        for st in s.staff.values():
            sh = sorted(s.shifts.get(st["id"], []))
            for a, b in zip(sh, sh[1:]):
                self.assertGreaterEqual(b[0] - a[1], 11 * 60 - 1, st["id"])  # at least 11 h rest between shifts
        pid = next(p["id"] for p in s.patients.values() if p.get("admit_t", -1) > 0 and p.get("discharge_t"))
        rec = H.patient("e0r0d0", pid)
        ts = [e["t"] for e in rec["events"]]
        self.assertEqual(ts, sorted(ts))
        self.assertEqual([v["t"] for v in rec["vitals"]], sorted(v["t"] for v in rec["vitals"]))
        self.assertTrue(rec["nurses"])
        with tempfile.TemporaryDirectory() as tmp:
            httpd = server.MedicineAtlasServer(("127.0.0.1", 0), engine.AtlasStore(Path(tmp) / "t.db"))
            port = httpd.server_address[1]
            threading.Thread(target=httpd.serve_forever, daemon=True).start()
            try:
                base = f"http://127.0.0.1:{port}"
                with urllib.request.urlopen(f"{base}/hospital-coo") as r:
                    self.assertIn(b"hospitalcoo_app.js", r.read())
                with urllib.request.urlopen(f"{base}/api/coo/snapshot?sc=e0r0d0&t=20000") as r:
                    self.assertIn("beds", _json.load(r))
                with urllib.request.urlopen(f"{base}/api/coo/patient/{pid}") as r:
                    self.assertEqual(_json.load(r)["id"], pid)
                for bad in ("/api/coo/meta?sc=x1", "/api/coo/patient/P1"):
                    try:
                        urllib.request.urlopen(base + bad)
                        self.fail(bad)
                    except urllib.error.HTTPError as e:
                        self.assertIn(e.code, (400, 404))
            finally:
                httpd.shutdown()
                httpd.server_close()

    def test_roleplay_scripts_and_routes(self) -> None:
        import json as _json
        import threading
        import urllib.request

        from medicineatlas import roleplay as RP, server

        cat = RP.catalogue()
        self.assertEqual(set(cat), {"nurse", "ed", "night", "patient"})
        for role, lst in cat.items():
            self.assertGreaterEqual(len(lst), 3, role)
            for x in lst:
                sc = RP.script(x["id"])
                self.assertIsNotNone(sc, x["id"])
                if role == "patient":
                    ts = [st["t"] for st in sc["steps"]]
                    self.assertEqual(ts, sorted(ts))
                    continue
                ids = [it["id"] for it in sc["items"]]
                self.assertEqual(len(ids), len(set(ids)), x["id"])
                for it in sc["items"]:
                    self.assertIn(it["prio"], RP.PRIO)
                    self.assertGreater(it["dur"], 0)
                    self.assertLessEqual(it["arrive"], it["due"] + 1, it["id"])  # nothing is due before it appears
                    if it.get("choice"):
                        self.assertTrue(any(o["correct"] for o in it["choice"]["options"]), it["id"])
        # ED shifts are playable by one doctor (work fits in the 8-hour shift)
        for x in cat["ed"]:
            self.assertLessEqual(x["work_h"], 8.5)
        # NEWS2 thresholds
        right = lambda n: next(o["id"] for o in RP.news_choice(n)["options"] if o["correct"])
        self.assertEqual([right(n) for n in (0, 3, 5, 6, 7, 12)], ["routine", "ward", "urgent", "urgent", "emergency", "emergency"])
        self.assertIsNone(RP.script("nurse:S999:3"))
        with tempfile.TemporaryDirectory() as tmp:
            httpd = server.MedicineAtlasServer(("127.0.0.1", 0), engine.AtlasStore(Path(tmp) / "t.db"))
            port = httpd.server_address[1]
            threading.Thread(target=httpd.serve_forever, daemon=True).start()
            try:
                base = f"http://127.0.0.1:{port}"
                with urllib.request.urlopen(f"{base}/day-in-the-life") as r:
                    self.assertIn(b"dayinlife_app.js", r.read())
                with urllib.request.urlopen(f"{base}/api/roleplay/script?id={cat['nurse'][0]['id']}") as r:
                    self.assertEqual(_json.load(r)["role"], "nurse")
                try:
                    urllib.request.urlopen(f"{base}/api/roleplay/script?id=../../etc")
                    self.fail("bad id accepted")
                except urllib.error.HTTPError as e:
                    self.assertEqual(e.code, 404)
            finally:
                httpd.shutdown()
                httpd.server_close()


class TestBurdenQualityPatents(unittest.TestCase):
    """Sub-19 /burden, Sub-20 /quality and the hand-checked patent years (added 2026-12-10)."""

    def test_burden_payload(self) -> None:
        from medicineatlas import burden
        d = burden.payload()
        self.assertIsNotNone(d, "run scripts/fetch_burden.py")
        self.assertEqual(len(d["causes"]), 43)
        self.assertGreater(d["world"]["trials"], 90000)
        ind = d["countries"]["IND"]
        self.assertTrue(0.15 < ind["share_dalys"] < 0.22, ind["share_dalys"])   # India ~18% of world DALYs (WHO 2023)
        self.assertLess(ind["share_trials"], 0.05)
        gids = {g["id"] for g in d["groups"]}
        for c in d["causes"]:
            self.assertIn(c["group"], gids)
            for iso in d["countries"]:
                self.assertLessEqual(c["trials"][iso], c["trials"]["WLD"], (c["label"], iso))
                self.assertLessEqual(c["dalys"][iso]["v"], c["dalys"]["WLD"]["v"])
            self.assertAlmostEqual(c["vs_ref"], c["per_mdaly"] / d["world"]["per_mdaly"], places=9)
        rhd = next(c for c in d["causes"] if c["code"] == 1110)
        self.assertGreater(rhd["share"]["IND"]["dalys"], 0.4)
        self.assertEqual([t["y"] for t in d["trend"]], list(range(2005, 2025)))
        for e in d["events"]:
            self.assertIn(e["basis"], ("sourced", "reported"))

    def test_quality_classification_and_payload(self) -> None:
        from medicineatlas import quality as q
        self.assertEqual(q._reason("CGMP Deviations: presence of NDMA impurity"), "impurity")
        self.assertEqual(q._reason("Lack of Assurance of Sterility"), "sterile")
        self.assertEqual(q._reason("CGMP Deviations"), "cgmp")
        self.assertEqual(q._reason("Failed Dissolution Specifications"), "dissolution")
        self.assertEqual(q._firm_kind("Dr. Reddy's Laboratories, Inc.", "United States"), "india")
        self.assertEqual(q._firm_kind("Anything Ltd", "India"), "india")
        self.assertEqual(q._firm_kind("Main Street Family Pharmacy, LLC", "United States"), "notmaker")
        self.assertEqual(q._firm_kind("Pfizer Inc.", "United States"), "other")
        d = q.payload()
        self.assertIsNotNone(d, "run scripts/fetch_quality.py")
        r = d["recalls"]
        self.assertTrue(0.10 < r["india_share_of_makers"] < 0.30, r["india_share_of_makers"])
        self.assertEqual(sum(r["kinds"].values()), sum(sum(v for k, v in y.items() if k != "y") for y in r["per_year"]))
        s = d["shortages"]
        self.assertEqual(len(s["medicines"]), len({m["name"] for m in s["medicines"]}))
        self.assertTrue(0.5 < s["injectable_share"] < 0.95)
        for t in d["india_testing"]:
            self.assertTrue(0.02 < t["nsq"] / t["tested"] < 0.04, t)
            self.assertTrue(t["src"].startswith("https://"))
        ys = [x["y"] for x in d["syrups"]]
        self.assertEqual(ys, sorted(ys))
        for x in d["syrups"]:
            self.assertIn(x["basis"], ("sourced", "reported"))
            self.assertTrue(x["src"].startswith("https://"))

    def test_patent_years_checked(self) -> None:
        from medicineatlas import provenance
        for (drug, field), chk in provenance.THICKET_CHECKED.items():
            t = next(t for t in catalog.PATENT_THICKETS if t["drug_id"] == drug)
            self.assertEqual(t[field], chk["value"], (drug, field))
            self.assertTrue(chk["url"].startswith("https://"))
        recs = provenance.build_records(catalog.COUNTRIES, catalog.MEDICINES, catalog.PATENT_THICKETS, catalog.CLINICAL_PHASES)
        summ = {x["dataset"]: x for x in provenance.summarize(recs)}
        self.assertGreaterEqual(summ["patent_thickets"]["checked_pct"], 12.5)
        lantus = next(r for r in recs if r["dataset"] == "patent_thickets" and r["key"] == "insulin_glargine" and r["field"] == "us_exclusivity_yr")
        self.assertEqual((lantus["status"], lantus["seed_value"]), ("derived", 21))

    def test_orangebook_import_counts(self) -> None:
        import importlib.util
        spec = importlib.util.spec_from_file_location("import_orangebook", Path(__file__).resolve().parents[1] / "scripts" / "import_orangebook.py")
        ob = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(ob)
        txt = ("Appl_Type~Appl_No~Product_No~Patent_No~Patent_Expire_Date_Text~Drug_Substance_Flag~Drug_Product_Flag~Patent_Use_Code~Delist_Flag~Submission_Date\n"
               "N~209637~001~1~Dec 5, 2031~Y~Y~U-1~~\nN~209637~002~1~Dec 5, 2031~Y~Y~U-1~~\nN~209637~001~2~Mar 20, 2026~~Y~~~\n"
               "N~209637~001~3~Jan 1, 2033~~~U-2~~\nB~209637~001~4~Jan 1, 2040~Y~~~~\n")
        r = ob.count(txt)["semaglutide"]
        self.assertEqual((r["patents"], r["primary"], r["formulation"], r["method_of_use"], r["last_expiry"]), (3, 1, 1, 1, "Jan 1, 2033"))


if __name__ == "__main__":
    unittest.main()
