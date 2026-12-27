# Lesson JSON Format Notes (Backwards-Compatible v1.0 / v1.1)

This note explains the JSON files produced in Phases 1–3 so the student app (Phases 4–6) can load **both science diagrams and linear mathematical graphs** safely offline.

## 1. Two-File Design (Language-Independent Graph + Language Packs)

Every module uses **one language-neutral graph file** plus **one language pack per language**:

```text
<diagram_id>.graph.json   # Structure only: science parts/links OR math_spec axes/calibration/points/segments
<diagram_id>.en.json      # English text, scientific/math terms, audio paths, quiz, review status
<diagram_id>.ta.json      # Tamil text, English term bridge, audio paths, quiz, review status
```

To add another Indian language later (`hi`, `te`, `kn`, `ml`), add `<diagram_id>.<code>.json` without changing the graph file.

## 2. Backwards Compatibility (`v1.0` & `v1.1`)

- Top-level **`content_kind`**: `"science_diagram"` *(default)* or `"math_graph"`.
- Both `pipeline/hashing.py` and `shared/canonicalHash.ts` preserve the legacy `v1.0` digest (`326537a2b65b...`) when `v1.1` optional fields (`content_kind`, `math_spec`, `image.sha256`, `spatial_description`) are omitted or `null` (`NEW-01`). Note that the current `reflex_arc.graph.json` on `yashika/phases-1-3` deliberately carries `image.sha256`, so its stored hash is `1bdbdedb1c1d...` (`en`: `4eb87223...`, `ta`: `b260152f...`) rather than the pre-checksum `326537a2b65b...` digest (`NEW-10`).
- New `v1.1` files (`human_blood_circulation.graph.json` and `position_time_graph.graph.json`) explicitly include `schema_version: "1.1"`, `content_kind`, and `spatial_description` (optional) or `math_spec` (required for `math_graph`). `content_kind: "math_graph"` requires `schema_version: "1.1"` in both graph and paired language packs (`NEW-08`).

## 3. Science Diagram (`content_kind: "science_diagram"`)

- **`diagram_type`**: `"chain"`, `"loop"`, `"branching"`, or `"structure"`
- **`image`**: `filename`, `width`, `height`, `coordinate_mode` (`"normalized"` in `[0.0, 1.0]` with top-left origin `(0, 0)`, `+x` right, `+y` down — or `"pixel"`), and optional **`sha256`** (64-char lowercase hex checksum of the cropped local source image to prevent image-coordinate mismatches; verified by `verify_source_image_checksum()` when the scan is present locally).
- **`parts`**: `id`, paired finite `x`/`y`, optional `bbox` (`null` when unavailable — never required for navigation or vibration; validator warns `CENTRE_OUTSIDE_BBOX` if `(x, y)` sits outside `bbox`), `role`, review flags, and optional P1 **`spatial_description`**. *Single source of truth (`NEW-09`):* `LanguagePack.parts.*.spatial_description` is the authoritative localized display text; optional `DiagramPart.spatial_description` must remain synchronized with English or be omitted in new graphs (never confuses screen left/right with anatomical left/right).
- **Approval gate (`NEW-03`):** final approval is blocked on `science_diagram` while any part/link `needs_attention`, low confidence (`< 0.80`), or an empty `guided_route` remains unresolved.
- **`links`**: `id`, `from_part_id`, `to_part_id`, `relation_type`, `sequence_hint`, review flags. Duplicate semantic `(from, to, relation_type)` links are rejected; parallel links and self-loops are warned (`AUDIT-04`).
- **`guided_route`**: unique `part_ids`, continuous `link_ids`, `is_cycle: true` when looping back to start.

## 4. Linear Mathematical Graph (`content_kind: "math_graph"`)

- Leaves `parts: []` and `links: []` and **must set `diagram_type: "linear_cartesian"`** (`AUDIT-06`); stores structure in **`math_spec`**:
  - **`graph_type`**: `"linear_cartesian"`
  - **`graph_title`**: title string
  - **`axes`**: `x` (`label_key: "x_axis"`) and `y` (`label_key: "y_axis"`) (`AUDIT-09`: canonical lowercase keys matching `LanguagePack.parts`; `min`, `max`, `unit`, `direction`, `origin_visible`, strictly increasing `tick_values`, `scale_type: "linear"`, optional `tick_spacing`, optional `uncertainty_note`)
  - **`calibration`**: two anchors per axis mapping `(image_x, image_y)` ↔ `math_value` with non-zero separation, direction consistency (remember top-left origin means larger `y` math value has **smaller** `image_y` for `bottom_to_top`), orthogonal axes (`TILTED_CALIBRATION_AXIS`), origin intersection when `0` is in range (`MISALIGNED_AXIS_ORIGIN`), and `tolerance` in math axis units capped at `<= 0.5 × tick spacing` (`EXCESSIVE_CALIBRATION_TOLERANCE`, `NEW-04`). Uneven linear ticks are rejected even when `tick_spacing` is omitted (`UNEVEN_LINEAR_TICKS`). `origin_visible: true` requires `0` within `[min, max]`.
  - **`points`**: unique IDs (**cannot use reserved IDs `"x_axis"` or `"y_axis"`**, `AUDIT-09`), **strictly separated** image coordinates (`image_x`, `image_y`, optional `bbox`) and mathematical coordinates (`math_x`, `math_y`, negative values and decimals supported), plus review flags. Duplicate `(math_x, math_y)` rejected. Collinearity checks (`AUDIT-07`/`NEW-05`) use full-span reference slope: slight deviations inside calibration tolerance warn in `draft` (`SLIGHT_SLOPE_DEVIATION_WITHIN_TOLERANCE`) and error if approved or beyond tolerance (`INCONSISTENT_LINEAR_SLOPE`).
  - **`segments`**: unique IDs, `from_point_id`, `to_point_id`, `trend` (`"increasing" | "decreasing" | "constant"` checked against slope!), optional `intercept_note`, review flags.
  - **`variable_relationship`**: `description_key` + `needs_human_review` (default `true`).
- **`guided_route`**: must be non-cyclic (`is_cycle: false`), complete (all plotted points included once, contiguous without axes interrupting the point sequence), and connected by exact matching segment `link_ids` (`AUDIT-08`).
- **Approval gate (`AUDIT-10`/`NEW-04`):** final approval is blocked on `math_graph` while `variable_relationship.needs_human_review`, any `axes.{x,y}.uncertainty_note`, any point/segment `needs_attention`, low confidence (`< 0.80`), a vertical line (`VERTICAL_LINE_NOT_FUNCTION_OF_X`), or an empty `guided_route` remains unresolved.
- **Resizing never changes `math_x` / `math_y` values** — overlays scale only from `image_x`/`image_y`/`bbox` using actual rendered image dimensions and offsets.

## 5. Language Pack (`*.<lang>.json`)

- For `science_diagram`: `parts` keys match `graph.parts[].id`; `links` keys match `graph.links[].id`.
- For `math_graph`: `parts` keys match `math_spec.points[].id` **plus** `"x_axis"` and `"y_axis"`; `links` keys match `math_spec.segments[].id`.
- Each part entry holds `label`, `english_term` (for the English-term button in Tamil mode), `explanation`, safe relative `audio_file` (`AUDIT-05`), and optional P1 `spatial_description`.
- **`quiz`**: supports `direct`, `two_step`, `reverse`, and `ordering`, with strict unused-field rules (`AUDIT-05`) and mandatory `revisit_link_id` or `revisit_part_id`.
- **`review`**: `status` (`"draft" | "in_review" | "approved"`), `is_dev_draft_only` (`true` unless approved), `approved_by`, `approved_at`, `terminology_reference`, `content_hash`.
  *(Note on status names — `AUDIT-17`: graphs use **`"draft" | "needs_review" | "approved"`** in `structure_review.status`; language packs use **`"draft" | "in_review" | "approved"`** in `review.status`. Whenever a graph is edited in `review_app.py`, `structure_review.status` resets to `"needs_review"` AND its hash changes, so any previously linked approved language pack fails both `GRAPH_NOT_APPROVED` and `GRAPH_HASH_MISMATCH` in Python and `verifyLanguagePackApproval()` in TypeScript.)*

## 6. Cross-Language Safety Rules (Phases 4–6)

1. Use **`shared/canonicalHash.ts`** (matches `pipeline/hashing.py` identically — NFC Unicode, rejects NFC-colliding keys, recursive sorted keys, JS-safe finite numbers inside `±(2^53 - 1)`, `v1.0` default-field stripping, `AUDIT-03`/`NEW-01`/`NEW-06`).
2. **Student mode MUST ONLY load packs where (`verifyLanguagePackApproval` enforces review flags too, `NEW-02`):**
   - `review.status === "approved"` AND `review.is_dev_draft_only === false`
   - `review.content_hash` matches recomputed language-pack hash
   - `structure_review.status === "approved"` AND `structure_review.content_hash` matches recomputed graph hash AND `!hasUnresolvedReviewFlags(graph)` (`NEW-02`/`NEW-03`)
   - `linked_graph_hash` matches `structure_review.content_hash` (`AUDIT-02`)
   - For `math_graph`, both graph and pack use `schema_version === "1.1"` (`NEW-08`)
3. **Focus Mode (P1):** Render smaller nested bounding boxes above larger ones (e.g., `relay_neuron` inside `spinal_cord` in `reflex_arc`; `aorta` above `pulmonary_vein` and `vena_cava` above `pulmonary_artery` in `human_blood_circulation`, `NEW-09`). Keep axis labels/numbers readable on math graphs.
4. **Audio playback (P1):** `audio_file` paths are safe relative POSIX paths with allowlisted audio extensions (`.mp3`, `.wav`, `.m4a`, `.ogg`, `.opus`, `.webm`, `.aac`; `NEW-08`), played via `HTMLMediaElement` (`playbackRate`: `0.75x`, `1.0x`, `1.25x`, `1.5x`) without altering TalkBack speech rate.
