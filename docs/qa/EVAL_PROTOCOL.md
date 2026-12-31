# Evaluation protocol: walkthrough vs. plain accessible text

A small pilot to find problems. It cannot show that one method is better.

## Conditions
- **W (walkthrough):** the app in guest mode ("Continue without signing in"), with TalkBack.
- **T (text):** the matching file in `baselines/` in the tester's language, with TalkBack. Copy the files to the phone beforehand.

Both contain the same lesson facts. The app also has narration clips, so note whether the tester used them.

## Assignment (balanced)

R = reflex arc, B = blood circulation, G = position-time graph. W = app, T = plain text.

| Tester | 1st task | 2nd task | 3rd task |
|---|---|---|---|
| P1 | B, T, set B | G, T, set A | R, W, set B |
| P2 | R, T, set A | B, W, set A | G, W, set B |
| P3 | G, W, set B | B, T, set A | R, W, set B |
| P4 | R, T, set A | G, T, set A | B, W, set B |
| P5 | G, T, set B | R, W, set A | B, W, set B |
| P6 | B, T, set A | R, T, set B | G, W, set A |

Over P1 to P6 each module comes twice in each position and is tested 3 times with W and 3 times with T, with sets A and B used 3 times each.

- Give blind testers P1, P2, ... in order. Give low-vision testers P7, P8, ... in order: P7 uses the row for P1 with A and B swapped, P8 uses P2 swapped, and so on.
- Fill pairs (P1 with P2, P3 with P4) where you can.
- With fewer than 4 testers in a group, report each person separately and compare nothing as a group.

## Session (30 to 40 minutes)
1. Consent (5 min).
2. Practice: move through any screen with TalkBack (5 min). Do not use a study lesson's questions.
3. Three tasks. For each: explore for up to 6 minutes, then answer the 4 questions. The tester may look back.
4. Short forms below (5 min).

## Rules for the facilitator
- Ask the tester not to open the in-app quiz until the study questions are done.
- Keep signed consent forms private. Never put them in GitHub.
- If you retest the same person, use the other question set.
- Do not explain the diagram. Phone or button help is allowed; count each time.
- Time from the start of exploring to the last answer.
- Stop if the tester asks, is upset or is tired.
- A sighted person's run is a **PRELIMINARY DRY RUN**. Label it and never count it as learner evidence.

## Forms (write the values in results_template.csv)

Ratings are 1 to 5, where 5 is good (for effort, 5 = very little effort). Write NA where it does not apply.

- **Everyone, after each task:** confidence (confidence_1to5); finished in time (completed: yes / no).
- **TalkBack users:** could you picture how the parts connect? (connection_picture_1to5) Did you know where you were? (orientation_1to5) How much effort? (effort_1to5)
- **Low vision:** dimming level used (off / low / medium / high); could you still see the surroundings? (surroundings_visible: yes / partial / no); readability_1to5; comfort_1to5.
- **Audio:** used_audio (yes / no), playback_speed, speed_followable (yes / no / NA).
- **Vibration:** write haptics_status = not_in_build. Write tested only if you use a special build with vibration on.
- **language:** en / ta. **vision_group:** blind / low_vision / preliminary_sighted_dry_run.
- **Sighted practice runs:** code them DRY-1, DRY-2, set is_preliminary = yes, and never add them to learner totals.

## Baseline Parity Note (31 Dec 2026)

`baselines/position_time_graph.ta.html` omits the X/Y-intercept sentence because the PR #10 Tamil `mathInterceptOrigin` string (no `(0 வி, 0 மீ)` units) has only a verbal cross-check by Aruna P. (31 Dec 2026, no written sign-off attached) and remains **withheld** from the live Tamil app pending written confirmation. Approved English mode (`position_time_graph.en.html` and the live EN app) retains the signed English `intercept_note`.

## Automated Analysis Command

After entering genuine evaluation rows into `docs/qa/results_template.csv` (keeping signed consent forms private and outside Git), run:

```bash
python scripts/analyze_eval_results.py
python scripts/analyze_eval_results.py --format json
```

When only preliminary dry-run / self-test rows (`DRY*` or `is_preliminary=yes`, including `DRY-1` low-vision team-member self-test rows) or zero rows exist, the script prints `Evaluation not yet conducted` and excludes preliminary rows from learner totals.
