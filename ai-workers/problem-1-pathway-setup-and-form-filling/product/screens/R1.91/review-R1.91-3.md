# R1.91-3 review, round 1: billing emails on every plan change and cancel (PF-16 part 2), PR #5041, commit ea5133afdc421913aeec62c82024df3cc80870b1

2 Important, 3 Nit, 0 Pre-existing

Scope: `git diff origin/main...ea5133afdc`. Paths are from `prototype/studio`. This is a **risky PR (money)**, so REVIEW.md §5 applies: each Important must be fixed, or resolved with a one-line reason, before Approve. The PR has no screen. This review covers the parts of the screen-review skill that apply: code, concurrency, walls (the server checks that keep each firm's data apart), recipients, words, and whether the tests prove the rules. The journey test, reviewer role, is in `journey-test-reviewer-2026-12-05.md` and scores **8/10**.

## What I ran (this session, no Stripe, live AI off, port 4400 not used)
* `tests/check_pf16_billing_emails.ts`: **31 passed, 0 failed**, plus 1 named SKIP (the live test-mode portal needs `PLATFORM_STRIPE_TEST_SECRET_KEY`).
* Mutation: I removed the re-check under the lock (`emails/billing-emails.ts:104`), which stops a second `email_sent` line. Result: still **31 passed**, so no test covers two runs at once (Nit 3). I restored the file and the tree is clean.
* `EXPLAIN` of the sweep's list query on the suite's scratch database, with `enable_seqscan=off`: it does a full scan of `audit_event_combination_id_at_idx` for `at >= …`, and a full `firm_id_at` index scan of every `email_sent` line ever written (Important 2).
* `graph.mjs`: the PR adds no route and no page. The billing G3 lines (routes the graph sees no test reach) are the graph's own pattern: it does not match calls made with the `/api/` prefix. They are not from this PR.

## What holds
* **No duplicate email when the after-change send and the sweep run at once.** Every recipient's send carries the key `billing-email:<line>:<staff|billing>`. `Messages.send` takes `pg_advisory_xact_lock(msg_outbox:<firm>:<key>)` and answers the first row on a repeat (`messages/send/messages.ts:114-116`). The `email_sent` line is written under its own lock and re-checked (`billing-emails.ts:102-104`).
* **A failed send never fails the plan change, and money is unchanged.** The change still commits in `commit()`, and `sendFor` runs only after that commit. `sendFor` catches each line's error, and the caller's `.catch` logs anything else (`plan-change/service.ts:138-140`). The change's transaction, Stripe calls, keys and amounts are untouched. The `stripe.ts:55` change (`cancel_at` counts as a cancel) matches what the plan-change adapter already does (`stripe-plan-change.ts:26`). Its only other readers are the read-only billing and banner views.
* **Recipients follow SA-4-53 / SA4-D33.** They are the active Owners and Admins with a live grant, then the billing email when it is none of theirs (compared without case). It is the same query as `exit-notices.ts`. Tests prove both the pass and the fail.
* **Walls hold.** `sendFor` runs `firmScope(firmId)` inside the caller's scope. The sweep crosses only through the declared use `job:platform.billing.emails`, and `touchEachFirm` writes one line per firm before each firm is sent in its own `withFirm`.
* **The webhook writes no cancel line twice.** The read of the last cancel line and the write both run inside `refresh`'s `plat_billing:<firm>` lock, after Stripe has been read. A repeated or late event adds nothing (tested). Nit 1 covers one narrow ordering case.
* **Dates are on the firm's own calendar.** `dateWords(d, zone)` uses the firm's `TIME_ZONE` setting. Amounts are `CAD 50.00`, in cents divided by 100, with the code shown. SA-4-49 holds: no refund is promised (tested).

## Findings

**Important 1: wrong money fact in the plan change email when the billing period changes.** Bug class: wrong fact in customer words.
* Where: `api/src/platform/billing/emails/words.ts:44`.
* Every charge is worded "… was charged now for the rest of the current billing period."
* A "now" change that also changes the period sets `anchorNow` (`plan-change/service.ts:117`). Stripe then starts a new period today and charges the new period, less credit for the unused time. That is not the rest of the current period.
* Example: monthly to yearly on the same plan sends "plan is now Team, billed yearly. CAD … was charged now for the rest of the current billing period". That sentence is false.
* The yearly test (`tests/check_pf16_billing_emails.ts`, "pass (yearly)") checks only `billed yearly`, so nothing catches it.
* Fix: when `period` is set (the period changed), word it as "CAD … was charged now for your new yearly (or monthly) billing period, less credit for the unused time". Add a test that checks those words on a period change that charges an amount, and that fails with the current wording.

**Important 2: the sweep's read path is not indexed, which breaks STANDARDS.md §35 [M] ("Read paths indexed").** Bug class: unindexed job query.
* Where: `api/src/platform/billing/emails/billing-emails.ts:167-169`.
* Every 5 minutes the query filters all of `audit_event` by `at >= since` and `action in (…)`. No index leads with `at` or `action`: the only indexes are `(workspace_id, at)`, `(combination_id, at)`, `(firm_id, at)` and `(chain_key, seq)`.
* Its `not exists` reads every `platform.billing.email_sent` line ever written, with no `at` bound.
* `audit_event` is append-only and kept forever (SA-11 BR-8), so this scan grows without limit and runs 288 times a day.
* `pending()` has the same unbounded `email_sent` lookup (`:81`).
* Fix, with no migration: list the firms from `platform_firm` (a small table), then run each firm's query on `firm_id = $1 and at >= since`, which uses `audit_event_firm_id_at_idx`. Also bound the `email_sent` lookups by `at >= since`; an `email_sent` line is always newer than its source line. A partial index is the other option, but it is a schema change.

**Nit 1: the webhook reads the "last cancel line" by `at`, which is the transaction's start time.** Bug class: ordering by start time.
* Where: `api/src/platform/billing/webhook.ts:165`.
* `audit_event.at` is `@default(now())`, which is when the transaction began, not when it committed. So a refresh that began first but got the lock second writes an older `at`.
* With cancel, then undo, then cancel in the portal inside that window, the newest-by-`at` line can say "undone" while Stripe says "cancelling". The next event then writes a second `cancel_set`, and that is a second cancellation email.
* This is narrow: two refreshes must interleave, and the state must flip between their two Stripe reads.
* Fix: read the last line by the chain `seq` (sealed at commit under the chain lock) with `$queryRaw`, or keep the flag on the subscription row.

**Nit 2: the cancellation date is the period end, not Stripe's `cancel_at`.** Bug class: wrong date source.
* Where: `webhook.ts:167`, together with `stripe.ts:55`.
* A cancel set by date now counts as a cancel, but the email's date is still `snap.periodEnd`. A `cancel_at` set from the dashboard on another date gets a wrong date in the email.
* The portal itself cancels only at the period's end, so the portal case is right.
* Fix: carry `cancelAt` (`s.cancel_at`, else the period end) in `BillingSubscription` and use it here.

**Nit 3: three tests prove less than their names say.** Bug class: test proves nothing.
* `tests/check_pf16_billing_emails.ts:165`: `declared = sql("select 1") === "1"` is always true. The "a look-alike is refused" half tests `asBypass` in general, not this use.
* `:158-159`: `a && … || c` passes on the right-hand side alone.
* No test runs `sendFor` and `sweep` at the same time. The mutation above stays green.
* Fix: assert the use against `BYPASS_USES`, add parentheses, and add one `Promise.all([sendFor, sweep])` case that checks exactly 3 emails and 1 `email_sent` line.

## Questions (work left out, for the tech lead's X-row or register row; REVIEW.md §1)
1. "The portal session is opened in test mode" is proved only on recorded test-mode answers. The live run is SKIPPED here, and the PR defers it to R1.91-4's keyed j_91 run. That needs a row.
2. The card-expiring notice (SA-4-55) is not built. The PR proposes a line on R1.91-later.
3. Not emailed, as the PR states: the renewal applying an already-booked move, a withdrawn booking, an undone cancel, and any line not sent within 7 days (for example a mail outage longer than a week). The Lead should confirm that B.3 needs none of these.
4. The after-change send runs in the request, after the commit. A slow mail provider delays the Owner's answer, although the change already stands. This is acceptable as built; a later row could queue it instead.

Reviewer: Changes ea5133afdc421913aeec62c82024df3cc80870b1
