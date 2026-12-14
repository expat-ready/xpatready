# ADOPT-03 journey test (reviewer), 13 Dec 2026

Head `bd4bf68c963a9d06812a1fe929c8e51bd4dee3aa`, own isolated copy `review_adopt03` on :4475 (`PLATFORM_IDENTITY=local AI_LIVE=off`), Sample firm, US$0.
Walked headless in Playwright, like a person: clicks, keys and reads only. The scripts and screenshots are in the reviewer's scratchpad (git-ignored).

## Journeys
1. **Firm owner, "Tasks broke, I still want to work"** (main path). `/tasks` with the switch on, at 1440, 1024 and 375 px. The error state is in the page column, the header and side menu stay, and Home in the menu moves on. Try again with the switch still on fails again (honest). With the switch off, Try again (keyboard Enter) brings Tasks back. **Held, except at 375 px:** the place line reads "Your questions" and the small staff menu is gone (review finding 1: the outer boundary caught it).
2. **Visitor on Pricing** (public). The error state sits inside the public frame. "Go to the home page" leads to `/`. At 200 % zoom (640 px at 2×) there is no sideways scroll. **Held.**
3. **Content author on Fields.** The error is inside the Studio frame, the Studio nav still moves, and "Go to your home" leads to `/content`. **Held.**
4. **Client on the portal's Sign in** (375 px). The error is inside the portal frame with the footer, and "Go to your home" leads to `/portal/sample-firm`. **Held.**
5. **Staff member types a wrong address** (`/platform/no-such-page`). "Page not found" shows inside the staff shell, the menu is there, and Back to Home works. **Held, with one wrong label:** the place line and tab say "My account" (review finding 2).
6. **Signed out on the same wrong address.** The staff sign-in card shows and nothing about the firm. **Held.**
7. **Client on a wrong payment link** (`/money/pay`, `/front-office/web-form`, `/no-such-page`). The public not-found page shows, never the staff shell. **Held.**
8. **Recovery by moving** (alternate). From a failed `/tasks`, the browser Back to `/home` clears the error. Changing only the query (`?view=unassigned`) keeps the error (review finding 3).
9. **Wrong environment** (break). With `/api/demo/status` at 404 or 502, the switch never fires. **Held** (the PR's check, run twice: 77/77 both times).

## Data underneath
Nothing is written by this row. No API call beyond the switch's own `/api/demo/status`, which is local only (`api/src/demo-off.ts` gives a 404 off a local copy).

## Break it
* Search change on a failed page: finding 3.
* Switch timing: finding 1.
* The switch's status call answers 401 (no `x-actor`), and that shows as a console error while the switch is on. It is test-only, so this is not a finding.
* Double click on Try again: nothing breaks (it remounts the page).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Every journey ends on a working page (J1-J9) |
| Next step obvious | 1 | Try again plus the frame's way home |
| Plain words | ½ | "Your questions" on a staff page (J1) and "My account" on not-found (J5) |
| Feedback and state | 1 | `role=alert`, heading, reference line |
| Correct data | 1 | Reference has the right address and UTC time; no writes |
| Error recovery | 1 | Try again, menu, Back |
| Accessibility and screen sizes | ½ | axe 0 and keyboard fine; the 375 px staff menu is lost in J1 |
| Speed | 1 | Error state shows under 1 s after the page's data |
| Visual quality | 1 | Team `ErrorState`, centred card, no overflow |
| Trust and sources | 1 | No stack shown; reference to quote to support |

**8.5 / 10. Pass** (8 or more, no 0). Most valuable fix: finding 1 (the staff menu at 375 px, and a check that proves it), then 2, then 3.

## Not tested
A real screen reader. An intended user's unaided walk (D17 and D20 stay with the founder). A genuine render error from a real page.
