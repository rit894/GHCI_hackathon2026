"""Simple local teacher review web page (Phase 2 — stdlib http.server only).

Binds strictly to 127.0.0.1. Displays the diagram image beside the extracted parts/links
(or math axes/points/segments) with live SVG overlay, edit/add/delete controls, validator
feedback, and an Approve Structure gate that enforces AUDIT-01..AUDIT-10 and SHA-256 integrity.

Any edit after approval automatically resets structure_review.status to 'needs_review'.
"""

from __future__ import annotations

import argparse
import hmac
import html
import json
import mimetypes
import os
import re
import secrets
import tempfile
from datetime import datetime, timezone
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

from pydantic import ValidationError

from .hashing import compute_graph_hash
from .schemas import DiagramGraph, StructureReview, ValidationReport
from .validator import validate_graph, verify_source_image_checksum


_SAFE_IMAGE_NAME_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._\-]*$")
_ALLOWED_IMAGE_MIMES = frozenset({"image/png", "image/jpeg", "image/webp"})
_CSP_HEADER = (
    "default-src 'self'; img-src 'self' data:; style-src 'unsafe-inline'; "
    "script-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"
)


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class ReviewStore:
    """Thread-safe local file store for one DiagramGraph + optional source image directory."""

    def __init__(self, graph_path: Path, image_dir: Path | None = None) -> None:
        self.graph_path = graph_path.resolve()
        self.image_dir = image_dir.resolve() if image_dir is not None else None

    def load(self) -> tuple[DiagramGraph, ValidationReport, dict[str, Any]]:
        raw = json.loads(self.graph_path.read_text(encoding="utf-8"))
        graph = DiagramGraph.model_validate(raw)
        report = validate_graph(graph)
        image_check = None
        img_path = self.resolve_image_path(graph.image.filename)
        if img_path is not None:
            issue = verify_source_image_checksum(graph, img_path)
            image_check = issue.model_dump() if issue is not None else {"severity": "info", "code": "IMAGE_SHA256_OK", "message": "Source image SHA-256 verified."}
        else:
            image_check = {
                "severity": "warning",
                "code": "SOURCE_IMAGE_NOT_FOUND_LOCAL",
                "message": f"Local source image '{graph.image.filename}' not found in the selected image directory.",
            }
        return graph, report, {"image_available": img_path is not None, "image_check": image_check}

    def resolve_image_path(self, filename: str) -> Path | None:
        if self.image_dir is None or not _SAFE_IMAGE_NAME_RE.match(filename):
            return None
        candidate = (self.image_dir / filename).resolve()
        if not candidate.is_relative_to(self.image_dir) or candidate.parent != self.image_dir:
            return None
        return candidate if candidate.is_file() else None

    def save_edit(self, payload: dict[str, Any]) -> tuple[DiagramGraph, ValidationReport]:
        """Validate edited graph payload, auto-reset approval to 'needs_review', and save."""
        clean = dict(payload)
        clean["structure_review"] = {
            "status": "needs_review",
            "reviewer_name": None,
            "reviewed_at": None,
            "notes": "Edited in local review page; teacher re-approval required.",
            "content_hash": "",
        }
        graph = DiagramGraph.model_validate(clean)
        graph.structure_review.content_hash = compute_graph_hash(graph)
        self._write_graph(graph)
        return graph, validate_graph(graph)

    def approve(self, reviewer_name: str, notes: str | None = None) -> tuple[DiagramGraph, ValidationReport]:
        """Approve structure ONLY if validator reports zero errors (incl. AUDIT-10 & image hash)."""
        reviewer = reviewer_name.strip()
        if len(reviewer) < 2:
            raise ValueError("Reviewer name must be at least 2 characters.")

        raw = json.loads(self.graph_path.read_text(encoding="utf-8"))
        raw["structure_review"] = {
            "status": "approved",
            "reviewer_name": reviewer,
            "reviewed_at": _utc_now_iso(),
            "notes": notes or "Structure verified in local review page.",
            "content_hash": "pending",
        }
        candidate = DiagramGraph.model_validate(raw)
        candidate.structure_review.content_hash = compute_graph_hash(candidate)
        report = validate_graph(candidate)

        img_path = self.resolve_image_path(candidate.image.filename)
        if img_path is not None:
            img_issue = verify_source_image_checksum(candidate, img_path)
            if img_issue is not None and img_issue.severity == "error":
                raise ValueError(img_issue.message)

        if not report.valid:
            err_msgs = "; ".join(i.message for i in report.issues if i.severity == "error")
            raise ValueError(f"Cannot approve graph with {report.error_count} error(s): {err_msgs}")

        self._write_graph(candidate)
        return candidate, report

    def _write_graph(self, graph: DiagramGraph) -> None:
        self.graph_path.parent.mkdir(parents=True, exist_ok=True)
        payload = graph.model_dump(mode="json")
        if (
            graph.schema_version == "1.0"
            and graph.content_kind == "science_diagram"
            and graph.math_spec is None
        ):
            payload.pop("content_kind", None)
            payload.pop("math_spec", None)
            if isinstance(payload.get("image"), dict) and payload["image"].get("sha256") is None:
                payload["image"].pop("sha256", None)
            for p in payload.get("parts", []):
                if p.get("spatial_description") is None:
                    p.pop("spatial_description", None)
        content = json.dumps(payload, indent=2, ensure_ascii=False) + "\n"
        fd, tmp_name = tempfile.mkstemp(dir=self.graph_path.parent, suffix=".tmp")
        try:
            with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as fh:
                fh.write(content)
            os.replace(tmp_name, self.graph_path)
        except Exception:
            try:
                os.unlink(tmp_name)
            except OSError:
                pass
            raise


def _render_html(diagram_id: str, csrf_token: str = "") -> str:
    safe_id = html.escape(diagram_id)
    safe_token = html.escape(csrf_token)
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<meta name="review-token" content="{safe_token}" />
<title>Teacher Review — {safe_id}</title>
<style>
  body {{ font-family: system-ui, sans-serif; margin: 0; padding: 16px; background: #f8fafc; color: #0f172a; }}
  h1 {{ font-size: 1.25rem; margin: 0 0 12px; }}
  .layout {{ display: grid; grid-template-columns: 1fr 1fr; gap: 16px; align-items: start; }}
  @media (max-width: 900px) {{ .layout {{ grid-template-columns: 1fr; }} }}
  .card {{ background: #fff; border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px; }}
  .img-wrap {{ position: relative; display: inline-block; width: 100%; }}
  .img-wrap img {{ width: 100%; height: auto; display: block; border-radius: 4px; }}
  .img-wrap svg {{ position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }}
  textarea {{ width: 100%; min-height: 420px; font-family: ui-monospace, monospace; font-size: 12px; box-sizing: border-box; }}
  .row {{ display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-top: 8px; }}
  button {{ padding: 8px 12px; border-radius: 6px; border: 1px solid #334155; background: #0f172a; color: #fff; cursor: pointer; }}
  button.secondary {{ background: #fff; color: #0f172a; }}
  button.approve {{ background: #166534; border-color: #166534; }}
  input[type=text] {{ padding: 7px 10px; border: 1px solid #94a3b8; border-radius: 6px; min-width: 220px; }}
  .badge {{ display: inline-block; padding: 3px 8px; border-radius: 999px; font-size: 12px; font-weight: 600; background: #fef3c7; color: #92400e; }}
  .badge.approved {{ background: #dcfce7; color: #166534; }}
  ul {{ margin: 6px 0 0; padding-left: 18px; font-size: 13px; }}
  .err {{ color: #b91c1c; }} .warn {{ color: #b45309; }} .info {{ color: #0369a1; }}
  .item-list {{ max-height: 220px; overflow: auto; font-size: 13px; border-top: 1px solid #e2e8f0; margin-top: 8px; padding-top: 8px; }}
</style>
</head>
<body>
  <h1>Diagram Walkthrough — Local Teacher Review: <code>{safe_id}</code> <span id="statusBadge" class="badge">draft</span></h1>
  <div class="layout">
    <div class="card">
      <div class="img-wrap" id="imgWrap">
        <img id="diagramImg" alt="Source textbook diagram" />
        <svg id="overlay" viewBox="0 0 1 1" preserveAspectRatio="none"></svg>
        <div id="imgMissing" style="display:none;padding:24px;text-align:center;color:#92400e;background:#fef3c7;border:1px dashed #d97706;border-radius:6px;font-size:13px;"></div>
      </div>
      <div class="item-list" id="summaryList"></div>
    </div>
    <div class="card">
      <strong>Structured JSON (edit, add, or delete parts/links/points/axes, then Save):</strong>
      <textarea id="jsonEditor" spellcheck="false"></textarea>
      <div class="row">
        <button id="saveBtn">Save &amp; Validate (resets approval)</button>
        <button id="reloadBtn" class="secondary">Reload</button>
      </div>
      <div class="row">
        <input type="text" id="reviewerName" placeholder="Teacher / reviewer full name" />
        <button id="approveBtn" class="approve">Approve Structure</button>
      </div>
      <div id="feedback" style="margin-top:8px;font-size:13px;"></div>
      <ul id="issues"></ul>
    </div>
  </div>
<script>
const statusBadge = document.getElementById("statusBadge");
const jsonEditor = document.getElementById("jsonEditor");
const issuesEl = document.getElementById("issues");
const feedbackEl = document.getElementById("feedback");
const overlayEl = document.getElementById("overlay");
const summaryList = document.getElementById("summaryList");
const imgEl = document.getElementById("diagramImg");
const imgMissingEl = document.getElementById("imgMissing");
const reviewToken = (document.querySelector('meta[name="review-token"]') || {{}}).content || "";

function esc(s) {{
  return String(s)
    .replace(/&/g,"&amp;")
    .replace(/</g,"&lt;")
    .replace(/>/g,"&gt;")
    .replace(/"/g,"&quot;")
    .replace(/'/g,"&#39;");
}}

function drawOverlay(graph) {{
  const isPixel = graph.image && graph.image.coordinate_mode === "pixel" && graph.image.width && graph.image.height;
  const vbW = isPixel ? Number(graph.image.width) : 1;
  const vbH = isPixel ? Number(graph.image.height) : 1;
  const unit = Math.max(vbW, vbH);
  overlayEl.setAttribute("viewBox", `0 0 ${{vbW}} ${{vbH}}`);

  const items = graph.content_kind === "math_graph" && graph.math_spec
    ? graph.math_spec.points.map(p => ({{ id: p.id, x: p.image_x, y: p.image_y, bbox: p.bbox, flag: p.needs_attention }}))
    : (graph.parts || []).map(p => ({{ id: p.id, x: p.x, y: p.y, bbox: p.bbox, flag: p.needs_attention }}));

  // Render larger boxes first so smaller nested boxes stay visible on top (Focus Mode order)
  const boxes = items.filter(it => Array.isArray(it.bbox)).map(it => {{
    const [x1,y1,x2,y2] = it.bbox;
    return {{ ...it, area: (x2-x1)*(y2-y1) }};
  }}).sort((a,b) => b.area - a.area);

  let svg = "";
  for (const b of boxes) {{
    const [x1,y1,x2,y2] = b.bbox.map(Number);
    const stroke = b.flag ? "#d97706" : "#2563eb";
    svg += `<rect x="${{x1}}" y="${{y1}}" width="${{x2-x1}}" height="${{y2-y1}}" fill="none" stroke="${{stroke}}" stroke-width="${{unit * 0.006}}" />`;
  }}
  for (const it of items) {{
    if (typeof it.x === "number" && typeof it.y === "number") {{
      const fill = it.flag ? "#d97706" : "#dc2626";
      svg += `<circle cx="${{Number(it.x)}}" cy="${{Number(it.y)}}" r="${{unit * 0.01}}" fill="${{fill}}" stroke="#fff" stroke-width="${{unit * 0.003}}"><title>${{esc(it.id)}}</title></circle>`;
    }}
  }}
  overlayEl.innerHTML = svg;
  if (graph.content_kind === "math_graph" && graph.math_spec) {{
    summaryList.innerHTML = "<strong>Points:</strong> " + graph.math_spec.points.map(p => `${{esc(p.id)}}(${{p.math_x}},${{p.math_y}})${{p.needs_attention?" ⚠":""}}`).join(", ");
  }} else {{
    const links = (graph.links || []).map(l => `${{esc(l.id)}}: ${{esc(l.from_part_id)}} → ${{esc(l.to_part_id)}}${{l.needs_attention?" ⚠":""}}`).join("<br>");
    summaryList.innerHTML = `<strong>Parts (${{(graph.parts||[]).length}}), Links (${{(graph.links||[]).length}}):</strong><br>${{links}}`;
  }}
}}

function renderState(data) {{
  const g = data.graph;
  jsonEditor.value = JSON.stringify(g, null, 2);
  statusBadge.textContent = g.structure_review.status;
  statusBadge.className = "badge" + (g.structure_review.status === "approved" ? " approved" : "");
  if (data.image_available) {{
    imgEl.style.display = "block";
    imgEl.src = "/api/image?t=" + Date.now();
    overlayEl.style.display = "block";
    imgMissingEl.style.display = "none";
  }} else {{
    imgEl.removeAttribute("src");
    imgEl.style.display = "none";
    overlayEl.style.display = "none";
    imgMissingEl.style.display = "block";
    imgMissingEl.textContent = "Source image not found locally (" + g.image.filename + ").";
  }}
  drawOverlay(g);
  if (!data.image_available) overlayEl.innerHTML = "";
  const allIssues = [...(data.report.issues || [])];
  if (data.image_check) allIssues.push(data.image_check);
  issuesEl.innerHTML = allIssues.map(i => `<li class="${{i.severity==="error"?"err":(i.severity==="warning"?"warn":"info")}}">[${{esc(i.severity)}}] <strong>${{esc(i.code)}}</strong>: ${{esc(i.message)}}</li>`).join("");
}}

async function loadState() {{
  const r = await fetch("/api/graph");
  renderState(await r.json());
}}

document.getElementById("reloadBtn").onclick = loadState;
document.getElementById("saveBtn").onclick = async () => {{
  feedbackEl.textContent = "";
  let parsed;
  try {{ parsed = JSON.parse(jsonEditor.value); }}
  catch (e) {{ feedbackEl.textContent = "Invalid JSON: " + e.message; return; }}
  const r = await fetch("/api/graph", {{ method: "POST", headers: {{"Content-Type":"application/json", "X-Review-Token": reviewToken}}, body: JSON.stringify(parsed) }});
  const body = await r.json();
  if (!r.ok) {{ feedbackEl.textContent = "Save failed: " + (body.error || r.status); return; }}
  feedbackEl.textContent = "Saved (approval reset to needs_review).";
  renderState(body);
}};
document.getElementById("approveBtn").onclick = async () => {{
  feedbackEl.textContent = "";
  const reviewer_name = document.getElementById("reviewerName").value;
  const r = await fetch("/api/approve", {{ method: "POST", headers: {{"Content-Type":"application/json", "X-Review-Token": reviewToken}}, body: JSON.stringify({{ reviewer_name }}) }});
  const body = await r.json();
  if (!r.ok) {{ feedbackEl.textContent = "Approval blocked: " + (body.error || r.status); return; }}
  feedbackEl.textContent = "Structure approved and SHA-256 hash locked.";
  renderState(body);
}};
loadState();
</script>
</body>
</html>
"""


def create_review_server(
    graph_path: Path,
    image_dir: Path | None = None,
    host: str = "127.0.0.1",
    port: int = 8765,
) -> ThreadingHTTPServer:
    """Create a localhost-only ThreadingHTTPServer for reviewing one DiagramGraph."""
    if host not in ("127.0.0.1", "localhost"):
        raise ValueError("review_app must bind strictly to 127.0.0.1 or localhost.")
    store = ReviewStore(graph_path=graph_path, image_dir=image_dir)
    csrf_token = secrets.token_urlsafe(32)

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
            return

        def _allowed_hosts(self) -> set[str]:
            p = self.server.server_port
            return {f"127.0.0.1:{p}", f"localhost:{p}", "127.0.0.1", "localhost"}

        def _allowed_origins(self) -> set[str]:
            p = self.server.server_port
            return {f"http://127.0.0.1:{p}", f"http://localhost:{p}"}

        def _check_host(self) -> bool:
            host_hdr = (self.headers.get("Host") or "").strip().lower()
            return host_hdr in self._allowed_hosts()

        def _send_security_headers(self) -> None:
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("X-Frame-Options", "DENY")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Security-Policy", _CSP_HEADER)

        def _send_json(self, status: int, payload: dict[str, Any]) -> None:
            raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(raw)))
            self._send_security_headers()
            self.end_headers()
            self.wfile.write(raw)

        def _read_json_body(self) -> dict[str, Any]:
            ctype = (self.headers.get("Content-Type") or "").split(";")[0].strip().lower()
            if ctype != "application/json":
                raise ValueError("Content-Type must be application/json.")
            length = int(self.headers.get("Content-Length", "0"))
            if length <= 0 or length > 2 * 1024 * 1024:
                raise ValueError("Invalid request body size.")
            data = json.loads(self.rfile.read(length).decode("utf-8"))
            if not isinstance(data, dict):
                raise ValueError("JSON payload must be an object.")
            return data

        def do_GET(self) -> None:  # noqa: N802
            if not self._check_host():
                self._send_json(HTTPStatus.FORBIDDEN, {"error": "Invalid Host header."})
                return
            route = urlparse(self.path).path
            try:
                if route == "/":
                    graph, _, _ = store.load()
                    page = _render_html(graph.diagram_id, csrf_token=csrf_token).encode("utf-8")
                    self.send_response(HTTPStatus.OK)
                    self.send_header("Content-Type", "text/html; charset=utf-8")
                    self.send_header("Content-Length", str(len(page)))
                    self._send_security_headers()
                    self.end_headers()
                    self.wfile.write(page)
                    return
                if route == "/api/graph":
                    graph, report, meta = store.load()
                    self._send_json(
                        HTTPStatus.OK,
                        {"graph": graph.model_dump(mode="json"), "report": report.model_dump(mode="json"), **meta},
                    )
                    return
                if route == "/api/image":
                    graph, _, _ = store.load()
                    img_path = store.resolve_image_path(graph.image.filename)
                    if img_path is None:
                        self._send_json(HTTPStatus.NOT_FOUND, {"error": "Source image not found locally."})
                        return
                    mime, _ = mimetypes.guess_type(img_path.name)
                    if mime not in _ALLOWED_IMAGE_MIMES:
                        self._send_json(HTTPStatus.UNSUPPORTED_MEDIA_TYPE, {"error": "Unsupported image media type."})
                        return
                    raw = img_path.read_bytes()
                    self.send_response(HTTPStatus.OK)
                    self.send_header("Content-Type", mime)
                    self.send_header("Content-Length", str(len(raw)))
                    self._send_security_headers()
                    self.end_headers()
                    self.wfile.write(raw)
                    return
                self._send_json(HTTPStatus.NOT_FOUND, {"error": "Not found."})
            except (ValidationError, ValueError, json.JSONDecodeError, OSError) as exc:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": str(exc)})

        def do_POST(self) -> None:  # noqa: N802
            if not self._check_host():
                self._send_json(HTTPStatus.FORBIDDEN, {"error": "Invalid Host header."})
                return
            origin = (self.headers.get("Origin") or "").strip().lower()
            if origin and origin not in self._allowed_origins():
                self._send_json(HTTPStatus.FORBIDDEN, {"error": "Cross-origin POST rejected."})
                return
            provided_token = self.headers.get("X-Review-Token") or ""
            if not hmac.compare_digest(provided_token, csrf_token):
                self._send_json(HTTPStatus.FORBIDDEN, {"error": "Missing or invalid X-Review-Token."})
                return
            route = urlparse(self.path).path
            try:
                body = self._read_json_body()
                if route == "/api/graph":
                    graph, report = store.save_edit(body)
                    _, _, meta = store.load()
                    self._send_json(
                        HTTPStatus.OK,
                        {"graph": graph.model_dump(mode="json"), "report": report.model_dump(mode="json"), **meta},
                    )
                    return
                if route == "/api/approve":
                    notes = body.get("notes")
                    if notes is not None and not isinstance(notes, str):
                        raise ValueError("notes must be a string or null.")
                    graph, report = store.approve(
                        reviewer_name=str(body.get("reviewer_name", "")),
                        notes=notes,
                    )
                    _, _, meta = store.load()
                    self._send_json(
                        HTTPStatus.OK,
                        {"graph": graph.model_dump(mode="json"), "report": report.model_dump(mode="json"), **meta},
                    )
                    return
                self._send_json(HTTPStatus.NOT_FOUND, {"error": "Not found."})
            except (ValidationError, ValueError, json.JSONDecodeError) as exc:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": str(exc)})

    return ThreadingHTTPServer((host, port), Handler)


def _cli() -> int:
    parser = argparse.ArgumentParser(description="Run local teacher review page for one diagram graph.")
    parser.add_argument("graph_json", type=Path, help="Path to *.graph.json file.")
    parser.add_argument(
        "--image-dir",
        type=Path,
        default=Path(__file__).resolve().parents[1] / "data" / "raw_scans",
        help="Directory holding the local source image.",
    )
    parser.add_argument("--port", type=int, default=8765)
    args = parser.parse_args()

    server = create_review_server(args.graph_json, image_dir=args.image_dir, port=args.port)
    print(f"Teacher Review Page running at http://127.0.0.1:{server.server_port} (Ctrl+C to stop)")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(_cli())
