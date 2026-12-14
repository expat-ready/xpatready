Title: runtime: WORDING-RUNTIME-FORMS — plain words in client questions, retainers, activity log, follow-ups and the client wording panel

## Explainer
What changed: copy only, 16 strings across 10 qa bugs. The client now reads four questions as questions to "you"/"they" with no staff words (QA-1064 violent group, QA-1065 "the subject", plus two found beside them). The Activity log shows a support session's reason in words on the opened line, and no longer says sessions "show here once recorded" (QA-802). A Declined or Expired retainer names the button it means ("Edit"), a disabled "Save as version n" says why, and a withdrawn retainer links to its prospect (QA-853, QA-852, QA-854). Assessment History reads "1 run" (QA-889). Going cold reads "7 or more open days" (QA-894). The client wording panel shows the stored wording under "The client reads:", labels typed words as a preview, and writes the date as 13 Dec 2026 (QA-1163). The Sample funds check no longer tells someone who typed -500 that the amount "is 0" (QA-1144 (a)).
Why: STANDARDS and EXPERIENCE plain words: no raw key, code or staff word reaches a person, and one name for one thing.
What could break: a browser suite that looks for the old words. Two were updated: `check_fo5sd_declined_browser.ts` (now "Edit makes version 2") and `qa/check_qa_r1_36_walk.ts` (its going-cold pattern accepts "or more").

## What and why
Row WORDING-RUNTIME-FORMS (the tech lead's brief, runtime lane): one PR of plain-wording fixes in runtime and forms from `qa/BUGS.md`, copy only, skipping files of open PRs.

Duplicate check: searched open PRs (70, their changed files, 14 Dec), `BACKLOG*.md`, `main`'s code (each string grepped) and `qa/BUGS.md` for each bug ID; none: each bug is still Open in BUGS.md and its words are still on main (3bc0a01d70).

Plan: (1) `engine/runtime/client-words.ts` DRAFTED: four drafted client wordings (Sample, P-170: not yet confirmed by the immigration expert; each keeps the official meaning); (2) the activity log's reason row and sentence; (3) the retainer page's three words; (4) two pure word helpers (History, Going cold); (5) the client wording panel through a new pure `client-words-copy.ts`; (6) the Sample funds check; (7) one pure test with a line per class.

Touch list: `studio/engine/runtime/client-words.ts`; `studio/web/src/modules/platform/audit/{contract.ts,activity-log-page.tsx}`; `studio/web/src/modules/front-office/retainers/{contract.ts,declined.tsx,retainer-page.tsx}`; `studio/web/src/modules/front-office/assessment/{contract.ts,assessment-panel.tsx}`; `studio/web/src/modules/front-office/automation/{contract.ts,follow-ups.tsx}`; `studio/web/src/pages/client-words-panel.tsx`, new `client-words-copy.ts`, new `MODULE.rows/WORDING-RUNTIME-FORMS.md`; `studio/tests/runtime/setup_visitor_visa.ts` (the Sample check's words); new `studio/tests/check_wording_runtime_forms.ts`; two suites' expected words (above).

Not in this PR (files of open PRs, skipped as the brief says; each stays Open in BUGS.md):
* QA-358 (staff words on the adult's own link): `web/src/runtime/questionnaire.tsx` (open #6980, #6885, #6883, #6805) and `contracts/runtime.ts` (#6885).
* QA-108 (Load sample count names): `engine/import.ts` (#6878).
* QA-1119 (Programs chips count twice): `web/src/pages/programs.tsx` (#6975, #6909, #6883).
* QA-1143 (province codes), QA-1144 (b) month message: `engine/runtime/case.ts` (#6980, #6938, #6805); QA-1144 (c) "✓ Saved" with nothing saved: `questionnaire.tsx`. A fix for each was written and then taken out of this branch; ready to re-apply once those PRs merge.
* QA-1116 (codes in the finished-story result): `api/src/finished-story.ts`, `api/src/demo.ts` (open PRs).
* QA-891 (idle minutes): platform settings, not runtime or forms.
So this PR holds 16 strings, not about 30: the rest of the named bugs sit in files open PRs hold.

Docs read: none (no new library API).

Card unchanged: web-shell (front-office and audit pages) and engine cards: copy only, no entry point, table, invariant or test line changes; web-pages gets its row file. `api/src/MODULE.cases.md` at 41 lines is already so on main (not touched here).

## Done when
`studio/tests/check_wording_runtime_forms.ts` exits 0 (10/10), and each of its lines fails on main (the file cannot load there: the helpers it reads do not exist) and under its class's mutation (below). The touched pages' suites pass on fresh isolated copies.
Stop after 3 tries, then "Question for the tech lead" on the PR.

Mutation: each class reverted one at a time in the working tree, the test re-run: client question (DRAFTED key renamed) fails WRF-1 you and they; "{them}" back to "{you}" fails WRF-1 they ("related to they"); `supportReasonOf` returning null fails WRF-2 QA-802; "runs" for one fails WRF-2 QA-889; "n open days" fails WRF-2 QA-894; "Edit and resend" back fails WRF-3 QA-853; the save hint removed fails WRF-3 QA-852/854; the withdrawn link offered without the draft permission (in the page, or in `showsPrepareLink`) fails WRF-3 review I1; September as "Sept" fails WRF-4 QA-1163; the preview showing typed words, and the browser's locale for the date, each fail WRF-4 QA-1163; "is 0" back fails WRF-4 QA-1144 (a). On origin/main the file exits 1 (an import the change adds).

## Checks and results
* `tsx studio/tests/check_wording_runtime_forms.ts`: 10/10, exit 0.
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

## On the demo
:4400 after merge. Sales › a declined retainer: "Edit makes version 3 to send again"; Edit with nothing changed: "Change something above to save version 3." A withdrawn retainer: "Open prospect P-… to prepare a new retainer". My account › Activity log › ExpatReady staff access › open a support-session line: "Reason: …". A lead › Assess › Run: "History (1 run)". Follow-ups on an idle lead: "No activity for 7 or more open days". Shared library › Fields › a field › Client wording: "The client reads:" and, while typing, "Preview of your change, not yet accepted:".

Cost: US$0 (no live AI). Context: about 45%.

## Questions
None. Recommendation for the tech lead: once #6980, #6938, #6885, #6878 and #6805 merge, a second small PR re-applies QA-358, QA-108, QA-1143 and QA-1144 (b, c) (fixes already written).
