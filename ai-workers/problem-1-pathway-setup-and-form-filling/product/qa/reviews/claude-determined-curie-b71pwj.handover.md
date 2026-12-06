# Hand-over: QA-885 (R1.57, card payment of invoiced fees), runtime lane

Written 6 Dec, 15:3x IST, on the runtime lane's cloud session (account switch about 17:30 IST, Lead 38). PR: https://github.com/expat-ready/xpatready/pull/5392 (draft). Branch `claude/determined-curie-b71pwj`, head 214a94fcd14882a51dd62b4475e4cfde0a80f372, pushed, working tree clean.

## Done
* The card rail's Checkout session offers the card only: `allowed_payment_method_types: ["card"]` (`api/src/client-money/card/stripe-rail.ts`). stripe 23.1.0 removed `payment_method_types`, the field Lead 37's ruling named; the reason is in the PR body.
* j_57 clicks "Card" if a payment method chooser still shows, and logs `NOTE  QA-885: …` when it does.
* `check_fo7c_card_payments` has a pass line (only the card is sent) and a guard fail line (any other method refused with a ZodError). It passes 57/57; with the fix removed, the pass line goes red.
* Unkeyed j_57 (`J57_RAIL=fake`) passes 27/29: only the 2 keyed-only lines fail, as on main.
* Round 1 (1892a282b3): the reviewer approved, and the breaker (money path) found no Blocker or Major. Round 2, diff-only (8b94b3e89a): the reviewer approved with 0 findings. Commits after 8b94b3e8 change records only.
* All draft checks on 214a94fc finished; none failed. There is no Copilot or review comment.

## Next step (the Lead; lanes may not, P-911)
1. Post item 2 of `qa/reviews/claude-determined-curie-b71pwj.pr-comments.md`: `Reviewer: Approve 8b94b3e89ab7cdfdb6ad8cc4d141c1aea4cac8bc`.
2. Sync the PR body from `qa/reviews/claude-determined-curie-b71pwj.pr-body.md`; the one on GitHub lacks round 2.
3. Mark the PR ready and add `review: approved`. The full suites run then; the QA-887 fix is on main, so no merge is needed (no conflict).
4. After the merge, read walks-stripe on main for the keyed j_57 proof. A `NOTE  QA-885` line means the card-only limit is not holding: reopen QA-885.
5. Answer the 3 questions in the body: j_57 log or fail on the chooser; a runtime row to book card intents only; `Completes: R1.57`.

## The next runtime session on this PR
Subscribe to #5392's activity. Answer CI and Copilot there. A push after the Approve needs a diff-only re-review and a new staged Approve line.
