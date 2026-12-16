# Journey test (reviewer), QA314-JOIN-RACE, 13 Dec

Head `aa40113201a1f7b3176817ab67ee19afdab2f42d`. This is a tooling row with no UI change, so this test is scoped to the one journey the changed check walks.
Copy: `isolated.sh rv_qa314 4475 start --ttl 30`, stopped after.

## Journey
The content publisher wants to name IMM 5475's two unheaded parts.
1. They open To review › Proposals for the IMM 5475 group. Both "Unnamed section N of IMM 5475" rows say no printed heading was found.
2. They open the first row. Accept stays off and says why. They type a placeholder name, and Accept is still off. They type "Applicant and application details", and Accept comes on. They accept. The toast reads "Decided. It landed as …".
3. With the list read held 1.5 s, the list settles to one unnamed part. They open it, type the same name by keyboard, Tab to "Accept with this name" and press Enter at once.
4. Expected: the toast says "The library already holds a section of that name, so this part joins it; nothing new was added". The database has one section of that name, and no new waiting change.

## Results
* `CPU=4 node tests/check_forms_qa206_name_browser.cjs 4475 xr_studio_rv_qa314`, 2 runs: 16 passed, 0 failed, exit 0 each time.
* Break-it check: I removed the settle wait (the pre-20 Nov shape) and kept the hold. The run exited 1 with a TimeoutError at the "joins" words, which is the CI failure. The race is a test race, and the product keeps the Enter (`proposals.tsx:177-194`, native `disabled` in `controls.tsx:38`).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Both parts were decided, and the second one joined. |
| Next step obvious | 1 | Accept says why it is off until a name is typed. |
| Plain words | 1 | The join is told in words in the toast. |
| Feedback and state | 1 | A toast follows each decision, and the list settles. |
| Correct data | 1 | The check's SQL found one section and no new waiting change. |
| Error recovery | 1 | A placeholder name keeps Accept off. |
| Accessibility and screen sizes | ½ | Axe passed on the panel and the keyboard path worked, but only at 1440 px. |
| Speed | ½ | Not timed against the §9 budgets. |
| Visual quality | 1 | Nothing changed. |
| Trust and sources | 1 | Rules pass, US$0. |

**9/10, pass.**

Not tested: a headed walk by a person, 400/1024 px widths, a real screen reader, and an intended user (D17/D20 stay with the founder).
