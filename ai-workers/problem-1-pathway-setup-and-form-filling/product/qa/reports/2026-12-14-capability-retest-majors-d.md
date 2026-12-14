# qa capability RETEST-MAJORS-D — 14 Dec 2026 (R1.80, records only)

**Run:** qa capability, main **71280c0cf4** (fetched 14 Dec ~09:3x IST), cloud qa copy, isolated copies only (never :4400), live AI off, US$0. Asked by the current Lead (Lead 2 in the brief; the session start names Lead 9); QA-1121 was added mid-run by the Desk.
**Verdict:** all five Majors are fixed on main and **closed with proof**: QA-1112, QA-1120, QA-1121, QA-1081, QA-439. Each check's run is below. No new bug.

| Bug | Fix | Check (own) | Result on 71280c0cf4 | Copy |
|---|---|---|---|---|
| QA-1112 dead signing link | #6880 | `studio/tests/check_qa1112_dead_link_browser.ts` | **38/38, exit 0** | qa_r1112 :4471 |
| QA-1120 decision codes on the case home | #6833 | `studio/tests/check_pl22_k5_plain_browser.ts` | **20/20, exit 0** (0 P-nnn; axe 0 at 1440, 1024, 375) | qa_r1120 :4472, configured checkpoint |
| QA-1121 tooltips on icon-only buttons | #6833 | same run | **20/20, exit 0** (24 icon-only controls, the 18 "Actions for …" menus included: tooltip on hover and on focus, ≥ 24×24 px at the three widths) | same |
| QA-1081 family case unfinished after golden reset | #6765 | `studio/tests/check_pl2_golden.ts`; `studio/tests/qa/check_demo_rehearsal_20261212.ts` | **32 passed 0 failed, exit 0**; rehearsal **12 of 12 scenes, exit 0** (90.3 s walk) | qa_r1081g :4475; qa_r1081 :4474 |
| QA-439 deciders first | #6758 | `studio/tests/qa/check_qa439_deciders_first.cjs` | **18 passed 0 failed, exit 0** (13 Dec: 5 PASS, 11 FAIL) | qa_r439 :4476 |

## What a person sees (walked by screens: the checks drive Chromium; no display in the cloud copy, so no headed walk)
* **QA-1112:** a tampered, unknown or malformed `/sign/<token>` shows "This link does not work.", then why (mistyped, replaced, expired, used) and what to do next (reply to the most recent email, ask for a new link), naming no firm (BR-7). An expired link names the firm and how to ask; on Pay it says "Ask <firm> how to pay." and never "ask for a new link". The page has nothing to press, says the reply line once, has no sideways scroll at 375 and 1440 px, and axe finds nothing serious.
* **QA-1120 / QA-1121:** on SAMPLE-VV-FAMILY-1, as Case officer: no "P-nnn" in the page's visible text, and Ready to file's missing-facts line keeps its plain meaning. Hover or Tab on "Actions for Priya Raman" shows its tooltip, Enter still opens the menu, and an open menu stays on top of a neighbour's tip.
* **QA-1081** (shots in `studio/var/demo-rehearsal/2026-12-14T09-43-19/`, git-ignored): Forms (shot 08) shows each IMM 5257 copy "Generated · 14 Dec · read back and checked", with no "Out of date" anywhere. Submission and fees (shot 10) shows 3 submissions "Recorded · read-only" with numbers and fee receipts. Overview (shot 06) still reads "Readiness: Not ready · 77% (lowest: Visitor visa: Kiran Raman) · 3 submitted · 1 not ready". That is the row's agreed end state (QA1081-FAMILY-READY, #6765): the 4th filing waits for Validate in Adobe, a person's step (P-46, P-171), and the representative's review. Scenes 8 and 10 were re-worded to this on 12 Dec.
* **QA-439:** both families' lists start with Personal details. The toddler born 2024 and Single loses the adult-life parts, each gate comes before its details, and Client A alone is not asked the Custodianship declaration once 1990 is typed.

## Notes
* QA-439 was to be retested after #7001. #7001 (QA-1140, "If under 18" questions) does not fix QA-439; its own body says "fixed by #6758 … nothing left to build", and #6758 is on main 71280c0cf4. QA-439 is closed now on that proof. After #7001 merges, its check is worth one more run, because #7001 touches the same questionnaire.
* The check's test-only commit ec8ad0321b (13 Dec) was read: it only follows part renames (PL-17's "(1 of 8)", joined parts, client words), and no ordering assertion was loosened.
* Overview's Next step reads "Prepare the forms" on the family case while the only open filing waits for a validated copy from Adobe. It may lead a viewer to the wrong step. This is a question for the Lead, not logged as a bug (it is the agreed end state).

## Questions for the Lead
1. QA-439 is closed before #7001 merged, on #6758's fix and its own check (18/18). Is that acceptable, or should it reopen until a run after #7001? Recommendation: keep it closed; qa re-runs the check in the after-merge round for #7001.
2. PL-22-K5: QA-1120 and QA-1121 are closed. Recommendation: qa re-scores PL-22-K5 in the next UI-scoring round (the Desk's ask).

## Suggestions
* *Later · Capability:* on a case whose only open filing waits for a validated copy, the Overview's Next step could name that step ("Validate the 4th filing in Adobe") instead of "Prepare the forms".
