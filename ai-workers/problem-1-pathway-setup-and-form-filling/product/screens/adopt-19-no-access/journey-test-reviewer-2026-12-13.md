# ADOPT-19 journey test, reviewer, 13 Dec 2026 (e8780e1, then c65935f4f6; isolated copy :4448)

These journeys were walked by a scripted headless browser with Playwright on my own copy. My script is outside the repository; screenshots are in my scratchpad.
Sample firms only, live AI off, US$0.

## Journeys (main path first)
1. **Read only at Invoices** (goal: "see the invoices"). Opens /money/invoices by its address. Expected: the shared state
   names the missing permission and gives a way home. Result: "You don't have access to this · It needs the "Invoice: list"
   permission. Ask your firm's Owner or Admin. · Go to your home", 604 ms. Held.
2. **Read only at Payments, 1024 px**: "Invoice: show", no sideways scroll. Held.
3. **Read only at Trust, 200% zoom (720 css px at scale 2)**: state readable, no sideways scroll. Held.
4. **Keyboard only** (the builder's check, rerun): Tab reaches "Go to your home", and Enter lands on /home. Held.
5. **Billing and finance at Bookings calendar**: "Booking: list" plus "Your own bookings open from their links." Held.
6. **Billing and finance at Timings**: "Booking event type: list"; axe: 0 violations of any impact on main. Held.
7. **Wrong role by URL, the boundary**: Case Officer at /money/to-move. The page refuses and the API answers 403 (FO-7s3b-2 T1
   passes, so the server rule is unchanged). Held.
8. **Firm with trust Unanswered** (sample-solo Owner, user-S) at /money/trust, /money/to-move and /money/monthly-check.
   Expected (FO-7s BR-1): "not available", no trust word. Result: "Trust is turned off for your firm · Your firm's plan
   or settings do not include it. Ask your firm's Owner or Admin if you need it." on all three. **Failed** (review I1):
   a trust word shows, the reason given is false, and the Owner is told to ask the Owner. **On c65935f4f6: held.** The
   title is "This page is not available for your firm." with no trust word (to-move T8, ledger DW8, monthly B6 all pass).
   The body still tells the Owner to ask the Owner or Admin (½ below).
9. **Owner on the same three refused pages** (builder's check): no NoAccess state shows. Held.

## Data underneath
No writes in these journeys. The server rules are unchanged: to-move's route still answers 403 to a Case Officer, and
the roles' keys (from /api/platform/roles) match the PR's Question exactly.

## Break it
Wrong role by URL (journeys 5 to 7) held. Reload shows the same state. A non-English or long name is not applicable (no
input). Two tabs and duplicates are not applicable (no writes).

## Score (0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Each refused person learns why and leaves (journeys 1 to 6) |
| Next step obvious | ½ | Home link clear; on trust-off the Owner is told to ask the Owner (journey 8) |
| Plain words | ½ | "Booking event type: list" is the Roles page's label (row's rule), not business words |
| Feedback and state | 1 | One state, one title on every page |
| Correct data | 1 | No writes; server 403 unchanged |
| Error recovery | 1 | "Go to your home" by mouse and keyboard |
| Accessibility and sizes | 1 | axe 0 serious; 375/1024/1440/200% no sideways scroll |
| Speed | 1 | 604 ms to the state |
| Visual quality | 1 | Screenshots j1, j2, j1c: team card and button, clean |
| Trust and sources | 1 | At c65935f no trust word while trust is off (BR-1); was ½ at e8780e1 |

**Score: 9 / 10 at c65935f4f6, no 0: pass** (8.5 at e8780e1). Fixes that would raise the low criteria, most valuable
first: (1) a trust-off body that does not tell the Owner to ask the Owner; (2) name the permission in after-action
refusals (review N3).

## Not tested
A real screen reader; an intended user's unaided walk (D17 and D20 stay with the founder); the inline NoAccess in the New
booking dialog (needs a failed types load).
