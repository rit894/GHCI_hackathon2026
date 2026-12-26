# Phase 1 Content Scope & Early Requests

> **Status (updated 26 Dec 2026):** Textbook metadata for the science diagrams (Fig. 6.2, Fig. 5.11, and supplementary Fig. 5.10) is confirmed from the uploaded NCERT scans. The newly added **linear mathematical graph** module (`linear_cartesian`), teacher review, Tamil/English wording approval, and student tester permissions remain **PENDING** — never fabricated.
> **Targets:** Internal freeze **1 January 2027** *(proposed)* · Official submission **3 January 2027** *(exact time per official rules)*.

## 1. Three Required Modules + Optional Supplementary Reference

Primary input diagrams come from **NCERT Class 9–10 English-medium textbooks**. Tamil-medium textbooks are optional terminology references only (to verify AI-drafted Tamil terms). Raw scans stay locally inside `data/raw_scans/` (gitignored — never pushed to GitHub).

| # | Diagram ID | Role | Source & Citation | Local File (gitignored) | Pixel Size | Type | JSON Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `reflex_arc` | **Required** (sequential) | NCERT Class 10 Science (English medium, Reprint 2026–2027), Ch. 6 (*Control and Coordination*), **Fig. 6.2**, p. 103 | `data/raw_scans/reflex_arc_fig_6_2.jpg` | 1340 × 920 | `chain` | Draft JSON ready (`v1.0`, PR #3) |
| 2 | `human_blood_circulation` | **Required** (cyclic loop) | NCERT Class 10 Science (English medium, Reprint 2026–2027), Ch. 5 (*Life Processes*), **Fig. 5.11**, p. 92 | `data/raw_scans/human_blood_circulation_fig_5_11.jpg` | 906 × 820 | `loop` | Draft JSON ready (`v1.1`, Phase 1 update) |
| 3 | `linear_cartesian` *(exact ID TBD)* | **Required** (math graph) | One clearly labelled NCERT Class 9–10 linear Cartesian graph — *title, edition, chapter, figure no., page no.: **PENDING CONFIRMATION*** | *PENDING UPLOAD* | *PENDING* | `linear_cartesian` | Schema & validator ready (`v1.1`); reference JSON pending NCERT image |
| *Opt.* | `human_heart` | Supplementary cross-reference | NCERT Class 10 Science (English medium, Reprint 2026–2027), Ch. 5 (*Life Processes*), **Fig. 5.10**, p. 92 | `data/raw_scans/human_heart_fig_5_10.jpg` | 1058 × 920 | `structure` | Reference table below (outside 3 required modules) |

## 2. Early People Requests

| Role | Purpose | Status | Notes |
| --- | --- | --- | --- |
| Science & math teacher reviewer(s) | Verify & approve every part/link, axis, unit, scale, plotted value, trend & intercept before prose drafting | PENDING | Record name/role only after confirmation |
| Qualified Tamil/English reviewer | Check Tamil & English scientific/mathematical terms against textbooks (Phase 3) | PENDING | May be the same teacher or bilingual educator |
| Blind & low-vision Tamil-speaking testers (ages 14–16) | Phase 8 usability & A/B evaluation | PENDING | Requires school or guardian permission |
| Fluent Tamil & English voice speakers | Record short audio clips after Phase 3 wording approval | PENDING | One short clip per overview, part/point/axis, link/segment, and quiz item |

## 3. Verified Part & Link Lists (Draft — Subject to Teacher Confirmation)

### A. Reflex Arc — Figure 6.2 (`reflex_arc`, sequential `chain` + brain branch)

**Exact visible labels & elements in Figure 6.2 (page 103):**

| Part ID | Role | Exact Label in Fig 6.2 | Proposed Tamil Term (needs check) |
| --- | --- | --- | --- |
| `stimulus` | `input` | *(Depicts hot vessel with steam; no printed text label)* | தூண்டல் (சூடான பாத்திரம் / வெப்பம்) |
| `receptor` | `sensor` | `Receptors = Heat/Pain Receptors in skin` | உணர்வேற்பி (தோலில் உள்ள வெப்ப/வலி உணர்வேற்பிகள்) |
| `sensory_neuron` | `pathway` | `Sensory neuron` | உணர்வு நரம்பணு |
| `spinal_cord` | `processor` | `Spinal cord (CNS)` | தண்டுவடம் (மைய நரம்பு மண்டலம்) |
| `relay_neuron` | `interneuron` | `Relay neuron` | இணைப்பு நரம்பணு |
| `message_to_brain` | `branch_output` | `Message to brain` | மூளைக்குச் செல்லும் செய்தி |
| `motor_neuron` | `pathway` | `Motor neuron` | இயக்க நரம்பணு |
| `effector` | `output` | `Effector = Muscle in arm` | விளைவுறுப்பு (கைத் தசை) |

**Directed links:** `l1` (`stimulus -> receptor`), `l2` (`receptor -> sensory_neuron`), `l3` (`sensory_neuron -> spinal_cord`), `l4` (`spinal_cord -> relay_neuron`, `contains`), `l5` (`relay_neuron -> motor_neuron`), `l6` (`motor_neuron -> effector`, `activates`), and branch `l7` (`spinal_cord -> message_to_brain`).

*(Focus Mode P1 note: `relay_neuron` sits inside `spinal_cord`, and `motor_neuron` overlaps `sensory_neuron` — render smaller boxes above larger ones. Teacher should confirm `stimulus` node and `l7` source.)*

### B. Human Blood Circulation — Figure 5.11 (`human_blood_circulation`, double-circulation `loop`)

**Exact visible labels & elements in Figure 5.11 (page 92):**

| Part ID | Role | Exact Label in Fig 5.11 | Proposed Tamil Term (needs check) |
| --- | --- | --- | --- |
| `lung_capillaries` | `capillary_bed` | `Lung capillaries` | நுரையீரல் தந்துகிகள் |
| `pulmonary_vein` | `vessel` | `Pulmonary vein from lungs` | நுரையீரல் சிரை (நுரையீரலிலிருந்து) |
| `heart_left_side` | `chamber_group` | *(Central heart anatomical left side drawn on screen right; no text label in Fig 5.11 — see Fig 5.10)* | இதயத்தின் இடது பகுதி |
| `aorta` | `vessel` | `Aorta` | பெருந்தமனி |
| `artery_to_body` | `vessel` | `To body` / `Artery` | உடலுக்குச் செல்லும் தமனி |
| `body_capillaries` | `capillary_bed` | `Capillaries in body organs apart from the lungs` | உடல் உறுப்புகளின் தந்துகிகள் (நுரையீரல் தவிர) |
| `vein_from_body` | `vessel` | `Vein` / `From body` | உடலிலிருந்து வரும் சிரை |
| `vena_cava` | `vessel` | `Vena cava` | பெருஞ்சிரை |
| `heart_right_side` | `chamber_group` | *(Central heart anatomical right side drawn on screen left; no text label in Fig 5.11 — see Fig 5.10)* | இதயத்தின் வலது பகுதி |
| `pulmonary_artery` | `vessel` | `Pulmonary artery to lungs` | நுரையீரல் தமனி (நுரையீரலுக்கு) |

**Directed loop links:** `l1` (`lung_capillaries -> pulmonary_vein`), `l2` (`pulmonary_vein -> heart_left_side`), `l3` (`heart_left_side -> aorta`, `pumps_to`), `l4` (`aorta -> artery_to_body`), `l5` (`artery_to_body -> body_capillaries`), `l6` (`body_capillaries -> vein_from_body`), `l7` (`vein_from_body -> vena_cava`), `l8` (`vena_cava -> heart_right_side`), `l9` (`heart_right_side -> pulmonary_artery`, `pumps_to`), `l10` (`pulmonary_artery -> lung_capillaries`, `returns_to`).

### C. Linear Mathematical Graph — `linear_cartesian` *(PENDING CONFIRMATION)*

**Required elements to list once the NCERT Class 9–10 linear graph image is uploaded:**
- Graph title & exact textbook citation (`edition`, `chapter`, `figure_number`, `page_number`)
- `x_axis` & `y_axis`: labels (EN/TA), units, min/max range, direction, origin visibility, tick values & tick spacing
- Two verified calibration anchors per axis (`image_x`/`image_y` ↔ `math_value`) + tolerance in math units
- Plotted points (`id`, separate `image_x`/`image_y` + optional `bbox`, verified `math_x`/`math_y` incl. negative values)
- Segments (`id`, `from_point_id`, `to_point_id`, `trend`, optional `intercept_note`) and `variable_relationship` description key

### D. Human Heart (Supplementary Cross-Reference) — Figure 5.10 (`human_heart`, page 92)

Exact visible labels: `Vena Cava from upper body`, `Vena Cava from lower body`, `Right atrium`, `Right ventricle`, `Pulmonary arteries`, `Pulmonary veins`, `Left atrium`, `Left ventricle`, `Aorta`, and `Septum (dividing wall)`. Outside the 3 required modules; used only to cross-reference heart chambers for Fig. 5.11.
