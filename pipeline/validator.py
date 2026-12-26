"""Automatic checks for DiagramGraph (science_diagram & math_graph) and LanguagePack JSON files.

Structural and mathematical checks catch missing fields, broken/duplicate links,
bad coordinates, tick/calibration/trend mismatches, isolated parts, unclear arrows,
and stale approvals — NOT scientific or pedagogical judgment. Teacher review remains mandatory.
"""

from __future__ import annotations

import hashlib
import json
from collections import deque
from pathlib import Path
from typing import Any

from pydantic import ValidationError

from .hashing import compute_graph_hash, compute_language_pack_hash
from .schemas import (
    MATH_AXIS_IDS,
    DiagramGraph,
    LanguagePack,
    ValidationIssue,
    ValidationReport,
)


LOW_CONFIDENCE_THRESHOLD = 0.80
REQUIRED_QUIZ_TYPES = ("direct", "two_step", "reverse", "ordering")


def _build_report(issues: list[ValidationIssue], has_cycle: bool = False) -> ValidationReport:
    errors = sum(1 for i in issues if i.severity == "error")
    warnings = sum(1 for i in issues if i.severity == "warning")
    infos = sum(1 for i in issues if i.severity == "info")
    return ValidationReport(
        valid=errors == 0,
        error_count=errors,
        warning_count=warnings,
        info_count=infos,
        has_cycle=has_cycle,
        issues=issues,
    )


def _detect_cycle(part_ids: set[str], adjacency: dict[str, list[str]]) -> bool:
    """Detect whether the directed graph contains at least one cycle (loops are allowed)."""
    state: dict[str, int] = {pid: 0 for pid in part_ids}  # 0=unvisited, 1=visiting, 2=done

    def dfs(node: str) -> bool:
        state[node] = 1
        for nxt in adjacency.get(node, []):
            if state[nxt] == 1:
                return True
            if state[nxt] == 0 and dfs(nxt):
                return True
        state[node] = 2
        return False

    return any(state[pid] == 0 and dfs(pid) for pid in part_ids)


def _linear_calibrate(
    img_pos: float,
    a1_img: float,
    a1_val: float,
    a2_img: float,
    a2_val: float,
) -> float:
    return a1_val + ((img_pos - a1_img) / (a2_img - a1_img)) * (a2_val - a1_val)


def _validate_structure_approval(graph: DiagramGraph, issues: list[ValidationIssue]) -> None:
    current_hash = compute_graph_hash(graph)
    if graph.structure_review.status == "approved" and graph.structure_review.content_hash != current_hash:
        issues.append(
            ValidationIssue(
                severity="error",
                code="STALE_STRUCTURE_APPROVAL",
                message="Graph was modified after teacher approval. Re-approval is required.",
            )
        )
    elif graph.structure_review.status != "approved":
        issues.append(
            ValidationIssue(
                severity="info",
                code="STRUCTURE_NOT_APPROVED",
                message=f"Graph structure status is '{graph.structure_review.status}' (teacher approval pending).",
            )
        )


def _collect_unresolved_math_review_errors(graph: DiagramGraph) -> list[ValidationIssue]:
    """AUDIT-10: unresolved mandatory mathematical review flags block final approval."""
    errors: list[ValidationIssue] = []
    spec = graph.math_spec
    if spec is None:
        return errors
    if spec.variable_relationship.needs_human_review:
        errors.append(
            ValidationIssue(
                severity="error",
                code="UNRESOLVED_VARIABLE_RELATIONSHIP_REVIEW",
                message=(
                    "Cannot approve math_graph while variable_relationship.needs_human_review is True."
                ),
            )
        )
    for axis_name in ("x", "y"):
        axis = getattr(spec.axes, axis_name)
        if axis.uncertainty_note:
            errors.append(
                ValidationIssue(
                    severity="error",
                    code="UNRESOLVED_AXIS_UNCERTAINTY",
                    target_id=f"{axis_name}_axis",
                    message=(
                        f"Cannot approve math_graph with unresolved {axis_name.upper()}-axis "
                        f"uncertainty_note: {axis.uncertainty_note}"
                    ),
                )
            )
    for pt in spec.points:
        if pt.needs_attention:
            errors.append(
                ValidationIssue(
                    severity="error",
                    code="UNRESOLVED_POINT_REVIEW",
                    target_id=pt.id,
                    message=f"Cannot approve math_graph while point '{pt.id}' has needs_attention=True.",
                )
            )
        if pt.confidence is not None and pt.confidence < LOW_CONFIDENCE_THRESHOLD:
            errors.append(
                ValidationIssue(
                    severity="error",
                    code="UNRESOLVED_LOW_CONFIDENCE_POINT",
                    target_id=pt.id,
                    message=(
                        f"Cannot approve math_graph while point '{pt.id}' has low confidence "
                        f"({pt.confidence:.2f} < {LOW_CONFIDENCE_THRESHOLD:.2f})."
                    ),
                )
            )
    for seg in spec.segments:
        if seg.needs_attention:
            errors.append(
                ValidationIssue(
                    severity="error",
                    code="UNRESOLVED_SEGMENT_REVIEW",
                    target_id=seg.id,
                    message=f"Cannot approve math_graph while segment '{seg.id}' has needs_attention=True.",
                )
            )
        if seg.confidence is not None and seg.confidence < LOW_CONFIDENCE_THRESHOLD:
            errors.append(
                ValidationIssue(
                    severity="error",
                    code="UNRESOLVED_LOW_CONFIDENCE_SEGMENT",
                    target_id=seg.id,
                    message=(
                        f"Cannot approve math_graph while segment '{seg.id}' has low confidence "
                        f"({seg.confidence:.2f} < {LOW_CONFIDENCE_THRESHOLD:.2f})."
                    ),
                )
            )
    if not graph.guided_route.part_ids:
        errors.append(
            ValidationIssue(
                severity="error",
                code="EMPTY_GUIDED_ROUTE_FOR_APPROVAL",
                message="Cannot approve math_graph with an empty guided_route.",
            )
        )
    if len(spec.points) >= 2:
        xs = [p.math_x for p in spec.points]
        if max(xs) - min(xs) <= 1e-9:
            errors.append(
                ValidationIssue(
                    severity="error",
                    code="VERTICAL_LINE_NOT_FUNCTION_OF_X",
                    message=(
                        "Cannot approve a vertical line as a linear_cartesian function graph "
                        "(all plotted points share the same X value)."
                    ),
                )
            )
    return errors


def _collect_unresolved_science_review_errors(graph: DiagramGraph) -> list[ValidationIssue]:
    """NEW-03: unresolved mandatory review flags block final approval on science diagrams too."""
    errors: list[ValidationIssue] = []
    for part in graph.parts:
        if part.needs_attention:
            errors.append(
                ValidationIssue(
                    severity="error",
                    code="UNRESOLVED_PART_REVIEW",
                    target_id=part.id,
                    message=f"Cannot approve science_diagram while part '{part.id}' has needs_attention=True.",
                )
            )
        if part.confidence is not None and part.confidence < LOW_CONFIDENCE_THRESHOLD:
            errors.append(
                ValidationIssue(
                    severity="error",
                    code="UNRESOLVED_LOW_CONFIDENCE_PART",
                    target_id=part.id,
                    message=(
                        f"Cannot approve science_diagram while part '{part.id}' has low confidence "
                        f"({part.confidence:.2f} < {LOW_CONFIDENCE_THRESHOLD:.2f})."
                    ),
                )
            )
    for link in graph.links:
        if link.needs_attention:
            errors.append(
                ValidationIssue(
                    severity="error",
                    code="UNRESOLVED_LINK_REVIEW",
                    target_id=link.id,
                    message=f"Cannot approve science_diagram while link '{link.id}' has needs_attention=True.",
                )
            )
        if link.confidence is not None and link.confidence < LOW_CONFIDENCE_THRESHOLD:
            errors.append(
                ValidationIssue(
                    severity="error",
                    code="UNRESOLVED_LOW_CONFIDENCE_LINK",
                    target_id=link.id,
                    message=(
                        f"Cannot approve science_diagram while link '{link.id}' has low confidence "
                        f"({link.confidence:.2f} < {LOW_CONFIDENCE_THRESHOLD:.2f})."
                    ),
                )
            )
    if not graph.guided_route.part_ids:
        errors.append(
            ValidationIssue(
                severity="error",
                code="EMPTY_GUIDED_ROUTE_FOR_APPROVAL",
                message="Cannot approve science_diagram with an empty guided_route.",
            )
        )
    return errors


def verify_source_image_checksum(graph: DiagramGraph, image_path: Path) -> ValidationIssue | None:
    """Verify local cropped image file matches graph.image.sha256 (when file is present)."""
    if not graph.image.sha256:
        return ValidationIssue(
            severity="info",
            code="IMAGE_SHA256_MISSING",
            message="Graph image.sha256 is not set; cannot verify cropped source image integrity.",
        )
    if not image_path.is_file():
        return ValidationIssue(
            severity="info",
            code="SOURCE_IMAGE_NOT_FOUND_LOCAL",
            message=f"Local source image '{image_path.name}' not found (raw scans are gitignored).",
        )
    actual = hashlib.sha256(image_path.read_bytes()).hexdigest()
    if actual != graph.image.sha256:
        return ValidationIssue(
            severity="error",
            code="IMAGE_SHA256_MISMATCH",
            message=(
                f"Source image '{image_path.name}' SHA-256 ({actual[:12]}...) does not match "
                f"graph image.sha256 ({graph.image.sha256[:12]}...); coordinates may be misaligned."
            ),
        )
    return None


def _validate_math_graph(graph: DiagramGraph) -> ValidationReport:
    """Run mathematical consistency checks on a content_kind='math_graph' DiagramGraph."""
    issues: list[ValidationIssue] = []
    spec = graph.math_spec
    assert spec is not None

    # 1. Tick spacing, calibration orthogonality/origin/tolerance, & uncertainty checks on both axes
    for axis_name in ("x", "y"):
        axis = getattr(spec.axes, axis_name)
        cal = getattr(spec.calibration, axis_name)
        gaps = [b - a for a, b in zip(axis.tick_values, axis.tick_values[1:])]
        if axis.tick_spacing is not None:
            tol = 1e-6 * max(1.0, axis.tick_spacing)
            for a, b, gap in zip(axis.tick_values, axis.tick_values[1:], gaps):
                if abs(gap - axis.tick_spacing) > tol:
                    issues.append(
                        ValidationIssue(
                            severity="error",
                            code="TICK_SPACING_MISMATCH",
                            target_id=f"{axis_name}_axis",
                            message=(
                                f"{axis_name.upper()} axis tick gap ({a} -> {b} = {gap}) does not match "
                                f"tick_spacing={axis.tick_spacing}."
                            ),
                        )
                    )
            effective_spacing = axis.tick_spacing
        elif len(gaps) >= 2:
            ref_gap = gaps[0]
            tol = 1e-6 * max(1.0, min(gaps))
            for a, b, gap in zip(axis.tick_values, axis.tick_values[1:], gaps):
                if abs(gap - ref_gap) > tol:
                    issues.append(
                        ValidationIssue(
                            severity="error",
                            code="UNEVEN_LINEAR_TICKS",
                            target_id=f"{axis_name}_axis",
                            message=(
                                f"{axis_name.upper()} axis linear tick_values have uneven gap "
                                f"({a} -> {b} = {gap}, expected {ref_gap})."
                            ),
                        )
                    )
            effective_spacing = min(gaps)
        else:
            effective_spacing = gaps[0] if gaps else (axis.max - axis.min)

        if cal.tolerance > 0.5 * effective_spacing:
            issues.append(
                ValidationIssue(
                    severity="error",
                    code="EXCESSIVE_CALIBRATION_TOLERANCE",
                    target_id=f"{axis_name}_axis",
                    message=(
                        f"{axis_name.upper()} axis calibration tolerance ({cal.tolerance}) exceeds "
                        f"half the tick spacing ({0.5 * effective_spacing})."
                    ),
                )
            )
        if axis.uncertainty_note:
            issues.append(
                ValidationIssue(
                    severity="warning",
                    code="UNCERTAIN_AXIS_SCALE",
                    target_id=f"{axis_name}_axis",
                    message=axis.uncertainty_note,
                )
            )

    # 1b. Calibration orthogonality & origin alignment (AUDIT-12 enforced in validator; NEW-04)
    cal_x = spec.calibration.x
    cal_y = spec.calibration.y
    if graph.image.coordinate_mode == "pixel":
        x_tilt_tol = 0.01 * float(graph.image.height or 1)
        y_tilt_tol = 0.01 * float(graph.image.width or 1)
    else:
        x_tilt_tol = 0.01
        y_tilt_tol = 0.01
    if abs(cal_x.anchor_2.image_y - cal_x.anchor_1.image_y) > x_tilt_tol:
        issues.append(
            ValidationIssue(
                severity="error",
                code="TILTED_CALIBRATION_AXIS",
                target_id="x_axis",
                message=(
                    f"X-axis calibration anchors are not horizontal "
                    f"(image_y {cal_x.anchor_1.image_y} vs {cal_x.anchor_2.image_y})."
                ),
            )
        )
    if abs(cal_y.anchor_2.image_x - cal_y.anchor_1.image_x) > y_tilt_tol:
        issues.append(
            ValidationIssue(
                severity="error",
                code="TILTED_CALIBRATION_AXIS",
                target_id="y_axis",
                message=(
                    f"Y-axis calibration anchors are not vertical "
                    f"(image_x {cal_y.anchor_1.image_x} vs {cal_y.anchor_2.image_x})."
                ),
            )
        )
    if spec.axes.y.min <= 0.0 <= spec.axes.y.max:
        x_axis_math_y = _linear_calibrate(
            cal_x.anchor_1.image_y,
            cal_y.anchor_1.image_y,
            cal_y.anchor_1.math_value,
            cal_y.anchor_2.image_y,
            cal_y.anchor_2.math_value,
        )
        if abs(x_axis_math_y) > cal_y.tolerance:
            issues.append(
                ValidationIssue(
                    severity="error",
                    code="MISALIGNED_AXIS_ORIGIN",
                    target_id="x_axis",
                    message=(
                        f"X-axis calibration line sits at y={x_axis_math_y:.4f} instead of y=0 "
                        f"(tolerance={cal_y.tolerance})."
                    ),
                )
            )
    if spec.axes.x.min <= 0.0 <= spec.axes.x.max:
        y_axis_math_x = _linear_calibrate(
            cal_y.anchor_1.image_x,
            cal_x.anchor_1.image_x,
            cal_x.anchor_1.math_value,
            cal_x.anchor_2.image_x,
            cal_x.anchor_2.math_value,
        )
        if abs(y_axis_math_x) > cal_x.tolerance:
            issues.append(
                ValidationIssue(
                    severity="error",
                    code="MISALIGNED_AXIS_ORIGIN",
                    target_id="y_axis",
                    message=(
                        f"Y-axis calibration line sits at x={y_axis_math_x:.4f} instead of x=0 "
                        f"(tolerance={cal_x.tolerance})."
                    ),
                )
            )

    # 2. Point calibration, image coordinates, optional bbox, and review flags
    point_map = {pt.id: pt for pt in spec.points}
    adjacency: dict[str, list[str]] = {pt.id: [] for pt in spec.points}

    for pt in spec.points:
        if pt.image_x is None or pt.image_y is None:
            issues.append(
                ValidationIssue(
                    severity="warning",
                    code="MISSING_POINT_IMAGE_COORDS",
                    target_id=pt.id,
                    message=f"Point '{pt.id}' is missing image_x/image_y (visual overlay unavailable).",
                )
            )
        else:
            est_x = _linear_calibrate(
                pt.image_x,
                cal_x.anchor_1.image_x,
                cal_x.anchor_1.math_value,
                cal_x.anchor_2.image_x,
                cal_x.anchor_2.math_value,
            )
            est_y = _linear_calibrate(
                pt.image_y,
                cal_y.anchor_1.image_y,
                cal_y.anchor_1.math_value,
                cal_y.anchor_2.image_y,
                cal_y.anchor_2.math_value,
            )
            if abs(est_x - pt.math_x) > cal_x.tolerance:
                issues.append(
                    ValidationIssue(
                        severity="error",
                        code="CALIBRATION_POINT_MISMATCH",
                        target_id=pt.id,
                        message=(
                            f"Point '{pt.id}' math_x={pt.math_x} differs from calibrated x={est_x:.4f} "
                            f"beyond tolerance={cal_x.tolerance}."
                        ),
                    )
                )
            if abs(est_y - pt.math_y) > cal_y.tolerance:
                issues.append(
                    ValidationIssue(
                        severity="error",
                        code="CALIBRATION_POINT_MISMATCH",
                        target_id=pt.id,
                        message=(
                            f"Point '{pt.id}' math_y={pt.math_y} differs from calibrated y={est_y:.4f} "
                            f"beyond tolerance={cal_y.tolerance}."
                        ),
                    )
                )
        if pt.bbox is None:
            issues.append(
                ValidationIssue(
                    severity="info",
                    code="OPTIONAL_BBOX_MISSING",
                    target_id=pt.id,
                    message=(
                        f"Point '{pt.id}' has no optional bbox. "
                        "Table, audio navigation, and optional vibration still work."
                    ),
                )
            )
        elif pt.image_x is not None and pt.image_y is not None:
            bx1, by1, bx2, by2 = pt.bbox
            if not (bx1 <= pt.image_x <= bx2 and by1 <= pt.image_y <= by2):
                issues.append(
                    ValidationIssue(
                        severity="warning",
                        code="CENTRE_OUTSIDE_BBOX",
                        target_id=pt.id,
                        message=(
                            f"Point '{pt.id}' image centre ({pt.image_x}, {pt.image_y}) lies outside "
                            f"its bbox {pt.bbox}."
                        ),
                    )
                )
        if pt.needs_attention:
            issues.append(
                ValidationIssue(
                    severity="warning",
                    code="POINT_NEEDS_ATTENTION",
                    target_id=pt.id,
                    message=pt.uncertainty_note or f"Point '{pt.id}' flagged for teacher review.",
                )
            )
        if pt.confidence is not None and pt.confidence < LOW_CONFIDENCE_THRESHOLD:
            issues.append(
                ValidationIssue(
                    severity="warning",
                    code="LOW_CONFIDENCE_POINT",
                    target_id=pt.id,
                    message=f"Point '{pt.id}' has low confidence ({pt.confidence:.2f}).",
                )
            )

    # 3. Segment duplicate, self-loop, and trend-vs-points checks
    seen_pairs: dict[tuple[str, str], str] = {}
    for seg in spec.segments:
        adjacency[seg.from_point_id].append(seg.to_point_id)
        pair_key = (seg.from_point_id, seg.to_point_id)
        if pair_key in seen_pairs:
            issues.append(
                ValidationIssue(
                    severity="error",
                    code="DUPLICATE_SEGMENT",
                    target_id=seg.id,
                    message=(
                        f"Segment '{seg.id}' duplicates '{seen_pairs[pair_key]}' "
                        f"({seg.from_point_id} -> {seg.to_point_id})."
                    ),
                )
            )
        else:
            seen_pairs[pair_key] = seg.id

        if seg.from_point_id == seg.to_point_id:
            issues.append(
                ValidationIssue(
                    severity="warning",
                    code="SELF_LOOP_SEGMENT",
                    target_id=seg.id,
                    message=f"Segment '{seg.id}' is a self-loop on '{seg.from_point_id}'.",
                )
            )
        else:
            p1 = point_map[seg.from_point_id]
            p2 = point_map[seg.to_point_id]
            dx = p2.math_x - p1.math_x
            dy = p2.math_y - p1.math_y
            eps = 1e-9
            if abs(dx) <= eps:
                issues.append(
                    ValidationIssue(
                        severity="warning",
                        code="VERTICAL_SEGMENT",
                        target_id=seg.id,
                        message=f"Segment '{seg.id}' is vertical (dx=0); confirm linear function expectation.",
                    )
                )
            else:
                slope = dy / dx
                actual_trend = (
                    "increasing" if slope > eps else ("decreasing" if slope < -eps else "constant")
                )
                if actual_trend != seg.trend:
                    issues.append(
                        ValidationIssue(
                            severity="error",
                            code="TREND_MISMATCH",
                            target_id=seg.id,
                            message=(
                                f"Segment '{seg.id}' claims trend='{seg.trend}', "
                                f"but points ({p1.math_x}, {p1.math_y}) -> ({p2.math_x}, {p2.math_y}) "
                                f"give '{actual_trend}'."
                            ),
                        )
                    )

        if seg.needs_attention:
            issues.append(
                ValidationIssue(
                    severity="warning",
                    code="SEGMENT_NEEDS_ATTENTION",
                    target_id=seg.id,
                    message=seg.uncertainty_note or f"Segment '{seg.id}' flagged for teacher review.",
                )
            )
        if seg.confidence is not None and seg.confidence < LOW_CONFIDENCE_THRESHOLD:
            issues.append(
                ValidationIssue(
                    severity="warning",
                    code="LOW_CONFIDENCE_SEGMENT",
                    target_id=seg.id,
                    message=f"Segment '{seg.id}' has low confidence ({seg.confidence:.2f}).",
                )
            )

    if not graph.guided_route.part_ids:
        issues.append(
            ValidationIssue(
                severity="warning",
                code="EMPTY_GUIDED_ROUTE",
                message="guided_route has no points/axes yet; set it before handing over to the student app.",
            )
        )

    # AUDIT-07: verify all points in a straight-line (linear_cartesian) graph share a consistent slope.
    if spec.graph_type == "linear_cartesian" and len(spec.points) >= 3:
        sorted_pts = sorted(spec.points, key=lambda p: (p.math_x, p.math_y))
        dx_total = sorted_pts[-1].math_x - sorted_pts[0].math_x
        eps = 1e-9
        if abs(dx_total) <= eps:
            issues.append(
                ValidationIssue(
                    severity="warning",
                    code="VERTICAL_LINE_POINTS",
                    message="All plotted points share the same X value (vertical line, not a function of X).",
                )
            )
        else:
            # Reference slope across the full span avoids amplifying noise from adjacent points.
            ref_slope = (sorted_pts[-1].math_y - sorted_pts[0].math_y) / dx_total
            exact_slope_tol = 1e-6 * max(1.0, abs(ref_slope))
            residual_tol = cal_y.tolerance + abs(ref_slope) * cal_x.tolerance
            all_within_cal_tol = all(
                abs(
                    pt.math_y
                    - (sorted_pts[0].math_y + ref_slope * (pt.math_x - sorted_pts[0].math_x))
                )
                <= residual_tol
                for pt in sorted_pts
            )
            is_draft_within_cal = (
                graph.structure_review.status != "approved" and all_within_cal_tol
            )
            for p_a, p_b in zip(sorted_pts[:-1], sorted_pts[1:]):
                dx = p_b.math_x - p_a.math_x
                if abs(dx) <= eps:
                    issues.append(
                        ValidationIssue(
                            severity="error",
                            code="INCONSISTENT_LINEAR_SLOPE",
                            target_id=p_b.id,
                            message=(
                                f"Points '{p_a.id}' and '{p_b.id}' share the same X value "
                                "while earlier points have finite slope."
                            ),
                        )
                    )
                    continue
                seg_slope = (p_b.math_y - p_a.math_y) / dx
                if abs(seg_slope - ref_slope) > exact_slope_tol:
                    if is_draft_within_cal:
                        issues.append(
                            ValidationIssue(
                                severity="warning",
                                code="SLIGHT_SLOPE_DEVIATION_WITHIN_TOLERANCE",
                                target_id=p_b.id,
                                message=(
                                    f"Draft point pair '{p_a.id}' -> '{p_b.id}' has slope {seg_slope:.6g} "
                                    f"(overall slope {ref_slope:.6g}), within calibration tolerance "
                                    f"({residual_tol:.4g}); teacher must confirm exact values before approval."
                                ),
                            )
                        )
                    else:
                        issues.append(
                            ValidationIssue(
                                severity="error",
                                code="INCONSISTENT_LINEAR_SLOPE",
                                target_id=p_b.id,
                                message=(
                                    f"Point pair '{p_a.id}' -> '{p_b.id}' has slope {seg_slope:.6g}, "
                                    f"which differs from reference slope {ref_slope:.6g} "
                                    f"('{sorted_pts[0].id}' -> '{sorted_pts[-1].id}')."
                                ),
                            )
                        )

    if not graph.image.sha256:
        issues.append(
            ValidationIssue(
                severity="info",
                code="IMAGE_SHA256_MISSING",
                message="image.sha256 is not set; cropped source image integrity cannot be checked.",
            )
        )

    if spec.variable_relationship.needs_human_review:
        issues.append(
            ValidationIssue(
                severity="info",
                code="VARIABLE_RELATIONSHIP_REVIEW_PENDING",
                message="variable_relationship is flagged for human mathematical review.",
            )
        )

    # AUDIT-10: unresolved mandatory mathematical review flags block final approval.
    if graph.structure_review.status == "approved":
        issues.extend(_collect_unresolved_math_review_errors(graph))

    _validate_structure_approval(graph, issues)
    has_cycle = _detect_cycle(set(point_map.keys()), adjacency)
    return _build_report(issues, has_cycle=has_cycle)


def validate_graph(graph: DiagramGraph) -> ValidationReport:
    """Run structural or mathematical checks on an already Pydantic-valid DiagramGraph."""
    if graph.content_kind == "math_graph":
        return _validate_math_graph(graph)

    issues: list[ValidationIssue] = []
    part_ids = {p.id for p in graph.parts}
    adjacency: dict[str, list[str]] = {pid: [] for pid in part_ids}
    total_degree: dict[str, int] = {pid: 0 for pid in part_ids}

    seen_semantic_edges: dict[tuple[str, str, str], str] = {}
    seen_directed_pairs: dict[tuple[str, str], str] = {}
    for link in graph.links:
        adjacency[link.from_part_id].append(link.to_part_id)
        total_degree[link.from_part_id] += 1
        total_degree[link.to_part_id] += 1

        # AUDIT-04: reject duplicate semantic edges; warn on parallel different-type edges and self-loops.
        sem_key = (link.from_part_id, link.to_part_id, link.relation_type)
        if sem_key in seen_semantic_edges:
            issues.append(
                ValidationIssue(
                    severity="error",
                    code="DUPLICATE_SEMANTIC_LINK",
                    target_id=link.id,
                    message=(
                        f"Link '{link.id}' duplicates '{seen_semantic_edges[sem_key]}' "
                        f"({link.from_part_id} --[{link.relation_type}]--> {link.to_part_id})."
                    ),
                )
            )
        else:
            seen_semantic_edges[sem_key] = link.id
            pair_key = (link.from_part_id, link.to_part_id)
            if pair_key in seen_directed_pairs:
                issues.append(
                    ValidationIssue(
                        severity="warning",
                        code="PARALLEL_LINK",
                        target_id=link.id,
                        message=(
                            f"Link '{link.id}' shares the same direction as '{seen_directed_pairs[pair_key]}' "
                            f"({link.from_part_id} -> {link.to_part_id}) with a different relation_type."
                        ),
                    )
                )
            else:
                seen_directed_pairs[pair_key] = link.id

        if link.from_part_id == link.to_part_id:
            issues.append(
                ValidationIssue(
                    severity="warning",
                    code="SELF_LOOP_LINK",
                    target_id=link.id,
                    message=(
                        f"Link '{link.id}' is a self-loop on '{link.from_part_id}'. "
                        "Confirm whether this is scientifically intended."
                    ),
                )
            )

        if link.needs_attention:
            issues.append(
                ValidationIssue(
                    severity="warning",
                    code="LINK_NEEDS_ATTENTION",
                    target_id=link.id,
                    message=link.uncertainty_note
                    or f"Link '{link.id}' was flagged as unclear; teacher must verify direction.",
                )
            )
        if link.confidence is not None and link.confidence < LOW_CONFIDENCE_THRESHOLD:
            issues.append(
                ValidationIssue(
                    severity="warning",
                    code="LOW_CONFIDENCE_LINK",
                    target_id=link.id,
                    message=(
                        f"Link '{link.id}' has low confidence ({link.confidence:.2f}). "
                        "Teacher should double-check arrow direction."
                    ),
                )
            )

    for part in graph.parts:
        if len(graph.parts) > 1 and total_degree[part.id] == 0:
            issues.append(
                ValidationIssue(
                    severity="warning",
                    code="ISOLATED_PART",
                    target_id=part.id,
                    message=f"Part '{part.id}' has no incoming or outgoing links.",
                )
            )
        if part.x is None or part.y is None:
            issues.append(
                ValidationIssue(
                    severity="warning",
                    code="MISSING_COORDINATES",
                    target_id=part.id,
                    message=f"Part '{part.id}' is missing X/Y coordinates (spatial highlighting unavailable).",
                )
            )
        if part.bbox is None:
            issues.append(
                ValidationIssue(
                    severity="info",
                    code="OPTIONAL_BBOX_MISSING",
                    target_id=part.id,
                    message=(
                        f"Part '{part.id}' has no optional bbox. "
                        "Navigation and optional vibration still work."
                    ),
                )
            )
        elif part.x is not None and part.y is not None:
            bx1, by1, bx2, by2 = part.bbox
            if not (bx1 <= part.x <= bx2 and by1 <= part.y <= by2):
                issues.append(
                    ValidationIssue(
                        severity="warning",
                        code="CENTRE_OUTSIDE_BBOX",
                        target_id=part.id,
                        message=(
                            f"Part '{part.id}' centre ({part.x}, {part.y}) lies outside "
                            f"its bbox {part.bbox}."
                        ),
                    )
                )
        if part.needs_attention:
            issues.append(
                ValidationIssue(
                    severity="warning",
                    code="PART_NEEDS_ATTENTION",
                    target_id=part.id,
                    message=part.uncertainty_note
                    or f"Part '{part.id}' was flagged for teacher review.",
                )
            )
        if part.confidence is not None and part.confidence < LOW_CONFIDENCE_THRESHOLD:
            issues.append(
                ValidationIssue(
                    severity="warning",
                    code="LOW_CONFIDENCE_PART",
                    target_id=part.id,
                    message=f"Part '{part.id}' has low confidence ({part.confidence:.2f}).",
                )
            )

    if not graph.guided_route.part_ids:
        issues.append(
            ValidationIssue(
                severity="warning",
                code="EMPTY_GUIDED_ROUTE",
                message="guided_route has no parts yet; set it before handing over to the student app.",
            )
        )
    else:
        start = graph.guided_route.part_ids[0]
        visited: set[str] = set()
        queue = deque([start])
        while queue:
            cur = queue.popleft()
            if cur in visited:
                continue
            visited.add(cur)
            for nxt in adjacency.get(cur, []):
                if nxt not in visited:
                    queue.append(nxt)
        unreachable = sorted(part_ids - visited)
        if unreachable:
            issues.append(
                ValidationIssue(
                    severity="warning",
                    code="UNREACHABLE_FROM_START",
                    message=(
                        f"Parts not reachable from guided route start '{start}': "
                        + ", ".join(unreachable)
                    ),
                )
            )

    has_cycle = _detect_cycle(part_ids, adjacency)
    if graph.diagram_type == "loop" and not has_cycle and len(graph.parts) >= 2:
        issues.append(
            ValidationIssue(
                severity="warning",
                code="LOOP_EXPECTED",
                message="Diagram is marked as 'loop', but no cycle was detected in directed links.",
            )
        )

    if not graph.image.sha256:
        issues.append(
            ValidationIssue(
                severity="info",
                code="IMAGE_SHA256_MISSING",
                message="image.sha256 is not set; cropped source image integrity cannot be checked.",
            )
        )

    # NEW-03: unresolved mandatory science review flags block final approval.
    if graph.structure_review.status == "approved":
        issues.extend(_collect_unresolved_science_review_errors(graph))

    _validate_structure_approval(graph, issues)
    return _build_report(issues, has_cycle=has_cycle)


def validate_graph_dict(data: dict[str, Any]) -> tuple[DiagramGraph | None, ValidationReport]:
    """Validate raw JSON dict against DiagramGraph, converting Pydantic errors cleanly."""
    try:
        graph = DiagramGraph.model_validate(data)
    except ValidationError as exc:
        issues = [
            ValidationIssue(
                severity="error",
                code="SCHEMA_ERROR",
                target_id=".".join(str(p) for p in err["loc"]) or None,
                message=err["msg"],
            )
            for err in exc.errors()
        ]
        return None, _build_report(issues)
    return graph, validate_graph(graph)


def validate_language_pack(pack: LanguagePack, graph: DiagramGraph | None = None) -> ValidationReport:
    """Validate a LanguagePack standalone and (optionally) cross-check against its DiagramGraph."""
    issues: list[ValidationIssue] = []

    if graph is not None:
        if pack.diagram_id != graph.diagram_id:
            issues.append(
                ValidationIssue(
                    severity="error",
                    code="DIAGRAM_ID_MISMATCH",
                    message=(
                        f"Language pack diagram_id '{pack.diagram_id}' does not match "
                        f"graph diagram_id '{graph.diagram_id}'."
                    ),
                )
            )

        if graph.content_kind == "math_graph" and pack.schema_version != "1.1":
            issues.append(
                ValidationIssue(
                    severity="error",
                    code="INCOMPATIBLE_SCHEMA_VERSION",
                    message=(
                        f"math_graph language pack '{pack.language}' requires schema_version='1.1' "
                        f"(got '{pack.schema_version}')."
                    ),
                )
            )
        elif pack.schema_version != graph.schema_version:
            issues.append(
                ValidationIssue(
                    severity="warning",
                    code="SCHEMA_VERSION_MISMATCH",
                    message=(
                        f"Language pack '{pack.language}' schema_version '{pack.schema_version}' "
                        f"differs from graph schema_version '{graph.schema_version}'."
                    ),
                )
            )

        if graph.content_kind == "math_graph" and graph.math_spec is not None:
            graph_part_ids = {p.id for p in graph.math_spec.points} | set(MATH_AXIS_IDS)
            required_part_ids = {p.id for p in graph.math_spec.points} | set(MATH_AXIS_IDS)
            graph_link_ids = {s.id for s in graph.math_spec.segments}
            directed_pairs = {(s.from_point_id, s.to_point_id) for s in graph.math_spec.segments}
        else:
            graph_part_ids = {p.id for p in graph.parts}
            required_part_ids = graph_part_ids
            graph_link_ids = {l.id for l in graph.links}
            directed_pairs = {(l.from_part_id, l.to_part_id) for l in graph.links}

        missing_parts = sorted(required_part_ids - set(pack.parts.keys()))
        extra_parts = sorted(set(pack.parts.keys()) - graph_part_ids)
        missing_links = sorted(graph_link_ids - set(pack.links.keys()))
        extra_links = sorted(set(pack.links.keys()) - graph_link_ids)

        for pid in missing_parts:
            issues.append(
                ValidationIssue(
                    severity="error",
                    code="MISSING_PART_TEXT",
                    target_id=pid,
                    message=f"Language pack '{pack.language}' is missing text for part '{pid}'.",
                )
            )
        for pid in extra_parts:
            issues.append(
                ValidationIssue(
                    severity="error",
                    code="UNKNOWN_PART_TEXT",
                    target_id=pid,
                    message=f"Language pack '{pack.language}' has text for unknown part '{pid}'.",
                )
            )
        for lid in missing_links:
            issues.append(
                ValidationIssue(
                    severity="error",
                    code="MISSING_LINK_TEXT",
                    target_id=lid,
                    message=f"Language pack '{pack.language}' is missing text for link '{lid}'.",
                )
            )
        for lid in extra_links:
            issues.append(
                ValidationIssue(
                    severity="error",
                    code="UNKNOWN_LINK_TEXT",
                    target_id=lid,
                    message=f"Language pack '{pack.language}' has text for unknown link '{lid}'.",
                )
            )

        for item in pack.quiz:
            if item.revisit_link_id and item.revisit_link_id not in graph_link_ids:
                issues.append(
                    ValidationIssue(
                        severity="error",
                        code="BAD_REVISIT_LINK",
                        target_id=item.id,
                        message=f"Quiz item '{item.id}' revisit_link_id '{item.revisit_link_id}' does not exist.",
                    )
                )
            if item.revisit_part_id and item.revisit_part_id not in graph_part_ids:
                issues.append(
                    ValidationIssue(
                        severity="error",
                        code="BAD_REVISIT_PART",
                        target_id=item.id,
                        message=f"Quiz item '{item.id}' revisit_part_id '{item.revisit_part_id}' does not exist.",
                    )
                )
            for pid in item.expected_order:
                if graph.content_kind == "math_graph" and pid in MATH_AXIS_IDS:
                    issues.append(
                        ValidationIssue(
                            severity="error",
                            code="AXIS_ID_IN_ORDERING_QUIZ",
                            target_id=item.id,
                            message=(
                                f"Quiz item '{item.id}' expected_order must reference plotted points only, "
                                f"not axis ID '{pid}'."
                            ),
                        )
                    )
                elif pid not in graph_part_ids:
                    issues.append(
                        ValidationIssue(
                            severity="error",
                            code="BAD_ORDER_PART",
                            target_id=item.id,
                            message=f"Quiz item '{item.id}' expected_order contains unknown part '{pid}'.",
                        )
                    )
            if item.question_type == "ordering" and len(item.expected_order) >= 2:
                for src, dst in zip(item.expected_order, item.expected_order[1:]):
                    if src in graph_part_ids and dst in graph_part_ids and (src, dst) not in directed_pairs:
                        issues.append(
                            ValidationIssue(
                                severity="warning",
                                code="ORDERING_STEP_NOT_LINKED",
                                target_id=item.id,
                                message=(
                                    f"Quiz item '{item.id}' ordering step '{src}' -> '{dst}' "
                                    "has no direct link in the graph."
                                ),
                            )
                        )

        # AUDIT-02: enforce mandatory human graph approval & hash integrity on approved packs.
        graph_hash = compute_graph_hash(graph)
        if pack.review.status == "approved":
            if graph.structure_review.status != "approved":
                issues.append(
                    ValidationIssue(
                        severity="error",
                        code="GRAPH_NOT_APPROVED",
                        message=(
                            f"Approved language pack '{pack.language}' cannot be paired with "
                            f"unapproved graph (status='{graph.structure_review.status}')."
                        ),
                    )
                )
            elif graph.structure_review.content_hash != graph_hash:
                issues.append(
                    ValidationIssue(
                        severity="error",
                        code="STALE_STRUCTURE_APPROVAL",
                        message="Linked graph was modified after teacher approval. Re-approval is required.",
                    )
                )
            elif graph.content_kind == "math_graph":
                # AUDIT-10: also block approved math language pack when graph review flags remain unresolved.
                issues.extend(_collect_unresolved_math_review_errors(graph))
            else:
                # NEW-03: also block approved science language pack when graph review flags remain unresolved.
                issues.extend(_collect_unresolved_science_review_errors(graph))

        if pack.linked_graph_hash and pack.linked_graph_hash != graph_hash:
            severity = "error" if pack.review.status == "approved" else "warning"
            issues.append(
                ValidationIssue(
                    severity=severity,
                    code="GRAPH_HASH_MISMATCH",
                    message="Language pack was generated from an older graph version. Review & update required.",
                )
            )
        elif not pack.linked_graph_hash:
            severity = "error" if pack.review.status == "approved" else "warning"
            issues.append(
                ValidationIssue(
                    severity=severity,
                    code="MISSING_LINKED_GRAPH_HASH",
                    message="Language pack is missing linked_graph_hash.",
                )
            )
    elif pack.review.status == "approved":
        issues.append(
            ValidationIssue(
                severity="warning",
                code="GRAPH_REQUIRED_FOR_APPROVAL_CHECK",
                message=(
                    f"Language pack '{pack.language}' is marked approved, but no graph was supplied "
                    "to verify graph approval and linked_graph_hash."
                ),
            )
        )

    present_quiz_types = {q.question_type for q in pack.quiz}
    for qtype in REQUIRED_QUIZ_TYPES:
        if qtype not in present_quiz_types:
            issues.append(
                ValidationIssue(
                    severity="warning",
                    code="MISSING_QUIZ_TYPE",
                    message=f"Language pack '{pack.language}' has no '{qtype}' quiz question yet.",
                )
            )

    current_hash = compute_language_pack_hash(pack)
    if pack.review.status == "approved" and pack.review.content_hash != current_hash:
        issues.append(
            ValidationIssue(
                severity="error",
                code="STALE_LANGUAGE_APPROVAL",
                message=f"Language pack '{pack.language}' was edited after approval. Re-approval is required.",
            )
        )
    elif pack.review.status != "approved":
        issues.append(
            ValidationIssue(
                severity="info",
                code="LANGUAGE_PACK_NOT_APPROVED",
                message=(
                    f"Language pack '{pack.language}' status is '{pack.review.status}' "
                    f"(is_dev_draft_only={pack.review.is_dev_draft_only})."
                ),
            )
        )

    missing_audio = sum(
        1
        for section_audio in (
            [pack.overview.audio_file]
            + [p.audio_file for p in pack.parts.values()]
            + [l.audio_file for l in pack.links.values()]
            + [q.audio_file for q in pack.quiz]
        )
        if not section_audio
    )
    if missing_audio:
        issues.append(
            ValidationIssue(
                severity="info",
                code="AUDIO_CLIPS_PENDING",
                message=f"{missing_audio} item(s) in '{pack.language}' do not yet have recorded audio_file paths.",
            )
        )

    return _build_report(issues)


def validate_language_pack_dict(
    data: dict[str, Any],
    graph: DiagramGraph | None = None,
) -> tuple[LanguagePack | None, ValidationReport]:
    """Validate raw JSON dict against LanguagePack, converting Pydantic errors cleanly."""
    try:
        pack = LanguagePack.model_validate(data)
    except ValidationError as exc:
        issues = [
            ValidationIssue(
                severity="error",
                code="SCHEMA_ERROR",
                target_id=".".join(str(p) for p in err["loc"]) or None,
                message=err["msg"],
            )
            for err in exc.errors()
        ]
        return None, _build_report(issues)
    return pack, validate_language_pack(pack, graph=graph)


def load_and_validate_graph_file(path: Path) -> tuple[DiagramGraph | None, ValidationReport]:
    data = json.loads(path.read_text(encoding="utf-8"))
    return validate_graph_dict(data)


def load_and_validate_language_pack_file(
    path: Path,
    graph: DiagramGraph | None = None,
) -> tuple[LanguagePack | None, ValidationReport]:
    data = json.loads(path.read_text(encoding="utf-8"))
    return validate_language_pack_dict(data, graph=graph)


def _cli() -> int:
    import sys

    if len(sys.argv) < 2:
        print("Usage: python -m pipeline.validator <graph.json> [lang_pack.json ...]")
        return 2

    graph_path = Path(sys.argv[1])
    graph, graph_report = load_and_validate_graph_file(graph_path)
    img_issue = None
    if graph is not None:
        candidate_img = Path(__file__).resolve().parents[1] / "data" / "raw_scans" / graph.image.filename
        img_issue = verify_source_image_checksum(graph, candidate_img)
    print(f"[GRAPH] {graph_path.name}: valid={graph_report.valid} "
          f"errors={graph_report.error_count} warnings={graph_report.warning_count} "
          f"info={graph_report.info_count} has_cycle={graph_report.has_cycle}")
    for issue in graph_report.issues:
        print(f"  - [{issue.severity}] {issue.code}: {issue.message}")
    if img_issue is not None:
        print(f"  - [{img_issue.severity}] {img_issue.code}: {img_issue.message}")

    ok = graph_report.valid and not (img_issue and img_issue.severity == "error")
    for lp_arg in sys.argv[2:]:
        lp_path = Path(lp_arg)
        _, lp_report = load_and_validate_language_pack_file(lp_path, graph=graph)
        print(f"[PACK]  {lp_path.name}: valid={lp_report.valid} "
              f"errors={lp_report.error_count} warnings={lp_report.warning_count} "
              f"info={lp_report.info_count}")
        for issue in lp_report.issues:
            print(f"  - [{issue.severity}] {issue.code}: {issue.message}")
        ok = ok and lp_report.valid
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(_cli())
