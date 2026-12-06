# Break report: billing email audit line takes the request's actor (R1.91-5)

Commit c2d7795f12c13f3b0b759baffe7fcdbffe7b8637 (branch claude/clever-faraday-y6pujf, base origin/main ce37915baf).
Scope: `platform/billing/emails/billing-emails.ts` (`actorNow()`, lines 45, 124, 157), the new R1.91-5 cases in
`tests/check_pf16_billing_emails.ts`, j_91's W10 rule (`portalLanding`). R1.91-5 = billing emails, item 5 (GLOSSARY).

How: `check_pf16_billing_emails.ts` as shipped (46 passed, 0 failed), plus a scratch probe that reuses its setup and runs
`sendFor` under a hand-made request scope (the same `requestScope.run` the new test uses):
`/tmp/claude-0/s/773682002194/scratchpad/breaker/b.mts` (output `.../breaker/out.txt`). Scratch DBs dropped afterwards.
No isolated app copy was needed: every path is reachable from the service layer, and no Stripe call is made.

## Findings

### m1 (Minor): the line names the Owner for lines their change did not cause
`PlanChanges.change()` (plan-change/service.ts:142) calls `sendFor(firmId)`. That sends **every** pending source line of
the firm, not only the one this change wrote. So any line still waiting for the sweep is now recorded under the actor of
whoever's request happens to run next. The new comment at billing-emails.ts:43 ("the line names the person whose change
sent it") is not true for those lines.
- Probe B2: the webhook (`system:platform.billing.webhook`) writes `cancel_set`, then `cancel_undone`. A send inside a
  staff request then closes the stale cancel line as
  `platform.billing.email_not_sent|staff:27a9…|FIRM_STAFF`, with the summary "…was not sent: the cancel was undone or
  set again since". That decision belongs to the system, but the line names a person. This is a realistic path: the
  Owner undoes a portal cancel, then changes plan within the 5-minute sweep gap. CANCEL_PENDING (service.ts:69) no
  longer blocks the change at that point.
- Probe B1: a webhook `cancel_set` line is still pending when the Owner's change runs in a request. It is recorded as
  `email_sent|staff:699e…(the Owner)`. (In live use the 409 CANCEL_PENDING mostly stops this path. It can also happen
  through a line whose at-once send failed and is waiting for a retry, e.g. one Owner's booked move then another
  Owner's change.)
- What the firm sees (B6): the activity log's `whoOf` renders that line as the Owner's name ("Representative
  (Sample)"), not "The system". So it also shows up under the activity log's and CSV export's "person = Owner" filter.
  The data stays on the same firm and nothing leaks, but the trail says a person did something the system did.
- Expected: the request's actor only on a line this request's own change wrote, or the system's word written outside
  the request (e.g. hand the line to the job). Actual: the request's actor on every line closed during the request.
  The new test only covers the trial switch's own line (check_pf16_billing_emails.ts:232-234).

### m2 (Minor, not reachable today): an OUR_STAFF scope would write `ourstaff:<id>` on the firm's trail
Probe B3 runs `sendFor` under `{ actor: "ourstaff:sup1", actorType: "OUR_STAFF" }`. The result is `emailed: 1`, with
the line `email_sent|ourstaff:sup1|OUR_STAFF`. `noteOurStaffLine` counts it as our staff changing the firm
(audit-event.ts:69), and the activity log shows it as "ExpatReady staff". Before this change AuditPort refused that line.
This cannot happen today: support sessions are read-only, our staff have no `req.platform`, and the change-plan route
is Owner-only (routes.ts:22). Recorded so that the later "firm's own routes under a session" part does not inherit it
silently.

## What held
- **One line per source line, races included.** Probe B5 runs two staff requests (two Owner words) and two sweeps
  together on one pending line: 3 emails (one per recipient) and exactly one `email_sent` line. The shipped "two sends
  and two sweeps racing" case and the R1.91-5 "sweep then second send" case pass. The advisory lock and the CLOSED
  re-check (billing-emails.ts:121-122, 155-156) are unchanged.
- **Back-to-back changes.** Each change's line closes once (shipped trial and yearly cases, R1.91-5 case). The idempotency
  keys (`billing-email:<line>:<staff>`) are unchanged.
- **No line on another firm.** `firmScope(firmId)` in `sendFor` and AuditPort's firm check (audit-event.ts:54) are
  untouched. The shipped "walls" case passes.
- **Public door / no actor.** Probe B4 runs a request scope with `audit()` returning undefined. The line is written as
  `system:platform.billing.emails|SYSTEM`, and AuditPort accepts it.
- **The sweep keeps the system's word** (shipped R1.91-5 case; a job scope has no actor, context.ts:36).
- **Stale close inside a request** writes exactly one `email_not_sent` line. Only the actor is wrong (see m1).
- **An attacker cannot influence the actor word.** It comes only from the guard's staff id through `auditOf`, checked
  against `ACTOR_ID` (hook.ts:39-56). No body or header field reaches it.
- **Nothing reads email_sent's actor.** grep over api/src, web/src and tests: the closers and the sweep match on
  `action` + `entity_key` only. `emailOf` reads only the *source* line's actor (`plan.change.applied`). `email_sent` is
  not in SOURCE_ACTIONS, so it can never become a source.
- **Fix confirmed.** In a signed-in request the line is now written at once, with no wait for the sweep (R1.91-5
  pass). The "cause" case shows AuditPort still refuses the system's word in such a request.
- **j_91 W10 rule.** `portalLanding` accepts `/p/session` and paths under it, and refuses `/p/sessions`, other Stripe
  hosts, look-alike hosts, no button and no address. It runs keyed and unkeyed, and its result is counted in the
  unkeyed exit.

## Verdict
No Blocker and no Major. The fix does what it says for the Owner's own line. m1 is a fidelity problem in the trail
(the wrong actor on lines the request did not cause). m2 is latent.

## Round 2: 48cbf172615ac09561411cb46004b19c62aef941 (diff-only)
Change: `sendFor` in a request keeps only pending lines whose `actor` equals the request's actor
(billing-emails.ts:81-82). Everything else waits for the sweep, which writes the system's word. Shipped check: 47 passed,
0 failed (incl. the new "another person's line" case). Probe `.../breaker/b2.mts`, output `.../breaker/out2.txt`.
- **m1 resolved.** B1: a webhook cancel line pending during the Owner's change stays open after the request, and the
  sweep then closes it as `system:platform.billing.emails`. B2: a stale cancel (set, then undone) stays open in the
  request; the sweep closes it as `email_not_sent` with the system's word.
- **m2 resolved.** B3: the `ourstaff:` scope gives `{emailed: 0}` and no line; the sweep sends it in the system's word.
  No source line can carry an `ourstaff:` actor, so our staff's request never closes anything.
- **B5 race (two staff requests + two sweeps, someone else's line):** 3 emails, one line, system's word.
- **B9 race (the Owner's own change, then two more of the Owner's requests and a sweep together):** 3 emails, one
  `email_sent` line, Owner's word. The lock and the CLOSED re-check still hold.
- **B7 (a line written in the same request):** the change's own `platform.plan.changed` / `plan.change.applied` is sent
  at once, and its line names the Owner. This works by construction: AuditPort writes a line in a signed-in request
  only under that request's exact actor (audit-event.ts:63), so a line the request wrote always passes the filter.
- **B6:** the activity log now shows the Owner's name only on the Owner's own line.
- **Actor case (B8):** a scope whose actor differs only in case (`STAFF:<ID>`) matches no line, so the line waits for
  the sweep. This fails safe: the email is late (up to 5 minutes), never doubled, and no wrong name is written. Both
  sides come from the same uuid (`staff:${staffId}` in hook.ts:53 and service.ts:145; plan-booking's `Actor` regex does
  not transform it), so the two strings always match in practice.
- **Public door (no actor):** no filter applies and the line uses the system's word (B4). No public route calls `sendFor`.
- Observation, not a finding: one of the Owner's own lines that has become stale (e.g. a lower plan booked, then
  withdrawn by the Owner's next change) is closed in that request as `email_not_sent` under the Owner's word. The
  Owner's own action caused it, which is consistent with the rule.

Round 2 verdict: no Blocker, Major or Minor open.
