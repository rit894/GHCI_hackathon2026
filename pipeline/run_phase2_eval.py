"""CLI runner to execute live Phase 2 Gemini extraction & reproducible evaluation (AUDIT-13 / AUDIT-19).

Requires local .env with GEMINI_API_KEY and GEMINI_MODEL (never committed).
Writes unapproved draft graphs into lessons/drafts/ and initial_ai_raw evaluation
reports into data/sample_eval/ — keeping raw AI scores strictly separate from
post-teacher-review scores.
"""

from __future__ import annotations

import argparse
from pathlib import Path

from .evaluator import evaluate_math_extraction, evaluate_science_extraction, save_eval_report
from .extractor import ExtractionError, extract_science_diagram, load_gemini_settings
from .math_extractor import extract_math_graph_draft
from .prompts import PROMPT_VERSION
from .validator import load_and_validate_graph_file


REPO_ROOT = Path(__file__).resolve().parents[1]
SCANS_DIR = REPO_ROOT / "data" / "raw_scans"
REF_DIR = REPO_ROOT / "lessons" / "reference"
DRAFTS_DIR = REPO_ROOT / "lessons" / "drafts"
EVAL_DIR = REPO_ROOT / "data" / "sample_eval"


def _save_graph(graph, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(graph.model_dump_json(indent=2) + "\n", encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(description="Run live Phase 2 Gemini extraction & evaluation.")
    parser.add_argument(
        "--module",
        choices=("all", "reflex_arc", "human_blood_circulation", "position_time_graph"),
        default="all",
    )
    parser.add_argument("--env", type=Path, default=REPO_ROOT / ".env")
    args = parser.parse_args()

    try:
        _, model_name = load_gemini_settings(args.env)
    except ExtractionError as exc:
        print(f"[BLOCKED] {exc.kind}: {exc}")
        return 2

    targets = (
        ("reflex_arc", "human_blood_circulation", "position_time_graph")
        if args.module == "all"
        else (args.module,)
    )

    had_failure = False
    for mod in targets:
        ref_graph, _ = load_and_validate_graph_file(REF_DIR / f"{mod}.graph.json")
        if ref_graph is None:
            print(f"[ERROR] Failed to load reference graph for {mod}")
            return 1
        img_path = SCANS_DIR / ref_graph.image.filename
        if not img_path.is_file():
            print(f"[SKIP] Missing local scan: {img_path}")
            continue

        try:
            if mod == "position_time_graph":
                extracted, report, _ = extract_math_graph_draft(
                    img_path,
                    diagram_id=mod,
                    source=ref_graph.source,
                    env_path=args.env,
                    snap_to_tick_spacing=True,
                )
                y_spacing = extracted.math_spec.axes.y.tick_spacing if extracted.math_spec else None
                eval_report = evaluate_math_extraction(
                    extracted,
                    ref_graph,
                    stage="initial_ai_raw",
                    model_name=model_name,
                    prompt_version=PROMPT_VERSION,
                    snap_step_used=y_spacing,
                )
            else:
                extracted, report = extract_science_diagram(
                    img_path,
                    diagram_id=mod,
                    diagram_type=ref_graph.diagram_type,
                    source=ref_graph.source,
                    env_path=args.env,
                )
                eval_report = evaluate_science_extraction(
                    extracted,
                    ref_graph,
                    stage="initial_ai_raw",
                    model_name=model_name,
                    prompt_version=PROMPT_VERSION,
                )
        except (ExtractionError, ValueError) as exc:
            kind = exc.kind if isinstance(exc, ExtractionError) else "extraction_error"
            print(f"[FAIL] {mod} ({kind}): {exc}")
            had_failure = True
            continue

        safe_model = "".join(ch if ch.isalnum() or ch in ".-_" else "_" for ch in model_name)
        draft_out = DRAFTS_DIR / f"{mod}.{safe_model}.p{PROMPT_VERSION}.raw_ai.graph.json"
        eval_out = EVAL_DIR / f"{mod}.{safe_model}.p{PROMPT_VERSION}.initial_ai_raw.eval.json"
        _save_graph(extracted, draft_out)
        save_eval_report(eval_report, eval_out)
        print(
            f"[OK] {mod}: valid={report.valid} errors={report.error_count} "
            f"warnings={report.warning_count} saved {eval_out.name}"
        )
    return 1 if had_failure else 0


if __name__ == "__main__":
    raise SystemExit(main())
