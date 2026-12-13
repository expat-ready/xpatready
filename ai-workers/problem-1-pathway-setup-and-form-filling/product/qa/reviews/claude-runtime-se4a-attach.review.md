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
