**What and why.** R1.58 (trust or operating on every payment, a ledger per client, the "to move" list) is Partial. Pay from trust (FO-7s3b part 1b, merged) uses only the Bill-to's own money. This PR builds **FO-7s3b part 3**: Pay from trust with **another payer's money**, only as a deliberate pick in the same currency (AG-6-68 r4), with the refusal "Only CAD X is available." (r3) and the result line "Paid from trust: CAD X · Balance due: CAD Y" (r10). Decisions: P-603 (no other action moves trust money), P-900, P-901. Part 2 (To move) is expat-ready/xpatready#4857 in another lane: no file of it is touched here.

First line: no migration; no shared contract changed. The invoice detail read gains one optional field, `trustOthers`.

**What a person can now do.** On an issued, owing invoice on a case, where another payer holds money on that same case in the invoice's currency (Client C's deposit on their case, Client P billed on it), "Pay from trust…" is offered even when the Bill-to holds nothing. The panel asks "Whose money pays this invoice?":
* the Bill-to's own money (chosen for the person only when it holds any);
* "Use CAD 500.00 held for Client C for case C-2026-00003?", one line per other payer; never chosen for the person;
* choosing another payer asks "Why use Client C's money?" (required); the reason, the person and the time are recorded on the entry (the database's own pick columns).
Pay with nothing chosen says "Choose whose money pays this invoice."; the pick with no reason says "Say why…"; nothing is written either way. If someone else took the money meanwhile, the panel shows the server's "Only CAD 400.00 is available." and the new figure. Success says "Paid from trust: CAD 400.00 · Balance due: CAD 300.00 on INV-0001." Money in another currency is never offered, and the route refuses it ("Only USD 0.00 is available.").

**Plan (as built).**
* `api/src/client-money/trust/money-out.ts`: `trustOthers` reads the other payers on the invoice's case (never before a case: the database refuses a pick that is not on one and the same case), in the invoice's currency, each at the lower of what it holds on that case and its whole balance (as `held`). Read only; `applyTrust` (unchanged) reads again under both locks.
* `api/src/client-money/reads/invoices.ts`, `reads/actions.ts`: the detail read returns `trustOthers` (with names) on an owing issued invoice while trust shows; PAY_FROM_TRUST is offered when the Bill-to or another payer on the case holds money.
* `web/src/modules/client-money/trust/pay-from-trust.tsx`: the choice, the reason, and `pick: { personId | companyId, reason }` sent only for another payer. `invoices/contract.ts` (one optional field) and `invoices/detail.tsx` (one prop) pass it.
* Test: `tests/check_fo7s3b_ledger_browser.ts`, the r4 cases only (R4, R4a, R4b, R4c).
* Module rows: `api/src/client-money/MODULE.rows/FO-7s3b-3.md`, `web/src/MODULE.rows/FO-7s3b-3.md`.

**Done when** (each line a named test with a pass and a fail, `tests/check_fo7s3b_ledger_browser.ts`):
* Another payer's money is taken only after the explicit pick and a reason: nothing chosen by default, Pay with no choice and the pick with no reason refused with nothing written; then the pick pays, recorded on the payer's ledger with who, when and why (R4a).
* A different currency is refused: the USD invoice on the same case offers nothing and the route refuses "Only USD 0.00 is available."; the CAD invoice is offered (R4b).
* Over the available amount is refused with "Only CAD 400.00 is available." (another person took CAD 100.00 while the panel was open), nothing written; the lower amount pays (R4c).
* The result line reads "Paid from trust: CAD 400.00 · Balance due: CAD 300.00" (R4a, r10).
* Opus reviewer Approve on the exact head; label applied.
* Stop after 3 tries on any step.

Mutation: the other payer chosen for the person (`setSource(… others[0] …)` in pay-from-trust.tsx) -> tests/check_fo7s3b_ledger_browser.ts fails (exit 1; R4a fail red: {"chosen":1}, then the walk stops, 22/23)
Mutation: "Only … is available." replaced by "Not enough money." in applyTrust -> tests/check_fo7s3b_ledger_browser.ts fails (exit 1; R4c pass red, 38/40)
Mutation: the currency filter dropped from trustOthers -> tests/check_fo7s3b_ledger_browser.ts fails (exit 1; R4b pass red: Client C's CAD money listed for the USD invoice, 39/40)

**Checks and results** (isolated copy `rt_pick` on :4771, `AI_LIVE=off PLATFORM_IDENTITY=local`, never :4400):
* `tsx studio/tests/check_fo7s3b_ledger_browser.ts 4771 xr_studio_rt_pick`: 40/40, exit 0.
* Each mutation above applied alone (the first; the second and third), the copy restarted, the check run, the file put back: exit 1 each.
* After merging origin/main (head dcc08c8aaece1ef508daacd562774b66cada07fd, clean merge): `check_fo7s3b_ledger_browser.ts` 40/40 exit 0 and `check_fo7s3b_pay_browser.ts` 35/35 exit 0 on a fresh isolated copy `rt_pick` :4771; `graph.mjs --check` exit 0; `count-any.mjs --against origin/main` 413 = base. `run-suites.sh --changed` selected every suite (a shared read changed): only the touched files' suites were run here; the PR's check runs the rest.
* Review round 1 on dcc08c8aae: reviewer Approve (0 Important, 3 Nit; `claude-runtime-fo7s3b-pick.review.md`), breaker Approve (0 Blocker/Major, 4 Minor; `claude-runtime-fo7s3b-pick.break-report.md`).
* `tsc --noEmit -p web`: exit 0; `tsc -p api/tsconfig.check.json`: no error in a changed file (the errors it prints are in older checks, unchanged).

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md ("deliberate pick", "another payer", FO-7s3b), open PRs (#4857, #4837, #4804: none sends `pick`), main's code (the route takes `pick` since FO-7t part 2; no screen sent it) and qa/BUGS.md; none.

Docs read: none (no new library API).

On the demo: after merge, :4400 › an issued invoice on a case billed to someone other than the case's client, where the client holds trust money on that case › "Pay from trust…" › choose "Use CAD … held for …?", give a reason, Pay.

Cost: US$0, no model call; live AI off. Not a Completes line: R1.58 still needs part 2 (#4857) and FO-7m.

Questions: one, from the reviewer: taking another *case's* money from this panel (the other half of AG-6-68 r4) is not offered here; please confirm a backlog row holds it. Nits left open (none blocks): the panel keeps a vanished other payer as the choice (pay-from-trust.tsx:54-56; unreachable today, only the case's client can hold money on a case), "Up to CAD 0.00" before a choice, the long-name reason label does not wrap, no test for a whole balance lower than the case amount.

Explainer: another person's trust money can now pay an invoice, but only when the person picks it on purpose, says why, and it sits on the same case in the same currency.
