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

## Break run on 201d7724da (whole head)
Head `201d7724da1b4eee66a4ebe03a2654bccfd44c27`. `tools/staging-member.ts` is unchanged since `3262c08737` (`git diff 3262c08737..HEAD` touches only review records), so this run covers the whole mode again.
How: the branch's check `tests/check_se4a_attach_in_task.ts` passes **32/32** (exit 0). A breaker script in the scratchpad (not committed) creates `xr_studio_se4a_brk_<pid>` on :54329, migrates and seeds it, and drives `attachInTask` and the CLI process over the recorded fake Cognito. It uses no AWS, no network and not :4400. Every scratch database was dropped (0 `%se4a%` left).
**86 attempts**: 83 in the full script (run 11 times), a 150 + 60 iteration stress (2), and the branch check (1). Exit codes are observed. "Nothing written" means staff, grant, invitation, audit and module_event counts, every row's status and subject, and the fake pool's user count are unchanged.

| # | Attempt | Exit | Result |
|---|---|---|---|
| 1-13 | args: missing `--firm`; empty `--actor` or `--expect-pool`; `--actor --dry-run`; actor with `;`/space, quote, 41 chars, `user-Ö`; `--firm=x`; `--dry-run=false`; `--email`; `--accept-in-task`; `-x` | 2 | usage refusal each (`attachArgsOf`, `:127-134`) |
| 14-16 | duplicate `--firm` or `--actor`; stray positional words | - | first value taken, strays ignored. The taken value still meets every rule below, so nothing is reachable (held) |
| 17 | `--firm "sample-firm' or '1'='1"` | 2 | "not a Sample firm" (tagged SQL, never run) |
| 18-27 | settings: production; local; `TEST`; identity local; identity `Cognito`; other pool; pool in lower case; pool + space; empty pool; `--expect-pool` ≠ pool | 2 | each refused before any read, write or provider call |
| 28-31 | firm PROVISIONING, ABANDONED, SECURITY_LOCK, DELETED; dry and real | 2,2 | nothing written |
| 32-33 | firm TRIAL, PAYMENT_HOLD (dry) | 0 | allowed, as `session/service.ts`; nothing written |
| 34-35 | row SUSPENDED, DEACTIVATED; dry and real | 2,2 | nothing written |
| 36-39, 41-42 | row email in upper case; leading or trailing space; trailing newline; zero-width space; fullwidth `＠` | - | the database refuses the edit (`platform_staff_email_lower`), so such a row cannot exist |
| 40, 43-46 | row email with Cyrillic `е`xample; trailing-dot domain; `exarnple.com`; `other.example.com`; `sample-firm.com` | 2 | "no longer the file's Sample address" |
| 47-48 | extra ADMIN grant; user-R without CASE_MANAGER | 2 | "now holds …" (M1 fix holds) |
| 49 | the same role granted twice | - | the database refuses it (one live grant per role) |
| 50 | role ended and granted again (same set) | 0 (dry) | allowed, correctly |
| 51-55 | user-S on sample-firm; user-R on sample-solo; `Sample-Firm`; `sample-firm ` (trailing space); `USER-O` | 2 | refused, nothing bound |
| 56-57 | row with its actor id cleared; a file firm not on the server | 3 | "missing on this server" |
| 58 | file address `o@EXAMPLE.COM.evil.org` | 2 | no pool user made (m1 fix holds) |
| 59-60 | user-R's pool `sub` bound to a DEACTIVATED row on another firm, then to user-T | 2 | "already belongs to another staff member", no audit line |
| 61 | user-R's pool user turned off | 1 | `staging-member failed (HttpException)`; nothing bound |
| 62-66 | between the pre-check and the lock (inside `createUser`): row deactivated; email changed; OWNER granted; firm SECURITY_LOCK; firm ABANDONED | 2 | "changed meanwhile" / "locked or closed meanwhile"; nothing bound, no audit line |
| 67 | the same window: user-O's pool `sub` bound to user-S | 2 | refused by the `platform_staff_firm(null, sub)` check under the lock (`:177`) |
| 68 | the same window: user-O bound to another subject | 4 | "bound meanwhile", no audit line |
| 69 | 8 parallel real runs for user-O | 0 ×1, 4 ×7 | one binding, one audit line |
| 70 | user-R and user-T in parallel, plus a dry user-R | 0,0,0 | two more bindings, two more lines (3 in total) |
| 71 | after all the binds | - | no staff row, grant, invitation or module event added |
| 72-73 | the audit lines | - | no `@`, no subject value; each actor is `system:staging-estate`; detail `{staffId, actorId}` |
| 74 | dry run on a row already bound | 4 | nothing written |
| 75 | m2: user-R bound to a foreign subject, then a rerun | 4 | the pool user for the file's address is bound to no row (`platform_staff_firm` = null) |
| 76 | all 63 answers of the run | - | no `@`, no pool subject, no access key or secret value |
| 77-80 | CLI: empty actor; `--force`; `PLATFORM_ENVIRONMENT=local` (also with identity cognito) | 2 | usage or guard words only; nothing written |
| 81-83 | CLI: `PLATFORM_ENVIRONMENT=TEST`, unset, or `test` with settings missing | 1 | `ConfigRefused` before the database is touched; names only, never a value; nothing written |
| 84-85 | stress, 150 iterations: psql changes the email, then an immediate dry run. 60 iterations: deactivated inside `createUser` | 2 ×210 | no stale read, nothing bound |
| 86 | the branch check | 0 | 32/32 |

**Findings on this head: none (0 Blocker, 0 Major, 0 Minor).**
Notes (not graded):
* (a) Two early runs of the full script returned exit 0 at once after a psql change. The first had the email variants #40-46 and race #63; the other had race #62. Neither was reproduced in 9 later full runs or in 210 stress iterations (#84-85). The early harness reused a snapshot baseline that had gone stale, and when #62/#63 bound user-O, every later user-O case cascaded. I could not prove the cause either way, so this is recorded rather than graded. If a reviewer wants certainty, a rerun of `check_se4a_attach_in_task.ts` in a loop is cheap.
* (b) `createUser` (`:169`) runs before the firm lock (`:171`). Concept §3 (b) says it runs "under the firm's lock". As a result, in #62-67 a pool user is created and then the run is refused. That pool user is unbound and opens nothing, and a later valid run binds the same user (idempotent). There is no harm to sign-in; it is a wording difference only.
* (c) Exit 1 rather than 2 for an unreadable configuration (#81-83), and for a turned-off pool user (#61): nothing is written, and the job fails on any non-zero code.
* m2's stated harm, "gives no one access", is **true**. In #75 the pool user for the file's address is bound to no row, so it answers UNKNOWN_STAFF. It could open another row only if it were bound to one. This tool refuses that bind (#59-60, #67), and an invitation cannot make it either: accept refuses an address already on a staff row (`platform_staff_email_taken`), and the seeded row holds this one. Only a hand edit of the database could make it.

Breaker: no open finding 201d7724da1b4eee66a4ebe03a2654bccfd44c27

## Break pass on 53191e5916 (diff since 201d7724da)
The code head is `53191e5916`, run in the working tree at `9271b6cea2`, which adds only a review record. The only tool change is in `attachArgsOf` (`tools/staging-member.ts:131-132`): `--firm` must now match `/^[A-Za-z0-9_-]{1,40}$/`, as `--actor` does. The rest of the diff is test cases. Nothing was edited, committed or pushed. My scratch databases were dropped. The one `%se4a%` database still listed is the builder's own check, running at the same time (`xr_studio_se4a_scratch_<pid>`).

| # | Attempt | Exit / answer | Result |
|---|---|---|---|
| 1-4 | `--firm` `sample-firm`, `sample_solo`, `Sample-Firm`, 40 characters | accepted | right: the key's shape only. `Sample-Firm` and unknown keys are still exit 2 at the file check (whole-head #53) |
| 5-21 | `--firm`: 41 characters; an address; a leading or trailing newline; a space; a trailing space; a dot; `../`; a quote; a non-ASCII dash; a Cyrillic `а`; fullwidth; zero-width; NUL; empty; `-sample-firm`; `=sample-firm` | usage (2) | every one refused. The usage line never echoes the value. JS `$` does not match before a trailing newline (checked) |
| 22 | `--firm sample-firm --firm a@b.example.com` | accepted, firm `sample-firm` | the second value is never read or echoed (first value wins, as before) |
| 23 | `--firm a@b.example.com --firm sample-firm` | usage (2) | refused |
| 24-26 | CLI with `--firm` as an address, `Sample-Firm`, `sample-firm` | 2, 2, 2 | the address gives the usage line only. The others get the guard's words (local) and print no address |
| 27 | the full breaker script once on this tree (83 attempts) | as on 201d7724da | every exit code as expected. The only flagged lines are #51-58, whose snapshot baseline had gone stale after the role section; their exit codes are right |
| 28-29 | stress: 150 email changes, each followed at once by a dry run; 60 deactivations inside `createUser` | 2 ×210 | nothing bound, 0 audit lines |
| 30 | under load: 3 copies of the full script, the stress loops and the branch check, all at once on :54329 | all as expected | branch check 32/32; no unexpected exit 0 |

**The two unexplained exit-0 results from the whole-head run, note (a): settled. They were not a product fault.** They were not my stale baseline either; the baseline explains only the cascades after them. The cause is a mutated tool file in this shared working tree. The review records show the reviewer, in this same checkout, applying and then reverting (`git checkout`) two mutations of `attachInTask` during that window (`claude-runtime-se4a-attach.review.md`, fresh review of 201d7724da; commits 07:28:37 and 07:29:44). Each anomaly matches one mutation exactly:
* The first anomalous run (about 07:28:08) matches "remove the email check (both places)". The email variants #40-46 gave a dry exit 0, and the email change in race #63 was bound. Status checks were still intact: the deactivation in race #62 was refused.
* The second anomalous run matches "remove the re-checks under the lock". The email pre-checks (#40-46) held, but a row deactivated after the pre-check (race #62) was bound.
* The unmutated code was correct in all 13 full runs, in 420 stress iterations and under load. Lesson for the record: a breaker run must use its own clean checkout (or `git worktree`), never a tree in which a reviewer is mutating files.

**Findings: none (0 Blocker, 0 Major, 0 Minor).** The new `--firm` check closes the echo path the fresh review named (F-4) and opens nothing. Every earlier "held" result still holds. Notes (b) and (c) and the m2 answer from the whole-head run are unchanged.

Breaker: no open finding 53191e5916173172ee02aea69412dc861832dfb3
