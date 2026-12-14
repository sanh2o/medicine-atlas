"""Comprehensive unit, graph, quiz, and HTTP API tests for Sub-Dashboard 21 (/medweb)."""

from __future__ import annotations

import json
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from pathlib import Path

from medicineatlas import engine, medweb, server


def _make_node(
    nid: str,
    name: str,
    inn: str,
    year: int,
    app_year: int,
    modality: str = "small_molecule",
    tclass: str = "Analgesic",
    route: str = "Oral",
    platforms: list[str] | None = None,
    doctrines: list[str] | None = None,
    us_brand: str = "",
    fr_brand: str = "",
    in_brand: str = "",
    us_loe: int | None = 2005,
    eu_loe: int | None = 2002,
    us_fgy: int | None = 2006,
    eu_fgy: int | None = 2002,
    us_drop: int | None = 85,
    originator: str = "Originator Labs",
    storage: str = "Room temperature (20–25°C)",
) -> dict:
    return {
        "id": nid,
        "name": name,
        "inn": inn,
        "chem_formula": "C9H8O4",
        "modality": modality,
        "modality_label": modality.replace("_", " ").title(),
        "therapeutic_class": tclass,
        "era": f"{(year // 10) * 10}s",
        "discovery_year": year,
        "first_approval_year": app_year,
        "first_approval_agency": "FDA",
        "origin": f"Discovered in {year} for {tclass}",
        "summary": f"{name} summary for testing.",
        "brands_by_country": {
            "US": {"brands": [us_brand or f"{name}US"], "status": "Rx", "formulation_note": "US form"},
            "FR": {"brands": [fr_brand or f"{name}FR"], "status": "OTC", "formulation_note": "FR form"},
            "UK": {"brands": [f"{name}UK"], "status": "POM", "formulation_note": "UK form"},
            "IN": {"brands": [in_brand or f"{name}IN"], "status": "Rx", "formulation_note": "IN form"},
            "JP": {"brands": [f"{name}JP"], "status": "Rx", "formulation_note": "JP form"},
            "CA": {"brands": [f"{name}CA"], "status": "Rx", "formulation_note": "CA form"},
        },
        "application": {
            "primary_route": route,
            "routes": [route],
            "dosage_forms": ["Tablet" if route == "Oral" else route],
            "vehicle_and_excipients": "Standard pharmaceutical excipients",
            "dosing_cadence": "Once daily",
            "bioavailability": "80%",
            "storage": storage,
        },
        "manufacturing": {
            "platform_ids": platforms or ["organic_synthesis"],
            "api_process": f"Synthetic route for {name}",
            "formulation_process": "Direct compression",
            "key_hubs": ["India", "EU"],
            "difficulty_tier": 2,
            "cost_profile": "Low cost",
        },
        "ip_protection": {
            "originator": originator,
            "primary_patent": f"US{year}001",
            "secondary_ip": ["Formulation patent"],
            "exclusivity_types": ["NCE 5y"],
            "doctrine_ids": doctrines or ["hatch_waxman"],
            "legal_story": f"Patent story for {name}.",
        },
        "patent_cliff": [
            {
                "country": "US",
                "patent_expiry": (us_loe - 1) if us_loe else None,
                "effective_loe": us_loe,
                "first_generic_year": us_fgy,
                "first_generic_makers": ["Teva"],
                "price_drop_pct": us_drop,
                "note": f"US LOE {us_loe}",
            },
            {
                "country": "EU_FR",
                "patent_expiry": eu_loe,
                "effective_loe": eu_loe,
                "first_generic_year": eu_fgy,
                "first_generic_makers": ["Sandoz"],
                "price_drop_pct": 70,
                "note": f"EU LOE {eu_loe}",
            },
        ],
        "timeline": [
            {"year": year, "event": f"Initial isolation and characterization of a novel {tclass} molecule in {year}."},
            {"year": app_year, "event": f"First regulatory approval granted in {app_year}."},
        ],
        "quiz_hooks": [f"{name} was discovered in {year}."],
        "tags": [tclass.lower().replace(" ", "_"), modality],
    }


class TestMedWebSynthetic(unittest.TestCase):
    """Isolated tests on synthetic fixtures covering edge cases and invariants."""

    def _write_fixture(self, root: Path) -> None:
        mw = root / "medweb"
        da = root / "drugatlas"
        mw.mkdir(parents=True, exist_ok=True)
        da.mkdir(parents=True, exist_ok=True)

        smallmol = {
            "nodes": [
                _make_node(
                    "salicin_willow", "Salicin", "Salicin", 1828, 1828,
                    modality="botanical_natural", tclass="Salicylate", route="Oral",
                    platforms=["botanical_semisynthesis"], doctrines=["open_unpatented_public"],
                    us_brand="WillowExtract", fr_brand="SauleBlanc", in_brand="SalixIN",
                    us_loe=1850, eu_loe=1850, us_fgy=1850, eu_fgy=1850, us_drop=95,
                    originator="Traditional Botany",
                ),
                _make_node(
                    "aspirin", "Aspirin", "Acetylsalicylic acid", 1897, 1899,
                    modality="small_molecule", tclass="Salicylate", route="Oral",
                    platforms=["organic_synthesis"], doctrines=["hatch_waxman"],
                    us_brand="Bayer Aspirin", fr_brand="Aspégic", in_brand="Ecosprin",
                    us_loe=1917, eu_loe=1914, us_fgy=1917, eu_fgy=1914, us_drop=92,
                    originator="Bayer",
                ),
                _make_node(
                    "acetaminophen", "Acetaminophen", "Paracetamol", 1877, 1955,
                    modality="small_molecule", tclass="Analgesic", route="Oral",
                    platforms=["organic_synthesis", "tablet_granulation_coating"], doctrines=["otc_switch"],
                    us_brand="Tylenol", fr_brand="Doliprane", in_brand="Dolo-650",
                    us_loe=1960, eu_loe=1958, us_fgy=1960, eu_fgy=1958, us_drop=90,
                    originator="McNeil Laboratories",
                ),
                _make_node(
                    "diclofenac_topical", "Diclofenac Topical", "Diclofenac", 1973, 1988,
                    modality="small_molecule", tclass="NSAID", route="Topical",
                    platforms=["emulsion_topical"], doctrines=["otc_switch"],
                    us_brand="Voltaren Gel", fr_brand="VoltarèneActigo", in_brand="Voveran Emulgel",
                    us_loe=2016, eu_loe=2008, us_fgy=2016, eu_fgy=2008, us_drop=75,
                    originator="Ciba-Geigy",
                ),
            ],
            "edges": [
                {
                    "source": "salicin_willow",
                    "target": "aspirin",
                    "relation": "ancestor_successor",
                    "axis": "east",
                    "label": "Acetylated botanical derivative",
                    "detail": "Felix Hoffmann acetylated salicylic acid into aspirin.",
                },
                {
                    "source": "aspirin",
                    "target": "acetaminophen",
                    "relation": "class_sibling",
                    "axis": "north",
                    "label": "OTC analgesic sibling",
                    "detail": "Both dominate OTC fever & pain care.",
                },
                {
                    "source": "aspirin",
                    "target": "nonexistent_drug",
                    "relation": "class_sibling",
                    "axis": "north",
                    "label": "Should be caught as dangling",
                    "detail": "Dangling test edge",
                },
                {
                    "source": "aspirin",
                    "target": "aspirin",
                    "relation": "class_sibling",
                    "axis": "north",
                    "label": "Self loop",
                    "detail": "Self loop test",
                },
            ],
        }
        biologics = {
            "nodes": [
                _make_node(
                    "adalimumab", "Adalimumab", "Adalimumab", 1997, 2002,
                    modality="biologic_mab", tclass="TNF-alpha inhibitor", route="Subcutaneous",
                    platforms=["cho_mab_bioreactor"], doctrines=["patent_thicket", "bpcia_biosimilars"],
                    us_brand="Humira", fr_brand="HumiraFR", in_brand="Exemptia",
                    us_loe=2023, eu_loe=2018, us_fgy=2023, eu_fgy=2018, us_drop=82,
                    originator="AbbVie", storage="Refrigerated 2–8°C",
                ),
                _make_node(
                    "semaglutide", "Semaglutide", "Semaglutide", 2012, 2017,
                    modality="peptide_hormone", tclass="GLP-1 agonist", route="Subcutaneous",
                    platforms=["solid_phase_peptide", "recombinant_microbial"], doctrines=["evergreening"],
                    us_brand="Ozempic", fr_brand="OzempicFR", in_brand="RybelsusIN",
                    us_loe=2031, eu_loe=2031, us_fgy=2032, eu_fgy=2031, us_drop=65,
                    originator="Novo Nordisk", storage="Refrigerated 2–8°C",
                ),
                _make_node(
                    "mrna_covid_tozinameran", "Tozinameran", "Tozinameran", 2020, 2020,
                    modality="mrna_nucleic", tclass="mRNA Vaccine", route="Intramuscular",
                    platforms=["ivt_mrna_lnp"], doctrines=["bayh_dole"],
                    us_brand="Comirnaty", fr_brand="ComirnatyFR", in_brand="ComirnatyIN",
                    us_loe=2038, eu_loe=2038, us_fgy=2038, eu_fgy=2038, us_drop=40,
                    originator="BioNTech / Pfizer", storage="Ultra-cold -80°C to -60°C",
                ),
            ],
            "edges": [
                {
                    "source": "acetaminophen",
                    "target": "adalimumab",
                    "relation": "legal_precedent",
                    "axis": "south",
                    "label": "Small-molecule vs biologic IP contrast",
                    "detail": "Contrasts OTC genericization with 130+ patent thicket.",
                },
                {
                    "source": "adalimumab",
                    "target": "semaglutide",
                    "relation": "ancestor_successor",
                    "axis": "east",
                    "label": "Blockbuster injector successor",
                    "detail": "Both rely on autoinjector pen devices and global patent estates.",
                },
            ],
        }
        doctrines = {
            "doctrines": [
                {"id": "hatch_waxman", "name": "Hatch-Waxman Act", "jurisdiction": "US", "year": 1984, "category": "Generic Entry", "summary": "Created ANDA pathway.", "mechanism": "Paragraph IV certification and 180-day exclusivity.", "landmark_case": "FDA v. Generic", "quiz_tip": "1984 US generic law."},
                {"id": "bpcia_biosimilars", "name": "BPCIA", "jurisdiction": "US", "year": 2010, "category": "Biosimilars", "summary": "Biologic 12-year exclusivity.", "mechanism": "Patent dance and 351(k) biosimilar pathway.", "landmark_case": "Sandoz v. Amgen", "quiz_tip": "12 years biologic exclusivity."},
                {"id": "patent_thicket", "name": "Patent Thicket", "jurisdiction": "US", "year": 2015, "category": "Evergreening", "summary": "Dense web of overlapping secondary patents.", "mechanism": "Filing dozens of formulation, device, and manufacturing patents.", "landmark_case": "Humira litigation", "quiz_tip": "130+ patents delayed US biosimilars to 2023."},
                {"id": "evergreening", "name": "Evergreening", "jurisdiction": "Global", "year": 2000, "category": "Lifecycle", "summary": "Extending monopoly beyond core patent.", "mechanism": "Sequential dosing, salt, and delivery patents.", "landmark_case": "Novartis v. Union of India", "quiz_tip": "Secondary filings extend LOE."},
                {"id": "otc_switch", "name": "Rx-to-OTC Switch", "jurisdiction": "Global", "year": 1990, "category": "Access", "summary": "Moving prescription drug to pharmacy shelf.", "mechanism": "3-year clinical exclusivity for OTC switch studies.", "landmark_case": "Voltaren Gel 2020", "quiz_tip": "Rebrands molecule for consumer shelf."},
                {"id": "bayh_dole", "name": "Bayh-Dole Act", "jurisdiction": "US", "year": 1980, "category": "Public Funding", "summary": "Universities patent federally funded inventions.", "mechanism": "Exclusive licensing with federal march-in rights.", "landmark_case": "mRNA LNP patents", "quiz_tip": "1980 tech transfer law."},
                {"id": "open_unpatented_public", "name": "Open Public Domain", "jurisdiction": "Global", "year": 1796, "category": "Open", "summary": "Dedicated to the public without monopoly.", "mechanism": "No patent enforcement or $1 nominal assignment.", "landmark_case": "Salk Polio Vaccine", "quiz_tip": "Could you patent the sun?"},
            ],
            "manufacturing_platforms": [
                {"id": "organic_synthesis", "name": "Organic Chemical Synthesis", "category": "Small Molecule", "summary": "Multi-step chemical reactors.", "key_steps": ["Reaction", "Purification"], "scale_and_capex": "High volume, low CapEx", "quality_risks": "Residual solvents and nitrosamine impurities.", "typical_forms": ["Tablet"]},
                {"id": "botanical_semisynthesis", "name": "Botanical Extraction & Semisynthesis", "category": "Natural", "summary": "Plant harvest followed by modification.", "key_steps": ["Extraction", "Conversion"], "scale_and_capex": "Agricultural supply dependent", "quality_risks": "Crop yield variability and botanical contaminants.", "typical_forms": ["Tablet"]},
                {"id": "emulsion_topical", "name": "Topical Emulsion & Gel Blending", "category": "Topical", "summary": "Oil-in-water or hydroalcoholic gel compounding.", "key_steps": ["Homogenization", "Tube filling"], "scale_and_capex": "Moderate CapEx", "quality_risks": "Phase separation and permeation variability.", "typical_forms": ["Cream", "Gel"]},
                {"id": "cho_mab_bioreactor", "name": "CHO Cell Bioreactor", "category": "Biologic", "summary": "Mammalian cell culture for mAbs.", "key_steps": ["Fed-batch culture", "Protein A chromatography"], "scale_and_capex": "$500M+ stainless/single-use suites", "quality_risks": "Glycosylation drift and viral contamination.", "typical_forms": ["Autoinjector"]},
                {"id": "solid_phase_peptide", "name": "Solid-Phase Peptide Synthesis", "category": "Peptide", "summary": "Stepwise amino acid coupling on resin.", "key_steps": ["Coupling", "Cleavage", "RP-HPLC"], "scale_and_capex": "Solvent-intensive high CapEx", "quality_risks": "Deletion peptides and racemization.", "typical_forms": ["Pre-filled pen"]},
                {"id": "ivt_mrna_lnp", "name": "In-Vitro Transcription & LNP", "category": "Nucleic Acid", "summary": "Cell-free enzymatic mRNA synthesis in lipid nanoparticles.", "key_steps": ["pDNA linearization", "IVT", "Microfluidic LNP"], "scale_and_capex": "Rapid modular CapEx", "quality_risks": "dsRNA impurities and LNP degradation.", "typical_forms": ["Multi-dose vial"]},
                {"id": "tablet_granulation_coating", "name": "Tablet Granulation & Coating", "category": "Finished Dose", "summary": "Powder granulation and rotary compression.", "key_steps": ["Granulation", "Compression", "Film coating"], "scale_and_capex": "Ultra-high throughput", "quality_risks": "Failed dissolution and capping defects.", "typical_forms": ["Tablet"]},
            ],
            "application_methods": [
                {"id": "oral_solid", "name": "Oral Solid (Tablet/Capsule)", "onset": "30–60 min", "bioavailability_range": "20–95%", "key_advantages": "Self-administered, stable", "limitations": "First-pass metabolism", "excipient_science": "Disintegrants, binders, and enteric polymers control GI release."},
                {"id": "topical", "name": "Topical (Cream/Gel/Ointment)", "onset": "15–60 min local", "bioavailability_range": "1–10% systemic", "key_advantages": "Local action, low systemic toxicity", "limitations": "Stratum corneum barrier", "excipient_science": "Emulsifiers, occlusion petrolatum, and penetration enhancers govern skin flux."},
                {"id": "subcutaneous", "name": "Subcutaneous Injection", "onset": "Hours to days", "bioavailability_range": "50–80%", "key_advantages": "Self-injectable biologics", "limitations": "Volume <2 mL", "excipient_science": "Polysorbate surfactants and histidine buffers prevent protein aggregation."},
                {"id": "intramuscular", "name": "Intramuscular Injection", "onset": "15–30 min", "bioavailability_range": "75–100%", "key_advantages": "Vaccine immunogenicity", "limitations": "Requires trained injector", "excipient_science": "Adjuvants or ionizable lipid nanoparticles deliver payload to muscle antigen-presenting cells."},
            ],
            "inn_stems": [
                {"stem": "-mab", "class_name": "Monoclonal antibody", "mechanism": "Target-specific immunoglobulin binding", "example_ids": ["adalimumab"]},
                {"stem": "-tide", "class_name": "Peptide or glycopeptide", "mechanism": "Peptide hormone receptor agonism", "example_ids": ["semaglutide"]},
                {"stem": "-fenac", "class_name": "Acetic acid NSAID", "mechanism": "COX-1/COX-2 inhibition", "example_ids": ["diclofenac_topical"]},
                {"stem": "-meran", "class_name": "mRNA vaccine / therapeutic", "mechanism": "Nucleoside-modified mRNA translation", "example_ids": ["mrna_covid_tozinameran"]},
            ],
        }
        drugatlas = {
            "meta": {"molecules": 3},
            "molecules": [
                {"id": "aspirin", "inn": "Acetylsalicylic acid (aspirin)", "components": ["ASPIRIN"]},
                {"id": "paracetamol", "inn": "Paracetamol (acetaminophen)", "components": ["ACETAMINOPHEN"]},
                {"id": "adalimumab", "inn": "Adalimumab", "components": ["ADALIMUMAB"]},
            ],
        }

        (mw / "corpus_smallmol.json").write_text(json.dumps(smallmol), encoding="utf-8")
        (mw / "corpus_biologics.json").write_text(json.dumps(biologics), encoding="utf-8")
        (mw / "doctrines_and_methods.json").write_text(json.dumps(doctrines), encoding="utf-8")
        (da / "drugatlas.json").write_text(json.dumps(drugatlas), encoding="utf-8")

    def test_missing_files_graceful(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            p = medweb.payload(data_root=Path(tmp))
            self.assertEqual(p["nodes"], [])
            self.assertEqual(p["edges"], [])
            self.assertEqual(p["stats"]["node_count"], 0)
            self.assertEqual(len(p["stats"]["validation"]["missing_files"]), 3)
            self.assertIsNone(medweb.get_node("aspirin", data_root=Path(tmp)))
            fp = medweb.find_path("aspirin", "semaglutide", data_root=Path(tmp))
            self.assertFalse(fp["found"])

    def test_graph_validation_symmetrization_compass_and_drugatlas(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            self._write_fixture(root)
            p = medweb.payload(data_root=root)

            # Validation caught the dangling edge and self-loop cleanly
            val = p["stats"]["validation"]
            self.assertEqual(val["dangling_edge_count"], 1)
            self.assertEqual(val["self_loop_count"], 1)
            self.assertEqual(val["missing_files"], [])
            self.assertEqual(p["stats"]["node_count"], 7)
            self.assertEqual(p["stats"]["curated_edge_count"], 4)
            self.assertTrue(p["stats"]["zero_dead_ends"])

            by_id = {n["id"]: n for n in p["nodes"]}

            # DrugAtlas cross-linking (including alias acetaminophen -> paracetamol)
            self.assertEqual(by_id["aspirin"]["drugatlas_slug"], "aspirin")
            self.assertEqual(by_id["acetaminophen"]["drugatlas_slug"], "paracetamol")
            self.assertEqual(by_id["adalimumab"]["drugatlas_slug"], "adalimumab")
            self.assertIsNone(by_id["salicin_willow"]["drugatlas_slug"])

            # Symmetrization: salicin_willow --east--> aspirin implies aspirin --west--> salicin_willow
            self.assertEqual(by_id["salicin_willow"]["compass"]["east"][0]["target_id"], "aspirin")
            self.assertFalse(by_id["salicin_willow"]["compass"]["east"][0]["inferred"])
            self.assertEqual(by_id["aspirin"]["compass"]["west"][0]["target_id"], "salicin_willow")
            self.assertFalse(by_id["aspirin"]["compass"]["west"][0]["inferred"])

            # Every node has non-empty compass exits in all 4 directions, curated before inferred, no self-loops
            for n in p["nodes"]:
                for ax in medweb.AXES:
                    exits = n["compass"][ax]
                    self.assertGreaterEqual(len(exits), 1, f"{n['id']} missing {ax}")
                    self.assertLessEqual(len(exits), medweb.MAX_EXITS_PER_AXIS)
                    seen_inferred = False
                    seen_targets = set()
                    for ex in exits:
                        self.assertNotEqual(ex["target_id"], n["id"])
                        self.assertNotIn(ex["target_id"], seen_targets)
                        seen_targets.add(ex["target_id"])
                        if ex["inferred"]:
                            seen_inferred = True
                        else:
                            self.assertFalse(seen_inferred, f"Curated exit after inferred in {n['id']}:{ax}")

    def test_pathfinder_curated_and_fallback(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            self._write_fixture(root)

            # Multi-hop curated path: salicin_willow -> aspirin -> acetaminophen -> adalimumab -> semaglutide
            res = medweb.find_path("salicin_willow", "semaglutide", data_root=root)
            self.assertTrue(res["found"])
            self.assertFalse(res["uses_inferred"])
            self.assertEqual(res["node_ids"], ["salicin_willow", "aspirin", "acetaminophen", "adalimumab", "semaglutide"])
            self.assertEqual(res["hop_count"], 4)
            self.assertEqual([h["step"] for h in res["hops"]], [1, 2, 3, 4])

            # Node without curated edges still connects via inferred fallback
            res2 = medweb.find_path("salicin_willow", "mrna_covid_tozinameran", data_root=root)
            self.assertTrue(res2["found"])
            self.assertTrue(res2["uses_inferred"])
            self.assertGreaterEqual(res2["hop_count"], 1)

            # Same node -> 0 hops
            same = medweb.find_path("aspirin", "aspirin", data_root=root)
            self.assertTrue(same["found"])
            self.assertEqual(same["hop_count"], 0)
            self.assertEqual(same["hops"], [])

            # Unknown node
            bad = medweb.find_path("aspirin", "does_not_exist", data_root=root)
            self.assertFalse(bad["found"])

    def test_node_dossier_and_quiz_generator(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            self._write_fixture(root)

            dossier = medweb.get_node("adalimumab", data_root=root)
            self.assertIsNotNone(dossier)
            assert dossier is not None
            self.assertEqual(dossier["node"]["id"], "adalimumab")
            self.assertTrue(any(d["id"] == "patent_thicket" for d in dossier["linked_doctrines"]))
            self.assertTrue(any(p["id"] == "cho_mab_bioreactor" for p in dossier["linked_platforms"]))
            self.assertTrue(any(s["stem"] == "-mab" for s in dossier["linked_inn_stems"]))

            # Quiz across every category
            for cat in medweb.QUIZ_CATEGORIES:
                deck = medweb.generate_quiz(category=cat, count=10, seed=42, data_root=root)
                self.assertEqual(deck["category"], cat)
                self.assertGreaterEqual(len(deck["questions"]), 1, f"Empty quiz for {cat}")
                for q in deck["questions"]:
                    self.assertEqual(len(q["choices"]), 4)
                    self.assertEqual(len({c.lower() for c in q["choices"]}), 4, f"Duplicate choices in {q}")
                    self.assertIn(q["correct_index"], (0, 1, 2, 3))
                    self.assertTrue(q["prompt"])
                    self.assertTrue(q["explanation"])
                    if cat != "all":
                        self.assertEqual(q["category"], cat)

            # Seeded determinism
            d1 = medweb.generate_quiz(category="all", count=8, seed="atlas-seed-7", data_root=root)
            d2 = medweb.generate_quiz(category="all", count=8, seed="atlas-seed-7", data_root=root)
            self.assertEqual(d1["questions"], d2["questions"])

            # Focused node quiz ("Quiz Me on This")
            focused = medweb.generate_quiz(category="all", count=5, seed=99, node_id="adalimumab", data_root=root)
            self.assertTrue(any("adalimumab" in q["node_ids"] for q in focused["questions"]))

            # Invalid category raises ValueError
            with self.assertRaises(ValueError):
                medweb.generate_quiz(category="not_a_real_category", data_root=root)


class TestMedWebLiveCorpusAndAPI(unittest.TestCase):
    """Integration tests against the live MedicineAtlas corpora and HTTP API."""

    def test_live_corpora_integrity_and_graph_invariants(self) -> None:
        medweb.invalidate_cache()
        p = medweb.payload()
        missing = p["stats"]["validation"]["missing_files"]
        if missing:
            self.skipTest(f"Waiting for corpora files: {missing}")

        stats = p["stats"]
        val = stats["validation"]

        # Full corpus scale & cleanliness
        self.assertGreaterEqual(stats["node_count"], 80, f"Expected >=80 nodes, got {stats['node_count']}")
        self.assertGreaterEqual(stats["curated_edge_count"], 150, f"Expected >=150 curated edges, got {stats['curated_edge_count']}")
        self.assertEqual(val["dangling_edge_count"], 0, f"Dangling edges found: {val['dangling_edges']}")
        self.assertEqual(val["self_loop_count"], 0, f"Self-loops found: {val['self_loops']}")
        self.assertEqual(val["duplicate_node_ids"], [], f"Duplicate node IDs: {val['duplicate_node_ids']}")
        self.assertTrue(stats["zero_dead_ends"], f"Missing compass exits: {val['nodes_missing_compass_axis']}")

        # Reference dictionaries completeness
        self.assertGreaterEqual(stats["doctrine_count"], 18)
        self.assertGreaterEqual(stats["manufacturing_platform_count"], 15)
        self.assertGreaterEqual(stats["application_method_count"], 12)
        self.assertGreaterEqual(stats["inn_stem_count"], 18)
        self.assertGreaterEqual(stats["drugatlas_linked_count"], 12)

        # Every node has all 4 compass directions populated & required fields
        nodes_by_id = {n["id"]: n for n in p["nodes"]}
        for n in p["nodes"]:
            for ax in medweb.AXES:
                exits = n["compass"][ax]
                self.assertGreaterEqual(len(exits), 1, f"{n['id']} has empty {ax} compass")
                self.assertLessEqual(len(exits), medweb.MAX_EXITS_PER_AXIS)
                seen_inf = False
                for ex in exits:
                    self.assertIn(ex["target_id"], nodes_by_id)
                    self.assertNotEqual(ex["target_id"], n["id"])
                    if ex["inferred"]:
                        seen_inf = True
                    else:
                        self.assertFalse(seen_inf, f"Curated exit ranked after inferred on {n['id']}:{ax}")
            # Cross-border countries populated
            bbc = n["brands_by_country"]
            for cc in ("US", "FR"):
                self.assertIn(cc, bbc, f"{n['id']} missing {cc} brand entry")

        # Iconic cross-corpus pathfinder check: salicin_willow -> semaglutide
        if "salicin_willow" in nodes_by_id and "semaglutide" in nodes_by_id:
            path = medweb.find_path("salicin_willow", "semaglutide")
            self.assertTrue(path["found"])
            self.assertGreaterEqual(path["hop_count"], 2)
            self.assertEqual(path["node_ids"][0], "salicin_willow")
            self.assertEqual(path["node_ids"][-1], "semaglutide")

        # Live quiz generator produces rich unambiguous questions across all 8 categories
        all_quiz = medweb.generate_quiz(category="all", count=24, seed=2026)
        self.assertGreaterEqual(all_quiz["pool_size"], 300, f"Expected >=300 unique questions, got {all_quiz['pool_size']}")
        self.assertEqual(len(all_quiz["questions"]), 24)
        for cat in medweb.QUIZ_CATEGORIES:
            deck = medweb.generate_quiz(category=cat, count=12, seed=2026)
            self.assertGreaterEqual(len(deck["questions"]), 4, f"Too few questions for {cat}")
            for q in deck["questions"]:
                self.assertEqual(len(q["choices"]), 4)
                self.assertEqual(len({c.lower() for c in q["choices"]}), 4, f"Duplicate choice values in {q}")
                self.assertIn(q["correct_index"], (0, 1, 2, 3))

    def test_http_api_routes(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            httpd = server.MedicineAtlasServer(("127.0.0.1", 0), engine.AtlasStore(Path(tmp) / "t.db"))
            port = httpd.server_address[1]
            threading.Thread(target=httpd.serve_forever, daemon=True).start()
            try:
                base = f"http://127.0.0.1:{port}"

                # GET /api/medweb
                with urllib.request.urlopen(f"{base}/api/medweb") as r:
                    self.assertEqual(r.status, 200)
                    data = json.loads(r.read().decode("utf-8"))
                    for k in ("meta", "nodes", "edges", "doctrines", "manufacturing_platforms", "application_methods", "inn_stems", "stats"):
                        self.assertIn(k, data)

                # GET /api/medweb/node/unknown -> 404
                with self.assertRaises(urllib.error.HTTPError) as ctx404:
                    urllib.request.urlopen(f"{base}/api/medweb/node/no_such_medicine_xyz")
                self.assertEqual(ctx404.exception.code, 404)

                # GET /api/medweb/path without params -> 400
                with self.assertRaises(urllib.error.HTTPError) as ctx400:
                    urllib.request.urlopen(f"{base}/api/medweb/path?from=aspirin")
                self.assertEqual(ctx400.exception.code, 400)

                # GET /api/medweb/quiz bad category -> 400
                with self.assertRaises(urllib.error.HTTPError) as ctx_q400:
                    urllib.request.urlopen(f"{base}/api/medweb/quiz?category=invalid_cat")
                self.assertEqual(ctx_q400.exception.code, 400)

                # When live nodes exist, verify node, path, and quiz endpoints return rich 200 JSON
                if len(data["nodes"]) >= 2:
                    n0 = data["nodes"][0]["id"]
                    n1 = data["nodes"][-1]["id"]
                    with urllib.request.urlopen(f"{base}/api/medweb/node/{n0}") as r:
                        self.assertEqual(r.status, 200)
                        nd = json.loads(r.read().decode("utf-8"))
                        self.assertEqual(nd["node"]["id"], n0)
                        self.assertIn("compass", nd)
                    with urllib.request.urlopen(f"{base}/api/medweb/path?from={n0}&to={n1}") as r:
                        self.assertEqual(r.status, 200)
                        pd = json.loads(r.read().decode("utf-8"))
                        self.assertTrue(pd["found"])
                    with urllib.request.urlopen(f"{base}/api/medweb/quiz?category=all&count=8&seed=123") as r:
                        self.assertEqual(r.status, 200)
                        qd = json.loads(r.read().decode("utf-8"))
                        self.assertEqual(len(qd["questions"]), 8)

                # HTML route check (passes once frontend/medweb.html exists)
                if (server.FRONTEND_DIR / "medweb.html").is_file():
                    for route in ("/medweb", "/medweb/", "/sub/medweb", "/sub/medweb/"):
                        with urllib.request.urlopen(f"{base}{route}") as r:
                            self.assertEqual(r.status, 200)
                            body = r.read()
                            self.assertIn(b"medweb_app.js", body)
            finally:
                httpd.shutdown()
                httpd.server_close()


if __name__ == "__main__":
    unittest.main()
