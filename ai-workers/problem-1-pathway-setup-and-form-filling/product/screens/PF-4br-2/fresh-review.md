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

## Fresh round 2 (diff 2311276..3020f9e)

0 Important, 1 Nit, 0 Pre-existing.

Read only `git diff 2311276..3020f9e` (commits a148d63, 3020f9e; aab13ce and e0c514a are the two round-1 reports). Ran `tests/check_pf4br_web_refresh.ts` on my own isolated copy `fresh_rev2` on :4603 (`PLATFORM_IDENTITY=local`, the Sample key ring), then stopped it (database and files removed): **40/40 passed**, exit 0. W10 marks were two different 13-character hashes (`7h0kpj1osfdxe`, `q3nzpu1w52bp6`). No paid calls, US$0.

### The fresh breaker's findings, checked
* **M1 (a dormant tab's Sign out ended the other person's session): fixed, root cause.** `signOutStaff` now decides whether to use the cookie from the mark, which it reads synchronously (`session.ts:217`, `cookieIsOf` `:57`). It no longer depends on the in-flight person-check refresh. If the cookie is another person's, no `/session/end` is sent and the mark stays. W10 fail checks this: 0 ends, C's cookie and mark stay, and C then refreshes 200 as C. A's in-flight refresh, which `pointerdown` starts, returns C's token after the drop. It hits `memory !== before` and is ignored, so A's tab never becomes C.
* **m1 (a live sign-out cleared the other person's cookie): fixed.** The bearer sign-out goes with `credentials: "omit"` when the cookie is not A's. The browser therefore ignores the server's clearing `Set-Cookie`, and the mark stays. W11 checks this.
* **m2 (a revoked tab cleared the other person's mark): fixed.** `put` now clears the mark only when `cookieIsOf(prev)` is true. That covers the `send` 401 path and each page's own `setStaffToken(null)`/`endSession`. W12 checks it: the mark stays C's, and a new tab opens as C with one refresh.
* **m3 (a tab on the card never noticed a sign-in elsewhere): fixed.** A `storage` listener on the mark key calls `restore()` when the tab holds no session (`:164`). W10 pass checks it.
* Also in the diff: earlier breaker m2 (restore over a stand-in) is now guarded by `read()` (`:155`).

### Regressions looked for
* **A second tab of the same person signs out:** the mark is the person's hash, not the session's. Tab 2's mark therefore equals its own scope, so it sends the cookie or calls `/session/end`. This is the same as before, and PF-31's broadcast still ends the other tabs. Two separate sign-ins by the same person: the dormant tab's `/session/end` ends that same person's newer session. That is the right person, and the audit actor is that same person.
* **Stand-in session:** `remembered` is false, so `cookieIsOf` is false. The stand-in sign-out never sends or clears a cookie and leaves the mark. That is correct: it has no cookie.
* **A mark left behind that restores the wrong person:** a refresh that names someone else keeps the mark (`drop(…, true)`). A refresh 401 clears it unconditionally (`:145`), which is correct because the server cleared the cookie with that answer. I found no path where the mark names X while the cookie is Y's and both are still valid, apart from the storage failure in the Nit below.
* **Hash leak:** `scopeOf` is the same one-way 64-bit hash of `iss|sub` that PF-31's `staffScope` already stores in localStorage. There is no token and no email. The W1 pass check covers this, and so does `check_pf4bs` 3a, now matched by regex.
* **Storage-event loop:** none. `setItem` with an unchanged value fires no `storage` event (WHATWG storage spec). `restore` is guarded by `read()`, and `refreshStaffToken` shares one in-flight promise. A tab that restores writes the same hash, so other tabs get no event.
* **Old "1" marks from before the deploy:** a new load sees a truthy mark, restores, and rewrites the mark as the hash. That is harmless.

### Findings
**1. Nit: a remembered session whose mark could not be written signs out without ending its server session** (bug class: a fail-open fallback on a storage error). `session.ts:54` swallows a refused or over-quota `setItem`, and `cookieIsOf` (`:57`) is then false for the tab's own cookie. The live path is fine: the bearer sign-out still revokes. The dormant path changed, though. `viaCookie` (`:217`) is now false, so nothing reaches the server, and the browser keeps a cookie that stays valid for up to 28 days idle. Before this diff, that path sent `/session/end`. If a stale mark for another person survives the same failure, a new tab could also restore as the person who signed out. This only happens with localStorage refused or full while the cookie works, which is rare. Fix: record a `markFailed` flag in `setMark`'s catch, and have `cookieIsOf` treat a remembered session as the cookie's owner while that flag is set (the earlier behaviour).

### Journey (reviewer role, the diff's journey)
J7 covers two people in one browser. A signs in, C signs in in another tab, A signs out (both when dormant and when live), A is revoked by the owner, and a third tab is on the card. C stays signed in throughout, the card tab becomes C with no password, and A's tab ends on the card. W10-W12 pass on my copy. Round 1's table is otherwise unchanged by this diff. One change: the earlier "Correct data" risk (another person signed out, with a false audit line) is gone. **Score: 9.5/10, pass** (Error recovery stays at ½ for round 1's accepted m1 and m6).

Fresh reviewer: Approve 3020f9e56e2e7f71c1d3b402c6926abce3437c55

Verdict: Approve 3020f9e56e2e7f71c1d3b402c6926abce3437c55

## Round 3 (diff 46731123..32cc406, Lead allows round 3)

0 Important, 1 Nit, 0 Pre-existing.

I read only `git diff 46731123..32cc406`. It changes two files: `prototype/studio/tests/check_pf4br_web_refresh.ts` (one line becomes four) and the PR body file `product/qa/reviews/claude-youthful-dirac-8qdtvr.pr-body.md` (three lines added). It contains no product code, and no web, API or deploy file is touched. I ran `tests/check_pf4br_web_refresh.ts` on my own isolated copy `rev3` on :4607 (`PLATFORM_IDENTITY=local`, the Sample key ring) and then stopped it (database and files removed). Result: **40/40 passed**, exit 0. W10 marks were two different hashes. No paid calls, US$0.

### The W7 wait, checked (fixes the symptom in the test; the root cause was in the test, not in the product)
* **It waits for what enables the button.** `activity-log-page.tsx:184` renders `aria-disabled={!canExport || exporting || undefined}` and never sets `disabled`. `canExport` (`:152`) is true only when `read`, no problem, no error and `q.data` loaded and not placeholder data. So `getAttribute("aria-disabled") !== "true"` (`check_pf4br_web_refresh.ts:275`) is exactly "the list has loaded". The old wait checked `hasAttribute("disabled")`, which is always false here, so it passed at once. Its `.catch(() => {})` would also have hidden any timeout. The builder's root-cause account is right.
* **It cannot pass vacuously.** The button renders `aria-disabled="true"` from its first render, because `q.data` is empty until the list answers. `waitFor` on `[data-audit-export]` (`:271`) runs first, and the predicate also requires `!!b`. So a missing element cannot pass.
* **It cannot hang silently.** The 30 s timeout now throws, because the swallow is gone. A list that never loads fails W7 loudly instead of moving on with the clock.
* **It waits on the right element.** `[data-audit-export]` matches only the header button. The dialog uses `data-audit-export-confirm`/`-cancel`, and the error uses `data-audit-export-error`. Attribute selectors with a different name do not match, and `querySelector` returns the first match, which is the header button.
* Playwright's actionability check treats `aria-disabled="true"` on a button as disabled. This confirms the stated mechanism for the queue timeout at the Export click.

### Findings
**1. Nit: the PR body names the failing runs two ways** (bug class: an inaccurate record). In `pr-body.md`, the Checks line (`:27`) says "queue draft #5552: failed twice". The mutation line (`:45`) and the test's comment (`check_pf4br_web_refresh.ts:274`) say one failure was the CI retry of #5550 and the other was the queue run of #5552. I could not check the run numbers from this session because GitHub GraphQL is blocked. Fix: make the Checks line match, for example "(CI retry of #5550 and queue run of #5552)". The other added lines are accurate: the mutation line and "Retry fix: check_pf4br_web_refresh.ts", and my run reproduces 40/40 with the fixed wait.

### Journey (reviewer role)
This is a test-only diff, and the user's journey is unchanged from round 2. W7 (a page's own fetch while the token has run out, and its 401 does not sign the person out) passes on my copy. **Score: 9.5/10, pass**, as in round 2.

Fresh reviewer: Approve 32cc40658b893bffc47cb3074b0d4b557f7108a3

Verdict: Approve 32cc40658b893bffc47cb3074b0d4b557f7108a3
