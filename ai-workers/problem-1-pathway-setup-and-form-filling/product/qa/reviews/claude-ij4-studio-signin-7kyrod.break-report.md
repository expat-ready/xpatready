# Break report: IJ-4, Studio API on our own staff's sign-in (PF-4s, our staff console sign-in)

Branch `claude/ij4-studio-signin-7kyrod` @ 577b9c39d5 (base e57e8e959). Isolated copy `br_ij4` on :4597 (`AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local`), stopped at the end. API only, no screen. Run date 13 Dec 2026.
The branch's own `tests/check_ij4_studio_session.ts` passed 37/37 on this copy before any probing.

## Findings

### M1 (Major): the form finder fails for every content author. Its result line is written under the simulated author's word, and the audit adapter refuses it.
- What I did, with the author's token (`content.author.sample@…`): `POST /api/combinations/a9a05189-…/forms/find/plan {"mode":"rules"}`, then `POST /api/combinations/a9a05189-…/forms/find {"mode":"rules","planSha256":…,"idempotencyKey":…}` with `x-system-session: <author token>`.
- Expected: the run finishes, as it does for the simulated author.
- Actual: `ai_batch` = `ourstaff:bfeda486-…|FAILED|The form finder stopped: audit line refused: this request is our staff's (OUR_STAFF); our staff write no case-side line`. I sent the same two calls with `x-actor: user-A` on the same combination. Result: `user-A|COMPLETED|0 forms attached…`.
- Cause: `api/src/finder.ts:339` and `api/src/ai.ts:440` both run `ACTORS.find((a) => a.id === b.startedBy) ?? ACTORS[0]`. An `ourstaff:` starter is not in ACTORS, so the job runs as user-A, the simulated "Configuration author". Its line at `finder.ts:528` (`actor.id` = user-A) then hits `audit-event.ts` recordCase: OUR_STAFF scope plus a non-ourstaff word means refused.
- Other paths with the same fallback:
  - `reuse_map` drafting jobs (`ai.ts:440` → `sources.ts:952-962`, `need(actor,"author")` and `audit.log(actor.id…)`): when such a job runs outside the starter's request scope (the pump at `ai.ts:426` runs on whatever request kicks it), it would be written as user-A, actor type FIRM_STAFF. That is a misattributed line, not a refused one. Not reproduced live: I found no route that queues a reuse_map job alone.
  - The fixed `"system"` lines written inside a content staff member's request (`library-items.ts:174`, `lifecycle.ts:576`, `must-verify.ts:136`) hit the same refusal and roll back the approval or release. Seen in code only: the approve re-check returns 409 first in the cases I could build.

### M2 (Major): Demo › Load the finished story breaks for real content staff (it works for user-A)
- What I did: `POST /api/demo/checkpoints/finished-story {"confirm":"RESET"}` with `x-system-session: <author token>` → 202. Then I polled `GET /api/demo/status`.
- Actual: `story.state` reached "done". Rows 1, 3, 4, 5 and 7 were `partial` with "audit line refused: this request is our staff's (OUR_STAFF); our staff write no case-side line" (for example "Marital status: audit line refused…"). Rows 8 to 16 were `waiting`. `cases: {family: null, thin: null}`. I sent the same call with `x-actor: user-A`: rows 1 to 17 were `done` (row 14 partial) and both cases opened.
- Cause: the story writes its second-person steps and its case steps under simulated people (`demo.ts:480`, `forms-demo.ts:17`) and runs the form finder (M1). `recordCase` refuses all of these inside an OUR_STAFF request.
- The author can still run `POST /api/demo/reset-to-six` (201, 150 lines as `ourstaff:<id>`). That run's own form finder batch also FAILED with the same refusal (`ai_batch` row 1). With user-A, the same batch is `PARTIAL 7 forms attached`.
- The branch's test leaves `/api/demo` out of its sweep (`check_ij4_studio_session.ts:91`), so it does not see this.

### m1 (Minor): our staff show as "A person", "Someone else" or a bare `ourstaff:<uuid>` wherever the Studio names a stored actor
`nameOf` and `personName` helpers look names up in ACTORS only: `library-items.ts:23,124`, `review-queue.ts:56`, `review-proposals.ts:18`, `ai.ts:24`, `form-uses.ts:12,45`, `studio.ts:360,386,1014` (a 409 conflict would read "Changed by ourstaff:bfeda486-…"), `document-sets.ts:68,115`, `document-supplies.ts:87,221`, `structure.ts:51`, `eligibility.ts:27`, `source-register.ts:16`, `lines-bulk.ts:24`. The audit summary text is correct (for example "Content author (Sample) updated combination …"). Only the "by" fields in API answers lose the name. Seen in code; no screen is in scope.

## Attempts that held
- **Path tricks.** Tried: `/API/SESSION`, `/Api/Combinations/<id>/` (both answer the SPA page, not the API, 200 HTML), `/api//session` and `/api/%73ession` (404), and `?x=1` and trailing `/` (the door still runs: Support 403 NOT_CONTENT_STAFF). On the case side, `/api/runtime/cases`, `/api/releases` and `/api/activity` with only a system session answer 401. On Local, x-actor decides there as before.
- **Paths owned by other guards.** No controller under `/api/public|hooks|health` is a configuration route. Firm-key routes (`@PermissionKeys`) on the Studio side: only `/api/demo/billing/invoices/:id`, a link opened with no session. The web client sends `x-staff-session` only to `/runtime/*`, `/releases` and `/activity` (`web/src/lib/api.ts:50`), so firm users lose nothing.
- **Header combinations:**
  - system + firm session: 403 FIRM_SESSION_REFUSED
  - system session + `Authorization: Bearer <system token>`: 403 system-session-elsewhere
  - system session + Basic auth: allowed as the author (harmless)
  - the same header sent twice (comma-joined): 401
  - Support's token then the author's: 401
  - a 9,000-character token: 401
  - `Bearer <token>` inside x-system-session: 401
  - a padded token: accepted, trimmed
  - a typed marker `x-actor: signed-in:<uuid>`: 401
- **Roles and sessions.** Platform Owner and Support get 403 NOT_CONTENT_STAFF on reads and on who-am-I, and each refusal writes a REFUSED line in `plat_system_audit`.
  - Role grant ended: 403 NOT_CONTENT_STAFF.
  - Role switched from author to reviewer mid-session: the next PATCH is 403 "does not hold the author duty" (keys are read again on every request).
  - Session ended (SESSION_IDLE): 401 session-idle.
  - `secondStep:false`: no token is issued.
  - Deactivated staff member: 401 (the branch's own test).
- **Duties.** Swept all 272 Studio-side GET, POST, PUT, PATCH and DELETE routes except `/api/demo`. Each content staff member and their simulated twin (author/user-A, reviewer/user-C, approver/user-B) got the same status on 272 of 272, with no 5xx. Reviewer and approver writes answered 2xx only on `POST /api/conditions/check`, a read-only check.
  - `/api/demo/reset-to-six` and `/api/demo/sample-case` are 403 for the reviewer.
  - A staff member holding author and approver who submits and then approves gets 409 "you submitted it, so a different person releases it (BR-14)".
  - A separate approver's release succeeds, and its line is `ourstaff:<approver>|OUR_STAFF|released`.
- **Marker.** Sent 30 author PATCHes and 30 reviewer PATCHes in parallel: author 30×200, reviewer 30×403. Reviewer text was never written. 30 lines, all `ourstaff:<author>|OUR_STAFF`. After reset, edits, release and the finder, a scan of every public table finds no `signed-in:` value.
- **Audit rule** (no case, no firm, own word only): the branch's unit cases pass, and live, content staff cannot write any case line (M1 and M2 show the rule holds, to excess).
- **Migration.** `plat_system_role_code_set` lists the nine roles, and exactly the six `system/content:*` rows land on the three new roles (they pass `plat_system_role_permission_system_key`). No other role holds a content key. The rollback is written as text only ("delete these keys' rows and the three roles, then put back plat_system_role_code_six"); I found no down script, the same as earlier migrations.

## Not tested
- Off-Local (`STUDIO_ENV` not local), where x-actor is refused: the copy ran on Local as instructed.
- A real Cognito system sign-in.
- The PF-116 background header (`x-system-background`) on writes.
