"""Sub-Dashboard 21: Medicine Web (/medweb).

Endless 4-key traversable knowledge graph and study engine covering small-molecule,
topical, botanical, biologic, peptide, vaccine, mRNA, and gene/cell medicines across
cross-border brand equivalents, IP doctrines, country patent cliffs, manufacturing
platforms, and application methods.

Data files loaded dynamically (with mtime-based caching):
  - data/medweb/corpus_smallmol.json
  - data/medweb/corpus_biologics.json
  - data/medweb/doctrines_and_methods.json
  - data/drugatlas/drugatlas.json (optional cross-link)
"""

from __future__ import annotations

import collections
import copy
import hashlib
import json
import random
import re
from pathlib import Path
from typing import Any

DATA_ROOT = Path(__file__).resolve().parents[1] / "data"
MEDWEB_DIR = DATA_ROOT / "medweb"
DRUGATLAS_PATH = DATA_ROOT / "drugatlas" / "drugatlas.json"

AXES = ("north", "south", "east", "west")
INVERSE_AXIS = {"east": "west", "west": "east", "north": "north", "south": "south"}
MAX_EXITS_PER_AXIS = 6

QUIZ_CATEGORIES = (
    "all",
    "cross_border",
    "patents",
    "generics",
    "manufacturing",
    "application",
    "history",
    "law",
    "multihop",
)

COUNTRY_LABELS = {
    "US": "United States (US)",
    "FR": "France (FR)",
    "EU_FR": "EU / France",
    "UK": "United Kingdom (UK)",
    "IN": "India (IN)",
    "JP": "Japan (JP)",
    "CA": "Canada (CA)",
}

# Canonical DrugAtlas cross-link aliases where node ID differs from DrugAtlas slug
DRUGATLAS_ALIASES = {
    "acetaminophen": "paracetamol",
    "paracetamol": "paracetamol",
    "amoxicillin_clavulanate": "co_amoxiclav",
    "co_amoxiclav": "co_amoxiclav",
    "tenofovir": "tenofovir_df",
    "tenofovir_disoproxil": "tenofovir_df",
    "salbutamol_inhaler": "salbutamol",
    "albuterol": "salbutamol",
    "acetylsalicylic_acid": "aspirin",
}

RELATION_DEFAULT_AXIS = {
    "ancestor_successor": "east",
    "repurposed_from": "east",
    "same_ingredient_formulation": "north",
    "cross_border_twin": "north",
    "class_sibling": "north",
    "combination_partner": "north",
    "manufacturing_twin": "south",
    "legal_precedent": "south",
}

_CACHE: dict[str, Any] = {"key": None, "state": None}


def invalidate_cache() -> None:
    """Clear the cached compiled Medicine Web graph state."""
    _CACHE["key"] = None
    _CACHE["state"] = None


def _norm_token(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", (text or "").strip().lower()).strip("_")


def _file_sig(path: Path) -> tuple[bool, int, int]:
    if not path.is_file():
        return (False, 0, 0)
    st = path.stat()
    return (True, st.st_mtime_ns, st.st_size)


def _read_json(path: Path) -> dict[str, Any] | None:
    if not path.is_file():
        return None
    raw = json.loads(path.read_text(encoding="utf-8"))
    return raw if isinstance(raw, dict) else None


def _build_drugatlas_index(drugatlas_path: Path) -> dict[str, str]:
    """Map normalized molecule identifiers & INN aliases -> DrugAtlas slug."""
    da = _read_json(drugatlas_path)
    if not da:
        return {}
    index: dict[str, str] = {}
    valid_slugs: set[str] = set()
    for mol in da.get("molecules", []):
        slug = str(mol.get("id", "")).strip()
        if not slug:
            continue
        valid_slugs.add(slug)
        index[_norm_token(slug)] = slug
        inn = str(mol.get("inn", ""))
        if inn:
            index[_norm_token(inn)] = slug
            # Extract base name outside parens and aliases inside parens, e.g. "Paracetamol (acetaminophen)"
            base = re.sub(r"\([^)]*\)", "", inn).strip()
            if base:
                index[_norm_token(base)] = slug
            for inside in re.findall(r"\(([^)]+)\)", inn):
                for part in re.split(r"[,;/]", inside):
                    tok = _norm_token(part)
                    if tok and len(tok) >= 4:
                        index.setdefault(tok, slug)
        for comp in mol.get("components", []) or []:
            tok = _norm_token(str(comp))
            if tok and len(tok) >= 4:
                index.setdefault(tok, slug)
    for alias, target_slug in DRUGATLAS_ALIASES.items():
        if target_slug in valid_slugs:
            index[_norm_token(alias)] = target_slug
    return index


def _match_drugatlas_slug(node: dict[str, Any], da_index: dict[str, str]) -> str | None:
    if not da_index:
        return None
    candidates: list[str] = []
    nid = str(node.get("id", ""))
    inn = str(node.get("inn", ""))
    name = str(node.get("name", ""))
    if nid:
        candidates.append(_norm_token(nid))
    if inn:
        candidates.append(_norm_token(inn))
        base_inn = re.sub(r"\([^)]*\)", "", inn).strip()
        if base_inn:
            candidates.append(_norm_token(base_inn))
        for inside in re.findall(r"\(([^)]+)\)", inn):
            candidates.append(_norm_token(inside))
    if name:
        candidates.append(_norm_token(name))
        base_name = re.sub(r"\([^)]*\)", "", name).strip()
        if base_name:
            candidates.append(_norm_token(base_name))
    for cand in candidates:
        if cand and cand in da_index:
            return da_index[cand]
    return None


def _safe_int(val: Any, default: int = 0) -> int:
    try:
        if val is None or isinstance(val, bool):
            return default
        return int(val)
    except (TypeError, ValueError):
        return default


def _normalize_node(raw: dict[str, Any], da_index: dict[str, str], source_corpus: str) -> dict[str, Any]:
    node = copy.deepcopy(raw)
    node["id"] = str(node.get("id", "")).strip()
    node["name"] = str(node.get("name") or node["id"])
    node["inn"] = str(node.get("inn") or node["name"])
    node["chem_formula"] = str(node.get("chem_formula") or "")
    node["modality"] = str(node.get("modality") or "small_molecule")
    node["modality_label"] = str(node.get("modality_label") or node["modality"].replace("_", " ").title())
    node["therapeutic_class"] = str(node.get("therapeutic_class") or "General Medicine")
    node["era"] = str(node.get("era") or "")
    node["discovery_year"] = _safe_int(node.get("discovery_year"), 1900)
    node["first_approval_year"] = _safe_int(node.get("first_approval_year"), node["discovery_year"])
    node["first_approval_agency"] = str(node.get("first_approval_agency") or "")
    node["origin"] = str(node.get("origin") or "")
    node["summary"] = str(node.get("summary") or "")
    node["brands_by_country"] = node.get("brands_by_country") if isinstance(node.get("brands_by_country"), dict) else {}
    app = node.get("application") if isinstance(node.get("application"), dict) else {}
    node["application"] = {
        "primary_route": str(app.get("primary_route") or ""),
        "routes": list(app.get("routes") or []),
        "dosage_forms": list(app.get("dosage_forms") or []),
        "vehicle_and_excipients": str(app.get("vehicle_and_excipients") or ""),
        "dosing_cadence": str(app.get("dosing_cadence") or ""),
        "bioavailability": str(app.get("bioavailability") or ""),
        "storage": str(app.get("storage") or ""),
    }
    mfg = node.get("manufacturing") if isinstance(node.get("manufacturing"), dict) else {}
    node["manufacturing"] = {
        "platform_ids": list(mfg.get("platform_ids") or []),
        "api_process": str(mfg.get("api_process") or ""),
        "formulation_process": str(mfg.get("formulation_process") or ""),
        "key_hubs": list(mfg.get("key_hubs") or []),
        "difficulty_tier": _safe_int(mfg.get("difficulty_tier"), 2),
        "cost_profile": str(mfg.get("cost_profile") or ""),
    }
    ip = node.get("ip_protection") if isinstance(node.get("ip_protection"), dict) else {}
    node["ip_protection"] = {
        "originator": str(ip.get("originator") or ""),
        "primary_patent": str(ip.get("primary_patent") or ""),
        "secondary_ip": list(ip.get("secondary_ip") or []),
        "exclusivity_types": list(ip.get("exclusivity_types") or []),
        "doctrine_ids": list(ip.get("doctrine_ids") or []),
        "legal_story": str(ip.get("legal_story") or ""),
    }
    node["patent_cliff"] = list(node.get("patent_cliff") or [])
    node["timeline"] = list(node.get("timeline") or [])
    node["quiz_hooks"] = list(node.get("quiz_hooks") or [])
    node["tags"] = list(node.get("tags") or [])
    node["corpus"] = source_corpus
    node["drugatlas_slug"] = _match_drugatlas_slug(node, da_index)
    return node


def _invert_label(
    label: str,
    relation: str,
    forward_axis: str,
    source_node: dict[str, Any],
    target_node: dict[str, Any],
) -> str:
    clean = (label or "").strip()
    if forward_axis in ("north", "south"):
        return clean or f"Related to {source_node['name']}"

    src_name = source_node["name"]
    if forward_axis == "east":
        # Target -> Source moves WEST (into the past / predecessor)
        if relation == "ancestor_successor":
            if clean and not clean.lower().startswith(("ancestor", "predecessor", "evolved from", "preceded by")):
                return f"Predecessor: {clean}"
            return f"Evolved from {src_name}"
        if relation == "repurposed_from":
            return f"Repurposed origin: {src_name}"
        if clean:
            return f"Earlier link: {clean}"
        return f"Predecessor: {src_name}"

    # forward_axis == "west" => Target -> Source moves EAST (into the future / successor)
    if relation == "ancestor_successor":
        if clean and not clean.lower().startswith(("successor", "next-gen", "evolved to")):
            return f"Successor: {clean}"
        return f"Succeeded by {src_name}"
    if clean:
        return f"Later link: {clean}"
    return f"Successor: {src_name}"


def _make_exit(
    target: dict[str, Any],
    relation: str,
    label: str,
    detail: str,
    inferred: bool,
) -> dict[str, Any]:
    return {
        "target_id": target["id"],
        "target_name": target["name"],
        "relation": relation,
        "label": label,
        "detail": detail,
        "inferred": inferred,
        "discovery_year": target["discovery_year"],
        "modality": target["modality"],
    }


def _class_tokens(text: str) -> set[str]:
    stop = {"and", "or", "for", "the", "of", "in", "with", "anti", "non", "drug", "agent", "therapy", "medicine"}
    return {tok for tok in re.findall(r"[a-z0-9]+", (text or "").lower()) if len(tok) >= 3 and tok not in stop}


def _route_key(node: dict[str, Any]) -> str:
    return _norm_token(node["application"].get("primary_route", ""))


def _compute_inferred_exits(
    node: dict[str, Any],
    all_nodes: list[dict[str, Any]],
    existing_by_axis: dict[str, list[dict[str, Any]]],
    doctrine_names: dict[str, str],
    platform_names: dict[str, str],
    method_names: dict[str, str],
) -> dict[str, list[dict[str, Any]]]:
    """Fill each compass direction up to MAX_EXITS_PER_AXIS so zero dead ends exist."""
    uid = node["id"]
    u_year = node["discovery_year"]
    u_app_year = node["first_approval_year"]
    u_class = node["therapeutic_class"]
    u_class_toks = _class_tokens(u_class)
    u_mod = node["modality"]
    u_tags = {t.lower() for t in node["tags"]}
    u_platforms = set(node["manufacturing"]["platform_ids"])
    u_doctrines = set(node["ip_protection"]["doctrine_ids"])
    u_route = _route_key(node)
    u_forms = {f.lower() for f in node["application"]["dosage_forms"]}

    others = [v for v in all_nodes if v["id"] != uid]
    if not others:
        return {ax: [] for ax in AXES}

    # Track top targets already used across axes so N/S/E/W feel distinct when possible
    used_primary_targets: set[str] = set()
    for ax in AXES:
        if existing_by_axis[ax]:
            used_primary_targets.add(existing_by_axis[ax][0]["target_id"])

    result: dict[str, list[dict[str, Any]]] = {ax: list(existing_by_axis[ax])[:MAX_EXITS_PER_AXIS] for ax in AXES}

    def _fill_axis(ax: str) -> None:
        already_ids = {ex["target_id"] for ex in result[ax]}
        needed = MAX_EXITS_PER_AXIS - len(result[ax])
        if needed <= 0:
            return

        scored: list[tuple[float, str, dict[str, Any]]] = []
        for v in others:
            vid = v["id"]
            if vid in already_ids:
                continue
            v_year = v["discovery_year"]
            v_app_year = v["first_approval_year"]
            v_class = v["therapeutic_class"]
            v_class_toks = _class_tokens(v_class)
            v_mod = v["modality"]
            v_tags = {t.lower() for t in v["tags"]}
            v_platforms = set(v["manufacturing"]["platform_ids"])
            v_doctrines = set(v["ip_protection"]["doctrine_ids"])
            v_route = _route_key(v)
            v_forms = {f.lower() for f in v["application"]["dosage_forms"]}

            same_class = u_class.lower() == v_class.lower() and bool(u_class)
            class_overlap = len(u_class_toks & v_class_toks)
            tag_overlap = len(u_tags & v_tags)
            same_mod = u_mod == v_mod
            same_route = bool(u_route) and u_route == v_route
            shared_platforms = sorted(u_platforms & v_platforms)
            shared_doctrines = sorted(u_doctrines & v_doctrines)
            shared_forms = sorted(u_forms & v_forms)

            diversity_penalty = -3.5 if vid in used_primary_targets else 0.0

            if ax == "west":
                # Earlier era / predecessor
                year_diff = u_year - v_year
                app_diff = u_app_year - v_app_year
                if year_diff > 0:
                    score = 50.0 + (22.0 if same_class else class_overlap * 6.0)
                    score += (10.0 if same_mod else 0.0) + min(tag_overlap, 4) * 3.0
                    score += 4.0 if same_route else 0.0
                    # Prefer chronologically closer ancestors over 200-year leaps
                    score += max(0.0, 14.0 - min(year_diff, 140) / 10.0)
                    score += diversity_penalty
                    relation = "inferred_earlier_era"
                    if same_class:
                        label = f"Earlier {v_class} ({v_year})"
                    elif same_mod:
                        label = f"Earlier {v['modality_label']} ({v_year})"
                    else:
                        label = f"Earlier milestone ({v_year})"
                    detail = (
                        f"{v['name']} ({v_year}) predates {node['name']} ({u_year}) by "
                        f"{year_diff} year{'s' if year_diff != 1 else ''} in {v_class}."
                    )
                elif year_diff == 0 and app_diff > 0:
                    score = 35.0 + (15.0 if same_class else class_overlap * 4.0) + (6.0 if same_mod else 0.0) + diversity_penalty
                    relation = "inferred_earlier_era"
                    label = f"Earlier approval ({v_app_year})"
                    detail = f"{v['name']} was approved in {v_app_year}, ahead of {node['name']} ({u_app_year})."
                else:
                    # Fallback for the oldest drug(s) in the entire atlas so west is NEVER empty
                    score = 5.0 - abs(v_year - u_year) / 20.0 + (4.0 if same_mod else 0.0) + diversity_penalty
                    relation = "inferred_historical_peer"
                    label = f"Historical contemporary ({v_year})"
                    detail = (
                        f"{node['name']} ({u_year}) sits at the earliest frontier of the atlas; "
                        f"{v['name']} ({v_year}) is a foundational historical contemporary."
                    )
                scored.append((score, vid, _make_exit(v, relation, label, detail, True)))

            elif ax == "east":
                # Later era / successor
                year_diff = v_year - u_year
                app_diff = v_app_year - u_app_year
                if year_diff > 0:
                    score = 50.0 + (22.0 if same_class else class_overlap * 6.0)
                    score += (10.0 if same_mod else 0.0) + min(tag_overlap, 4) * 3.0
                    score += 4.0 if same_route else 0.0
                    score += max(0.0, 14.0 - min(year_diff, 140) / 10.0)
                    score += diversity_penalty
                    relation = "inferred_later_era"
                    if same_class:
                        label = f"Next-era {v_class} ({v_year})"
                    elif same_mod:
                        label = f"Later {v['modality_label']} ({v_year})"
                    else:
                        label = f"Later milestone ({v_year})"
                    detail = (
                        f"{v['name']} ({v_year}) followed {node['name']} ({u_year}) by "
                        f"{year_diff} year{'s' if year_diff != 1 else ''} ({v_class})."
                    )
                elif year_diff == 0 and app_diff > 0:
                    score = 35.0 + (15.0 if same_class else class_overlap * 4.0) + (6.0 if same_mod else 0.0) + diversity_penalty
                    relation = "inferred_later_era"
                    label = f"Later approval ({v_app_year})"
                    detail = f"{v['name']} reached approval in {v_app_year} after {node['name']} ({u_app_year})."
                else:
                    # Fallback for the newest drug(s) in the entire atlas so east is NEVER empty
                    score = 5.0 - abs(v_year - u_year) / 20.0 + (4.0 if same_mod else 0.0) + diversity_penalty
                    relation = "inferred_frontier_peer"
                    label = f"Modern frontier peer ({v_year})"
                    detail = (
                        f"{node['name']} ({u_year}) sits at the modern frontier of the atlas; "
                        f"{v['name']} ({v_year}) is a contemporary frontier peer."
                    )
                scored.append((score, vid, _make_exit(v, relation, label, detail, True)))

            elif ax == "north":
                # Cross-border / therapeutic class sibling
                score = 0.0
                if same_class:
                    score += 40.0
                score += class_overlap * 10.0
                score += min(tag_overlap, 5) * 6.0
                if same_mod:
                    score += 10.0
                if same_route:
                    score += 6.0
                score += max(0.0, 8.0 - abs(u_year - v_year) / 25.0)
                score += diversity_penalty
                relation = "inferred_class_sibling"
                if same_class:
                    label = f"Class sibling · {v_class}"
                    detail = f"Shares therapeutic class ({v_class}) with {node['name']}."
                elif tag_overlap > 0:
                    top_tag = sorted(u_tags & v_tags)[0].replace("_", " ")
                    label = f"Related · {top_tag}"
                    detail = f"Shares pharmacological domain ({top_tag}) with {node['name']}."
                elif same_mod:
                    label = f"Modality peer · {v['modality_label']}"
                    detail = f"Both {node['name']} and {v['name']} are {v['modality_label']} medicines."
                else:
                    label = f"Cross-atlas peer · {v_class}"
                    detail = f"Connects {node['name']} to {v['name']} ({v_class}) across the atlas."
                scored.append((score, vid, _make_exit(v, relation, label, detail, True)))

            elif ax == "south":
                # Manufacturing / IP doctrine / delivery route twin
                score = 0.0
                # Distinctive platforms and doctrines score slightly higher than ubiquitous ones
                score += len(shared_platforms) * 20.0
                score += len(shared_doctrines) * 16.0
                if same_route:
                    score += 14.0
                score += min(len(shared_forms), 3) * 4.0
                if same_mod:
                    score += 5.0
                score += diversity_penalty

                if shared_platforms:
                    pid = shared_platforms[0]
                    pname = platform_names.get(pid, pid.replace("_", " ").title())
                    relation = "inferred_platform_twin"
                    label = f"Mfg twin · {pname}"
                    detail = f"Both {node['name']} and {v['name']} rely on the {pname} manufacturing platform."
                elif shared_doctrines:
                    did = shared_doctrines[0]
                    dname = doctrine_names.get(did, did.replace("_", " ").title())
                    relation = "inferred_doctrine_twin"
                    label = f"IP twin · {dname}"
                    detail = f"Both {node['name']} and {v['name']} illustrate the {dname} IP/regulatory doctrine."
                elif same_route:
                    raw_r = node["application"]["primary_route"] or ""
                    r_disp = method_names.get(_norm_token(raw_r), raw_r.replace("_", " ").title() or "shared route")
                    relation = "inferred_route_twin"
                    label = f"Route twin · {r_disp}"
                    detail = f"Both {node['name']} and {v['name']} are delivered via {r_disp}."
                else:
                    relation = "inferred_delivery_peer"
                    label = f"Process peer · {v['modality_label']}"
                    detail = f"Compares manufacturing & IP profile of {node['name']} with {v['name']}."
                scored.append((score, vid, _make_exit(v, relation, label, detail, True)))

        # Sort deterministically: highest score, then target id
        scored.sort(key=lambda item: (-round(item[0], 6), item[1]))
        for _, vid, exit_obj in scored[:needed]:
            result[ax].append(exit_obj)
            if len(result[ax]) == 1:
                used_primary_targets.add(vid)

    # Fill west/east first, then north, then south
    for ax in ("west", "east", "north", "south"):
        _fill_axis(ax)

    return result


def _load_state(data_root: Path = DATA_ROOT) -> dict[str, Any]:
    medweb_dir = data_root / "medweb"
    smallmol_path = medweb_dir / "corpus_smallmol.json"
    biologics_path = medweb_dir / "corpus_biologics.json"
    doctrines_path = medweb_dir / "doctrines_and_methods.json"
    drugatlas_path = data_root / "drugatlas" / "drugatlas.json"

    cache_key = (
        str(data_root),
        _file_sig(smallmol_path),
        _file_sig(biologics_path),
        _file_sig(doctrines_path),
        _file_sig(drugatlas_path),
    )
    if data_root == DATA_ROOT and _CACHE["key"] == cache_key and _CACHE["state"] is not None:
        return _CACHE["state"]

    missing_files: list[str] = []
    smallmol_raw = _read_json(smallmol_path)
    if smallmol_raw is None:
        missing_files.append("data/medweb/corpus_smallmol.json")
    biologics_raw = _read_json(biologics_path)
    if biologics_raw is None:
        missing_files.append("data/medweb/corpus_biologics.json")
    doctrines_raw = _read_json(doctrines_path)
    if doctrines_raw is None:
        missing_files.append("data/medweb/doctrines_and_methods.json")

    da_index = _build_drugatlas_index(drugatlas_path)

    # 1. Merge nodes
    nodes_by_id: dict[str, dict[str, Any]] = {}
    node_order: list[str] = []
    duplicate_node_ids: list[str] = []
    for corpus_name, blob in (("smallmol", smallmol_raw), ("biologics", biologics_raw)):
        if not blob:
            continue
        for raw_node in blob.get("nodes", []) or []:
            if not isinstance(raw_node, dict):
                continue
            nid = str(raw_node.get("id", "")).strip()
            if not nid:
                continue
            if nid in nodes_by_id:
                duplicate_node_ids.append(nid)
                continue
            nodes_by_id[nid] = _normalize_node(raw_node, da_index, corpus_name)
            node_order.append(nid)

    all_nodes = [nodes_by_id[nid] for nid in node_order]

    # Reference dictionaries
    doctrines = list((doctrines_raw or {}).get("doctrines", []) or [])
    manufacturing_platforms = list((doctrines_raw or {}).get("manufacturing_platforms", []) or [])
    application_methods = list((doctrines_raw or {}).get("application_methods", []) or [])
    inn_stems = list((doctrines_raw or {}).get("inn_stems", []) or [])

    doctrines_by_id = {d["id"]: d for d in doctrines if isinstance(d, dict) and d.get("id")}
    platforms_by_id = {p["id"]: p for p in manufacturing_platforms if isinstance(p, dict) and p.get("id")}
    methods_by_id = {m["id"]: m for m in application_methods if isinstance(m, dict) and m.get("id")}
    doctrine_names = {k: str(v.get("name", k)) for k, v in doctrines_by_id.items()}
    platform_names = {k: str(v.get("name", k)) for k, v in platforms_by_id.items()}
    method_names = {k: str(v.get("name", k)) for k, v in methods_by_id.items()}

    # 2. Merge, validate, and deduplicate curated edges
    curated_edges: list[dict[str, Any]] = []
    seen_curated_keys: set[tuple[str, str, str, str]] = set()
    dangling_edges: list[dict[str, Any]] = []
    self_loops: list[dict[str, Any]] = []

    for corpus_name, blob in (("smallmol", smallmol_raw), ("biologics", biologics_raw)):
        if not blob:
            continue
        for raw_edge in blob.get("edges", []) or []:
            if not isinstance(raw_edge, dict):
                continue
            src = str(raw_edge.get("source", "")).strip()
            tgt = str(raw_edge.get("target", "")).strip()
            rel = str(raw_edge.get("relation", "class_sibling")).strip() or "class_sibling"
            axis = str(raw_edge.get("axis", "")).strip().lower()
            if axis not in AXES:
                axis = RELATION_DEFAULT_AXIS.get(rel, "north")
            label = str(raw_edge.get("label", "")).strip() or rel.replace("_", " ").title()
            detail = str(raw_edge.get("detail", "")).strip()

            if src == tgt:
                self_loops.append({"source": src, "target": tgt, "relation": rel, "corpus": corpus_name})
                continue
            if src not in nodes_by_id or tgt not in nodes_by_id:
                dangling_edges.append({
                    "source": src,
                    "target": tgt,
                    "relation": rel,
                    "corpus": corpus_name,
                    "missing": [x for x in (src, tgt) if x not in nodes_by_id],
                })
                continue

            # Deduplicate exact directed edge (or symmetric pair for north/south with same relation)
            dedup_key = (
                min(src, tgt) if axis in ("north", "south") else src,
                max(src, tgt) if axis in ("north", "south") else tgt,
                axis,
                rel,
            )
            if dedup_key in seen_curated_keys:
                continue
            seen_curated_keys.add(dedup_key)
            curated_edges.append({
                "source": src,
                "target": tgt,
                "relation": rel,
                "axis": axis,
                "label": label,
                "detail": detail,
            })

    # 3. Symmetrize curated edges into directional adjacency per node
    curated_compass: dict[str, dict[str, list[dict[str, Any]]]] = {
        nid: {ax: [] for ax in AXES} for nid in node_order
    }
    curated_adj: dict[str, list[dict[str, Any]]] = {nid: [] for nid in node_order}
    seen_axis_target: dict[tuple[str, str], set[str]] = collections.defaultdict(set)

    for edge in curated_edges:
        src, tgt = edge["source"], edge["target"]
        src_node, tgt_node = nodes_by_id[src], nodes_by_id[tgt]
        ax = edge["axis"]
        inv_ax = INVERSE_AXIS[ax]
        rel = edge["relation"]
        label = edge["label"]
        detail = edge["detail"]

        # Forward: src -> tgt
        fwd_exit = _make_exit(tgt_node, rel, label, detail, False)
        if tgt not in seen_axis_target[(src, ax)]:
            curated_compass[src][ax].append(fwd_exit)
            seen_axis_target[(src, ax)].add(tgt)
        curated_adj[src].append({**fwd_exit, "axis": ax})

        # Inverse: tgt -> src
        inv_label = _invert_label(label, rel, ax, src_node, tgt_node)
        inv_exit = _make_exit(src_node, rel, inv_label, detail, False)
        if src not in seen_axis_target[(tgt, inv_ax)]:
            curated_compass[tgt][inv_ax].append(inv_exit)
            seen_axis_target[(tgt, inv_ax)].add(src)
        curated_adj[tgt].append({**inv_exit, "axis": inv_ax})

    # 4. Precompute full compass (curated first, then inferred bridges) for every node
    full_adj: dict[str, list[dict[str, Any]]] = {nid: list(curated_adj[nid]) for nid in node_order}
    inferred_exit_count = 0
    nodes_missing_compass_axis: list[str] = []

    for node in all_nodes:
        nid = node["id"]
        compass = _compute_inferred_exits(
            node,
            all_nodes,
            curated_compass[nid],
            doctrine_names,
            platform_names,
            method_names,
        )
        node["compass"] = compass
        for ax in AXES:
            exits = compass[ax]
            if len(all_nodes) >= 2 and not exits:
                nodes_missing_compass_axis.append(f"{nid}:{ax}")
            for ex in exits:
                if ex["inferred"]:
                    inferred_exit_count += 1
                    full_adj[nid].append({**ex, "axis": ax})

    # 5. Summary stats
    mod_counts = collections.Counter(n["modality"] for n in all_nodes)
    era_counts = collections.Counter(n["era"] for n in all_nodes if n["era"])
    class_counts = collections.Counter(n["therapeutic_class"] for n in all_nodes if n["therapeutic_class"])
    years = [n["discovery_year"] for n in all_nodes if n["discovery_year"] > 0]
    countries_present = sorted({
        c for n in all_nodes for c in (n.get("brands_by_country") or {}).keys()
    })
    da_linked = sum(1 for n in all_nodes if n.get("drugatlas_slug"))

    stats = {
        "node_count": len(all_nodes),
        "smallmol_count": sum(1 for n in all_nodes if n.get("corpus") == "smallmol"),
        "biologics_count": sum(1 for n in all_nodes if n.get("corpus") == "biologics"),
        "curated_edge_count": len(curated_edges),
        "directed_curated_edge_count": sum(len(v) for v in curated_adj.values()),
        "inferred_exit_count": inferred_exit_count,
        "doctrine_count": len(doctrines),
        "manufacturing_platform_count": len(manufacturing_platforms),
        "application_method_count": len(application_methods),
        "inn_stem_count": len(inn_stems),
        "drugatlas_linked_count": da_linked,
        "therapeutic_class_count": len(class_counts),
        "modalities": dict(sorted(mod_counts.items())),
        "eras": dict(sorted(era_counts.items())),
        "countries": countries_present,
        "year_range": {"min": min(years) if years else None, "max": max(years) if years else None},
        "zero_dead_ends": (len(all_nodes) < 2) or (len(nodes_missing_compass_axis) == 0),
        "validation": {
            "dangling_edge_count": len(dangling_edges),
            "dangling_edges": dangling_edges,
            "self_loop_count": len(self_loops),
            "self_loops": self_loops,
            "duplicate_node_ids": duplicate_node_ids,
            "missing_files": missing_files,
            "nodes_missing_compass_axis": nodes_missing_compass_axis,
        },
    }

    meta = {
        "title": "Medicine Web — Endless Atlas of Pharmacology, Law & Manufacturing",
        "sub_dashboard": 21,
        "slug": "medweb",
        "axes": {
            "west": {"label": "Past / Ancestor", "keys": ["ArrowLeft", "A"]},
            "east": {"label": "Future / Successor", "keys": ["ArrowRight", "D"]},
            "north": {"label": "Cross-Border / Class Sibling", "keys": ["ArrowUp", "W"]},
            "south": {"label": "Manufacturing / IP / Route Twin", "keys": ["ArrowDown", "S"]},
        },
        "quiz_categories": list(QUIZ_CATEGORIES),
        "default_start_node": "aspirin" if "aspirin" in nodes_by_id else (node_order[0] if node_order else None),
    }

    state = {
        "meta": meta,
        "nodes": all_nodes,
        "nodes_by_id": nodes_by_id,
        "edges": curated_edges,
        "curated_adj": curated_adj,
        "full_adj": full_adj,
        "doctrines": doctrines,
        "doctrines_by_id": doctrines_by_id,
        "manufacturing_platforms": manufacturing_platforms,
        "platforms_by_id": platforms_by_id,
        "application_methods": application_methods,
        "inn_stems": inn_stems,
        "stats": stats,
    }
    if data_root == DATA_ROOT:
        _CACHE["key"] = cache_key
        _CACHE["state"] = state
    return state


def payload(data_root: Path = DATA_ROOT) -> dict[str, Any]:
    """Full Medicine Web payload for GET /api/medweb."""
    st = _load_state(data_root)
    return {
        "meta": st["meta"],
        "nodes": st["nodes"],
        "edges": st["edges"],
        "doctrines": st["doctrines"],
        "manufacturing_platforms": st["manufacturing_platforms"],
        "application_methods": st["application_methods"],
        "inn_stems": st["inn_stems"],
        "stats": st["stats"],
    }


def _match_application_methods(node: dict[str, Any], methods: list[dict[str, Any]]) -> list[dict[str, Any]]:
    if not methods:
        return []
    haystack = " ".join([
        node["application"].get("primary_route", ""),
        " ".join(node["application"].get("routes", [])),
        " ".join(node["application"].get("dosage_forms", [])),
    ]).lower()
    route_hints = {
        "oral_solid": ("oral", "tablet", "capsule", "pill", "lozenge"),
        "oral_liquid_syrup": ("syrup", "suspension", "elixir", "oral liquid", "solution"),
        "topical": ("topical", "cream", "gel", "ointment", "lotion", "foam", "shampoo"),
        "transdermal_patch": ("transdermal", "patch"),
        "inhalation": ("inhal", "mdi", "dpi", "nebul", "aerosol"),
        "subcutaneous": ("subcutaneous", "sc ", "subcut", "autoinjector", "pen"),
        "intravenous": ("intravenous", "iv ", "infusion"),
        "intramuscular": ("intramuscular", "im "),
        "intravitreal": ("intravitreal", "eye", "ophthalmic injection"),
        "intrathecal": ("intrathecal", "lumbar", "csf"),
        "ophthalmic_nasal": ("ophthalmic", "nasal", "eye drop", "spray"),
        "ex_vivo_cell": ("ex vivo", "car-t", "crispr", "autologous", "cell infusion"),
    }
    matched: list[dict[str, Any]] = []
    for m in methods:
        mid = str(m.get("id", ""))
        mname = str(m.get("name", "")).lower()
        hints = route_hints.get(mid, (mid.replace("_", " "), mname))
        if any(h in haystack for h in hints):
            matched.append(m)
    return matched


def _match_inn_stems(node: dict[str, Any], stems: list[dict[str, Any]]) -> list[dict[str, Any]]:
    if not stems:
        return []
    nid = node["id"]
    inn_low = (node.get("inn") or "").lower()
    name_low = (node.get("name") or "").lower()
    matched: list[dict[str, Any]] = []
    for st in stems:
        ex_ids = set(st.get("example_ids") or [])
        stem = str(st.get("stem", "")).lower().lstrip("-")
        if nid in ex_ids or (stem and (stem in inn_low or stem in name_low)):
            matched.append(st)
    return matched


def get_node(node_id: str, data_root: Path = DATA_ROOT) -> dict[str, Any] | None:
    """Single-node dossier + compass + neighbors + linked doctrines/platforms for GET /api/medweb/node/<id>."""
    st = _load_state(data_root)
    node = st["nodes_by_id"].get(node_id)
    if node is None:
        return None

    neighbors_map: dict[str, dict[str, Any]] = {}
    for ax in AXES:
        for ex in node["compass"][ax]:
            tid = ex["target_id"]
            if tid not in neighbors_map:
                t_node = st["nodes_by_id"][tid]
                neighbors_map[tid] = {
                    "id": tid,
                    "name": t_node["name"],
                    "inn": t_node["inn"],
                    "modality": t_node["modality"],
                    "modality_label": t_node["modality_label"],
                    "therapeutic_class": t_node["therapeutic_class"],
                    "discovery_year": t_node["discovery_year"],
                    "axis": ax,
                    "relation": ex["relation"],
                    "label": ex["label"],
                    "inferred": ex["inferred"],
                }

    linked_doctrines = [
        st["doctrines_by_id"][did]
        for did in node["ip_protection"]["doctrine_ids"]
        if did in st["doctrines_by_id"]
    ]
    linked_platforms = [
        st["platforms_by_id"][pid]
        for pid in node["manufacturing"]["platform_ids"]
        if pid in st["platforms_by_id"]
    ]
    curated_touching = [
        e for e in st["edges"] if e["source"] == node_id or e["target"] == node_id
    ]

    return {
        "node": node,
        "compass": node["compass"],
        "neighbors": list(neighbors_map.values()),
        "linked_doctrines": linked_doctrines,
        "linked_platforms": linked_platforms,
        "linked_application_methods": _match_application_methods(node, st["application_methods"]),
        "linked_inn_stems": _match_inn_stems(node, st["inn_stems"]),
        "curated_edges": curated_touching,
    }


def _bfs_path(
    adj: dict[str, list[dict[str, Any]]],
    nodes_by_id: dict[str, dict[str, Any]],
    from_id: str,
    to_id: str,
) -> list[dict[str, Any]] | None:
    if from_id == to_id:
        return []
    queue: collections.deque[str] = collections.deque([from_id])
    parent: dict[str, tuple[str, dict[str, Any]] | None] = {from_id: None}

    while queue:
        cur = queue.popleft()
        # Deterministic ordering: curated first, then target_id
        exits = sorted(adj.get(cur, []), key=lambda e: (1 if e["inferred"] else 0, e["target_id"]))
        for ex in exits:
            nxt = ex["target_id"]
            if nxt in parent:
                continue
            parent[nxt] = (cur, ex)
            if nxt == to_id:
                hops: list[dict[str, Any]] = []
                walker = to_id
                while parent[walker] is not None:
                    prev_id, edge_info = parent[walker]  # type: ignore[misc]
                    hops.append({
                        "from_id": prev_id,
                        "from_name": nodes_by_id[prev_id]["name"],
                        "to_id": walker,
                        "to_name": nodes_by_id[walker]["name"],
                        "axis": edge_info["axis"],
                        "relation": edge_info["relation"],
                        "label": edge_info["label"],
                        "detail": edge_info["detail"],
                        "inferred": bool(edge_info["inferred"]),
                    })
                    walker = prev_id
                hops.reverse()
                for idx, hop in enumerate(hops, start=1):
                    hop["step"] = idx
                return hops
            queue.append(nxt)
    return None


def find_path(from_id: str, to_id: str, data_root: Path = DATA_ROOT) -> dict[str, Any]:
    """Shortest path between any two medicine nodes (prefers curated edges, falls back to full graph)."""
    st = _load_state(data_root)
    nodes_by_id = st["nodes_by_id"]

    if not from_id or not to_id or from_id not in nodes_by_id or to_id not in nodes_by_id:
        missing = [x for x in (from_id, to_id) if not x or x not in nodes_by_id]
        return {
            "from": from_id,
            "to": to_id,
            "found": False,
            "hop_count": 0,
            "uses_inferred": False,
            "node_ids": [],
            "hops": [],
            "error": f"Unknown node id(s): {', '.join(missing) or 'empty'}",
        }

    if from_id == to_id:
        return {
            "from": from_id,
            "to": to_id,
            "from_name": nodes_by_id[from_id]["name"],
            "to_name": nodes_by_id[to_id]["name"],
            "found": True,
            "hop_count": 0,
            "uses_inferred": False,
            "node_ids": [from_id],
            "hops": [],
        }

    # Prefer curated-only path first so narratives are richest
    hops = _bfs_path(st["curated_adj"], nodes_by_id, from_id, to_id)
    if hops is None:
        hops = _bfs_path(st["full_adj"], nodes_by_id, from_id, to_id)

    if hops is None:
        return {
            "from": from_id,
            "to": to_id,
            "from_name": nodes_by_id[from_id]["name"],
            "to_name": nodes_by_id[to_id]["name"],
            "found": False,
            "hop_count": 0,
            "uses_inferred": False,
            "node_ids": [],
            "hops": [],
        }

    node_ids = [from_id] + [h["to_id"] for h in hops]
    return {
        "from": from_id,
        "to": to_id,
        "from_name": nodes_by_id[from_id]["name"],
        "to_name": nodes_by_id[to_id]["name"],
        "found": True,
        "hop_count": len(hops),
        "uses_inferred": any(h["inferred"] for h in hops),
        "node_ids": node_ids,
        "hops": hops,
    }


# ---------------------------------------------------------------------------
# Dynamic Multi-Category Quiz Generator
# ---------------------------------------------------------------------------

def _qid(category: str, prompt: str, answer: str) -> str:
    digest = hashlib.sha1(f"{category}|{prompt}|{answer}".encode("utf-8")).hexdigest()[:10]
    return f"q_{category}_{digest}"


def _clean_choice(text: str) -> str:
    return re.sub(r"\s+", " ", (text or "").strip())


def _mask_drug_mentions(text: str, node: dict[str, Any]) -> str:
    """Replace drug name/INN/brand strings in a clue so the question does not give away the answer."""
    masked = text
    terms: list[str] = []
    for raw in (node["name"], node["inn"]):
        if not raw:
            continue
        terms.append(raw)
        base = re.sub(r"\([^)]*\)", "", raw).strip()
        if base:
            terms.append(base)
        for inside in re.findall(r"\(([^)]+)\)", raw):
            terms.append(inside.strip())
    for cinfo in (node.get("brands_by_country") or {}).values():
        if isinstance(cinfo, dict):
            for b in cinfo.get("brands") or []:
                if isinstance(b, str) and len(b.strip()) >= 4:
                    terms.append(b.strip())
    # Longest first to avoid partial replacements
    for term in sorted({t for t in terms if len(t) >= 4}, key=len, reverse=True):
        masked = re.sub(rf"\b{re.escape(term)}\b", "[this medicine]", masked, flags=re.IGNORECASE)
    return masked


def _build_question(
    category: str,
    difficulty: str,
    prompt: str,
    correct_choice: str,
    distractors: list[str],
    explanation: str,
    node_ids: list[str],
    doctrine_ids: list[str],
    rng: random.Random,
) -> dict[str, Any] | None:
    ans = _clean_choice(correct_choice)
    if not ans:
        return None
    seen_lower = {ans.lower()}
    clean_distractors: list[str] = []
    for d in distractors:
        cd = _clean_choice(d)
        if not cd or cd.lower() in seen_lower:
            continue
        seen_lower.add(cd.lower())
        clean_distractors.append(cd)
        if len(clean_distractors) == 3:
            break
    if len(clean_distractors) < 3:
        return None

    choices = [ans] + clean_distractors
    rng.shuffle(choices)
    correct_index = choices.index(ans)

    return {
        "id": _qid(category, prompt, ans),
        "category": category,
        "difficulty": difficulty,
        "prompt": prompt,
        "choices": choices,
        "correct_index": correct_index,
        "explanation": explanation,
        "node_ids": list(dict.fromkeys(node_ids)),
        "doctrine_ids": list(dict.fromkeys(doctrine_ids)),
    }


def _gen_cross_border_questions(st: dict[str, Any], rng: random.Random) -> list[dict[str, Any]]:
    nodes = st["nodes"]
    if len(nodes) < 4:
        return []
    out: list[dict[str, Any]] = []

    # Map (country, brand_lower) -> set of node_ids so we only ask about unambiguous brands
    brand_owners: dict[tuple[str, str], set[str]] = collections.defaultdict(set)
    country_brand_pool: dict[str, list[tuple[str, str, str]]] = collections.defaultdict(list)
    for n in nodes:
        for cc, info in (n.get("brands_by_country") or {}).items():
            if not isinstance(info, dict):
                continue
            for b in info.get("brands") or []:
                bc = _clean_choice(str(b))
                if not bc or bc.lower().startswith("generic"):
                    continue
                brand_owners[(cc, bc.lower())].add(n["id"])
                country_brand_pool[cc].append((bc, n["id"], n["name"]))

    # 1. Brand -> Medicine identification
    for n in nodes:
        for cc, info in (n.get("brands_by_country") or {}).items():
            if not isinstance(info, dict):
                continue
            brands = [_clean_choice(str(b)) for b in (info.get("brands") or []) if _clean_choice(str(b))]
            for brand in brands[:2]:
                if brand.lower().startswith("generic") or brand.lower() == n["name"].lower():
                    continue
                if len(brand_owners[(cc, brand.lower())]) != 1:
                    continue
                # Distractors: other medicines preferably same modality/class
                cands = [o for o in nodes if o["id"] != n["id"]]
                rng.shuffle(cands)
                cands.sort(key=lambda o: (0 if o["modality"] == n["modality"] else 1))
                distractors = [o["name"] for o in cands]
                c_label = COUNTRY_LABELS.get(cc, cc)
                note = info.get("formulation_note") or info.get("status") or ""
                prompt = f"In {c_label}, which medicine is marketed under the brand name '{brand}'?"
                expl = (
                    f"'{brand}' is the {c_label} brand for {n['name']} (INN: {n['inn']}). "
                    f"Status: {info.get('status', 'listed')}. {note}".strip()
                )
                q = _build_question("cross_border", "foundation", prompt, n["name"], distractors, expl, [n["id"]], [], rng)
                if q:
                    out.append(q)

    # 2. Cross-border brand translation (e.g., US -> FR, US -> IN, FR -> US, UK -> US)
    pairs = [("US", "FR"), ("US", "IN"), ("FR", "US"), ("US", "UK"), ("US", "JP"), ("US", "CA")]
    for n in nodes:
        bbc = n.get("brands_by_country") or {}
        for src_cc, dst_cc in pairs:
            src_info = bbc.get(src_cc)
            dst_info = bbc.get(dst_cc)
            if not isinstance(src_info, dict) or not isinstance(dst_info, dict):
                continue
            src_brands = [_clean_choice(str(b)) for b in (src_info.get("brands") or []) if _clean_choice(str(b))]
            dst_brands = [_clean_choice(str(b)) for b in (dst_info.get("brands") or []) if _clean_choice(str(b))]
            if not src_brands or not dst_brands:
                continue
            sb, db = src_brands[0], dst_brands[0]
            if sb.lower() == db.lower() or sb.lower().startswith("generic") or db.lower().startswith("generic"):
                continue
            if len(brand_owners[(src_cc, sb.lower())]) != 1 or len(brand_owners[(dst_cc, db.lower())]) != 1:
                continue
            # Distractors: brands sold in dst_cc belonging to OTHER medicines (not n)
            n_dst_low = {b.lower() for b in dst_brands}
            pool = [b for b, oid, _ in country_brand_pool[dst_cc] if oid != n["id"] and b.lower() not in n_dst_low]
            rng.shuffle(pool)
            src_label = COUNTRY_LABELS.get(src_cc, src_cc)
            dst_label = COUNTRY_LABELS.get(dst_cc, dst_cc)
            prompt = (
                f"A patient taking '{sb}' ({n['inn']}) in {src_label} travels to {dst_label}. "
                f"Which local brand contains the same active ingredient?"
            )
            expl = (
                f"In {dst_label}, {n['name']} ({n['inn']}) is sold as '{db}' "
                f"({dst_info.get('status', '')}). {dst_info.get('formulation_note', '')}".strip()
            )
            q = _build_question("cross_border", "intermediate", prompt, db, pool, expl, [n["id"]], [], rng)
            if q:
                out.append(q)

    return out


def _gen_patents_questions(st: dict[str, Any], rng: random.Random) -> list[dict[str, Any]]:
    nodes = st["nodes"]
    if len(nodes) < 4:
        return []
    out: list[dict[str, Any]] = []

    # 1. US vs EU/India effective LOE year for a specific medicine
    for n in nodes:
        for row in n.get("patent_cliff") or []:
            if not isinstance(row, dict):
                continue
            cc = str(row.get("country", "")).strip()
            loe = row.get("effective_loe")
            if not cc or not isinstance(loe, int) or loe < 1900:
                continue
            c_label = COUNTRY_LABELS.get(cc, cc)
            # Generate 3 plausible distinct wrong years around loe
            offsets = [-11, -7, -5, -4, -3, 3, 4, 5, 7, 10]
            rng.shuffle(offsets)
            distractors = [str(loe + off) for off in offsets if 1900 <= loe + off <= 2042]
            prompt = f"In what year did (or will) effective loss of exclusivity (LOE) occur for {n['name']} in {c_label}?"
            expl = (
                f"{n['name']} effective LOE in {c_label} is {loe}"
                + (f" (primary patent expiry: {row.get('patent_expiry')}). " if row.get("patent_expiry") else ". ")
                + str(row.get("note") or n["ip_protection"].get("legal_story") or "")
            ).strip()
            q = _build_question(
                "patents",
                "intermediate",
                prompt,
                str(loe),
                distractors,
                expl,
                [n["id"]],
                n["ip_protection"]["doctrine_ids"][:2],
                rng,
            )
            if q:
                out.append(q)
            break  # 1 LOE-year question per node keeps variety high

    # 2. Comparative LOE: which of 4 medicines has the LATEST US effective LOE?
    us_loe_nodes: list[tuple[dict[str, Any], int, str]] = []
    for n in nodes:
        for row in n.get("patent_cliff") or []:
            if isinstance(row, dict) and row.get("country") == "US" and isinstance(row.get("effective_loe"), int):
                us_loe_nodes.append((n, row["effective_loe"], str(row.get("note") or "")))
                break

    if len(us_loe_nodes) >= 4:
        shuffled = list(us_loe_nodes)
        rng.shuffle(shuffled)
        for i in range(0, min(len(shuffled) - 3, 40), 2):
            quartet = shuffled[i:i + 4]
            years = [yr for _, yr, _ in quartet]
            if len(set(years)) < 4:
                continue
            winner_node, winner_yr, winner_note = max(quartet, key=lambda x: x[1])
            others = [x[0]["name"] for x in quartet if x[0]["id"] != winner_node["id"]]
            summary_list = ", ".join(f"{x[0]['name']} ({x[1]})" for x in sorted(quartet, key=lambda x: -x[1]))
            prompt = "Which of these four medicines has the LATEST effective US loss of exclusivity (LOE)?"
            expl = f"{winner_node['name']} has the latest US LOE ({winner_yr}): {summary_list}. {winner_note}".strip()
            q = _build_question(
                "patents",
                "grandmaster",
                prompt,
                winner_node["name"],
                others,
                expl,
                [x[0]["id"] for x in quartet],
                winner_node["ip_protection"]["doctrine_ids"][:2],
                rng,
            )
            if q:
                out.append(q)

    # 3. Originator identification
    originator_pool = sorted({
        _clean_choice(n["ip_protection"]["originator"])
        for n in nodes
        if _clean_choice(n["ip_protection"]["originator"])
    })
    if len(originator_pool) >= 4:
        for n in nodes:
            orig = _clean_choice(n["ip_protection"]["originator"])
            if not orig or len(orig) < 3:
                continue
            # Avoid ambiguous generic/public originators like "Public domain" if many share them? No, each choice is distinct!
            distractors = [o for o in originator_pool if o.lower() != orig.lower()]
            rng.shuffle(distractors)
            prompt = f"Which originator developed and originally commercialized {n['name']} ({n['first_approval_year']})?"
            expl = (
                f"{n['name']} was originated by {orig}. Primary patent: "
                f"{n['ip_protection'].get('primary_patent', 'recorded in dossier')}. "
                f"{n['ip_protection'].get('legal_story', '')}"
            ).strip()
            q = _build_question(
                "patents",
                "foundation",
                prompt,
                orig,
                distractors,
                expl,
                [n["id"]],
                n["ip_protection"]["doctrine_ids"][:2],
                rng,
            )
            if q:
                out.append(q)

    return out


def _gen_generics_questions(st: dict[str, Any], rng: random.Random) -> list[dict[str, Any]]:
    nodes = st["nodes"]
    if len(nodes) < 4:
        return []
    out: list[dict[str, Any]] = []

    # Collect US vs EU/FR generic arrival gaps
    gap_records: list[tuple[dict[str, Any], int, int, int, str]] = []
    for n in nodes:
        by_c = {str(r.get("country")): r for r in (n.get("patent_cliff") or []) if isinstance(r, dict)}
        us = by_c.get("US")
        eu = by_c.get("EU_FR") or by_c.get("FR") or by_c.get("UK")
        if us and eu and isinstance(us.get("first_generic_year"), int) and isinstance(eu.get("first_generic_year"), int):
            gap = us["first_generic_year"] - eu["first_generic_year"]
            if gap >= 3:
                gap_records.append((n, eu["first_generic_year"], us["first_generic_year"], gap, str(us.get("note") or "")))

    for n, eu_yr, us_yr, gap, note in gap_records:
        # Distractors: nodes that do NOT have this exact (eu_yr, us_yr) pair
        cands = [
            o for o in nodes
            if o["id"] != n["id"]
            and not any(
                g[0]["id"] == o["id"] and g[1] == eu_yr and g[2] == us_yr
                for g in gap_records
            )
        ]
        rng.shuffle(cands)
        cands.sort(key=lambda o: (0 if o["modality"] == n["modality"] else 1))
        prompt = (
            f"For which medicine did first generic/biosimilar competition arrive in EU/FR in {eu_yr}, "
            f"but remain delayed in the US until {us_yr} ({gap} years later)?"
        )
        expl = (
            f"{n['name']} experienced a {gap}-year US vs EU/FR generic/biosimilar delay "
            f"(EU/FR: {eu_yr} vs US: {us_yr}). {note or n['ip_protection'].get('legal_story', '')}"
        ).strip()
        q = _build_question(
            "generics",
            "grandmaster",
            prompt,
            n["name"],
            [o["name"] for o in cands],
            expl,
            [n["id"]],
            n["ip_protection"]["doctrine_ids"][:2],
            rng,
        )
        if q:
            out.append(q)

    # First generic / biosimilar arrival year questions
    for n in nodes:
        for row in n.get("patent_cliff") or []:
            if not isinstance(row, dict):
                continue
            cc = str(row.get("country", ""))
            fgy = row.get("first_generic_year")
            makers = [str(m) for m in (row.get("first_generic_makers") or []) if m]
            drop = row.get("price_drop_pct")
            if cc not in ("US", "EU_FR", "IN") or not isinstance(fgy, int):
                continue
            c_label = COUNTRY_LABELS.get(cc, cc)
            offsets = [-8, -5, -4, -3, 3, 4, 6, 9]
            rng.shuffle(offsets)
            distractors = [str(fgy + off) for off in offsets if 1900 <= fgy + off <= 2040]
            prompt = f"In which year did the first generic or biosimilar version of {n['name']} enter {c_label}?"
            maker_txt = f" Early entrants included {', '.join(makers[:3])}." if makers else ""
            drop_txt = f" Price fell roughly {drop}%." if isinstance(drop, int) else ""
            expl = f"In {c_label}, first generic/biosimilar entry for {n['name']} occurred in {fgy}.{maker_txt}{drop_txt} {row.get('note', '')}".strip()
            q = _build_question(
                "generics",
                "intermediate",
                prompt,
                str(fgy),
                distractors,
                expl,
                [n["id"]],
                n["ip_protection"]["doctrine_ids"][:2],
                rng,
            )
            if q:
                out.append(q)
            break

    # Price drop comparison (strictly distinct drops among 4 nodes)
    drop_nodes: list[tuple[dict[str, Any], int, str]] = []
    for n in nodes:
        for row in n.get("patent_cliff") or []:
            if isinstance(row, dict) and row.get("country") == "US" and isinstance(row.get("price_drop_pct"), int):
                drop_nodes.append((n, row["price_drop_pct"], str(row.get("note") or "")))
                break
    if len(drop_nodes) >= 4:
        shuffled = list(drop_nodes)
        rng.shuffle(shuffled)
        for i in range(0, min(len(shuffled) - 3, 32), 2):
            quartet = shuffled[i:i + 4]
            if len({d for _, d, _ in quartet}) < 4:
                continue
            winner, wdrop, wnote = max(quartet, key=lambda x: x[1])
            others = [x[0]["name"] for x in quartet if x[0]["id"] != winner["id"]]
            breakdown = ", ".join(f"{x[0]['name']} (~{x[1]}%)" for x in sorted(quartet, key=lambda x: -x[1]))
            prompt = "Which of these four medicines saw the LARGEST post-exclusivity US price drop (%)?"
            expl = f"{winner['name']} saw the steepest drop (~{wdrop}%): {breakdown}. {wnote}".strip()
            q = _build_question(
                "generics",
                "intermediate",
                prompt,
                winner["name"],
                others,
                expl,
                [x[0]["id"] for x in quartet],
                winner["ip_protection"]["doctrine_ids"][:2],
                rng,
            )
            if q:
                out.append(q)

    return out


def _gen_manufacturing_questions(st: dict[str, Any], rng: random.Random) -> list[dict[str, Any]]:
    nodes = st["nodes"]
    platforms = st["manufacturing_platforms"]
    platforms_by_id = st["platforms_by_id"]
    out: list[dict[str, Any]] = []

    # 1. Medicine -> Manufacturing platform (1 true platform, 3 platforms NOT used by this medicine)
    if len(platforms) >= 4:
        all_pids = [p["id"] for p in platforms if p.get("id") and p.get("name")]
        for n in nodes:
            npids = [pid for pid in n["manufacturing"]["platform_ids"] if pid in platforms_by_id]
            if not npids:
                continue
            chosen_pid = npids[0]
            chosen_name = platforms_by_id[chosen_pid]["name"]
            wrong_pids = [pid for pid in all_pids if pid not in set(npids)]
            rng.shuffle(wrong_pids)
            distractors = [platforms_by_id[pid]["name"] for pid in wrong_pids]
            prompt = f"Which manufacturing platform is used to produce {n['name']} ({n['modality_label']})?"
            expl = (
                f"{n['name']} uses {chosen_name}. API process: {n['manufacturing'].get('api_process', '')} "
                f"Formulation: {n['manufacturing'].get('formulation_process', '')}"
            ).strip()
            q = _build_question("manufacturing", "foundation", prompt, chosen_name, distractors, expl, [n["id"]], [], rng)
            if q:
                out.append(q)

    # 2. Platform -> Medicine (1 medicine using platform, 3 medicines NOT using it)
    for plat in platforms:
        pid = plat.get("id")
        pname = plat.get("name")
        if not pid or not pname:
            continue
        users = [n for n in nodes if pid in n["manufacturing"]["platform_ids"]]
        non_users = [n for n in nodes if pid not in n["manufacturing"]["platform_ids"]]
        if not users or len(non_users) < 3:
            continue
        rng.shuffle(users)
        for u in users[:3]:
            rng.shuffle(non_users)
            prompt = f"Which of these medicines is manufactured via the '{pname}' platform?"
            expl = (
                f"{u['name']} relies on {pname}. {plat.get('summary', '')} "
                f"API process: {u['manufacturing'].get('api_process', '')}"
            ).strip()
            q = _build_question(
                "manufacturing",
                "intermediate",
                prompt,
                u["name"],
                [x["name"] for x in non_users],
                expl,
                [u["id"]],
                [],
                rng,
            )
            if q:
                out.append(q)

    # 3. Platform reference definition questions (quality risks / scale -> platform name)
    if len(platforms) >= 4:
        for plat in platforms:
            pname = _clean_choice(str(plat.get("name", "")))
            risks = _clean_choice(str(plat.get("quality_risks", "")))
            if not pname or not risks:
                continue
            distractors = [str(p["name"]) for p in platforms if p.get("id") != plat.get("id") and p.get("name")]
            rng.shuffle(distractors)
            prompt = f"Which pharmaceutical manufacturing platform is most associated with these quality risks: \"{risks}\"?"
            expl = f"{pname} ({plat.get('category', '')}): {plat.get('summary', '')} Scale/CapEx: {plat.get('scale_and_capex', '')}".strip()
            q = _build_question("manufacturing", "grandmaster", prompt, pname, distractors, expl, [], [], rng)
            if q:
                out.append(q)

    return out


def _gen_application_questions(st: dict[str, Any], rng: random.Random) -> list[dict[str, Any]]:
    nodes = st["nodes"]
    methods = st["application_methods"]
    out: list[dict[str, Any]] = []

    # 1. Primary route of administration (1 true route, 3 distinct routes NOT in node's routes)
    method_names = {str(m.get("id", "")): str(m.get("name", "")) for m in methods if isinstance(m, dict) and m.get("id") and m.get("name")}

    def _route_label(raw_route: str) -> str:
        tok = _norm_token(raw_route)
        if tok in method_names:
            return method_names[tok]
        return _clean_choice(raw_route.replace("_", " ").title() if "_" in raw_route else raw_route)

    all_routes = sorted({
        _route_label(n["application"]["primary_route"])
        for n in nodes
        if _clean_choice(n["application"]["primary_route"])
    })
    if len(all_routes) >= 4:
        for n in nodes:
            pr_raw = _clean_choice(n["application"]["primary_route"])
            if not pr_raw:
                continue
            pr = _route_label(pr_raw)
            node_route_set = {pr.lower(), pr_raw.lower()} | {
                _route_label(r).lower() for r in n["application"]["routes"] if r
            } | {
                _clean_choice(r).lower() for r in n["application"]["routes"] if r
            }
            distractors = [r for r in all_routes if r.lower() not in node_route_set]
            rng.shuffle(distractors)
            prompt = f"What is the primary route of administration for {n['name']}?"
            forms = ", ".join(n["application"]["dosage_forms"][:4])
            expl = (
                f"{n['name']} is primarily administered via {pr}"
                + (f" (dosage forms: {forms}). " if forms else ". ")
                + f"Bioavailability: {n['application'].get('bioavailability', 'varies')}. "
                + f"Vehicle/excipients: {n['application'].get('vehicle_and_excipients', '')}"
            ).strip()
            q = _build_question("application", "foundation", prompt, pr, distractors, expl, [n["id"]], [], rng)
            if q:
                out.append(q)

    # 2. Cold-chain / specialized storage identification
    def _storage_bucket(storage: str) -> str | None:
        s = (storage or "").lower()
        if "-70" in s or "-80" in s or "-60" in s or "ultra-cold" in s or "cryo" in s or "liquid nitrogen" in s:
            return "ultra_cold"
        if "2–8" in s or "2-8" in s or "2 to 8" in s or "refrigerat" in s or "cold chain" in s or "cold-chain" in s:
            return "refrigerated"
        if "room" in s or "20–25" in s or "20-25" in s or "ambient" in s or "15–30" in s or "15-30" in s or "below 25" in s or "below 30" in s:
            return "ambient"
        return None

    ultra_nodes = [n for n in nodes if _storage_bucket(n["application"]["storage"]) == "ultra_cold"]
    fridge_nodes = [n for n in nodes if _storage_bucket(n["application"]["storage"]) == "refrigerated"]
    ambient_nodes = [n for n in nodes if _storage_bucket(n["application"]["storage"]) == "ambient"]

    if len(ambient_nodes) >= 3:
        for n in ultra_nodes:
            rng.shuffle(ambient_nodes)
            prompt = "Which of these medicines requires ultra-cold or cryogenic storage/logistics?"
            expl = f"{n['name']} storage requirement: {n['application']['storage']}."
            q = _build_question(
                "application",
                "intermediate",
                prompt,
                n["name"],
                [a["name"] for a in ambient_nodes],
                expl,
                [n["id"]],
                [],
                rng,
            )
            if q:
                out.append(q)
        for n in fridge_nodes[:12]:
            rng.shuffle(ambient_nodes)
            prompt = "Which of these medicines requires refrigerated cold-chain storage (typically 2–8°C)?"
            expl = f"{n['name']} requires cold-chain storage: {n['application']['storage']}."
            q = _build_question(
                "application",
                "foundation",
                prompt,
                n["name"],
                [a["name"] for a in ambient_nodes],
                expl,
                [n["id"]],
                [],
                rng,
            )
            if q:
                out.append(q)

    # 3. Application method science (excipient_science / limitations -> method name)
    if len(methods) >= 4:
        for m in methods:
            mname = _clean_choice(str(m.get("name", "")))
            sci = _clean_choice(str(m.get("excipient_science", "")))
            if not mname or not sci:
                continue
            distractors = [str(o["name"]) for o in methods if o.get("id") != m.get("id") and o.get("name")]
            rng.shuffle(distractors)
            prompt = f"Which route of administration relies on this formulation science: \"{sci}\"?"
            expl = (
                f"{mname}: onset {m.get('onset', '')}, bioavailability {m.get('bioavailability_range', '')}. "
                f"Advantages: {m.get('key_advantages', '')}"
            ).strip()
            q = _build_question("application", "grandmaster", prompt, mname, distractors, expl, [], [], rng)
            if q:
                out.append(q)

    return out


def _gen_history_questions(st: dict[str, Any], rng: random.Random) -> list[dict[str, Any]]:
    nodes = st["nodes"]
    if len(nodes) < 4:
        return []
    out: list[dict[str, Any]] = []

    # 1. Earliest discovered among 4 strictly distinct discovery years
    shuffled = [n for n in nodes if n["discovery_year"] > 0]
    rng.shuffle(shuffled)
    for i in range(0, min(len(shuffled) - 3, 44), 2):
        quartet = shuffled[i:i + 4]
        if len({n["discovery_year"] for n in quartet}) < 4:
            continue
        earliest = min(quartet, key=lambda n: n["discovery_year"])
        others = [n["name"] for n in quartet if n["id"] != earliest["id"]]
        chron = " → ".join(f"{n['name']} ({n['discovery_year']})" for n in sorted(quartet, key=lambda n: n["discovery_year"]))
        prompt = "Which of these four medicines was discovered EARLIEST?"
        expl = f"Chronological discovery order: {chron}. Origin of {earliest['name']}: {earliest['origin']}."
        q = _build_question(
            "history",
            "foundation",
            prompt,
            earliest["name"],
            others,
            expl,
            [n["id"] for n in quartet],
            [],
            rng,
        )
        if q:
            out.append(q)

    # 2. Most recently approved among 4 strictly distinct approval years
    app_nodes = [n for n in nodes if n["first_approval_year"] > 0]
    rng.shuffle(app_nodes)
    for i in range(0, min(len(app_nodes) - 3, 40), 2):
        quartet = app_nodes[i:i + 4]
        if len({n["first_approval_year"] for n in quartet}) < 4:
            continue
        newest = max(quartet, key=lambda n: n["first_approval_year"])
        others = [n["name"] for n in quartet if n["id"] != newest["id"]]
        chron = " → ".join(
            f"{n['name']} ({n['first_approval_year']})"
            for n in sorted(quartet, key=lambda n: n["first_approval_year"])
        )
        prompt = "Which of these four medicines received its first regulatory approval MOST RECENTLY?"
        expl = f"Approval timeline: {chron}. {newest['name']} was first approved by {newest['first_approval_agency'] or 'regulators'} in {newest['first_approval_year']}."
        q = _build_question(
            "history",
            "intermediate",
            prompt,
            newest["name"],
            others,
            expl,
            [n["id"] for n in quartet],
            [],
            rng,
        )
        if q:
            out.append(q)

    # 3. Masked historical milestone from timeline
    for n in nodes:
        tl = [t for t in n.get("timeline") or [] if isinstance(t, dict) and t.get("year") and t.get("event")]
        if not tl:
            continue
        ev = tl[0]
        raw_ev = _clean_choice(str(ev["event"]))
        masked_ev = _mask_drug_mentions(raw_ev, n)
        if len(masked_ev) < 24:
            continue
        cands = [o for o in nodes if o["id"] != n["id"]]
        rng.shuffle(cands)
        cands.sort(key=lambda o: (0 if o["modality"] == n["modality"] else 1))
        prompt = f"Which medicine matches this {ev['year']} historical milestone: \"{masked_ev}\"?"
        expl = f"{n['name']} ({ev['year']}): {raw_ev}. {n['summary']}"
        q = _build_question(
            "history",
            "grandmaster",
            prompt,
            n["name"],
            [o["name"] for o in cands],
            expl,
            [n["id"]],
            [],
            rng,
        )
        if q:
            out.append(q)

    return out


def _gen_law_questions(st: dict[str, Any], rng: random.Random) -> list[dict[str, Any]]:
    nodes = st["nodes"]
    doctrines = st["doctrines"]
    doctrines_by_id = st["doctrines_by_id"]
    inn_stems = st["inn_stems"]
    out: list[dict[str, Any]] = []

    # 1. Medicine -> IP Doctrine (1 doctrine in node's doctrine_ids, 3 NOT in node's doctrine_ids)
    if len(doctrines) >= 4:
        all_dids = [d["id"] for d in doctrines if d.get("id") and d.get("name")]
        for n in nodes:
            ndids = [did for did in n["ip_protection"]["doctrine_ids"] if did in doctrines_by_id]
            if not ndids:
                continue
            chosen_did = ndids[0]
            chosen_name = doctrines_by_id[chosen_did]["name"]
            wrong_dids = [did for did in all_dids if did not in set(ndids)]
            rng.shuffle(wrong_dids)
            prompt = f"Which pharmaceutical IP or regulatory doctrine is prominently illustrated by {n['name']}?"
            expl = (
                f"{n['name']} illustrates {chosen_name} ({doctrines_by_id[chosen_did].get('jurisdiction', '')}). "
                f"{n['ip_protection'].get('legal_story', '')}"
            ).strip()
            q = _build_question(
                "law",
                "intermediate",
                prompt,
                chosen_name,
                [doctrines_by_id[d]["name"] for d in wrong_dids],
                expl,
                [n["id"]],
                [chosen_did],
                rng,
            )
            if q:
                out.append(q)

    # 2. Doctrine -> Landmark Medicine (1 medicine with doctrine, 3 without)
    for doc in doctrines:
        did = doc.get("id")
        dname = doc.get("name")
        if not did or not dname:
            continue
        matching = [n for n in nodes if did in n["ip_protection"]["doctrine_ids"]]
        non_matching = [n for n in nodes if did not in n["ip_protection"]["doctrine_ids"]]
        if not matching or len(non_matching) < 3:
            continue
        rng.shuffle(matching)
        for mnode in matching[:2]:
            rng.shuffle(non_matching)
            prompt = f"Which of these medicines is a textbook case of '{dname}'?"
            expl = (
                f"{mnode['name']} exemplifies {dname}. {mnode['ip_protection'].get('legal_story', '')} "
                f"Doctrine tip: {doc.get('quiz_tip', doc.get('summary', ''))}"
            ).strip()
            q = _build_question(
                "law",
                "intermediate",
                prompt,
                mnode["name"],
                [x["name"] for x in non_matching],
                expl,
                [mnode["id"]],
                [did],
                rng,
            )
            if q:
                out.append(q)

    # 3. Doctrine mechanism / landmark case -> Doctrine name
    if len(doctrines) >= 4:
        for doc in doctrines:
            did = doc.get("id")
            dname = _clean_choice(str(doc.get("name", "")))
            mech = _clean_choice(str(doc.get("mechanism") or doc.get("summary") or ""))
            if not did or not dname or not mech:
                continue
            # Mask the doctrine's own name (and short base title / acronyms) if it appears inside mechanism
            masked_mech = mech
            mask_terms = [dname]
            base_dname = re.sub(r"\([^)]*\)", "", dname).strip()
            if len(base_dname) >= 5:
                mask_terms.append(base_dname)
            for ac in re.findall(r"\b[A-Z]{3,}\b", dname):
                mask_terms.append(ac)
            for term in sorted(set(mask_terms), key=len, reverse=True):
                masked_mech = re.sub(re.escape(term), "[this doctrine]", masked_mech, flags=re.IGNORECASE)
            distractors = [str(d["name"]) for d in doctrines if d.get("id") != did and d.get("name")]
            rng.shuffle(distractors)
            prompt = f"Which IP or regulatory doctrine works as follows: \"{masked_mech}\"?"
            expl = (
                f"{dname} ({doc.get('jurisdiction', '')}, {doc.get('year', '')}): {doc.get('summary', '')} "
                f"Landmark case: {doc.get('landmark_case', '')}"
            ).strip()
            q = _build_question("law", "grandmaster", prompt, dname, distractors, expl, [], [did], rng)
            if q:
                out.append(q)

    # 4. WHO INN Stems
    if len(inn_stems) >= 4:
        for stem_obj in inn_stems:
            stem = _clean_choice(str(stem_obj.get("stem", "")))
            cname = _clean_choice(str(stem_obj.get("class_name", "")))
            if not stem or not cname:
                continue
            ex_ids = [nid for nid in (stem_obj.get("example_ids") or []) if nid in st["nodes_by_id"]]
            distractors = [str(s["class_name"]) for s in inn_stems if s.get("stem") != stem and s.get("class_name")]
            rng.shuffle(distractors)
            prompt = f"In WHO INN nomenclature, what pharmacological class is indicated by the stem '{stem}'?"
            expl = f"The WHO INN stem '{stem}' denotes {cname}. Mechanism: {stem_obj.get('mechanism', '')}".strip()
            q = _build_question("law", "foundation", prompt, cname, distractors, expl, ex_ids[:3], ["inn_stem_nomenclature"] if "inn_stem_nomenclature" in doctrines_by_id else [], rng)
            if q:
                out.append(q)

            # Reverse: class -> stem
            stem_distractors = [str(s["stem"]) for s in inn_stems if s.get("stem") != stem and s.get("stem")]
            rng.shuffle(stem_distractors)
            prompt2 = f"Which WHO INN naming stem identifies '{cname}'?"
            q2 = _build_question("law", "foundation", prompt2, stem, stem_distractors, expl, ex_ids[:3], ["inn_stem_nomenclature"] if "inn_stem_nomenclature" in doctrines_by_id else [], rng)
            if q2:
                out.append(q2)

    return out


def _gen_multihop_questions(st: dict[str, Any], rng: random.Random) -> list[dict[str, Any]]:
    nodes = st["nodes"]
    nodes_by_id = st["nodes_by_id"]
    curated_edges = st["edges"]
    curated_adj = st["curated_adj"]
    if len(nodes) < 4 or not curated_edges:
        return []
    out: list[dict[str, Any]] = []

    # Build direct neighbor set over curated edges
    direct_neighbors: dict[str, set[str]] = {n["id"]: set() for n in nodes}
    for e in curated_edges:
        direct_neighbors[e["source"]].add(e["target"])
        direct_neighbors[e["target"]].add(e["source"])

    # 1. Direct curated edge traversal question
    edges_shuffled = list(curated_edges)
    rng.shuffle(edges_shuffled)
    for e in edges_shuffled[:40]:
        src = nodes_by_id[e["source"]]
        tgt = nodes_by_id[e["target"]]
        rel_clean = e["relation"].replace("_", " ")
        # Distractors: nodes NOT directly linked to src
        non_nbrs = [n for n in nodes if n["id"] != src["id"] and n["id"] not in direct_neighbors[src["id"]]]
        if len(non_nbrs) < 3:
            continue
        rng.shuffle(non_nbrs)
        non_nbrs.sort(key=lambda o: (0 if o["modality"] == tgt["modality"] else 1))
        label_masked = _mask_drug_mentions(e["label"], tgt)
        prompt = (
            f"In the Medicine Web, following the {rel_clean} edge \"{label_masked}\" "
            f"from {src['name']} leads directly to which medicine?"
        )
        expl = f"{src['name']} → {tgt['name']} ({e['label']}): {e['detail'] or e['label']}"
        q = _build_question(
            "multihop",
            "intermediate",
            prompt,
            tgt["name"],
            [x["name"] for x in non_nbrs],
            expl,
            [src["id"], tgt["id"]],
            [],
            rng,
        )
        if q:
            out.append(q)

    # 2. True 2-hop bridge questions (A -> B -> C where A and C are not directly connected)
    bridge_candidates: list[tuple[str, str, str, dict[str, Any], dict[str, Any]]] = []
    node_ids = list(nodes_by_id.keys())
    rng.shuffle(node_ids)
    for a in node_ids[:45]:
        for e1 in curated_adj[a]:
            b = e1["target_id"]
            for e2 in curated_adj[b]:
                c = e2["target_id"]
                if c == a or c in direct_neighbors[a]:
                    continue
                bridge_candidates.append((a, b, c, e1, e2))
                break
            if len(bridge_candidates) >= 35:
                break
        if len(bridge_candidates) >= 35:
            break

    for a, b, c, e1, e2 in bridge_candidates:
        common_bridges = direct_neighbors[a] & direct_neighbors[c]
        non_bridges = [n for n in nodes if n["id"] not in common_bridges and n["id"] not in (a, c)]
        if len(non_bridges) < 3:
            continue
        rng.shuffle(non_bridges)
        na, nb, nc = nodes_by_id[a], nodes_by_id[b], nodes_by_id[c]
        prompt = (
            f"Which medicine acts as a direct 2-hop bridge in the Medicine Web connecting "
            f"{na['name']} and {nc['name']}?"
        )
        expl = (
            f"{na['name']} connects to {nb['name']} ({e1['label']}), "
            f"which in turn connects to {nc['name']} ({e2['label']})."
        )
        q = _build_question(
            "multihop",
            "grandmaster",
            prompt,
            nb["name"],
            [x["name"] for x in non_bridges],
            expl,
            [a, b, c],
            [],
            rng,
        )
        if q:
            out.append(q)

    return out


_CATEGORY_GENERATORS = {
    "cross_border": _gen_cross_border_questions,
    "patents": _gen_patents_questions,
    "generics": _gen_generics_questions,
    "manufacturing": _gen_manufacturing_questions,
    "application": _gen_application_questions,
    "history": _gen_history_questions,
    "law": _gen_law_questions,
    "multihop": _gen_multihop_questions,
}

_CATEGORY_ALIASES = {
    "ip": "law",
    "ip_law": "law",
    "brands": "cross_border",
    "cliff": "patents",
    "patent_cliff": "patents",
    "mfg": "manufacturing",
    "routes": "application",
    "web": "multihop",
}


def generate_quiz(
    category: str = "all",
    count: int = 12,
    seed: int | str | None = None,
    node_id: str | None = None,
    data_root: Path = DATA_ROOT,
) -> dict[str, Any]:
    """Generate an unambiguous 4-choice quiz deck from the live Medicine Web graph."""
    cat = (category or "all").strip().lower()
    cat = _CATEGORY_ALIASES.get(cat, cat)
    if cat not in QUIZ_CATEGORIES:
        raise ValueError(f"Unknown quiz category '{category}'. Valid: {', '.join(QUIZ_CATEGORIES)}")

    clamped_count = max(1, min(50, int(count)))
    if seed is None or str(seed).strip() == "":
        effective_seed: int | str = random.SystemRandom().randint(1, 999_999)
    else:
        effective_seed = seed
    rng = random.Random(str(effective_seed))

    st = _load_state(data_root)
    cats_to_build = list(_CATEGORY_GENERATORS.keys()) if cat == "all" else [cat]

    by_cat: dict[str, list[dict[str, Any]]] = {}
    for c_name in cats_to_build:
        raw_qs = _CATEGORY_GENERATORS[c_name](st, rng)
        # Deduplicate by prompt
        seen_prompts: set[str] = set()
        uniq: list[dict[str, Any]] = []
        for q in raw_qs:
            pk = q["prompt"].lower()
            if pk in seen_prompts:
                continue
            seen_prompts.add(pk)
            uniq.append(q)
        rng.shuffle(uniq)
        by_cat[c_name] = uniq

    pool_by_category = {k: len(v) for k, v in by_cat.items()}
    total_pool = sum(pool_by_category.values())

    selected: list[dict[str, Any]] = []
    seen_ids: set[str] = set()

    # Optional focus on a specific node ("Quiz Me on This" in Dossier)
    if node_id:
        focused = [q for qs in by_cat.values() for q in qs if node_id in q["node_ids"]]
        rng.shuffle(focused)
        for q in focused:
            if len(selected) >= clamped_count:
                break
            if q["id"] not in seen_ids:
                selected.append(q)
                seen_ids.add(q["id"])

    # Round-robin across requested categories for a balanced deck
    cursors = {k: 0 for k in cats_to_build}
    cat_order = list(cats_to_build)
    rng.shuffle(cat_order)
    while len(selected) < clamped_count:
        progressed = False
        for c_name in cat_order:
            qs = by_cat[c_name]
            while cursors[c_name] < len(qs) and qs[cursors[c_name]]["id"] in seen_ids:
                cursors[c_name] += 1
            if cursors[c_name] < len(qs):
                q = qs[cursors[c_name]]
                cursors[c_name] += 1
                selected.append(q)
                seen_ids.add(q["id"])
                progressed = True
                if len(selected) >= clamped_count:
                    break
        if not progressed:
            break

    return {
        "category": cat,
        "count": len(selected),
        "requested_count": clamped_count,
        "seed": effective_seed,
        "node_id": node_id,
        "pool_size": total_pool,
        "pool_by_category": pool_by_category,
        "categories": list(QUIZ_CATEGORIES),
        "questions": selected,
    }
