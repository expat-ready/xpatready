# qa capability R1.91 after #5574, 7 Dec (cloud qa lane; Lead 46's ask; Opus 5.5 medium; main aa8cca580d; live AI off; US$0 — Stripe test mode only, on GitHub; no priced button pressed)

**Item:** R1.91 "Plans, change, cancel, invoices, card update, yearly plans, refunds, billing emails". Scored on P-916's narrowed Done when (applied 6 Dec). Last verdict: 6 Dec, main 5b02ea8fa, Partial 3 of 4 (clause 2 not: the hosted portal was proved only on recorded answers; R1.91-4 missing, QA-878).
**Why now:** #5574 (R1.91-4: the keyed j_91 walks the Owner to a cancel in Stripe's hosted portal) merged 7 Dec 02:36 UTC as 08fb6763d3.

**Verdict: Works, 4 of 4 clauses.** QA-878 closed.

## GitHub (P-339): walks-stripe.yml, keyed j_91 on Stripe test mode, on main
| Run | Main commit | j_91 |
|---|---|---|
| [47736754554](https://github.com/expat-ready/xpatready/actions/runs/47736754554) job 146358472775 | 08fb6763d3 (#5574's merge) | **26 PASS, 0 FAIL** (3 videos, 3 traces, 18 step shots) |
| [47754590346](https://github.com/expat-ready/xpatready/actions/runs/47754590346) job 146414956814 | ef63608029 (newest keyed run) | **26 PASS, 0 FAIL** |
The same 26 steps pass in both runs: W1-W6 wiring (test key, signed webhook, set-up script twice, relay, duplicate, the firm's test customer linked, trialing, no card); **W7** Change plan team → firm: "What happens" shows US$0 due now before Confirm, Stripe read back on the new price, trial end unchanged; **W8** Monthly → Yearly: US$0 due in the trial, Stripe on the yearly price; **W9** one billing email line per change; **W10** Manage plan and billing → a portal session on billing.stripe.com/p/session, no other host; **W12** Cancel with Stripe's own portal controls ("Cancel …", then confirm) → cancel at the period's end, still trialing, no refund, nothing charged; the relayed update writes one `platform.subscription.cancel_set` line and one billing email, and Plan and billing says "Cancels on 21 Dec 2026" on screen; **W11** the Owner sees the portal button, a Case Officer gets 403 MISSING_PERMISSION and no button; no page errors.
All amounts are trial/test mode (US$0, no card). The walk presses no priced control; neither did qa.

Main's head aa8cca580d differs from ef63608029 only outside billing (11 files: mailbox reply/routes/adapter, `messages/send/messages.ts`, PF-19mi-2); so qa re-ran the parts it can locally on the head:

## Local, head aa8cca580d (fresh isolated copies qa_j911 :4471, qa_j912 :4472; never :4400)
| Check | Run 1 | Run 2 |
|---|---|---|
| `tests/journeys/j_91.ts` (unkeyed: W10 rule on recorded landings, W11 pass and fail; W1-W10, W12 HELD by name) | 3/3 | 3/3 |
| `tests/check_pf16_billing_emails.ts` (every change and cancel emails once; non-Owner refused, sends nothing; the test-mode portal case SKIPs here by name and is proved by the keyed run above) | 47/0 | 47/0 |
Logs: `2026-12-07-capability-R1.91/`. The first attempt stopped at "start the demo database first": the container had restarted; `cloud-setup.sh` started the cluster (attempt 2 of 3), and both runs passed.

## Clauses (clauses.tsv)
| # | Clause (P-916) | Status | Evidence |
|---|---|---|---|
| 1 | An Owner changes plan (incl. yearly) with price and timing first | confirmed | j_91 W7, W8 on Stripe test mode (both runs); 6 Dec plan-change browser twice |
| 2 | card, invoices and cancel through Stripe's hosted portal from Plan and billing (P-916) | **confirmed** | W10 opens the hosted portal from Plan and billing; W12 cancels with the portal's own controls and our side follows (line, email, "Cancels on"). Card and invoices: W3's set-up exits 0 and writes the plan prices, which it does only when Stripe reads the portal configuration back with card update, invoice history and cancel on (`stripe-setup.ts:73-75`, `:81`, `:159`, `:190`); qa did not click card or invoice controls inside Stripe's page (Stripe's own screens) |
| 3 | each change sends its email | confirmed | W9 (one per change), W12 (cancel, once); `check_pf16_billing_emails` 47/0 twice on head |
| 4 | a non-Owner refused | confirmed | W11 fail (403, no button), on GitHub and twice locally |

## Bugs: 0 Blocker · 0 Critical · 0 Major · 0 Minor. QA-878 closed (→ `history/qa-bugs-closed-2026-12-07-r191.md`).

## What qa could not test, and why
- **The keyed walk locally:** j_91 calls Stripe test mode only in walks-stripe.yml on main (environment stripe-test); this lane has no key. The GitHub runs are the proof.
- **Headed walk, 400/1024 px, 200% zoom:** no display here; W12's "Cancels on" read is at 1440 px. The Plan and billing page's sizes were walked on 6 Dec (plan-change browser).
- **Card update and invoice list inside Stripe's portal** were not clicked (Stripe's screens; enabled-ness read back from Stripe by W3).
- **Shared demo (:4400):** not reachable from the cloud copy.

## Questions for the tech lead
None.

## Suggestions
- j_91 W10 could also assert that the portal page lists "Payment method" and "Invoice history" (words on Stripe's page, nothing clicked), so clause 2's card and invoice halves are seen, not only configured. *Later · Scaffolding.*
