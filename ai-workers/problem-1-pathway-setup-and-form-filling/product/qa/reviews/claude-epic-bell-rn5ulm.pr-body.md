Title: qa: capability R1.116 — parts missing: PF-116 part 2 (screens); part 1 server 34/34 on #4960; clauses 0/3, no verdict (P-606)

**Run:** `/qa capability R1.116`, cloud qa lane, started by the desk for Lead 31 (6 Dec brief). Main head 490190005 (merge of #4960, PF-116 part 1). Live AI off, US$0. Records only.

**Verdict:** no verdict (P-606). **Parts missing: PF-116 part 2 (screens)**: the "Stay signed in" warning, the sign-in card's idle and 12-hour words, and the Owner's Auto-logout form on `/system/security`. None of these is on main; the desk says part 2 is being built in its own lane (browser check 37/37 there).

**What part 1 gives (CI, not my run):** `check_pf116_staff_timeout.ts` passed 34 of 34 on #4960's head (pr-suites run 47556304699). The server signs staff out at 60:01 idle and at 12:00:01, keeps the policy on in production, and versions it through PF-115's registry.

**Records:**
- `qa/CAPABILITIES.md` R1.116: Not built → Partial, tested on 490190005, parts missing named.
- `qa/clauses.tsv` R1.116 clauses 1-3 stay `not`, now with evidence, commit and date.
- Report: `qa/reports/2026-12-05-capability-R1.116.md`.

**Bugs:** 0 new. **Coverage:** not measured; this cloud copy has no PostgreSQL 18.
**Desk's answers (6 Dec):** part 2 is in its own lane; the idle sign-out card is part of its screens, so no Gap row. No defect found in part 1, so no BUGS.md row.

Duplicate check: no open qa PR covers R1.116.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiTgSvKoK3TUksPdPtn
