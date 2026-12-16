Title: screens: bulk Minor fixes, group E (screen wording) — QA-800, QA-847, QA-353, QA-436, QA-378, QA-435, QA-1212, QA-368

No migration, no schema, no shared contract (`contracts/` unchanged), no money or permission change. Bulk Minor lane E (screen wording), the founder's ask of 16 Dec (bulk PRs so the open-bug count moves). Item: none (lead). Live AI off, US$0.

Touches: ai-workers/problem-1-pathway-setup-and-form-filling/product/BACKLOG.md ai-workers/problem-1-pathway-setup-and-form-filling/product/CURRENT-LEAD.md ai-workers/problem-1-pathway-setup-and-form-filling/product/DECISIONS.md ai-workers/problem-1-pathway-setup-and-form-filling/product/STATE.md ai-workers/problem-1-pathway-setup-and-form-filling/product/cycle-plan.json ai-workers/problem-1-pathway-setup-and-form-filling/product/design/fast-follow-2026-12-16.md ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/BUGS.md ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/reports/2026-12-16-capability-gj7-qa1072.md ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/reports/2026-12-16-capability-qa1363.md ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/reports/2026-12-16-capability-qa1363/run1-texts.txt ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/reports/2026-12-16-capability-qa1363/run2-texts.txt ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/api/src/case-documents.ts ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/api/src/case-notes/timeline.ts ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/api/src/review-rounds.ts ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/engine/runtime/case-checklist.ts ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/engine/runtime/review.ts ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/samples/own-yes-no.json ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tests/check_bulk_minor_e.ts ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tests/check_c614_providers.ts ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tests/check_c616_privacy_browser.cjs ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tests/check_c83_review_browser.cjs ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tests/check_cp1_upload_state_browser.ts ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tests/qa/README.md ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tests/qa/check_qa1363_conflict_words.cjs ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/pages/workspace/documents.tsx ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/pages/workspace/preview.tsx ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/runtime/MODULE.rows/BULK-MINOR-E.md ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/runtime/case-notes.tsx ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/runtime/link-page.tsx ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/runtime/minor-batch-e.ts ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/runtime/privacy.tsx ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/runtime/providers-words.ts ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/runtime/representative-review.tsx

`python3 -I tools/touch-overlap.py` on that list: exit 0. GraphQL is refused in cloud sessions, so the open PRs were read over REST into TOUCH_PRS (46 open PRs, 521 files, 16 Dec ~23:30 IST), and again before the first push (50 open PRs): lane F's #7450, opened meanwhile, changes `messages-panel.tsx` and names QA-1061, so QA-1061 was taken out of this PR before it was pushed.

## Explainer
What changed: eight places where the words on a screen misled or led nowhere now say the true thing or give the way on:
1. QA-800 (case and client Timeline): the lines a case opening writes read "Case opened", "Client record made", "Case officer assigned", not "Other change". Any other line whose audit action is a bare verb reads "<What>: <action>".
2. QA-847 (the client's link page): after an upload, "Uploaded ✓" is said once, on the file's own line; the status line beside the button clears.
3. QA-353 (Fill from documents): with a document on file that no reader takes a fact of this section from, the answer names it and says to type the answers; it no longer asks to upload a document already uploaded.
4. QA-436 (Representative's review): once every filing in the round is approved, the page says so and offers "Open Ready to file"; the round lists its filings in the case's filing order (the principal's first), not the order they were ticked.
5. QA-378 (Representative's review): a withdrawal for a different file is worded as a file change. The stamp line says "Stamped on <day> with an earlier validated copy: not the file filed now", the tooltip names the file, and the button reads "Re-approve 1 form with the file now filed". "An online form has none" is said only on an Online form.
6. QA-435 (Documents tab, preview): "(M3)" is gone from the screens. Its "(CIC on the form)" part is not in this PR: that meaning is in released snapshots (see "Full CI" below).
7. QA-1212 (Documents › a shared line): a principal whose age is not known yet is named "the principal applicant, once their birth date shows 18", the Lead's wording (#7119), not by name; the Who provides dialog keeps its rule.
8. QA-368 (Client A's line about an adult): once the adult accepted their link, Resend says first that it ends the link in use, and asks before sending.

Why: open Minor rows of `qa/BUGS.md` of one kind (wording that misleads or dead-ends) that no lane held.

What could break: a suite reading the old words. `check_cp1_upload_state_browser.ts` read "Upload complete" and "Not kept" on the status line (CP1-UPLOAD-STATE chose them); its three lines now read the empty status line (QA-847). The timeline's `type` for a bare-verb audit line now carries its entity ("case:opened"); the kind chips and filters read the action as before.

## Plan (step 1, the map, before any edit; origin/main 236fd5dd13)
Each start-list row was re-read on main by the code its re-check cites, and the extra rows were taken from `qa/BUGS.md` and `qa/reports/2026-12-16-close-shard-*.tsv`. Open PR bodies (46) and the `qa/reviews/*.pr-body.md` of origin `claude/` branches pushed since 5 Dec were searched for each ID.

| Row | Still happens on main 236fd5dd13? | Fix | Check (fails on main, passes here) |
|---|---|---|---|
| QA-800 | yes: `case-notes.tsx` LINE_WORDS has no word for the bare "opened"/"added"; the line has no entity | the timeline sends `<entity>:<action>` for a bare-verb audit line; the panel words it | `check_bulk_minor_e.ts` QA-800 (5) |
| QA-847 | yes: `link-page.tsx:260` status keeps "Upload complete" beside the file line | status line empty once the list holds the file | QA-847 (4); `check_cp1_upload_state_browser.ts` U1, U2, U3 |
| QA-353 | yes: `case-documents.ts:531` "upload it on the person's checklist line" | names the documents on file, "Type the answers." | QA-353 (4) |
| QA-436 | yes: no next step; rows ordered by filingRound, id | "Review done" notice + Open Ready to file; rows in the case's filing order | QA-436 (5) |
| QA-378 | yes: `tests/qa/check_qa378_file_withdrawal_words.ts` 1/2 | `stampFileWords`, `withdrawnTooltip`, `reapproveWords` | QA-378 (6); `check_qa378_file_withdrawal_words.ts` |
| QA-435 | yes (narrowed): "(M3)" (the "(CIC on the form)" part handed back, see Full CI) | dropped | QA-435 (3) |
| QA-1212 | yes: no "once their birth date shows 18" on main | `once_18` on the provider; the words by the Lead | QA-1212 (4); `check_c614_providers.ts` |
| QA-368 | yes: Resend sends at once, no words | the words before the press, and a confirm | QA-368 (4) |

Skipped (said here for the tech lead and qa):
* **Named by an open PR:** QA-1061 is in #7450 (lane F, which also changes `messages-panel.tsx`). QA-852, QA-853, QA-854 and QA-1064 are in open #7007 (WORDING-RUNTIME-FORMS, draft since 14 Dec). QA-802, QA-889 and QA-1116 are in #7007 too; QA-1163 and QA-1310 in #7449 (lane D); QA-382 and QA-1313 in #7425 (lane C).
* **Already fixed on main since the re-check (4cb1d34531 → 236fd5dd13):** QA-523, QA-832, QA-357, QA-386, QA-509 and QA-1064 (lanes A and B). qa can close them on retest.
* **A file an open PR changes:** QA-880 (`signing/door.ts`, #6838), QA-1348 (`plan-change-panel.tsx`, #6103), QA-411, QA-509 and QA-1330 (`runtime/cases.tsx`, #7410), QA-1346 (`conflict/confirm-page.tsx`, #7005), QA-1190 (`demo-golden-check.ts`, #7442), QA-298 (`engine/runtime/case.ts`, #7425, #7448), QA-319 (`api/src/runtime.ts`, #7410).
* **Not a wording fix alone:** QA-1306 (the portal has no firm contact to show: an API read), QA-1347 (part b needs the API to tell an unknown firm), QA-393 (part b, headings, is in `cases.tsx`), QA-428 and QA-333 (the age rule, B-M3), QA-360 (part 2 conflicts with BR-9's masking), QA-155 (not reproduced in the time, as lane A found).
* **The Lead's records:** QA-1083 and QA-1084 are words in `design/demo-script-2026-12.md`, owned by the Lead.
* Pool: 10 to 15 was the aim; 10 rows were free and still failing when mapped, and lane F took one of them (QA-1061) before this branch was pushed, so this PR fixed 9; review round 1 (I-2) took QA-1130 out too (below), so it fixes 8. No other free row of this kind was found (the list above).

Card unchanged: the rows file `web/src/runtime/MODULE.rows/BULK-MINOR-E.md` names the test; no entry point, invariant or table changes. The screens show only what the server sends.

Docs read: none (no new library API).

## Done when
* `studio/tests/check_bulk_minor_e.ts` exits 0 (37 lines at the round-1 head). Each row has a FIX line, a fail-side or "main" line, and a WIRED line that reads the screen's or route's source.
* The rows' own suites pass on a fresh isolated copy: `check_cp1_upload_state_browser.ts` (QA-847), `tests/qa/check_qa378_file_withdrawal_words.ts` (QA-378), `check_c614_providers.ts` (QA-1212), `check_csnt1_timeline.ts` and `check_csnt1d_panel_browser.cjs` (QA-800), and `run-suites.sh --only` for the touched areas exits 0.
* Stop after 3 tries on any one bug, then drop it and say why here.

Mutation: `check_bulk_minor_e.ts` with main ed8baa9514's ten screen and API files put back (this branch's rule files kept): 27/37 pass, exit 1; every row but QA-1212 (its rule is in the engine and `providers-words.ts`, kept) fails its WIRED or FIX line. Restored: 37/37, exit 0.

## Checks and results
* `tests/check_bulk_minor_e.ts`: 37/37, exit 0 (no server, US$0).
* `npm run typecheck`: no new type errors (15 known, 0 new). `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 at base, 413 now, exit 0.
* `run-suites.sh --only` on the touched areas (each on its own isolated copy), on this branch: b52_own_yes_no 67/67 · bulk_minor_e 37/37 · c614_providers 33/33 · c616_privacy 48/48 · c65_documents_api 74/74 · c75_form_review_engine 67/67 · cp1_upload_state_browser 16/16 · csd5_preview_browser 54/54 · csnt1_timeline 36/36 · csnt1t_person_timeline 33/33 · csw2_review 27/27 · demo_reset_timeline 9/9 · ir8_trust_browser 40/40 · c616_privacy_browser 50/50 · c83_review_browser 25/25 · csnt1d_panel_browser 56/56. First run: c614 30/33 and cp1 timed out (both asserted the old words this PR changes: fixed in their own commits, then 33/33 and 16/16), csd5 53/54 (the scan job's CLEAN came late under load; 54/54 on its re-run, no change; it touches no file of this PR). The re-run of those three: exit 0.
* `tests/qa/check_qa378_file_withdrawal_words.ts` (qa's QA-378 route check, on an isolated copy after `setup_visitor_visa.ts`): 2/2, exit 0. It printed "written to fail until the capability is built".
* Walk at 1440 px (P-352), by the suites' screens: `check_c83_review_browser.cjs` walk 11r (new): round 3 re-approved, "Review done · The filing is approved. Next: Ready to file, where the case officer records each submission." with Open Ready to file, which opens the case's Forms tab; 26/26, exit 0. `check_c616_privacy_browser.cjs` (new step, 390 px): after Sample Partner uses their link, Client A's Resend says the old link stops working and asks "Send Sample Partner a new link?"; Keep the link sends nothing; 52/52, exit 0, axe clean on the question. Screenshots stay on this copy for the reviewer.

Duplicate check: searched open PRs (46, records PRs included) and origin `claude/` branches' PR bodies for the row IDs, BACKLOG*.md and `qa/BUGS.md`; no open PR is bulk Minor lane E or of this kind (origin/main 236fd5dd13, 22:58 IST).

## Questions
* QA-847 reverses CP1-UPLOAD-STATE's "Upload complete" on the status line (qa's row asks for the status said once). Recommendation: keep this PR's way; `LINK_FILE_WORDS.uploaded` and `.notKept` stay in `contracts/person-link.ts` unused, for the contract's owner to drop.

## Review round 1 (0166aaa4d7: Changes; review in `screens/BULK-MINOR-E/review.md`)
* I-1 (QA-436, "Review done" beside a withdrawn approval or on an older round): fixed in 1deac8a5af. `roundDoneWords` counts a filing done only when it is approved on its latest round with nothing withdrawn; new fail-side line in `check_bulk_minor_e.ts` (withdrawn, older round → no words).
* I-2 (QA-1130, the logo link is named "Trust home" while it shows the wordmark and goes to `/`): the fix is in `components/frame.tsx`, which open #7355 changes, so QA-1130 is out of this PR (5cdaf31463, `public-trust-page.tsx` back to main's). Question for the tech lead: QA-1130 (and the reviewer's pre-existing note that every frame names its logo link "<page title> home") to whoever holds `frame.tsx` after #7355.
* Nit 3: Open Ready to file goes to `#readiness-h` (the Ready to file heading, as the case's other links); c83 walk 11r follows it: 26/26, exit 0. Nit 4: "Finding added by hand" and "Stage key details changed" for the two other bare-verb case lines (a FIX line). Nit 5: link-page's comment no longer says "Upload complete". All in 1deac8a5af.
* Breaker round 1 (0166aaa4d7: Changes; `screens/BULK-MINOR-E/break-report.md`): F1 (Major) is I-1 above, fixed in 1deac8a5af. F2 (Minor, a double click on "Send a new link" sent two links; the one-press Resend on main has the same race): the dialog's button holds the press by a ref until the send settles, in a5c41d02e4. F3 (Minor, QA-353 named another person's document, such as an absent parent's passport copy): only documents about this person are named, in a5c41d02e4. F4 (QA-1130 had no test line): QA-1130 is out (I-2).
* After round 1: `check_bulk_minor_e.ts` 39/39 (QA-1130's 2 lines out, 4 in), typecheck no new errors; `run-suites.sh --only` c65_documents_api 74/74, c616_privacy 48/48, c616_privacy_browser 52/52, exit 0; c83_review_browser 26/26 (walk 11r to `#readiness-h`).

## Full CI on c6fba572a8 (after the PR was readied)
* `parts (19)`: `check_bk16_family_forms_api.ts` failed twice. This PR's cause: QA-435's change to the research-contact meaning in `samples/own-yes-no.json` is in released snapshots, so every pinned case's release fingerprint moved (P-496 (1), A3). Fixed in 61df41d091: that file is main's again; `check_bulk_minor_e.ts` now checks the released meaning stays main's word for word. The "(CIC on the form)" part of QA-435 goes back to qa: rewording a released meaning is a release change, not a wording bulk. Question for the tech lead: who owns a release-text change like this?
* `parts (14)`: `check_c45_supplies_browser.cjs` failed twice. This PR's cause: it read the Preview note's "(M3)". Fixed in f74e2c2a52: it reads "comes with the document reader".
* `parts (21)`: `check_c41_section_order_browser.cjs` failed twice ("a move from a stale tab is refused in words"). It touches no file of this PR and passes 29/29 on this branch on a fresh isolated copy.
* `parts (17)`: `check_runtime_r1c.cjs` (axe colour contrast on client-group-remove-confirm): main's known red, not this PR's (the brief: "that one failure is not yours").
* Local, `run-suites.sh --only` on this branch after the fixes: bk16_family_forms_api 30/30, b52_own_yes_no 67/67, bulk_minor_e 38/38, c45_supplies_browser 29/29, c41_section_order_browser 29/29; exit 0.

## Fresh reviewer's whole-head review (88516be43b: Changes)
* I-1 (Important): QA-800's `<entity>:<action>` type left `check_csnt1d_panel_browser.cjs`'s DP12 guard (`[data-timeline-type='viewed']`) matching nothing, so it no longer caught access lines on the timeline. Fixed in 3f82d86a90: the guard also matches `$=':viewed'` and reads the words (no "Viewed …", no ": viewed"). csnt1d 56/56 and csnt1_timeline 36/36 on fresh copies; with `ACCESS` in `timeline.ts` switched off on an isolated copy, DP12 fails (exit 1), so the guard bites again.
* N-1 (R2-1): the comment in `case-documents.ts` and the check's title now say what the filter proves (a document read for another person is never named; a reader-less copy filed on this person's line reads as theirs, as R11's `readFor` gives the holder), in 2aef31c2bc. No behaviour change.

## Merge queue (batch #7468 on 337ef78345): left the queue
* `regression` (C6.14 on the configured checkpoint): `acceptance/C6.14.test.ts` C6.14-17 still read the old provider words ("Sample Client C, the principal applicant, provides it") for a principal of unknown age, which QA-1212 changes. This PR's cause: fixed in 0723a4cb48 (it reads "the principal applicant provides it once their birth date shows 18 or older"); C6.14 35/35 on a fresh copy after Demo › Load the configured checkpoint, exit 0. `ci` failed only because of that part. A search of `acceptance/` and `tests/` for every other wording this PR changes found no other reader.
* The batch's `check_c75_review_page_browser.cjs` passed on retry ("the Review panel has Open Review" failed its 1st try): it touches no file of this PR; qa rates it (B122).
* The reviewer's diff-only round 337ef78345..0c95437f4d: Approve 0c95437f4d, 0 Important, 1 Nit. N-1: C6.14-17 could also pin `once_18`. Left as it is, because the provider list check already pins who provides it. The reviewer's own run: C6.14 35/35. Round text: `qa/reviews/claude-nifty-mccarthy-hfx2j8.review-diff-0c95437f4d.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJoBFn6kcSsFViwfRsQ
