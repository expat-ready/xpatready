# qa capability R1.97 (clause 3), 7 Dec: scored on the staging archive read (cloud qa lane; Lead 45's ask; Opus 5.5 medium; live AI off; US$0; no AWS call from qa)

**Item:** R1.97 "Tamper-evident audit chain". Last verdict: 6 Dec, main 5b02ea8fa, Partial (clauses 1-2 confirmed, 3 not; `2026-12-06-capability-R1.5-R1.91-R1.97.md`). That report left exactly one thing for clause 3: a read of the staging archive bucket showing `audit-chain/<chain>/head-<seq>.json` objects under COMPLIANCE with a retain-until date.

**Verdict: Works, 3 of 3 clauses.** Clause 3 is confirmed on the founder's CloudShell read of 7 Dec 02:18:52 UTC (`qa/evidence/2026-12-07-R1.97-staging-archive-proof.md`). Clauses 1-2 are re-proved green on GitHub's runners on main (P-339).

## Clauses (clauses.tsv)
| # | Clause | Status | Evidence |
|---|---|---|---|
| 1 | Each line holds the hash of the one before | confirmed | 6 Dec (twice locally); nightly 47732223162 on main e7b743b480: `check_aud1c_chain.ts` PASS 43/0 (shard 5, job 146344016889) |
| 2 | a changed or removed line is detected by the check | confirmed | 6 Dec; nightly 47732223162: `check_aud1c_checker.ts` PASS 44/0 (shard 4, job 146344017130), `check_qa844_chain_anchor.ts` PASS 65/0 (shard 13, job 146344017301) |
| 3 | the daily export lands in S3 Object Lock in ca-central-1 | **confirmed** | staging bucket xr-staging-auditarchivebucketdb93ad31-omj9vfprnk96: 3 anchors (platform seq 184; two firm chains seq 21) written 02:15:21 by the :15 run; the one read shows COMPLIANCE until 2026-12-08T02:15:20Z (staging's 1 day); 0 `audit_chain_anchor_off` since 01:57 UTC. Lock refusals proved live 5 Dec (`2026-12-05-R1.97-object-lock-live-proof.md`) |

What qa checked against the code (main a09207351e; the audit chain code is unchanged since e7b743b480): the key shape is `anchorKey` (`api/src/platform/audit/chain/anchor.ts:88`, 19-digit seq); the 160 and 187 byte sizes fit `anchorBytes` (27 bytes = a 36-character UUID key in place of "platform", one digit fewer in the seq); `audit_chain_anchor_off` is logged on every run while no archive is bound (`anchor.ts:140`), so 0 events means it is bound; the stack is pinned to ca-central-1 (`deploy/cdk/lib/audit-archive.ts:2`, the deploy-synth region guard).

**Reading of clause 3:** "the daily export" is read as the archive's write-once hash record, as the 6 Dec score set it: the anchor job writes each chain head, the record the checker compares against (`verify.ts:11`). If the founder means a separate full daily dump of the audit lines, that is not built and would be a new row (Question 2).

## P-339 (GitHub, main)
Nightly run [47732223162](https://github.com/expat-ready/xpatready/actions/runs/47732223162) on main e7b743b480: all three R1.97 suites green (above). That run's other reds are not R1.97's: shard 23 `check_fo4p2b_prospect_activity_browser.ts` (PA6, focus after save), and walks batch 1. The live clause is the deployed stack's own run, which counts as on R1.15 (Lead 34).

## Bugs: 0 Blocker · 0 Critical · 0 Major · 0 Minor. No new rows.

## What qa could not do
- No AWS read of its own (founder's console; this lane has no AWS access). Retention was read for 1 of the 3 objects; the other two share the bucket's default lock and the same write.
- Object contents (the hashes) were not read; clauses 1-2's suites prove the hash and the check.

## Questions for the tech lead
1. **No journey file for R1.97.** With the row at Works, the nightly walks list R1.97 as "FAIL: no journey (P-405)" (it is not in `NO_JOURNEY_YET`, which only shrinks). Recommended: a small `tests/journeys/j_97.ts` (API and database only: write lines, run the anchor job against fake S3, change one line, checker alerts), which qa can write on its next round if you agree.
2. Is "the daily export" the chain-head anchor (as scored), or a full daily dump of the audit lines?

## Suggestions
- Proof bucket cleanup is due today (7 Dec): `bash proof/cleanup-proof.sh` in CloudShell. *Later · Scaffolding.*
