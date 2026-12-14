# PR comments for expat-ready/xpatready#7022 (qa after-merge 14 Dec 03:08, branch claude/qa-after-merge-20261214-0308): the Lead acts on these

The lane hook refuses a lane retitling, marking ready or labelling a PR (P-911), so these are left for the Lead.

**Left for the Lead, in order:**
1. Retitle #7022 to `qa: after-merge 14 Dec — PASS: 12 items ×2, sweep 0 new, no new bug (main 3bc0a01d)` (the scheduled task's step 3 asks the lane to; the hook refuses PATCH). The body to paste is `qa/reviews/claude-qa-after-merge-20261214-0308.pr-body.md` (after its Title line).
2. `ready`, then the `review: approved` label (records and one qa check under `tests/qa/` only).
3. Questions 1-2 in the report (`qa/reports/after-merge-20261214-0308.md`): close stale #6855 and #6721 (recommended: close both; this report is the round of record, #6855's report stays on its branch); `main-smoke` queued 3 h on d072ed03a and 3bc0a01d.
