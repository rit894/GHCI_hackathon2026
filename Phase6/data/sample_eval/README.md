# Sample Evaluation Reports (Phase 2)

> **Status:** Live Gemini API `initial_ai_raw` evaluation reports have been generated and preserved for all three required modules (`AUDIT-13` / `AUDIT-19`).

Do **not** place fabricated or mocked numbers in this folder, and keep `post_teacher_review` reports in separate files so initial AI accuracy is never mixed with teacher-corrected results.

## Preserved Live Evaluation Outputs

| File | Module | Model / Prompt | Notes |
| --- | --- | --- | --- |
| `reflex_arc.gemini-3.5-flash-lite.p2.1.initial_ai_raw.eval.json` | `reflex_arc` | `gemini-3.5-flash-lite` / `2.1` | `valid=True`, 0 errors, 0 warnings; node F1 `0.8571`, link F1 `0.8333` |
| `reflex_arc.gemini-3.8-flash.p2.1.initial_ai_raw.eval.json` | `reflex_arc` | `gemini-3.8-flash` / `2.1` | `valid=True`, 0 errors, 2 warnings (`spinal_cord` bypassed); strong localization (`spinal_cord` error `0.0`) |
| `human_blood_circulation.gemini-3.5-flash-lite.p2.2.initial_ai_raw.eval.json` | `human_blood_circulation` | `gemini-3.5-flash-lite` / `2.2` | `valid=True`, 0 errors, 1 warning (**empty `guided_route` requiring human correction**); collapsed heart halves |
| `position_time_graph.initial_ai_raw.eval.json` | `position_time_graph` | `gemini-3.5-flash-lite` / `2.0` | Original baseline: `valid=False`, 6 `CALIBRATION_POINT_MISMATCH` errors (`x_max=6.5` caught) |
| `position_time_graph.gemini-3.5-flash-lite.p2.2.initial_ai_raw.eval.json` | `position_time_graph` | `gemini-3.5-flash-lite` / `2.2` | Original saved report: `valid=True`, 0 errors, 0 warnings; snapped `MAE=0.0` |
| `position_time_graph.gemini-3.5-flash-lite.p2.2.raw_vs_snapped_metrics.json` | `position_time_graph` | `gemini-3.5-flash-lite` / `2.2` | Recomputed **without modifying original report**: separates raw unsnapped CV error (`mean=1.2937 m`, `max=1.7028 m`) from snapped error (`mean=0.0 m`, `max=0.0 m`) |

## Key Safety Disclosures
- All corresponding drafts in `lessons/drafts/` remain strictly unapproved (`status: "draft"`).
- Structural validation success (`valid=True`) does **not** guarantee scientific accuracy.
- Self-reported Gemini confidence scores (e.g. `0.99` on `IoU=0.0` boxes) cannot replace human verification.
- Teacher approval of the reference graphs remains a mandatory **Phase 3 prerequisite**.

## Running Again (Requires Local `.env`)

```bash
python -m pipeline.run_phase2_eval --module all
```

*(Never commit `.env` or raw scans in `data/raw_scans/`.)*
