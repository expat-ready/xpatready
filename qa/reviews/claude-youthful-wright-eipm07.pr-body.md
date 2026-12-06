Changed shared contract: `ports/audit-archive.ts` gains one optional, read-only field, `keepDays?: number | null` (the archive's keep cap). It is optional, so the fake and every caller stay valid unchanged. No migration.

## Explainer
What changed: staging can now write the audit chain's head to its locked archive. The app limits how long each object is locked to the number of days staging's bucket keeps it (1 day). It refuses a longer lock before calling S3. Production is unchanged: no limit, 7 years.
Why: R1.97 (audit archive). Every staging run logged `audit_chain_anchor_off "PLATFORM_AUDIT_ARCHIVE_BUCKET unset"`, so R1.97 could not be proven on staging. Staging was left unwired on purpose: the app asked for a 7-year lock, and staging must never lock test lines for 7 years (Lead 61's ruling on #1875).
What could break: (1) On staging, PF-11c's firm close and the chain anchor now really write to the archive, each copy locked 1 day. (2) If `PLATFORM_AUDIT_ARCHIVE_KEEP_DAYS` is malformed (0, not a whole number, over 366), the start-up stops and names the setting. (3) Production's template does not change (the edge hash test proves it). Production must never get `KEEP_DAYS`, and a CDK check fails if it does.

## What and why
Row **AUD-2s** (runtime; audit archive on staging, R1.97), from BACKLOG.md on `lead/2026-12-05` (Lead 35, 6 Dec).
* **The app (cap):** `S3AuditArchive` takes `keepDays` (1 to 366 whole days). `auditArchiveOf` reads it from `PLATFORM_AUDIT_ARCHIVE_KEEP_DAYS` (unset or blank means no cap). With a cap, `put` refuses a keep-until date past now + keepDays with a `RangeError` that names the setting, and S3 is never called. Every archive put asks for its date through one helper, `archiveKeepUntil(archive, now)` in `firm-closure/closure.ts`: the cap in days when the archive has one, otherwise `ARCHIVE_YEARS` (7) as today. Both callers use it, the chain anchor (`anchor.ts`, the head and the index) and PF-11c's close copy, so neither asks a capped archive for 7 years.
* **CDK (wiring):** `estate.ts` passes the archive to both stages' services. `service.ts` adds `PLATFORM_AUDIT_ARCHIVE_BUCKET` and `_REGION` plus the archive's exact grants (`grantArchiveWrite`), as production already had. An archive kept in days (staging, `stagingRetentionDays` = 1) also gets `PLATFORM_AUDIT_ARCHIVE_KEEP_DAYS` with that same number. The cap comes from the bucket's own retention, so the two cannot drift apart. Production's archive is kept in years and gets no `KEEP_DAYS`.
* **The check:** a new `archiveCapFindings(t)` in `lib/service-checks.ts` checks the service task. It must name the stack's one archive bucket and ca-central-1. A bucket kept in days needs `KEEP_DAYS` equal to those days. A bucket kept in years must have no `KEEP_DAYS`. The migration task must carry no archive setting.
* **Hash re-stamp (PF-8cf "nothing else moves", `test/edge.test.ts`):** xr-staging's two hashes (domain and F3 modes) are re-stamped. I compared the synthesized templates resource by resource against main d5cccb8e7. Only three xr-staging resources change: the service task definition (+3 settings, every other container field equal), the task role's default policy (+ the four archive grants) and the archive bucket policy (+ its `OnlyTheTaskRoleWrites` deny). Production and both copy stacks hash as before. This follows AUD-2c's own re-stamp.

## Plan
1. Adapter cap, setting and helper; anchor and closure call the helper (done). 2. CDK wiring and `archiveCapFindings` (done). 3. DW3 flipped plus the fail case; check_aud2_s3_archive cap lines (done). 4. Mutations (done). 5. Opus reviewer plus the breaker (infra and permissions, P-303) on the exact head.

## Done when; stop after 3 tries on any one check
* `npm test` in `deploy/cdk` is green: **237 pass, 0 fail** (exit 0). It includes `AUD-2c DW3 pass: … AUD-2s: staging is wired with the cap` and `AUD-2s DW3 cap fail: staging wired without the cap (a 7-year lock on test lines), with another cap, production given a cap, or a stage's bucket or region unnamed, is caught`.
* `tsx --tsconfig api/tsconfig.json tests/check_aud2_s3_archive.ts` is green: **42 passed, 0 failed** (exit 0). Its AUD-2s lines: cap pass (KEEP_DAYS=1 asks now + 1 day, and S3 holds exactly that), cap pass (unset asks ARCHIVE_YEARS, as today), cap fail (1 day + 1 ms or 7 years refused, and no PUT reaches S3), cap fail (adapter caps of 0, 1.5, -1 and 367 refused), setting pass (1 means capped, unset or blank means none) and setting fail (0, 1.5, abc, 367 and -1 stop the start-up by the setting's name).
* Still open after the founder's staging deploy (not provable here: no AWS call): one `head-*.json` in `audit-chain/<chain>/` and no `audit_chain_anchor_off` line.

Mutation: deploy/cdk/lib/service.ts the PLATFORM_AUDIT_ARCHIVE_KEEP_DAYS line removed (staging wired without the cap) -> audit-archive.test.ts "AUD-2c DW3 pass: … AUD-2s: staging is wired with the cap" and "AUD-2s DW3 cap fail …" fail (2 of 15, exit 1)
Mutation: write-once/s3.ts the cap refusal in put removed -> check_aud2_s3_archive "AUD-2s cap fail: a keep-until past the cap … is refused … before S3 is called" fails (41 passed, 1 failed, exit 1)

## Checks
* `npm test` (deploy/cdk): exit 0, 237/237.
* `check_aud2_s3_archive.ts`: exit 0, 42/42.
* `run-suites.sh --changed origin/main..HEAD` selected 237 suites, effectively ALL: it matches every file that names `service.ts`. So, per /next §4, I ran only the suites of the files I touched, and the PR's check runs the rest: `check_aud2_s3_archive` exit 0 (42/42), `check_pf11c_close` exit 0 (47/47), `check_qa844_chain_anchor` exit 0 (59/59), `check_aud2c_retention_parity` exit 0 (7/7).
* `graph.mjs --check` exit 0; `count-any.mjs`: 413 explicit any, the same as the base.
* Local `tsc -p api/tsconfig.json` ran out of memory in this cloud container (exit 134, even at 6 GB), so the PR's type check is the proof.
* Pre-existing, not touched: `module-cards.py pr` fails `api/src/MODULE.cases.md: 41 lines, over 40` on main as it is (last changed by FO-8-f1, 3cc759c80). This PR's own card fragment is `api/src/platform/MODULE.rows/AUD-2s.md`.
* No screen changes, so no walk at 1440 px: the change is server settings and infrastructure only. On the demo: nothing visible (local copies leave the bucket unset, as before).

Duplicate check: searched BACKLOG.md (lead/2026-12-05), history/BACKLOG-done-*.md, open PRs, main's code (`PLATFORM_AUDIT_ARCHIVE_KEEP_DAYS`, `keepDays`, `archiveKeepUntil`) and qa/BUGS.md; none.
Docs read: none (no new library API; aws-cdk-lib `addEnvironment` and @aws-sdk/client-s3 `PutObjectCommand` are already used the same way in these files).

Cost: US$0 (no live AI, no AWS call, no deploy; the founder deploys after merge). Context share: about 25% of this session.

## Questions
None. The row's last line (one `head-*.json` on staging after the founder's deploy) is the founder's deploy step. I recommend reading the staging log once after that deploy before R1.97 is called Proven.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSCPvrtJXFtR5y9LgY
