# Review: PR #6409, IJ-1 (runtime; identity path, risky: permissions), round 1

Head reviewed: 804975b19a6d980f3a294bc31237ba6d671a2409 (branch claude/admiring-bardeen-q4lu4h). This is a full review
under root `REVIEW.md` §6 round 1. It covers the code and tests only: this is not a screen, so no journey score is given.

**2 Important, 2 Nit, 0 Pre-existing**

## What I ran (no server, Live AI off, US$0; no isolated copy started, :4400 not touched)
* `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_ij1_session_actor.ts`: **14 passed, 0 failed, exit 0**
  (part 1 only; part 2 skipped, no port given).
* `tsx … studio/tests/check_qa896_staff_session_door.ts`: **21 passed, 0 failed** (part 1 only).
* A throwaway probe (deleted afterwards, nothing committed): `passDoor` with a valid stand-in session on
  `POST /api/runtime/cases/<id>/documents`, then `enterRequest(req)` (what PF-4's guard, the platform staff sign-in
  guard, does), then `new CaseActorGuard().canActivate(ctx)`. Output:
  `x-actor after door: signed-in:5ca1299e-…` and then
  `CaseActorGuard: 401 {"type":".../unknown-actor","title":"Who is this?",…}` (this is Important 1).
* I did not rerun the API part, j_3 or j_5. Their results are the builder's (PR body).

## What holds (checked, no finding)
* **The marker can't be forged and doesn't leak.** It is `signed-in:<randomUUID>`, written into the request's own
  `x-actor` and kept on a per-request Symbol (`firm-scope.ts` `REQ_PERSON`). `actorOf` returns the staff member only
  when `header === signedIn.marker` (`core.ts:84`), so a caller can't guess it. Every other id lookup is exact as
  before. Part 1 shows this: `actorOf("user-P")` is still user-P inside a signed-in request, and no header is still 401.
  `inRequest` reads the person from the request, not from an earlier store. `withFirm` and `asBypass` only carry it
  inward, and the store from one request never reaches another.
* **An invalid session.** `ConfigReadGuard`'s early return (`core.ts:129`) applies only to a case read under
  `/api/runtime` that carries `x-staff-session`. The door's `sessionPerson` then asks `actorOf` of the header for
  GET/HEAD when the session is not valid, so no person or an unknown name is still 401. An empty or oversized token is
  treated as none and checked the same way. `PlatformIdentity` is always injected in the app (PF-4's guard takes it
  without `@Optional`), so the path where `personOfStaffSession` is absent occurs only in stand-in tests.
* **The firm the request runs as.** It is the session's firm (`setRequestFirm`). A clash with host routing raises
  `notInFirm`. A case of another firm in the path answers 404 with the route's own body, and the test proves the same
  body as a made-up id. When the session is valid, `staffSessionRequired` (QA-896: off a local copy, case pages need a
  signed-in session) is skipped correctly. When it is not valid, the check still runs.
* **Case scope.** `staffMaySee` runs after the firm check in `Runtime.reach` (`runtime.ts:190`). `staffCaseWhere` is
  ANDed into the list (`runtime.ts:1131`). Both are a no-op for a simulated person.
* **Other routes.** No `/api/runtime` handler reads `x-actor` except through `actorOf`, and none passes the raw header
  on. `readerOf` calls are on configuration controllers only. `LinkOnlyGuard` is on `/api/link` only.
* **Audit word.** `staff:<id>` is used only for a lower-case UUID, and `staffActorOf` lowercases the staff id. Client
  and link actors are never bare UUIDs (`CL-…`, `person:<id>`).

## Findings

### 1. Important: signed-in staff get 401 on every case upload (four routes)
*Bug class: request context lost in a guard.*
`api/src/case-checklist.ts:482-483` `CaseActorGuard` calls `actorOf(req.headers["x-actor"])` while the guards run.
That is after the door has put the marker in `x-actor`, but before `FirmWallsInterceptor` opens the handler's
`inRequest` scope. `enterRequest` (`platform/firm-scope.ts:441`, PF-4's guard) does not carry the person, so
`currentPerson()` is undefined there. `actorOf(marker)` then throws 401 "Who is this? Choose a simulated person first".
The probe above shows this.

Four routes are affected: `POST cases/:id/documents` (`case-documents.ts:734`),
`POST checklist-lines/:id/documents` (`case-checklist.ts:501`), `POST filings/:id/record/fee-receipt`
(`submission.ts:294`) and `POST items/:id/signed-scan` (`sign-steps.ts:262`). The browser's `api()` sends
`x-staff-session` on every `/runtime/*` call (`web/src/lib/api.ts:49-51`). So every upload a signed-in staff member
makes now fails. Before this PR, the same request with a matching simulated person passed (QA-896). This is a
regression on the signed-in path, and the API check has no upload line, so it is not caught.

**Fix:** in `CaseActorGuard`, read the person in the request's scope, for example
`inRequest(req, () => actorOf(first(h)))`. Another way is to have `enterRequest` copy `REQ_PERSON` the way it copies
the firm tag. Also check for any other guard or middleware that reads the person before the interceptor. Add a
pass/fail line to `check_ij1_session_actor.ts`:
* pass: an Owner session uploads a document to its case (201), recorded as `user-R`;
* fail: the Billing and finance session is refused (403, not 401).

The part-1 version can reuse the probe: door, then `enterRequest`, then the guard.

### 2. Important: an invited staff member with no actor id gets a 500 on `GET /api/runtime/firm`
*Bug class: null dereference on a new actor shape.*
`api/src/team.ts:38`: `const you = userIn(f!, actor.id)!; … you: { id: you.id, duties: you.duties }`.
* For a `StaffActor` whose `id` is their staff UUID, `firmOfActor` now finds the firm from the session's key
  (`firms.ts`).
* `userIn` looks the id up in `samples/firms.json` users and returns `null`, so `you.id` throws a TypeError and the
  route answers 500.

The case list asks for this route for any staff browser (`web/src/runtime/cases.tsx:330`; the team screen uses it too,
`web/src/runtime/team.tsx:33`). Before this PR such a person could not get here as themselves, so this PR adds the
500. It goes against the row's "an invited user with no actor_id gets the case pages their keys allow". The brief
leaves moving `firms.ts` to the platform tables to IJ-2, but a crash is in scope here.

**Fix:** don't dereference. Either answer `you` from the `StaffActor` (`{ id: actor.id, duties: actor.duties }`) when
`userIn` finds nothing, or refuse in words (403 or 409, "not set up for case teams yet: IJ-2"). Add a line to the API
part: the invited Case officer's `GET /runtime/firm` is not 500.

`team.ts:52` (`team`) already handles a null `you`, and `handOver` refuses through `cannotAssign`. Neither crashes.

### 3. Nit: the narrower case scope (`view.own` only) has no test
*Bug class: claim the tests do not prove.*
`runtime.ts:190` and `runtime.ts:1131` narrow by `caseScope`. Every seeded role holds `agent/case:view.all`
(migration `pf3_platform_tables`, lines 602-613), so no API line can reach the narrow branch. Removing `staffMaySee`
from `reach` fails no check. A part-1 line on `staffCaseWhere` / `caseScopeWhere` for a
`{ keys: ["agent/case:edit", "agent/case:view.own"] }` actor would prove what the PR body says. It is a Nit because
the branch can't be reached with today's roles.

### 4. Nit: a signed-in staff member is still called "(simulated)" in some refusals
*Bug class: wording.*
At `runtime.ts:317`, `:484`, `:1099` and `team.ts:37` the message reads "X (simulated) is not staff of a firm". This
happens when the session's firm key is not in `samples/firms.json`, which is IJ-2's scope: the route gives a 403 and
does not crash. `need` already drops the word for a staff member, and the same rule could apply here.

## Questions for the tech lead (left-out work, REVIEW.md §1)
* **Breaker report:** the PR body's Done when says "The breaker agent's report is in this PR", but there is no report
  file at 804975b1. It needs to land, or the line be changed, before the Lead's "read the diff" line.
* **IJ-2:** a staff member whose firm key is not in `samples/firms.json` is refused in `firmOfActor` (403, no crash).
  `team.ts` and `readiness.ts:82` / `assessments.ts:230` look the person up among `firms.json` users, so an invited
  person has no licence or duties there. This is for IJ-2's row.
* The builder's Q1: no case pages for a role with only a view key, such as Read only. Q2: the session stays on
  `x-staff-session`. I agree with both recommendations for this PR. A `view` duty for read-only roles would be a new
  row.

Verdict: Changes 804975b19a6d980f3a294bc31237ba6d671a2409

## Round 2

Diff only (REVIEW.md §6, P-277 diff-only round 2): `git diff 804975b19a6d980f3a294bc31237ba6d671a2409..10e145dca016105210b7f10bb875c8dc3e3165f0`.
The app code is in 6bb3ec12. The commits after it are records only: the breaker report, this file and the PR body.
This is a risky PR because it touches permissions and sign-in (REVIEW.md §5), so I checked each round-1 Important against the code.

**0 Important, 2 Nit, 0 Pre-existing**

Run here: the no-server part of `studio/tests/check_ij1_session_actor.ts` gave **17 passed, 0 failed**, including the three new B1 lines.
I did not run the API part (part 2), because the brief says no isolated copy and never :4400.
I rely on the builder's run at 6bb3ec12 (41 passed, 0 failed), which is the same app code as this head.
No journey test was run, for the same reason (no server allowed). The diff also changes no screen, so this round has **no journey score** (N/A).

### Round-1 findings, checked
* **Finding 1 (I1 = breaker B1, signed-in uploads got 401): fixed, at the root cause.**
  * `core.ts:78-85` keeps a server-side table, `MARKED`, of one-request markers. `actorOf` (`core.ts:97-100`) now resolves a marker outside the handler's scope. That covers `CaseActorGuard` and any other route guard or middleware that runs before `FirmWallsInterceptor`, not just the four upload routes.
  * Order: `CaseFirmDoor` is an `APP_GUARD`, so it runs before route guards (`@UseGuards`). The marker is therefore in place when `CaseActorGuard` reads it.
  * Forgery: a marker is `signed-in:` plus a server `randomUUID()`. An unknown or made-up value misses the table and falls through to the 401 "Who is this?". Part 1 tests this, and so does an upload line in part 2.
  * Leak or crossing: the marker reaches only `req.headers["x-actor"]` and the request scope. Nothing in the diff echoes it back to a caller. So another request cannot present it, and a request scope that carries its own marker still matches first.
  * Lifetime: `case-firm-door.ts:217-220` forgets the marker on the response's `close`, which also covers a later guard refusing. A marker exists only after `sessionPerson` succeeds, and nothing after `markSignedIn` in `passDoor` can throw. The case with no close event falls to the 15-minute `unref()`'d timer.
  * Keys are read on every request (`casePersonOf` → `identity.authenticate`), so a marker never carries keys from an earlier request.
* **Finding 2 (I2 = breaker M1, 500 on `GET /runtime/firm`): fixed.** `team.ts:38-40` falls back to `{ id: actor.id, duties: actor.duties }` and no longer dereferences null. Test: "the invited Case officer's 'Open a case' firm read answers 200 as themselves". It fails without the change (TypeError → 500).
* **Breaker M2 (a view.own opener's case was written out of their sight): fixed before any write.**
  * `runtime.ts:356-357` calls `staffWouldNotSee` (`case-access.ts:85-90`) after the team is checked and before anything is written.
  * It uses the same `caseScope` as reads, and the same ids as the team rule's `teamIds` (staff id, or actor id = `a.id`).
  * Tests: with `agent/case:view.all` taken from Case officer, a read of a case they are not on is 404, the opening is 403 with no `runtime_case` row, and their list is 200 without the case. The row is put back in a `finally` (`on conflict do nothing`).
  * This also proves round-1 finding 3 (the view.own branch had no test). That finding is closed.
* **Finding 4 (Nit, "(simulated)" wording):** kept for IJ-2 with a reason. Accepted, since it is a Nit.

### New in this diff
5. **Nit: forgetting the marker on the response's close is not tested.** *Bug class: claim the tests do not prove.*
   `case-firm-door.ts:219` is the only line that ends a marker's life early. Part 1 calls `forgetSignedIn` by hand, so deleting the `once("close", …)` hook fails no check. The marker would then live 15 minutes. It is still unguessable and never sent to a caller, which is why this is a Nit.
   **Fix:** add a part-1 line. Run `CaseFirmDoor.canActivate` with a fake response (an `EventEmitter`), emit `close`, and expect `actorOf(marker)` to answer 401.
6. **Nit: `staffWouldNotSee` ignores the client's file owner.** *Bug class: rule drift between two copies.*
   `case-access.ts:89` checks only the opening team. The read rule `caseScopeWhere` (`case-access.ts:39`) also shows a case whose client's `fileOwner` is the staff member. So a view.own staff member who owns an existing client's file is refused (403) on a case they would see. The error is in the safe direction, so this is a Nit.
   **Fix:** also pass when the chosen existing client's `fileOwner` is `a.staff.staffId`, or say in the comment that this is left to IJ-2.

### Questions for the tech lead (left-out work, REVIEW.md §1)
* The M2 refusal tells an invited view.own staff member to "add yourself to the team". But `openingTeam` still checks names against `samples/firms.json`, so an invited person cannot be on an opening team until IJ-2. Today such a person can never open a case. This belongs on IJ-2's row; it is not a fix for this PR.
* The breaker's m1 (team history shows a bare staff id) is left to IJ-2, as the PR body says.

Both round-1 Importants are fixed and tested, and nothing Important is open in this diff, so I approve.

Reviewer: Approve 10e145dca016105210b7f10bb875c8dc3e3165f0

## Round 3 (diff eacda980..16ec697a, fresh reviewer)

Ran: `bash tools/run-suites.sh --demo --only "check_ij1_session_actor.ts"` at 16ec697a (isolated copy, :4400 not touched, no model call): 45 passed, 0 failed, 28 s. Browser suites csdl3 / csnt1d not run here (CI's).

What holds (checked, no finding):
- forRequest cannot grant a write. Every `@Get`/`@Head`/`@All` under the `api/runtime` controllers (runtime, fill-case, case-documents, case-checklist, case-prepare, case-stages, sign-steps, review-rounds, assessments, findings, team, form-additions, form-view, release-update, person-link, filings, previews and the rest) was read with its service method: none creates, updates or deletes case data. The only side effects are the read log (case-documents.ts:417 `audit.log(... "viewed" ...)`), a one-use preview token consumed (case-documents-preview.ts:63) and a temp file in form-view.ts:68; `nextCaseNumber` (runtime.ts:1098) only reads the counter. The `@All("cases/:id/lead-assessment")` handler answers 405 to everything. Routes with `@PermissionKeys` are PF-4's and never reach the door.
- Method test: Express gives `req.method` upper case; forRequest upper-cases anyway; no method-override middleware exists in api/src (grep `methodOverride|x-http-method`: none). HEAD falls to GET handlers, which read only. On a write the person still runs as the session's staff member and `need(actor, "case")` refuses (403).
- Billing and finance reading cases is the seed, not a new grant: migration 20261114015002_pf3_platform_tables lines 597-613 give BILLING_FINANCE and READ_ONLY `agent/case:show` and `view.all`/`view.own`; PF-4 routes marked `@PermissionKeys("agent/case:show")` (case notes, milestones, clients, at-risk) already let them read. P-839/P-841 say nothing against it. Case scope (case-access.ts) still bounds which cases.
- Type-only import is right: `Actor` and `StaffActor` are types (core.ts:67); the local `isStaffActor` is character-for-character core.ts:74. The probe proves the load order.
- New test lines are real: the GET/head line and the POST/PUT/PATCH/DELETE line can each fail (the second also checks `shower` is not mutated); the API pair checks 200 with the case id in the body, then 403 with zero rows written; the CI-6409 pair has a control (core.ts first) so the first line would catch a value import.

Findings:
1. Minor - api/src/release-update.ts:90: `can_move` is computed from the case duty, which forRequest now adds on GET. A Read only or Billing and finance person opening a case's release update gets `can_move: true`, the page offers "Move", and the POST is refused 403. Same pattern wherever a GET response derives a write affordance from `duties.includes("case")` (runtime.ts `isOfficer` choosing the Agent view, runtime.ts:659-660). Scenario: Read only person clicks Move release, sees an error. Fix: derive write affordances from the key (`agent/case:edit`) or mark the read-only carry on the actor; a later row is fine.
2. Minor - api/src/platform/identity/session/case-person.ts:33-36: the read carry is keyed only on `agent/case:show`, so any future role given `show` without `edit` silently gets every case read route, including document bytes and items hidden from the client (case-documents.ts:298, case-checklist.ts:298 skip the hidden-from-client check for the case duty). Intended today; worth one line in the row's notes so a key change is reviewed with it.
3. Nit - api/src/case-access.ts:17: the duplicated `isStaffActor` can drift from core.ts:74; a shared types-only module (or a check comparing the two) would keep them one.
4. Nit - tests/check_ij1_session_actor.ts (write line): any 403 passes; matching the refusal words ("does not hold the case duty") would prove it is the duty that refused, not another gate.

Verdict: Approve 16ec697a82bc9e674059a0406f84f2ec1444f817
