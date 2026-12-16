qa: capability R1.98 — Works, both P-916 clauses: j_98 12/12 ×3 with FO-98c's W6, QA-905 re-test 5/5, walks 47753619776; QA-905 closed

**qa capability R1.98 (Lane Q-98; Founder desk 3 for Lead 51), cloud qa lane, Opus 5.5 medium. Live AI off, US$0.** Records and qa's own check only. No app code.

Duplicate check: fresh origin/main b996ab6920 (7 Dec ~16:0x IST). No open PR re-scores R1.98; QA-905 is the only open bug on R1.98.

## Verdict
**Partial (1 of 2) → Works.** FO-98c (#5592) merged as c9c5bcc603, the last part.

| Run | Result |
|---|---|
| j_98 on fresh isolated copies of b996ab6920 (qa_r98a, qa_r98b, qa_r98d) | 12/12 each (W6: contacts on the client page, program and a contact as principal, the case's Client line "<company> (employer) · Contacts: …") |
| `tests/qa/check_qa905_corporate_case_carry.ts` (rewritten for FO-98c) | 5/5 at 1440 (runs 1, 3) and at 400, 1024, 1440 px (run 2) |
| `tests/check_fo98c_company_case_browser.ts` (qa_r98c) | 38/38 |
| GitHub walks [47753619776](https://github.com/expat-ready/xpatready/actions/runs/47753619776) (push on main c9c5bcc603, FO-98c's merge), job 146412004174 | j_98 12 PASS 0 FAIL |

* Clause 1 "A corporate prospect with company and contacts is created and won on screen": confirmed (again).
* Clause 2 "employer and contacts carry onto the case": confirmed. QA-905 closed (a, b and c each hold).
* P-339: the GitHub walk is on main at FO-98c's merge; main has since moved 246 commits. qa's local runs are on b996ab6920 itself. A head walk is staged for the Lead (`qa/reviews/claude-intelligent-babbage-n7q0f7.pr-comments.md`); a red result sends the row to `qa/REGRESSION-HELD.md`.

## Changes
* `product/qa/CAPABILITIES.md`: the R1.98 row only. `product/qa/clauses.tsv`: R1.98's two lines (confirmed, b996ab6920).
* `product/qa/BUGS.md`: QA-905 removed; moved whole to `product/history/qa-bugs-closed-2026-12-07-r198.md`. `product/qa/built/FO-98c.md` removed (P-221).
* `product/qa/reports/2026-12-07-capability-R1.98.md` and its run outputs.
* `prototype/studio/tests/qa/check_qa905_corporate_case_carry.ts` rewritten (FO-98c's card needs a program and a principal; W6 opens the case, so the check follows the client page's Cases link); indexed in `tests/qa/README.md`.

## Questions for the Lead
1. Post `/run walks j_98` (staged) for a walk on main's head.
2. FO-98c's concept Questions 1-3 were built on (a) each; qa tested those. Say if any changes.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKotTcP2nrvc2XTr4gAe
