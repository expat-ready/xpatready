# SE-4 challenge: independent challenger (fresh context; did not draft the concept)

Read: `concept.md`, `staging-wall-user.yml.proposed`, `workflows.diff`, BACKLOG `SE-4`, `design/sample-estate-2026-12.md` §1b, §2a, §4, and the code below on this branch. Paths are relative to `prototype/studio/` unless they start with `.github/`. This is a pipeline and identity slice, so there is no board, layout or copy to attack. Confidence is given as High (read in the code) or Medium (judgment).

## Verdict
**Build after these changes.** The direction is right: a third kind of the existing job, binding the seeded rows rather than inviting them, and one map in the existing secret. Two Majors would make SE-4a and SE-4b fail as written. Both have small fixes that stay inside the existing grants.

## Objections
**M1 (Major, needed for the proof, High): the "email signs in nowhere else" guard refuses every seeded person.** `platform_staff_email_taken` is `SELECT EXISTS (… platform_staff s WHERE s.email = $1)` (`prisma/migrations/20261121120000_pf12b2_door_lookups/migration.sql:26-28`). The seeded row itself carries that email (`seed-sample-firms.ts:99`), so the function answers true for every person in BR-2. `accept` can use it only because the row does not exist yet (`identity/session/service.ts:147-151`). Staff email is unique per firm only (`prisma/schema/platform.prisma`, PlatformStaff `@@unique([firmId, email])`). *Fix:* call the app's `admin.createUser(email)` (idempotent: an existing Cognito user gives back its `sub`, `identity/session/provider.ts:235-248`). Then refuse unless `platform_staff_firm(null, sub)` is null, meaning no row anywhere is already bound to that sign-in, and keep the unique `identity_subject` constraint as the last guard. Add this to SE-4a's Done when as its own fail case.

**M2 (Major, needed for the proof, High): one task cannot tell the job which people it attached, and the merge is single-person.** The job learns a task's result only from its exit code (`tools/staging-wall-user.sh:260`). The deploy role has no CloudWatch Logs read grant (`deploy/cdk/lib/deploy-access.ts:61-102` holds no `logs:` action). A single `--attach-in-task` over the whole firm therefore cannot say who was attached, who was already bound and who was skipped. Steps 3-5 then have no list of people to give a password. The rerun check and the merge also assume one object per field. Line `:196` reads `.[$f] | {email, password}`, and `:310` merges only when the field is absent (`select(has($f) | not)`) and checks `.[$f].totpKey`. So the second person is never merged, and a partial run cannot be finished. *Fix (no new grant):* add `--actor <id>` to SE-4a and run one task per person. That reuses the leaver's exit codes: 0 attached, 4 already bound, 2 refused, 3 not on staging. In SE-4b, treat `estate.<actor>` as the field path, with a per-person rerun check and a nested merge that keeps every other person's entry. Set a password only on exit 0, or on exit 4 when the person is not in the secret and the row's `lastSignInAt` is null. Any other exit-4 case is reported for the tech lead and never overwritten. This closes the risk of resetting the password of someone who has already signed in.

**m1 (Minor, High): firm status is not checked.** `accept` refuses a firm that is DELETED or under SECURITY_LOCK (`session/service.ts:130`). The R15-C4 tool also refuses ABANDONED and PROVISIONING (`tools/staging-member.ts:65`). The concept's BR-2 checks only the row. The damage is contained, because the guard refuses sign-in on such firms (`identity/service.ts:170-173`), but the job would still create a Cognito user. *Fix:* reuse the check at `:65` under the firm's lock, plus a fail test for it.

**m2 (Minor, High): terms are accepted on each person's behalf without the concept saying so.** The making run accepts pending terms through each person's own session (`staging-wall-user.sh:133-142`, called at `:321`). For `user-R`, an Owner, these include the firm's terms of service and data-processing terms, and the record will show `user-R` accepting them. *Fix:* state this in §3 (c) as Sample acceptances, as the seed already makes (`seed-sample-firms.ts:11-14`), marked "Unconfirmed: no counsel".

**m3 (Minor, High): guard gaps worth closing.** (a) Refuse any `--firm` that is not in `sampleFirmKeys()`, so a guard enforces "fixed to `sample-firm`" and not only the workflow. (b) Refuse any email outside `*.example.com`. The concept says `<actor>@<firm>.example.com`, but the file gives `user-R` and `user-T` their own addresses (`samples/firms.json`): `representative@…` and `second.representative@…`. Only `user-O` gets the generated address. Both given addresses are still Sample. (c) Keep the smoke, wall and leaver emails out of the estate list (`staging-wall-user.sh:176-178`).

**m4 (Minor, High): the dry run's per-person table and seat count reach CloudWatch, not the GitHub log.** The task prints them, and the job only names the log stream (`:261`). The answers to Questions 2 and 3 therefore need someone with console access (the founder), or per-person exits (M2) echoed by the job. The job can print attach, already bound or missing per person. It cannot print the seat count.

**m5 (Minor, Medium): every rerun signs each person in.** A rerun runs the step-1 sign-in for each person (`:201`), and a newer Cognito sign-in ends the older session (`identity/service.ts:175`). The founder, if signed in as `user-R` in a browser, is signed out by a rerun. *Fix:* add one sentence to the runbook paragraph.

**m6 (Minor, Medium): SE-4a's and SE-4b's Done when lines miss cases, and SE-4b's size.** SE-4a should add three cases: a locked or closed firm is refused; a sign-in already bound elsewhere is refused (M1); exactly one audit line per attach, and none on a dry run or a rerun. SE-4b (323-line script and 337-line test, both changed) sits at the top of M. If its diff passes 700 lines, split the nested merge and per-person loop (4b-1) from the runbook and the `wall`/`leaver` regression cases (4b-2).

## Citations checked
Right: `staging-wall-user.sh:33-40, :46-53, :57, :65, :195-209, :224-282, :284-290, :293-299, :301-323, :146-170`; workflow `:38`, `:69`; `deploy-access.ts:43, :53, :86, :98-100`; `seed-sample-firms.ts:53, :96-104`; `identity/service.ts:142` (the Cognito token's `sub` is the lookup, `identity/cognito.ts:58`); `session/service.ts:147, :149, :163-164, :220-221`; `first-owner.ts:6, :19-21` (guard at `:73-76`); `staging-member.ts:1-15, :29`; `service.ts:62, :286, :301-304`; `settings.ts:102`; `system-identity/service.ts:4-5`; `admin.ts:5-7`; `invites.ts` header (`:9`); `client-identity/service.ts:5, :31-35`; `sign-in.ts:16`; `limits.ts:82`; BACKLOG PF-4pcog at 1224 and 1778.
Imprecise, not wrong: `sample-staff.ts:22-27` (the decision is `:23-27`). `session/service.ts:220-221` is the link-based first password, which this job never uses: it sets the password with AdminSetUserPassword. Wrong in substance: §3 (b)'s use of `platform_staff_email_taken` (M1), and "the job's merge guard already keeps other fields" for a map field (M2).

## What is sound
* **Binding rather than inviting (High).** Seeded rows cannot be invited (`:147`), and a binding adds no seat, because `seatsUsed` counts rows that are ACTIVE or SUSPENDED whatever their sign-in (`limits.ts:82-85`).
* **Cognito sign-in needs `identitySubject` (High).** The guard looks the person up only by `sub` (`identity/service.ts:142`).
* **AdminSetUserPassword and our door's authenticator set-up work for a bound user (High).** `createUser` makes the Cognito user with `Username: email` and SUPPRESS (`provider.ts:238-240`). That is the state the wall and leaver kinds already reach, and step 3 already sets the password with Username = email (`:286`).
* **AdminCreateUser is within the task role's grants (High).** It is in `SIGN_IN_ACTIONS` on the staff pool only (`service.ts:102-103, :332`).
* **Production is out of reach (High).** Three layers keep it out. Production's task sets `PLATFORM_ENVIRONMENT=production` (`service.ts:176`) and the in-task guard refuses it. The production role has no `WallOwnerRun`, `WallUserPassword` or secret grant (`deploy-access.ts:97-101`). The job reads `xr-staging` only. No real person is reached: Sample addresses only, and Cognito messages are suppressed.
* **No STAFF_JOINED event is right (High).** Its payload requires an `invitationId` (`ports/events/staff.ts:22`), and nobody joins.
* **One map in the existing secret (High).** No new grant is needed, and the smoke test ignores unknown keys (`deploy-smoke.sh:210-214`).
* **(d) Platform Owner and (e) client are real gaps (High).** On AWS, `PLATFORM_SYSTEM_IDENTITY` is unset, the own-staff Cognito admin calls are held, and the invite door is local only. The client port refuses every token (`client-identity/service.ts:31-35`).
* **The seat reasoning (Medium).** Design page line 28 names `sample-firm` as the smoke user's firm, and the leaver is made on that firm. Reading the count before deciding is right. The seed has no seat check, so SE-2 would quietly run over the plan rather than be refused.
* **The workflow diff (High).** It is minimal, and its `WARN  estate:` pattern matches `$FIELD` (`:62-64`).

## Back-end plan
| Element | Record | API | Rule | Test |
|---|---|---|---|---|
| Bind one seeded person | `platform_staff.identity_subject` (no migration), one `audit_event` (`system:staging-estate`) | none (in-task tool `staging-member.ts --attach-in-task --actor`) | BR-1; BR-2 + firm status (m1) + sign-in not bound elsewhere (M1) + Sample firm and domain (m3); BR-3 | `check_se4a_attach_in_task.ts` (scratch DB, local admin injected as `memberInTask` deps) |
| Password, authenticator, terms | Cognito staff pool; the person's terms acceptances | AdminSetUserPassword; `/session/sign-in`, `/sign-in/code`, `/me/terms/accept` | set only on exit 0, or on exit 4 when not yet signed in (M2); m2 | `check_staging_wall_user_job.ts` (fake aws and fake doors) |
| Secret entry | `xr/staging/SMOKE_STAFF_TOTP` `.estate.<actor>` | Secrets Manager put (existing grant) | nested merge, others kept; BR-4; BR-5 | the same test, plus a partial-run case |
| Proof | none | GET `/api/platform/me` | BR-6 | SE-4d run ids |

## Questions for the founder
1. Is it acceptable that the Sample Owner `user-R`'s staging password sits in the secret the staging deploy role reads, next to the smoke user's? **Recommendation: yes.** The smoke user on the same firm is already there, and all of it is Sample and staging-only. If the answer is no, give the estate its own secret, at the cost of one CDK grant and one deploy.

## Lead response
Builder's answer before the Lead (the Lead writes the response): M1 fixed (bind by Cognito `sub`, not `platform_staff_email_taken`), M2 fixed (`--actor`, one task per person, leaver exit codes, nested `estate.<actor>` merge and per-person rerun), m1 to m6 taken into concept §3 to §5, the email citation corrected; `sample-staff.ts:23-27` corrected. The founder question is left for the Lead.

## Agreement

## Build discoveries
