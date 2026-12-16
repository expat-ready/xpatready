# Review r6: PR #5530 (R1.5 PF-4br part 2), diff only (P-277)

Head reviewed: b188965b1306af87bda385a98a4130f986c5ae71. Scope: `git diff b7240b9..b188965` only, that is the merge of
origin/main (f84d303, asked for by Lead 45 on the PR), the firm staff Passkey client's 28-day refresh life with its check
and tests, and the PR body. Nothing outside that diff is raised (REVIEW.md §6). Risky PR (sign-in, REVIEW.md §5).

**0 Important, 1 Nit, 0 Pre-existing**

## What was checked

1. **The resolution drops nothing from either side.** `git show --cc f84d303` touches three files: `deploy/cdk/lib/service.ts`,
   `lib/service-checks.ts`, `test/service.test.ts`. Merge base b386eedb.
   * PR side: the `+`/`-` lines of `git diff <base> b7240b9 -- '*deploy/cdk*'` all appear in `git diff a4cd837 f84d303 -- '*deploy/cdk*'`.
     The only extra lines are the three Lead 45 additions (the service.ts Passkey line, the service-checks.ts check, the
     two new tests) and main's old Passkey `authFlows` line, which the new line replaces.
   * Outside `deploy/cdk` the two diffs are the same line for line.
   * Main side: `git diff a4cd837 f84d303` touches only the 19 files this PR already changes. Every main change is kept.
   * In `service.ts:233-246`, the App client keeps `...(name === "staff" ? { refreshTokenValidity: … } : {})`. Main's Passkey
     comment block and `addClient("Passkey", …)` follow unchanged, apart from the one added spread.
   * In `service-checks.ts`, main's `!isPasskeyClient(c)` filter on the App client lookup (`:320`) is kept, so the App
     client's 28-day check (`:332`) still reads the App client and never the Passkey client.
2. **The Passkey line applies only to the firm staff pool.** `service.ts:246` sits behind `name === "staff"`. The
   `own-staff` pool, which also gets a Passkey client (`passkeys(staff)` is true for both staff pools), keeps Cognito's
   default. The clients' pool has no Passkey client. Mutation M2 (`staff ? …`, so the own staff pool gets 28 days too)
   is caught by the new pass test (`service.test.ts`, "…the own staff pool's Passkey client keeps Cognito's default").
3. **The check's regexes and finding text are right.**
   * `service-checks.ts:351` uses `/-staff$/` and `!/-own-staff$/` on `UserPoolName`. That is the same pair as the App
     client check at `:332` and as `edge.test.ts`. It matches only `xr-<stage>-staff`.
   * The check sits in the domain branch, after the `NO_DOMAIN` return. That is correct, because a Passkey client exists
     only with a domain, and a Passkey client with no domain is already a finding at `:338`.
   * The finding names the client id `cid`, the value, the unit (`?? "days"`, as the App client finding does) and
     "PF-4br: 28 days, AG1-D20 (2)". It has the same form as `:333` and differs only in "the Passkey client's".
4. **The tests fail on breakage.** These were mutation runs on a scratch copy (`git archive` of HEAD), not on the worktree:
   * M1: the Passkey refresh line removed. 11 failures in the full suite, matching the PR body's "11 fail". The copy had 2
     failures of its own (the CI workflow and the api files are not in the copy), which are left out of that count.
   * M2: the refresh life set on both staff pools. 1 failure (the new pass test).
   * M3: the `-own-staff` exclusion dropped from the check. 5 failures (the earlier PF-4br pass test, PF-8b, PF-4bp part 2).
   * M4: the finding's `out.push` removed. 1 failure (the new fail test).
   * M5: the unit half of the check dropped. 0 failures. See Nit 1.
5. **The suite.** `npm test` in `deploy/cdk` passed 254/254 at the head. The `node_modules` symlink was removed afterwards.
6. **The PR body** (`pr-body.md`). The Explainer, Evidence and Mutation lines match the code and the runs above (254/254,
   two new tests, 11 failures).

## Findings

1. **Nit, test proves less than the code.** The new fail test (`deploy/cdk/test/service.test.ts`, "PF-4br part 2 fail (Lead 45 on #5530)…")
   - **Problem:** the test has no case where only the unit is wrong. The `TokenValidityUnits.RefreshToken !== "minutes"`
     half of `service-checks.ts:351` can be deleted and the whole suite still passes (M5). One case where the unit
     alone is wrong would make it fail: 40320 in hours is 1680 days, which Cognito accepts and the value check alone
     misses.
   - **Fix:** add the App client fail test's two unit cases, for example `RefreshTokenValidity = STAFF_REFRESH_MINUTES` with
     `TokenValidityUnits = { RefreshToken: "hours" }`, and `STAFF_REFRESH_DAYS` in `"days"`.
   - **Severity:** a Nit, not Important. The check itself is correct, and the shipped template is pinned by the pass test.

## Earlier rounds
There were no open Important findings from r5 at 1e474f20. The b7240b9 change (STAFF_REFRESH_DAYS back to 28) is outside
this diff and is not reviewed again.

## Questions
None. Nothing is left out against Lead 45's two asks (the resolution, the Passkey client's 28 days with its check and tests).

Verdict: Approve b188965b1306af87bda385a98a4130f986c5ae71
