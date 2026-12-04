# Journey test (reviewer), round 2: R1.75 p4, the Tasks screens, 3 Dec 2026

Commit `073acf221f2cdd1de3fb970ea045aab537fa98c1`, isolated copy :4801 (`xr_studio_tk6`), never :4400.
* Method: Playwright. Sign-in used the local stand-in; after that, only clicks, typing and reading.
* Actor: the second Case Manager (user-T). Another agent was signing in as user-R on the same copy.
* Screenshots are in the reviewer's scratch folder (git-ignored).
* Review: `review-p4-r2.md`. Round 1's score was 7.5: `journey-test-reviewer-2026-12-03.md`.

## Journeys (this round re-walks the ones that failed or changed)
1. **Case manager, bulk with a filter (round 1 failed).**
   * Tick a row, then set a filter: the ticks clear and the bar goes away.
   * Tick a shown row: "1 selected". Only that task is done; the hidden one stays OPEN (TK6-11).
   * **Held.**
2. **Case manager, bulk while another person takes a ticked task (break M1).**
   * The bulk Assign is stopped with "1 ticked task has changed since you ticked it…", and that task is unticked.
   * The database keeps the taker.
   * **Held.**
3. **Keyboard: Take it with Enter on an Unassigned row.**
   * The row leaves the list, and focus lands on the title of the row now in its place. When the last row is taken,
     focus goes to the row before it.
   * **Held.**
4. **Panel Done.** Focus goes to the row in its place (300 ms and 2 s after). **Held.**
5. **Panel, the task changed elsewhere.**
   * Done answers "This task changed. Reload to see it." with a Reload button.
   * Reload closes the panel, the list is refreshed, and focus goes to the h1.
   * **Held.**
6. **Cancel with a reason (round 1 failed).**
   * A 600-character paste keeps 500, and the hint says so.
   * Enter sends: "Task cancelled."
   * A server refusal naming `reason` is shown on the field (TK6-7).
   * **Held.**
7. **Panel facts.** It reads "Created · by Second representative (Sample), 3 Dec 2026", and Done is outline beside the
   filled Take it. **Held.**
8. **Filters.**
   * On = Firm lists firm tasks. Tab counts stay whole.
   * The line under the table reads "N tasks match these filters".
   * `?priority=FOO` is ignored, with no load error. However the line still says "2 tasks match these filters" (a Nit).
9. **Screen sizes (round 1 failed).**
   * 375 px: the table fits (341 px in 341 px). Take it and Done are in view and 44 px tall. On, due and priority sit
     under the title.
   * 512 px (200 % zoom) also fits.
   * TK6-10: axe found 0 serious problems at 375, 1024 and 1440 px.
   * **Held.**
10. **The builder's script:** 17/17 on the second run. The first run stopped with "Sign in again" because another agent
    was signing in as the same user.

## Data underneath
* Bulk: only the ticked, shown task was completed, and the hidden Low task stayed OPEN.
* A task taken meanwhile kept its taker.
* Cancel stored the reason given.
* The maker's name comes from a lookup limited to the firm.

## Break it
* An unknown `?priority` / `?status` / `?on` in the address is ignored.
* A 600-character reason is cut to 500.
* Enter in the reason sends it once.
* A task taken during a bulk action is caught by the check before the bulk call. The server-side gap is noted in the review
  under Questions.

## Score (each 0, ½, 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | journeys 1-7 done end to end |
| Next step obvious | 1 | Reload after a conflict; the bar only over shown rows |
| Plain words | ½ | "2 tasks match these filters" with no filter applied (journey 8) |
| Feedback and state | 1 | bar counts the rows shown; the change-since-ticked message names what to do |
| Correct data | 1 | hidden and raced tasks untouched (journeys 1, 2) |
| Error recovery | 1 | reason error on the field; Reload on 409 |
| Accessibility and screen sizes | 1 | 375 and 512 fit, 44 px actions, focus kept after actions, axe 0 |
| Speed | 1 | one request per list, no request per row; the check before bulk adds one list read |
| Visual quality | 1 | one filled button in the panel; compact phone rows (`unassigned-375.png`) |
| Trust and sources | 1 | no AI; Restricted unchanged; times name their zone |
| **Total** | **9.5 / 10** | **Pass (8 or more, no 0).** |

## Fix that raises the score
Base the "match these filters" line on the filters that were actually applied (+½).

## Could not test
* A real screen reader.
* An intended user's unaided walk (D17 and D20 stay with the founder).
* LCP and CLS numbers.
