# PF-119 part 1 (R1.119, the Integrations status checks, store and read-only route): review, round 2

Reviewed: `claude/screens-pf119-integrations` at 210cbd1fd89f4519b3f091bb593c4bcfc616f95a (fixes in 738c40860d). Diff only: `git diff 38a61af8..HEAD`, 17 files, as root `REVIEW.md` §6 and P-277 (the round-2 rule) require. Reviewer: the same fresh context as round 1, which did not build this. **Risky PR** (a migration and a permission key, REVIEW.md §5).

**2 Important, 3 Nit, 0 Pre-existing**

## Evidence run
* `tsx --tsconfig api/tsconfig.json tests/check_pf119_integrations.ts`: **32 passed, 0 failed**. This matches the builder's run.
* Scratch probe, since deleted: `launcherReason` on the FAILED messages main writes, and `redact()` on 10 shapes plus 5 slow shapes of 600 characters. The worst case took 33 ms (`a@` repeated).
* Read in place: pg-boss 12.38 `getQueues`/`QueueResult` (`readyCount`, `queuedCount`), `JOBS_SCHEMA` and `CognitoIdentity`, `runtimeBillingPorts`, `makeCardRail`, `p2/guard.ts loadKey`.
* Nothing called a provider or a model, and nothing used port 4400. Cost US$0. I did not run `tsc`: on this machine it ran out of memory in round 1, and CI runs it.

## Round-1 findings: status
| Finding | Status | Note |
|---|---|---|
| Review I1 / breaker M1, m2, m3 (wrong Working) | **Fixed, root cause** | `notReadyOf` (`features/platform-integrations.ts:16-34`) reads main's own `CognitoIdentity.ready`, `runtimeBillingPorts().notReady` and `makeCardRail().notReady`. The email gate is a stated copy of `channels.ts`'s sender gap; I accept that reason. A pool outside ca-central-1 now reads Not set up. AI checks only that the key file exists (`existsSync(KEY_FILE)`), which matches `loadKey`'s source. |
| Review I1 (AI) / breaker m4 (AI line both ways) | **Partly fixed, symptom** | BLOCKED now counts, and the checklist message stays Working. Other content failures still turn the line red: see Important 1. |
| Review I2 / breaker M2 (stale rows, jobs line) | **Fixed** | `STALE_AFTER_MS` age rule and the since-start rule (`checks.ts:230-231`, `:275-286`). Waiting and Failed counts (`pgboss-jobs.ts:226-236`). The counts are tested through a fake `jobsReady` only. The field names match pg-boss 12's types. |
| Review I3 (key name) | **Fixed** | `system/integration:view` in the migration, rollback, route, tests, plan, MODULE row and PF-4s's Appendix A list. |
| Review I4 / breaker m5, n1 (provider text) | **Fixed, root cause** | `plainError` keeps only the error's name and HTTP status, as PF-23's SES adapter does. `redact()` is now the second net. |
| Breaker m1 (slow regex) | Fixed | The 600-character scan, with a 33 ms worst case. |
| Breaker m6 (schedule left after rollback) | **Not fixed** | See Important 2. |
| Breaker m7 (older run on top) | Fixed | See Nit 2 on atomicity. |
| Breaker n2 (one bad row stops the rest) | Fixed | See Nit 1 on the silent catch. |
| Review n1 / breaker n3 (hung probes) | Fixed | `AbortSignal.timeout(4 s)` and `destroy()` in `finally`. |
| Review n2 (AUD-3, the audit backlog's firm-data declarations) | Answered | Waits on PF-117's open PR. Reason accepted. |
| Review n3 / breaker n5 (copied rules) | Answered | Readiness now comes from main's functions. The PLATFORM_FILES copy is kept with a reason, which I accept. |
| Breaker n4 (HeadBucket is billed; SES sandbox) | Answered | Billing is a Lead question. The sandbox is shown as a fact. |

## Important
1. **The AI line reads "stopped at the spend cap" after a run that failed on its own content.** Bug class: wrong classification (a false alarm). This fixes the symptom of breaker m4, not the root cause.
   * `adapters.ts:127-128` passes every FAILED message to `launcherReason` (`plain-run-text.ts:15`). That function's `spend_cap` pattern matches `US$`, and main's own content-failure messages carry a cost sentence. Both cases below came from the scratch probe, and both return `spend_cap`:
     * `sources.ts:467`: "2 of 5 parts did not finish (…). Nothing was applied. Cost US$0.12."
     * `sources.ts:610`: "Re-checked with today's rules (no model call, US$0): still not usable."
   * The AI line then reads Not working, "The last live AI run stopped at the spend cap.", while the provider is fine.
   * The test (`check_pf119_integrations.ts`, the breaker m4 case) uses only the checklist message, which has no `US$`, so it does not catch this.
   * `launcherReason` is a reason code for the log, built for the launcher's own refusal text. It is not a provider-outage test for the messages our own code writes.
   * **Fix:** decide on the provider side only.
     * BLOCKED means `usage_limit`.
     * For FAILED, turn the line red only on the launcher's provider phrases (`busy`, `timeout`, `live_off`). Drop `spend_cap`: the spend cap is ours, not the provider's.
     * Add the two messages above as fail cases. Both must leave the line Working.
2. **The rollback deletes the schedule from a schema that does not exist, and its test proves nothing.** Bug class: wrong schema name, and a test that proves nothing. Breaker m6 is not fixed.
   * `rollback.sql:24` deletes from `pgboss.schedule`. Our pg-boss runs in `platform_jobs` (`JOBS_SCHEMA`, `jobs/pgboss-jobs.ts:30`), and the breaker found the leftover row in `platform_jobs.schedule`.
   * On a real server, `to_regclass('pgboss.schedule')` is NULL, so the DELETE never runs and the 5-minute job stays scheduled with no worker. `stuck-check.ts` then raises `job_stuck`, which is the m6 symptom.
   * The test (`check_pf119_integrations.ts:244`) creates a fake `pgboss.schedule` table so that the wrong statement passes.
   * **Fix:**
     * Delete from `platform_jobs.schedule`, guarded by `to_regclass('platform_jobs.schedule')`.
     * In the test, either start the real `PgBossJobs` on the test database and register the queue, or create the fake under `platform_jobs`.
     * Also assert that the statement names `JOBS_SCHEMA`.
   * This is a migration file on a risky PR, so it must be fixed before Approve.

## Nit
1. `checks.ts:268`: the per-row `catch {}` swallows the error with no log line. The age rule shows it only after 15 minutes, and nothing says why. Fix: `logPort.warn("integration_row_not_written", { service: c.service, name: (e as Error)?.name })`, with no message text.
2. `checks.ts:259-260`: skip-if-newer reads and then upserts, so two runners can still interleave (a TOCTOU race; rare, because pg-boss runs one tick at a time). Fix: `updateMany({ where: { service, checkedAt: { lt: now } } })`, and create the row only when none exists.
3. `redact.ts:310`: the IPv6 branch also hides clock times ("AccessDenied at 12:00:05" becomes "at [address hidden]"). It also misses compressed forms: "fe80::1:2:3" keeps "fe80::". This is harmless now that provider text is reduced to name and status. Fix: require a hex letter or `::`, or drop the branch.

## Checked and holding (in the diff)
* `notReadyOf` builds main's ports with no network call. The `CognitoJwtVerifier.create`, Stripe and fake-rail constructors only build objects. The key file's contents are never read. The `p2/policy.ts` import has precedents (`ai.ts`, `cost-gate.ts`), and the Dockerfile ships `p2`.
* The stale and since-start rules: both have a fail case with the clock moved. A stale row keeps `lastSuccessAt` and says "Not checked since <time>".
* `PgBossJobs.counts()`: skips the `__pgboss` queues, counts the dead-letter queue as Failed and the others' `readyCount` as Waiting. It is called only when `ready()` is ok.
* `plainError` accepts only a 60-character name shape and an integer status. A thrown non-object becomes "Error".
* `redact()`: ARNs, IPv4, Bearer/Basic, `password=` pairs, `cus_` ids and paths are all hidden in the probe. Cutting by code point keeps characters whole.
* The key rename is consistent across the migration, rollback, route, tests and records.

## Questions (left-out work, for the Lead)
These are unchanged from round 1 and repeated by the builder: HeadBucket billing (under US$0.01 a month), the deploy role's `ses:GetAccount` and `s3:ListBucket` permissions, and the audit archive and SA-08 §3.2's mailbox, WhatsApp and invoice-copy lines (no adapter on main).

## Journey test (reviewer role; the one score for this check)
There is still no screen. I walked the API as before (Owner 200, Auditor and firm 403, no session 401, 10–20 ms), with the round-2 cases from the suite.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Owner GET 200, every service listed |
| Next step obvious | ½ | A content failure sends staff to the "spend cap" (Important 1) |
| Plain words | 1 | Fixed words for every state and outage |
| Feedback and state | 1 | Stale rows and the never-checked case now read Not working, with what to do |
| Correct data | ½ | False red on the AI line (Important 1) |
| Error recovery | 1 | Last success kept; one bad row no longer stops the others |
| Accessibility and screen sizes | N/A | Part 2 |
| Speed | 1 | 10–20 ms |
| Visual quality | N/A | Part 2 |
| Trust and sources | 1 | Provider text reduced to name and status |

**Score: 7 of 8 applicable criteria, 8.75/10 scaled.** That is above the pass line of 8. Fixing Important 1 brings it to 8 of 8. I did not test the browser criteria, a screen reader or an intended user's walk; D17 and D20 stay with the founder.

**Verdict: Block.** This is round 2, and two Important findings are still open, so under REVIEW.md §6 the tech lead decides. To fix:
1. Important 1: the AI false red. Do not classify by `spend_cap` or `US$`, and add the two messages as fail cases.
2. Important 2: the rollback's schema. Use `platform_jobs.schedule`, with a test against the real schema name.

Both fixes are small. A diff-only round 3 needs the tech lead's `Lead allows round 3:` line, or a fresh reviewer.

Reviewer: Block 210cbd1fd89f4519b3f091bb593c4bcfc616f95a
