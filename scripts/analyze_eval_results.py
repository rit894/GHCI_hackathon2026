#!/usr/bin/env python3
"""Analyze genuine Diagram Walkthrough evaluation rows from results_template.csv.

Strictly separates preliminary sighted dry runs from real blind/low-vision
learner data. When no genuine learner rows exist, prints:
    Evaluation not yet conducted
and emits zero fabricated statistics.
"""
from __future__ import annotations

import argparse
import csv
import json
import statistics
import sys
from collections import defaultdict
from pathlib import Path
from typing import Any

DEFAULT_CSV = Path(__file__).resolve().parents[1] / "docs" / "qa" / "results_template.csv"

REQUIRED_COLUMNS = (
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
)


def _to_float(val: str | None) -> float | None:
    if val is None:
        return None
    s = val.strip()
    if not s or s.upper() == "NA":
        return None
    try:
        num = float(s)
    except ValueError:
        return None
    if num != num or num in (float("inf"), float("-inf")):
        return None
    return num


def _to_int(val: str | None) -> int | None:
    f = _to_float(val)
    if f is None or not f.is_integer():
        return None
    return int(f)


def _is_preliminary_row(row: dict[str, str]) -> bool:
    flag = (row.get("is_preliminary") or "").strip().lower()
    grp = (row.get("vision_group") or "").strip().lower()
    code = (row.get("participant_code") or "").strip().upper()
    return (
        flag in ("yes", "true", "1")
        or "preliminary" in grp
        or "sighted" in grp
        or code.startswith("DRY")
    )


def _mean_or_none(vals: list[float]) -> float | None:
    return round(statistics.mean(vals), 3) if vals else None


def _summarize_rows(rows: list[dict[str, str]]) -> dict[str, Any]:
    participants = sorted(
        {
            (r.get("participant_code") or "").strip()
            for r in rows
            if (r.get("participant_code") or "").strip()
        }
    )
    correct_sum = 0
    total_sum = 0
    accuracy_pct_rows: list[float] = []
    help_vals: list[float] = []
    time_vals: list[float] = []
    conf_vals: list[float] = []
    orient_vals: list[float] = []
    conn_vals: list[float] = []
    effort_vals: list[float] = []
    read_vals: list[float] = []
    comfort_vals: list[float] = []
    completed_yes = 0
    completed_known = 0
    speed_yes = 0
    speed_known = 0
    audio_yes = 0
    audio_known = 0
    missing_fields = 0

    for r in rows:
        c = _to_int(r.get("correct"))
        t = _to_int(r.get("total"))
        if c is not None and t is not None and t > 0 and 0 <= c <= t:
            correct_sum += c
            total_sum += t
            accuracy_pct_rows.append((c / t) * 100.0)
        else:
            missing_fields += 1

        hr = _to_int(r.get("help_requests"))
        if hr is not None and hr >= 0:
            help_vals.append(float(hr))
        else:
            missing_fields += 1

        ts = _to_float(r.get("time_seconds"))
        if ts is not None and ts >= 0:
            time_vals.append(ts)
        else:
            missing_fields += 1

        comp = (r.get("completed") or "").strip().lower()
        if comp in ("yes", "no", "timed_out"):
            completed_known += 1
            if comp == "yes":
                completed_yes += 1

        conf = _to_float(r.get("confidence_1to5"))
        if conf is not None and 1 <= conf <= 5:
            conf_vals.append(conf)

        for field, target in (
            ("orientation_1to5", orient_vals),
            ("connection_picture_1to5", conn_vals),
            ("effort_1to5", effort_vals),
            ("readability_1to5", read_vals),
            ("comfort_1to5", comfort_vals),
        ):
            v = _to_float(r.get(field))
            if v is not None and 1 <= v <= 5:
                target.append(v)

        ua = (r.get("used_audio") or "").strip().lower()
        if ua in ("yes", "no"):
            audio_known += 1
            if ua == "yes":
                audio_yes += 1

        sf = (r.get("speed_followable") or "").strip().lower()
        if sf in ("yes", "no"):
            speed_known += 1
            if sf == "yes":
                speed_yes += 1

    return {
        "row_count": len(rows),
        "participant_count": len(participants),
        "participants": participants,
        "correct_sum": correct_sum,
        "total_sum": total_sum,
        "pooled_accuracy_pct": (
            round((correct_sum / total_sum) * 100.0, 2) if total_sum > 0 else None
        ),
        "mean_task_accuracy_pct": _mean_or_none(accuracy_pct_rows),
        "completed_yes": completed_yes,
        "completed_known": completed_known,
        "completion_rate_pct": (
            round((completed_yes / completed_known) * 100.0, 2)
            if completed_known > 0
            else None
        ),
        "help_requests_total": int(sum(help_vals)) if help_vals else None,
        "help_requests_mean": _mean_or_none(help_vals),
        "time_seconds_mean": _mean_or_none(time_vals),
        "time_seconds_median": (
            round(statistics.median(time_vals), 3) if time_vals else None
        ),
        "time_seconds_min": round(min(time_vals), 3) if time_vals else None,
        "time_seconds_max": round(max(time_vals), 3) if time_vals else None,
        "confidence_mean_1to5": _mean_or_none(conf_vals),
        "orientation_mean_1to5": _mean_or_none(orient_vals),
        "connection_picture_mean_1to5": _mean_or_none(conn_vals),
        "effort_mean_1to5": _mean_or_none(effort_vals),
        "readability_mean_1to5": _mean_or_none(read_vals),
        "comfort_mean_1to5": _mean_or_none(comfort_vals),
        "audio_used_count": f"{audio_yes}/{audio_known}" if audio_known else None,
        "speed_followable_count": (
            f"{speed_yes}/{speed_known}" if speed_known else None
        ),
        "missing_core_fields": missing_fields,
    }


def analyze_csv(csv_path: Path) -> dict[str, Any]:
    if not csv_path.exists():
        raise FileNotFoundError(f"Evaluation CSV not found: {csv_path}")

    with csv_path.open("r", encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        fieldnames = reader.fieldnames or []
        missing_cols = [c for c in REQUIRED_COLUMNS if c not in fieldnames]
        if missing_cols:
            raise ValueError(f"Missing required CSV columns: {missing_cols}")
        raw_rows = [
            {k: (v or "").strip() for k, v in row.items() if k is not None}
            for row in reader
            if any((v or "").strip() for v in row.values())
        ]

    prelim_rows = [r for r in raw_rows if _is_preliminary_row(r)]
    learner_rows = [r for r in raw_rows if not _is_preliminary_row(r)]

    if not learner_rows:
        return {
            "status": "not_conducted",
            "message": "Evaluation not yet conducted",
            "csv_path": str(csv_path),
            "genuine_learner_rows": 0,
            "preliminary_sighted_dry_run_rows": len(prelim_rows),
            "preliminary_note": (
                "Sighted dry-run rows are present and excluded from learner totals."
                if prelim_rows
                else None
            ),
            "preliminary_summary": _summarize_rows(prelim_rows) if prelim_rows else None,
        }

    by_condition: dict[str, list[dict[str, str]]] = defaultdict(list)
    by_module: dict[str, list[dict[str, str]]] = defaultdict(list)
    by_group: dict[str, list[dict[str, str]]] = defaultdict(list)
    for r in learner_rows:
        by_condition[(r.get("condition") or "UNKNOWN").upper()].append(r)
        by_module[(r.get("module") or "UNKNOWN").lower()].append(r)
        by_group[(r.get("vision_group") or "UNKNOWN").lower()].append(r)

    overall = _summarize_rows(learner_rows)
    cond_summary = {k: _summarize_rows(v) for k, v in sorted(by_condition.items())}
    mod_summary = {k: _summarize_rows(v) for k, v in sorted(by_module.items())}
    grp_summary = {k: _summarize_rows(v) for k, v in sorted(by_group.items())}

    w_vs_t: dict[str, Any] | None = None
    if "W" in cond_summary and "T" in cond_summary:
        ws, ts = cond_summary["W"], cond_summary["T"]

        def _delta(key: str) -> float | None:
            a, b = ws.get(key), ts.get(key)
            if isinstance(a, (int, float)) and isinstance(b, (int, float)):
                return round(a - b, 3)
            return None

        w_vs_t = {
            "accuracy_pct_delta_W_minus_T": _delta("pooled_accuracy_pct"),
            "completion_rate_pct_delta_W_minus_T": _delta("completion_rate_pct"),
            "help_requests_mean_delta_W_minus_T": _delta("help_requests_mean"),
            "time_seconds_mean_delta_W_minus_T": _delta("time_seconds_mean"),
            "confidence_mean_delta_W_minus_T": _delta("confidence_mean_1to5"),
        }

    limitations: list[str] = []
    if overall["participant_count"] < 4:
        limitations.append(
            f"Very small sample (n={overall['participant_count']} < 4): report individuals separately; do not generalize as a group effect."
        )
    elif overall["participant_count"] < 12:
        limitations.append(
            f"Small pilot sample (n={overall['participant_count']}): descriptive findings only, not statistically powered proof."
        )
    for grp, summary in grp_summary.items():
        if summary["participant_count"] < 4:
            limitations.append(
                f"Vision group '{grp}' has n={summary['participant_count']} (< 4)."
            )
    if "W" not in cond_summary or "T" not in cond_summary:
        limitations.append(
            "Both walkthrough (W) and baseline text (T) conditions are required before computing W vs. T differences."
        )
    if overall["missing_core_fields"] > 0:
        limitations.append(
            f"{overall['missing_core_fields']} missing/invalid core metric entries skipped cleanly."
        )
    if prelim_rows:
        limitations.append(
            f"{len(prelim_rows)} preliminary sighted dry-run row(s) excluded from learner statistics."
        )

    return {
        "status": "conducted",
        "csv_path": str(csv_path),
        "genuine_learner_rows": len(learner_rows),
        "preliminary_sighted_dry_run_rows": len(prelim_rows),
        "overall": overall,
        "by_condition": cond_summary,
        "by_module": mod_summary,
        "by_vision_group": grp_summary,
        "walkthrough_vs_text_delta": w_vs_t,
        "limitations": limitations,
    }


def format_text(report: dict[str, Any]) -> str:
    if report["status"] == "not_conducted":
        lines = ["Evaluation not yet conducted"]
        if report["preliminary_sighted_dry_run_rows"] > 0:
            ps = report["preliminary_summary"]
            lines.append(
                f"Note: {report['preliminary_sighted_dry_run_rows']} preliminary sighted dry-run row(s) "
                f"({ps['participant_count']} tester(s)) found and EXCLUDED from learner totals."
            )
        return "\n".join(lines)

    ov = report["overall"]
    lines = [
        "Diagram Walkthrough — Learner Evaluation Summary (Descriptive Only)",
        f"Participants: {ov['participant_count']} | Genuine task rows: {ov['row_count']} "
        f"| Excluded dry-run rows: {report['preliminary_sighted_dry_run_rows']}",
        f"Pooled accuracy: {ov['correct_sum']}/{ov['total_sum']} ({ov['pooled_accuracy_pct']}%)"
        f" | Completion: {ov['completed_yes']}/{ov['completed_known']} ({ov['completion_rate_pct']}%)",
        f"Help requests: total={ov['help_requests_total']}, mean={ov['help_requests_mean']}",
        f"Time (s): mean={ov['time_seconds_mean']}, median={ov['time_seconds_median']}, "
        f"min={ov['time_seconds_min']}, max={ov['time_seconds_max']}",
        f"Confidence (1-5 mean): {ov['confidence_mean_1to5']}",
        "",
        "By condition (W = Walkthrough, T = Plain accessible text):",
    ]
    for cond, s in report["by_condition"].items():
        lines.append(
            f"  {cond}: rows={s['row_count']}, acc={s['correct_sum']}/{s['total_sum']} "
            f"({s['pooled_accuracy_pct']}%), comp={s['completion_rate_pct']}%, "
            f"help_mean={s['help_requests_mean']}, time_mean={s['time_seconds_mean']}s, "
            f"conf={s['confidence_mean_1to5']}"
        )
    if report["walkthrough_vs_text_delta"]:
        d = report["walkthrough_vs_text_delta"]
        lines.append("")
        lines.append(
            "Difference (W minus T): "
            f"accuracy={d['accuracy_pct_delta_W_minus_T']} pp, "
            f"completion={d['completion_rate_pct_delta_W_minus_T']} pp, "
            f"help_mean={d['help_requests_mean_delta_W_minus_T']}, "
            f"time_mean={d['time_seconds_mean_delta_W_minus_T']}s, "
            f"confidence={d['confidence_mean_delta_W_minus_T']}"
        )
    if report["limitations"]:
        lines.append("")
        lines.append("Limitations:")
        for lim in report["limitations"]:
            lines.append(f"  - {lim}")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Summarize genuine Diagram Walkthrough evaluation data without fabricating missing results."
    )
    parser.add_argument(
        "--csv",
        type=Path,
        default=DEFAULT_CSV,
        help="Path to results CSV (default: docs/qa/results_template.csv)",
    )
    parser.add_argument(
        "--format",
        choices=("text", "json"),
        default="text",
        help="Output format",
    )
    args = parser.parse_args()
    report = analyze_csv(args.csv)
    if args.format == "json":
        print(json.dumps(report, indent=2, ensure_ascii=False))
    else:
        print(format_text(report))
    return 0


if __name__ == "__main__":
    sys.exit(main())
