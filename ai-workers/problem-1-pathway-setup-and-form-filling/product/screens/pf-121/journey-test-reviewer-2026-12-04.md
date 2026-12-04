# Journey test: PF-121 part 2 (R1.121 firm capability switches), reviewer, 4 Dec 2026

Head 6cf528953b702c48beae2431b0e69777dbd9de74, isolated copy :4652 (xr_studio_pf121b, PLATFORM_IDENTITY=local, live AI off), never :4400. Headless Playwright (no visible browser pane here), using only what a person sees, plus API and database reads underneath. The script was a throw-away in the reviewer's scratchpad; the builder's check was replayed twice (23/23 both times).

## Journeys
1. **Main (Owner):** "Which cases slipped a government deadline?" Cases, then At risk (7), then a case, then the header "At risk", then Government steps, where the line "Marked at risk on 4 Dec 2026: the due date of 30 Nov 2026 passed." **Held.** The header link moves focus to the "Government steps" heading.
2. **Main (Owner):** "Turn at-risk marks off for the firm." My account › Advanced: Space turns it off, a toast confirms, and one audit line is written (actor, true to false). Escalation is untouched. **Held** (builder's check W3, replayed).
3. **Alternate:** with the switch off, the case list shows no filter and no row marks; an old `/cases?filter=at-risk` link shows the whole list; the earlier mark stays on the case page. **Held.**
4. **Wrong role (Case Officer):** both switches read "On" with "Only an Owner or Admin can change this."; a click or Space changes nothing; the API PUT gives 403 with no audit line. **Held.**
5. **Wrong firm by URL:** the other Sample firm's Owner calls `GET /api/runtime/cases/<firm A case>/at-risk` and gets 404; with no session, 401. **Held** (no test covers it: review F3).
6. **Search plus filter:** with the filter on, search the at-risk case's client name and get "No at-risk case matches …". Under All cases, the same search finds it. **Failed** (review F1).
7. **Recovery:** a double click on a switch makes one change and one audit line. After a reload the stored value shows. **Held.**
8. **Screen sizes:** 1024 px and 200 % zoom (640 css px): no sideways scroll on Advanced or the filter; whole-page axe is clean at 1024 on all four views. **Held** (the test itself scans at 1440 only: review F2).
9. **Empty:** "No case is at risk" says what puts a case there (code read; the Sample data always had marks).

## Data underneath
`case_at_risk`: one mark per passed deadline. `module_event case.at_risk_marked`: one. `audit_event platform.setting.change`: one line per change, with actor and before/after. Nothing changes on a read-only click.

## Break it
Double click: safe. Bad case id: 404. Cross-firm read: 404. Officer change by API: 403. A stale `?filter=at-risk` link: safe. Found: search under the filter (Major: a wrong empty result, review F1).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | journeys 1 to 4 end to end |
| Next step obvious | 1 | header mark links to the step; filter beside the search |
| Plain words | ½ | "In Settings: Advanced" against the breadcrumb "My account"; part 1's Escalation line repeats its label and says "(Sample wording)" |
| Feedback and state | 1 | aria-checked, busy, toast, alert in place |
| Correct data | ½ | false "No at-risk case matches" for a name search (journey 6) |
| Error recovery | 1 | refusal words in place, stored value re-read, stale link falls back |
| Accessibility and screen sizes | 1 | keyboard path; axe clean at 1024 (whole page); 200 % without sideways scroll |
| Speed | 1 | list and filter in 414 ms; one call per view |
| Visual quality | 1 | `r-filter-1024.png`, `r-case-1024.png`, `r-advanced-officer-1024.png` (scratchpad) |
| Trust and sources | 1 | mark dated, due date named, no AI |
| **Total** | **9 / 10** | **Pass** (8 or more, no 0) |

Fix that would raise the score most: F1, search rule under the filter (raises correct data).

## Could not test
A real screen reader; LCP and CLS (no JOURNEY_STRICT harness in this check); an intended user's unaided walk (D17 and D20 stay with the founder).

## Round 2 (head 6f07a2e544ec5012ebe4f8d9e44a78c42fa4a6cf, diff-only journeys)
Walked on :4652 as the Owner at 1024 and at 640 css px 2x (200 %):
* Journey 6 again (find an at-risk case by search under the filter): own reference, case number (either case) and the client's name in mixed case each find the one marked case. A text matching nothing says "No at-risk case matches …". The answer comes about 1.5 s after typing; no sideways scroll.
* Stale link with the switch off (`/cases?filter=at-risk`): a notice says the filter is off and where to turn it on, and lists all cases. "Show all cases" works by Tab and Enter, but focus then drops to the page body (review round 2, N8). axe on `main` clean at both widths.
* Cancel a marked step by keyboard: the header's "At risk" goes at once (check line "break M1").

Score changes: Correct data ½ → 1 (F1 fixed); Plain words stays ½ (part 1's Escalation line only); Accessibility stays 1 (N8 is a Nit). **Total 9.5 / 10, pass.**
