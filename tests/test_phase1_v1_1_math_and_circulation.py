"""Phase 1 (v1.1) tests: human_blood_circulation reference, math_graph schema/validator, and hash parity."""

from __future__ import annotations

import copy
import json
from pathlib import Path

import pytest
from pydantic import ValidationError

from pipeline.hashing import compute_graph_hash, compute_language_pack_hash
from pipeline.schemas import DiagramGraph, LanguagePack
from pipeline.validator import (
    load_and_validate_graph_file,
    load_and_validate_language_pack_file,
    validate_graph_dict,
    validate_language_pack,
)


REPO_ROOT = Path(__file__).resolve().parents[1]
REF_DIR = REPO_ROOT / "lessons" / "reference"
BLOOD_GRAPH = REF_DIR / "human_blood_circulation.graph.json"
BLOOD_EN = REF_DIR / "human_blood_circulation.en.json"
BLOOD_TA = REF_DIR / "human_blood_circulation.ta.json"


def _sample_math_graph_dict() -> dict:
    """Synthetic unit-test linear Cartesian graph (not a textbook lesson!)."""
    return {
        "schema_version": "1.1",
        "content_kind": "math_graph",
        "diagram_id": "sample_linear_test",
        "diagram_type": "linear_cartesian",
        "source": {
            "textbook": "Unit test fixture only (not NCERT data)",
            "edition": "TEST",
            "chapter": "TEST",
            "figure_number": "TEST",
            "page_number": "TEST",
            "attribution": "Synthetic fixture for schema/validator testing only.",
        },
        "image": {
            "filename": "sample_linear.png",
            "width": 1000,
            "height": 1000,
            "coordinate_mode": "normalized",
        },
        "parts": [],
        "links": [],
        "math_spec": {
            "graph_type": "linear_cartesian",
            "graph_title": "Sample y = x + 1",
            "axes": {
                "x": {
                    "label_key": "x_axis",
                    "min": -4,
                    "max": 4,
                    "unit": "units",
                    "direction": "left_to_right",
                    "origin_visible": True,
                    "tick_values": [-4, -2, 0, 2, 4],
                    "scale_type": "linear",
                    "tick_spacing": 2,
                    "uncertainty_note": None,
                },
                "y": {
                    "label_key": "y_axis",
                    "min": -4,
                    "max": 6,
                    "unit": "units",
                    "direction": "bottom_to_top",
                    "origin_visible": True,
                    "tick_values": [-4, -2, 0, 2, 4, 6],
                    "scale_type": "linear",
                    "tick_spacing": 2,
                    "uncertainty_note": None,
                },
            },
            "calibration": {
                # X: [0.1, 0.9] -> [-4, 4] (slope 10 units per normalized 1.0)
                "x": {
                    "anchor_1": {"image_x": 0.1, "image_y": 0.5, "math_value": -4},
                    "anchor_2": {"image_x": 0.9, "image_y": 0.5, "math_value": 4},
                    "tolerance": 0.05,
                },
                # Y (top-left origin): image_y=0.9 -> -4, image_y=0.1 -> 6
                "y": {
                    "anchor_1": {"image_x": 0.5, "image_y": 0.9, "math_value": -4},
                    "anchor_2": {"image_x": 0.5, "image_y": 0.1, "math_value": 6},
                    "tolerance": 0.05,
                },
            },
            "points": [
                # (-2, -1): img_x=0.3, img_y=0.9 - (3/10)*0.8 = 0.66
                {
                    "id": "p1",
                    "image_x": 0.3,
                    "image_y": 0.66,
                    "bbox": [0.28, 0.64, 0.32, 0.68],
                    "math_x": -2.0,
                    "math_y": -1.0,
                },
                # (0, 1): img_x=0.5, img_y=0.9 - (5/10)*0.8 = 0.5
                {
                    "id": "p2",
                    "image_x": 0.5,
                    "image_y": 0.5,
                    "bbox": None,
                    "math_x": 0.0,
                    "math_y": 1.0,
                },
                # (2, 3): img_x=0.7, img_y=0.9 - (7/10)*0.8 = 0.34
                {
                    "id": "p3",
                    "image_x": 0.7,
                    "image_y": 0.34,
                    "bbox": [0.68, 0.32, 0.72, 0.36],
                    "math_x": 2.0,
                    "math_y": 3.0,
                },
            ],
            "segments": [
                {
                    "id": "s1",
                    "from_point_id": "p1",
                    "to_point_id": "p2",
                    "trend": "increasing",
                    "intercept_note": "y-intercept at (0, 1)",
                },
                {
                    "id": "s2",
                    "from_point_id": "p2",
                    "to_point_id": "p3",
                    "trend": "increasing",
                    "intercept_note": None,
                },
            ],
            "variable_relationship": {
                "description_key": "linear_y_equals_x_plus_1",
                "needs_human_review": True,
            },
        },
        "guided_route": {
            "part_ids": ["x_axis", "y_axis", "p1", "p2", "p3"],
            "link_ids": ["s1", "s2"],
            "is_cycle": False,
        },
        "structure_review": {
            "status": "draft",
            "reviewer_name": None,
            "reviewed_at": None,
            "notes": "Synthetic test fixture.",
            "content_hash": "",
        },
    }


def _sample_math_lang_pack(graph: DiagramGraph) -> dict:
    g_hash = compute_graph_hash(graph)
    return {
        "schema_version": "1.1",
        "diagram_id": graph.diagram_id,
        "language": "en",
        "linked_graph_hash": g_hash,
        "overview": {
            "title": "Sample linear graph",
            "summary": "Unit test fixture.",
            "part_count_text": "Two axes and three points.",
            "audio_file": None,
        },
        "parts": {
            "x_axis": {"label": "X axis", "english_term": "X axis", "explanation": "Horizontal axis."},
            "y_axis": {"label": "Y axis", "english_term": "Y axis", "explanation": "Vertical axis."},
            "p1": {"label": "(-2, -1)", "english_term": "Point p1", "explanation": "x is -2, y is -1."},
            "p2": {"label": "(0, 1)", "english_term": "Y-intercept", "explanation": "x is 0, y is 1."},
            "p3": {"label": "(2, 3)", "english_term": "Point p3", "explanation": "x is 2, y is 3."},
        },
        "links": {
            "s1": {"label": "rises to", "explanation": "Y increases from -1 to 1 as X increases from -2 to 0."},
            "s2": {"label": "rises to", "explanation": "Y increases from 1 to 3 as X increases from 0 to 2."},
        },
        "quiz": [
            {
                "id": "q_direct",
                "question_type": "direct",
                "prompt": "What is Y when X is 0?",
                "options": [{"id": "a", "text": "1"}, {"id": "b", "text": "3"}],
                "correct_option_id": "a",
                "feedback_correct": "Correct.",
                "feedback_wrong": "Check p2.",
                "revisit_part_id": "p2",
            },
            {
                "id": "q_two_step",
                "question_type": "two_step",
                "prompt": "How does Y change from p1 to p3?",
                "options": [{"id": "a", "text": "Increases"}, {"id": "b", "text": "Decreases"}],
                "correct_option_id": "a",
                "feedback_correct": "Correct.",
                "feedback_wrong": "Check segments s1 and s2.",
                "revisit_link_id": "s2",
            },
            {
                "id": "q_reverse",
                "question_type": "reverse",
                "prompt": "Which point immediately precedes p2?",
                "options": [{"id": "a", "text": "p1"}, {"id": "b", "text": "p3"}],
                "correct_option_id": "a",
                "feedback_correct": "Correct.",
                "feedback_wrong": "Check s1.",
                "revisit_link_id": "s1",
            },
            {
                "id": "q_order",
                "question_type": "ordering",
                "prompt": "Order points by increasing X.",
                "expected_order": ["p1", "p2", "p3"],
                "feedback_correct": "Correct.",
                "feedback_wrong": "Check guided route.",
                "revisit_link_id": "s1",
            },
        ],
        "review": {
            "status": "draft",
            "is_dev_draft_only": True,
            "content_hash": "",
        },
    }


def test_human_blood_circulation_reference_valid_loop_and_unapproved() -> None:
    graph, report = load_and_validate_graph_file(BLOOD_GRAPH)
    assert graph is not None
    assert graph.schema_version == "1.1"
    assert graph.content_kind == "science_diagram"
    assert graph.diagram_type == "loop"
    assert graph.guided_route.is_cycle is True
    assert report.valid is True
    assert report.error_count == 0
    assert report.has_cycle is True
    assert len(graph.parts) == 10
    assert len(graph.links) == 10
    assert graph.source.figure_number == "Figure 5.11"
    assert graph.source.page_number == "92"
    assert graph.image.width == 906 and graph.image.height == 820
    assert graph.structure_review.status == "draft"
    assert graph.structure_review.content_hash == compute_graph_hash(graph)
    assert not any(i.code == "MISSING_COORDINATES" for i in report.issues)

    # Check screen vs anatomical spatial descriptions are explicitly clear
    left_part = next(p for p in graph.parts if p.id == "heart_left_side")
    assert left_part.spatial_description and "anatomical left" in left_part.spatial_description.lower()

    for path, lang in ((BLOOD_EN, "en"), (BLOOD_TA, "ta")):
        pack, lp_report = load_and_validate_language_pack_file(path, graph=graph)
        assert pack is not None
        assert pack.language == lang
        assert lp_report.valid is True
        assert lp_report.error_count == 0
        assert lp_report.warning_count == 0
        assert pack.linked_graph_hash == compute_graph_hash(graph)
        assert pack.review.content_hash == compute_language_pack_hash(pack)
        assert pack.review.status == "draft"
        assert pack.review.is_dev_draft_only is True


def test_math_graph_valid_with_negatives_and_decimals() -> None:
    data = _sample_math_graph_dict()
    graph, report = validate_graph_dict(data)
    assert graph is not None
    assert report.valid is True
    assert report.error_count == 0
    assert report.has_cycle is False

    pack_data = _sample_math_lang_pack(graph)
    pack = LanguagePack.model_validate(pack_data)
    pack_report = validate_language_pack(pack, graph=graph)
    assert pack_report.valid is True
    assert pack_report.error_count == 0
    assert pack_report.warning_count == 0


def test_math_graph_rejects_bad_axes_calibration_ticks_and_points() -> None:
    # Inverted Y calibration direction (top-left origin violation)
    bad_y_dir = _sample_math_graph_dict()
    bad_y_dir["math_spec"]["calibration"]["y"]["anchor_1"]["image_y"] = 0.1
    bad_y_dir["math_spec"]["calibration"]["y"]["anchor_2"]["image_y"] = 0.9
    with pytest.raises(ValidationError):
        DiagramGraph.model_validate(bad_y_dir)

    # Zero calibration distance
    bad_zero = _sample_math_graph_dict()
    bad_zero["math_spec"]["calibration"]["x"]["anchor_2"]["image_x"] = 0.1
    with pytest.raises(ValidationError):
        DiagramGraph.model_validate(bad_zero)

    # Invalid axis range max <= min
    bad_range = _sample_math_graph_dict()
    bad_range["math_spec"]["axes"]["x"]["min"] = 5
    bad_range["math_spec"]["axes"]["x"]["max"] = 5
    with pytest.raises(ValidationError):
        DiagramGraph.model_validate(bad_range)

    # Duplicate point math coordinates
    dup_pt = _sample_math_graph_dict()
    dup_pt["math_spec"]["points"].append(
        {"id": "p4", "image_x": 0.5, "image_y": 0.5, "math_x": 0.0, "math_y": 1.0}
    )
    with pytest.raises(ValidationError):
        DiagramGraph.model_validate(dup_pt)

    # Tick spacing mismatch flagged by validator
    bad_tick = _sample_math_graph_dict()
    bad_tick["math_spec"]["axes"]["x"]["tick_values"] = [-4, -1, 0, 2, 4]
    _, report = validate_graph_dict(bad_tick)
    assert report.valid is False
    assert any(i.code == "TICK_SPACING_MISMATCH" for i in report.issues)


def test_math_graph_flags_trend_and_calibration_mismatch_and_audit02() -> None:
    bad_trend = _sample_math_graph_dict()
    bad_trend["math_spec"]["segments"][0]["trend"] = "decreasing"
    _, report = validate_graph_dict(bad_trend)
    assert report.valid is False
    assert any(i.code == "TREND_MISMATCH" for i in report.issues)

    bad_cal = _sample_math_graph_dict()
    bad_cal["math_spec"]["points"][1]["image_y"] = 0.25  # disagrees with y=1.0
    _, cal_report = validate_graph_dict(bad_cal)
    assert cal_report.valid is False
    assert any(i.code == "CALIBRATION_POINT_MISMATCH" for i in cal_report.issues)

    # AUDIT-02: approved math pack cannot link to unapproved math graph
    graph = DiagramGraph.model_validate(_sample_math_graph_dict())
    pack_data = _sample_math_lang_pack(graph)
    temp_pack = LanguagePack.model_validate(pack_data)
    pack_data["review"] = {
        "status": "approved",
        "is_dev_draft_only": False,
        "approved_by": "Math Reviewer",
        "approved_at": "2026-12-26T12:00:00+05:30",
        "terminology_reference": "NCERT check",
        "content_hash": compute_language_pack_hash(temp_pack),
    }
    approved_pack = LanguagePack.model_validate(pack_data)
    lp_report = validate_language_pack(approved_pack, graph=graph)
    assert lp_report.valid is False
    assert any(i.code == "GRAPH_NOT_APPROVED" for i in lp_report.issues)


def test_content_kind_isolation_guards() -> None:
    # math_graph cannot populate science parts/links
    bad_math = _sample_math_graph_dict()
    bad_math["parts"] = [{"id": "n1", "x": 0.5, "y": 0.5, "role": "node"}]
    with pytest.raises(ValidationError):
        DiagramGraph.model_validate(bad_math)

    # science_diagram cannot attach math_spec
    blood_raw = json.loads(BLOOD_GRAPH.read_text(encoding="utf-8"))
    blood_raw["math_spec"] = _sample_math_graph_dict()["math_spec"]
    with pytest.raises(ValidationError):
        DiagramGraph.model_validate(blood_raw)


def test_position_time_graph_reference_valid_and_unapproved() -> None:
    math_graph_path = REF_DIR / "position_time_graph.graph.json"
    math_en_path = REF_DIR / "position_time_graph.en.json"
    math_ta_path = REF_DIR / "position_time_graph.ta.json"

    graph, report = load_and_validate_graph_file(math_graph_path)
    assert graph is not None
    assert graph.schema_version == "1.1"
    assert graph.content_kind == "math_graph"
    assert graph.diagram_type == "linear_cartesian"
    assert graph.source.edition == "First Edition, April 2026"
    assert graph.source.figure_number == "Fig. 4.11(c)"
    assert graph.source.page_number == "58"
    assert graph.image.filename == "position_time_fig_4_11c.jpg"
    assert graph.image.width == 346 and graph.image.height == 340
    assert graph.math_spec is not None
    assert len(graph.math_spec.points) == 7
    assert len(graph.math_spec.segments) == 6
    assert report.valid is True
    assert report.error_count == 0
    assert report.has_cycle is False
    assert graph.structure_review.status == "draft"
    assert graph.structure_review.content_hash == compute_graph_hash(graph)

    for path, lang in ((math_en_path, "en"), (math_ta_path, "ta")):
        pack, lp_report = load_and_validate_language_pack_file(path, graph=graph)
        assert pack is not None
        assert pack.language == lang
        assert lp_report.valid is True
        assert lp_report.error_count == 0
        assert lp_report.warning_count == 0
        assert pack.linked_graph_hash == compute_graph_hash(graph)
        assert pack.review.content_hash == compute_language_pack_hash(pack)
        assert pack.review.status == "draft"
        assert pack.review.is_dev_draft_only is True
