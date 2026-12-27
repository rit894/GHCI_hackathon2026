"""Human-approval gate and SHA-256 tamper-detection helpers (Phase 3).

Security note: Canonical SHA-256 hashes prove **tamper detection** (any edit
invalidates approval automatically), NOT cryptographic teacher identity — there
is no user authentication or digital-signature service in this hackathon build.

Nothing reaches student-facing export without passing these gates.
"""

from __future__ import annotations

import json
import os
import tempfile
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Literal

from pydantic import ValidationError

from .hashing import compute_graph_hash, compute_language_pack_hash
from .schemas import (
    DiagramGraph,
    LanguagePack,
    LanguageReview,
    LanguageReviewStatus,
    StructureReview,
)
from .validator import validate_graph, validate_language_pack


ApprovalErrorCode = Literal[
    "invalid_graph",
    "graph_not_approved",
    "stale_graph_hash",
    "unresolved_flags",
    "invalid_pack",
    "pack_not_approved",
    "stale_pack_hash",
    "incomplete_release_assets",
    "invalid_reviewer",
]


class ApprovalGateError(RuntimeError):
    """Raised when an unapproved, stale, invalid, or flagged item hits a Phase 3 gate."""

    def __init__(self, code: ApprovalErrorCode, message: str) -> None:
        super().__init__(message)
        self.code = code


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _clean_reviewer(name: str, field_name: str = "reviewer_name") -> str:
    cleaned = (name or "").strip()
    if len(cleaned) < 2:
        raise ApprovalGateError("invalid_reviewer", f"{field_name} must be at least 2 characters.")
    return cleaned


def atomic_write_json(path: Path, payload: dict[str, Any]) -> None:
    """Write JSON atomically via same-directory temp file + os.replace."""
    path.parent.mkdir(parents=True, exist_ok=True)
    data = json.dumps(payload, indent=2, ensure_ascii=False) + "\n"
    fd, tmp_name = tempfile.mkstemp(prefix=".tmp_", suffix=".json", dir=path.parent)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            fh.write(data)
            fh.flush()
            os.fsync(fh.fileno())
        os.replace(tmp_name, path)
    except Exception:
        try:
            os.unlink(tmp_name)
        except OSError:
            pass
        raise


def require_approved_graph(
    graph: DiagramGraph,
    *,
    allow_dev_draft: bool = False,
) -> tuple[bool, str]:
    """Enforce Phase 3's mandatory structure-approval gate before lesson generation.

    Returns ``(is_approved_graph, canonical_graph_hash)``.
    When ``allow_dev_draft=True``, structurally valid unapproved graphs are permitted
    strictly so developers can generate ``status='draft', is_dev_draft_only=True`` test packs.
    """
    current_hash = compute_graph_hash(graph)
    report = validate_graph(graph)

    if allow_dev_draft:
        non_stale_errors = [
            i for i in report.issues if i.severity == "error" and i.code != "STALE_STRUCTURE_APPROVAL"
        ]
        if non_stale_errors:
            msg = "; ".join(i.message for i in non_stale_errors)
            raise ApprovalGateError(
                "invalid_graph",
                f"Cannot generate even a dev draft from structurally invalid graph: {msg}",
            )
        is_truly_approved = (
            graph.structure_review.status == "approved"
            and graph.structure_review.content_hash == current_hash
            and report.valid
        )
        return is_truly_approved, current_hash

    if graph.structure_review.status != "approved":
        raise ApprovalGateError(
            "graph_not_approved",
            (
                f"Graph '{graph.diagram_id}' is '{graph.structure_review.status}', not 'approved'. "
                "Human/teacher verification is required before Phase 3 lesson generation "
                "(or pass --dev-draft for unapproved testing)."
            ),
        )
    if graph.structure_review.content_hash != current_hash:
        raise ApprovalGateError(
            "stale_graph_hash",
            (
                f"Graph '{graph.diagram_id}' hash mismatch: content changed after approval. "
                "Re-review and re-approve the graph first."
            ),
        )
    if not report.valid:
        err_msgs = "; ".join(i.message for i in report.issues if i.severity == "error")
        has_flag_err = any("UNRESOLVED_" in i.code for i in report.issues if i.severity == "error")
        code: ApprovalErrorCode = "unresolved_flags" if has_flag_err else "invalid_graph"
        raise ApprovalGateError(
            code,
            f"Graph '{graph.diagram_id}' failed approval validation: {err_msgs}",
        )
    return True, current_hash


def approve_graph(
    graph: DiagramGraph,
    *,
    reviewer_name: str,
    notes: str | None = None,
    reviewed_at: str | None = None,
) -> DiagramGraph:
    """Return a new approved DiagramGraph copy ONLY if validator reports zero errors."""
    reviewer = _clean_reviewer(reviewer_name, "reviewer_name")
    candidate = graph.model_copy(deep=True)
    current_hash = compute_graph_hash(candidate)
    candidate.structure_review = StructureReview(
        status="approved",
        reviewer_name=reviewer,
        reviewed_at=reviewed_at or _utc_now_iso(),
        notes=notes or "Structure verified by human reviewer (SHA-256 tamper-detection lock; no identity auth).",
        content_hash=current_hash,
    )
    report = validate_graph(candidate)
    if not report.valid:
        err_msgs = "; ".join(i.message for i in report.issues if i.severity == "error")
        has_flag_err = any("UNRESOLVED_" in i.code for i in report.issues if i.severity == "error")
        raise ApprovalGateError(
            "unresolved_flags" if has_flag_err else "invalid_graph",
            f"Cannot approve graph '{graph.diagram_id}': {err_msgs}",
        )
    return candidate


def invalidate_graph_approval(
    graph: DiagramGraph,
    *,
    notes: str | None = None,
) -> DiagramGraph:
    """Reset graph approval to 'needs_review' after any edit and refresh content_hash."""
    updated = graph.model_copy(deep=True)
    updated.structure_review = StructureReview(
        status="needs_review",
        reviewer_name=None,
        reviewed_at=None,
        notes=notes or "Edited after approval; human re-approval required.",
        content_hash=compute_graph_hash(updated),
    )
    return updated


def approve_language_pack(
    pack: LanguagePack,
    graph: DiagramGraph,
    *,
    approved_by: str,
    terminology_reference: str | None = None,
    notes: str | None = None,
    approved_at: str | None = None,
) -> LanguagePack:
    """Return a new approved LanguagePack copy paired with an approved DiagramGraph."""
    _, graph_hash = require_approved_graph(graph, allow_dev_draft=False)
    reviewer = _clean_reviewer(approved_by, "approved_by")

    candidate = pack.model_copy(deep=True)
    candidate.linked_graph_hash = graph_hash
    candidate.review = LanguageReview(
        status="approved",
        is_dev_draft_only=False,
        approved_by=reviewer,
        approved_at=approved_at or _utc_now_iso(),
        terminology_reference=terminology_reference,
        notes=notes or "Wording and terminology verified by human reviewer (SHA-256 tamper-detection lock).",
        content_hash="pending",
    )
    candidate.review.content_hash = compute_language_pack_hash(candidate)
    try:
        candidate = LanguagePack.model_validate(candidate.model_dump(mode="json"))
    except ValidationError as exc:
        raise ApprovalGateError("invalid_pack", f"Language pack failed schema validation: {exc}") from exc

    report = validate_language_pack(candidate, graph=graph)
    if not report.valid:
        err_msgs = "; ".join(i.message for i in report.issues if i.severity == "error")
        raise ApprovalGateError(
            "invalid_pack",
            f"Cannot approve {pack.language} pack for '{pack.diagram_id}': {err_msgs}",
        )
    return candidate


def invalidate_language_pack_approval(
    pack: LanguagePack,
    *,
    status: LanguageReviewStatus = "in_review",
    notes: str | None = None,
) -> LanguagePack:
    """Reset language pack approval on edit (never leaving is_dev_draft_only=False)."""
    if status == "approved":
        raise ValueError("Use approve_language_pack() to approve a language pack.")
    updated = pack.model_copy(deep=True)
    updated.review = LanguageReview(
        status=status,
        is_dev_draft_only=True,
        approved_by=None,
        approved_at=None,
        terminology_reference=pack.review.terminology_reference,
        notes=notes or "Edited after approval; human wording re-approval required.",
        content_hash="",
    )
    updated.review.content_hash = compute_language_pack_hash(updated)
    return updated


def require_approved_language_pack(
    pack: LanguagePack,
    graph: DiagramGraph,
    *,
    allow_dev_draft: bool = False,
) -> bool:
    """Verify a LanguagePack + DiagramGraph pair is safe for handover export."""
    graph_approved, graph_hash = require_approved_graph(graph, allow_dev_draft=allow_dev_draft)
    report = validate_language_pack(pack, graph=graph)

    if allow_dev_draft:
        if pack.linked_graph_hash != graph_hash:
            raise ApprovalGateError(
                "stale_pack_hash",
                f"{pack.language} pack linked_graph_hash does not match graph '{graph.diagram_id}'.",
            )
        pack_approved = (
            graph_approved
            and pack.review.status == "approved"
            and not pack.review.is_dev_draft_only
            and pack.review.content_hash == compute_language_pack_hash(pack)
            and report.valid
        )
        return pack_approved

    if pack.review.status != "approved" or pack.review.is_dev_draft_only:
        raise ApprovalGateError(
            "pack_not_approved",
            (
                f"{pack.language} pack for '{pack.diagram_id}' is '{pack.review.status}' "
                f"(is_dev_draft_only={pack.review.is_dev_draft_only}). "
                "Human wording approval is required before student export."
            ),
        )
    if pack.linked_graph_hash != graph_hash:
        raise ApprovalGateError(
            "stale_pack_hash",
            f"{pack.language} pack for '{pack.diagram_id}' is linked to an outdated graph hash.",
        )
    if pack.review.content_hash != compute_language_pack_hash(pack):
        raise ApprovalGateError(
            "stale_pack_hash",
            f"{pack.language} pack for '{pack.diagram_id}' was modified after approval.",
        )
    if not report.valid:
        err_msgs = "; ".join(i.message for i in report.issues if i.severity == "error")
        raise ApprovalGateError(
            "invalid_pack",
            f"{pack.language} pack for '{pack.diagram_id}' failed validation: {err_msgs}",
        )
    return True


def count_expected_audio_clips(pack: LanguagePack) -> tuple[int, int]:
    """Return ``(recorded_count, total_expected_count)`` for one LanguagePack."""
    paths: list[str | None] = [pack.overview.audio_file]
    paths.extend(p.audio_file for p in pack.parts.values())
    paths.extend(l.audio_file for l in pack.links.values())
    paths.extend(q.audio_file for q in pack.quiz)
    recorded = sum(1 for p in paths if p)
    return recorded, len(paths)
