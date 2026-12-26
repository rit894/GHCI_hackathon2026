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
- Existing `v1.0` science files (such as `reflex_arc.graph.json`) omit `content_kind`, `math_spec`, and `spatial_description` and remain **100% valid with unchanged SHA-256 hashes**.
- New `v1.1` files (`human_blood_circulation.graph.json` and future `math_graph` files) explicitly include `schema_version: "1.1"`, `content_kind`, and `spatial_description` (optional) or `math_spec` (required for `math_graph`).

## 3. Science Diagram (`content_kind: "science_diagram"`)

- **`diagram_type`**: `"chain"`, `"loop"`, `"branching"`, or `"structure"`
- **`image`**: `filename`, `width`, `height`, `coordinate_mode` (`"normalized"` in `[0.0, 1.0]` with top-left origin `(0, 0)`, `+x` right, `+y` down — or `"pixel"`), and optional **`sha256`** (64-char lowercase hex checksum of the cropped local source image to prevent image-coordinate mismatches; verified by `verify_source_image_checksum()` when the scan is present locally).
- **`parts`**: `id`, paired finite `x`/`y`, optional `bbox` (`null` when unavailable — never required for navigation or vibration), `role`, review flags, and optional P1 **`spatial_description`** (human-verified, diagram-relative text; never confuses screen left/right with anatomical left/right).
- **`links`**: `id`, `from_part_id`, `to_part_id`, `relation_type`, `sequence_hint`, review flags. Duplicate semantic `(from, to, relation_type)` links are rejected; parallel links and self-loops are warned (`AUDIT-04`).
- **`guided_route`**: unique `part_ids`, continuous `link_ids`, `is_cycle: true` when looping back to start.

## 4. Linear Mathematical Graph (`content_kind: "math_graph"`)

- Leaves `parts: []` and `links: []` and **must set `diagram_type: "linear_cartesian"`** (`AUDIT-06`); stores structure in **`math_spec`**:
  - **`graph_type`**: `"linear_cartesian"`
  - **`graph_title`**: title string
  - **`axes`**: `x` (`label_key: "x_axis"`) and `y` (`label_key: "y_axis"`) (`AUDIT-09`: canonical lowercase keys matching `LanguagePack.parts`; `min`, `max`, `unit`, `direction`, `origin_visible`, strictly increasing `tick_values`, `scale_type: "linear"`, optional `tick_spacing`, optional `uncertainty_note`)
  - **`calibration`**: two anchors per axis mapping `(image_x, image_y)` ↔ `math_value` with non-zero separation, direction consistency (remember top-left origin means larger `y` math value has **smaller** `image_y` for `bottom_to_top`), and `tolerance` in math axis units. X-axis anchors sit along the horizontal X-axis (`y = 0`); Y-axis anchors sit along the vertical Y-axis (`x = 0`).
  - **`points`**: unique IDs (**cannot use reserved IDs `"x_axis"` or `"y_axis"`**, `AUDIT-09`), **strictly separated** image coordinates (`image_x`, `image_y`, optional `bbox`) and mathematical coordinates (`math_x`, `math_y`, negative values and decimals supported), plus review flags. Duplicate `(math_x, math_y)` rejected. All points in a `linear_cartesian` graph must share a consistent slope (`AUDIT-07`).
  - **`segments`**: unique IDs, `from_point_id`, `to_point_id`, `trend` (`"increasing" | "decreasing" | "constant"` checked against slope!), optional `intercept_note`, review flags.
  - **`variable_relationship`**: `description_key` + `needs_human_review` (default `true`).
- **`guided_route`**: must be non-cyclic (`is_cycle: false`), complete (all plotted points included once, contiguous without axes interrupting the point sequence), and connected by exact matching segment `link_ids` (`AUDIT-08`).
- **Approval gate (`AUDIT-10`):** final approval is blocked on `math_graph` while `variable_relationship.needs_human_review`, any `axes.{x,y}.uncertainty_note`, any point/segment `needs_attention`, low confidence (`< 0.80`), or an empty `guided_route` remains unresolved.
- **Resizing never changes `math_x` / `math_y` values** — overlays scale only from `image_x`/`image_y`/`bbox` using actual rendered image dimensions and offsets.

## 5. Language Pack (`*.<lang>.json`)

- For `science_diagram`: `parts` keys match `graph.parts[].id`; `links` keys match `graph.links[].id`.
- For `math_graph`: `parts` keys match `math_spec.points[].id` **plus** `"x_axis"` and `"y_axis"`; `links` keys match `math_spec.segments[].id`.
- Each part entry holds `label`, `english_term` (for the English-term button in Tamil mode), `explanation`, safe relative `audio_file` (`AUDIT-05`), and optional P1 `spatial_description`.
- **`quiz`**: supports `direct`, `two_step`, `reverse`, and `ordering`, with strict unused-field rules (`AUDIT-05`) and mandatory `revisit_link_id` or `revisit_part_id`.
- **`review`**: `status` (`"draft" | "in_review" | "approved"`), `is_dev_draft_only` (`true` unless approved), `approved_by`, `approved_at`, `terminology_reference`, `content_hash`.

## 6. Cross-Language Safety Rules (Phases 4–6)

1. Use **`shared/canonicalHash.ts`** (matches `pipeline/hashing.py` identically — NFC Unicode, recursive sorted keys, JS-safe finite numbers, `AUDIT-03`).
2. **Student mode MUST ONLY load packs where:**
   - `review.status === "approved"` AND `review.is_dev_draft_only === false`
   - `review.content_hash` matches recomputed language-pack hash
   - `structure_review.status === "approved"` AND `structure_review.content_hash` matches recomputed graph hash
   - `linked_graph_hash` matches `structure_review.content_hash` (`AUDIT-02`)
3. **Focus Mode (P1):** Render smaller nested bounding boxes above larger ones (e.g., `relay_neuron` inside `spinal_cord`). Keep axis labels/numbers readable on math graphs.
4. **Audio playback (P1):** `audio_file` paths are safe relative POSIX paths played via `HTMLMediaElement` (`playbackRate`: `0.75x`, `1.0x`, `1.25x`, `1.5x`) without altering TalkBack speech rate.
