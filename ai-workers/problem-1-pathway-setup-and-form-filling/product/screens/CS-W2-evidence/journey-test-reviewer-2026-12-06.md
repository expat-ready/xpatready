# Journey test, reviewer: CS-W2 part 7 `evidence` (PR #5488, head 5338c96260302edc05475f3170ff11415c55b0de)

Reviewer, 6 Dec 2026. Isolated copy `rv_csw2e` on :4452. Each start was stopped in the same command with a trap. Live AI was off; cost US$0.
This PR changes the database only: no screen, route or words. Section 2 of the skill (a visible-browser walk) and section 3
(Playwright, axe, widths) have nothing new to cover, so they were not run. The journeys below were run through the API and the demo's own loaders.

## Journeys
1. **Case officer, main path:** "I upload the client's passport on its line, read it, use it, and settle the difference."
   Done by check_csw2_evidence W7: upload 201, read 200, Confirm & use 200 (a check opens), resolve with a reason 200.
   Every evidence row of the case carries its case's firm: 9 lines, 1 document, 1 read, 8 values, 1 check.
2. **Case officer, alternate:** an upload with no checklist line, the staff and client-link doors, and a quarantined file.
   check_csd1u_staff_door passed 30/30, check_csd1_doors 36/36 and check_csd1_part3 22/22.
3. **Case officer, the reads and checks API:** check_c65_documents_api passed 74/74.
4. **Demo presenter:** Reset to the six, then Load the finished story. check_d1_reset_to_six passed 25/25 and the story loaded
   (13 lines, 4 documents, none without a firm).
5. **Operator, recovery:** rollback.sql, then the migration again on that demo-shaped data. It ran clean, and every row took the
   same firm as before. The migration's stop text names the rows and the `migrate resolve --rolled-back` command (suite DW7.1 fail).
6. **Wrong firm:** a firm B session writing under a firm A case is refused at the database (suite DW7.2 fail).
   The breaker's run showed firm B gets 404 on the evidence routes (break-report-r1.md).

## Data underneath
After each journey: no evidence row is without a firm, and none differs from its case's (or, for a document, its person's).
The gaps are the review's I1 (a document's person can be changed on update) and Question 1 (the person on a read, value or
check is not walled). Neither is reachable through the API paths walked.

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | W7 201/200/200/200; the demo reset and story loaded |
| Next step obvious | ½ | Not walked: no screen changed |
| Plain words | ½ | Not walked. The database refusal texts are technical, but no tested API path shows them |
| Feedback and state | ½ | Not walked |
| Correct data | 1 | Every row has its case's firm; the same firms after rollback and a second migration |
| Error recovery | 1 | The stop names the rows and the resolve command; rollback.sql then the migration run clean |
| Accessibility and screen sizes | ½ | Not walked (no UI change) |
| Speed | ½ | Not measured (no route changed) |
| Visual quality | ½ | Not walked |
| Trust and sources | ½ | Not walked |

**6.5/10.** That is below the pass line only because five UI criteria could not be judged on a schema-only PR. It is not a finding.
Not tested: a real screen reader, an intended user's unaided walk (D17/D20 stay with the founder), and QA-896 (/cases).
