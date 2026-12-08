Title: qa: capability PL-13 — the client's signing link and pay step pass at 375×812 (no sideways scroll, every target ≥ 24 px); QA-923 UX Minor

`/qa capability PL-13` for the tech lead (BACKLOG PL-13 (G13) CLIENT-PAY-SIGN-MOBILE; P-944; EXPERIENCE WCAG 2.2 AA; P-960 (9); skill journey-test). Tested on main 61c5ced20 on one isolated copy (never :4400). Tests only plus records; no app code. Live AI off, US$0; no key used (this copy has no Stripe key and asks for none). Report: `product/qa/reports/2026-12-08-capability-pl13.md`.

## Explainer
What changed: a new phone-size check `prototype/studio/tests/check_pl13_pay_sign_mobile_browser.ts` walks the client's emailed signing link at 375×812 (touch, taps): code (wrong code refused, emailed code confirms), consent (refused without the tick), Sign in the frame, the same link's "2. Pay" step, Pay to the copy's test payment page, "Pay (test card)", and the used link. At each of 9 states: no sideways scroll (page and frame), every target ≥ 24 × 24 px (WCAG 2.2 SC 2.5.8, with its inline and spacing exceptions), axe-core WCAG 2.2 AA clean. A failing case is shown in the same run: two planted 20 × 20 px buttons side by side fail the target measure by id and size; a planted 600 px box fails the scroll check.
Why: PL-13's done-when ("journey passes at 375×812, no sideways scroll, targets ≥ 24 px").
What could break: nothing in the app; the check writes Sample rows on its own isolated copy only.

## Done when; stop after 3 tries on any failing step
Done when: the PL-13 check passes at 375×812 (it does: 46/46 exit 0, twice), with no sideways scroll and every target ≥ 24 px, and a 20 px target fails the check (it does). Bugs found go to `qa/BUGS.md` (QA-923).

## Results
* PL-13 check: 46/46 exit 0, then 46/46 exit 0 (same copy, two runs).
* Targets measured per state: 2, 4, 4, 3, 3 (page + signing frame), 1, 2, 0 (return page), 0 (used page); none under 24 px.
* **QA-923 (UX · Minor, screens):** paid from the signing link, the client returns to "This payment link no longer shows an invoice." instead of "The invoice is settled…": the signing page's Pay never calls `markStarted` (only `pay-page.tsx:90` does). The money is right (one CARD payment of the full amount, from the processor's event). Check `tests/qa/check_qa923_sign_pay_return_words.ts`: 46/47 exit 1 (fails today, as it should). PL-13's own check prints a NOTE for it and stays green.
* Bugs: 0 Blocker · 0 Critical · 0 Major · 1 Minor.

Test mode, said: the card rail is the copy's own fake (FO-7c2b part 2, `PLATFORM_ENVIRONMENT=local`, no key), standing in for the processor's hosted page; the browser refuses stripe.com. Stand-ins (as J-61 and FO-6cs): payment settings, an ACTIVE connected account, the prospect, lead and conflict check written by SQL.

Not tested: Stripe's own hosted Checkout with a test key (no key here; question below), real phones, 200% zoom, the shared demo :4400.

Question for the tech lead: is "the payment provider's test mode" met by the copy's fake card rail, or should a run with a Stripe **test** key (CI or the Mac) also walk Stripe's hosted Checkout at 375? Recommendation: the fake rail is enough for PL-13 (Stripe's page is outside our code); a test-key walk only if you want it for the pitch.

## Checks
Run (from `prototype/`): `zsh studio/tools/isolated.sh qa_pl13 4471 start --ttl 30 PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh qa_pl13 4471 stop' EXIT && npx tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pl13_pay_sign_mobile_browser.ts 4471 xr_studio_qa_pl13`. eslint on both new files: clean. Cost: US$0; live AI off.
Docs read: WCAG 2.2 SC 2.5.8 Target Size (Minimum) (its inline and spacing exceptions, as measured); no new library API.

Changes: the two checks (tests only), `tests/qa/README.md` index line, `qa/BUGS.md` QA-923, the report. Screenshots were looked at and not committed (images left the tree, BUGS.md header).

Duplicate check: no open PR names PL-13 (search: PL-1, PL-3, PL-15, PL-19 are other rows); QA-923 appears in no PR and is the next number after QA-922 on main.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovKK74aLGFX7ac7ErV
