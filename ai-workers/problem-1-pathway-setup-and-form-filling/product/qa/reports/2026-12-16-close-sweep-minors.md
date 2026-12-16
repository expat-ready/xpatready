# qa explore close-by-evidence: the open Minors of qa/BUGS.md, 16 Dec 2026

**Run:** qa lane, cloud session, main **4cb1d34531** (origin/main read 17:09 IST, unchanged through the run). Records only, no app code. Live AI off, US$0. Isolated copies only (:4473 golden copy `qa_minors`, :4474 fresh copies per check), stopped after; the shared demo (:4400) not touched.
**Shard verdicts applied:** see the From column; each shard's TSV is on its own branch (`qa/reports/2026-12-16-close-shard-<N>.tsv`).
**Scope (Founder desk, 16 Dec):** this lane re-checks the Minors QA-1 to QA-334 itself (61 rows) and is the only lane that edits `qa/BUGS.md`: shard lanes QA-CLOSE-SHARD-2 (QA-335 to QA-504), -3 (QA-505 to QA-1064) and -4 (QA-1065 to QA-1400) write verdicts to `qa/reports/2026-12-16-close-shard-<N>.tsv` on their own branches; this lane applies them.
**Verdicts applied so far:** 235 rows: **26 closed with evidence** (moved to `BUGS-CLOSED.md`), **198 still on main** (each row carries "still on main 4cb1d34531, <file:line>"), **11 not checked** (each row says why). Open Minors left in `qa/BUGS.md`: 210.

## Method
Per row, oldest first: its own replayable check where one exists, run twice (pure checks without a copy; app checks each on a fresh isolated copy, `isolated.sh … start --ttl 30 AI_LIVE=off`, stopped in the same command); else the API on the golden copy (`tools/demo-golden.sh 4473`); else main's code read at the lines the row (or the last sweep) names, with `git log <last sweep sha>..origin/main` on those files. Closed only on a check passing twice, a merged fix plus its check, or a founder decision that closes the row. No new finding logged (close sweep only).

## Closed (26)
| # | Evidence (main 4cb1d34531) | From |
|---|---|---|
| QA-137 | No longer happens. Walked headless at 390 px as the author on the golden copy of main 4cb1d34531 (:4473), twice: /library/fields/person.uci ("UCI") has document scrollWidth 390 = clientWidth 390 both runs (no sideways scroll; before: 395). Screenshots (git-ignored, the run's scratch): qa137-390-run1.png, qa137-390-run2.png. | this lane |
| QA-138 | #6897 (MINOR-BATCH-F2). `node studio/tests/check_forms_qa138_live_off_browser.cjs 4474 xr_studio_qa_m138` on a fresh isolated copy (AI_LIVE=off) twice: 9/9, exit 0 both runs: with AI off, Draft with AI cannot choose Live, its line says AI is switched off and offers no price, the dialog starts on Saved and starts nothing; the server still refuses a live draft. | this lane |
| QA-181 | #727 and the web-fresh guard. `lane.sh` `stale_` (QA-181) on main skips a lane branch that is older than 24 h, merged or unrelated and starts from origin/main: read on main's lane.sh with today's refs, the row's two branches answer "older than 24 h (last commit 30 Oct 17:26)" (claude/qa-l10-e3c849) and "older than 24 h (last commit 10 Nov 02:02)" (claude/qa-2026-11-09-c75); today's active qa branch is continued and `git merge origin/main` succeeded in this session (no "unrelated histories"); `lane.sh setup` no longer builds web/dist; `isolated.sh:78-80` rebuilds a web bundle that does not match the copy's code (web-fresh.sh ensure) before serving. | this lane |
| QA-202 | #6897 (MINOR-BATCH-F2). `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_forms_minor_batch_f2.ts` (pure) twice: 35/35, exit 0; its QA-202 lines PASS (a planted run lives in STUDIO_VAR/runs; another isolated copy and the demo/main copy never see it). | this lane |
| QA-203 | #6897 (MINOR-BATCH-F2). `check_forms_minor_batch_f2.ts` twice: 35/35, exit 0; its QA-203 lines PASS (a box with no printed caption reads "Unnamed choice on page 1" or keeps the old edition's words; no row is named by its form-field path). | this lane |
| QA-241 | Closed as decided by the founder: P-1031 (14 Dec, carried 16 Dec): "Keep, add later row": setting up a combination stays one decision at a time for Release 1 (P-296 (1)); "QA-241 is closed as decided, and later row X-Bulk-accept holds a reviewed bulk-accept" (`qa/reports/2026-12-14-founder-questions-bugs.md` line 11). Nothing to fix in code; the row was left open only because no qa round moved it. | this lane |
| QA-265 | Closed as decided by the founder: P-1029 (14 Dec, carried 16 Dec): "QA-265: no change (filing stays blocked until confirmed)"; `qa/reports/2026-12-14-founder-questions-bugs.md` line 11 ("QA-265 and QA-241 are closed as decided"). The immigration meaning stays "Unconfirmed: expert". | this lane |
| QA-267 | #6897 (MINOR-BATCH-F2). `check_forms_minor_batch_f2.ts` twice: 35/35, exit 0; its QA-267 lines PASS (an approved condition is released only once the published question carries it). | this lane |
| QA-268 | #6897 (MINOR-BATCH-F2). `check_forms_minor_batch_f2.ts` twice: 35/35, exit 0; its QA-268 lines PASS ("any of"/"not all of" readers of a hidden question are an error; "all of" with its own condition is not). | this lane |
| QA-269 | #6897 (MINOR-BATCH-F2). `check_forms_minor_batch_f2.ts` twice: 35/35, exit 0; its QA-269 lines PASS (Preview says not required on No or unanswered, required on Yes, as a case). | this lane |
| QA-287 | No longer happens. On the golden copy of main 4cb1d34531 (`tools/demo-golden.sh 4473` PASS), `GET /api/runtime/cases/:id/forms` as the case officer for every IMM 5257 and IMM 5257 SCH1 line of the 4 Sample cases (11 lines, including the thin case SAMPLE-VV-THIN-1 with almost nothing answered), run twice: no "Marked mandatory … still empty" line names Taiwan PIN or Israel Passport Indicator, and no line carries the caption "Question 1d. Have you taken a test form a designated testing agency…" (0 of 0 matches both runs). Those two fields are now asked only for the answer IMM 5257's own script names (studio/api/src/own-question.ts:201, QA-165's last two, P-170), so they are not empty-mandatory on a case that does not need them. | this lane |
| QA-348 | 4cb1d34531 | close-shard-2.tsv |
| QA-350 | 4cb1d34531 | close-shard-2.tsv |
| QA-362 | 4cb1d34531 | close-shard-2.tsv |
| QA-379 | 4cb1d34531 | close-shard-2.tsv |
| QA-404 | 4cb1d34531 | close-shard-2.tsv |
| QA-516 | 4cb1d34531 | close-shard-3.tsv |
| QA-1119 | 4cb1d34531 | close-shard-4.tsv |
| QA-1242 | 4cb1d34531 | close-shard-4.tsv |
| QA-1300 | 4cb1d34531 | close-shard-4.tsv |
| QA-1301 | 4cb1d34531 | close-shard-4.tsv |
| QA-1307 | 4cb1d34531 | close-shard-4.tsv |
| QA-1308 | 4cb1d34531 | close-shard-4.tsv |
| QA-1312 | 4cb1d34531 | close-shard-4.tsv |
| QA-1315 | 4cb1d34531 | close-shard-4.tsv |
| QA-1349 | 4cb1d34531 | close-shard-4.tsv |

## Still on main (198); the line on each row names the file and line
QA-82, QA-130, QA-155, QA-168, QA-171, QA-187, QA-188, QA-190, QA-213, QA-217, QA-220, QA-230, QA-232, QA-238, QA-248, QA-253, QA-254, QA-258, QA-259, QA-272, QA-273, QA-277, QA-279, QA-280, QA-281, QA-282, QA-284, QA-288, QA-292, QA-298, QA-310, QA-311, QA-313, QA-319, QA-320, QA-321, QA-324, QA-326, QA-330, QA-333, QA-334, QA-335, QA-346, QA-351, QA-353, QA-357, QA-358, QA-360, QA-365, QA-368, QA-369, QA-371, QA-374, QA-377, QA-378, QA-380, QA-381, QA-382, QA-385, QA-386, QA-387, QA-389, QA-393, QA-394, QA-405, QA-406, QA-407, QA-408, QA-411, QA-412, QA-413, QA-419, QA-420, QA-422, QA-425, QA-426, QA-428, QA-429, QA-431, QA-432, QA-433, QA-434, QA-435, QA-436, QA-437, QA-438, QA-442, QA-443, QA-444, QA-447, QA-475, QA-480, QA-500, QA-505, QA-509, QA-512, QA-513, QA-521, QA-523, QA-541, QA-571, QA-592, QA-603, QA-607, QA-609, QA-613, QA-614, QA-615, QA-618, QA-623, QA-625, QA-626, QA-627, QA-656, QA-695, QA-696, QA-697, QA-744, QA-759, QA-775, QA-796, QA-800, QA-802, QA-804, QA-810, QA-811, QA-812, QA-813, QA-832, QA-840, QA-841, QA-845, QA-847, QA-852, QA-853, QA-854, QA-869, QA-873, QA-874, QA-880, QA-889, QA-912, QA-913, QA-914, QA-915, QA-922, QA-923, QA-1061, QA-1064, QA-1065, QA-1083, QA-1084, QA-1086, QA-1087, QA-1088, QA-1089, QA-1111, QA-1114, QA-1115, QA-1116, QA-1122, QA-1128, QA-1129, QA-1130, QA-1141, QA-1142, QA-1143, QA-1144, QA-1145, QA-1160, QA-1163, QA-1190, QA-1212, QA-1243, QA-1251, QA-1264, QA-1280, QA-1290, QA-1291, QA-1292, QA-1303, QA-1304, QA-1305, QA-1306, QA-1309, QA-1310, QA-1313, QA-1314, QA-1320, QA-1330, QA-1331, QA-1344, QA-1345, QA-1346, QA-1347, QA-1348, QA-1350, QA-1351

## Not checked (11)
* QA-175: needs a Saved replay of IMM 5257 run twice while its first draft waits (an AI drafting run on a writable configuration); not run in this sweep (no check of its own; no merged change names it, `git log --grep QA-175`: none)
* QA-185: a count comparison across five screens of With an LMIA on the six; not walked in this sweep (no check of its own; no merged change names it)
* QA-224: needs the author to change a form line's channel on a writable combination and read the Forms tab summary before a reload; the tab was reworked (studio/web/src/pages/workspace/forms.tsx) but not walked in this sweep
* QA-236: needs field maps applied in two orders on two fresh Reset-to-the-six copies; not run in this sweep (no check of its own)
* QA-243: needs #1051's copied employer address on a case (J-Q1); the golden copy holds no such address; not walked
* QA-257: needs the builder's library-change run (an approved new field read only by a document type's supply, then a release); no check of its own; not run
* QA-260: needs the builder's run (a form field reading a waiting field with no question, then Review and release); no check of its own; not run
* QA-264: needs #1068's run (a who-fills change approved on a waiting new field, the field withdrawn, then a release); no check of its own; not run
* QA-266: five wording points from #1068's walk on returned and withdrawn library changes; needs that walk's data; not walked in this sweep
* QA-657: 4cb1d34531
* QA-755: 4cb1d34531

## New finding (1)
* QA-1365 (UX · Minor): Team's "Last sign-in" column is an all-number date with no zone (`web/src/modules/platform/staff/team-page.tsx:19`), same class as QA-922; seen by shard 3 on its golden copy, logged here (shards do not edit BUGS.md).

## Questions for the Lead
* None new. QA-168 and QA-324 wait on row IRCC-FACTS-168-324 (P-1032); QA-321 on founder question FQ-2.
