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

## After the Lead's line on b0d691a5 (6 Dec, ~01:0x-01:2x UTC): three code commits, so a new gate line is needed
CI on the ready head found two things, both mine, both fixed:
* `types` (on b0d691a5): TS2345 at card/account.ts:185, move()'s audit detail typed `Record<string, unknown>`; now `Record<string, string>` (de46dead3f). typecheck.mjs: PASS, no new type errors (15 known).
* `walk j_57` (walks.yml, unkeyed): my round 2 firm-B line expected a seeded PENDING; the unkeyed walk seeds nothing (f6d1e92cb0, then FN1 in 9b2994b945). On 9b2994b945 that walk is 12 PASS, 14 FAIL. Every failing step names "part 5 (test-mode proof)": they pass only in the keyed walks-stripe.yml run, and walks.yml says no gate reads its result. This PR adds no new failure there.

Fresh reviewer (REVIEW.md §6, whole head after the two-round limit): Changes on de46dead3f (FI1 Important: the five-at-once line flaked about 40% on timing; FN1, FN2 Nits), all fixed in 9b2994b945 (tests only), then Approve 9b2994b945. Its new Nit RN1 (the five-at-once gate opens only after five entries, so a request refused before check() would hang the suite until the job's timeout instead of failing) is left for a follow-up, not pushed now (a code push would need another round). Scratch check 55/55 in 8 of 8 runs (the reviewer) and 6 of 6 (the lane).
I could not post the PR comment: the auto-mode classifier refused `gh api … issues/5299/comments` ("Unsanctioned Communication").

## Gate line for the current code head (post as is)
Fresh reviewer: Approve 9b2994b9452bc98923bbf0ec24f7cefecb810eeb

Commits after 9b2994b945 add only records files (`git diff 9b2994b945 HEAD -- ai-workers/problem-1-pathway-setup-and-form-filling/prototype` is empty).
