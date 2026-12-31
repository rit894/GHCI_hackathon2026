from pathlib import Path
import csv

from scripts.analyze_eval_results import analyze_csv, format_text

HEADER = [
    "participant_code",
    "vision_group",
    "is_preliminary",
    "language",
    "module",
    "condition",
    "order",
    "question_set",
    "correct",
    "total",
    "help_requests",
    "completed",
    "time_seconds",
    "confidence_1to5",
    "connection_picture_1to5",
    "orientation_1to5",
    "effort_1to5",
    "used_audio",
    "playback_speed",
    "speed_followable",
    "dimming_level",
    "surroundings_visible",
    "readability_1to5",
    "comfort_1to5",
    "haptics_status",
    "notes",
]


def _write_csv(path: Path, rows: list[list[str]]) -> None:
    with path.open("w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(HEADER)
        w.writerows(rows)


def test_real_repo_template_reports_not_conducted() -> None:
    repo_csv = Path(__file__).resolve().parents[1] / "docs" / "qa" / "results_template.csv"
    report = analyze_csv(repo_csv)
    assert report["status"] == "not_conducted"
    assert report["genuine_learner_rows"] == 0
    assert report["preliminary_dry_run_rows"] == 3
    txt = format_text(report)
    assert txt.startswith("Evaluation not yet conducted")
    assert "preliminary dry-run / self-test" in txt
    assert "sighted" not in txt.lower()


def test_preliminary_dry_runs_excluded_from_learner_totals(tmp_path: Path) -> None:
    csv_path = tmp_path / "dry.csv"
    _write_csv(
        csv_path,
        [
            [
                "DRY-1", "preliminary_sighted_dry_run", "yes", "en", "reflex_arc", "W",
                "1", "A", "4", "4", "0", "yes", "120", "5", "NA", "NA", "NA",
                "yes", "1", "yes", "off", "yes", "5", "5", "not_in_build", "dry run",
            ],
            [
                "DRY-2", "low_vision", "yes", "en", "position_time_graph", "W",
                "NA", "NA", "NA", "NA", "1", "yes", "360", "4", "NA", "NA", "NA",
                "yes", "1.0", "yes", "low", "yes", "3", "4", "not_in_build", "self-test",
            ],
        ],
    )
    report = analyze_csv(csv_path)
    assert report["status"] == "not_conducted"
    assert report["genuine_learner_rows"] == 0
    assert report["preliminary_dry_run_rows"] == 2
    txt = format_text(report)
    assert "EXCLUDED" in txt
    assert "preliminary dry-run / self-test" in txt
    assert "sighted" not in txt.lower()


def test_computes_deltas_and_handles_missing_values(tmp_path: Path) -> None:
    csv_path = tmp_path / "synth.csv"
    _write_csv(
        csv_path,
        [
            [
                "P1", "blind", "no", "ta", "reflex_arc", "W",
                "1", "A", "4", "4", "1", "yes", "200", "4", "5", "4", "4",
                "yes", "1", "yes", "NA", "NA", "NA", "NA", "not_in_build", "",
            ],
            [
                "P1", "blind", "no", "ta", "human_blood_circulation", "T",
                "2", "B", "2", "4", "3", "no", "300", "2", "2", "2", "2",
                "no", "NA", "NA", "NA", "NA", "NA", "NA", "not_in_build", "",
            ],
            # Missing confidence & malformed time handled safely without crashing
            [
                "P2", "low_vision", "no", "en", "position_time_graph", "W",
                "1", "A", "3", "4", "0", "yes", "NA", "", "NA", "NA", "NA",
                "yes", "1.25", "yes", "medium", "yes", "4", "4", "not_in_build", "",
            ],
            # Sighted dry run must still be excluded
            [
                "DRY-9", "preliminary_sighted_dry_run", "yes", "en", "reflex_arc", "T",
                "1", "A", "4", "4", "0", "yes", "60", "5", "NA", "NA", "NA",
                "no", "NA", "NA", "NA", "NA", "NA", "NA", "not_in_build", "",
            ],
        ],
    )
    report = analyze_csv(csv_path)
    assert report["status"] == "conducted"
    assert report["overall"]["participant_count"] == 2
    assert report["overall"]["correct_sum"] == 9
    assert report["overall"]["total_sum"] == 12
    assert report["overall"]["pooled_accuracy_pct"] == 75.0
    assert report["preliminary_dry_run_rows"] == 1
    assert report["walkthrough_vs_text_delta"]["accuracy_pct_delta_W_minus_T"] == 37.5
    assert any("n=2 < 4" in lim for lim in report["limitations"])
    txt = format_text(report)
    assert "W minus T" in txt
