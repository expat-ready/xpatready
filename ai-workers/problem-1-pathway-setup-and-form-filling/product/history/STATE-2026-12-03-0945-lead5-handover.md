# Lead 5 hand-over to Lead 6 (3 Dec 09:4x IST; P-446: context 432k; founder asked for hand-over and a standby)

- **Works 75/110** (R1.111 via #4614, 08:0x IST). Weekly plan 29% (resets 8 Dec 10:30 IST), burn about 3.6%/h since 07:00 (over the 3%/h line: watch).
- **Merge flow since switch #4684 (08:30 IST):** a PR merges on ci, pr-suites, pr-rules and Claude Approvals; no Reviewer lines, labels, /run full. Risky paths need Claude Code Review (runs on every push to a ready PR). PRs touching .github/, .mergify.yml (migration slots!), .githooks/, .claude/, CLAUDE.md, AGENTS.md, REVIEW.md: the founder merges by hand, or the Lead on his explicit instruction (A584) - but the classifier refused the Lead's own Approve lines (07:3x, 07:4x), closing PRs (08:5x) and opening a PR (09:4x) in the browser; never route around a refusal.
- **Never requeue a PR judged before the switch** (stale green Claude Approvals); Re-run all checks re-judges it.
- **Billing blip:** merge batch draft #4707 at 09:19 IST never ran: "your account is locked due to a billing issue". Runs before and after got runners. Founder to check GitHub billing (the API endpoint moved: 410).

## In flight
- #4656 R1.62 PF-4pa part 1: Code Review passed, Claude approved; requeued 09:3x after the billing blip. Lane "Client portal R1.62 next part" (cse_018BSQJnk3E1SJsjKK1Vfnm9) watches.
- #4657 R1.113 part 1: Code Review f-dd78193d (hung first read); Lead 5 ruled option C (503 + Retry-After 5 until a process has read once; 1 s first-read limit). Lane cse_018BSQJoFm9k8fH5J6xx1eGP implementing, then hand-over (91%). Then founder merges by hand (.mergify.yml slot). Part 2 (banner) after merge: needs a fresh lane.
- FO-7s3b part 1c (R1.58 refund to client), branch claude/runtime-fo7s3b-refund head 8bf6e4abd: PR not open (lane and Lead refused). Compare page filled for the founder: https://github.com/expat-ready/xpatready/compare/main...claude/runtime-fo7s3b-refund?expand=1 ; after it opens, PATCH its body from product/qa/reviews/claude-runtime-fo7s3b-refund.pr-body.md. Lead 5 rulings: route refuses the client's own name as "someone else" (done, R14); part 1d tick starts unticked; graph.mjs misses staffApi( calls (tools row owed).
- FO-7c2b part 1 (R1.61's last part) lane "R1.61 card payment recording" session_018BSQJqY7D3RkSefgS6QTx2.
- #4572 R1.62 PF-4pw: Code Review 1 important issue, ci red, no lane (owed).
- #4678 R1.5 2b merged; R1.5 lane completed.
- Six obsolete lab PRs (#4506 #4504 #4503 #4485 #4381 #3819): founder said close (via desk); refused to Lead 5; Founder desk (09:18, cse_018BSQJnn4WvMJbeenvSMsjJ) asked.

## qa lanes
- qa F (cse_018BSQJnmvL9bKf2gSDDpXWg): R1.58/R1.61/R1.105/R1.106 all Partial; its PR waits for qa-pr-opener (moved file); re-walk R1.58 after FO-7s3b 1c, R1.61 after FO-7c2b. Lead rulings: R1.61 clauses 2-3 confirmed offline; PF-11c part 2 gets a named line (export into closure) - BACKLOG owed.
- qa G (new, session_018BSQJpmjyigv3FEdexzbAp): after-merge walker, replaces qa D (stopped; #4704).
- qa H (new, session_018BSQJoQ9BSyrpeDtyjmBRU): gap lists for R1.64, R1.66, R1.3, R1.75, replaces qa E (stopped; #4690).

## Order for the most Works (A582, word for word in history/STATE-2026-12-03-0750-lead5-proof-order.md)
1. R1.61 (FO-7c2b) · R1.113 (#4657 then part 2) · R1.62 (#4656, #4572, portal screens) · R1.58 (FO-7s3b 1c, 1d, 2, 3, FO-7m).
2. R1.60 (FO-7s3n, FO-7s3r: no PRs, need lanes) · R1.75 (PF-29e, PF-29f) · R1.105 (PF-11 p2, PF-11s, PF-11c p2; AUD-2c needs the founder's AWS) · R1.107 · R1.106.
3. Larger or outside: R1.22, R1.57, R1.91 rest, R1.43, R1.1, R1.15, R1.54, R1.52, R1.112, R1.95, R1.36, R1.97, R1.98, R1.34, R1.114-R1.121.
- Flaky suites holding batches, no fix row: check_fo7s5_statements_browser, check_c76_ready_browser (25 retry passes).
