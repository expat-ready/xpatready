# Review: IJ-3 (Identity join, part 3): `x-actor` (the simulated person header) refused off Local; a removed staff member is locked out of case work (QA-622)

Branch `claude/runtime-ij3-no-actor-header`, head `98e8ad34cc03a9153dfe8448e82b5730a799375e`, round 1 (full review). Risky PR (permissions, REVIEW.md §5).
Diff read: `git diff origin/main...98e8ad34cc` (12 files). The screen-review and journey-test skills do not apply: no screen is built or changed here, so there is no journey score for this check.

**1 Important, 2 Nit, 0 Pre-existing**

## What I ran (never :4400)
* `tests/check_ij3_no_actor_header.ts rv_ij3 4481` on this head: **exit 0, 37 passed, 0 failed**. Lock-out ×4 (401 SESSION_ENDED, "your session ended"); in test and production, all 425 swept routes give 401 to `x-actor` alone, nothing written; who-am-I 401; health 200.
* `tests/check_demo_menu_browser.ts rv_dm 4483` (a browser suite with a production boot, not run by the lane): **9/9 passed**. The Content area header still renders in production with who-am-I now 401.
* Manual Local copy `rv_ij3b` on :4482 (PLATFORM_IDENTITY=local): the Case officer's session reads the case list (200). I restarted the server (same database; `PLATFORM_LOCAL_SECRET` unset, as `start.sh` leaves it) and sent the same token, still inside its hour: **401 SESSION_ENDED**. Before this PR that request fell back to the simulated person (200). On this sample, the Studio Activity feed and Releases with a live session were the same as with `x-actor` alone (200 rows / 7 releases).
* All copies stopped.

## Checked and holding
* **Guard order.** `ConfigReadGuard` runs before `CaseFirmDoor`. Proof: in production the case list with `x-actor` alone answers `ACTOR_HEADER_REFUSED`, not the door's 403. `refuseActorHeader` (core.ts:142) runs after the PF-4 / system / portal returns (their own guards) and after the keys-route return (PlatformGuard requires a staff session there). It runs before the open-read return, so who-am-I is covered.
* **No escape off Local.** The only bypass is a CASE_SIDE path (`/api/runtime/*`, `/api/releases`, `/api/activity`) that also carries `x-staff-session`. On those paths the door's `sessionPerson` gives 401 for a session that is not valid. With no identity port configured, `staffSessionRequired` gives 403. Upper-case paths, an empty session value and writes on the same paths all hit the same refusal. Link routes are exempt but never read `x-actor`. Webhooks, health checks and public booking pages send no header. DEMO-OFF answers `/api/demo/*` with 404 before Nest.
* **Other off-Local callers.** `tools/deploy-smoke.sh` checks 7 and 8 send `x-actor` together with the session on `/api/runtime/*`, so they are unaffected. Check 7's "fresh page load" probe (`x-actor` alone) moves from 403 to 401; it is report only and was already a WARN. `tools/load/sec3.k6.js` and `check_r15_staging_walk.ts` use runtime paths with a session. On staging the Studio becomes 401; the PR body discloses this in Question 1.
* **Root cause (fix PR for QA-622).** The root cause is fixed. `sessionPerson` (case-firm-door.ts:140) no longer falls back to the header. `forRequest` never returns null, so removing the null branch is safe.
* **The sweep is not vacuous.** It requires at least 300 routes, both case and Studio, and status 401 on each. Mutation 1 removes the `refuseActorHeader` call: the case list then gives the door's 403, so the code check fails. Mutation 2 restores the fallback: the deactivated Case officer then gets r2 200, so the check fails. Both follow directly from the assertions.

## Findings

**1. Important: a session token the server no longer knows now breaks two Studio pages on Local, and the PR says nothing changes at :4400** (bug class: unhandled auth state / claim not proved).
* **Where:** `web/src/lib/api.ts:51` now sends `x-staff-session` on `/releases` and `/activity`. `features/case-firm-door.ts:140` now answers 401 for any session the server does not know. `web/src/lib/api.ts:58` throws on that 401 and never ends the browser's session. The Studio frame (`App.tsx`) makes no staff-API call, so nothing clears the token.
* **How it happens on :4400:**
  * `demo-update.yml:36` restarts the demo through `start.sh` on every merge.
  * `start.sh` leaves `PLATFORM_LOCAL_SECRET` unset, so the server makes a new signing key at each start (`port.ts:11`).
  * The browser keeps a token that is not "remembered" in sessionStorage for its full hour (`session.ts:61-71`), so it survives page reloads.
* **What the person sees:** after any demo update, a browser that was signed in keeps sending a dead token. For up to an hour:
  * the Studio **Releases** page shows "Nothing released yet" (`pages/history.tsx:22` renders an error as an empty list), which is false information;
  * the Studio **Activity** page shows "Activity could not be loaded: Your sign-in is no longer valid…".
  * Before this PR neither page sent the session, so neither changed.
  * Case pages also show "Cases could not be loaded" until a staff-frame call ends the session. That is the intended fail-closed result, but the header still says the person is signed in.
* **The disclosure is wrong.** The PR body says "The only browser that gets this 401 is one whose session the server ended" (pr-body.md:10) and "On the demo: nothing changes at :4400" (pr-body.md:44). A routine restart produces this state, and the 13 Dec demo runs on :4400.
* **Fix:** in `api()`, on a 401 with `SESSION_ENDED`, call `endSession("SESSION_ENDED")` when the token sent is still `staffToken()` (the pattern used in `session.ts:270`, `monthly-check/page.tsx:29` and elsewhere). The frame then signs out with its own words. On Local the page reads again as the simulated person; off Local the person is asked to sign in. Add a check: a stale token on `/releases` from the web client ends the session and does not render "Nothing released yet". Then correct the two lines of the PR body. Another fix that does the same job is also fine, as long as the PR body's claims match what happens.

**2. Nit: the route sweep skips `@All` and `@Head` routes** (bug class: incomplete sweep). `tests/check_ij3_no_actor_header.ts:66` matches only Get, Post, Put, Patch and Delete. That leaves out `ALL /api/runtime/cases/:id/lead-assessment` (assessments.ts:312), `HEAD /api/runtime/cases/:id/prepare` (case-prepare.ts:1017) and `HEAD /api/runtime/document-previews/:token` (case-documents-preview.ts:76). The guard does not depend on the method, so they are refused too. Add `All` and `Head` (send GET for `All`) so "every route" is literally true.

**3. Nit: a stale doc comment** (bug class: stale comment). `features/case-firm-door.ts:171` still says "x-actor is not switched off in test or production (only QA-621's case opening in production)". Since this PR, the header is refused off Local and the opening gate covers every copy that is not local. Update it to point to `core.ts refuseActorHeader`.

## Questions for the tech lead (work this PR leaves out, P-582)
1. **The Studio on staging.** It is 401 off Local until IJ-4 gives it staff sign-in. The PR discloses this (its Question 1). It needs an X-row or register row if the founder wants the Studio on staging before IJ-4.
2. **No sign-in action after a lock-out.** The case pages (`runtime/cases.tsx:216`, `runtime/questionnaire.tsx:407`) show the server's "Sign in again" text as a generic danger notice, with no button to sign in. Finding 1's `endSession` fix covers most of this; a dedicated notice would be a later screen row.
3. **Deploy smoke check 7.** Its "fresh page load, x-actor alone" probe can now only WARN 401 `ACTOR_HEADER_REFUSED`, until the web stops sending a request with `x-actor` alone before its session is restored (QA-1075). The check's wording should say that 401 is expected.

Judgement rules (REVIEW.md §9): no breach found. There is no new account or key (rule 80), and the PR body records its evidence and root cause (rule 92).

Reviewer: Changes 98e8ad34cc03a9153dfe8448e82b5730a799375e
