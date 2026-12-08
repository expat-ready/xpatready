# qa capability PL-13 (G13) CLIENT-PAY-SIGN-MOBILE — 8 Dec 2026

Mode: `/qa capability` (the tech lead's ask). Main tested: 61c5ced20. Basis: BACKLOG PL-13 (P-944), EXPERIENCE (WCAG 2.2 AA), P-960 (9); skill journey-test. Tests only plus this report; no app code. Live AI off, US$0, no key used (no Stripe key in this copy, none asked for).

## Verdict
**PL-13's done-when is met:** `tests/check_pl13_pay_sign_mobile_browser.ts` passes at 375×812 (49/49, twice on one isolated copy), with no sideways scroll at all 9 states and no target under 24 × 24 px outside WCAG 2.2 SC 2.5.8's exceptions. **Two targets are under 24 px and pass only by an exception** (printed by the check, never silent): the consent checkbox, 20 × 20 px (spacing), and the link "Open the signing page in a new tab", 234 × 17 px (inline, in a sentence). Read literally, "targets ≥ 24 px" is not met by the checkbox: logged as QA-924 on Lead 70's answer (question 2 below). The failing case is shown, on the page and in the signing frame: planted 20 × 20 px buttons side by side fail the measure; a planted 600 px box fails the scroll check. Two new findings: **QA-923** and **QA-924** (both UX · Minor). 0 Blocker · 0 Critical · 0 Major · 2 Minor.

## What was walked (one phone, 375×812, isMobile + touch, taps)
A real Send (FO-5 + FO-6) emails the client one signing link; an issued INV- invoice (a fee for a service given, CAD 250.00) is due.
| State | Journey (pass and fail) | Targets measured | Sideways | axe 2.2 AA |
|---|---|---|---|---|
| S1 waiting | firm named, "Send me a code"; no personal data, no card form | 2: Send me a code, Decline to sign | none | clean |
| S2 code asked / wrong code | wrong code refused on the field ("That code is not right.", aria-invalid); emailed code confirms | 4 / 4: code box, Confirm code, Send a new code, Decline to sign | none | clean |
| S3 consent with its error / signing frame | Continue without the tick refused in words, no frame; tick opens the copy's signing stand-in in a frame (frame measured too) | 3: checkbox **20 × 20 (spacing exception)**, Continue to sign, Decline / 3: new-tab link **234 × 17 (inline exception)**, Decline, frame's Sign | none (page and frame) | clean |
| S4 pay step | request CLIENT_SIGNED; same link shows "2. Pay", the invoice number, CAD 250.00, one Pay; "You pay by card" (test mode) | 1: Pay CAD 250.00 | none | clean |
| S5 test payment page / after paying | Pay goes to the copy's own test payment page (same origin); "Pay (test card)" records one CARD payment of the full amount from the processor's event (the hook); the client returns to /money/pay/<token>/done on this copy | 2: Pay (test card), Decline (test card) / 0 | none | clean |
| S6 used | the link again: "has been used", nothing to press, no invoice number, no personal data | 0 | none | clean |
No page error during the walk.

## The measure (WCAG 2.2 SC 2.5.8 Target Size (Minimum))
Every visible, enabled target (links, buttons, inputs, selects, summary, ARIA widget roles, tabindex ≥ 0) in the page and in same-origin frames; a frame of another origin is named and fails the state (none on this walk). Each state's check line lists every target it measured. A target under 24 × 24 CSS px passes only by the SC's exceptions: **inline** (a link inside a line of text, e.g. "Open the signing page in a new tab if it does not show above.") or **spacing** (a 24 px circle on its centre meets no other target's box, and no other undersized target's circle; both tested). Native controls are measured as drawn. Each target passed by an exception is printed with its size (NOTE lines). Proof the measure is real, in the same run: two planted 20 × 20 px buttons side by side → both reported by id and size (FAIL as intended), on the page and again inside the signing frame; one planted 20 px button with clear space → not counted (the spacing exception); a planted 600 px box → sideways scroll reported, on the page and in the frame. The plants are removed before the walk goes on.

## Fresh review
Round 1 (fresh Opus reviewer on 1b2bb1e): Changes. Important: the records said "none under 24 px" while the checkbox passes by exception (fixed above). Minor, all fixed: spacing now tests the circle against boxes and circles both; frames of another origin are named and fail; every target is listed; the plants also run inside the frame; the return page's address is asserted. QA-923 verified by the reviewer from the code.

## Findings
**QA-924 · UX · Minor** (PL-13, WCAG 2.2 SC 2.5.8; lane guess: screens). The signing page's consent checkbox (`/sign/:token`, step 2; `[data-sign-state] form input[type=checkbox]`, `size-5` at `sign-page.tsx:235`) is 20 × 20 px at 375×812; AA is met only by the spacing exception. The Lead shapes the 24 px fix as its own row; this PR changes no screens code. Check: `tests/qa/check_qa924_consent_checkbox_size.ts` (FAIL today, 49/50).

**QA-923 · UX · Minor** (R1.61 J-61 W5, FO-6j; lane guess: screens). Paid from the signing link, the client comes back to "This payment link no longer shows an invoice. If you have just paid by card, your receipt comes by email…" rather than "The invoice is settled, so this link now closes…". The return page trusts the tab only after `markStarted` (contract.ts:59), called only by the pay link's own page (pay-page.tsx:90); the signing page's Pay skips it. The money is right. Check: `tests/qa/check_qa923_sign_pay_return_words.ts` (FAIL today, 49/50); PL-13's check prints a NOTE for it and stays green.

## Could not test
* **The processor's own hosted page in test mode** (Stripe Checkout with a test key): this copy has no test key, so the card rail is the copy's fake (FO-7c2b part 2), which stands in for it. Stripe's page is Stripe's, outside our code; asked as a question below.
* Real phones (iOS Safari, Android Chrome) and 200% zoom: Chromium emulation only.
* The firm with no card (offline words) at 375 is FO-6j's own check (`check_fo6j_pay_step_browser.ts`, 375/1024/1440), not repeated.

## Questions for the tech lead (answered by Lead 70 on #6024, comment 7518692022)
Answers: (1) the fake card rail is enough for PL-13; Stripe's hosted page is outside our WCAG scope and the keyed Stripe walks run in the nightly (P-928). (2) log the checkbox as a Minor (QA-924), change no screens code; the Lead shapes the fix as its own row.

1. Is PL-13's "payment provider's test mode" met by the copy's fake card rail, or should a run with a Stripe **test** key (on CI or the Mac) also walk Stripe's hosted Checkout at 375? If the latter, it needs a test key where it runs; this copy has none and asks for none.
2. PL-13 says "targets ≥ 24 px". The consent checkbox is 20 × 20 px and passes WCAG 2.2 AA only by SC 2.5.8's spacing exception (its label is not counted as its target). Is the WCAG reading enough, or should it be 24 px outright (a one-line `size-6` in `sign-page.tsx:235`, a screens item)? Recommendation: make it 24 px; a phone thumb is the user here, and the change is tiny. Not logged as a bug, since WCAG 2.2 AA is met.

## Suggestions
* Call `markStarted` from the signing page's Pay too (fixes QA-923). *Needed for the proof* · *Capability*.
* Make the consent checkbox 24 × 24 px (QA-924; the Lead's own row). *Needed for the proof* · *Capability*.
* Add PL-13's check to the pack of R1.61 so the phone size stays guarded. *Later* · *Scaffolding*.

## How to run
`zsh studio/tools/isolated.sh qa_pl13 4471 start --ttl 30 PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh qa_pl13 4471 stop' EXIT && npx tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pl13_pay_sign_mobile_browser.ts 4471 xr_studio_qa_pl13` (from `prototype/`). Runs (after the fresh review's round 1): 49/49 exit 0, 49/49 exit 0; QA-923 check 49/50 exit 1. Round 1 (46/46 twice) is in git history.
