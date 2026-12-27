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


def _verify_pack_audio_files(pack: LanguagePack, audio_root: Path) -> list[str]:
    """Return declared relative audio_file paths missing on disk or escaping audio_root."""
    root_resolved = audio_root.resolve()
    declared: list[str] = []
    if pack.overview.audio_file:
        declared.append(pack.overview.audio_file)
    declared.extend(p.audio_file for p in pack.parts.values() if p.audio_file)
    declared.extend(l.audio_file for l in pack.links.values() if l.audio_file)
    declared.extend(q.audio_file for q in pack.quiz if q.audio_file)
    missing: list[str] = []
    for rel in declared:
        candidate = (root_resolved / rel).resolve()
        if not candidate.is_relative_to(root_resolved) or not candidate.is_file():
            missing.append(rel)
    return missing


def export_lesson_bundle(
    graph: DiagramGraph,
    packs: list[LanguagePack],
    output_root: Path,
    *,
    allow_dev_draft: bool = False,
    require_complete_assets: bool = False,
    audio_root: Path | None = None,
    required_languages: tuple[str, ...] = ("en", "ta"),
) -> dict[str, Any]:
    """Validate and export one module's offline JSON bundle + manifest.json.

    Strictly separates content approval from complete student release readiness:
    - 'dev_draft_only': graph or any pack is unapproved (only allowed with allow_dev_draft=True).
    - 'content_approved_missing_assets': graph + packs are approved, but mandatory audio clips,
      disk-verified audio files, or required language packs are missing (student_release_ready=False).
    - 'approved_student_ready': graph + packs are approved, all required languages are present,
      and all expected audio clips are verified on disk inside ``audio_root``.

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

    missing_languages = sorted(lang for lang in required_languages if lang not in seen_langs)

    bundle_dir = output_root / graph.diagram_id
    bundle_dir.mkdir(parents=True, exist_ok=True)

    graph_filename = f"{graph.diagram_id}.graph.json"
    graph_path = bundle_dir / graph_filename
    atomic_write_json(graph_path, _serialize_graph(graph))

    total_recorded = 0
    total_expected = 0
    missing_audio_files: list[str] = []
    pack_entries: dict[str, dict[str, Any]] = {}
    for pack in packs:
        pack_filename = f"{graph.diagram_id}.{pack.language}.json"
        pack_path = bundle_dir / pack_filename
        atomic_write_json(pack_path, pack.model_dump(mode="json"))
        recorded, expected = count_expected_audio_clips(pack)
        total_recorded += recorded
        total_expected += expected
        pack_missing_files = _verify_pack_audio_files(pack, audio_root) if audio_root is not None else []
        missing_audio_files.extend(pack_missing_files)
        pack_entries[pack.language] = {
            "file": pack_filename,
            "canonical_sha256": compute_language_pack_hash(pack),
            "file_sha256": _file_sha256(pack_path),
            "status": pack.review.status,
            "is_dev_draft_only": pack.review.is_dev_draft_only,
            "linked_graph_hash": pack.linked_graph_hash,
            "recorded_audio_clips": recorded,
            "expected_audio_clips": expected,
            "missing_audio_files": pack_missing_files,
        }

    all_approved = all(pack_approvals)
    audio_declared_complete = total_expected > 0 and total_recorded == total_expected
    audio_files_verified = (
        audio_declared_complete and audio_root is not None and not missing_audio_files
    )
    missing_assets: list[str] = []
    if missing_languages:
        missing_assets.extend(f"language_pack:{lang}" for lang in missing_languages)
    if not audio_declared_complete:
        missing_assets.append("audio_clips")
    elif audio_root is None:
        missing_assets.append("audio_files_unverified")
    elif missing_audio_files:
        missing_assets.append("audio_files_missing")

    if require_complete_assets and missing_assets:
        raise ApprovalGateError(
            "incomplete_release_assets",
            (
                f"Bundle '{graph.diagram_id}' cannot be exported as student-ready: "
                f"missing mandatory assets {missing_assets} "
                f"(audio {total_recorded}/{total_expected} declared, "
                f"missing_on_disk={len(missing_audio_files)}, "
                f"missing_languages={missing_languages})."
            ),
        )

    student_release_ready = all_approved and not missing_assets
    if not all_approved:
        release_mode = "dev_draft_only"
    elif student_release_ready:
        release_mode = "approved_student_ready"
    else:
        release_mode = "content_approved_missing_assets"

    if audio_files_verified:
        audio_status = "complete"
    elif audio_declared_complete and audio_root is None:
        audio_status = "declared_unverified"
    elif audio_declared_complete and missing_audio_files:
        audio_status = "missing_files"
    else:
        audio_status = "pending_recording"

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
        "missing_languages": missing_languages,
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
        "audio_status": audio_status,
        "audio_files_verified": audio_files_verified,
        "recorded_audio_clips": total_recorded,
        "expected_audio_clips": total_expected,
        "missing_audio_files": missing_audio_files,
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
