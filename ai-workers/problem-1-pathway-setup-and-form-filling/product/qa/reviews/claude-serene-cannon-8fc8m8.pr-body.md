qa: capability R1.114 — Works on main 30f609db4 (walks 47555957655 j_114 14/0; re-run 14/14 twice here)

**qa capability R1.114 (platform banner), re-scored for Lead 31 on main's head 30f609db4 (#5236 merged: j_114 walks Dismiss). Live AI off, US$0.**

**Verdict: Works (was Not built), P-339.**
* P-339 run, on GitHub's runners: walks.yml run 47555957655 on 30f609db4, job 145786201148, `walk j_114` 14 PASS, 0 FAIL. Lead 31 named this as the first green j_114 walk on main's head that includes #5236.
* Independent re-run: `walk.mjs j_114` on two fresh isolated copies at 30f609db4, 14 PASS, 0 FAIL twice.
* Earlier evidence on 5ec22dd86, kept in the report: the three PF-114 suites green twice, and qa's 14-step probe green three times.

**Records**
* `qa/CAPABILITIES.md` R1.114: Works, 30f609db 5 Dec, J j_114.
* `qa/clauses.tsv`: clauses 1 and 2 confirmed (`clauses.py check`: 0 problems).
* `qa/built/PF-114.md`: removed (re-scored).
* Report: `qa/reports/2026-12-05-capability-R1.114-depth.md`, with a re-score section added.

**Bugs:** none new. QA-873 (UX, Minor, History of a cancelled scheduled banner) stays open; it is not a clause.

**Duplicate:** expat-ready/xpatready#5217 (another qa lane) is still open and writes the same row and clauses, so it will conflict. Question for the tech lead: close #5217 as superseded? Its j_114 is already on main.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQwxym7Wx9KjQARwCY
