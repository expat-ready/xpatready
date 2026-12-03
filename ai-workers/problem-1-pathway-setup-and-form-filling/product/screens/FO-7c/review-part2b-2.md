# FO-7c2b part 1 review, round 2 (diff only): a card payment recorded from the processor's event

0 Important, 2 Nit, 0 Pre-existing

* **Read:** only `git diff cdaf9b448066971f386e728bdad3e3f3917a2e69..ad4e9da777abc300857fd7d90541df7aa886e067` (one commit, `ad4e9da77`, "review and break round 1 fixes"), REVIEW.md §6.2. Nothing outside it is raised.
* **Run** on a scratch worktree at `ad4e9da77` (Postgres :54329, scratch DBs; removed afterwards): `check_fo7c2b_card_event` 40/0, `check_fo7c_card_payments` 43/0, `check_bypass_uses` 52/0.
* **Mutations** (each reverted): the `fromOurPage` guard removed from `paid()` → "review I1 pass" FAILS (39/1); the CAD/USD filter removed from the adapter's list → the run dies on `RailNotOurs: a payment in EUR is not ours` (exit non-zero); the hook's `RailNotOurs` catch removed → "review I2 fail" FAILS (39/1). Each fix is proved by a test that fails without it.

## Round-1 findings
| # | Round 1 | Now | How |
|---|---|---|---|
| 1 | Important: the firm's own sale through the hook written down as "Refund it" | **Fixed** (root cause) | `payments.ts:41` `fromOurPage`, checked first in `paid()` (`payments.ts:68`) and `declined()`; tests "review I1 pass/fail" through the hook (nothing written for the own sale; another firm's page still written once) |
| 2 | Important: another currency → 500 on every retry; poll stops for the firm | **Fixed** (root cause) | `stripe-rail.ts`: `currencyOf` throws `RailNotOurs`; the list skips non-CAD/USD before `intentOf`; `gone()` maps a removed account to `RailAccountGone` and `resource_missing` to `RailNotOurs`; `onEvent` answers "not ours: ignored" (`payments.ts:55`); the poll also catches per intent (`poll.ts:59-65`). Tests "review I2 pass" (adapter, canned answers) and "review I2 fail" (through the hook, 200, handled once) |
| 3 | Nit: fake list shares metadata | **Fixed** | `rail.ts:130-131` copies it |
| 4 | Nit: no concurrent event + poll test | **Fixed** | "review nit 4 pass/fail": session event, poll and intent event together → one payment, one receipt, no 500 |

The breaker's fixes in the same commit were read as part of this diff: the hardened decline words (m1), the next free `card:<intent>:<n>` key under the invoice's lock so a person's key never blocks the card (m2, `money.ts:157-162`), an unreadable account's paid event written down once (m3, `payments.ts:97-104`), and the queue and bypass use renamed `client_money.card_poll` (PF-14's JobName rule; test added). No new Important.

## New findings (in this diff only)

**1. Nit: the hook's "ours" rule is looser than the poll's** (`api/src/client-money/card/payments.ts:41`). Bug class: inconsistent filter. `fromOurPage` accepts an intent that names only an `invoice_id` (no `firm_id`); `paid()` then writes the "taken ... Refund it" line for it, while the poll (`poll.ts:57`) needs both `firm_id` and a UUID `invoice_id`. A firm's own tool that sets an `invoice_id` metadata key on its sales would get a refund line per sale. Fix: treat an intent as ours only when it names a `firm_id` (card/pay.ts always sets it), as the poll does.

**2. Nit: the date cut also takes amounts in the processor's words** (`api/src/client-money/card/payments.ts:37`, `/\b\d{1,2}\s*[/.-]\s*\d{2,4}\b/`). Bug class: over-broad redaction. "12.50" or "1.000" becomes "[date removed]". Card-error messages rarely carry amounts and nothing unsafe is shown, so it only costs words. Fix, if wanted: keep `/` and `-` as date separators and drop `.`, or keep it as is and note it.

## Journey test
Not scored: still no screen in part 1 (see round 1). The reviewer's one journey score for FO-7c2b goes with part 2's check (j_61 W5).

Note for the tech lead: this shared checkout had an uncommitted change to `payments.ts` (`ev.intent ?? null` in `unread`) and an untracked `break-report-part2b-2.md` when this round finished. Neither is mine and neither is in the reviewed commit, so neither is reviewed here; a push of them after this Approve is a diff-only review of that push (REVIEW.md §6).

**Verdict: Approve.** No Important is open, and both round-1 Importants are fixed at the root with a test that fails without the fix (risky PR, REVIEW.md §5 met). This Approve covers this commit only.

Reviewer: Approve ad4e9da777abc300857fd7d90541df7aa886e067
