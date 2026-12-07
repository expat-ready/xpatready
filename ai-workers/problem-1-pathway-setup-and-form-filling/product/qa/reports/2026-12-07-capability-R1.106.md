# qa capability R1.106 (AS-1 Express Entry and FSW scores): re-walk after #5514, 7 Dec ~04:4x IST

Asked by Lead 43 through the Founder desk. Cloud qa, Opus 5.5 medium (P-930). Main **00a09e699**: #5514 (merge f44d143cf), then #5491 and #5512, which touch no assessment, eligibility, grid or j_106 file. Fresh isolated copies (`PLATFORM_IDENTITY=local`), live AI off, US$0. The earlier R1.106 report is #5479 (Partial; it now conflicts and belongs to another lane). This verdict is written on a fresh branch and supersedes it.

## Verdict
**Partial: clause 1 confirmed, clause 2 not, on screens.** #5514 fixed QA-899 to QA-902: words, sources with page, quote and date, and no earned 0 under missing points. It all holds on two fresh copies. Answering on screen gives the right scores from the cited grids, each with its parts. But an unreadable answer is accepted. "abc" as the age runs, is stored, scores an **earned 0** on the FSW Age line ("0 so far"), and drops out of "Missing answers". So a wrong answer stops saying what is needed (**QA-906**, Major). P-339 holds: j_106 passed on GitHub on main (below). Works waits only on QA-906.

## Runs (twice each, fresh copies)
| Run | Copies | Result |
|---|---|---|
| j_106, recorded (`walk.mjs`) | 2 | **11/11** each |
| `tests/qa/r1106_screens_walk.ts` (#5479's walk, on main): the lead and the prospect, nothing answered, 400/1024/1440, axe | qa106s1, qa106s2 | **34/34** each (was 22/34: QA-899..902 now pass) |
| `tests/qa/r1106_answers_walk.ts` (**new**): answers typed on screen, sources opened, wrong input | qa106v1, qa106v2 | **12/14** each, the same 2 FAIL (QA-906) |

## What works, by screens (Owner "Representative (Sample)", lead L-00001, FSW release)
* **Clause 1, scores from cited rules with their parts.** Assess › Federal Skilled Worker Program › Run gives two tables, "Score: Comprehensive Ranking System" (25 lines) and "Score: Federal Skilled Worker selection factors" (11). Factors are in words ("Age (Sample wording)"…), with points and maximum.
  * "Sources of the points (25)" and "(11)" open to the canada.ca page (linked), the section, "(read 2026-12-05)" and the official quote on **every one of the 36 lines** (A1).
  * The rules show page, date and quote (S3).
* **Answers give the scores.** From a missing answer's link ("Answer: The person's age in years"), the sheet opens on that field. I entered age 29, marital status single, and first official language CLB 9 in all four abilities, with a reason for the re-run. The new run shows:
  * CRS: Age **110**/110, first language reading **31**/34.
  * FSW: Age **12**/12, first language reading **6**/6.
  * Totals: "234 so far" and "36 so far", with the missing points still "—".
  * These match the official CRS grid (age 20-29 without spouse 110; CLB 9 without spouse 31) and the FSW grid (age 18-35 12; CLB 9+ 6 per ability).
  * Age leaves "Missing answers" (30 → 24). Underneath: one `fo_assessment` row per run (A4-A7).
* **Clause 2 when nothing is answered.** Every missing answer is in words, never as a data key. Every missing point reads "—"; an all-missing total reads "—", never 0. The prospect page shows the same card. No sideways scroll at 400, 1024 or 1440, axe serious/critical none, no page error.

## Bug
**QA-906 · Bug · Major** (R1.106 clause 2; FO-15s BR-4 "never 0 for missing"; P-170). An unreadable answer is stored and scored as an earned 0, and it leaves "Missing answers".
* **Cause:** the grid facts (age, marital status, education, second language…) are not canonical fields, so `api/src/configurator/eligibility.door.ts:114,120` sends `value_type: null`. The sheet then renders a free-text box: `type="text"` for age, no number check (`NOT_A_NUMBER` never shows), and no choice list for marital status, which takes free text.
* **What a person sees:** "abc" as age → Run → the run is stored (1 → 2 rows) → FSW Age reads **0**/12 and the total reads "0 so far", and "Missing answers" no longer asks for age.
* **Expected:** a non-number is refused on its field in words and nothing runs; or it is read as missing ("—", still listed), never as an earned 0.
* **Evidence:** A3 and A3b FAIL twice (screenshots are not committed: `.gitignore` keeps qa PNGs out). The check is `tests/qa/r1106_answers_walk.ts`; it fails today and passes when fixed.
* **Owning lane (guess):** screens (FO-15s) with configurator (AS-1c grid facts' types and allowed values).

## P-339
* walks run [47713589715](https://github.com/expat-ready/xpatready/actions/runs/47713589715): **j_106 PASS 11/0/0 on main f44d143cf** (#5514's merge). Item-proof [47713589640](https://github.com/expat-ready/xpatready/actions/runs/47713589640) succeeded on the same commit. Nothing in the area changed between f44d143cf and 00a09e699.
* j_106 walks underneath (API), so it cannot see QA-906. Once QA-906 is fixed, Works needs this report's two screen checks green on the fixing commit plus that PR's walks-on-merge j_106 PASS.

## Not tested
* The shared demo :4400: there is none in a cloud container.
* A headed walk: there is no display. The headless screen walks and screenshots stand in.
* c8 coverage: this is a records-only re-walk.
* The case side (CS-106c, j_106 W5) is still a code-text check, as #5479 noted.

## Records
* `clauses.tsv` R1.106: clause 1 **confirmed**, clause 2 **not** (QA-906).
* `CAPABILITIES.md` R1.106 stays Partial at 00a09e699.
* `BUGS.md` adds QA-906.
* QA-899..902 were raised in #5479 and never reached main's BUGS.md. They are fixed on 00a09e699 (screen walk 34/34 ×2), so they need no open row. #5479's rows should not be merged as open.

## Questions for the Lead
1. Close #5479? This PR records the same row on main's head and says QA-899..902 are fixed.
2. Should QA-906's fix give the grid facts types and lists (age a number, marital status a choice), or read an unreadable answer as missing? Either passes the check.

## Suggestions
* *Needed for the proof · Capability:* QA-906's fix, with the check `r1106_answers_walk.ts`.
* *Later · Capability:* the marital-status choice list (free text today: "single" works, but a typo is not caught).
