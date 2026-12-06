# FO-3s5 review, round 3 (diff only): the sender-sweep entry for health.job.ts

PR #5322, branch `claude/runtime-fo3s45`. Last approved head 163e7a88e6; 99e84e63f8 added records only. This round reads only `git diff 99e84e63f8..6923d6ae32` (root REVIEW.md, P-277/P-293 round 2 is diff only), as the push after Approve. The diff is one line in `prototype/studio/tests/check_pf19r_every_sender.ts:59`.

**Summary: 0 Important, 0 Nit, 0 Pre-existing.**

## Why CI failed and what the fix does

CI's `fast` job on 99e84e63f8 failed the PF-19r sweep (every email goes through MessagePort, the one message path): `front-office/calendar/health.job.ts: {"mailIn":1,"anySend":0} send call(s) not in the table`. The fix adds a `SENDERS` entry `{ counts: { mailIn: 1 } }` with a route. This fixes the root cause, not a symptom: the sweep requires every sender to be listed and classified, and this is a true listing, not a loosened check. The count is exact (the file has one `mailIn(` and no `.send(`), and the entry uses the same form as the other `mailIn`-only entries (`complaints.ts:47`, `client-money/card/account.ts:48`).

## Is the route text true

- **"CalendarHealthCheck's mail"**: true. `api/src/front-office/calendar/health.job.ts:96` calls `mailIn(this.d.mail, tx, …)`, where `this.d` is `HealthDeps` (`:33`, `mail?: MailPort | null`).
- **"= MESSAGES_MAIL, injected optional by features/front-office-calendar.ts"**: true. `api/src/features/front-office-calendar.ts:45` has `@Optional() @Inject(MESSAGES_MAIL) private readonly mail?: MailPort`, and `:49` builds `new CalendarHealthCheck({ …, mail: this.mail ?? null, … })`. With no mail, `:95` skips the email (the home item and audit are still written).
- **"in the break's own transaction"**: true. The `mailIn` call is inside `db.$transaction(async (tx) => …)` (`health.job.ts:89-100`), after the guarded `updateMany` that sets `brokenNotifiedAt`, and after the notification and the audit row.
- **"dispatched after commit"**: true. `dispatch` is captured inside the transaction and called at `:102`, after `await db.$transaction(…)` resolves. If the commit fails, `$transaction` throws and `:102` is never reached.
- **"once per break (FO-3s4, AG-16-16)"**: true. `:90-91` writes only where `brokenNotifiedAt: null` (a second check gets `count !== 1` and returns before mail), and `:75-77` clears `brokenNotifiedAt` when the connection is no longer FAILED, so the next break is a new one. AG-16-16 (connection health monitoring) is the requirement the code comments cite. The one-email-per-break rule itself is AG16-82 (one rule for every broken connection), which refines AG-16-16. Citing AG-16-16 is accurate enough for a route string and matches the code, so this is not a finding.

## No other sender in the PR's files

Diffed the PR's files from the merge base `c894b27c46` to 6923d6ae32. Only three `.ts` files contain send calls: `front-office/booking/service.ts` (already listed with `mailSend: 3`; the PR changes none of its send lines), `front-office/calendar/health.job.ts` (now listed) and the sweep itself. No unlisted sender.

## Sweep run

`cd prototype/studio/api && PATH=/usr/local/bin:$PATH npx tsx ../tests/check_pf19r_every_sender.ts` at 6923d6ae32 gave **23 passed, 0 failed**.

## Journey score

None for this round: the diff is one line in a test table and changes nothing on screen. The journey score from the approved round (163e7a88e6) still applies.

Reviewer: Approve 6923d6ae32b54fa4ac7e44dca9576ce63519ec2f
