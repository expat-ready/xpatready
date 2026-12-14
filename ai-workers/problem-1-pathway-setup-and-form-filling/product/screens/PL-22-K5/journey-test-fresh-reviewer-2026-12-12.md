# PL-22-K5 journey test (fresh reviewer, whole head), 12 Dec 2026

**Build:** 60be249e9464e2419c54f312fa7e74e5cbadab61. **Copy:** isolated `k5fresh`, port 4473, golden demo loaded (PASS), now stopped. **Persona:** the case officer (user-O). **Browser:** Chrome channel (Playwright, headless). **Widths:** 1440×900 and 375×800 (the K5 suite), 1024×768 (my own walk).

## Journeys
1. **Main path:** "I open the family case to see where it stands and what to do." Cases list, then the SAMPLE-VV-FAMILY-1 row. Expected: the title, Open, the Next step and the people, with nothing else to read.
2. **Alternate:** "I need the case number and the team." Open Details by mouse, open Case team, press Escape. Then the same by keyboard (the K5 suite: Tab, Enter, Space).
3. **Across the boundary:** the client's cases link inside Details goes to the client's page; Back returns to the case.
4. **Recovery:** reload; in-app moves between two cases (pushState and Back), with each case's own Details state.
5. **Sizes and accessibility:** 1440, 1024, 375; axe with Details open and closed.

## What held
* J1: from the list the case opened in 1.7 s. The h1 reads "Priya Raman family · Visitor visa Open". Details is closed. The Next step card reads "Prepare the forms and send them for review." with one button. There are four people cards (Priya Raman, Principal applicant; Arjun Nair, Spouse or partner; Meera Raman, Child; Kiran Raman, Child).
* J2: one click opens Details. Inside, in order: case number C-2026-00001, reference, Release 7, the client line, the team with CICC and the Stand-in mark, Case team, the employer line, the 485-question line and notes. The Case team dialog opens, and Escape returns focus to its button.
* J3: the client's cases link opens `/cases/clients/user-P`. Back shows the case with Details still open.
* J4: the K5 suite passed 26/26 with `JOURNEY_STRICT=1`. That covers reload, the other case starting closed, and the four in-app per-case checks.
* J5: no sideways scroll at 1024 and 375. axe serious/critical 0 at 1440 (open and closed) and at 375. No page errors.

## Findings
* Important, in the review: two live suites (C9.5 release update, R1c renderer journey) still read the case number, reference and release from the h1. C9.5 fails on this head; see review.md, fresh-reviewer finding F1. That is a test-suite fault. A person's walk is not affected.
* Nit, in the review: the closed Details body is `hidden`, so the browser's find-in-page cannot open Details to find a case number (F2).
* Carried from round 1 (not new): 15 px sideways scroll at 320 px (pre-existing), 11/13 px type sizes (pre-existing), and about 330 px of empty space under the cards at 1440×900 (with the tech lead).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1 to J3 done by clicking only |
| Next step obvious | 1 | One filled button in view, in the Next step card |
| Plain words | 1 | "Details · IDs, client, team, questions" says what is inside |
| Feedback and state | 1 | Details open/closed is announced natively; the state is kept per case |
| Correct data | 1 | The values in Details match the case (number, reference, release, team) |
| Error recovery | 1 | Reload, Back and in-app moves keep each case's state |
| Accessibility and screen sizes | ½ | axe 0; keyboard OK; 320 px overflow and type sizes (pre-existing) |
| Speed | ½ | 1.7 s from list to settled case; LCP not separately measured |
| Visual quality | ½ | Calm home, but empty space under the cards from the min-height |
| Trust and sources | 1 | Sample band unchanged; no AI on this screen |

**8/10, pass** (no 0).

## Not tested
A real screen reader; an intended user's unaided walk (D17/D20 stay with the founder); find-in-page by hand (F2 is read from the code and the HTML rule for `hidden` inside `<details>`).
