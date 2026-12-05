# PF-20s part 1 journey test, reviewer, round 2 (R1.36), 5 Dec

Head `ca02332fc7166688c31e371a4b69e6110dc131b7`. Isolated copy :4674 (`xr_studio_rev2_pf20s`, live AI off, local identity). Never :4400.
Round 1 report: `journey-test-reviewer-2026-12-05.md` (7/10, fail). Round 2 re-walks only what the fix diff changed.

## Journeys re-walked (Owner, `agent/template:configure`)
1. **The scripted walk J1 to J6** (builder's pack, headless): 49/49, with no page error. Axe clean at 375, 1024 and 1440 px on both pages and with the
   Off dialog open. No sideways scroll.
2. **Round-1 journey 7, a part-failed save (browser).** No-show is at 1 h / 2 d. Set message 1 to 3 days and message 2 to 5 days, Save, and message 2's
   PATCH answers 500. Stored waits: [60, 2880], so the send order is kept. The page says "Not saved. Try again." on message 2. Held.
3. **Round-1 journey 8, another Owner edits while the page is open (pack J4 r1 I1).** The other Owner's 3 hours on message 1 is kept when this page
   changes only message 2. Held.
4. **Round-1 journey 9, Off on a stale count (pack J2 r1 I3).** The page loads at 0 people and a lead is enrolled. Off opens the dialog, which says
   "1 person is in it now". Cancel sends nothing, and the row then shows 1 person. Held.
5. **Save with no edit (browser).** The page says "Nothing changed." and sends no PATCH. Held.
6. **Break: stale page plus another Owner's longer wait (browser).** The page loads [60, 2880], the other Owner sets message 1 to 5 days, and this page
   sets message 2 to 3 days. Stored: [7200, 4320] (out of order) and the page says "Saved." This is the server half (round 1 Pre-existing 7 and 8,
   review round 2 Questions).
7. **Break: a malformed fragment** `#%E0%A4%A` on Timings: the page shows (pack). Held.
8. **Break: Send automatically fails part-way (pack MA-4).** The row says what changed, but the words repeat "not changed" (review Nit 10).

## Score (each 0, ½, 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | 49/49; journeys 1–5 |
| Next step obvious | 1 | Unchanged from round 1 (Change timings lands and focuses) |
| Plain words | ½ | "the rest is not changed. Not changed. Try again." (Nit 10) |
| Feedback and state | 1 | Part-saves name the saved messages; the Off dialog uses a fresh count |
| Correct data | ½ | Journeys 2 and 3 hold. Journey 6 still stores an out-of-order pair (server half, Pre-existing 7 and 8) |
| Error recovery | 1 | A part-failed save keeps the order and says what was saved; a retry works |
| Accessibility and screen sizes | 1 | axe clean, keyboard, 375 / 1024 / 1440 px; skeleton loading has role=status and a label |
| Speed | 1 | Off adds one GET (~100–200 ms) before the dialog; within the §9 budget |
| Visual quality | 1 | Unchanged; skeleton rows replace the text line |
| Trust and sources | ½ | The server's counts are shown and the Off count is fresh. A stale Timings page can still say "Saved." on a state another Owner made out of order (journey 6) |

**Score: 8.5 / 10, no 0. Pass.** Most valuable fixes first:
1. Server: step versions and an order rule (runtime row; it closes journey 6).
2. One "Try again." in the part-changed line (Nit 10).

## Could not test
No real screen reader. No headed visual walk (cloud copy, headless only). No intended user's unaided walk: D17 and D20 stay with the founder.
