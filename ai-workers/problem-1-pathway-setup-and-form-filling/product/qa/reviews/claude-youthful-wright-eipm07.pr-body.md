Title: runtime: R1.97 — AUD-2s: staging's audit archive wired with a 1-day keep-until cap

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
* `tsx --tsconfig api/tsconfig.json tests/check_aud2_s3_archive.ts` is green: **44 passed, 0 failed** (exit 0). Its AUD-2s lines: cap pass (KEEP_DAYS=1 asks now + 1 day, and S3 holds exactly that), cap pass (unset asks ARCHIVE_YEARS, as today), cap fail (1 day + 1 ms or 7 years refused, and no PUT reaches S3), cap fail (adapter caps of 0, 1.5, -1 and 367 refused), setting pass (1 means capped, unset or blank means none) setting fail (0, 1.5, abc, 367 and -1 stop the start-up by the setting's name), and environment pass/fail (PLATFORM_ENVIRONMENT=test requires the cap; production refuses one).
* The real callers, after review round 1 (I1): `check_qa844_chain_anchor` "AUD-2s pass: on an archive capped at 1 day the real anchor writes every head and index entry kept exactly now + 1 day", and `check_pf11c_close` "AUD-2s pass: … the real close asks its copy kept exactly now + 1 day; uncapped (production) ARCHIVE_YEARS (7)".
* Still open after the founder's staging deploy (not provable here: no AWS call): one `head-*.json` in `audit-chain/<chain>/` and no `audit_chain_anchor_off` line.

Mutation: deploy/cdk/lib/service.ts the PLATFORM_AUDIT_ARCHIVE_KEEP_DAYS line removed (staging wired without the cap) -> audit-archive.test.ts "AUD-2c DW3 pass: … AUD-2s: staging is wired with the cap" and "AUD-2s DW3 cap fail …" fail (2 of 15, exit 1)
Mutation: anchor.ts and closure.ts ask a 7-year keep-until again instead of archiveKeepUntil (review round 1, I1) -> check_qa844_chain_anchor "AUD-2s pass: … the real anchor …" (59 passed, 1 failed) and check_pf11c_close "AUD-2s pass: … the real close …" (47 passed, 1 failed), exit 1
Mutation: service-checks.ts archiveCapFindings reads only the first container (review round 1, I2) -> audit-archive.test.ts "AUD-2s DW3 cap fail …" fails (1 of 15, exit 1)
Mutation: write-once/s3.ts the cap refusal in put removed -> check_aud2_s3_archive "AUD-2s cap fail: a keep-until past the cap … is refused … before S3 is called" fails (41 passed, 1 failed, exit 1)

## Checks
* `npm test` (deploy/cdk): exit 0, 237/237.
* `check_aud2_s3_archive.ts`: exit 0, 42/42.
* `run-suites.sh --changed origin/main..HEAD` selected 237 suites, effectively ALL: it matches every file that names `service.ts`. So, per /next §4, I ran only the suites of the files I touched, and the PR's check runs the rest: `check_aud2_s3_archive` exit 0 (44/44), `check_pf11c_close` exit 0 (48/48), `check_qa844_chain_anchor` exit 0 (60/60), `check_aud2c_retention_parity` exit 0 (7/7).
* `graph.mjs --check` exit 0; `count-any.mjs`: 413 explicit any, the same as the base.
* Local `tsc -p api/tsconfig.json` ran out of memory in this cloud container (exit 134, even at 6 GB), so the PR's type check is the proof.
* Pre-existing, not touched: `module-cards.py pr` fails `api/src/MODULE.cases.md: 41 lines, over 40` on main as it is (last changed by FO-8-f1, 3cc759c80). This PR's own card fragment is `api/src/platform/MODULE.rows/AUD-2s.md`.
* No screen changes, so no walk at 1440 px: the change is server settings and infrastructure only. On the demo: nothing visible (local copies leave the bucket unset, as before).

Duplicate check: searched BACKLOG.md (lead/2026-12-05), history/BACKLOG-done-*.md, open PRs, main's code (`PLATFORM_AUDIT_ARCHIVE_KEEP_DAYS`, `keepDays`, `archiveKeepUntil`) and qa/BUGS.md; none.
Docs read: none (no new library API; aws-cdk-lib `addEnvironment` and @aws-sdk/client-s3 `PutObjectCommand` are already used the same way in these files).

Cost: US$0 (no live AI, no AWS call, no deploy; the founder deploys after merge). Context share: about 25% of this session.

## Review round 1 (dbc289e62), each answered
* Reviewer **I1 (Important)**, a test that proved nothing: fixed. The real `AuditChainAnchor` and `FirmClosure` now run against an archive capped at 1 day, and each write is held to exactly now + 1 day (see the Mutation lines).
* Reviewer **I2 (Important)** and breaker **m2 (Minor)**: fixed. `archiveCapFindings` now reads every container of every task definition. It fails a second service container (placed first or second), an archive setting named twice, one given as a secret, and one on the migration task, each with a fail case.
* Reviewer **Nit**: fixed. The repeated literal "1" is gone; the check against `stagingRetentionDays` stays.
* Breaker **m1 (Minor)**: fixed in the app. `auditArchiveOf` refuses to start with PLATFORM_ENVIRONMENT=test and no cap, and with production and a cap, so a task changed outside CDK cannot slip by. A bucket-policy deny on `s3:object-lock-remaining-retention-days` was not added: that is a new bucket rule beyond the row. Question below.
* Breaker **M1 (Major)**: open, a design question for the tech lead (below). It is not fixed here because it changes what counts as tampering on staging.

## Questions
**Question for the tech lead (breaker M1, Major): idle chains on staging would raise false tamper alerts.** Staging's archive removes each object after 2 days (the bucket lifecycle, `expiryDays({days:1})`). The anchor writes a new head only when a chain gets new lines. So a firm with no activity for 2 days loses its head anchor and its index entry. The next run reads "anchored before, but the archive lists none" as a mismatch (anchor.ts `latest()`, and the index check in `run()`). It then raises `audit_chain_break` on that chain and `audit_write_failed` on `platform` every run, and the chain is never anchored again. The breaker reproduced this on a scratch database: after 3 idle days, 6 break alerts, 2 write-failed alerts and no new anchors. Production is not affected (7-year lock, 7 × 366 + 1 day lifecycle).
My recommendation, **(a)**: on a capped archive only (`archive.keepDays` set), treat an anchor or index entry that is missing once its keep window has passed as *expired*, not tampered. Measure the window from `aud_chain_anchor.checked_at`/`anchored_seq`'s last write, keepDays + 1 day. Log `audit_chain_anchor_expired`, verify the chain from genesis and write a fresh head and index entry. A missing anchor inside the window stays a mismatch. Production's rule is unchanged. This is about 40 lines in anchor.ts plus pass/fail lines in check_qa844_chain_anchor, in this PR (anchor.ts is already in the row's touches) or as a follow-up row (AUD-2s2) before the founder deploys staging.
**(b)** Re-put the head before it expires, every keepDays. Rejected: S3 refuses the same key while the object exists (If-None-Match), so this needs per-day keys and doubles the list reads.
**(c)** Lengthen staging's lifecycle only. Rejected: it moves the failure to N idle days rather than removing it.
Until you answer, this PR waits (no label). The open breaker Major blocks Approve.
Also, the row's last line (one `head-*.json` on staging after the founder's deploy) is the founder's deploy step. I recommend reading the staging log once after that deploy, before R1.97 is called Proven. Breaker m1's optional bucket deny on `s3:object-lock-remaining-retention-days` (staging, at most 1 day) is a cheap extra lock: a follow-up row if you want it.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSCPvrtJXFtR5y9LgY
