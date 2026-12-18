Title: screens: R1.80 UI-SHELL-POLISH UI-7 — Plan and billing as cards, one primary in the header, Payment card On file, invoices empty state

No migration; no shared contract changed. App code: `web/src/modules/platform/saas/billing-page.tsx` only. Tests: new `tests/check_ui7_billing_browser.ts`; `check_pf5s2_billing_browser.ts`, `check_billing_no_customer.ts`, `check_copy_c2_billing_words.ts` follow the page (the one filled button now in the header, the hint words per role, the new purpose line).

**Needed #7631 (UI-1a, the shell tokens and `PageScaffold`'s phone layout, G1)**, now on main: b4c455796a merges origin/main d0aa6e7a1e once (no conflict; Lead 21 asked for it, as for #7763).

Duplicate check: brief W2-3 (Lead 20) names this branch as the only owner of `billing-page.tsx` for UI-7. Settled there: the crumb G8 belongs to UI-1b (the frame), group labels G14 to UI-3, and the button keeps "Manage plan and billing". Not touched: `plan-change-panel.tsx`, `address-panel.tsx` (UI-8b), the frame, `nav-config.ts`, `settings-menu.tsx`.

## Explainer
What changed: the Plan and billing page now looks like the mockup: a page header with the title, one purpose line and the page's only filled button (the Owner's "Manage plan and billing"); then four cards (plan, business address, sales tax numbers, invoices). The plan card says "Payment card: On file" or "Not on file" and shows a seats meter. With no invoices, the invoices card shows a proper empty state.
Why: R1.80 UI-SHELL-POLISH, row UI-7 (concept §2.3, §7, §8 row UI-7, §13 G15; founder look-OK P-1078; P-1059). Film 1 path (P-1107): FILM-BILLING-WALK films this page.
What could break: (1) The Owner's separate "Update card or pay" button is gone where a card is on file and nothing is owed (G15): Manage plan and billing changes the card there. With no card, or something owed, it is still on the page, outlined, so FILM-BILLING-WALK's `[data-stripe=card]` is found. (2) The invoices read still starts with the page (not after the plan read). (3) Only words the billing read has; the first invoice's date is said only where it is known (trial with a card on file, or a renewing plan not set to cancel), never guessed (FILM-1-READY line 22).

## What and why
* **Header** (`PageScaffold`): "Plan and billing", purpose line "Your plan, seats, business address and invoices. Prices are in Canadian dollars, plus tax.", and the one primary: the Owner's Manage plan and billing (card icon), an Admin's card button. Loading, refused and no-view states keep the header.
* **Cards** (§2.3, P-1059 level 2): white, 1 px border, 12 px corners, 24 px inside (16 on a phone), 18 px / 600 headings, 24 px apart (16 on a phone). Tax numbers are wrapped in the card look without touching their own file.
* **Plan card:** status chip with an icon and the word (never colour alone); trial line; Change plan and (when owed) the Owner's outlined card button at the card's top right; Dates, Seats with a meter, Payment card On file / Not on file (no claim when Stripe is unreachable); the hint under it says what the payment-provider button does, in this tab, and that the person comes back.
* **Invoices:** empty state with an icon, "No invoices yet." and one line.
* **Crumb:** unchanged ("Settings › Plan and billing"); G8's parents-only trail is the frame's (UI-1b).

## After #7631 merged (head b4c455796a, isolated copies, US$0, live AI off)
* `check_ui7_billing_browser.ts` **19/19, exit 0**; `check_pf5s2_billing_browser.ts` 55/55, exit 0; `check_billing_no_customer.ts` exit 0; `check_copy_c2_billing_words.ts` exit 0.
* `bash product/tools/run-suites.sh --changed origin/main..HEAD --direct`: 13 chosen, **12 PASS**, 1 quarantined (`check_screen01_api.ts`, P-205), exit 0.
* On main (d0aa6e7a1e) the same check is 5/19, exit 1: the screenshot test fails on main.

## Checks and results (before the merge)
`tests/check_ui7_billing_browser.ts` (isolated copy `screens_ui7` on 4451, Sample firm's Owner, recording on; the billing read rewritten in the browser for B3's two states; no Stripe call):

| Where | Result |
| --- | --- |
| fedaa11a3e (before review r1) | 14/15, exit 1: only "B1 at 390 the one filled button is the header's first full-width row" (183 px wide; UI-1a's G1) |
| after review r1's fixes + #7631 at 7984455df2 (scratch merge, not pushed) | **19/19, exit 0** (adds: the Owner overdue and on payment hold keeps "Update card or pay" outlined; the no-card note; no empty tax card where tax numbers are not asked) |

Also, after review r1's fixes: `check_billing_no_customer.ts` 27/27, `check_copy_c2_billing_words.ts` 18/18 (exit 0). With #7631 merged in: `check_pf5s2_billing_browser.ts` 55/55 (exit 0).

(Resolved: the red this predicted, B1 at 390 until #7631, is gone on b4c455796a.)

US$0, live AI off, no model call, no Stripe call. Sample firm and Sample staff only.

## Review
Round 1 (fresh reviewer, 295025468f): Changes, 2 Important, 1 Nit; all fixed in the next commit, each with a check: **I-1** the tax card frame is drawn only where tax numbers are asked (a firm outside Canada got an empty box; the new check fails on the old code); **I-2** Owner overdue and on payment hold, each with a card on file, keep "Update card or pay" outlined beside Change plan and the header's one filled button (new checks); **N-1** the Owner's note names Manage plan and billing for the card only where no card button of its own is shown. Record: `product/qa/reviews/ui-shell-g-ui7-review-r1.md`.

FILM-BILLING-WALK (answered by Lead 21): the walk needs a firm with no card, the film's state, checked here (B1 "no card"); no fallback to another button; if the firm already has a card, the walk stops and says so.

## Before and after (1440 and 390, the Sample firm's Owner, recording on, card on file)
`product/screens/UI-SHELL-POLISH/design/build/ui-7/{before,after}-billing-{1440,390}.png`; before: main d0aa6e7a1e; after: b4c455796a. Side by side with `design/mockups/billing-{1440,390}.png`: the header (title, purpose line, the one filled button at the right; full width at 390), the four cards, Payment card On file, the seats meter match. Differences that are other rows': the side menu and settings menu (UI-2, UI-3), the crumb (G8, UI-1b), the button's words (kept "Manage plan and billing", settled), the sales tax card's inside (its own file, `tax-numbers-section.tsx`, not this lane's), the Sample firm's data (plan name, seats).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQ65NXhUUUPkuTtv3A
