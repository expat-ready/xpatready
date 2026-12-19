qa: retest of fixed rows (b), 19 Dec — 7 closed by screens (QA-1304, 873, 368, 436, 847, 800, 353), QA-435 narrowed, new QA-1540

**What.** qa QA-RETEST-FIXED, second branch, for Lead 21 (answers on #7858): the 12 rule-proven screen rows walked by screens, each twice on fresh isolated copies, on main b19227a271. Report: `product/qa/reports/after-merge-2026-12-19-0850.md`. New walks: `prototype/studio/tests/qa/walk_retest_qa800_qa435_1219.cjs`, `walk_retest_qa429_1219.cjs`, `walk_retest_qa1251_1219.cjs`.

**This branch holds #7858's commits** (merged in, so the two PRs do not conflict on `qa/BUGS.md`); once #7858 merges, this PR's own change is round 5 only.

**Results.**
* **Closed:** QA-1304 (the tech lead's ruling, on the 19 Dec runs), QA-873, QA-368, QA-436, QA-847, QA-800, QA-353.
* **Open:** QA-435 (narrowed: the regulatory body's raw values on the Agent view); QA-429, QA-1251, QA-213, QA-243, QA-1212 not walked (state on no copy, or the walk unfinished); QA-386 marked unreachable.
* **New:** QA-1540 (Bug · Minor): `check_c616_privacy_browser.cjs` red once of two runs on one line.
* #7858's red CI fixed on its branch (57655fae3a: suite-exit and eslint in two qa walks).

**Hand-over.** The 13 rows not reached and the 6 walks owed are listed in the report (context limit, P-218).

**Question for the tech lead.** QA-213, QA-243, QA-1212: close on the rule check, or name a copy that holds their state (report).

Item: none (qa). Cost: US$0, live AI off, never :4400, no app code.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiRAa1jUW2nZa89eziH
