qa: capability R1.36 — Works after FO-12s-f1 (#5517); QA-895 closed

**qa capability R1.36 (records only). Lead 43 asked for it, through Founder desk 2, after #5517 merged at 02:04 IST 7 Dec.** It ran on main 2647957175 (the head), on fresh isolated copies, with live AI off, at US$0. Report: `qa/reports/2026-12-07-capability-R1.36.md`.

## Explainer
What changed: R1.36 moves from Partial (2 of 3 clauses) to **Works** (3 of 3). Clause 2 now holds: if someone joins the list after the preview, Send is refused ("The list changed since your preview. Preview again to see who gets it now.") and nothing is sent. QA-895 is closed.
Why: FO-12s-f1 (#5517) merged. P-339 evidence on main 4dc0fde29: walks [47698515691](https://github.com/expat-ready/xpatready/actions/runs/47698515691) ran j_36 with 31 PASS and 0 FAIL, and item-proof [47698515775](https://github.com/expat-ready/xpatready/actions/runs/47698515775) proved R1.36 PASS. Main's head adds records only.
What could break: nothing in the app (this PR changes records only).

## What and why
* `qa/CAPABILITIES.md` R1.36: Works, tested on 26479571 on 7 Dec, with the evidence above.
* `qa/clauses.tsv`: clauses 1-3 confirmed against the new report. `clauses.py check` finds 0 problems.
* `qa/BUGS.md`: QA-895 is removed and moved to `history/qa-bugs-closed-2026-12-07-r136.md`.
* The report and its run logs are in `qa/reports/2026-12-07-capability-R1.36{.md,/}`.

## Checks and results (on 2647957175, twice, each on a fresh copy)
* j_36: 31/31 on both runs.
* The qa walk `check_qa_r1_36_walk`: 24/24 on both runs.
* `probe_r1_36_preview_people`, QA-895 line: PASS on both runs.
* The same probe's QA-894 line fails on both runs. QA-894 is UX Minor and still open; it breaks no clause.

## Questions for the tech lead
None new. QA-894's wording question from 6 Dec is still open: should it read "7 or more open days", or show the real count?
