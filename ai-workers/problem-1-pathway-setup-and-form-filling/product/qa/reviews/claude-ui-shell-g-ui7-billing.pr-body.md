Title: screens: R1.80 UI-SHELL-POLISH UI-7 — Plan and billing as cards, one primary in the header, Payment card On file, invoices empty state

No migration; no shared contract changed. App code: `web/src/modules/platform/saas/billing-page.tsx` only. Tests: new `tests/check_ui7_billing_browser.ts`; `check_pf5s2_billing_browser.ts`, `check_billing_no_customer.ts`, `check_copy_c2_billing_words.ts` follow the page (the one filled button now in the header, the hint words per role, the new purpose line).

**Depends on #7631 (UI-1a, the shell tokens and `PageScaffold`'s phone layout, G1).** On this head alone the check is 14/15: at 390 the header's primary is not a full-width row (UI-1a's G1). With #7631 merged in (a local scratch merge, never pushed) it is 15/15. The shots wait for #7631 on main (brief W2-3); see Before and after.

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

## Checks and results
`tests/check_ui7_billing_browser.ts` (isolated copy `screens_ui7` on 4451, Sample firm's Owner, recording on; the billing read rewritten in the browser for B3's two states; no Stripe call):

| Where | Result |
| --- | --- |
| fedaa11a3e (before review r1) | 14/15, exit 1: only "B1 at 390 the one filled button is the header's first full-width row" (183 px wide; UI-1a's G1) |
| after review r1's fixes + #7631 at 7984455df2 (scratch merge, not pushed) | **19/19, exit 0** (adds: the Owner overdue and on payment hold keeps "Update card or pay" outlined; the no-card note; no empty tax card where tax numbers are not asked) |

Also, after review r1's fixes: `check_billing_no_customer.ts` 27/27, `check_copy_c2_billing_words.ts` 18/18 (exit 0). With #7631 merged in: `check_pf5s2_billing_browser.ts` 55/55 (exit 0).

Known red: `pr-suites` runs `check_ui7_billing_browser.ts`, which fails B1 at 390 until #7631 is on main (cause: UI-1a's G1 phone layout of `PageScaffold`).

US$0, live AI off, no model call, no Stripe call. Sample firm and Sample staff only.

## Review
Round 1 (fresh reviewer, 295025468f): Changes, 2 Important, 1 Nit; all fixed in the next commit, each with a check: **I-1** the tax card frame is drawn only where tax numbers are asked (a firm outside Canada got an empty box; the new check fails on the old code); **I-2** Owner overdue and on payment hold, each with a card on file, keep "Update card or pay" outlined beside Change plan and the header's one filled button (new checks); **N-1** the Owner's note names Manage plan and billing for the card only where no card button of its own is shown. Record: `product/qa/reviews/ui-shell-g-ui7-review-r1.md`.

Question for the tech lead (from the review): a FILM-BILLING-WALK rerun on a staging firm that already has a card and owes nothing finds no `[data-stripe=card]` (G15, by design). It needs a no-card firm (the film's state, checked here) or a fallback to `[data-stripe=portal]`.

## Before and after
Pending: taken once #7631 is on main (brief W2-3), at 1440 and 390, side by side with `design/mockups/billing-{1440,390}.png`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQ65NXhUUUPkuTtv3A
