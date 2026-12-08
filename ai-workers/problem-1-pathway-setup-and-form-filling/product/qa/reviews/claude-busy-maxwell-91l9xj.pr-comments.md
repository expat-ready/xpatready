# PR comments for branch claude/busy-maxwell-91l9xj (PL-16-RELAND, PR #6041) — the Lead posts these

Comment 1 (the review line: a fresh Opus reviewer on the whole head 4dc4b10, 0 Important, 2 Nit, 1 Pre-existing, `screens/PL-16-client-words/review-reland.md`; every finding answered in the PR body; the commits after 4dc4b10 add only that review's records, the PR body's answers and this file, no code):

Fresh reviewer: Approve 4dc4b10fb61e85264697c93559a7b07331e80275

Comment 2 (Question for the tech lead, from the fresh review): five suites keep their own copy of `sample` with `options[0]`, so they now put Afghanistan on country facts: `runtime/check_runtime_r1d.ts:170`, `runtime/check_runtime_r1c.cjs:406`, `qa/check_qa_golden_2.cjs:186`, `qa/check_qa_r1d_walk.cjs:32`, `runtime/check_case_engine.ts:162`. None checks for India, so all pass. Recommendation: a small follow-up row pointing them at `acceptance/lib/m3.ts` `picked()`, rather than widening this PR.

After comment 1: Ready for review, then the label "review: approved".
