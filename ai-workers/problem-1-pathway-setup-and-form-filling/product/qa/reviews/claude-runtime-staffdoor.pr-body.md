Title: runtime: SA7-AUTH-STG1 (R1.93, our team's console) — our own staff sign in with password and authenticator code where PLATFORM_SYSTEM_IDENTITY=cognito

Hand-over: (15 Dec, account switch) done: step 1, the server door (`POST /api/system/session/cognito`, `…/cognito/code`, `GET …/session/door`) and `tests/check_sa7_auth_stg1_cognito.ts` 40/40; API typecheck clean. Next step: step 2, the console card (`web/src/modules/system/frame.tsx`, `session.ts`, `contract.ts`), then the browser check. Head dcfa7babd5e31138ddb928e59ff4ca2b054c4037.

No migration. No changed shared contract. Permissions path (our own staff's sign-in): Lead read before ready.

## Explainer
What changed: servers where our own staff sign in through Cognito (`PLATFORM_SYSTEM_IDENTITY=cognito`, such as staging) now have a real sign-in door for them. There are two new routes:
* `POST /api/system/session/cognito` (email and password)
* `POST /api/system/session/cognito/code` (the 6-digit code; on a first sign-in, the code that finishes setting up the authenticator app)

A third route, `GET /api/system/session/door`, tells the console's sign-in card which sign-in this server has: `cognito`, `stand-in` or `none`.

The door reuses the firm staff's Cognito adapter (`identity/session/cognito-sign-in.ts`), pointed at our own staff's pool (`PLATFORM_SYSTEM_COGNITO_USER_POOL_ID` / `_CLIENT_ID`). It keeps the same limits, the same slow refusal and the same sealed attempt (under a purpose of its own, so a firm attempt never opens here).

Why: on staging (test + cognito) the console has no working sign-in at all ("Sign-in for ExpatReady staff is not set up on this server"), and the film must show our staff signing in there.

What could break: nothing on the firm side. The adapter gains an optional `serverPath`, with the firm door's path as the default, and its `person` parameter is widened to `{staffId}`. Local copies keep the stand-in. The Cognito door is 404 there.

## Refusals (as briefed)
* A wrong password, an unknown email, a deactivated person, an empty password and a try over a limit all get the same answer: one 401 `SIGN_IN_REFUSED`, in the same words, that never says why, no sooner than `MIN_REFUSAL_MS`.
* A pool that hands out tokens for the password alone gets 503 `TWO_STEP_REQUIRED` (P-567).
* A wrong code gets 401 `CODE_REFUSED`. An attempt that is used, ended or too old gets 401 `ATTEMPT_EXPIRED`.
* `staff.approved_email_domains`: before the token leaves, the door runs the existing guard's own `SystemIdentity.authenticate` on it. A refusal the guard would make (domain off the list, not active, no second step, sessions ended, not our staff) becomes the answer, with the guard's REFUSED line, and no token leaves. The token's person must also be the staff row that the email named.
* The session is Cognito's own access token for our pool: exactly what the existing guard accepts (`/api/system/me` answers the person in the test).

## Plan
1. Server door, routes and wiring, plus the recorded-shape test (done, this push).
2. Console sign-in card (done) (`web/src/modules/system/frame.tsx`, `session.ts`, `contract.ts`; `platform/password-sign-in.tsx` gains `plane="system"`): ask `session/door`. On `cognito`, show email, then password, then code (with the set-up key on a first sign-in). Show the stand-in only on `stand-in`. Remove the "Local stand-in sign-in…" wording wherever the stand-in is absent (this closes the film Minor).
3. A browser check (done, `tests/check_sa7_auth_stg1_browser.ts` 11/11): sign in on the card with password plus a code and reach `/system`, over the fake Cognito, at 1440 px; first-time set-up; the stand-in card locally; a server with none.
4. Suites, walk at 1440 px, fresh exact-head review plus the breaker (permissions), then the Lead read, then ready.

## Done when; stop after 3 tries
* `tests/check_sa7_auth_stg1_cognito.ts` (recorded shapes, `tests/fixtures/pf4bs-cognito`) passes: the password step, the code step, set-up, a wrong code (401), a pool without two-step (503), a domain off the list (refused), the stand-in still working locally, and production config with no stand-in. **40/40, exit 0 (this push).**
* `tests/check_sa7_auth_stg1_browser.ts`: a browser check signs in on the card with password plus a code and reaches `/system` (and a wrong code stays on the code step, set-up finishes with the app's code, the stand-in still signs in where it exists, "not set up" with no stand-in words where neither). **11/11, exit 0.**

Mutation (each reverted; `tests/check_sa7_auth_stg1_cognito.ts` unless named):
* M1: the door's own person check removed (`if (!a.p || ctx.staffId !== a.p)` → `if (false)`): "a token for another staff member than the email named …" fails, 39/40, exit 1. In round one it survived: the test's token named no staff row, so the guard refused it first. The test now gives the twin's Cognito user the owner's subject.
* M2: the guard's `authenticate` skipped before the token leaves: both "domain off the list" checks and the person check fail, 37/40, exit 1.
* M3: the email+address limit ignored: "the 6th try … Cognito not asked" fails, 39/40, exit 1.
* M4: the old "Local stand-in sign-in…" lead put back (`contract.ts`, web rebuilt): `check_sa7_auth_stg1_browser.ts` C1 "no 'stand-in' words" and N fail, 9/11, exit 1.

## Checks
* `tsx --tsconfig api/tsconfig.json tests/check_sa7_auth_stg1_cognito.ts`: 40/40, exit 0.
* Suites of the touched files (`run-suites.sh --changed` chose 653, every browser suite, through `cognito-sign-in.ts`; per `/next` §4 only these ran here, and the PR's GitHub check runs the rest): `check_pf4s_system_signin` 104/104, `check_pf4bs_sign_in` 104/104, `check_pf117_invites` 38/38, `check_pf116_staff_timeout` 34/34, `check_sa7_auth_stg1_cognito` 40/40, `check_sa7_auth_stg1_browser` 11/11, each exit 0.
* `node product/tools/graph.mjs --check` exit 0; `count-any.mjs --against origin/main` 413 = 413, exit 0; web typecheck: no new errors.
* Module card: `api/src/platform/MODULE.rows/SA7-AUTH-STG1.md` (the routes and the two tests). `module-cards.py tree` reports 38 failures that are all on `main` already (none is this row's).
* `node product/tools/typecheck.mjs --project api=…`: no new type errors (15 known, 0 fixed), exit 0.

Duplicate check: searched BACKLOG*.md (SA7-AUTH line 1704 keeps passkeys, recovery codes, the leaked-password list and forgot-password, none of which is here; PF-4s-STG keeps the in-task first Platform Owner), `main`'s code (`api/src/platform/system-identity/`: only `session/local`; no Cognito door), `qa/BUGS.md`; none.
Docs read: none (no new library API: the same @aws-sdk/client-cognito-identity-provider 3.1161.0 calls as cognito-sign-in.ts, through that file).

## Questions for the tech lead (recommendation first)
1. **Linking a staff row to its Cognito user.** The guard finds our staff by `identity_subject` (the Cognito `sub`). Nothing in `main` sets it for our staff on Cognito. Recommendation: PF-4s-STG's in-task first Platform Owner sets it. This door does not link by email at sign-in (a permissions choice I did not make alone). Until it is set, a correct sign-in is refused 401 `UNKNOWN_STAFF`.
2. **Not in this slice:** the console's "Confirm it's you" (step-up) still uses the stand-in route, so it cannot work on Cognito, and there is no refresh of the Cognito token (the session ends after Cognito's one hour). Recommendation: one follow-up row each, if the film needs a step-up change on staging.

On the demo: nothing changes on :4400 (local keeps the stand-in); after step 2 the console card asks `session/door`.
Cost: US$0 (recorded shapes, no AWS call; live AI off).
Size: M.
