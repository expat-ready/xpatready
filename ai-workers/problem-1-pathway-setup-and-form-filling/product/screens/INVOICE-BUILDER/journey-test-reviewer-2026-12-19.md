# Journey test: INVOICE-BUILDER (reviewer, 19 Dec 2026, head 7ee662e6ef)

Isolated copy on :4771 (`xr_studio_invbuild`, PLATFORM_IDENTITY=local, fake card rail). Sample firm, Owner `user-R`. Headless Playwright was driven only by clicks and typing. The database was read after each journey.

## Journeys
1. **Main path (Owner):** start an invoice for Client B with typed lines, issue it and get paid.
   * Steps: Invoices → New invoice → type a name → pick the client → CAD → Start draft → add a Fee → add a Government fee → Issue invoice… → Copy pay link → the client pays → Paid.
   * Held: one draft; the lines exactly as typed; INV-number taken at issue; Paid with nothing due (row check B3, B4, B6).
2. **Alternate (Owner):** a signed retainer becomes an invoice.
   * Steps: retainer page → Make an invoice → the panel lists the rows → Start draft.
   * Held: only the row with an amount and no deposit is copied (DB: one FEE line of CAD 1,000.00). A second try gets "Nothing to bill…" and makes no draft.
3. **Keyboard only:** Tab to New invoice, Enter, type, Tab to a match, Enter, then Start draft.
   * Held, except that focus falls to the dialog after the pick (Nit 3 in review).
4. **Empty and none found:** "Type 2 letters", then "No client matches "Prospect…"". The prospect is never listed. Held.
5. **Error:** quantity "1.5" and amount "abc".
   * Held: words at each field, focus on the first one, nothing saved. Non-English text (相談 · استشارة) saved exactly.
6. **Wrong role:** Sales/Intake sees no New invoice, and the API answers 403 (B1). Held.
7. **Recovery:** a double click on Start draft makes one draft (B3). Escape on a dirty panel asks "Discard this new invoice?". Held.
8. **Unsigned retainer by URL:** the warning shows, but the "signed retainer" tick and Start draft stay live, then the server's 409 appears in its own words. Recovers, but the screen contradicts itself (Nit 2).
9. **Tax (firm registered, set for the walk and then restored):**
   * Taxable Fee 2 × 100.00: tax 26.00 (13 %). Unticked Fee: 0. Government fee: 0, no control, "Government fees are never taxed".
   * Totals shown match the database: 1,810.00 / 52.00 / 1,862.00. Held, but the row check does not prove it (Important 2).
10. **Across the boundary:** the draft goes to the issue dialog and Copy pay link, both unchanged. Held (B6).

## Replay
* `check_invoice_builder_browser.ts`: 19/19 twice, once with JOURNEY_STRICT=1. One run of three stopped waiting 60 s for the retainer page (cold first load, `check:185`).
* axe WCAG 2.2 A/AA: 0 serious on the panel and the draft (one contrast hit only during the button's animation).
* No sideways scroll at 390, 1024, 1440 and 1024 at 200 %.

## Data underneath
Each draft exists once. Lines and taxes are exactly as entered and computed by the server. The retainer's deposit row and no-amount row are not copied. The audit line `invoice.draft_created` is written by the server path (FO-7b; not changed here). Roles are enforced on the server (403, and EDIT from `reads/actions.ts:28`).

## Break it
* Double click: one draft.
* Second draft from the same retainer: refused.
* Wrong role by URL (`?retainer=` without the key): no panel.
* Long and non-English text: fine.
* Unsigned retainer by URL: refused in words.
* No Blocker. Minor findings: review Nit 1-3. Major findings: review Important 1-2.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1, 2 and 10 end at Paid by clicks |
| Next step obvious | ½ | The deposit row says "Request it as a deposit" with no way to do it; the unsigned-retainer panel contradicts itself |
| Plain words | ½ | Deposit words; "its fee rows become the first lines" when not all do |
| Feedback and state | 1 | Toasts, busy states, Searching…, field errors |
| Correct data | 1 | DB reads in journeys 1, 2 and 9 |
| Error recovery | 1 | Field errors with focus; server refusals in words |
| Accessibility and screen sizes | ½ | axe 0 serious, all widths; focus lost after the pick; no screen reader |
| Speed | ½ | Fast warm; one 60 s cold load of the retainer page |
| Visual quality | 1 | Team components; 1440 and 390 screenshots clean |
| Trust and sources | 1 | Server makes every figure ("worked out when the line is saved"); Sample labels; no AI |

**8/10, pass** (8 or more, no criterion at 0).

To raise it, most valuable first:
1. Trust-aware deposit words with a link (Important 1).
2. Focus to "Change" after the pick (Nit 3).
3. Disable the retainer tick on an unsigned retainer (Nit 2).

## Not tested
* A real screen reader.
* An intended user's own walk (D17 and D20 stay with the founder).
* The live Stripe rail.
