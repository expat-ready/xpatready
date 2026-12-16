Title: runtime: SE-4a — staging-member.ts --attach-in-task: a staff-pool sign-in bound to a seeded Sample staff member (R1.80, R1.5)

**What and why.** This is backlog row SE-4, part a. The concept is `product/screens/SE-4/concept.md` (PR #6901), approved by the Lead at 9f8ebb2a48 with three conditions. Staging's Sample staff were made by the seed, and none of them can sign in. Staff sign-in finds a person only by `identitySubject` (`identity/service.ts:142`). An invitation cannot reach a seeded row, because `accept` refuses an email that is already on the firm's staff (`session/service.ts:147`).

This PR adds a new mode to the tool `tools/staging-member.ts`:
```
--attach-in-task --firm <Sample firm key> --actor <actor id> --expect-pool <pool id> [--dry-run]
```
It runs one task per person, and it binds the staff pool's user to the seeded row:
1. It calls the app's own `admin.createUser`. That is AdminCreateUser with the message suppressed, and it is idempotent.
2. Under the firm's lock it checks the row again. It refuses a provider subject that is already bound to any staff row.
3. It sets `identitySubject` and writes exactly one audit line, `platform.staff.sign_in_bound`, as `system:staging-estate`.

It adds no person, role, grant, invitation or seat, and it writes no `STAFF_JOINED` event, since nobody joins.

Exit codes are the leaver's: 0 bound (dry run: would bind), 2 refused, 3 no such firm or person here, 4 already bound. The output prints the actor id, its roles and the firm's seats. It prints no email.

The next parts use it. SE-4b is the job's `estate` kind. SE-4c is the workflow, which the founder merges. SE-4d is the run on staging.

**Plan.** Done in this order: read the concept, write the mode next to R15-C4's `memberInTask` (it reuses `inTaskSettingsRefusal` and the firm-status list), write the test, run it, run a mutation, then the reviewer and the breaker.

Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md (SE-4, attach, identitySubject, staging sign-in), the open PRs, main's tools/ and api/src/platform/identity/, and qa/BUGS.md. Found only SE-4's concept (#6901). Nothing else binds a sign-in to an existing staff row: none.
Waits on: #6901 (the concept; approved, records only).

**Done when**
* `tests/check_se4a_attach_in_task.ts` runs on a scratch database migrated with every migration and seeded, over the recorded fake Cognito:
  * The dry run lists each `sample-firm` user with its roles and seats, and writes nothing: no rows, bindings, audit lines or provider users (pass).
  * A real run binds each user once, with exactly one audit line each. A rerun answers exit 4 and writes nothing (pass).
  * Each of these is refused with exit 2 and nothing bound (fail cases): a row whose email was changed, a DEACTIVATED row, an actor not in the file, another firm's user, a firm outside the file, a firm under SECURITY_LOCK or DELETED, and a provider sign-in already bound to another staff member.
  * Each of these answers exit 3: a firm or a person that is not on this server.
  * Under production or local settings, with PLATFORM_IDENTITY not cognito, or with another staff pool, it refuses before any write (fail).
  * Roles are unchanged (BR-3).
  * The tool's own process prints no email (BR-5).
  * A change that lands between the first read and the firm's lock (the firm locked, the row deactivated, its email changed, an Owner role granted) is refused with exit 2 under the lock, nothing bound, no audit line (fail).
* Result: 32/32 pass.

Stop after 3 tries on the same test, then ask the tech lead.

Mutation: remove the email check in `attachInTask` (both places) → "SE-4a BR-2 fail (the mutation's case): a row whose email a person changed" fails (19/32 passed with the mutation; 32/32 restored). Second mutation: remove the re-checks under the lock → the four "between the first read and the lock" cases fail (25/32).
Explainer: none (a staging tool; nothing a person sees in the app)

**Checks.** `run-suites.sh --changed origin/main..HEAD` exit 0. It included `check_se4a_attach_in_task.ts` 27/27 on 201d7724da (32/32 after the fresh review's fixes), `check_staging_leaver_member.ts` 18/18 and `check_staging_wall_user_job.ts` 45/45. `graph.mjs --check` exit 0. `count-any --against origin/main`: 413, the same as the base. `module-cards.py`: these files are in no module. The card failures it reports (MODULE.cases.md 41 lines, two row pages) are already on main.
**On the demo:** nothing. This is a staging tool, and it refuses on a local copy.
**Cost:** US$0. Live AI off.
**Breaker:** yes (sign-in). Its report is `qa/reviews/claude-runtime-se4a-attach.break-report.md`.
Docs read: none (no new library API: the app's own IdentityAdminPort, Prisma and audit calls, as `memberInTask` uses them)

**Review round 1** (the reviewer and the breaker on 94ced4ffdd; both said Changes):
* **I-1 (reviewer), fixed in 85c095f6d4:** the Sample-address pattern accepted `notexample.com`. It is now anchored to example.com and its own subdomains, with a fail test.
* **N-1, fixed in 85c095f6d4:** the settings refusal now names `--attach-in-task`.
* **N-2, fixed in 85c095f6d4:** a test runs two at once for one person and gets exit 0 and 4, with one binding and one audit line.
* **N-3, kept:** `createUser` runs before the firm lock, so no provider call is made while the lock is held. The concept said "under the firm's lock". The bind and every re-check are under the lock, and the extra provider user is harmless (the guard finds staff only by their bound subject).
* **M1 (breaker), fixed in this round's commit:** a seeded row whose live roles changed was still bound, and the job's line named the file's roles. Now it gets exit 2 unless the live roles equal the file's `rolesOf`, checked before and under the lock, with a fail test. The mutation (the role check removed) gives 23/27.
* **m1 (breaker):** the same as I-1, fixed.
* **m2 (breaker), listed, not fixed:** exit 4 does not check that the bound subject is the pool user for the file's address. SE-4b's fresh sign-in would fail on such a row, and it gives no one access.

**Fresh review, 16 Dec** (a fresh reviewer on the whole head 201d7724da: Changes, 1 Important, 3 Nit; this lane continues the PR on the Lead's brief):
* **F-1 (Important), fixed with fail tests:** the re-checks under the firm's lock had no test (with both removed the test still passed 27/27). Four cases now change the data inside the provider call, after the first read and before the lock: each gets exit 2 with the lock-time words, nothing bound, no audit line. With the re-checks removed, 25/32. No change to the tool for this.
* **F-2 (Nit), fixed:** the counts in this body (now 32/32; 19/32 under the email mutation).
* **F-3 (Nit), fixed:** the dry run's "nothing written" now counts every audit line, not only the bind action.
* **F-4 (Nit), fixed:** `--firm` must be a key (letters, digits, `-`, `_`, at most 40), as `--actor` is, so a mistyped address is never echoed; with a fail test.

**The concept's three conditions (Lead, on #6901):** (1) the terms wording in concept §3 (c) and (2) the 700-line split both belong to SE-4b and its runbook paragraph: nothing in this part accepts terms or touches the job. (3) The breaker ran on this part (sign-in and secrets): `claude-runtime-se4a-attach.break-report.md`. The concept page itself is on #6901's branch, not yet on main.

**Audit lines written:** `platform.staff.sign_in_bound`, actor `system:staging-estate`, entity `platform_staff`. One line per sign-in made, holding the staff id and actor id (no email, no sign-in subject). It is a new action, kept by the Lead (Lead 7).

**Questions for the tech lead:** none open.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKox9xLowtcvVSQHmVKp
https://claude.ai/code/session_018BSQJrQ1LNTQpjfaDvXsLj
