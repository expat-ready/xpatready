# Journey test: UI-2, the side menu's look (reviewer role; 18 Dec 2026)

PR #7677, head `9fb6f161e006219c3f401b75777574a853214389`. Isolated copy `rev_ui2` on :4455 (never :4400), stopped after use. Live AI off, US$0.
This is the one journey score for this check. The builder runs its journeys as scripted checks only.

## Journeys (from concept §2.1, §8 UI-2, F2, G14)
1. **Main path.** The Owner (Film 1's viewer) lands on Home and wants to see where they are.
   * Expected: Work is blue with a dot; the Work heading (which is Home) is tinted.
   * Held: `after-home-1440.png` and M1/M3 on the review copy.
2. **Main path.** The Owner opens Settings, then Team, and wants to see which part they are in.
   * Expected: Firm is blue; Settings has the bar and the tint; the hub's labels are 14/600 and its current section is Team.
   * Held: M1, M3 and M6, plus the dark-theme shot.
3. **Alternate.** The Owner scrolls a long page and wants the menu to stay in reach.
   * Expected: the menu stays under the header.
   * Held, with recording on and with it off (stuck at y = 56). See finding 2 for the foot with recording off.
4. **Keyboard only.** The Owner Tabs through the menu.
   * Expected: each entry shows a visible focus ring.
   * Held: 21 stops, each with the 3 px ring; screenshot of Cases focused.
5. **Wrong role.** A Case Manager opens Cases.
   * Expected: their own entries only, each with an icon; only "Clients and cases" is current.
   * Held: 19 entries, all with icons, 0 console errors.
6. **Screen sizes.** The Owner uses 1024 px, 200 % zoom and a 390 px phone.
   * Expected: no sideways scroll; the narrow rows (no icons) below 768 px.
   * Held: scrollWidth 1024 and 720; M7 at 390.
7. **Error.** The Owner follows an old settings link (`/platform/settings/billing`, a 404).
   * Expected: the menu does not lie about where they are.
   * Held: Firm is blue and no entry is current; "Go to Home" is offered.
8. **Accessibility.** Both themes, every staff page in the axe journey.
   * Expected: 0 problems.
   * Held: `check_pl11_a11y.ts` 250/250, and the dark menu scoped by axe shows 0 violations.
9. **Boundary.** From Home to Settings to the hub's section.
   * Expected: the main menu and the hub agree on the current place.
   * Held: `check_adopt13_settings_hub_browser.ts` 45/45, `check_adopt05_nav_shell_browser.ts` 43/43.

Replayed as automated checks:
* `check_ui2_menu_look_browser.ts`, 40/40 twice, exit 0. It covers widths 1440 and 390 and runs axe on every state.
* A throwaway reviewer probe for journeys 3 to 7, deleted after the run.
* Data underneath: none written. This is a style-only change, and the role-filtered entries come from the unchanged `navSections`.

## Break it (about 15 minutes)
* **Reload or back on a current page:** the current group follows the URL (`groupOf`). No state is kept, so nothing goes stale.
* **A wrong-role URL:** not affected; the menu only draws.
* **Sample band (recording off):** the column's foot is 25 px below the fold at the top of the page. This is a Minor, Nit 2 in the review.
* **Long text:** the entries' words are fixed menu labels, and no long text was found. The firm name in the header is UI-4's.

## Score (0, ½ or 1 each)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1, 2 and 5: the current place is shown on every page probed |
| Next step obvious | 1 | The icons and bolder groups make the entries easy to scan (`after-team-1440.png`). Fit to 900 px is UI-3's |
| Plain words | 1 | No word changed |
| Feedback and state | 1 | Hover, the current entry (bar and tint) and focus (ring) are all drawn |
| Correct data | 1 | Role-filtered entries unchanged (journey 5); no write |
| Error recovery | ½ | The 404 path is honest (journey 7), but the column's foot with recording off is not (finding 2) |
| Accessibility and screen sizes | 1 | Axe journey 250/250; keyboard ring on all 21 stops; 1024, 200 % and 390 all pass |
| Speed | ½ | No request added; LCP and CLS not measured under `JOURNEY_STRICT=1` |
| Visual quality | 1 | Matches `design/mockups/home-1440.png`'s menu, apart from the three reasoned differences in the review |
| Trust and sources | 1 | No AI and no sourced value on this surface; the Sample band is unchanged |

**Score 9/10. Pass** (8 or more, and no criterion at 0).

To raise the two half scores:
1. Size the sticky column to the visible window while the Sample band shows (`frame.tsx:197`).
2. Run the main journey under `JOURNEY_STRICT=1` to measure LCP and CLS.

## Not tested
* A real screen reader.
* An intended user's unaided walk (D17 and D20 stay with the founder).
* The Film 1 recorder.
