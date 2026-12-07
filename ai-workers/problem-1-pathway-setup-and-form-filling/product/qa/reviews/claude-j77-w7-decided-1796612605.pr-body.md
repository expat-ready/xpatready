**j_77 W7 red in the nightly of 7 Dec (QA-917): the test was wrong, not the product. Main already fixed the fixture; this PR makes W7 check its own setup and adds the BUGS row.** Screens lane, cloud, Opus 5.5 medium (P-930), at Lead 45's ask. Live AI off, US$0. Test and records only: no app code, no migration.

Done when: the cause is decided with evidence, the fix is on main, a BUGS row is added, and an Opus reviewer approves.
Stop after 3 tries on any failing step (the brief, LR-121).

Duplicate check: searched open PRs for "j_77" and "QA-917" (none; #5592 holds QA-916). `qa/BUGS.md` on main has no row for this nightly failure. Main already holds the fixture fix (59aa186fe5, via #5518), and no open PR touches `tests/journeys/j_77.ts`.

## The decision: the test was wrong
* **The failure** (nightly [47732223162](https://github.com/expat-ready/xpatready/actions/runs/47732223162), commit e7b743b480, job 146344148101): "J-77 W7 pass: … the panel counts 1 of 2 decided …". It got "Close the case once every filing has a decision: 0 of 2 decided. Not submitted yet: Sample Client J77 W (Study permit (Sample, earlier stage)), Sample Client J77 W (Visitor visa)."
* **The cause:**
  * W7 writes the case's submission (`filing_record`) in SQL with the triggers off (`session_replication_role = replica`), so `case_firm_fill` never set its `firm_id`.
  * CS-W4 part 1 walls `filing_record` by firm, so a row with no firm is never read.
  * The decision POST was therefore refused with 409, "This filing is not recorded as submitted, so it has no decision yet (AG-7-33 rule 2)". W7 never checked that answer, so the panel counted 0 of 2.
  * The product is right: every row the app writes gets its firm from the trigger, and the wall must hide a row with no firm.
* **Already fixed on main:** 59aa186fe5 (QA-896 round 1, via #5518, merged into main as cea92632c4 after the nightly's commit; `git merge-base --is-ancestor 59aa186fe5 e7b743b480` is false) writes `firm_id` in the fixture.

## What this PR changes
| | Before | After |
|---|---|---|
| A W7 fixture the wall hides | fails at the panel count ("0 of 2 decided"), far from its cause | fails first at "J-77 W7 setup (QA-917)", naming the fixture's missing firm and the 409 |
| BUGS | no row | QA-917 (Bug in the test · Minor; fixed on main; qa retest: the next nightly's j_77) |

## Checks
* j_77 on main cea92632c4: 76/76 (walk.mjs, its own copy j77 :4477).
* j_77 on this branch: 77/77, with the new setup line passing (fixture firm "t", decision 201).
* The nightly's fixture (a temporary, uncommitted copy of j_77 without `firm_id`):
  * on cea92632c4: 75 PASS, 1 FAIL, with exactly the nightly's words;
  * with this branch's check: 75 PASS, 2 FAIL. The first FAIL is the new setup line (fixture firm "f", decision 409, "This filing is not recorded as submitted…"), then the old count line.
* **Review round 1** (Opus): Approve 81032409a2, with 0 Important and 3 Nits, all fixed. Record: `product/screens/QA-917/review.md`.
  * Nit 1: the earlier stage's `case_stage`, `submission_group` and `filing` fixture rows now carry the case's firm too, before the next wall reaches them. The setup line checks all four rows against the case's own firm.
  * Nit 2: the check compares with `runtime_case.firm_id`, as its label says.
  * Nit 3: the BUGS row's evidence names the right commits.
  * After the fixes: j_77 77/77 (setup "0 of 4", decision 201), and a firmless submission row fails first at the setup line ("1 of 4", 409).
* eslint on `tests/journeys/j_77.ts`: clean.
* Not changed (noted for the Lead): `check_csc1_count`, `check_csk1_client`, `check_csc1s_decision_browser` and `check_csw2_submission` also write `filing_record` with the triggers off and no firm. All pass in the same nightly; check_csw2 writes firmless rows on purpose to test the wall.

Cost: US$0 (no model call). Context share: a small part of the session.
Docs read: none.
Card unchanged: test and records only; no module's entry points, tables or tests line changes (j_77 is already listed).
No "Completes:" line: QA-917 is a bug row; R1.77 is not completed by a test hardening.

## Questions
* Question for the tech lead: should a shared helper write `filing_record` fixtures with the case's firm, so the four suites above cannot drift the same way? Recommendation: a small runtime row; not in this PR.

## Gate line for the Lead (post alone on its line)
Reviewer: Approve 972f7e89203570863480b40e450b684088564e86

* Round 2 (diff only, Opus): Approve on 972f7e8920, with 0 Important, 0 Nit and 0 Pre-existing; j_77 77/77 on its own copy. Record: `product/screens/QA-917/review.md` (both rounds).
* The commit after 972f7e8920 is records only: this section and `product/screens/QA-917/review.md`. No test or code changed. A line naming the final head can be had by asking the reviewer to confirm the records-only diff.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKouj3qgkkST3E7h7BQm
