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

Use real HTML buttons, a logical focus order, correct Tamil and English language tags, large touch targets, high contrast and resizable text.

## Technology

| Part | Choice |
| --- | --- |
| Lesson pipeline | Python, a vision-language model API, Pydantic checks |
| Lesson data | JSON: parts, directed links, one language pack per language, review status |
| Student app | React, TypeScript and Vite as an installable web app |
| Offline | Service worker caching pages, data and audio |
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

**Finished when:** both lessons work with TalkBack in airplane mode. **Hand over to Vishanth:** app link, setup steps and known problems.

## Vishanth: testing and submission

### Phase 7: Quality check

1. **Test every path.** Open each part, link, quiz answer and audio clip with TalkBack on.
2. **Test offline.** Install the app, switch on airplane mode, restart it and repeat the main tasks.
3. **Check the content.** Match screen text and audio against the approved lessons.
4. **Fix and record.** Freeze features from this phase. Log each problem and fix it; if it needs Yashika or Divendraa, pause the phase until they do.
5. **Prepare the test.** Write the text baseline, test questions that differ from the quiz, and the consent note.

**Finished when:** no problem that blocks a learner remains.

### Phase 8: Learner testing

1. **Arrange sessions.** Confirm testers, a teacher or guardian, and permission.
2. **Run the comparison.** Each student uses one diagram as text and the other in the app, with diagrams and order swapped between students.
3. **Record measures.** Note correct answers, help requests, completion, time, confidence and points of confusion.
4. **Collect comments.** Ask what was hard, what helped and what they would change.
5. **Improve.** Fix the most serious problems and retest them.

**Finished when:** results are written down exactly as collected. Sighted-only testing is labelled preliminary.

### Phase 9: Final version and submission

1. **Lock the release.** Accept only critical fixes after this point.
2. **Write the README.** Explain the problem, design, setup, AI use, verification and limits.
3. **Record the demo.** Show lesson creation, teacher approval, then a student using the app offline with TalkBack.
4. **Make the slides.** Cover the barrier, solution, demo, results and next steps.
5. **Submit.** Check the official rules, test every link and keep a backup copy.

**Finished when:** the submission is received and confirmed.
