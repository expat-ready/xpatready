Title: tests: NIGHTLY-RED-1218 (R1.90) — j_90 W3 and W5 follow the card-payments-off page on a copy, as j_21 does

Fixes reds 5 and 8 of nightly run https://github.com/expat-ready/xpatready/actions/runs/50185395768 (main 284bf414e). Test only: `tests/journeys/j_90.ts`. US$0, live AI off. No product change.

## Explainer
What failed:
* Red 5, walk j_21 (batch 1): crashed after 2 PASS, at W2 `[data-stripe='card']`. This is already fixed on main by #7617 (3de84e28cf, merged 18 Dec 01:36 UTC, after the nightly). On main 627327e553: `walk.mjs j_21` **18 PASS, 0 FAIL, exit 0**. Nothing to change here.
* Red 8 (not in the brief's list; same cause, same batch): walk j_90 W3 "offers adding a card as a choice" and W5 "Manage plan and billing". It is still red on main: **32 PASS, 2 FAIL, exit 1**.

Root cause: #7530 BILLING-NO-CUSTOMER (e67287d3e6, merged 17 Dec 08:27 UTC). Where card payments are not set up (a copy's fake BillingPort, a plan with no Stripe price), Plan and billing now offers no Add a card and no Stripe button. Instead it says "Card payments are not set up for this firm yet." (`api/src/platform/billing/account.ts:50`, `cardPayments`; `check_billing_no_customer` rule 2 asserts it). The walks still pressed the Stripe buttons.

The fix: exactly #7617's branch for j_21. W3 and W5 read the page's own `[data-card-payments-off]` note.
* When it shows, they assert that there is no Stripe button and that the note's words are shown.
* When card payments are set up, the old assertions run unchanged.

For the tech lead: R1.21 (P-796) and R1.90 were proved on the stand-in by pressing the Stripe buttons. Since #7530, that card-on path is no longer walked on a copy, by j_21 (already, #7617) or by j_90 (this PR). Whether a copy should count as card payments set up is a product decision for the Lead; this PR follows the merged #7617 rather than settle it.

## Plan
1. Duplicate check. 2. Run j_21 and j_90 on main. 3. Branch j_90 as j_21 does. 4. Two runs. 5. Review.

## Done when; stop after 3 tries
`walk.mjs j_90` 34/34 twice, where main fails W3 and W5. After 3 failed tries: stop and post "Question for the tech lead".

## Checks and results
* Main 627327e553: j_21 **18/18, exit 0**; j_90 **32 PASS, 2 FAIL (W3, W5), exit 1**.
* This PR, run 1: j_90 **34 PASS, 0 FAIL, exit 0**.
* This PR, run 2: j_90 **34 PASS, 0 FAIL, exit 0**.
* eslint `tests/journeys/j_90.ts`: 0 problems.

Mutation: main's j_90 (Stripe-button assertions only) on main → W3 and W5 FAIL, exit 1; this PR's branch → 34/34 exit 0
Duplicate check: searched open PRs, BACKLOG.md and qa/BUGS.md for j_90, R1.90 W3/W5 and card-payments-off; #7617 fixed j_21 only; none for j_90
Docs read: none (no new library API)

On the demo: nothing changes.
Cost: US$0.

## Review
Not yet.

## Questions
None for this PR (the card-on coverage note above is for the Lead).

## Hand-over
Hand-over: fix and checks done on this branch; next step is the review, then the label.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJrAy1LJseuJRq7cYHW
