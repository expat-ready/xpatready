# Review: SE-4a, `staging-member.ts --attach-in-task` (round 1)

Branch `claude/runtime-se4a-attach`, head `94ced4ffdddc6e64a1f0409209733d34cb6e73e4`, diff `origin/main..94ced4ffdd` (2 files: `prototype/studio/tools/staging-member.ts` +88, new `prototype/studio/tests/check_se4a_attach_in_task.ts` +163). Read against the approved concept `product/screens/SE-4/concept.md` (origin/claude/nice-bell-lu91w6; Lead approval 9f8ebb2a48) §3 (b), §4 BR-1..BR-6, §5 SE-4a, and root `REVIEW.md`. **Risky PR** (sign-in: it binds a Cognito sign-in to a staff row; REVIEW.md §5).

**1 Important, 3 Nit, 0 Pre-existing**

Run here: `PATH=…/node-v24.21.0/bin:$PATH ./node_modules/.bin/tsx --tsconfig api/tsconfig.json tests/check_se4a_attach_in_task.ts` (from `studio/`, PostgreSQL on :54329) → **22/22 passed**.

## What holds (checked, no finding)
* **Settings guard (BR-1).** `inTaskSettingsRefusal` (from `first-owner.ts:73-78`) runs first; production, local, `PLATFORM_IDENTITY` not cognito and another pool are each refused with exit 2 and no row, audit line or provider user (test, section 1), and the tool's own process refuses under `PLATFORM_ENVIRONMENT=local` (section 5).
* **Lock and re-check, compared with `session/service.ts` accept (:124-176) and `memberInTask`.** The bind runs in one transaction under `withFirm`, takes `lockFirm` (the bounded `for no key update` that every staff change takes through `inFirm`, `identity/service.ts:287`, and that a firm status update conflicts with), then reads the firm status, the row's status, email and `identitySubject` again before writing. Taking the lock, then checking again, then writing is the order accept uses. The `sub` check uses `platform_staff_firm(null, sub)` (SECURITY DEFINER, across every firm, `migrations/20261121120000_pf12b2_door_lookups/migration.sql:17-19`), not `platform_staff_email_taken` (challenge M1), and the unique `identity_subject` stays the last guard. If two runs bind the same subject at once, the second fails on the unique key and exits 1. No row is changed and nothing is printed: the catch prints only `e.name`.
* **Audit line.** One `platform.staff.sign_in_bound` as `system:staging-estate`, inside the binding transaction (it fails closed, so a refused line rolls the bind back). Its detail holds only the staff id and the actor id, with no email and no subject. The test proves one line per bind and none on a rerun or a refusal.
* **Nothing printed (BR-5).** Every answer names the actor id, the file's roles and the seats, and no email. The test checks every answer and the child process's stdout and stderr.
* **No role, person, grant, invitation or seat; no `STAFF_JOINED`** (BR-3, concept §3 b). The test compares roles before and after against the file's `rolesOf`.
* **Exit codes** 0/2/3/4/1 as the leaver's; the dry run writes nothing (rows, bindings, audit, provider users).
* **Mutation** claimed in the PR (drop both email checks → the changed-email line fails): consistent with the test. Dropping only the first check also fails it, because the words then differ ("changed meanwhile").

## Findings

### I-1 Important: the Sample-address guard accepts addresses outside `example.com`, and BR-2's `.example.com` rule has no failing test
* **Where:** `prototype/studio/tools/staging-member.ts:147` (the line `if (!/@[a-z0-9.-]*\.?example\.com$/.test(email)) …`).
* **Bug class:** a weak pattern, and a test that proves nothing.
* **What:** `[a-z0-9.-]*` followed by an optional `\.` matches any domain that merely ends in the letters `example.com`. Run here: `a@notexample.com` → true and `a@evil.com.badexample.com` → true. The concept (§3 b: "ends in `.example.com`"; §4 BR-2: "the file's `.example.com` email") and the code's own comment ("an example.com address") say otherwise. This is the one check that keeps a non-Sample address in `samples/firms.json` from becoming a real staging sign-in through `AdminCreateUser`. No test case reaches this line: every refusal in the test is caught by an earlier or later rule. Deleting the line leaves the test at 22/22. Concept §4 asks for a pass and a fail for each business rule.
* **Fix:** anchor the domain, e.g. `/^[^@\s]+@(?:[a-z0-9-]+\.)*example\.com$/` (also accepts the bare `example.com`; drop `*` to `+` if only subdomains should pass). Add a fail case through `attachInTask`'s `firms` parameter, as the "not on this server" case does: a file user whose `email` is `x@notexample.com` is refused with exit 2, nothing is bound and no provider user is made.

### N-1 Nit: the settings refusal names the wrong flag
`tools/first-owner.ts:74-75` (reused at `staging-member.ts:141`) answers "Refused: --accept-in-task runs only where…" for an `--attach-in-task` run. The job log would point an operator at a flag they did not pass. Bug class: misleading message. Fix: let `inTaskSettingsRefusal` take the mode's flag name, or word it as "this in-task mode". The test at section 5 matches only "only where PLATFORM_ENVIRONMENT is test", so it stays green.

### N-2 Nit: the under-lock re-checks are not exercised
`staging-member.ts:166-170`, the branches "locked or closed meanwhile", "the row changed meanwhile" and "bound meanwhile by another run". Only the `taken` branch is reached by a test. Removing the three re-checks keeps the test at 22/22. A second run that loses the race would then answer exit 2 "already belongs to another staff member" instead of exit 4. It stays safe, thanks to `taken` and the unique key, but the words and code are wrong, and SE-4b reads exit 4 as "already bound". Bug class: untested race branch. Fix: one case that runs two `attachInTask` calls for the same actor with `Promise.all`, expecting codes {0, 4}, one binding and one audit line.

### N-3 Nit: the provider call happens before the lock, unlike the concept's wording
The concept (§3 b) says "Under the firm's lock it calls the app's own `admin.createUser(email)`". The code calls it first (`staging-member.ts:162`) and locks afterwards. The PR body states this order, and it is arguably the better one, because no provider call is made while the firm lock is held. The cost is that a run refused under the lock leaves an unbound Cognito user with that Sample address. That user opens nothing, since the guard finds staff by subject. Bug class: unrecorded change from the concept. Fix: one line in the PR or in `screens/SE-4/challenge.md` that records the order and the reason (CLAUDE.md: never deviate silently).

## Questions (left-out work, P-582)
* The concept's §5 touch list for SE-4a names "a module-row page (P-712)". The diff has none. The `module-cards` CI check decides whether `tools/` counts as a module (R15-C4's `staging-member.ts` PR, #6782, had none). If it does not, the Lead may drop the item from the touch list.
* The concept says the address must be "none of the secret's smoke, wall or leaver emails". The tool cannot read the secret, and the requirement that the address equal the file's own address covers this. SE-4b's job should still pass no email at all, as the concept says.

## Journey test (`.claude/skills/journey-test`, reviewer role)
Not applicable, so no score out of 10. This part has no screen and no person-facing journey: it is a staging command-line task. The person's journey (sign in on staging, then Home shows that person's own roles, BR-6) is proved in SE-4d on staging, after SE-4b and SE-4c.

Reviewer: Changes 94ced4ffdddc6e64a1f0409209733d34cb6e73e4

## Round 2 (diff only: `git diff 94ced4ffdd..3262c087374887408ddec7bc4b663583fb1ff180`)

**0 Important, 1 Nit, 0 Pre-existing** (new in this diff; round-1 findings referred to by number)

Run here at 3262c08737: `check_se4a_attach_in_task.ts` → **27/27 passed**.

### Round-1 findings
* **I-1: fixed (root cause).** `SAMPLE_ADDRESS = /^[^@\s]+@(?:[a-z0-9-]+\.)*example\.com$/` (`tools/staging-member.ts:122`) is anchored at both ends and replaces the loose pattern (`:146`). It has a fail case through the `firms` parameter (`o@notexample.com` and `o@evil.com.badexample.com` → exit 2, nothing bound, no provider user) and a pass case on the pattern itself (`example.com` and its subdomains accepted; `a@example.com.evil.org` refused). Deleting the check now fails the new line.
* **N-1: fixed.** The settings refusal names `--attach-in-task` (`:140`), and a test line checks it. The shared `inTaskSettingsRefusal` is left unchanged, so `first-owner.ts` and the leaver mode keep their words.
* **N-2: fixed.** Two concurrent runs for `user-T` give exit codes {0, 4}, one binding and one audit line. I checked it with a mutant: removing the under-lock `if (row.identitySubject) return { code: 4 … }` (`:175`) turns that line FAIL (26/27), so the test proves the re-check under the lock.
* **N-3: kept**, and the reason is now in the PR body (the provider call is made outside the lock; an unbound Cognito user opens nothing). Accepted.

### Breaker M1 (live roles must equal the file's `rolesOf`), as checked in this diff
* Before the lock (`:164-165`): the row's live grants, sorted, must equal the file's roles, or the answer is exit 2 naming the live roles. The fail test covers a widened row (an extra OWNER grant), dry and real, and a row whose grants are all ended. Both give exit 2, nothing bound, no audit line. Pass: the existing real-run and BR-3 lines.
* Under the lock (`:174`): the same comparison is added to the row re-check.
* The role check now comes before the "already bound" check. A person bound earlier whose roles were changed afterwards therefore answers exit 2, not 4. Under concept §3 (c) the job then sets no password and leaves that person to the tech lead. This is conservative and consistent with BR-6, so I raise no finding.

### R2-N1 Nit: the under-lock role re-check is not exercised
`tools/staging-member.ts:174`: removing `|| row.grants…join("+") !== roles.join("+")` from the under-lock re-check keeps the test at 27/27 (mutant run here). The check before the lock catches every case the test sets up, and the lock serializes role changes (`inFirm`), so the code is sound. Only the proof is missing. Bug class: untested race branch (as N-2). Fix, if wanted: give `attachInTask` an optional hook that runs after `createUser`, use it in a test to grant a role there, and expect exit 2 "changed meanwhile".

### Journey test
Still not applicable (no screen; see round 1).

Reviewer: Approve 3262c087374887408ddec7bc4b663583fb1ff180

## Fresh review of 201d7724da (whole head)

A fresh reviewer, with no earlier round on this PR (REVIEW.md §6), reviewed the whole of `git diff origin/main...201d7724da` against concept SE-4 (origin/claude/nice-bell-lu91w6, §3 (b), §4 BR-1..BR-5, §5 SE-4a) and root `REVIEW.md`. **Risky PR** (sign-in, §5). There is no screen, so the journey test does not apply and gives no score: this is a staging command-line task, and the person's journey is SE-4d's (BR-6).

**1 Important, 3 Nit, 0 Pre-existing**

**Runs on this head:**
* `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_se4a_attach_in_task.ts`, run from `prototype/` with PostgreSQL on :54329: **27/27, exit 0.**
* The concept's mutation removes both email checks in `attachInTask`: **18/27, exit 1.** The changed-email case fails ("code 0 … bound"), and the later cases fail after it. The file was restored with `git checkout`, and `git status` is clean.
* A second mutation removes the under-lock firm re-check (`:172`) and the under-lock row re-check (status, email, roles) (`:174`, leaving only `!row`): **27/27, exit 0.** See F-1. The file was restored the same way, and `git status` is clean.
* The CLI called with a missing `--actor` prints the usage line and **exits 2**.

**Exit codes seen in the test:** 0 (bind, dry run), 2 (every refusal, including the settings guard in the tool's own process), 3 (no firm or row here) and 4 (rerun, race loser). Exit 1 is the catch at `:209`, which prints `e.name` only. I did not run it.

**What holds (checked, no finding):**
* The settings refusal is the function's first statement (`tools/staging-member.ts:140-141`). It comes before any read, provider call or write. Test section 1 checks the binding, the audit line and the provider-user count for production, local, identity=local and another pool.
* `platform_staff_firm(null, sub)` searches across firms and ignores status (`migrations/20261121120000_pf12b2_door_lookups/migration.sql:17-19`).
* `lockFirm` is the same bounded `for no key update` that staff changes take.
* There is exactly one audit line per bind, inside the bind's transaction. Its detail holds the staff id and the actor id, with no email and no subject. The race test and the real-run and rerun counts prove it.
* No answer, and neither stream of the child process, holds an email address.
* No person, grant, invitation or seat is added.
* Earlier rounds' I-1, N-1, M1 and m1 are fixed. N-3 and m2 are kept, with reasons I accept.

### F-1 Important: the under-lock re-checks of firm status, row status, email and roles are claimed but unproven (escalates R2-N1, and the part of N-2 its fix left open)
* **Where:** `prototype/studio/tools/staging-member.ts:172` and `:174`. The claims are in the PR body (`claude-runtime-se4a-attach.pr-body.md:11`, "Under the firm's lock it checks the row again") and in its M1 answer (`:52`, "checked before and under the lock, with a fail test").
* **Bug class:** test proves nothing (an untested race branch on a sign-in path).
* **What:** N-2's race test reaches only the `identitySubject` branch (`:175`). Deleting both lock-time guards above leaves the test at 27/27 (run above). These guards are the only thing that stops a bind when, between the first read and the lock, the firm is locked, the row is deactivated, the email is changed or a role is granted. On a risky PR (§5), the "checked again under the lock" claim needs a failing test. Reading the code, it is sound today. Without a test, though, removing a guard stays green, and the PR text says a test exists.
* **Fix (test only, no tool change):** `attachInTask` already takes `d.admin`. In the test, pass a wrapper whose `createUser` first runs one `sql(...)` change and then calls the real `admin.createUser`. Add four cases:
  * firm set to `SECURITY_LOCK`: exit 2, "locked or closed meanwhile";
  * row `DEACTIVATED`: exit 2, "changed meanwhile";
  * email changed: exit 2, "changed meanwhile";
  * an `OWNER` grant added: exit 2, "changed meanwhile".

  In each case nothing is bound and no audit line is written. Restore the row after each case. Then the second mutation above must fail. Alternatively, correct the PR text so it no longer claims a test, but on a sign-in PR the test is the better fix.

### F-2 Nit: the PR body's counts are stale
`claude-runtime-se4a-attach.pr-body.md:34`, `:38` and `:41` say 22/22, with 16/22 under the mutation. The test now has 27 cases: 27/27 here, and 18/27 under the mutation. Bug class: stale record. Fix: update the three numbers.

### F-3 Nit: the dry run's "no audit lines" checks one action only
`prototype/studio/tests/check_se4a_attach_in_task.ts:92` counts only `audit_event` rows with action `platform.staff.sign_in_bound` (`:56`). The concept §5 says "row count and audit count unchanged". The dry path makes no write call (`staging-member.ts:150-167`), so this is safe. Bug class: weaker assertion than claimed. Fix: also compare `select count(*) from audit_event` before and after the dry runs.

### F-4 Nit: `--firm` is echoed unvalidated
`prototype/studio/tools/staging-member.ts:142` puts the raw `--firm` value into the refusal. `--actor` is checked against `^[A-Za-z0-9_-]{1,40}$`, but `--firm` is not, so an operator who mistypes an address into `--firm` gets it printed (BR-5). The job passes a fixed `sample-firm`, so the risk is low. Bug class: unvalidated input echoed. Fix: the same pattern check for `--firm` in `attachArgsOf`.

**Questions:** none new. The module-row page (P-712) question in round 1's Questions is still for the Lead.

Fresh reviewer: Changes 201d7724da1b4eee66a4ebe03a2654bccfd44c27

## Round 2 of the fresh review: 53191e5916 (diff since 201d7724da)

This round reads only `git diff 201d7724da..53191e5916`: the test (+24), the tool (+3/-1) and the PR body.

**0 Important, 0 Nit, 0 Pre-existing** (new in this diff; the fresh review's findings are referred to by number)

**Runs on this head (from `prototype/`, PostgreSQL on :54329):**
* The clean run gives **32/32, exit 0.**
* The F-1 mutation removes the firm re-check under the lock and the row re-check (status, email, roles), keeping only `!row`. It gives **25/32, exit 1.** All four new F-1 cases fail, and three later cases fail after them. The tool was restored with `git checkout`, and `git status` is clean.

**The fresh review's findings:**
* **F-1: fixed (root cause: the missing proof).** `tests/check_se4a_attach_in_task.ts:146-161` adds four cases. Each one passes `attachInTask` a wrapper `admin` whose `createUser` changes the data and then calls the real one. That call is the one wait between the first read and the lock, so only the lock-time branch can refuse the change. The four changes are: firm `SECURITY_LOCK`, row `DEACTIVATED`, email changed, `OWNER` grant added. Each must give exit 2 with the lock-time words ("meanwhile"), nothing bound and no audit line. Each change is undone in a `finally`. The tool's code is unchanged for this.
* **F-2: fixed.** The PR body now gives 32/32, 19/32 under the email mutation and 25/32 under the second mutation.
* **F-3: fixed.** The dry run also compares the total `audit_event` count (`:58`, `:90`, `:95`).
* **F-4: fixed.** `tools/staging-member.ts:131-132` requires `--firm` to be a key (the same pattern as `--actor`). A fail test passes an address as `--firm` and gets the usage line, which does not repeat it (`:75-76`).

I raise no new finding in this diff.

Fresh reviewer: Approve 53191e5916173172ee02aea69412dc861832dfb3
