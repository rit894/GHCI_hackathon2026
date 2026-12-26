"""Gemini VLM extraction runner for language-neutral science diagrams (Phase 2).

Reads GEMINI_API_KEY and GEMINI_MODEL from environment / .env (never hardcoded).
Supports injecting a mock client function for deterministic offline tests.
Handles missing/invalid API keys, quota limits, network/timeout errors, malformed JSON,
missing fields, and unexpected/invalid relationships cleanly via ExtractionError (AUDIT-18).
All extracted outputs remain strictly status='draft' (never auto-approved).
"""

from __future__ import annotations

import json
import os
import re
import time
from pathlib import Path
from typing import Any, Literal, Protocol

from dotenv import load_dotenv
from pydantic import BaseModel, Field, ValidationError

from .hashing import compute_graph_hash
from .image_prep import PreparedImage, prepare_image
from .prompts import SCIENCE_EXTRACTION_SYSTEM_PROMPT, build_science_extraction_prompt
from .schemas import (
    SCHEMA_VERSION,
    DiagramGraph,
    DiagramLink,
    DiagramPart,
    DiagramType,
    GuidedRoute,
    ImageMetadata,
    RelationType,
    SourceInfo,
    StructureReview,
    ValidationReport,
)
from .validator import LOW_CONFIDENCE_THRESHOLD, validate_graph


ExtractionErrorKind = Literal[
    "missing_api_key",
    "invalid_api_key",
    "model_not_found",
    "quota_exceeded",
    "network_or_timeout",
    "malformed_json",
    "schema_validation_failed",
    "unexpected_api_error",
]


class ExtractionError(RuntimeError):
    """Structured error raised when live or mocked VLM extraction fails cleanly."""

    def __init__(self, kind: ExtractionErrorKind, message: str) -> None:
        super().__init__(message)
        self.kind = kind


def classify_api_exception(exc: Exception) -> ExtractionError:
    """Map provider/network exceptions into clear, secret-free ExtractionError values."""
    if isinstance(exc, ExtractionError):
        return exc
    if isinstance(exc, (TimeoutError, ConnectionError, OSError)):
        return ExtractionError("network_or_timeout", f"Network or timeout error calling Gemini API: {exc.__class__.__name__}.")
    raw_msg = str(exc)
    upper = raw_msg.upper()
    status_code = getattr(exc, "status_code", None) or getattr(exc, "code", None)

    def _has_http_code(*codes: int) -> bool:
        if status_code in codes:
            return True
        alt = "|".join(str(c) for c in codes)
        return bool(re.search(rf"(?:^\s*(?:{alt})\b|\b(?:HTTP|STATUS|CODE)\s*[:=]?\s*(?:{alt})\b)", upper))

    if _has_http_code(401, 403) or any(tok in upper for tok in ("API_KEY_INVALID", "INVALID API KEY", "UNAUTHENTICATED", "PERMISSION_DENIED")):
        return ExtractionError("invalid_api_key", "Gemini API key was rejected (invalid or unauthorized). Check local .env.")
    if _has_http_code(404) or any(tok in upper for tok in ("NOT_FOUND", "NO LONGER AVAILABLE")):
        return ExtractionError("model_not_found", "Configured GEMINI_MODEL was not found or is unavailable for this API key.")
    if _has_http_code(429) or any(tok in upper for tok in ("RESOURCE_EXHAUSTED", "QUOTA", "RATE LIMIT")):
        return ExtractionError("quota_exceeded", "Gemini API quota or rate limit exceeded. Wait and retry later.")
    if _has_http_code(503, 504) or any(tok in upper for tok in ("TIMEOUT", "DEADLINE_EXCEEDED", "CONNECTION", "UNAVAILABLE")) or "TIMEOUT" in exc.__class__.__name__.upper():
        return ExtractionError("network_or_timeout", "Gemini API request timed out or was temporarily unavailable.")
    return ExtractionError("unexpected_api_error", f"Gemini API call failed ({exc.__class__.__name__}).")


class SciencePartDraft(BaseModel):
    """Lean Gemini structured-output schema for one extracted diagram part."""

    id: str = Field(description="Lowercase snake_case ID matching the physical component.")
    x: float | None = Field(default=None, description="Normalized centre X in [0.0, 1.0].")
    y: float | None = Field(default=None, description="Normalized centre Y in [0.0, 1.0].")
    bbox: list[float] | None = Field(
        default=None,
        description="Optional normalized [x1, y1, x2, y2] in [0.0, 1.0], or null.",
    )
    role: str = Field(default="component", description="Short role word (e.g. sensor, vessel, chamber).")
    confidence: float | None = Field(default=None, ge=0.0, le=1.0)
    needs_attention: bool = False
    uncertainty_note: str | None = None
    spatial_description: str | None = None


class ScienceLinkDraft(BaseModel):
    """Lean Gemini structured-output schema for one directed arrow."""

    id: str = Field(description="Unique ID such as l1, l2.")
    from_part_id: str
    to_part_id: str
    relation_type: RelationType = "connects_to"
    sequence_hint: int = Field(default=1, ge=1)
    confidence: float | None = Field(default=None, ge=0.0, le=1.0)
    needs_attention: bool = False
    uncertainty_note: str | None = None


ScienceDiagramType = Literal["chain", "loop", "branching", "structure"]


class ScienceExtractionDraft(BaseModel):
    """Top-level structured output returned by Gemini for a science diagram."""

    diagram_type: ScienceDiagramType
    parts: list[SciencePartDraft] = Field(..., min_length=1)
    links: list[ScienceLinkDraft] = Field(default_factory=list)
    guided_route: GuidedRoute = Field(default_factory=GuidedRoute)


class VLMCaller(Protocol):
    def __call__(
        self,
        *,
        image_bytes: bytes,
        mime_type: str,
        system_instruction: str,
        user_prompt: str,
        response_schema: dict[str, Any],
    ) -> str: ...


def load_gemini_settings(env_path: Path | None = None) -> tuple[str, str]:
    """Load GEMINI_API_KEY and GEMINI_MODEL from .env / environment without hardcoding."""
    if env_path is not None:
        if env_path.is_file():
            load_dotenv(env_path, override=False)
    else:
        load_dotenv(override=False)

    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    model_name = os.environ.get("GEMINI_MODEL", "").strip()
    if not api_key:
        raise ExtractionError(
            "missing_api_key",
            "GEMINI_API_KEY is not set. Add it locally to .env (never commit .env to Git).",
        )
    if not model_name:
        raise ExtractionError(
            "missing_api_key",
            "GEMINI_MODEL is not set. Set your active Gemini vision-language model ID in .env.",
        )
    return api_key, model_name


def make_gemini_vlm_caller(
    env_path: Path | None = None,
    timeout_ms: int = 120_000,
    max_retries: int = 1,
) -> VLMCaller:
    """Create a live google-genai VLM caller using environment credentials."""
    api_key, model_name = load_gemini_settings(env_path)
    from google import genai
    from google.genai import types

    client = genai.Client(api_key=api_key, http_options=types.HttpOptions(timeout=timeout_ms))

    def _call(
        *,
        image_bytes: bytes,
        mime_type: str,
        system_instruction: str,
        user_prompt: str,
        response_schema: dict[str, Any],
    ) -> str:
        last_exc: Exception | None = None
        for attempt in range(max_retries + 1):
            try:
                response = client.models.generate_content(
                    model=model_name,
                    contents=[
                        types.Part.from_bytes(data=image_bytes, mime_type=mime_type),
                        user_prompt,
                    ],
                    config=types.GenerateContentConfig(
                        system_instruction=system_instruction,
                        response_mime_type="application/json",
                        response_schema=response_schema,
                    ),
                )
                return (response.text or "").strip()
            except Exception as exc:
                last_exc = exc
                classified = classify_api_exception(exc)
                if classified.kind == "network_or_timeout" and attempt < max_retries:
                    time.sleep(2.0)
                    continue
                raise
        assert last_exc is not None
        raise last_exc

    return _call


def _parse_json_draft(raw_json: str, model_cls: type[BaseModel]) -> Any:
    """Parse VLM JSON strictly into a Pydantic model, classifying malformed/invalid outputs."""
    if not raw_json or not raw_json.strip():
        raise ExtractionError("malformed_json", "Gemini returned an empty response instead of JSON.")
    try:
        parsed = json.loads(raw_json)
    except json.JSONDecodeError as exc:
        raise ExtractionError("malformed_json", f"Gemini response was not valid JSON: {exc.msg}.") from exc
    if not isinstance(parsed, dict):
        raise ExtractionError("malformed_json", "Gemini JSON response must be a top-level object.")
    try:
        return model_cls.model_validate(parsed)
    except ValidationError as exc:
        first = exc.errors()[0]["msg"] if exc.errors() else str(exc)
        raise ExtractionError(
            "schema_validation_failed",
            f"Gemini output failed schema validation ({len(exc.errors())} error(s)): {first}",
        ) from exc


def extract_science_diagram(
    image_path: Path,
    *,
    diagram_id: str,
    diagram_type: DiagramType = "chain",
    source: SourceInfo | None = None,
    hints: list[str] | None = None,
    vlm_caller: VLMCaller | None = None,
    prepared_image: PreparedImage | None = None,
    env_path: Path | None = None,
) -> tuple[DiagramGraph, ValidationReport]:
    """Extract a draft science DiagramGraph, validate it, and stamp its canonical hash.

    Outputs ALWAYS stay structure_review.status='draft' until a human teacher approves.
    """
    if diagram_type == "linear_cartesian":
        raise ValueError("Use pipeline.math_extractor for linear_cartesian math graphs.")

    prep = prepared_image or prepare_image(image_path)
    caller = vlm_caller or make_gemini_vlm_caller(env_path)

    try:
        raw_json = caller(
            image_bytes=prep.path.read_bytes(),
            mime_type=prep.mime_type,
            system_instruction=SCIENCE_EXTRACTION_SYSTEM_PROMPT,
            user_prompt=build_science_extraction_prompt(diagram_type, diagram_id, hints=hints),
            response_schema=ScienceExtractionDraft.model_json_schema(),
        )
    except Exception as exc:
        raise classify_api_exception(exc) from exc

    draft: ScienceExtractionDraft = _parse_json_draft(raw_json, ScienceExtractionDraft)

    parts: list[DiagramPart] = []
    for p in draft.parts:
        needs_attn = p.needs_attention or (
            p.confidence is not None and p.confidence < LOW_CONFIDENCE_THRESHOLD
        )
        note = p.uncertainty_note
        if needs_attn and not note and p.confidence is not None:
            note = f"Low extraction confidence ({p.confidence:.2f}); teacher review required."
        parts.append(
            DiagramPart(
                id=p.id,
                x=p.x,
                y=p.y,
                bbox=p.bbox,
                role=p.role,
                confidence=p.confidence,
                needs_attention=needs_attn,
                uncertainty_note=note,
                spatial_description=p.spatial_description,
            )
        )

    links: list[DiagramLink] = []
    for l in draft.links:
        needs_attn = l.needs_attention or (
            l.confidence is not None and l.confidence < LOW_CONFIDENCE_THRESHOLD
        )
        note = l.uncertainty_note
        if needs_attn and not note and l.confidence is not None:
            note = f"Low extraction confidence ({l.confidence:.2f}); teacher should verify arrow direction."
        links.append(
            DiagramLink(
                id=l.id,
                from_part_id=l.from_part_id,
                to_part_id=l.to_part_id,
                relation_type=l.relation_type,
                sequence_hint=l.sequence_hint,
                confidence=l.confidence,
                needs_attention=needs_attn,
                uncertainty_note=note,
            )
        )

    review_notes = "AI-extracted draft awaiting human teacher verification (never auto-approved)."
    route_to_use = draft.guided_route
    try:
        graph = DiagramGraph(
            schema_version=SCHEMA_VERSION,
            content_kind="science_diagram",
            diagram_id=diagram_id,
            diagram_type=draft.diagram_type,
            source=source or SourceInfo(),
            image=ImageMetadata(
                filename=prep.path.name,
                width=prep.width,
                height=prep.height,
                coordinate_mode="normalized",
                sha256=prep.sha256,
            ),
            parts=parts,
            links=links,
            guided_route=route_to_use,
            structure_review=StructureReview(
                status="draft",
                reviewer_name=None,
                reviewed_at=None,
                notes=review_notes,
                content_hash="",
            ),
        )
    except ValidationError as exc:
        errs = exc.errors()
        first = errs[0]["msg"] if errs else str(exc)
        only_route_errors = bool(errs) and all(
            e["msg"].replace("Value error, ", "").startswith(("guided_route", "Single-part"))
            for e in errs
        )
        if not only_route_errors:
            raise ExtractionError(
                "schema_validation_failed",
                f"Extracted graph rejected by structural integrity check: {first}",
            ) from exc
        # Keep valid AI parts/links as an unapproved draft rather than discarding the entire run;
        # approval stays blocked until a human sets a valid guided_route.
        review_notes = (
            f"AI-extracted draft awaiting human teacher verification. "
            f"AI guided_route rejected by validator ({first}); human must define a valid route before approval."
        )
        try:
            graph = DiagramGraph(
                schema_version=SCHEMA_VERSION,
                content_kind="science_diagram",
                diagram_id=diagram_id,
                diagram_type=draft.diagram_type,
                source=source or SourceInfo(),
                image=ImageMetadata(
                    filename=prep.path.name,
                    width=prep.width,
                    height=prep.height,
                    coordinate_mode="normalized",
                    sha256=prep.sha256,
                ),
                parts=parts,
                links=links,
                guided_route=GuidedRoute(part_ids=[], link_ids=[], is_cycle=False),
                structure_review=StructureReview(
                    status="draft",
                    reviewer_name=None,
                    reviewed_at=None,
                    notes=review_notes,
                    content_hash="",
                ),
            )
        except ValidationError as retry_exc:
            retry_first = retry_exc.errors()[0]["msg"] if retry_exc.errors() else str(retry_exc)
            raise ExtractionError(
                "schema_validation_failed",
                f"Extracted graph rejected by structural integrity check: {retry_first}",
            ) from retry_exc

    graph.structure_review.content_hash = compute_graph_hash(graph)
    report = validate_graph(graph)
    return graph, report
