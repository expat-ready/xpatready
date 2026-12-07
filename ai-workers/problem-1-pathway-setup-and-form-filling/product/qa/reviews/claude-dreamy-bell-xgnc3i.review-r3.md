# Fresh reviewer: QA-896 (R1.3 Walls between firms), branch claude/dreamy-bell-xgnc3i, PR #5518

Head reviewed: 5574043da925deaa8aaa1af74a74abcf290f0090. I read the whole head (`git diff origin/main...5574043da9`) and looked hardest at the last commit (`git show 5574043da9`, Lead 43's off-local rule).
I am a fresh reviewer: I had no earlier round on this PR (REVIEW.md §6). This is a risky PR (permissions, §5), so Approve needs every Important fixed or resolved.

**0 Important, 2 Nit, 1 Pre-existing**

Fix PR: off a local copy (test, production) the new `staffSessionRequired` fixes the **root cause** for "Acting as": with no valid staff session, no `/api/runtime/*` route answers.
On a local copy the change still fixes only the **symptom**, as the PR says. The header only narrows the door, and with no session at all the simulated person's door stays open (Q2, QA-622).

## What I ran (live AI off, US$0, ports 4476-4477 only)
* `check_qa896_staff_session_door.ts` with no server: **21 passed, 0 failed**. That includes the 10 new off-local lines (6 fail cases, 3 pass cases and the local control).
* `check_qa621_persona_door_production.ts qa621r 4476`, then again on 4477: **not concluded either time**. Both runs passed setup and then timed out on `POST /api/demo/load` (the copy's log shows 179 997 ms, status 499). That is a demo route that this PR does not touch and that the door skips (`doorFirm` returns undefined, `case-firm-door.ts:81`). The machine was loaded (load average 3.6 on 4 CPUs). Both copies were stopped by the test's `finally`. I could not reproduce the builder's 20/20.
* To cover the part that run would have proved, I ran my own probe of the real `dbLookups(...).offLocal` and `passDoor` (in the scratchpad, not committed), once per environment:
  * `local`: offLocal=false, the door passes.
  * unset (ConfigRefused): offLocal=false, the door passes.
  * `production`: offLocal=true, 403 `SIMULATED_PERSON_REFUSED`.
  * `test`: offLocal=true, 403 `SIMULATED_PERSON_REFUSED`.

## The questions asked, answered
* **Can a case route off local still be reached without a valid session?** I found none.
  * Every route under `/api/runtime` either reaches the door or declares `PLATFORM_ACCESS`. The door skips declared routes (`case-firm-door.ts:175`), and PF-4's guard then authenticates any declared route on any path (`platform/identity/guard.ts:101-108`). No runtime route is `@StaffSignIn`. The one `@AnyStaff` route I found is under `/api/platform`.
  * Letter case: `RUNTIME` is `/i` (`:55`), and Express 5 routes ignore case. Percent-encoded or doubled-slash paths do not reach the runtime handlers, because Express matches the raw path.
  * Every `x-actor` case route I swept (`document-review-counts`, `employer-link`, `form-additions`, `submission`, `person-link`, `case-documents-preview`) is under `@Controller("api/runtime")`. The `x-actor` routes under plain `api` are configuration-side (combinations, library, jobs, artifacts), and `ConfigReadGuard` refuses case people there.
* **Guard order.** `ConfigReadGuard` (AppModule) runs first, then the door, then PF-4's guard. `staffSessionRequired` runs before `inRequest`, so `authenticate` runs with no scope at all. In the server unscoped queries are walled (`platform-firm-walls.ts:25`): role `none`, no firm. `authenticate` needs only the definer `platform_staff_firm` and then its own `withFirm` (`identity/service.ts:135-137`), so this is equivalent to PF-4's own call, which has a route scope but no firm.
* **Does `platformConfig()` in the door break a start-up or a test app?** No.
  * It is read lazily, per request. The real server loads the configuration at construction (`PlatformConfigService`, `features/platform-config.ts`), so a refused configuration never serves.
  * A test app with no configuration reads it as local, the same pattern as `runtime.ts:33`, `identity/session/service.ts:39` and `links.ts:8`.
  * Only error types other than ConfigRefused are re-thrown.
* **Local copies and CI.** Unchanged. `start.sh` and `isolated.sh` set `local`, and `compose.test.yml:44` (the nightly restore drill, which opens a case with `x-actor` only) is `local`. No workflow, CI file or `.github` file is in the diff. The server-level tests that set test or production (`j_48`, `j_116`, `pf19r`, `fo6`) do not start a server copy in that environment.
* **Error shapes.** The new refusal is the same problem object as its neighbours: `type`, `title`, `status`, `code`, `detail`. It is a 403 and leaks nothing about the case, and the production test asserts that the case id is absent.
* **Tests: a pass and a fail for each rule?** Part 1, yes, with stand-in lookups. Fail cases: only a person, no person, a made-up session, an over-long header, no identity port, and another firm's session (404). Pass cases: own-firm session, link route, local control. `check_qa621` holds the real-wiring fail cases plus a local 200 control. See Questions 2 for the one pass case not run end-to-end.

## Findings

### N1. Nit: the case list shows the wrong words for the new 403 (unhandled error code; `web/src/runtime/cases.tsx:181-182`)
Off local, a visitor who is not signed in opens `/cases`. The server answers 403 `SIMULATED_PERSON_REFUSED` ("Sign in, then open the case again").
The list only special-cases `SIMULATED_PERSON_OTHER_FIRM`. Every other 403 falls to "Cases are for the case officer · Clients open their questionnaire from the link their officer sends", which tells a staff member the wrong thing.
Staging only (local never sends this code). Fix: treat `SIMULATED_PERSON_REFUSED` like `SIMULATED_PERSON_OTHER_FIRM` (title "Sign in first", the server's message), on line 181.

### N2. Nit: off local, each runtime request authenticates the session twice (repeated work; `case-firm-door.ts:138` and `:124`)
`staffSessionRequired` calls `ofStaffSession(token)`, and then `staffSessionAgrees` calls it again for the same token. With Cognito that is two token verifications plus the database reads (`identity/service.ts:128-162`) on every case call.
Fix: keep the first answer for the request (a `WeakMap<DoorReq, string | null>`, or return the firm from `staffSessionRequired` and pass it into `staffSessionAgrees`).

### P1. Pre-existing: off local, a valid session still lets "Acting as" choose any person *within* the firm (missing auth check, role level; `case-firm-door.ts:135-140`, `core.ts` `need`)
The new rule asks only that some valid staff session exists and that its firm matches. The duties still come from the `x-actor` person, never from the signed-in staff member's keys.
So in test or production, a staff member with the fewest keys can pick the firm's representative person and act with the sign-off duties. A session with terms pending (PF-5t) also passes here, because PF-4's terms check runs only on declared routes.
This is not caused by the PR, which narrows a door that was fully open. It is QA-622's root cause (case work runs as the signed-in staff member). Logged for that row, not to be fixed here.

## Questions (left-out work, REVIEW.md §1)
1. Off local, the door covers `/api/runtime/*` only. `POST /api/demo/sample-case` (createCase as a simulated officer) is refused in production by QA-621, but in **test** it is gated only by `isDemoWorkspace()` (`demo-sample-case.ts:21`). If staging can ever be a demo workspace, it opens a case with `x-actor` alone. For the Lead: confirm that staging is never a demo workspace, or add an X-row to close `/api/demo/*` off local the same way.
2. "A valid session passes off local" is proved only with stand-in lookups (part 1), because only Cognito signs staff in off local. No test runs the real `PlatformIdentity.authenticate` from inside `staffSessionRequired`, where it runs with no request scope (see "Guard order": I judged it equivalent from the code). A part-2 line that pushes `offLocal: () => true` into the real door, through a test-only seam on a `PLATFORM_IDENTITY=local` copy, would prove it. Worth an X-row for QA-622.
3. `check_qa621` could not finish here (demo load over 180 s). Please confirm it is green in the PR's own check before merge.

## Journey score
**Not scored** (reviewer role, `.claude/skills/journey-test`). The only screen change is the case list's notice (N1), and the off-local state cannot be shown on a local copy (`PLATFORM_IDENTITY=local` is refused off local). A loaded copy did not come up here either (demo load timed out twice). The round-1 reviewer's walk of the local screen line, and qa's two-firm walk line W2 (screen), stand for the local behaviour.

## Verdict
No open Important. N1 and N2 are safe to leave, and P1 belongs to QA-622.

Fresh reviewer: Approve 5574043da925deaa8aaa1af74a74abcf290f0090
