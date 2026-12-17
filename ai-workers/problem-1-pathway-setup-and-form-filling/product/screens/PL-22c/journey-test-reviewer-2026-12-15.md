# PL-22c part 1: journey test (reviewer), 15 Dec 2026

Head `c7bcb91ea3c8dddcafe8c1a82601d7414a313ee7`. Isolated copy `rv22c` on :4463 (+ `rvcw` :4464), live AI off, golden story loaded, US$0.
This PR is a token sweep (colours and corners), so the journeys check that PL-21's five screens still read and work the same.
Walked in a scripted browser (headless Chrome through `acceptance/lib/launch-options.cjs`), not by an intended user.

## Journeys
1. **Configuration author (user-A) scans programs (S-A `/`)** to find what needs them: the "To review" badge is violet on violet
   tint in light and dark, the Cards/List switch and the section toggles have 8 px corners, and Add combination is obvious. Held.
2. **Author opens the program structure (S-B `/structure`)**: renders at every width, no sideways scroll. Held.
3. **Case officer (user-O) finds a case (S-C `/cases`)**, then opens the family case (S-D): the readiness ring, Next step and
   People read as on main. Held.
4. **Client (user-P) opens the questionnaire (S-E)**: renders, no sideways scroll at 375. Held.
5. **Keyboard only, S-A at 720 px (200 % zoom)**: 25 Tab stops, each with a visible ring. The Demo menu opens with Enter and its items are 8 px. Held.
6. **Error path, cost warning:** `check_cost_warning_browser.cjs` (over the cap, held queue, stand-in launcher) passed 33/0.
   The warning shows the orange border and warning icon, and Continue/Cancel work. Held.
7. **Wrong role / break it:** planted `#123456` and `rounded-md` in a page, App.tsx, a component and runtime/ through the guard:
   each fails it. Running the guard on main's `web/src` fails it with exit 1. Held.

## Automated replay
5 screens × 375/1024/1440 × light/dark = 30 loads. Axe WCAG 2.2 A/AA serious/critical: 0 on all 30. No sideways scroll on any.
Network-idle load was 1.2–1.6 s on S-A, S-B, S-C and S-E and 2.7–3.1 s on S-D (network idle, not LCP).
Console: `403 /api/demo/status` on case-side screens (`App.tsx:111`, pre-existing, review.md finding 4). It would fail `JOURNEY_STRICT=1`.
Data: the diff changes no data or API, so there was nothing to read underneath beyond the golden check (PASS).

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | All 7 journeys held |
| Next step obvious | 1 | S-A Add combination, S-D Next step unchanged |
| Plain words | 1 | No word changed |
| Feedback and state | 1 | Badges, status pills and readiness ring render as on main |
| Correct data | 1 | AI role colours computed identical (#6d28d9 / #c4b5fd, #7c3aed tint) |
| Error recovery | 1 | Cost-warning suite 33/0 |
| Accessibility and screen sizes | 1 | Axe 0 ×30, focus ring on every stop, no sideways scroll 375–1440 |
| Speed | ½ | S-D network idle around 3 s on the isolated copy (not caused by this diff) |
| Visual quality | 1 | Corners on the 4/8/12 tokens; the phone frame at 12 px still reads as a frame |
| Trust and sources | ½ | AI marks unchanged; the pre-existing 403 console error on case screens |

**9/10, pass (8+, no 0).** To raise it: fix the `/api/demo/status` call for non-staff actors (App.tsx:111), and measure S-D's LCP against the STANDARDS §9 budget.

Not tested: a real screen reader, and an intended user's unaided walk (D17/D20 stay with the founder).
