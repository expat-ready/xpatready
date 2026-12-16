# Journey test (reviewer): RQ-04, a case's client kind matches its pathway, 12 Dec

Head `14fb1b28012d34bb6a2b05ccd08208ef6d97f39b`. The row has no screen and changes none (the 409 reaches the existing opening screens as text), so the journeys were walked through the API and the database on the isolated copy `rq04r` (port 4751), not in a browser. Personas: the case officer (`user-O`) opening cases, and the database owner (a fixture or a direct write).

## Journeys
1. **Main path: the case officer opens a case for a person on an Individual program.** Expected 201 and a new PERSON client. Got 201 and PERSON. Held.
2. **Error: the same person client on a Corporate program.** Expected 409 in plain words, with nothing written. Got 409 `CLIENT_KIND_MISMATCH`: "This client is a person; this application is for an employer. Open it for the employer's client. Nothing was opened." There was also a field line on `clientId`. Case and client counts were the same before and after. Held.
3. **Recovery: the officer opens that person's case on an Individual program again.** Expected 201 with the client reused. Got 201, same client id. Held.
4. **Alternate: an employer on a Corporate program, twice.** Expected a new COMPANY client, then the same client reused. Got 201 and 201. Held.
5. **Direct write: a person client's case inserted straight into `runtime_case`, and updates of `combination_id` and of `client_id`.** Expected each refused by `case_client_kind_match`. All three were refused in its words. Held.
6. **Wrong firm, behind the walls (by hand, as `xr_app`).** With the case's firm set, a person client on a Corporate case was refused. With no firm set, `UPDATE 0`: the wall hides the row. Held.
7. **The step across the boundary: "Start next stage" onto a Corporate stage.** Read in the code, not walked. No Sample route crosses Pathways. If one did, the preview would offer the start and the start would answer a 500 (review Nit 1). Not held, but not reachable today.
8. **Data underneath after a demo reset and the configured checkpoint load.** Both returned 201 with the trigger on. Every case's client kind matches its combination. Held.

## Break it
* An opening with no client given gets a client of the right kind made for it, so the trigger lets it pass. A client of another firm is refused by the foreign keys (CS-K1's line, still green per the builder). An unknown basket key stays PROGRAM_NOT_KNOWN. A prospect won again as the other type cannot race an opening into a mismatch: it takes the firm's opening lock and changes only a client with no case. Findings: none beyond the review's Nits 1-3.

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1-6 and 8 |
| Next step obvious | 1 | The 409 says whose client to choose, with a field line |
| Plain words | 1 | The message above, no codes in the sentence |
| Feedback and state | 1 | "Nothing was opened"; the counts are unchanged |
| Correct data | 1 | Journey 8 query; counts in journey 2 |
| Error recovery | ½ | Journey 7: an unmapped refusal would answer a generic 500 |
| Accessibility and screen sizes | ½ | No new screen. The existing screens' display of the 409 was not walked |
| Speed | 1 | The API answers took well under 1 s in the suite run |
| Visual quality | ½ | Not applicable to an API row, and not walked |
| Trust and sources | 1 | Values labelled Sample; requirement IDs cited in the hint and the files |
| **Total** | **8.5 / 10** | Pass (8 or more, no 0) |

To raise it: map `case_client_kind_match` to a 409 in `main.ts` ProblemErrors (journey 7), and do one walk of the opening screen showing the 409 at 1024 px.

Could not test: a browser walk, a screen reader, an intended user's unaided walk (D17 and D20 stay with the founder).
