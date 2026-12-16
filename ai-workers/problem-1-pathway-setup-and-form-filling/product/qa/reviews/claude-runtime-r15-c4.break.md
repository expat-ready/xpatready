# Break pass: R15-C4 (R1.5 clause 4: a deactivated staff member's kept session is refused at the next request): staging leaver tooling, focus PERMISSIONS

Commits: 8e199d4a7b40b3eb5ce7dca8bcf549b40acd17c1, then e82697d9530bde46336edce3ce968741814808ae. The second commit only moves the two
workflow edits, unchanged, to `product/screens/R15-C4/*.yml.proposed`; I checked this with `diff` against 8e199d4's `.github` copies.
`git diff origin/main -- .github` is now empty. The workflow findings below are about the proposed files.

What I ran: `tests/check_staging_leaver_member.ts` passed 15/15 and `tests/check_staging_wall_user_job.ts` passed 45/45.
The walk ran on an isolated copy on port 4797 (`--local`): 7 PASS, exit 0. The control run (`R15C4_CONTROL=skip-deactivate`) gave 2 FAIL, exit 1.
My own attack script, `/tmp/claude-0/s/146124540434/scratchpad/leaver_attack.mts`, ran against a scratch DB. The isolated copy is stopped.
I touched no AWS, made no GitHub writes and did not use port 4400.

## Findings

**M1 (Minor): staging-member.ts accepts a staff member who holds more roles than Case officer as "already the leaver" (exit 4). The walk then deactivates that person.**
`tools/staging-member.ts:67` only requires `roles.includes("CASE_OFFICER") && !roles.includes("OWNER")`.
Reproduction (scratch DB): give `user-o@sample-firm` (Case officer) an `ADMIN` grant, then run `memberInTask(..., {email: "user-o@sample-firm.example.com"})`.
The result is `{"code":4,"words":"sample-firm: that email is already its active Case officer (made earlier); nothing changed."}`.
`staging-wall-user.sh:265-266` then goes on with AdminSetUserPassword on that person, and the walk deactivates an Admin.
Why only Minor: the workflow does not take `WALL_EMAIL` as an input, so the default Sample address is used. The path is open only to a hand run of the script or a hand-edited secret.
The header (line 11) says "the role is fixed: Case officer". Exit 4 should require that the roles are exactly `[CASE_OFFICER]`.

**M2 (Minor): staging-member.ts does not read the firm's status. In a SECURITY_LOCK or DELETED firm it still writes an invitation, and the accept then fails.**
The real guard (`service.ts:170-172`) refuses these firms. `memberInTask` checks only that the inviter is active (`staging-member.ts:63`), and `inFirm` does not check the firm's status either.
Reproduction: `update platform_firm set status='SECURITY_LOCK' where key='sample-firm'`, then do a real run.
The result is `code 2 "Refused: the invitation was written but its accept failed (HttpException)…"`, and `platform_invitation` gains `c-locked@…:{CASE_OFFICER}`. DELETED behaves the same way.
That open invitation holds a seat and blocks every rerun until someone revokes it.
Why only Minor: through the job, the smoke user's earlier sign-in (`staging-wall-user.sh:186`) already fails in such a firm. The gap is only a lock that lands between that sign-in and the task.

**M3 (Minor): the walk can leave the leaver deactivated, and the next walk then reports only a WARN.**
`check_r15c4_deactivation_walk.ts:160-161`: `deactivated = true` is set only after a 200 response with `status: DEACTIVATED`.
If the deactivate call commits on the server but the client gives up (the 30 s timeout at line 89), the catch at line 179 reports "stopped" and the reactivation in the finally block at line 182 is skipped.
If the call answers 200 with a different body, line 160 gives a WARN, nothing is reactivated, and the exit is 0.
The reactivate call at line 184 also fails (401) if the manager's session ends mid-walk; see M4.
In every case the next walk WARNs at the leaver's sign-in (STAFF_NOT_ACTIVE, report only), and a staging-wall-user rerun dies at `staging-wall-user.sh:202`.
Reproduction (by reading the code): make the POST slower than 30 s, or have it answer 200 with any other body.
Suggested: set `deactivated = true` before the POST, so the finally block always tries to reactivate (reactivating an active member is harmless).

**M4 (Minor): the proposed staging-walk does not check for an open staging-wall-user run.**
`staging-walk.yml.proposed:145` rechecks only `deploy.yml`.
A leaver-kind staging-wall-user run signs the smoke user in and out (`staging-wall-user.sh:186-188`); a rerun also signs the leaver in (`:201`).
Only one session per person can be live: a newer sign-in answers 401 `SIGNED_IN_ELSEWHERE` on the older token. I confirmed this on port 4797 with two stand-in sign-ins of user-o.
- **Overlap:** staging-wall-user checks for open staging-walk runs only when it starts (`staging-wall-user.yml.proposed:70-77`, a check that can go stale before the run acts). staging-walk checks nothing about staging-wall-user, and the two use different concurrency groups. So the two can still overlap.
- **Effects:** the manager's token can die before the reactivate call (that is M3), or the leaver's kept token can die for a reason other than the deactivation (that is M5).

**M5 (Minor): step 3 counts any 401 as proof.**
`check_r15c4_deactivation_walk.ts:168` passes on `a.status === 401` whatever the code is, and line 174 also accepts any 403.
A kept token ended by `SIGNED_IN_ELSEWHERE` (M4) would pass step 3 even if the deactivation did not end the session.
The deactivate call answered 200 first, so this is not a false PASS of the clause on its own. But the line does not prove what it says.
The local PASS line names `STAFF_NOT_ACTIVE`, so the code is visible to a reader, but nothing enforces it.
Suggested: require `STAFF_NOT_ACTIVE` or `SESSION_REVOKED` on `/me`.

**M6 (Minor): the PASS lines say "every device", but there is only one token.**
`lTokens` holds only one sign-in (line 137), so "on 1 device(s)" proves a single session.
The "every device" claim (header lines 13-14) rests on the one-session rule, not on a second device being checked.
This is a wording overclaim only; the walk's own header admits it.

## What held
- **Settings guard:** runs with production, local, `PLATFORM_IDENTITY=local` or another staff pool are each refused with exit 2 and nothing is written (`inTaskSettingsRefusal`; existing test plus the tool's own process).
- **Role and firm:** the role is hard-wired to `CASE_OFFICER`, and `--role` is refused as an unknown flag. `roleRules` still runs inside `invite`, so a role beyond the inviter's own keys is refused.
  An inviter from another firm is refused (sample-solo's key with sample-firm's inviter → exit 2). So is a suspended inviter, and so is an inviter without `agent/staff:manage` (dry or real).
- **Firm key:** a hostile firm key (`sample-firm' or 1=1 --`) gives exit 3; the query is parameterized.
- **Seat check:** sample-solo's full seat → `PLAN_LIMIT_REACHED`, nothing written.
- **Concurrent creates:** two at once (`conc@` and `CONC@`) → one staff member and one invitation; the other gets `ALREADY_INVITED`.
- **Inviter as leaver:** the inviter's own email in upper case is refused ("the leaver is the inviter itself"). With spaces it is refused as not an email address.
- **Secret merge:** `select(has($f) | not)` never overwrites an existing leaver or wall field (`staging-wall-user.sh:310`). It keeps the smoke fields' types and refuses a leaver email equal to the smoke user's (`:176`, `:310`). A leaver equal to the wall user is refused at step 1 (`:178`); both kinds share the concurrency group, so no run can race that check.
  A leaver on another firm is impossible: the firm comes from the smoke user's own `GET /api/platform/me`, and `WALL_FIRM` is refused with the leaver kind (`:49`). The rerun checks `firmKey`.
- **Walk refusals:** the walk refuses a leaver who is the manager (by email and by staffId), an Owner, or someone of another firm (`firmKey`), each a WARN with nothing changed. A local run reactivates the leaver and a fresh sign-in reads `/me` with 200.
  The control run fails as it should, so a missing deactivation is not a false PASS.
- **`kind` input:** a `choice` input, passed through `env:` (never put into `run:` text) and validated twice (workflow `case`, script `case`). There is no injection path.
  The main-only ref check and the deploy/walk busy check are present. The walk refuses a non-HTTPS non-loopback URL and refuses `R15C4_CONTROL` off local.
- **Nothing sensitive printed:** both checks found no email, password, TOTP key or code, token, or invitation token or hash in the output, the returns or the audit lines.
  The leaver's secret fields are masked in the proposed staging-walk. The walk prints only status codes and sanitized codes.

Breaker: Approve e82697d9530bde46336edce3ce968741814808ae (also covers 8e199d4a7b40b3eb5ce7dca8bcf549b40acd17c1). Six Minors, no Blocker or Major.
