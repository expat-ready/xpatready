Title: runtime: R1.3 IJ-1 — case work takes the person from the signed-in staff session

**R1.3 IJ-1 (runtime; identity join, part 1; fixes the first half of QA-622: GJ9 and GJ13).** Changed shared contract: the case side's person (`core.ts` `actorOf`, `Actor`). Live AI is off. Cost: US$0. Identity path (P-823): needs the Lead's "Lead read the diff: <head>" line before the ready opener. Breaker on (permissions).

## Explainer
What changed: a case request that carries a valid firm staff session now runs **as that staff member**. The browser already sends the session on `/api/runtime/*` as `x-staff-session` (QA-896). The case door reads it once, with PF-4's own check (deactivated, revoked, no second step, closed or locked firm: all refused). It runs the request in the session's firm and puts the person in the request's scope. `actorOf(header)` then returns that staff member, whatever `x-actor` names, so the 339 `actorOf` calls in 88 files keep their shape. Duties come from the person's permission keys (`keys.ts` `dutiesOf`: `case` = `agent/case:edit`, `represent` = the three sign-off keys, `firm_admin` = `agent/staff:manage`). Which cases they see comes from `case-access.ts` `caseScope` (view.all, or view.own and their own), on `reach` and on the case list.
Why: before this, the header, not the session, said who acted on a case (QA-622 GJ9, GJ13), so a signed-in person could act as anyone. This is the walls proof SEC-1 rests on.
What could break: a staff browser that is signed in and picks another person in "Acting as" now acts as the signed-in person on case pages. This is intended (the row's "a token plus `x-actor: user-A` is still that staff member"); FD-6 removes the picker. QA-896's check had two lines that expected 403 for "B's session + A's simulated person" on the case list and the case opening. Those now run as B, in firm B, and are updated (below). Without a session (or with a session that is not valid) nothing changes: the simulated person's door stays as it is (Known gap Q2 until IJ-3).

## What and why
* `api/src/platform/identity/session/case-person.ts` (new): the staff session reader. `casePersonOf(identity, db, token)` → PF-4 `authenticate`, then the person's display name and `actor_id` in their own firm. Returns the `StaffActor` (`id` = their actor id where the Sample seed gave one, e.g. `user-R`, otherwise their staff id; `persona: "staff"`; `area: "runtime"`; duties from keys; `staff: { staffId, firmId, firmKey, roles, keys }`). Any 401 reads as no session.
* `api/src/platform/firm-scope.ts` (the request context): the request scope carries `person`. Added `setRequestPerson(req, p)` and `currentPerson()`; `inRequest` copies it from the request; `withFirm` and `asBypass` keep it, so `actorOf` never falls back to the header inside them.
* `api/src/core.ts`: `StaffActor`, `SimulatedActor`, `Actor = SimulatedActor | StaffActor`, `isStaffActor`, `SignedIn`. The door replaces the request's own `x-actor` value with a one-request marker (`signed-in:<random uuid>`), and `actorOf(h)` returns the signed-in staff member **only for that marker**. Found by the API run (try 1): `actorOf` also looks up *other* people by id (the case opening's `clientActor`, the names of stored actors in findings and documents, `documents/staff-door.ts`), and those must never turn into the signed-in person. `Audit.log` writes a bare staff id as `staff:<id>` (the trail has no type for a bare id; found on try 2). Breaker B1 / review I1: a route's own guard (`CaseActorGuard` on the four upload routes) runs before the handler's scope is opened, so the door also keeps its marker in a server-side table (`markSignedIn`) until that response closes (`forgetSignedIn`; at most 15 minutes); a made-up or forgotten marker is an unknown name (401). `ConfigReadGuard` passes a **case** read on `/api/runtime/*` that carries `x-staff-session` to the door; when that session is not valid, the door asks the same known-person check of the header (401 for none or an unknown name). `need`'s words drop "(simulated)" for a staff member.
* `api/src/features/case-firm-door.ts`: `sessionPerson(req, look)` runs first in `passDoor`. With a valid session, the firm is the session's; a case in the path of another firm is 404 in the route's words ("No such case.", the same as a made-up id); the request is tagged with the firm and the person. A new lookup, `personOfStaffSession`, is given by `dbLookups`.
* `api/src/firms.ts`: a staff member's firm is their session's firm key (`firmOfActor`) and platform firm id (`firmIdOfActor`), never looked up by their id. (IJ-2 moves `firms.ts` to the platform tables.)
* `api/src/case-access.ts`: `staffCaseWhere(db, actor)` and `staffMaySee(db, actor, caseId)`: the session's `caseScope`; nothing for a simulated person.
* `api/src/runtime.ts`: `reach` refuses (404) a case outside a staff member's scope; `list` adds the scope filter; `createCase` refuses (403, before anything is written) a staff member who sees only their own cases and is not on the opening team (breaker M2).
* `api/src/team.ts`: `GET /api/runtime/firm` answers an invited staff member (no entry in `samples/firms.json`) as themselves, with their duties from keys (breaker M1, review I2).
* `tests/check_ij1_session_actor.ts` (new): see Done when.

## Done when; stop after 3 tries
* `tests/check_ij1_session_actor.ts` exits 0, with a pass and a fail for each rule:
  * an Owner token reads the case as that staff member (and a case it opens is written as `user-R`, never as the header's `user-O`);
  * a token plus `x-actor: user-A` is still that staff member (200), while `x-actor: user-A` alone is 403 as before;
  * an invited user with no `actor_id` gets the case pages their keys allow: a Case officer lists, reads and opens cases, written under their staff id; a Billing and finance person (no `agent/case:edit`) is refused (403) even with `x-actor: user-R`;
  * another firm's session: 404, the same body as a made-up id; a session that is not valid reads as none.
* Walks j_3 and j_5 exit 0 unchanged.
* The breaker agent's report is in this PR.

## Checks and results (isolated copy rt_ij1 on :4591, PLATFORM_IDENTITY=local, AI_LIVE=off; never :4400)
* `tests/check_ij1_session_actor.ts 4591 xr_studio_rt_ij1`: **41 passed, 0 failed, exit 0** at 6bb3ec12 with the round-1 fail tests (32/0 at 804975b1, on the third try; try 1: 21/10, the client login read as the staff member; try 2: 31/1, the audit word for a staff id).
* `tests/check_qa896_staff_session_door.ts 4591 xr_studio_rt_ij1`: **31 passed, 0 failed** after one line changed on purpose: "B's session + A's simulated person on the case list" was 403 and is now B's own list (200, no A case, B's case in it). The case read across firms stays 404.
* `tests/journeys/j_3.ts rt_ij1 4591`: **39 passed, 0 failed, exit 0** (unchanged).
* `tests/journeys/j_5.ts rt_ij1 4591`: **41/41, exit 0** (unchanged).
* Type check (`typecheck.mjs`, 12 GB heap as in CI): **no new type errors (15 known, 0 fixed), exit 0**.
* `graph.mjs --check` exit 0; `count-any.mjs --against origin/main`: 413 = 413.
* Module cards: row files `MODULE.core.rows/IJ-1.md`, `MODULE.cases.rows/IJ-1.md`, `features/MODULE.rows/IJ-1.md`, `platform/MODULE.rows/IJ-1.md`. `MODULE.cases.md` is 41 lines on main already (over 40): pre-existing, not changed here.
* Suites: not run to the end here (see Question 4).

Mutation: `actorOf`'s session line removed (`if (signedIn && header === signedIn.marker …) return signedIn.actor;`) → part 1 of the check **11 passed, 3 failed, exit 1** ("the request's own header gives that staff member", "A's Owner session plus x-actor user-A … runs as the Owner", "an invited person with no actor id … runs as their staff id"); restored: 14/0.

Duplicate check: read origin/main d4fd186ad8 at 06:00 IST; searched BACKLOG*.md (IJ-1 is shaped under TRK-8D-30, not merged), open PRs (no branch for IJ-1), main's code (`actorOf` still takes the person from `x-actor`), qa/BUGS.md (QA-622 is this row's bug); none.
Docs read: none (no new library API: `AsyncLocalStorage` and Prisma `findFirst` as already used here).

## Review round 1 (head 804975b1 for the reviewer; 112d2a16, same app code, for the breaker)
Reports: `qa/reviews/claude-admiring-bardeen-q4lu4h.break-report.md` (breaker: 1 Blocker, 2 Major, 2 Minor) and `qa/reviews/claude-admiring-bardeen-q4lu4h.review.md` (reviewer: Changes, 2 Important, 2 Nit). Answers, fixed in 6bb3ec12:
* **B1 = review I1** (every case upload 401 with a session): fixed (marker kept until the response closes). Fail tests: "an upload route with the session passes its guard (not 401)", "a made-up marker … on an upload route is 401", and the three B1 lines of part 1.
* **M1 = review I2** (`GET /runtime/firm` 500 for an invited person): fixed in `team.ts`. Test: "the invited Case officer's Open a case firm read answers 200 as themselves".
* **M2** (a view.own opener's case written out of sight): fixed, refused 403 before anything is written. Tests (view.all taken from Case officer for the step, put back after): read of a case not on is 404; the opening is 403 and writes no case; their list is 200 without it. This also answers the review's nit "no test reaches view.own".
* **m1** (team history shows a bare staff id for an invited person): not fixed here: names of staff come from the platform in IJ-2 (`firms.ts` and the team's people); nothing crashes.
* **m2** ("Acting as: Client A" under a staff session acts as the staff member): as designed; written under "What could break" above.
* Review nit "(simulated)" in "not staff of a firm" refusals: kept for IJ-2, which reads the firm's people from the platform and rewrites those refusals.
* Review question (the breaker's report not in the PR): it is now, at the path above.

## Review round 2 (diff 804975b1..10e145dc; the app code is 6bb3ec12)
Reviewer: **Approve 10e145dc**, 0 Important, 2 Nits (review file, "Round 2"). After the fixes, on the copy: QA-896 31/0, j_3 39/0, j_5 41/41, all exit 0; type check no new errors (15 known).
* Nit 5 (the marker forgotten at the response's close is not tested; the 15-minute backstop would hide it): kept for a follow-up line, so no code push after the approval.
* Nit 6 (`staffWouldNotSee` ignores a client's file owner, which the read rule counts): refuses on the safe side; kept for IJ-2 with the team's people.

## Questions for the tech lead
1. A role that holds `agent/case:view.all` but not `agent/case:edit` (Billing and finance, Read only) gets **no case pages**: today's reading duty is the `case` duty, and that is `agent/case:edit` (`keys.ts` DUTY_KEYS). Recommendation: keep it for IJ-1 (no new reading duty in this PR); if read-only case pages are wanted, a later row adds a `view` duty from `agent/case:view.*`.
2. The session still travels as `x-staff-session`, not `Authorization` (on case routes `Authorization: Bearer` stays a link session's, QA-896's convention). Recommendation: keep it; IJ-3 refuses `x-actor` alone outside Local.
3. (Review round 2) The M2 refusal says "add yourself to the team", but an invited person cannot be on an opening team until IJ-2 (team names are checked against `samples/firms.json`), so a view.own invited person cannot open a case today. Recommendation: a line on IJ-2's row.
4. The suite run (`run-suites.sh --changed --modules`, 365 suites) was stopped and not finished in this session; the PR's own check runs the suites once the PR is ready. Its stopped run left one isolated copy (`runtime_runtime_aud1a` on :18606); its TTL stops it.
