# Break report: SE-4a `tools/staging-member.ts --attach-in-task` (branch claude/runtime-se4a-attach)

Head: `94ced4ffdddc6e64a1f0409209733d34cb6e73e4` (one commit on origin/main). Concept: SE-4 `concept.md` §3 (b), §4 (Lead approval 9f8ebb2a48).
Paths under `prototype/studio/`. Sign-in and permissions paths. Scratch databases only, on :54329, dropped after each run.

**Verdict: Breaker: Changes 94ced4ffdddc6e64a1f0409209733d34cb6e73e4** (0 Blocker, 1 Major, 2 Minor).

## How it was attacked
* The branch's own check `tests/check_se4a_attach_in_task.ts`: **22/22 pass** (its scratch DB was dropped).
* A breaker script (scratchpad, not committed): it creates `xr_studio_se4a_break_<pid>`, migrates it, seeds it and drops it. It drives
  `attachInTask` over the recorded fake Cognito (`tests/fixtures/pf4bs-cognito/fake-sign-in.ts`). After that, each bound person signs in through the
  fake pool. The real guard is used: `CognitoIdentity` with the fake's JWKS, then `PlatformIdentity.signedInAtDoor` (`api/src/platform/identity/service.ts:142-199`).

## Findings

### M1 (Major): a seeded row whose roles drifted is bound anyway, and the run line reports the file's roles instead
BR-3 (no role change) says the roles read after the attach equal the roles before it **and the file's `rolesOf`**. The tool reads the row's grants (`have`,
`tools/staging-member.ts:159`). It never compares them with the file's `roles` (`:143`). It binds whatever the row holds.
* Repro (scratch DB, seeded): `insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), <sample-firm id>,
  <user-O id>, 'OWNER', 'someone')`. On staging, an Owner does the same through Team. Then `attachInTask(…, {firm: "sample-firm", actor: "user-O"})`.
* Expected: exit 2 (refused, nothing bound). The row's roles `CASE_OFFICER + OWNER` are not the file's `CASE_OFFICER`.
* Actual: dry run exit 0. Its line says "user-O (CASE_OFFICER) … holding CASE_OFFICER + OWNER". Real run exit 0, and its line says only
  "user-O (CASE_OFFICER) on sample-firm … bound" (`:156`, `:178`). The row is bound. The guard then signs user-O in with
  `roles ["OWNER","CASE_OFFICER"]` on `sample-firm`.
* Why it matters: the job (SE-4b) logs exactly this line ("actor id, the file's roles", concept §3 b). The founder is told that a Case officer got a sign-in,
  while the bound person is a firm Owner. A row with every grant ended binds the same way, as a person with no role. The test's BR-3 case
  (`tests/check_se4a_attach_in_task.ts:144-145`) only covers rows that never drifted, so it cannot see this.
  SE-4b's BR-6 would fail the job only after the bind, with the password already set.
* Fix direction (not done here): refuse with exit 2 when `have` ≠ `roles`, both before and under the lock. Add one fail case to the test.

### m1 (Minor): the "Sample address" guard accepts non-Sample domains
`tools/staging-member.ts:144` `/@[a-z0-9.-]*\.?example\.com$/` makes the dot optional, so the domain is not anchored.
`node -e` shows `a@notexample.com → true` and `a@evil-example.com → true`. The address comes from `samples/firms.json` in the repository, so this is
defence in depth only. The concept asks for an address that "ends in `.example.com`". Anchor it with `/@([a-z0-9-]+\.)*example\.com$/`.

### m2 (Minor): exit 4 does not check that the stored subject is the pool's user for the file's address
`:162` and `:171` answer 4 for any non-null `identitySubject`. Per concept §3 (c), SE-4b then sets a password on exit 4 for a person who is not yet in
`estate` and has never signed in. It sets it by username = email, which may be a different Cognito user from the bound `sub`. Nothing is escalated:
the unbound user answers UNKNOWN_STAFF. But the job would set a password that opens nothing, and BR-6 fails without a clear reason. Comparing
`identitySubject` with the pool's `sub` (read-only) before exit 4 would make the answer exact.

## What held (attempt: expected = actual)
* Non-seeded or real person: an actor that is not in the file, or a wrong-case actor (`USER-T`), is exit 2. A firm outside the file, or a wrong-case key (`Sample-Firm`), is exit 2.
  `actor_id` is unique and set only by the seed, and invited staff have none, so an invited or real person cannot be reached by actor id.
  The address used is always the file's, never an argument (`--email` is refused by `attachArgsOf`).
* A row on another firm: user-S named on sample-firm is exit 2. The row is read with `firmScope(firmId, {actorId})`.
* Changed email: exit 2, both before the lock (`:161`) and under it (`:170`). The mutation (dropping the first check) is still caught by the
  test's "no longer the file's" words.
* DEACTIVATED and SUSPENDED rows: exit 2. SECURITY_LOCK, DELETED, ABANDONED and PROVISIONING firms: exit 2, dry or real.
  PAYMENT_HOLD binds, which matches session/service.ts.
* A subject already bound elsewhere: exit 2, also when the other row is DEACTIVATED (`platform_staff_firm` ignores status). No audit line is written.
* Concurrency: 6 parallel runs for user-T gave `[0,4,4,4,4,4]` with exactly 1 audit line. R, R and S in parallel gave `[0,4,0]`. `lockFirm` plus the
  re-read under the lock hold. The unique `identity_subject` index stays the last guard.
* Outside test, cognito or the expected pool: production, local, identity=local and another pool are each exit 2, with no write and no provider call
  (`inTaskSettingsRefusal`). The CLI under `local` gives exit 2. Combining `--accept-in-task` and `--attach-in-task` is refused as usage.
* No role or seat is changed: grants are untouched, no staff row is added, seats stay at 3 of 5 before and after, and there is no invitation or STAFF_JOINED.
* Nothing printed: no tool answer holds an address. The audit `detail` is `{staffId, actorId, signIn_before/after}`, with 0 rows matching `@`.
  An error prints `e.name` only (`:192`).
* Guard, end to end: after the bind, each person signs in at the fake pool. `signedInAtDoor` finds them by `identitySubject`, which gives user-R `OWNER+CASE_MANAGER`,
  user-T `CASE_MANAGER` and user-S `OWNER+CASE_MANAGER` on their own firms, with the right staff id. This matches `rolesOf`, except for the drifted row in M1.

## Round 2: head `3262c087374887408ddec7bc4b663583fb1ff180`
Diff checked: `git diff 94ced4ffdd..3262c08737`. In `tools/staging-member.ts`: the role check before the lock (`have` ≠ `roles` gives exit 2) and again under the lock;
`SAMPLE_ADDRESS` anchored; the settings refusal names `--attach-in-task`. The test now has 27 cases; **27/27 pass**. The same breaker script was rerun on a
fresh scratch DB, which was dropped afterwards (no `%se4a%` database is left).

**Verdict: Breaker: Approve 3262c087374887408ddec7bc4b663583fb1ff180** (0 Blocker, 0 Major; m2 is still open, as the PR says).

| Attempt | Expected | Actual |
|---|---|---|
| M1 repro: user-O gets an extra OWNER grant; dry run, then real run | exit 2, nothing bound | exit 2 both times, "the row now holds CASE_OFFICER + OWNER, not the file's roles"; user-O not bound. **Fixed** |
| The extra grant is ended again, then the tool is rerun | binds | exit 0, and the guard gives user-O only `CASE_OFFICER` |
| user-R loses CASE_MANAGER (a narrower role set) | exit 2 | exit 2, "now holds OWNER" |
| user-R with every grant ended | exit 2 | exit 2 |
| An already bound row whose roles drift (ADMIN added), then a rerun | not exit 4 with roles that are wrong | exit 2, so the job (SE-4b) will not log the file's roles for it. This is acceptable: it is a refusal, and the tech lead decides |
| A role change while the tool waits for the firm lock | serialized | held by reading the code: `changeRoles` runs in `inFirm`, which takes the same `platform_firm … for no key update` row lock (`api/src/platform/identity/service.ts:287`) as `lockFirm`, and the tool re-reads the grants under that lock |
| m1: `a@notexample.com`, `a@evil-example.com`, `@example.com`, `a b@example.com` | refused | all false; `x@example.com` and `x@sample-firm.example.com` pass. **Fixed** |
| Round 1's held cases (suspended and deactivated rows, closed firms, wrong case, a sign-in bound to a deactivated row elsewhere, 6 parallel runs, R, R and S in parallel, guard end to end, no email in answers or audit) | as before | all held again: `[0,4,4,4,4,4]` with 1 audit line; the guard gives each person exactly the file's roles |

Still open (Minor, accepted in the PR): **m2.** Exit 4 does not compare the bound `identitySubject` with the pool's `sub` for the file's address.
