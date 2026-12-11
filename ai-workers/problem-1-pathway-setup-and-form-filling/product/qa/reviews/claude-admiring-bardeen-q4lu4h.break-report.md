# Break report: IJ-1 (the identity join, part 1: the staff session is the case person), PR #6409

Breaker pass on branch `claude/admiring-bardeen-q4lu4h`, run at 112d2a168a (the app code is the same at head 804975b19a; later commits touch only module-card rows and the check). Isolated copy `brk_ij1` on :4597 (`AI_LIVE=off PLATFORM_IDENTITY=local`), now stopped. US$0. The builder's `tests/check_ij1_session_actor.ts` passed on this copy (32/0) before the attacks. Firms: A = sample-firm (Owner user-R, token TR), B = sample-solo (Owner user-S, token TS). Code meanings are in `product/GLOSSARY.md`: PF-4 = staff sign-in and permission keys; QA-896 = the staff-session header on case routes; Q2 = the known gap where the simulated person's door stays open on a local copy.

## Findings

**B1 (Blocker): a signed-in staff member cannot upload a checklist document (401 "Who is this?").**
- What I did: `POST /api/runtime/checklist-lines/<A's line>/documents` (multipart PDF) with `x-staff-session: TR`, once with no `x-actor` and once with `x-actor: user-A`.
- Expected: the guard passes and the handler takes the file, as it does for `x-actor: user-O` with no session. That request gets past the guard and is refused only for the dummy file (400 "could not be read").
- Actual: 401 `unknown-actor` "Choose a simulated person first" in both cases.
- Cause: `case-checklist.ts:481-487` `CaseActorGuard` is a route guard. It calls `actorOf(x-actor)` after the case door has already put the marker in `x-actor`. But the person lives only in the scope that `inRequest` opens around the handler (`firm-scope.ts` `inRequest`, run by FirmWallsInterceptor *after* every guard). In the guard, `currentPerson()` is undefined, so the marker is an unknown name.
- Why Blocker: before this PR, a session plus `x-actor: user-O` uploaded. Now any request that carries a valid session gets its `x-actor` replaced, and the web app sends the session on every case call (`web/src/lib/api.ts:25,51`). Off a local copy a session is required (`staffSessionRequired`), so in test and production no staff member can upload a checklist document. The check does not cover this route.
- Other places with the same pattern: any guard, pipe or other code that runs before the interceptor and calls `actorOf(<header>)`. Under `/api/runtime` I found only `CaseActorGuard`.

**M1 (Major): `GET /api/runtime/firm` gives 500 for every invited staff member (no actor id).**
- What I did: an invited Case officer (`actor_id` null) called it with their session.
- Actual: 500, `TypeError at Team.firm (team.ts:39)`. `userIn(f, actor.id)` gives undefined for a staff-uuid id, and `you!.id` then throws. The Owner (user-R) gets 200.
- Cause: `firmOfActor` (`firms.ts`) now finds the firm for a staff actor, so `firm()` no longer stops at the 403 and goes on to the crash.
- Impact: the web app calls this route for "Open a case" and the team panel (`web/src/runtime/cases.tsx:330`, `team.tsx:33`). Every real invited staff member gets a server error there; only Sample seed staff have actor ids.
- Evidence: `var/isolated-logs/brk_ij1-api.log`, line 543 (kept in the isolated copy's log folder).

**M2 (Major): a view.own staff member's case opening answers 404, but the case was written.**
- What I did: removed `agent/case:view.all` from CASE_OFFICER in `platform_role_permission` (view.own stays). The invited officer then ran `POST /api/runtime/cases` with a new reference (BRK-OWN1).
- Actual: 404 "No such case." But `runtime_case` has the row, and the audit trail has `opened` and `added` by `staff:<id>`.
- Cause: the team is the firms.json default (user-R as representative, user-O as officer), the opener is neither on the team nor the client's file owner, and the read-back through `reach` → `staffMaySee` refuses it.
- What follows: the officer cannot see the case they opened (list empty, GET 404). A retry with the same reference gets 409 "already exists", which tells them it exists. A retry with a new reference makes a duplicate case.
- Where: `runtime.ts:188-190` (the new `staffMaySee` in `reach`) together with the opening's team default.

**m1 (Minor): stored "who" fields hold a bare staff uuid, not a name.**
- The audit trail writes `staff:<id>` as claimed. But `case_team_member.assigned_by` stores the raw uuid, and `GET cases/:id/team` history shows `"assigned_by": "21f11176-…"` where the Sample staff show a name (`team.ts` `person(firm, m.assignedBy).name`).
- `findings.ts:25` and `case-documents.ts:728` `nameOf` catch the 401 and fall back to the raw id in the same way.
- Readers do not crash, but staff see a uuid.

**m2 (Minor, as designed, noted): a client persona under a staff session becomes the staff member.**
- `GET cases/<A>/questionnaire` with `x-actor: user-P` and TR answers as the Owner (200).
- This matches the claim ("whatever x-actor named"). A browser that is signed in can no longer act as the simulated client on case routes. Worth one line in the PR so the Studio's "Acting as: Client A" is not assumed to work while signed in.

## What held (attempt → result)
- **Cross-firm, path:** TR on B's case with `x-actor: user-S` → 404, same body as a made-up id. Upper-case B id, case and checklist → 404.
- **Cross-firm, by id:** TR on B's checklist line (request, waive, not-applicable) with `x-actor: user-S` → 404 "No such checklist line."
- **Session B plus `x-actor: user-O`** on a POST to A's line → 404.
- **Path tricks:** `/API/RUNTIME/cases/<B>` and `//api/runtime/cases/<B>` → only the web page fallback (index.html), no API answer. `%61…` encoded id and a trailing slash → 404.
- **Header tricks:**
  - `x-actor: signed-in:<guessed uuid>` with no session → 401.
  - Empty session with no person → 401.
  - Session over 8192 characters → 401.
  - `Bearer <token>` as the session → 401 (not valid, read as none).
  - Two `x-staff-session` headers (A and B) are joined into one value that is not valid → 401 with no person; with `x-actor: user-S` → 200 through the simulated door (Q2, known, not new).
- **Ended sessions:**
  - Signed out → GET 401, POST 401.
  - Deactivated officer → 401. With `x-actor: user-O` → 200 (Q2, known).
  - An opening with the deactivated session → 401.
- **Keys:** read live per request. Removing view.all from the role took effect on the already-issued token (200 → 404). Billing and finance → 403 (builder's check).
- **view.own on routes reached by id (officer not on the case):** all 404 "No such case.":
  - checklist-lines request, waive, not-applicable, providers
  - `filings/:id` addable-forms, review, ready, warnings pass, application-number, record corrections
  - `groups/:gid/record`
  - `items/:id`, `items/:id/answer-sheet`
  - the 27 GET subroutes of `cases/:id/*` (the ones not behind PF-4's guard)
- **Routes behind PF-4's guard** (notes, timeline, milestones, decisions, at-risk, clients, past-keep-period) ignore `x-staff-session` and need the Bearer → 401, as before.
- **Concurrency:** 30 parallel list calls with TR + `x-actor: user-S` and TS + `x-actor: user-O`. Each saw only its own firm's cases (0 leaks); the per-request marker held.
- **Paths outside `/api/runtime` do not pick up the session:** `/api/activity` and `/api/link/me` with a session only → 401. `/api/activity` with session B + `x-actor: user-O` shows firm A's activity: that is the simulated person, as before (Q2, not new).
- **Audit:** an opening by the invited officer is written `staff:<id>`. An opening by the Owner is written `user-R`, never the header's `user-O`.

## Not tried
Off-local environment (test or production configuration): `staffSessionRequired` was only read in the code, not run. The keyboard and layout items in the standing list do not apply to this API-only row.

Verdict: **not ready to merge** (1 Blocker, 2 Major, 2 Minor). Blocker: B1. Major: M1, M2. Minor: m1, m2.
