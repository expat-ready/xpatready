Title: runtime: STAGING-RESET-PROVINCIAL (R1.1) — the staging reset loads the five provincial programs as staging's real content staff, never a simulated person

**Gate path (`prototype/studio/tools/`, ready-opener rule 3): this PR stays a draft and the founder merges it.** After the merge, the founder (or the Lead, if its dispatch is allowed) runs staging-reset twice: steps below.

No migration. No changed shared contract. No app code, CDK or workflow file changed. US$0.

## For the founder (three lines)
1. The last staging reset (run 49305975887) loaded none of the 5 provincial programs because the reset acted as pretend people ("Simulated people work only on a local copy"). Staging rightly refuses them, and it still does.
2. The reset now signs in staging's three Sample content staff (author, reviewer, approver; made by staging-content-staff) and loads the programs as them, then ends their sessions.
3. The Film 1 family case (tours 3 and 4) is **not** in this PR: the tech lead made it its own row, STAGING-FIRM-DEMO-DATA, started when this PR merges. After your two runs below, staging shows the 5 provincial programs released.

## Explainer
**Cause.** `tools/staging-reset.ts` step d starts the service's own server inside the task and calls the Studio routes through `loopbackCall`, which set `"x-actor": "user-A"` (and user-C, user-B) on every call. Off a local copy `core.ts` `refuseActorHeader` (line 222) answers 401 `ACTOR_HEADER_REFUSED` to any Studio call carrying `x-actor`. So every stream stopped at its first call (`POST /program-nodes`).

**Fix (the way `staging-content-staff.ts` works: real staging users, not a header):**
* `tools/staging-reset-task.sh` (the job) reads `xr/staging/CONTENT_STAFF`, finds the stack's own-staff pool and the service's App client (as `staging-content-staff.sh` does), and signs each of the three Sample content staff in with Cognito's own two steps (password, then authenticator code). Grants already on the staging role: ContentStaffPool, ContentStaffSecret. A dry run signs them in too (proving the secret and pool) and passes nothing on.
* A real run hands their three access tokens to the task in the container's **environment** (`STAGING_RESET_CONTENT_SESSIONS`), never its command line; tokens are masked in GitHub's log and kept in a `umask 077` temp folder.
* `tools/staging-reset.ts` reads them once, removes them from its own environment (the loopback server never sees them), and each stream call carries the acting person's session as `x-system-session` (the Studio door, `features/studio-staff-door.ts`): user-A → author, user-C → reviewer, user-B → approver; anybody else is refused before a request leaves. No `x-actor` is sent at all.
* Whatever happens (a failed step too), the task then ends those three people's sessions (`sessionsEndedAt`, which the guard checks on every call), so the tokens are refused from then on.
* With no sessions, the streams step fails in its own words before the server starts: there is no fallback to a simulated person.

**Reviewer point (security):** ECS records container overrides in the task description and CloudTrail's RunTask event, so the three access tokens are visible there to account readers. Mitigation: Sample content staff on staging only, content roles only; Cognito access tokens lapse within 60 minutes; the task ends the sessions as soon as it finishes. Two limits (review round 1): ending the sessions (`sessionsEndedAt`) refuses the tokens in our app only; until they lapse they still work against Cognito's own self-service calls (e.g. replacing that person's authenticator). And a task that is killed (the job's 35-minute limit, out of memory) never reaches its `finally`, so its sessions lapse on their own within the hour. Optional hardening, its own row (a new CDK grant): the job signs the three out at Cognito (`admin-user-global-sign-out`) after the task stops. **Tech lead's answer (Lead 8, 08:5x IST): accepted for this PR.** The lasting fix is the follow-up row **STAGING-RESET-IN-TASK-SIGNIN**: the task reads `xr/staging/CONTENT_STAFF` and signs the three in itself, so no token passes in an override (P-1003).

## Plan
1. STAGING-RESET-PROVINCIAL (this PR): the reset acts as real staging content staff; a check proves the simulated header stays refused.
2. STAGING-GOLDEN-CASE: **not built here.** The tech lead (Lead 8, 08:5x IST) agreed the scope: it becomes its own row, **STAGING-FIRM-DEMO-DATA**, after this PR merges.
3. Follow-up row **STAGING-RESET-IN-TASK-SIGNIN**: the task signs in itself (see the security point above).

## STAGING-GOLDEN-CASE scope (answered: its own row, STAGING-FIRM-DEMO-DATA)
The Film 1 golden family case cannot be loaded "through the API as that staging user" without decisions beyond this row's touches:
* The story (`api/src/finished-story.ts` `finishFamilyCase`, ~550 lines) acts as **three kinds of people** on the case routes: the case officer and the representative (firm staff: on staging a firm `x-staff-session` from the staff Cognito pool, a member of the case's firm with those duties) and the **client** (`user-P`; on staging a client acts only through the portal/link, so its answer and re-confirm steps need a portal path: app code).
* It needs the **Visitor visa** program released on staging first; the reset deliberately does not reload the six (P-951, DEMO-OFF), so "at least one released program" for the family case is the six's, not a provincial stream.
* `demo-golden-check.ts` reads the database and `/api/demo/golden/finish` is 404 off local (DEMO-OFF).

**Tech lead's answer (Lead 8, 08:5x IST):** agreed. It becomes its own row, **STAGING-FIRM-DEMO-DATA**, started when this PR merges, covering: (a) release the Visitor visa combination on staging as the content staff (this PR's sessions); (b) a staging firm staff member (the wall Owner of `sample-demo`, `xr/staging/SMOKE_STAFF_TOTP`) opens and works the case; (c) the client steps through the portal (app code, a breaker on permissions); plus the staging Owner's own firm seeded with leads, prospects, a booking and a retainer. Staging only (founder, P-1045).

## Dispatch steps (after the founder merges)
GitHub → Actions → **staging-reset** → Run workflow:
1. Branch **main**, `dry_run` **ticked** → Run. Expected: green; the log shows `INFO … signed in (password, then authenticator code)` three times, the Sample firms present, and each of the five streams "released" or "not released". Nothing is written.
   * If it fails with "`xr/staging/CONTENT_STAFF` could not be read" or "… is not in xr/staging/CONTENT_STAFF": run **staging-content-staff** first (main, dry_run unticked), then repeat step 1.
   * It refuses to start while a `deploy` or `staging-walk` run is queued or running: start it again when they finish.
2. Branch **main**, `dry_run` **unticked** → Run. Expected: green; the log shows `Sample firms: …`, `front office: …`, `settings: …`, five lines `<stream>: <label> released (combination …)`, `provincial streams: all loaded`, and `content staff sessions: 3 of 3 ended`.
3. Reply on this PR with both run ids (the lane adds them here).

## Review rounds
* Rounds 2 and 3: **Approve** on 773b182b43, then on a7a21ea2c7 (round 3 allowed by Lead 8: a diff-only look, the reviewer's own notes file).
* Round 1 (40060ad56b): **Changes**. Important I1: in `staging-reset-task.sh` the sign-in loop's `role=${p%%=*}` overwrote the task role name, so every run (dry and real) passed `--expect-role approver` and the reset refused it (exit 2). Fixed: the loop variable is `who`. Fail test first: the new check 8 runs the job itself with a stub `aws` and read `--expect-role approver` (2 failed) before the fix, 0 failed after. Nit N2: `code_of` waited for a fresh 30-second step between people; each person's key now keeps its own last step (the check runs in about 2 s, not about 2 min). The two security limits above were added from this round.

## Checks
* `tests/check_staging_reset_actor.ts`: on origin/main 7b84641d's `staging-reset.ts` **exit 1** (2 failed: the source sends `x-actor`; no session call); on this head **exit 0** (32 passed, including check 8: the job run with a stub `aws`, dry and real).
* `tests/check_staging_reset_refusals.ts`: exit 0 (31 passed), unchanged.
* `bash -n tools/staging-reset-task.sh`: ok.
* `run-suites.sh --changed origin/main..HEAD` on a7a21ea2c7: exit 0 (22 chosen: 21 PASS, 1 quarantined, `check_screen01_api.ts`, P-205).

Done when: `tests/check_staging_reset_actor.ts` fails on main and exits 0 on this head (above); the founder's two staging-reset runs (dry, then real) show all 5 provincial programs released, with their run ids added here. STAGING-GOLDEN-CASE: moved to its own row STAGING-FIRM-DEMO-DATA (the tech lead, 08:5x IST). Stop after 3 tries a step.
Mutation: put back `"x-actor": actor` in `callHeaders` (tools/staging-reset.ts) → check 1 and check 2 of check_staging_reset_actor.ts fail; rename the job's loop variable back to `role` (tools/staging-reset-task.sh) → check 8 fails (`--expect-role approver`).
Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, open PRs (records batch 3, #7514, has the rows only), main's code and qa/BUGS.md for STAGING-RESET-PROVINCIAL, STAGING-GOLDEN-CASE, staging-reset, ACTOR_HEADER_REFUSED; none building them.
Docs read: none (no new library API; the Cognito calls are staging-content-staff.sh's own, copied).
Model: Opus 5.5, effort medium. Reviews: Opus (P-303). Live AI off.
