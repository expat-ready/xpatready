# Journey test, reviewer role: PF-26 part 3a (R1.34 "one person's data as an export, logged"), 1 Dec 2026

Head `bcedb896ff36d9cba455d430ee36e14dc2d8b4de`. This part is **API only**: the screen and j_34 are part 6, and the request
answers 503 until parts 3b and 4 register. So no browser walk, axe check, width check or timing check was possible.
The journeys were walked one layer down, as the person who receives the package would read it.
That meant the exporter run in the job's transaction on a scratch database (127.0.0.1:54329), with the data read back each time.

## Journeys (persona: Client B, the data subject reading the package a Case Manager hands over)
1. **Main path.** Client B has a closed lead with attribution, a call, an internal note, a prospect where he is the subject, one where he is only a company's primary contact, a company link and an earlier record merged into his.
   Everything is in it (`check_pf26_sales_export.ts` line 3, PASS). **Held.**
2. **Merged records.** The earlier record's rows sit in the same sections (exporterCases, PASS). **Held.**
3. **Empty.** A person with no sales rows still gets all six sections, empty (exporterCases, PASS). **Held.**
4. **Another person.** A same-firm person's lead, call and note are absent (PASS). A family member and another firm are absent too (exporterCases, PASS). **Held.**
5. **Undone merge (break).** C was merged into B and the merge undone, so C is a separate person again. B's package holds C's
   email and name in `merges[].loserSnapshot` (script `/tmp/claude-0/-home-user-xpatready/2a6e01b7-e4a5-57d7-8751-5842eee952bc/scratchpad/undo.mts`, FAIL). **Broke.** Finding I1 in `review.md`.
6. **Lost prospect.** Client B wants to see that his deal was lost. The prospect row carries only `stageId`, with no label or kind,
   so he cannot tell lost from open (review I3). **Broke.**
7. **Erasure meets export (recovery).** A QUEUED export now holds the erasure (`check_pf21d_fo_eraser.ts`, 51/0). An export requested *during*
   the erasure transaction is not held (code reading, review I2). **Partly held.**

## Score (each 0, ½ or 1; N/A where there is no screen)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | ½ | Sections built and complete over the lineage; journeys 5 and 6 fail |
| Next step obvious | N/A | no screen (part 6) |
| Plain words | 1 | section titles are plain ("Companies this person is a contact of") |
| Feedback and state | N/A | no screen |
| Correct data | 0 | another person's data in the package (journey 5) |
| Error recovery | ½ | F3 closed for exports already queued; open during the erasure transaction (journey 7) |
| Accessibility and screen sizes | N/A | no screen |
| Speed | N/A | no budget applies to one exporter; the 5-line suite ran in seconds |
| Visual quality | N/A | no screen |
| Trust and sources | ½ | unmasked and complete, but the status and reasons are bare ids (journey 6) |

**2.5 of the 5 criteria that apply, i.e. 5.0/10 scaled. Fail** (below 8, and "correct data" is 0).
Fixes, most valuable first: I1, the merges filter (brings correct data back up); I3, the stage, reason and service labels (trust, task); I2, the request lock (recovery).

Not tested: any browser, screen reader or user walk (part 6). D17 and D20 stay with the founder.
