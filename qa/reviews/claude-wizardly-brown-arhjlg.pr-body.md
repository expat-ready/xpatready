## Explainer
What changed: when a person on an application has no questions today only because a condition hides them until an answer decides, the "No questions yet" line now says so: "No questions yet for Spouse or partner · 3 more may be asked once an answer decides". A person with no question at all still reads "No questions yet for …" alone.
Why: QA-274, answered by the founder in P-1025 ("count conditional questions separately"). Before this, a person whose only questions were conditional read the same words as a person with none, so an author could not tell a gap from a wait.
What could break: the line's words when a role has hidden questions (the startable check on the Programs row, the setup checklist and the workspace header read this one line); its code (`role_without_questions`), its step and whether a row is startable are unchanged.

## What and why
QA274-CONDITIONAL-COUNT (Item R1.80; P-1025, QA-274), exactly as the row writes it.
* `engine/programs.ts` `rolesWithoutQuestions` now also returns how many conditional placements (questions a condition hides) the roles without a question would be asked, each placement once however many people it asks, as the row says ("N conditional placements"; review round 1, Important 1). `missingItems` adds ` · N more may be asked once an answer decides` to the `role_without_questions` line when N > 0, in the founder's words. With several roles the line names them all and N counts each placement once (one line per cause, founder finding F2).
* `web/src/pages/workspace/questionnaires.tsx:418` is **not changed**: that "No questions yet" heading shows only when the combination has no form and no section (`api/src/workspace.ts` returns `questionnaire: null` then), so nothing is placed and N is always 0 there. A role that has only conditional questions has a questionnaire: its chip already counts them (`questionsFor`, hidden ones included). The words a person reads for this case come from the engine line above, which every screen shows. Row text says Touch `questionnaires.tsx`; I touched less, with this reason.

## Plan
1. Count the hidden questions in the engine line (done). 2. `tests/check_qa274_conditional_count.ts`, pass and fail (done, 4/4). 3. The mutation (below). 4. Reviewer on the exact head; no breaker (no money, schema or permissions).

## Done when; stop after 3 tries
A test: a role whose every placement has a SHOW condition reads the N-more words with the right N; a role with none reads "No questions yet" alone. A mutation (conditionals not counted) FAILS it. Green `ci` and `pr-suites`; `Reviewer: Approve <head>`.
* `tests/check_qa274_conditional_count.ts`: the real work-permit release (fixture) with a SHOW condition on every placement reads "No questions yet for Principal applicant, Spouse or partner · 131 more may be asked once an answer decides. Next step: …" (131 placements, asked of the Principal and the Spouse alike), N taken from the snapshot's placements that the same release with no condition asks of them, each once, not from the code under test. Fail side: the release whose forms read only the Principal reads "No questions yet for Spouse or partner." alone; nothing placed reads the line with no N-more words; the release itself has no such line.

Mutation: engine/programs.ts rolesWithoutQuestions conditional forced to 0 (conditionals not counted) -> "QA-274 pass: every placement with a SHOW condition reads the N-more words with N = 131" FAILS (exit 1)
Mutation: engine/programs.ts rolesWithoutQuestions counts each person's copy of a placement (`about|fact`) -> the same check FAILS (exit 1)

## Checks and results
* `npx tsx tests/check_qa274_conditional_count.ts`: 4 passed, 0 failed (exit 0); with either mutation 3 passed, 1 failed (exit 1).
* `npx tsx tests/check_setup_checklist.ts`: 71/71 (exit 0).
* Review round 1 (b8d0991): Changes, 1 Important (N counted role × fact, not placements): fixed in this push; Nit 2 (whose questions wait, with several roles) and Nit 3 (a condition no answer can decide is counted too) left: the founder's words and F2's one line, and rare.
* `npx tsx tests/check_screen01_rules.ts`: 72 passed, 0 failed (exit 0) (F2, B78 exact words unchanged).
* `node P/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 at base, 413 now.
* `run-suites.sh --changed origin/main..HEAD`: see the comment with its exit code.

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, open PRs (records PRs too), main's engine, web and tests, qa/BUGS.md; none (only #6986, the records PR that adds this row).
Docs read: none (no new library API)
Card unchanged: engine/ has no module card; no entry point, table or invariant changes.

On the demo: http://localhost:4400 Programs, a combination whose every question carries a SHOW condition: its Not ready line reads "No questions yet for … · N more may be asked once an answer decides".
Cost: US$0 (live AI off). Context share: about 25%.

## Questions
None.
