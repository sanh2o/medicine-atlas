"""Lightweight Python stdlib HTTP server for MedicineAtlas Orchestrator Dashboard."""

from __future__ import annotations

import argparse
import hmac
import json
import mimetypes
import os
import re
import secrets
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlparse

from . import archaeology, burden, diseases, disability_tech, hospitalcoo, hospitalsim, meded, medweb, roleplay, pharmafin, pipeline, quality, engine, globaltrials, gpbridge, lifecycle, playbacks, trial_playback, trials, ultrarare

FRONTEND_DIR = Path(__file__).resolve().parent.parent / "frontend"
DRUGATLAS_PATH = Path(__file__).resolve().parent.parent / "data" / "drugatlas" / "drugatlas.json"
_DRUGATLAS: dict[str, Any] = {"mtime": None, "data": None}


def load_drugatlas() -> dict | None:
    """Comparative Drug Atlas pilot (built by scripts/build_drugatlas.py); reloaded when the file changes."""
    if not DRUGATLAS_PATH.is_file():
        return None
    mt = DRUGATLAS_PATH.stat().st_mtime
    if _DRUGATLAS["mtime"] != mt:
        _DRUGATLAS["data"] = json.loads(DRUGATLAS_PATH.read_text())
        _DRUGATLAS["mtime"] = mt
    return _DRUGATLAS["data"]
WRITE_TOKEN_PATH = Path(__file__).resolve().parent.parent / "data" / ".write_token"

# Headers added by reverse proxies / tunnels (cloudflared adds Cf-Connecting-Ip). A request
# carrying any of them did not come straight from this machine, even though the TCP peer is
# 127.0.0.1, so writes from it must present the write token.
_PROXY_HEADERS = ("Cf-Connecting-Ip", "X-Forwarded-For", "Forwarded", "Cf-Ray")


def load_write_token() -> str:
    """Return the write token, creating a random one (mode 600) on first use."""
    env = os.environ.get("MEDICINEATLAS_WRITE_TOKEN", "").strip()
    if env:
        return env
    if WRITE_TOKEN_PATH.is_file():
        tok = WRITE_TOKEN_PATH.read_text().strip()
        if tok:
            return tok
    WRITE_TOKEN_PATH.parent.mkdir(parents=True, exist_ok=True)
    tok = secrets.token_urlsafe(24)
    WRITE_TOKEN_PATH.write_text(tok + "\n")
    os.chmod(WRITE_TOKEN_PATH, 0o600)
    return tok


class MedicineAtlasServer(ThreadingHTTPServer):
    allow_reuse_address = True

    def __init__(self, server_address: tuple[str, int], store: engine.AtlasStore) -> None:
        self.store = store
        self.write_token = load_write_token()
        super().__init__(server_address, MedicineAtlasHandler)


class MedicineAtlasHandler(BaseHTTPRequestHandler):
    server: MedicineAtlasServer  # type: ignore[assignment]

    def log_message(self, fmt: str, *args: Any) -> None:  # noqa: A002
        print(f"[medicineatlas] {self.address_string()} - {fmt % args}", flush=True)

    def _send_json(self, payload: Any, status: int = HTTPStatus.OK) -> None:
        raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(raw)

    def _send_file(self, path: Path) -> None:
        if not path.is_file():
            self._send_json({"error": "Not found"}, HTTPStatus.NOT_FOUND)
            return
        ctype, _ = mimetypes.guess_type(str(path))
        if not ctype:
            ctype = "application/octet-stream"
        data = path.read_bytes()
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "public, max-age=60" if "vendor" in path.parts else "no-cache")
        self.end_headers()
        self.wfile.write(data)

    def _read_json_body(self) -> dict[str, Any]:
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0 or length > 256_000:
            raise ValueError("Invalid request body length")
        raw = self.rfile.read(length)
        parsed = json.loads(raw.decode("utf-8"))
        if not isinstance(parsed, dict):
            raise ValueError("JSON object expected")
        return parsed

    def do_GET(self) -> None:  # noqa: N802
        parsed = urlparse(self.path)
        path = parsed.path
        qs = parse_qs(parsed.query)

        if path == "/api/health":
            self._send_json({"status": "ok", "service": "medicineatlas", "version": "0.1.0"})
            return

        if path == "/api/atlas":
            self._send_json(engine.build_atlas_snapshot(self.server.store))
            return

        if path == "/api/trial-playback":
            self._send_json(trial_playback.payload())
            return

        if path == "/api/roleplay/catalogue":
            self._send_json(roleplay.catalogue())
            return

        if path == "/api/roleplay/script":
            sid = qs.get("id", [""])[0]
            sc = roleplay.script(sid) if re.fullmatch(r"(nurse|ed|night):S\d{3}:\d{1,2}|patient:P\d{5}", sid) else None
            if sc is None:
                self._send_json({"error": "no such shift"}, HTTPStatus.NOT_FOUND)
            else:
                self._send_json(sc)
            return

        if path.startswith("/api/coo/"):
            sc = qs.get("sc", ["e0r0d0"])[0]
            if not re.fullmatch(r"e[01]r[01]d[01]", sc):
                self._send_json({"error": "bad scenario"}, HTTPStatus.BAD_REQUEST)
                return
            H = hospitalcoo.HORIZON

            def _int(name, default, lo=0, hi=H):
                try:
                    return max(lo, min(hi, int(float(qs.get(name, [default])[0]))))
                except ValueError:
                    return default

            sub = path[len("/api/coo/"):]
            if sub == "meta":
                self._send_json(hospitalcoo.meta(sc))
            elif sub == "series":
                self._send_json(hospitalcoo.series(sc))
            elif sub == "snapshot":
                self._send_json(hospitalcoo.snapshot(sc, _int("t", 0)))
            elif sub == "kpis":
                self._send_json(hospitalcoo.kpis(sc, _int("t0", 0), _int("t1", H)))
            elif sub == "board":
                self._send_json({"rows": hospitalcoo.staff_board(sc, _int("t0", 0), _int("t1", H))})
            elif re.fullmatch(r"patient/P\d{5}", sub):
                d = hospitalcoo.patient(sc, sub.split("/")[1])
                self._send_json(d) if d else self._send_json({"error": "no such patient"}, HTTPStatus.NOT_FOUND)
            elif re.fullmatch(r"staff/S\d{3}", sub):
                d = hospitalcoo.staff_detail(sc, sub.split("/")[1])
                self._send_json(d) if d else self._send_json({"error": "no such staff member"}, HTTPStatus.NOT_FOUND)
            else:
                self._send_json({"error": "unknown endpoint"}, HTTPStatus.NOT_FOUND)
            return

        if path == "/api/hospital-sim":
            self._send_json(hospitalsim.payload())
            return

        if path == "/api/med-school":
            self._send_json(meded.payload())
            return

        if path == "/api/pipeline":
            pl = pipeline.payload()
            if pl is None:
                self._send_json({"error": "Pipeline data not built yet (run scripts/fetch_pipeline.py)"}, HTTPStatus.NOT_FOUND)
            else:
                self._send_json(pl)
            return

        if path == "/api/pharma-rd":
            pf = pharmafin.payload()
            if pf is None:
                self._send_json({"error": "Pharma financials not built yet (run scripts/fetch_pharmafin.py)"}, HTTPStatus.NOT_FOUND)
            else:
                self._send_json(pf)
            return

        if path == "/api/burden":
            bd = burden.payload()
            if bd is None:
                self._send_json({"error": "Burden data not built yet (run scripts/fetch_burden.py)"}, HTTPStatus.NOT_FOUND)
            else:
                self._send_json(bd)
            return

        if path == "/api/quality":
            ql = quality.payload()
            if ql is None:
                self._send_json({"error": "Quality data not built yet (run scripts/fetch_quality.py)"}, HTTPStatus.NOT_FOUND)
            else:
                self._send_json(ql)
            return

        if path == "/api/medweb":
            self._send_json(medweb.payload())
            return

        m_mw_node = re.fullmatch(r"/api/medweb/node/([a-z0-9_-]+)", path)
        if m_mw_node:
            dossier = medweb.get_node(m_mw_node.group(1))
            if dossier is None:
                self._send_json({"error": f"Unknown medicine node: {m_mw_node.group(1)}"}, HTTPStatus.NOT_FOUND)
            else:
                self._send_json(dossier)
            return

        if path == "/api/medweb/path":
            from_id = qs.get("from", [""])[0].strip()
            to_id = qs.get("to", [""])[0].strip()
            if not from_id or not to_id:
                self._send_json({"error": "Both 'from' and 'to' query parameters are required"}, HTTPStatus.BAD_REQUEST)
            else:
                self._send_json(medweb.find_path(from_id, to_id))
            return

        if path == "/api/medweb/quiz":
            try:
                category = qs.get("category", ["all"])[0]
                count = int(qs.get("count", ["12"])[0])
                seed = qs.get("seed", [None])[0]
                node_id = qs.get("node", qs.get("node_id", [None]))[0] or None
                self._send_json(medweb.generate_quiz(category=category, count=count, seed=seed, node_id=node_id))
            except ValueError as exc:
                self._send_json({"error": str(exc)}, HTTPStatus.BAD_REQUEST)
            return

        if path == "/api/disability-tech":
            self._send_json(disability_tech.payload())
            return

        if path == "/api/playbacks":
            self._send_json({"playbacks": playbacks.index()})
            return

        m_pb = re.fullmatch(r"/api/playback/([a-z0-9-]+)", path)
        if m_pb:
            d = playbacks.get(m_pb.group(1))
            if d is None:
                self._send_json({"error": f"No playback called '{m_pb.group(1)}'"}, HTTPStatus.NOT_FOUND)
            else:
                self._send_json(d)
            return

        if path == "/api/drugatlas":
            da = load_drugatlas()
            if not da:
                self._send_json({"error": "Drug atlas not built yet (run scripts/build_drugatlas.py)"}, HTTPStatus.NOT_FOUND)
            else:
                self._send_json(da)
            return

        if path.startswith("/api/drug/"):
            da = load_drugatlas()
            mid = path.rsplit("/", 1)[-1]
            mols = (da or {}).get("molecules", [])
            idx = next((i for i, m in enumerate(mols) if m["id"] == mid), None)
            if idx is None:
                self._send_json({"error": f"Unknown molecule: {mid}"}, HTTPStatus.NOT_FOUND)
            else:
                self._send_json({
                    "meta": da["meta"],
                    "molecule": mols[idx],
                    "prev": {"id": mols[idx - 1]["id"], "inn": mols[idx - 1]["inn"]},
                    "next": {"id": mols[(idx + 1) % len(mols)]["id"], "inn": mols[(idx + 1) % len(mols)]["inn"]},
                    "index": [{"id": m["id"], "inn": m["inn"]} for m in mols],
                })
            return

        if path == "/api/provenance":
            self._send_json(engine.get_provenance())
            return

        if path == "/api/affordability":
            try:
                price = float(qs.get("price", ["11600"])[0])
                threshold = float(qs.get("threshold", ["0.20"])[0])
                shield = float(qs.get("shield", ["0.50"])[0])
                med_id = qs.get("medicine_id", [None])[0] or None
                pricing = qs.get("pricing", ["auto"])[0]
                self._send_json(engine.compute_affordability(price, threshold, shield, med_id, pricing))
            except ValueError as exc:
                self._send_json({"error": str(exc)}, HTTPStatus.BAD_REQUEST)
            return

        if path == "/api/bottleneck":
            try:
                ai_lvl = float(qs.get("ai", ["0.85"])[0])
                ref_lvl = float(qs.get("reform", ["0.0"])[0])
                wacc = float(qs.get("wacc", ["0.105"])[0])
                self._send_json(engine.compute_ai_bottleneck(ai_lvl, ref_lvl, wacc))
            except ValueError as exc:
                self._send_json({"error": str(exc)}, HTTPStatus.BAD_REQUEST)
            return

        if path == "/api/work-units":
            self._send_json({"work_units": self.server.store.list_work_units()})
            return

        if path == "/api/diseases":
            try:
                mode = qs.get("mode", ["stratified"])[0]
                category = qs.get("category", ["all"])[0]
                seed = int(qs.get("seed", ["1"])[0])
                self._send_json(diseases.sample_disease_spectrum(mode=mode, category=category, seed=seed))
            except ValueError as exc:
                self._send_json({"error": str(exc)}, HTTPStatus.BAD_REQUEST)
            return

        if path == "/api/lifecycle":
            modality = qs.get("modality", ["peptide_glp1"])[0]
            example = qs.get("example", [None])[0]
            self._send_json(lifecycle.compute_lifecycle_model(modality_id=modality, example_id=example))
            return

        if path == "/api/archaeology":
            arch_filter = qs.get("archetype", ["all"])[0]
            self._send_json(archaeology.build_archaeology_payload(archetype_filter=arch_filter))
            return

        if path == "/api/ultrarare":
            try:
                drug_id = qs.get("drug", ["zolgensma_ur"])[0]
                test_p = float(qs.get("test_price", ["100000"])[0])
                ai_disc = float(qs.get("ai_disc", ["90"])[0])
                ai_clin = float(qs.get("ai_clin", ["0"])[0])
                self._send_json(ultrarare.compute_ultrarare_model(drug_id, test_p, ai_disc, ai_clin))
            except ValueError as exc:
                self._send_json({"error": str(exc)}, HTTPStatus.BAD_REQUEST)
            return

        if path == "/api/trials":
            try:
                d_val = float(qs.get("d", ["0.35"])[0])
                alpha = float(qs.get("alpha", ["0.05"])[0])
                power = float(qs.get("power", ["0.85"])[0])
                drop = float(qs.get("dropout", ["15"])[0])
                ag = float(qs.get("alphagenome", ["0.0"])[0])
                r2 = float(qs.get("r2", ["0.0"])[0])
                borrow = float(qs.get("borrow", ["0"])[0])
                rare_ovr = qs.get("rare", ["0"])[0].lower() in ("1", "true", "yes")
                self._send_json(trials.compute_trial_power(d_val, alpha, power, drop, ag, r2, borrow, rare_ovr))
            except ValueError as exc:
                self._send_json({"error": str(exc)}, HTTPStatus.BAD_REQUEST)
            return

        if path == "/api/global-trials":
            try:
                n = int(qs.get("n", ["1200"])[0])
                hic = float(qs.get("hic", ["35"])[0])
                ind = float(qs.get("india", ["35"])[0])
                afr = float(qs.get("africa", ["15"])[0])
                cl = float(qs.get("china_latam", ["15"])[0])
                pgx = qs.get("pgx", ["0"])[0].lower() in ("1", "true", "yes")
                self._send_json(globaltrials.compute_global_trial_portfolio(n, hic, ind, afr, cl, pgx))
            except ValueError as exc:
                self._send_json({"error": str(exc)}, HTTPStatus.BAD_REQUEST)
            return

        if path == "/api/gp-bridge":
            case_id = qs.get("case", ["meera_ckd_drift"])[0]
            role_id = qs.get("role", ["mbbs_india"])[0]
            blanks_raw = qs.get("blanks", [""])[0]
            tests_raw = qs.get("tests", [""])[0]
            blanks = [b for b in blanks_raw.split(",") if b]
            tests = [t for t in tests_raw.split(",") if t]
            self._send_json(gpbridge.simulate_interaction(case_id, role_id, blanks, tests))
            return

        # Standalone Sub-Dashboard routes (each deep sub-dashboard gets its own URL)
        sub_routes = {
            "/lifecycle": "lifecycle.html",
            "/lifecycle/": "lifecycle.html",
            "/sub/lifecycle": "lifecycle.html",
            "/sub/lifecycle/": "lifecycle.html",
            "/archaeology": "archaeology.html",
            "/archaeology/": "archaeology.html",
            "/sub/archaeology": "archaeology.html",
            "/sub/archaeology/": "archaeology.html",
            "/ultra-rare": "ultrarare.html",
            "/ultra-rare/": "ultrarare.html",
            "/sub/ultra-rare": "ultrarare.html",
            "/sub/ultra-rare/": "ultrarare.html",
            "/trials": "trials.html",
            "/trials/": "trials.html",
            "/sub/trials": "trials.html",
            "/sub/trials/": "trials.html",
            "/global-trials": "globaltrials.html",
            "/global-trials/": "globaltrials.html",
            "/sub/global-trials": "globaltrials.html",
            "/sub/global-trials/": "globaltrials.html",
            "/gp-bridge": "gpbridge.html",
            "/gp-bridge/": "gpbridge.html",
            "/sub/gp-bridge": "gpbridge.html",
            "/sub/gp-bridge/": "gpbridge.html",
        }
        for slug in ("/trial-playback", "/sub/trial-playback"):
            sub_routes[slug] = sub_routes[slug + "/"] = "playback.html"
        for slug in ("/day-in-the-life", "/sub/day-in-the-life"):
            sub_routes[slug] = sub_routes[slug + "/"] = "dayinlife.html"
        for slug in ("/hospital-coo", "/sub/hospital-coo"):
            sub_routes[slug] = sub_routes[slug + "/"] = "hospitalcoo.html"
        for slug in ("/hospital-sim", "/sub/hospital-sim"):
            sub_routes[slug] = sub_routes[slug + "/"] = "hospitalsim.html"
        for slug in ("/med-school", "/sub/med-school"):
            sub_routes[slug] = sub_routes[slug + "/"] = "medschool.html"
        for slug in ("/pipeline", "/sub/pipeline"):
            sub_routes[slug] = sub_routes[slug + "/"] = "pipeline.html"
        for slug in ("/pharma-rd", "/sub/pharma-rd"):
            sub_routes[slug] = sub_routes[slug + "/"] = "pharma.html"
        for slug in ("/burden", "/sub/burden"):
            sub_routes[slug] = sub_routes[slug + "/"] = "burden.html"
        for slug in ("/quality", "/sub/quality"):
            sub_routes[slug] = sub_routes[slug + "/"] = "quality.html"
        for slug in ("/medweb", "/sub/medweb"):
            sub_routes[slug] = sub_routes[slug + "/"] = "medweb.html"
        for slug in ("/disability-tech", "/sub/disability-tech"):
            sub_routes[slug] = sub_routes[slug + "/"] = "disability.html"
        for slug in ("/playbacks", "/sub/playbacks"):
            sub_routes[slug] = sub_routes[slug + "/"] = "playbacks.html"
        if re.fullmatch(r"/playback/[a-z0-9-]+/?", path):
            self._send_file((FRONTEND_DIR / "playback.html").resolve())
            return
        sub_routes.update({"/drugs": "drugs.html", "/drugs/": "drugs.html", "/sub/drugs": "drugs.html", "/sub/drugs/": "drugs.html"})
        if re.fullmatch(r"/drug/[a-z0-9_]+/?", path) or path in ("/drug", "/drug/"):
            self._send_file((FRONTEND_DIR / "drug.html").resolve())
            return
        if path in (
            "/ai-solvability", "/ai-solvability/", "/sub/ai-solvability",
            "/medscope", "/medscope/", "/sub/medscope",
            "/open-hardware", "/open-hardware/", "/sub/open-hardware",
        ):
            if "solvability" in path:
                target_suffix = "/atlas"
            elif "hardware" in path:
                target_suffix = "/hardware"
            else:
                target_suffix = "/"
            proxied = any(self.headers.get(h) for h in _PROXY_HEADERS)
            target_base = "http://127.0.0.1:8775"
            if proxied:
                ms_log = Path("./logs/medscope_tunnel.log")
                if ms_log.is_file():
                    m = re.search(r"https://[a-z0-9-]+\.trycloudflare\.com", ms_log.read_text(errors="ignore"))
                    if m:
                        target_base = m.group(0)
            self.send_response(HTTPStatus.FOUND)
            self.send_header("Location", target_base + target_suffix)
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            return

        if path in sub_routes:
            self._send_file((FRONTEND_DIR / sub_routes[path]).resolve())
            return

        # Static files
        rel = "index.html" if path in ("", "/") else path.lstrip("/")
        candidate = (FRONTEND_DIR / rel).resolve()
        if not candidate.is_relative_to(FRONTEND_DIR.resolve()):
            self._send_json({"error": "Forbidden"}, HTTPStatus.FORBIDDEN)
            return
        self._send_file(candidate)

    def _write_allowed(self) -> bool:
        """Direct local requests may write; proxied/tunnelled ones need the write token."""
        proxied = any(self.headers.get(h) for h in _PROXY_HEADERS)
        if not proxied and self.client_address[0] in ("127.0.0.1", "::1"):
            return True
        given = self.headers.get("X-Atlas-Token", "")
        return bool(given) and hmac.compare_digest(given, self.server.write_token)

    def do_POST(self) -> None:  # noqa: N802
        parsed = urlparse(self.path)
        path = parsed.path
        if not self._write_allowed():
            self._send_json(
                {"error": "Write token required: this page is read-only over the public link.", "code": "write_token_required"},
                HTTPStatus.FORBIDDEN,
            )
            return
        try:
            body = self._read_json_body()
            if path == "/api/work-units/action":
                updated = self.server.store.update_work_unit(
                    str(body.get("id", "")),
                    str(body.get("action", "")),
                    str(body.get("contributor", "volunteer")),
                )
                self._send_json({"updated": updated, "work_units": self.server.store.list_work_units()})
                return

            if path == "/api/work-units/create":
                created = self.server.store.create_work_unit(body)
                self._send_json(
                    {"created": created, "work_units": self.server.store.list_work_units()},
                    HTTPStatus.CREATED,
                )
                return

            if path == "/api/notes":
                created = self.server.store.add_note(
                    str(body.get("author", "Researcher")),
                    str(body.get("topic", "Field Observation")),
                    str(body.get("body", "")),
                    bool(body.get("is_offline_data", False)),
                )
                self._send_json({"created": created, "notes": self.server.store.list_notes()}, HTTPStatus.CREATED)
                return

            self._send_json({"error": "Not found"}, HTTPStatus.NOT_FOUND)
        except KeyError as exc:
            self._send_json({"error": str(exc)}, HTTPStatus.NOT_FOUND)
        except ValueError as exc:
            self._send_json({"error": str(exc)}, HTTPStatus.BAD_REQUEST)


def main() -> None:
    parser = argparse.ArgumentParser(description="Run MedicineAtlas HTTP server")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8769)
    parser.add_argument("--db", default=str(engine.DEFAULT_DB_PATH))
    args = parser.parse_args()

    store = engine.AtlasStore(args.db)
    httpd = MedicineAtlasServer((args.host, args.port), store)
    print(f"[medicineatlas] Serving on http://{args.host}:{args.port} (db={args.db})", flush=True)
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()


if __name__ == "__main__":
    main()
