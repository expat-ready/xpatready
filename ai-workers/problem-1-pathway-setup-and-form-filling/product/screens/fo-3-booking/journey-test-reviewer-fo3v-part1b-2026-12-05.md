# Journey test, reviewer: FO-3v part 1b, My account › Video (5 Dec)

Head `f49dab87857246466617d545e9e7a73dca7372e5`. Isolated copy `fo3vrev` on :4446 (screens range, never :4400), `AI_LIVE=off PLATFORM_IDENTITY=local`, Sample firm, stopped afterwards. Playwright drove a real page, using only clicks, typing and reading; I read the API and the database afterwards. Builder's suite rerun twice: 29/29 both times. US$0.

## Journeys (persona: Case Officer, Sample; goal "put my Zoom room on my video bookings")
1. **Main:** Home › My account › Video (menu click) › paste `https://zoom.us/j/99887766` › Save. The toast "Your meeting link was saved." is announced (polite region), "Use for my video bookings" says My meeting link, and a reload keeps the link. Menu to page 406 ms, save 117 ms.
2. **Empty:** first visit: empty field, hint, and "You have no video link yet… 'Your join link will follow.'" No Clear button.
3. **Error:** `javascript:alert(1)`, `https://zoom.us/j/ü123`, `https://user:pw@zoom.us/j/1`, a `"` in the link, `https:// zoom.us`. Each shows "Enter a full link starting with https://" under the field, with `aria-invalid` and focus on the field. The server still had the earlier link each time.
4. **Recovery:** Clear, then leave for Availability, then Back. The field reloads with the saved link. The server kept it and no prompt appeared (see finding m1). A double-click on Save sent 1 PUT.
5. **Two tabs:** tab A saves link A and tab B saves link B, so the last write wins (own record). Tab A shows its cached value until it refetches on focus (React Query default; a headless run fires no focus event).
6. **Wrong person:** the Owner's page shows the Owner's own seeded link, never the Case Officer's. A PUT with `userId` → 403 (the builder's suite covers `staffId` in the body or query, and 401 with no token).
7. **Failures:** the GET forced to 500 shows "Could not load your video settings" with the server's words and Try again. A dropped PUT shows "Not saved: Something went wrong. Your link was not saved. Please try again." and the typed value is kept.
8. **Sizes:** 400, 1024, and 1024 at 200 % zoom (512 CSS px): no sideways scroll, Save visible, axe on the whole page clean (WCAG 2.2 A/AA). A 2,048-character link is saved and causes no sideways scroll.
9. **Keyboard:** Tab reaches the field after 18 stops (there is no skip link; this is the frame's, pre-existing), then Save, then Clear the link. Enter in the field saves. Focus stays on Clear after it is pressed.
10. **Boundary** (a saved link appears on a Video booking): not walked here. It is part 1's DW2 on main and qa's j_112 W1-W3 on #5038.

## What held
Every rule the PR claims, plus the extra hostile inputs above. Server authorisation and the 422 wording are unchanged from main. The only console errors were Chrome's lines for handled 422s and the 500 and abort I forced (`browser.ts:21` ignores the handled 4xx lines). There was no page error.

## Findings
- **m1 (Minor)** · `web/src/modules/front-office/video/video-page.tsx:54`: "Clear the link" only empties the field. Leaving the page without Save keeps the old link and gives no warning. Until Save, "Use for my video bookings" still reads "My meeting link". This is Nit 1 in `review-fo3v-part1b-1.md`.
- **Pre-existing:** no skip link in `PlatformFrame` (18 Tab stops to the first field).
No Blocker, no Major.

## Score (QUALITY.md journey score)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journey 1: saved, kept after reload, row exact |
| Next step obvious | ½ | Clear needs a Save that nothing asks for (m1) |
| Plain words | 1 | Intro, hint, error, empty and toast all in plain words; AG-4-58 wording exact |
| Feedback and state | 1 | Toast announced; `role=alert` error; busy Save; loading and failure notices |
| Correct data | 1 | One row; trimmed; audit line with no URL (suite V2) |
| Error recovery | 1 | Typing clears the error; typed value kept on failure; Try again on load |
| Accessibility and screen sizes | 1 | axe clean on 3 states and 5 widths/zoom; keyboard save |
| Speed | 1 | 406 ms to the page, 117 ms to save (under the §9 budgets) |
| Visual quality | 1 | Screenshots at 1440 (error), 1024 and 200 %: shared controls, aligned, no overflow |
| Trust and sources | 1 | No AI on the page; "Only you can change it." tells the host who owns the setting |
| **Total** | **9.5 / 10** | **Pass** (8 or more, no 0) |

To raise "next step obvious": a "Save to remove your link." hint after Clear, or make Clear save at once.

## Could not test
A real screen reader; an intended user's unaided walk (D17/D20 stay with the founder); browsers other than Chromium. The walk script was not run under `JOURNEY_STRICT=1`, but I collected console and page errors myself (results above).
