# Review record — claude/nifty-heisenberg-kfm66t (R1.36, PF-20f)

No PR is open yet (the draft PR open was refused, 2 Dec), so the review lines are kept here (desk, 2 Dec).

* Round 1 on 0073ec6a3: I1 Important (a switch-off missed a held message of a run that had just ended), N1-N3 Nits. Fixed in 7d868e0f9 (code) and 8ee49372c (tests).
* Round 2, diff-only (0073ec6a3..8ee49372c), on head b1731166a (8ee49372c plus a clean merge of main): 0 Important, 1 Nit (the 14-day Sample window now also bounds a running run's held messages; left as is: Sample, needs an outbox stalled over 14 days, a change would need a new round).
  Reviewer: Approve b1731166aacfcc67c30657f9aaea9d64a8b49966
* Re-confirm, diff-only (b1731166a..3eb6982b5: only qa/reviews/claude-nifty-heisenberg-kfm66t.pr-body.md added, no product code): 0 Important, 1 Nit (the body's graph, any-count, module-card and 76-suite lines are not backed by a record). Answer: they were run in the builder's session on b1731166a, recorded here: `graph.mjs --check` exit 0; `count-any.mjs --against origin/main` 415 at base, 415 now; `module-cards.py pr` PASS; `run-suites.sh --changed` chose 76 suites and was stopped at the cloud copy's 30-minute limit before any result, so only `check_pf20_engine.ts` ran (62 passed, 0 failed, exit 0); the PR's GitHub check runs the rest.
  Reviewer: Approve 3eb6982b593f7c53d8f4410407c0fc15897760a0

This file adds no product code; the code reviewed is unchanged since b1731166a.
