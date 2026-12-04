**What and why.** R1.58 (trust or operating on every payment, a ledger per client, the "to move" list) is Partial. qa's capability run (expat-ready/xpatready#4576) found that a person can put money into trust on screen but can't take it out. Part 1b (expat-ready/xpatready#4659) builds the first way out, Pay from trust on an invoice. This PR builds **FO-7s3b part 1c, Refund to client**, the second and last way out (concept `screens/fo-7s-money/concept-trust.md` (e), "Refund to client…"; AG-6-23 trust refund; AG-6-60 r1-r4; P-603). It's the first screen caller of FO-7t part 2's `POST …/trust/refunds`, which is on main.

First line: no migration. One new panel and one line on the client's Money page, and one new refusal on `POST …/trust/refunds`: a "someone else" payee named as the client is refused 422 on `payee` (the field the panel marks) (Lead 5, 3 Dec: the panel alone is no guard).

**Built on #4659 (merged).** The panel reads `duplicateOf` and `availableMinor` from a refusal, which #4659 added to `problemOf` (`front-office/sales/contract.ts`); main is merged in, so this diff holds only part 1c's files.

**What a person can now do.** On a client's Money page, under each currency's trust ledger, a person holding `agent/refund:create` sees "Refund to client…" while the client holds money in that currency. The right panel asks:
* where the money is held: a case or "Before a case", each with its amount; one place is chosen for them;
* the amount, up to what that place holds;
* the method: bank transfer, e-Transfer, wire, cheque, cash or another method, never card;
* the date refunded: today by default, never later;
* the reference and the reason, both required;
* who gets it: the client, or "Someone else", which says "Refunding to someone other than the payer" and needs a name and a reason.

On success the toast says "Refunded CAD 100.00 from trust to Client B. Still held before a case: CAD 1,030.00.", and the ledger shows "Refunded to client". If someone else got there first, the panel says "Only CAD 100.00 is available." and shows the new figure. The same reference twice asks "… already recorded for this client. Record anyway?", and a cheque not yet cleared asks "… Refund anyway?". If no answer comes back, it says "We could not confirm whether this refund was recorded", never "not refunded".

**What is still missing for R1.58 after this PR** (each its own small PR, in this order):
1. **FO-7s3b part 1d:** the issue dialog's "Pay CAD X from trust now" tick on a draft (`?payFromTrustMinor=`, on main). It starts unticked: moving a client's trust money needs a deliberate act, never a default (Lead 5, 3 Dec).
2. **FO-7s3b part 2:** To move (`/money/to-move`).
3. **FO-7s3b part 3:** the deliberate pick of another case's money (r4).
4. **FO-7m:** the monthly trust check.

**Plan (as built).**
* `web/src/modules/client-money/trust/refund-to-client.tsx` (new): the panel. Places come from the summary read's `cases` (this client's own money on each case and before a case, in the currency). It sends the client (`personId` or `companyId`), `caseId` for a case, the fields typed, the payee only for "Someone else", and the answers given. Every answer is kept for these entries and sent again, and any change to the entries drops them (as Pay from trust, #4659 breaker m1).
* `web/src/modules/client-money/trust/party.tsx`: one line per currency under the ledger heading, shown with `agent/refund:create` from `GET /platform/me` (no `allowedActions` off the invoice detail: concept (e), gap G22) and money held in that currency.
* Every limit is the server's (`refundTrust`, under the client's lock, unchanged). The panel checks only that each field is filled, that the amount is no more than the place holds and that the date isn't later than today; it words each refusal as the server gives it.
* `api/src/client-money/trust/service.ts`: the refund route refuses a payee name that reads as the client's own name (`sameName`: NFKC, any run of spaces, no outer spaces, any letter case, as the panel reads it), 422 on `payee` (the panel marks "Paid to"), before any lock or write. The module card gains the invariant; `api/src/client-money/MODULE.rows/FO-7s3b-1c.md` carries the test.
* Test: `tests/check_fo7s3c_refund_browser.ts` (browsers on an isolated copy, the database read underneath).
* `web/src/MODULE.rows/FO-7s3b-1c.md` carries the entry point and the test.

**Done when** (this part; each line has a named test, a pass and a fail):
* Offered per currency to a holder of `agent/refund:create` while the client holds money; a Case Officer gets no button (and the route a 403), and a client holding nothing gets none. R1.
* A refund writes one REFUND_TO_CLIENT entry with its reason, reference, method and date; the toast says what is still held; the ledger says "Refunded to client" and its entries sum to the balance. R2.
* Every field is required, and a date later than today is refused; nothing is written; focus moves to the first field in error. R3, R7.
* Over what the place holds is refused on the panel; two browsers each refund CAD 400.00 from CAD 500.00: one succeeds, the other sees "Only CAD 100.00 is available.", and the database holds one refund. R4.
* The same reference twice asks first, and nothing is written until "Record anyway". R5.
* A cheque not yet cleared asks first, and a changed amount is asked about again. R6.
* "Someone else" needs a name and a reason, and records both. R7.
* Money on a case and money before a case are separate places, and a case refund writes that case's entry. R8.
* An unknown outcome says "could not confirm", never "not refunded". R9.
* P-603: on the client's Money page the only way out of trust is "Refund to client…". R10.
* A place the person chose stays chosen when someone else empties it ("no longer holds money"), and nothing is refunded from the other place; the server's limit holds only for the place it was read for; the client's own name under "Someone else" is refused. R11, R12, R13 (the breaker's M1, m1, m2).
* The route refuses the client's own name as another payee (any case, spacing or width), 422 and nothing written; a different name close to it is recorded. R14 (Lead 5).
* Keyboard only; axe-core 0 serious with the panel open; 375, 1024 and 1440 px with no sideways scroll, page and panel. K.
* Green `ci`, `pr-suites`, `pr-rules` and Claude Approvals, and Claude Code Review passing (money path; #4684).
* Stop after 3 tries on any step.

Rules settled: the client's own money only, per case or before a case (AG-6-60 r1, r4); the amount at most what that place holds (AG-6-23, the server's `refundTrust`, unchanged); reason, reference and method required, never card, never a later date (AG-6-23; FO-7t part 2's route); "Refunding to someone other than the payer" needs a reason (concept (e)); the same reference and an uncleared cheque ask first (FO-7t part 3, Lead 29's ruling (b)); only two ways out of trust (P-603). Not a Completes line: R1.58 still needs parts 1d, 2, 3 and FO-7m.

Mutation: an answer outlives a changed refund (refund-to-client.tsx's `edit` no longer clears the answers) -> tests/check_fo7s3c_refund_browser.ts fails (exit 1; R6 pass red: CAD 50.00 of an uncleared cheque refunded without asking)
Mutation: the panel's limit removed (`chosen && p.cents > most` never true) -> tests/check_fo7s3c_refund_browser.ts fails (exit 1; R4 fail and R8 fail red: the server's "Only … is available." instead of the panel's "up to")
Mutation: no answer or a 5xx says "Not refunded." (`setUnsure(true)` replaced) -> tests/check_fo7s3c_refund_browser.ts fails (exit 1; the walk stops red at R6's wait for "could not confirm" after an aborted request)
Mutation: "Someone else" not sent (the `payee` line removed) -> tests/check_fo7s3c_refund_browser.ts fails (exit 1; R7 pass red: no payee name or reason in the database)
Mutation: a case refund sent as money before a case (the `caseId` line removed) -> tests/check_fo7s3c_refund_browser.ts fails (exit 1; R8 pass and R8 fail red)
Mutation: "Refund to client…" shown without agent/refund:create (party.tsx's key check removed) -> tests/check_fo7s3c_refund_browser.ts fails (exit 1; R1 fail red: the Case Officer gets the button)
Mutation: "Record anyway" sends no `duplicateOf` (the line removed) -> tests/check_fo7s3c_refund_browser.ts fails (exit 1; after R5 fail the confirm is asked again and the walk stops red at its wait for the success words)
Mutation: an emptied place falls back to the one left (`chosen` as at bac534a8d: `held.find(…) ?? (held.length === 1 ? held[0] : undefined)`) -> tests/check_fo7s3c_refund_browser.ts fails (exit 1; R11 pass red: the select reads "Before a case: CAD 500.00")
Mutation: the server's limit applied to every place (as at bac534a8d) -> tests/check_fo7s3c_refund_browser.ts fails (exit 1; the walk stops red at R12: "before a case: CAD 0.00", the CAD 400.00 refund never made)
Mutation: the client's own name allowed under "Someone else" (the `same(payeeName, name)` check removed) -> tests/check_fo7s3c_refund_browser.ts fails (exit 1; the walk stops red at R13: the refund is recorded and the panel closes)
Mutation: no focus move on a refusal by the panel (the `setInvalid` call removed, as at 45be997a1) -> tests/check_fo7s3c_refund_browser.ts fails (exit 1; R3 pass and R7 fail red: focus stays on "Refund from trust")
Mutation: the route's own-name check removed (the `sameName(r.payee.name, who.name)` line in service.ts) -> tests/check_fo7s3c_refund_browser.ts fails (exit 1; R14 fail red: 201, the client's own name recorded as another payee; the red run before the fix, 32/33)
Mutation: "Refund anyway" sends no `unclearedAcknowledged` (the line removed) -> tests/check_fo7s3c_refund_browser.ts fails (exit 1; after R6 fail the confirm is asked again and the walk stops red at its wait)

**Checks and results** (isolated copy `fo7s3c` on :4756, `AI_LIVE=off PLATFORM_IDENTITY=local`, never :4400):
* `tsx studio/tests/check_fo7s3c_refund_browser.ts 4756 xr_studio_fo7s3c`: 33/33, exit 0, twice on main with #4659 merged and the route check in (32/33 before it: R14 red); 31/31 twice after the breaker's and review round 1's fixes; 20/22, exit 1 with the panel as at bac534a8d (R11 red, then R12).
* CI `parts (2)` on 8bf6e4abd: `check_b164_no_engine_keys.ts` read the field name `"payee.name"` (service.ts:340) as a key, 66/1. The refusal now names the field `payee`, which also lets the panel mark "Paid to" (Claude Code Review's optional finding f-0cc4909c): `tsx studio/tests/check_b164_no_engine_keys.ts` 67 passed, 0 failed; `check_fo7s3c_refund_browser.ts` 33/33.
* `tsc --noEmit` web and api: exit 0. `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_fo7t_money_out.ts` (FO-7t's route suite): 51 passed, 0 failed.
* Mutations: each of the thirteen above was applied alone, the named test run on the same isolated copy (the web rebuilt by `isolated.sh`), and the file put back. All thirteen exit 1 (the three breaker lines, the focus line and the route's own-name line by the red runs before each fix).

**Breaker** (Opus, on bac534a8d: Changes, 0 Blocker, 1 Major, 2 Minor; `product/screens/fo-7s-money/break-report-fo7s3b-p1c.md`), all fixed in this PR with a test that failed first:
* M1: a place the person chose could switch by itself to the only one left when the page read its figures again (another session emptied the case), and the next click refunded the other place's money. The place is now kept by its key; an emptied one stays chosen with "no longer holds money", and one place is picked for the person only when the panel opens (R11).
* m1: the server's "Only CAD X is available." was applied to every place. It's now kept for the place it was read for (R12).
* m2: the client's own name under "Someone else" was recorded as another payee. The panel refuses it (any case or spacing) and points to "<client> (the client who paid)" (R13). Lead 5 (3 Dec) asked for the server check in this PR: the route now refuses it too (R14).

**Review round 1** (Opus reviewer on 45be997a1: Changes, 1 Important, 3 Nit, 1 Pre-existing; `product/screens/fo-7s-money/review-fo7s3b-p1c.md`):
* I1: a refusal by the panel's own check left focus on "Refund from trust", so at 200 % zoom the button seemed to do nothing. Focus now moves to the first field in error, as Pay from trust and New trust request do (R3, R7 red first: 29/31).
* N2: the mutation count and the test header's race figures fixed.
* N1 (after a refund of all that was held the button goes and focus falls to the page; the toast is announced) and N3 (no suite line for trust No with money held, or for both questions in a row; the reviewer's probe shows both work): left as they are.
* P1 (`graph.mjs` reads only `api(` calls, never `staffApi(`): pre-existing, not this PR's; Lead 5 logs it as a tools row.

Explainer
* What changed: a person who may record refunds can now give trust money back to the client from the client's Money page, from a case's money or from the money held before a case. It's the second and last way money leaves trust on screen.
* Why: qa found that people could put money into trust but could not take it out by screens (R1.58 Partial, #4576); #4659 built the first way out, this builds the second.
* What could break: the panel only sends what the person typed; the route gains one refusal (a "someone else" named as the client), which only refuses, never writes. The server still decides every limit under its lock (never more than the place holds, the same reference and uncleared money ask first), and those rules are unchanged here. A risk is a wrong figure on the panel, which would only change what is shown; the server refuses an amount it doesn't hold.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (FO-7s3b, Refund to client, trust/refunds), open PRs (`refund`, `7s3`, `trust`, `money`: only #4659 (part 1b) and #4599 (qa), neither builds it), `main`'s web code (no caller of `trust/refunds` under `web/src`) and qa/BUGS.md (no open refund row); none.

Docs read: none (no new library API; the same Panel, Notice, Select, zod and Playwright/axe calls as `pay-from-trust.tsx`, `move-to-case.tsx` and `check_fo7s3b_pay_browser.ts`)

Cards: row files `web/src/MODULE.rows/FO-7s3b-1c.md` (entry point, test) and `api/src/client-money/MODULE.rows/FO-7s3b-1c.md` (test); `api/src/client-money/MODULE.md` gains the invariant "A refund to someone else never names the payer".

On the demo (after merge): sign in as a Billing person, answer the trust question Yes as the Owner, record a trust deposit for a client, then open the client's Money page and use "Refund to client…".

Cost: US$0 (no model call, live AI off).

Reviewer and breaker: both ran in the lane (money, P-303): breaker Changes on bac534a8d (all fixed), reviewer Approve on 1500057eb. Since #4684 the merge gate is ci, pr-suites, pr-rules and Claude Approvals, and Claude Code Review on this money path once the PR is ready.
