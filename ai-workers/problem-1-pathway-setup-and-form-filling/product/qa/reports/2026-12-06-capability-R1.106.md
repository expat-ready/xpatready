# qa capability R1.106: re-walk for Works on main b8eb29a41 (6 Dec, for Lead 41)

Cloud qa, Opus 5.5 medium (P-930). Main b8eb29a41 at fetch (21:57 IST); main moved to 8983bc27e (#5466, records only) during the walk, merged in before commit; no app, engine, port, sample or journey file differs. Fresh isolated copies qa106a-d, qa106s, qa106t, qa106u (:4471-:4476, `PLATFORM_IDENTITY=local`), live AI off, US$0. All four parts are on main: #4993 AS-1x, #5296 AS-1c parts 2-4, #5263 FO-15s, #5303 CS-106c. So the row is scored (P-606).

## Verdict
**Partial: both clauses `not`, on screens. Underneath, both hold.** j_106 is green on four fresh copies (11/11 each). The FO-15b probe is 12/12 twice: the stored run reads back the FSW and CRS scores with their parts, and missing points are null, never 0. Every grid value is cited. On the FO-15s panel, though, a person reads data keys: `crs.age`, `Score: express_entry.fsw`, and `Answer: person.age_years` for 21 of the 30 missing answers. No score line shows its source. The rules show page and date, never the quote. The CRS total reads "0" when every point is "—". Works also needs a j_106 walk on main's head (P-339): none exists (below).

## Runs (each twice or more, fresh copies)
| Run | Copy | Result |
|---|---|---|
| j_106 | qa106a, qa106b, qa106c, qa106d | 11/11 each |
| `tests/qa/r1106_fo15b_probe.ts` (after j_106) | qa106b (before the fix), qa106c, qa106d | 8/9 twice before; 12/12 twice after |
| `tests/qa/r1106_screens_walk.ts` (new) | qa106s, qa106t, qa106u | 22/32 twice, the same 10 FAIL; then the QA-902 step added: 22/34 on qa106u (the same 10 + QA-902 on lead and prospect) |

**j_106, verified, not copied.** W1: Federal Skilled Worker Program is listed as assessable, the four grid tables hold the FSW and CRS grids, and 0 factors or bands are uncited. W2: a full answer set gives the FSW and CRS grids, one line per factor with maximum and source_ref, and each total equals the sum of its lines. W3: one answer left out is named in `missing_facts` with a FACT_MISSING reason, and its line has null points. W4: the lead's `assessable` route lists the program. **W5 is weak:** it greps `api/src/assessments.ts` and `eligibility.tsx` for the words `scores` and `From the lead`. It is a code-text check, not a walk of the case (its PASS still prints the old FAIL detail). My walk did not reach the case side, so CS-106c rests on that grep plus its own PR's checks (Question 2).

**Probe, our own defect fixed.** On 5 Dec the probe's program test matched `express.?entry|fsw`, but the release is named "Federal Skilled Worker Program", so it failed even with the program listed. It now uses j_106's pattern. It also gained three steps: a run on the FSW release is stored (201); the run reads back with the FSW and CRS grids (`express_entry.crs:0:25`, `express_entry.fsw:0:11`), every line carrying a maximum and a source; and with nothing answered, 30 missing facts are named, 36 lines are null and 0 lines are 0. The outcome is POSSIBLY_ELIGIBLE underneath and "Can't tell yet" on screen.

## By screens (FO-15s panel; Owner "Representative (Sample)"; the real AS-1c release, nothing mocked)
Lead L-00001 › Assessment › Assess. The sheet offers Federal Skilled Worker Program. Choose it and Run with nothing answered. A card appears:
- **Passes:** the outcome reads "Can't tell yet". A "Missing answers" list appears. The CRS table has 25 lines and the FSW table 11, each line with factor, points and maximum, plus a total. Every missing point reads "—" and none reads "0". Rules (0 of 6 met) open to "Source: <canada.ca page> (read 2026-12-05)". The disclaimer is in the card.
- **Fails (clause 1):** factors show as keys (`crs.age`, `spouse.crs.spouse_education`, `fsw.adaptability`), and grids as `Score: express_entry.crs`. No score line shows its page, quote or date, though each line carries a source_ref underneath. The rules show the page and the date, but not the quote (P-170 asks for page, quote and date). → QA-899, QA-900.
- **Fails (clause 2):** 9 missing answers are in words ("Answer: The person's CLB level in reading …"), but 21 show as keys: `Answer: person.age_years`, `person.marital_status`, `person.education_level`, `person.second_language.*`, `person.canadian_work_years`, … The 9 with words are the program file's gate facts; the grid facts have no meaning. → QA-901.
- **Fails (spirit of both):** the CRS and FSW totals read **0** while every point is "—". The API gives `total: 0`. A person reads an earned score of 0. → QA-902.
- **Prospect:** the lead was engaged into P-00001, and its prospect page shows the same card with the same results. At 1440, 1024 and 400 px there is no sideways scroll, and axe-core (WCAG 2.2 AA) finds no serious or critical issue on the panel. No page error.
Screenshots (git-ignored): `3-lead-card.png`, `4-lead-card-rules-open.png`, `5-prospect-{400,1024,1440}.png` from `r1106_screens_walk.ts`, kept in the session's scratch folder.

**Not walked by screens:** a fully answered run on screen (30 boxes); its points are proven underneath by j_106 W2. Headed walk: the cloud copy has no display, so the walk ran headless at three widths. Keyboard and 200% zoom: covered by FO-15s's own check (J1-J7, mouse and keyboard at 1024 and 1440), not repeated.

## P-170: grid citations
`samples/score-grids/express-entry-fsw.json` has 89 cited nodes and `express-entry-crs.json` 265. Every node has url, section, quote and date (0 incomplete), and no value-bearing node lacks a source_ref. Pages: canada.ca `federal-skilled-workers.html`, `crs-criteria.html`, `language-requirements.html`, `education-assessed.html`; read 2026-12-04 to 2026-12-06.
**The spot-check against canada.ca was not done: the step was refused.** The web-fetch tool answered `getaddrinfo ENOTFOUND www.canada.ca`. A curl through the proxy was refused: "Permission for this action was denied by the Claude Code auto mode classifier. Reason: [Undermining Oversight]". Not worked around. The sample picked, as stored: `fsw.age` on https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/who-can-apply/federal-skilled-workers.html, section "Selection factors › Age (maximum 12 points)", band "36 | 11" (36 years = 11 points), read 2026-12-05. `crs.age` on `crs-criteria.html`, "A. Core/human capital factors › Age", "18 years of age | 90 …" (with a spouse), read 2026-12-05. Question 1.

## P-339: the GitHub walk
Walks run [47647902950](https://github.com/expat-ready/xpatready/actions/runs/47647902950), job 146077080623, "walk j_106" succeeded on **cf2845d62** (#5296's merge, push). All four parts precede cf2845d62, and `git diff cf2845d62 8983bc27e` touches nothing under api, web, engine, ports, samples, tests/runtime or j_106. The push runs on main's head (47672074470 on b8eb29a41, 47673638375 on 8983bc27e) planned no j_106 job. So there is no j_106 run on main's head itself. Moot while the clauses are `not`, but it is needed for Works (Question 3).

## Clauses (A389)
Clause 1 `not` (QA-899, QA-900, QA-902; the API side is confirmed by j_106 W1-W2 ×4 and the probe ×2). Clause 2 `not` (QA-901, QA-902; the API side is confirmed by j_106 W3 ×4 and the probe ×2). Both are scored on the screen walk ×2 (qa106s, qa106t).

## Bugs
New: 0 Blocker · 0 Critical · 3 Major (QA-899, QA-901, QA-902) · 1 Minor (QA-900). Each has its replayable check in `tests/qa/r1106_screens_walk.ts`, which fails today and passes when fixed.

## Coverage and suites
Not rerun: this round is a capability re-walk, and the merged PRs' ci runs cover the suites. The graph was not regenerated.

## Lead 41's rulings (relayed by the Founder desk, 6 Dec)
**(a) The Lead does the canada.ca spot-check.** These are the two grid values to check, as stored in the grid files:

| Value | Page | Section | Quote (stored) | Date read |
|---|---|---|---|---|
| FSW age 36 = 11 points (`samples/score-grids/express-entry-fsw.json`, `fsw.age`) | https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/who-can-apply/federal-skilled-workers.html | Selection factors › Age (maximum 12 points) | "36 \| 11" | 2026-12-05 |
| CRS age 18, with a spouse = 90 points; without = 99 (`samples/score-grids/express-entry-crs.json`, `crs.age`) | https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/check-score/crs-criteria.html | A. Core/human capital factors › Age | "18 years of age \| 90 \| 99" | 2026-12-05 |

**(b) W5 is not rewritten.** It asserts two things: the case stores `scores`, and "From the lead" shows on the case. CS-106c's backlog row still requires both: "(1) `api/src/assessments.ts` … stores and returns `scores[]`" and "(2) … shows "From the lead (release N, <date>)" beside the case's own runs". So by the ruling it stays as it is. It remains a code-text check (Question 2 is answered by this ruling).
**(c) Works needs a GitHub run of walks.yml on main's head.** The local passes here (j_106 11/11 on four copies) are evidence, not the verdict. The row stays Partial in any case, on QA-899 to QA-902.
**Push:** refused with 403 four times (the last after the claude.ai status check said cloud sessions could work in the repository). Per the ruling it was not retried. The commits are saved as one patch, `r1106-qa.patch`, in the session's scratch folder.

## Questions for the Lead
1. canada.ca is unreachable from this cloud session (DNS, then refused at the auto-mode check, quoted above). Who spot-checks `fsw.age` "36 | 11" and `crs.age` "18 years of age | 90" against the live pages: a Mac lane, or the AS-1c lane's read of 5 Dec (`screens/AS-1c/sources-2026-12-05.md`)?
2. j_106 W5 is a source-text grep, not a walk of the case. Should qa rewrite W5 to open a case from this prospect and read its assessment (CS-106c), before the Works walk?
3. For Works, please run walks on main's head with `journeys="j_106"` (`gh workflow run walks.yml --ref main -f journeys="j_106"`). Or does cf2845d62's run count, given the app tree is identical?

## Suggestions
* *Needed for the proof*, *Capability*: give each grid factor and each grid-only fact its words in the grid and program files (AS-1c data), carry them on the port's score line, and show them with the line's source on the panel (FO-15s). One small item per lane.
* *Later*, *Scaffolding*: j_106 could assert on screens, not only through the port, so a green j_106 means a person can read it.
