"""Regression tests for Phase 1 audit issues AUDIT-01 through AUDIT-05."""

from __future__ import annotations

import copy
import json
import math
import shutil
import subprocess
from pathlib import Path

import pytest
from pydantic import ValidationError

from pipeline.hashing import (
    canonical_json,
    canonical_sha256,
    compute_graph_hash,
    compute_language_pack_hash,
)
from pipeline.schemas import DiagramGraph, LanguagePack, QuizItem
from pipeline.validator import (
    load_and_validate_graph_file,
    validate_graph_dict,
    validate_language_pack,
)


REPO_ROOT = Path(__file__).resolve().parents[1]
DRAFT_REF_DIR = REPO_ROOT / "tests" / "fixtures" / "draft_reference"
GRAPH_PATH = DRAFT_REF_DIR / "reflex_arc.graph.json"
EN_PATH = DRAFT_REF_DIR / "reflex_arc.en.json"
FIXTURE_PATH = REPO_ROOT / "tests" / "fixtures" / "hash_interop_fixtures.json"


def _load_json(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def _approve_graph(graph: DiagramGraph) -> DiagramGraph:
    resolved = graph.model_copy(
        update={
            "parts": [p.model_copy(update={"needs_attention": False, "uncertainty_note": None}) for p in graph.parts],
            "links": [l.model_copy(update={"needs_attention": False, "uncertainty_note": None}) for l in graph.links],
        }
    )
    return resolved.model_copy(
        update={
            "structure_review": resolved.structure_review.model_copy(
                update={
                    "status": "approved",
                    "reviewer_name": "Science Teacher",
                    "reviewed_at": "2026-12-26T08:00:00+05:30",
                    "content_hash": compute_graph_hash(resolved),
                }
            )
        }
    )


def _approve_pack(pack_data: dict, graph: DiagramGraph) -> LanguagePack:
    pack_data = copy.deepcopy(pack_data)
    pack_data["linked_graph_hash"] = compute_graph_hash(graph)
    tmp = LanguagePack.model_validate(pack_data)
    pack_data["review"] = {
        "status": "approved",
        "is_dev_draft_only": False,
        "approved_by": "Language Reviewer",
        "approved_at": "2026-12-26T08:05:00+05:30",
        "terminology_reference": "NCERT + Tamil textbook ref",
        "notes": None,
        "content_hash": compute_language_pack_hash(tmp),
    }
    return LanguagePack.model_validate(pack_data)


# -------------------- AUDIT-01: coordinates & guided_route --------------------


def test_audit01_rejects_unpaired_xy_coordinates() -> None:
    raw = _load_json(GRAPH_PATH)
    raw_x_only = copy.deepcopy(raw)
    raw_x_only["parts"][0]["y"] = None
    with pytest.raises(ValidationError, match="both x and y"):
        DiagramGraph.model_validate(raw_x_only)

    raw_y_only = copy.deepcopy(raw)
    raw_y_only["parts"][0]["x"] = None
    with pytest.raises(ValidationError, match="both x and y"):
        DiagramGraph.model_validate(raw_y_only)

    # Both null remains valid for unannotated drafts.
    raw_both_null = copy.deepcopy(raw)
    raw_both_null["parts"][0]["x"] = None
    raw_both_null["parts"][0]["y"] = None
    raw_both_null["parts"][0]["bbox"] = None
    graph, report = validate_graph_dict(raw_both_null)
    assert graph is not None and report.valid is True
    assert any(i.code == "MISSING_COORDINATES" for i in report.issues)


def test_audit01_rejects_non_finite_coords_and_missing_pixel_dims() -> None:
    raw = _load_json(GRAPH_PATH)
    raw_nan = copy.deepcopy(raw)
    raw_nan["parts"][0]["x"] = math.nan
    with pytest.raises(ValidationError):
        DiagramGraph.model_validate(raw_nan)

    raw_inf_bbox = copy.deepcopy(raw)
    raw_inf_bbox["parts"][0]["bbox"] = [0.1, 0.1, math.inf, 0.5]
    with pytest.raises(ValidationError):
        DiagramGraph.model_validate(raw_inf_bbox)

    raw_pixel_no_dims = copy.deepcopy(raw)
    raw_pixel_no_dims["image"]["coordinate_mode"] = "pixel"
    raw_pixel_no_dims["image"]["width"] = None
    raw_pixel_no_dims["image"]["height"] = None
    with pytest.raises(ValidationError, match="requires both positive image.width and image.height"):
        DiagramGraph.model_validate(raw_pixel_no_dims)

    raw_pixel_oob = copy.deepcopy(raw)
    raw_pixel_oob["image"]["coordinate_mode"] = "pixel"
    raw_pixel_oob["image"]["width"] = 1000
    raw_pixel_oob["image"]["height"] = 800
    raw_pixel_oob["parts"][0]["x"] = 1001
    raw_pixel_oob["parts"][0]["y"] = 400
    raw_pixel_oob["parts"][0]["bbox"] = None
    with pytest.raises(ValidationError, match="outside image width"):
        DiagramGraph.model_validate(raw_pixel_oob)


def test_audit01_validates_guided_route_links_and_uniqueness() -> None:
    raw = _load_json(GRAPH_PATH)

    # Empty link_ids with 7 part_ids must fail.
    raw_missing_links = copy.deepcopy(raw)
    raw_missing_links["guided_route"]["link_ids"] = []
    with pytest.raises(ValidationError, match="expected 6"):
        DiagramGraph.model_validate(raw_missing_links)

    # Empty part_ids with link_ids or is_cycle=True must fail.
    raw_links_no_parts = copy.deepcopy(raw)
    raw_links_no_parts["guided_route"] = {"part_ids": [], "link_ids": ["l1"], "is_cycle": False}
    with pytest.raises(ValidationError, match="when part_ids is empty"):
        DiagramGraph.model_validate(raw_links_no_parts)

    raw_empty_cycle = copy.deepcopy(raw)
    raw_empty_cycle["guided_route"] = {"part_ids": [], "link_ids": [], "is_cycle": True}
    with pytest.raises(ValidationError, match="is_cycle=True"):
        DiagramGraph.model_validate(raw_empty_cycle)

    # Repeated part inside non-cyclic route must fail.
    raw_repeat = copy.deepcopy(raw)
    raw_repeat["guided_route"] = {
        "part_ids": ["stimulus", "receptor", "stimulus"],
        "link_ids": ["l1", "l2"],
        "is_cycle": False,
    }
    with pytest.raises(ValidationError, match="must not repeat parts"):
        DiagramGraph.model_validate(raw_repeat)


# -------------------- AUDIT-02: mandatory human approval --------------------


def test_audit02_rejects_approved_pack_with_unapproved_or_stale_graph() -> None:
    draft_graph, _ = load_and_validate_graph_file(GRAPH_PATH)
    assert draft_graph is not None
    approved_pack = _approve_pack(_load_json(EN_PATH), draft_graph)

    # Draft graph + approved pack -> hard error GRAPH_NOT_APPROVED.
    report_draft = validate_language_pack(approved_pack, graph=draft_graph)
    assert report_draft.valid is False
    assert any(i.code == "GRAPH_NOT_APPROVED" and i.severity == "error" for i in report_draft.issues)

    # Approved graph tampered after approval -> STALE_STRUCTURE_APPROVAL + GRAPH_HASH_MISMATCH.
    approved_graph = _approve_graph(draft_graph)
    approved_pack_for_resolved = _approve_pack(_load_json(EN_PATH), approved_graph)
    assert validate_language_pack(approved_pack_for_resolved, graph=approved_graph).valid is True

    tampered_graph = approved_graph.model_copy(
        update={
            "parts": [
                approved_graph.parts[0].model_copy(update={"x": 0.21}),
                *approved_graph.parts[1:],
            ]
        }
    )
    report_tampered = validate_language_pack(approved_pack_for_resolved, graph=tampered_graph)
    assert report_tampered.valid is False
    codes = {i.code for i in report_tampered.issues if i.severity == "error"}
    assert "STALE_STRUCTURE_APPROVAL" in codes
    assert "GRAPH_HASH_MISMATCH" in codes

    # Missing linked_graph_hash on approved pack -> error.
    no_hash_data = _load_json(EN_PATH)
    no_hash_data["linked_graph_hash"] = ""
    tmp = LanguagePack.model_validate(no_hash_data)
    no_hash_data["review"] = {
        "status": "approved",
        "is_dev_draft_only": False,
        "approved_by": "Language Reviewer",
        "approved_at": "2026-12-26T08:05:00+05:30",
        "terminology_reference": "ref",
        "notes": None,
        "content_hash": compute_language_pack_hash(tmp),
    }
    no_hash_pack = LanguagePack.model_validate(no_hash_data)
    report_no_hash = validate_language_pack(no_hash_pack, graph=approved_graph)
    assert report_no_hash.valid is False
    assert any(i.code == "MISSING_LINKED_GRAPH_HASH" and i.severity == "error" for i in report_no_hash.issues)

    # Standalone approved pack without graph -> warning.
    report_standalone = validate_language_pack(approved_pack_for_resolved, graph=None)
    assert any(i.code == "GRAPH_REQUIRED_FOR_APPROVAL_CHECK" for i in report_standalone.issues)


# -------------------- AUDIT-03: cross-language canonical hash --------------------


def test_audit03_python_canonical_hash_matches_shared_fixtures() -> None:
    fixtures = json.loads(FIXTURE_PATH.read_text(encoding="utf-8"))
    for case in fixtures["cases"]:
        assert canonical_json(case["payload"]) == case["expected_canonical_json"], case["name"]
        assert canonical_sha256(case["payload"]) == case["expected_sha256"], case["name"]

    # NFC vs NFD Tamil strings produce identical digests.
    nfc = {"ta": "\u0b89\u0ba3\u0bb0\u0bcd\u0bb5\u0bc7\u0bb1\u0bcd\u0baa\u0bbf"}
    nfd = {"ta": "உணர்வேற்பி"}
    assert canonical_sha256(nfc) == canonical_sha256(nfd)

    # Integer-valued floats match JS numbers; -0 matches 0; NaN/Inf rejected.
    assert canonical_json({"a": 1.0, "b": 0.0, "c": -0.0, "d": 1.5e-5}) == '{"a":1,"b":0,"c":0,"d":0.000015}'
    with pytest.raises(ValueError):
        canonical_sha256({"x": math.nan})
    with pytest.raises(ValueError):
        canonical_sha256({"x": math.inf})


def test_audit03_node_typescript_interop_matches_python() -> None:
    node = shutil.which("node")
    if not node:
        pytest.skip("Node.js not installed in this environment")
    script = REPO_ROOT / "tests" / "verify_hash_interop.ts"
    result = subprocess.run([node, str(script)], capture_output=True, text=True, check=False)
    assert result.returncode == 0, f"stdout={result.stdout}\nstderr={result.stderr}"
    assert "TS/JS hash interop checks passed:" in result.stdout


# -------------------- AUDIT-04: duplicate edges, self-loops, cycles --------------------


def test_audit04_rejects_duplicate_semantic_links_and_flags_self_loops() -> None:
    raw = _load_json(GRAPH_PATH)
    dup = copy.deepcopy(raw["links"][0])
    dup["id"] = "l1_duplicate"
    raw["links"].append(dup)
    graph, report = validate_graph_dict(raw)
    assert graph is not None
    assert report.valid is False
    assert any(i.code == "DUPLICATE_SEMANTIC_LINK" and i.severity == "error" for i in report.issues)

    # Different relation_type between same pair -> warning only (valid=True).
    raw_par = _load_json(GRAPH_PATH)
    raw_par["links"].append(
        {"id": "l1_alt", "from_part_id": "stimulus", "to_part_id": "receptor", "relation_type": "causes"}
    )
    g_par, r_par = validate_graph_dict(raw_par)
    assert g_par is not None and r_par.valid is True
    assert any(i.code == "PARALLEL_LINK" and i.severity == "warning" for i in r_par.issues)

    # Self-loop -> warning SELF_LOOP_LINK, still structurally allowed if scientifically intended.
    raw_self = _load_json(GRAPH_PATH)
    raw_self["links"].append(
        {"id": "l_self", "from_part_id": "receptor", "to_part_id": "receptor", "relation_type": "triggers"}
    )
    g_self, r_self = validate_graph_dict(raw_self)
    assert g_self is not None and r_self.valid is True
    assert any(i.code == "SELF_LOOP_LINK" and i.severity == "warning" for i in r_self.issues)


def test_audit04_preserves_legitimate_scientific_double_circulation_cycle() -> None:
    parts_seq = [
        "lung_capillaries", "pulmonary_vein", "heart_left_side", "aorta",
        "artery_to_body", "body_capillaries", "vein_from_body", "vena_cava",
        "heart_right_side", "pulmonary_artery",
    ]
    data = {
        "diagram_id": "human_blood_circulation",
        "diagram_type": "loop",
        "image": {"filename": "human_blood_circulation_fig_5_11.jpg", "width": 906, "height": 820, "coordinate_mode": "normalized"},
        "parts": [{"id": pid, "x": 0.1 + (i * 0.08), "y": 0.5, "bbox": None} for i, pid in enumerate(parts_seq)],
        "links": [
            {
                "id": f"l{i+1}",
                "from_part_id": pid,
                "to_part_id": parts_seq[(i + 1) % len(parts_seq)],
                "relation_type": "pumps_to" if "heart_" in pid else "flows_to",
                "sequence_hint": i + 1,
            }
            for i, pid in enumerate(parts_seq)
        ],
        "guided_route": {
            "part_ids": parts_seq,
            "link_ids": [f"l{i+1}" for i in range(len(parts_seq))],
            "is_cycle": True,
        },
    }
    graph, report = validate_graph_dict(data)
    assert graph is not None
    assert report.valid is True
    assert report.has_cycle is True
    assert not any(i.code in {"DUPLICATE_SEMANTIC_LINK", "SELF_LOOP_LINK"} for i in report.issues)


# -------------------- AUDIT-05: quiz validation & safe audio paths --------------------


def test_audit05_validates_ordering_duplicates_and_unused_quiz_fields() -> None:
    base_ordering = {
        "id": "q_ord",
        "question_type": "ordering",
        "prompt": "Order steps",
        "expected_order": ["receptor", "receptor"],
        "feedback_correct": "Good",
        "feedback_wrong": "Retry",
        "revisit_part_id": "receptor",
    }
    with pytest.raises(ValidationError, match="duplicate part IDs"):
        QuizItem.model_validate(base_ordering)

    ord_with_options = copy.deepcopy(base_ordering)
    ord_with_options["expected_order"] = ["receptor", "sensory_neuron"]
    ord_with_options["options"] = [{"id": "a", "text": "A"}, {"id": "b", "text": "B"}]
    with pytest.raises(ValidationError, match="unused options"):
        QuizItem.model_validate(ord_with_options)

    ord_with_correct = copy.deepcopy(base_ordering)
    ord_with_correct["expected_order"] = ["receptor", "sensory_neuron"]
    ord_with_correct["correct_option_id"] = "a"
    with pytest.raises(ValidationError, match="unused correct_option_id"):
        QuizItem.model_validate(ord_with_correct)

    mcq_with_order = {
        "id": "q_dir",
        "question_type": "direct",
        "prompt": "Which next?",
        "options": [{"id": "a", "text": "A"}, {"id": "b", "text": "B"}],
        "correct_option_id": "a",
        "expected_order": ["receptor", "sensory_neuron"],
        "feedback_correct": "Good",
        "feedback_wrong": "Retry",
        "revisit_part_id": "receptor",
    }
    with pytest.raises(ValidationError, match="unused expected_order"):
        QuizItem.model_validate(mcq_with_order)

    # Disconnected ordering step triggers non-blocking warning ORDERING_STEP_NOT_LINKED.
    graph, _ = load_and_validate_graph_file(GRAPH_PATH)
    assert graph is not None
    pack_data = _load_json(EN_PATH)
    pack_data["quiz"][3]["expected_order"] = ["effector", "receptor"]
    pack = LanguagePack.model_validate(pack_data)
    report = validate_language_pack(pack, graph=graph)
    assert report.valid is True
    assert any(i.code == "ORDERING_STEP_NOT_LINKED" for i in report.issues)


@pytest.mark.parametrize(
    "bad_path",
    [
        "../../../etc/passwd",
        "audio/../secret.mp3",
        "/etc/passwd",
        "C:\\Windows\\system32\\a.mp3",
        "audio\\ta\\part.mp3",
        "https://evil.example/a.mp3",
        "javascript:alert(1)",
        "audio//clip.mp3",
        "audio/./clip.mp3",
        "audio/clip.mp3\x00.txt",
        "  audio/clip.mp3",
    ],
)
def test_audit05_rejects_unsafe_audio_paths(bad_path: str) -> None:
    pack_data = _load_json(EN_PATH)
    pack_data["overview"]["audio_file"] = bad_path
    with pytest.raises(ValidationError):
        LanguagePack.model_validate(pack_data)


def test_audit05_accepts_safe_relative_audio_paths() -> None:
    pack_data = _load_json(EN_PATH)
    pack_data["overview"]["audio_file"] = "audio/ta/overview_reflex-arc_v1.mp3"
    pack_data["parts"]["receptor"]["audio_file"] = "audio/ta/part_receptor.ogg"
    pack = LanguagePack.model_validate(pack_data)
    assert pack.overview.audio_file == "audio/ta/overview_reflex-arc_v1.mp3"
