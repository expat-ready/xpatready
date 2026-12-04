# Review: FO-7s2 part 1 (R1.57): Money → Getting paid → Card payments

Independent reviewer (Opus 5.5, did not build it), 26 Nov 2026. Commit reviewed: **`5c61983b6dfbdcbaf3094c7c2649126f0b514f0f`** on `claude/runtime-fo7s2-settings`, PR #3808, against `origin/main...5c61983b6`. Spec read: `concept-settings.md` ("Card payments" table, the non-Owner line, walk step 3); the BACKLOG row FO-7s2 (Getting paid bullet only) and rev 16.36; FO-7c part 1 `card/account.ts`, `card/routes.ts`, `features/client-money-card.ts`; PF-4b `step-up.ts`; PF-6 `staff/step-up.tsx`. Journey report: `journey-test-reviewer-fo7s2-p1-2026-11-26.md`.

**Copies:** the builder's suite on its copy :4762 (`xr_studio_fo7s2`). For my own walk I used a short-lived copy `rvfo7s2` on :4763, fresh database, `PLATFORM_IDENTITY=local`, no Stripe key, AI off, US$0. I stopped it afterwards. I needed it because a parallel session signed in as the same Owner on :4762 during my walk ("You signed in on another device"). I never used :4400.

## Verdict: Ship (Approve). 0 Blocker, 0 Major, 7 Minor (Should). Journey score 8/10 (pass)
* **Suite:** `check_fo7s2_card_browser.ts 4762 xr_studio_fo7s2` passed **35/35 twice** on the same database, in 14 s.
* **Screenshots:** the runs rewrote one screenshot. I restored it, so the PR's `build/fo7s2-*.png` are unchanged.

## Concept fit and the three choices put to me
* **The five states: met.** Each state shows the concept's words exactly, with one next step, and the RESTRICTED state is split on charges (`contract.ts:27-37`).
  * Codes never show (S1 scans the section's text).
  * The break is a `role="alert"`, and Active is not one.
  * The words "No trust card account" never appear.
* **Step-up first (concept: 401 `STEP_UP_REQUIRED` → "Confirm it's you"): met.**
  * The server rule is FO-7c's (`account.ts`: `ready()`, then `requireStepUp`). FO-7c's own check DW1 covers it.
  * The dialog is PF-6's shared one. `check_pf6_staff_browser.ts` tests it against the real server.
  * One POST on a double click, because the button is busy.
  * A foreign address in the answer is not followed (`safeStripeUrl`, https and `stripe.com` only).
* **Choice 1 (S4 stubs the onboarding POST): acceptable.**
  * By design, the copy has no fake rail without a key (`features/client-money-card.ts:26-31`), so the real path stops at 503 before the step-up check.
  * The sign-in again in S4 is real. Only the two onboarding answers are stubbed, and the stubbed 401 has the same `code` the real rule sends.
  * Gap: S4 does not check that the resend carries the new token (m6).
* **Choice 2 (non-Owners see only "Only the Owner manages card payments"): acceptable for part 1, and it must be carried forward.**
  * The concept states this line itself (`concept-settings.md:27`).
  * The "on / off" status comes from a `cardPayments` boolean "in their own reads" (rev 16.36), and no read on main answers it. I grepped `api/src` and found none.
  * The BACKLOG row's check "a non-Owner sees the status and no Connect button" is therefore **not met** by this part. See m5.
  * The server is correct: a forced GET or POST by the Case Manager or Case Officer gets 403.
* **Choice 3 (the step-up dialog's words): not good enough. Minor m1.**
* **Concept walk step 3:** walked as far as Stripe's page, with the stub. On a server with no key, the person gets the honest message "Card payments are not set up on this server yet. Nothing was changed." Nothing is written: 0 audit lines and no account row.

## D1-D20
* D1 Requirement fit, 4: the table and step-up are built as written. The non-Owner on/off line is waiting on a read (m5).
* D2 Data integrity, 5: a refusal writes nothing, and the server lock and idempotent create are FO-7c's.
* D3 Reuse, 5: `staffChange`, `ConfirmItsYou`, Notice and Button; zod at the edge. D4 N/A.
* D5 Stability, 4: the page holds on reload. The `?account=return` line is stale after a reload (m3).
* D6 Governance, 5: the audit line is FO-7c's (`payment_account.onboarding_started`). D7 N/A (no AI).
* D8 Orientation, 4: Money › Getting paid, and the menu item is marked active. D9 Flow, 5: one button per state.
* D10 Language, 3: m1, m4, m3. D11 Feedback, 3: m3, m4.
* D12 Visual, 4: team card and tokens. D13 Access, 3: axe 0 at 375, 1024, 1440 and 200 %; focus is lost twice (m2). D14 Team look, 4.
* D15 Speed, 5: the status words appear about 20 ms after navigation, on one GET.
* D16 Testability, 3: each line has a pass and a fail, but see m6 and m7. D17 simulated only.
* D18 Provenance, 5: "Money goes to your own Stripe account", and only Stripe addresses are followed. D19 N/A. D20 simulated only.

## BIC scorecard (EXPERIENCE §6)
| Check | Score | Evidence |
|---|---|---|
| BIC-11 One primary | Met | `fo7s2-card-*-1440.png`: one filled button per state, none when Active |
| BIC-13 Errors | Partly | refusals are in words (S3, foreign URL); a failed status read shows "Internal Server Error" with no fix (m4) |
| BIC-18 States | Partly | every status, read-only, refused and error state is drawn; loading is the text "Loading card payments…" (no skeleton); the back-from-Stripe line goes stale (m3) |
| BIC-19 Cognitive load | Met | one h1, one h2, one primary button |
| BIC-20 Keyboard / zoom | Partly | the keyboard reaches Connect in 11 Tabs, with no sideways scroll at 1024 px or 200 % (my `rv-zoom200`); focus drops to `body` after Connect and after the dialog closes (m2) |
| BIC-01-10, 12, 14-17 | N/A | no questions, documents, AI, applications, tooltips, filing or review |

## Issues, ranked (all Should; none blocks)
* **m1. The dialog contradicts itself, and "Confirm it's you" appears three times.** `section.tsx:30` passes the concept's "Confirm it's you: sign in again, then try once more." as the body. The shared description underneath says "After you sign in, the change is sent once more for you." The person is told both to retry and that nothing more is needed (`fo7s2-card-step-up-1440.png`).
  * **Fix:** pass a body that matches what happens, e.g. "Sign in again. Stripe's set-up page then opens by itself.", and add a `challenge.md` note that the concept's sentence assumed a manual retry.
  * **Fail test:** in S4, assert the dialog text does not contain both "try once more" and "sent once more".
* **m2. Focus is lost (WCAG 2.4.3).** Connect sets `busy` (`section.tsx:24`), which disables the focused button. After the refusal, after Escape and after Cancel, `document.activeElement` is `body`, so a keyboard user starts again from the top.
  * **Fix:** return focus to `[data-card-step]` when the request ends or the dialog closes, or keep it focusable with `aria-disabled`.
  * **Fail test:** press Enter on Connect, wait for `[data-card-refused]`, then assert the active element is `[data-card-step]`. Do the same after pressing Escape in the dialog.
* **m3. The back-from-Stripe line goes stale, and its promise is not kept.** `?account=return` stays in the URL. After the account became Active and I reloaded, the page still said "Back from Stripe… Stripe now checks your details; this page shows the result when Stripe tells us." directly above "Clients can pay invoices by card" (my `rv-return-active.png`). The page never re-reads by itself: `refetchOnWindowFocus: false` in `lib/api.ts:46`, and there is no poll (`contract.ts:41`, `section.tsx:18,47`).
  * **Fix:** clear the parameter once it has been shown (`setSearchParams` with replace), and say "Reload this page to see the result", or re-read on focus.
  * **Fail test:** open `?account=return` while ACTIVE and assert there is no `[data-card-back]` after a reload.
* **m4. A failed status read shows the server's raw title.** A 500 gave "Could not load card payments / Internal Server Error", with no fix and no retry (`section.tsx:48` uses `q.error.message`, which falls back to `problem.title`). This misses EXPERIENCE §4's error state ("with the fix").
  * **Fix:** "Card payments could not be loaded. Nothing was changed. Try again", with a Try again button that calls `q.refetch`.
  * **Fail test:** route the GET to a 500 and assert the words have no "Internal Server Error" and that a Try again button is present.
* **m5. The non-Owner on/off line is open.** The concept's "Card payments: on / off" and the BACKLOG check "a non-Owner sees the status" are not met (`section.tsx:38-41`). S2 (`check_fo7s2_card_browser.ts:99`) asserts the interim line instead.
  * **Fix:** keep Question 1 open, and once the tech lead answers, add the check to part 2's row in BACKLOG so it is not left only in the PR body.
  * **Fail test:** in part 2, a Case Officer sees "Card payments: off" or "on", and no button.
* **m6. The API change and the resend are untested.** No test checks that FO-7c's return and refresh addresses and the break email's link now point to `/money/settings/getting-paid` (`account.ts:88,178`). The fake rail does not record `AccountLinkInput`, and `check_fo7c` does not read the mail text. S4 counts the calls (`:115,133`) but not the token sent on the resend.
  * **Fail tests:**
    * In `check_fo7c`, capture `accountLink`'s input and assert `returnUrl === appUrl + "/money/settings/getting-paid?account=return"`. Assert the break email contains the same path.
    * In S4, record `authorization` per call and assert that call 2's token is the new `xr-staff-session` token and differs from call 1's.
* **m7. Walk step 3 depends on a row no screen writes.** The Sample seed has no `money_payment_settings` row (0 on my fresh copy), and the suite inserts one (`check_fo7s2_card_browser.ts:49`). With a Stripe key, a fresh firm's Connect answers "Set up payments first…", and Getting paid has nowhere to do that (gap G1, FO-7s1 part 3).
  * **Fix (for the tech lead, not this PR):** record the dependency in STATE or the FO-7s1 part 3 row.
  * **Fail test (once G1 lands):** a fresh firm saves its operating details on this page, and Connect then reaches Stripe without any seed SQL.
* **Note (not counted):** `safeStripeUrl` also accepts `*.fake-rail.example` in the shipped bundle (`contract.ts:55`). `.example` is reserved (RFC 2606) and cannot resolve, so this is harmless. The page title "Product Studio" is the platform frame's.

## Code checks
* **Server authorisation:** both routes take `agent/payment-rail:connect`, and the firm comes from the session. Non-Owners get 403. No per-row requests: one GET per view. No migration.
* **Concurrency:** a double click sends 1 POST; FO-7c holds the per-firm lock and the idempotent create.
* **Rule removal:**
  * If the Owner gate is removed, S2's words fail, because a 403 error appears instead.
  * If `safeStripeUrl` is removed, S4's foreign-site line fails.
  * If the STEP_UP branch is removed, there is no dialog and S4 fails.
  * If any state's words leak a code, the S1 regex fails.
* **Graph:** `graph.mjs --check` gave G1 0, G2 0, G3 318, G4 0, G5 0, G6 26. It lists `POST …/payment-account/onboarding` as "no test reaches", and the suite names no capability (`caps: []`). The page calls the route through the `ONBOARDING_PATH` constant, which the tool does not resolve, as in earlier money reviews. This is a limit of the tool; there is no PR finding beyond m6.

## Could not check
* Real Stripe onboarding, which needs a test key.
* The real server's 401 → sign in → resend for this route in a browser (covered by its parts: FO-7c DW1 and the PF-6 browser check).
* A real screen reader.
* An intended user's unaided walk (D17 and D20 stay with the founder).
* CI on 5c61983b6.

Reviewer: Approve 5c61983b6dfbdcbaf3094c7c2649126f0b514f0f

## Round 2 (26 Nov): `git diff 5c61983b6..fead0c6655574bfa406108be1bbdf05ac7e980f8`, diff only
I used the builder's copy `fo7s2` on :4762, serving this code (the dialog shows the new words). `check_fo7s2_card_browser.ts 4762 xr_studio_fo7s2` passed **43/43 twice**. I restored the one screenshot the runs rewrote.

**Verdict: Ship after fixes (Changes).** 1 Major is open: the remainder of the breaker's M1.

**New Major: Cancel can still send the Connect.** `section.tsx` `closeAsk` clears the kept Connect with `takeWaiting(WAIT_ID)`. But PF-6's dialog sets `waiting = ask` only **after** its own `await staffApi("/platform/me")` (`platform/staff/step-up.tsx`, in `go()`).
* **Effect:** a Cancel or Escape pressed while that read is in flight finds nothing to clear. The sign-in then completes, the page remounts, `takeWaiting` returns the Connect, and it is sent.
* **Probe (my scratchpad script):** I stubbed the onboarding answers as in S4 and slowed only the dialog's `/platform/me` to 2.5 s. I clicked Sign in again, then Cancel 300 ms later, and repeated with Escape.
* **Result, both times:** onboarding was called 2 times and the browser was at `https://connect.fake-rail.example/setup/…`. On a server with a key, that is a connected account and an audit line ("The Owner started connecting…") after the Owner said Cancel.
* **Why S4 M1 misses it:** S4 M1 slows only `/platform/session/local`, which happens after `waiting` is set.
* **Why it is Major:** the window is narrower than round 1's, but the outcome is the same as the breaker's M1, on a step-up guarded money action.
* **Fix, within this touch list:** record the cancel where a remount can see it, e.g. a module-level `dropped` flag set in `closeAsk` and cleared on the next Connect click. The mount effect then resends only when `takeWaiting` returns and the cancel was not recorded. Better, for the tech lead: in `ConfirmItsYou.go()`, set `waiting` before the first await, or check after it that the dialog is still open.
* **Fail test:** a variant of S4 M1 that delays `**/api/platform/me` only after the dialog opens. Press Cancel during that delay, then assert `calls === 1` and that the URL is still on the copy.

**Round 1 findings:**
* **m1, fixed.** The body now reads "Stripe's set-up page opens after you sign in.", which matches the shared description ("the change is sent once more for you"), and "try once more" is gone. The title and description still both say "Confirm it's you"; that is PF-6's shared text, not this PR's.
* **m2, fixed.** Focus goes into the dialog on open, back to the button after Cancel or Escape (my probe), and to the refusal words after a refusal (new K line, which passes and would fail).
* **m3, fixed.** `?account=` is read once and dropped with `replace`. "Reload this page in a few minutes" replaces the unkept promise, and Active shows neither line (S5, both directions).
* **m4, fixed.** A failed read and an unknown state both show `READ_FAILED` with Try again (`q.refetch`). The server's raw text never shows: `refusalWords` no longer passes `detail` through (S6).
* **m5, recorded** as build discovery FO-7s2-1 in `challenge.md`, with a recommendation (the `cardPayments` field on the invoice detail read, FO-7s2 part 2). Accepted. The BACKLOG check stays open until part 2.
* **m6 and m7:** kept for the tech lead, as the PR says. They stay Minor.

**Other changes (breaker's minors), held:**
* One alert for Pending after a break: there is a single `role="alert"`, and the words say both facts.
* `safeStripeUrl` now accepts only `connect.stripe.com` (or the fake rail) on https, with the default port and no user info. The pure line covers `:8443`, `evil.stripe.com` and `u@`.
* `inFlight` gives one Connect at a time.
* 429 has its own words.

**Not checked in round 2:** CI on fead0c665; a real screen reader; real Stripe onboarding.

Reviewer: Changes fead0c6655574bfa406108be1bbdf05ac7e980f8

## Round 3 (26 Nov): `git diff fead0c665..3d7bcab5f6eb3ec2bbeeab011c61adb63ed5e689`, diff only (Lead 5)
Scope: `section.tsx` and `check_fo7s2_card_browser.ts`; the rest of the diff is records. I used the builder's copy `fo7s2` on :4762 (db `xr_studio_fo7s2`, `PLATFORM_IDENTITY=local`). Its bundle `index-DSeZJiDu.js` carries this head's new mount effect and cleanup. `check_fo7s2_card_browser.ts 4762 xr_studio_fo7s2` passed **45/45**. I restored the three screenshots it rewrote. My probes ran as sample-solo's Owner (a different firm from the suite's, so no clash), with the same onboarding stubs as S4 and a 2.5 s delay on one call at a time. The journey score from round 1 (8/10) stands: this round changes no step of the walk.

**Verdict: Ship (Approve).** M1 is closed: a Cancel or a departure from the page never sends the Connect. 0 Blocker, 0 Major. 2 new Minor (Should), neither blocking.

**M1, closed on every path I could reach.** The onboarding call count is 1 (the 401 alone) in every case below, and the browser stays on the copy.
* **Cancel, Escape and the dialog's X**, each pressed while the dialog's `/platform/me` read was in flight, then again while `/platform/session/local` was in flight: 6 runs, all 1 call. Focus was back on "Connect with Stripe" after each one (m8).
* **A second Connect after each of those 6 cancels:** the 401, then "Sign in again", then exactly one resend, and Stripe opens (3 calls in total). The flag does not stick.
* **Leaving the page during each of the two calls:** browser Back, Alt+PageDown (another workspace tab), Alt+Shift+W (closing the Getting paid tab), and a move inside the same tab. Afterwards I opened Getting paid again from the Money menu. That made 8 runs, all 1 call, before and after the later visit.
* **A normal step-up**, with no delay, with `/me` slowed and with the sign-in slowed: exactly 2 calls (the 401, then one resend), then Stripe.
* **Leaks:**
  * Another browser tab is a separate JavaScript realm, so the flags cannot reach it.
  * A reload clears them.
  * On a later visit in the same tab, `cancelled` may still be true. That is harmless: it only blocks a kept Connect, and every new kept Connect starts with a 401 that sets it back to false. The cleanup also takes a kept Connect that would otherwise wait for a later visit.
* **Each guard checked by removing it** in the served bundle (my probe rewrote the script in the browser; I changed no code):
  * Without the unmount cleanup, a move inside the same tab during either call sends the Connect when the person comes back to Getting paid (calls 2, Stripe opens). So the cleanup carries the weight on that path.
  * Without the address check at mount, every path still holds, because the cleanup covers them. The check is a second guard.

**New Minor:**
* **m9. A plain Cancel moves focus on a later visit.** `closeAsk` always sets `refocusAt`, even when no sign-in is running and so no remount follows. Nothing clears it when the person leaves.
  * **Probe:** I opened Invoices, then Getting paid from the Money menu, pressed Connect, pressed Cancel, closed the tab, and opened Getting paid again from the menu with the keyboard. Focus landed on "Connect with Stripe". In the same walk without the Cancel, focus stays at the page top. So for 60 s after any Cancel, opening the page jumps past its heading to the button.
  * **Fix:** in the unmount cleanup, set `refocusAt = 0` in the branch that checks the address. Or set it only while "Sign in again" is pressed and still running.
  * **Fail test:** Cancel with no sign-in, leave and come back within 60 s, then assert that the focused element is not `[data-card-step]`.
* **m10. The suite does not fail if the cleanup is removed.**
  * **Why:** the new Back line opens Getting paid in a second workspace tab, so the section stays mounted out of view. The remount after the sign-in runs the cleanup and then the address check, and either one alone keeps `calls === 1`. With the cleanup removed, the suite still passes 45/45, but the path above sends the Connect.
  * **Fail test:** on a single tab, open `/money/settings/getting-paid` directly. Slow the dialog's `/platform/me`, click "Sign in again", and move the same tab to `/money/invoices` (Back to an earlier in-app entry, or a non-menu link). Wait for the sign-in, open Getting paid again, then assert `calls === 1`.
  * **Also:** the S4 M1 comment says the Cancel lands "before the change is kept as well as after". At 300 ms it lands only during `/me`. The during-sign-in Cancel from round 1 is no longer in the suite. It is still guarded twice (`takeWaiting` in `closeAsk`, and `cancelled`), so this only needs a correction to the comment.

**Note (not counted):** I pressed Cancel during the slow `/me`, then pressed Connect again before that sign-in landed. When the first sign-in landed, the second dialog closed and the Connect was sent (3 calls) without "Sign in again" being pressed a second time. The person's last action was Connect, and the sign-in they had started did complete, so this matches what they asked for.

**Not checked in round 3:** the full CI on 3d7bcab5f. Only CodeQL and review-rounds ran, and both passed; the other jobs were skipped. Also not checked: a real screen reader and real Stripe onboarding.

Reviewer: Approve 3d7bcab5f6eb3ec2bbeeab011c61adb63ed5e689

## Round 4 (diff 07b0e4ec1..1437518)
Diff only (P-277, REVIEW.md §6), 4 Dec 2026. Commits: `29eae4ac7` (merge of origin/main, one conflict in `area.tsx`) and `143751816` (the api client-money card's row fragment). Scope: `git diff 07b0e4ec1 1437518 -- <the PR's files>` (`git diff --name-only origin/main...HEAD`), plus a check that main's changes do not break what this PR imports.

**Summary: 0 Important, 0 Nit, 0 Pre-existing.**

**What the diff holds against the PR's files**
* **`web/src/modules/client-money/area.tsx:13,18-19`.** The conflict is resolved to keep both lines: Getting paid (`GETTING_PAID_HOME`, `LIST_KEY`) and then Exports (`EXPORTS_HOME`, `EXPORT_KEY`). Compared with main (`git diff origin/main...HEAD`), the PR adds only its import and its one menu line. Nothing of main's is lost.
* **`web/src/modules/client-money/routes.tsx`.** The merge brings main's two routes, `/money/trust/requests/:id` and `/money/exports`. Compared with main, the PR adds only its import and the `/money/settings/getting-paid` route.
* **`api/src/client-money/card/account.ts`.** These are main's FO-7c part 2b and FO-7c2b part 2 changes: `onboardNotReady`, payment events routed to `card/payments.ts`, and `ready(reason)`. Compared with main, the PR's lines are still only the return and refresh address (`:94`) and the break email's link and words (`:187`), and both now point at `/money/settings/getting-paid`. No file in the studio still uses the old `/settings/payments` or "Settings, Payments" (I searched for both).
* **`api/src/client-money/MODULE.rows/FO-7s2-1.md`.** This is a new fragment: its Entry points line and Tests line match what the PR changes. The api card is new on main (P-712), so the fragment is needed. The command `module-cards.py pr <changed files>` with `BASE=origin/main` returns `PASS module cards: 2 module(s) touched, 15 cards`.

**Does main break the PR's code? No.**
* **Account routes.** `GET /payment-account` and `POST /payment-account/onboarding` keep their shape. In `card/routes.ts`, main only adds the pay-link and public pay controllers. The page's `Account` schema (`contract.ts:15`) is a non-strict `z.object`, so it would not reject added fields anyway.
* **Onboarding on a copy without a Stripe key.** On main, a local copy without a key now gets `onboardNotReady`, which returns the same 503 `PAYMENT_ACCOUNT_NOT_SET_UP` as `notReady`. The page already words that answer at `contract.ts:50`, and S3 tests that path. S4 stubs both onboarding answers, so it does not depend on the server's readiness.
* **Platform code the page uses.** `frame.tsx` (PasswordSignIn added to the sign-in card) and `session.ts` (an optional `csv` body on `staffApi`) only add things; the PR uses neither change. `staff/step-up.tsx` and `PlatformFrame`/`usePlatformStaff` did not change between the two SHAs.

**Evidence I re-ran at 1437518** (runtime port 4436, never :4400; isolated copy `rvfo7s2` with `AI_LIVE=off PLATFORM_IDENTITY=local`, started and stopped in the same command):
* `check_fo7s2_card_browser.ts 4436 xr_studio_rvfo7s2`: **45/45**.
* web `tsc --noEmit`: 0 errors.
* I looked at the screenshot the run wrote at 1440 px: the Money menu reads Invoices, Payments, Getting paid, Exports, with Getting paid current. I then restored all ten screenshots to the committed ones.
* I took the builder's other runs at 29eae4ac7 as given and did not re-run them: fo7s3b 26/26, fo7s5 30/30, fo7c 43/43, pf1 module routes 28/28, graph 0, count-any 413→413.

**Journey score.** 8/10 from round 1 stands (`journey-test-reviewer-fo7s2-p1-2026-11-26.md`). This diff changes no step of the walk: the only visible change is the extra Exports line below Getting paid in the menu.

**Earlier findings.** No Important was open: round 3 approved, and minors m9 and m10 carry over to FO-7s2 part 2, as recorded in round 3.

**Questions for the tech lead (P-582, rounds).**
* **Round count.** This is the fourth review round on this PR. REVIEW.md §6 lets a pure merge of main keep an approval only when the merge touches none of the PR's files. This merge touched `area.tsx` and `routes.tsx`, so `review-rounds.py` may need the tech lead's `Lead allows round 3:` line (or a later one) for this round to count.
* **Left out.** Nothing new is left out by this diff.

Reviewer: Approve 1437518164242167372492545c18326b33ef6adf

## Fresh reviewer (whole head 001add852)
Fresh reviewer (REVIEW.md §6: no earlier round on this PR), 4 Dec 2026. I reviewed the whole head `001add852f0fd2fabacefac72a101577a5e7b2ed` against `origin/main...HEAD` and the concept `concept-settings.md` "Card payments" (lines 13, 19-27, walk step 3). I formed the verdict before reading the earlier rounds and break report. Journey report: `journey-test-reviewer-fo7s2-p1-fresh-2026-12-04.md`.

**Summary: 1 Important, 2 Nit, 1 Pre-existing.** Verdict: **Ship after fixes (Changes)**. Journey score **8.5/10** (pass).

**Done-when, re-run by me.** On isolated copy `frfo7s2`, port 4437 (never :4400), with `AI_LIVE=off PLATFORM_IDENTITY=local`, `check_fo7s2_card_browser.ts 4437 xr_studio_frfo7s2` passed **45/45**. Web `tsc --noEmit` gave 0 errors. `graph.mjs --check` gave G1 0, G2 0, G4 0, G5 0. No `/settings/payments` link is left in the studio. I restored the ten screenshots the run rewrites and stopped the copy.

**Money and step-up checks (P-423, money PR), each from the code and my own 1440 px walk:**
* **Owner only.** Met. The read is enabled only with `agent/payment-rail:connect` (`section.tsx:30`). A non-Owner (user-O, 1024 px) sees "Only the Owner manages card payments." and no button. The server answers them 403 (S2).
* **Step-up before Connect.** Met. A 401 `STEP_UP_REQUIRED` opens the shared "Confirm it's you" dialog (`section.tsx:41`). The browser does not leave before the new sign-in (S4).
* **One Connect at a time.** Met. There is an `inFlight` ref (`section.tsx:34`). In my walk, a double click and a third click while the call was slowed sent 1 request.
* **Only Stripe's host is followed.** Met. `safeStripeUrl` checks https, the default port, no user and an exact host (`contract.ts:59`). S4 checks that another site is refused.
* **Cancel, Escape and Back drop the kept Connect.** Met.
  * Cancel and Back: S4 M1.
  * Escape (my walk, not in the suite), at two moments:
    * Escape with the dialog open: the dialog closes and focus goes back to the button.
    * Escape during a sign-in slowed by 2.5 s: 0 Connect calls were sent afterwards, and the browser stayed on the page.
* **No raw server text.** Met on this page. In my walk, a 500 whose title was "PrismaClientKnownRequestError P2002" showed only "Could not reach Stripe now. Nothing was changed. Please try again." A failed read shows the fixed `READ_FAILED` words. The shared dialog's error is a separate case (P1 below).
* **No codes shown.** Met. S1 checks all five states plus RESTRICTED with charges off against a list of codes.

**Concept fit.** All five rows of the table use the concept's words and one next step each. The extra "Pending after a break" state shows one alert. Two lines differ from the concept, and both are recorded:
* The non-Owner's "Card payments: on / off" line is missing. Build discovery FO-7s2-1 in `challenge.md:84` records it.
* The dialog does not say "then try once more", because the change is sent again by itself (break report, earlier m6).

**Findings**
1. **Important. A claim the tests do not prove. Bug class: untested claim (test proves nothing).**
   * Where: `api/src/client-money/card/account.ts:95` (Stripe's return and refresh addresses) and `:187` (the break email's link).
   * What the PR claims: `api/src/client-money/MODULE.rows/FO-7s2-1.md` says these now point at `/money/settings/getting-paid`, tested by `tests/check_fo7s2_card_browser.ts`.
   * What the tests do: no test reads them.
     * S5 opens `/money/settings/getting-paid?account=…` by hand.
     * The fake rail records only `{ name: "accountLink" }` (`card/rail.ts:135`).
     * `check_fo7c_card_payments.ts` counts the break emails but does not read their text.
   * Why it matters: if these lines are reverted or a route is renamed, the Owner coming back from Stripe, or following the break email, lands on a page that does not exist. The suite stays green.
   * History: round 1 noted this as m6 (Minor) and "kept for the tech lead". The PR's "Carried" list does not name it. REVIEW.md §3 makes an unproved claim Important. This is a money PR, so §5 applies.
   * Fix (root cause):
     * In `check_fo7c_card_payments.ts`, assert that the break email's text contains `${appUrl}/money/settings/getting-paid`.
     * Have the fake rail keep the `AccountLinkInput` it receives, and assert `returnUrl` and `refreshUrl`. A failing run first: remove `/money/settings/getting-paid` from `account.ts:94` and check that the test fails.
   * Or resolve it with a one-line reason I accept (§5).
2. **Nit. Bug class: test-only host in the product.** `contract.ts:59` follows `connect.fake-rail.example` in every build, the production bundle included. The name is under the reserved `.example` domain, so it can never resolve and the risk is low. Allowing it only when the copy runs without Stripe would keep "only Stripe's host is followed" exactly true.
3. **Nit. Bug class: menu gate differs from the concept.** The "Getting paid" menu item is gated on `LIST_KEY` (`area.tsx:18`). The concept says "Every staff member can read it". The route itself is open to every staff member, so this is reachable by URL. Name the key choice in the MODULE row, or gate the item to match the concept.
4. **Pre-existing. Bug class: raw server text.** In the shared PF-6 "Confirm it's you" dialog, `step-up.tsx:36` shows `e.message`, which is the server's `detail` or `title`, when the sign-in again fails. The page never shows raw text, but this dialog can. Log it for the PF-6 follow-up row that Lead 5 already accepted. Not this PR.

**D1-D20 / BIC.** I found nothing that changes round 1's D-scores. The BIC checklist (BIC-01 to BIC-20) is mostly N/A: this is a staff settings screen, not case-side. Keyboard (S4 K), focus kept (S3, M1 K), axe 0 serious or critical at 375, 1024 and 1440 px, and no sideways scroll are Met from the suite. My 1440 px walk shows the team's look: the Money menu has Getting paid current, the breadcrumb is Money › Getting paid, and the alert is red only when the account is broken.

**Earlier findings, checked for regression.** Breaker M1 (both paths) still holds: S4 M1 passed and my Escape probe passed. m1-m5 still hold: back-words read once, focus, fixed read-failed words and one alert all pass. m9 and m10 are carried to part 2, as the PR says.

**Questions (P-582).** Left out:
* The non-Owner's on/off line (FO-7s2-1).
* Payment details, Tax and Advanced (gap G1).
* m6, which this review raises as finding 1, unless it is resolved.

**Could not check.** Real Stripe hosted onboarding (no key; US$0). A real screen reader. An unaided walk by the intended user (D17/D20 stay with the founder).

Fresh reviewer: Changes 001add852f0fd2fabacefac72a101577a5e7b2ed

### Builder's answers to the fresh reviewer (4 Dec)
* **Important 1 (untested addresses): fixed** in the next commit. `check_fo7c_card_payments.ts` keeps the return and refresh addresses the service hands the rail (a spy on `accountLink`; the fake rail is not changed) and checks them, and the break email's last line, against the web's own `GETTING_PAID_HOME`. 45/45. Mutation: `card/account.ts` as on main (`/settings/payments`) → those 2 lines FAIL, exit 1.
* **Nit 2 (fake-rail host followed in production builds):** kept; it can never resolve, and the browser suite's S4 uses it. Noted for FO-7s2 part 2.
* **Nit 3 (menu item gated on the invoice-list key):** kept; the Money area's menu shows only to holders of a Money key, as every other line. Noted for part 2 with the non-Owner line (build discovery FO-7s2-1).
* **Pre-existing 4 (step-up dialog shows the server's text):** belongs to the PF-6 step-up follow-up row Lead 5 accepted.

## Fresh reviewer round 2 (diff 001add852..fef8c02d1)
Diff only (REVIEW.md §6, P-277), 4 Dec 2026. The diff touches one code file, `tests/check_fo7c_card_payments.ts` (+10 lines). The other two files are records: my round 1 report, and the builder's answers.

**Summary: 0 Important, 0 Nit, 0 Pre-existing** (none new in this diff).

**Important 1 (untested return, refresh and email addresses): fixed. It is a root-cause fix.**
* The check now keeps what the service hands the payment rail. It wraps the fake rail's `accountLink` (`check_fo7c_card_payments.ts:94-95`) without changing the rail itself.
* It then asserts both of the following against the web's own route constant `GETTING_PAID_HOME` (`:142-143`):
  * `returnUrl` and `refreshUrl` are exactly Getting paid with `?account=return` and `?account=refresh`;
  * every break email ends with the Getting paid link (`:177-178`).
* The page and both checks use the same constant, so renaming the route on either side fails the check.
* My run: from prototype/, `npx tsx --tsconfig studio/api/tsconfig.json studio/tests/check_fo7c_card_payments.ts` passed **45/45**, exit 0.
* Mutation: I replaced `card/account.ts` with main's version (`/settings/payments`). The two new lines **FAIL** and print the old addresses and the old email line: 43 passed, 2 failed, exit 1. I then restored the file with `git checkout`, and the working tree is clean.

**Nits 2 and 3, and Pre-existing 4.** The builder kept each, with a one-line reason, for FO-7s2 part 2 or the PF-6 follow-up row. Nits do not block, and the reasons are accepted.

**Nothing new raised.** Nothing outside this diff was read for new findings.

Fresh reviewer: Approve fef8c02d13d7290fd7b238b39eaeb4dd560f5826
