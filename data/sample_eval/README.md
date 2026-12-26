# Sample Evaluation Reports (Phase 2)

> **Status:** No live Gemini API evaluation reports have been generated yet (`AUDIT-13` / `AUDIT-19`).

Do **not** place fabricated or mocked numbers in this folder. Once a local `.env` with `GEMINI_API_KEY` and `GEMINI_MODEL` is configured, run:

```bash
python -m pipeline.run_phase2_eval --module all
```

That writes raw, unapproved AI extraction graphs to `lessons/drafts/` and reproducible `initial_ai_raw` evaluation reports here (with `model_name`, `prompt_version`, `reference_graph_hash`, `extracted_graph_hash`, `source_image_sha256`, missed/invented/reversed items, and `human_correction_count`). Keep `post_teacher_review` reports in separate files so initial AI accuracy is never mixed with teacher-corrected results.
