# Break pass: AUD-2s (R1.97, the tamper-evident audit chain) — staging's archive wired with a keep-until cap

Commit under test: dbc289e629598f357a16b1e85d0e37d798244e22 (`git diff origin/main...dbc289e629`). During the pass the branch moved to 2f59b3343f, which changes only the PR body; every code path tested is the same as at dbc289e629.
Runs (both green on the untouched tree): `deploy/cdk && npm test` gave 237/237 pass. `tsx tests/check_aud2_s3_archive.ts` gave 42 passed, 0 failed.
Method: planted breaks went into JSON copies of the synthesized templates (scratch scripts), into `lib/service.ts` (backed up and restored after each run), and into one temporary scratch check (`tests/zz_break_aud2s_tmp.ts`, deleted after the run) that used its own scratch database on the existing local :54329 server and dropped it afterwards. No AWS call, no deploy, :4400 not used. `git status` is clean apart from this report. The untracked `*.review.md` is not mine.

## Findings

### M1 (Major): on staging, wiring the anchor job to a 1-day bucket raises a false `audit_chain_break` for every idle firm chain, permanently
- **What happens:** staging's bucket expires current versions after `expiryDays({days:1})` = 2 days (`LifecycleConfiguration` `ExpirationInDays: 2`, from `lib/audit-archive.ts:70,83`). The anchor job only writes when the chain advances (`anchor.ts:168-169`). For a firm whose chain has not moved in 2 days, both its head anchor and its index entry (`audit-chain-index/<chain>.json`, written once) expire. The table's `anchored_seq` stays above 0.
- **Which code raises it:** `latest()` lists no anchor from the hint, and `anchor.ts:229` reads that as a `Mismatch`. The result is `audit_chain_break` plus an `audit_chain_anchor_mismatch` error line on every run. The chain is never anchored again ("not anchored while it fails"), and nothing heals it.
- **Second alert:** the index check at `anchor.ts:133-134` ("index lacks a chain our table saw anchored") also raises `audit_write_failed` on `platform` every day.
- **Repro (dynamic):** scratch database with all migrations; `AuditChainAnchor` over `fakeAuditArchive` with `keepDays: 1`; a lifecycle sweep removes objects 2 days or older (as S3 would). Firm A gets 3 lines and `platform` gets 2. Run 1 anchors both and raises no alert. Then 3 idle days for firm A, with one `platform` line and one run every 6 hours.
- **Actual:**
  ```
  after 3 idle days: {"anchored":[],"mismatched":["…a8401"],"failed":["index"]}
  alerts: audit_write_failed(platform) x2, audit_chain_break(…a8401) x6; 6 mismatch error lines
  ```
- **Expected:** a test-line archive that lawfully expires is not reported as tampering, and the anchor job keeps protecting staging's chains.
- **Why it matters:** production is not affected (7-year lock, 7y×366+1 expiry). Staging is exactly what this row wires, and before this PR staging had no archive at all, so this is new. False security pages on every idle test firm train people to ignore `audit_chain_break`. The PR body does not mention it (no "lifecycle", "expire" or "index" anywhere in it).
- **Fix area (not done here):** the anchor job's handling of expected expiry on a capped archive, or a re-anchor rule shorter than the lock.

### m1 (Minor): the app does not cross-check the cap against `PLATFORM_ENVIRONMENT`; only CDK holds the founder's rule
- **What happens:** `auditArchiveOf` (`s3.ts:154-162`) treats an unset or blank `PLATFORM_AUDIT_ARCHIVE_KEEP_DAYS` as "production, no cap", and accepts a cap whatever the environment says. `PLATFORM_ENVIRONMENT` is already required and explicit ("test" on staging, "production" on production; `service.ts:143,233`).
- **Repro:**
  - `auditArchiveOf({PLATFORM_ENVIRONMENT:"test", PLATFORM_AUDIT_ARCHIVE_BUCKET:"xr-staging-archive"}).keepDays` returns `null`, so the next put asks for 7 years.
  - `auditArchiveOf({PLATFORM_ENVIRONMENT:"production", …, PLATFORM_AUDIT_ARCHIVE_KEEP_DAYS:"1"}).keepDays` returns `1`, so production would be capped.
  - Any cap from 1 to 366 is accepted, even though staging's bucket keeps 1 day.
- **Impact:** a task-definition change made outside CDK (console edit, a `run-task --overrides` env, drift) gets past `archiveCapFindings`, and the app then locks test lines for 7 years with no guard. The bucket itself enforces no maximum: an explicit retain-until overrides the default, and the task role holds `s3:PutObjectRetention`, which can lengthen a lock.
- **Hardening (optional, not new scope):** in the app, require the cap when `PLATFORM_ENVIRONMENT` is not production and refuse it when it is. On the bucket, staging's policy could deny PutObject/PutObjectRetention when `s3:object-lock-remaining-retention-days` exceeds the bucket's days.

### m2 (Minor): `archiveCapFindings` reads only the service task's first container
- **Where:** `service-checks.ts:765`.
- **Missed by `archiveCapFindings` alone:** a second container carrying the bucket without the cap, a sidecar placed first that carries the cap, a duplicate `KEEP_DAYS` (`""` then `"1"`) or `KEEP_DAYS` also delivered as a Secret.
- **Why Minor:** none of these gets through the suite. `signInTaskFindings` "named twice" (`service-checks.ts:449-450`) catches the duplicates and Secrets, `taskSettingFindings` catches environment files, and the role-reuse rule catches a third task on the service role. I confirmed this by planting a second `jobs` container in `lib/service.ts` (restored afterwards): 8 tests failed, including `PF-4bs pass … named twice`. The coverage is real but indirect; the guard's own comment claims more than it checks.

## What held
- **Clock skew:** the cap is checked against the adapter's own clock (`s3.ts:86-88`). A caller 1 s ahead is refused before S3 (fails closed); a caller behind can only ask for less. Every production caller uses the same system clock (`ports.clock` = `systemClock`; anchor's default `new Date()`). Closure takes `now` before the bundle, so its date is always earlier than the adapter's.
- **Other callers:** in `api/` and `ports/`, `archive.put` is called only by closure (`closure.ts:97`) and anchor (`anchor.ts:253,260`), and both go through `archiveKeepUntil`. The fake archive is never bound at runtime: `CLOSURE_ARCHIVE` = `auditArchiveOf()` only.
- **Setting values:**
  - Refused: `01`, `1.0`, `1e0`, `+1`, `0x1`, `1 1`, Arabic-Indic `١`, full-width `１`, `0`, `367`, `-1`.
  - Trimmed and accepted: `" 1 "`, `"1\n"`.
  - Constructor refuses `NaN`, `Infinity`, `"1"` (string). The CDK check compares the raw value: `" 1"` and a token (`Fn::Join`) are caught.
- **CDK plants:**
  - Staging retention in Years with no cap: missed by `archiveCapFindings`, but `archiveFindings(staging)` catches it (Days 1 expected).
  - Production in Days with a cap: caught by `archiveFindings(prod)`.
  - Migration task with a changed command carrying the bucket: caught.
  - Dropped cap, cap 2555, production given a cap, region changed: caught (PR's own tests).
- **Production:** no `KEEP_DAYS`; `keepDays` null, so `addYears(now, 7)`. The production template hash is unchanged in both modes.
- **IAM:** a structural diff of the templates (merge-base d5cccb8e7 against the PR, domain and no-domain modes) shows only `xr-staging` changing:
  - 3 environment entries;
  - exactly `grantArchiveWrite`'s four statements, on `AppTaskTaskRole` only;
  - the bucket policy's `OnlyTheTaskRoleWrites` deny;
  - nothing else.

  Planted widenings are caught: `s3:GetObjectVersion` added (`archiveTaskFindings`), and `s3:PutObject*` on `arn:aws:s3:::*` (`filesTaskFindings`, `bypassFindings`).
- **edge.test.ts re-stamp:** it hides nothing. The diff above matches the comment's claim exactly (staging only, both modes; production and the copies unchanged).

Breaker: Changes dbc289e629598f357a16b1e85d0e37d798244e22
