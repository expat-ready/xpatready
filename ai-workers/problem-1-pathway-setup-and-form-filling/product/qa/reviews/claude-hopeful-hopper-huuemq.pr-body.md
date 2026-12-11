Title: runtime: R1.80 PL-17 — client questionnaire in parts of at most 5 boxes, one part per relative

**PL-17 (runtime + screens, engine; R1.80 compressed plan; CR-360, UX-12; size M).** The client's questionnaire is regrouped. The questions themselves do not change. Live AI is off. Cost: US$0. No migration, and no shared contract changed (`ViewSection` keeps its shape; only the client's `section` keys and titles differ).

## Explainer
What changed: the client used to get one part per form section for each person. That gave long parts: the principal's "Personal details" had 31 answer boxes on one phone screen. It also gave four parts for each parent the forms ask about. Now the client's view (and only the client's) is cut into parts of at most 5 questions, in the same order. A long section becomes "Personal details (1 of 6)" to "(6 of 6)", and short neighbouring sections of the same person share one part ("Signature · US PR card"). Each relative is one part named for them ("Client A's mother"). A repeating list (previous jobs, countries, brothers and sisters) stays one part, whole, under its own key.
Why: on the finished-story family, the client met parts of up to 36 boxes, and 9 of the client's own single-question parts had more than 5 (UX-12, round 2: "32 parts have more than 5 boxes").
What could break: the parts' keys change for split or shared parts (`personal_details~2`). A part a client passed on this device while it was empty and optional shows "Optional" again once. Staff views (Agent view, review, forms, readiness) read the agent-mode view, which is not regrouped.

## What and why (the plan)
* `engine/runtime/client-parts.ts` (new, pure): `clientParts(view)` regroups a client view's sections into parts:
  * one part per relative (`<person>/parent_1`);
  * a repeating group stays one part, kept whole under its group key, so Add another and "None apply" are unchanged;
  * every other question goes into parts of at most `PART_BOXES` (5). A long section is cut into near-equal pieces, and short neighbouring sections of one person share a part.
  The parts are cut once on the questionnaire with no answers given (cached per release, family and day, like the part order) and kept while the client answers (QA-388; review I1): an answer never moves a question to another part. A question only an answer adds (a form that starts to apply and was not in the no-answer questionnaire) gets a new part of its own section. The cap counts every question, hidden ones included. Each part's counts are worked out as a section's are: answered, confirmed, invalid, missing and problems. Checks are re-pointed to the part that holds their question.
* `engine/runtime/case.ts`: in "sqr" (client) mode, `caseView` returns `clientParts(view, base)`, where `base` is the no-answer questionnaire's parts (`noAnswerParts`, cached like `noAnswerOrder`). The no-answer order (`partOrder: false`) still reads the sections themselves.
* `web/src/runtime/questionnaire.tsx`: a part whose questions are all hidden for now says "Nothing to answer here for now" instead of showing an empty form. This was never met on the finished story. `questionnaire.tsx` is not split (B165 does that).
* `tests/runtime/check_pl17_grouping.ts` (new): the engine test (below).
* Deviation from the row's touch list, named here: the row names `engine/runtime/questionnaires.ts`. That file is the configurator's Questionnaires tab (staff, P-119), so it was left alone. The client's parts come from `caseView`. The row's own text says so ("today the client's parts come from … case.ts Placement"). For the same reason, no portal API file changed: `api/src/runtime.ts` `clientView`, `linkView` and `person-link.ts` all read `caseView` "sqr", so the client page, an adult's own link and the progress lines get the same parts.

## Done when; stop after 3 tries
* "each relative has exactly one part, a repeating list's entry stays whole in one part, and every other client part has ≤ 5 answer boxes (engine test, counted per part)": `tsx studio/tests/runtime/check_pl17_grouping.ts`, properties 1 and 2 plus the caseView cases. Agreed by the tech lead (Lead 98, 11 Dec, Question 1): splitting a relative or a list entry breaks Add another and None apply; the longest such part, 8 boxes, is accepted, and no follow-up row.
* "the same facts are asked as before": property 3. The set of (person, fact, answer, rows) is equal before and after, on 300 generated views and through `caseView`.
* "answers already filled are unchanged after the regrouping (half-filled copy)": property 3 (half-filled counts) and the caseView half-filled case.
* "the progress total does not jump (QA-388)": property 4, plus a caseView walk answering part by part. The total is 14 at every step, and every part keeps its place. A Yes that shows a hidden question keeps the total. Review I1: a section an answer adds never moves a question (property, 300 views). A form that starts to apply (No → Yes) moves nothing and keeps every earlier part's key, and No again gives the first parts exactly ("caseView 4"). On the finished story, Client A's marital status Married → Common-law adds one part ("Other documentary evidence (1 of 2)") and moves no question; Married again gives the same parts.
* `check_case_engine.ts` exits 0: results below.
* Phone walk at 375 px and axe: results below.

Mutation: `PART_BOXES = 6` makes property 1's "6 questions → 3 + 3" fail. Without the relative join, property 2 and "caseView 2" fail. Without counting hidden questions in the cap, property 4b fails. Cutting on the answered view (`clientParts(view)` without the base) makes "caseView 4 (review I1)" fail: Names' questions move (run, 25/26).

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, open PRs (records PRs too), main's code (`clientParts`, `PART_BOXES`, "parts of at most") and qa/BUGS.md (QA-388, QA-439) for PL-17 and the short family questionnaire: none. PL-16 (#6041) changed the words, not the grouping.
Docs read: none (no new library API).

## Checks and results
* `check_pl17_grouping.ts`: 26/26, exit 0. `check_case_engine.ts`: 86/86, exit 0. `check_b128_relatives.ts`: 20/20.
* `check_pl17_grouping_browser.ts 4430` (isolated copy, finished story, as the client): 22/22. Every part opened at 375 px, plus parts 1 and the first relative at 1024 and 1440 px. "Part n of N" keeps N on every part, there is no sideways scroll, axe-core (WCAG 2.2 AA) finds nothing serious or critical, and there are no page errors.
* Finished-story family (isolated copy :4430, officer reading the client view), before → after (first numbers at 0c0db6b725; parts 107 since the I1 fix):
  * parts 87 → 107 (95 before the I1 fix). Accepted by the tech lead (Lead 98, 11 Dec, Question 2): the 95 → 107 rise is the price of steady parts. They are cut once on the no-answer questionnaire, so an answer never moves a question or changes the total (QA-388 comes first). Some parts show only 2-3 boxes once answers drop a form's questions; qa's journey score judges those;
  * the client's own single-question parts over 5 boxes: 9 → 0;
  * longest part 36 → 8 (a list entry);
  * relative parts 27 → 9 (one each);
  * the same 467 questions and the same 312 answers (compared fact by fact).
  The part count rises because the boxes stay: 427 visible boxes at ≤ 5 a part need at least 86 parts. Since the I1 fix, parts are cut on the no-answer questionnaire, which also asks the forms that may apply. So some parts show 2-3 boxes once answers drop a form's questions (Question 2).

## On the demo
After merge, on :4400: Demo › Load the finished story, then open the family case's client questionnaire (Client questionnaire, or the client's link). Part 3 is "Personal details (1 of 6)" with 5 questions. Each parent is one part, "Client A's mother".

## Questions for the tech lead
1. Answered (Lead 98, 11 Dec): the recommendation stands, and the Done-when above says so. The Done-when asks for "≤ 5 boxes in every part" and also "one part per relative". On the finished story a parent has 7 questions (name, birth date, birth country, marital status, address, occupation, comes to Canada), so the two cannot both hold. The same goes for a repeating list entry (jobs 7, brothers and sisters 8). Recommendation: keep one part per relative and keep list entries whole (an entry split over two screens breaks Add another and None apply). The 5-box cap then applies to every other part, as built. If the cap must hold everywhere, a follow-up row could split a relative into "About them" and "Where they are now" (2 parts each).
2. Answered (Lead 98, 11 Dec): accept 107 steady parts; qa's journey score judges the short parts (see Checks and results). The question was reposted as a PR comment because the opened body stops after question 1. The parts are steady (review I1), at a cost: 107 parts instead of 95. Some show only 2-3 boxes, because the cut is made with every form that may apply. Recommendation: keep steady parts (QA-388 is the client's complaint), and let qa's journey score judge the short parts. A later row could re-pack the parts once the screening answers (date of birth, marital status) are in.

## Review
Round 1 (screen-reviewer, 0c0db6b725): **Changes**, 1 Important, 1 Nit, 1 Pre-existing; journey score 8.5/10. Files: `product/screens/PL-17/review.md`, `journey-test-reviewer-2026-12-11.md`.
* I1: an answer (Married → Common-law) dropped two parts and moved their questions into others, and the total went 95 → 96. Fixed in 26affd138a and 4cfa00dcc3: parts are cut on the no-answer questionnaire and a person's run skips relatives, with a test that fails on the old cut.
* N1: a list part sharing its section's title is now named "<section>: list".
* P1: `GET /api/demo/status` returns 403 for the client and officer (the demo frame; not this diff).
Round 2 (diff only, 0c0db6b725..37f711e286): **Approve 37f711e286**; 0 Important; journey score 9.5/10. I1 was checked live (married → common_law → married, married → single, the spouse's Yes/No gates): 0 questions moved and 0 keys gone. The mutation without the no-answer cut fails "caseView 4". N1 is closed. N2 (Minor, listed and not fixed before the account switch): no test proves that a relative between two short sections of one person does not split that person's run (`client-parts.ts:86-87`); the next step is a property with that layout. Commits after 37f711e286 are records only (review and comments files), so the next push needs a new Approve naming the head.
Suites on 88375d0622 (38 suites that read the client's view; `run-suites.sh --only`): 33 PASS and 5 FAIL.
* QA-439 API: the parts were out of the case view's order, and the date of birth sat after the parts it decides.
* QA-445 and QA-441 browser: they looked a part up by its section id.
* pl16 and c44 browser: a part's place.
Fixed in de2c2efce4: each part sits where its first question was; a screening answer goes into its section's first piece; the two suites find a part by its questions.
Fresh reviewer, whole head (067b82831f..de2c2efce4): **Approve de2c2efce4**, 0 Important. QA-439 API 32/32 on that head.
* N3 (Minor): the engine test pins neither the order nor the screening rule; only the QA-439 suite does.
* N4 (Minor): QA-445's setup answers every piece of a split section; the fix is to match the exact key.
* N2 stays open. P2 (pre-existing, QA-439 point 3): "Date you married" comes before "Current marital status" inside one part.
N2, N3 and N4 are test-only and listed, not fixed, before the account switch. Commits after de2c2efce4 are records only.
Suites re-run on de2c2efce4 and 2b40701ef5:
* QA-439 API 32/32, QA-439 deciders 13/13, QA-445 browser 24/24, QA-441 browser 13/13, QA-417 browser 56/56, c48 25/25, preview sets 29/29.
* pl16 60/60 and c44 browser 33/33 once their walk reaches each question on its own part (2b40701ef5). Those two suites read several questions of one section on one page, and Personal details is now several parts.
* With the 33 suites that passed on 88375d0622, all 38 chosen suites pass.
Fresh reviewer (test edits, de2c2efce4..2b40701ef5): **Approve 2b40701ef5**, 0 Important. No assertion was dropped and the same values are checked.
* N5 (Minor): one c44 screenshot is still named "empty".
* N6 (Minor): pl16's axe check runs only on the country-of-birth part.
Open Minors, all test-only: N2, N3, N4, N5 and N6. Commits after 2b40701ef5 are records only.
Fast CI on 9b5bfe7d15 (tech lead, 11 Dec): red on two guards in this PR's files, fixed in e8316d14b5 and the next commit.
* UTC DAY (LR-138): the parts cache key (`noAnswerKey`, case.ts) cuts `today` to its UTC day. That line is main's noAnswerOrder key, moved so the parts share it. The UTC day is kept on purpose and the line says why (`utc-day:`): the key must be the day the cached view was worked out on, and the engine reads `today` by its UTC fields (ageOn, checkType). A firm-zone day would serve a view of another day between the two midnights. The firm's day for the whole engine is a separate change: every caller passes `new Date()`, and the engine has no zone.
* Flaky guard (LR-151): the browser test no longer sleeps 3 s between status reads. It waits on the story's state through Playwright's `waitForFunction` polling. That function does not await a promise, so each poll starts one read and answers from the last one that came back.
* Re-run: utc-day-check and flaky-guard exit 0; check_pl17_grouping 26/26, check_case_engine 86/86, check_b128_relatives 20/20; browser 22/22 on a fresh isolated copy (:4431), which loaded the finished story through the new wait (3 min 10 s).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJnj9QYLz1Vg3LJCewf
