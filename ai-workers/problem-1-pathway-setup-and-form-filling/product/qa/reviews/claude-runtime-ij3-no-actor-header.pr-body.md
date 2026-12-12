Title: runtime: IJ-3 — x-actor refused outside Local; a deactivated staff member is locked out of case work (QA-622)

Changes a shared contract: `x-actor` (the simulated person) is refused 401 off a local copy, and a staff session that is no longer valid is refused 401 on every copy. Before, it fell back to the simulated person. Row IJ-3 (Identity join, part 3; P-841). Item: R1.5 (staff sign-in and lock-out), part of R1.3 (walls between firms). It closes QA-622 (Gap · Major), and it is the missing step of GJ9 "staff removed" and part of GJ13 "staff off-boarding". It builds on IJ-1 (#6409) and IJ-2 (#6464).

## What
* **Off a local copy (PLATFORM_ENVIRONMENT test or production), `x-actor` gets 401 on every case and Studio route.** The check is `core.ts` `refuseActorHeader`, called in `ConfigReadGuard` before any handler: 401 `ACTOR_HEADER_REFUSED` ("Simulated people work only on a local copy. Sign in as yourself, then try again."). It uses the one "off local" check that DEMO-OFF and the case door already use (`demo-off.ts` `offLocal`). It does not apply to:
  * a case path that also carries a staff session. `CASE_SIDE` is `/api/runtime/*` plus the two case reads outside it, `/api/releases` and `/api/activity`. The case door decides those;
  * link routes (a client's own Bearer session). Open reads are refused too. Try 1 of the check found that who-am-I (`GET /api/session`) still answered as the named person off local. File links and health checks send no header, so they are unaffected;
  * the PF-4 areas (platform, front office, our console, portal). They already returned earlier in the guard, as before.
* **A staff session that is not valid never falls back to the simulated person (QA-622), on every copy, Local included.** This covers deactivated, removed, signed out everywhere, revoked and made-up sessions. In `features/case-firm-door.ts` `sessionPerson`, an `x-staff-session` that PF-4's own check refuses is now 401 `SESSION_ENDED` ("Your sign-in is no longer valid … Sign in again"). The web sends the session only while its token is live (`staffToken()`), so an expired token is never sent. A live token can still be refused: a session the server ended, or a local copy restarted with a new signing key (the demo restarts on every merge). So `lib/api.ts` ends the browser's session on that 401 (review r1 I1, breaker m1). The page's own retry then goes as a signed-out person and loads as before.
* **The widened reach (`runtime.ts:32,288` in the row, now :32 and :308):** QA-621's case-opening gate moves from production only to every copy that is not local. The door's `staffSessionRequired` and the session handover cover `CASE_SIDE`. The web client (`lib/api.ts`) sends the session on `/releases` and `/activity` too, so Open a case keeps its release list off local.
* Local copies with no session header are unchanged: the simulated person's door (Q2) is still open there. CI and the demo at :4400 work as before.

## Plan
1. core.ts guard (401 off local) → 2. door: a dead session is 401 → 3. runtime.ts gate widened, web sends the session on the two non-runtime case reads → 4. `tests/check_ij3_no_actor_header.ts` → 5. older checks that said "reads as none … until IJ-3" now expect 401 (IJ-1, QA-896's API part, QA-621).

## Done when
* `tests/check_ij3_no_actor_header.ts`, on copies booted in `test` and `production`: `x-actor` alone gets 401 on every case and Studio route. The route list is swept from the code's controllers: at least 300 routes, case and Studio both, open reads included. Nothing is written, and the health check with no header stays 200.
* Brief (Lead 6): a deactivated staff member's next case-route request is refused (401). This runs on a fresh isolated copy with PLATFORM_IDENTITY=local (part 1 of the same check). The Case officer reads the case with their session. The Owner deactivates them. Their next case read, the case list, a case opening and the release list each answer 401 `SESSION_ENDED`, and nothing is written. The production guard is on in parts 2 and 3 (QA-621's opening gate plus this row's 401).
* Mutation: remove the `refuseActorHeader(req.headers, path)` call in `core.ts` `ConfigReadGuard`. Studio reads then answer 200, and case routes give the door's 403 to `x-actor` alone off local, so the check fails. Second mutation: restore "a session that is not valid reads as none" in `sessionPerson`. The deactivated Case officer then reads the case again (200), so the check fails.
* `check_ij1_session_actor.ts`, `check_qa896_staff_session_door.ts`, `check_qa621_persona_door_production.ts` and `check_csw3_firm_scope.ts` pass.
* Stop after 3 tries.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done for `IJ-3`, `x-actor`, `ACTOR_HEADER`. Found only the IJ-3 row itself, and QA1076-DOOR and SEC-1, which wait on it. No open PR with IJ-3 or x-actor in its title or branch (read 12 Dec ~11:xx IST). `git log origin/main --grep IJ-3 --grep x-actor` shows IJ-1's commits and qa's notes only. qa/BUGS.md: QA-622, the source. None.

## Checks
All ran on fresh isolated copies in a cloud lane, never :4400, US$0. Code commit 215c50b42e.
* `tests/check_ij3_no_actor_header.ts`, try 2: **exit 0, 37 passed, 0 failed.** Local lock-out 401 SESSION_ENDED ×4 (read, list, open, releases). In test and production, 425 swept routes each answer 401 to x-actor alone, nothing written; who-am-I is 401; health stays 200.
  * Try 1: exit 1, 31/2. The sweep found `GET /api/session` (who-am-I, an open read) still answering 200 as the simulated person off local. Fixed in 215c50b42e: the refusal now runs before the open-read exemption.
* Mutation 1 (the `refuseActorHeader` call removed): **exit 1, 25 passed, 12 failed.** Studio reads 200, who-am-I gives user-A, the case door's 403 instead of 401, and an audit line is written by a refused request.
* Mutation 2 (a session that is not valid reads as none again): **exit 1, 30 passed, 7 failed.** The deactivated Case officer reads the case (200), lists cases (200) and opens a case (201): QA-622, back.
* After review round 1 (b30d79d552): `check_ij3_no_actor_header.ts` try 3 **exit 0, 39 passed, 0 failed**, the browser check included. Mutation 3 (the `endSession` line in `lib/api.ts` switched off): **exit 1**. The Releases page never lists the release ("Nothing released yet"); the wait for the release link times out and fails loudly.
* `check_ij1_session_actor.ts` exit 0, 45/0. `check_qa896_staff_session_door.ts` exit 0, 31/0. `check_qa621_persona_door_production.ts` exit 0, 20/0. `check_csw3_firm_scope.ts` exit 0, 165/165.
* pr-suites parts (19) on c13e5269cd: `check_demo_off.ts` failed, because `GET /api/health/ready` sent with `x-actor` answered 401 in production. Fix: the health checks (`/api/health/*`, which name nobody) ignore the header, like link routes do (`core.ts` refuseActorHeader, one regex). After the fix: `check_demo_off.ts` exit 0, 12/12; `check_ij3_no_actor_header.ts` exit 0, 39/0.
* `graph.mjs --check` exit 0. `count-any.mjs --against origin/main` exit 0: 413, the same as the base. eslint clean on the changed files.
* `run-suites.sh --changed` selects ALL (`core.ts` is a shared contract), so this lane ran the suites of the touched files. The PR's GitHub check runs the rest.
* The qa check `tests/qa/check_qa_6409_ij1_after_merge.ts` (d) is qa's file and is left unchanged. Its browser part (d), which failed on main, should now pass; qa runs it after the merge.

## Review
* Round 1 on 98e8ad34cc: reviewer Changes (I1, n2, n3), breaker Approve (m1, n1, n2). The comment is on the PR.
  * I1 = m1 (the web never ended a refused session) is fixed in `lib/api.ts`, with a browser check in `check_ij3_no_actor_header.ts`: the Releases page with an ended token still lists the release, and the token is cleared.
  * Reviewer n2 (the sweep missed `@All` and `@Head`) is fixed. n3 (the stale comment in the door) is fixed.
  * Breaker n1 (a valid session plus x-actor off local is untestable, since the local stand-in is refused there) is covered by the same code on Local, the breaker's own check.
  * Breaker n2: Bearer plus x-actor on a Studio route answers 403 (the link-only check runs first), not 401. It is still refused and nothing is read; left as is.

## Questions for the tech lead
1. **The Studio on staging.** The row says "every case and Studio route", so off local the Studio's configuration pages (which send only `x-actor`) answer 401 until IJ-4 gives them our staff sign-in. Staging is booted as `production`. Recommendation: keep it as the row says. The demo for 13 Dec runs on a local copy (:4400), where nothing changes. If the founder needs the Studio on staging before IJ-4, the fix is one line (exempt the configuration routes) in a follow-up row. That would reopen part of QA-622, so it is not done here.
2. The brief says "PLATFORM_IDENTITY=local and the production guard on". PLATFORM_IDENTITY=local is refused at start-up outside a local copy (settings.ts:221). So the lock-out is proved on a local copy (part 1), and the production guard in parts 2–3 of the same check, on the same database.

Docs read: none (no new library API).
Explainer: none (no screen change; the refusals carry their own plain words).
Card unchanged: none. Row files `api/src/MODULE.core.rows/IJ-3.md`, `api/src/features/MODULE.rows/IJ-3.md`, `web/src/MODULE.rows/IJ-3.md`.
On the demo (:4400, a local copy): nothing changes when no one is signed in. A signed-in staff tab left open across a demo update loses its sign-in at its next case, Releases or Activity call, and the page then loads as the chosen person (before: the old token was ignored). To try the lock-out: sign in as a staff member, have the Owner deactivate you in Team, then click back into a case. You get "Your sign-in is no longer valid" instead of the case.
Cost: US$0 (live AI off, no model call).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQb49PHViNMZLWZVQf
