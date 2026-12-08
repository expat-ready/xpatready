# qa capability PL-13 (G13) CLIENT-PAY-SIGN-MOBILE — 8 Dec 2026

Mode: `/qa capability` (the tech lead's ask). Main tested: 61c5ced20. Basis: BACKLOG PL-13 (P-944), EXPERIENCE (WCAG 2.2 AA), P-960 (9); skill journey-test. Tests only plus this report; no app code. Live AI off, US$0, no key used (no Stripe key in this copy, none asked for).

## Verdict
**PL-13's done-when is met:** `tests/check_pl13_pay_sign_mobile_browser.ts` passes at 375×812 (46/46, twice on one isolated copy), with no sideways scroll and every target ≥ 24 px at all 9 states; the failing case is shown (two planted 20 × 20 px buttons fail the measure; a planted 600 px box fails the scroll check). One new finding: **QA-923 (UX · Minor)**. 0 Blocker · 0 Critical · 0 Major · 1 Minor.

## What was walked (one phone, 375×812, isMobile + touch, taps)
A real Send (FO-5 + FO-6) emails the client one signing link; an issued INV- invoice (a fee for a service given, CAD 250.00) is due.
| State | Journey (pass and fail) | Targets measured | Sideways | axe 2.2 AA |
|---|---|---|---|---|
| S1 waiting | firm named, "Send me a code"; no personal data, no card form | 2, all ≥ 24 | none | clean |
| S2 code asked / wrong code | wrong code refused on the field ("That code is not right.", aria-invalid); emailed code confirms | 4 / 4 | none | clean |
| S3 consent with its error / signing frame | Continue without the tick refused in words, no frame; tick opens the copy's signing stand-in in a frame (frame measured too) | 3 / 3 | none (page and frame) | clean |
| S4 pay step | request CLIENT_SIGNED; same link shows "2. Pay", the invoice number, CAD 250.00, one Pay; "You pay by card" (test mode) | 1 | none | clean |
| S5 test payment page / after paying | Pay goes to the copy's own test payment page (same origin); "Pay (test card)" records one CARD payment of the full amount from the processor's event (the hook) | 2 / 0 | none | clean |
| S6 used | the link again: "has been used", nothing to press, no invoice number, no personal data | 0 | none | clean |
No page error during the walk.

## The measure (WCAG 2.2 SC 2.5.8 Target Size (Minimum))
Every visible, enabled target (links, buttons, inputs, selects, summary, ARIA widget roles, tabindex ≥ 0) in the page and in same-origin frames. A target under 24 × 24 CSS px passes only by the SC's exceptions: **inline** (a link inside a line of text, e.g. "Open the signing page in a new tab if it does not show above.") or **spacing** (a 24 px circle on its centre meets no other target and no other undersized target's circle). Native controls are measured as drawn. Proof the measure is real, in the same run: two planted 20 × 20 px buttons side by side → both reported by id and size (FAIL as intended); one planted 20 px button with clear space → not counted (the spacing exception); a planted 600 px box → sideways scroll reported. A reload removes the plants before the walk.

## Finding
**QA-923 · UX · Minor** (R1.61 J-61 W5, FO-6j; lane guess: screens). Paid from the signing link, the client comes back to "This payment link no longer shows an invoice. If you have just paid by card, your receipt comes by email…" rather than "The invoice is settled, so this link now closes…". The return page trusts the tab only after `markStarted` (contract.ts:59), called only by the pay link's own page (pay-page.tsx:90); the signing page's Pay skips it. The money is right. Check: `tests/qa/check_qa923_sign_pay_return_words.ts` (FAIL today, 46/47); PL-13's check prints a NOTE for it and stays green.

## Could not test
* **The processor's own hosted page in test mode** (Stripe Checkout with a test key): this copy has no test key, so the card rail is the copy's fake (FO-7c2b part 2), which stands in for it. Stripe's page is Stripe's, outside our code; asked as a question below.
* Real phones (iOS Safari, Android Chrome) and 200% zoom: Chromium emulation only.
* The firm with no card (offline words) at 375 is FO-6j's own check (`check_fo6j_pay_step_browser.ts`, 375/1024/1440), not repeated.

## Questions for the tech lead
1. Is PL-13's "payment provider's test mode" met by the copy's fake card rail, or should a run with a Stripe **test** key (on CI or the Mac) also walk Stripe's hosted Checkout at 375? If the latter, it needs a test key where it runs; this copy has none and asks for none.

## Suggestions
* Call `markStarted` from the signing page's Pay too (fixes QA-923). *Needed for the proof* · *Capability*.
* Add PL-13's check to the pack of R1.61 so the phone size stays guarded. *Later* · *Scaffolding*.

## How to run
`zsh studio/tools/isolated.sh qa_pl13 4471 start --ttl 30 PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh qa_pl13 4471 stop' EXIT && npx tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pl13_pay_sign_mobile_browser.ts 4471 xr_studio_qa_pl13` (from `prototype/`). Runs: 46/46 exit 0, 46/46 exit 0; QA-923 check 46/47 exit 1.
