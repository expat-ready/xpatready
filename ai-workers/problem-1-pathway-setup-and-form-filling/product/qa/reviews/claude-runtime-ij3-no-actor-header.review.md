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

## Round 2 (diff only, P-277)

Head `568cf4cca7b5ea9106fa4597becdb487329000ca`. Diff read: `git diff 98e8ad34cc..568cf4cca7` (6 files: `web/src/lib/api.ts`, `features/case-firm-door.ts` comment, `tests/check_ij3_no_actor_header.ts`, PR body, round 1 review and break report). Still no screen built or changed, so screen-review and journey-test do not apply and there is no journey score.

**0 Important, 1 Nit, 0 Pre-existing**

### What I ran (never :4400)
* `tests/check_ij3_no_actor_header.ts rv2_ij3 4481` on this head (`tools/isolated.sh` rebuilds a stale web bundle, so the browser part ran the new `api.ts`): **exit 0, 39 passed, 0 failed**. Both browser checks passed: the first `/api/releases` call was 401, a later one 200, the token was cleared, and "Nothing released yet" never showed. The sweep is now 428 routes (425 before, plus the 3 `@All`/`@Head` routes), all 401 in test and production. Copy stopped (database and files removed).
* Mutation 3 not re-run. If the `endSession` line is removed, every retry sends the dead token again and gets 401. The `waitFor` on the release link would then time out and throw, so the check fails as the PR body says.

### Round 1 findings
* **Finding 1 (Important): fixed (root cause).** `web/src/lib/api.ts:61` calls `endSession("SESSION_ENDED")` on a 401 `SESSION_ENDED`. It does so only when a token was sent and `staffToken()` still returns that same token. This is the same guard as `staffApi` (`session.ts:270`).
  * Side effects checked. `put(null)` drops only the `["fo"]` and `["pf"]` staff caches, clears the stand-in token from sessionStorage and notifies the frame. That is right, because the server refused this exact token, and it uses PF-4's own check (`casePersonOf` gives null only when `authenticate` refuses or the staff row is gone).
  * After the session ends, the next call goes without the session. On Local, Releases (`useApi`, retry 1) and Activity (refetch every 5 s) then load as the chosen person. Off Local, the frame asks the person to sign in. The guard prevents loops and stale overwrites: a 401 for an older token, or one that arrives after another call already ended or replaced the session, changes nothing.
  * Dormant session: `endSession` refreshes instead of ending when the session is dormant. That branch cannot be reached from here: dormant means `!live(memory)`, so `staffToken()` is null and cannot equal the token that was sent. A live remembered session is ended, as `staffApi` does for every other 401.
  * PR body: pr-body.md:10 now names the restart case. pr-body.md:52 now says that a signed-in tab left open across a demo update loses its sign-in at its next case, Releases or Activity call, and then loads as the chosen person. Both claims match the code and the run.
* **Finding 2 (Nit): fixed.** The regex now includes `Head|All` (`@Headers(` and similar cannot match, because a `(` must follow the name directly). `All` is sent as GET and `HEAD` with no body. A 401 with an empty HEAD body is parsed safely (`t || null`). 428 routes were swept.
* **Finding 3 (Nit): fixed.** `features/case-firm-door.ts:171-174` now points to IJ-3's refusal in `core.ts` and says what the door's 403 still answers.

### New finding (in this diff)

**4. Nit: the case door turns every refusal into `SESSION_ENDED`, so `api()` ends the session with that generic reason** (bug class: lost error detail / race). `features/case-firm-door.ts:140` maps every refusal by `authenticate` to `SESSION_ENDED`: TOKEN_EXPIRED, SIGNED_IN_ELSEWHERE, FIRM_LOCKED and STAFF_NOT_ACTIVE all become the same code. Since `api.ts:61`, a case page's `api()` call can now end the browser's session itself, using that generic code. This causes two problems:
* A case page fires both `api()` and `staffApi()` calls. When the `api()` 401 arrives first, it sets `ended = "SESSION_ENDED"`. The later `staffApi` 401 then no longer matches `staffToken()` and is ignored. The person sees the generic sign-in card instead of `<SignedInElsewhere />` (`frame.tsx:147`).
* A remembered token that expires between sending and the server reading it is dropped, not refreshed. `staffApi` refreshes and sends again on TOKEN_EXPIRED (`session.ts:269`). The window is about one round trip, so this is rare.

Fix (here or in IJ-4): have the door pass `authenticate`'s own code through, for example as a `reason` field on the 401. `api()` then calls `endSession(reason)`, and on TOKEN_EXPIRED for a remembered session it refreshes and retries once, as `staffApi` does. Not a blocker: in both cases the session ends safely (fail closed) and the person can sign in again.

### Verdict
Each round 1 Important is fixed (risky PR, LR-133 (each Important on a risky PR is fixed or resolved first): I1 fixed, proved by the browser check and my run). No Important is open.

**Verdict: Approve**

Reviewer: Approve 568cf4cca7b5ea9106fa4597becdb487329000ca
