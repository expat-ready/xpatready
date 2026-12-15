# qa explore — release-change impact (R1.80, C9.1 → C9.5 → C7.6), 14 Dec

**Run:** `/qa explore release-change-impact`, main **71280c0cf** (#6749), Opus 5.5 medium, qa lane (cloud). One isolated copy `qa_r180` on :4471 (never :4400), reset with the golden script `tools/demo-golden.sh 4471` (PASS: 3 of 4 filings submitted, no form copy out of date). Live AI off, US$0: the only AI step was "Use the saved AI run (US$0)". Walked by screens in headless Chromium at 1440 px, as each role (switched with "Acting as"). Screenshots: 33 PNGs were taken, numbered as in the step table (00–30). They are **not committed**: `.gitignore` keeps `product/qa/**/*.png` out of git as test output. They were in the session's copy only, and I did not force them in or send them anywhere else (report question 4). Every step's words are quoted below, so the walk can be read and replayed without them.

## Verdict
**Partly walkable today on the golden copy. The author's half works by screens end to end. The case half shows the change on one case, but not on the family case the film would show.**
* **Walkable:** the author releases the held IMM 5476 (11-2025) edition on Visitor visa (Release 8). Both open Visitor visa cases then show the notice "Release 8 of Visitor visa is out" under the header, the "What changes for this case" panel, and a line on Ready to file. The thin case (on Release 1) moves to Release 8 in one click.
* **Data only:** IMM 5476 (11-2021) has no accepted-until date recorded on the golden copy. So the C7.6 line "edition … was accepted by IRCC until 2026-03-12" never shows. The impact review shows that date from IRCC's own page, but no screen records it. With the date recorded through the API, the line appears at once as **Must fix** (step 13).
* **Build:** (1) the family case **cannot adopt the release**: three of its filings are submitted, so Move is refused for the whole case, and Kiran's open filing stays on an edition IRCC no longer accepts. Its Must fix line says "Adopt update to the current edition", which the case cannot do. (2) The **Forms** card never shows an out-of-date copy or the edition it is on. (3) A screen to record an edition's accepted-until date (today it is API only).

**Journey score: 7.5 / 10, below the pass mark (8)** (table below).

## Steps (exact clicks), with screenshots
| # | Who | Clicks | What it shows | Shot |
|---|---|---|---|---|
| 0 | Case officer | Cases › SAMPLE-VV-FAMILY-1; Cases › SAMPLE-VV-THIN-1 | Before. The family case is on Release 7: Priya, Arjun and Meera submitted, Kiran not started. The thin case is on Release 1 and already shows "Release 7 … is out" | 00, 01 |
| 1 | Configuration author | Immigration programs › Temporary residence › Visitors › Visitor visa › **Review new edition** | Forms tab, notice "A new edition is waiting for its impact review: IMM 5476 (11-2025)" | 03 |
| 2 | Author | **Review it on To review** › row "New edition IMM 5476 (11-2025)" › **Review impact** | 30 unchanged · 7 reworded · 16 new · 6 removed. "Previous edition accepted until 2026-03-12 … a case still on the previous edition cannot be ready to file", with IRCC's quote and the date it was saved | 04, 05 |
| 3 | Author | **Use the saved AI run (US$0)** | "8 proposals on To review, read by both rounds" | 06 |
| 4 | Author | tab **Combinations (5)** | Lists 5 combinations, then "2 open cases stay on the release they started on." | 07 |
| 5 | Author | **Accept into the shared draft** | To review: "Decide 23 form fields", plus 5 setup lines that each read "1 problem in the released version: firms cannot open cases until it is fixed" (see Questions) | 08 |
| 6 | Author | **Decide 23 form fields** › per row **Decide** › Decision *Filled by hand* › Reason › **Save**, 23 times | "Every form field of this edition has a decision. 28 decided in this draft." | 09, 10, 11 |
| 7 | Author | Visitor visa › **Review and release** › **Submit for review** | 11 draft changes: 10 form-field conditions and the field map (53 fields added); 36 warnings, none blocking | 12, 13 |
| 8 | Content reviewer | same tab › **Select all I can sign** › **Sign 11** | "10 of 10 … changes signed" | 14, 15 |
| 9 | Approver | same tab › **Approve and release** | "v3 Demo release · Release 8 current" | 16 |
| 10 | Case officer | family case | Notice: "Release 8 of Visitor visa is out (Demo release) (released 14 Dec). This case stays on Release 7 until you move it." | 17, 20-a |
| 11 | Case officer | family case › **What changes for this case** | IMM 5476 (11-2021) → IMM 5476 (11-2025) for Priya, Arjun and Kiran. The panel opens with "Nothing was changed · Can't move: Arjun Nair's filing is recorded as submitted" and **Move this case to Release 8** is disabled. Below that it still lists changes to the submitted filings (QA-1242) | 20-b |
| 12 | Case officer | family case › **Forms** (Prepare application) | Kiran's IMM 5476 says "Facts confirmed · Sign and scan: Ready". No edition is named and nothing is marked out of date (QA-1243) | 18 |
| 12b | Case officer | family case › **Ready to file**, Kiran | **Warning** (passable): "Release 8 of Visitor visa is out and changes this filing: Release 8 files IMM 5476 on IMM 5476 (11-2025). This filing is on Release 7. Move the case from the notice…" | 19 |
| 13 | (probe) author by API | `PATCH /editions/<IMM 5476 11-2021>/accepted-until` 2026-03-12, with IRCC's words | Ready to file, Kiran: **Must fix** "edition IMM 5476 (11-2021) was accepted by IRCC until 2026-03-12. Adopt update to the current edition." Forms still shows nothing (QA-1240, QA-1241, QA-1243) | 29, 30 |
| 14 | Case officer | thin case › Forms; Ready to file | Before the move: the release Warning is 1 of 22 lines, worded "Release 8 adds IMM 5645; … and 3 more" | 22, 23 |
| 15 | Case officer | thin case › **What changes for this case** › **Move this case to Release 8** | 5 form changes (IMM 5476 new edition, IMM 5645 new, IMM 5707 removed, …). Move answers 200; the notice goes; Ready to file drops the release line and adds IMM 5645 | 24-a/b/c, 25, 26 |

## Score (journey-test §6; each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | ½ | Release and the thin-case move work. The family case cannot adopt (step 11) |
| Next step obvious | ½ | The notice and panel are clear. On the family case the Must fix line asks for "Adopt update", which the case cannot do |
| Plain words | 1 | Each line names the form, the edition, who is affected and the release |
| Feedback and state | ½ | Notice, panel and Ready to file show the change. Forms shows nothing (QA-1243) |
| Correct data | ½ | The panel lists changes to submitted filings (QA-1242). The accepted-until date is not recorded (QA-1240) |
| Error recovery | 1 | The refused Move is disabled with a reason, and nothing changes |
| Accessibility and screen sizes | ½ | Not measured in this walk: 1440 px only, no axe run, no keyboard walk. The C9.5 pack runs axe at 1440 and 1024 px |
| Speed | 1 | Each screen and the release answered within seconds (not timed against STANDARDS §9) |
| Visual quality | 1 | Panel and Ready to file are tidy (20-b, 29) |
| Trust and sources | 1 | IRCC's quote with the date it was saved; "Demo release" and Sample are marked; the AI run is marked Saved at US$0 |
| **Total** | **7.5** | Below the pass mark (8). Fixes worth most: QA-1241, QA-1240, QA-1243 |

## Bugs (new; numbers self-assigned, a block clear of the open qa PRs I could see)
0 Blocker · 0 Critical · **2 Major** (QA-1240, QA-1241) · **2 Minor** (QA-1242, QA-1243). Full rows are in `qa/BUGS.md`.

## For the film (the founder's scene)
On the golden copy as it is today, the shot that works is: the author's steps 1–9, then the **thin case** (steps 14–15: the notice, the panel, Move, and its Ready to file changes), plus the **family case's** notice and its Kiran Warning (steps 10 and 12b). The shot "every affected case shows that its form is out of date" needs QA-1240 (data) for the Must fix line and QA-1243 (build) for Forms. The family case adopting the release needs QA-1241 (build).

## Could not test
* A headed walk (no display in the cloud container), keyboard only, 400 and 1024 px, 200% zoom, axe, and a second headless pass.
* The shared demo on :4400: cloud setup does not start it here.
* Whether firms really could not open a Visitor visa case while the 23 form fields waited (step 5's words); I did not try to open a case in that window.
* No replayable checks were added in `tests/qa/` this round: the brief asked for one 30-minute walk and records only. Each bug row gives its steps.

## Questions for the tech lead
1. After **Accept into the shared draft**, To review says "1 problem in the released version: firms cannot open cases until it is fixed" for 5 combinations. Does accepting a held edition into the draft really stop new cases on the released version (P-67 says the release stays as it is)? Or is this only wording? I did not test it.
2. For QA-1241: should a case with some filings submitted move its **unsubmitted** filings to the new release, or should the Must fix line offer something else (pass with a reason, or a per-filing step)? This needs a product decision, so it goes to the tech lead and the founder.
3. For QA-1240: should releasing a new edition record the previous edition's accepted-until date that the impact review already shows (with its IRCC quote), or should the golden seed record it (data only)?

4. The brief asked for screenshots of each step, but `.gitignore` keeps qa PNGs out of git. Where should a walk's screenshots live: a CI walk artifact (`walks.yml`), or a `.gitignore` exception for this report?

## Suggestions
* Record the accepted-until date in the golden seed so the film shows the Must fix line. *Needed for the proof* · *Scaffolding*.
* Name the edition on each Forms card, and mark a copy whose edition the newer release replaces. *Needed for the proof* · *Capability*.
