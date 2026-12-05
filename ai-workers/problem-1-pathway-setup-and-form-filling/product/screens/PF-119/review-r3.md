# PF-119 part 1 (R1.119, the Integrations status checks, store and read-only route): review, round 3

Reviewed: `claude/screens-pf119-integrations` at 9b92026fd1ca7a91a188f67cf379e536f95e4ad7. Round 3 is allowed by the tech lead on #4959. This is a diff-only review: `git diff 210cbd1fd8..HEAD`, 3 commits and 9 files, as root `REVIEW.md` §6 and P-277 (the round-2 rule) require. The reviewer is the same fresh context as rounds 1 and 2 and did not build this. **Risky PR** (a migration and a permission key, REVIEW.md §5).

**0 Important, 1 Nit, 0 Pre-existing**

## Evidence run
* `tsx --tsconfig api/tsconfig.json tests/check_pf119_integrations.ts`: **3 passed, 2 failed on this machine. The cause is the environment, not this diff.**
  * The shared `node_modules/.prisma/client` was regenerated at 01:01 today from another worktree's schema, and it has no `platSystemIntegration` model (`grep -c platSystemIntegration index.d.ts` gives 0).
  * As a result, `checks.ts:65` throws a TypeError, the route answers 500, and the suite's main `try` block stops before the unit cases.
  * The brief says not to run `prisma generate`, so I did not.
  * The two cases that do not need Prisma passed: the breaker m6 rollback case, which now uses `platform_jobs`, and the migrate-diff case.
  * The builder's 35/0 was on a correct client. CI generates its own.
* Scratch probe, since deleted: I ran `integrationChecks` and `plainError` directly with the round-2 inputs.
  * Both of main's cost-quoting content messages leave the AI line **Working**.
  * BLOCKED gives the usage-limit words, and "timed out" gives the timeout words.
  * A 403 `Forbidden` and a 400 `AccessDeniedException` both read "Permission missing on the deploy role: …".
  * `redact` keeps "12:00:05", "std::string" and "Error::Foo", and hides "fe80::1:2:3" and "::1". A 800-character `1:` scan took 1 ms.
* Nothing called a provider or a model, and nothing used port 4400. Cost US$0. I did not run `tsc` (it ran out of memory here in round 1). The builder reports 15 known errors and 0 new, and CI runs it.

## Round-2 findings: status
| Finding | Status | Note |
|---|---|---|
| I1 (false red from cost words in AI messages) | **Fixed, root cause for the reported case** | `adapters.ts:91`: BLOCKED is classified as `usage_limit`, and only FAILED goes through `launcherReason`. `spend_cap` is gone from `AI_OUTAGE`. Main writes BLOCKED only for the provider's usage limit (`sources.ts:464, :571, :586`). The test now has both of main's messages as fail cases, with a mutation. See Nit 1 for a leftover gap from `launcherReason`'s order. |
| I2 (rollback schema) | **Fixed** | `rollback.sql:24` deletes from `platform_jobs.schedule`, guarded by `to_regclass('platform_jobs.schedule')`. The test builds that schema, asserts `JOBS_SCHEMA === "platform_jobs"`, and passed in my run. |
| n1 (silent catch) | Fixed | `checks.ts:76` calls `logPort.error("integration_row_not_written", e, { service })`. `LogPort.error` keeps only the error's class, code and frames, never its message (`observability/log.ts:18`), as my run's output shows. |
| n2 (skip-if-newer not atomic) | Answered | The worst case is one row a run behind until the next tick. Reason accepted. |
| n3 (IPv6 clock times) | Fixed | `redact.ts:10` needs eight groups or `::`, with pass and fail cases. |
| Lead answer (1): HeadBucket | Applied | Stated in the PR body. |
| Lead answer (2): deploy role | Applied | `plainError`'s `deployRole` option (`adapters.ts:125-135`) is used only by the SES and S3 probes. It has a fail case, and the X-row request is in the PR body. |
| Lead answer (3): no-adapter lines | Applied | Named under "Not in this row" in the PR body. |

## Nit
1. **A FAILED run that a rate limit stopped still reads Working when its message quotes a cost.** Bug class: wrong classification (a false green), from `launcherReason`'s first-match order.
   * Where: `adapters.ts:91` together with `plain-run-text.ts:15`. In the `REASONS` list, `spend_cap` (which matches `US$`) comes before `busy`.
   * Example: `sources.ts:467` writes "2 of 5 parts did not finish (part 1: 429 rate limit). Nothing was applied. Cost US$0.12." That gives `spend_cap`, which is no longer an outage, so the AI line reads Working while the provider was rate-limiting. This is confirmed in the probe.
   * Impact is small: a rate limit passes, and the run card itself shows the failure.
   * Fix, in this file only: test the busy words on FAILED messages before calling `launcherReason`, for example `/rate limit|429|overloaded/i.test(msg) ? "busy" : launcherReason(msg)`, or strip a trailing `Cost US$…` first. Add the message above as a fail case.

## Checked and holding (in the diff)
* `notReadyOf`'s `billing: … ?? null` only normalises undefined. The test's `NR` type widening is test-only.
* The `deployRole` option is false for the Cognito and Stripe probes, so their errors keep name and status only.
* Deleting by `name` in `platform_jobs.schedule` removes every key of that one queue's schedule and leaves other queues alone (the test keeps `platform.other`).
* The new IPv6 branch can hide a spaced `a :: b` in free text. This is harmless, because provider text is already reduced to name and status.
* PR body: the pf14_jobs 95/0 line was added, and the mutations for both round-2 Important findings are listed.

## Journey test (reviewer role; the one score for this check)
There is still no screen (part 2). In round 2 I walked the API (Owner 200, Auditor and firm 403, no session 401). This round I re-checked the classification paths by probe. I could not repeat the HTTP walk here because the shared Prisma client was regenerated without this model (see Evidence run).

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Owner GET 200 with every service (round 2; unchanged by this diff) |
| Next step obvious | 1 | A deploy-role refusal now says which permission to add. Content failures no longer send staff to the "spend cap". |
| Plain words | 1 | Fixed words for every state |
| Feedback and state | 1 | Stale rows and never-checked rows read Not working, with what to do |
| Correct data | ½ | False red fixed. A rare false green on a cost-quoting rate-limit message (Nit 1). |
| Error recovery | 1 | Last success kept; a row not written is now logged |
| Accessibility and screen sizes | N/A | Part 2 |
| Speed | 1 | 10–20 ms (round 2) |
| Visual quality | N/A | Part 2 |
| Trust and sources | 1 | Provider text reduced to name and status; the log keeps no message |

**Score: 7.5 of 8 applicable criteria, 9.4/10 scaled.** That is above the pass line of 8. I did not test the browser criteria, a screen reader or an intended user's walk; D17 and D20 stay with the founder.

**Verdict: Approve.** Both round-2 Important findings are fixed in this diff. On this risky PR, the migration's rollback finding (I2) is fixed and its test passed in my run. No Important finding is open. Nit 1 is optional.

Reviewer: Approve 9b92026fd1ca7a91a188f67cf379e536f95e4ad7
