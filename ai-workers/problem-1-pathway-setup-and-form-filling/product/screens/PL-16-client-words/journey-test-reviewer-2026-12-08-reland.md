# Journey test: PL-16-RELAND, reviewer, 8 Dec 2026

Head `4dc4b10fb61e85264697c93559a7b07331e80275`. I ran this on an isolated copy `rvpl16b` on :4442, loaded from the configured checkpoint, with live AI off. Playwright walked the screen headless, using what a person sees: the field labels, the selected option and the Save button. The script is `/tmp/claude-0/s/623692778568/scratchpad/journey.mts`, a scratch file that is not committed.

## Journeys
1. **Main path (Client A, the client):** "I tell them my citizenship and where I was born, and it stays."
   * The officer opens a Visitor visa case for Client A.
   * As Client A, I walk the parts and find Personal details (part 9 of 21).
   * In "Country of citizenship" I type "Kenya" on the keyboard, and in "Country or territory of birth" I pick India.
   * I press Save and continue, then reload the part.
   * Expected: Kenya and India are still selected.
2. **Across the screen boundary (case officer):** the officer's Agent view of the same case reads citizenship "Kenya" and birth "India". There is no "Afghanistan" anywhere.
3. **Empty state:** an unanswered country list starts on "Choose…", never on a country.
4. **Sample answers (scripted, `check_pl16_client_words.ts`):** each country question gets the value `sample()` gives it, India / "IND", and reads back the same in the client view and the Agent view.
5. **Off-list answer (scripted, the same check):** a saved "Atlantis" stays shown as "Atlantis (not on the list)", and a saved "ISR" is shown as "Israel (as saved: ISR)".
6. **Wrong role / two tabs:** not walked again. #5900's journey reports cover them, and this diff touches no route.

## Results
| Step | Result |
|---|---|
| Case opens, client reaches the part | PASS (201; part 9) |
| Empty list starts on "Choose…" | PASS (`["Choose…","Afghanistan"]`: Afghanistan is the 2nd option, never preselected) |
| Keyboard type-ahead picks Kenya; India picked | PASS |
| After reload, the page shows Kenya / India | PASS |
| Officer's Agent view reads them back | PASS `{"person.citizenship":"Kenya","person.birth_country":"India"}` |
| axe WCAG 2.2 A/AA at 1024 px, serious or critical | PASS, 0 |
| 400 px, no sideways scroll | PASS, 0 px |
| Console and page errors | PASS, none |
| Save and continue round trip | 389 ms |
| r1c budget, case page first view | 1192 ms against 1 s (Pre-existing P1 in `review-reland.md`) |

## Data underneath
Each answer read back with the same value it was given, in both views: Kenya, India, IND and KEN, all checked in `check_pl16_client_words.ts`. The data checks found nothing wrong.

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Kenya and India saved and shown again after reload |
| Next step obvious | 1 | "Part 9 of 21", Save and continue |
| Plain words | 1 | "Country of citizenship", questions put to "you", "Why we ask" |
| Feedback and state | 1 | "Saved" mark; the selected value persists |
| Correct data | 1 | Agent view = what was put; no first-entry swap |
| Error recovery | ½ | Off-list answers stay shown (scripted); I did not walk a failed save |
| Accessibility and screen sizes | 1 | axe 0; keyboard type-ahead; 400 / 1024 px |
| Speed | ½ | Save 389 ms; the case page's first view is 1192 ms on this loaded machine (budget 1 s) |
| Visual quality | 1 | 400 px screenshot is clean: team look, Sample banner apart |
| Trust and sources | 1 | Sample banner; the lists are IRCC's IMM 5257 lists (cited in `country-lists.ts`) |

**9/10. Pass, no 0.** To raise speed, CI's timing on the head has to clear the 1 s case-page budget. To raise error recovery, walk a refused save.

## Not tested
* A real screen reader.
* An intended user's unaided walk (D17 and D20 stay with the founder).
* A headed browser: this run was headless.
* `JOURNEY_STRICT` LCP and CLS.
