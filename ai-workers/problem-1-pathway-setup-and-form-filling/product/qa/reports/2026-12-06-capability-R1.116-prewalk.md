# qa capability R1.116 — pre-walk on PF-116 part 2's branch (6 Dec 2026)

Cloud qa (Opus 5.5 medium, P-788), brief from Lead 14 typed by the Founder desk. **Pre-walk (P-905)** on #5271's head
**0b94390d0** (PF-116 part 2, Approve 0b94390d0 by Lead 32's reviewer; not merged at 01:0x UTC). Part 1 (#4960) is on main.
Fresh isolated copies (:4476, :4477; never :4400), live AI off, US$0, no priced button.

## Verdict
**No verdict yet (P-606): part 2 is not on main.** On its branch every step passes: new journey `studio/tests/journeys/j_116.ts`
**12/12 twice** (`2026-12-06-capability-R1.116-prewalk/j116-run1.txt`, `j116-run2.txt`). When #5271 merges, its own on-merge
walk does not run j_116 (j_116 is not in it); qa then walks j_116 on main's head (P-339) and scores the row.

## The walk (by screens; the server clock moved in the copy's database, the console never reloaded)
| Step | Clause | Result |
|---|---|---|
| W1 Owner signs in on the card by keyboard, Security settings from the menu: 60 / 720, Mode, reason, Save | 1, 3 | PASS |
| W2 idle 55 min, a click on Firms still works: no card, no warning, session not ended | 1 (fail) | PASS |
| W3 at 58.5 min the warning ("Signing out in 1:30", Stay signed in); Stay keeps the session | 1 | PASS |
| W4 idle 61 min, back to the tab → card "You were signed out after 1 hour without activity. Sign in again."; row SESSION_IDLE | 1 | PASS |
| W5 signed in 12 h ago, active now → card "…signed in more than 12 hours ago…"; row SESSION_MAX_AGE | 1 | PASS |
| W6 policy Enforced; Support sees it read-only, cannot switch it off (403 in words); Support's own session ends at 61 min idle | 2 | PASS |
| W7 300 idle minutes refused on the field ("At most 240 minutes."), nothing written | 3 (fail) | PASS |
| W7 45 min with a reason → version 2 listed first in words, one ALLOWED audit line; back to 60 → version 3; three listed | 3 | PASS |
| W8 axe-core clean at 1024, no sideways scroll at 400 | a11y | PASS |
| W9 next capability's first step: Staff (R1.117) opens from the menu | next | PASS |

Clauses (not yet marked: part 2 not on main): 1 "signed out after 60 minutes idle and after 12 hours" holds; 2 "always on"
holds for every staff role here and Enforced is the only value Support can see (production refusing `DISABLED` is part 1's
`check_pf116_staff_timeout.ts`, 34/34 in CI on #4960); 3 "the policy is versioned with its revisions" holds.

## Found while writing the walk (not a bug)
A click that only navigates does not move the server's idle clock until 5 minutes of the browser's own time have passed since
the last ping (`pingEveryMs`, M7 "at most one stay per 5 minutes"); the walk moves only the server's clock, so its first
draft of W2 failed on that. By design; the builder's check P covers the ping on a faked browser clock.

## Bugs
None new.

## Not tested
Headed walk (no display here). Production (`PLATFORM_ENVIRONMENT=production`): part 1's check only.
