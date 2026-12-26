"""Gemini VLM extraction runner for language-neutral science diagrams (Phase 2).

Reads GEMINI_API_KEY and GEMINI_MODEL from environment / .env (never hardcoded).
Supports injecting a mock client function for deterministic offline tests.
All extracted outputs remain strictly status='draft' (never auto-approved).
"""

from __future__ import annotations

import os
from pathlib import Path
from typing import Any, Callable, Protocol

from dotenv import load_dotenv
from pydantic import BaseModel, Field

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


class ScienceExtractionDraft(BaseModel):
    """Top-level structured output returned by Gemini for a science diagram."""

    diagram_type: DiagramType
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
    if env_path is not None and env_path.is_file():
        load_dotenv(env_path, override=False)
    else:
        load_dotenv(override=False)

    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    model_name = os.environ.get("GEMINI_MODEL", "").strip()
    if not api_key:
        raise RuntimeError(
            "GEMINI_API_KEY is not set. Add it locally to .env (never commit .env to Git)."
        )
    if not model_name:
        raise RuntimeError(
            "GEMINI_MODEL is not set. Set your active Gemini vision-language model ID in .env."
        )
    return api_key, model_name


def make_gemini_vlm_caller(env_path: Path | None = None) -> VLMCaller:
    """Create a live google-genai VLM caller using environment credentials."""
    api_key, model_name = load_gemini_settings(env_path)
    from google import genai
    from google.genai import types

    client = genai.Client(api_key=api_key)

    def _call(
        *,
        image_bytes: bytes,
        mime_type: str,
        system_instruction: str,
        user_prompt: str,
        response_schema: dict[str, Any],
    ) -> str:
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

    return _call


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

    raw_json = caller(
        image_bytes=prep.path.read_bytes(),
        mime_type=prep.mime_type,
        system_instruction=SCIENCE_EXTRACTION_SYSTEM_PROMPT,
        user_prompt=build_science_extraction_prompt(diagram_type, diagram_id, hints=hints),
        response_schema=ScienceExtractionDraft.model_json_schema(),
    )
    draft = ScienceExtractionDraft.model_validate_json(raw_json)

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
        guided_route=draft.guided_route,
        structure_review=StructureReview(
            status="draft",
            reviewer_name=None,
            reviewed_at=None,
            notes="AI-extracted draft awaiting human teacher verification (never auto-approved).",
            content_hash="",
        ),
    )
    graph.structure_review.content_hash = compute_graph_hash(graph)
    report = validate_graph(graph)
    return graph, report
