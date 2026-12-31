# Phase 8 Review — Evaluation Kit (`docs/qa/`)

> **Update (31 December 2026 — post-PR #9 & Phase 7–9 freeze sync):** PR #9 (`8907b3c`) resolved the evaluation-kit findings below in `EVAL_PROTOCOL.md` (3-module Latin square), `EVAL_QUESTIONS.md` (`தமிழ் விடை` column, rebalanced `A2`/`B2` & `B3` trend check), `CONSENT_NOTE.md` (Tamil contact/signature table & guest-mode wording), and `results_template.csv` (all 26 columns). The PR #10 Tamil `mathInterceptOrigin` sentence (omitting `(0 வி, 0 மீ)` units) was **verbally** cross-verified by Aruna P. on 31 Dec 2026 (no written sign-off attached), so it remains **withheld** from the live Tamil app, preserving exact parity with `baselines/position_time_graph.ta.html`. `results_template.csv` now logs **3 preliminary low-vision team-member self-test rows (`DRY-1`, `en`, condition `W` only, no `T` baseline or 4-question scores; `human_blood_circulation` finished in `450 s`, exceeding the `360 s` protocol cap; `position_time_graph` readability `3/5`)** — NOT independent learner data. **`scripts/analyze_eval_results.py`** (generalized to label excluded rows as *preliminary dry-run / self-test*) still reports **`Evaluation not yet conducted`** (`genuine_learner_rows: 0`, `3` preliminary rows excluded). Still pending manually: filling coordinator `Contact:` in `CONSENT_NOTE.md`, fluent Tamil review of `EVAL_QUESTIONS.md` / `CONSENT_NOTE.md`, written Tamil intercept sign-off, and running genuine consented sessions.

**Scope:** Read-only audit of `docs/qa/EVAL_PROTOCOL.md`, `docs/qa/EVAL_QUESTIONS.md`, `docs/qa/CONSENT_NOTE.md`, `docs/qa/results_template.csv`, and all six HTML files in `docs/qa/baselines/` against `origin/main` (`..\GHCI_div` at commit `6af5b903a51872c3f2042dbf8c2b8487749b8966`).  
**Rule check:** No app code, lesson JSON, baseline HTML, protocol, question, consent, or CSV files were modified; no testers or results were invented.

---

## Summary Verdict

| Check | Status | Main Finding |
|---|---|---|
| 1. Answer accuracy & baseline fact parity | **PARTIAL** | All 24 evaluation answers in `EVAL_QUESTIONS.md` are factually correct, and all 6 `baselines/*.html` files match their language pack in the app — except `EVAL_QUESTIONS.md` lacks Tamil reference answers, and `position_time_graph.ta.html` (mirroring the Tamil app) omits the English-only `Intercept note` (`Starts at origin (0 s, 0 m), so both X-intercept and Y-intercept are 0.`) shown in `position_time_graph.en.html`. |
| 2. Quiz non-repetition & Set A/B equivalence | **PARTIAL** | No evaluation question repeats any of the 12 in-app quiz items (`q1_direct`–`q4_ordering`), and `EVAL_PROTOCOL.md` instructs facilitators to defer the in-app quiz. However, Sets A and B are uneven on `Position-time graph` (`A3` vs `B3`), `Human blood circulation` (`A2` vs `B2`), and `Reflex arc` (`A4` vs `B4`). |
| 3. Counterbalancing (module order & condition) | **FAIL** | Only `Reflex` and `Blood` swap positions 1 and 2; `Position-time graph` is locked as Task 3 for all 8 testers (`P1–P8`), `(Reflex=W, Blood=T)` is 100% confounded with `Graph=W` (and `Reflex=T, Blood=W` with `Graph=T`), and Set A vs Set B is blocked (`P1–P4` vs `P5–P8`). |
| 4. Results template coverage | **PARTIAL** | `results_template.csv` records accuracy, help requests, completion, time, confidence, audio use, speed, and dimming level, but has **no columns** for blind orientation/connection-picturing/effort, low-vision surroundings/readability/comfort, audio-speed followability, or haptics status/feedback. |
| 5. Sighted dry runs labelled preliminary | **PARTIAL** | `EVAL_PROTOCOL.md` (line 38) clearly marks any sighted run as a `PRELIMINARY DRY RUN` never counted as learner evidence, but `results_template.csv` lacks an explicit `preliminary_sighted_dry_run` value/column to prevent accidental pooling. |
| Bonus: `CONSENT_NOTE.md` readiness | **PARTIAL** | Tamil section omits the Contact field and signature/recording table present in English, `Contact: ______________________` is blank, and account wording (`team's demo account`) predates `origin/main` guest access (`Continue without signing in`). |

---

## 1. Answer Accuracy & Baseline Parity with `origin/main`

### 1A. `EVAL_QUESTIONS.md` Answer Accuracy
All 24 answers in `docs/qa/EVAL_QUESTIONS.md` (lines 8–52) match the approved lesson packs (`reflex_arc.{en,ta}.json`, `human_blood_circulation.{en,ta}.json`, `position_time_graph.{en,ta}.json`) and `.graph.json` structures on `origin/main`:

- **Reflex arc (`A1–A4`, `B1–B4`):** All 8 facts match `reflex_arc.{en,ta}.json` (`Contact heat from the hot vessel`, `Inside the spinal cord`, `To the brain`, `Contracts and pulls the hand away`, `Heat and pain receptors`, `Spinal cord`, `The heat or pain`, `A separate branch`).
- **Human blood circulation (`A1–A4`, `B1–B4`):** All 8 facts match `human_blood_circulation.{en,ta}.json` (`Lung capillaries`, `Oxygen-poor`, `Twice`, `Capillaries in body organs`, `Body capillaries`, `Oxygen-poor`, `Body veins`, `Right side`).
- **Position-time graph (`A1–A4`, `B1–B4`):** All 8 facts match `position_time_graph.{graph,en,ta}.json` (`Time, seconds`, `20 m`, `Increases`, `Position rises by the same 20 m every second`, `Position, metres`, `120 m`, `0 m`, `Goes up by 20 m`).

**Problems found:**
1. **No Tamil expected answers (`EVAL_QUESTIONS.md` lines 8–52):** Questions are bilingual, but the `Answer` column is English-only. If a Tamil tester answers `"உடல் சிரைகள்"` (`B3`), `"நுரையீரல் தந்துகிகள்"` (`A1`), or `"மாறாத திசைவேகம் 20 மீ/வி"` (`A4`), a facilitator without Tamil answer keys may score inconsistently.
2. **Scoring ambiguity on 2-part math items (`A1`, `B1`) and equivalent phrasings (`A4`, `B4`):** `EVAL_QUESTIONS.md` line 3 specifies `Score 1 or 0`, while `A1` (`show, and in what unit?`) and `B1` (`show, and in what unit?`) ask two facts at once without saying whether missing the unit scores `0`. For `A4` (`How are time and position related?`), `"constant velocity of 20 m/s"` or `"straight line / proportional (20 m per s)"` is taught in the lesson overview and should be explicitly accepted.
3. **Anatomical vs screen side note for `Blood` `B4`:** Answer `Right side` means anatomical right side of the heart / right atrium (`heart_right_side`, shown on screen left). Worth noting in the answer key so neither tester nor scorer confuses anatomical side with screen left.
4. **Tamil review prerequisite open (`EVAL_QUESTIONS.md` line 4):** `Tamil text needs a fluent speaker's review before use` remains open and must happen before Tamil sessions.

### 1B. `docs/qa/baselines/*.html` Fact Parity with `origin/main` App
Verified all 6 baseline files against `reflex_arc.{en,ta}.json`, `human_blood_circulation.{en,ta}.json`, `position_time_graph.{en,ta}.json`, `src/i18n/uiStrings.ts`, `src/lib/lessonNavigation.ts`, and `src/lib/quizEngine.ts`:

- `reflex_arc.en.html` (lines 1–15) & `reflex_arc.ta.html` (lines 1–15): Title, overview, stop/link counts (`8 stops`, `7 links`), all 8 parts, English terms in Tamil (`<span lang='en'>...</span>`), and all 7 link descriptions match the approved packs. Neither has spatial descriptions, matching `spatial_description: null` in `reflex_arc.{en,ta}.json` (in the app, the optional spatial button displays `noSpatialFallbackText`). Note: `baselines/reflex_arc.*.html` list `motor_neuron` and `effector` before `message_to_brain`, whereas `parts` in the JSON puts `message_to_brain` before `motor_neuron`; no facts change.
- `human_blood_circulation.en.html` (lines 1–17) & `human_blood_circulation.ta.html` (lines 1–17): Title, overview (including red/blue oxygenation note), 10 stops / 10 links count, all 10 parts, `Position in the picture` / `படத்தில் உள்ள இடம்` (`spatial_description`), Tamil `english_term` spans, and all 10 links match verbatim.
- `position_time_graph.en.html` (lines 1–19) & `position_time_graph.ta.html` (lines 1–18): Title, overview (`+20 m/s`, constant velocity caveat), 2 axes / 7 points, axis details (`0–6` labelled ticks + `~7 s` outer grid; `0–120` labelled ticks + `~140 m` outer grid; horizontal/vertical spatial notes), 7-row data table (`(0, 0)` to `(6, 120)`), point descriptions, and 6 steady-increase intervals match `position_time_graph.{graph,en,ta}.json` verbatim. Neither includes `variable_relationship` (`linear_position_equals_20_times_time`), matching the app where `variable_relationship` is never rendered.

**Problem found in baselines:**
- **EN vs TA intercept-note asymmetry (`position_time_graph.en.html` line 19 vs `position_time_graph.ta.html` line 18):** `position_time_graph.en.html` ends with `<p>Intercept note: Starts at origin (0 s, 0 m), so both X-intercept and Y-intercept are 0.</p>`, while `position_time_graph.ta.html` omits it. This mirrors `origin/main` `src/components/LessonWorkspace.tsx`, which guards `intercept_note` behind `lesson.language === 'en'`. So within each language `W` and `T` have the same facts, **but English participants see explicit X/Y-intercept wording while Tamil participants do not.** (Keep the two in sync: if `LessonWorkspace.tsx` adds a Tamil intercept note later, update `position_time_graph.ta.html` as well.)

---

## 2. Quiz Non-Repetition & Set A vs Set B Difficulty Equivalence

### 2A. Non-Repetition with In-App Quizzes
Comparing `EVAL_QUESTIONS.md` against all 4 in-app quiz items (`q1_direct`, `q2_two_step`, `q3_reverse`, `q4_ordering`) in all 3 modules:
- **No direct repetition exists.**
  - `Reflex arc`: in-app quiz asks sensory neuron after receptors (`q1`), motor neuron after relay neuron (`q2`), motor neuron before arm muscle (`q3`), and 6-step ordering (`q4`). None match `A1–A4` / `B1–B4`. (Mild priming note: `q2` `feedback_correct` states `"inside the spinal cord"` (`A2`), and `q1`/`q4` mention `"skin receptors"` (`B1`).)
  - `Human blood circulation`: in-app quiz asks pulmonary vein (`q1`), pulmonary artery after right heart (`q2`), left side pumping into aorta (`q3`), and 6-step systemic ordering (`q4`). None match `A1–A4` / `B1–B4`. (Mild priming note: `q4` covers `artery -> body_capillaries -> vein` (`A4`, `B3`), and `q2` feedback mentions `right side` (`B4`).)
  - `Position-time graph`: in-app quiz asks 3 s (`q1`: `60 m`), 2 s→4 s change (`q2`: `+40 m`), 100 m (`q3`: `5 s`), and ordering `p0–p4` (`q4`). Evaluation uses distinct points `1 s` (`A2`), `6 s` (`B2`), and `0 s` (`B3`).
- `EVAL_PROTOCOL.md` line 32 already instructs: `Ask the tester not to open the in-app quiz until the study questions are done.` Enforcing this prevents both `W`-vs-`T` practice imbalance (since `baselines/*.html` have no interactive quiz) and feedback priming.

### 2B. Set A vs Set B Difficulty Balance (`EVAL_QUESTIONS.md`)
Three imbalances make Set A and Set B unequally hard:

1. **`Position-time graph` `A3` vs `B3` (skill mismatch):**
   - `A3` (`"As time passes, does the position increase or decrease?"`) tests **overall trend** with a 50/50 forced choice (`Increases`).
   - `B3` (`"What is the position at the start?"` -> `0 m`) tests a **single-point lookup**, duplicating the exact skill of `B2` (`6 s -> 120 m`) and leaving Set B with **zero trend questions**.
   - Also `A4` (`"How are time and position related?"`) asks for a general rule, whereas `B4` (`"If one more second passes, how much does the position change?"`) scopes it to a single 1-second step.
2. **`Human blood circulation` `A2` vs `B2` (misconception trap vs routine fact, identical answer):**
   - `A2` tests `body veins` (`Oxygen-poor`, follows the usual rule for veins).
   - `B2` tests `pulmonary artery` (`Oxygen-poor`, the explicit **pulmonary exception** that learners commonly get wrong as `oxygen-rich`).
   - Making `A2` test `pulmonary vein` (`Oxygen-rich`) balances the pulmonary-exception difficulty AND avoids both `A2` and `B2` having the identical answer (`Oxygen-poor`).
3. **`Reflex arc` `A4` vs `B4` (open recall vs 50/50 binary choice + topic clustering):**
   - `A4` is open recall about the effector (`"What does the arm muscle do?"` -> `Contracts and pulls the hand away`).
   - `B4` is a 50/50 forced choice about branching (`"...a step on the way to the muscle, or a separate branch?"`), after `B3` *already* asked about `"the message to the brain"`, leaving the effector untested in Set B.
   - `B1` (`"What in the skin first notices the heat?"`) also cues `"heat"` and `"skin"` (and Tamil `"உணர்வது"` shares the root with `"உணர்வேற்பிகள்"`).

---

## 3. Counterbalancing (`EVAL_PROTOCOL.md` lines 11–24)

The assignment table has **4 structural problems**:

1. **`Position-time graph` order is never counterbalanced:** It is always `3rd task (graph)` for all 8 testers (`P1–P8`). Every graph trial runs at maximum fatigue (~25–35 min) and maximum practice/familiarity.
2. **Complete confound between `(Reflex, Blood)` conditions and `Graph` condition:** In lines 15–22:
   - `P1, P4, P5, P8` all get `(Reflex = W, Blood = T, Graph = W)`.
   - `P2, P3, P6, P7` all get `(Reflex = T, Blood = W, Graph = T)`.
   Every `Graph = W` tester is someone who got `Reflex = W, Blood = T`, and every `Graph = T` tester is someone who got `Reflex = T, Blood = W`. No tester ever gets `(W, T, T)` or `(T, W, W)`.
3. **Question Set (`A` vs `B`) is confounded with participant half (`P1–P4` vs `P5–P8`):** `P1–P4` get `Set A` for every task, while `P5–P8` get `Set B` for every task. If `P1–P4` and `P5–P8` differ (e.g., Blind vs Low-vision, School 1 vs School 2, Tamil vs English), Set A/B difficulty confounds group comparisons. Alternating Set A and B within testers (while keeping `W`/`T` × `A`/`B` balanced per module) removes that confound.
4. **No vision-group / language stratification rule:** Without stratifying `vision_group` (`blind` vs `low_vision`) and `language` (`en` vs `ta`) across rows, all low-vision or all Tamil testers could land on one graph condition or one question set.

---

## 4. Results Recording (`results_template.csv` & `EVAL_PROTOCOL.md` Forms)

Current header in `docs/qa/results_template.csv` (line 1):
`participant_code,vision_group,module,condition,order,question_set,correct,total,help_requests,completed,time_seconds,confidence_1to5,used_audio,playback_speed,dimming_level,notes`

| Required Field | CSV Status | Gap |
|---|---|---|
| Accuracy | Covered (`correct`, `total`) | Clarify scoring rule for 2-part graph questions (`A1`, `B1`). |
| Help requests | Covered (`help_requests`) | Clarify integer count (diagram explanations must stay 0; count phone/TalkBack/UI help). |
| Completion | Covered (`completed`) | Specify allowed values (`yes`/`no` or `timed_out`). |
| Time | Covered (`time_seconds`) | Good (`Start exploring -> last answer`). |
| Confidence | Covered (`confidence_1to5`) | Good. |
| Blind users' orientation & effort | **Missing** | `EVAL_PROTOCOL.md` line 43 asks 3 items (`picture connections`, `knew where you were` = orientation, `effort` 1–5), none of which have columns in `results_template.csv`. Also line 39 defines `1 = very hard or poor, 5 = very easy or good`, which works poorly as a blanket header for non-1–5 items in lines 45–47. |
| Low-vision dimming, readability & comfort | **Partial** | Only `dimming_level` exists; **no columns** for `surroundings_visible`, `readability_1to5` (`read labels and numbers`), or `comfort_1to5`. |
| Speed use | **Partial** | `used_audio` and `playback_speed` exist, but `EVAL_PROTOCOL.md` line 47's `"Could you follow it?"` (`speed_followable`) has **no column**. |
| Haptics | **Missing** | `EVAL_PROTOCOL.md` line 49 notes `"not tested; it is not part of the normal build"`, yet `results_template.csv` has **no haptics column** to record either `not_tested_default_build` or `VITE_HAPTICS=true` Android phone test outcomes. |
| Preliminary sighted dry run flag | **Partial** | `vision_group` has no documented allowed enum (`blind`, `low_vision`, `preliminary_sighted_dry_run`) and no `is_preliminary` boolean column. |

---

## 5. Suggested Wording & Edits

### 5A. Suggested replacement sections for `docs/qa/EVAL_PROTOCOL.md`

Replace `## Assignment (counterbalanced)` (lines 11–24) with a 6-order balanced schedule across all 3 modules (for 6 or 12 testers, or keep 2-tester blocks with graph rotated across positions 1, 2, 3 and `Graph W/T` crossed with `Reflex/Blood` conditions, plus within-tester alternating `Set A / Set B`):

```markdown
## Assignment (counterbalanced across all 3 modules, conditions, and sets)

Rotate all 3 modules (**R** = Reflex arc, **B** = Blood circulation, **G** = Position-time graph) across positions 1, 2, and 3 so the graph is not always last, and break the pairing between Biology conditions and Graph condition. Assign **P1–P6** (one complete 3-module Latin-square block) within **blind** testers and mirror **P7–P12** (same schedule) within **low-vision** testers, using `DRY-1, DRY-2, ...` outside this table for sighted preliminary dry runs:

| Tester | 1st task | 2nd task | 3rd task |
|---|---|---|---|
| P1 | R, W, set A | B, T, set B | G, W, set A |
| P2 | B, T, set B | G, W, set A | R, W, set B |
| P3 | G, T, set A | R, W, set B | B, T, set A |
| P4 | R, T, set B | G, T, set A | B, W, set B |
| P5 | B, W, set A | R, T, set B | G, T, set A |
| P6 | G, W, set B | B, W, set A | R, T, set B |

Check balance across P1–P6: each module appears twice in position 1, twice in position 2, and twice in position 3; each module is tested 3× in **W** and 3× in **T** (never fewer than 4 per cell once mirrored across 2 vision groups, or note 3 per condition if total N = 6). Alternate Set A and Set B per task rather than giving one half of participants only Set A.

With fewer than 4 testers in a group or condition, report each person separately and compare nothing as a group. Label every sighted run `preliminary_sighted_dry_run` (`DRY-1`, `DRY-2`, ...) and never merge it with blind or low-vision learner totals.
```

Replace `## Forms` (lines 39–49) with explicit scale definitions matching `results_template.csv`:

```markdown
## Forms (record exact values in `results_template.csv`)

For all `1to5` ratings, use `1 = very hard / poor / uncomfortable` to `5 = very easy / good / comfortable` (for effort: `1 = very high effort`, `5 = very low effort`). Leave non-applicable group columns blank (`NA`).

- **Everyone (after each task):**
  - Confidence in your answers (`confidence_1to5`, 1–5).
  - Completion within 6 minutes (`completed`: `yes` / `no`).
- **Blind testers (and low-vision testers using TalkBack):**
  - Could you picture how the parts connect? (`connection_picture_1to5`, 1–5)
  - Did you always know where you were in the diagram/graph? (`orientation_1to5`, 1–5)
  - How much mental effort did it take? (`effort_1to5`: 1 = a lot of effort, 5 = very little effort)
- **Low-vision testers (visual / Focus Mode):**
  - Which dimming level did you use? (`dimming_level`: `off` / `low` / `medium` / `high`)
  - Could you still see the surrounding context? (`surroundings_visible`: `yes` / `no` / `partial`)
  - Could you read the labels and numbers clearly? (`readability_1to5`, 1–5)
  - Was the screen visually comfortable? (`comfort_1to5`, 1–5)
- **Audio & speed (for `W` condition when audio is used):**
  - Did you play audio clips (`used_audio`: `yes` / `no`) and at what speed (`playback_speed`: `0.75` / `1` / `1.25` / `1.5` / `NA`)?
  - Could you follow the narration clearly at that speed? (`speed_followable`: `yes` / `no` / `NA`)
- **Haptics:**
  - Normal release build has vibration compiled out (`haptics_status`: `not_in_build`). Only if running a dedicated Android `VITE_HAPTICS=true` build, record `haptics_status = tested` and note whether the 35 ms tap feedback was felt and helpful (`haptics_feedback_1to5` or comment in `notes`).
```

---

### 5B. Suggested updates for `docs/qa/EVAL_QUESTIONS.md`

1. **Clarify scoring rules under line 3:**
```markdown
Read aloud or let TalkBack read them. No multiple choice; accept the meaning, not exact words (in English or Tamil). Score 1 or 0. For two-part questions (Position-time graph A1 and B1), score 1 only when both the quantity and the unit are right.
```
2. **Add Tamil accepted answers** alongside every English answer in the `Answer` column (or add a `தமிழ் விடை` column).
3. **Rebalance Set A vs Set B:**
   - **Reflex arc `B1`, `A4`, `B4`:** Soften `B1` cues and make `B4` recall the effector action like `A4` asks `stimulus`→`effector`, while keeping branch recognition balanced:
     - Suggested **A4** (keep): `What happens at the arm muscle at the end of the reflex?` / `கைத் தசையில் அனிச்சைச் செயலின் முடிவில் என்ன நடக்கிறது?` → `Contracts and pulls the hand away` / `சுருங்கி கையைப் பின்னுக்கு இழுக்கிறது`
     - Suggested **B1** (less cueing): `Which part in the body first detects the danger?` / `ஆபத்தை உடலில் முதலில் கண்டறியும் பகுதி எது?` → `Heat and pain receptors in the skin` / `தோலில் உள்ள வெப்ப மற்றும் வலி உணர்வேற்பிகள்`
     - Suggested **B4** (replaces binary 50/50 branch prompt and ensures Set B tests effector/pathway outcome rather than 2 brain questions): `Why does the hand move away from the hot vessel?` / `சூடான பாத்திரத்திலிருந்து கை ஏன் விலகுகிறது?` → `The motor neuron activates the arm muscle to contract` / `இயக்க நரம்பணு கைத் தசையைத் தூண்டிச் சுருக்குகிறது` (or keep a non-binary branch question in one set and test effector outcome in the other if balanced).
   - **Human blood circulation `A2` vs `B2`:** Balance the pulmonary-exception difficulty and avoid duplicate `"Oxygen-poor"` answers:
     - Replace **A2** with: `Is the blood in the pulmonary vein oxygen-rich or oxygen-poor?` / `நுரையீரல் சிரையில் உள்ள இரத்தம் ஆக்சிஜன் மிகுந்ததா, குறைந்ததா?` → `Oxygen-rich` / `ஆக்சிஜன் மிகுந்தது` (now both `A2` and `B2` test the pulmonary exception in opposite directions!).
     - Clarify **B4** Answer: `Right side of heart (right atrium)` / `இதயத்தின் வலது பகுதி (வலது மேலறை)` — *note: anatomical right side, shown on the left of the figure*.
   - **Position-time graph `B3` and `B4`:** Ensure Set B also tests **trend** (`increasing`) and matches `A4` synthesis difficulty:
     - Replace **B3** with a trend check parallel to `A3`: `Between 2 s and 6 s, does the position stay the same, go up, or go down?` / `2 வி முதல் 6 வி வரை நிலை மாறாமல் உள்ளதா, அதிகரிக்கிறதா, குறைகிறதா?` → `Goes up (increases)` / `அதிகரிக்கிறது` (no overlap with in-app `q2`, which asks the *amount* of change from 2 s to 4 s).
     - Broaden accepted answers for **A4**: `Position rises steadily by 20 m every second (or constant positive velocity of 20 m/s)` / `ஒவ்வொரு வினாடியும் நிலை சீராக 20 மீட்டர் உயர்கிறது (மாறாத திசைவேகம் 20 மீ/வி)`.
     - Keep **B4** or pair with: `Using the graph's pattern, what would the change in position be over any 1 second?` / `வரைபடத்தின் அமைப்பின்படி, எந்த 1 வினாடியிலும் நிலை எவ்வளவு மாறும்?` → `Increases by 20 m` / `20 மீட்டர் அதிகரிக்கும்`.

---

### 5C. Suggested updates for `docs/qa/CONSENT_NOTE.md`

1. Fill in `Contact: ______________________` before any session.
2. Update line 18 (EN) and line 36 (TA) to reflect guest access on `origin/main` (`AuthViews.tsx` `#btn-auth-guest` `"Continue without signing in"`):
   - EN: `- You will use guest mode ("Continue without signing in") or our team's demo device. We do not need your email or password.`
   - TA: `- உள்நுழையாமல் விருந்தினர் முறையிலோ எங்கள் குழுவின் மாதிரிக் கருவியிலோ பயன்படுத்துவீர்கள். உங்கள் மின்னஞ்சலோ கடவுச்சொல்லோ தேவையில்லை.`
3. Mirror the Contact line and 3-row agreement table at the end of `## தமிழ்` (after line 37):

```markdown
தொடர்பு: ______________________

| | பெயர் | கையொப்பம் அல்லது வாய்மொழி ஒப்புதல் | தேதி |
|---|---|---|---|
| பெற்றோர் அல்லது பாதுகாவலர் | | | |
| மாணவர் | | | |
| ஒலி/காணொளிப் பதிவு அனுமதியா? ஆம் / இல்லை | | | |
```

---

### 5D. Suggested header & schema note for `docs/qa/results_template.csv`

Update the CSV header (line 1) to record every metric from `EVAL_PROTOCOL.md` without losing structure in `notes`:

```csv
participant_code,vision_group,is_preliminary,language,module,condition,order,question_set,correct,total,help_requests,completed,time_seconds,confidence_1to5,connection_picture_1to5,orientation_1to5,effort_1to5,used_audio,playback_speed,speed_followable,dimming_level,surroundings_visible,readability_1to5,comfort_1to5,haptics_status,notes
```

Allowed values to document in `EVAL_PROTOCOL.md` (not inside data rows):
- `vision_group`: `blind` | `low_vision` | `preliminary_sighted_dry_run`
- `is_preliminary`: `yes` (for any sighted dry run, e.g. `participant_code = DRY-1`) | `no`
- `language`: `en` | `ta`
- `completed`: `yes` | `no` | `timed_out`
- `haptics_status`: `not_in_build` (default) | `tested`

---

### 5E. Conditional Note for `docs/qa/baselines/position_time_graph.ta.html`

- **Leave unchanged** as long as the Tamil app hides `s1.intercept_note` (`lesson.language === 'en'` in `LessonWorkspace.tsx`), so `T` and `W` continue to present the exact same Tamil lesson facts.
- **If the Tamil `intercept_note` is localized and enabled in the app**, append the matching Tamil line before `</main></body></html>` in `docs/qa/baselines/position_time_graph.ta.html`:

```html
<p>வெட்டுப்புள்ளி குறிப்பு: கோடு தொடக்கப் புள்ளியான (0 வி, 0 மீ) இடத்தில் தொடங்குவதால், X-வெட்டுப்புள்ளியும் Y-வெட்டுப்புள்ளியும் 0 ஆகும்.</p>
```
