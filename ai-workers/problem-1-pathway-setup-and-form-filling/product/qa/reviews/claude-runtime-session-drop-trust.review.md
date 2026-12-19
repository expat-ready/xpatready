# SESSION-DROP-TRUST review record (rounds 1 and 2; round 1 also committed at ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/SESSION-DROP-TRUST/review.md in 3cf407ac59)

# SESSION-DROP-TRUST: review, round 1 (fresh reviewer)

Branch `claude/runtime-session-drop-trust`, head `5bff71ddaaab4b31a81b755f611ce87ecf346d65`. Diff (`git diff origin/main...`):
`prototype/studio/tests/check_session_drop_trust_browser.ts` (new, 146 lines) and the PR body
`product/qa/reviews/claude-runtime-session-drop-trust.pr-body.md`. No app code. This is not a risky PR under REVIEW.md §5:
it tests sign-in but changes no sign-in code.

**2 Important, 3 Nit, 0 Pre-existing**

## What I ran
* A fresh isolated copy on :4431 (`isolated.sh runtime_sdt 4431 start --ttl 60 … PLATFORM_IDENTITY=local …`), then the
  check: **16/16, exit 0, 9.7 s**. A second fresh restart and run gave 16/16 again, so it is not flaky.
* A rerun on the same copy without a restart throws in `signInOnCard` (line 81: the set-up key is gone because the local
  door remembers the person's code set-up) and exits 1. That is loud, and the usage line documents it.
* I read `api/src/platform/trust/{routes,service,walls}.ts`, `firm-scope.ts` (`probeWalls`, `WalledPool.connect`),
  `identity/service.ts` (`check`, `authenticateIn`, `recordSignIn`), `session/step-up.ts`, `session/refresh.ts`
  (sealing key) and `web/src/modules/platform/session.ts`.

## (1) Does the check prove "opens Trust, then three more pages, still signed in"?
Yes, on a fresh session.
* The session is real and remembered. The check signs in on the card with a password and a TOTP code it computes itself
  from the RFC. It then asserts that the `xr_staff_refresh` cookie is present (line 105). It never hands the page a
  stand-in token.
* The walk opens Trust, where the live box answers and Verify now answers 200. It then opens Settings, Home and My account
  from the menus, and reloads My account. Each page asserts that the user-menu control shows, that there is no sign-in card,
  and that "Please sign in again" is absent. On My account the Owner's own email must show. Across the whole walk, no
  `/api` call may answer 401.
* The fail half is a real check that the test is not blind. Its stood-in 401 on `/trust/live` drops the session in the
  browser (`session.ts:298` calls `endSession`, which clears the mark), and `outCard` then sees the sign-in card (a
  positive wait that fails loudly).
* One wait is swallowed (finding 1 below). `signedInAs` and `outCard` turn a timeout into `false`, but `false` then fails
  the `ok(...)` line, so those waits are not silent.

## Findings
1. **Important: a swallowed wait (house rule).** `tests/check_session_drop_trust_browser.ts:123`
   `await p.waitForLoadState("networkidle").catch(() => undefined);` breaks WAY-OF-WORKING.md:39 ("no `.catch(() =>
   undefined)` after a wait"). The line "no /api call of the whole walk answered 401" (lines 126-127) relies on this wait.
   If the network never settles, the check moves on and asserts before late calls answer, so a late 401 is missed without
   any message. *Fix:* drop the `.catch`; networkidle settles in about 1 s here, and the whole run takes 9.7 s.
   Alternatively, register a `waitForResponse` for `/api/platform/me` 200 before each `go()` and await it.
2. **Important: the cause write-up says more than the code supports (a claim not verified against the code, rule 103).**
   The row's deliverable is "the cause is shown", and these lines will be relied on by whoever does the staging walk:
   * pr-body:34 says "the planted 401 reproduces exactly what the audit saw", and test line 138 says "as the staging audit
     saw". The plant is a browser-side `page.route` stand-in on one route. The server refuses nothing. After the drop the
     page sends no token, so later pages do not "answer 401" as the audit describes. The plant shows how the page reacts to
     a 401. It does not reproduce the staging event. *Fix:* reword to that.
   * pr-body:18 says the walls probe "sets its firm only inside its own read-only transaction (… `set_config` local)". This
     is wrong. `probeWalls` only opens a scope (`firm-scope.ts:689`). `WalledPool.connect` sets the firm on the pooled
     connection at checkout with `set_config('app.firm_id', $1, false)`, which is session-level (`firm-scope.ts:603`). The
     next checkout with a different scope sets it again, tagged by `c[SET]`. The conclusion still holds (nothing touches the
     person's sign-in session); the stated mechanism does not. *Fix:* correct the sentence.
   * pr-body:19 says "The page ends a session only when a call answers 401". `session.ts:156` also ends it with no 401: when
     a refresh hands back another person's token (someone else signed in on the same browser), it calls
     `drop("SIGN_IN_AGAIN", true)`. That matters for a shared audit browser. *Fix:* add it to the list of ways a session
     ends.
3. **Nit: a negative assertion with a short wait.** Line 141, `!(await signedInAs(f, email, 3_000))`, passes on any page
   that is slow or blank, so this line proves little; line 138 carries the proof. *Fix:* `ok(…, await outCard(f))`.
4. **Nit: the reload is not shown to use the refresh cookie.** Line 119 is labelled "a new load: the refresh cookie", but
   nothing asserts that `POST /api/platform/session/refresh` answered 200 after the reload. *Fix:* add
   `seen.some(s => s.path === "/api/platform/session/refresh" && s.status === 200)`.
5. **Nit: the revocation line claims more than its query checks.** Line 129 says "no revocation was written". Its query
   excludes `reason <> 'another-device'`, which every sign-in writes (`identity/service.ts:226`), and that is exactly the
   leading suspect. The 401 line would still catch that case, so nothing is missed. Only the label is too broad. *Fix:*
   reword it to "no revocation other than the sign-in's own".

## (2) The PR body's cause claims, checked against the code
* Correct: the Trust routes are `@AnyStaff` and read-only. `TrustService` writes nothing; its caches live in memory.
* Correct: no step-up is asked. `requireStepUp` (a 401 with code `STEP_UP_REQUIRED`) is called only on changes elsewhere:
  WhatsApp, payments, passkeys, staff resets. Those calls go through `staffChange`, which keeps the session
  (`staff/step-up.tsx:21`).
* Correct: the list of 401s that `authenticateIn` gives to a valid token (`SIGNED_IN_ELSEWHERE`, `SESSION_REVOKED`,
  `SIGN_IN_REFUSED`, `FIRM_*`, `STAFF_NOT_ACTIVE`). "One session at a time" holds: `recordSignIn` writes an `another-device`
  revocation 1 ms before the new sign-in, so the older session gets 401 `SIGNED_IN_ELSEWHERE` on its next call. That makes
  the leading suspect plausible, and the body labels it a suspect, not a finding.
* Correct: a deploy should not end a session. The refresh cookie is sealed with the configured key ring, and the server
  refuses to start without one (`config/service.ts:17`). There is no per-process key.
* Overstated: see finding 2.

## (3) Honest about Done when?
Yes. "The cause is shown" is marked **not met on staging**, the staging walk is put to the tech lead (Question 1), and the
title says so. "A check opens Trust and then three more pages" is met, and I reproduced it. The stop rule is reported (it
passed on the third try). The row must stay open after merge.

## Questions (left-out work, REVIEW.md §1; not findings)
* The walk runs seconds after sign-in. Time-based causes, such as an access token that ran out after an hour (dormant, then
  refreshed) or the 5-minute step-up window, are covered by reading the code only. Please say so next to "An expired access
  token is refreshed", as the body already does for the deploy.
* The leading suspect could be shown locally at almost no cost: sign in as the same Owner in a second context in the middle
  of the walk. The next page then gets 401 `SIGNED_IN_ELSEWHERE`. That would move "the cause is shown" from a suspect to a
  mechanism shown on local code. It is for the tech lead to decide whether it belongs in this row.

## Journey score
7.5/10 (`journey-test-reviewer-2026-12-19.md`). The half points are for areas this runtime row does not touch (axe, other
widths, visual quality) and were not walked. They are not defects. The verdict follows REVIEW.md.

## What I could not check
Staging (no staging sign-in), a run across a real deploy, a token aged past 1 hour, and a headed walk by a person.

**Verdict: Changes** (findings 1 and 2 are open and their fixes are clear; neither needs an app change)

Reviewer: Changes 5bff71ddaaab4b31a81b755f611ce87ecf346d65

# SESSION-DROP-TRUST: review, round 2 (diff only)

Branch `claude/runtime-session-drop-trust`, head `3cf407ac59ccf91c03ddc249f17429b199df7340`. Read only
`git diff 5bff71ddaaab4b31a81b755f611ce87ecf346d65..3cf407ac59` (REVIEW.md §6, P-277): the check (42 lines changed), the PR body, and
round 1's own review and journey files. Not risky under REVIEW.md §5 (a test and a write-up; no sign-in code changed).

**0 Important, 2 Nit, 0 Pre-existing**

## What I ran
A fresh isolated copy on :4431 (`isolated.sh runtime_sdt 4431 start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local …`), then
`npx tsx studio/tests/check_session_drop_trust_browser.ts 4431 xr_studio_runtime_sdt`: **22/22, exit 0, 58 s** (the code
waits for fresh 30-second steps). T2 printed `{"path":"/api/platform/trust/live","code":"SIGNED_IN_ELSEWHERE"}`.

## Round 1 findings, checked against the diff
1. **Important 1 (a swallowed wait): fixed.** `tests/check_session_drop_trust_browser.ts:132` is now
   `waitForLoadState("networkidle", { timeout: 30_000 })` with no `.catch`; a timeout throws into the outer `catch` (line
   172), which counts a failure and exits 1.
2. **Important 2 (cause claims beyond the code): fixed, all three parts.**
   * The plant: test lines 9 and 147 and pr-body "T1 fail" now say "in the browser only … does not reproduce the server
     side". Matches the code.
   * The pool: the pr-body now says the firm is set for the whole connection at checkout (`firm-scope.ts:603`,
     `set_config(..., false)`) and set again at the next checkout. Matches `WalledPool.connect` (it re-sets when `c[SET]`
     differs; when equal the value is already the right one). "The walls probe runs as no firm and as an unknown firm in
     read-only transactions" matches `probeWalls` (`firm-scope.ts` `read(undefined)`, `read(randomUUID())`, `set
     transaction read only`).
   * The no-401 end: added, citing `session.ts:156` (`drop("SIGN_IN_AGAIN", true)` when a refresh returns another
     person's token). Line number and behaviour correct.
3. **Nit 3: fixed** (line 150: `outCard` and no user-menu control, a positive wait).
4. **Nit 4: fixed** (lines 125-127: the reload's `POST /session/refresh` must answer 200; it did).
5. **Nit 5: fixed** (lines 108-109, 138: every revocation kind counted right after the sign-in and after the walk; the run
   showed `before 1, after 1`, the 1 being the sign-in's own `another-device` row, `identity/service.ts:226`).
* Round 1 Questions: the expired token and the step-up window are now "Not walked, read only" in the pr-body; the
  second sign-in became T2.

## T2 (new), reviewed
* It proves what it says. Browser A signs in, opens Trust and waits for the walls line; browser B signs in as the same
  Owner; the wait for A's next 401 is registered before the click on Check again (`trust-page.tsx:28`, which refetches
  `/platform/trust/live`, line 87/99). The 401's code must be `SIGNED_IN_ELSEWHERE`, the code
  `identity/service.ts:192` gives when the newest revocation is `another-device` (written by B's sign-in, line 226). A then
  shows `SignedInElsewhere` (`frame.tsx:336` picks it only for that code; `signed-in-elsewhere.tsx` holds the words
  "You signed in on another device."), and B stays signed in.
* No wait swallows its timeout: `refusedA` (line 163) throws on timeout; line 167's `.then(() => true, () => false)` feeds
  `ok(...)`, so a missing panel fails the line; line 165's `.catch(() => ({}))` is a JSON parse, not a wait, and an empty
  body then fails on `code`.
* The reworded cause claims (pr-body "What the code says", Question 1: "Signed in elsewhere" on screen means another
  sign-in as the same person; the sign-in card or "Please sign in again" means another cause) match `frame.tsx:336`,
  `session.ts:124-131, 156, 296-297` and `identity/service.ts:192`.

## Findings (new, all inside the diff)
1. **Nit: the header says the wrong screen (comment and code disagree).** `check_session_drop_trust_browser.ts:11` says T2's
   first browser "shows the sign-in card"; it shows the "Signed in elsewhere" panel, which line 168 asserts and the pr-body
   describes. *Fix:* "…and shows "Signed in elsewhere"".
2. **Nit: the label says more than the assertion (label wider than check).** Line 166 says the 401 comes "on the Trust page"
   and the pr-body names `/api/platform/trust/live`, but only `code` is asserted; the path is printed as detail. It was
   `/trust/live` in my run. *Fix:* `code === "SIGNED_IN_ELSEWHERE" && new URL(r401.url()).pathname === "/api/platform/trust/live"`.

## Questions (left-out work; not findings)
* Unchanged from round 1 and stated in the PR: the staging walk (Question 1 for the tech lead) is still owed, so the row
  stays open after merge. "The cause is shown" is honestly marked "shown on local code, not on staging".

## Journey score
8.5/10 (`journey-test-reviewer-2026-12-19-r2.md`): up from 7.5 because T2 reads the elsewhere panel's own words and the
cause write-up is now exact. The remaining halves are areas this test-only row does not touch.

## What I could not check
Staging, a real deploy, a token older than 1 hour, a headed walk by a person.

**Verdict: Approve** (round 1's two Important findings are fixed; the two new Nits do not block)

Reviewer: Approve 3cf407ac59ccf91c03ddc249f17429b199df7340

---

# SESSION-DROP-TRUST: journey test, reviewer, round 2, 19 Dec 2026

Head `3cf407ac59ccf91c03ddc249f17429b199df7340`. Copy: a freshly started isolated `runtime_sdt` on :4431
(`PLATFORM_IDENTITY=local`, live AI off). The journeys were replayed by the builder's Playwright check (headless), 22/22,
exit 0, 58 s. I did not walk them by hand in a visible browser.

## Journeys
1. **Main path.** The Owner (user-R, the Sample firm) signs in with password and code, opens Settings › Trust, presses
   Verify now, then opens Settings, Home and My account, and reloads. **Held**: no `/api` 401 in 49 answers; the reload's
   refresh call answered 200.
2. **Error.** Trust's live read answers 401 `SESSION_REVOKED` (stood in, browser only). **Held**: the sign-in card shows
   at once and on the next page.
3. **Recovery.** A reload comes back signed in through the refresh cookie (refresh 200 asserted). **Held.**
4. **Two sessions (new, T2).** The Owner is on Trust in browser A; the same Owner signs in in browser B; A presses Check
   again. **Held**: A's `/api/platform/trust/live` answered 401 `SIGNED_IN_ELSEWHERE`, A shows "Signed in elsewhere · You
   signed in on another device.", and B stays signed in.

## Data underneath
* Revocations for user-R: 1 right after the sign-in (the sign-in's own `another-device` row) and 1 after the walk.
* The refresh cookie `xr_staff_refresh` was present after sign-in.

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | 22/22 on a fresh copy |
| Next step obvious | 1 | After a second sign-in, A reads "Signed in elsewhere" with "Sign in again here" (check line 168) |
| Plain words | 1 | No new words; the app is unchanged |
| Feedback and state | 1 | User menu and the Owner's email show after Trust; the elsewhere panel names the cause |
| Correct data | 1 | No 401 in T1, no new revocation, Verify now 200, refresh 200 |
| Error recovery | ½ | Signing in again after the drop is not walked |
| Accessibility and screen sizes | ½ | 1440 px only, no axe run (outside this runtime row) |
| Speed | 1 | 58 s in all, almost all of it waiting for fresh 30-second codes |
| Visual quality | ½ | Not judged; no screenshots |
| Trust and sources | 1 | The cause write-up now matches the code (review round 2) |

**8.5/10. Pass (8 or more, no criterion at 0).** The halves are for areas this test-only row does not touch, not defects.

## Not tested
Staging, a real deploy, a token older than 1 hour, a real screen reader, and an intended user's own unaided walk (D17 and
D20 stay with the founder).
