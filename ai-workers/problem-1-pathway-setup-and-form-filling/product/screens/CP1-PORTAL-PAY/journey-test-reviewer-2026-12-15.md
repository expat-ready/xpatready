# CP1-PORTAL-PAY: journey test, reviewer, 15 Dec 2026 (commit 2ef1d0c343)

Reviewer copy on :4436 (`xr_studio_rvpay`, runtime ports, never :4400), local sign-ins, live AI off, fake card rail.
Data: CP1-STILLNEEDED's Sample family. Sample invoices were issued through FO-7b's routes; each draft got its case by SQL, as the PR's check does (PR Question 1).
The walk was a Playwright script driving the browser headless, like a person: click, Tab, Enter, Back, reload. Scripts are in the reviewer's scratchpad and not committed.
**Score 8/10. Pass on the number, no criterion at 0, but Finding 1 of `review.md` is open.**

## Journeys (client, signed in to the portal; the main path first)
1. **Main path.** Client A sees "Pay Invoice INV-0008 · Amount due CAD 1,385.00 · To pay · Due 28 Dec 2026" under To do. Tab reaches it, Enter opens `/money/pay/<token>`, and the page shows INV-0008 and CAD 1,385.00 (the same as the emailed link). **Held.** About 1.0 s from Enter to the rendered pay page.
2. **Alternate: two invoices.** Both rows show with their own amounts (CAD 1,385.00 and CAD 250.50). **Held.**
3. **Alternate: email then portal then email.** The emailed link's page expires once the portal's page is made. A second email Pay hands back the same expired page, and a second portal Pay does the same. No page takes a card for up to 10 minutes. **Failed:** `review.md` Finding 1, reproduced on the fake rail.
4. **Error: stale to-do.** The invoice was paid by hand after Home loaded; the client then pressed Pay.
   - The alert "We couldn't open the payment page. It may be paid already. Refresh your to-dos and try again." shows. **Held.**
   - The paid row stays with its old amount until a reload (Finding 5), and focus drops to the page body (Finding 4).
5. **Recovery: Back after Pay.** The button reads "Pay Invoice …" and is enabled; it is not stuck on "Opening…". **Held.**
6. **Recovery: double click.** One link was made (1 audit line), and the opened page works (200). **Held.**
7. **Wrong role or wrong person by URL.** These all give the one 404 or a 401, with nothing written:
   - another person's invoice on Client A's own case;
   - Client B's session with Client A's to-do id, under either case id;
   - a staff token on the portal's door (401);
   - no session (401).
   **Held.**
8. **Across the boundary.** Staff re-issue the emailed link after portal issues, and the portal link still opens. The firm goes on payment hold: no payment to-do, and the door gives 404. **Held.**

## Replayed checks
* axe WCAG 2.2 A/AA on Home with payment to-dos at 400, 1024 and 1440 px: 0 violations.
* No sideways scroll at 400, 1024 and 1440 px, or at 200% zoom (720 px viewport at 2×).
* Keyboard-only main path: done. The focus ring is the team `Button`'s 3 px ring.
* Home settled in 585–720 ms.
* Console: one error, the expected 404 resource line in journey 4. No page errors.
* Screenshots: home at 400, 1024 and 1440 px, at 200% zoom, the pay page at 1024 px, after Back, and the stale state (reviewer scratchpad).
* The builder's `check_cp1_portal_pay.ts` passes 19/19 on my copy.

## Data underneath
* One `invoice.portal_pay_link_made` line per issue, actor `person:<personId>`.
* `portal_pay_token_hash` is the SHA-256 of the newest portal token; `pay_link_token_hash` is unchanged.
* Five parallel issues leave exactly one live portal token.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | ½ | The main path works; journey 3 cannot take a card (Finding 1) |
| Next step obvious | 1 | "Pay Invoice INV-…" with the amount due on the row |
| Plain words | 1 | "To pay", "Amount due CAD 1,385.00", the failure sentence |
| Feedback and state | ½ | The busy button shows the "disabled" look (no `aria-busy`); the stale row stays (Findings 4, 5) |
| Correct data | 1 | The same number, amount and currency as the email; hash only; one audit line |
| Error recovery | ½ | One message for every cause, no refetch, focus lost (Findings 4, 5) |
| Accessibility and screen sizes | ½ | axe clean, no scroll; Pay is 36 px, under UXL-09's 44 px (Finding 3); focus lost |
| Speed | 1 | Home about 0.6 s; Pay to the pay page about 1.0 s |
| Visual quality | 1 | Team card and `Button`; the amount is clear |
| Trust and sources | 1 | Sample banner; the same no-login page as the email; no AI |

**8/10.** To raise it, most valuable first:
1. Finding 1 (task completed, error recovery).
2. Finding 4 (focus kept on a failed Pay; `aria-busy`).
3. Finding 3 (44 px at 375 px).
4. Finding 5 (refetch on a 404).

## Not tested
A real screen reader; real Stripe; an intended user's unaided walk (D17, D20 stay with the founder); the 375 px height measured live (taken from code, `controls.tsx:29` `h-9`, and the breaker's 157×36).
