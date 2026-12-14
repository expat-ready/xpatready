# PR comments: STRIPE-TEST-CLOCK (branch claude/evidence-stripe-test-clock)

Reviewer: Changes 49ededf3b32ca322f66fb7eb5398c54718678200 (round 1, Opus; stripe-test-clock-review-r1.md)
Reviewer: Approve 8f4fff3cdefecac4a160be5f775bbe912d6af89a (round 2, Opus; stripe-test-clock-review-r2.md)
Fresh reviewer: Changes 4000eb17450a24bd9e4bf008af57671de0ba0fec (whole head, REVIEW.md §6; stripe-test-clock-review-fresh.md)
Fresh reviewer: Approve ead00a5b10ce810e3e2e601ddc51bd21ec5755e2 (round 2, diff since 4000eb1745; full review below)

Builder checks on ead00a5b10: j_91 with no key on an isolated copy 4/4, exit 0 (W13 rule: 4 good runs pass, 12 broken fail, each for its own reason; W13, W1–W10, W12 HELD by name); eslint j_91.ts exit 0; typecheck.mjs PASS (no new errors); graph.mjs --check exit 0; count-any 413 (the base); pr-body-check PASS. The keyed W13 runs on main after the merge (walks-stripe.yml); its EVIDENCE lines' event ids go into product/evidence/stripe-test-clock-2026-12-14.md by a follow-up records change.

---

# Fresh reviewer round 2 (diff only): STRIPE-TEST-CLOCK (j_91 W13), head ead00a5b10ce810e3e2e601ddc51bd21ec5755e2

0 Important, 0 Nit, 0 Pre-existing

This is a diff-only review under REVIEW.md §6, of `git diff 4000eb1745..ead00a5b10`. That diff touches five files: j_91.ts, the evidence file, the module-card row, the PR body and the committed fresh round-1 review. I raise nothing outside it. This is not a risky PR (§5). There is no screen, so there is no journey score.

## What I ran
* **The no-key path at ead00a5b10.** I ran it from a scratch worktree against an isolated copy (rv_f2, port 4695, never :4400). The diff changes no app code. Result: **4/4 passed, exit 0**. The STRIPE-TEST-CLOCK W13 rule line reads "a recorded dunning run and 3 like it pass; 12 broken ones … each fail for its own reason — []". W13, W1–W10 and W12 were held, by name. I stopped the copy and removed the worktree. I made no Stripe call.
* **Mutation 1, in the scratch worktree.** I removed the new branch that accepts Stripe active when the invoice is uncollectible (`if (false)`). The W13 rule went red: 3/4, exit 1. The new pass case catches its removal.
* **Mutation 2, in the scratch worktree.** I dropped the "ours must be ACTIVE" problem inside that branch. The W13 rule went red: 3/4, exit 1. The new fail case "active with the invoice uncollectible but ours OVERDUE" catches its removal. I restored the file each time.

## Fresh round-1 findings
1. **Important 1 (the stale "(a direct update)" line in the PR body): fixed, root cause.** The Deviations line at PR body line 43 now says the clock is attached to the sign-up's own customer (`TestClockCreateParams.customer`) and that no row is changed. This agrees with line 35 and with `j_91.ts:301`. The open-Checkout-Session question is stated as something the first run answers.
2. **Nit 1 (Stripe active with an uncollectible invoice failed falsely): fixed.**
   * `dunningProblems` (`j_91.ts:158-162`) accepts `active` only when the last invoice's status is `uncollectible`, and then requires ours to be ACTIVE. Plain `active` with an open invoice still fails with "not an end state", which the existing fail case checks.
   * `final.invoiceStatus` is `lastInvoice?.status ?? ""` (`:367`), read from the same last invoice whose `next_payment_attempt` is checked.
   * The end `settle` now waits for ACTIVE when Stripe's status is not in the map (`:365`). It runs before the invoice is read, which is harmless: the rule fails any other combination anyway.
   * webhook.ts maps OVERDUE → ACTIVE, an allowed move, and the firm stays ACTIVE, so the expected value matches the app.
   * Evidence §3 and the module-card row now say the same thing (4 good, 12 broken).
3. **Nit 2 (invoice.upcoming looked for only after day 4): fixed.** `upcoming ??= await first("invoice.upcoming")` after the day-8 advance (`:344`) picks up an event that fires between day 4 + 1 h and day 8. Where the 7-day setting holds, nothing changes. Where it does not, the cost is one extra 120 s wait, which is inside the 15-minute limit.

## New in this diff
Nothing to raise. The types line up: `Stripe.Invoice.status` can be null, and `?? ""` covers that, so `invoiceStatus` is always a string. The builder reports that typecheck and eslint are clean, and the PR body's new review-answers line matches the code.

Fresh reviewer: Approve ead00a5b10ce810e3e2e601ddc51bd21ec5755e2
