# qa explore close-by-evidence: the open Minors of qa/BUGS.md, 16 Dec 2026

**Run:** qa lane, cloud session, main **4cb1d34531** (origin/main read 17:09 IST, unchanged through the run). Records only, no app code. Live AI off, US$0. Isolated copies only (:4473 golden copy `qa_minors`, :4474 fresh copies per check), stopped after; the shared demo (:4400) not touched.
**Scope (Founder desk, 16 Dec):** this lane re-checks the Minors QA-1 to QA-334 itself (61 rows) and is the only lane that edits `qa/BUGS.md`: shard lanes QA-CLOSE-SHARD-2 (QA-335 to QA-504), -3 (QA-505 to QA-1064) and -4 (QA-1065 to QA-1400) write verdicts to `qa/reports/2026-12-16-close-shard-<N>.tsv` on their own branches; this lane applies them.
**Verdicts applied so far:** 43 rows: **9 closed with evidence** (moved to `BUGS-CLOSED.md`), **34 still on main** (each row carries "still on main 4cb1d34531, <file:line>"), **0 not checked** (each row says why). Open Minors left in `qa/BUGS.md`: 226.

## Method
Per row, oldest first: its own replayable check where one exists, run twice (pure checks without a copy; app checks each on a fresh isolated copy, `isolated.sh … start --ttl 30 AI_LIVE=off`, stopped in the same command); else the API on the golden copy (`tools/demo-golden.sh 4473`); else main's code read at the lines the row (or the last sweep) names, with `git log <last sweep sha>..origin/main` on those files. Closed only on a check passing twice, a merged fix plus its check, or a founder decision that closes the row. No new finding logged (close sweep only).

## Closed (9)
| # | Evidence (main 4cb1d34531) | From |
|---|---|---|
| QA-138 | #6897 (MINOR-BATCH-F2). `node studio/tests/check_forms_qa138_live_off_browser.cjs 4474 xr_studio_qa_m138` on a fresh isolated copy (AI_LIVE=off) twice: 9/9, exit 0 both runs: with AI off, Draft with AI cannot choose Live, its line says AI is switched off and offers no price, the dialog starts on Saved and starts nothing; the server still refuses a live draft. | this lane |
| QA-181 | #727 and the web-fresh guard. `lane.sh` `stale_` (QA-181) on main skips a lane branch that is older than 24 h, merged or unrelated and starts from origin/main: read on main's lane.sh with today's refs, the row's two branches answer "older than 24 h (last commit 30 Oct 17:26)" (claude/qa-l10-e3c849) and "older than 24 h (last commit 10 Nov 02:02)" (claude/qa-2026-11-09-c75); today's active qa branch is continued and `git merge origin/main` succeeded in this session (no "unrelated histories"); `lane.sh setup` no longer builds web/dist; `isolated.sh:78-80` rebuilds a web bundle that does not match the copy's code (web-fresh.sh ensure) before serving. | this lane |
| QA-202 | #6897 (MINOR-BATCH-F2). `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_forms_minor_batch_f2.ts` (pure) twice: 35/35, exit 0; its QA-202 lines PASS (a planted run lives in STUDIO_VAR/runs; another isolated copy and the demo/main copy never see it). | this lane |
| QA-203 | #6897 (MINOR-BATCH-F2). `check_forms_minor_batch_f2.ts` twice: 35/35, exit 0; its QA-203 lines PASS (a box with no printed caption reads "Unnamed choice on page 1" or keeps the old edition's words; no row is named by its form-field path). | this lane |
| QA-241 | Closed as decided by the founder: P-1031 (14 Dec, carried 16 Dec): "Keep, add later row": setting up a combination stays one decision at a time for Release 1 (P-296 (1)); "QA-241 is closed as decided, and later row X-Bulk-accept holds a reviewed bulk-accept" (`qa/reports/2026-12-14-founder-questions-bugs.md` line 11). Nothing to fix in code; the row was left open only because no qa round moved it. | this lane |
| QA-265 | Closed as decided by the founder: P-1029 (14 Dec, carried 16 Dec): "QA-265: no change (filing stays blocked until confirmed)"; `qa/reports/2026-12-14-founder-questions-bugs.md` line 11 ("QA-265 and QA-241 are closed as decided"). The immigration meaning stays "Unconfirmed: expert". | this lane |
| QA-267 | #6897 (MINOR-BATCH-F2). `check_forms_minor_batch_f2.ts` twice: 35/35, exit 0; its QA-267 lines PASS (an approved condition is released only once the published question carries it). | this lane |
| QA-268 | #6897 (MINOR-BATCH-F2). `check_forms_minor_batch_f2.ts` twice: 35/35, exit 0; its QA-268 lines PASS ("any of"/"not all of" readers of a hidden question are an error; "all of" with its own condition is not). | this lane |
| QA-269 | #6897 (MINOR-BATCH-F2). `check_forms_minor_batch_f2.ts` twice: 35/35, exit 0; its QA-269 lines PASS (Preview says not required on No or unanswered, required on Yes, as a case). | this lane |

## Still on main (34); the line on each row names the file and line
QA-130, QA-155, QA-168, QA-187, QA-188, QA-190, QA-213, QA-220, QA-232, QA-238, QA-248, QA-254, QA-258, QA-259, QA-272, QA-273, QA-277, QA-280, QA-281, QA-284, QA-288, QA-292, QA-298, QA-310, QA-311, QA-313, QA-319, QA-320, QA-321, QA-324, QA-326, QA-330, QA-333, QA-334

## Not checked (0)

## Questions for the Lead
* None new. QA-168 and QA-324 wait on row IRCC-FACTS-168-324 (P-1032); QA-321 on founder question FQ-2.
