# Antigravity prompts: Vishanth, Phases 7–9

Save this file as `docs/qa/ANTIGRAVITY_PROMPTS.md` on branch `vishanth/phases-7-9`.
Run the prompts in order, one per new agent chat. Read each report before starting the next.

| Order | Prompt | Target day |
| --- | --- | --- |
| 1 | Analyse what is built | 30 Dec |
| 2 | Phase 7A: automated checks and maths accuracy | 31 Dec |
| 3 | Phase 7B: phone test sheet, baselines, consent | 31 Dec |
| 4 | Release blockers (only after the team agrees) | 31 Dec |
| 5 | Phase 8A: evaluation kit | 31 Dec |
| 6 | Phase 8B: results and fixes | 1 Jan |
| 7 | Phase 9A: README and submission check | 2 Jan |
| 8 | Phase 9B: demo script and slides | 2 Jan |

## Shared rules (every prompt refers to these)

1. Work only on branch `vishanth/phases-7-9`. Never push to `main`.
2. Never set any lesson or review status to `approved`, never invent a reviewer name, and never weaken the draft gate in `vite.config.ts` or the loader. Only a real human reviewer approves content.
3. Never invent test results, tester quotes, numbers or screenshots. Write `NOT TESTED` when something was not run.
4. Mark every claim `VERIFIED (command or file:line)`, `NEEDS PHONE TEST` or `UNKNOWN`. Code that exists is not the same as a feature that works.
5. Never commit `.env`, API keys, `data/raw_scans/`, textbook scans or personal details of testers.
6. Feature freeze is on. Report bugs first. Change app code only when the prompt says so or I say so.

---

## Prompt 1: Analyse what is built

```text
You are the QA auditor for this repository (Diagram Walkthrough, GHCI hackathon). Follow "Shared rules" in docs/qa/ANTIGRAVITY_PROMPTS.md. Do NOT change app code, lessons or tests in this task.

Read README.md, docs/design-and-build-plan.md, docs/handover-phase3.md, src/, lessons/reference/, pipeline/, tests/ and vite.config.ts.

Run and record exact output: npm ci; npm run build; npm run test:hash; npm run test:phase4; npm run test:boundaries; npm run test:phase5; node tests/verify_production_catalog.ts; pytest -q.

Then run the production preview and the dev server, open both in the browser, and record what a student sees in each.

Verify each of these suspected gaps yourself (confirm or disprove, with evidence):
a. All reference lessons are "draft", so the production build shows no lesson content.
b. There is no service worker, so the app cannot restart offline.
c. There are no audio files, no audio player and no playback speed control.
d. Haptics and zoom are not implemented.
e. public/diagrams/ is absent, so only the schematic drawing is shown.
f. Fonts load from Google Fonts over the network.
g. There is no HTTPS hosting configuration.
h. reflex_arc has no spatial descriptions.
i. Maths intercept notes appear only in English mode.
j. math_spec.variable_relationship is never shown to the student.
k. Android system Back leaves the app instead of going to the previous item.
l. Language, contrast, font size and dimming reset after a restart.

Write docs/qa/BUILD_REPORT.md with:
1. A 10-line plain summary: can we demo today, and can a blind student use it offline today?
2. A table with one row per feature in the README and build plan: module, priority (P0/P1/P2), status (Working / Partial / Missing / Not verified), evidence.
3. Bugs, ranked Blocker / High / Low, each with steps to reproduce, expected, actual, owner (Yashika = content and pipeline, Divendraa = app, Vishanth = QA and submission).
4. Where README or docs disagree with the code.
5. What must be cut or labelled "planned" if not fixed by 1 January 2027.

Finish by listing the top 5 actions in order.
```

---

## Prompt 2: Phase 7A, automated checks and maths accuracy

```text
Follow "Shared rules" in docs/qa/ANTIGRAVITY_PROMPTS.md. Read docs/qa/BUILD_REPORT.md first. You may add test files under tests/ and documents under docs/qa/. Do not change app code or lesson data.

Task 1, maths accuracy for position_time_graph. Compare lessons/reference/position_time_graph.{graph,en,ta}.json with each other and with what the app displays and announces:
- axis labels, units, directions, min/max, tick values and tick spacing
- every point p0-p6: (time, position) in data, table, point screen and narration, in both languages
- every segment trend, the slope (20 m/s), both intercepts and the variable relationship
- calibration: recompute each point's maths value from its image coordinates and the calibration anchors, and report the error against tolerance
- invariance: render at widths 320, 360, 412, 768 and 1280 px, portrait and landscape, at every font scale. Maths values must not change, and overlay points must stay on the plotted line.
I have the printed NCERT Fig. 4.11(c). Give me a tick-box sheet to compare against it, because you cannot verify the textbook yourself.

Task 2, fallbacks and boxes, using temporary copies of the data only: missing bbox, missing x/y, missing spatial description, missing audio, stale content hash, invalid JSON. Check the nested boxes in reflex_arc (relay_neuron inside spinal_cord, motor_neuron inside sensory_neuron): the smaller box must be on top and clickable.

Task 3, content check. For each of the 3 modules list every part and link in the order the app reads them, in English and Tamil side by side, so a teacher can tick it. Flag untranslated English in Tamil mode (except the intended English-term button).

Task 4, Focus Mode: Off/Low/Medium/High on every item of all 3 modules, in every contrast theme. Axis numbers and labels must stay readable.

Write docs/qa/PHASE7_AUTOMATED.md with pass/fail tables, evidence, and new bugs added to BUILD_REPORT.md.
```

---

## Prompt 3: Phase 7B, phone test sheet, baselines and consent

```text
Follow "Shared rules" in docs/qa/ANTIGRAVITY_PROMPTS.md. Create documents only.

1. docs/qa/TALKBACK_CHECKLIST.md: a step-by-step sheet I can run on an Android phone with TalkBack on, screen dimmed to black, vibration off. Cover all 3 modules in Tamil and English: open, overview, guided route forward and back, free exploration, Where am I, spatial note, English term, data table navigation by row and column, quiz (all 4 question types), revision and return, system Back. Each step has: action, expected announcement (copy the real strings from the code and lesson files), pass/fail, notes. Include focus order and language switching of the TalkBack voice.

2. Offline test section: load once, turn on airplane mode, force-close, reopen, repeat key checks for all 3 modules including tables and spatial descriptions. Include audio speeds only if audio exists; otherwise write NOT IMPLEMENTED.

3. Haptic matrix: if haptics are not implemented, write one line saying NOT IMPLEMENTED and remove it from testing.

4. docs/qa/baselines/: for each module, a plain accessible text version (HTML with headings and lists; for the graph also a proper data table), in Tamil and English. It must contain exactly the same facts as the app, so the comparison is fair. Give me a fact-by-fact parity table.

5. docs/qa/EVAL_QUESTIONS.md: two equivalent question sets (A and B) per module, 4 questions each, with answer keys taken from the lesson data. Do not repeat or rephrase any in-app quiz question. Include for the graph: what the horizontal axis represents, the value of a given point, increase or decrease, and the relationship between the variables.

6. docs/qa/CONSENT_NOTE.md: simple Tamil and English. Parent/guardian permission plus the student's own agreement, voluntary, can stop at any time, what is recorded, no names or photos in the submission, contact person. It must be readable with TalkBack.

Mark all Tamil text as needing review by a fluent speaker.
```

---

## Prompt 4: Release blockers (get Divendraa's agreement first)

```text
Follow "Shared rules" in docs/qa/ANTIGRAVITY_PROMPTS.md. This task may change app code. Keep changes small. Show me your plan and wait for my OK before editing.

Fix only what BUILD_REPORT.md confirms, in this order:
1. Offline: add a service worker that precaches the app shell, bundled lessons, icon and fonts, and handles updates safely.
2. Fonts: self-host Noto Sans Tamil and Atkinson Hyperlegible; remove the Google Fonts links.
3. Tamil parity: show intercept and relationship information in Tamil mode using reviewed text only. If no reviewed Tamil text exists, list the sentences Yashika must supply instead of translating them yourself.
4. Android system Back goes to the previous item or overview.
5. Hosting: add config for an HTTPS static host at the site root. Give me the deploy steps; I will sign in and deploy myself.

Do not build audio playback unless I confirm real recorded clips exist. Do not build haptics or zoom.

After each fix run all tests and the build. Commit each fix separately and write what to retest in docs/qa/PHASE7_AUTOMATED.md. Do not merge: I will open a pull request for review.
```

---

## Prompt 5: Phase 8A, evaluation kit

```text
Follow "Shared rules" in docs/qa/ANTIGRAVITY_PROMPTS.md. Create documents only.

Write docs/qa/EVAL_PROTOCOL.md for a small within-subject study comparing the walkthrough with the text/table baseline in docs/qa/baselines/.
- Counterbalance order and assignment. Biology: each participant does one of reflex_arc / human_blood_circulation with the walkthrough and the other with the baseline, swapped between participants. Graph: alternate walkthrough and baseline between participants, or use question sets A and B if one participant does both, and note the learning effect.
- Give an assignment table for participants P1 to P8, a facilitator script, a 30-40 minute timeline, a practice task, and stop rules.
- A facilitator must not explain diagram content during a task.

Write docs/qa/results_template.csv, one row per participant per task: participant_code, vision_group (blind / low_vision / sighted_dry_run), module, condition, order, question_set, correct, total, help_requests, completed, time_seconds, confidence_1to5, notes.

Add separate short forms for: blind (spatial understanding, orientation, mental effort), low vision (Focus Mode, dimming level chosen, context kept, readability, comfort). Include playback speed and haptic forms only if those features exist.

Any run by a sighted person must be labelled PRELIMINARY DRY RUN everywhere and never counted as learner evidence.
```

---

## Prompt 6: Phase 8B, results and fixes

```text
Follow "Shared rules" in docs/qa/ANTIGRAVITY_PROMPTS.md. Read docs/qa/results.csv (my real records) and my notes.

1. Check the data: missing values, impossible values, mislabelled groups. Ask me; do not fill gaps.
2. Write docs/qa/EVAL_RESULTS.md with counts and per-participant values for each condition. Keep blind, low-vision and sighted dry-run results separate. State the number of participants. No significance claims and no percentages without the raw counts beside them.
3. Rank the top blockers seen in testing with evidence.
4. Propose the smallest fix for each and wait for my OK. After fixing, run all tests and write a retest checklist.

If results.csv has no learner rows, say plainly that no learner evaluation was done.
```

---

## Prompt 7: Phase 9A, README and submission check

```text
Follow "Shared rules" in docs/qa/ANTIGRAVITY_PROMPTS.md. Critical fixes only.

1. Rewrite README.md from the code as it is now: what works, what is planned, the two coordinate systems and calibration, limitations, content approval status, and exact reproducible setup and test steps. Try every command in a fresh clone and fix any that fail. Remove outdated status text.
2. Link only evidence that exists (docs/qa/). State the real number of testers.
3. Check attribution and permission status for NCERT material.
4. Test every link in README and docs and list the results.
5. I will give you the official GHCI rules page or PDF. Build docs/qa/SUBMISSION_CHECKLIST.md from it only: deadline with time zone, format, length limits, required files, eligibility. If I have not given it, stop and ask; do not guess.
6. Give me commands to tag the final commit and make a backup zip that excludes .env, node_modules and raw scans.
```

---

## Prompt 8: Phase 9B, demo script and slides

```text
Follow "Shared rules" in docs/qa/ANTIGRAVITY_PROMPTS.md. Use only BUILD_REPORT.md, PHASE7_AUTOMATED.md, EVAL_RESULTS.md and the current app.

1. docs/qa/DEMO_SCRIPT.md: a timed script within the official length limit. Show authoring and verification with the review app, then student use with TalkBack and airplane mode across all 3 modules. Only show things that work on the device today. If offline or approval is not done, say so in the script and do not stage it.
2. docs/qa/SLIDES.md: barrier, solution, demo, collected results only, limitations, future scope. One idea per slide, short speaker notes. If there is no learner data, the results slide says so.
3. A recording checklist: notifications off, TalkBack speech audible, Tamil voice installed, no API keys or personal data on screen, captions.
```
