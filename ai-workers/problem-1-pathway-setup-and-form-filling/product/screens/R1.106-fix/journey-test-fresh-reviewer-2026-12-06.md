# Journey test: fresh reviewer, R1.106 fix (FO-15s Assessment panel), 6 Dec 2026

Head `16171e4f584e13c9d4030326301de2c86b5da0bd`. Isolated copies `fresh106` :4495 (qa's walk) and `fresh106b` :4496
(my walk, scratchpad `js/walk2.mts`); `PLATFORM_IDENTITY=local`, live AI off, US$0. Never :4400.

## Journeys
1. **Main path.** The Owner, as the representative, on lead Client A, chooses Assess › Federal Skilled Worker Program › Run with nothing answered. Expected: score tables in words, "—" for every missing point and total, missing answers in words, rules with page, date and quote.
2. **Alternate.** The same with age 30 answered. Expected: the FSW total reads "N so far", and the CRS total stays "—" (age waits for marital status).
3. **Sources.** Keyboard only: focus "Sources of the points", press Enter, and read each line's section, date and quote.
4. **Across the boundary.** The lead is engaged into a prospect, and the prospect's card shows the same words (qa walk).
5. **Screen sizes.** Checked at 400, 1024 and 1440 px, and at 512 px (200 % zoom of 1024).
6. **Error / recovery.** A grid citation the port refuses is left off its line and the run still completes. Not walked: W3 in `check_r1106_grid_words.ts` covers it.

## What held
* Journey 1: qa walk 34/34 on the lead and the prospect. Totals `["—","—"]`, 0 data keys among the missing answers and score lines, grids named "Comprehensive Ranking System" and "Federal Skilled Worker selection factors". Rules show the canada.ca page, the section, "read 2026-12-0x" and the quote.
* Journey 2: totals `["—","12 so far"]`. The FSW Age line reads 12 of 12, and the CRS Age line reads "—". The toast "Assessment run for 1 program." appears, and the run took 638 ms.
* Journey 3: Enter opened "Sources of the points (25)". It shows one page heading and 25 lines, each with its section, its date read and a quote such as "Age | 100 | 110".
* Journey 4: the prospect's card shows the same words and totals (qa walk S1–S3 prospect).
* Journey 5: no sideways scroll at 400, 512, 1024 or 1440 px. axe (WCAG 2.2 AA) finds no serious or critical issue, including with the sources open. No console or page errors.
* Data underneath: one `fo_assessment` row after one run. My guessed read route (`/api/front-office/leads/:id/assessments`) answered 404, so the stored JSON was not read through the API. The port's fields are proved in W3.

## Findings
None of Blocker or Major severity.
* **Minor:** every factor and fact ends "(Sample wording)", so a 25-line CRS table repeats it 25 times. This is the ruling's label, so it is not a finding, but it adds a lot of noise.
* **Minor:** the walk's source check does not open the fold-out. See review Nit 2.

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1–4 complete on the product's own screen |
| Next step obvious | 1 | Missing answers are links that open the sheet at the field |
| Plain words | ½ | No data keys, but the "(Sample wording)" suffix sits on every line, and the list of 30+ missing answers is long |
| Feedback and state | 1 | "—", "N so far", the run toast and "Can't tell yet" |
| Correct data | 1 | The FSW age band gives 12 of 12; totals match the lines; the label is part of the grid's hash (W1) |
| Error recovery | ½ | A refused citation is proved only in a unit test (W3); recovery was not walked in the browser |
| Accessibility and screen sizes | 1 | axe clean; the sources open by keyboard; 400, 512, 1024 and 1440 px |
| Speed | 1 | Each run under 0.8 s |
| Visual quality | ½ | Team components and aligned tables, but the CRS block (25 rows plus sources) is very long |
| Trust and sources | 1 | Page, section, date and quote on every score line and rule; Sample labelled |

**8.5 / 10. Pass** (8 or more, and no criterion at 0). To raise the ½ scores: walk the refused-citation path in a browser, and shorten the repeated Sample label (for example, one note per table). The second is founder or Lead scope, not part of this PR.

## Not tested
* A real screen reader.
* Two tabs running at the same time, and hostile text in labels (the import and the database CHECK refuse blank and invisible text: W1 and `migration.sql`).
* An intended user's unaided walk (D17 and D20 stay with the founder).
