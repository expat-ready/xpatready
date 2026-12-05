# Staged PR comment lines, branch claude/gracious-cerf-ngn4pk (qa capability R1.121)
Records PR. The lane does not label it, mark it ready or merge it (P-911).

## Line 1 (post as is)
qa verdict R1.121 on main 1921de594 (no PF-121 file changed to e9c9fd641): **Partial, 2/3 clauses**.
* At-risk marks work end to end.
* Escalation is stored and audited but has no effect on main (Question 2).
* No j_121 walk, so no Works.
* Bugs: 0 Blocker · 0 Critical · 0 Major · 2 Minor (QA-869 runtime, QA-870 screens).

Report: `product/qa/reports/2026-12-05-capability-R1.121.md`.

## Line 2: Question for the tech lead
Question 2 (PF-121): can R1.121 be Works with Escalation inert until AG-11's routing lands?
* Recommendation: split it. R1.121 becomes Works for the switches plus At-risk marks.
* "Escalation off is hidden and refused" moves to AG-11's row as its acceptance line.
* Also: can a j_121 journey be the next screens item, so a GitHub run id exists (P-339)?

## Line 3: for the Lead (records PR)
Once the App opens it: title as in `claude-gracious-cerf-ngn4pk.pr-body.md`; records only. Label `review: approved` when you judge it ready (P-911: the lane does not).

## Note
The branch holds main e9c9fd641 (merged 5 Dec after the walk on 1921de594; no PF-121 file differs). The PR is opened by the qa PR opener App from this branch (route 2); the lane does not open, label or merge it (P-911).

## Line 4 (post as is): decision recorded
Question 2 answered (the founder, 5 Dec ~13:3x IST, via the desk: "Yes, split it (Recommended)"). Escalation's effect moves to AG-11's row. R1.121 clauses are 3/3 confirmed in `qa/clauses.tsv`. The row stays Partial "3/3 clauses, awaiting j_121 run" until j_121 (its own lane) is green on main's head on GitHub (P-339). The Lead records the decision row in DECISIONS.md and AG-11's acceptance line.

## Line 5 (post as is): re-score
qa re-score R1.121: **Works**.
* j_121 passed 12/12 on GitHub's runners: walks 47509957062, job 145642823724, on da038ba40d (#5148's merge), on the configured checkpoint.
* From da038ba40d to main's head 0728a9c1b, only qa records changed (14 files under product/qa).
* Clauses: 3 of 3.
* QA-848 is closed by the founder's decision (#5154).
* Still open: QA-869 and QA-870, both Minor (were QA-852 and QA-853 here).
* For the Lead: if you want the run on main's head itself, dispatch `walks.yml` with `journeys=j_121` on main. A lane cannot dispatch it (P-911).

## Line 6 (post as is): re-score (2)
qa re-score R1.121 on main 46024cb2f: **Works** (unchanged), with Escalation's effect held for AG-11 (P-925).
* j_121 passed 12/12 twice on main 46024cb2f's code (an isolated copy). Main changed 25 code files since #5148's merge, none of them PF-121's.
* GitHub: walks 47509957062 (12/12, da038ba40). This PR's merge walks j_121 on main's head (LR-055).
* A lane cannot dispatch `walks.yml` (P-911): if you want the head run before the merge, run `/run walks j_121` or dispatch it by hand.
