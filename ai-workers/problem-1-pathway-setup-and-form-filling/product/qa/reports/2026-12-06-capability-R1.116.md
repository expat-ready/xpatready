# qa capability R1.116 — staff session timeout, on main (6 Dec 2026)

Cloud qa (Opus 5.5 medium, P-788), brief from Lead 14 typed by the Founder desk. Main **4021e1d77** (all parts merged: PF-116
part 1 #4960, part 2 #5271 at 09:0x UTC). Fresh isolated copies (:4476, :4477; never :4400), live AI off, US$0, no priced
button. Pre-walk on #5271's head: `2026-12-06-capability-R1.116-prewalk.md` (12/12 twice).

## Verdict
**Partial with no part missing: all three clauses confirmed by the walk on main's code; Works on a walks run of j_116 on main's
head (P-339).** The item-proof at #5271's merge (run 47630660026) failed only because `tests/journeys/j_116.ts` was not on main
yet (it is in this PR, #5217); this PR's on-merge walk is the run Works needs.

## The walk (`studio/tests/journeys/j_116.ts`, by screens; the server clock moved in the copy's database)
j_116 **12/12 twice** on main 4021e1d77 (`2026-12-06-capability-R1.116/j116-main-run1.txt`, `j116-main-run2.txt`). Same steps
as the pre-walk:

| Step | Clause | Result |
|---|---|---|
| W1 Owner signs in on the card by keyboard, Security settings from the menu: 60 / 720, Mode, reason, Save | 1, 3 | PASS |
| W2 idle 55 min, a click on Firms still works: no card, no warning, session not ended | 1 (fail) | PASS |
| W3 at 58.5 min the warning with Stay signed in; Stay keeps the session | 1 | PASS |
| W4 idle 61 min → the card with the idle words; row SESSION_IDLE | 1 | PASS |
| W5 signed in 12 h ago → the card with the 12-hour words; row SESSION_MAX_AGE | 1 | PASS |
| W6 Enforced; Support read-only, cannot switch it off (403 in words); Support's own session ends at 61 min idle | 2 | PASS |
| W7 300 refused on the field, nothing written; 45 then 60 saved as versions, listed newest first, audit line with the reason | 3 | PASS |
| W8 axe-core clean at 1024, no sideways scroll at 400 | a11y | PASS |
| W9 Staff (R1.117) opens from the menu | next | PASS |

Clauses (A389): 1 confirmed; 2 "always on" confirmed for every staff role on screen and underneath (production refusing
`DISABLED` is part 1's `check_pf116_staff_timeout.ts`, 34/34 in CI on #4960); 3 confirmed.

## Bugs
None new.

## Not tested
Headed walk (no display). Production mode (part 1's check only).
