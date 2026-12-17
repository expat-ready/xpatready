Title: runtime: WORDING-RUNTIME-FORMS — plain words in client questions, retainers, activity log, assessment history and the client wording panel

## Explainer
What changed: copy only, 15 strings across 9 qa bugs. The client now reads four questions as questions to "you"/"they" with no staff words (QA-1064 violent group, QA-1065 "the subject", plus two found beside them). The Activity log shows a support session's reason in words on the opened line, and no longer says sessions "show here once recorded" (QA-802). A Declined or Expired retainer names the button it means ("Edit"), a disabled "Save as version n" says why, and a withdrawn retainer links to its prospect (QA-853, QA-852, QA-854). Assessment History reads "1 run" (QA-889). (QA-894, Going cold, was fixed on main by MINOR-BATCH-R3 while this PR waited; the merge keeps main's words, see "Merge with main".) The client wording panel shows the stored wording under "The client reads:", labels typed words as a preview, and writes the date as 13 Dec 2026 (QA-1163). The Sample funds check no longer tells someone who typed -500 that the amount "is 0" (QA-1144 (a)).
Why: STANDARDS and EXPERIENCE plain words: no raw key, code or staff word reaches a person, and one name for one thing.
What could break: a browser suite that looks for the old words. Two were updated: `check_fo5sd_declined_browser.ts` (now "Edit makes version 2") and `runtime/check_runtime_r1c.cjs` (its funds link now reads "must be more than 0", QA-1144 (a); CI `parts (17)` on 608498ce6d found it); `qa/check_qa_r1_36_walk.ts` is back to main's.

## What and why
Row WORDING-RUNTIME-FORMS (the tech lead's brief, runtime lane): one PR of plain-wording fixes in runtime and forms from `qa/BUGS.md`, copy only, skipping files of open PRs.

Duplicate check: searched open PRs (70, their changed files, 14 Dec), `BACKLOG*.md`, `main`'s code (each string grepped) and `qa/BUGS.md` for each bug ID; none: each bug is still Open in BUGS.md and its words are still on main (3bc0a01d70).

Plan: (1) `engine/runtime/client-words.ts` DRAFTED: four drafted client wordings (Sample, P-170: not yet confirmed by the immigration expert; each keeps the official meaning); (2) the activity log's reason row and sentence; (3) the retainer page's three words; (4) one pure word helper (History); (5) the client wording panel through a new pure `client-words-copy.ts`; (6) the Sample funds check; (7) one pure test with a line per class.

Touch list: `studio/engine/runtime/client-words.ts`; `studio/web/src/modules/platform/audit/{contract.ts,activity-log-page.tsx}`; `studio/web/src/modules/front-office/retainers/{contract.ts,declined.tsx,retainer-page.tsx}`; `studio/web/src/modules/front-office/assessment/{contract.ts,assessment-panel.tsx}`; `studio/web/src/pages/client-words-panel.tsx`, new `client-words-copy.ts`, new `MODULE.rows/WORDING-RUNTIME-FORMS.md`; `studio/tests/runtime/setup_visitor_visa.ts` (the Sample check's words); new `studio/tests/check_wording_runtime_forms.ts`; one suite's expected words (above); `studio/tests/fixtures/bk16/other-combinations-main.json` (two release hashes re-captured, below).

Not in this PR (files of open PRs, skipped as the brief says; each stays Open in BUGS.md):
* QA-358 (staff words on the adult's own link): `web/src/runtime/questionnaire.tsx` (open #6980, #6885, #6883, #6805) and `contracts/runtime.ts` (#6885).
* QA-108 (Load sample count names): `engine/import.ts` (#6878).
* QA-1119 (Programs chips count twice): `web/src/pages/programs.tsx` (#6975, #6909, #6883).
* QA-1143 (province codes), QA-1144 (b) month message: `engine/runtime/case.ts` (#6980, #6938, #6805); QA-1144 (c) "✓ Saved" with nothing saved: `questionnaire.tsx`. A fix for each was written and then taken out of this branch; ready to re-apply once those PRs merge.
* QA-1116 (codes in the finished-story result): `api/src/finished-story.ts`, `api/src/demo.ts` (open PRs).
* QA-891 (idle minutes): platform settings, not runtime or forms.
So this PR holds 15 strings, not about 30: the rest of the named bugs sit in files open PRs hold.

Docs read: none (no new library API).

Card unchanged: web-shell (front-office and audit pages) and engine cards: copy only, no entry point, table, invariant or test line changes; web-pages gets its row file. `api/src/MODULE.cases.md` at 41 lines is already so on main (not touched here).

## Done when
`studio/tests/check_wording_runtime_forms.ts` exits 0 (9/9), and each of its lines fails on main (the file cannot load there: the helpers it reads do not exist) and under its class's mutation (below). The touched pages' suites pass on fresh isolated copies.
Stop after 3 tries, then "Question for the tech lead" on the PR.

Mutation: each class reverted one at a time in the working tree, the test re-run: client question (DRAFTED key renamed) fails WRF-1 you and they; "{them}" back to "{you}" fails WRF-1 they ("related to they"); `supportReasonOf` returning null fails WRF-2 QA-802; "runs" for one fails WRF-2 QA-889; "Edit and resend" back fails WRF-3 QA-853; the save hint removed fails WRF-3 QA-852/854; the withdrawn link offered without the draft permission (in the page, or in `showsPrepareLink`) fails WRF-3 review I1; September as "Sept" fails WRF-4 QA-1163; the preview showing typed words, and the browser's locale for the date, each fail WRF-4 QA-1163; "is 0" back fails WRF-4 QA-1144 (a). On origin/main the file exits 1 (an import the change adds).

## Checks and results
* `tsx studio/tests/check_wording_runtime_forms.ts`: 9/9, exit 0 (after the merge with main).
* `tsx studio/tests/qa/qa_pl16_wording.ts` (qa's own check for QA-1064, QA-1065, failing on main 0/4): 4/4.
* `npm run typecheck`: no new type errors (web 0; api 15 known, unchanged). eslint on the touched files: exit 0.
* `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 = 413.
* `run-suites.sh --changed` selects every suite (a shared engine file); the touched pages' suites by their usage lines (`run-suites.sh --only …`, each on its own fresh isolated copy), exit 0 on 22b448f955: aud4s_activity_log_browser 63/63, b164_no_engine_keys 68/68, fo12s_automation_browser 68/68, fo15s_assessment_browser 56/56, pl16_client_words 60/60, pl16c_release_words 40/40, pl16c1_field_error 10/10, wording_runtime_forms 10/10; the retainer suites re-run after the round-1 fix, exit 0: fo5sd_declined_browser 20/20, fo5s3_end_panels_browser 23/23, fo5s_retainer_screens_browser 66/66.

## Review
Round 1 (screen-reviewer on 50ee2930365fd165e075ee70d37f05b17cce4236, `product/screens/WORDING-RUNTIME-FORMS/review.md`, journey score 8/10): Changes.
* I1 (Important) the withdrawn link showed to a read-only person: fixed in 22b448f955 (`showsPrepareLink` asks the draft permission, as the prospect card's Prepare does; test line WRF-3 review I1).
* N1 "13 Sept 2026": fixed in 22b448f955 ("Sep", as `platform/terms/contract.ts` does; test date 3 Sep 2026).
* N2 "person or place" → "person or organisation": fixed in 22b448f955.
* N3 the `SUITES_RESULT` placeholder: filled above.
* Pre-existing: other short dates in the app read "Sept": not in this row.

Round 2 (screen-reviewer on 1744f2a4a294c51de4766ce21e52a4ce98808de8, diff since round 1): I1, N1, N2, N3 confirmed fixed; one new Important: two test screenshots (`var/pl16c1-field-error-{long,slot}-1440.png`, written by `check_pl16c1_field_error.ts` when run from the repository root) were committed by mistake. Removed in the next commit; no code changed. Round 3: a fresh reviewer's whole-head review (REVIEW.md §6).

## Merge with main (17 Dec)
`origin/main` 5aebbcb22b merged in 4a3032eeeb. One conflict, `front-office/automation/follow-ups.tsx`, the going-cold line: main's MINOR-BATCH-R3 (ff0ccc4a03, QA-894) now sends the lead's own idle count and a "more than" flag, so main's newer words stay ("No activity for 28 open days", "more than N" past two years). This branch's "n or more" helper would now be wrong, so it is removed with its test line (WRF-2 QA-894) and the walk check's pattern change; the automation files are no longer in this PR. No "Sample" or internal code added on screen (P-1019): the diff's codes are in code comments only.
After the merge: `check_wording_runtime_forms.ts` 9/9, `qa/qa_pl16_wording.ts` 4/4, `graph.mjs --check` exit 0, `count-any.mjs` 413 = 413; `run-suites.sh --changed` again selects every suite (`tests/runtime/setup_visitor_visa.ts` is shared), so the touched pages' suites run by `--only` and CI runs the rest. `run-suites.sh --only` on f193c57296, each on a fresh isolated copy, exit 0: aud4s_activity_log_browser 63/63, b164_no_engine_keys 68/68, fo12s_automation_browser 68/68, fo15s_assessment_browser 56/56, fo5s3_end_panels_browser 23/23, fo5s_retainer_screens_browser 66/66, fo5sd_declined_browser 20/20, minor_batch_r3 20/20 (main's QA-894 check), pl16_client_words 60/60, pl16c1_field_error 10/10, pl16c_release_words 40/40, wording_runtime_forms 9/9.
Review after the merge: screen-reviewer round 2 of the fresh count on f193c57296bc358b77897f04497867e172a085ea (diff since f72e45566f): Approve, 0 Important; one Nit (this body's "Two were updated" and the results placeholder) fixed in the next commit, records only.

## BK-16 fixture re-captured (17 Dec, CI `parts (19)`)
CI's `check_bk16_family_forms_api.ts` failed twice on bfd46ba7d9 (4 lines and its fail side): Visitor visa (vv.single) and With an LMIA (wp.lmia_inside) no longer had main's release hashes. Cause, this PR's own: each of those releases now carries one more accepted client wording (`placements[].client_question` from `engine/runtime/client-words.ts`), the same reason PL-16c re-captured this fixture (#6513).
Proof, on fresh isolated copies with the configured checkpoint: the latest snapshots of those two releases on the branch and on main 299205aa54 differ only by one line each, `"client_question": "How is the person or organisation you will visit in Canada related to you?"` and `"client_question": "How is this child related to {them}: natural son or daughter, stepchild or adopted child?"`; main's fingerprints and snapshot hashes equal the fixture's earlier values exactly; pnp.express_entry and fs.spouse, placements, sections, forms and status_may_differ are unchanged. The two pairs of hashes are re-captured with a `recaptured_wrf` note. `check_bk16_family_forms_api.ts`: on main 30/30; on the branch before 25/30, after 30/30 (exit 0). `check_sa1b_validity.ts` reads this fixture only for a fact name, unchanged.
Review round 3 (Lead allowed, diff-only f193c57296..6892d8413e): Approve 6892d8413e080939c0b0186ac4d249f725c09315, 0 Important; its Nit (stale approve reference in the records) fixed in the next records-only commit.

## `check_runtime_r1c.cjs` (17 Dec, CI `parts (17)`)
CI's `parts (17)` failed on 608498ce6d: `check_runtime_r1c.cjs` "checks fail-guard" still looked for the funds link by the old words (`/money.*is 0/i`), which this PR changed (QA-1144 (a), `setup_visitor_visa.ts`). The page showed the new words ("The money available for the stay must be more than 0. Enter the amount you will have."). The pattern now reads `/money.*must be more than 0/i`. By its usage line on a fresh isolated copy (`isolated.sh runtime_r1 4430` + `setup_visitor_visa.ts` + `check_runtime_r1c.cjs`): 148/148, exit 0.
Review round 4 (Lead allowed, diff-only 6892d8413e..23dfa88a7d, the round-3 reviewer): Approve 23dfa88a7d6385eb0d24c8a57ca3589fa61c9f43, 0 findings, line posted by the reviewer on the PR.

## On the demo
:4400 after merge. Sales › a declined retainer: "Edit makes version 3 to send again"; Edit with nothing changed: "Change something above to save version 3." A withdrawn retainer: "Open prospect P-… to prepare a new retainer". My account › Activity log › ExpatReady staff access › open a support-session line: "Reason: …". A lead › Assess › Run: "History (1 run)". Shared library › Fields › a field › Client wording: "The client reads:" and, while typing, "Preview of your change, not yet accepted:".

Cost: US$0 (no live AI). Context: about 45%.

## Hand-over (17 Dec, 12:5x IST, runtime lane)
State: open, ready, mergeable with main; head = the records commit after 23dfa88a7d (approve of 23dfa88a7d staged, records only after it). Reviewer: Approve 23dfa88a7d6385eb0d24c8a57ca3589fa61c9f43 (round 4, Lead allowed). Claude Approvals passing.
CI on 23dfa88a7d at hand-over: 20 success, 26 still running, 1 failure: `walk j_77` DW3 screen step ("No such case."), which fails on main 3b09ce895f the same way (reproduced); the tech lead sent it to the STRAY-SIGNIN-GATE lane (row J77-DW3-AFTER-GATE). Once that fix merges on main: ask Mergify to requeue #7007 (no empty commit).
Fixed by this lane today: merge with main (going cold keeps main's QA-894 words); BK-16 fixture's two release hashes re-captured (`parts (19)`); `check_runtime_r1c.cjs` funds-link pattern (`parts (17)`).
Open for the founder (Desk 4): the PR title on GitHub still says "follow-ups"; the Title line above is the one to set (the title PATCH is refused for lanes and the Lead).
Next owner: whoever watches #7007 after this lane: a red part on 23dfa88a7d other than j_77 → read its log; a cause in this PR's words → fix with the suite's usage line, then a diff-only review (a 5th round needs the Lead's line).

## Questions
None. Recommendation for the tech lead: once #6980, #6938, #6885, #6878 and #6805 merge, a second small PR re-applies QA-358, QA-108, QA-1143 and QA-1144 (b, c) (fixes already written).
