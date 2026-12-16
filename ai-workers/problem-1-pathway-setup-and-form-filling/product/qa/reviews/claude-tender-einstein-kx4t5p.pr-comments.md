# PIPE-247c review rounds

- Round 1 (fresh reviewer, whole diff at 332c0ab7879373d37f88c27dd6d7b5acd67964c3): Changes. I1 the PR's own base ref was the trust anchor (retarget attack); Nit 1 claude[bot]'s newer Changes on the merge head did not veto; Nit 2 a base-name regex turned odd names red. All fixed in 0d350f8eecbf41b4ac566f8c4ab27140624ba43d, each with a fixture that fails on 332c0ab (4 FAIL there).
- Round 2 (fresh reviewer, diff 332c0ab..0d350f8eecbf41b4ac566f8c4ab27140624ba43d): Approve, 0 Important. Nits left, wording or test-only (a code change would reopen review): the fallback condition is evaluated three times (readability); no fixture for an older claude[bot] Changes followed by a newer APPROVED; the odd-name fixture approves the head directly, so it proves "not red", not the fallback refusal for that name. check-ready-opener.sh exit 0 (81/81), check-reviewer-gate.sh exit 0.

Reviewer: Approve 0d350f8eecbf41b4ac566f8c4ab27140624ba43d
