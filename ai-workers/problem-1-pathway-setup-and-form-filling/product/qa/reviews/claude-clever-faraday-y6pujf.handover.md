# Hand-over: evidence lane, R1.91-5, PR #5376 (6 Dec 16:0x IST, for the 17:30 IST account switch)

**State:** done up to the Lead's step. Everything is pushed; the working tree is clean.
* Head: `08f2cfc09b184cde3442988d147999b0b2a47e8b` (branch `claude/clever-faraday-y6pujf`). The code is final at `48cbf172615ac09561411cb46004b19c62aef941`; every commit after it is records only (`product/qa/reviews/claude-clever-faraday-y6pujf.*`). Check with `git diff 48cbf17261..<head> --stat`.
* Review: Opus reviewer Approve in round 1 (c2d7795f12) and round 2, diff-only (48cbf17261). Breaker Pass in both rounds.
* Local proof without a Stripe key:
  * `check_pf16_billing_emails.ts` 47/47; each new fail test fails without its fix.
  * j_91 unkeyed 3/3.
  * Full pr-suites set (189 chosen): 184 PASS. The 4 FAILs are not this PR's: three fail identically on base ce37915baf (pf117, which is QA-887 and fixed on main by #5389; pf4_identity; tk4_task_hosts), and one is a timing budget (runtime_r1c).
* Main not merged: GitHub shows no conflict (P-270), and P-933 does not apply because this draft never went red on QA-887.

**Next step (the Lead's; a lane may not, P-911):** follow `claude-clever-faraday-y6pujf.pr-comments.md`, item 2:
1. Post the Approve line with the PR's full head SHA.
2. Mark the PR ready.
3. Add the label `review: approved`.

**After merge:** walks-stripe runs on the merge. Done when j_91 shows **22/22**; link that run in the PR body. If W9 or W10 still fails there, the run log is the evidence: W9 is the email_sent line read within 15 s, and W10 is the landed host and path.

**Open questions for the tech lead:**
1. Add row R1.91-5 to BACKLOG.md.
2. Keep or remove the round-1 `Reviewer:` comment that was posted on the PR before I read P-911.
