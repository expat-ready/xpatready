Title: qa: capability R1.15 — Partial (1 of 4 clauses); S1-S8 live proof waits on AWS (PF-8, today's window)

**Run:** `/qa capability R1.15`, started by the desk for Lead 27; main 19f1c0d39f (app tree = e892863384's). US$0, no AWS call, no live run started.

**Verdict: Partial.** PF-8s parts 1-3 are all on main. Local half green twice: `check_pf8s_sealed_stores.ts` 39/39 ×2 (own scratch DB each run), `check_pf24_secrets.ts` 84/84 ×2, CDK `secrets-proof.test.ts` 20/20 ×2, CDK `npm test` 233/233; `deploy-synth` green on main (47507061534). A real start (`deploy/container-entry.mjs`, production, one planted value) exits 1 naming the missing settings, value shown 0 times.

**Clauses:** 3 confirmed (a missing secret stops start-up naming it, never its value). 1 (managed store only), 2 (image, logs, env hold none; repository part is green) and 4 (firms' keys sealed) wait on the live check's S1+S3, S4+S5 and S7.

**The run that proves them:** `node bin/secrets-live-check.ts --stage staging` from `prototype/studio/deploy/cdk` on main ≥ e892863384 under the founder's AWS session, exit 0, with `deploy/evidence/secrets-live-check-staging-2026-12-05.md` committed. None on GitHub yet.

**Question for the Lead:** the desk's CloudShell run on e89286338 — exit code and evidence file? (The message to Lead 27 was refused: a cloud session may not message a Mac session.) If exit 0, commit the file and send `/qa capability R1.15` for the re-read.

**Bugs:** none new. **Files:** `qa/reports/2026-12-05-capability-R1.15.md`, `qa/CAPABILITIES.md` (R1.15), `qa/clauses.tsv` (R1.15 ×4).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSA2Jf3LjDPTm9MtwJ
