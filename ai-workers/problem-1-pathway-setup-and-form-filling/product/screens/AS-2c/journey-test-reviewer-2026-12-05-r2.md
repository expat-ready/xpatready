# AS-2c journey test (reviewer role), round 2, 2026-12-05

Head reviewed: `f9fe4d356edeb9454d1705a570cd2bd47aa8c9b5`. This is diff only against `169ec64e8d`: only the journeys the fixes touch were walked again.

Setup:
* An isolated copy `rv2_as2c` on port :4437, with `PLATFORM_IDENTITY=local`. Never :4400.
* Live AI off. Cost US$0.

There is still no screen: the Share dialog is AS-2cs. Each journey was walked as the route a person's click calls.

**Score: 9/10, a pass** (8 or more, no criterion at 0).

## Journeys walked again
| # | Who | Goal | Expected | Result |
|---|---|---|---|---|
| 1 | The firm's Owner | Give a prospect a copy of their result (5 streams × 2 profiles) | 201 and a readable PDF | Held: j_107 23/23, run twice |
| 2 | Owner | Share a lead's result before Engage | 409 "Engage first" | Held (live on :4437, and check DW1) |
| 8 | Client (reads the PDF) | Read the outcome and its sources | Plain words; accents and dashes as written | Held: "José", "…", "·" and "–" print as themselves (`pdftotext`). Long URLs are still broken mid-line |
| 9 | Owner, a client with a firm `case_client` link and no prospect | Share | 201 | **Held live**: 409 before the link, 201 after. The audit line has `caseClient: true` |
| 9b | Owner, a person linked only by **another** firm's `case_client` | Share | Still 409 | Held: 409 ENGAGE_FIRST |
| 10 | Owner, a Not-eligible run of 12 rules whose last rule failed | Share | The failed rule is named | Held (check DW11): it is listed first, and the met ones are cut and counted |

## Data underneath
* There is one share row and one audit line per 201.
* For a case client, the audit line has `prospectId: null`.
* I parsed the PDFs by script: the offsets are exact and the decoding round-trips.

## Findings
These are the same two Nits as in `review-r2.md`; none is new here:
* **Minor**: an undotted fallback key would still print.
* **Minor**: a decomposed (NFD) accent prints "?".

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | 10 of 10 copies, plus the case-client share |
| Next step obvious | 1 | A client is no longer told to "Engage the lead first" |
| Plain words | 1 | The outcome words; a missing question's wording becomes "One more answer (your consultant will ask you)" |
| Feedback and state | 1 | 201 returns the key and hash; a refusal stores nothing |
| Correct data | 1 | The failed rule is never cut; the firm scope of the client read holds |
| Error recovery | 1 | Unchanged from round 1 |
| Accessibility and screen sizes | ½ | No screen yet; the PDF has no tags (AS-2cs) |
| Speed | 1 | Each share is well under 1 s |
| Visual quality | 1 | Correct characters now; a plain text PDF, as the row asks |
| Trust and sources | 1 | Each rule shows its source and read date, or "Sample"; the footer has the release and fingerprint |

Total: 9.5, rounded down to **9/10**. The remaining half point is for accessibility.

## What I could not test
* A real screen reader.
* The founder's walk (D17 and D20).
* The Gotenberg path.
* A client created by opening a case. Open-case was refused here, with no released non-provincial combination, so the link was made by SQL.
