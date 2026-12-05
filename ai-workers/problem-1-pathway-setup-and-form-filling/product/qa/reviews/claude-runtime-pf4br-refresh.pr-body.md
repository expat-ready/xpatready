Title: runtime: R1.5 PF-4br part 1 — staff stay signed in for 28 days unused (HttpOnly refresh cookie)

Changes a shared contract: `SignInPort`'s `CodeAnswer` gains an optional `refreshToken` (sign-in.ts); no migration, no new package, no new table.

**Stacked on #4895** (PF-4bs part 4, the set-password callback; P-905, P-907). Depends-On: #4895
This branch starts from #4895's head 9b6d7348e5 because part 1 must edit two files that #4895 also changes (`session/routes.ts`, `session/sign-in.ts`), in other places. The founder chose to stack rather than wait (this session, 4 Dec). Review only this PR's own commits (`git diff 9b6d7348e5..HEAD`). It merges only after #4895, and is not labelled before then. Its later merge with main is a plain merge (no rebase, no force push).

Item: **R1.5** (Staff sign-in with two-step, passkeys, lock-out on leaving), row **PF-4br part 1** (plan-even-108 lane 14).
Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md ("refresh", "remembered_idle_days"), open PRs (#4895 changes neither a refresh token nor a cookie), main's code (no refresh token is read or written; the staff token lasts one hour), qa/BUGS.md; none (also run by Lead 17).

## What and why
AG-1-56, as AG1-D20 (2) rules it: "no short idle timeout and no maximum session length; after 28 days unused, sign in again". Today a staff session ends after one hour. After this PR:
* When the code step succeeds, the answer also sets one cookie, `xr_staff_refresh`, with `HttpOnly; Secure; SameSite=Strict; Path=/api/platform/session; Max-Age=28 days`. Its value is sealed by the secret box for purpose `staff-refresh` and holds: the provider, the staff member, the session's sign-in time (its id, which revocations are compared with), Cognito's refresh token (none on the stand-in) and `last_used`. The answer body is unchanged (`{token, tokenType, expiresIn}`). The refresh token travels beside the answer object (`KEPT`, a WeakMap), so it can never be serialized into the body.
* `POST /api/platform/session/refresh` takes no bearer token. It needs the cookie plus an `X-Requested-With` header, which a cross-site form cannot send; a request without the header gets 401 with nothing issued, and the cookie is kept, so a cross-site request cannot sign anyone out. It answers `{token, tokenType, expiresIn}` and re-seals the cookie with `last_used` set to now. It refuses with **401 `SIGN_IN_AGAIN` "Please sign in again."** and clears the cookie (`Max-Age=0`) when:
  * `last_used` is more than 28 days old (Sample `STAFF_REMEMBERED_IDLE_DAYS = 28`, the team's seeded value; the 1–365 setting is a later row);
  * the session was ended since: a sign-in elsewhere (AG-1-55), a second-step reset or a password change (AG-1-67), deactivation or sign-out everywhere (AG-1-41), or sign-out;
  * the person is not active, or the firm is locked or closed;
  * Cognito refuses the refresh token.
* On Cognito the refresh is `AdminInitiateAuth` with `REFRESH_TOKEN_AUTH` and `{REFRESH_TOKEN}`. With rotation on, the new refresh token replaces the old one in the cookie. The refreshed token must name the same person and keep the same `auth_time`. Because of that, **a refresh never moves `last_sign_in_at`**, never counts as a sign-in for the one-session rule, and writes no sign-in line. The guard's own `authenticate` also runs on every new token.
* Sign-out clears the cookie and, on Cognito, calls `AdminUserGlobalSignOut` once (IdentityAdminPort `signOutEverywhere`). If Cognito fails there, the sign-out is still done: our revocation row already refuses the refresh.
* **`POST /api/platform/session/end`** (from the breaker's M1) signs out with the cookie alone, for a page whose access token has run out. The bearer sign-out's guard refuses that page, and page script cannot remove an HttpOnly cookie. It needs `X-Requested-With`. It ends the session from the sealed cookie and our own tables, **never asking Cognito first** (review r2 I4), so it works while Cognito is down. A live session ends exactly as at the bearer sign-out (revocation row, `platform.staff.signed_out` line, run as the person's firm); then Cognito's global sign-out is tried. The cookie is cleared in every outcome, an error included (`finally`), except two cookies by the name, which are refused with nothing ended and nothing cleared. Part 2's web calls it when signing out.
* Two cookies by the name (one planted from a sibling host) → 401 `REFRESH_COOKIE_DUPLICATE`; neither is trusted and neither is cleared (breaker m2).
* Cognito's signing keys out of reach while the refreshed token is checked → 503 `SIGN_IN_PROVIDER_BUSY` with the cookie kept, never a sign-out (breaker m1). `cognito.ts` now gives aws-jwt-verify's `FetchError` and `JwksNotAvailableInCacheError` their own code, `KEYS_UNAVAILABLE` (still 401 at the guard).

## Plan
1. `cognito-sign-in.ts`: keep `RefreshToken`; add `refresh()`. 2. `sign-in.ts`: `CodeAnswer.refreshToken`, `KEPT` beside the success answers. 3. New `session/refresh.ts` (`StaffRefresh`: issue, refresh, signedOut). 4. `routes.ts`: the code step sets the cookie, a new refresh route, sign-out clears the cookie. 5. `features/platform-staff-read.ts` registers `StaffRefresh`. 6. Recorded fake: REFRESH_TOKEN_AUTH (keeps auth_time), AdminUserGlobalSignOut, rotation. 7. `tests/check_pf4br_refresh.ts` on both adapters, fake clock.

## Done when (`tests/check_pf4br_refresh.ts`, both adapters, Cognito on recorded answers; part 1's lines)
- [x] A refresh 27 days 23 hours after the last use gives a new token and moves `last_used` (pass); a refresh at 28 days and 1 second is 401 `SIGN_IN_AGAIN` and clears the cookie (fail).
- [x] A refresh every day for 60 days keeps working, so there is no maximum length (pass); 29 days unused is refused (fail).
- [x] After each of these, the old cookie's refresh is 401 (each with a 200 just before it): a second sign-in elsewhere, a second-step reset, a password change, deactivation, sign-out everywhere. The password change is tested through its revocation row, because no password-change door exists yet (Questions 2). Also refused: a locked firm, and a refresh token Cognito refuses.
- [x] Each of these is 401 with nothing issued: no `X-Requested-With`, a cookie sealed for another purpose, a tampered cookie, no cookie. The cookie's value does not open as a sign-in attempt either.
- [x] The cookie is `HttpOnly`, `Secure`, `SameSite=Strict` and scoped to `/api/platform/session`. The refresh token appears in no answer body, nothing the process printed, and no stored row (every row of every table, checked).
- [x] A refresh does not move `last_sign_in_at` and writes no sign-in line.
- [x] Sign-out clears the cookie, and a later refresh with the old value is 401. On Cognito, sign-out calls `AdminUserGlobalSignOut` exactly once, and the person has no refresh token left at Cognito.
- [x] Sign-out still works once the access token has run out (breaker M1): `/session/end` with the cookie alone → 200, the cookie cleared, one signed_out line, and a later refresh is 401. On Cognito it calls the global sign-out once. Without the header → 401 and the session goes on. With a cookie that opens as nothing → 200 and the cookie cleared.
- [x] `/session/end` while Cognito cannot answer at all (refresh throttled, keys out of reach, admin calls failing) → 200, the cookie cleared and one signed_out line. With Cognito back, the old cookie's refresh is 401, and the access token from before is refused (review r2 I4).
- [x] Two cookies by the name → 401 and no Set-Cookie (at `/session/refresh` and at `/session/end`); the one alone → 200 (breaker m2). Cognito's keys out of reach → 503 with the cookie kept; the keys back → 200 (breaker m1).
- [ ] ci green (after #4895 merges).

Stop after 3 tries on one failing test, then ask the tech lead (LR-121). Tries used: 2 on the test's own set-up (an Owner token that expired on the fake clock; the reset's admin calls on Cognito), 0 on product code.

Mutation (run here): with the idle check removed (`now - k.l > IDLE_MS`), 6 lines go red: DW2's two fail lines and DW3's fail line, on each adapter (48 passed, 6 failed). With the keys-unavailable branch removed (breaker m1), its line goes red (71/72). With `/session/end`'s table sign-out removed, 4 lines go red (72/76). With the subject and `auth_time` comparison removed, both Cognito lines go red (74/76), including the one using another real staff member's sub (review r2 nit 6). With the table pre-check of revocations removed, all 54 stay green, because the guard's `authenticate` on the new token refuses the same sessions. The pre-check is defence in depth: it refuses before Cognito is asked.

## Checks
- **Merge head aa452e746d3c2e9852856bfcc62d7722975d8938** (5 Dec, after #4895 merged): origin/main merged, no conflicts; the PR's diff against main is now only its own 10 code files plus records. No migration. `run-suites.sh --only` on isolated runtime_* copies: check_pf4br_refresh 76/76, check_pf4bs_sign_in 96/96, check_pf4bs_callback 34/34, check_pf4bc_cognito_admin 58/58, check_pf4b_session_reads 57/57, check_pf12_walls 110/110, check_bypass_uses 52/52, check_pf19r_every_sender 21/21, check_pf4bs_signin_page_browser 32/32, each PASS. `typecheck.mjs` PASS (15 known, 0 new), `graph.mjs --check` exit 0, `count-any` 413 = base. Review round 5 (diff-only): Approve, 0 Important, 0 Nit (screens/PF-4br-1/review.md).
- **Merge head 32e06a5679fb9e22624029c2d9c70cd09f2bb6ec** (5 Dec): origin/main 5a8e2fd526 merged, then #4895's head a2cb920a4c, both with no conflicts. No migration in this PR. `run-suites.sh --only` on isolated runtime_* copies: check_pf4br_refresh 76/76, check_pf4bs_sign_in 96/96, check_pf4bs_callback 34/34, check_pf4bc_cognito_admin 58/58, check_pf4b_session_reads 57/57, check_pf12_walls 110/110, check_bypass_uses 52/52, check_pf19r_every_sender 21/21, check_pf4bs_signin_page_browser 32/32, each PASS. check_pf4_identity stops before its first case on this cloud copy's database name (`xr_studio_pf4` does not exist; the lane copies are runtime_*), a harness matter in a file this PR does not touch; CI runs it with its own names. `typecheck.mjs` PASS (15 known, 0 new), `graph.mjs --check` exit 0, `count-any` 413 = base.
- `tsx --tsconfig api/tsconfig.json tests/check_pf4br_refresh.ts`: **76 passed, 0 failed** (54 at round 1, 72 at round 2).
- `run-suites.sh --changed origin/main..HEAD` chose 748 suites (every browser suite, through the shared `port.ts` and `eslint-suppressions.json`). It was stopped at this session's 30-minute background limit while still planning, so CI's run is the full record. Run directly on 7da0b446be instead, each with exit 0: check_pf4br_refresh 76/76, check_pf4bs_sign_in 96/96, check_pf4bs_callback 34/34, check_pf4bc_cognito_admin 58/58, check_pf4b_session_reads 55/55, check_pf4_identity 120/120 (part B on its isolated copy, `isolated.sh pf4 4541`), check_pf12_walls 110/110, check_bypass_uses 52/52.
- `typecheck.mjs` on 7da0b446be: PASS, no new type errors (api has 15 known errors and none fixed; web has 0).
- eslint on the eight files: clean.

## Review (P-303)
| Round | Head | Reviewer | Breaker |
|---|---|---|---|
| 1 | 4c8cf3ce04 | **Changes**: 1 Important (the refreshed token's auth_time and subject check untested), 2 Nits; all fixed in d7352c0d6b: the fake answers a later auth_time or another sub, and two Cognito fail lines check it (with the check deleted, the auth_time line goes red, 57/58); one trailing comment in sign-in.ts; a missing header answers `REFRESH_HEADER_MISSING` | (running) |
| 1 (breaker) | 4c8cf3ce04 | **Changes**: M1 (sign-out needs a live access token, so the cookie outlives a run-out token), m1 (a key-fetch failure cleared the cookie), m2 (duplicate cookie names: the first won), m3 (rotation with two tabs; Unconfirmed whether REFRESH_TOKEN_AUTH works with rotation on); M1, m1 and m2 fixed with tests, m3: rotation stays off (Questions 4) | |
| 2 | dd57f4b2d1 | **Block**: I4 (`/session/end` answered signedOut while the session stayed live whenever Cognito could not answer), 3 Nits (cookie not cleared on an error; the other-sub test used nobody's sub; the junk test did not count lines). All fixed in the next commit: end works from the cookie and our tables only, with tests and mutants above. A third round needs the Lead's `Lead allows round 3:` line or a fresh reviewer (REVIEW.md §6) | |
| 3 (diff-only, `Lead allows round 3`) | 7da0b446be | **Approve**: Important 4 and nits 5-7 fixed; mutants confirm the other-sub test and end's fix (75/76, 72/76). New Nit 8: a role change between the read and the sign-out answers 409 ROLES_CHANGED with the cookie cleared and the session live; not a false success, a window of milliseconds; left for part 2 (Question 5) | |

Docs read: @aws-sdk/client-cognito-identity-provider@3.1161.0 AdminInitiateAuth REFRESH_TOKEN_AUTH, AdminUserGlobalSignOutRequest, RefreshTokenRotationType (the installed package's `dist-types/models/models_0.d.ts`, read 4 Dec 2026). @nestjs/common@11 `@Res({ passthrough: true })`: no new API beyond Nest's documented passthrough response (the installed package's `decorators/http/route-params.decorator.d.ts`).

Card: `api/src/platform/MODULE.rows/PF-4br.md` (entry points and test).

On the demo (:4400, after merge): nothing changes on screen yet, because part 2 (the web keeps the token in memory and refreshes it) is a later PR. The API is on the demo: after signing in on the sign-in page, the response sets `xr_staff_refresh`, and `POST /api/platform/session/refresh` with the header gives a new token.

Cost: US$0 (no AWS, no model call). Context share: about 45%.

## What is left for R1.5's sign-in walk
Only the founder's walk on the real pool (7 Dec 12:00–14:00 IST, the founder's phone). It checks the one thing recorded answers cannot prove: that a refreshed Cognito access token keeps `auth_time`. If it does not, this code refuses the refresh ("Please sign in again"), which is safe but would ask for the password after an hour. Part 2 (the web, and CDK `RefreshTokenValidity`) is the next PR and needs nothing from AWS.

## Questions
1. Part 2 must keep the refresh cookie's path in mind: the web calls `/api/platform/session/refresh` with `credentials: "same-origin"` and `X-Requested-With`. Recommendation: no change here.
2. No password-change door exists for staff yet, so AG-1-67's "password change ends the other sessions" is tested through the revocation row that the door will write. Recommendation: the row that builds the door writes one `platform_session_revocation` (reason `password-changed`); this PR's check then covers it unchanged.
4. Refresh token rotation (breaker m3, review question 1): keep it **off** in part 2's CDK. It is Unconfirmed whether a pool with rotation on still answers `REFRESH_TOKEN_AUTH` (AWS describes rotation with `GetTokensFromRefreshToken`). With rotation on, two tabs refreshing at once could sign the person out. The adapter only takes a new RefreshToken if an answer carries one. Recommendation: rotation off, and part 2's browser check opens two tabs at once.
5. Round 3 Nit 8 and its questions: `/session/end` answers 409 ROLES_CHANGED (cookie cleared, session live) if the person's roles change mid-call, and 401 REFRESH_COOKIE_DUPLICATE when two cookies are planted. Recommendation: part 2's page says sign-out did not finish in both cases, and the self sign-out retries once or skips the role comparison.
3. Is a per-address limit on `/session/refresh` wanted? Each try needs a sealed cookie, so guessing is not possible. Recommendation: none now.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiS2XqtsePK7cPAw3ZS

Hand-over: branch claude/runtime-pf4br-refresh, PR expat-ready/xpatready#4961, PF-4br part 1 (R1.5 staff sign-in: 28-day refresh cookie). 5 Dec: #4895 merged; main merged in (aa452e74, no conflicts); the touched suites PASS; review round 5 (diff-only) Approve on aa452e74, 0 Important. The head is the records-only commit that adds this line (review section, this body, the Approve entry in qa/reviews/claude-runtime-pf4br-refresh.pr-comments.md). Next step: the Lead posts the Approve line and the Lead's read on that head, then the founder marks it Ready (or P-917 opens it). After merge: part 2 (web page, CDK RefreshTokenValidity, Nit 8) and the founder's Cognito staging walk (Question 1: a refreshed token keeps auth_time).
