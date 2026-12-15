Title: qa: capability MINOR-SWEEP-E3 — QA-612, QA-798 closed with proof; 42 Minor rows QA-523..QA-854 stay open (noted); QA-1292 new

Records only: `qa/BUGS.md`, `qa/BUGS-CLOSED.md`, one report. No app code, no new checks (each closed row's own check already exists).

## What
* Run: qa capability MINOR-SWEEP-E3 on main 72ddc35cc0, cloud copy, AI_LIVE=off, US$0, isolated copies only.
* Scope: the 44 open Minor rows QA-523..QA-854, less QA-600, QA-602, QA-644, QA-645 (#6898 closes them; #6885, #6897, #6938 close none in this range).
* **Closed (2), moved to `BUGS-CLOSED.md`:**
  * QA-612: fixed by #7008. `check_qa612_expired_check.ts` 9/9 twice; `check_fo13s_identity_browser.ts` 39/39 twice.
  * QA-798: `j_10` W2, W3 and W8 PASS on two fresh copies (1019 platform probes, 0 off).
* **New (1):** QA-1292 · Bug · Minor (runtime, CS-98b). j_10 W5: four LMIA-file routes answer 400 to a malformed id, where the rule is 404. j_10 is 20/21 on main, twice.
* **Still open (42):** each row has a one-line "Sweep E3, 15 Dec" note. Tags (the tech lead's classes; notes only, nothing moved on them):
* QA-523 · COSMETIC-OFF-JOURNEY · code read on main
* QA-541 · REAL · code read on main
* QA-571 · REAL · code read on main
* QA-592 · COSMETIC-OFF-JOURNEY · code read on main
* QA-603 · REAL · code read on main
* QA-607 · REAL · code read on main
* QA-609 · REAL · code read on main
* QA-613 · REAL · code read on main
* QA-614 · REAL · code read on main
* QA-615 · REAL · code read on main
* QA-618 · REAL · code read on main
* QA-623 · REAL · code read on main
* QA-625 · REAL · code read on main
* QA-626 · REAL · code read on main
* QA-627 · COSMETIC-OFF-JOURNEY · code read on main
* QA-656 · REAL · code read on main
* QA-657 · REAL · code read on main
* QA-695 · REAL · code read on main
* QA-696 · REAL · code read on main
* QA-697 · COSMETIC-OFF-JOURNEY · code read on main
* QA-744 · COSMETIC-OFF-JOURNEY · code read on main
* QA-755 · REAL · code read on main
* QA-759 · REAL · code read on main
* QA-775 · REAL · code read on main
* QA-796 · REAL · code read on main
* QA-800 · REAL · code read on main
* QA-802 · REAL · code read on main
* QA-804 · REAL · code read on main
* QA-809 · REAL · code read on main
* QA-810 · REAL · code read on main
* QA-811 · REAL · code read on main
* QA-812 · REAL · code read on main
* QA-813 · COSMETIC-OFF-JOURNEY · code read on main
* QA-832 · REAL · code read on main
* QA-840 · REAL · code read on main
* QA-841 · REAL · suite run twice
* QA-845 · REAL · walked twice
* QA-846 · REAL · walked twice
* QA-847 · COSMETIC-OFF-JOURNEY · code read on main
* QA-852 · COSMETIC-OFF-JOURNEY · code read on main
* QA-853 · COSMETIC-OFF-JOURNEY · code read on main
* QA-854 · COSMETIC-OFF-JOURNEY · code read on main
* The tech lead's "records PR at 25 closed" rule did not trigger (2 closed), so there is one PR and no second batch.

Report: `product/qa/reports/2026-12-15-capability-minor-sweep-e3.md`.

## Done when
* `tools/check-docs.sh` and `tools/names-check.sh` pass.
* `ci` and `pr-rules` are green (records only).

## Hand-over
Nothing is in flight after this PR merges. QA-1292 waits for the Lead to assign it to the runtime lane.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKK4RENNTR8WqSDbuKq
