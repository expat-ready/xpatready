**qa explore close-by-evidence, shard 4 (QA-1065 to QA-1400, open Minors), 16 Dec.** Verdicts only, for QA-CLOSE-SWEEP to apply: this PR edits neither `qa/BUGS.md` nor `qa/BUGS-CLOSED.md`, and changes no code.

Read on origin/main **4cb1d34531** (17:14 IST). Rows in range on that main: 58 open Minors. Each row was checked one of three ways: by reading the code, by running its replayable check, or by a walk on an isolated golden copy (`tools/isolated.sh` + `tools/demo-golden.sh`, :4474 to :4476; never :4400). All copies were stopped afterwards. US$0.

**Verdicts** (`product/qa/reports/2026-12-16-close-shard-4.tsv`, 58 of 58 rows): **fixed 9 · still 49 · not-checked 0**
* Fixed (close by evidence): QA-1119, QA-1242, QA-1300, QA-1301, QA-1307, QA-1308, QA-1312, QA-1315, QA-1349
* Not checked (each line says why): none

**Fixed, with the evidence for each (all on isolated copies, golden where the row was found on one):**
* QA-1119: the Programs chips now read "All 5" with "5 need you".
* QA-1242: QA-1241-FIX (#7370) moves only open filings. `check_c95_release_update_browser.ts` passed 65/65 on the golden family case with Release 8, and `check_c95_release_update.ts` passed 46/46.
* QA-1300, QA-1301 and QA-1307: `check_qa_film_path_1215.cjs` passes their lines at 1440 and 390 px.
* QA-1308: Plan and billing opens with no error, and Home no longer ticks "Set up billing".
* QA-1312: the Home tasks name the record and none is overdue.
* QA-1315: each setting is in one place.
* QA-1349: `/_throw` as the Owner shows the error page, not a blank page, twice.

**Still, but narrowed** (QA-CLOSE-SWEEP may want to reword these rows):
* QA-1304: only the Own links "Stand-in" chip is left, with recording off.
* QA-1306: only the portal's "Questions? Contact <firm>." is left; it gives no way to make contact.
* QA-1309: the console words are fixed while recording; every firm still shows Account manager "None".
* QA-1313: the card paths are fixed; "SQR", "Founder P-171" and "Named by the sample loader" remain.
* QA-1144: only (a) was re-checked.
* QA-1292: j_10 W5 is still red, but its cut list now starts at the corporate/recruitment/channels routes.

**Limits:** every "still" read from code names its file:line. Screenshots are git-ignored (`.gitignore:79`), so their text dumps and probe output are committed in `product/qa/reports/2026-12-16-close-shard-4/`. No code was changed, and `qa/BUGS.md` and `qa/BUGS-CLOSED.md` are untouched. No new bugs were logged.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJo1qjqdMjfKv8BzZ6j
