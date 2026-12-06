qa: capability R1.15 — Works (4/4) on the founder's live secrets check, staging, d5cccb8e74

**qa capability R1.15 (Secrets in a managed store), assigned by Lead 34 via the desk, 6 Dec ~08:0x IST.** Report: `product/qa/reports/2026-12-06-capability-R1.15.md`. Evidence, kept word for word: `product/qa/evidence/2026-12-06-R1.15-secrets-live-check-staging.md`.

* **R1.15: Partial 1/4 → Works 4/4.** The founder ran `secrets-live-check.ts --stage staging` in CloudShell on 6 Dec at 01:50:04Z: exit 0, S1-S8 8/8 PASS, on commit **d5cccb8e74** (main's head when scored), image **sha256:a320868a390b63298d65c7244aa0804557ff0a62f3df20ef453743c5def3556d**, task definition xrstagingAppTask7031B6E4:13. P-339: a run on the deployed stack counts (Lead 34).
  * c1: the store only (S1, S3, S8).
  * c2: no value in the image (S4), the logs (S5), the environment (S1), or the repository (the push guard and pre-push).
  * c3: a missing secret stops start-up naming it, never its value (S6, live).
  * c4: firms' keys sealed. S7 finds no row in a non-sealed format; the sealing itself is proved by pf24 and pf8s. Staging holds no firm key yet, as the report says.
* qa did not run the check itself (no AWS from this copy); the score rests on the founder's output, as relayed.

Bugs: 0 new, none open on R1.15.

Records only: qa/CAPABILITIES.md, qa/clauses.tsv, the report, the evidence file.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiPrXHjs4Eo56F477bg
