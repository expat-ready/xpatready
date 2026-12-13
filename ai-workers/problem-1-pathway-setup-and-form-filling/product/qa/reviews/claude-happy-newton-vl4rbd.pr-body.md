Title: qa: milestone golden-journeys re-score 13 Dec — 5 pass · 4 part · 2 fail · 4 parts missing (GJ 5/15) on main f49890085; QA-1066 closed, R1.91 hold lifted; new QA-1085 (j_20 race)

Records only (R1.GJ). No app code, no tests, no tools. Live AI off, US$0. Started by the Founder desk for the current Lead (founder pre-approved, 12 Dec 23:55 IST). The re-score ran on main's head after #6682 merged; pr-suites on that commit is green: run [49019319926](https://github.com/expat-ready/xpatready/actions/runs/49019319926), 26/26 jobs.
* Files: `product/qa/golden-journeys-2026-12-13.md`, `qa/BUGS.md` (new QA-1085; QA-1069 narrowed to AG18-CASE), `qa/BUGS-CLOSED.md` (QA-1066), `qa/CAPABILITIES.md` (R1.91 hold lifted), `qa/REGRESSION-HELD.md` (R1.91's j_91 line removed, as its own text says: "Lifted when j_91 is green on main again"), and this body.

## What
* **All 15 journeys re-scored on f49890085.** Every walk and check ran on its own isolated copy (never :4400), headless. Runners: run-gj.mjs packs (GJ4 10/10, GJ6 6/6, GJ15 2/2, GJ11 4/5), gate-b.mjs for the acceptance packs (C5.1, C5.2, C6.2, C6.4, C6.4-screen, C8.2, C9.5, all exit 0), and walk.mjs or the check's own run line for the rest.
* **GJ2 stays part, with a new reason.** j_91 is green on main: walks-stripe [48957663362](https://github.com/expat-ready/xpatready/actions/runs/48957663362), j_91 and j_57 success, on 944383147, the QA-1066 fix. QA-1066 is closed and the R1.91 hold lifted. j_20 is now red in 2 of 3 runs (62/4, 66/0, 62/4). The walk races its own background `/demo/load configured`, whose step 120 opens a case in the same firm. That is **QA-1085** (Bug · Minor, test only).
* **GJ3 stays part.** check_ag7_importcase is 23/23. Open cases still cannot be imported until AG18-CASE (#6661) merges (QA-1069).
* **GJ10 and GJ14 stay parts missing, each with one more part green.** GJ10: check_cp1_password 55/0 and its browser check 27/0; CP1-PORTAL-TODO is not built and CP1-PORTAL-SWITCH (#6649) is open. GJ14: RQ-04 17/17 and RQ-07 part 1 26/26; RQ-03 (#6635) and SA1B-KEYDATES are open.
* **Unchanged:** GJ1, GJ4, GJ5, GJ6 and GJ15 pass. GJ7 fails (QA-1072). GJ8 is part (QA-1073). GJ9 is part (QA-622 reproduces: check_qa_6409 28/31; IJ-3 #6564 open). GJ11 fails on one copy (QA-1076, now seen in C8.3-14; QA1076-DOOR #6632 open). GJ12 and GJ13 are parts missing.

## Questions for the tech lead
Three, in the scorecard:
1. Should GJ2 count as pass once j_20 is fixed and green twice, or now, on the product steps alone?
2. setup_vv_m3.ts still ends 44/46 before packs that pass.
3. A walks-boldsign dispatch on main for GJ4's keyed step.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQANppTmexrvrgcjP8
