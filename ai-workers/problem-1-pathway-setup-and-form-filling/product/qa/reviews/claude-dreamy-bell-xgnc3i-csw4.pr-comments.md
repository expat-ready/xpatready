# #5534 (CS-W4 part 2): steps for the Lead (P-911)

Dequeued as the culprit of batch run 47777288985 (Lead 50, 7 Dec). Both reds came from part 2's wall on `filing`; both fixed in the tests in 3195aa0e27, with the reason in each.

1. **Post the batch line:**
   `Batch failures covered: run 47777288985 — (1) the C7.8 pack on the checkpoint, C7.8-12 [403,404,404]: the configuration person (user-A) works in no firm (samples/firms.json; firms.ts "configuration people and clients have none"), so the request runs with no firm and the walled filing reads as none, 404 as for another firm, before the role check; the test now expects 404 with that reason (no product change: a person of the case's own firm still gets reach's 403). Re-run: C7.8.test.ts on the checkpoint 20/20 (works-set --pool C7.8). (2) shard 20 check_csc1s_decision_browser.cjs TimeoutError: its "other tab" SQL filing had no firm_id, so the wall hid it and Close was not refused; it now copies its case's firm, as Add filing writes it. Re-run: 52/52, check_csw1_part2 16/16.`
2. **Post the staged line** (fresh Opus reviewer, round 7, diff-only 230302d955..3195aa0e27, 0 Important, 0 Nit):
   `Reviewer: Approve 3195aa0e27e3e8c29627940c4b349ef7902a4d08`
   The commit after it changes only this file and the PR body file: post the line on the head after your read of that records-only diff, as for 230302d955.
3. **Merge before #5606:** #5606 (part 3a, 20261207110000) is stacked on this PR and re-merges this head.
