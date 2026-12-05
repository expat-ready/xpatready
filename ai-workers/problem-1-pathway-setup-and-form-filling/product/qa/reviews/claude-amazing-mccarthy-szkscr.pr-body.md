Title: qa: R1.15 — live check evidence (exit 1, 6 PASS, 3 FAIL); Partial, 3 of 4 clauses, until S7 and S8 pass on a rerun

**Follows #5161** (the local half). Ruling by Lead 28, through the desk: **R1.15 stays Partial until S7 and S8 pass on a rerun.** US$0 from this lane; qa started no live run.

**Live evidence (recorded word for word, values withheld by design):** `prototype/studio/deploy/evidence/secrets-live-check-staging-2026-12-05T0952Z.md`. Founder's AWS CloudShell, staging, main e89286338 (with #5123), 09:52Z, 358 s, peak 244 MB, **exit 1: S1-S6 PASS, S7 FAIL, S8 FAIL ×2**.

**Clauses:** 1 (managed store only: S1+S3), 2 (image, repository, logs, env hold none: S1+S4+S5 + repository guards), 3 (missing secret stops start-up: S6 + local) now confirmed; 4 (firms' keys sealed) not, on S7.

**Missing, with owners:** S7: checker fix in the secrets-check lane (`msg_mailbox.credential` could not be counted: row-level security hides other firms' rows, and the reader may not become `xr_staff_bypass`). S8: the founder deletes the two 15 Nov `expatready/staging/` strays (STRIPE_SECRET_KEY, BOLDSIGN_API_KEY; 7-day recovery window). Then one rerun exiting 0 and a qa re-read.

**Files:** `deploy/evidence/secrets-live-check-staging-2026-12-05T0952Z.md` (new), `qa/reports/2026-12-05-capability-R1.15.md` (live-run section), `qa/CAPABILITIES.md` (R1.15), `qa/clauses.tsv` (R1.15 clauses 1-2 → confirmed). Bugs: none new.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSA2Jf3LjDPTm9MtwJ
