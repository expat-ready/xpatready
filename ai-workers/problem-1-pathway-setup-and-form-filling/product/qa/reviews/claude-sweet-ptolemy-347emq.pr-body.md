Title: qa: capability PL-13 — the client's signing link and pay step pass at 375×812 (no sideways scroll, no target under 24 px outside WCAG 2.5.8's exceptions); QA-923, QA-924 UX Minor

`/qa capability PL-13` for the tech lead (BACKLOG PL-13 (G13) CLIENT-PAY-SIGN-MOBILE; P-944; EXPERIENCE WCAG 2.2 AA; P-960 (9); skill journey-test). Tested on main 61c5ced20 on one isolated copy (never :4400). Tests only plus records; no app code. Live AI off, US$0; no key used (this copy has no Stripe key and asks for none). Report: `product/qa/reports/2026-12-08-capability-pl13.md`.

## Explainer
What changed: a new phone-size check `prototype/studio/tests/check_pl13_pay_sign_mobile_browser.ts` walks the client's emailed signing link at 375×812 (touch, taps): code (wrong code refused, emailed code confirms), consent (refused without the tick), Sign in the frame, the same link's "2. Pay" step, Pay to the copy's test payment page, "Pay (test card)", and the used link. At each of 9 states: no sideways scroll (page and frame), no target under 24 × 24 px outside WCAG 2.2 SC 2.5.8's inline and spacing exceptions (every target listed; each one passed by an exception printed with its size), axe-core WCAG 2.2 AA clean. A failing case is shown in the same run, on the page and inside the signing frame: planted 20 × 20 px buttons side by side fail the target measure by id and size; a planted 600 px box fails the scroll check.
Why: PL-13's done-when ("journey passes at 375×812, no sideways scroll, targets ≥ 24 px").
What could break: nothing in the app; the check writes Sample rows on its own isolated copy only.

## Done when; stop after 3 tries on any failing step
Done when: the PL-13 check passes at 375×812 (it does: 49/49 exit 0, twice), with no sideways scroll and every target ≥ 24 px, and a 20 px target fails the check (it does). Said plainly: two targets are under 24 px and pass only by SC 2.5.8's exceptions: the consent checkbox, 20 × 20 (spacing), and "Open the signing page in a new tab", 234 × 17 (inline). Read literally, "≥ 24 px" is not met by the checkbox: QA-924. Bugs found go to `qa/BUGS.md` (QA-923).

## Results
* PL-13 check: 49/49 exit 0, then 49/49 exit 0 (same copy, two runs).
* Targets measured per state, each named in its check line: 2, 4, 4, 3, 3 (page + signing frame), 1, 2, 0 (return page), 0 (used page). None under 24 px except the two exceptions above.
* **QA-923 (UX · Minor, screens):** paid from the signing link, the client returns to "This payment link no longer shows an invoice." instead of "The invoice is settled…": the signing page's Pay never calls `markStarted` (only `pay-page.tsx:90` does). The money is right (one CARD payment of the full amount, from the processor's event). Check `tests/qa/check_qa923_sign_pay_return_words.ts`: 49/50 exit 1 (fails today, as it should). PL-13's own check prints a NOTE for it and stays green.
* **QA-924 (UX · Minor, screens; Lead 70's answer, comment 7518692022):** the consent checkbox on `/sign/:token` step 2 (`[data-sign-state] form input[type=checkbox]`, `size-5` at `sign-page.tsx:235`) is 20 × 20 px at 375×812, AA only by SC 2.5.8's spacing exception. No screens code here; the Lead shapes the fix as its own row. Check `tests/qa/check_qa924_consent_checkbox_size.ts`: 49/50 exit 1 (fails today, as it should); PL-13's check prints a NOTE and stays green (run-suites.sh --only: 49/49 twice).
* Bugs: 0 Blocker · 0 Critical · 0 Major · 2 Minor.

Test mode, said: the card rail is the copy's own fake (FO-7c2b part 2, `PLATFORM_ENVIRONMENT=local`, no key), standing in for the processor's hosted page; the browser refuses stripe.com. Stand-ins (as J-61 and FO-6cs): payment settings, an ACTIVE connected account, the prospect, lead and conflict check written by SQL.

Not tested: Stripe's own hosted Checkout with a test key (no key here; question below), real phones, 200% zoom, the shared demo :4400.

Answered by Lead 70 (comment 7518692022): (1) the fake card rail is enough; (2) log the checkbox (QA-924), no screens code. The questions as asked:

Question for the tech lead: is "the payment provider's test mode" met by the copy's fake card rail, or should a run with a Stripe **test** key (CI or the Mac) also walk Stripe's hosted Checkout at 375? Recommendation: the fake rail is enough for PL-13 (Stripe's page is outside our code); a test-key walk only if you want it for the pitch.

Question for the tech lead (2): the consent checkbox is 20 × 20 px and meets WCAG 2.2 AA only by SC 2.5.8's spacing exception. Is that enough for PL-13's "targets ≥ 24 px", or should it be 24 px outright (`size-6` at `sign-page.tsx:235`, a screens item)? Recommendation: 24 px outright; tiny change, phone users.

## Fresh review
Round 1 (fresh Opus reviewer, 1b2bb1e98aa22ac72ecef25311676987268a3c84): Changes. I1 (Important) the records said "none under 24 px" while the checkbox passes by exception: fixed in the report and this body, and the check now prints every target and each exception. Minor, all fixed in the check: spacing tests circle-vs-box and circle-vs-circle both; frames of another origin are named and fail the state; plants also run inside the signing frame; the return page's address (/money/pay/<token>/done) is asserted. Round 2 reviews the new head.

## Checks
Run (from `prototype/`): `zsh studio/tools/isolated.sh qa_pl13 4471 start --ttl 30 PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh qa_pl13 4471 stop' EXIT && npx tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pl13_pay_sign_mobile_browser.ts 4471 xr_studio_qa_pl13`. eslint on both new files: clean. After the PR opened, `pr-suites` part 1 refused the check's usage line (it had `--ttl`, a `trap` and `npx tsx --tsconfig`; run-suites.sh wants `isolated.sh <name> <port> start KEY=V && tsx studio/tests/<file>`): the line now has that form (comment only), and `bash product/tools/run-suites.sh --only check_pl13_pay_sign_mobile_browser.ts` passes locally (49/49, 38 s). A fresh whole-head reviewer approved c79499a (no Blocker or Important); its Minors 1-3 are fixed after it: the QA-923 row's count (49/50), S5 now waits for the return page to leave its loading state before reading its words (a slow-runner flake), and the spacing pass case asserts the planted button is measured and listed as passed by spacing. run-suites.sh --only: 49/49 twice (37 s each). Cost: US$0; live AI off.
Docs read: WCAG 2.2 SC 2.5.8 Target Size (Minimum) (its inline and spacing exceptions, as measured); no new library API.

Changes: the three checks (tests only), `tests/qa/README.md` index lines, `qa/BUGS.md` QA-923 and QA-924, the report. Screenshots were looked at and not committed (images left the tree, BUGS.md header).

Duplicate check: no open PR names PL-13 (search: PL-1, PL-3, PL-15, PL-19 are other rows); QA-923 appears in no PR and is the next number after QA-922 on main.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovKK74aLGFX7ac7ErV
