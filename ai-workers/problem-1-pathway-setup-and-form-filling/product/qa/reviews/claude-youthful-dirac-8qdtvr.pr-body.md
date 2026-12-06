Title: runtime: R1.5 PF-4br part 2 — staff stay signed in across tabs (token in memory, refresh cookie) and Cognito keeps the refresh token 10 years

Shared contract: none. No migration. Changes the staff web session (`web/src/modules/platform/session.ts`) and the CDK staff app client.

## Explainer
What changed: a firm staff member who signed in on the sign-in page (password and code) now stays signed in across hours and tabs. The web keeps the access token in the page's memory only (no longer in sessionStorage), refreshes it a minute before it ends through part 1's HttpOnly cookie, and a new tab or a reload opens already signed in, with no password. When the server answers 401 `SIGN_IN_AGAIN` (unused for 28 days, or the session ended elsewhere) the sign-in card says "Please sign in again". On AWS, the firm staff pool's app client keeps refresh tokens for the longest Cognito allows (10 years), so Cognito never signs anyone out before our 28-day idle rule does.
Why: R1.5 PF-4br part 2 (AG-1-56 as AG1-D20 (2) rules it: "no short idle timeout and no maximum session length; after 28 days unused, sign in again"; AG1-D20 (6): tokens not readable by page script). Part 1 (#4961) built the cookie and the refresh door; nothing used them yet.
What could break: a tab left open and untouched no longer refreshes by itself (an unattended tab is not "use"): its token runs out quietly and the person's next key or click refreshes it. The local stand-in's door (Sample, no cookie) still ends after its hour, as before.

## What and why
PF-4br part 2 only, the files the row names plus the two web files that start and end a session (`frame.tsx`: the sign-in card's words and sign-out; `password-sign-in.tsx`: marks the session as refreshable).

## Plan
1. `session.ts`: the session in memory only; a refresh `REFRESH_LEAD_MS` (60 s) before expiry when the person used the page since the token was issued, else on their next key, click, touch or return to the tab; a new tab's first load asks `POST /api/platform/session/refresh` (with `X-Requested-With`) when this browser signed in here (a localStorage mark "1", never a token); 401 `SIGN_IN_AGAIN` ends the session with that reason; `staffApi` refreshes a run-out remembered token before sending and retries once on 401 `TOKEN_EXPIRED`; `signOutStaff()` signs out with the bearer, or with the cookie alone (`/session/end`) when the token has run out. Pages get a stable session handle from `useStaffToken`, so an hourly refresh reloads nothing.
2. `frame.tsx`: "Checking who is signed in…" while a new tab restores; the sign-in card's "Please sign in again" notice; Sign out through `signOutStaff()`.
3. CDK: `STAFF_REFRESH_DAYS = 3650` on the firm staff pool's client only; `passkeyFindings` pins it (value and unit).
4. New `tests/check_pf4br_web_refresh.ts` on an isolated copy.

## Done when; stop after 3 tries on any one failing step
Done when: `tests/check_pf4br_web_refresh.ts` passes with a pass and a fail per rule; `deploy/cdk/test/service.test.ts` pins the staff client's `RefreshTokenValidity` (pass) and a shorter one gives a finding (fail); `check_pf4br_refresh.ts` 76/76 and `j_5` 28/28 still green, twice, on a fresh isolated copy.

## Checks
(filled in at the end)

## Questions
Question for the tech lead: the brief says "pins CDK RefreshTokenValidity to 28 days (AG1-D20 (2))"; the backlog row says "the longest Cognito allows ... so Cognito's own expiry never acts as a maximum session length". I built the row's (3,650 days). Evidence: part 1 refreshes with `AdminInitiateAuth REFRESH_TOKEN_AUTH`, which does not rotate the refresh token (the SDK 3.1161.0 model: rotation and its grace period belong to `GetTokensFromRefreshToken`), so the token issued at sign-in is the session's whole life: at 28 days a person who used the app every day would be signed out on day 28, against AG-1-56 "no maximum session length" and part 1's own "a refresh every day for 60 days keeps working". Recommendation: keep 3,650 days; the 28-day idle rule stays ours (`STAFF_REMEMBERED_IDLE_DAYS`). If you want 28, say so and it is the one constant `STAFF_REFRESH_DAYS`.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (only the PF-4br row), open PRs (none names PF-4br or a staff refresh; Lead 43 at 00:2x IST, again here), main's code at b386eedbb (`refresh` in web: none; `RefreshTokenValidity` in deploy: none) and qa/BUGS.md; none.
Docs read: aws-cdk-lib@2.278.0 UserPoolClientOptions.refreshTokenValidity and refreshTokenRotationGracePeriod (node_modules/aws-cdk-lib/aws-cognito/lib/user-pool-client.d.ts; docs.aws.amazon.com is not reachable from this cloud session)
Docs read: @aws-sdk/client-cognito-identity-provider@3.1161.0 RefreshTokenValidity, RefreshTokenRotationType, GetTokensFromRefreshTokenRequest (dist-types/models/models_0.d.ts)
Cost: US$0 (no model call; live AI off). Context share: about 40% of this session.
On the demo: at :4400 sign in on the sign-in card with a password and code, then open a second tab on /home: it opens signed in.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovi6KX7CSB3QceLX2g
