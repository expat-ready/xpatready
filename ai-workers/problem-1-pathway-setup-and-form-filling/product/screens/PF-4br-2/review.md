# Review round 1: R1.5 PF-4br part 2 (staff stay signed in: web refresh and CDK refresh token life)

Branch `claude/youthful-dirac-8qdtvr`, reviewed commit `c4a1ec3ac6be09b4098367664efe0d24a8c0c376` (diff `origin/main...c4a1ec3ac6`).
The branch head is now 45f3cc1. The two commits after c4a1ec3 change only the PR body file, so the code below is the reviewed code.
This is a **risky PR** (sign-in and sessions, REVIEW.md §5). Every Important finding has to be fixed, or resolved with a one-line reason, before Approve.

**Summary: 2 Important, 1 Nit, 1 Pre-existing.**

## What was run (isolated copy `runtime_pf4br2r` on :4591, never :4400; stopped after)
* `tsx studio/tests/check_pf4br_web_refresh.ts 4591 xr_studio_runtime_pf4br2r`: **21/21 passed, twice**, with no page errors.
* `deploy/cdk && npm test`: **242/242 passed**. Both new PF-4br tests pass. The fail test catches 28 days, a missing value, 3,649 days and the "days" unit.
* Probe in the scratchpad (outside the repo, Playwright, same copy): two people sign in in one browser, then a refresh. Also axe and sideways-scroll checks on the sign-in card at 1024 and 400 px. Results are below.

## Findings

**1. Important: after a refresh, a tab can silently become another person** (bug class: identity mix-up / wrong-person session).
* Where: `web/src/modules/platform/session.ts:105-106`.
* The bug: `refreshStaffToken` takes whatever token the browser's one `xr_staff_refresh` cookie returns. It keeps the old `handle`, and it drops cached staff rows only when there was no session before.
* Steps: person X is signed in in tab A. Another tab signs in as person Y on the sign-in page, which replaces the cookie. Tab A's next refresh (the timer, or X's next key or click) brings back **Y's** token.
* Probe output: bearer subject `9ad3659c…` becomes `841420f1…`. Tab A's `/api/platform/me` returns X's email, then Y's email four times. The page did not change.
* Effects:
  * X's cached rows stay on screen under Y's identity (the class of break S2: a new person must never see the last person's rows).
  * X's next actions are sent, and audited, as Y.
  * `staffScope()` switches the drafts to Y.
* On main this could not happen: each tab kept its own token.
* Fix:
  * In `refreshStaffToken`, compare the new token's issuer and subject (the `staffScope` way) with `before`'s.
  * When they differ, treat it as a new person: a new handle, drop the `STAFF_KEYS` queries, run `signOutHere()`. Or end the session with a reason.
  * Add a pass/fail case to `check_pf4br_web_refresh.ts`: two people in one browser context.

**2. Important: the first click after an idle hour can sign the person out, and this is not recorded** (bug class: async race / claim the tests do not prove).
* Where: `session.ts:130` (`staffToken()` returns null while a remembered token is dormant, meaning it has run out with no use since it was issued), together with the page-level direct `fetch` helpers.
* What happens, by the code path:
  1. The person comes back to a tab that stayed visible (no `visibilitychange`), for example after more than an hour reading.
  2. `pointerdown` starts `refreshStaffToken()`.
  3. The click handler runs at once, before the refresh answers.
  4. `staffToken()` is null, so the page's `fetch` goes without a bearer and gets a 401.
  5. `staffToken() === token` (null === null), so the page calls `setStaffToken(null)` or `endSession(...)`. The examples are listed below.
  6. The person is signed out and the "signed in here" mark is cleared, though the refresh cookie is still valid. The late refresh answer is then thrown away (`memory !== before`).
* Examples:
  * `client-money/exports/page.tsx:29`
  * `client-money/monthly-check/page.tsx:29`
  * `client-money/statements/send-statement.tsx:24`
  * `client-money/invoices/detail.tsx:30`
  * `front-office/compliance/identity/identity-panel.tsx:38,52`
  * `front-office/person-export/api.ts:65`
  * `front-office/booking/calendar/new-booking.tsx:26`
  * `platform/branding/branding-page.tsx:28` (save: `:163` skips every field)
* On Cognito the bearer guard's 401 comes back well before `AdminInitiateAuth`, so this race is expected to happen, not rare.
* It goes against the PR's own claim ("stays signed in across hours") and AG-1-56 ("no short idle timeout"). It is the brief's "known limit (3)", but the PR body does not name it under Questions (REVIEW.md §1, P-582).
* I did not reproduce it in a browser: every affected button needs seeded money or identity rows. The steps above come from reading the code.
* Fix, one of:
  * (a) Export `async freshStaffToken()`: it awaits an in-flight refresh, or refreshes when the token is dormant and the page was used. Use it at the direct-fetch sites (about 15 files).
  * (b) Centrally: a 401 for a request sent with **no** token must not end a remembered dormant session.
* Either way, add a test: dormant token, then a click on a direct-fetch button; the person stays signed in. Or the Lead accepts it as a named X-row with a one-line reason.

**3. Nit: the Done-when file name** (bug class: spec drift).
* The row's Done-when names `tests/check_pf4br_refresh_browser.ts`. The PR adds `tests/check_pf4br_web_refresh.ts`, and the PR body's Done-when uses the new name.
* Fix: rename the file, or say why in the PR body, so the trace finds it.

**4. Pre-existing (part 1, #4961): a dormant tab cannot show AG-1-55's "signed in on another device" message** (bug class: refusal reason lost).
* Where: `api/src/platform/identity/session/refresh.ts:143`.
* The refresh route answers every refusal, a session replaced on another device included, with `SIGN_IN_AGAIN`.
* So a dormant tab shows "Please sign in again", not AG-1-55 (one session at a time)'s "You signed in on another device" with "Sign in again here".
* On main an expired tab did not show that message either. Log it for a later row; do not fix it in this PR.

## The three deliberate choices
1. **3,650 days, not 28: agree.** Cognito allows a refresh token of 60 minutes to 10 years. The 10-year limit is cited from aws-cdk-lib 2.278.0, and CDK's own check rejects anything longer.
   * `AdminInitiateAuth REFRESH_TOKEN_AUTH` does not rotate the refresh token. At 28 days, a person who used the app every day would be signed out on day 28.
   * That would break AG-1-56 ("no maximum session length") and part 1's "60 days of daily refresh" test.
   * The row's text ("the longest Cognito allows") wins over the brief. The value is still marked Unconfirmed against a real pool, which is correct.
2. **The stand-in keeps its per-tab sessionStorage copy: accept.** Reason: the stand-in door (Sample) is refused unless `PLATFORM_IDENTITY=local`, so on Cognito no token is ever stored. The W1 control test proves the storage reader is not blind.
3. **A direct `fetch` while the token is dormant: not accepted as written.** See finding 2.

## Checked and holding
* **Memory only:** the token is in no storage key, only the mark "1". The cookie is `HttpOnly`, `Secure`, `SameSite=Strict`, `Path=/api/platform/session` (W1).
* **New tab:** opens signed in with one refresh and no password (W2). There is no refresh when the browser never signed in here.
* **Refresh timing:** the timer refreshes a minute early only after use. An unattended tab sends nothing. The next key refreshes it (W3, faked browser clock).
* **28-day limit:** at 27 days 23 hours the tab opens signed in. At 28 days and 1 second it is a 401 `SIGN_IN_AGAIN`, the cookie is cleared, and the page says "Please sign in again". axe is clean, and signing back in works keyboard only (W4).
* **Sign out:** clears the cookie and the mark. A replayed old cookie gets a 401 (W5).
* **`staffApi`:** refreshes before sending when the token is dormant and the page was used. It retries once on `TOKEN_EXPIRED`, and one refresh at a time is shared.
* **`useStaffToken`:** callers use the handle only for query keys and "signed in or not". Every direct `fetch` reads `staffToken()`, never the handle (checked all 21 bearer sites).
* **CDK:** the 3,650-day life is set only on the firm staff client. Own-staff and clients are unchanged. The edge hash test takes out only that exact pinned value.
* **Not applicable to this row:** screen-review items (6) and (7) (BIC scorecard, a case-side scope) and the graph (P-86). This is a runtime and deploy row with no screen concept.

## Journey test (reviewer role, 2026-12-06; the one score for this check)
Journeys:
* J1: a staff member signs in with password and code, then opens a second tab. Main path, held.
* J2: away for over an hour, comes back with a key. Held.
* J3: unused for 28 days, sees "Please sign in again" and signs back in keyboard only. Held.
* J4: signs out, then a new tab and a replayed cookie. Held.
* J5: a second person signs in in the same browser. **Failed:** finding 1.
* J6: comes back and clicks a download first. **Failed by code reading:** finding 2.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | ½ | J1–J4 pass. J5 hands tab A to the wrong person. |
| Next step obvious | 1 | "Please sign in again" sits above the form. |
| Plain words | 1 | "Your sign-in here has ended. Sign in with your password and code to carry on." |
| Feedback and state | 1 | A new tab shows "Checking who is signed in…" (`role=status`), not a flash of the sign-in card. |
| Correct data | 0 | J5: requests and audit go as person Y while tab A shows person X's rows. |
| Error recovery | ½ | J3 recovers. J6 signs out a person whose cookie is still valid. |
| Accessibility and screen sizes | 1 | axe clean at 1440 (W2, W4), 1024 and 400 (probe). No sideways scroll. Keyboard-only sign-back-in. |
| Speed | 1 | The restore takes one request. A refresh reloads nothing (the handle is stable). |
| Visual quality | 1 | Uses the team's `Notice` with the warn tone. Screenshots: scratchpad `card-1024.png`, `card-400.png`. |
| Trust and sources | 1 | 3,650 days is cited and marked Unconfirmed. No AI. |

**Score: 8/10, with a 0 on "Correct data", so it does not pass.** Most valuable fix: finding 1, then finding 2.

What I could not test:
* A real screen reader.
* A real Cognito pool (staging is the founder's).
* Finding 2 in a browser (it needs seeded money or identity rows).
* An intended user's own unaided walk (D17 and D20 stay with the founder).

**Verdict: Changes** (REVIEW.md §4: open Important findings with clear fixes; the approach is sound). Fix findings 1 and 2, or resolve each with a one-line reason the Lead accepts (risky PR, REVIEW.md §5).

Reviewer: Changes c4a1ec3ac6be09b4098367664efe0d24a8c0c376
Verdict: Changes c4a1ec3ac6be09b4098367664efe0d24a8c0c376

---

# Review round 2: diff only, `c4a1ec3ac6..c7ed02a5bc`

Read only `git diff c4a1ec3ac6be09b4098367664efe0d24a8c0c376 c7ed02a5bce120050a0daf34042788b5e699f952`: `web/src/modules/platform/session.ts` and `tests/check_pf4br_web_refresh.ts` (the rest is the PR body and reports). To see who the changed `setStaffToken(null)` now affects, I listed its callers; nothing outside the diff is raised. Still a **risky PR** (sign-in and sessions, REVIEW.md §5).

**Summary: 1 Important, 1 Nit, 0 Pre-existing.**

## What was run (isolated copy `runtime_pf4br2r` on :4591, never :4400; stopped after, database removed)
* `tsx studio/tests/check_pf4br_web_refresh.ts 4591 xr_studio_runtime_pf4br2r`: **28/28 passed**, no page errors. The new tests W6, W7 and W8 pass.
* Probe in the scratchpad (outside the repo; a copy of the check's helpers with a new body): sign in on `/account`, open `/front-office/leads`, let the token run out unused (fast-forward 61 min), then click the Sales header's **Sign out**. Control: the same steps with no fast-forward.

## Round 1 findings
* **1 (I1, wrong person after a refresh): fixed.** `session.ts:124` compares `personOf` (issuer and subject) of the new token with the old one. When they differ, it drops this tab as `SIGN_IN_AGAIN` and keeps the browser's mark for the other person. W6: tab A's calls after the refresh all carry X's subject, tab A shows "Please sign in again", and tab B stays signed in as Y. `staffScope` now uses the same `personOf`, so the two cannot drift apart.
* **2 (I2, the first click after an idle hour signs the person out): fixed centrally,** as option (b). `session.ts:79` and `:99`: while the session is dormant, `setStaffToken(null)` and `endSession(reason)` refresh instead of ending. `endSession(null)` still ends. W7 holds the refresh back so the no-token Export CSV goes first. It is 401, the person stays signed in, and the next export answers 200. **But the central change opens a new bug:** finding 5.
* **3 (Nit, test file name): resolved** in the PR body. Accepted.
* **4 (Pre-existing, AG-1-55 message lost on refresh):** not in this diff; it stays logged for a later row.
* **Breaker M2: fixed.** `:133-134` returns `live(memory)`, so a 503 or network failure leaves a run-out session dormant. `:221` then throws 503 `SIGN_IN_PROVIDER_BUSY` and sends nothing. W8 shows no bare staff call, no sign-in card and the mark kept, and the next key gets 200.
* **Breaker m1, m2, m3 left unchanged: agree.**
  * m1: the plain card after a 503 on restore is honest.
  * m2: local stand-in only.
  * m3: the server refuses the leftover cookie, so it gives no access.

## New findings (in this diff)

**5. Important: on a dormant tab, the Sales area's Sign out no longer signs the person out** (bug class: regression from a changed meaning / sign-out that does not end the session; root cause, not symptom).
* Where: `web/src/modules/platform/session.ts:79` (`if (!token && dormant()) { void refreshStaffToken(); return; }`) together with its one sign-out caller, `web/src/modules/front-office/sales/sales-frame.tsx:75` (`signOut = () => { signOutHere(); setStaffToken(null); … }`).
* The bug: before this diff, `setStaffToken(null)` always ended the session. Now, on a dormant session, it refreshes instead. The Sales header's Sign out relies on the old meaning.
* Steps: sign in, open Sales, leave the tab visible and unused for over an hour, then click **Sign out**.
  * The `pointerdown` starts a refresh, and the click's `setStaffToken(null)` joins it.
  * The refresh answers 200 for the same person, so the session continues.
* Probe output (dormant):
  * After the click: `POST /session/refresh` (200), then 8 staff calls with a bearer (`/platform/me`, `/front-office/leads` …).
  * The Sign out button is still shown.
  * localStorage still holds `xr-staff-signed-in: "1"`.
  * Meanwhile `signOutHere()` has already told the person's other windows to sign out and has dropped the drafts.
* Probe output (control, not dormant): the button is gone and the mark is cleared. So the fault is the new line 79.
* Why Important: a person who presses Sign out (a shared office computer) stays signed in, and nothing shows it failed. This is the trust and security class REVIEW.md §5 names for session PRs.
* Fix, either:
  * Make the Sales Sign out use the real one: `void signOutStaff()`, as `platform/frame.tsx:118` does after `signOutHere()`. This also ends the refresh cookie at the server.
  * Or at least `endSession(null)`, which still ends a dormant session (`:99`).
  * Add a fail test: dormant token, then Sales Sign out, then no staff call with a bearer and the mark cleared. Optionally, rename the dormant branch so `setStaffToken(null)` can never be a sign-out (e.g. only the 401-with-no-token sites call a new `unsentRefused()`).

**6. Nit: a leftover doc comment** (bug class: stale comment).
* Where: `session.ts:72`. The old `/** A new session (or none) … */` line now sits above `dormant`, and `:75` repeats it above `setStaffToken`.
* Fix: delete line 72.

## Journey test (reviewer role, round 2, 2026-12-06; the one score for this check)
| Journey | Round 1 | Round 2 |
|---|---|---|
| J1–J4 | held | held (W1–W5) |
| J5: second person in the same browser | failed | **held** (W6) |
| J6: comes back and clicks a download first | failed | **held** (W7) |
| J7 (new): comes back after an hour, Sales "Sign out" | – | **failed** (finding 5, probe) |
| J8 (new): the server is briefly down while the token runs out | – | held (W8): nothing goes without a token, and the next key recovers |

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | ½ | J7: Sign out from Sales after an idle hour leaves the person signed in. |
| Next step obvious | 1 | "Please sign in again" above the form (W4, W6). |
| Plain words | 1 | "Signing in could not be checked just now. Try again in a minute." |
| Feedback and state | 1 | No silent sign-out on a dormant click (W7). |
| Correct data | 1 | W6: no call carries the other person's token. |
| Error recovery | 1 | 503 then recovery (W8). The 28-day limit, then back in by keyboard (W4). |
| Accessibility and screen sizes | 1 | axe clean on W2 and W4 (1440); the round 1 checks at 1024 and 400 px are unchanged by this diff. |
| Speed | 1 | A refresh still reloads nothing for the same person. |
| Visual quality | 1 | Unchanged from round 1. |
| Trust and sources | ½ | A Sign out that does not sign out (J7). |

**Score: 9/10.** Most valuable fix: finding 5.

What I could not test:
* A real screen reader.
* A real Cognito pool.
* An intended user's own unaided walk (D17 and D20 stay with the founder).

**Verdict: Block** (round 2, REVIEW.md §4 and §6: one open Important on a risky PR; the tech lead decides). To fix: finding 5, with its fail test. Finding 6 is optional.

Reviewer: Block c7ed02a5bce120050a0daf34042788b5e699f952
Verdict: Block c7ed02a5bce120050a0daf34042788b5e699f952
