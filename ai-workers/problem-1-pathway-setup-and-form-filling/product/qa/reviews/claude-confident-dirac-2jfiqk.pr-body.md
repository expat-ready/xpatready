Title: qa: after-merge #6350 — staging S1-S8 recorded as Not walked (blocked: not deployed), per Lead 98 on #6371

## Explainer
A follow-up to #6371 (merged), carrying the tech lead's answer there (Lead 98, 21:52 IST). Records only. US$0.

* The qa report `product/qa/reports/2026-12-10-after-merge-6350-R1.5-step-up.md`: staging steps S1-S8 change from "FAIL (not walked)" to **"Not walked (blocked: not deployed)"**. The Lead's answer is added: after the founder's CloudShell deploy (main at or after 6076ff2fb, and after #6349 for S7-S8), the desk or the founder walks S1-S8 in their own browser and commits screenshots or a recording, and qa scores the walk from those. Cloud lanes get no staging host allowance and no stored TOTP secret. The local 14/14 (run twice) stands as proof of the code.
* `product/qa/CAPABILITIES.md` R1.5: the same wording in the row's newest note. Status unchanged (Partial, 4 of 5 clauses); `qa/clauses.tsv` is unchanged.

Done when: each walk step has a PASS, FAIL or Not walked line with its evidence in the qa report, worded as Lead 98 ruled, and this PR's checks pass.
Duplicate check: origin/main 489b8d90c (holds #6371); no other open PR edits this report.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJoJBztiwppawbQ5vie
