"""Accuracy and spatial evaluation metrics for Phase 2 (science & math graphs).

Science metrics (AUDIT-14):
- Node precision, recall, F1, missed, and invented nodes.
- Directed link precision, recall, F1, missed, invented, and reversed links.
- Human correction count.
- Supplementary (non-blocking): normalized centre-point distance error and bbox IoU.

Math metrics:
- Axis-label accuracy, scale/unit correctness, point precision/recall/F1, numeric MAE & max error,
  trend accuracy, and human correction count.

Reproducible provenance (AUDIT-19):
- model_name, prompt_version, stage ('initial_ai_raw' vs 'post_teacher_review'),
  reference_graph_hash, extracted_graph_hash, and source_image_sha256.
"""

from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any, Literal

from pydantic import BaseModel, Field

from .hashing import compute_graph_hash
from .schemas import DiagramGraph


EvalStage = Literal["initial_ai_raw", "post_teacher_review"]


def _safe_div(num: float, den: float) -> float:
    return round(num / den, 4) if den > 0 else 0.0


def _prf1(matched: int, extracted_total: int, reference_total: int) -> tuple[float, float, float]:
    precision = _safe_div(matched, extracted_total)
    recall = _safe_div(matched, reference_total)
    f1 = round(2 * precision * recall / (precision + recall), 4) if (precision + recall) > 0 else 0.0
    return precision, recall, f1


def _to_norm_point(
    x: float, y: float, mode: str, width: int | None, height: int | None
) -> tuple[float, float]:
    if mode == "pixel" and width and height:
        return x / float(width), y / float(height)
    return x, y


def _to_norm_bbox(
    bbox: list[float], mode: str, width: int | None, height: int | None
) -> tuple[float, float, float, float]:
    x1, y1, x2, y2 = bbox
    if mode == "pixel" and width and height:
        return x1 / width, y1 / height, x2 / width, y2 / height
    return x1, y1, x2, y2


def compute_iou(
    box_a: tuple[float, float, float, float],
    box_b: tuple[float, float, float, float],
) -> float:
    """Compute Intersection over Union for two [x1, y1, x2, y2] boxes."""
    ix1 = max(box_a[0], box_b[0])
    iy1 = max(box_a[1], box_b[1])
    ix2 = min(box_a[2], box_b[2])
    iy2 = min(box_a[3], box_b[3])
    inter = max(0.0, ix2 - ix1) * max(0.0, iy2 - iy1)
    area_a = max(0.0, box_a[2] - box_a[0]) * max(0.0, box_a[3] - box_a[1])
    area_b = max(0.0, box_b[2] - box_b[0]) * max(0.0, box_b[3] - box_b[1])
    union = area_a + area_b - inter
    return round(inter / union, 4) if union > 0 else 0.0


class ScienceEvalReport(BaseModel):
    """Evaluation report comparing an extracted science DiagramGraph against reference."""

    diagram_id: str
    stage: EvalStage = "initial_ai_raw"
    model_name: str | None = None
    prompt_version: str | None = None
    reference_graph_hash: str = ""
    extracted_graph_hash: str = ""
    source_image_sha256: str | None = None
    # Node-level metrics (AUDIT-14)
    matched_parts: list[str] = Field(default_factory=list)
    missed_parts: list[str] = Field(default_factory=list)
    invented_parts: list[str] = Field(default_factory=list)
    node_precision: float = 0.0
    node_recall: float = 0.0
    node_f1: float = 0.0
    # Link-level topology metrics (preserved)
    matched_links: list[list[str]] = Field(default_factory=list)
    missed_links: list[list[str]] = Field(default_factory=list)
    invented_links: list[list[str]] = Field(default_factory=list)
    reversed_links: list[list[str]] = Field(default_factory=list)
    link_precision: float = 0.0
    link_recall: float = 0.0
    link_f1: float = 0.0
    # Relation-type-aware link metrics
    typed_matched_links: list[list[str]] = Field(default_factory=list)
    typed_missed_links: list[list[str]] = Field(default_factory=list)
    typed_invented_links: list[list[str]] = Field(default_factory=list)
    mismatched_relation_type_links: list[dict[str, Any]] = Field(default_factory=list)
    typed_link_precision: float = 0.0
    typed_link_recall: float = 0.0
    typed_link_f1: float = 0.0
    human_correction_count: int = 0
    metadata_change_count: int = 0
    # Supplementary non-blocking spatial metrics
    mean_center_distance_error: float | None = None
    max_center_distance_error: float | None = None
    per_part_center_error: dict[str, float] = Field(default_factory=dict)
    mean_iou: float | None = None
    per_part_iou: dict[str, float] = Field(default_factory=dict)


class MathEvalReport(BaseModel):
    """Evaluation report comparing an extracted math_graph against reference."""

    diagram_id: str
    stage: EvalStage = "initial_ai_raw"
    model_name: str | None = None
    prompt_version: str | None = None
    reference_graph_hash: str = ""
    extracted_graph_hash: str = ""
    source_image_sha256: str | None = None
    axis_label_accuracy: float
    x_scale_correct: bool
    y_scale_correct: bool
    matched_points: int
    missed_points: int
    invented_points: int
    point_precision: float
    point_recall: float
    point_f1: float
    mean_abs_error_x: float | None = None
    max_abs_error_x: float | None = None
    mean_abs_error_y: float | None = None
    max_abs_error_y: float | None = None
    # Explicit separation of raw unsnapped CV error vs. snapped value error
    raw_mean_abs_error_y: float | None = None
    raw_max_abs_error_y: float | None = None
    snapped_mean_abs_error_y: float | None = None
    snapped_max_abs_error_y: float | None = None
    snapping_applied: bool = False
    snap_step_used: float | None = None
    metrics_note: str | None = None
    trend_accuracy: float | None = None
    human_correction_count: int = 0
    metadata_change_count: int = 0


def evaluate_science_extraction(
    extracted: DiagramGraph,
    reference: DiagramGraph,
    *,
    stage: EvalStage = "initial_ai_raw",
    model_name: str | None = None,
    prompt_version: str | None = None,
    raw_before_review: DiagramGraph | None = None,
) -> ScienceEvalReport:
    """Compare extracted vs. reference science_diagram nodes, links, and spatial geometry."""
    if extracted.content_kind != "science_diagram" or reference.content_kind != "science_diagram":
        raise ValueError("Both graphs must have content_kind='science_diagram'.")

    ext_parts = {p.id.lower(): p for p in extracted.parts}
    ref_parts = {p.id.lower(): p for p in reference.parts}

    matched_parts = sorted(set(ext_parts) & set(ref_parts))
    missed_parts = sorted(set(ref_parts) - set(ext_parts))
    invented_parts = sorted(set(ext_parts) - set(ref_parts))
    node_precision, node_recall, node_f1 = _prf1(len(matched_parts), len(ext_parts), len(ref_parts))

    ext_edges = {(l.from_part_id.lower(), l.to_part_id.lower()) for l in extracted.links}
    ref_edges = {(l.from_part_id.lower(), l.to_part_id.lower()) for l in reference.links}

    matched = ext_edges & ref_edges
    missed_raw = ref_edges - ext_edges
    extra_raw = ext_edges - ref_edges

    reversed_edges = {(u, v) for (u, v) in extra_raw if (v, u) in missed_raw}
    missed_only = {(u, v) for (u, v) in missed_raw if (v, u) not in reversed_edges}
    invented_only = extra_raw - reversed_edges

    precision, recall, f1 = _prf1(len(matched), len(ext_edges), len(ref_edges))

    ext_typed = {
        (l.from_part_id.lower(), l.to_part_id.lower(), l.relation_type.lower())
        for l in extracted.links
    }
    ref_typed = {
        (l.from_part_id.lower(), l.to_part_id.lower(), l.relation_type.lower())
        for l in reference.links
    }
    typed_matched = ext_typed & ref_typed
    typed_missed = ref_typed - ext_typed
    typed_invented = ext_typed - ref_typed
    typed_precision, typed_recall, typed_f1 = _prf1(
        len(typed_matched), len(ext_typed), len(ref_typed)
    )
    mismatched_rel_types: list[dict[str, Any]] = []
    for u, v in sorted(matched):
        exp_types = sorted({rt for ru, rv, rt in ref_typed if ru == u and rv == v})
        got_types = sorted({rt for eu, ev, rt in ext_typed if eu == u and ev == v})
        if exp_types != got_types:
            mismatched_rel_types.append({
                "from_part_id": u,
                "to_part_id": v,
                "expected_relation_types": exp_types,
                "extracted_relation_types": got_types,
            })

    per_part_err: dict[str, float] = {}
    per_part_iou: dict[str, float] = {}
    for pid in matched_parts:
        ep, rp = ext_parts[pid], ref_parts[pid]
        if ep.x is not None and ep.y is not None and rp.x is not None and rp.y is not None:
            ex, ey = _to_norm_point(ep.x, ep.y, extracted.image.coordinate_mode, extracted.image.width, extracted.image.height)
            rx, ry = _to_norm_point(rp.x, rp.y, reference.image.coordinate_mode, reference.image.width, reference.image.height)
            per_part_err[pid] = round(math.hypot(ex - rx, ey - ry), 4)
        if ep.bbox is not None and rp.bbox is not None:
            eb = _to_norm_bbox(ep.bbox, extracted.image.coordinate_mode, extracted.image.width, extracted.image.height)
            rb = _to_norm_bbox(rp.bbox, reference.image.coordinate_mode, reference.image.width, reference.image.height)
            per_part_iou[pid] = compute_iou(eb, rb)

    mean_err = round(sum(per_part_err.values()) / len(per_part_err), 4) if per_part_err else None
    max_err = max(per_part_err.values()) if per_part_err else None
    mean_iou = round(sum(per_part_iou.values()) / len(per_part_iou), 4) if per_part_iou else None

    baseline_for_edits = raw_before_review if raw_before_review is not None else extracted
    comparison_target = extracted if raw_before_review is not None else reference
    corrections = count_human_corrections(baseline_for_edits, comparison_target)
    metadata_changes = count_metadata_changes(baseline_for_edits, comparison_target)

    return ScienceEvalReport(
        diagram_id=reference.diagram_id,
        stage=stage,
        model_name=model_name,
        prompt_version=prompt_version,
        reference_graph_hash=compute_graph_hash(reference),
        extracted_graph_hash=compute_graph_hash(extracted),
        source_image_sha256=extracted.image.sha256 or reference.image.sha256,
        matched_parts=matched_parts,
        missed_parts=missed_parts,
        invented_parts=invented_parts,
        node_precision=node_precision,
        node_recall=node_recall,
        node_f1=node_f1,
        matched_links=[list(e) for e in sorted(matched)],
        missed_links=[list(e) for e in sorted(missed_only)],
        invented_links=[list(e) for e in sorted(invented_only)],
        reversed_links=[list(e) for e in sorted(reversed_edges)],
        link_precision=precision,
        link_recall=recall,
        link_f1=f1,
        typed_matched_links=[list(e) for e in sorted(typed_matched)],
        typed_missed_links=[list(e) for e in sorted(typed_missed)],
        typed_invented_links=[list(e) for e in sorted(typed_invented)],
        mismatched_relation_type_links=mismatched_rel_types,
        typed_link_precision=typed_precision,
        typed_link_recall=typed_recall,
        typed_link_f1=typed_f1,
        human_correction_count=corrections,
        metadata_change_count=metadata_changes,
        mean_center_distance_error=mean_err,
        max_center_distance_error=max_err,
        per_part_center_error=per_part_err,
        mean_iou=mean_iou,
        per_part_iou=per_part_iou,
    )


def evaluate_math_extraction(
    extracted: DiagramGraph,
    reference: DiagramGraph,
    *,
    x_tol: float = 0.1,
    y_tol: float = 1.0,
    stage: EvalStage = "initial_ai_raw",
    model_name: str | None = None,
    prompt_version: str | None = None,
    raw_before_review: DiagramGraph | None = None,
    snap_step_used: float | None = None,
    snapping_applied: bool | None = None,
    metrics_note: str | None = None,
) -> MathEvalReport:
    """Compare extracted vs. reference math_graph axes, scale, points, errors, and trends.

    Always computes raw unsnapped CV errors directly from ``image_y`` and calibration anchors
    alongside any snapped stored ``math_y`` errors so snapping never hides CV offset.
    """
    if extracted.content_kind != "math_graph" or reference.content_kind != "math_graph":
        raise ValueError("Both graphs must have content_kind='math_graph'.")
    assert extracted.math_spec is not None and reference.math_spec is not None
    es, rs = extracted.math_spec, reference.math_spec

    label_checks = [
        es.axes.x.label_key == rs.axes.x.label_key,
        es.axes.y.label_key == rs.axes.y.label_key,
        (es.axes.x.unit or "").lower() == (rs.axes.x.unit or "").lower(),
        (es.axes.y.unit or "").lower() == (rs.axes.y.unit or "").lower(),
    ]
    axis_label_acc = round(sum(label_checks) / len(label_checks), 4)

    x_scale_ok = (
        es.axes.x.min == rs.axes.x.min
        and es.axes.x.max == rs.axes.x.max
        and es.axes.x.tick_spacing == rs.axes.x.tick_spacing
        and es.axes.x.tick_values == rs.axes.x.tick_values
    )
    y_scale_ok = (
        es.axes.y.min == rs.axes.y.min
        and es.axes.y.max == rs.axes.y.max
        and es.axes.y.tick_spacing == rs.axes.y.tick_spacing
        and es.axes.y.tick_values == rs.axes.y.tick_values
    )

    # Compute raw unsnapped CV math_y directly from image_y + calibration anchors
    cy = es.calibration.y
    y_span_img = cy.anchor_2.image_y - cy.anchor_1.image_y
    raw_y_by_id: dict[str, float] = {}
    if abs(y_span_img) > 1e-12:
        for ep in es.points:
            if ep.image_y is None:
                continue
            raw_y_by_id[ep.id] = cy.anchor_1.math_value + (
                (ep.image_y - cy.anchor_1.image_y) / y_span_img
            ) * (cy.anchor_2.math_value - cy.anchor_1.math_value)

    # Greedy 1-to-1 matching by (math_x, math_y) closeness within tolerances
    unmatched_ext = list(es.points)
    matched_pairs: list[tuple[Any, Any]] = []
    dx_errors: list[float] = []
    dy_errors: list[float] = []
    raw_dy_errors: list[float] = []
    any_diff_from_raw = False

    for rp in rs.points:
        best_idx = None
        best_dist = float("inf")
        for idx, ep in enumerate(unmatched_ext):
            ex = abs(ep.math_x - rp.math_x)
            ey = abs(ep.math_y - rp.math_y)
            if ex <= x_tol and ey <= y_tol:
                dist = (ex / max(x_tol, 1e-9)) + (ey / max(y_tol, 1e-9))
                if dist < best_dist:
                    best_dist = dist
                    best_idx = idx
        if best_idx is not None:
            ep = unmatched_ext.pop(best_idx)
            matched_pairs.append((ep, rp))
            dx_errors.append(abs(ep.math_x - rp.math_x))
            dy_errors.append(abs(ep.math_y - rp.math_y))
            if ep.id in raw_y_by_id:
                raw_y = raw_y_by_id[ep.id]
                raw_dy_errors.append(abs(raw_y - rp.math_y))
                if abs(raw_y - ep.math_y) > 1e-3:
                    any_diff_from_raw = True

    matched_n = len(matched_pairs)
    missed_n = len(rs.points) - matched_n
    invented_n = len(unmatched_ext)
    p_prec, p_rec, p_f1 = _prf1(matched_n, len(es.points), len(rs.points))

    # Trend accuracy across segments whose endpoints match reference points
    ext_to_ref_id = {ep.id: rp.id for ep, rp in matched_pairs}
    ref_seg_trends = {(s.from_point_id, s.to_point_id): s.trend for s in rs.segments}
    trend_hits = 0
    trend_total = 0
    for seg in es.segments:
        r_from = ext_to_ref_id.get(seg.from_point_id)
        r_to = ext_to_ref_id.get(seg.to_point_id)
        if r_from and r_to and (r_from, r_to) in ref_seg_trends:
            trend_total += 1
            if seg.trend == ref_seg_trends[(r_from, r_to)]:
                trend_hits += 1

    baseline_for_edits = raw_before_review if raw_before_review is not None else extracted
    comparison_target = extracted if raw_before_review is not None else reference
    corrections = count_human_corrections(baseline_for_edits, comparison_target)
    metadata_changes = count_metadata_changes(baseline_for_edits, comparison_target)

    snapped_flag = bool(snapping_applied) if snapping_applied is not None else any_diff_from_raw
    raw_mae_y = round(sum(raw_dy_errors) / len(raw_dy_errors), 4) if raw_dy_errors else None
    raw_max_y = round(max(raw_dy_errors), 4) if raw_dy_errors else None
    stored_mae_y = round(sum(dy_errors) / len(dy_errors), 4) if dy_errors else None
    stored_max_y = round(max(dy_errors), 4) if dy_errors else None
    note = metrics_note
    if note is None and snapped_flag and raw_mae_y is not None:
        note = (
            f"Raw unsnapped CV error (mean={raw_mae_y}, max={raw_max_y}) differs from stored "
            f"snapped error (mean={stored_mae_y}, max={stored_max_y})."
        )

    return MathEvalReport(
        diagram_id=reference.diagram_id,
        stage=stage,
        model_name=model_name,
        prompt_version=prompt_version,
        reference_graph_hash=compute_graph_hash(reference),
        extracted_graph_hash=compute_graph_hash(extracted),
        source_image_sha256=extracted.image.sha256 or reference.image.sha256,
        axis_label_accuracy=axis_label_acc,
        x_scale_correct=x_scale_ok,
        y_scale_correct=y_scale_ok,
        matched_points=matched_n,
        missed_points=missed_n,
        invented_points=invented_n,
        point_precision=p_prec,
        point_recall=p_rec,
        point_f1=p_f1,
        mean_abs_error_x=round(sum(dx_errors) / len(dx_errors), 4) if dx_errors else None,
        max_abs_error_x=round(max(dx_errors), 4) if dx_errors else None,
        mean_abs_error_y=stored_mae_y,
        max_abs_error_y=stored_max_y,
        raw_mean_abs_error_y=raw_mae_y,
        raw_max_abs_error_y=raw_max_y,
        snapped_mean_abs_error_y=stored_mae_y if snapped_flag else None,
        snapped_max_abs_error_y=stored_max_y if snapped_flag else None,
        snapping_applied=snapped_flag,
        snap_step_used=snap_step_used,
        metrics_note=note,
        trend_accuracy=round(trend_hits / trend_total, 4) if trend_total > 0 else None,
        human_correction_count=corrections,
        metadata_change_count=metadata_changes,
    )


_REVIEW_METADATA_FIELDS = frozenset(
    {"confidence", "needs_attention", "uncertainty_note", "needs_human_review"}
)


def _strip_review_metadata(data: dict[str, Any]) -> dict[str, Any]:
    return {k: v for k, v in data.items() if k not in _REVIEW_METADATA_FIELDS}


def _extract_review_metadata(data: dict[str, Any]) -> dict[str, Any]:
    return {k: v for k, v in data.items() if k in _REVIEW_METADATA_FIELDS}


def _count_diff_by_id(
    raw_items: list[Any],
    rev_items: list[Any],
    *,
    metadata_only: bool,
) -> int:
    transform = _extract_review_metadata if metadata_only else _strip_review_metadata
    raw_map = {item.id: transform(item.model_dump()) for item in raw_items}
    rev_map = {item.id: transform(item.model_dump()) for item in rev_items}
    return sum(1 for key in set(raw_map) | set(rev_map) if raw_map.get(key) != rev_map.get(key))


def count_human_corrections(raw_draft: DiagramGraph, reviewed: DiagramGraph) -> int:
    """Count semantic content/calibration/route edits, excluding review/confidence metadata."""
    edits = 0
    if raw_draft.guided_route.model_dump() != reviewed.guided_route.model_dump():
        edits += 1

    if raw_draft.content_kind == "science_diagram" and reviewed.content_kind == "science_diagram":
        edits += _count_diff_by_id(raw_draft.parts, reviewed.parts, metadata_only=False)
        edits += _count_diff_by_id(raw_draft.links, reviewed.links, metadata_only=False)
        return edits

    if raw_draft.math_spec and reviewed.math_spec:
        rs, vs = raw_draft.math_spec, reviewed.math_spec
        if _strip_review_metadata(rs.axes.x.model_dump()) != _strip_review_metadata(vs.axes.x.model_dump()):
            edits += 1
        if _strip_review_metadata(rs.axes.y.model_dump()) != _strip_review_metadata(vs.axes.y.model_dump()):
            edits += 1
        if rs.calibration.model_dump() != vs.calibration.model_dump():
            edits += 1
        if _strip_review_metadata(rs.variable_relationship.model_dump()) != _strip_review_metadata(
            vs.variable_relationship.model_dump()
        ):
            edits += 1
        edits += _count_diff_by_id(rs.points, vs.points, metadata_only=False)
        edits += _count_diff_by_id(rs.segments, vs.segments, metadata_only=False)
    return edits


def count_metadata_changes(raw_draft: DiagramGraph, reviewed: DiagramGraph) -> int:
    """Count extraction/review metadata differences (confidence, flags, uncertainty notes)."""
    changes = 0
    if raw_draft.content_kind == "science_diagram" and reviewed.content_kind == "science_diagram":
        changes += _count_diff_by_id(raw_draft.parts, reviewed.parts, metadata_only=True)
        changes += _count_diff_by_id(raw_draft.links, reviewed.links, metadata_only=True)
        return changes

    if raw_draft.math_spec and reviewed.math_spec:
        rs, vs = raw_draft.math_spec, reviewed.math_spec
        if _extract_review_metadata(rs.axes.x.model_dump()) != _extract_review_metadata(vs.axes.x.model_dump()):
            changes += 1
        if _extract_review_metadata(rs.axes.y.model_dump()) != _extract_review_metadata(vs.axes.y.model_dump()):
            changes += 1
        if _extract_review_metadata(rs.variable_relationship.model_dump()) != _extract_review_metadata(
            vs.variable_relationship.model_dump()
        ):
            changes += 1
        changes += _count_diff_by_id(rs.points, vs.points, metadata_only=True)
        changes += _count_diff_by_id(rs.segments, vs.segments, metadata_only=True)
    return changes


def save_eval_report(report: ScienceEvalReport | MathEvalReport, output_path: Path) -> None:
    """Persist an evaluation report JSON file cleanly."""
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(
        json.dumps(report.model_dump(mode="json"), indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
