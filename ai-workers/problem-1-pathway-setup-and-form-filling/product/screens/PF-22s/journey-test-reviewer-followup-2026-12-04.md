# Journey test: PF-22s part 5 follow-up, refused custom-field values (reviewer, 4 Dec)
* **What and where:** head `24a537068c23b3f5b9782e70ae19ff537a211cf1`, PR #4918. This follows up #4880, R1.95 (custom fields and saved views).
* **Copy:** isolated copy `rev_pf22f` on :4541 with `PLATFORM_IDENTITY=local`, live AI off. The copy was stopped and removed afterwards.
* **How it was walked:** headless Playwright at 1440 px, one person's actions. API and SQL were used only to set up two fields and to compare the page's checks with the server's. The screenshots are in my scratch folder and are not committed.
* **Scripted run:** `tests/check_pf22s_views_browser.ts` gave 49/49.

## Journeys
| # | Persona and goal | Steps | Expected | Result |
|---|---|---|---|---|
| J1 | The Owner (Representative (Sample)) opens a pasted link: "Show me the Pipeline with this filter." | open `/front-office/pipeline?view=list&cf.<text>=a%00b` | Frame L: "This filter could not be used", named, with Remove it; the list still shown | **Held.** The notice names the field. All 3 prospects are listed. The list request carried no cf word (200). There was no list error. |
| J2 | Same person: recover | focus Remove it, then Enter | The word leaves the address and the notice goes | **Held.** The address is `?view=list` and the notice is gone. |
| J3 | Hostile: a 501-character value | open the address | Held back, as J1 | **Held.** No sideways scroll at 1440 px. |
| J4 | Hand-typed: 101 values for a choice field, or 501 units that trim to "abc" | page check compared with the server's list route | The page refuses whatever the server refuses | **Held** on the head: 14 of 14 inputs agree. The test does not guard the 500 rule (Important 1 in `review-views-followup.md`). |
The scripted check covers the rest: BR-11..16 (the saved-view and filter rules), frames E, F and M, 409 with Reload, axe and 375/1024/1440 px.

## Data underneath
* The server's own answer for each probed value: 422 `INVALID` ("This is too long: at most 500 characters.", "Use letters, digits and punctuation only.", "Invalid input" for 101 values), or 200.
* The page's check gives the same yes or no for every value.
* Nothing was written by a read.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1: the list opens with the usable part applied |
| Next step obvious | 1 | Remove it beside the notice (J2) |
| Plain words | ½ | The notice gives three possible reasons at once (Nit 2 in the review) |
| Feedback and state | 1 | A red notice that names the field; "The other filters are applied." |
| Correct data | 1 | 14 of 14 page/server agreements; no cf word is sent for a refused value |
| Error recovery | 1 | One click (J2); the list is never lost |
| Accessibility and screen sizes | 1 | Keyboard Remove it; axe and sizes in the check; no sideways scroll at 1440 px |
| Speed | 1 | The list settled with no wait over 1 s in the walk |
| Visual quality | 1 | Team notice, full width above the filters (screenshot nul-refused-1440) |
| Trust and sources | 1 | No AI step; the field is named by its label |
| **Total** | **9.5 / 10** | **Pass: 8 or more, and no criterion at 0** |

**Fix that would raise the low score:** one sentence per reason in `cfProblem`'s limit line (`contract.ts:77`).

## Could not test
* A real screen reader.
* An intended user's unaided walk: D17 and D20 stay with the founder.
* LCP and CLS under `JOURNEY_STRICT=1`.
* A headed browser.
