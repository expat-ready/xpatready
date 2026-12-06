# Fresh review: R1.5 PF-4br part 2 (staff stay signed in: token in memory, refresh cookie, new-tab restore; CDK refresh life)

PR expat-ready/xpatready#5530, branch `claude/youthful-dirac-8qdtvr`, head `2311276dd3ef45b7fe2c4fd6a9f6494d5294c135`.
Fresh reviewer (REVIEW.md §6: no earlier round on this PR), whole change `git diff origin/main...2311276dd3`. Risky PR
(sign-in, sessions, a cookie: REVIEW.md §5). My view was formed before reading `review.md` and `break-report.md`.

**0 Important, 1 Nit, 0 Pre-existing** (new; the earlier rounds' pre-existing item is referred to, not repeated).

## What I ran (my own isolated copy, never :4400)
* `zsh studio/tools/isolated.sh runtime_pf4br2f 4593 start --ttl 60 PLATFORM_IDENTITY=local PLATFORM_SECRET_BOX_KEYS=… && tsx studio/tests/check_pf4br_web_refresh.ts 4593 xr_studio_runtime_pf4br2f`: **32/32 passed**, exit 0 (W1 to W9, a pass and a fail each, no page error). Copy stopped after.
* `cd studio/deploy/cdk && npm test`: **242/242 pass**.
* Own walk on the same copy (scratchpad Playwright script, outside the repo): a browser with the "signed in here" mark and a cookie that opens as nothing, `/account` reloaded at 400 and 1024 px: "Please sign in again" shows in about 130 ms, no sideways scroll, axe WCAG 2.2 A/AA clean, the mark and cookie cleared; a second reload shows the plain card with no message. Screenshots: scratchpad `again-400.png`, `again-1024.png` (not committed).

## Done when, line by line (part 2)
| Line | Proof | Held |
|---|---|---|
| CDK: the staff client's `RefreshTokenValidity` equals the pinned value; a shorter one gives a finding | `service.test.ts:487-515` (pass on every real stack plus no-domain staging; fail for 28 days, Cognito's 30-day default, a day short, days as unit, none); check in `service-checks.ts:295-298` | Yes |
| A second tab opens signed in with no password | W2 pass (one refresh with X-Requested-With, no sign-in door); W2 fail (unmarked browser sends nothing) | Yes |
| The token is in no `sessionStorage` or `localStorage` key | W1 pass (only the mark "1"); W1 fail (HttpOnly cookie unreadable); W1 control (stand-in still read from storage); `check_pf4bs_signin_page_browser.ts:140-143` updated to match | Yes |
| After the idle limit the page shows "Please sign in again" | W4 pass at 27 d 23 h, fail at 28 d 1 s (cookie cleared, mark cleared) | Yes |
| Keyboard only, axe-core clean | W4 keyboard-only back in; axe at 1440 (check) and at 400 and 1024 (my walk) | Yes |

Mutations listed in the PR body each name the W line that fails; the tests are not decorative (each W has a control).

## Code read (correctness, concurrency, authorisation)
* `web/src/modules/platform/session.ts`: the remembered session lives in `memory` only (`:37`, `put` `:91-94` writes storage only for the stand-in). Refresh is single-flight (`inflight` `:118`), throttled after an outage (`failedAt`, `:117`, `:138`), and ignores a late answer when the session changed meanwhile (`:124`). A refresh that names another person ends this tab and keeps the other person's mark (`:130`). Only a used tab refreshes (`:73`, `:153`); a dormant token is never sent (`:224-233`), and a 401 that arrives while dormant refreshes instead of ending (`:81`, `:103`). `TOKEN_EXPIRED` is retried once with the refreshed token (`:251`). Listener order on return to the tab is safe: `session.ts` registers on `document` at import, before React Query's focus listener.
* `signOutStaff()` (`:200-212`): bearer sign-out; on any failure of it, or a run-out token, `/session/end` with the cookie alone; the mark always cleared. Both Sign out buttons use it (`frame.tsx:116-122`, `sales-frame.tsx:77`); `grep signOutHere()` finds no third.
* Server side is part 1's (on main): `/session/refresh` and `/session/end` need X-Requested-With; the cookie is `HttpOnly; Secure; SameSite=Strict; Path=/api/platform/session` (W1 fail prints it).
* CDK `service.ts:96-98`, `:232-233`: `Duration.days(3650)` on the firm staff pool's client only (`name === "staff"`); `own-staff` and `clients` keep the default (asserted `service.test.ts:494-495`). `edge.test.ts:210-214` removes only that exact pinned value and unit from the hash, so any other change still moves it. Updating a client's token validity is an in-place update, not a replacement.
* The 3,650-day choice follows the backlog row over the brief's "28 days"; the reason holds: `REFRESH_TOKEN_AUTH` through `AdminInitiateAuth` does not rotate (part 1, `cognito-sign-in.ts:27`), so a 28-day Cognito life would be a 28-day maximum session, against AG-1-56 (no auto-logout, firm staff). Marked Unconfirmed against a real pool, cited from aws-cdk-lib 2.278.0 and the SDK model with date. The PR asks the tech lead; correct handling.

## Findings
**1. Nit: the row's Done when names `tests/check_pf4br_refresh_browser.ts`; the PR built `tests/check_pf4br_web_refresh.ts`** (bug class: name drift from the spec). `tests/check_pf4br_web_refresh.ts:1`; `BACKLOG.md:987`. Round 1's nit already; still open, by choice. Fix: when the Lead closes R1.5's row (and `qa/CAPABILITIES.md` R1.5's Done when, which `item-proof.mjs plan` reads and which fails on a name that is not a file), name the built file. Not blocking: this PR has no `Completes:` line.

Pre-existing, referred to only: round 1's pre-existing item (part 1 answers `SIGN_IN_AGAIN` for every refusal, so a dormant tab shows "Please sign in again" rather than AG-1-55's "You signed in on another device"). Still open; part 1's server.

## Earlier rounds, checked after my own read
Round 1 I1 and I2, round 2 finding 5, breaker B1, B2, M1, M2, M3, m4, m5: each has a W test that passed on my copy (W6, W7, W9, W8). Breaker m1, m2, m3, m6: not changed, each with a one-line reason in the PR body; I accept them (m2 local stand-in only; m3 the server refuses the revoked session; m1 and m6 recover on the next load or click, nothing lost). No Important left open.

## Journey test (reviewer role; one score for this check)
Journeys (firm staff member, case officer): J1 sign in on the card, open a second tab: signed in, no password. J2 leave the tab unattended past the hour, come back, press a key: the page keeps its place. J3 away more than 28 days: "Please sign in again", sign in by keyboard. J4 Sign out (My account and Sales), a new tab: plain card. J5 a second person signs in in the same browser: the first tab says "Please sign in again", never becomes them. J6 sign-in provider down: nothing sent without a token, back once it answers.
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | W2, W3, W4 pass |
| Next step obvious | 1 | the notice sits above the email field (screenshot 400 px) |
| Plain words | 1 | "Your sign-in here has ended. Sign in with your password and code to carry on." |
| Feedback and state | 1 | "Checking who is signed in…" while a new tab restores (`frame.tsx:132`) |
| Correct data | 1 | cookie's last_used moved, cleared on refusal and sign-out (W4, W5, W9) |
| Error recovery | ½ | a 503 at a new tab's restore shows the plain card with no retry until reload (breaker m1); the first direct-fetch download after an idle hour says it failed (m6) |
| Accessibility and screen sizes | 1 | axe clean at 400, 1024, 1440; keyboard-only back in (W4) |
| Speed | 1 | card in about 130 ms on a restore refusal |
| Visual quality | 1 | team Notice, no overflow at 400 px |
| Trust and sources | 1 | the stand-in labelled Sample; Cognito's 10-year limit marked Unconfirmed and cited |
**Score: 9.5/10, pass** (no criterion at 0). Could not test: Cognito itself (no AWS session; part 1's recorded answers and the staging walk are the founder's), a real screen reader, an intended user's unaided walk (D17/D20 stay with the founder).

## Questions (left-out work, REVIEW.md §1)
* For the tech lead: the 3,650-day refresh life (the PR's own question). Recommend keeping it.
* For the tech lead: with a 10-year Cognito refresh token, revocations other than Sign out (one session, password change, second-step reset, deactivation) are enforced by our tables only; Cognito's token is not revoked there. It never leaves the sealed cookie, so this is defence in depth, part 1's area, a possible later row (call `AdminUserGlobalSignOut` on those revocations too).

Fresh reviewer: Approve 2311276dd3ef45b7fe2c4fd6a9f6494d5294c135

Verdict: Approve 2311276dd3ef45b7fe2c4fd6a9f6494d5294c135
