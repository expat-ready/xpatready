# Review round 1: L-60 (R1.60) The Owner sets up the firm's payment settings (route and Money › Getting paid)

Reviewer: Opus 5.5, a fresh context that did not build this. 7 Dec 2026. PR #5693, branch `claude/friendly-wozniak-dtnni6`, **head `537fa15c7d297165409c88d0f0b8c8093e8ec27a`**, read as `git diff 7f07ae66f6..537fa15c7d` (13 files).
* **Judged against:** the L-60 brief, `concept-settings.md` (FO-7s0, Getting paid), REVIEW.md, and the judgement rules in `rules/review-judgement-rules.md`.
* **Running copy:** isolated `rv60` on :4443, never :4400. `PLATFORM_IDENTITY=local`, live AI off, US$0. Each run started and stopped the copy in the same command.
* **Risky PR** (REVIEW.md §5): money settings, an Owner-only permission and step-up.
* **Journey report:** the journey score is in this file (§Journey). The brief allowed only this one file, so there is no separate report.

## Summary
**0 Important, 3 Nit, 2 Pre-existing.** Journey score **9/10** (pass, no 0). Screen-review verdict: **Ship**.
* `tests/check_l60_payment_settings.ts`: **12/12** on my run.
* `tests/journeys/j_60.ts rv60 4443` (`JOURNEY_STRICT=1`): **23/23**. Its first step asserts 0 settings rows.
* `graph.mjs --check`: exit 0. No gap names `payment-settings` or `getting-paid`.
* **Probe** (scratch scripts in the scratchpad, not committed; Playwright via `launch-options.cjs` `chromiumOptions`):
  * Six first POSTs at once on a scratch database: all 200, exactly one `created: true`, one row, one `payment_settings.created` line. `on conflict do nothing` holds the first-create race.
  * A 5,000-character non-English body: refused (400/422), no row.
  * **Step-up in the browser.** I signed the Owner in with a token whose sign-in was 10 minutes old.
    * "Set up payments" opens "Confirm it's you … Your payment settings are saved after you sign in."
    * Cancel: no row, and the focus goes back to the button.
    * Sign in again: the set-up is resent once. "Saved" shows, the trust question appears, and the counts are 1 row and 1 audit line.
  * Double click: one audit line. A second tab still showing the button gets "Payment settings were already saved, so nothing was changed."

## Done-when lines
| Line | Result | Evidence |
|---|---|---|
| A fresh firm can turn on trust from the screen | Met | j_60 "J-60 setup (screen, L-60)". My walk on firm A: Set up payments → Saved (88 ms, focus on the notice) → trust question → Yes → Trust shows in the Money side menu 28 ms later, and again after a reload |
| j_60 23/23 from a firm with no settings row | Met | 23/23 on :4443. `settingsRows === 0` is asserted at `j_60.ts` setup |
| Owner only, idempotent, firm-walled, audited, step-up | Met | Each rule has a pass and a fail in the check (Officer 403 `OWNER_ONLY`; a 6-minute-old sign-in gives 401 `STEP_UP_REQUIRED`; a body naming `firmId` is refused; a repeat later never resets trust YES or details; firm B gets its own row). `service.ts:33-38` |
| The reviewer approves | This review | Approve |

## Findings
1. **Nit (test gap: client step-up resend untested).** `web/src/modules/client-money/settings/set-up/section.tsx:41-47`: no committed test walks "Confirm it's you" → Sign in again → resend, or Cancel. Every Owner whose sign-in is more than 5 minutes old takes this path. The journeys and the walk use fresh tokens. It works (probe above). Fix: add a browser case with an old token to the check, as `check_fo7s2_card_browser.ts` does for Card payments.
2. **Nit (test proves less than claimed: the race).** `tests/check_l60_payment_settings.ts:108`: the "two at once" calls run after the row already exists, so a check-then-insert rewrite would still pass. The code is right, and the probe proved it. Fix: fire the concurrent calls as the *first* set-up of firm B.
3. **Nit (audit value not read from the source).** `api/src/client-money/settings/service.ts:41`: the audit `after` repeats the schema defaults (`UNANSWERED`, `CAD`, `14`, `false`) as literals. If a migration changes a default, the audit line records the wrong values. Fix: `createManyAndReturn`, or select the row and write its values.
* **Pre-existing P1 (action offered that the server refuses).** `card-payments/contract.ts:40`: before set-up, Card payments still shows **Connect with Stripe**, and the API refuses it with 409 `PAYMENTS_NOT_SET_UP`. The new Owner words, "Set them up first: then you can … connect card payments", sit right above it. The PR names this as Question 3. Fix in FO-7s2's section: hide the button until `usePaymentSettings().data.saved`.
* **Pre-existing P2 (console noise under strict journeys).** `client-money/area.tsx:26` with `trust/state.ts:10`: while trust is off, the shortfall read answers 404 on every Money page, and the browser logs "Failed to load resource" console errors. My walk logged 11 of these 404s (plus 1 expected 409). That clashes with LR-125 (strict journeys fail on console errors) for any strict browser check on Money pages.

## Questions (left-out work, P-582: for the tech lead's rows)
* **The concept's Trust row is only half built here.** `getting-paid.tsx:20` shows `TrustQuestion`, which renders nothing once the trust question is answered. The concept also asks for "Trust: on" once Yes and "Last changed … by …". After Yes and a reload, Getting paid has no Trust section at all. The PR does not name this. It belongs to FO-7t part 1 / FO-7s3a part 2, not L-60's brief, so it is not a finding: it needs a row.
* **PR Questions 1-4** (the new words for the no-settings state, step-up beyond the trust answer, the Card payments button, creating the row at firm creation): I agree with each recommendation. Q1's words are plain and match the API's own refusal.
* `j_60.ts:221`'s note still says "Getting paid, FO-7s1, has no screen on main". The page now exists. It is an untouched line, so no finding; worth a word in the next touch.

## D1–D20 (one line each)
D1 requirement fit 9: the brief is met; the Trust row is partial (Questions) · D2 data integrity 10: one row per firm under a 6-way race, firm from the session, strict body · D3 reuse 9: reuses `ConfirmItsYou`, `TrustQuestion`, `firmScope`, `parse`; the step-up resend is a copy of Card payments' pattern · D4 rules N/A · D5 stability 9: double click, stale tab, reload and step-up Cancel all hold · D6 governance 9: one audit line, `updated_by` the Owner (Nit 3) · D7 AI N/A (no AI) · D8 orientation 10: "Money › Getting paid", menu item active · D9 flow 8: set-up → trust question → Trust menu; the refusal links to Getting paid; P1 offers a dead end · D10 words 9: no codes shown; the title and button both read "Set up payments" · D11 feedback 10: busy, Saved with focus, "already saved", load error with Try again · D12 visual 9: team Notice and section styles (screenshots 1440, 1024, 400 on my copy) · D13 a11y 10: keyboard-only (11 Tabs to the button, Enter; 1 Tab to Yes), axe 0 serious or critical in 5 states, no sideways scroll at 400, 640 (200 % of 1280) and 1024 px · D14 team look 9 · D15 speed 10: save 88 ms, no per-row requests · D16 testability 8: Nits 1 and 2 · D17 simulated only · D18 provenance 8: the audit line exists, no "Last changed by" on screen yet · D19 closure 9: fresh firm → trust on → Money › Trust (j_60 W1-W12) · D20 simulated only.

## BIC scorecard (EXPERIENCE.md §6)
N/A: Getting paid is a firm settings screen, not a case-side screen, and its concept does not opt in (§6 scope).

## Journey (journey-test skill, reviewer role)
Journeys:
* J1 (main) firm A Owner, keyboard: set up, then Yes, then Trust in the menu.
* J2 (wrong role) Case Officer: reads "Your firm's Owner has not set up payments yet.", sees no button and no trust question, and after set-up sees nothing.
* J3 (screen boundary) firm B Owner on Invoices: Yes is refused with "Set up payments first…", and the link "Set up payments in Getting paid" opens the page.
* J4 (recovery) old sign-in: step-up Cancel, then Sign in again.
* J5 (break) double click, stale second tab, odd body, 6-way race.
* J6 (screen sizes) 400, 640 and 1024 px.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1, and j_60 23/23 |
| Next step obvious | ½ | J1 and J3 are clear; P1's Connect with Stripe beside Set up payments is a dead end |
| Plain words | 1 | No codes; the refusal and the link are plain |
| Feedback and state | 1 | Saved takes the focus; "already saved" on the stale tab |
| Correct data | 1 | One row, one audit line, the defaults, race-safe |
| Error recovery | 1 | J4; the refusal link; Try again on a load error |
| Accessibility and screen sizes | 1 | Keyboard J1, axe 0 serious or critical, no sideways scroll |
| Speed | 1 | 88 ms save; Trust in the menu in 28 ms |
| Visual quality | 1 | Team components, one column |
| Trust and sources | ½ | No AI. "Last changed … by …" is not shown (Questions) |
| **Total** | **9/10** | Pass. To raise it: P1 (hide Connect until set up), then the Trust row's answered state |

## What I could not check
* A real screen reader.
* An intended user's unaided walk (D17 and D20 stay with the founder).
* The PR's four mutation runs: I did not change code to repeat them.
* Real Cognito step-up: local stand-in only.
* The full CI suite set (the PR's own check runs it).

**Verdict: Approve.** Nothing to fix before merge. Nits 1-3 and P1-P2 are optional or for later rows.
Reviewer: Approve 537fa15c7d297165409c88d0f0b8c8093e8ec27a
