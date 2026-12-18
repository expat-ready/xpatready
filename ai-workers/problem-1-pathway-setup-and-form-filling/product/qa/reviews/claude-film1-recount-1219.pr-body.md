Title: records: FILM1-RECOUNT (R1.80) — the night watch: FILM-1-READY 10 of 30 on main 6182d114 (line 3 back to red)

Records only: one new audit file and this body. No app code, no tools, no workflows. US$0, no paid call, nothing dispatched.

**What.** `ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/audits/film1-ready-2026-12-19.md` has all 30 FILM-1-READY lines, each read again on main. Nothing is carried over from the 17 Dec count. It keeps the 17 Dec rule: green only when the line is true on main and a link proves it, and a merge alone is not proof when the line asks for a run, a match or a proof.

Version 1 (11 of 30, main 05a5c7bc13) merged as #7796. **This PR carries the night watch. Count now (version 2, main 6182d114): 10 of 30.** Line 3 is red again: the roles sweep merged in #7798 still sees QA-1340 on main 05a5c7bc13 on a local copy, while #7756's retest closed it. The Lead rules which copy counts (question 4 in the file). If the founder does not count a qa report in an open PR (#7756, line 10), it is 9 of 30. Each row has its verdict, proof link, what is missing, who can clear it and whether that can happen before Sun 20 Dec 14:00 IST. The file also lists what the Maple & Harbour set-up on 19 Dec would move (lines 15, 19, 27 and 28 to green, so 14 of 30), and four questions, each with a recommendation.

**Night watch.** I fetch every 30 minutes until 07:30 IST and recheck only the lines a merge or the nightly run touches. Every change is a new row in the file's watch table. The final version names its time and main's sha.

Duplicate check: on main 05a5c7bc13 at 20:34 IST, the only count is `qa/audits/film1-ready-2026-12-17.md`. No branch is named for a newer one, and none of the 63 open PRs is a recount.

Done when: all 30 lines have a verdict with a link or a named gap, the count equals the green rows, check-docs exits 0, and the final version is pushed by 07:30 IST.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiU67DNSUThuSPahbUL
