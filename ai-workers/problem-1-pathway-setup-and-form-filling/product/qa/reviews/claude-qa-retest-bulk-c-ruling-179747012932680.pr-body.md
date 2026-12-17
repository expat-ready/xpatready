**qa explore retest-bulk-C, part 2: the tech lead's ruling on three rows, 17 Dec.** This follows [#7482](https://github.com/expat-ready/xpatready/pull/7482), which merged the retest of bulk C ([#7425](https://github.com/expat-ready/xpatready/pull/7425)) with QA-1142, QA-217 and QA-264 as "still". In each of the three, #7425 fixed what the row described, and a second point still happens.

**The ruling (Lead 6, 06:42 IST 17 Dec, via desk 2):** close each as fixed for what it described, with the retest evidence. Log one new row each for the point that still happens, linking back to the old number. Never reword a row into a different bug.

**What this PR changes:**
* `product/qa/reports/2026-12-17-retest-bulk-C.tsv`: QA-1142, QA-217 and QA-264 go from still to **fixed**. Each line names its new row. The totals are now **fixed 10 · still 0 · not-checked 0** (QA-1143, QA-1142, QA-238, QA-217, QA-259, QA-264, QA-220, QA-190, QA-281, QA-254). The evidence is unchanged: `product/qa/reports/2026-12-17-retest-bulk-C/` on main.
* `product/qa/BUGS.md`: three new rows at the top, all Minor, lane forms. Each names its old row:
  * **QA-1366** (Gap, from QA-1142): a period whose start is in the future (2099-01-01) is accepted without a word.
  * **QA-1367** (UX, from QA-217): a form check lists a form field whose only printed caption is "*" as "*" (`api/src/proposals.ts:504`).
  * **QA-1368** (Bug, from QA-264): a who-fills change on a new field stays APPROVED after the field is withdrawn, until the next release (`library-changes.ts:360-365`).
* The numbers are self-assigned: the highest on main is QA-1365, and no open qa PR adds a higher one. The Lead may renumber them.

This PR closes no row: the old rows in `qa/BUGS.md` and `qa/BUGS-CLOSED.md` are untouched, and applying the 10 verdicts stays with the records batch or [#7471](https://github.com/expat-ready/xpatready/pull/7471). No studio file changed after the retest's main 16935cc55d. No code was changed. US$0.

Branch note: #7482 merged before this second push, so the push guard (P-611) refused its branch, and the commit moved here from main.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJpeSS8zPDX6LKWmm6L
