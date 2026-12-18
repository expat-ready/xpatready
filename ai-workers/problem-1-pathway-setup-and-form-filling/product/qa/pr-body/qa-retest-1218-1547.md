Records only (qa: `qa/BUGS.md`, `qa/BUGS-CLOSED.md`, a report and three qa checks under `studio/tests/qa/`). No app code. Live AI off, US$0. The Lead labels it.

**qa after-merge retest QA-RETEST-1218** (Lead 19; the founder's "Yes, all four now"), run on main f423401701, isolated copies only, 1440 and 390 px, twice. Report: `ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/reports/after-merge-2026-12-18-1547.md`.

* **Closed (moved to BUGS-CLOSED.md):** QA-1340 and QA-1341 (#7491; the row check 99/99 twice, qa walk 52/52 twice), QA-1363 (#7473; 12/12 twice, Owner and Staff), QA-358 (#7693; passes in 4 runs).
* **Kept open, with evidence:** QA-360 (part 1 fixed; part 2, the masked address, was not fixed by #7693), QA-407 (the case page is fixed; the prospect page still says "Times in Toronto time." over browser-zone times).
* **New:** QA-1471, Minor (test pack): `check_bug_batch_a_browser.cjs` BR-10 line fails under load.
* **Capability count:** `qa/CAPABILITIES.md` has 110 R1 rows, all Works (the founder's 110). The tracker's 109 leaves out **R1.98**, which is Partial by R1.98-REOPEN (#7366). The command and its output are in the report.

Bugs: 0 Blocker · 0 Critical · 0 Major · 1 Minor new. Four questions for the tech lead are in the report and as comments.

Earlier branch `claude/qa-retest-1218-1520` opened #7733 from its "in progress" commit, and #7733 merged by itself. This PR replaces that placeholder.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJokZWjBYdkTeKBrSXY
