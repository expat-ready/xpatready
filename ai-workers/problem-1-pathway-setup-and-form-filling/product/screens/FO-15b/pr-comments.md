# FO-15b — PR comments for the Founder desk

The PR could not be opened from the cloud lane: creating it through `gh api` was refused, and that was not worked around. The body is `product/screens/FO-15b/pr-body.md`.

**Steps for the desk**
1. Open FO-15a's PR first: branch `claude/focused-gauss-ob7lkd`, body in `product/screens/FO-15a/`.
2. Open this one as a draft: head `claude/runtime-fo15b`, base `main`. Title: `runtime: FO-15b — the lead's assessment API on EligibilityPort`. Body: `pr-body.md`. Until FO-15a merges, the diff also shows FO-15a's commit; the builder rebases once it merges.
3. Post each line below as its own PR comment, in this order.
4. Mark the PR ready, then add the label `review: approved`.
5. If any commit follows `ecab753db0308ceeeb995b62d81b2a1c7a05a33b` other than this records commit (or a pure merge of main), the Approve line no longer names the head: ask for a new round.

**Comment 1 (round 1)**
```
Reviewer: Changes 562eacfb2b39a229fe5002560e023c8ead5580d5
```

**Comment 2 (round 2; reviewer Approve, breaker Approve)**
```
Reviewer: Approve ecab753db0308ceeeb995b62d81b2a1c7a05a33b
```
The commit after it holds only the agents' round-2 sections (`review.md`, `break-report.md`), this file and the PR body's round-2 answers; no code.

**Comment 3**
```
Question for the tech lead: FO-15b questions 1–5 are in the PR body (badge roll-up; j_106 W4 waits on AS-1c's Express Entry release; this PR's order after FO-15a; prospect.won's stored assessment after erasure; writes on a merged-away record). Each carries my recommendation.
```

**Hand-over (if this lane ends):** branch `claude/runtime-fo15b`, reviewed head ecab753db0; suites green on the head (new test 40/40); j_106 W4's route half passes, its Express Entry half waits on AS-1c. Next: open the PR, post the lines, rebase onto main when FO-15a merges (a rebase needs a new review round).
