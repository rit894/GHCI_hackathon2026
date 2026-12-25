# Lesson JSON Format Notes (Frozen v1.0)

This note explains the JSON files produced in Phases 1–3 so the student app (Phases 4–6) can read them safely offline.

## 1. Two-File Design (Language-Independent Graph + Language Packs)

Every diagram uses **one language-neutral graph file** plus **one language pack per language**:

```text
<diagram_id>.graph.json   # Structure only: parts, directed links, coordinates, guided route
<diagram_id>.en.json      # English text, scientific terms, audio paths, quiz, review status
<diagram_id>.ta.json      # Tamil text, English term bridge, audio paths, quiz, review status
```

To add another Indian language later (for example `hi`, `te`, `kn`, `ml`), add `<diagram_id>.<code>.json` without changing the graph file.

## 2. Language-Neutral Graph (`*.graph.json`)

- **`schema_version`**: `"1.0"`
- **`diagram_id`**: lowercase ID with letters, numbers, and underscores (e.g. `reflex_arc`)
- **`diagram_type`**: `"chain"` (sequential), `"loop"` (circular / double loop), `"branching"`, or `"structure"`
- **`source`**: NCERT textbook title, edition, chapter, figure number, page number (`null` / `PENDING CONFIRMATION` until confirmed), and attribution
- **`image`**: `filename`, `width`, `height`, and `coordinate_mode` (`"normalized"` for `0..1` values or `"pixel"` for pixel positions)
- **`parts`**: list of components:
  - `id`: unique part ID (referenced by links, guided route, and language packs)
  - `x`, `y`: optional/expected centre coordinates matching `coordinate_mode`
  - `bbox`: **optional** `[x1, y1, x2, y2]` (`null` when unavailable) — used for visual highlighting & spatial mapping, **never required** for navigation or component-selection vibration
  - `role`: short role label (`input`, `sensor`, `pathway`, `processor`, `output`, `chamber`, `vessel`, `organ`, etc.)
  - `confidence`: optional `0.0–1.0` extraction certainty score
  - `needs_attention`: `true` if AI flagged the label/location as unclear
  - `uncertainty_note`: optional reason for teacher inspection
- **`links`**: list of directed arrows:
  - `id`: unique link ID
  - `from_part_id`, `to_part_id`: must match existing `parts[].id`
  - `relation_type`: e.g. `triggers`, `sends_signal_to`, `activates`, `flows_to`, `pumps_to`, `transforms_into`, `contains`, `connects_to`, `returns_to`
  - `sequence_hint`: integer order hint
  - `confidence`, `needs_attention`, `uncertainty_note`: teacher-review flags
- **`guided_route`**:
  - `part_ids`: ordered list of `part_id`s for a first-time learner
  - `link_ids`: ordered list of `link_id`s connecting each step (empty only for single-part diagrams)
  - `is_cycle`: `true` when the guided path loops back to its starting part (app should announce cycle completion)
- **`structure_review`**:
  - `status`: `"draft"` | `"needs_review"` | `"approved"`
  - `reviewer_name`, `reviewed_at`: `null` until a human teacher approves
  - `content_hash`: SHA-256 hash of the canonical structure (parts, links, guided route, image metadata). If the structure changes later, the hash no longer matches and approval is treated as invalid.

## 3. Language Pack (`*.<lang>.json`)

- **`diagram_id`**, **`language`** (e.g. `"en"`, `"ta"`), **`schema_version`**
- **`linked_graph_hash`**: exact `structure_review.content_hash` from the graph this pack was written against
- **`overview`**: `title`, `summary`, `part_count_text`, `audio_file` (relative path or `null`)
- **`parts`**: object keyed by `part_id`:
  - `label`: short name in the pack language
  - `english_term`: English scientific exam term (used by the **English term** button in Tamil mode)
  - `explanation`: concise, spoken-friendly explanation
  - `audio_file`: relative path (e.g. `audio/ta/part_receptor.mp3`) or `null` if not yet recorded
- **`links`**: object keyed by `link_id`:
  - `label`: short active directional phrase
  - `explanation`: one clear sentence describing the connection
  - `audio_file`: relative path or `null`
- **`quiz`**: list of questions supporting all 4 types:
  - `direct` — single direct connection question
  - `two_step` — follows two consecutive links
  - `reverse` — asks what leads into a given part
  - `ordering` — asks the learner to put `expected_order` part IDs in sequence
  - Each item includes `prompt`, `options` (for MCQ types) or `expected_order` (for `ordering`), `correct_option_id`, `feedback_correct`, `feedback_wrong`, `revisit_link_id`, `revisit_part_id`, and `audio_file`.
- **`provenance`**: records how the pack was drafted (`manual`, `gemini_en_draft`, `gemini_en_to_ta_translation`), optional `model_name`, `created_at`, and `source_language`.
- **`review`**:
  - `status`: `"draft"` | `"in_review"` | `"approved"`
  - `is_dev_draft_only`: **`true` unless `status === "approved"`**
  - `approved_by`, `approved_at`, `terminology_reference`, `notes`
  - `content_hash`: SHA-256 hash of `overview`, `parts`, `links`, `quiz`, and `linked_graph_hash` — **any later edit cancels approval until re-approved**

## 4. Safety Rules for the Student App (Phases 4–6)

1. **Student mode MUST only load packs where:**
   - `review.status === "approved"`
   - `review.is_dev_draft_only === false`
   - `linked_graph_hash` matches the graph's `structure_review.content_hash`
   - `structure_review.status === "approved"`
2. **Audio playback compatibility (P1):** Recorded clips referenced by `audio_file` are plain audio files played via `HTMLMediaElement` so `playbackRate` (`0.75x`, `1.0x`, `1.25x`, `1.5x`) works offline without changing TalkBack's speech rate.
3. **Optional coordinates:** Visual highlighting uses `x`, `y`, and optional `bbox` when present. All semantic buttons, audio, quizzes, and optional component-selection vibration must work even when `bbox` is `null`.
