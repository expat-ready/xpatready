qa capability R1.52 re-score on main 9cbf6e8dd, on Lead 89's answers (P-987).

**Verdict: Works (was Partial 2/3).**
- **Done when reworded** (Lead 89, P-987): "A connected mailbox sends from the staff address and files replies on the record; no SMS anywhere (WhatsApp: Release 2, P-987)". Both clauses are confirmed, and `clauses.tsv` was reseeded.
- **Pack line added**: `tests/qa/check_qa_r152_walk.ts` plus the 8 mailbox suites.
- **GitHub's runners (P-339)**: the 8 suites passed in ci main-smoke 48342214594 on c084c48b8, which ran the same app code as 9cbf6e8dd (only this lane's qa walk changed in between).
- **Walk**: 17/17, twice, on 9cbf6e8dd, with Copilot's four tightened checks from #6161. The 8 suites rerun here are also green.
- **Open findings**: QA-1061 only (UX Minor), no Major.
- Report: `product/qa/reports/2026-12-09-capability-R1.52-works.md`

Records and the qa walk check only.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJsBVHTRVsQ585pMMum
