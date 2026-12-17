# Review: STAGING-SEED part 2 (staging's wall user by a dispatched job), round 1

Branch `claude/runtime-staging-wall`. **Head reviewed: 23b73086158585a489c784c10f455d432812c800.** I started on 05fa9b6f0b5c5e5e31bfb5d91feefb11cb7bfafe. Commit 23b7308 changes only records: it renames `.github/workflows/staging-wall-user.yml` to `product/screens/STAGING-SEED-2/staging-wall-user.yml.proposed` with the same bytes (git reports 100 % similarity) and edits the PR body and one RUNBOOK line. I reviewed the `.proposed` file as the workflow. The code and tests are byte-identical between the two heads. This is not a screen, so the screen-review sections (D1–D20, the BIC table, walks) do not apply. **Journey score: not applicable.** No page or step that a person sees changes, so there is no journey to walk or score.

**Summary: 3 Important, 3 Nit, 1 Pre-existing.** This is a risky PR (permissions, a pipeline file). REVIEW.md §5 applies: each Important must be fixed, or resolved with a one-line reason, before Approve.

## Tests run (this copy, live AI off, US$0)
* `npx tsx --tsconfig api/tsconfig.json tests/check_staging_wall_owner.ts`: **17/17, exit 0** (local PostgreSQL 18 on 127.0.0.1:54329 was up).
* `npx tsx --tsconfig api/tsconfig.json tests/check_staging_wall_user_job.ts`: **22/22, exit 0**.
* `deploy/cdk`, `node --test test/deploy-access.test.ts test/estate.test.ts`: **29/29 pass, exit 0**. This includes the new pool-tag test.

## The tech lead's four conditions (Lead 6, #6466 comment 7644711279)
1. **The guard reads the environment: met.** `tools/first-owner.ts` `inTaskSettingsRefusal` (lines 64-69) refuses unless the process's own `identityConfig()` has environment `test`, identity `cognito`, and a pool equal to `--expect-pool`. It runs before any read. In the job, the pool comes from the stack's `AppPoolstaff…` resource and is never read from the task. The existing refusals stay: production, a firm whose staff have signed in (which covers the smoke user's firm), and no seat. Each refusal has its own test (check_staging_wall_owner.ts, sections 1-2), and the right pool does not open the guard in production. The token test is weaker than asked: see I3.
2. **Rights exactly as (d): not met** (I1, I2). From the service authorization reference, read today:
   * `ecs:RunTask` takes `task-definition*` and `ecs:cluster`: correct.
   * `secretsmanager:PutSecretValue` takes `Secret*`: correct. Note: `list_awssecretsmanager.html` now redirects (301) to `list_secretsmanager.html`.
   * `cognito-idp:AdminSetUserPassword` and `cognito-idp:AdminGetUser` take `userpool*` and `aws:ResourceTag/${TagKey}`: correct.
   * The estate tags every pool `xr:stage` (`estate.ts:41`, `Tags.of(this)`), and the new estate test proves it for all six pools.
   * **`ecs:DeregisterTaskDefinition` has no resource type** (I2).
3. **Idempotent, with a dry run that is on by default: met for (c) as written.**
   * When the secret's wall user signs in, the job exits 0 before any task or write (tested).
   * The dry-run input defaults to true, and the dry run reports whether the firm exists or is refused (exit 3 → "ask the tech lead").
   * The wording "writes nothing" overstates it (N3).
   * Recovery after a part-way failure has a gap (N2).
4. **No secret is printed, and none is put on a command line: met.**
   * Password: generated, masked, and sent only through `file://` (`--cli-input-json`).
   * Bearer: in a file, sent with `-H @file`.
   * TOTP key and code: in files or shell variables, handled only by shell builtins and openssl reading stdin.
   * Secret value: piped, then put with `--secret-string file://`.
   * curl's stderr goes to a file, and AWS errors are cut down to the exception name.
   * The job test checks that no password, key, token or smoke secret appears in its output.

**Runner against the real app and stack (checked; no finding):**
* Doors: `POST session/sign-in` returns `{step, attempt, key?}` (sign-in.ts:5, 257). `POST session/sign-in/code` returns `{token}`. `POST session/sign-out` is `@AnyStaff`. `GET me/terms` returns `{pending[]}`. `POST me/terms/accept {versionIds}` takes 1-10 uuids and returns `pending` (terms/service.ts:50, 110).
* The task-copy steps follow deploy.yml lines 175-227 almost line for line (same outputs, `AppMigrateSecurityGroup` with all outbound open, `assignPublicIp=DISABLED`, the 3-failed-polls rule).
* The copy is `AppTask…`, not `AppMigrate…`, so the task role holds the staff pool's `AdminCreateUser` (service.ts:102, 327), and `STUDIO_PUBLIC_URL` and the sealing key come along.
* The container is `studio` (service.ts:289). The log stream `studio/studio/<task id>` in `/xr/staging/app` matches `streamPrefix: "studio"` (service.ts:314) and `observability.ts:68`.
* The image holds `tools/`, `ports/` and tsx (Dockerfile: the whole `prototype/` is copied, dev packages are kept, WORKDIR is studio).
* PassRole: the copied roles are `xr-staging-*`, which the existing `MigrationRoles` grant covers.

## Findings
**I1 — Important — the Cognito grant is wider than (d) (bug class: over-broad IAM grant).**
* Where: `deploy/cdk/lib/deploy-access.ts:97`.
* (d) says `AdminSetUserPassword`/`AdminGetUser` "on the staging staff pool only", and the Lead's condition 2 says "nothing wider". The grant is `userpool/*` with `xr:stage=staging`. That covers all three staging pools (`staff`, `own-staff`, `clients`; service.ts:282) and any future staging pool. So the staging deploy role could set any staging client's password.
* RUNBOOK §2 says "on staging's pools only", but the PR body presents this as "(d)" without naming the widening (never deviate silently).
* Fix, either of:
  * Add a pool tag (for example `xr:pool=staff` on the staff pool in service.ts `pool()`) and a second `StringEquals` on it, plus a mutation case in deploy-access.test.ts and the estate test.
  * Or resolve it in one line with the tech lead's OK on #6466.

**I2 — Important — `WallOwnerDeregister` scopes an action that has no resource type (bug class: IAM grant AWS cannot match; claim not proved).**
* Where: `deploy/cdk/lib/deploy-access.ts:96`.
* The ECS reference lists `DeregisterTaskDefinition` with an empty resource column (only `*` matches). A statement on `task-definition/xr-staging-wall-owner:*` therefore never allows the call.
* Effect: every run leaves an ACTIVE `xr-staging-wall-owner` revision and prints the WARN at `tools/staging-wall-user.sh:37/158`.
* The PR body's "Docs read … DeregisterTaskDefinition" and "then deregisters the copy" claim the opposite. The job test's fake `aws` cannot show this.
* Fix: drop the statement and say the copies stay (no cost; the WARN goes), or keep it marked "Unconfirmed, the job warns", as main's `TaskDefinitionDeregister` is. Correct the PR body either way. Do **not** widen it to `*`: that would let the staging role deregister production's task definitions.

**I3 — Important — the "token never printed or logged" test does not cover the real path (bug class: test proves nothing).**
* Where: `tests/check_staging_wall_owner.ts:121-126`.
* The spawned process runs only the refused path (`PLATFORM_ENVIRONMENT=local`, exit 2), so no token ever exists in it.
* The in-process check after the real run looks only for the token's **hash** and the `invitation#t=` link. A plain `console.log(token)` in `acceptInTask` or main would pass.
* The tech lead asked for the task's stdout/stderr to be grepped for the token.
* Fix: after the real run, sha256 every `[A-Za-z0-9_-]{43}` string in `printed` (and in audit lines) and assert none equals `token_hash`. Then prove the test fails with a planted `console.log(token)` (a mutation line in the PR).

**N1 — Nit — `AdminGetUser` is granted but the job never calls it.** `deploy-access.ts:97`; the job's only Cognito call is `admin-set-user-password` (staging-wall-user.sh:163). It was listed in (d), so it is not a breach. Dropping it is narrower.

**N2 — Nit — a part-way failure is not resumable (bug class: partial failure).** `tools/first-owner.ts:89-96`. `firstOwner` commits the invitation before `session.accept` runs. If the accept throws (Cognito error, lock timeout), a rerun gets "already has an open first-Owner invitation; use --resend" (exit 2) until the invitation expires 72 h later. The "tell the tech lead" words appear only in the token-not-read branch (line 92). Name it in the exit-2 words or in the runbook.

**N3 — Nit — the dry run's words say "writes nothing".** `staging-wall-user.sh:150`. The dry run still registers, runs and (tries to) deregister a task definition. When a wall user exists, it also signs in and out, which writes sessions and audit lines. "Writes no app data and no secret" is accurate.

**P1 — Pre-existing — main's `TaskDefinitionDeregister` has the same no-resource problem as I2.** `deploy-access.ts:79`. It is already marked "Unconfirmed". It belongs in a later row, not this PR.

## Questions (left out, for the Lead)
* The workflow is now only proposed (`.yml.proposed`). The four live "Done when" steps cannot start until the founder or the Lead adds it. The PR already asks who does.
* A narrower path: the task role already holds `AdminSetUserPassword` on the staff pool. If the task set the password itself, `WallUserPassword` would not be needed at all. That is the tech lead's choice, not a finding.

**Verdict: Changes.** Fix or resolve I1, I2 and I3; N1–N3 are optional.

Reviewer: Changes 23b73086158585a489c784c10f455d432812c800

## Round 2 (diff only: `git diff 23b73086..6039ba3a`)
**Head reviewed: 6039ba3a6c338b3e60132eb7003acf030deffb12.** I read only the commits since round 1 (one commit: 6039ba3a). The breaker's report (`break-report.md`) is in the same diff.

**Summary: 0 Important, 1 Nit, 0 Pre-existing.**

**Tests rerun (this copy, live AI off, US$0):**
* `check_staging_wall_owner.ts`: 20/20.
* `check_staging_wall_user_job.ts`: 27/27.
* `deploy/cdk` `node --test test/*.test.ts`: 275/275.
* I3 mutation, checked on a scratch copy of 6039ba3a: with `console.log(token)` planted before the accept in `tools/first-owner.ts`, the token check goes red (19/20, exit 1).

**The round 1 findings:**
* **I1 — fixed.**
  * `service.ts:253` tags each pool `xr:pool=<name>`.
  * `deploy-access.ts:99` (`WallUserPassword`) now needs both `xr:stage=staging` and `xr:pool=staff`, so it reaches the staging staff pool alone, as (d) says.
  * Taking away the pool tag condition, or setting it to `clients`, is caught (`deploy-access.test.ts`). `estate.test.ts` holds the tag on each of the six pools.
  * `edge.test.ts` takes only the `xr:pool` key out of its template hash, so any other change still changes the hash.
  * The tag also lands on production's pools at their next deploy (UserPoolTags: no interruption). The PR body says so.
* **I2 — fixed.** `WallOwnerDeregister` is gone, and the job no longer tries to deregister. The copy stays registered and the job says so. The test checks that no deregister call is made, and a planted `*` deregister grant is caught.
* **I3 — fixed.** `check_staging_wall_owner.ts:144-151` hashes every 43-character window of every token-shaped string in what this process printed, the tool's words and the audit lines, and compares each with `token_hash`. The mutation above shows the check fails when the token is printed.
* **N1 — fixed.** `AdminGetUser` is dropped.
* **N2 — fixed.** The accept is wrapped in a try with plain words; an open invitation is refused the same way by the dry run and the real run. Both are tested.
* **N3 — fixed.** The words now say "no app data and no secret".

**New code in the diff (breaker B1–B9), checked:**
* The write is proved first: the same value is put back before any change. A refused write stops before the task or the password (tested).
* The wall is saved right after the authenticator set-up, merged only when no wall has arrived meanwhile (`select(has("wall") | not)`), with three tries.
* A run that stopped after the save is finished by step 1: the terms, then Home's read. The dry run only counts the terms.
* Exit 4 now needs an active Owner.
* Unknown single-dash arguments are refused.
* No secret reaches a command line or the output. `GH_TOKEN` is removed from the script's environment.

**R2-N1 — Nit — the deploy-busy guard is check-then-act.** `staging-wall-user.yml.proposed:52-60`. A deploy can start right after the check. Check 8 only reports, so at worst a staging smoke run shows a WARN. A one-line note in the header is enough.

**Question for the tech lead (left out, not a finding):** on a real run, the idempotent path (step 1) now accepts the wall user's pending terms. Your (c) said "nothing changed" when the wall user already signs in; the builder changed this deliberately so a run that stopped part-way can be finished (break B1). Please confirm it.

**Verdict: Approve.** No Important is open, and all three round 1 Importants are fixed in this diff. This is still a founder merge: deploy-access and service.ts change, and the founder or Lead must add the proposed workflow file.

Reviewer: Approve 6039ba3a6c338b3e60132eb7003acf030deffb12

## Round 3 (diff only; tech lead's line on #6561, comment 7645761779)
**Head reviewed: 441ec154e5d075d0451c351cd93b9c4c297e7218.** The diff read was `git diff 6039ba3a..441ec154 -- '*/tools/*' '*/tests/*'`. Commits 8064783d and c5fa0c84 are records only.

**Scope:** the tech lead's line allows `6039ba3a..79d2413a`, which covers break round 2's R2-1 to R2-4. I also read 441ec154 (`79d2413a..441ec154`, tools and tests only), and I say plainly that this goes past the line's literal range. My reasons:
* it only makes the change that the same Lead comment requires ("a real rerun changes nothing it did not create");
* it adds no round;
* without it, the head would carry no review.

If the tech lead holds the review to `..79d2413a`, my verdict on 79d2413a is the same: Approve.

**Summary: 0 Important, 1 Nit, 0 Pre-existing.**

**Tests rerun on 441ec154 (this copy, live AI off, US$0):**
* `check_staging_wall_owner.ts`: 21/21.
* `check_staging_wall_user_job.ts`: 28/28.
* `bash -n tools/staging-wall-user.sh`: ok.

**Breaker round 2 fixes (`6039ba3a..79d2413a`):**
* **R2-1 — fixed.** `staging-wall-user.sh:131-132` refuses a secret whose `wall.email` is not `WALL_EMAIL` (compared in lower case). It does so before any sign-in or terms call, clears the key and the sign-in file, and exits 1 having changed nothing. A test covers it ("break R2-1").
* **R2-2 — fixed (wording).** The "does not sign in" refusal now says to wait 30 seconds if a run just stopped (a code is accepted once per step).
* **R2-3 — fixed (wording).** The exit 2 and exit 3 words after the write check say "the secret's value is unchanged". This is true: the check puts the same value back as a new version. The window in which a hand edit made between the read and the write check would be undone is now named in a comment (`:145-146`).
* **R2-4 — fixed.** `first-owner.ts:85` counts only open invitations for that email. An open invitation for another address now meets the seat check or the first-owner rules instead (tested, "break R2-4"). The earlier B3 test now uses the same email, so it still proves that the dry run and the real run refuse alike.

**The tech lead's terms answer (`79d2413a..441ec154`):**
* `terms_and_me` takes `accept|list` and accepts only on `accept` in a real run (`:115`). Step 1 calls it with `list` (`:139`), so every rerun, dry or real, lists pending terms as a WARN and accepts nothing. Only the run that makes the wall user still accepts its terms (`:234`), as approved in round 2 for the user that run creates.
* The test "Lead 7: a real rerun changes nothing it did not create" proves that no terms are accepted and no task, password or secret write happens on a rerun.
* No secret reaches a command line or the output in the changed lines.

**R3-N1 — Nit — a rerun that finds pending terms exits 0.** `staging-wall-user.sh:142` prints a WARN and exits 0, so the dispatch shows green while check 8 would meet the terms gate. That is defensible, because nothing failed and the Lead made the accepting a separate run. A GitHub `::warning::` line, or naming it in the RUNBOOK, would make it visible. It does not block.

**Verdict: Approve.** No Important is open. This is still a founder merge (`deploy-access.ts`, `service.ts`). Per Lead 7, the workflow stays a proposal under `product/` for a separate pipeline PR.

Reviewer: Approve 441ec154e5d075d0451c351cd93b9c4c297e7218

## Round 4 (diff only; Lead 8's line on #6561, comment 7646668207)
**Head reviewed: 278149121b1d6993e370d11fc246566ea5506ea3.** The branch tip 02df276d is records only; its `tools/` and `tests/` are byte-identical to 278149121.

**Summary: 1 Important, 0 Nit, 0 Pre-existing.**

**Tests (this copy, live AI off, US$0):**
* `check_staging_wall_user_job.ts`: 31/31.
* `check_staging_wall_owner.ts`: 22/22 (PostgreSQL 18 on 127.0.0.1:54329).

### (1) The Lead's range: `441ec154..f82ffc4b` (the five Copilot fixes)
* **(a) The firm is checked before any terms call — correct.** `terms_and_me` (`staging-wall-user.sh:109-114`) now reads `GET /api/platform/me` first and refuses unless `firmKey` equals `WALL_FIRM`. That route is open under the terms gate (`terms/gate.ts:14-19`, `TERMS_OPEN_ROUTES`), and its answer carries `firmKey` (`identity/service.ts:162`). So the check works in a real run with pending terms. The fake door was corrected to match: 200 under pending terms, where it used to answer 428. Tested ("credentials that sign in on another firm").
* **(b) `put_checked` — Important R4-I1, below.** The case where another write lands *before* our put is handled and tested ("race").
* **(c) First-Owner invitations only — correct.** `first-owner.ts:85` adds `invited_by = FIRST_OWNER`, the same predicate `firstOwner()` uses, so `--resend` can clear it. An ordinary teammate invitation for the email no longer matches (tested).
* **(d) The secret must hold the smoke user's password — correct.** Step 1 and the merge guard (`:150`, `:248`) both require `.password` to be a string. Tested.
* **(e) Runbook wording — correct.** "Deregistered afterwards" is gone, "staging's staff pool only" is right, and the rerun is described as WARN, nothing changed. It matches the code.
* No secret is on a command line or printed in the new code. `read_secret` echoes only the VersionId, and the values go through files under `umask 077`. GetSecretValue with `--version-stage AWSPREVIOUS` is covered by the existing `SmokeStaffRead` grant on the secret.

**R4-I1 — Important — `put_checked` can undo a newer write and call it "put back" (bug class: wrong-version check, race).**
* Where: `staging-wall-user.sh:136-147`.
* After its own put, the function reads `AWSPREVIOUS` and treats "≠ the version read" as "another write landed before mine". But if another write lands *after* our put and before that read, `AWSPREVIOUS` is our own new version. The function then puts our own value back on top of the newer write, which deletes the concurrent update that (b) exists to protect. It also returns 2, so the probe says "its value was put back", which is false.
* Shown with a minimal versioned fake in the scratchpad: `put_checked` returned 2, and the final value was `{"a":"ours"}` where it should have been the later hand edit. The PR's own "race" test only places the other write *before* the put, so it cannot show this.
* Likelihood: small (a sub-second window, and the only other writer is a person editing in CloudShell). But this is new behaviour in the claimed fix: before (b), a write after our put simply won.
* Fix:
  * take the new VersionId from `put-secret-value` (`--query VersionId --output text`);
  * then read `AWSCURRENT` and `AWSPREVIOUS` (GetSecretValue, already granted);
  * put back only when `AWSCURRENT` is still that new version and `AWSPREVIOUS` ≠ the version read;
  * when `AWSCURRENT` is not ours, someone wrote after us: leave it and return 2, and the merge loop re-reads;
  * add a test with the other write after the put.
* Or the tech lead resolves it in one line (for example, "no hand edits of the secret during a dispatch"), as REVIEW.md §5 allows.

### (2) Outside the Lead's range, named separately: `f82ffc4b..278149121` (CI follow-up)
* `first-owner.ts`: `IdentityAdminPort` is now a type-only import from `session/provider.ts` instead of `identity/port.ts`. Type imports are erased at run time, so **behaviour is unchanged**.
* The job test replaces the four clock waits (to the next 30-second step) with `st.lastStep = -1` on the fake door, which models a later dispatch. **The job itself is unchanged.** Within one run it still takes a later step for the fresh sign-in (`code_file`), so the in-run TOTP rule is still exercised. Only the gap between dispatches is modelled instead of waited for, which is how a real dispatch minutes later behaves. The coverage is not weakened.
* No finding. Because it lies outside Lead 8's range, it is reported here only as "no behaviour change"; the tech lead accepts it or not.

**Verdict: Block** (REVIEW.md §6: an Important open after round 2 is a Block, and the tech lead decides). The only open item is R4-I1. Fix it as above (a few lines plus one test), or resolve it in one line. Everything else in both ranges holds.

Reviewer: Block 278149121b1d6993e370d11fc246566ea5506ea3

## Round 5 (diff only; Lead 8's line on #6561, comment 7646963841)
**Head reviewed: cf94615f09dc2158759e337c92b938e48857fcb9** (`git diff 278149121..cf94615f`). The branch tip 265e13e4 changes only the PR body (records), so this verdict holds for its code too.

**Summary: 1 Important (R4-I1, still open: narrowed but not closed), 0 Nit, 0 Pre-existing.**

**Tests (this copy, live AI off, US$0):** `check_staging_wall_user_job.ts`: 33/33.

**What the fix does right:**
* `put_checked` (`staging-wall-user.sh:137-150`) now keeps the VersionId of its own write (`--query VersionId --output text`). If the current version is no longer ours, it returns 3 and leaves the later write in place. The check step dies "left as it is; run again".
* In the merge loop, tries 2 and 3 count the wall as written when the current secret's `.wall` equals this run's wall. That correctly covers a later write that kept our wall.
* Both new tests pass. They place the other write right after our put, before the current-version read.

**R4-I1 — Important, still open — one later write can still be undone (bug class: wrong-version check, race; this fix treats the symptom, not the root cause).**
* Where: `staging-wall-user.sh:140-143`. The function makes two reads in a row: the current version (`cur`), then `AWSPREVIOUS`.
* If one hand edit lands **between those two reads**, the current version is the edit and `AWSPREVIOUS` is our own version. `prev ≠ the version read`, so the function puts `prev.json` back. That is our own value, written over the edit, and it returns 2 ("its value was put back"), which is false.
* This window is about one GetSecretValue round trip, the same size as the window round 4 raised. The fix moved the window rather than closing it.
* Shown with a minimal versioned fake in the scratchpad (since deleted) that lands one edit just after the current-version read: `put_checked=2`, final value `{"a":"ours"}`, the edit lost. The PR's "late" lever only fires right after a put, so it cannot reach this window.
* **Fix: one line plus one test.** Before the put-back, add `[ "$prev" = "$mine" ] && { rm -f "$TMP/prev.json"; return 3; }`. Our own version can only be `AWSPREVIOUS` if a later write displaced it. With that guard the same fake gives `put_checked=3` with the edit kept. Add a fake lever that fires after the current-version read.

**The leftover windows (asked by the coordinator):**
* **Between our put and the current-version read: handled** (return 3, the later write is kept; tested).
* **Between the current-version read and the `AWSPREVIOUS` read: needs the one-line change above.** With it, only *two* writes inside that sub-second gap could be mistaken, and that is acceptable.
* **Between the `AWSPREVIOUS` read and the put-back: acceptable.** A put-back happens only when another write already landed before ours, so losing data here needs two concurrent writers inside about one API call. Secrets Manager has no compare-and-set (PutSecretValue takes no expected version), so no client-side code can close this completely. Naming it as a known limit in the comment would be enough.
* **A failed current-version read** (an empty `cur`) returns 3: safe (nothing is undone), though the words "another write reached" would then be inaccurate. Wording only; no finding.

**Verdict: Block** (REVIEW.md §6: an Important open after round 2 is a Block, and the tech lead decides). R4-I1 is closed by the one-line guard plus a test, or by the tech lead resolving it in one line (for example, "no hand edits of the secret during a dispatch"; REVIEW.md §5). Nothing else in this diff needs a change.

Reviewer: Block cf94615f09dc2158759e337c92b938e48857fcb9

## Round 6 (diff only; Lead 8's line on #6561, comment 7647116683)
**Head reviewed: 9b89db1eb16bfa6f54dee7b1eb84b94b1e9a83f9.** Commits checked as records only: d85079f1 (review.md), 7f89ea59 and d5e3f36b (PR body).

**Summary: 0 Important, 0 Nit, 0 Pre-existing. R4-I1 is closed.**

**Tests (this copy, live AI off, US$0):**
* `check_staging_wall_user_job.ts`: 34/34.
* `check_staging_wall_owner.ts`: 22/22 (PostgreSQL 18 on 127.0.0.1:54329).
* Mutation, on a scratch copy of 9b89db1e: with the new guard line deleted, the "review round 5" lateread test goes red (33/34), so the test proves the guard.

### (1) The Lead's range: `cf94615f..7752bc08`
* **The guard — correct, and it fixes the root cause.** `staging-wall-user.sh:145` adds `[ "$prev" = "$mine" ] && return 3`. Our own version can only be `AWSPREVIOUS` when a later write has displaced it, so that write is left in place, and the check step dies with "left as it is; run again". This closes the window raised in round 5. A single later write is now never undone at any point in `put_checked`.
* **The known-limit comment — accurate.** `:133-134` names the one window left: two other writes in about the same second, one before the previous-version read and one before the put-back. It names the reason (no compare-and-set in Secrets Manager) and the only other writer (a person editing by hand). This is the residue round 5 called acceptable.
* **The test — sound.** The `lateread` lever fires just after the current-version read, which is exactly the round-5 window. The test checks that the later edit stays, that there is one put and no put-back, that the stop words are right, and that no task or password call is made.

### (2) The runbook line (commit 9b89db1e, outside `cf94615f..7752bc08` but asked for in the same Lead line)
* `deploy/RUNBOOK-deploy.md:56`, right after the "wall user by job" paragraph: "No hand edits of the staging wall-user secret while a dispatch runs (Secrets Manager has no compare-and-set; the job's known limit)." These are the Lead's words verbatim, in the right place. Together with the code comment, it turns the leftover two-writer window into an operating rule.

### (3) Outside the Lead's range, named separately: `7f89ea59..d5e3f36b -- '*.ts'` (CI only; 0d9d3c1d)
* **Owner suite:** migrations now go through `prisma migrate deploy` on the scratch database (as `start.sh:13` does) instead of `psql -f` on each folder. The migration SQL is the same; `migrate deploy` also writes its `_prisma_migrations` table, and the suite never reads that. **No change to behaviour or coverage.** It still passes 22/22.
* **Job suite:** `inputs()` reads the file names the fake `aws` lists (`inputs.list`) instead of reading the folder. The same inputs, in call order, so the override and family checks read the same files. `join(studio, "tools/…")` is only a different spelling of the same path. **No change to behaviour or coverage.** It still passes 34/34.
* No product code changes in this commit; the tech lead accepts it or not, as it is outside the line's range.

**Verdict: Approve.** R4-I1 is fixed (root cause) and proved by a test that fails without the fix; no other Important was ever left open. Per Lead 8, an Approve in this round closes the round-4 Block. This is still a founder merge (`deploy-access.ts`, `service.ts`), and the workflow stays a proposal for a separate pipeline PR.

Reviewer: Approve 9b89db1eb16bfa6f54dee7b1eb84b94b1e9a83f9

## Part 2b (Lead 11), round 1
**PR #6625, branch `claude/runtime-staging-wall-firm`, head reviewed: ead4ecfa96cd87d69c7570b8117ad693e115b075.** Diff only: `git diff origin/main...HEAD` (5 files: `tools/staging-wall-user.sh`, the two checks, `deploy/RUNBOOK-deploy.md`, the PR body). Not a risky PR in LR-133's sense (no money, permissions, schema, CI or merge rules): only defaults, tests and one runbook line change.

**Summary: 0 Important, 2 Nit, 1 Pre-existing.**

**Tests (this copy, PostgreSQL started by `cloud-setup.sh`, live AI off, US$0):**
* `npx tsx --tsconfig api/tsconfig.json tests/check_staging_wall_owner.ts`: 23/23, exit 0.
* `npx tsx --tsconfig api/tsconfig.json tests/check_staging_wall_user_job.ts`: 34/34, exit 0.
* Journey test (`.claude/skills/journey-test`): not run, score n/a. The PR changes no screen and no user path (an ops job's defaults and its checks; the PR body says "Before and after: nothing visible").

### (1) Is sample-demo right, read from the code? Yes.
* **Seat limits, from the migrations.** `20261114015002_pf3_platform_tables/migration.sql:454-455` sets solo 1 and team 5. `20261205213000_shared__pf118_analytics/migration.sql:76-77` sets internal 20 with `active=false`. No later migration changes `seats_limit`: the only writer is the `platform_limit_change` trigger (`20261119051500_pf15_limit_changes:87`), and no migration inserts a change. `qa741_sample_plan_prices` changes prices only.
* **The seed.** `seed-sample-firms.ts:123-137` `seedDemoFirm` creates `sample-demo` with status ACTIVE and an ACTIVE subscription on `internal`, and no staff, invitations or cases. `samples/firms.json` gives sample-firm 3 users and sample-solo 1 (team and solo plans, `seed-sample-firms.ts:84`). By `seatsUsed` (`entitlements/limits.ts:82-85`: ACTIVE and SUSPENDED staff plus invitations not accepted, revoked or expired), the free seats are sample-firm 2, sample-solo 0 and sample-demo 20. The PR body's table is correct.
* **`active=false` does not touch the seat check.** `firstOwnerRefusal` (`identity/session/first-owner.ts:35-41`) reads `seatLimitOf` → `PgEntitlements.limitOf` → `platform_entitlement_limit`. Its latest definition (`20261121130000_pf15b_plan_booking/migration.sql:146-186`) joins the live subscription's plan and never filters on `p.active`. Every `active` filter in the code is on plan choice: sign-up (`firms/signup.ts:144,182`), plan change (`billing/plan-change/service.ts:60`), booking triggers (`pf15b:69,121`), `checkDowngrade` (`limits.ts:109`) and the Stripe setup.
* **`tools/first-owner.ts --accept-in-task`** (`:75-111`) refuses on the settings guard, an unknown key (exit 3), the email already on the staff, an open first-Owner invitation, and `firstOwnerRefusal` (production, a staff member signed in, no seat). Nothing in it reads the plan's `active`, the Demo marker, or whether the firm has staff or an Owner. `firstOwner()` (`first-owner.ts:53-105`) adds the same three conditions under the firm lock and nothing more.
* **The accept path** (`identity/session/service.ts:120-169`) refuses a firm that is DELETED or SECURITY_LOCK, an invitation that is not valid, and an inviter refusal. For `system:first-owner` the inviter refusal is OWNER-only plus the same three conditions (`:176-178`). It also refuses an email already on the staff or signing in to another firm. Nothing needs an existing Owner or staff member, and nothing reads the plan's `active` or `platform_firm_demo`. Sign-in (`session/sign-in.ts:204-251`) checks only staff ACTIVE and firm not SECURITY_LOCK.
* **The Demo marker** (`demo-firm/service.ts:1-12`) only keeps the firm out of Business numbers and bars a move to a paid plan. It sets no rule on staff or invitations. `sample-demo` is not the smoke user's firm (`sample-firm`), so check 8's firm B stays a second firm. The wall user is an Owner without a licence on either firm, so the choice does not change which probes it can reach.
* **The proof runs on the app's own code.** The owner check's dry run (exit 0) and real run on `sample-demo` go through the real `firstOwnerRefusal` and accept, on a scratch database migrated with every migration. So the claim is backed by the gate itself, not only by the test's own SQL.

### (2) Do the tests still prove what they did? Yes.
* **The seat refusal stays tested, real and dry:** `check_staging_wall_owner.ts:97-100` (`sample-solo`, exit 2, "no free seat", no invitation written), unchanged by the diff.
* **A gap is closed.** On main, the owner check ran its real path on `sample-firm` while the job's default was `sample-solo`. No test ran the job's default firm against the seed, which is how the seat refusal reached staging. The real path now runs on the job's default firm, and the new 2b check (`:105-111`) pins `DEMO_FIRM_KEY` and its seat count (`internal 20 0`). The job check pins the default `--firm` (`check_staging_wall_user_job.ts:145`), the DRY RUN line and the other-firm FAIL words, and the test never sets `WALL_FIRM`, so the script's own default is what is tested. The builder's mutation note (default back to sample-solo → 25/34) fits these assertions.
* The guard, idempotence, half-accept, B3/B5 and token-leak checks move to `sample-demo` one for one. They are not weakened (counts and words are unchanged).

### (3) Is the PR body accurate? Yes.
* The caveat is right. Only `seedFirmsAndValues` in `identity/sample-seed.ts:35-39` calls `seedDemoFirm`, and only under `PLATFORM_SAMPLE_SEED=on`. `deploy/cdk/lib/service-checks.ts:75` refuses that setting on AWS. The demo reset (`demo.ts:51`) and the file's own CLI (`seed-sample-firms.ts:192`) run only `seedSampleFirms` (and settings). So staging got its Sample firms by a route that does not add `sample-demo`, unless someone ran the Demo step by hand. **For the Lead:** expect exit 3 on the next dry run rather than "may". The PR handles that safely (nothing written, ask on #6466), and adding the firm on staging is outside this ruling (no seed change).
* The workflow file (`.github/workflows/staging-wall-user.yml`) sets neither `WALL_FIRM` nor `WALL_EMAIL`, so the script's defaults govern, and "no change to the workflow file" holds. The `active=false` sentence and the sources line check out (see (1)).

### Findings
1. **Nit** (test gap): `tests/check_staging_wall_user_job.ts:145` pins the default `--firm` but not the default `--email`. A wrong `WALL_EMAIL` default (`tools/staging-wall-user.sh:37`) would still pass, because the script compares the secret with its own default. Fix: also assert `command[command.indexOf("--email") + 1] === WALL`.
2. **Nit** (duplicated logic): `tests/check_staging_wall_owner.ts:107-109` re-implements `seatsUsed` and the seat-limit read in its own SQL. If the app's count changes, this check could drift from it. The dry run's exit 0 already proves the real gate. Fix: call `seatsUsed(raw, id)` and `seatLimitOf(raw, id)` from `entitlements/limits.ts`.
3. **Pre-existing** (wrong label, not in the diff): `tests/check_staging_wall_owner.ts:103` says "(the smoke user's firm)", but the case is `sample-solo` with a planted sign-in. The smoke user is on `sample-firm`. Fix (later row): "a firm whose staff has signed in (the smoke user's firm stands for this)", or drop the parenthesis.

**Verdict: Approve.** No Important. The two Nits are optional. This is the root-cause fix of the dry-run refusal: the default now names a firm with a free seat by the app's own gate, and the tests now run the job's default firm.

Reviewer: Approve ead4ecfa96cd87d69c7570b8117ad693e115b075
