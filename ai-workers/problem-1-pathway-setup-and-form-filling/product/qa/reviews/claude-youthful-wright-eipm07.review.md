# Review: AUD-2s (runtime; R1.97, the audit archive on staging), round 1

Branch `claude/youthful-wright-eipm07`, reviewed at **dbc289e629598f357a16b1e85d0e37d798244e22** (diff `git diff origin/main...dbc289e629`, base d5cccb8e7). A later commit, 2f59b3343f, changes only the PR body. Risky path: infrastructure and permissions (REVIEW.md §5). This is not a screen, so no journey score applies.

**2 Important, 1 Nit, 0 Pre-existing**

## What I ran (US$0, no AWS, no network)
* `deploy/cdk`: `npm test` gave 237 pass, 0 fail.
* `tsx --tsconfig api/tsconfig.json tests/<check>.ts` results: check_aud2_s3_archive 42/0, check_pf11c_close 47/0, check_qa844_chain_anchor 59/0, check_aud2c_retention_parity 7/7.
* The PR's two stated mutations, rerun by me:
  * Removing the KEEP_DAYS line in service.ts makes DW3 pass and the AUD-2s cap fail test fail (2 of 15, as claimed).
  * Removing the cap refusal in s3.ts gives 41 passed, 1 failed (as claimed).
* **The "only three staging resources change" claim holds.** I synthesized every stack at base d5cccb8e7 and at the head, in domain mode and in F3 mode (`xr:domain=none` plus a cert ARN), and compared them resource by resource. Only three resources differ, all in xr-staging, and they are the same in both modes:
  * `AppTask786C7957` (the task definition) gains three settings: BUCKET = `Ref AuditArchiveBucket`, REGION = ca-central-1 and KEEP_DAYS = "1". Every other container field is byte-equal, and the task still has one container.
  * `AppTaskTaskRoleDefaultPolicy` gains exactly the four archive statements (put/get/retention on `bucket/*`, list on the bucket, the KMS calls through S3 only, and the deny list). Nothing is removed.
  * `AuditArchiveBucketPolicy` gains `OnlyTheTaskRoleWrites`.
  * xr-production, xr-staging-copy and xr-production-copy are unchanged, and so are all non-Resources sections.
* Clocks: the anchor and the closure both use the system clock (`ports.clock` = `systemClock`). They compute their keep-until date before `put` reads its own `now`, so a correct cap never refuses a date it should accept.

## Findings

1. **Important: the test does not prove the anchor and the close ask for the capped date (bug class: test proves nothing).**
   * **Where:** `tests/check_aud2_s3_archive.ts:112`. The line says "every archive put (the anchor's, the closure copy's) asks retain-until now + 1 day", but it only calls the helper `archiveKeepUntil` directly. It never runs `AuditChainAnchor` or `FirmClosure`.
   * **Mutation:** I reverted both callers to the old 7-year date: `anchor.ts:253` and `:260` back to `addYears(this.now(), ARCHIVE_YEARS)`, and `closure.ts:97` back to `addYears(now, ARCHIVE_YEARS)`. Every check stayed green: check_aud2_s3_archive 42/0, check_pf11c_close 47/0, check_qa844_chain_anchor 59/0.
   * **Why it matters:** row pass (1) says "the anchor's put asks retain-until now+1 day", and nothing holds it. If a later edit brings back `addYears`, every staging anchor write and firm close fails with the cap's RangeError, so R1.97 cannot be proven on staging. The cap fails closed, so nothing gets a 7-year lock.
   * **Fix:** add one pass line to check_qa844_chain_anchor and one to check_pf11c_close, or to check_aud2_s3_archive. Each runs the real anchor (or closure) against an archive with `keepDays: 1`: either `s3Harness({ keepDays: 1 })`, or a fake that records `retainUntil` and exposes `keepDays: 1`. Assert that every put's `retainUntil` equals now + 1 day. Name it as a mutation in the PR (revert a caller and the line fails).

2. **Important: `archiveCapFindings` reads only the service task's first container (bug class: incomplete guard).**
   * **Where:** `deploy/cdk/lib/service-checks.ts:765` reads `env(containers(svc[1])[0])`. The same function checks every container of the migration task (`:775`).
   * **Gap:** a second container in the service task, for example a jobs sidecar from the same image, could be given `PLATFORM_AUDIT_ARCHIVE_BUCKET` without `KEEP_DAYS`. It would share the task role and its archive grants, and nothing would catch it. That is exactly the 7-year lock on staging test lines the row's fail line is meant to catch. No other check catches a second container either: I checked `archiveTaskFindings`, `filesTaskFindings` and the secrets scan.
   * **Today:** the task has one container (confirmed in the synthesized template), so the shipped wiring is correct. The gap is in the guard that is meant to stay true on a risky path.
   * **Fix:** in `archiveCapFindings`, loop over every container of every task definition. Any container that names `PLATFORM_AUDIT_ARCHIVE_BUCKET` must be in the service task and must carry the cap rule (days: equal; years: absent). Then add a fail case to the AUD-2s DW3 cap test: staging plus a second service container with the bucket and no cap must be caught.

3. **Nit: a duplicated assertion (bug class: redundant check).** `deploy/cdk/test/audit-archive.test.ts` (DW3 pass) asserts KEEP_DAYS equals `String(ARCHIVE_CONFIG.stagingRetentionDays)`, then asserts it equals `"1"`. The second line is already held by check_aud2c_retention_parity (staging = 1). Keep one, or leave both; it is harmless.

## Row checks
* (1) The app cap: met. The cap refusal happens before S3 (proved by the mutation), unset means ARCHIVE_YEARS (proved), and the setting is validated by name, never by value (proved). The callers are covered by finding 1.
* (2) CDK wiring: met. Staging has BUCKET, REGION and KEEP_DAYS = `stagingRetentionDays`, derived from the bucket's own retention. `archiveTaskFindings(staging)` = []. Production has no KEEP_DAYS.
* (3) DW3 flipped with a fail case: met. The fail case misses the second-container route (finding 2).
* House rules: every file in the diff belongs to the row (rule 12). No new account, key or technology. No personal names.

## Questions (left-out work, P-582)
* The row's last pass line (one `head-*.json` in `audit-chain/<chain>/` and no `audit_chain_anchor_off` after the founder's staging deploy) cannot be proven here. The PR names it as open; the Lead should keep it on the row or add an X-row until the staging log is read.
* Process note for the Lead: while I reviewed, another agent was editing this same checkout. It added and then removed an uncommitted `addContainer("jobs", …)` line in `deploy/cdk/lib/service.ts`, and it created a worktree at `…/scratchpad/base`. I left both alone. My results above come from the committed code. My mutation runs restored the files they changed, and the tree is clean now.

Reviewer: Changes dbc289e629598f357a16b1e85d0e37d798244e22
