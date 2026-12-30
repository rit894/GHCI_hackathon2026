"""Phase 1 tests: frozen JSON format, hashing, validator, and reflex arc reference."""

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
DRAFT_REF_DIR = REPO_ROOT / "tests" / "fixtures" / "draft_reference"
GRAPH_PATH = DRAFT_REF_DIR / "reflex_arc.graph.json"
EN_PATH = DRAFT_REF_DIR / "reflex_arc.en.json"
TA_PATH = DRAFT_REF_DIR / "reflex_arc.ta.json"


def _load_json(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def test_reflex_arc_reference_graph_is_valid_and_unapproved() -> None:
    graph, report = load_and_validate_graph_file(GRAPH_PATH)
    assert graph is not None
    assert report.valid is True
    assert report.error_count == 0
    assert report.has_cycle is False
    assert graph.diagram_type == "chain"
    assert graph.source.edition == "Reprint 2026-2027 edition"
    assert graph.source.chapter == "Chapter 6: Control and Coordination"
    assert graph.source.figure_number == "Figure 6.2"
    assert graph.source.page_number == "103"
    assert graph.image.filename == "reflex_arc_fig_6_2.jpg"
    assert graph.image.width == 1340
    assert graph.image.height == 920
    assert len(graph.parts) == 8
    assert len(graph.links) == 7
    assert all(p.x is not None and p.y is not None and p.bbox is not None for p in graph.parts)
    # Zero MISSING_COORDINATES warnings now that Fig. 6.2 positions are annotated
    assert not any(i.code == "MISSING_COORDINATES" for i in report.issues)
    # Must never auto-mark reference or AI output as teacher-approved
    assert graph.structure_review.status == "draft"
    assert graph.structure_review.content_hash == compute_graph_hash(graph)


@pytest.mark.parametrize("lang_path,expected_lang", [(EN_PATH, "en"), (TA_PATH, "ta")])
def test_reflex_arc_reference_language_packs_valid_and_unapproved(
    lang_path: Path, expected_lang: str
) -> None:
    graph, _ = load_and_validate_graph_file(GRAPH_PATH)
    assert graph is not None

    pack, report = load_and_validate_language_pack_file(lang_path, graph=graph)
    assert pack is not None
    assert pack.language == expected_lang
    assert report.valid is True
    assert report.error_count == 0
    # Zero warnings because all 4 quiz types, hash links, and part/link texts are present
    assert report.warning_count == 0
    assert pack.linked_graph_hash == compute_graph_hash(graph)
    assert pack.review.content_hash == compute_language_pack_hash(pack)
    assert pack.review.status == "draft"
    assert pack.review.is_dev_draft_only is True
    assert {q.question_type for q in pack.quiz} == {
        "direct",
        "two_step",
        "reverse",
        "ordering",
    }


def test_live_reflex_arc_reference_is_approved_with_complete_audio() -> None:
    graph, g_report = load_and_validate_graph_file(REF_DIR / "reflex_arc.graph.json")
    assert graph is not None and g_report.valid is True and g_report.error_count == 0
    assert graph.structure_review.status == "approved"
    assert graph.structure_review.reviewer_name == "Aruna P. (Teacher, Amrita Vidyalayam)"
    assert graph.structure_review.content_hash == compute_graph_hash(graph)

    for lang in ("en", "ta"):
        pack, report = load_and_validate_language_pack_file(REF_DIR / f"reflex_arc.{lang}.json", graph=graph)
        assert pack is not None and report.valid is True and report.error_count == 0
        assert pack.review.status == "approved"
        assert pack.review.is_dev_draft_only is False
        assert pack.linked_graph_hash == graph.structure_review.content_hash
        assert pack.review.content_hash == compute_language_pack_hash(pack)
        assert pack.overview.audio_file is not None
        assert all(p.audio_file for p in pack.parts.values())
        assert all(l.audio_file for l in pack.links.values())
        assert all(q.audio_file for q in pack.quiz)


def test_rejects_duplicate_part_and_link_ids() -> None:
    raw = _load_json(GRAPH_PATH)
    dup_part = copy.deepcopy(raw)
    dup_part["parts"].append(copy.deepcopy(raw["parts"][0]))
    graph, report = validate_graph_dict(dup_part)
    assert graph is None
    assert report.valid is False
    assert any("Duplicate part ID" in i.message for i in report.issues)

    dup_link = copy.deepcopy(raw)
    dup_link["links"].append(copy.deepcopy(raw["links"][0]))
    graph, report = validate_graph_dict(dup_link)
    assert graph is None
    assert report.valid is False
    assert any("Duplicate link ID" in i.message for i in report.issues)


def test_rejects_link_to_unknown_part() -> None:
    raw = _load_json(GRAPH_PATH)
    raw["links"][0]["to_part_id"] = "nonexistent_part"
    graph, report = validate_graph_dict(raw)
    assert graph is None
    assert report.valid is False
    assert any("unknown to_part_id" in i.message for i in report.issues)


def test_loop_diagram_and_cycles_are_allowed() -> None:
    loop_data = {
        "diagram_id": "simple_loop",
        "diagram_type": "loop",
        "image": {"filename": "loop.png", "width": 800, "height": 600, "coordinate_mode": "pixel"},
        "parts": [
            {"id": "a", "x": 100, "y": 300, "bbox": [50, 250, 150, 350], "role": "chamber"},
            {"id": "b", "x": 500, "y": 300, "bbox": None, "role": "vessel"},
        ],
        "links": [
            {"id": "l1", "from_part_id": "a", "to_part_id": "b", "relation_type": "flows_to"},
            {"id": "l2", "from_part_id": "b", "to_part_id": "a", "relation_type": "returns_to"},
        ],
        "guided_route": {"part_ids": ["a", "b"], "link_ids": ["l1", "l2"], "is_cycle": True},
    }
    graph, report = validate_graph_dict(loop_data)
    assert graph is not None
    assert report.valid is True
    assert report.has_cycle is True
    # Optional bbox missing on part b is info only, never an error
    assert any(i.code == "OPTIONAL_BBOX_MISSING" and i.severity == "info" for i in report.issues)


def test_flags_isolated_part_and_uncertain_link() -> None:
    raw = _load_json(GRAPH_PATH)
    raw["parts"].append(
        {"id": "isolated_box", "x": 0.5, "y": 0.5, "bbox": None, "role": "note"}
    )
    raw["links"][2]["confidence"] = 0.62
    raw["links"][2]["needs_attention"] = True
    graph, report = validate_graph_dict(raw)
    assert graph is not None
    assert report.valid is True
    codes = {i.code for i in report.issues}
    assert "ISOLATED_PART" in codes
    assert "LOW_CONFIDENCE_LINK" in codes
    assert "LINK_NEEDS_ATTENTION" in codes


def test_rejects_bad_coordinates_and_bbox() -> None:
    raw = _load_json(GRAPH_PATH)
    raw["parts"][0]["x"] = 1.5  # out of range for normalized mode
    with pytest.raises(ValidationError):
        DiagramGraph.model_validate(raw)

    raw_bad_bbox = _load_json(GRAPH_PATH)
    raw_bad_bbox["parts"][0]["bbox"] = [0.6, 0.2, 0.4, 0.5]  # x2 <= x1
    with pytest.raises(ValidationError):
        DiagramGraph.model_validate(raw_bad_bbox)


def test_cannot_mark_approved_without_human_fields_or_flag() -> None:
    raw_graph = _load_json(GRAPH_PATH)
    raw_graph["structure_review"]["status"] = "approved"
    with pytest.raises(ValidationError):
        DiagramGraph.model_validate(raw_graph)

    raw_pack = _load_json(EN_PATH)
    raw_pack["review"]["status"] = "approved"
    raw_pack["review"]["is_dev_draft_only"] = False
    raw_pack["review"]["approved_by"] = None
    with pytest.raises(ValidationError):
        LanguagePack.model_validate(raw_pack)

    raw_dev_flag = _load_json(EN_PATH)
    raw_dev_flag["review"]["is_dev_draft_only"] = False
    with pytest.raises(ValidationError):
        LanguagePack.model_validate(raw_dev_flag)


def test_edit_after_approval_is_flagged_as_stale() -> None:
    graph, _ = load_and_validate_graph_file(GRAPH_PATH)
    assert graph is not None
    # Clear pending draft review flags before simulating teacher approval (AUDIT-02 + NEW-03).
    graph = graph.model_copy(
        update={
            "parts": [p.model_copy(update={"needs_attention": False, "uncertainty_note": None}) for p in graph.parts],
            "links": [l.model_copy(update={"needs_attention": False, "uncertainty_note": None}) for l in graph.links],
        }
    )
    graph_hash = compute_graph_hash(graph)
    graph.structure_review = graph.structure_review.model_copy(
        update={
            "status": "approved",
            "reviewer_name": "Test Teacher",
            "reviewed_at": "2026-12-26T00:00:00+05:30",
            "content_hash": graph_hash,
        }
    )
    pack_data = _load_json(EN_PATH)
    pack_data["linked_graph_hash"] = graph_hash
    temp_pack = LanguagePack.model_validate(pack_data)
    pack_hash = compute_language_pack_hash(temp_pack)

    pack_data["review"] = {
        "status": "approved",
        "is_dev_draft_only": False,
        "approved_by": "Test Reviewer",
        "approved_at": "2026-12-26T00:00:00+05:30",
        "terminology_reference": "NCERT check",
        "notes": None,
        "content_hash": pack_hash,
    }
    approved_pack = LanguagePack.model_validate(pack_data)
    assert validate_language_pack(approved_pack, graph=graph).valid is True

    # Edit wording silently after approval -> hash mismatch error
    approved_pack.parts["receptor"].explanation = "Edited explanation text."
    report = validate_language_pack(approved_pack, graph=graph)
    assert report.valid is False
    assert any(i.code == "STALE_LANGUAGE_APPROVAL" for i in report.issues)


def test_future_indian_language_code_supported() -> None:
    pack_data = _load_json(EN_PATH)
    pack_data["language"] = "hi"
    pack_data["review"]["status"] = "draft"
    pack_data["review"]["is_dev_draft_only"] = True
    hi_pack = LanguagePack.model_validate(pack_data)
    assert hi_pack.language == "hi"
