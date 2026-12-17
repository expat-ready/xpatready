# SALES-ROLE journey test: Sales / Intake (reviewer, 17 Dec 2026)

Commit under review: 3566e2f80a. The browser walk ran on an isolated copy (`tools/isolated.sh`, port 4448, Local identity,
Live AI off, US$0). The shared checkout had moved to e5ba245e2e by then, so the browser steps show that code. For
3566e2f, the UI is judged from its source and the breaker's walk (break-report.md), which ran on 3566e2f. The Sample case
officer (user-O, "Jordan Reyes") was switched to SALES_INTAKE by its one live grant, as check_sales_role.ts does.
No concept.md exists; journeys come from the row (P-1049) and the PR body.

## Journeys
1. **Main.** A sales person works the pipeline: Leads, then Prospects, then Bookings. All load, with no console errors, axe clean, no sideways scroll. DW2/DW3 prove create, edit, log-call, lose, booking create/edit and retainer draft/send on the API.
2. **List.** They check whether a client already exists: /clients lists code, name, kind and cases, with names as plain text. Held.
3. **List.** They check a case's status: /cases lists number, client, applications, type, status and opened date, with numbers as plain text. Held. At 3566e2f an **Open a case** button is also shown, and it leads to a form that fails (review finding 2).
4. **Wrong role by URL.** `/cases/<id>` gives "This case could not be opened". On 3566e2f the words are "(simulated) works on configuration" (review finding 3). `/clients/<id>` gives "You cannot open this client" (3566e2f added **Try again**). `/platform/team` gives "Staff: manage" needed. `/platform/reports` gives "no report permission". All refused.
5. **Wrong role by URL, a client's cases.** `/cases/clients/user-P`: at 3566e2f it lists every person on each case (review finding 1a). On e5ba245 it shows "No one added yet" (untrue) and **Open a case for Client A** (finding 2).
6. **Search.** At 3566e2f, typing a dependant's name finds their case (finding 1b, breaker #2).
7. **Boundary: Team.** An Admin invites as Sales / Intake (201). A Case Officer and Sales itself are refused (DW5).
8. **Home.** "Get your firm ready", Needs you and Bookings today load. Failed requests appear in the console: `/api/runtime/corporate` gives 403 on every page (review finding 5).

## Data underneath
* The role has exactly 21 keys, all GENERAL. The six other roles keep their counts (Owner 237, Admin 219, Case Manager 148, Case Officer 101, Billing 46, Read only 40).
* Read only and Billing still read both lists and open cases (DW4).
* The sweep (every GET route, Sales against no keys): routes opened only by Sales's keys are leads, prospects, bookings, retainers, duplicates review, `/api/runtime/clients` and `/api/runtime/cases`. No case, client, form, document, invoice or payment detail route answered 2xx.

## Break-it
Typing case, client and form addresses: refused. `x-actor` swapped to another person with the Sales session: still Sales (breaker). A made-up session: 401.
Two-tab and hostile-file attempts: not applicable, because the role adds no write path.

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Leads, prospects, bookings and retainers work; both lists read (DW2, DW4, walk) |
| Next step obvious | ½ | A dead-end **Open a case** on /cases and on the client's cases page (finding 2) |
| Plain words | ½ | "(simulated) works on configuration" on 3566e2f; "open its case from the client's page" (findings 3, 4) |
| Feedback and state | ½ | **Try again** on a refusal that cannot succeed (3566e2f); "No one added yet" on e5ba245 |
| Correct data | ½ | The list leaks people and search reaches dependants' names (finding 1) |
| Error recovery | 1 | Each refusal page keeps the frame and menu; Back works |
| Accessibility and screen sizes | 1 | axe 2.2 A/AA: 0 on /cases, /clients, leads, pipeline, bookings; fits at 400, 1024 and 1440 px; keyboard order is logical |
| Speed | ½ | Pages settle in about 2.1-2.9 s including a fixed 0.8 s wait; LCP not measured against STANDARDS §9 |
| Visual quality | 1 | Team look; plain-text cells match the table (screenshot at 1440 px) |
| Trust and sources | ½ | Sample banner shown; console errors on every page (finding 5) would fail `JOURNEY_STRICT=1` |

**Total: 7 / 10. Below the pass line (8), with no criterion at 0.** Fixes in order of value: hide people and narrow the
search for list-only readers (finding 1); hide both Open a case buttons without `agent/case:create` (finding 2); stop the
`/api/runtime/corporate` 403 per page (finding 5); words (findings 3 and 4).

## Not tested
* A real screen reader.
* An intended user's unaided walk (D17/D20 stay with the founder).
* The seeded-database migration apply (the builder reports it).
* LCP and CLS under `JOURNEY_STRICT=1`.
* 200 % zoom (the breaker checked 720 px).

## Round 2 (reviewer, 17 Dec 2026, commit c30d5b2c18)
This round has a new isolated copy on port 4449 (Local identity, Live AI off, US$0, stopped afterwards). Playwright and axe 2.2 A/AA ran on it. The Sample case officer was switched to each role by its grant.
* **List (3).** /cases as Sales: no Open a case, search hint "Case number or your own reference". 0 console errors and 0 failed requests.
* **Wrong role by URL (4).** `/cases/<id>` reads "Your role sees the case list but does not open cases. Ask your firm's Owner or Admin." `/clients/<id>` reads "You cannot open this client", with no Try again.
* **A client's cases (5).** `/cases/clients/user-P`: 2 cases. The columns are Case, Combination, Status and Opened, with no People column and no Open a case. Read only and Case officer still see People.
* **Search (6).** `?q=Sales` (a client's name) returns "No case matches", and the hint names the two searchable fields.
* **Home (8).** No `/api/runtime/corporate` 403. 0 console errors.
* axe: 0 serious or critical on every page. No sideways scroll at 400, 1024 or 1440 px. Pages settle in 1.8 to 2.4 s, including a fixed 0.6 s wait.
* The typed case address still logs 7 refused reads (403) in the console: the case page asks for its parts at the same time. That is the case page's own behaviour, outside this diff.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | As round 1; both lists read |
| Next step obvious | 1 | No dead-end Open a case for Sales on either page |
| Plain words | ½ | Sales' words are fixed. The client refusal still names a key ('"Case: show" permission'), and Read only gets a wrong refusal on writes (review Nit 8) |
| Feedback and state | 1 | No Try again on a refusal; no untrue "No one added yet" |
| Correct data | 1 | No people on rows; search covers only the columns the list shows (DW4, walk) |
| Error recovery | 1 | Refusal pages keep the frame and menu |
| Accessibility and screen sizes | 1 | axe clean; fits at 400, 1024 and 1440 px |
| Speed | ½ | 1.8 to 2.4 s with a fixed wait; LCP not measured |
| Visual quality | 1 | Screenshot of the client's cases page at 1440 px: team look, four columns |
| Trust and sources | ½ | Sample banner shown; 7 console 403s on a typed case address |

**Total: 8.5 / 10. Pass.** Not tested: a real screen reader, an intended user's unaided walk (D17/D20), LCP and CLS under `JOURNEY_STRICT=1`.
