"""Offline tests for Phase 3 approval gate, EN/TA drafting, and handover export."""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

import pytest

from pipeline.approval import (
    ApprovalGateError,
    approve_graph,
    approve_language_pack,
    count_expected_audio_clips,
    invalidate_graph_approval,
    invalidate_language_pack_approval,
    require_approved_graph,
    require_approved_language_pack,
)
from pipeline.export_handover import export_lesson_bundle, write_handover_index
from pipeline.extractor import ExtractionError
from pipeline.hashing import compute_graph_hash, compute_language_pack_hash
from pipeline.lesson_generator import (
    ENGLISH_LESSON_SYSTEM_PROMPT,
    TAMIL_TRANSLATION_SYSTEM_PROMPT,
    generate_english_lesson,
    translate_english_to_tamil,
)
from pipeline.schemas import DiagramGraph, LanguagePack
from pipeline.validator import (
    load_and_validate_graph_file,
    load_and_validate_language_pack_file,
    validate_language_pack,
)


REPO_ROOT = Path(__file__).resolve().parents[1]
REF_DIR = REPO_ROOT / "lessons" / "reference"
DRAFT_REF_DIR = REPO_ROOT / "tests" / "fixtures" / "draft_reference"
MODULES = ("reflex_arc", "human_blood_circulation", "position_time_graph")


def _clear_flags_for_temp_approval(graph: DiagramGraph) -> DiagramGraph:
    """Clear unresolved review flags on an in-memory COPY for unit tests only."""
    g = graph.model_copy(deep=True)
    for part in g.parts:
        part.needs_attention = False
        part.uncertainty_note = None
    for link in g.links:
        link.needs_attention = False
        link.uncertainty_note = None
    if g.math_spec is not None:
        g.math_spec.axes.x.uncertainty_note = None
        g.math_spec.axes.y.uncertainty_note = None
        g.math_spec.variable_relationship.needs_human_review = False
        for pt in g.math_spec.points:
            pt.needs_attention = False
            pt.uncertainty_note = None
        for seg in g.math_spec.segments:
            seg.needs_attention = False
            seg.uncertainty_note = None
    return g


def _pack_to_mock_draft_json(pack: LanguagePack) -> str:
    """Serialize a reference pack into the lean LessonContentDraft JSON shape."""
    return json.dumps({
        "overview": {
            "title": pack.overview.title,
            "summary": pack.overview.summary,
            "part_count_text": pack.overview.part_count_text,
        },
        "parts": [
            {
                "id": pid,
                "label": p.label,
                "english_term": p.english_term,
                "explanation": p.explanation,
                "spatial_description": p.spatial_description,
            }
            for pid, p in pack.parts.items()
        ],
        "links": [
            {"id": lid, "label": l.label, "explanation": l.explanation}
            for lid, l in pack.links.items()
        ],
        "quiz": [
            {
                "id": q.id,
                "question_type": q.question_type,
                "prompt": q.prompt,
                "options": [o.model_dump() for o in q.options],
                "correct_option_id": q.correct_option_id,
                "expected_order": q.expected_order,
                "feedback_correct": q.feedback_correct,
                "feedback_wrong": q.feedback_wrong,
                "revisit_link_id": q.revisit_link_id,
                "revisit_part_id": q.revisit_part_id,
            }
            for q in pack.quiz
        ],
    }, ensure_ascii=False)


def test_approval_gate_blocks_draft_stale_and_flagged_graphs() -> None:
    for mod in MODULES:
        graph, _ = load_and_validate_graph_file(DRAFT_REF_DIR / f"{mod}.graph.json")
        assert graph is not None

        # Draft graphs strictly blocked without allow_dev_draft
        with pytest.raises(ApprovalGateError) as exc:
            require_approved_graph(graph, allow_dev_draft=False)
        assert exc.value.code == "graph_not_approved"

        # Cannot approve while unresolved mandatory review flags remain
        with pytest.raises(ApprovalGateError) as exc_flag:
            approve_graph(graph, reviewer_name="Test Reviewer")
        assert exc_flag.value.code == "unresolved_flags"

        # Clearing flags on temp copy allows approval
        clean = _clear_flags_for_temp_approval(graph)
        approved = approve_graph(clean, reviewer_name="Test Reviewer", reviewed_at="2026-12-27T10:00:00+05:30")
        ok, h = require_approved_graph(approved, allow_dev_draft=False)
        assert ok is True and h == compute_graph_hash(approved)

        # Editing after approval triggers stale_graph_hash
        tampered = approved.model_copy(deep=True)
        if tampered.content_kind == "math_graph" and tampered.math_spec is not None:
            tampered.math_spec.graph_title = "Modified Title"
        else:
            tampered.parts[0].role = "modified_role"
        with pytest.raises(ApprovalGateError) as exc_stale:
            require_approved_graph(tampered, allow_dev_draft=False)
        assert exc_stale.value.code == "stale_graph_hash"

        # Explicit invalidation resets status to needs_review
        reset = invalidate_graph_approval(tampered)
        assert reset.structure_review.status == "needs_review"
        assert reset.structure_review.reviewer_name is None


def test_language_pack_approval_and_invalidation() -> None:
    graph, _ = load_and_validate_graph_file(DRAFT_REF_DIR / "reflex_arc.graph.json")
    assert graph is not None
    en_pack, _ = load_and_validate_language_pack_file(DRAFT_REF_DIR / "reflex_arc.en.json", graph=graph)
    assert en_pack is not None

    # Cannot approve pack when graph is still draft
    with pytest.raises(ApprovalGateError) as exc:
        approve_language_pack(en_pack, graph, approved_by="Test Reviewer")
    assert exc.value.code == "graph_not_approved"

    # Approve both on temp copies
    approved_graph = approve_graph(_clear_flags_for_temp_approval(graph), reviewer_name="Science Reviewer")
    approved_en = approve_language_pack(en_pack, approved_graph, approved_by="Language Reviewer")
    assert approved_en.review.status == "approved"
    assert approved_en.review.is_dev_draft_only is False
    assert approved_en.review.content_hash == compute_language_pack_hash(approved_en)
    assert require_approved_language_pack(approved_en, approved_graph) is True

    # Editing approved text invalidates pack hash
    edited = approved_en.model_copy(deep=True)
    edited.overview.summary = "Edited text after approval."
    with pytest.raises(ApprovalGateError) as exc_stale:
        require_approved_language_pack(edited, approved_graph)
    assert exc_stale.value.code == "stale_pack_hash"

    # Explicit reset clears approval and restores is_dev_draft_only=True
    reset = invalidate_language_pack_approval(edited)
    assert reset.review.status == "in_review"
    assert reset.review.is_dev_draft_only is True
    assert reset.review.approved_by is None


@pytest.mark.parametrize("mod", MODULES)
def test_mocked_en_and_ta_generation_all_three_modules(mod: str) -> None:
    graph, _ = load_and_validate_graph_file(DRAFT_REF_DIR / f"{mod}.graph.json")
    assert graph is not None
    ref_en, _ = load_and_validate_language_pack_file(DRAFT_REF_DIR / f"{mod}.en.json", graph=graph)
    ref_ta, _ = load_and_validate_language_pack_file(DRAFT_REF_DIR / f"{mod}.ta.json", graph=graph)
    assert ref_en is not None and ref_ta is not None

    # Verify prompt-injection fences are present in system prompts
    assert "untrusted data" in ENGLISH_LESSON_SYSTEM_PROMPT.lower()
    assert "untrusted data" in TAMIL_TRANSLATION_SYSTEM_PROMPT.lower()

    # Dev-draft mode against unapproved reference graph keeps outputs strictly draft
    en_draft, en_rep = generate_english_lesson(
        graph,
        llm_caller=lambda **_: _pack_to_mock_draft_json(ref_en),
        model_name="mock-model",
        allow_dev_draft=True,
    )
    assert en_rep.valid is True
    assert en_draft.review.status == "draft"
    assert en_draft.review.is_dev_draft_only is True
    assert en_draft.provenance.drafted_by == "gemini_en_draft"
    assert "DEV DRAFT ONLY" in (en_draft.review.notes or "")
    assert en_draft.overview.audio_file is None

    ta_draft, ta_rep = translate_english_to_tamil(
        en_draft,
        graph,
        llm_caller=lambda **_: _pack_to_mock_draft_json(ref_ta),
        model_name="mock-model",
        allow_dev_draft=True,
    )
    assert ta_rep.valid is True
    assert ta_draft.review.status == "draft"
    assert ta_draft.review.is_dev_draft_only is True
    assert ta_draft.provenance.drafted_by == "gemini_en_to_ta_translation"
    assert ta_draft.provenance.source_language == "en"
    assert ta_draft.linked_graph_hash == compute_graph_hash(graph)
    assert validate_language_pack(ta_draft, graph=graph).valid is True


def test_generator_rejects_hallucinated_ids_and_quiz_tampering() -> None:
    graph, _ = load_and_validate_graph_file(DRAFT_REF_DIR / "reflex_arc.graph.json")
    assert graph is not None
    ref_en, _ = load_and_validate_language_pack_file(DRAFT_REF_DIR / "reflex_arc.en.json", graph=graph)
    ref_ta, _ = load_and_validate_language_pack_file(DRAFT_REF_DIR / "reflex_arc.ta.json", graph=graph)
    assert ref_en is not None and ref_ta is not None

    # Invented part ID rejected
    bad_en = json.loads(_pack_to_mock_draft_json(ref_en))
    bad_en["parts"].append({
        "id": "hallucinated_organ",
        "label": "Fake",
        "english_term": "Fake",
        "explanation": "Not in graph.",
    })
    with pytest.raises(ExtractionError, match="hallucinated_organ"):
        generate_english_lesson(
            graph,
            llm_caller=lambda **_: json.dumps(bad_en),
            allow_dev_draft=True,
        )

    # Altered Tamil quiz correct_option_id rejected
    en_draft, _ = generate_english_lesson(
        graph,
        llm_caller=lambda **_: _pack_to_mock_draft_json(ref_en),
        allow_dev_draft=True,
    )
    bad_ta = json.loads(_pack_to_mock_draft_json(ref_ta))
    bad_ta["quiz"][0]["correct_option_id"] = "b"
    with pytest.raises(ExtractionError, match="altered quiz structure"):
        translate_english_to_tamil(
            en_draft,
            graph,
            llm_caller=lambda **_: json.dumps(bad_ta),
            allow_dev_draft=True,
        )

    # Production generation blocked for draft graph
    with pytest.raises(ApprovalGateError):
        generate_english_lesson(
            graph,
            llm_caller=lambda **_: _pack_to_mock_draft_json(ref_en),
            allow_dev_draft=False,
        )


def test_handover_export_dev_draft_and_approved_modes(tmp_path: Path) -> None:
    total_expected_audio = 0
    manifests = []
    for mod in MODULES:
        graph, _ = load_and_validate_graph_file(DRAFT_REF_DIR / f"{mod}.graph.json")
        assert graph is not None
        en_pack, _ = load_and_validate_language_pack_file(DRAFT_REF_DIR / f"{mod}.en.json", graph=graph)
        ta_pack, _ = load_and_validate_language_pack_file(DRAFT_REF_DIR / f"{mod}.ta.json", graph=graph)
        assert en_pack is not None and ta_pack is not None
        total_expected_audio += count_expected_audio_clips(en_pack)[1]
        total_expected_audio += count_expected_audio_clips(ta_pack)[1]

        # Production export strictly blocked on unapproved reference files
        with pytest.raises(ApprovalGateError):
            export_lesson_bundle(graph, [en_pack, ta_pack], tmp_path / "prod", allow_dev_draft=False)

        # Dev-draft export writes manifest with explicit dev_draft_only labels & zero raw scans
        manifest = export_lesson_bundle(graph, [en_pack, ta_pack], tmp_path / "dev", allow_dev_draft=True)
        manifests.append(manifest)
        assert manifest["release_mode"] == "dev_draft_only"
        assert manifest["is_dev_draft_only"] is True
        assert manifest["raw_image_included"] is False
        assert manifest["audio_status"] == "pending_recording"
        assert "tamper detection" in manifest["integrity_note"].lower()
        assert (tmp_path / "dev" / mod / "manifest.json").is_file()

    assert total_expected_audio == 130
    index = write_handover_index(manifests, tmp_path / "dev")
    assert index["release_mode"] == "dev_draft_only"
    assert index["total_recorded_audio_clips"] == 0
    assert index["total_expected_audio_clips"] == 130

    # Approved EN+TA WITHOUT audio MUST NOT be classified as student-ready
    g_raw, _ = load_and_validate_graph_file(DRAFT_REF_DIR / "reflex_arc.graph.json")
    assert g_raw is not None
    en_raw, _ = load_and_validate_language_pack_file(DRAFT_REF_DIR / "reflex_arc.en.json", graph=g_raw)
    ta_raw, _ = load_and_validate_language_pack_file(DRAFT_REF_DIR / "reflex_arc.ta.json", graph=g_raw)
    assert en_raw is not None and ta_raw is not None
    g_app = approve_graph(_clear_flags_for_temp_approval(g_raw), reviewer_name="Science Teacher")
    en_app = approve_language_pack(en_raw, g_app, approved_by="English Reviewer")
    ta_app = approve_language_pack(ta_raw, g_app, approved_by="Tamil Reviewer")

    missing_audio_manifest = export_lesson_bundle(
        g_app, [en_app, ta_app], tmp_path / "approved_no_audio", allow_dev_draft=False
    )
    assert missing_audio_manifest["release_mode"] == "content_approved_missing_assets"
    assert missing_audio_manifest["content_approved"] is True
    assert missing_audio_manifest["student_release_ready"] is False
    assert missing_audio_manifest["is_dev_draft_only"] is False
    assert missing_audio_manifest["missing_assets"] == ["audio_clips"]
    assert missing_audio_manifest["audio_status"] == "pending_recording"
    assert missing_audio_manifest["image_asset_status"] == "external_local_required"
    assert missing_audio_manifest["overlapping_bbox_pairs"] >= 1

    # Strict release flag MUST hard-block export while audio clips are missing
    with pytest.raises(ApprovalGateError) as exc_inc:
        export_lesson_bundle(
            g_app,
            [en_app, ta_app],
            tmp_path / "strict_blocked",
            allow_dev_draft=False,
            require_complete_assets=True,
        )
    assert exc_inc.value.code == "incomplete_release_assets"

    # Index reflects content_approved=True, student_release_ready=False when audio is missing
    missing_idx = write_handover_index([missing_audio_manifest], tmp_path / "approved_no_audio")
    assert missing_idx["release_mode"] == "content_approved_missing_assets"
    assert missing_idx["content_approved"] is True
    assert missing_idx["student_release_ready"] is False

    # Approved EN+TA WITH complete audio asset paths achieves release_mode='approved_student_ready'
    def _attach_dummy_audio(pack: LanguagePack) -> LanguagePack:
        copy = pack.model_copy(deep=True)
        lang = copy.language
        copy.overview.audio_file = f"audio/{lang}/overview.mp3"
        for pid, p in copy.parts.items():
            p.audio_file = f"audio/{lang}/part_{pid}.mp3"
        for lid, l in copy.links.items():
            l.audio_file = f"audio/{lang}/link_{lid}.mp3"
        for q in copy.quiz:
            q.audio_file = f"audio/{lang}/quiz_{q.id}.mp3"
        return copy

    en_complete = approve_language_pack(_attach_dummy_audio(en_raw), g_app, approved_by="English Reviewer")
    ta_complete = approve_language_pack(_attach_dummy_audio(ta_raw), g_app, approved_by="Tamil Reviewer")

    # P3-BUG-03: Declared audio strings WITHOUT audio_root / real files MUST NOT pass as student-ready
    unverified_manifest = export_lesson_bundle(
        g_app,
        [en_complete, ta_complete],
        tmp_path / "approved_unverified_audio",
        allow_dev_draft=False,
    )
    assert unverified_manifest["release_mode"] == "content_approved_missing_assets"
    assert unverified_manifest["audio_status"] == "declared_unverified"
    assert unverified_manifest["audio_files_verified"] is False
    assert unverified_manifest["student_release_ready"] is False
    with pytest.raises(ApprovalGateError) as exc_unver:
        export_lesson_bundle(
            g_app,
            [en_complete, ta_complete],
            tmp_path / "strict_no_audio_root",
            allow_dev_draft=False,
            require_complete_assets=True,
        )
    assert exc_unver.value.code == "incomplete_release_assets"

    # P3-BUG-03: Empty audio_root (files missing on disk) MUST also block student-ready export
    empty_audio_dir = tmp_path / "empty_audio"
    empty_audio_dir.mkdir()
    with pytest.raises(ApprovalGateError) as exc_missing_disk:
        export_lesson_bundle(
            g_app,
            [en_complete, ta_complete],
            tmp_path / "strict_missing_files",
            allow_dev_draft=False,
            require_complete_assets=True,
            audio_root=empty_audio_dir,
        )
    assert exc_missing_disk.value.code == "incomplete_release_assets"

    # P3-BUG-04: Single-language (EN-only) bundle MUST NOT claim student_release_ready=True
    audio_root = tmp_path / "audio_assets"
    for pack in (en_complete, ta_complete):
        for rel in (
            [pack.overview.audio_file]
            + [p.audio_file for p in pack.parts.values()]
            + [l.audio_file for l in pack.links.values()]
            + [q.audio_file for q in pack.quiz]
        ):
            assert rel is not None
            dest = audio_root / rel
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(b"ID3dummy")

    single_lang_manifest = export_lesson_bundle(
        g_app,
        [en_complete],
        tmp_path / "approved_en_only",
        allow_dev_draft=False,
        audio_root=audio_root,
    )
    assert single_lang_manifest["student_release_ready"] is False
    assert single_lang_manifest["missing_languages"] == ["ta"]
    with pytest.raises(ApprovalGateError) as exc_lang:
        export_lesson_bundle(
            g_app,
            [en_complete],
            tmp_path / "strict_en_only",
            allow_dev_draft=False,
            require_complete_assets=True,
            audio_root=audio_root,
        )
    assert exc_lang.value.code == "incomplete_release_assets"

    ready_manifest = export_lesson_bundle(
        g_app,
        [en_complete, ta_complete],
        tmp_path / "approved_complete",
        allow_dev_draft=False,
        require_complete_assets=True,
        audio_root=audio_root,
    )
    assert ready_manifest["release_mode"] == "approved_student_ready"
    assert ready_manifest["content_approved"] is True
    assert ready_manifest["student_release_ready"] is True
    assert ready_manifest["audio_files_verified"] is True
    assert ready_manifest["missing_assets"] == []
    assert ready_manifest["missing_languages"] == []
    assert ready_manifest["audio_status"] == "complete"
    ready_idx = write_handover_index([ready_manifest], tmp_path / "approved_complete")
    assert ready_idx["release_mode"] == "approved_student_ready"
    assert ready_idx["student_release_ready"] is True


def test_run_phase3_cli_export_gate(tmp_path: Path) -> None:
    blocked = subprocess.run(
        [
            sys.executable,
            "-m",
            "pipeline.run_phase3",
            "--module",
            "reflex_arc",
            "--graph-dir",
            str(DRAFT_REF_DIR),
            "--export-only",
            "--export-dir",
            str(tmp_path / "out1"),
        ],
        cwd=REPO_ROOT,
        capture_output=True,
        text=True,
    )
    assert blocked.returncode != 0
    assert "BLOCKED" in blocked.stdout

    ok = subprocess.run(
        [
            sys.executable,
            "-m",
            "pipeline.run_phase3",
            "--module",
            "all",
            "--graph-dir",
            str(DRAFT_REF_DIR),
            "--export-only",
            "--dev-draft",
            "--export-dir",
            str(tmp_path / "out2"),
        ],
        cwd=REPO_ROOT,
        capture_output=True,
        text=True,
    )
    assert ok.returncode == 0
    assert (tmp_path / "out2" / "index.json").is_file()


def test_tamil_generator_rejects_stray_foreign_scripts_and_generated_packs_are_clean() -> None:
    from pipeline.lesson_generator import _find_unexpected_tamil_chars

    graph, _ = load_and_validate_graph_file(REF_DIR / "reflex_arc.graph.json")
    assert graph is not None
    ref_en, _ = load_and_validate_language_pack_file(REF_DIR / "reflex_arc.en.json", graph=graph)
    ref_ta, _ = load_and_validate_language_pack_file(REF_DIR / "reflex_arc.ta.json", graph=graph)
    assert ref_en is not None and ref_ta is not None

    en_draft, _ = generate_english_lesson(
        graph,
        llm_caller=lambda **_: _pack_to_mock_draft_json(ref_en),
        allow_dev_draft=True,
    )
    for bad_char in ("र", "绘"):
        bad_ta = json.loads(_pack_to_mock_draft_json(ref_ta))
        bad_ta["overview"]["summary"] += bad_char
        with pytest.raises(ExtractionError, match="non-Tamil characters"):
            translate_english_to_tamil(
                en_draft,
                graph,
                llm_caller=lambda **_: json.dumps(bad_ta, ensure_ascii=False),
                allow_dev_draft=True,
            )

    # All committed generated Tamil drafts pass the script check and have no stray 'It' or typos
    gen_dir = REPO_ROOT / "lessons" / "generated"
    for mod in MODULES:
        g, _ = load_and_validate_graph_file(REF_DIR / f"{mod}.graph.json")
        assert g is not None
        ta, rep = load_and_validate_language_pack_file(gen_dir / f"{mod}.ta.json", graph=g)
        assert ta is not None and rep.valid is True
        assert _find_unexpected_tamil_chars(ta) == []
        ta_dump = json.dumps(ta.model_dump(mode="json"), ensure_ascii=False)
        assert " It" not in ta_dump
        assert "மேேல" not in ta_dump
        assert "மதிட்டைக்" not in ta_dump
        assert "படியடியாப்" not in ta_dump
        assert "இரத்தத்தைப் நுரையீரல்" not in ta_dump


def test_tamil_generator_blocks_dropped_quiz_and_altered_english_term() -> None:
    graph, _ = load_and_validate_graph_file(REF_DIR / "reflex_arc.graph.json")
    assert graph is not None
    ref_en, _ = load_and_validate_language_pack_file(REF_DIR / "reflex_arc.en.json", graph=graph)
    ref_ta, _ = load_and_validate_language_pack_file(REF_DIR / "reflex_arc.ta.json", graph=graph)
    assert ref_en is not None and ref_ta is not None

    # Give English draft 5 quiz items so dropping 1 in Tamil still has >= 4 items
    en_five = ref_en.model_copy(deep=True)
    extra_q = en_five.quiz[0].model_copy(deep=True)
    extra_q.id = "q5_extra"
    en_five.quiz.append(extra_q)
    en_draft, _ = generate_english_lesson(
        graph,
        llm_caller=lambda **_: _pack_to_mock_draft_json(en_five),
        allow_dev_draft=True,
    )

    # P3-BUG-01: Tamil drops q5_extra (4 items remain, all valid IDs) -> must fail
    dropped_ta = json.loads(_pack_to_mock_draft_json(ref_ta))
    with pytest.raises(ExtractionError, match="dropped quiz item"):
        translate_english_to_tamil(
            en_draft,
            graph,
            llm_caller=lambda **_: json.dumps(dropped_ta, ensure_ascii=False),
            allow_dev_draft=True,
        )

    # P3-BUG-02: Tamil alters english_term on stimulus -> must fail
    en_std, _ = generate_english_lesson(
        graph,
        llm_caller=lambda **_: _pack_to_mock_draft_json(ref_en),
        allow_dev_draft=True,
    )
    bad_term_ta = json.loads(_pack_to_mock_draft_json(ref_ta))
    bad_term_ta["parts"][0]["english_term"] = "தூண்டல்"
    with pytest.raises(ExtractionError, match="altered english_term"):
        translate_english_to_tamil(
            en_std,
            graph,
            llm_caller=lambda **_: json.dumps(bad_term_ta, ensure_ascii=False),
            allow_dev_draft=True,
        )


def test_generated_english_circulation_hints_do_not_leak_answers() -> None:
    graph, _ = load_and_validate_graph_file(REF_DIR / "human_blood_circulation.graph.json")
    assert graph is not None
    gen_en, rep = load_and_validate_language_pack_file(
        REPO_ROOT / "lessons" / "generated" / "human_blood_circulation.en.json",
        graph=graph,
    )
    assert gen_en is not None and rep.valid is True
    q_map = {q.id: q for q in gen_en.quiz}
    assert "left chambers" not in q_map["q_twostep_heart_left"].feedback_wrong.lower()
    assert "leads to the aorta" not in q_map["q_order_circulation"].feedback_wrong.lower()
