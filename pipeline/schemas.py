"""Frozen v1.0 Pydantic schemas for Diagram Walkthrough.

Separates each lesson into:
1. DiagramGraph  — language-neutral structure (parts, directed links, coordinates, guided route)
2. LanguagePack  — one pack per language (labels, text, audio paths, quiz, review status)
"""

from __future__ import annotations

import math
import re
from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator


_SAFE_AUDIO_REL_PATH_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._/\-]*$")


def _validate_audio_file_path(value: str | None) -> str | None:
    """Allow only safe relative POSIX audio asset paths (no traversal, absolute paths, or schemes)."""
    if value is None:
        return None
    if not value or value != value.strip():
        raise ValueError("audio_file must be a non-empty relative path without leading/trailing whitespace.")
    if "\x00" in value or "\\" in value or ":" in value or value.startswith("/") or "//" in value:
        raise ValueError(f"Unsafe audio_file path '{value}'. Use a relative POSIX path inside the lesson package.")
    if any(seg in ("", ".", "..") for seg in value.split("/")):
        raise ValueError(f"audio_file path '{value}' must not contain empty, '.' or '..' path segments.")
    if not _SAFE_AUDIO_REL_PATH_RE.match(value):
        raise ValueError(f"audio_file path '{value}' contains disallowed characters.")
    return value


SCHEMA_VERSION = "1.0"

DiagramType = Literal["chain", "loop", "branching", "structure"]
CoordinateMode = Literal["normalized", "pixel"]
RelationType = Literal[
    "triggers",
    "sends_signal_to",
    "activates",
    "flows_to",
    "pumps_to",
    "causes",
    "transforms_into",
    "contains",
    "inhibits",
    "connects_to",
    "returns_to",
]
StructureReviewStatus = Literal["draft", "needs_review", "approved"]
LanguageReviewStatus = Literal["draft", "in_review", "approved"]
QuizQuestionType = Literal["direct", "two_step", "reverse", "ordering"]
DraftSource = Literal[
    "manual",
    "gemini_extraction",
    "gemini_en_draft",
    "gemini_en_to_ta_translation",
]


class SourceInfo(BaseModel):
    """Textbook source record. Keep unconfirmed fields clearly marked."""

    textbook: str = "NCERT Class 10 Science (English medium)"
    edition: str = "PENDING CONFIRMATION"
    chapter: str = "PENDING CONFIRMATION"
    figure_number: str = "PENDING CONFIRMATION"
    page_number: str = "PENDING CONFIRMATION"
    attribution: str = "NCERT English-medium textbook diagram (confirm edition before release)"


class ImageMetadata(BaseModel):
    """Source diagram image dimensions and coordinate system."""

    filename: str = Field(..., min_length=1)
    width: int | None = Field(default=None, gt=0)
    height: int | None = Field(default=None, gt=0)
    coordinate_mode: CoordinateMode = "normalized"


class DiagramPart(BaseModel):
    """One language-neutral component (node) in a science diagram."""

    id: str = Field(..., min_length=1, max_length=64, pattern=r"^[a-z0-9_]+$")
    x: float | None = Field(default=None, description="Centre X coordinate (or null if unknown).")
    y: float | None = Field(default=None, description="Centre Y coordinate (or null if unknown).")
    bbox: list[float] | None = Field(
        default=None,
        description="Optional [x1, y1, x2, y2] box. Not required for navigation or vibration.",
    )
    role: str = Field(default="component", min_length=1, max_length=40)
    confidence: float | None = Field(default=None, ge=0.0, le=1.0)
    needs_attention: bool = False
    uncertainty_note: str | None = None

    @model_validator(mode="after")
    def validate_bbox_shape(self) -> DiagramPart:
        # AUDIT-01: enforce paired X and Y coordinates and finite values.
        if (self.x is None) != (self.y is None):
            raise ValueError(
                f"Part '{self.id}' must provide both x and y coordinates together, or leave both null."
            )
        if self.x is not None and (not math.isfinite(self.x) or not math.isfinite(self.y)):  # type: ignore[arg-type]
            raise ValueError(f"Part '{self.id}' coordinates must be finite numbers (got x={self.x}, y={self.y}).")
        if self.bbox is not None:
            if len(self.bbox) != 4:
                raise ValueError(f"Part '{self.id}' bbox must have exactly 4 numbers [x1, y1, x2, y2].")
            if not all(math.isfinite(v) for v in self.bbox):
                raise ValueError(f"Part '{self.id}' bbox values must be finite numbers (got {self.bbox}).")
            x1, y1, x2, y2 = self.bbox
            if x2 <= x1 or y2 <= y1:
                raise ValueError(
                    f"Part '{self.id}' bbox must satisfy x1 < x2 and y1 < y2 (got {self.bbox})."
                )
        return self


class DiagramLink(BaseModel):
    """One directed relationship (arrow) between two parts."""

    id: str = Field(..., min_length=1, max_length=64, pattern=r"^[a-z0-9_]+$")
    from_part_id: str = Field(..., min_length=1)
    to_part_id: str = Field(..., min_length=1)
    relation_type: RelationType = "connects_to"
    sequence_hint: int = Field(default=1, ge=1)
    confidence: float | None = Field(default=None, ge=0.0, le=1.0)
    needs_attention: bool = False
    uncertainty_note: str | None = None


class GuidedRoute(BaseModel):
    """Recommended step-by-step path for a first-time learner."""

    part_ids: list[str] = Field(default_factory=list)
    link_ids: list[str] = Field(default_factory=list)
    is_cycle: bool = False


class StructureReview(BaseModel):
    """Human teacher approval record for the diagram structure."""

    status: StructureReviewStatus = "draft"
    reviewer_name: str | None = None
    reviewed_at: str | None = None
    notes: str | None = None
    content_hash: str = ""

    @model_validator(mode="after")
    def check_approval_fields(self) -> StructureReview:
        if self.status == "approved":
            if not (self.reviewer_name and self.reviewer_name.strip()):
                raise ValueError("Approved structure_review requires reviewer_name.")
            if not (self.reviewed_at and self.reviewed_at.strip()):
                raise ValueError("Approved structure_review requires reviewed_at timestamp.")
            if not self.content_hash.strip():
                raise ValueError("Approved structure_review requires content_hash.")
        return self


class DiagramGraph(BaseModel):
    """Language-independent knowledge graph for one science diagram."""

    schema_version: str = SCHEMA_VERSION
    diagram_id: str = Field(..., min_length=1, max_length=64, pattern=r"^[a-z0-9_]+$")
    diagram_type: DiagramType
    source: SourceInfo = Field(default_factory=SourceInfo)
    image: ImageMetadata
    parts: list[DiagramPart] = Field(..., min_length=1)
    links: list[DiagramLink] = Field(default_factory=list)
    guided_route: GuidedRoute = Field(default_factory=GuidedRoute)
    structure_review: StructureReview = Field(default_factory=StructureReview)

    @model_validator(mode="after")
    def validate_graph_integrity(self) -> DiagramGraph:
        # 1. Image dimensions check for pixel mode (AUDIT-01)
        if self.image.coordinate_mode == "pixel" and (
            self.image.width is None or self.image.height is None
        ):
            raise ValueError(
                "Pixel coordinate_mode requires both positive image.width and image.height."
            )

        # 2. Duplicate part IDs & coordinates
        part_ids: set[str] = set()
        for part in self.parts:
            if part.id in part_ids:
                raise ValueError(f"Duplicate part ID '{part.id}'.")
            part_ids.add(part.id)
            self._validate_part_coordinates(part)

        # 3. Duplicate link IDs and unknown part references
        link_map: dict[str, DiagramLink] = {}
        for link in self.links:
            if link.id in link_map:
                raise ValueError(f"Duplicate link ID '{link.id}'.")
            if link.from_part_id not in part_ids:
                raise ValueError(
                    f"Link '{link.id}' references unknown from_part_id '{link.from_part_id}'."
                )
            if link.to_part_id not in part_ids:
                raise ValueError(
                    f"Link '{link.id}' references unknown to_part_id '{link.to_part_id}'."
                )
            link_map[link.id] = link

        # 4. Guided route references, required links, uniqueness, and continuity (AUDIT-01)
        route_parts = self.guided_route.part_ids
        route_links = self.guided_route.link_ids
        for pid in route_parts:
            if pid not in part_ids:
                raise ValueError(f"guided_route references unknown part ID '{pid}'.")
        for lid in route_links:
            if lid not in link_map:
                raise ValueError(f"guided_route references unknown link ID '{lid}'.")

        if not route_parts:
            if route_links:
                raise ValueError("guided_route cannot specify link_ids when part_ids is empty.")
            if self.guided_route.is_cycle:
                raise ValueError("guided_route cannot set is_cycle=True when part_ids is empty.")
        elif len(route_parts) == 1:
            if self.guided_route.is_cycle:
                if len(route_links) != 1:
                    raise ValueError(
                        "Single-part cyclic guided_route requires exactly 1 self-loop link_id."
                    )
                link = link_map[route_links[0]]
                if link.from_part_id != route_parts[0] or link.to_part_id != route_parts[0]:
                    raise ValueError(
                        f"Single-part cyclic guided_route link '{link.id}' must loop on '{route_parts[0]}'."
                    )
            elif route_links:
                raise ValueError(
                    "Single-part non-cyclic guided_route cannot include link_ids."
                )
        else:
            if len(route_parts) != len(set(route_parts)):
                raise ValueError(
                    "guided_route part_ids must not repeat parts; represent cycles with unique parts and is_cycle=True."
                )
            expected_links = len(route_parts) if self.guided_route.is_cycle else len(route_parts) - 1
            if len(route_links) != expected_links:
                raise ValueError(
                    f"guided_route has {len(route_links)} link_ids, expected {expected_links} "
                    f"for {len(route_parts)} part_ids (is_cycle={self.guided_route.is_cycle})."
                )
            for idx, lid in enumerate(route_links):
                link = link_map[lid]
                src = route_parts[idx]
                dst = route_parts[(idx + 1) % len(route_parts)]
                if link.from_part_id != src or link.to_part_id != dst:
                    raise ValueError(
                        f"guided_route link '{lid}' connects '{link.from_part_id}' -> "
                        f"'{link.to_part_id}', expected '{src}' -> '{dst}'."
                    )

        return self

    def _validate_part_coordinates(self, part: DiagramPart) -> None:
        mode = self.image.coordinate_mode
        if mode == "normalized":
            for axis, value in (("x", part.x), ("y", part.y)):
                if value is not None and not (0.0 <= value <= 1.0):
                    raise ValueError(
                        f"Part '{part.id}' normalized {axis}={value} must be within [0.0, 1.0]."
                    )
            if part.bbox is not None:
                for val in part.bbox:
                    if not (0.0 <= val <= 1.0):
                        raise ValueError(
                            f"Part '{part.id}' normalized bbox {part.bbox} must stay within [0.0, 1.0]."
                        )
        else:
            max_x = float(self.image.width) if self.image.width is not None else None
            max_y = float(self.image.height) if self.image.height is not None else None
            if part.x is not None and (part.x < 0 or (max_x is not None and part.x > max_x)):
                raise ValueError(
                    f"Part '{part.id}' pixel x={part.x} is outside image width {self.image.width}."
                )
            if part.y is not None and (part.y < 0 or (max_y is not None and part.y > max_y)):
                raise ValueError(
                    f"Part '{part.id}' pixel y={part.y} is outside image height {self.image.height}."
                )
            if part.bbox is not None:
                x1, y1, x2, y2 = part.bbox
                if x1 < 0 or y1 < 0:
                    raise ValueError(f"Part '{part.id}' pixel bbox cannot be negative: {part.bbox}.")
                if max_x is not None and x2 > max_x:
                    raise ValueError(
                        f"Part '{part.id}' pixel bbox x2={x2} exceeds image width {self.image.width}."
                    )
                if max_y is not None and y2 > max_y:
                    raise ValueError(
                        f"Part '{part.id}' pixel bbox y2={y2} exceeds image height {self.image.height}."
                    )


class OverviewText(BaseModel):
    """Lesson title and big-picture overview for one language."""

    title: str = Field(..., min_length=1)
    summary: str = Field(..., min_length=1)
    part_count_text: str = Field(..., min_length=1)
    audio_file: str | None = None

    @field_validator("audio_file")
    @classmethod
    def check_audio_path(cls, value: str | None) -> str | None:
        return _validate_audio_file_path(value)


class LocalizedPart(BaseModel):
    """Text and audio reference for one diagram part in a single language."""

    label: str = Field(..., min_length=1)
    english_term: str = Field(..., min_length=1)
    explanation: str = Field(..., min_length=1)
    audio_file: str | None = None

    @field_validator("audio_file")
    @classmethod
    def check_audio_path(cls, value: str | None) -> str | None:
        return _validate_audio_file_path(value)


class LocalizedLink(BaseModel):
    """Text and audio reference for one directed link in a single language."""

    label: str = Field(..., min_length=1)
    explanation: str = Field(..., min_length=1)
    audio_file: str | None = None

    @field_validator("audio_file")
    @classmethod
    def check_audio_path(cls, value: str | None) -> str | None:
        return _validate_audio_file_path(value)


class QuizOption(BaseModel):
    """One answer choice for multiple-choice quiz questions."""

    id: str = Field(..., min_length=1, max_length=16)
    text: str = Field(..., min_length=1)


class QuizItem(BaseModel):
    """One quiz question supporting direct, two_step, reverse, and ordering."""

    id: str = Field(..., min_length=1, max_length=64, pattern=r"^[a-z0-9_]+$")
    question_type: QuizQuestionType
    prompt: str = Field(..., min_length=1)
    options: list[QuizOption] = Field(default_factory=list)
    correct_option_id: str | None = None
    expected_order: list[str] = Field(default_factory=list)
    feedback_correct: str = Field(..., min_length=1)
    feedback_wrong: str = Field(..., min_length=1)
    revisit_link_id: str | None = None
    revisit_part_id: str | None = None
    audio_file: str | None = None

    @field_validator("audio_file")
    @classmethod
    def check_audio_path(cls, value: str | None) -> str | None:
        return _validate_audio_file_path(value)

    @model_validator(mode="after")
    def validate_question_shape(self) -> QuizItem:
        if self.question_type == "ordering":
            if len(self.expected_order) < 2:
                raise ValueError(
                    f"Ordering quiz item '{self.id}' requires at least 2 part IDs in expected_order."
                )
            if len(self.expected_order) != len(set(self.expected_order)):
                raise ValueError(
                    f"Ordering quiz item '{self.id}' expected_order must not contain duplicate part IDs."
                )
            if self.options:
                raise ValueError(
                    f"Ordering quiz item '{self.id}' must not populate unused options field."
                )
            if self.correct_option_id is not None:
                raise ValueError(
                    f"Ordering quiz item '{self.id}' must leave unused correct_option_id as null."
                )
        else:
            if self.expected_order:
                raise ValueError(
                    f"Quiz item '{self.id}' ({self.question_type}) must not populate unused expected_order field."
                )
            opt_ids = [o.id for o in self.options]
            if len(opt_ids) < 2:
                raise ValueError(
                    f"Quiz item '{self.id}' ({self.question_type}) requires at least 2 options."
                )
            if len(opt_ids) != len(set(opt_ids)):
                raise ValueError(f"Quiz item '{self.id}' contains duplicate option IDs.")
            if not self.correct_option_id or self.correct_option_id not in opt_ids:
                raise ValueError(
                    f"Quiz item '{self.id}' correct_option_id '{self.correct_option_id}' is not in options."
                )

        if not self.revisit_link_id and not self.revisit_part_id:
            raise ValueError(
                f"Quiz item '{self.id}' must specify revisit_link_id or revisit_part_id for revision."
            )
        return self


class Provenance(BaseModel):
    """Records how the language pack draft was created."""

    drafted_by: DraftSource = "manual"
    model_name: str | None = None
    source_language: str | None = None
    created_at: str | None = None


class LanguageReview(BaseModel):
    """Human wording & terminology review status for one language pack."""

    status: LanguageReviewStatus = "draft"
    is_dev_draft_only: bool = True
    approved_by: str | None = None
    approved_at: str | None = None
    terminology_reference: str | None = None
    notes: str | None = None
    content_hash: str = ""

    @model_validator(mode="after")
    def enforce_non_auto_approval(self) -> LanguageReview:
        if self.status == "approved":
            if self.is_dev_draft_only:
                raise ValueError("Approved language pack cannot have is_dev_draft_only=True.")
            if not (self.approved_by and self.approved_by.strip()):
                raise ValueError("Approved language pack requires approved_by.")
            if not (self.approved_at and self.approved_at.strip()):
                raise ValueError("Approved language pack requires approved_at timestamp.")
            if not self.content_hash.strip():
                raise ValueError("Approved language pack requires content_hash.")
        elif not self.is_dev_draft_only:
            raise ValueError(
                "Unapproved language packs must keep is_dev_draft_only=True so student mode ignores them."
            )
        return self


class LanguagePack(BaseModel):
    """One language pack (e.g. Tamil or English) paired with a DiagramGraph."""

    schema_version: str = SCHEMA_VERSION
    diagram_id: str = Field(..., min_length=1, max_length=64, pattern=r"^[a-z0-9_]+$")
    language: str = Field(..., min_length=2, max_length=12, pattern=r"^[a-z]{2}(-[A-Z]{2})?$")
    linked_graph_hash: str = ""
    overview: OverviewText
    parts: dict[str, LocalizedPart] = Field(default_factory=dict)
    links: dict[str, LocalizedLink] = Field(default_factory=dict)
    quiz: list[QuizItem] = Field(default_factory=list)
    provenance: Provenance = Field(default_factory=Provenance)
    review: LanguageReview = Field(default_factory=LanguageReview)

    @model_validator(mode="after")
    def check_duplicate_quiz_ids(self) -> LanguagePack:
        seen: set[str] = set()
        for item in self.quiz:
            if item.id in seen:
                raise ValueError(f"Duplicate quiz item ID '{item.id}'.")
            seen.add(item.id)
        return self


class ValidationIssue(BaseModel):
    """One error, warning, or informational check result."""

    severity: Literal["error", "warning", "info"]
    code: str
    target_id: str | None = None
    message: str


class ValidationReport(BaseModel):
    """Result returned by structural and language-pack validators."""

    valid: bool
    error_count: int
    warning_count: int
    info_count: int = 0
    has_cycle: bool = False
    issues: list[ValidationIssue] = Field(default_factory=list)
