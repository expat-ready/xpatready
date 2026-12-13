Title: runtime: QA-1066 — j_91 finds the cancel in Stripe's redesigned customer portal (the subscription's details page)

**What and why.** Bug QA-1066 (Bug · Major): the keyed Stripe walk j_91 has been red on main since 8 Dec. It stops at its cancel step, W12, after 19 PASS. This is the last missing step of GJ2 "Sell and bill a firm" besides SA4-TAXNUM (merged). Brief: `night/briefs/2026-12-12-qa1066-stripe.md` (Lead 6).

**Root cause (P-502): a Stripe change. Not our page, and not a wait that is too short.**
- Failing line on main (walks-stripe run [48663295832](https://github.com/expat-ready/xpatready/actions/runs/48663295832), job j_91, 10 Dec 22:3x UTC):
  `FAIL  R1.91: the walk ran to its end — {"error":"locator.waitFor: Timeout 45000ms exceeded.\nCall log:\n  - waiting for getByRole('link', { name: /^\\s*Cancel (plan|subscription|trial)\\s*$/i }).or(getByRole('button', { name: /^\\s*Cancel (plan|subscription|trial)\\s*$/i })).first() to be visible`
- Not our settings: the portal configuration is the same in the last green run ([47920480164](https://github.com/expat-ready/xpatready/actions/runs/47920480164), 7 Dec 21:13 UTC), the first red run ([47949823653](https://github.com/expat-ready/xpatready/actions/runs/47949823653), 8 Dec 00:01 UTC) and run 48663295832. All three print `portal configuration: bpc_1UimnAHcKzI5jQfNQjrPSVnc`, and the set-up script's own check (`portalProblems`) found no difference from PORTAL_FEATURES, so cancel at period end is still on.
- Not our code: no commit between the green and the first red touches j_91.ts, walk.mjs, walks-stripe.yml or the billing code (QA-1066's own check). W10, the step just before, still lands on `billing.stripe.com/p/session`.
- Stripe's side: Stripe now serves a *redesigned customer portal*. In it, a subscription's actions (cancel, update, reactivate) are on that subscription's **details page** (docs.stripe.com/customer-management, read 12 Dec 2026: "In the redesigned customer portal, customers can't cancel, update, or reactivate a past_due or unpaid subscription from its details page …"; pausing, added in API 2026-10-28, is "only in the redesigned customer portal"). The walk waited for Cancel on the portal's **first page**, which no longer shows it.
- Unconfirmed by sight: this cloud copy cannot download the run's screenshot artifact (its storage host is not on this session's network list). That is why the fix also makes a red run name what the page offered.

**As built** (`studio/tests/journeys/j_91.ts`, W12 only):
- The walk reads the subscription's Stripe product name from Stripe (`subscriptions.retrieve`, `expand: items.data.price.product`). It is the plan's name; stripe-setup.ts makes the product with it.
- One 45 s wait on the portal's first page for either a Cancel control (the earlier layout) or the subscription's entry: a link or button whose name holds that product name. If there is no Cancel control, it clicks the entry, then one 45 s wait on the details page for the Cancel control. The confirm step's wait is unchanged except for its message.
- No sleeps and no retries were added: the same two kinds of 45 s wait as before, one more only when the redesigned layout needs one more page.
- `waitNamed`: when one of these waits times out, the error names the page's links and buttons and the start of its text. A red run's log then says why, which a cloud copy can read (it cannot open the artifact).
- `qa/BUGS.md` QA-1066: "Fix in this PR" (qa closes it after the retest), with the likely root cause marked unconfirmed by sight, and the failing line. R1.91 stays held in `qa/REGRESSION-HELD.md` until qa sees a green run on main; this PR does not lift that hold.

**Done when** (brief): the walks-stripe workflow runs j_91 to its end with 0 FAIL, the root cause is named in this body with the failing line from main's run, and QA-1066 is marked fixed in qa/BUGS.md in this PR.
* Stop after 3 tries.
* **Deviation, stated, not silent:** walks-stripe cannot run on this branch. The job has `if: github.ref == 'refs/heads/main'`, and its environment `stripe-test` gives the test key to main only (the founder's setting, walks-stripe.yml header). A dispatch on the branch walks nothing. Changing that is a pipeline and policy change, which the founder merges, so it is not done here. The 0 FAIL proof is the walks-stripe run that the merge itself starts: j_91.ts is in its `paths`. See question 1.

Mutation: n/a: j_91 is a keyed walk on Stripe test mode. It runs only on main (environment stripe-test), so it cannot be mutated on a branch. The helpers' three cases were run in a scratch browser check, listed below.

**Checks and results** (this cloud copy, 12 Dec):
- `tsc --strict --noEmit` on j_91.ts: 0 errors (0 on main too).
- A scratch browser check, not committed, ran the two new helpers, with the wait shortened to 1.5 s, on three local pages:
  - the earlier layout (`Cancel trial` on the first page): found;
  - the redesigned layout (entry "Firm" → details page with `Cancel subscription`): found;
  - a page with neither: the error reads `… not shown in 45 s on blank; its controls: ["Update payment method"]; its text: Update payment method hello portal (locator.waitFor: Timeout …)`;
  - an empty product name matches nothing (count 0);
  - after review round 1: the earlier layout with the plan's name also on a link. Without `.first()` on the union, the error was `locator.waitFor: Error: strict mode violation`; with it, found `Cancel trial`.
- The keyed walk itself: not run here (key on main only). After merge, the walks-stripe push run on main is the proof.

Duplicate check: searched open PRs and `git log origin/main` for "QA-1066" and "j_91" (found only qa's records commits 3e2c8b97c3, 1ed9ab984e, and NIGHTLY-RED-1211 2e3db904d9, which list rows, no fix) and qa/BUGS.md; none.
Docs read: Stripe customer portal docs (https://docs.stripe.com/customer-management, https://docs.stripe.com/customer-management/portal-deep-links, https://docs.stripe.com/changelog/endive/2026-10-28/customer-portal-subscription-pausing, read 12 Dec). playwright Locator.or/getByRole/evaluateAll are already used in this repo's walks. stripe `subscriptions.retrieve` with `expand` is an existing SDK call (stripe as pinned in package.json).
Card unchanged: a walk file only, no entry point, table or test line.

Cost: US$0 (Stripe test mode only, after merge; live AI off).

**Review rounds**
- Round 1, fresh reviewer on f81254037799: Changes, with 2 Important and 1 Nit, all fixed in the next commit:
  - I1: the BUGS.md row's quoted regex had `|` in it, which made 11 table cells; it is reworded, and the row has 9 again (`awk -F'|'`).
  - I2: the first-page wait's `.or()` had no `.first()`, which is a strict-mode failure when both controls show; reproduced and fixed, as above.
  - Nit: the BUGS.md row now says the cause is unconfirmed by sight, and "Fix in this PR".

**Questions for the tech lead**
1. **The Done-when run can only happen on main.** Recommendation: accept the merge-started walks-stripe run on main as this PR's proof. If it is still red, its log now names the portal's controls, and the next try reads them from there (try 2 of 3). The other route is a founder change to the stripe-test environment's branch rule; I don't recommend it, because the key would reach branches.
