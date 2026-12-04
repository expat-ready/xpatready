**What and why.** R1.58 (trust or operating on every payment, a ledger per client, the "to move" list) is Partial. Parts 1b (#4659, Pay from trust) and 1c (#4711, Refund to client) are on main. This PR builds **FO-7s3b part 1d: the issue dialog's "Pay CAD X from trust now" tick**, unticked by default (Lead 5, 3 Dec). No Issue dialog existed on screen (FO-7s1's builder and dialog have no PR and no lane), so Lead 6 (3 Dec) asked for a small Issue dialog now, kept to what part 1d needs, in the place FO-7s1 will extend.

First line: no migration. One new dialog and one button on a draft invoice's page, and one change to a read: the invoice detail read (`GET …/invoices/:id/detail`) now gives `trustAvailableMinor` on a draft with a total too (before: issued and owing only), so the dialog can name the amount. No new route; FO-7t part 2's `?payFromTrustMinor=` on `POST …/invoices/:id/issue` is on main and unchanged.

**What a person can now do.** On a draft invoice, a person holding `agent/invoice:issue` sees **Issue invoice…** (from `allowedActions` ISSUE, BR-10). The right panel "Issue invoice" shows the total and:
* the due date: empty means the firm's usual terms ("Due in N days", the server's default); **Due on receipt** sets today; a past date says "This date has passed; the invoice shows overdue." (AG-6-46);
* while trust shows and the client holds money for it: **"Pay CAD 500.00 from trust now"**, the lower of what is available and the total (AG-6-68 r3), **unticked**, with "Nothing moves unless you tick this." Ticked, the amount may be lowered.

**Issue** takes one number (a double click issues once). The toast says "INV-0008 issued · due 30 Nov 2026." and, when ticked, "Paid from trust: CAD 500.00 · Balance due: CAD 0.00." If the money went elsewhere first, the dialog says the server's "Only CAD 0.00 is available. The invoice was not issued." and the invoice stays a draft with no number taken; the tick then goes. A cheque not yet cleared asks "… Issue anyway?", and a changed amount is asked about again. With no answer it says "We could not confirm whether this invoice was issued", never "Not issued".

**For FO-7s1.** `web/src/modules/client-money/invoices/issue-dialog.tsx` exports `IssueDialog`, the one Issue dialog. FO-7s1's builder opens this same component from its **Issue invoice…** (never a second copy) and adds what the concept's dialog has beyond part 1d:
* the invoice date as a field (here "today", the server's date);
* "Due in 14 days" with the firm's own N (the detail read does not carry `due_in_days`; here "your usual terms");
* the operating-details notice with a link to Getting paid before issue (here the toast says "Email waits: add your payment details in Getting paid…" from the route's `email: HELD`, as no Getting paid page is routed on web yet).
Its props are the invoice's id, currency, total, `trustAvailableMinor`, Bill-to and case label, so the builder can pass them from its own state.

**Concept and the default.** concept-trust.md (e) and the 16 Nov answers (Rev 16.36) say the tick is "ticked by default"; BACKLOG row FO-7s3b says "off by default (Q5, ruled by Lead B)". Lead 5 ruled on 3 Dec: unticked, because moving client trust money needs a deliberate act, never a default. This PR follows Lead 5; the concept's line is superseded by that ruling (the concept is a record, not edited here).

**What is still missing for R1.58 after this PR** (each its own small PR, in this order):
1. **FO-7s3b part 2:** To move (`/money/to-move`).
2. **FO-7s3b part 3:** the deliberate pick of another case's money (r4).
3. **FO-7m:** the monthly trust check.

**Plan (as built).**
* `web/src/modules/client-money/invoices/issue-dialog.tsx` (new): the dialog. Sends `dueDate` only when chosen, `payFromTrustMinor` only when ticked and still offered, and `unclearedAcknowledged` only after "Issue anyway" for these entries; any change to the entries drops the answer (as #4659 breaker m1).
* `web/src/modules/client-money/invoices/detail.tsx`: **Issue invoice…** on a draft from `allowedActions` ISSUE, opening the dialog; focus returns to it on close.
* `api/src/client-money/reads/invoices.ts`: `trustAvailableMinor` on a draft with a total (same `trustAvailable`, same trust-shows rule). `allowedActions` is unchanged: PAY_FROM_TRUST stays owing invoices only.
* Test: `tests/check_fo7s3d_issue_browser.ts` (browsers on an isolated copy, the database read underneath).
* Row files `web/src/MODULE.rows/FO-7s3b-1d.md` and `api/src/client-money/MODULE.rows/FO-7s3b-1d.md`.

**Done when** (each line has a named test, a pass and a fail):
* A draft offers "Issue invoice…" to a holder of `agent/invoice:issue`; a Case Officer gets no button and the route a 403; an issued invoice offers none. I1, I2.
* Issue with nothing changed takes one INV- number, due on the firm's usual terms, says "INV-… issued · due …", and moves no trust money; a double click issues once. I2.
* The tick is offered at the lower of available and the total, **unticked**; left alone, nothing moves; ticked, one withdrawal at issue and "Paid from trust: … · Balance due: …". I3.
* A lowered amount withdraws that amount; over the limit is refused on the dialog, focus on the amount, nothing issued. I4.
* Money gone first: the server's "Only CAD 0.00 is available. The invoice was not issued.", still a draft, no number; the tick goes and Issue then issues it with no trust money. I5.
* An uncleared cheque asks "… Issue anyway?" and nothing is issued until it; a changed amount is asked about again, also after an answer that was then refused for another reason. I6.
* "Due on receipt" issues it due today; a past date says it shows overdue. I7.
* A client with no trust money gets no tick. I8.
* No answer says "could not confirm", never "Not issued". I9.
* Keyboard only; axe-core 0 serious with the dialog open; 375, 1024 and 1440 px with no sideways scroll. K.
* Green `ci`, `pr-suites`, `pr-rules` and Claude Approvals, and Claude Code Review passing (money path; #4684, A586).
* Stop after 3 tries on any step.

Rules settled: same payer only, at most the lower of available and the total (AG-6-68 r2, r3; the server's `applyTrust`, unchanged); the withdrawal runs in the issue's transaction after the number and a refusal rolls the issue back (FO-7t part 2, unchanged); an uncleared cheque asks first (AG-6-68 r5); the email waits while the operating details are empty (AG-6-71 r3, FO-7b); unticked by default (Lead 5); only two ways out of trust, and this tick is Pay from trust at issue (P-603). Not a Completes line: R1.58 still needs parts 2, 3 and FO-7m.

Mutation: the tick on by default (`setTick(true)` when the dialog opens) -> tests/check_fo7s3d_issue_browser.ts fails (exit 1; I3 pass and I3 fail red: CAD 500.00 moved from trust with the tick left alone)
Mutation: a tick no longer offered still sends its amount (`tick ? centsOf` instead of `tick && offered ? centsOf`) -> tests/check_fo7s3d_issue_browser.ts fails (exit 1; the walk stops red at I5 pass: Issue refused on a hidden amount; also the first full run before the fix)
Mutation: an answer outlives a changed entry (`edit` no longer clears `uncleared`) -> tests/check_fo7s3d_issue_browser.ts fails (exit 1; the second I6 fail red: CAD 20.00 moved on the answer given for CAD 50.00)
Mutation: no answer says "Not issued." (`setUnsure(true)` replaced) -> tests/check_fo7s3d_issue_browser.ts fails (exit 1; the walk stops red at I9's wait for "could not confirm")
Mutation: the chosen due date not sent (the `dueDate` line removed) -> tests/check_fo7s3d_issue_browser.ts fails (exit 1; I7 pass red: due 14 days out, not today)
Mutation: the read gives no `trustAvailableMinor` on a draft (reads/invoices.ts as on main) -> tests/check_fo7s3d_issue_browser.ts fails (exit 1; the walk stops red at I3: no tick offered)
Mutation: "Issue anyway" sends no `unclearedAcknowledged` (the line removed) -> tests/check_fo7s3d_issue_browser.ts fails (exit 1; the walk stops red at I6: asked again after "Issue anyway")

**Checks and results** (isolated copy `fo7s3d` on :4758, `AI_LIVE=off PLATFORM_IDENTITY=local`, never :4400):
* `tsx studio/tests/check_fo7s3d_issue_browser.ts 4758 xr_studio_fo7s3d`: 24/24, exit 0, twice (23/23 twice before the second I6 fail line, added when its mutation survived).
* Mutations: each of the seven above applied alone on the same isolated copy (the web rebuilt by `isolated.sh`), the check run, the file put back; all seven exit 1.
* Neighbours: `tsx studio/tests/check_fo7s3b_pay_browser.ts` (part 1b, a draft still gets no Pay from trust…) 35/35; `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_fo7q_reads.ts` 54 passed, 0 failed; `check_b164_no_engine_keys.ts` 67 passed, 0 failed.
* The first full run found a real fault, fixed before the push: after "Only CAD 0.00 is available" the tick went away but stayed ticked underneath, so Issue was refused on a hidden amount. The tick now counts only while it is offered (I5).
* `tsc --noEmit` web and api: exit 0; eslint on the changed files: exit 0.

**Review round (Copilot a-c, Claude Code Review; Lead 6's rulings, 3 Dec).** Each with a test that failed first (19/22 red, then 29/29 twice):
* (c) and Claude Code Review's Important, with Lead 6's correction (the FIRM's day, not UTC's): "Due on receipt" and the past-date hint used the browser's own day; in Toronto after 19:00 that sent yesterday. Now the dialog sends `dueOnReceipt=true` and the issue route sets the due date to the firm's day itself (`firmDay`: `localDate(firm zone, clock.now())`, as `deadlineDay` and `exportFileName`); the detail read gives the same `today` for the past-date hint; the dialog never reads the browser's date. `dueOnReceipt` with a `dueDate` is a 422. I7 runs with the firm's zone set to one whose day differs from UTC's (near midnight there) and the browser in a third (red on c8a7920cd: due 3 Dec, the firm's day 2 Dec). Mutation (the route's UTC day for `dueOnReceipt`) -> I7 pass red (28/29).
* `tests/check_fo7s1_invoices_browser.ts` DW3 fail expected a draft to show no action at all; a draft now shows "Issue invoice…" (this PR), so the line reads "no action but Issue" (36/36).
* (a) After no answer, the dialog reads the invoice before anything else: issued already, it says "INV-… was already issued. Nothing more was done." and closes (one number, one audit line); still a draft, the warning stays, Issue is off (Enter too) until "Check again" reads it a draft. I9 lines (red: Issue still on, a second click issued INV-0008).
* (b) The dialog stays mounted while open (`|| issuing` in detail.tsx). Since (a) now closes the dialog itself when the read finds it issued, no walk can tell (b) apart (its mutation stays green); it is kept as ruled. Likewise the `unsure` guard inside `issue()` is a second guard behind the disabled button (its mutation stays green; removing `disabled={unsure}` fails I9).

Explainer
* What changed: a person who may issue invoices can now issue a draft from its page, choose its due date, and, if they tick it, pay it from the client's trust money at the same moment. Nothing is taken from trust unless they tick the box.
* Why: R1.58's last screen way to pay an invoice from trust (at issue) had no screen, and there was no Issue dialog at all.
* What could break: the dialog only sends what the person chose. The server still decides every limit under its lock (never more than the client holds for it, an uncleared cheque asks first), and a refused withdrawal leaves the invoice a draft. The one read change adds a figure on drafts; it changes no action and no money.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (FO-7s3b, FO-7s1, issue dialog, payFromTrustMinor), open PRs ("issue dialog invoice", "FO-7s1 part 2": none builds an Issue dialog) and `main`'s web code (no caller of `…/issue` or the drafts routes under `web/src` before this PR); none.

Docs read: none (no new library API; the same Panel, Notice, Field, zod and Playwright/axe calls as `pay-from-trust.tsx`, `refund-to-client.tsx` and their checks)

Cards: row files `web/src/MODULE.rows/FO-7s3b-1d.md` (entry points, test) and `api/src/client-money/MODULE.rows/FO-7s3b-1d.md` (test).

On the demo (after merge): sign in as a Billing person, answer the trust question Yes as the Owner, record a trust deposit for a client, make a draft invoice for them, open it and use "Issue invoice…".

Cost: US$0 (no model call, live AI off).

Reviewer: Claude Code Review once, when this PR is marked ready (A586).


🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJodcJFf12HHtttWUUg
