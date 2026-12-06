Title: evidence: R1.91-5 — j_91 W9 and W10 root causes: the at-once billing email's line in the Owner's request, the portal's /p/session landing

## Explainer
What changed: two parts of the keyed walk j_91 failed on main (20/22, walks-stripe run [47614267808](https://github.com/expat-ready/xpatready/actions/runs/47614267808), job 145970704244). Each had one cause, found from evidence, and each is fixed with a pass and a fail.
* **W9 was an app bug.** After an Owner changes the plan, the billing email goes out at once, but the audit line that records it (`platform.billing.email_sent`) was refused. The send runs inside the Owner's own signed-in request, and the audit adapter accepts a line in a request only when it names that request's person. The line named the system (`system:platform.billing.emails`). So the emails were sent but nothing recorded them, and the 5-minute sweep wrote the line later. The walk looks for it for 15 s. Each refusal also raised an `audit_write_failed` alert. Now, inside a request, the line names that request's person. The send there handles only the lines that person wrote. Anything else (a webhook's cancel, another person's change) waits for the sweep, which still writes the system's word.
* **W10 was the walk.** Stripe's portal tab settled on `billing.stripe.com/p/session`, with nothing after `session`. The walk wanted `/p/session/` with a trailing slash. The host rule was not the cause: `away=["billing.stripe.com"]` passed `away.every(h => h === "billing.stripe.com")`. The path printed as `/p/session`, which is under the 12 characters the walk prints, so the page was on exactly that path. The rule is now `portalLanding`: exactly `billing.stripe.com`, at `/p/session` or under it, and every outside host on the way exactly `billing.stripe.com`. Any other host still fails.
Why: R1.91 (plans, plan change, cancel, invoices, card update, yearly plans, billing emails) cannot be called Works while the keyed walk is 20/22.
What could break: the firm's activity log now shows the Owner (not "system") as the actor of the email_sent line written right after their own change. Nothing reads that line's actor: lines are matched by `entity_key = billing-email:<source line id>`. A support session's change (OUR_STAFF) names our staff, as the audit rule requires.

## What and why
Row R1.91-5 (new, Lead 37, 6 Dec 11:39 IST): the keyed j_91 walk on main is 20/22; the two FAILs block R1.91 Works.

**W9 evidence (P-502):**
1. Log of job 145970704244: W7 and W8 pass (the trial switch and monthly → yearly both applied, Stripe read back). W9 finds 2 source lines with 0 email lines each (`"0,0"`) after polling 15 s.
2. The real app wiring sends and records the email: on an unkeyed isolated copy (ev91, :4791) a staff `plan.change.applied` line put on the sample firm's trail was emailed by the sweep within 50 s, with one `platform.billing.email_sent` line ("sent to 1 recipient(s)"). So mail is wired (MESSAGES_MAIL), and the email template and recipients work.
3. The send right after a change runs in the Owner's request (`plan-change/service.ts:142`, `change()` → `BillingEmails.sendFor`). `audit/audit-event.ts:63` refuses there: "the line names system:platform.billing.emails, but this request is staff:<id>'s". `sendFor` catches the error and logs `billing_email_failed`. The emails were already sent (`sendLine` sends before it records), so the sweep's later run finds them by idempotency key and only writes the line.
4. Why no suite caught it: `check_pf16_billing_emails.ts` drives the routes in a test app without hook.ts's request-scope middleware, so the request rule never applied there.

**App file changed (named before editing, as the brief asks):** `prototype/studio/api/src/platform/billing/emails/billing-emails.ts`. The email_sent and email_not_sent lines take `auditContext()?.actor ?? "system:platform.billing.emails"`. In a request, `sendFor` keeps only the pending lines whose source actor is that request's (round 1's review Nit 1 and break m1). I also considered handing the send to a job after the commit. I chose this because it is one line, inside the audit rule as written, and the email still goes out "at once" as R1.91-3 says.
**Its check:** `prototype/studio/tests/check_pf16_billing_emails.ts`, new block R1.91-5, run on the request scope hook.ts sets (`requestScope.run`, actor `staff:<Owner>`, FIRM_STAFF).
**Walk:** `prototype/studio/tests/journeys/j_91.ts`: `portalLanding` (W10's rule, used by keyed W10) and `portalRuleCases()` (its pass and fail cases on recorded landings, no Stripe call, unkeyed branch only, so the keyed run keeps its 22 lines).

## Plan
1. Read the run log and both failing checks (done). 2. Reproduce W9's path unkeyed on the real wiring, then locate the refusal in code (done). 3. App fix plus a check pass and fail (done). 4. W10 rule plus a pass and fail (done). 5. Opus reviewer and breaker (billing code changed) on the exact head. 6. After merge: walks-stripe on the merge shows j_91 22/22, linked here.

## Done when; stop after 3 tries on any step
* A walks-stripe run on this PR's merge to main (or a dispatch on main after merge) shows j_91 **22/22**, linked in this PR. walks-stripe.yml runs on a push to main that changes `tests/journeys/j_91.ts` or `api/src/platform/billing/**`, and this PR changes both. Not run yet: no Stripe key on a branch (environment stripe-test: main only).
* W9's fix: `check_pf16_billing_emails.ts` "R1.91-5 pass (j_91 W9)" passes with the fix (46/46) and fails without it (45/46: `"sent":3,"lines":0,"line":"system:platform.billing.emails|plan.change.applied"`, the same as main's W9); "R1.91-5 fail (the cause)" shows the adapter refusing the system word in a request.
* W10's rule: unkeyed `j_91.ts` "R1.91 W10 rule" passes main's landing (`billing.stripe.com/p/session`, away `[billing.stripe.com]`) and fails 8 others: another outside host, `checkout.stripe.com`, a look-alike `billing.stripe.com.evil.example`, `/p/login`, `/p/sessions`, no button, no address.
* The Opus reviewer's `Reviewer: Approve <40-hex head>` staged in `product/qa/reviews/claude-clever-faraday-y6pujf.pr-comments.md`.

Mutation: billing-emails.ts the email_sent line's actor back to the system's word -> check_pf16_billing_emails.ts "R1.91-5 pass (j_91 W9) … its one email_sent line at once" fails (45/46, exit 1)
Mutation: billing-emails.ts sendFor without the request-actor filter -> "R1.91-5 fail (another person's line)" fails: the Owner's request records another person's line, naming staff (46/47, exit 1)
Mutation: j_91.ts portalLanding's path back to /^\/p\/session\// -> "R1.91 W10 rule" fails on main's landing billing.stripe.com/p/session (2/3, exit 1)
Mutation: j_91.ts portalLanding without the outside-host rule -> "R1.91 W10 rule" fails: another outside host passes (2/3, exit 1)

## Checks (all local and unkeyed: this lane cannot read the Stripe key)
* On 48cbf17261: `check_pf16_billing_emails.ts` 47/47. On c2d7795f12: `check_pf16_billing_emails.ts` 46/46 · `check_aud1m_case_writes.ts` 17/17 · `check_walk_plan.ts` 19/19 (`run-suites.sh --only`, exit 0). `--changed` selects 82 suites (billing and audit paths); the PR's GitHub check runs them all.
* **Full pr-suites set, local (6 Dec 15:58 IST, Lead 38's ask):** `run-suites.sh --changed origin/main...HEAD --modules --retry` on 3a4fc560e7 chose 189 suites: **184 PASS, 4 FAIL, none of them this PR's**. The same three non-timing suites fail the same way with this PR's three code files put back to base ce37915baf (`run-suites.sh --only`, exit 1 both ways):
  * `check_pf117_deactivate_handover.ts`: QA-887's time bomb (500 on a role change), fixed on main by #5389. GitHub's merge commit for this PR includes it, so no merge of main (P-933 is for PRs already red on QA-887; this draft never ran pr-suites).
  * `check_pf4_identity.ts`: `audit_write_failed` on a role change, then its scratch database gone; identical on the base.
  * `check_tk4_task_hosts.ts`: TK7's `localtime` zone answered 22023, not 23514 (this container's PostgreSQL); identical on the base.
  * `check_runtime_r1c.cjs`: a timing budget (case page 1049 ms against 1 s, load 1.9 on 4 cores); this PR changes nothing it walks.
* `j_91.ts` unkeyed on isolated copy ev91 (:4791): 3/3, exit 0 (W10 rule, W11 pass, W11 fail; W1–W10 HELD by name).
* `graph.mjs --check` exit 0 · `count-any` 413 at base 413.
* Walk at 1440 px: this PR changes no screen. The Owner's billing page is walked by j_91 W7, W8, W10 and W11 (W11 unkeyed here, 1440 px screenshots).

Duplicate check: searched BACKLOG.md (R1.91 rows: R1.91-4 and R1.91-later, no R1.91-5 yet), open PRs (none on j_91, R1.91 or billing emails at 06:20 UTC), `qa/BUGS.md`, and main's code (`email_sent`, `portalLanding`); none. Lead 37 searched at 11:39 IST: origin/main ce37915baf, no open PR on j_91 after #5359.
Docs read: none (no new library API; Playwright's `page.url()` and Node's `URL` as already used in j_91).
Card unchanged: api-platform's MODULE.md names no billing-email actor, entry point, table or test that changes here.

## Review round 1 (on c2d7795f12c13f3b0b759baffe7fcdbffe7b8637): reviewer Approve (0 Important, 1 Nit); breaker Pass (0 Blocker, 0 Major, 2 minor)
Records: `product/qa/reviews/claude-clever-faraday-y6pujf.review.md` and `.break-report.md`.
* Reviewer Nit 1 / breaker m1 (the same point: in a request, `sendFor` also sent or closed other pending lines, such as a webhook's cancel or a stale close, under the Owner's name): fixed in 48cbf17261, with a fail test. A request now handles only its own person's lines.
* Breaker m2 (an OUR_STAFF support-session request would write `ourstaff:` on the firm's trail): cannot happen today (support sessions are read-only; change-plan is Owner-only). With the 48cbf17261 filter such a request could only touch lines our staff wrote themselves, which the audit rule already requires them to name. Recorded for the later "firm routes under a session" work.

## Review round 2, diff-only (c2d7795f12..48cbf17261): reviewer Approve (no findings); breaker Pass
The reviewer confirmed that the keyed W9 lines (W7's `plan.change.applied`, W8's `platform.plan.changed`, both `staff:<the Owner>`) still go at once. The breaker re-ran every probe: m1 and m2 are fixed, and races still give one email per recipient and one line. Every commit after 48cbf17261 is records only.
Reviewer: Approve 48cbf172615ac09561411cb46004b19c62aef941 (staged for the PR head in `product/qa/reviews/claude-clever-faraday-y6pujf.pr-comments.md`)

## Questions for the tech lead
1. Row R1.91-5 is not in main's BACKLOG.md (`task-spec.py R1.91-5`: no row); built from Lead 37's brief. Please add it in a records PR.
2. Your brief named W10's cause as the host rule. The run log shows the path rule instead (see the Explainer). I kept the host rule exactly as you asked, with its fail cases, and fixed the path.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiRmPXScxrnvdJQxdt1
