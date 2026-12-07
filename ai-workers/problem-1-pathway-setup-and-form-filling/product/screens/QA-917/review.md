# Review: QA-917, j_77 W7 "0 of 2 decided" (round 1)

Branch `claude/j77-w7-decided-1796612605`, head 81032409a27d043195a2ea7ad55d976ea95ae60e (one commit on main cea92632c4).
Reviewer: a fresh context; did not build it. Risky PR (REVIEW.md §5)? No: one test file and one BUGS row.

**0 Important, 3 Nit, 0 Pre-existing.** Verdict: Approve (Ship).

## Root cause: confirmed, the test was wrong and the product is right
* `filing_record.firm_id` is filled by `case_submission_firm_fill` → `case_firm_fill('runtime_case','case_id')`
  (`prisma/migrations/20261201155900_shared__csw2_submission_firm_id/migration.sql:160`). That trigger is a plain
  trigger, not `ENABLE ALWAYS` (compare `case_stage`'s at `20261126160000_…/migration.sql:63`), so under
  `session_replication_role = replica` it does not fire. The column default `current_setting('app.firm_id')` (line 38) is
  empty on the fixture's psql connection, so the row had `firm_id` NULL.
* CS-W4 part 1 (walls between firms on case tables) puts `filing_record` behind PF-12's policy
  `firm_id = platform_session_firm()` with FORCE row-level security (`20261206094900_shared__csw4_case_walls/migration.sql:29-36`).
  NULL never equals a firm, so no firm reads the row. Hiding a row that belongs to no firm is the safe default and correct;
  the app's own writes always carry a firm (trigger and column default).
* With the record hidden, `case-close.ts:156` refuses the decision with 409 NOT_SUBMITTED ("This filing is not recorded
  as submitted, so it has no decision yet"). The old W7 ignored that answer, so the panel showed 0 of 2.
* The root-cause fix is already on main: 59aa186fe5 (#5518) adds `firm_id` to the insert (`j_77.ts:286-287`). It is an
  ancestor of HEAD but not of e7b743b480 (`git merge-base --is-ancestor`: 0 and 1). This PR only adds a guard, which is right
  for a fix PR whose cause is already fixed.

## The new check (`studio/tests/journeys/j_77.ts:293-298`)
* On the real fixture it passes. My run, from `prototype/`: `node studio/tests/journeys/walk.mjs j_77 …/scratchpad/rv917`
  on its own copy j77 on :4477 gave **77/77 PASS**. The W7 setup line read `{"fixtureFirm":"t","decision":201}`, followed by
  "1 of 2 decided. Not submitted yet: …" and the earlier-stage row. Live AI was off; cost US$0.
* On the nightly's fixture it fails (checked by reading the code, not by running it). `r.firm_id is not null and …` gives
  `f`, and the POST returns 409, so both halves of the `ok` fail, and the line prints the 409 body. A missing row gives `''`,
  which also fails. The check fails at the cause, not later at the count. That is what the PR says, and it agrees with the
  builder's temporary-copy evidence.

## BUGS row QA-917 (`product/qa/BUGS.md:366`)
* It has 7 columns like its neighbours, and the status is in the "Fixed (…)" form used by QA-861/862/876. The number is
  free on main, and QA-917 is not in `BUGS-CLOSED.md`. The facts match the code above. The list of other suites with
  firmless `filing_record` fixtures (csc1_count, csk1_client, csc1s_decision_browser, csw2_submission) is complete:
  check_csc1s_view and check_csc1_close already write `firm_id`.

## Findings
1. **Nit · fixture guard incomplete (same blind spot, not reached yet).** `j_77.ts:288-292`: the same replica block
   writes the earlier stage's `submission_group` and `filing` with no firm (`case_filings_firm_fill`,
   `20261126090000_…/migration.sql:202-203`, is not ALWAYS; the default is empty). `submission_group` is already walled
   (csw4 line 31). W7 does not read that row today, so it passes. `filing` is not walled yet. When CS-W4's next part walls
   `filing`, the earlier-stage filing will disappear, and W7 will fail at "1 of 2" (it will read "1 of 1"), far from the cause,
   which is QA-917's own bug class again. Fix: write `firm_id` (from `runtime_case`) on the group and filing inserts, and
   extend the setup line to check `firm_id is not null` on all three fixture rows. Name it under Questions if it is left out.
2. **Nit · wording or proof mismatch.** `j_77.ts:296`: the label says "carries its case's firm", but the SQL compares to
   `filing.firm_id`. The two are equal today. Either join `runtime_case` or say "its filing's firm".
3. **Nit · evidence accuracy.** `BUGS.md:366` says "on cea92632c4, j_77 77/77". The 77th line is the new check, so that
   count is from this head (81032409a2), not from cea92632c4. Name the head.

## Questions (left-out work, P-582)
* Finding 1, if the builder leaves it out. Also: should replica-mode fixtures on walled tables be caught by a check across
  all suites? Lead's call; this is not a finding.

## Screen-review items
No screen, API or migration changed. Concept fit, D1–D20 and the BIC-01–BIC-20 scorecard are **N/A** (test and
record only). The graph (P-86) was not run: no element, page or route changed.

## Journey score (reviewer role, journey-test skill)
Scope: the W7 journey only (case officer: a case whose earlier-stage filing was never submitted). I replayed the scripted
journey; I did not do a headed walk or a break-it pass.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | W7: Close not offered; the panel names the filing |
| Next step obvious | 1 | "Close the case once every filing has a decision: 1 of 2 decided" |
| Plain words | 1 | The hint and the 409 body are in plain words |
| Feedback and state | 1 | The earlier-stage row is marked "earlier stage, Not submitted yet" |
| Correct data | 1 | The setup line reads the database and the POST status (201) |
| Error recovery | ½ | The refusal is shown; not walked by hand |
| Accessibility and sizes | ½ | The run's axe and 1024/1440 px lines pass; no keyboard walk by me |
| Speed | ½ | Not timed |
| Visual quality | ½ | Step screenshots only; the panel is below the fold in step 068 |
| Trust and sources | 1 | Sample rows are labelled "(Sample)" |
| **Total** | **8/10** | Pass (8+, no 0) |

## Could not check
* The nightly log itself, and whether any other open PR uses QA-917 (`gh` was denied here).
* The failing run on the firmless fixture (that would mean writing a file in the tree); I checked it by reading the code.
* D17/D20 (an intended user's unaided walk) stay with the founder.

Verdict: Approve

Reviewer: Approve 81032409a27d043195a2ea7ad55d976ea95ae60e

## Round 2 (diff only: `git diff 81032409a2..972f7e8920`)

**0 Important, 0 Nit, 0 Pre-existing.** The three round-1 Nits are fixed. Nothing new in the diff.
* **Nit 1 (earlier-stage rows had no firm): fixed.** `j_77.ts:288-292`: the replica-mode fixture now writes `firm_id`
  from `runtime_case` on the earlier stage's `case_stage` row, its `submission_group` row and its `filing` row. The setup
  query (`j_77.ts:297-301`) counts the fixture rows whose firm differs from the case's firm, across all four rows. It
  expects exactly "0 of 4", so each way the fixture can go wrong makes the check fail:
  * a row with no firm gives "1 of 4";
  * a missing row gives "0 of 3";
  * a case with no firm gives "0 of 0".
* **Nit 2 (label said "case's firm", query compared the filing's): fixed.** The query now compares with
  `runtime_case.firm_id`, as the label says.
* **Nit 3 (evidence named the wrong commit): fixed.** `BUGS.md:366` now gives 76/76 on cea92632c4 and 77/77 on the fix
  branch. The row still has 7 columns.
* My run on 972f7e8920, from `prototype/`: `walk.mjs j_77 …/scratchpad/rv917b` on its own copy j77 on :4477 gave
  **77/77 PASS**. The setup line read `{"fixtureFirm":"0 of 4","decision":201}`, and the W7 count and earlier-stage lines
  pass. Live AI was off; cost US$0.
* I did not run the failing case (a temporary copy with the submission's firm set to null). By the code it gives
  "1 of 4" and a 409, which matches the builder's run.
* The diff also adds the PR body file and this review file. Both are records, out of review scope (§2).

Verdict: Approve

Reviewer: Approve 972f7e89203570863480b40e450b684088564e86
