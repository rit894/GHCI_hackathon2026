# Diagram Walkthrough

Explore the relationships in a science textbook diagram independently—**offline**, in **Tamil or English** (with room to add more Indian languages), and designed **Android TalkBack-first**.

> Built for the **GHCI 27 Hackathon**. See the full design and sequential 9-phase build plan in [`docs/design-and-build-plan.md`](docs/design-and-build-plan.md).

## Problem

Textbook diagrams in science carry meaning through **arrows, direction, sequences, and loops**—not just part names. Standard alt-text and captions often list individual components while leaving their connections inaccessible, forcing blind and low-vision learners to rely on teachers, parents, or sighted classmates.

- **Learner group:** Blind and low-vision Tamil-speaking students (ages 14–16, Classes 9–10) using Android TalkBack.
- **Core barrier:** Individual parts may be named, while spatial relationships, directional flow, and causal dependencies remain hard to navigate independently—compounded by limited Tamil accessible resources and unreliable connectivity.

## Design Principles

- Teach relationships and sequence, not just part names.
- Nothing reaches a student without human approval.
- The student can always find out where they are.
- TalkBack users come first; visuals support low-vision users.

## How It Works

### 1. Lesson Creation & Teacher Verification

1. Upload a cropped textbook diagram.
2. A vision-language model proposes parts, directed links, and image regions.
3. Automatic checks (`Pydantic`) flag missing fields, broken or duplicate links, and isolated parts (loops are allowed).
4. A science teacher corrects and approves **every part and link** before explanations are drafted.
5. AI drafts English explanations and questions from the approved links only, and uses AI-powered English-to-Tamil translation to draft the Tamil version.
6. Qualified reviewers check Tamil and English terms against the textbooks and approve the wording; any later edit cancels approval until re-approved.
7. Fluent speakers record short audio clips for each language, and the lesson is exported as one offline package.

> Automatic checks catch structural errors, not scientific ones—teacher verification is compulsory.

### 2. Student Experience

| Feature | Behaviour |
| --- | --- |
| Overview | Explains what the diagram shows and how many parts it has |
| Guided route | Steps along one approved path through the diagram (announcing when a cycle finishes) |
| Free exploration | Follows any incoming or outgoing link with clearly named buttons |
| Where am I? | Announces the current part, how you arrived, and its connections |
| Back & Overview | Return to the previous part or back to the start |
| Audio | On-demand only (play, pause, replay)—one clip at a time, no autoplay |
| Language & English term | Choose approved Tamil or English before a lesson (no live AI translation); in Tamil, a button reads the scientific term in English |
| Haptic feedback (P2, experimental) | Optional and off by default; short double-pulse on explicit diagram component activation only, with Preview vibration and device fallback (never required) |
| Quiz & Revision | Direct, two-step, reverse, and ordering questions; wrong answers link straight to the missed connection |

Built with semantic HTML buttons, logical focus order, Tamil/English language tags, large touch targets, high contrast, and resizable text. Audio and semantic navigation remain the primary interaction methods; all educational content works without vibration.

### TalkBack-Aware Haptic Feedback (P2 — Experimental & Optional)

Android TalkBack already uses vibration patterns for navigation and interaction events, so extra app vibrations can cause confusion or sensory overload.

- **Off by default, explicit opt-in:** Users can enable/disable haptics manually and test a **"Preview vibration"** option before enabling. Never override TalkBack's native vibration settings or rely on automatic TalkBack detection.
- **Strict trigger scope & cooldown:** Experiment with a short double-pulse pattern (not assumed universally distinguishable from TalkBack) only on explicit diagram component activation—never on focus changes, swipe navigation, scrolling, or passive touch exploration—with a cooldown for rapid interactions.
- **Browser-only fallback:** Uses the existing browser Vibration API where supported, with graceful fallback on unsupported devices, no native dependencies, and no change to the PWA architecture.
- **Release gate:** Stays experimental until Phase 7–8 usability testing confirms benefit and distinguishability from TalkBack feedback; if testing shows confusion or insufficient benefit, exclude it from the student-facing release without affecting remaining functionality.

See [`docs/design-and-build-plan.md`](docs/design-and-build-plan.md) for the full accessibility requirements, Phase 6–8 test matrix, known limitations, and risk mitigation table.

## Planned Stack

| Layer | Choice |
| --- | --- |
| Lesson pipeline | Python, a vision-language model API, Pydantic validation |
| Lesson data | JSON: language-neutral parts, directed links, and guided route, plus one language pack per language (labels, text, audio, quiz, review status) |
| Student app | React, TypeScript, and Vite (installable web app) |
| Offline | Service worker caching app shell, lesson data, and audio |
| Haptics (P2, experimental) | Browser Vibration API where supported (no native dependencies; PWA architecture unchanged) |
| Teacher review | Simple local page to inspect, edit, and approve extracted links |
| Explicitly out of scope | Accounts, database, runtime server, model fine-tuning, chatbot |

## Content & Evaluation Plan

- **Initial diagrams (NCERT Class 10 English-medium Science textbook; confirm figures, edition, and page numbers before extraction):**
  1. **Reflex arc** (sequential connections / chain structure)
  2. **Human blood circulation** (circular connections / loop structure)
- **Terminology reference:** Use Tamil-medium science textbooks as optional terminology references to verify AI-generated Tamil translations, rather than as primary diagram inputs.
- **Planned evaluation:** Compare the walkthrough against a good accessible text description with blind or low-vision Tamil students (with school or guardian permission), swapping diagrams and order between students. Track correct answers, requests for sighted help, completion, time, and confidence.
- **Reporting rule:** Only collected results will be reported; any sighted-only testing will be clearly labelled preliminary.

## Build Plan & Team Ownership

Work proceeds **sequentially across nine phases**—each phase begins after the previous one finishes. Full task checklists and completion criteria live in [`docs/design-and-build-plan.md`](docs/design-and-build-plan.md).

| Phases | Owner | Focus |
| --- | --- | --- |
| Phases 1–3 | Yashika (`@Yashika016`) | Scope, language-neutral JSON format & language packs, VLM extraction & checks, verification, Tamil & English content |
| Phases 4–6 | Divendraa (`@divyendrhaa`) | React/TS/Vite student app, learning & quiz features, audio, TalkBack & offline PWA |
| Phases 7–9 | Vishanth (`@vishanth14`) | QA, offline/TalkBack checks, learner testing, final release & submission |

## How We Collaborate (Branches & PRs)

`main` is kept clean and reviewed — please don't push directly to `main`.

1. Pull the latest `main`.
2. Work and commit on your branch:
   - Yashika (`@Yashika016`): `yashika/phases-1-3`
   - Divendraa (`@divyendrhaa`): `divendraa/phases-4-6`
   - Vishanth (`@vishanth14`): `vishanth/phases-7-9`
3. Push your branch to GitHub.
4. Open a **Pull Request** into `main` when a change or phase is ready (if editing on GitHub's web UI, choose *"Create a new branch for this commit and start a pull request"*).
5. Get **1 review approval**, merge into `main`, and let the next teammate pull `main` before starting.

## Current Status

- [x] Project concept and 9-phase design/build plan documented (`docs/design-and-build-plan.md`)
- [ ] Phase 1: Download NCERT Class 10 English-medium Science textbook and record diagram edition/page numbers, request teacher/testers, freeze language-neutral JSON format & language-pack schema, hand-encode reflex arc reference
- [ ] Phases 2–9: Not started

## Repository Structure

```text
.
├── README.md
└── docs/
    └── design-and-build-plan.md
```

*Setup and usage instructions will be added as the lesson pipeline (Phase 2) and student app (Phase 4) are implemented.*
