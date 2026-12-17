qa: explore retest-bulk-AB — 19 rows bulk A (#7429) and bulk B (#7433) fixed: 19 fixed · 0 still · 0 not-checked

Records only (no app code, no qa/BUGS.md edit). Live AI off, US$0. Item: none (qa).

**Run:** `/qa explore retest-bulk-AB` on origin/main **16935cc55d** (the brief read 74ef5a2c38; main moved, so the newer head was tested). The founder (17 Dec) wants the open-bug count to move. Both PRs merged on 16 Dec, but their rows stay open until qa retests them.

**Counts: 19 fixed · 0 still · 0 not-checked.** One line per row: `qa/reports/2026-12-17-retest-bulk-AB.tsv` (QA id, verdict, main sha, evidence, reason).

Rows in scope: the rows each PR body lists as fixed. Rows listed as dropped, left out or "for qa" were skipped (bulk A: QA-1292, QA-521, QA-811 …; bulk B: QA-516, QA-350, QA-874, QA-434 …). All 19 rows were still open in `qa/BUGS.md` on origin/main.
* Bulk A (9): QA-541, QA-618, QA-759, QA-832, QA-840, QA-869, QA-914, QA-603, QA-188
* Bulk B (10): QA-523, QA-433, QA-313, QA-413, QA-412, QA-288, QA-357, QA-1320, QA-386, QA-1141

## How each was checked (isolated copies only, never :4400; each stopped and dropped after)
* `tests/check_bulk_minor_api_a.ts` on isolated `qa_rab` :4470: **16/16**. It covers QA-541, 618, 759, 869, 914, 603 and 188, and each row's fix was read in main's code.
* `tests/check_pf4bs_sign_in.ts`: **107/107**, including QA-832 and QA-840.
* `tests/check_minor_batch_b.ts`: **42/42**, the rules plus the WIRED lines for all ten B rows.
* By screens, configured checkpoint:
  * `check_qa412_cofiled_sponsor_name.cjs`: all passed (QA-412, QA-413).
  * `check_qa1320_address_piece_invalid.cjs`: 6/6.
  * `check_qa1141_list_focus.ts` (Visitor visa): PASS.
  * `check_b115_add_sponsor.cjs`: 20/20 (QA-433's server side).
* Golden copy (`tools/demo-golden.sh 4474`: PASS), Case officer on SAMPLE-VV-FAMILY-1:
  * QA-433: the Add button is disabled, with the limit in words beside it.
  * QA-288: 21 Download buttons, 21 distinct names, each naming the form and the person.
  * QA-413: at 400 px the page scrolls sideways 0 px, and no word is broken mid-word.
* Fresh cases on the configured checkpoint (:4476):
  * QA-313 (try 2): Remove filing, then Add filing back. The row shows "Added back … : “reason”".
  * QA-413 (the 14 Nov part): Spouse case with its sponsor at 400 px. The page scrolls 0 px, no cell breaks a word, and the table scrolls inside its own box.
* QA-357: the committed `check_qa357_qa358_c616_words.cjs` still stops at QA-358's step (QA-358 is its own open row, as bulk B said). A scratch copy without that step passed both QA-357 states by screens, 2/2.
* Evidence: the run logs are in `qa/reports/2026-12-17-retest-bulk-AB/run-logs.txt`, with the demo story's names replaced by roles. The screenshots named in the TSV (02 QA-433, 03 QA-386 unrecorded state, 04 QA-313, 05 and 06 QA-413) stay local only, because `.gitignore` keeps `qa/**/*.png` out of git.

## Limits (said, not hidden)
* **QA-386** was judged by the rule and its wiring (`sign-steps.tsx:325,333,352`) plus the PR's test. The recorded Paper state is not on the golden story: its one Paper filing waits on Validate in Adobe, a person's step. On screen only the unrecorded state was seen, and it reads right.
* **QA-523** was judged by the rule and its wiring. A 403 behind a button that is shown cannot be reached by screens.
* **QA-914 and QA-869** were judged by the PR's stand-in and concurrency check, not by a real crash.
* **QA-603** was judged by the API read. The Messages box screen was not walked.
* **QA-832 and QA-840** were judged by the door's check, not walked in a browser.

## For the tech lead / after-merge round #7471
* Move all 19 rows to `BUGS-CLOSED.md` with the TSV line as proof. Shards never edit `qa/BUGS.md`.
* QA-357's committed check needs its QA-358 step updated before it can run to its end. That belongs to QA-358's row.
* Seen in passing (not a verdict, not logged as a row): on the golden family case at 1440 px, the viewport screenshot shows a blank band above the tabs (`02-…png`). This is probably a capture of a sticky header region; a person walk should confirm it before anyone logs it.

Branch brought up to date with origin/main 9787a65dd2 after the run (records only; the verdicts stand on 16935cc55d).

Duplicate check: per the brief, no other lane retests these rows; bulk C and bulk E have their own shards.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJq5xbWnxZa6QwQGovT
