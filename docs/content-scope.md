# Phase 1 Content Scope & Early Requests

> **Status:** Textbook figures, edition, chapter, figure numbers, and page numbers are confirmed from the uploaded NCERT scans. Teacher review, Tamil/English textbook wording approval, and student tester permissions remain **PENDING** — never fabricated.

## 1. Selected Diagrams (NCERT Class 10 Science — English Medium, Reprint 2026–2027)

Primary input diagrams come from the **NCERT Class 10 English-medium Science textbook (Reprint 2026–2027 edition)**. Tamil-medium textbooks are optional terminology references only (to verify AI-drafted Tamil terms). Raw scans stay locally inside `data/raw_scans/` (gitignored — never pushed to GitHub).

| Diagram ID | Role | Chapter | Figure No. | Title on Page | Page No. | Local File (gitignored) | Pixel Size | Structure Type |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `reflex_arc` | Primary (sequential) | Chapter 6: Control and Coordination | Figure 6.2 | Reflex arc | 103 | `data/raw_scans/reflex_arc_fig_6_2.jpg` | 1340 × 920 | `chain` |
| `human_blood_circulation` | Primary (loop) | Chapter 5: Life Processes | Figure 5.11 | Schematic representation of transport and exchange of oxygen and carbon dioxide | 92 | `data/raw_scans/human_blood_circulation_fig_5_11.jpg` | 906 × 820 | `loop` |
| `human_heart` | Supplementary (heart structure) | Chapter 5: Life Processes | Figure 5.10 | Schematic sectional view of the human heart | 92 | `data/raw_scans/human_heart_fig_5_10.jpg` | 1058 × 920 | `structure` |

## 2. Early People Requests

| Role | Purpose | Status | Notes |
| --- | --- | --- | --- |
| Science teacher reviewer | Verify & approve every part/link (Phase 2–3) before explanations are drafted | PENDING | Record name/role only after confirmation |
| Qualified Tamil/English reviewer | Check Tamil & English scientific terms against textbooks (Phase 3) | PENDING | May be the same teacher or a bilingual science educator |
| Blind & low-vision Tamil-speaking testers (ages 14–16) | Phase 8 usability & A/B evaluation | PENDING | Requires school or guardian permission |
| Fluent Tamil & English voice speakers | Record short audio clips after Phase 3 wording approval | PENDING | One short clip per overview, part, link, and quiz item |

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

**Directed links:**

| Link ID | From | To | Relation | Guided Route? |
| --- | --- | --- | --- | --- |
| `l1` | `stimulus` | `receptor` | `triggers` | Yes (step 1) |
| `l2` | `receptor` | `sensory_neuron` | `sends_signal_to` | Yes (step 2) |
| `l3` | `sensory_neuron` | `spinal_cord` | `sends_signal_to` | Yes (step 3) |
| `l4` | `spinal_cord` | `relay_neuron` | `contains` | Yes (step 4) |
| `l5` | `relay_neuron` | `motor_neuron` | `sends_signal_to` | Yes (step 5) |
| `l6` | `motor_neuron` | `effector` | `activates` | Yes (step 6) |
| `l7` | `spinal_cord` | `message_to_brain` | `sends_signal_to` | Branch (free exploration) |

*(Teacher check note: confirm whether `stimulus` should remain a separate part and whether the `message_to_brain` arrow should link from `spinal_cord` or `relay_neuron`.)*

### B. Human Blood Circulation — Figure 5.11 (`human_blood_circulation`, double-circulation `loop`)

**Exact visible labels & elements in Figure 5.11 (page 92):**

| Part ID | Role | Exact Label in Fig 5.11 | Proposed Tamil Term (needs check) |
| --- | --- | --- | --- |
| `lung_capillaries` | `capillary_bed` | `Lung capillaries` | நுரையீரல் தந்துகிகள் |
| `pulmonary_vein` | `vessel` | `Pulmonary vein from lungs` | நுரையீரல் சிரை (நுரையீரலிலிருந்து) |
| `heart_left_side` | `chamber_group` | *(Central heart left side drawn; no text label in Fig 5.11 — see Fig 5.10)* | இதயத்தின் இடது பகுதி |
| `aorta` | `vessel` | `Aorta` | பெருந்தமனி |
| `artery_to_body` | `vessel` | `To body` / `Artery` | உடலுக்குச் செல்லும் தமனி |
| `body_capillaries` | `capillary_bed` | `Capillaries in body organs apart from the lungs` | உடல் உறுப்புகளின் தந்துகிகள் (நுரையீரல் தவிர) |
| `vein_from_body` | `vessel` | `Vein` / `From body` | உடலிலிருந்து வரும் சிரை |
| `vena_cava` | `vessel` | `Vena cava` | பெருஞ்சிரை |
| `heart_right_side` | `chamber_group` | *(Central heart right side drawn; no text label in Fig 5.11 — see Fig 5.10)* | இதயத்தின் வலது பகுதி |
| `pulmonary_artery` | `vessel` | `Pulmonary artery to lungs` | நுரையீரல் தமனி (நுரையீரலுக்கு) |

**Directed loop links:**

| Link ID | From | To | Relation |
| --- | --- | --- | --- |
| `l1` | `lung_capillaries` | `pulmonary_vein` | `flows_to` |
| `l2` | `pulmonary_vein` | `heart_left_side` | `flows_to` |
| `l3` | `heart_left_side` | `aorta` | `pumps_to` |
| `l4` | `aorta` | `artery_to_body` | `flows_to` |
| `l5` | `artery_to_body` | `body_capillaries` | `flows_to` |
| `l6` | `body_capillaries` | `vein_from_body` | `flows_to` |
| `l7` | `vein_from_body` | `vena_cava` | `flows_to` |
| `l8` | `vena_cava` | `heart_right_side` | `flows_to` |
| `l9` | `heart_right_side` | `pulmonary_artery` | `pumps_to` |
| `l10` | `pulmonary_artery` | `lung_capillaries` | `flows_to` |

### C. Human Heart (Supplementary) — Figure 5.10 (`human_heart`, sectional `structure`)

**Exact visible labels in Figure 5.10 (page 92):**

| Part ID | Role | Exact Label in Fig 5.10 | Proposed Tamil Term (needs check) |
| --- | --- | --- | --- |
| `vena_cava_upper` | `vessel` | `Vena Cava from upper body` | மேல் பெருஞ்சிரை |
| `vena_cava_lower` | `vessel` | `Vena Cava from lower body` | கீழ் பெருஞ்சிரை |
| `right_atrium` | `chamber` | `Right atrium` | வலது ஆரிக்கிள் (மேலறை) |
| `right_ventricle` | `chamber` | `Right ventricle` | வலது வென்ட்ரிக்கிள் (கீழறை) |
| `pulmonary_arteries` | `vessel` | `Pulmonary arteries` | நுரையீரல் தமனிகள் |
| `pulmonary_veins` | `vessel` | `Pulmonary veins` | நுரையீரல் சிரைகள் |
| `left_atrium` | `chamber` | `Left atrium` | இடது ஆரிக்கிள் (மேலறை) |
| `left_ventricle` | `chamber` | `Left ventricle` | இடது வென்ட்ரிக்கிள் (கீழறை) |
| `aorta` | `vessel` | `Aorta` | பெருந்தமனி |
| `septum` | `divider` | `Septum (dividing wall)` | இடைச்சுவர் (செப்டம்) |

**Visible directed flow arrows (plus structural note on `septum`):**

| Link ID | From | To | Relation |
| --- | --- | --- | --- |
| `l1` | `vena_cava_upper` | `right_atrium` | `flows_to` |
| `l2` | `vena_cava_lower` | `right_atrium` | `flows_to` |
| `l3` | `right_atrium` | `right_ventricle` | `flows_to` |
| `l4` | `right_ventricle` | `pulmonary_arteries` | `pumps_to` |
| `l5` | `pulmonary_veins` | `left_atrium` | `flows_to` |
| `l6` | `left_atrium` | `left_ventricle` | `flows_to` |
| `l7` | `left_ventricle` | `aorta` | `pumps_to` |

*(Structural note: `septum` separates the right and left sides of the heart so oxygenated and deoxygenated blood do not mix; it is not part of the flow-arrow path.)*
