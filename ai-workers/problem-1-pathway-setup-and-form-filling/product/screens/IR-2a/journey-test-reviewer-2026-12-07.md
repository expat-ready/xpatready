# IR-2a journey test, reviewer role (7 Dec 2026)

Commit `f97d86e60529e41d6f9d859fca4971cbd01ed3b7`, copy on :4581 (`xr_studio_screens_ir2a`, the finished story loaded), Sample firm, local sign-in. Live AI off, US$0, no priced button pressed. Headless Playwright is standing in for a person here; my scripts are in the session scratchpad and not committed.

## Journeys
1. **Main: an investor watches the demo (screens 3-10).** Persona: an investor watching the founder's demo. Goal: "I can tell at a glance that this is demo data, but it still looks like a product." Steps: Home → Plan and billing → Pipeline → Leads → prospect → sent retainer → client signing link → case → questionnaire. Expected: one ribbon at the top of each page, and no screen-added "(Sample)" on billing, decisions or findings. **Held**: the PR's check re-run gave 26/26, and my own walk of Home, billing, Pipeline and Cases at 1024 and 1440 px also showed one ribbon each.
2. **Alternate: the Content side as the configuration author at 1024 px.** Expected: the ribbon above the header, and panels clear of the header. **Failed**: a side panel (classes from `structure.tsx:518`) starts at y=56 while the header now runs y=25-81, so it covers the Demo menu, the "Acting as" switcher and the theme button at scroll 0 (review finding 2).
3. **Client: someone opens the signing link with no staff session.** Expected: one ribbon. **Held.** The page now always scrolls 25 px (`portal/frame.tsx:50`, Nit 4).
4. **Trust: the representative reads the fee lines on the case (screen 10).** Expected: the ribbon and the page agree. **Failed**: the ribbon says "every … amount and date here is made up", while the page cites "Fees from the IRCC fee list (… read 2026-11-02)" (review finding 1).
5. **Screen sizes and recovery.** At 400 px the ribbon wraps to 41 px with no sideways scroll. After a reload it is still there. Under maintenance it is hidden by `MaintenanceGate`, as intended.
6. **Break it.** I counted ribbons after a duplicate was injected (the check counts 2), and walked the pages with no staff session. A page that never loads still passes the suffix check (`check_ir2a…:123`, Nit 3).

## Data underneath
No data path changes: this row is display only. The check's setup writes a Sample lead, prospect and retainer to the isolated copy, and nothing else.

## Score (QUALITY.md "Journey score")
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | The ribbon shows once on every page of screens 3-10 (26/26) |
| Next step obvious | 1 | No page's main path changed, and the ribbon takes no focus |
| Plain words | ½ | Short and plain, but it overclaims ("every amount and date") |
| Feedback and state | 1 | Always visible at the top, and hidden when printed |
| Correct data | ½ | Contradicts the cited IRCC fees on the same page |
| Error recovery | 1 | Survives reload; maintenance page unchanged |
| Accessibility and screen sizes | ½ | `role="note"`, named, axe clean, wraps at 400 px; fixed panels overlap the header at 1024 px |
| Speed | 1 | No measurable cost (a static element) |
| Visual quality | 1 | A thin amber band in team tokens, clear of the header on screens 3-10 |
| Trust and sources | ½ | A blanket "made up" undercuts the cited sources (rule 4) |
| **Total** | **8 / 10** | Pass (8 or more, no 0) |

Fixes that would raise the score, most valuable first:
1. Reword the ribbon so it labels only what is Sample (raises correct data, plain words, and trust and sources).
2. Start the fixed panels at the header's real bottom (raises accessibility and screen sizes).

## Not tested
A real screen reader. Dark-mode contrast. An intended user's unaided walk (D17/D20 stay with the founder).

## Round 2 (commit `9e6bc85493bc18941e0214268e1e46291b0ffc2b`, app change in `2dc6c6a38b`)
I re-ran only the journeys that failed and the checks the diff touches. Same copy on :4581, live AI off, US$0, no priced button pressed. (Retire is disabled for this viewer; I opened only the read-only details panel.)
2. **Alternate: the Content side at 1024 px.** **Held now.** A real Structure details panel ("Temporary residence details", opened by "See where used") starts at the header's bottom: 81/81 at scroll 0, 69/69 at scroll 12, 56/56 at scroll 300. The point just above the header's bottom on the right is hit-tested as `HEADER` each time. Screenshot: `rv2_impact_1024_top.png` (scratchpad). At 400 px the variable follows the wrapped ribbon (57 px, header bottom 113).
4. **Trust: the fee lines on screen 10.** **Held now.** The ribbon reads "The people, firms and cases here are made up, and nothing is a real application. Official values show their source." This no longer contradicts the cited IRCC fee line.
6. **Break it.** Each screen now has to reach its own words, not only the ribbon. The PR's check gave **37/37, exit 0**.

| Criterion | Round 1 | Round 2 | Evidence |
|---|---|---|---|
| Plain words | ½ | 1 | The words claim only what is made up |
| Correct data | ½ | 1 | Agrees with the cited fee line |
| Accessibility and screen sizes | ½ | ½ | Panels clear the header. Known and left: the Studio menu (`App.tsx:105`) runs 25 px below the window until the page scrolls, and the signing page scrolls 25 px |
| Trust and sources | ½ | 1 | Official values are named as sourced |
| Every other criterion | 1 | 1 | Unchanged |
| **Total** | **8 / 10** | **9.5 / 10** | Pass, no criterion at 0 |
