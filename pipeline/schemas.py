"""Backwards-compatible v1.0 / v1.1 Pydantic schemas for Diagram Walkthrough.

Separates each lesson into:
1. DiagramGraph  — language-neutral structure for either:
                   - content_kind="science_diagram" (parts, directed links, coordinates, guided route)
                   - content_kind="math_graph"      (math_spec with axes, calibration, points, segments)
2. LanguagePack  — one pack per language (labels, text, optional spatial description, audio paths, quiz, review status)
"""

from __future__ import annotations

import math
import re
from pathlib import PurePosixPath
from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator


_SAFE_AUDIO_REL_PATH_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._/\-]*$")
_ALLOWED_AUDIO_EXTENSIONS = frozenset({".mp3", ".wav", ".m4a", ".ogg", ".opus", ".webm", ".aac"})


def _validate_audio_file_path(value: str | None) -> str | None:
    """Allow only safe relative POSIX audio asset paths (no traversal, absolute paths, schemes, or non-audio files)."""
    if value is None:
        return None
    if not value or value != value.strip():
        raise ValueError("audio_file must be a non-empty relative path without leading/trailing whitespace.")
    if "\x00" in value or "\\" in value or ":" in value or value.startswith("/") or "//" in value:
        raise ValueError(f"Unsafe audio_file path '{value}'. Use a relative POSIX path inside the lesson package.")
    segments = value.split("/")
    if any(seg in ("", ".", "..") or seg.startswith(".") or ".." in seg for seg in segments):
        raise ValueError(
            f"audio_file path '{value}' must not contain empty, hidden, '.' or '..' segments."
        )
    if not _SAFE_AUDIO_REL_PATH_RE.match(value):
        raise ValueError(f"audio_file path '{value}' contains disallowed characters.")
    ext = PurePosixPath(value).suffix.lower()
    if ext not in _ALLOWED_AUDIO_EXTENSIONS:
        raise ValueError(
            f"audio_file '{value}' must use a supported audio extension ({sorted(_ALLOWED_AUDIO_EXTENSIONS)})."
        )
    return value


def _validate_image_point_bounds(
    label: str,
    x: float | None,
    y: float | None,
    mode: CoordinateMode,
    width: int | None,
    height: int | None,
) -> None:
    if mode == "normalized":
        for axis, value in (("x", x), ("y", y)):
            if value is not None and not (0.0 <= value <= 1.0):
                raise ValueError(f"{label} normalized {axis}={value} must be within [0.0, 1.0].")
    else:
        max_x = float(width) if width is not None else None
        max_y = float(height) if height is not None else None
        if x is not None and (x < 0 or (max_x is not None and x > max_x)):
            raise ValueError(f"{label} pixel x={x} is outside image width {width}.")
        if y is not None and (y < 0 or (max_y is not None and y > max_y)):
            raise ValueError(f"{label} pixel y={y} is outside image height {height}.")


def _validate_bbox_bounds(
    label: str,
    bbox: list[float] | None,
    mode: CoordinateMode,
    width: int | None,
    height: int | None,
) -> None:
    if bbox is None:
        return
    if mode == "normalized":
        for val in bbox:
            if not (0.0 <= val <= 1.0):
                raise ValueError(f"{label} normalized bbox {bbox} must stay within [0.0, 1.0].")
    else:
        x1, y1, x2, y2 = bbox
        max_x = float(width) if width is not None else None
        max_y = float(height) if height is not None else None
        if x1 < 0 or y1 < 0:
            raise ValueError(f"{label} pixel bbox cannot be negative: {bbox}.")
        if max_x is not None and x2 > max_x:
            raise ValueError(f"{label} pixel bbox x2={x2} exceeds image width {width}.")
        if max_y is not None and y2 > max_y:
            raise ValueError(f"{label} pixel bbox y2={y2} exceeds image height {height}.")


SCHEMA_VERSION = "1.1"
SUPPORTED_SCHEMA_VERSIONS = ("1.0", "1.1")

ContentKind = Literal["science_diagram", "math_graph"]
DiagramType = Literal["chain", "loop", "branching", "structure", "linear_cartesian"]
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

GraphMathType = Literal["linear_cartesian"]
AxisDirection = Literal["left_to_right", "right_to_left", "bottom_to_top", "top_to_bottom"]
ScaleType = Literal["linear"]
SegmentTrend = Literal["increasing", "decreasing", "constant"]
MATH_AXIS_IDS = frozenset({"x_axis", "y_axis"})


class SourceInfo(BaseModel):
    """Textbook source record. Keep unconfirmed fields clearly marked."""

    textbook: str = "NCERT Class 10 Science (English medium)"
    edition: str = "PENDING CONFIRMATION"
    chapter: str = "PENDING CONFIRMATION"
    figure_number: str = "PENDING CONFIRMATION"
    page_number: str = "PENDING CONFIRMATION"
    attribution: str = "NCERT English-medium textbook diagram (confirm edition before release)"


class ImageMetadata(BaseModel):
    """Source diagram image dimensions, top-left origin coordinate system, and integrity hash."""

    filename: str = Field(..., min_length=1)
    width: int | None = Field(default=None, gt=0)
    height: int | None = Field(default=None, gt=0)
    coordinate_mode: CoordinateMode = "normalized"
    sha256: str | None = Field(
        default=None,
        pattern=r"^[0-9a-f]{64}$",
        description="Optional lowercase hex SHA-256 checksum of the local cropped source image.",
    )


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
    spatial_description: str | None = Field(
        default=None,
        description="Optional human-verified diagram-relative spatial note (not scientific relationship).",
    )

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


class AxisSpec(BaseModel):
    """Definition of one linear Cartesian axis."""

    label_key: str = Field(..., min_length=1, max_length=64, pattern=r"^[a-z0-9_]+$")
    min: float
    max: float
    unit: str | None = None
    direction: AxisDirection
    origin_visible: bool = True
    tick_values: list[float] = Field(..., min_length=2)
    scale_type: ScaleType = "linear"
    tick_spacing: float | None = Field(default=None, gt=0)
    uncertainty_note: str | None = None

    @model_validator(mode="after")
    def validate_axis_values(self) -> AxisSpec:
        if not math.isfinite(self.min) or not math.isfinite(self.max):
            raise ValueError(f"Axis '{self.label_key}' min/max must be finite numbers.")
        if self.max <= self.min:
            raise ValueError(
                f"Axis '{self.label_key}' max ({self.max}) must be greater than min ({self.min})."
            )
        if self.tick_spacing is not None and not math.isfinite(self.tick_spacing):
            raise ValueError(f"Axis '{self.label_key}' tick_spacing must be finite.")
        if any(not math.isfinite(v) for v in self.tick_values):
            raise ValueError(f"Axis '{self.label_key}' tick_values must all be finite numbers.")
        if len(set(self.tick_values)) != len(self.tick_values):
            raise ValueError(f"Axis '{self.label_key}' tick_values must not contain duplicates.")
        if any(b <= a for a, b in zip(self.tick_values, self.tick_values[1:])):
            raise ValueError(
                f"Axis '{self.label_key}' tick_values must be strictly increasing (got {self.tick_values})."
            )
        for v in self.tick_values:
            if v < self.min or v > self.max:
                raise ValueError(
                    f"Axis '{self.label_key}' tick value {v} is outside [{self.min}, {self.max}]."
                )
        if self.origin_visible and not (self.min <= 0.0 <= self.max):
            raise ValueError(
                f"Axis '{self.label_key}' cannot set origin_visible=True when 0 is outside [{self.min}, {self.max}]."
            )
        return self


class MathAxes(BaseModel):
    """X and Y axis specifications for a 2D linear Cartesian graph."""

    x: AxisSpec
    y: AxisSpec

    @model_validator(mode="after")
    def check_axis_directions(self) -> MathAxes:
        # AUDIT-09: enforce canonical, distinct axis label_keys matching MATH_AXIS_IDS.
        if self.x.label_key != "x_axis":
            raise ValueError(
                f"X axis label_key must be 'x_axis' to match language packs (got '{self.x.label_key}')."
            )
        if self.y.label_key != "y_axis":
            raise ValueError(
                f"Y axis label_key must be 'y_axis' to match language packs (got '{self.y.label_key}')."
            )
        if self.x.direction not in ("left_to_right", "right_to_left"):
            raise ValueError(
                f"X axis direction must be 'left_to_right' or 'right_to_left' (got '{self.x.direction}')."
            )
        if self.y.direction not in ("bottom_to_top", "top_to_bottom"):
            raise ValueError(
                f"Y axis direction must be 'bottom_to_top' or 'top_to_bottom' (got '{self.y.direction}')."
            )
        return self


class CalibrationAnchor(BaseModel):
    """One verified anchor mapping image coordinates to a numerical axis value."""

    image_x: float
    image_y: float
    math_value: float

    @model_validator(mode="after")
    def check_finite_anchor(self) -> CalibrationAnchor:
        if not (
            math.isfinite(self.image_x)
            and math.isfinite(self.image_y)
            and math.isfinite(self.math_value)
        ):
            raise ValueError("CalibrationAnchor coordinates and math_value must be finite numbers.")
        return self


class AxisCalibration(BaseModel):
    """Two-anchor linear calibration for one axis. tolerance is in math axis units."""

    anchor_1: CalibrationAnchor
    anchor_2: CalibrationAnchor
    tolerance: float = Field(..., ge=0.0)

    @model_validator(mode="after")
    def check_distinct_math_values(self) -> AxisCalibration:
        if not math.isfinite(self.tolerance):
            raise ValueError("AxisCalibration tolerance must be finite.")
        if self.anchor_1.math_value == self.anchor_2.math_value:
            raise ValueError("Calibration anchors must have distinct math_value entries.")
        return self


class MathCalibration(BaseModel):
    """Linear calibration records for both X and Y axes."""

    x: AxisCalibration
    y: AxisCalibration


class MathPoint(BaseModel):
    """One plotted point keeping image coordinates strictly separate from math coordinates."""

    id: str = Field(..., min_length=1, max_length=64, pattern=r"^[a-z0-9_]+$")
    image_x: float | None = Field(default=None, description="Optional image X coordinate (top-left origin).")
    image_y: float | None = Field(default=None, description="Optional image Y coordinate (top-left origin).")
    bbox: list[float] | None = Field(
        default=None,
        description="Optional [x1, y1, x2, y2] highlight box around the plotted point.",
    )
    math_x: float = Field(..., description="Verified mathematical X value (negative values allowed).")
    math_y: float = Field(..., description="Verified mathematical Y value (negative values allowed).")
    confidence: float | None = Field(default=None, ge=0.0, le=1.0)
    needs_attention: bool = False
    uncertainty_note: str | None = None

    @model_validator(mode="after")
    def validate_point_coords(self) -> MathPoint:
        if not (math.isfinite(self.math_x) and math.isfinite(self.math_y)):
            raise ValueError(
                f"MathPoint '{self.id}' math_x/math_y must be finite (got {self.math_x}, {self.math_y})."
            )
        if (self.image_x is None) != (self.image_y is None):
            raise ValueError(
                f"MathPoint '{self.id}' must provide both image_x and image_y together, or leave both null."
            )
        if self.image_x is not None and not (math.isfinite(self.image_x) and math.isfinite(self.image_y)):  # type: ignore[arg-type]
            raise ValueError(
                f"MathPoint '{self.id}' image coordinates must be finite (got {self.image_x}, {self.image_y})."
            )
        if self.bbox is not None:
            if len(self.bbox) != 4:
                raise ValueError(f"MathPoint '{self.id}' bbox must have 4 numbers [x1, y1, x2, y2].")
            if not all(math.isfinite(v) for v in self.bbox):
                raise ValueError(f"MathPoint '{self.id}' bbox values must be finite (got {self.bbox}).")
            x1, y1, x2, y2 = self.bbox
            if x2 <= x1 or y2 <= y1:
                raise ValueError(
                    f"MathPoint '{self.id}' bbox must satisfy x1 < x2 and y1 < y2 (got {self.bbox})."
                )
        return self


class MathSegment(BaseModel):
    """One line segment joining two verified plotted points."""

    id: str = Field(..., min_length=1, max_length=64, pattern=r"^[a-z0-9_]+$")
    from_point_id: str = Field(..., min_length=1)
    to_point_id: str = Field(..., min_length=1)
    trend: SegmentTrend
    intercept_note: str | None = None
    confidence: float | None = Field(default=None, ge=0.0, le=1.0)
    needs_attention: bool = False
    uncertainty_note: str | None = None


class VariableRelationship(BaseModel):
    """Structured key describing how Y relates to X (teacher review required)."""

    description_key: str = Field(..., min_length=1, max_length=120)
    needs_human_review: bool = True


class MathSpec(BaseModel):
    """Structured representation for a calibrated linear Cartesian mathematical graph."""

    graph_type: GraphMathType = "linear_cartesian"
    graph_title: str = Field(..., min_length=1)
    axes: MathAxes
    calibration: MathCalibration
    points: list[MathPoint] = Field(..., min_length=1)
    segments: list[MathSegment] = Field(default_factory=list)
    variable_relationship: VariableRelationship

    @model_validator(mode="after")
    def validate_math_spec_integrity(self) -> MathSpec:
        # 1. Calibration distance and direction consistency (top-left image origin)
        x_a1, x_a2 = self.calibration.x.anchor_1, self.calibration.x.anchor_2
        x_img_delta = x_a2.image_x - x_a1.image_x
        x_val_delta = x_a2.math_value - x_a1.math_value
        if x_img_delta == 0.0:
            raise ValueError("X-axis calibration anchors must have non-zero image_x separation.")
        if self.axes.x.direction == "left_to_right" and (x_img_delta * x_val_delta) <= 0:
            raise ValueError(
                "X-axis calibration contradicts 'left_to_right' direction (larger math_value needs larger image_x)."
            )
        if self.axes.x.direction == "right_to_left" and (x_img_delta * x_val_delta) >= 0:
            raise ValueError(
                "X-axis calibration contradicts 'right_to_left' direction."
            )

        y_a1, y_a2 = self.calibration.y.anchor_1, self.calibration.y.anchor_2
        y_img_delta = y_a2.image_y - y_a1.image_y
        y_val_delta = y_a2.math_value - y_a1.math_value
        if y_img_delta == 0.0:
            raise ValueError("Y-axis calibration anchors must have non-zero image_y separation.")
        # Top-left origin: +image_y goes downward, so bottom_to_top means larger math_value has smaller image_y.
        if self.axes.y.direction == "bottom_to_top" and (y_img_delta * y_val_delta) >= 0:
            raise ValueError(
                "Y-axis calibration contradicts 'bottom_to_top' direction (larger math_value needs smaller image_y)."
            )
        if self.axes.y.direction == "top_to_bottom" and (y_img_delta * y_val_delta) <= 0:
            raise ValueError(
                "Y-axis calibration contradicts 'top_to_bottom' direction."
            )

        # 2. Unique point IDs, reserved axis ID check (AUDIT-09), unique (math_x, math_y), and range checks
        point_ids: set[str] = set()
        seen_coords: set[tuple[float, float]] = set()
        for pt in self.points:
            if pt.id in MATH_AXIS_IDS:
                raise ValueError(
                    f"MathPoint ID '{pt.id}' conflicts with reserved axis ID {sorted(MATH_AXIS_IDS)}."
                )
            if pt.id in point_ids:
                raise ValueError(f"Duplicate math point ID '{pt.id}'.")
            point_ids.add(pt.id)
            if not (self.axes.x.min <= pt.math_x <= self.axes.x.max):
                raise ValueError(
                    f"MathPoint '{pt.id}' math_x={pt.math_x} is outside X axis range "
                    f"[{self.axes.x.min}, {self.axes.x.max}]."
                )
            if not (self.axes.y.min <= pt.math_y <= self.axes.y.max):
                raise ValueError(
                    f"MathPoint '{pt.id}' math_y={pt.math_y} is outside Y axis range "
                    f"[{self.axes.y.min}, {self.axes.y.max}]."
                )
            coord_key = (0.0 if pt.math_x == 0.0 else pt.math_x, 0.0 if pt.math_y == 0.0 else pt.math_y)
            if coord_key in seen_coords:
                raise ValueError(
                    f"Duplicate mathematical point coordinates ({pt.math_x}, {pt.math_y}) at '{pt.id}'."
                )
            seen_coords.add(coord_key)

        # 3. Unique segment IDs and valid point references
        seg_ids: set[str] = set()
        for seg in self.segments:
            if seg.id in seg_ids:
                raise ValueError(f"Duplicate math segment ID '{seg.id}'.")
            seg_ids.add(seg.id)
            if seg.from_point_id not in point_ids:
                raise ValueError(
                    f"MathSegment '{seg.id}' references unknown from_point_id '{seg.from_point_id}'."
                )
            if seg.to_point_id not in point_ids:
                raise ValueError(
                    f"MathSegment '{seg.id}' references unknown to_point_id '{seg.to_point_id}'."
                )

        return self


class GuidedRoute(BaseModel):
    """Recommended step-by-step path for a first-time learner."""

    part_ids: list[str] = Field(default_factory=list)
    link_ids: list[str] = Field(default_factory=list)
    is_cycle: bool = False


class StructureReview(BaseModel):
    """Human teacher approval record for the diagram structure or math calibration."""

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
    """Language-independent knowledge representation for a science diagram or math graph."""

    schema_version: str = SCHEMA_VERSION
    content_kind: ContentKind = "science_diagram"
    diagram_id: str = Field(..., min_length=1, max_length=64, pattern=r"^[a-z0-9_]+$")
    diagram_type: DiagramType
    source: SourceInfo = Field(default_factory=SourceInfo)
    image: ImageMetadata
    parts: list[DiagramPart] = Field(default_factory=list)
    links: list[DiagramLink] = Field(default_factory=list)
    math_spec: MathSpec | None = None
    guided_route: GuidedRoute = Field(default_factory=GuidedRoute)
    structure_review: StructureReview = Field(default_factory=StructureReview)

    @model_validator(mode="after")
    def validate_graph_integrity(self) -> DiagramGraph:
        if self.schema_version not in SUPPORTED_SCHEMA_VERSIONS:
            raise ValueError(
                f"Unsupported schema_version '{self.schema_version}'. Expected one of {SUPPORTED_SCHEMA_VERSIONS}."
            )
        if self.content_kind == "math_graph" and self.schema_version != "1.1":
            raise ValueError("content_kind='math_graph' requires schema_version='1.1'.")

        # Image dimensions check for pixel mode (AUDIT-01)
        if self.image.coordinate_mode == "pixel" and (
            self.image.width is None or self.image.height is None
        ):
            raise ValueError(
                "Pixel coordinate_mode requires both positive image.width and image.height."
            )

        if self.content_kind == "math_graph":
            return self._validate_math_graph()
        return self._validate_science_diagram()

    def _validate_science_diagram(self) -> DiagramGraph:
        if self.math_spec is not None:
            raise ValueError("science_diagram must not define math_spec.")
        if self.diagram_type == "linear_cartesian":
            raise ValueError("diagram_type 'linear_cartesian' requires content_kind='math_graph'.")
        if not self.parts:
            raise ValueError("science_diagram must contain at least one part.")

        part_ids: set[str] = set()
        for part in self.parts:
            if part.id in part_ids:
                raise ValueError(f"Duplicate part ID '{part.id}'.")
            part_ids.add(part.id)
            _validate_image_point_bounds(
                f"Part '{part.id}'",
                part.x,
                part.y,
                self.image.coordinate_mode,
                self.image.width,
                self.image.height,
            )
            _validate_bbox_bounds(
                f"Part '{part.id}'",
                part.bbox,
                self.image.coordinate_mode,
                self.image.width,
                self.image.height,
            )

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

        # Guided route references, required links, uniqueness, and continuity (AUDIT-01)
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
                raise ValueError("Single-part non-cyclic guided_route cannot include link_ids.")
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

    def _validate_math_graph(self) -> DiagramGraph:
        if self.math_spec is None:
            raise ValueError("content_kind='math_graph' requires math_spec.")
        # AUDIT-06: prevent mathematical graph from using incompatible science diagram types (e.g. 'loop').
        if self.diagram_type != "linear_cartesian":
            raise ValueError(
                f"content_kind='math_graph' requires diagram_type='linear_cartesian' (got '{self.diagram_type}')."
            )
        if self.parts or self.links:
            raise ValueError("content_kind='math_graph' must store structure in math_spec (leave parts/links empty).")

        mode = self.image.coordinate_mode
        w, h = self.image.width, self.image.height
        for axis_name in ("x", "y"):
            cal = getattr(self.math_spec.calibration, axis_name)
            for anc_name in ("anchor_1", "anchor_2"):
                anc = getattr(cal, anc_name)
                _validate_image_point_bounds(
                    f"Calibration {axis_name}.{anc_name}",
                    anc.image_x,
                    anc.image_y,
                    mode,
                    w,
                    h,
                )

        point_ids: set[str] = set()
        for pt in self.math_spec.points:
            point_ids.add(pt.id)
            _validate_image_point_bounds(f"MathPoint '{pt.id}'", pt.image_x, pt.image_y, mode, w, h)
            _validate_bbox_bounds(f"MathPoint '{pt.id}'", pt.bbox, mode, w, h)

        seg_map = {s.id: s for s in self.math_spec.segments}
        valid_route_items = point_ids | MATH_AXIS_IDS
        route_items = self.guided_route.part_ids
        route_segs = self.guided_route.link_ids

        if len(route_items) != len(set(route_items)):
            raise ValueError("math_graph guided_route part_ids must not contain duplicates.")
        if len(route_segs) != len(set(route_segs)):
            raise ValueError("math_graph guided_route link_ids must not contain duplicates.")
        for item in route_items:
            if item not in valid_route_items:
                raise ValueError(
                    f"math_graph guided_route references unknown item '{item}' (expected point ID, 'x_axis', or 'y_axis')."
                )
        for sid in route_segs:
            if sid not in seg_map:
                raise ValueError(f"math_graph guided_route references unknown segment ID '{sid}'.")

        # AUDIT-08: reject incomplete, cyclic, or disconnected mathematical guided routes.
        if not route_items:
            if route_segs:
                raise ValueError("guided_route cannot specify link_ids when part_ids is empty.")
            if self.guided_route.is_cycle:
                raise ValueError("guided_route cannot set is_cycle=True when part_ids is empty.")
        else:
            if self.guided_route.is_cycle:
                raise ValueError("linear_cartesian math_graph guided_route cannot set is_cycle=True.")

            point_indices = [idx for idx, item in enumerate(route_items) if item in point_ids]
            point_only = [route_items[idx] for idx in point_indices]

            if set(point_only) != point_ids:
                missing_pts = sorted(point_ids - set(point_only))
                raise ValueError(
                    f"math_graph guided_route is incomplete; missing point(s): {missing_pts}."
                )
            if point_indices and point_indices != list(
                range(point_indices[0], point_indices[0] + len(point_indices))
            ):
                raise ValueError(
                    "math_graph guided_route must keep plotted points contiguous (axes cannot split points)."
                )

            if len(point_only) == 1:
                if route_segs:
                    raise ValueError(
                        "Single-point non-cyclic math_graph guided_route cannot include segment link_ids."
                    )
            else:
                expected_segs = len(point_only) - 1
                if len(route_segs) != expected_segs:
                    raise ValueError(
                        f"math_graph guided_route is incomplete or disconnected: has {len(route_segs)} "
                        f"segment link_ids, expected {expected_segs} for {len(point_only)} routed points."
                    )
                for idx, sid in enumerate(route_segs):
                    seg = seg_map[sid]
                    src = point_only[idx]
                    dst = point_only[idx + 1]
                    if seg.from_point_id != src or seg.to_point_id != dst:
                        raise ValueError(
                            f"math_graph guided_route segment '{sid}' connects '{seg.from_point_id}' -> "
                            f"'{seg.to_point_id}', expected '{src}' -> '{dst}'."
                        )
        return self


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
    """Text and audio reference for one diagram part, axis, or plotted point in one language."""

    label: str = Field(..., min_length=1)
    english_term: str = Field(..., min_length=1)
    explanation: str = Field(..., min_length=1)
    audio_file: str | None = None
    spatial_description: str | None = Field(
        default=None,
        description="Optional human-verified on-demand spatial description for 'Where am I?'.",
    )

    @field_validator("audio_file")
    @classmethod
    def check_audio_path(cls, value: str | None) -> str | None:
        return _validate_audio_file_path(value)


class LocalizedLink(BaseModel):
    """Text and audio reference for one directed link or math segment in one language."""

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
        if self.schema_version not in SUPPORTED_SCHEMA_VERSIONS:
            raise ValueError(
                f"Unsupported schema_version '{self.schema_version}'. Expected one of {SUPPORTED_SCHEMA_VERSIONS}."
            )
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
