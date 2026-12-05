# Journey test: PF-22s part 5 Views menu and More filters (fresh reviewer 2, 4 Dec)
* **What and where:** head `d395e3dc907e0463aab35f05054f8293fa909073`, PR #4880, R1.95 (custom fields and saved views).
* **Copy:** isolated copy `rev_pf22j` on :4542 with `PLATFORM_IDENTITY=local`, live AI off. The copy was stopped and removed afterwards.
* **How it was walked:** headless Playwright, one person's actions, with API and SQL used only for setup and for the checks underneath. The screenshots are in the reviewer's scratch folder and are not committed.
* **Scripted run:** `tests/check_pf22s_views_browser.ts` on a separate copy (:4541) gave 48/48.

## Journeys
| # | Persona and goal | Steps | Expected | Result |
|---|---|---|---|---|
| J1 | The Owner (Representative (Sample)): "Show me prospects with a budget between 1,000 and 5,000, and keep that filter." | Pipeline › List; keyboard to + More filters, then Enter; Field Budget, from 1000, to 5000, Apply filter; on Views, ↓ then Enter; type a name, then Enter; reload | A chip that reads "Budget: 1000 to 5000"; only Jiya is listed; the panel lists "Budget is 1000 to 5000"; "Saved “Budget 1-5k”."; after the reload, "Views: Budget 1-5k" | Held. The list loaded in 414-565 ms. ↓ focused "Save current filters as a view…". |
| J2 | Same person, alternate path: opens a link carrying only `?saved=<id>` | open the address | The view is named; the state is honest; one click recovers | "Views: Budget 1-5k · ● Changed", with Replace and Save off and Discard changes on. The default list is shown, so nothing is widened. Agreed by design. |
| J3 | Error: a typed `cf.budget=.5..` | open the address | "This filter could not be used", with Remove it | Held: "“Budget” needs numbers (below a million billion). The other filters are applied." |
| J4 | Hostile: `cf.notes=a%00b`, then 600 spaces + `express` | open the address | Held back and named (frame L) | **Not held.** The list error shows "One field needs a change: cf.notes: … Nothing was saved. Try again". The chip's × and Clear filters recover. This is Nit 1 in `review-views-fresh-2.md`. |
| J5 | Wrong role: the Case Officer renames the Owner's personal view by API | PATCH | 404 | 404 |
| J6 | Screen sizes: List with `cf.notes=Express`, Views open, at 400 and 1024 px | open the menu | No sideways scroll; axe clean | scrollX 0 at both widths; axe found no violations |
The scripted check covers the rest: BR-11..16, the empty shared view, the Board opening the List, 409 with Reload, a leaver's view, and the 80-character name at 375 px.

## Data underneath
* **J1:** the view saved once. The address carries `cf.budget=1000..5000&saved=<id>`, and after the reload the view applies the same filter.
* **Server enforcement:** the 404 (J5) and the 403 SHARE_NOT_ALLOWED (scripted) are decided on the server.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1 end to end by keyboard and screen |
| Next step obvious | 1 | "Changed" with Discard changes (J2); "Choose a filter first." when nothing is set |
| Plain words | ½ | Clear on the happy path. The J4 list error shows `cf.notes` and "Nothing was saved" on a read. |
| Feedback and state | 1 | "Saved “…”", ✓ on the active row, the Changed pill, the dropped and empty lines |
| Correct data | 1 | J1 filter and view as entered; the scripted SQL and API reads |
| Error recovery | ½ | J3 is held back and named. J4 fails the whole list (it recovers via the chip's ×). |
| Accessibility and screen sizes | 1 | axe clean at 375/400, 1024 and 1440 px; keyboard path; no sideways scroll |
| Speed | 1 | List 414-565 ms; no wait over 1 s |
| Visual quality | 1 | Team tokens, one row of controls (screenshot J2) |
| Trust and sources | 1 | No AI step. "Shared · made by …" and "a former staff member"; "A shared view never shows anyone more than they may already see." |
| **Total** | **9 / 10** | **Pass: 8 or more, and no criterion at 0** |

**Fix that would raise the low scores:** hold back the values the request check refuses (NUL, over 500 characters, over 100 values) in `cfProblem` (Nit 1). That lifts both plain words and error recovery.

## Could not test
* A real screen reader.
* An intended user's unaided walk: D17 and D20 stay with the founder.
* LCP and CLS under `JOURNEY_STRICT=1`.
* A visible, headed browser: the walk ran headless, with screenshots at each decision point.
