# PR #7242 (qa after-merge, #6885 MINOR-BATCH-S1 retest): lines for the Lead (P-911)

Records only (qa/BUGS.md, a qa report, a qa check under studio/tests/qa/). The qa lane opened it as a draft; P-911 leaves these steps to the Lead:
1. Mark the PR ready for review.
2. Add the label `review: approved` (qa records; it merges by itself on green CI).

Handover (P-218): round finished; nothing in flight. Verdict PASS, QA-118/123/136/140/141/147/158 closed in qa/reports/2026-12-15-after-merge-mb1.md, 0 new bugs. Open questions for the Lead are in that report (1: one uncaptured 18/19 run of the builder's check in 12; 2: main-smoke reds on 528b6008e outside the batch, green on 3896d0d92; 3: retest QA-437 against #6885's shared Dialog fix?). The stray branch claude/qa-mb1-retest (same first commit) can be deleted.
