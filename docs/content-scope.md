# Phase 1 Content Scope & Early Requests

> **Status:** Draft scope created during Phase 1. Textbook edition, figure numbers, page numbers, teacher review, and student tester permissions are **pending confirmation** and must be filled in before extraction/verification — never fabricated.

## 1. Selected Diagrams (NCERT Class 10 English-Medium Science)

Primary input diagrams come from the **NCERT Class 10 English-medium Science textbook**. Tamil-medium textbooks are optional terminology references only (to verify AI-drafted Tamil terms).

| Diagram ID | Topic | Structure Type | Textbook Edition | Chapter | Figure No. | Page No. | Cropped Image File | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `reflex_arc` | Reflex arc | `chain` (sequential) | PENDING CONFIRMATION | PENDING CONFIRMATION | PENDING CONFIRMATION | PENDING CONFIRMATION | `data/raw_scans/reflex_arc.png` (local, gitignored) | Scope drafted |
| `human_blood_circulation` | Human blood circulation | `loop` (circular / double loop) | PENDING CONFIRMATION | PENDING CONFIRMATION | PENDING CONFIRMATION | PENDING CONFIRMATION | `data/raw_scans/human_blood_circulation.png` (local, gitignored) | Scope drafted |

## 2. Early People Requests

| Role | Purpose | Status | Notes |
| --- | --- | --- | --- |
| Science teacher reviewer | Verify & approve every part/link (Phase 2–3) before explanations are drafted | PENDING | Record name/role only after confirmation |
| Qualified Tamil/English reviewer | Check Tamil & English scientific terms against textbooks (Phase 3) | PENDING | May be the same teacher or a bilingual science educator |
| Blind & low-vision Tamil-speaking testers (ages 14–16) | Phase 8 usability & A/B evaluation | PENDING | Requires school or guardian permission |
| Fluent Tamil & English voice speakers | Record short audio clips after Phase 3 wording approval | PENDING | One short clip per overview, part, link, and quiz item |

## 3. Initial Part & Link Lists (Draft — Subject to Teacher Confirmation)

### A. Reflex Arc (`reflex_arc` — sequential chain)

**Proposed parts (order follows the typical textbook stimulus-to-response path):**

| Part ID | Role | English Term | Proposed Tamil Term (needs check) |
| --- | --- | --- | --- |
| `stimulus` | `input` | Stimulus (heat / pain) | தூண்டல் (வெப்பம் / வலி) |
| `receptor` | `sensor` | Receptor (in skin) | உணர்வேற்பி (தோலில்) |
| `sensory_neuron` | `pathway` | Sensory neuron | உணர்வு நரம்பணு |
| `spinal_cord` | `processor` | Spinal cord (relay / integration) | தண்டுவடம் (இணைப்பு மையம்) |
| `motor_neuron` | `pathway` | Motor neuron | இயக்க நரம்பணு |
| `effector` | `output` | Effector (muscle in arm) | விளைவுறுப்பு (கைத் தசை) |

**Proposed directed links:**

| Link ID | From | To | Relation |
| --- | --- | --- | --- |
| `l1` | `stimulus` | `receptor` | `triggers` |
| `l2` | `receptor` | `sensory_neuron` | `sends_signal_to` |
| `l3` | `sensory_neuron` | `spinal_cord` | `sends_signal_to` |
| `l4` | `spinal_cord` | `motor_neuron` | `sends_signal_to` |
| `l5` | `motor_neuron` | `effector` | `activates` |

*(Optional branch note: when confirming the exact NCERT figure, add a `relay_neuron` node inside `spinal_cord` or an upward `brain` link only if explicitly labeled in that chosen figure.)*

### B. Human Blood Circulation (`human_blood_circulation` — loop)

**Proposed parts (core double-circulation loop to confirm against chosen NCERT figure):**

| Part ID | Role | English Term | Proposed Tamil Term (needs check) |
| --- | --- | --- | --- |
| `lungs` | `organ` | Lungs (pulmonary capillaries) | நுரையீரல்கள் |
| `pulmonary_vein` | `vessel` | Pulmonary vein | நுரையீரல் சிரை |
| `left_atrium` | `chamber` | Left atrium | இடது ஆரிக்கிள் (மேலறை) |
| `left_ventricle` | `chamber` | Left ventricle | இடது வென்ட்ரிக்கிள் (கீழறை) |
| `aorta` | `vessel` | Aorta | பெருந்தமனி |
| `body_organs` | `organ` | Body organs (systemic capillaries) | உடல் உறுப்புகள் |
| `vena_cava` | `vessel` | Vena cava | பெருஞ்சிரை |
| `right_atrium` | `chamber` | Right atrium | வலது ஆரிக்கிள் (மேலறை) |
| `right_ventricle` | `chamber` | Right ventricle | வலது வென்ட்ரிக்கிள் (கீழறை) |
| `pulmonary_artery` | `vessel` | Pulmonary artery | நுரையீரல் தமனி |

**Proposed directed links:**

| Link ID | From | To | Relation |
| --- | --- | --- | --- |
| `l1` | `lungs` | `pulmonary_vein` | `flows_to` |
| `l2` | `pulmonary_vein` | `left_atrium` | `flows_to` |
| `l3` | `left_atrium` | `left_ventricle` | `flows_to` |
| `l4` | `left_ventricle` | `aorta` | `pumps_to` |
| `l5` | `aorta` | `body_organs` | `flows_to` |
| `l6` | `body_organs` | `vena_cava` | `flows_to` |
| `l7` | `vena_cava` | `right_atrium` | `flows_to` |
| `l8` | `right_atrium` | `right_ventricle` | `flows_to` |
| `l9` | `right_ventricle` | `pulmonary_artery` | `pumps_to` |
| `l10` | `pulmonary_artery` | `lungs` | `flows_to` |

*(Confirm exact labels, arrows, and any extra chambers/vessels directly from the downloaded NCERT figure before Phase 2 extraction.)*
