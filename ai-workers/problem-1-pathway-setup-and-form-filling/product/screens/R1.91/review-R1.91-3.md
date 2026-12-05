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

## Round 2: diff only, `git diff ea5133afdc..bfb56c834d` (commits 82954ac76f, d42b98476a, bfb56c834d)

0 Important, 1 Nit, 0 Pre-existing

Scope: only what changed since round 1 (REVIEW.md §6.2). That is `billing-emails.ts`, `words.ts`, `plan-change/service.ts`, `webhook.ts`, the check, and the round-1 records. This PR is still risky (money), so §5 applies. The PR adds no screen and no route. The journey score stays the round-1 score, **8/10** (`journey-test-reviewer-2026-12-05.md`), because nothing a person sees changed apart from the email words, which are checked below.

### What I ran (this session, Postgres 127.0.0.1:54329, no Stripe, port 4400 not used)
* `tests/check_pf16_billing_emails.ts` at bfb56c834d: **39 passed, 0 failed**. 1 line is skipped by name: the live test-mode portal needs `PLATFORM_STRIPE_TEST_SECRET_KEY`.
* Mutation tests. I made each change below, ran the check, then restored the file. The tree is clean afterwards.
  * I turned off the stale-line close (`if (false && read.stale)`). Result: **35 passed, 4 failed**. The failing lines are break M1, m1, m2 and "closed once".
  * I put back the old charge wording for a period change. Result: **38 passed, 1 failed**, on "yearly, money words". The text it caught was "CAD 950.00 was charged now for the rest of the current billing period".
  * I set `atRenewal` back to `if (!b)`. Result: **36 passed, 3 failed**, on break M2, m2 and "closed once". The only emails sent were the 3 `lower_plan_booked` ones.
* `EXPLAIN ANALYZE` on the suite's kept database (`KEEP_DB=1`), using a copy of `audit_event` with its indexes and 8,000 lines spread over 2 years:
  * The new sweep query reads only the 7-day window through an index, on both its source side and its `email_sent`/`email_not_sent` side: about 80 lines, 172 buffers.
  * The round-1 query read every `email_sent` line ever written (a sequential scan of all 1,513 here).
  * I dropped that database afterwards.
* m7 (break report, minor 7): no `xr_studio_pf16e_*` database was left after the three runs that did not set `KEEP_DB`.

### Round-1 Important findings
* **Important 1 (charge words on a period change): fixed, root cause.**
  * `words.ts:44` now words a change that sets a period as "A new yearly billing period starts today: CAD … was charged now, after a credit for the unused time of your previous billing period". A change within the same period keeps "for the rest of the current billing period".
  * `facts()` sets `period` only when `period_after` is present, that is only when the period changed.
  * Proof: the check "pass/fail (yearly, money words)", which fails with the old wording (mutation above).
* **Important 2 (unindexed sweep, STANDARDS §35 "read paths indexed"): fixed, root cause.**
  * `billing-emails.ts:203-205` lists firms from `platform_firm`. Each firm's source lines and closing lines are bounded by `firm_id` and `at >= since`.
  * `pending()` (`:86`) bounds the `email_sent` lookup by the window as well.
  * Bounding by the window is safe, because a closing line is always written after its source line.
  * Proof: the `EXPLAIN` above.
* Earlier Nits:
  * Nit 1 (ordering by start time) is fixed. `webhook.ts:167` reads by `seq desc nulls first`. The chain is sealed at commit by a deferred trigger (`20261202103000_audit__aud1c_hash_chain` lines 121-135), and the chain is per firm, so `seq` orders a firm's lines correctly. A null `seq` is only the reader's own uncommitted line.
  * Nit 3 (tests prove less than their names) is fixed: exact parentheses, a declared-use test with a look-alike, and the 2 × `sendFor` + 2 × `sweep` race.
  * Nit 2 (wrong date source) is not fixed. I accept the builder's reason: `BillingPort` has no `cancel_at`, and the portal cancels only at the period's end. It stays a Nit and is logged under Questions.

### Breaker Majors and minors (break-report-R1.91-3.md)
* **M1 (a cancel undone before the sweep still emailed): fixed, root cause.**
  * `stale()` (`billing-emails.ts:122-125`) closes a `cancel_set` line that is no longer the newest cancel line by `seq`. It writes `platform.billing.email_not_sent` under the firm's email lock and sends nothing.
  * `CLOSED` keeps that line from being tried again.
  * Proof: the checks "break M1" and "closed once" (mutation above).
* **M2 (yearly to monthly on another plan, no SA-4-91 notice): fixed, root cause.**
  * `plan-change/service.ts:222` also writes `platform.plan.period_booked` for yearly to monthly when a booking exists, with `bookingId` and `toPlan`.
  * The notice says "from then it is Lite (Sample), billed monthly".
  * Proof: the check "break M2", which fails with `if (!b)` restored (mutation above).
* **m1** (two emails for set, undo, set) is fixed by the same newest-line rule. Proof: the "break m1" check.
* **m2** (a withdrawn booking still emailed) is fixed: a withdrawn booking closes both lines. Proof: the "break m2" check, with `closed === 2`.
* **m3** (ordering by start time) is Nit 1 above.
* **m4** (cancel date) is Nit 2 above: accepted, not fixed.
* **m5** (words for Admins) is fixed: the emails now say "Your firm's Owner can …".
* **m6** (silent loss after 7 days) is fixed in code: a `job_stuck` alert is raised on failures. See Nit 1 below.
* **m7** (leftover databases) is fixed: `dropdb --force`.

### New finding (in the diff)
**Nit 1: the m6 alert has no test, and it fires on any retry.** Bug class: untested alert.
* Where: `billing-emails.ts:216`.
* `failed` counts any firm still waiting on a retry, so one transient mail error raises `job_stuck`. The 5-minute repeat hold in the alert port limits the noise.
* No check asserts that the alert is raised, or that it is not raised on a clean sweep.
* Fix: in the "a send fails" block, give the check a recording `AlertPort` and assert one `job_stuck` with rule `R1.91-3.billing-emails`. Also assert none on a clean sweep.

### What holds (new code)
* `close()` re-checks under the same `billing-email:<firm>` lock as the sent path. So a sent line and a not-sent line can never both be written, and the race check still writes 1 `email_sent` line.
* The stale check is read before the sends, not at the moment of each send. An undo that commits in the milliseconds between them can still send one email. That gap is unavoidable once mail has gone out, and it is far smaller than the 5-minute window M1 showed.
* Money and Stripe calls are unchanged in this diff. The only change in `service.ts` is one extra audit line inside the existing renewal transaction.

### Questions (left out, for the tech lead)
1. Round-1 Questions 1 to 4 still stand.
2. Nit 2 / m4: carry `cancel_at` in `BillingSubscription` when a dashboard or API cancel by date has to be supported. This needs a row.

Reviewer: Approve bfb56c834d891607850316b7b820c2276f59fa9e

## Round 3 (Copilot follow-up, 0bbb15f36)
Scope: only `git diff 8b291d5eb7e9fc196ae2725206fe047119245e9d..0bbb15f36af1d99d1eb71caab4588be8d65f18fb`. That is two files: `api/src/platform/billing/emails/billing-emails.ts` and `tests/check_pf16_billing_emails.ts`. Nothing outside this diff is raised.

**0 Important, 2 Nit, 0 Pre-existing.**

Process note (REVIEW.md §6): this is a push after a round-2 Approve, so it counts as round 3. I found no `Lead allows round 3:` line in `screens/R1.91/`, and I could not read the PR comments from here. This verdict counts only once the tech lead has written that line on the PR. Otherwise a fresh reviewer gives the verdict instead.

### Proof run (scratch Postgres 127.0.0.1:54329, live AI off, no Stripe live calls)
* New code: `check_pf16_billing_emails.ts` passes **42 passed, 0 failed** (1 SKIP, the keyed Stripe test-mode portal).
* Old `billing-emails.ts` (from 8b291d5eb) with the new check file: **39 passed, 3 failed**. Exactly the three new checks fail, each for the right reason:
  * The cancel after the end says "subscription to your plan is cancelled" three times.
  * The held line is empty, because the old line has no `held` key.
  * The sweep crosses into the solo firm twice (`{"crossings":2}`).
* I restored the file afterwards. The working tree is unchanged.

### The three changes
1. **Held by the daily limit (PF-19r): correct.**
   * Where: `billing-emails.ts:106,116,118`.
   * `heldOf(answer)` is the same helper `mailIn` uses (`messages/send/mail.ts:111`). `MessagesMail.send` sets `held` only when the row is QUEUED and `capHolds` says the cap will hold it (`mail.ts:93`).
   * A held recipient is subtracted from `sent`. It is counted in `detail.held` and `after.held`, and the summary says "N held by the firm's daily email limit, queued for the next day". So a held email is never called "sent", as PF-19r requires.
   * Not retrying is right. The outbox already holds the row under the same idempotency key, and the worker sends it the next day. A retry would only find that row. Treating held as a retry would also keep the sweep crossing into the firm until the window ends.
   * The `email_sent` line still closes the source line. That is the right closing marker, because the email is written and will go.
2. **A cancel names its own subscription: correct, and the firm wall holds.**
   * Where: `billing-emails.ts:166`.
   * The new read is `platformSubscription.findFirst({ where: firmScope(firmId, { id: l.entityKey }) })`, so it is firm-scoped.
   * It runs inside the same `facts` transaction, under the caller's `withFirm`.
   * `entityKey` is `row.id` (`webhook.ts:170`), a `@db.Uuid` id. `webhook.ts` is the only writer of `cancel_set`, so a non-UUID key cannot reach the query.
   * Falling back to the newest live subscription, then to "your plan", is unchanged for the other actions.
3. **The sweep skips the renewal's own apply: correct.**
   * Where: `billing-emails.ts:217`.
   * `a.action <> 'plan.change.applied' or a.actor like 'staff:%'` matches `emailOf` (`:53`, `startsWith("staff:")`); `like` has no `_` here, so the two agree.
   * `sendFor` still filters with `emailOf`, so nothing that should be sent is lost. A staff trial switch still picks the firm.
   * The new sweep check counts `platform.bypass` lines with use `job:platform.billing.emails` for the solo firm over two sweeps and asserts none.

### The 4th Copilot point (`featuresLost` computed at send time): the reasoning holds, not a finding
* `lower(tx, from, to)` (`:177`) compares the two plans' limits in the catalogue. The from and to codes come from the booking line, so only a catalogue edit can change the answer.
* That needs three things together: the first send after the commit fails, a staff member edits that plan's limits, and the next sweep runs within 5 minutes or a few retries.
* Snapshotting would change the booking transaction in `entitlements/plan-booking.ts`, which is a money path, to fix a wording risk. Leaving it is the right trade.
* If a catalogue editor ships later, revisit it there (a snapshot in the booking line's detail).

### Nits
**Nit 1: the sweep's SQL repeats `emailOf`'s rule as literals.** Bug class: duplicated rule (drift).
* Where: `billing-emails.ts:217`.
* `'plan.change.applied'` and `'staff:%'` are written out, while the line above uses `${SOURCE_ACTIONS[n]}`.
* The risk: if `emailOf` starts emailing another actor, the sweep would silently stop retrying those lines. The post-commit `sendFor` would still send them once.
* Fix: bind `${SOURCE_ACTIONS[1]}` and a shared `STAFF_ACTOR_PREFIX` constant (used by `emailOf` too) in the query.

**Nit 2: when every recipient is held, the summary still starts "was sent to 0 recipient(s)".** Bug class: wording (REVIEW.md §9 rule 99/105b, never blocking).
* Where: `billing-emails.ts:118`.
* It is true, but it reads oddly on the firm's trail.
* Fix: when `sent === 0 && held`, start with "was held by the firm's daily email limit for N recipient(s), queued for the next day".

### Extra commit 6002be36d (CI fix), same round
Scope: `git diff 0bbb15f36..6002be36d`, so the whole round is `8b291d5eb..6002be36d`. That is two more lines in two files.
* **`billing-emails.ts:151-152`:** the `email_not_sent` line now passes `before: null, after: { email, sent: 0 }`, as QA-594 (a write records its values) requires.
  * The port puts these into detail as `email_after` and `sent_after`. They do not collide with `email`, `source` or `reason`.
  * The not-sent line is now shaped like the `email_sent` line. Root cause, not symptom.
* **`tests/check_pf19r_every_sender.ts:55`:** the one `mail.send` in `billing-emails.ts` is classified as MESSAGES_MAIL. That is true: `features/platform-billing-emails.ts:11,15` injects `MESSAGES_MAIL` into `BillingEmails`.
* **Run at 6002be36d:**
  * `check_aud_values` 14 passed, 0 failed.
  * `check_pf19r_every_sender` 21 passed, 0 failed.
  * `check_pf16_billing_emails` 42 passed, 0 failed.
* No new finding. Line numbers above that are after `:151` move down by one at this head (the sweep filter Nit 1 is now `:218`).

Reviewer: Approve 6002be36db8ccb5c8bfef7666b63c04e5d1aa75c
