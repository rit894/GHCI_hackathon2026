# Diagram Walkthrough: design and build plan

Three-person team plan · written 25 December 2026

Diagram Walkthrough lets blind and low-vision Class 9–10 students follow the connections in a science diagram on their own, offline, in Tamil or English, with room to add more Indian languages. AI drafts each lesson, a teacher verifies it, and the student’s phone runs only the approved content.

## Design principles

- Teach relationships and sequence, not just part names.
- Nothing reaches a student without human approval.
- The student can always find out where they are.
- TalkBack users come first; visuals support low-vision users.

## How a lesson is made

1. Upload a textbook diagram.
2. A vision-language model proposes parts, directed links and where each appears in the image.
3. Automatic checks flag missing parts, broken or duplicate links and isolated parts. Loops are allowed.
4. A science teacher corrects and approves every part and link.
5. AI drafts English explanations and questions from the approved links only, and uses AI-powered English-to-Tamil translation to draft the Tamil version.
6. The teacher approves the wording, then fluent speakers record the audio for each language.
7. The lesson is exported as one offline package.

Automatic checks find structural errors, not scientific ones. That is why the teacher step is compulsory.

## What the student can do

| Feature | Behaviour |
| --- | --- |
| Overview | Says what the diagram shows and how many parts it has |
| Guided route | Walks one preset path through the diagram |
| Free exploration | Follows any incoming or outgoing link, with clear button names |
| Where am I? | Says the current part, how you got there and what connects to it |
| Back and Overview | Return to the last part or to the start |
| Audio | Plays only when asked, with pause and replay |
| English term | Reads the scientific term in English |
| Quiz | Asks direct, two-step, reverse and ordering questions |
| Revision | After a wrong answer, jumps to the connection that was missed |
| Language | Lets the student choose approved Tamil or English before a lesson (no live AI translation) |
| Haptic feedback (P2, experimental) | Optional and off by default; short double-pulse pattern on explicit diagram component activation only, with a Preview vibration option and device fallback |

Use real HTML buttons, a logical focus order, correct Tamil and English language tags, large touch targets, high contrast and resizable text.

## Accessibility requirements

- **Primary interaction:** Preserve audio and semantic HTML navigation as the primary interaction methods. All educational information must remain fully accessible without vibration.
- **Controls and presentation:** Use real HTML buttons, logical focus order, correct Tamil and English language tags, large touch targets, high contrast, and resizable text.
- **Audio behaviour:** Play audio only when requested, with play, pause, and replay controls; play only one clip at a time with no automatic playback. *(Note: no prior audio playback speed requirements were present in this repository when this amendment was added.)*

### TalkBack-aware haptic feedback (P2 — experimental and optional)

Android TalkBack already uses vibration patterns to communicate navigation and interaction events. Additional application-level vibrations may cause confusion, sensory overload, or difficulty distinguishing system feedback from educational interactions.

- **Disabled by default:** Keep application-level haptic feedback off by default and let users explicitly enable or disable it.
- **Preview before enabling:** Provide a **"Preview vibration"** option before the user turns haptic feedback on.
- **Pattern:** Experiment with a short double-pulse vibration pattern. Do not assume this pattern is universally distinguishable from TalkBack feedback.
- **Strict trigger scope:** Trigger vibration **only** on explicit diagram component activation. Do **not** trigger vibration during ordinary focus changes, swipe navigation, scrolling, or passive touch exploration.
- **Cooldown:** Prevent repeated vibrations during rapid interactions.
- **Respect system settings:** Never override or modify TalkBack's native vibration settings, and do not rely on automatic TalkBack detection.
- **Non-essential:** Ensure every diagram part, relationship, quiz question, and feedback item remains completely accessible with haptic feedback disabled.

## Technology

| Part | Choice |
| --- | --- |
| Lesson pipeline | Python, a vision-language model API, Pydantic checks |
| Lesson data | JSON: parts, directed links, one language pack per language, review status |
| Student app | React, TypeScript and Vite as an installable web app |
| Offline | Service worker caching pages, data and audio |
| Haptics (P2, experimental) | Browser Vibration API where supported (no native dependencies; PWA architecture unchanged) |
| Review | A simple local page to edit and approve |
| Not needed | Accounts, database, server at learning time, model fine-tuning, chatbot |

## Content and testing

Start with two diagrams from the NCERT Class 10 English-medium Science textbook:

- **Reflex arc** — demonstrates sequential connections.
- **Human blood circulation** — demonstrates circular connections and loops.

Confirm the figures, textbook edition and page numbers before extraction.

Use Tamil-medium science textbooks as optional terminology references to verify AI-generated translations, rather than as primary diagram inputs.

Test with blind or low-vision Tamil students, with permission from their school or guardians. Compare the walkthrough with a good accessible text description, swapping diagrams and order between students. Record correct answers, help requests, completion, time and confidence. Report only collected results and label sighted-only testing as preliminary.

## Build order: nine phases, one after another

Yashika does phases 1–3, then Divendraa does 4–6, then Vishanth does 7–9. There is no parallel work: each phase starts only when the one before it is finished.

## Yashika: AI and lesson content

### Phase 1: Scope and data format

1. **Choose the diagrams.** Download the NCERT Class 10 English-medium Science textbook. Select the reflex arc and human blood circulation diagrams and record their page numbers.
2. **Ask for people early.** Request a science teacher and blind or low-vision testers now, since permission can take weeks.
3. **List the content.** For each diagram, write down every part, every directed link and the Tamil and English terms.
4. **Define the lesson format.** Keep parts, links and the guided route language-neutral. Put labels, text, audio, quiz and review status in a separate pack for each language.
5. **Hand-write a sample.** Encode the reflex arc by hand, to serve as the reference answer for the AI.

**Finished when:** the format is frozen and the sample lesson passes a format check.

### Phase 2: AI extraction and checks

1. **Prepare images.** Crop each figure and keep it clear enough to read every label and arrow.
2. **Write the extraction prompt.** Ask the vision-language model for parts, links, directions and positions in the fixed format.
3. **Run automatic checks.** Use Pydantic to reject missing fields, links to unknown parts and duplicates, and to flag isolated parts. Also flag unclear arrows and uncertain links for the teacher.
4. **Measure accuracy.** Compare the output with the hand-written content and record missed, invented and reversed links. Report precision, recall and F1-score for links.
5. **Build the review page.** Show the diagram beside the extracted links, with edit, delete, add and approve controls.

**Finished when:** both diagrams can be extracted, checked and corrected.

### Phase 3: Verification and Tamil and English content

1. **Approve the structure.** The teacher checks every part and link before any explanation is written.
2. **Write explanations.** Draft an overview, a short text for each part and a sentence for each link, using approved links only. Do this in Tamil and English.
3. **Write the quizzes.** Prepare direct, two-step, reverse and ordering questions, each with feedback and the link to revisit.
4. **Set the guided route.** Choose the order a first-time learner should follow in each diagram.
5. **Approve the wording.** Qualified reviewers check Tamil and English terms against the textbooks, then mark each lesson approved. Any later content change cancels approval until qualified reviewers approve it again.

**Finished when:** both lesson files are approved. If the teacher is delayed, hand over clearly marked drafts for development only. **Hand over to Divendraa:** lesson files, diagram images, format notes and approval record.

## Divendraa: student app

### Phase 4: App foundation and navigation

1. **Set up the project.** Create a React, TypeScript and Vite app with secure (HTTPS) hosting.
2. **Load lessons.** Read the JSON files and show a clear error for invalid files. Only the development version may open marked drafts; students get approved lessons only.
3. **Build the screens.** Make a lesson list, an overview screen and a screen for each part.
4. **Follow links.** Show one clearly named button per incoming and outgoing connection.
5. **Return safely.** Add Back and Overview buttons to every part.

**Finished when:** every part and link in both lessons can be reached on an Android phone with TalkBack on. Keep testing with TalkBack from this phase onwards.

### Phase 5: Learning features

1. **Guided route.** Add Previous and Next steps along the approved route. When a cycle returns to its start, announce that it is complete.
2. **Where am I?** State the current part, the previous one and the connections from here.
3. **English terms.** Let the student choose Tamil or English before a lesson. In Tamil, add a button that reads the English term.
4. **Quiz.** Ask the questions one at a time and give spoken, readable feedback.
5. **Revision.** After a wrong answer, open the missed connection, then return to the question.

**Finished when:** a learner can explore, take the quiz and revise without help.

### Phase 6: Audio, TalkBack and offline

1. **Record audio.** Fluent speakers record the approved Tamil and English text, one short clip per item.
2. **Add controls.** Provide play, pause and replay, with no automatic playback and only one clip at a time.
3. **Tune TalkBack.** Fix focus order, button names, language tags and announcements after each move.
4. **Help low vision.** Add high contrast, large targets, resizable text and highlighting of the current part.
5. **Work offline.** Cache the app, lessons and audio with a service worker, and say it is ready offline only after checking that every lesson file is saved.
6. **Optional TalkBack-aware haptics (P2 — experimental).** Using the existing browser Vibration API where supported (with no additional native dependencies and no change to the existing PWA architecture), document and support these proposed controls:
   - Enable/disable toggle (off by default; never modify TalkBack's native vibration settings or rely on automatic TalkBack detection).
   - **"Preview vibration"** control available before enabling.
   - Distinct short double-pulse component-selection vibration triggered **only** on explicit diagram component activation (never on focus changes, swipe navigation, scrolling, or passive touch exploration).
   - Device compatibility fallback when the Vibration API is unavailable (all educational content stays accessible without vibration).
   - Vibration cooldown to prevent repeated or excessive vibrations during rapid interactions.

**Finished when:** both lessons work with TalkBack in airplane mode, and any experimental haptic controls remain opt-in and non-blocking. **Hand over to Vishanth:** app link, setup steps and known problems.

## Vishanth: testing and submission

### Phase 7: Quality check

1. **Test every path.** Open each part, link, quiz answer and audio clip with TalkBack on.
2. **Test offline.** Install the app, switch on airplane mode, restart it and repeat the main tasks.
3. **Check the content.** Match screen text and audio against the approved lessons.
4. **Fix and record.** Freeze features from this phase. Log each problem and fix it; if it needs Yashika or Divendraa, pause the phase until they do.
5. **Prepare the test.** Write the text baseline, test questions that differ from the quiz, and the consent note.
6. **Test haptic edge cases (P2 — experimental).** Verify these conditions before learner sessions:
   - TalkBack enabled, application vibration disabled.
   - TalkBack enabled, application vibration enabled.
   - TalkBack disabled, application vibration enabled.
   - Unsupported vibration devices (confirm clean fallback with no errors).
   - Rapid component selection (confirm vibration cooldown prevents repeated pulses).
   - Independent navigation with haptic feedback disabled, and confirmation that TalkBack's native vibration settings are untouched.

**Finished when:** no problem that blocks a learner remains.

### Phase 8: Learner testing

1. **Arrange sessions.** Confirm testers, a teacher or guardian, and permission.
2. **Run the comparison.** Each student uses one diagram as text and the other in the app, with diagrams and order swapped between students.
3. **Record measures.** Note correct answers, help requests, completion, time, confidence and points of confusion.
4. **Evaluate optional haptic feedback (P2).** Test:
   - TalkBack enabled with application vibration disabled vs. enabled.
   - TalkBack disabled with application vibration enabled.
   - Unsupported vibration devices and rapid component selection (where applicable).
   - Ability to distinguish application-generated vibration from TalkBack system-generated feedback (record whether participants identify each correctly).
   - User-reported confusion, discomfort, and sensory overload.
   - Independent navigation with haptic feedback disabled.
5. **Collect comments.** Ask what was hard, what helped and what they would change.
6. **Improve.** Fix the most serious problems and retest them.

**Finished when:** results are written down exactly as collected. Sighted-only testing is labelled preliminary.

### Release acceptance criteria (haptic feedback)

- Application-level haptic feedback remains **experimental (P2)** until usability testing establishes that it is both beneficial and distinguishable from TalkBack feedback.
- If testing reveals confusion, discomfort, sensory overload, or insufficient evidence of benefit, exclude haptic feedback from the student-facing release without affecting any remaining functionality.

### Phase 9: Final version and submission

1. **Lock the release.** Accept only critical fixes after this point.
2. **Write the README.** Explain the problem, design, setup, AI use, verification and limits.
3. **Record the demo.** Show lesson creation, teacher approval, then a student using the app offline with TalkBack.
4. **Make the slides.** Cover the barrier, solution, demo, results and next steps.
5. **Submit.** Check the official rules, test every link and keep a backup copy.

**Finished when:** the submission is received and confirmed.

## Known limitations

- **Browser Vibration API support:** Vibration support varies across Android browsers and devices, and unsupported devices cannot emit application-level haptics.
- **No reliable automatic TalkBack detection:** Web apps cannot reliably detect TalkBack state automatically, so haptic behaviour cannot adapt based on auto-detection.
- **Pattern distinguishability is unproven:** A short double-pulse vibration pattern cannot be assumed universally distinguishable from TalkBack's native vibration patterns until tested with real TalkBack users.
- **Sensory overload and confusion risk:** Extra vibrations during screen-reader use may confuse or discomfort learners until validated in Phase 8 testing.
- **Haptics are non-essential:** Audio and semantic HTML navigation must remain sufficient on their own.

## Risk mitigation

| Risk | Mitigation |
| --- | --- |
| Application vibration confused with TalkBack feedback | Keep haptics P2 experimental and disabled by default; offer a **"Preview vibration"** button before enabling; test distinguishability explicitly in Phase 8 |
| Sensory overload or discomfort | Never trigger haptics on focus changes, swipes, scrolling, or passive touch exploration; trigger only on explicit component activation; collect discomfort/overload reports in Phase 8 |
| Repeated pulses during rapid taps | Enforce a vibration cooldown to prevent excessive feedback |
| Fragile detection or interference with TalkBack | Never rely on automatic TalkBack detection and never override or modify TalkBack's native vibration settings |
| Unsupported vibration hardware/browsers | Provide a graceful compatibility fallback; keep all educational content accessible via audio and semantic navigation |
| Shipping an unproven experimental feature | Keep haptics gated behind usability evidence; exclude from the student-facing release if confusion or insufficient benefit is found, with zero impact on core functionality |
