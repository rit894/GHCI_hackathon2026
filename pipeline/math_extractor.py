"""Linear Cartesian math graph extraction using Pillow CV + deterministic calibration.

Never trusts a VLM alone for exact numerical coordinates:
1. Optional Gemini VLM reads printed labels, units, title, and tick values only.
2. Pure-Pillow CV locates dark axis lines, grid boundaries, and high-contrast plotted line pixels.
3. Deterministic two-anchor linear calibration maps image positions to verified-candidate math values.
4. Unreadable scales or weak signals are flagged needs_attention=True (never fabricated).
5. All outputs stay strictly status='draft' with variable_relationship.needs_human_review=True.
Supported graph constraints (AUDIT-15):
- Clean straight-on linear Cartesian graph-paper plots with dark vertical Y-axis and dark
  horizontal X-axis lines and a distinct colored (blue-dominant) plotted line.
- Grayscale, heavily blurred/cropped, hand-drawn, perspective-skewed, or curved graphs
  are flagged uncertain (`detected=False` or `needs_attention=True`) — never fabricated.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from PIL import Image
from pydantic import BaseModel, Field, ValidationError

from .extractor import (
    ExtractionError,
    VLMCaller,
    _parse_json_draft,
    classify_api_exception,
    make_gemini_vlm_caller,
)
from .hashing import compute_graph_hash
from .image_prep import PreparedImage, prepare_image
from .prompts import MATH_METADATA_SYSTEM_PROMPT, build_math_metadata_prompt
from .schemas import (
    SCHEMA_VERSION,
    AxisCalibration,
    AxisSpec,
    CalibrationAnchor,
    DiagramGraph,
    GuidedRoute,
    ImageMetadata,
    MathAxes,
    MathCalibration,
    MathPoint,
    MathSegment,
    MathSpec,
    SegmentTrend,
    SourceInfo,
    StructureReview,
    ValidationReport,
    VariableRelationship,
)
from .validator import validate_graph


class MathMetadataDraft(BaseModel):
    """Lean Gemini structured-output schema for printed axis metadata ONLY."""

    graph_title: str = Field(min_length=1)
    x_unit: str | None = None
    y_unit: str | None = None
    x_tick_values: list[float] = Field(..., min_length=2)
    y_tick_values: list[float] = Field(..., min_length=2)
    x_max_visible: float | None = None
    y_max_visible: float | None = None
    origin_visible: bool = True
    confidence: float = Field(default=0.8, ge=0.0, le=1.0)
    x_uncertainty_note: str | None = None
    y_uncertainty_note: str | None = None


@dataclass(frozen=True)
class GridDetection:
    """Detected pixel & normalized axis geometry from a Cartesian graph image."""

    detected: bool
    width: int
    height: int
    y_axis_x: int | None = None
    x_axis_y: int | None = None
    grid_right_x: int | None = None
    grid_top_y: int | None = None
    confidence: float = 0.0
    uncertainty_note: str | None = None


@dataclass(frozen=True)
class SampledPoint:
    """One deterministically detected plotted-line point candidate."""

    tick_x: float
    image_x: float
    image_y: float | None
    math_y: float | None
    contrast_score: float
    confident: bool


def calibrate_linear(
    image_pos: float,
    a1_img: float,
    a1_val: float,
    a2_img: float,
    a2_val: float,
) -> float:
    """Map an image position linearly onto a numerical axis value."""
    span = a2_img - a1_img
    if span == 0.0 or not math.isfinite(span):
        raise ValueError("Calibration anchor image distance must be finite and non-zero.")
    return a1_val + ((image_pos - a1_img) / span) * (a2_val - a1_val)


def detect_cartesian_grid(image_path: Path) -> GridDetection:
    """Locate dark vertical Y-axis, dark horizontal X-axis, and grid extent using Pillow.

    Works on clean straight-on textbook graph scans with no OpenCV/NumPy dependency.
    Returns detected=False (never guessed coordinates) on blank or unreadable images.
    """
    with Image.open(image_path) as im:
        rgb = im.convert("RGB")
        gray = im.convert("L")
        w, h = rgb.size
        gpx = gray.load()
        rpx = rgb.load()

    if w < 40 or h < 40:
        return GridDetection(
            detected=False,
            width=w,
            height=h,
            uncertainty_note="Image too small to detect Cartesian axes reliably.",
        )

    # Search for darkest long vertical column (Y-axis) in left half
    y_row_start, y_row_end = int(h * 0.06), int(h * 0.78)
    y_col_min, y_col_max = int(w * 0.05), int(w * 0.55)
    col_means = []
    for x in range(y_col_min, y_col_max):
        dark_count = sum(1 for y in range(y_row_start, y_row_end) if gpx[x, y] < 120)
        col_means.append((dark_count, x))
    best_y_dark, y_axis_x = max(col_means)
    y_coverage = best_y_dark / max(1, (y_row_end - y_row_start))

    # Search for darkest long horizontal row (X-axis) in lower half
    x_col_start, x_col_end = int(w * 0.20), int(w * 0.96)
    x_row_min, x_row_max = int(h * 0.45), int(h * 0.92)
    row_means = []
    for y in range(x_row_min, x_row_max):
        dark_count = sum(1 for x in range(x_col_start, x_col_end) if gpx[x, y] < 120)
        row_means.append((dark_count, y))
    best_x_dark, x_axis_y = max(row_means)
    x_coverage = best_x_dark / max(1, (x_col_end - x_col_start))

    if y_coverage < 0.45 or x_coverage < 0.45:
        return GridDetection(
            detected=False,
            width=w,
            height=h,
            confidence=round(min(y_coverage, x_coverage), 3),
            uncertainty_note=(
                f"Could not detect clear X/Y axis lines (coverage y={y_coverage:.2f}, x={x_coverage:.2f}). "
                "Teacher must annotate axes manually."
            ),
        )

    # Detect right & top boundaries of the plotted grid area
    probe_y = max(0, x_axis_y - max(10, int(h * 0.12)))
    right_candidates = [
        x for x in range(y_axis_x + 20, w)
        if min(rpx[x, probe_y]) < 240
    ]
    grid_right_x = max(right_candidates) if right_candidates else None

    probe_x = min(w - 1, y_axis_x + max(10, int(w * 0.12)))
    top_candidates = [
        y for y in range(0, max(1, x_axis_y - 20))
        if min(rpx[probe_x, y]) < 240
    ]
    grid_top_y = min(top_candidates) if top_candidates else None

    if grid_right_x is None or grid_top_y is None or grid_right_x <= y_axis_x + 20 or grid_top_y >= x_axis_y - 20:
        return GridDetection(
            detected=False,
            width=w,
            height=h,
            y_axis_x=y_axis_x,
            x_axis_y=x_axis_y,
            confidence=0.4,
            uncertainty_note="Axis lines found, but grid boundaries could not be determined reliably.",
        )

    conf = min(1.0, round(0.5 * (y_coverage + x_coverage), 3))
    return GridDetection(
        detected=True,
        width=w,
        height=h,
        y_axis_x=y_axis_x,
        x_axis_y=x_axis_y,
        grid_right_x=grid_right_x,
        grid_top_y=grid_top_y,
        confidence=conf,
        uncertainty_note=None,
    )


def sample_plotted_line_at_x_ticks(
    image_path: Path,
    grid: GridDetection,
    x_ticks: list[float],
    *,
    x_min: float,
    x_max: float,
    y_min: float,
    y_max: float,
    min_blue_contrast: int = 25,
) -> list[SampledPoint]:
    """Detect plotted blue-stroke line intersections at each X tick and calibrate Y."""
    if not grid.detected or None in (grid.y_axis_x, grid.x_axis_y, grid.grid_right_x, grid.grid_top_y):
        raise ValueError("Cannot sample plotted line without a detected Cartesian grid.")
    assert grid.y_axis_x is not None and grid.x_axis_y is not None
    assert grid.grid_right_x is not None and grid.grid_top_y is not None

    with Image.open(image_path) as im:
        rgb = im.convert("RGB")
        w, h = rgb.size
        px = rgb.load()

    x_span_px = float(grid.grid_right_x - grid.y_axis_x)
    y_span_px = float(grid.x_axis_y - grid.grid_top_y)
    x_span_val = x_max - x_min
    y_span_val = y_max - y_min
    if x_span_px <= 0 or y_span_px <= 0 or x_span_val <= 0 or y_span_val <= 0:
        raise ValueError("Grid span and axis ranges must all be strictly positive.")

    samples: list[SampledPoint] = []
    for tick in x_ticks:
        frac_x = (tick - x_min) / x_span_val
        col_f = grid.y_axis_x + frac_x * x_span_px
        # Prefer plotted blue-stroke pixels directly on the X-tick column to avoid slope drift.
        hits: list[tuple[int, int]] = []
        best_score = 0
        center_col = int(round(col_f))
        for radius in (1, 3):
            col_min = max(grid.y_axis_x, center_col - radius)
            col_max = min(grid.grid_right_x, center_col + radius)
            for yy in range(grid.grid_top_y, grid.x_axis_y + 1):
                for xx in range(col_min, col_max + 1):
                    r, _, b = px[xx, yy]
                    score = b - r
                    if score > best_score:
                        best_score = score
                        hits = [(xx, yy)]
                    elif score == best_score and score >= min_blue_contrast:
                        hits.append((xx, yy))
            if best_score >= min_blue_contrast and hits:
                break

        if best_score < min_blue_contrast or not hits:
            # No reliable stroke detected at this X tick: leave image_y/math_y unset (never fabricate y_min)
            norm_x = round(max(0.0, min(1.0, col_f / w)), 4)
            samples.append(
                SampledPoint(
                    tick_x=tick,
                    image_x=norm_x,
                    image_y=None,
                    math_y=None,
                    contrast_score=float(best_score),
                    confident=False,
                )
            )
            continue

        avg_y = sum(yy for _, yy in hits) / len(hits)
        norm_x = round(max(0.0, min(1.0, col_f / w)), 4)
        norm_y = round(max(0.0, min(1.0, avg_y / h)), 4)
        math_y = calibrate_linear(
            norm_y,
            round(grid.x_axis_y / h, 4),
            y_min,
            round(grid.grid_top_y / h, 4),
            y_max,
        )
        samples.append(
            SampledPoint(
                tick_x=tick,
                image_x=norm_x,
                image_y=norm_y,
                math_y=math_y,
                contrast_score=float(best_score),
                confident=True,
            )
        )
    return samples


def _infer_trend(p1: MathPoint, p2: MathPoint, eps: float = 1e-6) -> SegmentTrend:
    dx = p2.math_x - p1.math_x
    dy = p2.math_y - p1.math_y
    if abs(dx) <= eps:
        return "constant"
    slope = dy / dx
    if slope > eps:
        return "increasing"
    if slope < -eps:
        return "decreasing"
    return "constant"


def _maybe_snap_to_step(
    value: float,
    step: float | None,
    snap_tolerance: float,
) -> tuple[float, bool]:
    """Snap to nearest multiple of ``step`` ONLY when within ``snap_tolerance``.

    Valid intermediate plotted points lying between tick intervals are preserved untouched.
    """
    if step is None or step <= 0 or snap_tolerance <= 0:
        return round(value, 2), False
    nearest = round(round(value / step) * step, 6)
    if abs(value - nearest) <= snap_tolerance:
        return nearest, True
    return round(value, 2), False


def calibrate_points_raw_y(graph: DiagramGraph) -> dict[str, float]:
    """Recompute raw, unsnapped calibrated math_y values from stored image_y anchors."""
    if graph.content_kind != "math_graph" or graph.math_spec is None:
        return {}
    cal = graph.math_spec.calibration.y
    raw_map: dict[str, float] = {}
    for pt in graph.math_spec.points:
        if pt.image_y is None:
            continue
        raw_map[pt.id] = calibrate_linear(
            pt.image_y,
            cal.anchor_1.image_y,
            cal.anchor_1.math_value,
            cal.anchor_2.image_y,
            cal.anchor_2.math_value,
        )
    return raw_map


def _infer_tick_spacing(ticks: list[float]) -> float | None:
    if len(ticks) < 2:
        return None
    gaps = [round(b - a, 9) for a, b in zip(ticks, ticks[1:])]
    first = gaps[0]
    if all(abs(g - first) <= 1e-6 * max(1.0, abs(first)) for g in gaps):
        return first
    return None


def extract_math_graph_draft(
    image_path: Path,
    *,
    diagram_id: str,
    metadata: MathMetadataDraft | None = None,
    vlm_caller: VLMCaller | None = None,
    source: SourceInfo | None = None,
    prepared_image: PreparedImage | None = None,
    env_path: Path | None = None,
    snap_y_step: float | None = None,
    snap_to_tick_spacing: bool = False,
    x_tolerance: float | None = None,
    y_tolerance: float | None = None,
) -> tuple[DiagramGraph, ValidationReport, GridDetection]:
    """Extract a calibrated draft math_graph DiagramGraph from a straight-line graph image.

    Either pass ``metadata`` (for deterministic offline tests/calibration) or supply/use a
    ``vlm_caller`` so Gemini reads printed axis labels/units/ticks only.
    When ``snap_to_tick_spacing=True`` (or ``snap_y_step`` is supplied), snapping is gated
    by ``y_tol`` so valid plotted points falling between ticks are never blindly distorted.
    Outputs stay strictly status='draft' with variable_relationship.needs_human_review=True.
    """
    prep = prepared_image or prepare_image(image_path)
    if metadata is None:
        caller = vlm_caller or make_gemini_vlm_caller(env_path)
        try:
            raw_meta = caller(
                image_bytes=prep.path.read_bytes(),
                mime_type=prep.mime_type,
                system_instruction=MATH_METADATA_SYSTEM_PROMPT,
                user_prompt=build_math_metadata_prompt(diagram_id),
                response_schema=MathMetadataDraft.model_json_schema(),
            )
        except Exception as exc:
            raise classify_api_exception(exc) from exc
        metadata = _parse_json_draft(raw_meta, MathMetadataDraft)

    grid = detect_cartesian_grid(prep.path)
    if not grid.detected:
        raise ValueError(grid.uncertainty_note or "Failed to detect Cartesian grid axes.")
    assert grid.y_axis_x is not None and grid.x_axis_y is not None
    assert grid.grid_right_x is not None and grid.grid_top_y is not None

    x_ticks = metadata.x_tick_values
    y_ticks = metadata.y_tick_values
    x_spacing = _infer_tick_spacing(x_ticks)
    y_spacing = _infer_tick_spacing(y_ticks)
    x_min = x_ticks[0]
    x_max = metadata.x_max_visible if metadata.x_max_visible is not None else x_ticks[-1]
    y_min = y_ticks[0]
    y_max = metadata.y_max_visible if metadata.y_max_visible is not None else y_ticks[-1]

    if x_max <= x_min or y_max <= y_min:
        raise ValueError(
            f"Axis max must exceed min (got x=[{x_min}, {x_max}], y=[{y_min}, {y_max}])."
        )
    if x_min < 0 or y_min < 0:
        raise ValueError(
            "Automated Pillow CV grid detection currently supports first-quadrant graphs only "
            f"(x_min >= 0, y_min >= 0; got x_min={x_min}, y_min={y_min}). Annotate negative-axis graphs manually."
        )

    eff_x_tol = x_tolerance if x_tolerance is not None else min(0.05, max(1e-6, (x_spacing or 1.0) * 0.1))
    y_tol = y_tolerance if y_tolerance is not None else max(0.05, (y_spacing or 1.0) * 0.1)
    y_axis_norm_x = round(grid.y_axis_x / prep.width, 4)
    x_axis_norm_y = round(grid.x_axis_y / prep.height, 4)
    x_right_norm = round(grid.grid_right_x / prep.width, 4)
    y_top_norm = round(grid.grid_top_y / prep.height, 4)

    samples = sample_plotted_line_at_x_ticks(
        prep.path,
        grid,
        x_ticks,
        x_min=x_min,
        x_max=x_max,
        y_min=y_min,
        y_max=y_max,
    )

    effective_snap_step = snap_y_step if snap_y_step is not None else (y_spacing if snap_to_tick_spacing else None)
    points: list[MathPoint] = []
    point_sample_indices: list[int] = []
    omitted_ticks: list[float] = []
    for sample_idx, s in enumerate(samples):
        if not s.confident or s.image_y is None or s.math_y is None:
            omitted_ticks.append(s.tick_x)
            continue
        val_y, _ = _maybe_snap_to_step(s.math_y, effective_snap_step, y_tol)
        clamped_y = max(y_min, min(y_max, val_y))
        was_clamped = abs(clamped_y - val_y) > y_tol
        val_y = clamped_y
        x1 = round(max(0.0, s.image_x - 0.025), 4)
        y1 = round(max(0.0, s.image_y - 0.025), 4)
        x2 = round(min(1.0, s.image_x + 0.025), 4)
        y2 = round(min(1.0, s.image_y + 0.025), 4)
        bbox = [x1, y1, x2, y2] if (x2 > x1 and y2 > y1) else None
        needs_attn = (metadata.confidence < 0.80) or was_clamped
        note = None
        if was_clamped:
            note = f"Detected Y value at x={s.tick_x} was clamped to axis bound {val_y}; verify manually."
        points.append(
            MathPoint(
                id=f"p{len(points)}",
                image_x=s.image_x,
                image_y=s.image_y,
                bbox=bbox,
                math_x=s.tick_x,
                math_y=val_y,
                confidence=round(grid.confidence, 3),
                needs_attention=needs_attn,
                uncertainty_note=note,
            )
        )
        point_sample_indices.append(sample_idx)

    if not points:
        raise ValueError(
            "Could not detect plotted line stroke at any X tick; annotate points manually."
        )

    segments: list[MathSegment] = []
    for idx in range(len(points) - 1):
        p1, p2 = points[idx], points[idx + 1]
        spans_missing_tick = (point_sample_indices[idx + 1] - point_sample_indices[idx]) > 1
        segments.append(
            MathSegment(
                id=f"s{idx + 1}",
                from_point_id=p1.id,
                to_point_id=p2.id,
                trend=_infer_trend(p1, p2),
                intercept_note=(
                    f"Passes through origin ({p1.math_x:g}, {p1.math_y:g})."
                    if idx == 0 and p1.math_x == 0 and p1.math_y == 0
                    else None
                ),
                confidence=min(p1.confidence or 0.0, p2.confidence or 0.0),
                needs_attention=p1.needs_attention or p2.needs_attention or spans_missing_tick,
                uncertainty_note=(
                    f"Undetected X tick(s) between x={p1.math_x:g} and x={p2.math_x:g}; verify segment manually."
                    if spans_missing_tick
                    else None
                ),
            )
        )

    review_notes = "CV + deterministic linear calibration draft awaiting mandatory human verification."
    if omitted_ticks:
        review_notes += (
            f" Omitted undetected tick(s) (no value fabricated): {omitted_ticks}."
        )

    graph = DiagramGraph(
        schema_version=SCHEMA_VERSION,
        content_kind="math_graph",
        diagram_id=diagram_id,
        diagram_type="linear_cartesian",
        source=source or SourceInfo(textbook="NCERT Class 9-10 (confirm exact edition)"),
        image=ImageMetadata(
            filename=prep.path.name,
            width=prep.width,
            height=prep.height,
            coordinate_mode="normalized",
            sha256=prep.sha256,
        ),
        parts=[],
        links=[],
        math_spec=MathSpec(
            graph_type="linear_cartesian",
            graph_title=metadata.graph_title,
            axes=MathAxes(
                x=AxisSpec(
                    label_key="x_axis",
                    min=x_min,
                    max=x_max,
                    unit=metadata.x_unit,
                    direction="left_to_right",
                    origin_visible=metadata.origin_visible,
                    tick_values=x_ticks,
                    scale_type="linear",
                    tick_spacing=x_spacing,
                    uncertainty_note=metadata.x_uncertainty_note,
                ),
                y=AxisSpec(
                    label_key="y_axis",
                    min=y_min,
                    max=y_max,
                    unit=metadata.y_unit,
                    direction="bottom_to_top",
                    origin_visible=metadata.origin_visible,
                    tick_values=y_ticks,
                    scale_type="linear",
                    tick_spacing=y_spacing,
                    uncertainty_note=metadata.y_uncertainty_note,
                ),
            ),
            calibration=MathCalibration(
                x=AxisCalibration(
                    anchor_1=CalibrationAnchor(image_x=y_axis_norm_x, image_y=x_axis_norm_y, math_value=x_min),
                    anchor_2=CalibrationAnchor(image_x=x_right_norm, image_y=x_axis_norm_y, math_value=x_max),
                    tolerance=eff_x_tol,
                ),
                y=AxisCalibration(
                    anchor_1=CalibrationAnchor(image_x=y_axis_norm_x, image_y=x_axis_norm_y, math_value=y_min),
                    anchor_2=CalibrationAnchor(image_x=y_axis_norm_x, image_y=y_top_norm, math_value=y_max),
                    tolerance=y_tol,
                ),
            ),
            points=points,
            segments=segments,
            variable_relationship=VariableRelationship(
                description_key="pending_human_relationship_label",
                needs_human_review=True,
            ),
        ),
        guided_route=GuidedRoute(
            part_ids=["x_axis", "y_axis"] + [p.id for p in points],
            link_ids=[s.id for s in segments],
            is_cycle=False,
        ),
        structure_review=StructureReview(
            status="draft",
            reviewer_name=None,
            reviewed_at=None,
            notes=review_notes,
            content_hash="",
        ),
    )
    graph.structure_review.content_hash = compute_graph_hash(graph)
    report = validate_graph(graph)
    return graph, report, grid
