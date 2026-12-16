Title: runtime: R1.57 — j_57 waits for the return page before reading it (J57-RED-CAUSE)

**Row:** J57-RED-CAUSE (`product/BACKLOG.md`; item R1.57, card payment of fees). Tests only: no app code, no migration, no shared contract.

**The cause, from the log.** Run 49657726587 (walks-stripe on main at 56f6c5398e, #7032's merge, 15 Dec 21:58 UTC), job j_57, one step red out of 27:

```
22:07:55.610 PASS  R1.57 W4 (...): the card pays on Stripe's hosted page (test mode, the firm's own account) and comes back to the return page
22:07:55.795 FAIL  R1.57 W5 (needs FO-7s2 part 2, part 5 (test-mode proof)): the return page says the payment is being confirmed until the processor's event
22:07:55.958   relay  payment_intent.succeeded evt_… → 200
22:07:57.852 PASS  R1.57 W5 (...): paid by Stripe's event: one card payment for the full amount, received into OPERATING — "CARD:OPERATING:125000"
```

It is the walk's own code, a timing race, not the variable, the key, the webhook or the account:
* **Not the variable or the key:** the same log says "J57_STRIPE_ACCOUNT is a connected account id (acct_…)", the key check passed, and W1 read the account from Stripe as ACTIVE with charges on.
* **Not the test account or a webhook:** the card paid on Stripe's page (W4), Stripe's events were delivered (→ 200) and the payment was booked to operating (W5's other three lines), the decline too (W6). The walk uses a per-run relay, not the staging webhook endpoint, so staging's missing signing secret plays no part.
* **Not #7032's change:** the diff 132a248f3..56f6c5398 does not touch the pay page or j_57; the 25 runs before it were green on the same step.
* **The race:** `j_57.ts` read `main`'s words once, with no wait, right after the browser reached `/money/pay/<token>/done`. That page (`pay-page.tsx`, PayDonePage) first shows "Checking the invoice…" while it reads the invoice. In this run the read came 185 ms after W4; in five green runs it came 190 to 290 ms after. The read landed in the loading state, which holds neither "being confirmed" nor "Payment received".
* **Proof by reproduction (not trial and error, P-502):** on a fresh isolated copy on the fake rail the unchanged walk passes W5; with only the return page's invoice read slowed by 1.5 s (a throwaway copy of the walk, not committed) exactly W5 fails, everything after it passes, as on GitHub. With this fix the same slowed run passes W5.
* Not known: the picture of the page at that moment. The run's recording (artifact 16936345967) sits on a host this cloud session cannot reach, so the loading state is shown by timing and reproduction, not by the screenshot.

**The fix.** `tests/journeys/pay-return.ts` `returnPageWords()` waits until the return page has left `[data-pay-state="loading"]`, then reads its words; a page still loading after 30 s fails the step loudly with what it showed. j_57's W5 line reads through it and now prints the words it read, so a future red names its own cause.

## Done when
* The cause is named from the log with the quoted line: above.
* `tsx studio/tests/check_j57_return_wait.ts` exits 0 (5 passed). Failing first: against the walk's old read it printed "2 passed, 3 failed" (R1, R3, R4).
* The j_57 walk on a fresh isolated copy: W5 passes ("27/29 passed", normal and slowed). **Exit 0 is not reachable in a lane:** the two red lines are W1 and W4 "part missing: test-mode proof, part 5", which only the keyed run proves (the Stripe test key lives in the environment stripe-test, main only, by design). The proof of exit 0 is walks-stripe's own j_57 run on this PR's merge (j_57.ts is on its paths).
* Stop after 3 tries: 1 try used.

Mutation: remove the wait in returnPageWords (read main at once) -> check_j57_return_wait.ts R1 and R3 fail.

## Checks
* `check_j57_return_wait.ts`: exit 0, 5 passed, 0 failed.
* `run-suites.sh --changed origin/main..HEAD`: exit 0. `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: exit 0 (413, as the base). eslint on the three files: exit 0.
* Walk, fresh isolated copy j57 on :4457 (fake rail, 1440 px): 27/29, W5 PASS; the same with the page slowed 1.5 s: 27/29, W5 PASS. Before the fix, slowed: W5 FAIL.

Duplicate check: searched open PRs and `git log origin/main` for "J57-RED-CAUSE" and "j_57", BACKLOG.md, qa/BUGS.md; none (only the row itself, commit 906635ecd3).
Docs read: none (no new library API)
Explainer: The payments walk failed once because it looked at the "payment received" page a fraction of a second too early, while the page still said "Checking the invoice…". The payment itself worked. The walk now waits for the page to finish loading before it reads it.
On the demo: nothing changes on screen (tests only).
Cost: US$0 (Stripe not called from the lane; live AI off).

**Questions for the tech lead**
1. `walks-stripe.yml`'s paths do not name the new `tests/journeys/pay-return.ts`. Not needed for this merge (j_57.ts is listed and changes here). Recommendation: add the line in a later founder-merged pipeline PR; I did not touch the pipeline file.
2. The record "J57_STRIPE_ACCOUNT missing" is stale, as the row says; no founder step is needed for this red.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJpcEUiuxRnAwRaKgwV
