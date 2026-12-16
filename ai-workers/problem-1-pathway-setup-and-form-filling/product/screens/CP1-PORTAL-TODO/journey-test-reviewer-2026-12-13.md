# Journey test: CP1-PORTAL-TODO (R1.62, client portal to-dos), reviewer, 13 Dec 2026

Head `c706e10f4eee9ecdcfe26f0065accce55ee85fc6`. Copies :4434 and :4435, never :4400. Sample family from `tests/runtime/cp1-family.ts`. US$0, live AI off.

## How it was walked
* A headless Playwright script, used like a person: open Home, read it, Tab, press Enter. It was not a visible browser: no headed display in this cloud session.
* Data checks went through the API.
* The builder's scripted journeys were rerun as the automated replay: 17/17, 14/14, and PF-4ps (the portal Home suite) 52/52.

## Journeys (persona: the signed-in client, Client A)
1. **Main path: see what I still have to do.**
   * Steps: the firm turns the case's portal on; refresh Home.
   * Expected: "To do", soonest due first, each card showing title, person, case, status and due day.
   * Result: **held**. First card "Fee payment receipt · Client A · C-2026-00008 · Visitor visa · To send · Due 26 Dec 2026"; ten shown, "Show all 91" opens the rest.
2. **Alternate: something sent back.**
   * Expected: "Sent back to you" with the firm's reason.
   * Result: **held** (browser check W2): "Your firm's reason: Sample: the photo is blurred…".
3. **Empty: the portal is off (the firm default).**
   * Result: **held**: "Nothing to do right now.", and the cases and updates below still show.
4. **Across the screen boundary: open a to-do.**
   * Result: **held, with a gap**. Enter on the first to-do opens that case's page, where "Still needed" is at y = 336 and lists the same item.
   * The gap: from there the client has no action ("Answer and upload these on your secure link"). The door rows (CP1-PORTAL-Q/SIGN/PAY) close it.
5. **Recovery: done on the family link, then refresh.**
   * Result: **held** (T6): the uploaded item leaves the list and the others stay.
6. **Wrong person and wrong id.**
   * Result: **held**: Client B's Home never lists Client A's to-dos.
   * Each of these is 404: B's session on A's id; a malformed id; an unknown item; an upper-case case id with an unknown item; an id ending in "~". With no session: 401.
7. **Case closed.**
   * Result: **held by hand**: after CLOSED, `GET /api/portal/todos` returns 0.
   * Not covered by any test (review I1).
8. **Screen sizes.**
   * 375, 1024 and 1440 px: axe WCAG 2.2 A/AA clean, no sideways scroll.
   * 200 % zoom (512×384 CSS px): readable, header wraps cleanly.

## Data underneath
* Read only: no row is written and no audit line is expected.
* The to-do ids equal the Still needed item ids of the same case (T5).
* Due days equal the checklist line's `due_on` (T3: 10 days for the requested line).

## Break it (15 min)
* Malformed and odd ids (above): all the one 404.
* Switching the portal off mid-session: the to-do is 404 and leaves the list (T4).
* Closing the case: excluded.
* No Blocker or Major. Minor: on Home three identical link names, "Open Fee payment receipt", one each for client, spouse and child (review N1).

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | ½ | The client sees every open to-do, but cannot complete one from it yet (the doors are their own rows) |
| Next step obvious | ½ | The case page lists the item but offers no action |
| Plain words | 1 | "To do", "To send", "Sent back to you", "Due 26 Dec 2026" |
| Feedback and state | 1 | Loading, empty, error with Try again, loaded |
| Correct data | 1 | Order, due days, reasons, scope and the switch gate checked through the API |
| Error recovery | 1 | One 404 for every wrong id; Try again on a failed read |
| Accessibility and screen sizes | 1 | axe clean at 3 widths, 200 % zoom, keyboard path; N1 is minor |
| Speed | 1 | To-dos settled in 1.4 s cold, then 0.6 to 0.8 s |
| Visual quality | ½ | Ten cards push "Your cases" to y = 1776 px at 1440×900; a gap under each card's title (review N3) |
| Trust and sources | 1 | Sample banner; the firm's reason is labelled as the firm's |
| **Total** | **8.5/10** | **Pass** (8 or more, no 0) |

To raise the halves, most valuable first:
1. Land the door rows, so a to-do opens the questionnaire, signing or pay page.
2. Tighten the cards, so "Your cases" comes nearer the top.

## Could not test
A real screen reader; a headed browser; an intended client walking it unaided (D17 first-use intuitiveness and D20 user pain solved stay with the founder); a client of a second firm.
