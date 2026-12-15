# CP1-PORTAL-PAY: journey test, reviewer, round 3, 15 Dec 2026 (commit 4f57018660)

**Score 10/10.** It passes: no criterion is at 0, and no Important is open (`review.md`, Round 3).

* **Copy:** a fresh copy on :4439 (`xr_studio_runtime_pay5`, never :4400), with local sign-ins, live AI off and the fake card rail.
* **Data:** my own Sample family and 3 Sample invoices. Each draft was given its case by SQL, as the PR's check does.
* **Method:** a headless Playwright script acting like a person (focus, Enter, Tab), with API and SQL reads underneath. The script is in the reviewer scratchpad (`r3/probe.mts`) and is not committed.
* **Scope:** the round-3 diff only: the Pay error paths (404 when the invoice is really paid, 429) and the two server tidy-ups.

## Journeys (client signed in to the portal)
1. **Main path.** Home lists "Pay Invoice INV-…" with the amount due. Pay opens the no-login pay page. The builder's `PAYB B1`–`B4` were re-run on :4439 and passed. **Held.**
2. **Error: the invoice was paid after Home loaded (375 px).**
   - Staff pay the invoice in full, then the client presses Enter on Pay. The row goes.
   - The To do section says "Invoice INV-0021 can't be paid here now: it may be paid already. Your to-dos are up to date.", and focus is on that message.
   - Tab goes next to the following Pay button.
   - The same again for INV-0022: the message names the new invoice, and focus moves to it again.
   - **Held** (it failed in round 2).
3. **The same at 1440 px** (INV-0023): message and focus as in journey 2, and Tab goes next to the following to-do. **Held.**
4. **Error: too many tries (429).** "Too many tries just now. Wait a minute and try again." shows and takes focus (`PAYB B1b`). **Held** (it had the wrong words in round 2).
5. **Error: server failure (500).** "Check your connection…" shows and takes focus (`PAYB B1b`). **Held.**
6. **Underneath.**
   - The staff pay link still ends the portal link, and the audit line is unchanged (`check_cp1_portal_pay`, 25/25).
   - A lost turn write is now logged as `card_pay_page_turn_lost`. That was read in the code; one process cannot produce it.

## Replayed checks
* axe WCAG 2.2 A/AA in the gone state at 375 and 1440 px: 0 violations.
* `scrollWidth` equals the viewport width, so there is no sideways scroll.
* No page errors.
* `check_cp1_portal_pay_browser` 14/14 and `check_cp1_portal_pay` 25/25 on :4439.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Pay opens the pay page (B2, B3) |
| Next step obvious | 1 | "Pay Invoice INV-…" with the amount due; after a gone, Tab lands on the next Pay |
| Plain words | 1 | Separate words for paid already, too many tries and connection |
| Feedback and state | 1 | `aria-busy` while busy; a `role=status` message names the invoice that went |
| Correct data | 1 | 25/25: walls, one audit line, no raw token, and the staff re-link ends the portal link |
| Error recovery | 1 | 404, 429 and 500 each say what to do next, and focus is kept (journeys 2–5) |
| Accessibility and screen sizes | 1 | 44 px button at 375 px; axe clean in the gone state; focus never on `BODY` |
| Speed | 1 | The message is shown and focused within the 0.8 s wait (probe) |
| Visual quality | 1 | Uses the team's `Button` and message styles, unchanged from round 2 |
| Trust and sources | 1 | A paid invoice is now named when it leaves the list; the Sample banner is shown |

## Not tested
* A real screen reader.
* Real Stripe (only the fake rail was used).
* Two API processes: R2-3 is a log only, and that question stays on the Lead's register.
* An intended user's unaided walk: D17 (an intended user's unaided first try) and D20 (the founder's own walk-through) stay with the founder.
