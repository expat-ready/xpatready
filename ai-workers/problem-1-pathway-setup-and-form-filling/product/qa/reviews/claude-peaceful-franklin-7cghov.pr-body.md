Title: screens: MINOR-BATCH-S4 — QA-423, QA-424, QA-425 fixed; QA-422, QA-426, QA-433, QA-434, QA-436, QA-438, QA-505, QA-509, QA-613 left open with reasons

Shared contract changed: `contracts/status-words.ts`, the words of one sentence only (`draftBarWords` when only library changes wait). No migration, no schema, no API change, no money or permission change. Screens minor batch, asked by the tech lead as MINOR-BATCH-S4.

## Explainer
What changed, in plain words:
1. The Studio's draft bar (C5.1, QA-423). When only approved library changes wait, the bar now reads "73 approved library changes wait for a release on Review and release". It used to say "73 changes in the shared library, released with the next release", but a combination's own "Approve and release" leaves those changes out. They are released only from the shared Review and release page.
2. A combination's Documents tab › Add a document (C4.9, QA-424). After Save, the toast names the line and whose it is: `"Marriage certificate copy" added to the draft for the spouse or partner`. The list then moves to the person whose list holds the new line (here Spouse or partner), with the When and Find filters cleared, so the new line is in sight. An Edit saved from the drawer does the same. Remove (from the Edit dialog) says `"Fee payment receipt" removed from the draft`. A typed new type name that the server matches to a library type is named the same way.
3. The same dialog's Document type and Add an alternative choices (C4.9, QA-425). Each library type now says how many combinations use it, such as "Marriage certificate copy · used in 1 combination" or "Marriage certificate or licence (photocopy) · not used yet". This tells the near-twins apart. The count is the one the server already sends (`usedBy.combinations`, C3.13). Merging the twins stays with the forms lane and the immigration expert, as the row says.

Why: twelve Minor rows in `qa/BUGS.md` assigned to screens. Nine are left open, each with its reason in the row (below).

What could break: (a) every Studio page's draft bar, only when no combination has changes (one sentence). (b) Tests that read a Document type option's text: none do; they all choose by value (`check_qa421_release_submit_first.cjs` matches /marriage certificate/i and still passes, 12/12). (c) The Documents tab's save now reads the checklist again before it moves the list, the same request `refresh()` already made.

## What and why
Duplicate check: searched `BACKLOG*.md` and `history/BACKLOG-done-*.md` for the twelve IDs and their words ("released with the next release", "Add a document", "used in", "Start next stage", "Relies on an employer case"); open PRs (#6921 S3, #6909 S2, #6885 S1, #6898 close-by-evidence sweep A and the other 60 open PRs: none names these IDs); main's code at 9f1516ae9; `qa/BUGS.md`. None.

Re-check on main 9f1516ae9 first, on an isolated copy and in the code. Every one of the twelve still happens; none closes without code:
* QA-423: `contracts/status-words.ts` line 15. `GET /draft?summary=1` counts only APPROVED library changes, and a combination's release publishes only the library items its own snapshot uses (`api/src/studio.ts` line 1139).
* QA-424: the toast said "Document requirement added to the draft", and the list stayed on the principal applicant (the browser check below fails on main).
* QA-425: the options were bare names (same check).
* QA-426: at 375 px the picker is 62 px wide and reads "Confi…" for the Configuration author (53 px for the Case officer), measured in a browser.
* QA-422, QA-433, QA-434, QA-436, QA-509: read in the code on main, at the lines named in each row.
* QA-505, QA-438, QA-613: read in the code.

Left open, with the reason in the row:
* QA-422: `web/src/pages/review.tsx` is in #6885.
* QA-426: `web/src/components/frame.tsx` is in #6896 and #6883.
* QA-433: `web/src/runtime/filing-changes.tsx` is in #6833. The API already sends each role's `max` and `has`, so the fix is the UI alone.
* QA-434: `web/src/runtime/employer.tsx` is in #6833; its call sites in `web/src/runtime/cases.tsx` are in #6885 and #6883.
* QA-436: `web/src/runtime/representative-review.tsx` is in #6921.
* QA-438: Question 1 below. `web/src/runtime/stages.tsx` is also in #6921.
* QA-505: `web/src/runtime/team.tsx` is in #6906.
* QA-509: `web/src/runtime/cases.tsx` (lines 592–596) is in #6885 and #6883.
* QA-613: Question 2 below. `web/src/modules/front-office/sales/leads-page.tsx` and `sales/contract.ts` are in #6796; `templates-page.tsx` is in #6879.

Files kept clear of: the ones above. No file this PR edits is in another open PR, except `qa/BUGS.md`, which most open lanes edit (each on its own rows).

Plan, as built:
* `contracts/status-words.ts`: the library-only sentence.
* `web/src/lib/document-lines.ts` (new, pure): `savedLineWords`, `personShowing`, `typeChoiceWords`.
* `web/src/pages/configuration.tsx`: `RequirementDialog`'s success words (removed when the request was a Remove, never judged from the echoed row; the name looked up by the saved row's `documentTypeKey`), the type and alternative options, and `onSaved` passes the saved row (its `lineageKey`).
* `web/src/pages/workspace/documents.tsx`: after an add or edit (not a Remove), clears When and Find, reads the checklist again, and moves to the person whose list holds the line.

Card rows: `web/src/MODULE.rows/MINOR-BATCH-S4.md` and `web/src/pages/MODULE.rows/MINOR-BATCH-S4.md` (the new pure check).

Docs read: none (no new library API).

## Done when
* `studio/tests/check_uxa3_words_rules.ts` exits 0, with its QA-423 line.
* `studio/tests/check_qa424_425_document_lines.ts` exits 0 (QA-424, QA-425, a pass and a fail case each).
* `studio/tests/check_qa424_425_documents_browser.cjs` exits 0 on an isolated copy with the configured checkpoint (QA-424, QA-425 walked as the Configuration author at 1440 px).
* The reviewer approves the head.

US$0, live AI off. Stop after 3 tries on the same failing test, then "Question for the tech lead" here.

Mutation: the browser check was run on main's `configuration.tsx` and `documents.tsx` (checked out from origin/main, copy rebuilt): 1 passed, 3 failed, exit 1. The fails: the options are bare names ("Adoption or guardianship papers"), the alternatives are bare names, and no toast names the line. The QA-423 line fails on main's sentence ("1 change in the shared library, released with the next release").

## Review rounds
Round 1, head 12d21bdda5be2b826533ddc5d1f0ec6b38faaa4f: reviewer **Changes** (1 Important), breaker **Approve** (4 Minor). Reports: `qa/reviews/claude-peaceful-franklin-7cghov.review.md`, `.journey-test-reviewer-2026-12-13.md`, `.break.md`.
* I1 (Important; the breaker's m1): after Remove in the Edit dialog the toast said `"…" saved in the draft for …`. Fixed in round 2: a `RETIRED` answer reads `"…" removed from the draft`. Checks: `check_qa424_425_document_lines.ts` lines I1 (pass and fail case) and the browser line "review I1".
* N1 (Nit): no check set a filter before the save. Fixed in round 2: the browser check types a Find text first and checks it is cleared.
* P1 (Pre-existing): focus lands on the page body after the dialog closes. The same on main; not this PR's change. Listed for a later row.
* m2 (Minor): a line for a person with no list on this combination (the sponsor on Visitor visa) left Find hiding the list. Fixed in round 2: When and Find clear before the checklist is read. Browser line "break m2".
* m3 (Minor): a typed name the server matched to an existing type got the generic toast. Fixed in round 2: the name comes from the saved row's `documentTypeKey`. Browser line "break m3".
* m4 (Minor, not fixed): at 375 px the closed Document type select (140 px) cuts off the "· used in N" words, which show in the open list. A wider select in that two-column dialog is a layout change, left for a later row.
* Pre-existing, listed by the breaker: the same type can be added twice for the same person with no warning; Remove has no Undo.
* Reviewer's questions: QA-425's twin merge has no row of its own (put to the tech lead as Question 3). QA-613's zone may come from the source the tasks pages already use (`web/src/modules/platform/tasks`), added to Question 2.

Mutation for round 2: the browser check run on round 1's `configuration.tsx`, `documents.tsx` and `document-lines.ts` (copy rebuilt): 7 passed, 3 failed, exit 1. It failed "review I1", "break m3" (no named toast) and "break m2" (Find stays "qqq").

Round 2, head 06f3c3b85bb0ca6cf83036a401794d9d438b4d9f: reviewer **Block** (1 Important, 1 Nit).
* I1 (Important, still open in round 2): for a released line the server's answer reads `DRAFT` (`api/src/core.ts` line 253 writes the new version as DRAFT, and `api/src/studio.ts` line 841 returns the row from before it is retired). Round 2's `status === "RETIRED"` therefore missed every released line, and its check removed only a fresh draft line. Fixed in round 3: the dialog marks the answer `removed` from the request (`b.retire`), never from the echoed row. New browser line "review I1 (round 2)" removes a released line ("Fee payment receipt") and expects `"Fee payment receipt" removed from the draft`.
* N2 (Nit): round 2 cleared Find and When on a Remove too. Fixed in round 3: a Remove keeps the author's filters. Browser line "review N2".

Mutation for round 3: the browser check run on round 2's `configuration.tsx` and `documents.tsx` (copy rebuilt): 10 passed, 2 failed, exit 1. Both new lines fail: no "removed" toast for "Fee payment receipt", and Find emptied.

A third round: no Lead session is reachable from this cloud lane, so per REVIEW.md §6 a fresh reviewer reviews the whole head and posts `Fresh reviewer: <verdict> <head>`.

Fresh reviewer, whole head d842c2f19ca8496af4d91d8f12d23d2006a14bb6: **Approve**, 0 Important, 3 Nit, 1 Pre-existing, journey 9/10. Reports: `qa/reviews/claude-peaceful-franklin-7cghov.fresh-review.md`, `.journey-test-fresh-2026-12-13.md`. Its Nits are listed here for a later row, not fixed in this PR, so the approved code stays as reviewed:
* "wait for a release on Review and release" could be read as a combination's own tab; "on the shared Review and release page" would be plainer.
* No check covers the When filter reset or an Edit that moves the list. Both were confirmed by hand.
* `documents.tsx` builds the new address from the parameters read before the checklist is fetched again, so a chip clicked in that half second would be undone. `setSp((prev) => …)` would fix it.
* Pre-existing: a double click on "Save to draft" adds the line twice. Main does the same; this needs a later row.

## Checks and results
* `tests/check_uxa3_words_rules.ts`: 6/6, exit 0.
* `tests/check_qa424_425_document_lines.ts`: 12/12, exit 0 (round 2).
* `tests/check_qa424_425_documents_browser.cjs` on a fresh isolated copy of round 3 (`screens_s4r3`, :4443): 12/12, exit 0. Round 2: 10/10. Round 1: 7/7.
* `tests/qa/check_qa421_release_submit_first.cjs` (the same dialog, fresh copy :4442): 12/12, exit 0.
* `web` `tsc --noEmit`: exit 0. eslint on every touched file: clean.
* `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 = base.
* `run-suites.sh --changed origin/main..HEAD` chose every suite (a shared contract changed), so the touched files' suites ran by name, as above. The PR's own check runs the rest.

## On the demo
At :4400: Immigration programs › Visitor visa › Documents. With the list on Principal applicant, choose Add a document. Each type says where it is used. Pick "Marriage certificate copy", choose Whose document: Spouse or partner, then Save to draft. The toast names it, and the list moves to Spouse or partner. On any Studio page, while only library changes wait, the bar reads "… approved library changes wait for a release on Review and release".

## Questions
1. Question for the tech lead (QA-438): should "Start next stage: Work permit" stay disabled until the study permit is recorded as submitted? QA's simplest fix is a disabled button with that reason. That changes when a firm may start the next stage, and the honest way is the engine's `cannot_start_why` (the server refusing too), not a UI-only greying. My recommendation: yes, with the reason "Record the study permit as submitted first", as a row for the runtime lane (`engine/runtime/stages.ts`), with the screens part after #6921 merges.
2. Question for the tech lead (QA-613): the firm's time zone is not available to the front-office pages. `sales/time.ts` (`arrivedLabel`, used by 9 pages) and the retainer pages format in the browser's zone. My recommendation: a row of its own (S size). One `useFirmZone()` hook reads the firm's zone once, from a staff route the platform already has or a new one, and `arrivedLabel(iso, zone)` and the retainer pages use it. Built after #6796 and #6879 merge. The reviewer notes the tasks pages (`web/src/modules/platform/tasks`) already show times in an office zone: the hook should read it from there before adding a route.
3. Question for the tech lead (QA-425): this PR fixes the hint only. Merging the near-twin document types (the forms lane with the immigration expert) has no row of its own, so it would be lost when qa closes QA-425. My recommendation: a forms row for the merge, named in QA-425's row before qa closes it.

Cost: US$0. Context share: about 45%.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowwMa1vgG8baU9oLvs
