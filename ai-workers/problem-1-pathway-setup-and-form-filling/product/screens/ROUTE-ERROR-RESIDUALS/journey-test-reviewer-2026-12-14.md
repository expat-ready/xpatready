# Journey test: ROUTE-ERROR-RESIDUALS, reviewer, 2026-12-14

Commit 68a6bc696c6250cda78ff3f170af37929542b796, isolated copy :4471 (xr_studio_screens_rer, AI off, Sample firms). Never :4400.
Headless Chromium through the project's launch options. Screenshots were taken in the reviewer's scratch folder and are not committed.

## Journeys
1. **A signed-out visitor pastes a broken link** (`/money/pay/%E0%A4%A`, `/portal/%E0%A4%A`, `/c/%E0%A4%A`, `/platform/templates/%E0%A4%A`, `/front-office/leads/%E0%A4%A`). The goal is to see a page, not a blank tab. The result is a page with a header and a next step:
   - the payment link's "no longer valid" page;
   - the portal sign-in;
   - the firm sign-in;
   - the Content combination's error card with "Back to programs".
   This held at 1024 and 375 px, with no sideways scroll and no page error.
2. **A staff member (Sample owner) opens the same five links.** It held: the 20 M3 lines of the check all PASS, with 0 URIError.
3. **A staff member on /tasks whose page fails, then retries by keyboard.** Tab reaches Try again and Enter redraws Tasks. Focus is on `H1:Tasks` inside main at 1024 and 375 px. axe found 0 violations.
4. **A signed-out visitor on /pricing, the same flow.** Focus is on `H1:Plans for immigration firms` at both widths. axe found 0 violations.
5. **A retry that fails again.** The error state stays, but focus is on BODY (pre-existing; review finding 3).
6. **On a failed /tasks, the person clicks Tasks in the menu (the same address).** The page clears and is drawn (m2, PASS).
7. **Break it.** I removed the try in `guess()` (bundle patched in the browser): a blank `#root` with "URI malformed". I stubbed `focusPage`: focus is BODY after Try again. So both protections are real.

## What held
- The new check passes 41/41 on my run.
- Both mutations make it fail.
- An address that decodes (`/c/nothing-here`) still draws as before.

## Findings (see review.md for file:line and fixes)
- Pre-existing: on `/c/%E0%A4%A` the card shows the server's raw "Failed to decode param '%E0%A4%A'", and the card has no h1 (review finding 4).
- Pre-existing: after a failed retry, focus is lost to BODY (review finding 3).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Every malformed address draws a page; Try again redraws the page |
| Next step obvious | 1 | Sign-in, "Back to programs", Try again or "Go to your home" are on every state |
| Plain words | ½ | Raw "Failed to decode param" on /c (pre-existing) |
| Feedback and state | 1 | The error card says what failed; the frame stays |
| Correct data | 1 | Nothing is written; no data surface in this row |
| Error recovery | ½ | A successful retry is good; a failed retry loses focus to BODY |
| Accessibility and screen sizes | ½ | axe 0 and keyboard reach are good; the /c error card has no h1 (pre-existing) |
| Speed | ½ | Pages drew within the check's waits, but this was not timed under JOURNEY_STRICT (LCP/CLS budgets) |
| Visual quality | 1 | The frame and card look like the team's product at 1024 and 375 px |
| Trust and sources | 1 | The Sample-data banner is shown; no AI involved |

**Total 8/10, no 0: pass.** What would raise it, most valuable first:
- plain words and an h1 on the combination error card;
- focus the error heading after a failed retry;
- time it under JOURNEY_STRICT.

## Not tested
- A real screen reader.
- An intended user's unaided walk (D17/D20 stay with the founder).
- 200 % zoom: covered only by the 375 px run.
- A visible-browser walk: I ran headless, with screenshots.
