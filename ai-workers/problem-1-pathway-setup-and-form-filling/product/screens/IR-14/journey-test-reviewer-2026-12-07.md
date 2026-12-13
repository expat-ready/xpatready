# IR-14 Coverage page: journey test (reviewer role, 7 Dec 2026)

Commit `88f561f5828b6379d8e5c9ec823438a70d1e4ce3`, isolated copy http://localhost:4614 (`xr_studio_screens_ir14`, configured
sample: 5 releases, 1 unreleased combination lm.high_wage). Playwright headless (scratch script, not committed), axe WCAG 2.2
A/AA. Live AI off, US$0, no priced button. Screenshots on the reviewer's copy only (git-ignored).

## Journeys
1. **Prospective firm, signed out (main):** "What can this product file today?" Open `/coverage` at 1440 → totals "5 programs ·
   5 published applications · 20 different forms" → Sample notice → Permanent residence (2 cards) → Temporary residence
   (3 cards) → "See plans and pricing" → `/pricing`; Back returns, Reload keeps the page. Held; 327 ms to the first card.
2. **Firm staff signed in (user-A):** same address, same 5 cards. Held. No link to `/coverage` from Home (0 links): the
   firm-side way in is typing the address (PR question 2).
3. **Keyboard only:** Tab reaches the one link; nothing else to operate at 1440. At ≤512 px each card's table scrolls but
   cannot be reached by Tab (axe serious `scrollable-region-focusable` x5).
4. **Smaller screens:** 1024, 512 (1024 at 200 %), 400, 375: no sideways page scroll. Axe clean at 1440 and 1024 only.
5. **Server error (500) and no network:** "Coverage could not be loaded" with "Something went wrong on our side. Please try
   again." / "Could not reach the server…". No retry button; Reload recovers.
6. **Empty:** "Nothing is published yet" with a teaching line. Axe clean.
7. **Unpublished:** lm.high_wage (no release) not on the page. Held.
8. **Data underneath:** page cards vs `GET /api/public/coverage` vs DB: one card per combination with one RELEASED row,
   forms and editions match. Release numbers do not match the app's own: Visitor visa shows "Release 2", the app calls that
   row Release 7 (pack version; vv.single v2 → pack 7, sp.outside v2 → pack 6).
9. **Break it:** a Bearer (link) header on the read → 403 (the page never sends one). Read-only page: no duplicates or saves to
   race. Response 10 kB, 35 ms, no ids or people.

## Findings (numbers as in review.md)
* Important 1: wrong release number (`api/src/coverage.ts:53`, `coverage-page.tsx:131`).
* Important 2: scrolling form tables not keyboard reachable at ≤512 px (`coverage-page.tsx:134`).
* Nit 3: Edition text runs into Needed at 1440 ("IMM 5257 SCH1 (09-2023)Always", `coverage-page.tsx:137,144`).
* Nit 4: "Expat Ready" in tab title and heading (`coverage-page.tsx:159,169`).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1, J2: every published combination with its forms |
| Next step obvious | ½ | Pricing link only; staff have no way in from the app (J2) |
| Plain words | 1 | Plain throughout; "Expat Ready" spelling is a Nit |
| Feedback and state | 1 | Loading, error in words, empty (J5, J6) |
| Correct data | ½ | Forms right; release number differs from the app's (J8) |
| Error recovery | ½ | Says "try again" but offers no retry; Reload works (J5) |
| Accessibility and screen sizes | ½ | No sideways scroll; axe serious at ≤512 px (J3, J4) |
| Speed | 1 | 327 ms first view, one request |
| Visual quality | ½ | Team look; Edition column collides with Needed at 1440 |
| Trust and sources | 1 | Sample on every value, notice once, origin line, canada.ca pointer |
| **Total** | **7.5/10** | **Not a pass** (below 8; no criterion at 0) |

## Fixes that raise the score, most valuable first
1. Show the pack release (`releaseLabel`) and compare it in the check → correct data 1.
2. Focusable, labelled scroll regions; axe at 375 in the check → accessibility 1.
3. Let the Edition column wrap → visual quality 1.
4. A "Try again" button in the error notice (`q.refetch()`) → error recovery 1.

## Not tested
A real screen reader; an intended user's unaided walk (D17, D20 with the founder); a visible (headed) browser pane walk
(headless Playwright used); a non-demo workspace.
