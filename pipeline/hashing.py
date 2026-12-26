"""Canonical SHA-256 hashing helpers for cross-language approval integrity.

Matches ``shared/canonicalHash.ts`` (UTF-8, NFC Unicode normalization, recursive
sorted object keys, no extraneous whitespace, ECMAScript-compatible numbers with
integer-valued floats normalized and NaN/Infinity rejected).

Any edit to diagram structure, math calibration/values, or language-pack lesson
content changes the hash, so stale teacher/reviewer approvals are detected and
cancelled automatically.
"""

from __future__ import annotations

import hashlib
import json
import math
import unicodedata
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from .schemas import DiagramGraph, LanguagePack

_JS_MAX_SAFE_INT = (1 << 53) - 1


def _canonical_number(value: int | float) -> str:
    """Serialize finite JS-safe JSON numbers compatibly with ECMAScript Number.toString()."""
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, int):
        if abs(value) > _JS_MAX_SAFE_INT:
            raise ValueError(
                f"Integer outside IEEE-754 safe range cannot be canonically hashed: {value!r}"
            )
        return str(value)
    if not math.isfinite(value):
        raise ValueError(f"Non-finite number cannot be canonically hashed: {value!r}")
    if value == 0.0:
        return "0"
    if abs(value) > _JS_MAX_SAFE_INT:
        raise ValueError(
            f"Number outside IEEE-754 safe range cannot be canonically hashed: {value!r}"
        )
    if value.is_integer():
        return str(int(value))
    # Python repr() produces shortest round-trip IEEE-754 decimal representation.
    # For normal exponent ranges [1e-6, 1e21), align with JS Number.toString().
    abs_val = abs(value)
    text = repr(value)
    if "e" in text or "E" in text:
        if 1e-6 <= abs_val < 1e21:
            # Expand small exponents cleanly to match JS (e.g. 1e-5 -> 0.00001).
            mantissa, exp_s = text.lower().split("e")
            exp = int(exp_s)
            neg = mantissa.startswith("-")
            if neg:
                mantissa = mantissa[1:]
            digits = mantissa.replace(".", "")
            dot_idx = (mantissa.index(".") if "." in mantissa else len(mantissa)) + exp
            if dot_idx <= 0:
                expanded = "0." + ("0" * (-dot_idx)) + digits
            elif dot_idx >= len(digits):
                expanded = digits + ("0" * (dot_idx - len(digits)))
            else:
                expanded = digits[:dot_idx] + "." + digits[dot_idx:]
            return ("-" + expanded) if neg else expanded
        # Remove leading '+' and zero-pad artifacts from exponent (e.g. e-07 -> e-7).
        mantissa, exp_s = text.lower().split("e")
        return f"{mantissa}e{int(exp_s):+d}"
    return text


def canonical_json(payload: Any) -> str:
    """Return a deterministic canonical JSON string shared with TypeScript."""
    if payload is None:
        return "null"
    if isinstance(payload, bool):
        return "true" if payload else "false"
    if isinstance(payload, (int, float)):
        return _canonical_number(payload)
    if isinstance(payload, str):
        normalized = unicodedata.normalize("NFC", payload)
        return json.dumps(normalized, ensure_ascii=False)
    if isinstance(payload, (list, tuple)):
        return "[" + ",".join(canonical_json(item) for item in payload) + "]"
    if isinstance(payload, dict):
        normalized_map: dict[str, Any] = {}
        for raw_k, v in payload.items():
            norm_k = unicodedata.normalize("NFC", str(raw_k))
            if norm_k in normalized_map:
                raise ValueError(
                    f"Duplicate object key after NFC normalization cannot be canonically hashed: {norm_k!r}"
                )
            normalized_map[norm_k] = v
        items = sorted(normalized_map.items(), key=lambda kv: kv[0])
        return "{" + ",".join(
            f"{json.dumps(k, ensure_ascii=False)}:{canonical_json(v)}" for k, v in items
        ) + "}"
    raise TypeError(f"Unsupported type for canonical JSON hashing: {type(payload).__name__}")


def canonical_sha256(payload: Any) -> str:
    """Return a deterministic SHA-256 hex digest for a JSON-serializable object."""
    return hashlib.sha256(canonical_json(payload).encode("utf-8")).hexdigest()


def compute_graph_hash(graph: DiagramGraph) -> str:
    """Hash everything in the language-neutral graph except structure_review.

    Preserves exact v1.0 hashes for legacy science_diagram JSON files that omit
    v1.1 optional fields (content_kind, math_spec, spatial_description).
    """
    payload = graph.model_dump(mode="json", exclude={"structure_review"})
    if (
        graph.schema_version == "1.0"
        and graph.content_kind == "science_diagram"
        and graph.math_spec is None
    ):
        payload.pop("content_kind", None)
        payload.pop("math_spec", None)
        if isinstance(payload.get("image"), dict) and payload["image"].get("sha256") is None:
            payload["image"].pop("sha256", None)
        for part in payload.get("parts", []):
            if part.get("spatial_description") is None:
                part.pop("spatial_description", None)
    return canonical_sha256(payload)


def compute_language_pack_hash(pack: LanguagePack) -> str:
    """Hash all student-facing language pack fields except review and provenance.

    Preserves exact v1.0 hashes for legacy language packs that omit v1.1 optional
    spatial_description fields.
    """
    payload = pack.model_dump(mode="json", exclude={"review", "provenance"})
    if pack.schema_version == "1.0":
        for part in payload.get("parts", {}).values():
            if part.get("spatial_description") is None:
                part.pop("spatial_description", None)
    return canonical_sha256(payload)
