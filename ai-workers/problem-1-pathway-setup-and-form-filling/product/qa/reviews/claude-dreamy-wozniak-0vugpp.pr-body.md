**qa capability R1.106 (AS-1 Express Entry and FSW scores), after #5514**: Lead 43's ask, through the Founder desk. Records plus one qa check; no app code. Main 00a09e699. US$0, live AI off.

**This supersedes #5479**, the earlier R1.106 report. #5479 is Partial, now conflicts, and belongs to another lane. This branch is fresh from main's head.

* **Verdict: Partial. Clause 1 is confirmed and clause 2 is not, on screens.**
* #5514 fixed QA-899..902: `r1106_screens_walk.ts` passed 34/34 on two fresh copies (it was 22/34).
* Answers typed on screen give the cited CRS and FSW points. Age 29 single gives CRS 110 and FSW 12; CLB 9 gives 31 and 6. Every one of the 36 lines carries its page, quote and date.
* **New: QA-906 (Bug, Major).** "abc" as the age is accepted, stored, scored as an earned **0** on FSW Age, and it drops out of Missing answers. The grid facts have no `value_type` (`eligibility.door.ts:114`), so the sheet shows free text. The new check `tests/qa/r1106_answers_walk.ts` gave 12/14 twice; it fails today and passes when fixed.
* **P-339 holds:** walks [47713589715](https://github.com/expat-ready/xpatready/actions/runs/47713589715) gave j_106 PASS 11/0 on main f44d143cf (#5514's merge), and nothing in the area changed since. Works now waits only on QA-906.
* j_106 passed 11/11 on two fresh copies.
* Files:
  * `qa/reports/2026-12-07-capability-R1.106.md`, plus 2 screenshots
  * `qa/CAPABILITIES.md` (the R1.106 row)
  * `qa/clauses.tsv`
  * `qa/BUGS.md` (QA-906)
  * `tests/qa/r1106_answers_walk.ts` and its README line

**Questions for the tech lead:**
1. Close #5479? QA-899..902 are fixed on main and never reached main's BUGS.md.
2. Should QA-906 be fixed by giving the grid facts types and lists, or by reading an unreadable answer as missing?

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowbwWoxYMtbMEH6m7T
