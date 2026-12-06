# Review: R1.91-5, j_91 W9 (no billing email_sent line) and W10 (portal landing path) on main

Branch `claude/clever-faraday-y6pujf`. Commit `c2d7795f12c13f3b0b759baffe7fcdbffe7b8637` (base `origin/main` `ce37915baf`). This is round 1: a full review of `git diff origin/main..c2d7795f` (3 files) under the root `REVIEW.md`.
Studio = `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio`.

**0 Important, 1 Nit, 0 Pre-existing**

## What I checked
* **W9 root cause (fix PR: fixes the root cause).** `studio/api/src/platform/audit/audit-event.ts:63` refuses, in a signed-in request, any line whose actor is not `ctx.actor`. `PlanChanges.change` (`studio/api/src/platform/billing/plan-change/service.ts:142`) calls `emails.sendFor` inside the Owner's request, after the commit. On main, `sendLine` sent the mail and then wrote `email_sent` as `system:platform.billing.emails`. That write was refused (`AuditRefused`). `sendFor` caught it (`waiting++`, `billing_email_failed`), and `writeAuditWithAlarm` also raised an alert. The line then came only from the 5-minute sweep (`BILLING_EMAILS_CRON = "*/5 * * * *"`, `billing-emails.ts:33`). W9 polls for 15 s (`j_91.ts:307-310`), so main gave `"0,0"`. The cause matches the evidence. Mail was not sent twice, because the sweep's resend reuses the same `idempotencyKey`.
* **Is naming the request's actor right?** Yes. It is the rule the audit port enforces (AUD-1b, "in a signed-in request the line's actor is the request's own, exactly", `audit-event.ts:57-63`). Sending from outside the request would lose the correlation id and the support-session facts, which the rule is there to keep. I checked each case:
  * **Firm-staff request:** `staff:<id>`, FIRM_STAFF. The firm's activity log shows the Owner as "Who" (`audit/firm-read/render.ts:39-46`), next to the Owner's own `plan.change.applied`.
  * **Firm staff under a support session:** `hook.ts:55` keeps `staff:<id>` and adds `supportSessionId`, so the email line carries it too ("ExpatReady support" in the log).
  * **OUR_STAFF request:** `ctx.actor` is `ourstaff:<id>`, so the OUR_STAFF pairing at `:60` still holds. In practice it is unreachable, because the source line `staff:<id>` written by `commit` would already be refused there.
  * **Job, with or without a request it came from:** `observeJob` (`observability/jobs.ts:20`) sets no `audit`, so `ctx.actor` is undefined and the line keeps the system word. Proven by "R1.91-5 pass (the sweep's word)".
  * **Public door (no `audit`):** the system word, as before.
* **Other callers inside a request.** `sendFor` has one caller (`plan-change/service.ts:142`). `close()` and `sendLine` are private and reached only through `sendFor`. The cancel source line (`CANCEL_SET_ACTION`) is written by the webhook (`webhook.ts:170`, a public door), and booked or period lines are written in the same `commit`. So no other request path hits the refusal. Several `Complaints`, `case-close` and `sales` routes also have a `close`, but they are unrelated.
* **Does the check exercise production's path?** Yes. The new block (`studio/tests/check_pf16_billing_emails.ts:218-243`) wraps the call in `requestScope.run({ correlationId, firmId, audit: () => ({ actor, actorType }) })`, the same shape `hook.ts:67` / `auditOf` (`:44-56`) sets. It then runs the real `PlanChanges.change` with emails wired, through `AuditEventAdapter`.
* **My runs.** `check_pf16_billing_emails.ts` on the commit: **46 passed, 0 failed**. With `actorNow` changed to always return the system word (restored afterwards; the tree is clean): **45 passed, 1 failed**. The failing check is "R1.91-5 pass (j_91 W9)" with `lines:0`, `line:"system:platform.billing.emails|plan.change.applied"`, the same as main's W9. So the pass discriminates. "fail (once)" passes either way: it guards against a second line, and the fix is not what makes it pass.
* **W10 root cause (fix PR: fixes the root cause).** The main run reported `path: "/p/session"` from `pathname.slice(0, 12)`. That string is 10 characters, so the whole pathname was `/p/session`, and the old `/^\/p\/session\//` (trailing slash required) refused it. Host and away were already right.
* **W10 rule: neither too loose nor too tight.** `portalLanding` (`studio/tests/journeys/j_91.ts:90-92`) requires:
  * host `=== "billing.stripe.com"`;
  * every navigated main-frame host `=== "billing.stripe.com"` (an exact match, so `billing.stripe.com.evil.example` and `checkout.stripe.com` fail);
  * path `/p/session` or under it (`/p/sessions` and `/p/login` fail).

  The only thing it loosens is the bare `/p/session`, which is what main saw. Everything else is as strict as before. The keyed line (`:323`) uses the same function, so the recorded cases test the rule the keyed walk applies. `away` is passed with duplicates, which is fine for `every`.
* **Pass and fail for W10.** `portalRuleCases` (`:94-101`) runs 3 pass cases and 8 fail cases, unkeyed only, so the keyed count stays 22. With the old regex, the `seen` case would land in `wrong` and the line would FAIL. So it discriminates.
* **My j_91 run, unkeyed.** Isolated copy `rv91` on :4792 (`PLATFORM_IDENTITY=local`): **3/3 passed**: the W10 rule line, W11 pass and W11 fail, with W1–W10 HELD. Copy stopped (database and files removed). The keyed W1–W10 cannot run here (no Stripe key). The fixed W9 and W10 are proven by the check and the recorded cases, not by a live keyed walk. That proof comes from the next walks-stripe run on main.
* **Risk (§5).** It touches the billing area but moves no money, and changes no permissions, schema, migration or CI. Only the actor word of an audit line changes, inside the existing refusal rule. The §9 rules touched (92, root cause with evidence) are met.

## Findings

1. **Nit (actor attribution of a batched send).** At `studio/api/src/platform/billing/emails/billing-emails.ts:45`, `sendFor` in a request sends every pending line of the firm, not only this change's (`pending`, `:89-98`). So a line still waiting for the sweep gets an `email_sent` line naming the Owner, even though the Owner did not make that source change. Examples are a webhook's `platform.plan.changed` or `CANCEL_SET_ACTION` from a portal action less than 5 minutes earlier. The rule allows this, and it is true that the Owner's request sent it: `detail.source` names the source, and before this change the line was refused outright. Fix (optional): add one comment line saying a request's send may close other pending lines under the request's actor. Or, in the request, send only lines whose `actor === auditContext()?.actor` and leave the rest to the sweep.

## Questions (left-out work, P-582)
* None that need a row. The cancel-confirmed email still waits up to 5 minutes for the sweep, because its source is the webhook (a public door, not a request). That is unchanged and outside this brief.

## Journey test
Not applicable, so no score. The diff changes no screen: an audit line's actor, one check block and one walk's assertion. The person-facing billing journey is j_91. Its unkeyed part ran 3/3 above, and its keyed part (W7–W10) needs the Stripe test key on main.

**Verdict: Approve**

Reviewer: Approve c2d7795f12c13f3b0b759baffe7fcdbffe7b8637

## Round 2 (diff only, P-277): `git diff c2d7795f..48cbf172615ac09561411cb46004b19c62aef941`

**0 Important, 0 Nit, 0 Pre-existing.** Round 1 had no Important. This round answers round 1's Nit 1 and the breaker's m1 (the same cause), and the breaker's m2. In code, the diff touches only `billing-emails.ts` (+4/−2) and `check_pf16_billing_emails.ts` (+15). The rest is records (PR body, break report, a copy of the round-1 review).

* **Nit 1 / break m1: fixed, at the root cause.** At `billing-emails.ts:81-82`, `sendFor` in a request now keeps only pending source lines with `l.actor === auditContext()?.actor`. Outside a request (`who` undefined) it keeps all of them, as before. `close()` (the stale "not sent" line) is reached only through those filtered lines, so the breaker's B2 case (a webhook cancel later undone, closed under the Owner's name) also waits for the sweep now. The sweep has no request actor, so it still handles every line in the system's word.
* **Keyed j_91 W9 is still at once.** W7's `plan.change.applied` is written by `bookings.book(..., actor)` (`plan-booking.ts:86`, `actor: by`), and W8's `platform.plan.changed` by `plan-change/service.ts:198`. Both use `actor = \`staff:${s.staffId}\`` (`:149`), where `s = staffOf(r)` comes from `req.platform.staffId`. That is the same id `hook.ts:56` turns into `staff:<id>` for the request's actor, so both lines match the filter and are handled in the Owner's own request. The check's "R1.91-5 pass (j_91 W9)" still passes.
* **Break m2 (our staff): closed.** In an OUR_STAFF request, `who` is `ourstaff:<id>`. No source line carries such a word: they are written as `staff:` or `system:` (`plan-change/service.ts:149`, `webhook.ts:170`). So such a request now sends and closes nothing, and no `ourstaff:` line can reach the firm's trail through this path.
* **The new test discriminates.** "R1.91-5 fail (another person's line)" (`check_pf16_billing_emails.ts:236-250`):
  * The setup change is made by another staff member (`ADMIN_ID`) through a `PlanChanges` with no emails wired, so nothing is sent at that point.
  * The test then asserts that the Owner's request leaves that line (`afterOwner === "0"`), and that the sweep sends 3 emails and names the system.
  * If the setup change failed, `src` would be empty and the test would fail, so it cannot pass vacuously.
* **My runs, in a detached worktree of 48cbf172 (removed afterwards):**
  * As shipped: **47 passed, 0 failed**.
  * With the filter removed: **46 passed, 1 failed**. The failing check is exactly the new one, with `{"afterOwner":"1","afterSweep":"staff:2fbcde38-…"}`.
  * This matches the builder's claim.
* Nothing in the diff calls for a new finding.

**Verdict: Approve**

Reviewer: Approve 48cbf172615ac09561411cb46004b19c62aef941
