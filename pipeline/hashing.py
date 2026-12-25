"""Canonical SHA-256 hashing helpers for approval integrity.

Any edit to diagram structure or language-pack lesson content changes the hash,
so stale teacher/reviewer approvals can be detected and cancelled automatically.
"""

from __future__ import annotations

import hashlib
import json
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from .schemas import DiagramGraph, LanguagePack


def canonical_sha256(payload: Any) -> str:
    """Return a deterministic SHA-256 hex digest for a JSON-serializable object."""
    encoded = json.dumps(
        payload,
        sort_keys=True,
        ensure_ascii=False,
        separators=(",", ":"),
    ).encode("utf-8")
    return hashlib.sha256(encoded).hexdigest()


def compute_graph_hash(graph: DiagramGraph) -> str:
    """Hash everything in the language-neutral graph except structure_review."""
    payload = graph.model_dump(mode="json", exclude={"structure_review"})
    return canonical_sha256(payload)


def compute_language_pack_hash(pack: LanguagePack) -> str:
    """Hash all student-facing language pack fields except review and provenance."""
    payload = pack.model_dump(mode="json", exclude={"review", "provenance"})
    return canonical_sha256(payload)
