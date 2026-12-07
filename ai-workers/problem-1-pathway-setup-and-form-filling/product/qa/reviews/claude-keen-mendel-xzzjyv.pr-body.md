Title: qa: capability R1.97 — Works 3/3: clause 3 confirmed on the staging archive read (3 anchors under COMPLIANCE, 0 anchor-off); c1-c2 green in nightly 47732223162

**What and why.** `/qa capability R1.97` for Lead 45. Clause 3 is "the daily export lands in S3 Object Lock in ca-central-1". It is scored on the founder's CloudShell read of 7 Dec 02:18:52 UTC, taken after AWS step 3. Records only, no app code. Live AI off, US$0; qa made no AWS call.

**Results.**
* New `qa/evidence/2026-12-07-R1.97-staging-archive-proof.md`. It records three things:
  * the three chain-head anchors in xr-staging-auditarchivebucketdb93ad31-omj9vfprnk96, written 02:15:21;
  * COMPLIANCE retention until 2026-12-08T02:15:20Z, staging's 1 day;
  * 0 `audit_chain_anchor_off` events since 01:57 UTC.

  It is read against `anchor.ts`: the key shape matches, the byte sizes match, and the off-log means the archive is bound. The stack is pinned to ca-central-1.
* P-339: nightly [47732223162](https://github.com/expat-ready/xpatready/actions/runs/47732223162) on main e7b743b480. `check_aud1c_chain` 43/0, `check_aud1c_checker` 44/0, `check_qa844_chain_anchor` 65/0. The audit chain code is unchanged up to main a09207351e.
* `qa/CAPABILITIES.md` R1.97: **Partial → Works**. `qa/clauses.tsv`: 3 of 3 confirmed; `clauses.py check` reports 0 problems. Report: `qa/reports/2026-12-07-capability-R1.97.md`.

**Bugs:** 0 Blocker · 0 Critical · 0 Major · 0 Minor.

**Questions for the tech lead** (in the report):
1. R1.97 has no `j_97`, so the nightly walks will list it as "no journey" (P-405). Recommended: qa writes an API/database `j_97` next round.
2. Does "the daily export" mean the chain-head anchor, as scored here, or a full daily dump of the audit lines?

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovRk4y9R36QcNwdjYM
