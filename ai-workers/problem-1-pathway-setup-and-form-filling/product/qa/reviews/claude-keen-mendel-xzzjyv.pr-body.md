Title: qa: capability R1.98 — Partial 1/2 on P-916's narrowed text: corporate prospect on screen confirmed (j_98 9/9 ×2), QA-604 closed; employer and contacts do not reach a case (QA-905)

**What and why.** `/qa capability R1.98` for Lead 43 (brief typed in by Founder desk 2, 6 Dec ~23:5x IST), after FO-4c (#5331, the Corporate screens) merged. Scored against the narrowed Done when of **P-916** (founder, 5 Dec): "corporate prospect created and won on screen, employer and contacts carry onto the case"; LMIA casework R1.98a-f stays in Release 1 after 7 Dec and is not scored. Isolated copies of main bf5a63b105 only, live AI off, US$0. Records and one qa check only, no app code.

**Results.**
* `tests/journeys/j_98.ts` on two fresh isolated copies: **9/9, 9/9** (30 Nov: 6/9; W1-W3 now pass on screen).
* `tests/check_fo4c_corporate_browser.ts` twice: **24/24, 24/24**.
* GitHub: walks.yml run [47610375601](https://github.com/expat-ready/xpatready/actions/runs/47610375601) on main d590cf4877 (FO-4c's merge): walk j_98 9 PASS 0 FAIL (P-339). Item-proof 47610375600: detect only (no Completes:).
* Clause 1 **confirmed**. Clause 2 **not**: the won company's client page shows no contacts, and no case can be opened from it (no program on a corporate prospect; the company is pre-filled as "Principal applicant"). New `studio/tests/qa/check_qa905_corporate_case_carry.ts`: 1/4 today, fails until fixed.

**Records.**
* `qa/CAPABILITIES.md` R1.98: Done when narrowed (P-916), Partial, tested bf5a63b1 6 Dec.
* `qa/clauses.tsv`: R1.98 re-split to 2 clauses (1 confirmed, 2 not); `clauses.py check` 0 problems.
* `qa/BUGS.md`: QA-604 closed (→ `history/qa-bugs-closed-2026-12-06-r198.md`); **QA-905** new (Gap · Major, owner runtime, the Lead assigns).
* Report: `qa/reports/2026-12-06-capability-R1.98.md` (+ run logs).

**Bugs:** 0 Blocker · 0 Critical · 1 Major (QA-905, new) · 0 Minor. QA-604 closed.

**Questions for the tech lead** (also as a PR comment): (1) Is clause 2's "case" the LMIA file (CS-98b, after 7 Dec) or any case opened for the won company now (a small runtime row: contacts on the COMPANY client page, a program for a corporate win, a person as principal)? Recommended: the small row now. (2) Was W5 (COMPANY client with its contact by id, API-side) meant to satisfy clause 2 in Lead 23's table?

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovRk4y9R36QcNwdjYM
