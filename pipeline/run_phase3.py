"""CLI runner for Phase 3: approval gate -> EN/TA drafting -> offline handover export.

Writes newly generated AI drafts to lessons/generated/ by default so Phase 1 reference
files in lessons/reference/ are NEVER overwritten automatically.

Exits non-zero if any requested module fails approval, generation, or validation.
"""

from __future__ import annotations

import argparse
from pathlib import Path

from .approval import ApprovalGateError, atomic_write_json
from .export_handover import export_lesson_bundle, write_handover_index
from .extractor import ExtractionError, load_gemini_settings
from .lesson_generator import generate_english_lesson, translate_english_to_tamil
from .validator import load_and_validate_graph_file, load_and_validate_language_pack_file


REPO_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_GRAPH_DIR = REPO_ROOT / "lessons" / "reference"
DEFAULT_GENERATED_DIR = REPO_ROOT / "lessons" / "generated"
DEFAULT_EXPORT_DIR = REPO_ROOT / "dist" / "handover"
MODULES = ("reflex_arc", "human_blood_circulation", "position_time_graph")


def main() -> int:
    parser = argparse.ArgumentParser(description="Run Phase 3 lesson drafting & handover export.")
    parser.add_argument("--module", choices=("all", *MODULES), default="all")
    parser.add_argument("--graph-dir", type=Path, default=DEFAULT_GRAPH_DIR)
    parser.add_argument("--out-dir", type=Path, default=DEFAULT_GENERATED_DIR)
    parser.add_argument("--export-dir", type=Path, default=DEFAULT_EXPORT_DIR)
    parser.add_argument("--env", type=Path, default=REPO_ROOT / ".env")
    parser.add_argument(
        "--dev-draft",
        action="store_true",
        help="Allow unapproved graphs for local development ONLY (outputs stay is_dev_draft_only=True).",
    )
    parser.add_argument(
        "--export-only",
        action="store_true",
        help="Skip Gemini calls and export existing graph + EN/TA JSONs from --graph-dir.",
    )
    parser.add_argument(
        "--export",
        action="store_true",
        help="Also export offline handover bundle(s) to --export-dir after generation.",
    )
    parser.add_argument(
        "--require-complete-assets",
        action="store_true",
        help="Block export if mandatory audio clips, disk files, or EN/TA packs are missing.",
    )
    parser.add_argument(
        "--audio-root",
        type=Path,
        default=None,
        help="Local directory containing recorded audio files to verify declared audio_file paths on disk.",
    )
    args = parser.parse_args()

    targets = MODULES if args.module == "all" else (args.module,)
    model_name: str | None = None
    if not args.export_only:
        try:
            _, model_name = load_gemini_settings(args.env)
        except ExtractionError as exc:
            print(f"[BLOCKED] {exc.kind}: {exc}")
            return 2

    failures = 0
    manifests: list[dict] = []

    for mod in targets:
        graph_path = args.graph_dir / f"{mod}.graph.json"
        graph, graph_report = load_and_validate_graph_file(graph_path)
        if graph is None:
            print(f"[FAIL] {mod}: failed to load {graph_path}")
            failures += 1
            continue

        try:
            if args.export_only:
                en_pack, _ = load_and_validate_language_pack_file(args.graph_dir / f"{mod}.en.json", graph=graph)
                ta_pack, _ = load_and_validate_language_pack_file(args.graph_dir / f"{mod}.ta.json", graph=graph)
                if en_pack is None or ta_pack is None:
                    print(f"[FAIL] {mod}: missing EN/TA packs in {args.graph_dir}")
                    failures += 1
                    continue
                manifest = export_lesson_bundle(
                    graph,
                    [en_pack, ta_pack],
                    args.export_dir,
                    allow_dev_draft=args.dev_draft,
                    require_complete_assets=args.require_complete_assets,
                    audio_root=args.audio_root,
                )
                manifests.append(manifest)
                print(
                    f"[EXPORTED] {mod}: mode={manifest['release_mode']} "
                    f"audio={manifest['recorded_audio_clips']}/{manifest['expected_audio_clips']}"
                )
                continue

            en_pack, en_rep = generate_english_lesson(
                graph,
                env_path=args.env,
                model_name=model_name,
                allow_dev_draft=args.dev_draft,
            )
            ta_pack, ta_rep = translate_english_to_tamil(
                en_pack,
                graph,
                env_path=args.env,
                model_name=model_name,
                allow_dev_draft=args.dev_draft,
            )
            atomic_write_json(args.out_dir / f"{mod}.en.json", en_pack.model_dump(mode="json"))
            atomic_write_json(args.out_dir / f"{mod}.ta.json", ta_pack.model_dump(mode="json"))
            print(
                f"[OK] {mod}: en_valid={en_rep.valid} ta_valid={ta_rep.valid} "
                f"status={en_pack.review.status} dev_draft_only={en_pack.review.is_dev_draft_only}"
            )
            if args.export:
                manifest = export_lesson_bundle(
                    graph,
                    [en_pack, ta_pack],
                    args.export_dir,
                    allow_dev_draft=args.dev_draft,
                    require_complete_assets=args.require_complete_assets,
                    audio_root=args.audio_root,
                )
                manifests.append(manifest)
        except (ApprovalGateError, ExtractionError, ValueError) as exc:
            tag = getattr(exc, "code", None) or getattr(exc, "kind", "error")
            print(f"[BLOCKED/FAIL] {mod} ({tag}): {exc}")
            failures += 1

    if manifests:
        index = write_handover_index(manifests, args.export_dir)
        print(
            f"[INDEX] mode={index['release_mode']} modules={index['module_count']} "
            f"audio={index['total_recorded_audio_clips']}/{index['total_expected_audio_clips']}"
        )

    return 1 if failures > 0 else 0


if __name__ == "__main__":
    raise SystemExit(main())
