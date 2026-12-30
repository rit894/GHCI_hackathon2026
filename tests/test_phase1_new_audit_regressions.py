"""Regression tests for NEW-01 through NEW-10 audit findings."""

from __future__ import annotations

import copy
import json
import re
import shutil
import subprocess
from pathlib import Path

import pytest
from pydantic import ValidationError

from pipeline.hashing import canonical_json, compute_graph_hash, compute_language_pack_hash
from pipeline.schemas import DiagramGraph, LanguagePack
from pipeline.validator import (
    _linear_calibrate,
    load_and_validate_graph_file,
    load_and_validate_language_pack_file,
    validate_graph_dict,
    validate_language_pack,
    validate_language_pack_dict,
)


REPO_ROOT = Path(__file__).resolve().parents[1]
REF_DIR = REPO_ROOT / "tests" / "fixtures" / "draft_reference"
REFLEX_GRAPH = REF_DIR / "reflex_arc.graph.json"
REFLEX_EN = REF_DIR / "reflex_arc.en.json"
BLOOD_GRAPH = REF_DIR / "human_blood_circulation.graph.json"
BLOOD_EN = REF_DIR / "human_blood_circulation.en.json"
BLOOD_TA = REF_DIR / "human_blood_circulation.ta.json"
MATH_GRAPH = REF_DIR / "position_time_graph.graph.json"
MATH_EN = REF_DIR / "position_time_graph.en.json"
MATH_TA = REF_DIR / "position_time_graph.ta.json"


def _load(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def _approve_math_dict(data: dict) -> dict:
    d = copy.deepcopy(data)
    d["math_spec"]["variable_relationship"]["needs_human_review"] = False
    d["math_spec"]["axes"]["x"]["uncertainty_note"] = None
    d["math_spec"]["axes"]["y"]["uncertainty_note"] = None
    for pt in d["math_spec"]["points"]:
        pt["needs_attention"] = False
        pt["uncertainty_note"] = None
    for seg in d["math_spec"]["segments"]:
        seg["needs_attention"] = False
        seg["uncertainty_note"] = None
    tmp = DiagramGraph.model_validate(d)
    d["structure_review"] = {
        "status": "approved",
        "reviewer_name": "Math Teacher",
        "reviewed_at": "2026-12-26T14:30:00+05:30",
        "content_hash": compute_graph_hash(tmp),
    }
    return d


# -------------------- NEW-01: v1.0 Py-TS default-field hash parity --------------------


def test_new01_v1_0_explicit_defaults_match_python_and_ts() -> None:
    node = shutil.which("node")
    if not node:
        pytest.skip("Node.js not installed in this environment")

    raw_v1 = _load(REFLEX_GRAPH)
    raw_v1["image"].pop("sha256", None)
    dumped_v1 = DiagramGraph.model_validate(raw_v1).model_dump(mode="json")
    py_hash = compute_graph_hash(DiagramGraph.model_validate(raw_v1))
    assert py_hash == "326537a2b65b930e043c1388eb8d72b5634203fa4e42195076e1367c813c6f38"

    raw_en = _load(REFLEX_EN)
    dumped_en = LanguagePack.model_validate(raw_en).model_dump(mode="json")
    dumped_en["parts"]["receptor"]["spatial_description"] = None
    py_en_hash = compute_language_pack_hash(LanguagePack.model_validate(dumped_en))

    ts_module = (REPO_ROOT / "shared" / "canonicalHash.ts").as_uri()
    js_code = (
        f"import {{ computeGraphHash, computeLanguagePackHash }} from {json.dumps(ts_module)};"
        f"const g = {json.dumps(dumped_v1, ensure_ascii=False)};"
        f"const p = {json.dumps(dumped_en, ensure_ascii=False)};"
        "console.log(JSON.stringify({ g: await computeGraphHash(g), p: await computeLanguagePackHash(p) }));"
    )
    proc = subprocess.run([node, "--input-type=module", "-e", js_code], capture_output=True, text=True, check=False)
    assert proc.returncode == 0, f"stderr={proc.stderr}"
    out = json.loads(proc.stdout)
    assert out["g"] == py_hash
    assert out["p"] == py_en_hash


# -------------------- NEW-02: TS approval flag enforcement --------------------


def test_new02_ts_rejects_approved_graphs_with_unresolved_flags() -> None:
    node = shutil.which("node")
    if not node:
        pytest.skip("Node.js not installed in this environment")

    blood = _load(BLOOD_GRAPH)
    pos = _load(MATH_GRAPH)
    ts_module = (REPO_ROOT / "shared" / "canonicalHash.ts").as_uri()
    js_code = (
        f"import {{ computeGraphHash, verifyGraphApproval, hasUnresolvedReviewFlags }} from {json.dumps(ts_module)};"
        f"const cases = [{json.dumps(blood)}, {json.dumps(pos)}];"
        "const results = [];"
        "for (const c of cases) {"
        "  const flagged = hasUnresolvedReviewFlags(c);"
        "  c.structure_review = { status: 'approved', reviewer_name: 'T', reviewed_at: '2026-12-26T14:30:00+05:30', content_hash: await computeGraphHash(c) };"
        "  results.push({ id: c.diagram_id, flagged, ok: await verifyGraphApproval(c) });"
        "}"
        "console.log(JSON.stringify(results));"
    )
    proc = subprocess.run([node, "--input-type=module", "-e", js_code], capture_output=True, text=True, check=False)
    assert proc.returncode == 0, f"stderr={proc.stderr}"
    for res in json.loads(proc.stdout):
        assert res["flagged"] is True, res
        assert res["ok"] is False, res


# -------------------- NEW-03: science_diagram approval gate --------------------


def test_new03_science_diagram_blocks_approval_with_unresolved_flags() -> None:
    data = _load(BLOOD_GRAPH)
    data["parts"][0]["confidence"] = 0.45
    data["links"][0]["needs_attention"] = True
    tmp = DiagramGraph.model_validate(data)
    data["structure_review"] = {
        "status": "approved",
        "reviewer_name": "Science Teacher",
        "reviewed_at": "2026-12-26T14:30:00+05:30",
        "content_hash": compute_graph_hash(tmp),
    }
    graph, report = validate_graph_dict(data)
    assert graph is not None
    assert report.valid is False
    codes = {i.code for i in report.issues if i.severity == "error"}
    assert "UNRESOLVED_PART_REVIEW" in codes
    assert "UNRESOLVED_LOW_CONFIDENCE_PART" in codes
    assert "UNRESOLVED_LINK_REVIEW" in codes

    # Approved pack paired with that graph must also fail NEW-03.
    en_data = _load(BLOOD_EN)
    en_data["linked_graph_hash"] = compute_graph_hash(graph)
    tmp_pack = LanguagePack.model_validate(en_data)
    en_data["review"] = {
        "status": "approved",
        "is_dev_draft_only": False,
        "approved_by": "Reviewer",
        "approved_at": "2026-12-26T14:30:00+05:30",
        "content_hash": compute_language_pack_hash(tmp_pack),
    }
    pack = LanguagePack.model_validate(en_data)
    lp_report = validate_language_pack(pack, graph=graph)
    assert lp_report.valid is False
    assert any(i.code == "UNRESOLVED_PART_REVIEW" for i in lp_report.issues)

    # Clearing flags allows clean approval and preserves the double-circulation loop.
    clean = _load(BLOOD_GRAPH)
    for part in clean["parts"]:
        part["needs_attention"] = False
        part["uncertainty_note"] = None
    for link in clean["links"]:
        link["needs_attention"] = False
        link["uncertainty_note"] = None
    tmp_clean = DiagramGraph.model_validate(clean)
    clean["structure_review"] = {
        "status": "approved",
        "reviewer_name": "Science Teacher",
        "reviewed_at": "2026-12-26T14:30:00+05:30",
        "content_hash": compute_graph_hash(tmp_clean),
    }
    clean_graph, clean_report = validate_graph_dict(clean)
    assert clean_graph is not None and clean_report.valid is True and clean_report.has_cycle is True


# -------------------- NEW-04: math calibration & validation guards --------------------


def test_new04_rejects_tilted_axes_misaligned_origin_uneven_ticks_bad_origin_and_huge_tol() -> None:
    # Tilted X-axis calibration
    tilted = _load(MATH_GRAPH)
    tilted["math_spec"]["calibration"]["x"]["anchor_2"]["image_y"] = 0.2
    _, r_tilt = validate_graph_dict(tilted)
    assert r_tilt.valid is False
    assert any(i.code == "TILTED_CALIBRATION_AXIS" for i in r_tilt.issues)

    # Misaligned Y-axis anchor (sits at x != 0)
    misaligned = _load(MATH_GRAPH)
    misaligned["math_spec"]["calibration"]["y"]["anchor_1"]["image_x"] = 0.5
    misaligned["math_spec"]["calibration"]["y"]["anchor_2"]["image_x"] = 0.5
    _, r_orig = validate_graph_dict(misaligned)
    assert r_orig.valid is False
    assert any(i.code == "MISALIGNED_AXIS_ORIGIN" for i in r_orig.issues)

    # Uneven linear ticks with tick_spacing=None
    uneven = _load(MATH_GRAPH)
    uneven["math_spec"]["axes"]["x"]["tick_spacing"] = None
    uneven["math_spec"]["axes"]["x"]["tick_values"] = [0, 1, 5, 6]
    _, r_tick = validate_graph_dict(uneven)
    assert r_tick.valid is False
    assert any(i.code == "UNEVEN_LINEAR_TICKS" for i in r_tick.issues)

    # Excessive calibration tolerance (> 0.5 * tick spacing)
    huge_tol = _load(MATH_GRAPH)
    huge_tol["math_spec"]["calibration"]["y"]["tolerance"] = 50.0
    _, r_tol = validate_graph_dict(huge_tol)
    assert r_tol.valid is False
    assert any(i.code == "EXCESSIVE_CALIBRATION_TOLERANCE" for i in r_tol.issues)

    # origin_visible=True when 0 is outside [min, max]
    bad_origin = _load(MATH_GRAPH)
    bad_origin["math_spec"]["axes"]["x"]["min"] = 1
    bad_origin["math_spec"]["axes"]["x"]["tick_values"] = [1, 2, 3, 4, 5, 6]
    bad_origin["math_spec"]["points"] = bad_origin["math_spec"]["points"][1:]
    bad_origin["math_spec"]["segments"] = bad_origin["math_spec"]["segments"][1:]
    bad_origin["guided_route"]["part_ids"] = ["x_axis", "y_axis", "p1", "p2", "p3", "p4", "p5", "p6"]
    bad_origin["guided_route"]["link_ids"] = ["s2", "s3", "s4", "s5", "s6"]
    with pytest.raises(ValidationError, match="origin_visible=True"):
        DiagramGraph.model_validate(bad_origin)

    # Same non-zero range with origin_visible=False succeeds cleanly
    bad_origin["math_spec"]["axes"]["x"]["origin_visible"] = False
    ok_g, ok_r = validate_graph_dict(bad_origin)
    assert ok_g is not None and ok_r.valid is True

    # Vertical line cannot be approved as linear_cartesian function graph
    vert = _load(MATH_GRAPH)
    vert["math_spec"]["points"] = vert["math_spec"]["points"][:3]
    for idx, pt in enumerate(vert["math_spec"]["points"]):
        pt["math_x"] = 2
        pt["image_x"] = 0.4401
        pt["math_y"] = idx * 20
        pt["image_y"] = 0.7529 - idx * 0.10293
    vert["math_spec"]["segments"] = [
        {"id": "s1", "from_point_id": "p0", "to_point_id": "p1", "trend": "increasing"},
        {"id": "s2", "from_point_id": "p1", "to_point_id": "p2", "trend": "increasing"},
    ]
    vert["guided_route"] = {"part_ids": ["x_axis", "y_axis", "p0", "p1", "p2"], "link_ids": ["s1", "s2"], "is_cycle": False}
    vert = _approve_math_dict(vert)
    _, r_vert = validate_graph_dict(vert)
    assert r_vert.valid is False
    assert any(i.code == "VERTICAL_LINE_NOT_FUNCTION_OF_X" for i in r_vert.issues)


# -------------------- NEW-05: calibration-aware slope tolerance --------------------


def test_new05_slight_rounding_warns_in_draft_and_errors_if_approved() -> None:
    draft = _load(MATH_GRAPH)
    draft["math_spec"]["points"][1]["math_y"] = 20.001
    _, r_draft = validate_graph_dict(draft)
    assert r_draft.valid is True
    assert any(
        i.code == "SLIGHT_SLOPE_DEVIATION_WITHIN_TOLERANCE" and i.severity == "warning"
        for i in r_draft.issues
    )

    approved = _approve_math_dict(draft)
    _, r_app = validate_graph_dict(approved)
    assert r_app.valid is False
    assert any(i.code == "INCONSISTENT_LINEAR_SLOPE" and i.severity == "error" for i in r_app.issues)


# -------------------- NEW-06: unsafe integers & NFC colliding keys --------------------


def test_new06_rejects_unsafe_numbers_and_nfc_colliding_keys() -> None:
    with pytest.raises(ValueError, match="safe range"):
        canonical_json({"v": (1 << 53) + 1})
    with pytest.raises(ValueError, match="safe range"):
        canonical_json({"v": float(1 << 53)})
    with pytest.raises(ValueError, match="safe range"):
        canonical_json({"v": 10**21})
    with pytest.raises(ValueError, match="NFC normalization"):
        canonical_json({"\u00e9": 1, "e\u0301": 2})


# -------------------- NEW-07: quiz feedback_wrong must not leak answers --------------------


@pytest.mark.parametrize(
    "pack_path",
    [REFLEX_EN, REF_DIR / "reflex_arc.ta.json", BLOOD_EN, BLOOD_TA, MATH_EN, MATH_TA],
)
def test_new07_quiz_feedback_wrong_does_not_leak_correct_answer(pack_path: Path) -> None:
    pack = _load(pack_path)
    for item in pack["quiz"]:
        cid = item.get("correct_option_id")
        if not cid:
            continue
        ans_text = next(o["text"] for o in item["options"] if o["id"] == cid)
        fw = item["feedback_wrong"]
        assert ans_text.lower() not in fw.lower(), f"{pack_path.name} {item['id']} leaks '{ans_text}'"
        # Also guard position_time_graph target coordinates such as "80 m" / "80 மீ"
        for m in re.findall(r"\b\d+\s*(?:m|s|மீ|வி)\b", ans_text, flags=re.IGNORECASE):
            assert m.lower() not in fw.lower(), f"{pack_path.name} {item['id']} leaks '{m}'"


# -------------------- NEW-08: schema_version & audio extension allowlist --------------------


def test_new08_schema_version_and_audio_extension_validation() -> None:
    v1_math = _load(MATH_GRAPH)
    v1_math["schema_version"] = "1.0"
    with pytest.raises(ValidationError, match="schema_version='1.1'"):
        DiagramGraph.model_validate(v1_math)

    mg, _ = load_and_validate_graph_file(MATH_GRAPH)
    assert mg is not None
    v1_pack = _load(MATH_EN)
    v1_pack["schema_version"] = "1.0"
    _, r_ver = validate_language_pack_dict(v1_pack, graph=mg)
    assert r_ver.valid is False
    assert any(i.code == "INCOMPATIBLE_SCHEMA_VERSION" for i in r_ver.issues)

    # Science diagram 1.0 pack vs 1.1 graph warns (not hard error) for forward extensibility.
    bg, _ = load_and_validate_graph_file(BLOOD_GRAPH)
    assert bg is not None
    v1_blood = _load(BLOOD_EN)
    v1_blood["schema_version"] = "1.0"
    _, r_warn = validate_language_pack_dict(v1_blood, graph=bg)
    assert r_warn.valid is True
    assert any(i.code == "SCHEMA_VERSION_MISMATCH" and i.severity == "warning" for i in r_warn.issues)

    for bad_audio in ("audio/file.exe", "audio/clip..mp3", "audio/.hidden.mp3", "audio/doc.pdf"):
        p = _load(REFLEX_EN)
        p["overview"]["audio_file"] = bad_audio
        with pytest.raises(ValidationError):
            LanguagePack.model_validate(p)

    ok_pack = _load(REFLEX_EN)
    ok_pack["overview"]["audio_file"] = "audio/ta/clip.MP3"
    ok_pack["parts"]["receptor"]["audio_file"] = "audio/ta/clip.m4a"
    assert LanguagePack.model_validate(ok_pack).overview.audio_file == "audio/ta/clip.MP3"


# -------------------- NEW-09: spatial_description sync & math resize invariance --------------------


def test_new09_human_blood_circulation_spatial_description_synced_with_en() -> None:
    bg = _load(BLOOD_GRAPH)
    ben = _load(BLOOD_EN)
    for part in bg["parts"]:
        assert part["spatial_description"] == ben["parts"][part["id"]]["spatial_description"], part["id"]


def test_math_calibration_resize_invariance_preserved() -> None:
    pos, _ = load_and_validate_graph_file(MATH_GRAPH)
    assert pos is not None and pos.math_spec is not None
    cx, cy = pos.math_spec.calibration.x, pos.math_spec.calibration.y
    for scale in (0.5, 3.2):
        for pt in pos.math_spec.points:
            assert pt.image_x is not None and pt.image_y is not None
            ex = _linear_calibrate(
                pt.image_x * scale, cx.anchor_1.image_x * scale, cx.anchor_1.math_value,
                cx.anchor_2.image_x * scale, cx.anchor_2.math_value,
            )
            ey = _linear_calibrate(
                pt.image_y * scale, cy.anchor_1.image_y * scale, cy.anchor_1.math_value,
                cy.anchor_2.image_y * scale, cy.anchor_2.math_value,
            )
            assert abs(ex - pt.math_x) <= cx.tolerance
            assert abs(ey - pt.math_y) <= cy.tolerance


# -------------------- NEW-10: axis IDs in ordering quiz & centre outside bbox --------------------


def test_new10_rejects_axis_ids_in_math_ordering_quiz_and_warns_centre_outside_bbox() -> None:
    mg, _ = load_and_validate_graph_file(MATH_GRAPH)
    assert mg is not None
    en = _load(MATH_EN)
    en["quiz"][3]["expected_order"] = ["x_axis", "y_axis", "p0"]
    _, r_ord = validate_language_pack_dict(en, graph=mg)
    assert r_ord.valid is False
    assert any(i.code == "AXIS_ID_IN_ORDERING_QUIZ" for i in r_ord.issues)

    # Disjoint centre vs bbox warns on both science and math graphs
    ra = _load(REFLEX_GRAPH)
    ra["parts"][0]["x"] = 0.05
    ra["parts"][0]["y"] = 0.05
    ra["parts"][0]["bbox"] = [0.8, 0.8, 0.95, 0.95]
    _, r_sci_bb = validate_graph_dict(ra)
    assert r_sci_bb.valid is True
    assert any(i.code == "CENTRE_OUTSIDE_BBOX" and i.severity == "warning" for i in r_sci_bb.issues)

    mp = _load(MATH_GRAPH)
    mp["math_spec"]["points"][0]["bbox"] = [0.8, 0.8, 0.95, 0.95]
    _, r_math_bb = validate_graph_dict(mp)
    assert any(i.code == "CENTRE_OUTSIDE_BBOX" and i.severity == "warning" for i in r_math_bb.issues)
