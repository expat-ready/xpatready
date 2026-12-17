# Journey test: MINOR-BATCH-C1, reviewer role (16 Dec, head 7f532b44006d64cfb0b2a1068239dced3a6cd3f7)

Isolated copy c1 on :4491 (`xr_studio_c1`, Visitor visa configured). Never :4400. Live AI off, US$0. I used headless
Playwright (Chromium) with axe WCAG 2.2 A/AA. Fresh sample cases were opened with `acceptance/lib/m3.ts` `openCase`, and the
scratch scripts were removed afterwards.

## Journeys (the batch's walkable parts are on the client questionnaire)
1. **Main, client (QA-1143):** "I pick the province where I studied." Education history (2 of 2) › Province or territory.
   Expected: names in the list, and my pick is saved.
2. **Error, client (QA-1142):** "I typed my study dates the wrong way round." Education entry from 1 2015 to 6 2010. Expected:
   the end date is flagged in words, and the part's banner counts it.
3. **Control (QA-1142):** a residence status from 2015 to 2020, and the visit's own dates. Expected: no note on the residence
   status, and one note on the visit (its own check), not two. (Builder's live check, which I re-ran.)
4. **Sizes and keyboard:** journeys 1 and 2 at 400, 1024 and 1440 px, with the province picked by keyboard.
5. **Data underneath:** the stored value after the pick.

## What held
| Step | Result |
|---|---|
| J1 Province list | The select offers "Alberta", "Ontario", "Yukon"… and no two-letter code (screenshot `c1-province-400.png`). |
| J1 saved by keyboard | Focus the select, choose Yukon, Tab, then Enter on "Save and continue": the API answer reads `yt`. The form's own key is unchanged. |
| J2 period error | The end-date field is outlined red with "This ends before it starts: check both dates." The banner reads "Saved: 1 answer needs a fix" (`c1-education-400.png`). On the API, the section problem carries the row id. |
| J3 controls | `check_minor_batch_c1.ts` 12/12 PASS (residence 2015→2020 not flagged; the visit has one note only). |
| J4 sizes | scrollWidth equals the width at 400, 1024 and 1440 px (no sideways scroll). axe: 0 violations at all three. |
| Speed | Each part loaded to network idle in 1.08–1.24 s. LCP and CLS were not measured (no `JOURNEY_STRICT` walker run). |

## Break it (short)
* An end that only gives month and year, or only a year, is compared at the shared precision: 2015-01 against 2010-06 was
  flagged. I did not try a hostile file or two tabs: no fix in this batch saves records from a new screen.
* Every questionnaire part logs a console error: `GET /api/demo/status` answers 403 for the client actor. **Pre-existing**,
  not from this diff (review.md, Pre-existing 1). A `JOURNEY_STRICT=1` run would fail on it.

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1 saved `yt`. In J2 the wrong period is caught. |
| Next step obvious | 1 | The message says what to do ("check both dates"), and it sits on the field that needs the fix. |
| Plain words | 1 | Province names, no codes. The message is plain. |
| Feedback and state | 1 | Red outline, inline message, and the banner's "1 answer needs a fix". |
| Correct data | 1 | Stored key unchanged. The answer is still saved; only words are added. |
| Error recovery | ½ | Recovery (fixing the end to 2020) was proved through the API check only, not walked in the browser. |
| Accessibility and screen sizes | 1 | axe 0 at 400, 1024 and 1440. No sideways scroll. Province picked by keyboard. |
| Speed | ½ | About 1.1–1.2 s to network idle. LCP and CLS were not measured. |
| Visual quality | 1 | The error state matches the existing field-error pattern (screenshot). |
| Trust and sources | 1 | The Sample banner is shown. The province names are cited to canada.ca in `province-names.ts`. |

**Score: 9/10. Pass (8 or more, no 0).** To raise it: walk the date recovery in the browser, and run the strict walker for
LCP and CLS once Pre-existing 1 is fixed.

## Not tested
A real screen reader. An intended user's unaided walk (D17 and D20 stay with the founder). In a browser: the Shared library
approved row (QA-220), To review (QA-217, QA-238), the field-map page at 400 px (QA-190), the Preview double click (QA-281),
the History dialog (QA-254) and supplies (QA-259). These rest on their checks and on reading the code (review.md).
Screenshots are in the session scratchpad and are not committed.
