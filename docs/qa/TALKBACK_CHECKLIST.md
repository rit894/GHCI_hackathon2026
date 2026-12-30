# TalkBack and offline QA checklist

Based on `main` post-PR #10 (with unapproved Tamil intercept wording withheld pending teacher sign-off). Automated desktop/browser checks passed, **but zero physical Android TalkBack tests have been run yet.**

**Tester:** ______  **Phone / Android version:** ______  **Date:** ______  **Link tested:** `https://rit894.github.io/GHCI_hackathon2026/`

Mark each row `P` (pass), `F` (fail) or `NT` (not tested).

## 0. Setup

- TalkBack on, TalkBack speech language includes Tamil and English.
- For blind-mode tests, turn screen brightness to minimum or use TalkBack's hide-screen option.
- Turn vibration off in Android and TalkBack settings.
- Test **Guest Mode** (`Continue without signing in` on `#/login`) first, then optionally a demo account after Custom SMTP is enabled. Do not write passwords in this file.

## 1. Sign in and first load (online)

| # | Action | Expected | Result | Notes |
| --- | --- | --- | --- | --- |
| 1.1 | Open the live link | Landing page is read in a sensible order; sign-in can be found by swiping | | |
| 1.2 | Sign in with TalkBack only | Fields and errors are announced; password can be entered without sighted help | | |
| 1.3 | Enter a wrong password once | Error is spoken | | |
| 1.4 | Wait after sign-in | "All lessons and recordings saved offline" (அனைத்துப் பாடங்களும் ஒலிப்பதிவுகளும் சேமிக்கப்பட்டன) | | |
| 1.5 | Choose Tamil, then English | Text and TalkBack voice both change | | |

## 2. Each module (run in Tamil, then English)

Write one result per module: R = reflex arc, C = blood circulation, G = position–time graph.

| # | Action | Expected | R | C | G |
| --- | --- | --- | --- | --- | --- |
| 2.1 | Open the lesson | Title and overview announced; focus on the heading | | | |
| 2.2 | Guided route, forward to the end | Every item announced once, in order. C announces that the cycle is complete | | | |
| 2.3 | Guided route, backward | Returns to the previous item | | | |
| 2.4 | Jump to any item | Correct item and its connections | | | |
| 2.5 | Where am I? | Current item, previous item, connections or axes | | | |
| 2.6 | Spatial description | C and G read a description; R says none is saved | | | |
| 2.7 | English-term button (Tamil) | English term spoken | | | |
| 2.8 | In-app Back and Overview | Goes to the previous item / overview | | | |
| 2.9 | Android Back gesture inside a lesson | Steps backward through stops, quiz, overview, and returns to `#/lessons` or `#/dashboard` (fixed in `6af5b90`; verify with TalkBack gesture on phone) | | | |
| 2.10 | Quiz: all 4 questions, including ordering | Usable without sight; right/wrong is spoken | | | |
| 2.11 | Answer wrongly, revise, return | Jumps to the missed item and back to the same question | | | |

## 3. Graph accuracy

Check against the printed NCERT Fig. 4.11(c) as well as the app.

| Check | Expected | Screen | Table | Audio |
| --- | --- | --- | --- | --- |
| Horizontal axis | Time, seconds, left to right, labelled 0–6 | | | |
| Vertical axis | Position, metres, bottom to top, labelled 0–120 in steps of 20 | | | |
| p0, p1, p2, p3 | (0,0) (1,20) (2,40) (3,60) | | | |
| p4, p5, p6 | (4,80) (5,100) (6,120) | | | |
| Trend | Increasing in all 6 segments, 20 m/s | | | |
| Intercepts | Both at the origin in English mode; Tamil mode currently withholds the intercept note pending independent Tamil teacher sign-off | | | |
| Table navigation | TalkBack reads row and column headers | | | |
| Rotate phone, 130% text, zoom | Values unchanged; points stay on the line | | | |

## 4. Audio (AI-generated narration)

| # | Action | Expected | Result | Notes |
| --- | --- | --- | --- | --- |
| 4.1 | Open any screen | Nothing plays by itself | | |
| 4.2 | Play, Pause, Replay (கேள், இடைநிறுத்து, மீண்டும் கேள்) | Each works; only one clip plays at a time | | |
| 4.3 | Speeds 0.75, 1, 1.25, 1.5 | Clip speed changes; TalkBack speed does not | | |
| 4.4 | Restart the app | Chosen speed is kept | | |
| 4.5 | Play while TalkBack is talking | Note whether the two voices clash | | |

**Listening check: all 130 clips (65 Tamil, 65 English).** A fluent Tamil speaker should check the Tamil ones. Log only problems.

| Language | Module | Item | Problem (wrong word, unit, number, cut off) |
| --- | --- | --- | --- |
| ta | position_time_graph | overview, x axis, link s6 | Documented: "வி" read as "vi". Confirm. |
| | | | |

## 5. Offline (airplane mode)

Do not sign out before this section.

| # | Action | Expected | Result |
| --- | --- | --- | --- |
| 5.1 | After 1.4, turn on airplane mode, swipe the app away, reopen | Opens and stays signed in | |
| 5.2 | Restart the phone, still offline | Same | |
| 5.3 | Open all 3 lessons in both languages | All open; Tamil letters display correctly | |
| 5.4 | Play clips from all 3 lessons at 2 speeds | All play | |
| 5.5 | Data table and spatial descriptions | Both work | |
| 5.6 | Sign out while offline (do this last) | Note what happens and whether lessons are still reachable | |

## 6. Low vision (screen on, TalkBack off)

| # | Check | R | C | G |
| --- | --- | --- | --- | --- |
| 6.1 | Dimming Off, Low, Medium, High | | | |
| 6.2 | Selected item has a visible outline, not colour alone | | | |
| 6.3 | Axis numbers and labels readable at High | | | |
| 6.4 | Zoom selected region, then reset | | | |
| 6.5 | Text size 100, 115, 130% with no overlap | | | |
| 6.6 | Every contrast theme readable | | | |

## 7. Bugs found

| ID | Step | What happened | Expected | Severity (Blocker / High / Low) | Owner |
| --- | --- | --- | --- | --- | --- |
| | | | | | |
