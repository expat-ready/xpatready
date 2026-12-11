Title: runtime: R1.80 PL-17 — client questionnaire in parts of at most 5 boxes, one part per relative

**PL-17 (runtime + screens, engine; R1.80 compressed plan; CR-360, UX-12; size M).** The client's questionnaire is regrouped. The questions themselves do not change. Live AI is off. Cost: US$0. No migration, and no shared contract changed (`ViewSection` keeps its shape; only the client's `section` keys and titles differ).

## Explainer
What changed: the client used to get one part per form section for each person. That gave long parts: the principal's "Personal details" had 31 answer boxes on one phone screen. It also gave four parts for each parent the forms ask about. Now the client's view (and only the client's) is cut into parts of at most 5 questions, in the same order. A long section becomes "Personal details (1 of 6)" to "(6 of 6)", and short neighbouring sections of the same person share one part ("Signature · US PR card"). Each relative is one part named for them ("Priya Raman's mother"). A repeating list (previous jobs, countries, brothers and sisters) stays one part, whole, under its own key.
Why: on the finished-story family, the client met parts of up to 36 boxes, and 9 of the client's own single-question parts had more than 5 (UX-12, round 2: "32 parts have more than 5 boxes").
What could break: the parts' keys change for split or shared parts (`personal_details~2`). A part a client passed on this device while it was empty and optional shows "Optional" again once. Staff views (Agent view, review, forms, readiness) read the agent-mode view, which is not regrouped.

## What and why (the plan)
* `engine/runtime/client-parts.ts` (new, pure): `clientParts(view)` regroups a client view's sections into parts:
  * one part per relative (`<person>/parent_1`);
  * a repeating group stays one part, kept whole under its group key, so Add another and "None apply" are unchanged;
  * every other question goes into parts of at most `PART_BOXES` (5). A long section is cut into near-equal pieces, and short neighbouring sections of one person share a part.
  The cap counts every question, hidden ones included. So a condition that shows or hides a question never moves it to another part and never adds or drops a part (QA-388). Each part's counts are worked out as a section's are: answered, confirmed, invalid, missing and problems. Checks are re-pointed to the part that holds their question.
* `engine/runtime/case.ts`: `caseView` returns `clientParts(view)` in "sqr" (client) mode. The no-answer order (`partOrder: false`) still reads the sections themselves. One import, three lines.
* `web/src/runtime/questionnaire.tsx`: a part whose questions are all hidden for now says "Nothing to answer here for now" instead of showing an empty form. This was never met on the finished story. `questionnaire.tsx` is not split (B165 does that).
* `tests/runtime/check_pl17_grouping.ts` (new): the engine test (below).
* Deviation from the row's touch list, named here: the row names `engine/runtime/questionnaires.ts`. That file is the configurator's Questionnaires tab (staff, P-119), so it was left alone. The client's parts come from `caseView`. The row's own text says so ("today the client's parts come from … case.ts Placement"). For the same reason, no portal API file changed: `api/src/runtime.ts` `clientView`, `linkView` and `person-link.ts` all read `caseView` "sqr", so the client page, an adult's own link and the progress lines get the same parts.

## Done when; stop after 3 tries
* "every client part has ≤ 5 answer boxes and each relative has one part (engine test, counted per part)": `tsx studio/tests/runtime/check_pl17_grouping.ts`, properties 1 and 2 plus the caseView cases. **Exception, see Question 1**: a relative's one part and a repeating list's one part are not cut (a parent has 7 questions; one entry of a list has 5 to 8).
* "the same facts are asked as before": property 3. The set of (person, fact, answer, rows) is equal before and after, on 300 generated views and through `caseView`.
* "answers already filled are unchanged after the regrouping (half-filled copy)": property 3 (half-filled counts) and the caseView half-filled case.
* "the progress total does not jump (QA-388)": property 4, plus a caseView walk answering part by part. The total is 14 at every step, and every part keeps its place. A Yes that shows a hidden question keeps the total.
* `check_case_engine.ts` exits 0: results below.
* Phone walk at 375 px and axe: results below.

Mutation: `PART_BOXES = 6` makes property 1's "6 questions → 3 + 3" fail. Without the relative join, property 2 and "caseView 2" fail. Without counting hidden questions in the cap, property 4b fails.

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, open PRs (records PRs too), main's code (`clientParts`, `PART_BOXES`, "parts of at most") and qa/BUGS.md (QA-388, QA-439) for PL-17 and the short family questionnaire: none. PL-16 (#6041) changed the words, not the grouping.
Docs read: none (no new library API).

## Checks and results
* `check_pl17_grouping.ts`: 20/20, exit 0.
* Finished-story family (isolated copy :4430, officer reading the client view), before → after:
  * parts 87 → 95;
  * the client's own single-question parts over 5 boxes: 9 → 0;
  * longest part 36 → 8 (a list entry);
  * relative parts 27 → 9 (one each);
  * the same 467 questions and the same 312 answers (compared fact by fact).
  The part count rises because the boxes stay: 427 visible boxes at ≤ 5 a part need at least 86 parts.

## On the demo
After merge, on :4400: Demo › Load the finished story, then open the family case's client questionnaire (Client questionnaire, or the client's link). Part 3 is "Personal details (1 of 6)" with 5 questions. Each parent is one part, "Priya Raman's mother".

## Questions for the tech lead
1. The Done-when asks for "≤ 5 boxes in every part" and also "one part per relative". On the finished story a parent has 7 questions (name, birth date, birth country, marital status, address, occupation, comes to Canada), so the two cannot both hold. The same goes for a repeating list entry (jobs 7, brothers and sisters 8). Recommendation: keep one part per relative and keep list entries whole (an entry split over two screens breaks Add another and None apply). The 5-box cap then applies to every other part, as built. If the cap must hold everywhere, a follow-up row could split a relative into "About them" and "Where they are now" (2 parts each).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJnj9QYLz1Vg3LJCewf
