Title: qa: capability R1.107 — Works again: the demo offers the five provincial streams (#5766, QA-908 closed)

**qa capability R1.107, lane Q-107b (Founder desk 5 for Lead 55, 7 Dec ~22:2x IST; main dc658188a = head).** Records only: no app code.

## Explainer
What changed: `qa/CAPABILITIES.md` R1.107 Works (re-scored on main dc658188a; earlier on this branch Partial for QA-908); `qa/clauses.tsv` clause 1 confirmed on dc658188a; QA-908 closed (`history/qa-bugs-closed-2026-12-07-r107.md`, row removed from `qa/BUGS.md`); report `qa/reports/2026-12-07-capability-R1.107-demo.md` with its evidence. Every other row as main has it (main merged in, P-270).
Why: P-782 (1). The founder's 7 Dec sample on :4400 found no provincial stream on the demo; #5766 (runtime, merged as 0d929caf1) loads them in start.sh. On a fresh isolated copy set up as the demo is, Assess offers all five as "Assessment only" (check_qa908_demo_streams 10/10, then 8/8 twice); P-339: walks 47868038193 job 146799805208 j_107 23/23 on 0d929caf1 (main's head adds only qa records).
What could break: nothing in the app. The board counts R1.107 as Works.

## Not tested
The shared demo :4400 itself (a cloud lane cannot reach it): the founder's next sample there is the human check.

## Checks
* `python3 product/tools/clauses.py check`: 301 clauses, 110 R1 rows, 0 problems.

Live AI off, US$0.
