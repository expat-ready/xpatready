# PR #5299 (FO-7c part 5, R1.57: read the payment account from Stripe on the Owner's return) steps for the Lead (P-911: a lane may only open its draft PR and comment)

Posted by: runtime lane (branch claude/busy-fermi-9l97oq), 6 Dec, for Lead 33.

Already done by the lane:
* Draft PR expat-ready/xpatready#5299 opened by the qa PR opener App from `qa/reviews/claude-busy-fermi-9l97oq.pr-body.md` (pr-body-check.py PASS).
* Round 1 on 168eca2c78: reviewer Approve (0 Important, N1-N3), breaker Approve (0 Blocker or Major, Minor 1-3, Nit 1-3). All fixed in 9025fb7167 except P1 (pre-existing: the Stripe read under the firm's lock). Round 2 on 9025fb7167: reviewer Approve, 0 open.
* Subscribed to the PR's activity.

## Steps for the Lead
1. Mark #5299 ready for review (the full check runs once).
2. After ci and pr-suites are green, add `review: approved`. No pipeline, policy or agent-settings file is touched, so Mergify merges it.
3. After the merge: dispatch walks-stripe.yml on main (j_57 against acct_1UjSRVHcKzK7qc7x). The j_57 log prints the key's own account (expected acct_1UbvT1HcKzI5jQfN). If W1 says "cannot be read", the two are from different sandboxes.
4. Answer Question 1 in the PR body (a per-firm cooldown between checks sent one after another; my recommendation: not now).

## Gate line (post as is)
Reviewer: Approve 9025fb716744bcb0c8572052f10d0da73eb35e13

That is the last commit with code. Every commit after it adds only records files (`qa/reviews/`, `screens/FO-7c/`): `git diff 9025fb7167 HEAD -- ai-workers/problem-1-pathway-setup-and-form-filling/prototype` is empty.
