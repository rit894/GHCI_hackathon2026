"""Offline handover bundle exporter for Divendraa's student PWA (Phase 3 -> Phases 4-6).

Packages ONLY verified graph + language-pack JSONs plus a SHA-256 manifest.
- Blocks unapproved, stale, or dev-draft content unless allow_dev_draft=True.
- Never copies copyrighted raw NCERT scans or .env secrets into the bundle.
- Clearly reports audio_status='pending_recording' and exact clip counts.
- Explicitly notes that SHA-256 proves tamper detection, not teacher identity.
"""

from __future__ import annotations

import hashlib
import json
from pathlib import Path
from typing import Any

from .approval import (
    ApprovalGateError,
    atomic_write_json,
    count_expected_audio_clips,
    require_approved_language_pack,
)
from .hashing import compute_graph_hash, compute_language_pack_hash
from .schemas import DiagramGraph, LanguagePack


def _serialize_graph(graph: DiagramGraph) -> dict[str, Any]:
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
    return payload


def _count_overlapping_bboxes(graph: DiagramGraph) -> int:
    boxes: list[list[float]] = []
    if graph.content_kind == "math_graph" and graph.math_spec is not None:
        boxes = [p.bbox for p in graph.math_spec.points if p.bbox is not None]
    else:
        boxes = [p.bbox for p in graph.parts if p.bbox is not None]
    count = 0
    for i in range(len(boxes)):
        ax1, ay1, ax2, ay2 = boxes[i]
        for j in range(i + 1, len(boxes)):
            bx1, by1, bx2, by2 = boxes[j]
            if ax1 < bx2 and ax2 > bx1 and ay1 < by2 and ay2 > by1:
                count += 1
    return count


def _file_sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def export_lesson_bundle(
    graph: DiagramGraph,
    packs: list[LanguagePack],
    output_root: Path,
    *,
    allow_dev_draft: bool = False,
    require_complete_assets: bool = False,
) -> dict[str, Any]:
    """Validate and export one module's offline JSON bundle + manifest.json.

    Strictly separates content approval from complete student release readiness:
    - 'dev_draft_only': graph or any pack is unapproved (only allowed with allow_dev_draft=True).
    - 'content_approved_missing_assets': graph + packs are approved, but mandatory audio clips
      are still missing (student_release_ready=False).
    - 'approved_student_ready': graph + packs are approved AND all expected audio clips are present.

    Copyrighted raw NCERT scans remain local and gitignored (never copied into GitHub/bundles);
    manifests record source_image_sha256 and image_asset_status='external_local_required'.
    """
    if not packs:
        raise ValueError("At least one LanguagePack is required to export a lesson bundle.")

    seen_langs: set[str] = set()
    pack_approvals: list[bool] = []
    for pack in packs:
        if pack.diagram_id != graph.diagram_id:
            raise ValueError(
                f"Pack diagram_id '{pack.diagram_id}' does not match graph '{graph.diagram_id}'."
            )
        if pack.language in seen_langs:
            raise ValueError(f"Duplicate language '{pack.language}' in export bundle.")
        seen_langs.add(pack.language)
        pack_approvals.append(
            require_approved_language_pack(pack, graph, allow_dev_draft=allow_dev_draft)
        )

    bundle_dir = output_root / graph.diagram_id
    bundle_dir.mkdir(parents=True, exist_ok=True)

    graph_filename = f"{graph.diagram_id}.graph.json"
    graph_path = bundle_dir / graph_filename
    atomic_write_json(graph_path, _serialize_graph(graph))

    total_recorded = 0
    total_expected = 0
    pack_entries: dict[str, dict[str, Any]] = {}
    for pack in packs:
        pack_filename = f"{graph.diagram_id}.{pack.language}.json"
        pack_path = bundle_dir / pack_filename
        atomic_write_json(pack_path, pack.model_dump(mode="json"))
        recorded, expected = count_expected_audio_clips(pack)
        total_recorded += recorded
        total_expected += expected
        pack_entries[pack.language] = {
            "file": pack_filename,
            "canonical_sha256": compute_language_pack_hash(pack),
            "file_sha256": _file_sha256(pack_path),
            "status": pack.review.status,
            "is_dev_draft_only": pack.review.is_dev_draft_only,
            "linked_graph_hash": pack.linked_graph_hash,
            "recorded_audio_clips": recorded,
            "expected_audio_clips": expected,
        }

    all_approved = all(pack_approvals)
    audio_complete = total_expected > 0 and total_recorded == total_expected
    missing_assets: list[str] = []
    if not audio_complete:
        missing_assets.append("audio_clips")

    if require_complete_assets and missing_assets:
        raise ApprovalGateError(
            "incomplete_release_assets",
            (
                f"Bundle '{graph.diagram_id}' cannot be exported as student-ready: "
                f"missing mandatory assets {missing_assets} "
                f"(audio {total_recorded}/{total_expected} recorded)."
            ),
        )

    student_release_ready = all_approved and not missing_assets
    if not all_approved:
        release_mode = "dev_draft_only"
    elif student_release_ready:
        release_mode = "approved_student_ready"
    else:
        release_mode = "content_approved_missing_assets"

    manifest: dict[str, Any] = {
        "diagram_id": graph.diagram_id,
        "schema_version": graph.schema_version,
        "content_kind": graph.content_kind,
        "diagram_type": graph.diagram_type,
        "release_mode": release_mode,
        "content_approved": all_approved,
        "student_release_ready": student_release_ready,
        "is_dev_draft_only": not all_approved,
        "missing_assets": missing_assets,
        "integrity_note": (
            "Canonical SHA-256 digests prove tamper detection only — not cryptographic teacher identity."
        ),
        "raw_image_included": False,
        "image_asset_status": "external_local_required",
        "image_asset_note": (
            "Raw NCERT scans stay local and gitignored (never committed to GitHub); "
            "supply authorized diagram images verified against source_image_sha256 at app build time."
        ),
        "graph_file": graph_filename,
        "graph_canonical_sha256": compute_graph_hash(graph),
        "graph_file_sha256": _file_sha256(graph_path),
        "graph_status": graph.structure_review.status,
        "source_image_sha256": graph.image.sha256,
        "overlapping_bbox_pairs": _count_overlapping_bboxes(graph),
        "audio_status": "complete" if audio_complete else "pending_recording",
        "recorded_audio_clips": total_recorded,
        "expected_audio_clips": total_expected,
        "language_packs": pack_entries,
    }
    atomic_write_json(bundle_dir / "manifest.json", manifest)
    return manifest


def write_handover_index(manifests: list[dict[str, Any]], output_root: Path) -> dict[str, Any]:
    """Write top-level dist/handover/index.json summarizing all exported lesson bundles."""
    content_approved = bool(manifests) and all(m["content_approved"] for m in manifests)
    student_release_ready = bool(manifests) and all(m["student_release_ready"] for m in manifests)
    if not content_approved:
        release_mode = "dev_draft_only"
    elif student_release_ready:
        release_mode = "approved_student_ready"
    else:
        release_mode = "content_approved_missing_assets"
    index = {
        "handover_version": "phase3-v1",
        "release_mode": release_mode,
        "content_approved": content_approved,
        "student_release_ready": student_release_ready,
        "is_dev_draft_only": not content_approved,
        "module_count": len(manifests),
        "total_recorded_audio_clips": sum(m["recorded_audio_clips"] for m in manifests),
        "total_expected_audio_clips": sum(m["expected_audio_clips"] for m in manifests),
        "modules": [
            {
                "diagram_id": m["diagram_id"],
                "content_kind": m["content_kind"],
                "release_mode": m["release_mode"],
                "content_approved": m["content_approved"],
                "student_release_ready": m["student_release_ready"],
                "is_dev_draft_only": m["is_dev_draft_only"],
                "missing_assets": m["missing_assets"],
                "audio_status": m["audio_status"],
                "manifest": f"{m['diagram_id']}/manifest.json",
            }
            for m in manifests
        ],
    }
    atomic_write_json(output_root / "index.json", index)
    return index
