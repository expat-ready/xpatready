# qa capability R1.106: re-walk after #5556 and #5563 (QA-906), 7 Dec ~11:3x IST

Asked by Lead 46. Cloud qa, Opus 5.5 medium (P-930). Main **aa8cca580** (#5653), fetched 11:28 IST. #5563 (QA-906, merge 22d6d81d0f) and #5556 (qa screenshots not committed, merge 5dfc66233b) are on it. Between 22d6d81d0f and aa8cca580 the only change in R1.106's area is in `ports/mailbox.ts` and `ports/messages.ts`, which no assessment file reads. Fresh isolated copies (`PLATFORM_IDENTITY=local`), live AI off, US$0. This follows `2026-12-07-capability-R1.106.md` (main 00a09e699: clause 1 confirmed, clause 2 not on QA-906).

## Verdict
**Both clauses confirmed on main's head, by screens and underneath, twice. QA-906 is fixed and closed. The row stays Partial only because no GitHub walk of j_106 has run since #5563 (P-339).** The walks-on-merge for #5563 and every later push to main planned no j_106 job (below). The Lead can run it (Question 1).

## Runs (fresh copies, each twice)
| Run | Copies | Result |
|---|---|---|
| j_106 | qaj1, qaj2, qap1, qap2 | **11/11** each (4 runs) |
| `tests/qa/r1106_screens_walk.ts`: lead and prospect, nothing answered, 400/1024/1440, axe | qas1, qas2 | **34/34** each |
| `tests/qa/r1106_answers_walk.ts`: answers typed on screen, sources opened, wrong input | qaa1, qaa2 | **13/13** each (was 12/14 on 00a09e699) |
| `tests/qa/r1106_qa906_api_probe.ts` (**new**): the facts route past the browser, after j_106 | qap1, qap2 | **6/6** each |

The answers walk is qa's own file, unchanged since 76fa6cba3 (#5563's builder copied it byte for byte into its own tests and did not edit ours). It counts 13 now because A3b only runs when A3 has stored the wrong answer. Now A3 holds: the age box is `type="number"` and keeps "abc" out, no run is stored (1 → 1), and the sheet stays open.

## Clause 1: answers give the scores from cited official rules, each with its parts
Confirmed (as on 00a09e699, re-proven here):
* The screens walk shows "Score: Comprehensive Ranking System" (25 lines) and "Score: Federal Skilled Worker selection factors" (11), with factors in words (Sample wording), points, maximum and totals.
* "Sources of the points" gives each line's canada.ca page, section, date read and quote. The rules show page, date and quote.
* The answers walk enters age 29, single, and CLB 9 ×4. CRS Age reads 110/110 and first-language reading 31/34; FSW Age 12/12 and reading 6/6. The totals read "… so far" while missing points stay "—".

## Clause 2: a missing answer says what is needed
Confirmed, now including wrong answers (QA-906):
* **By screens:** letters in the age box are kept out, the run does not happen, and age is still listed under "Missing answers" (A3). With nothing answered, every missing answer is in words and every missing point reads "—", including an all-missing total (screens walk S1).
* **Underneath** (new probe, past the browser), PUT `…/assessment/facts`:
  * "abc" as the age → 400, `fields["facts.0.value"]`: "The person's age in years (Sample wording): enter a whole number from 0 to 120.", nothing stored.
  * 150 → the same words, nothing stored.
  * Marital status "maried" → 400: "The person's marital status (Sample wording): choose one of the answers listed.", nothing stored.
  * Age 29 → 200, stored.
  * A run with only the age answered: FSW Age **12** (earned), every other FSW line null, never 0. CRS Age stays null, because it also reads with or without a spouse, and `person.marital_status` is named among the 29 missing facts. So a part answer says what is still needed.
* Refusals answer 400, not 422. That is the service's own convention for a value its rule refuses (`routes.ts`: "a required reason … is the service's 400 naming the field"). The strict-schema 422 is for an unknown or malformed field, so no finding.

## QA-906: closed
Fixed by #5563 (grid facts get a kind of answer through `score_ruleset.fact_types`, the server checks them at input, and an unreadable stored answer scores as missing). Retested: answers walk A3 13/13 ×2 and the API probe 6/6 ×2 on aa8cca580. The row moves to `BUGS-CLOSED.md`.
One part was not retested: an unreadable answer *already stored* before the fix scoring as missing. It cannot be made through the routes any more; #5563's own tests cover it (`tests/check_qa906_*`).

## P-339: the GitHub walk
These walks ran on push to main after #5563's merge 22d6d81d0f: 47749678578 (22d6d81d0f), 47751808669, 47753619776, 47754011816, 47754020676, 47754590303, 47754599518, and [47758945861](https://github.com/expat-ready/xpatready/actions/runs/47758945861) on aa8cca580, main's head. **None has a j_106 job.** The last j_106 PASS on GitHub is 47713589715 on f44d143cf, before #5563. The four local j_106 passes are evidence, not the verdict (Lead 41's ruling (c)).

## Not tested
* The shared demo :4400 (none in a cloud container).
* A headed walk (no display): headless at three widths instead.
* c8 coverage and the full suites (a re-walk; #5563's ci run covers its suites).
* The case side: j_106 W5 is still a code-text check, kept by Lead 41's ruling (b).

## Records
* `clauses.tsv` R1.106: clauses 1 and 2 **confirmed** (this report, aa8cca580).
* `CAPABILITIES.md` R1.106: Partial, "Works awaits walks j_106 on main's head".
* QA-906 moved from `BUGS.md` to `BUGS-CLOSED.md`. No new bug.

## Questions for the Lead
1. Please run walks with `journeys="j_106"` on main (`gh workflow run walks.yml --ref main -f journeys="j_106"`, or comment `/run walks j_106` on #5514). With a PASS on main's head, R1.106 can move to Works with that run id. A cloud lane does not start workflows.

## Suggestions
* *Later · Scaffolding:* the walks-on-merge plan could include j_106 when a PR touches `score_ruleset`, `library-score-grids.ts` or `front-office/assessment/`. #5563 touched all three and planned none.

## Re-walk on main 735c64b6d, 7 Dec ~15:4x IST (Lead 50, Founder desk 3; Q-106)
#5670 left merge batch #5678 (run [47764164459](https://github.com/expat-ready/xpatready/actions/runs/47764164459)) on shard (16) and ci. The red suite was `check_fo4p2b_prospect_activity_browser.ts` (PA6: focus back in the note box after a save), failed twice. That is a screens suite. This PR changes no app code (qa records and one qa check), so that failure is outside it. Then #5670 conflicted with main in `qa/clauses.tsv` only: main's R1.105 lines (A601) are kept, and this PR's R1.106 lines.
No assessment, eligibility, grid or j_106 file changed between aa8cca580 and 735c64b6d (`git diff --stat`). Fresh isolated copies, live AI off, US$0:

| Run (main 735c64b6d + this PR's records) | Result |
|---|---|
| j_106, recorded (`walk.mjs`) | **11/11** ×2 |
| `tests/qa/r1106_screens_walk.ts` (qa106s :4474) | **34/34** |
| `tests/qa/r1106_answers_walk.ts` (qa106w :4475) | **13/13** |

P-339 is still owed. walks on 735c64b6d (push run [47791392768](https://github.com/expat-ready/xpatready/actions/runs/47791392768)) planned only j_60. No walks run since #5563 has a j_106 job. The row stays Partial with both clauses confirmed. It moves to Works with the run id of a j_106 PASS on main's head. A cloud lane does not start workflows: the Lead runs it (`qa/reviews/claude-eloquent-gates-en1ggw.pr-comments.md`).
