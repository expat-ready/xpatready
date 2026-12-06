<!-- FO-8-f2 (branch claude/zen-feynman-hcdjhp, PR #5324): lines for the qa PR opener, Lead 35 or the Founder desk to post, each as its own PR comment, in this order. A lane's gh api PATCH is refused by hook P-911, so the title and gate lines are staged here. -->

0. First, PR #5324's title: the opener took it from the branch's first commit ("records: FO-8-f2 PR body for the qa PR opener"). Set it to the body file's first line, `runtime: FO-8-f2 — POST /api/runtime/cases refuses a client whose "Open a case?" offer is open (409, nothing opened)`, so the PR is not routed as records.

1. Review round 1 (on 43d0f6b021ce0ea460c321a5bfbd53826d6d60fb, the only code commit): the Opus reviewer approved, with 0 Important, 3 Nits and 0 Pre-existing (qa/reviews/claude-zen-feynman-hcdjhp.review.md). It ran the suite itself on its own copy (rv_fo8f2, :4671): 50/50. No breaker was run: the change touches no screen, money, permission or schema (REVIEW.md §5: not risky). Answers to the Nits, with no code change, so the approved commit stays the head's code:
   * Nit 1 (a route path in the words): the brief asks for "words pointing to open-case", and this is the simulated-person route (local and test copies only; production refuses it under QA-621), which no screen shows. Kept as it is. The `openCase` field carries the same path for callers.
   * Nit 2 (the full offerOf read under the firm's lock): it is the same read openCaseFromOffer already makes under that lock: a few indexed lookups, once, and only when a clientId is given. A state-only reader would be a second copy of the offer rule. Kept: one rule.
   * Nit 3 (`inTx` doubles as "from the offer"): the comment at the check says so. Today the offer is the only caller that passes `inTx`. An explicit flag would be a signature change across the OpenDoor contract, so it is left for when a second `inTx` caller appears.
   Every commit after 43d0f6b02 is records only (product/qa/reviews/claude-zen-feynman-hcdjhp.*). Check that `git diff 43d0f6b021ce0ea460c321a5bfbd53826d6d60fb..<PR head> --stat` shows only those files, then post this line with the PR's full head SHA:

Reviewer: Approve <the PR's full head SHA>

2. Question for the tech lead (the reviewer's, left-out work): while an offer reads CHANGED (the prospect was won again as the other type and the client has not followed yet, up to about 10 s on the Sample poll), the persona route still opens that client's case. No case.opened is written, and the client then keeps its old type, because the catch-up skips a client that has a case. This was already so before this change, and the brief names OPEN only. Recommendation: a small follow-up row that refuses CHANGED on that route too (409 OFFER_CHANGED, OFFER_REFUSED's words).

3. Question for the tech lead: row FO-8-f2 is not in main's BACKLOG.md (`task-spec.py FO-8-f2`: no row). It was built from Lead 34's brief. Please add the row in a records PR.

Results on 43d0f6b02: check_fo8_prospect_won.ts 50/50 twice, each run on its own fresh isolated copy (rt_fo8f2a :4661, rt_fo8f2b :4662); check_csk1_client.ts 64/64; check_qa621_persona_door_production.ts 16/16; graph.mjs --check exit 0; count-any 413 at base 413. pr-suites runs on GitHub the 698 suites that --changed selected. Then: ready, label `review: approved`.
