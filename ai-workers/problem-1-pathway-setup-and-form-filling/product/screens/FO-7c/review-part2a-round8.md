# FO-7c part 2a (FO-7c is the front-office card-payments row): fresh reviewer, round 8, a review of the whole head

PR #3633 · branch `claude/eloquent-goodall-y7jjmw` · head `a68a1955300e3e12b1d65b8c52e268cd55599aa7` · R1.61 / R1.57 (Release 1 capabilities: getting paid)
Scope: all of `git diff origin/main...a68a19553` (25 files), read under root `REVIEW.md` §6 as a fresh reviewer. Risky PR (money, a public door): `REVIEW.md` §5 applies.

**0 Important, 2 Nit, 0 Pre-existing**

## What I checked against the tech lead's settled rules
| Rule | Where it holds | Proof |
|---|---|---|
| Full amount only (AG-6-14 r2, the team's agent-side requirement) | `pay.ts:176` asks for `v.dueMinor` read in a repeatable-read snapshot (`pay.ts:170-173`); `routes.ts:304` takes the strict empty body `strict({})` | Test lines "exactly the amount due", "after 400.00 paid … exactly the 600.00" pass |
| Link can't be guessed, works with no sign-in, only its SHA-256 is stored, a new link replaces the old one, a settled link stops working | `pay.ts:91` (32 random bytes, firm id first), `:100` (only `sha(token)` is written), `:115` (looks up by hash, in the token's firm only), `:118` (`notPayable` means the one 404) | "replaces the old one", "once paid in full … same not-found", "forged firm-first token" pass |
| Account down or refused: the offline details or contact line, never a 500, never another account (AG-16-17) | `pay.ts:126-130` (the firm's own row, ACTIVE with charges on), `:179-183` (rail refused or account gone means offline); `stripe-rail.ts` maps every StripeError to RailRefused or RailAccountGone | The DW8 lines (PENDING, RESTRICTED, DISCONNECTED, account gone, refused, Stripe 500/401) all pass |
| SECURITY_LOCK firm: staff get PF-27's 401 FIRM_LOCKED (PF-27, the firm security lock); clients get neutral words | The firm guard runs before `makeLink`. On the door: `pay.ts:134`, `:165` (NOT_AVAILABLE, no word "lock") | Both lines pass |
| C5 scope (case visibility) before any write | `pay.ts:90` scope read, then `:93` `invoiceInScope` is the first statement in the transaction, before the `for update` and the update at `:100` | "outside the caller's C5 scope → the same 404; link unchanged" passes |
| GET creates nothing | `read` only reads; `cardAccount` and `offline` are reads | DW11 "GET twice creates … nothing" passes |
| No Stripe key used; fake rail only in tests | `features/client-money-card.ts:425-431`: with no key, `notReady` is set, so `cardAccount` returns null (`pay.ts:127`) and the fake is never offered as a card | Read in the code; the suite never constructs `StripeCardRail` with a key, only a stand-in fetch |

## The newest commit a68a19553: 409 DEPOSIT (P-567 (3), founder decision: card money only into operating)
This is right and it is complete.
* **Staff route:** `notPayable` (`pay.ts:69`) refuses `v.deposit` with 409 DEPOSIT inside the locked transaction, after the C5 check and before the hash write (`pay.ts:98`). The test (`check_fo7c_pay_link.ts:110-112`) seeds an issued deposit invoice and a twin that is not a deposit. It shows 409 with no hash stored, then 200. Without the change it fails: the deposit invoice would get its link.
* **Public door, GET and POST session:** both go through `open`, which runs `notPayable` (`pay.ts:118`). The session runs it again on its snapshot (`pay.ts:174`). A deposit invoice holding a hash would therefore answer the one not-found and never reach `createHostedPayment`.
* **Can a deposit invoice end up holding a hash some other way?** No. The only writer of `pay_link_token_hash` on `money_invoice` is `pay.ts:100` (grep of `api/src` and the migrations). `deposit` is set once when the draft is made (`drafts.ts:89-90`). The database refuses any later change (`20261125140000_client-money__fo7w1_invoice_from_retainer/migration.sql:28-29`, trigger `money_invoice_deposit_fixed`), so an invoice can't take a link and become a deposit afterwards. A trust request (the other deposit carrier) is another table, and the door never reads it. Its id is the one 404 on the staff route (test line 105).
* No other card path exists in this diff. Part 2b (recording) and part 3 (refunds) are outside it.

## Findings
**Nit 1: deposit, test proves nothing at the door.** `check_fo7c_pay_link.ts:110-112` proves the refusal on the staff route only. The door's half (`pay.ts:118`, `:174` for a deposit) has no test. That state can't be reached today (see above), so this is a Nit, not a claim left unproved. Fix: seed a deposit row's hash by SQL as the owner, then assert that GET and POST `/api/public/pay/:token` answer the one 404 and that no `createHostedPayment` call appears.

**Nit 2: list window wider than the page life.** `stripe-rail.ts:68` lists every open Checkout session from the last 25 hours on the firm's account, auto-paging on each click. A page here lives at most 41 minutes (`pay.ts:40-41`). On a firm with other Stripe traffic, the window makes each click slower for no gain. Fix: `gte: now − 1 h` (or the page's own life plus a margin).

Round 4's Nit 1 (`rail.ts:36-38`, the stacked doc lines) and Nit 2 ("at most 3 waiting" counts the running click) are still open. They are not raised again (`REVIEW.md` §4).

## Tests run (this head, Postgres on 127.0.0.1:54329; the demo on :4400 was not touched)
* `tsx studio/tests/check_fo7c_pay_link.ts`: **46 passed, 0 failed**.
* `tsx studio/tests/check_fo7c_card_payments.ts`: **43 passed, 0 failed** (the controller count is now 4).
* `tsc --noEmit -p studio/api/tsconfig.json`: exit 0.
* Not run here: `check_forms_qa53.ts` and `check_pf28_inputs.ts` part (b). Each needs a running copy (fetch failed, and ":4487 not answering"); CI runs them. The PF-28 (input-sweep) exception 23 → 24 cites Lead 7's acceptance on #3633.

## Journey score (reviewer, the one score for this check): 8.0/10, pass (8 or more, no 0)
This part has no screen: the client's page is FO-7s2 part 2, and j_57 has its own PR. So the walk is at the API level, through the suite's own journeys and the break pass above. No browser walk, and no separate journey-test report: by instruction this file is the only one written.
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | ½ | Staff make the link; the client gets the right page or the offline details. The client-side page is not built yet |
| Next step obvious | ½ | Waits on the page |
| Plain words | 1 | LINK_NOT_WORKING, CARD_DOWN, DEPOSIT and NOT_AVAILABLE are plain, and the neutral words say nothing about the lock |
| Feedback and state | 1 | A failed expire still answers the page; 429 when too many tries; no transaction left to time out |
| Correct data | 1 | Exact amount, currency, account and metadata (the Stripe adapter's request is tested) |
| Error recovery | 1 | Every rail failure gives the offline answer, never a 500 |
| Accessibility and screen sizes | ½ | No page |
| Speed | 1 | A staff payment during a slow Stripe click is not held up; one click at a time per invoice |
| Visual quality | ½ | No page |
| Trust and sources | 1 | A guess tells nothing; only the hash is stored; no-store and no-referrer headers; "Unconfirmed: no counsel" on the legal reading |
To raise it: the four ½ scores come with FO-7s2 part 2's page.

**Not checked:** a real Stripe test-mode call (part 5); several API instances (accepted residual); the PF-28 live sweep and QA-53's live scan (they need a running copy); a page paid seconds before an offline payment lands (accepted residual, part 2b's "extra").

Fresh reviewer: Approve a68a1955300e3e12b1d65b8c52e268cd55599aa7
