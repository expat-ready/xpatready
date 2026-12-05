**What.** qa capability R1.58 (trust or operating on every payment; per-client ledger; "to move" list) re-scored on main **2b1e76269**, the merge of #4888 (FO-7m, the monthly trust check). Started by the Founder desk for Lead 29. Records and qa checks only.

**Verdict: Works (was Partial), P-339.** Every part is on main. All four clauses confirmed. The row's pack is green on main's head on GitHub's runners: walks [47519803486](https://github.com/expat-ready/xpatready/actions/runs/47519803486), job 145673452046 "walk j_58", 25/25 (push run on 2b1e76269, the configured checkpoint loaded).

**Evidence, fresh isolated copies, twice each** (live AI off, `PLATFORM_IDENTITY=local`, US$0):
- j_58: 25/25.
- `check_fo7s3b_tomove_browser`: 32/32.
- `check_fo7m_monthly_check`: 35/35. `check_fo7m_monthly_check_browser`: 16/16.
- `check_fo7mv_move_list`: 45/45. `check_fo7t_to_move`: 49/49.
- New qa probes `tests/qa/check_r158_fo7m_probes.ts`: 9/9. They cover roles, ten wrong inputs, the note rule, a non-English note, two saves at once, insert-only rows, paging and the CSV.
- New person walk `tests/qa/check_r158_fo7m_person.ts`: 6/8. The two 400 px steps fail, both on QA-872.
- Outputs are in `qa/reports/2026-12-05-qa58/`.

**Bugs:** 0 Blocker · 0 Critical · 0 Major · 1 Minor. **QA-872** (UX, new): below 768 px, Saved checks hides the Note column, so a red difference has no reason on a phone. It does not hold the Works verdict.

**Duplicate check:** no open qa PR for R1.58 (searched 5 Dec ~12:3x UTC).

**Question for the tech lead:** two checks for the same currency and statement date both save. I scored this as by design. See the report.

Report: `qa/reports/2026-12-05-capability-R1.58.md`.

Done when: R1.58 is Works in `qa/CAPABILITIES.md` with the run id; its four clauses are confirmed in `qa/clauses.tsv` (`clauses.py check`: 0 problems); QA-872 is in `qa/BUGS.md`; ci and pr-rules are green.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiTmyJ6s8sG7BL7dWRE
