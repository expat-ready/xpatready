# Journey test (reviewer role): FO-7c part 5 (card payments through the firm's own account), Getting paid › Card payments, reading the account on return and "Check again"

PR branch `claude/busy-fermi-9l97oq`, head `168eca2c78c52ddac154fb32f8f25f213323df50`. My own isolated copy `rv57` on :4481 (`PLATFORM_IDENTITY=local`, fake rail; never :4400). I walked the page with my own headless Playwright script, kept in the session scratchpad, not in the repository. Screenshots are in the scratchpad too. The review is `review-part5.md`.

## Journeys (persona · goal · expected)
1. **Main path.** The Owner comes back from Stripe set-up (`?account=return`) with a seeded Pending account. Goal: "Can my clients pay by card yet?" Expected: the page reads Stripe once and shows Active in words, with one audit line by the Owner.
2. **Alternate.** The Owner opens the page while Pending and presses "Check again" using the keyboard only. Expected: the button can be reached and Active is shown.
3. **Recovery: double click** on Check again. Expected: one read and one audit line.
4. **Error.** Stripe cannot read the account (502) on return. Expected: the page's own read-failed words, the status kept as Pending, and Check again still offered; pressing it later recovers.
5. **Wrong role.** A case officer opens the page and POSTs to the check by URL. Expected: "Only the Owner manages card payments" and 403.
6. **Recovery: reload** after the return. Expected: no second check (the `?account=` query is dropped).
7. **Other states.** Restricted with charges on, Restricted with charges off, Not connected. Expected: Check again only where Stripe may still change the state.
8. **Screen sizes and accessibility.** 400, 1024 and 1440 px on Pending: no sideways scroll and axe 0 serious.
9. **Boundary.** The j_57 journey (R1.57) runs W1 through the check, then pay link → pay page → payments, on the fake rail.

## What happened
| # | Result | Evidence |
|---|---|---|
| 1 | Held. 472 ms to words. "Clients can pay invoices by card. Money goes to your own Stripe account." 1 check request. DB status ACTIVE. 1 new line with `check=owner`. The address dropped `?account=` | walk J1, `j1-return.png` |
| 2 | Held. Tab reaches Check again and Enter gives Active. **Focus then falls to BODY** because the button disappears, and nothing is announced (review N1) | walk J2 |
| 3 | Held. Two clicks → 1 request, 1 audit line | walk J3 |
| 4 | Held. The Stripe notice, "Stripe is checking your details.", Continue set-up, Check again, and the red "Card payments could not be read just now. Nothing has changed. Try again in a minute." No server text shown. Check again after unblocking → Active, and the error is gone. The two timings on one screen ("in a few minutes" and "in a minute") read slightly mixed | walk J4, `j4-failed.png` |
| 5 | Held. "Only the Owner manages card payments." POST → 403 | walk J5 |
| 6 | Held. Still 1 check after reload | walk J6 |
| 7 | Held. Restricted with charges on: "Stripe needs more details…", Update details on Stripe + Check again. Restricted with charges off: the break words, Reconnect + Check again. Not connected: no Check again (builder S7) | walk J8 |
| 8 | Held. 400/1024/1440 px: no sideways scroll, axe 0 serious or critical. At 400 px the two buttons sit side by side and nothing is cut off | walk W400-W1440, `w400-pending.png` |
| 9 | Held on the fake rail. j_57 `J57_RAIL=fake` gave 27/29. The 2 failing lines are the Stripe-only W1 and W4 lines (keyed proof waits for walks-stripe.yml) | j_57 run on rv57 |

Data underneath: the scratch check `check_fo7c_card_payments.ts` gave 53/53 on the exact head. It covers: one line by the Owner with before and after; the same state → no line; RailAccountGone → 502 with no change and no account id; a break by check → one email per Owner, then nothing on a repeat; Disconnected is not read.

Console: one error, "Failed to load resource: 502", from my own stubbed 502 in journey 4 (expected). No page errors.

## Break-it pass (15 min)
Double click (J3), reload mid-flow (J6), wrong role by URL (J5), a body on the POST (422) and another content type (415) (scratch check), and a gone account (J4 and the scratch check). Two tabs pressing Check at once are serialised by the firm's advisory lock and the second sees "no change" (read in code, `account.ts:76`, `:204`). Nothing broke. Severity of what I found: Minor (N1).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1, J2 reach Active from Stripe's read |
| Next step obvious | 1 | Check again next to Continue set-up; the return words point to it |
| Plain words | ½ | Clear words, but "use Check again in a few minutes" and "Try again in a minute" appear together (J4) |
| Feedback and state | ½ | The button shows busy, but the result is not announced and focus is lost (N1) |
| Correct data | 1 | 1 line by the Owner, idempotent, firm-scoped (J1, J3, scratch check) |
| Error recovery | 1 | J4: the stored status is kept and Check again recovers |
| Accessibility and screen sizes | ½ | axe 0 serious at 3 widths, keyboard reaches the button; focus drops to body afterwards (N1) |
| Speed | 1 | 472 ms with the check on the fake rail (real Stripe latency not measured) |
| Visual quality | 1 | Outline secondary button beside the primary, aligned at 400 and 1440 px |
| Trust and sources | 1 | The status comes from the processor's own read; no AI; no Sample value shown |
| **Total** | **8.5 / 10** | **Pass (8 or more, no 0)** |

Fixes that would raise the low criteria, most valuable first: (1) move focus to the status line, or make it `role="status"`, after Check again (N1). (2) Use one timing phrase in the return notice and the error.

## Not tested
- A real Stripe test-mode read (no key on this copy; walks-stripe.yml after merge).
- A real screen reader.
- An intended user's unaided walk (D17/D20 stay with the founder).
- `JOURNEY_STRICT=1` timings through `acceptance/lib/browser.ts`: I timed with my own script instead.
- A visible (headed) browser: none is available in this session, so I walked headless with screenshots.
