runtime: R1.61 — QA-816 fix: the signing link is bound to its invoice on its first TO_PAY answer (used after an offline payment)

**What and why.** QA-816 (Major, money; R1.61 "Sign and pay by single-use link"). qa found it on #4616 (`tests/qa/check_r161_pay_states.ts` S10). Lead 18 ruled the fix on #4616 (07:06Z, 2 Dec, decision A573).

The bug: a signing link was bound to its invoice only on the first **card** Pay. A firm without the card (every lane copy too) never bound it. So once the client paid by hand, the way the offline words ask, the same link moved on to the client's **next** invoice. With one invoice it said plain "signed", never "used".

The fix: the link is bound to its invoice on its **first TO_PAY answer**. An invoice paid by hand now leaves the link USED, and it never moves on to the next invoice. No schema change.

**What changes**
* `client-money/card/pay.ts`
  * New `CardPay.bindSigned`. The door calls it just before it answers TO_PAY. It binds that invoice exactly as `signedLink` already did (`signing_signer_id` plus the link's own derived pay token, only where still unbound, one audit line by `system:signing-door`), then reads the step again. It never throws for a race or a refusal (another link took the invoice, it changed, the firm stopped taking payment): nothing is bound and the step is read once more (at most one more try).
  * The bind transaction is moved out of `signedLink` into `bindOnce`, unchanged; `signedLink` and `bindSigned` share it. `signedStep`'s TO_PAY carries `bound`.
* `front-office/signing/door.ts`: `payStep` binds only on a TO_PAY answer that is not past the link's expiry. An expired, unsigned, ended or nothing-to-pay link binds nothing. `PayStep` gains `bindSigned`. The door still never reads `money_*`.

**Plan.** (1) a fail test for S10's steps in the row's own suite, (2) bind on the first TO_PAY answer, (3) re-state the FO-6j asserts that encoded the old "binds nothing until Pay", (4) reviewer + breaker (money), (5) label.

**Round 2** (`bdd2d306e`; round 1 reviewed and broke `d29e0161b`, both Changes):
* **Breaker M1** (a read ended a staff pay link already emailed): the first TO_PAY answer now **keeps** a pay link staff made. It writes only `signing_signer_id`, with an `invoice.signing_link_bound` audit line ("the firm's pay link for it keeps working"). REPLACED now means staff made a pay link **after** the binding: the invoice's last pay-link audit line is a staff `invoice.pay_link_made`. That follows `account.ts`'s own pattern of reading its audit line instead of a column. Only the client's own card Pay takes the link over, as before this PR (audited "the earlier link stops working").
* **Reviewer I1** (an invoice held by a link whose request ended stayed held): the door answers which signers' links have ended (`freeOf`: the request updated, withdrawn, declined or signed offline, or past its expiry). Client money treats an unpaid invoice held by such a link as free for the same client's new signed link, and rebinds it only from that exact signer ("taken from a signing link whose request ended"). Client money still never reads `fo_*`, and the door never reads `money_*`.
* **Breaker m1 / reviewer N1**: a Pay binds only when the offer equals the invoice the page showed.
* **Reviewer N2**: the LINK_USED assert checks its words again. **N3**: a bind failure other than a refusal or race is logged (`signing_link_bind_failed`) and the GET answers the unbound step, so the page still loads (not tested: no seam to inject a database failure).
* **Reviewer I2, I3**: tests for the staff link, and qa's `check_r161_pay_states.ts` S3 and S10 re-stated (now on main via #4616): S3 asserts the binding at the first answer and that the Pay writes nothing; S10 asserts USED and no next invoice.

**Judgement calls (for the reviewer, the breaker and the Lead)**
1. "Bound" without a staff link means what it meant on Pay: `signing_signer_id` **and** the link's own pay token, one audit line. With a staff link it means `signing_signer_id` only, and the staff link keeps working (round 2).
2. The door's GET now writes once: a single bind, then nothing on later reads, only for a signed, live request and the invoice the client is shown. A scanner that runs the page's script binds the same invoice the client would see. Nothing is charged.
3. Break M4's CHANGED still holds: Pay naming another invoice than the page showed → 409 CHANGED. "The shown invoice paid meanwhile" now answers LINK_USED, because it was bound when shown.
4. After merge every viewed signed link on a copy without the card is bound at once (the reviewer's note): that is the ruling's intent.

**Done when** (stop after 3 tries at any red step, then ask the tech lead):
* QA-816: S10 of `tests/qa/check_r161_pay_states.ts` passes on this branch's isolated copy: the link is bound on its first TO_PAY answer; after an offline payment it is USED and does not move on to the next invoice. Proven in the row's suite `tests/check_fo6j_sign_then_pay.ts` R7 (pass and fail lines labelled "QA-816"), and by qa's own check run on the branch's copy (results below).
* The reviewer and the breaker Approve this head; labelled `review: approved`.

Mutation: the door's bind call removed (`payStep` never calls `bindSigned`) -> check_fo6j_sign_then_pay fails "QA-816 R7 pass: the invoice paid by hand … answers USED", "QA-816 R7 fail: the used link never moves to the client's next invoice" and 9 more (38/11, exit 1)
Mutation: the expiry guard before the bind removed -> check_fo6j_sign_then_pay fails "QA-816 R7 fail: a signed link past its expiry answers EXPIRED and binds nothing" (48/1, exit 1)
Mutation: main's pay.ts and door.ts (the fix reverted whole) -> check_fo6j_sign_then_pay fails the same 11 lines (38/11, exit 1)
Mutation: round 2's keep removed (the first read overwrites a staff pay link) -> check_fo6j_sign_then_pay fails "#4662 break M1 pass: … the staff pay link sent before keeps working" and "#4662 break M1 fail (no card, firm B)" (56/2, exit 1)
Mutation: round 2's `freeOf` ignored (an ended link's invoice stays held) -> check_fo6j_sign_then_pay fails "#4662 review I1 pass: the agreement updated and re-signed, the new link … binds the invoice" (57/1, exit 1)
Mutation: round 2's shown-number guard removed from the Pay's bind -> check_fo6j_sign_then_pay fails "#4662 break m1 fail: on a link never read, Pay naming an invoice it was not shown … nothing is bound" (57/1, exit 1)

Rules settled: QA-816's fix by Lead 18 on #4616 (07:06Z, 2 Dec; A573): bind on the first TO_PAY answer, "used" after an offline payment. FO-6j's rules otherwise unchanged: one invoice per link (#4556 break M2, M3, m1), Pay names the shown invoice (break M4), no money on a locked firm (P-607, break m4), offline words without the card (AG-6-49, break m5), never a deposit (P-567 (3)).

Checks changed: 13 FO-6j asserts re-stated because they encoded the bug: "reading the link writes nothing" (R1), "Pay with no card binds nothing" (break m5, and the browser suite's P1), "nothing bound" on a locked firm (break m4) and firm B's stored pay links (R5) now expect the one binding made at the link's first TO_PAY answer and nothing more; break M4's "shown invoice paid meanwhile" now answers LINK_USED (it was bound when shown), and CHANGED keeps its own pass and fail (Pay naming another invoice). No suite left the run.

**Checks and results** (head bdd2d306e: the fix, origin/main merged in at the founder desk's ask on 3 Dec (main touched none of this PR's files), then round 2)
* `tsx tests/check_fo6j_sign_then_pay.ts`: 58/0, exit 0 (main's code: 38/11)
* `check_fo7c_pay_link` 52/0 · `check_fo7c_card_payments` 43/0 · `check_fo6_signing_api` 71/0 · `check_fo5d_decline_withdraw` 41/0: each exit 0
* Isolated copy `runtime_qa816` :4481 (fresh database, PLATFORM_IDENTITY=local, live AI off, no Stripe key): qa's `tests/qa/check_r161_pay_states.ts` **22/0, exit 0** (S10 now asserts USED) · `check_fo6j_pay_step_browser.ts` 40/0 · `check_fo6_door.ts` 42/0: each exit 0
* `tools/typecheck.mjs` (CI's type check, NODE_OPTIONS 12288 as ci.yml): exit 0, no new type errors (15 known). Plain `tsc` at 8 GB runs out of heap on today's main (ci.yml's own 24 Nov note), not a code error.
* eslint on the 4 changed files: exit 0 · `graph.mjs --check`: exit 0 · `count-any.mjs`: 415 = base · `module-cards.py pr`: exit 0
* `run-suites.sh --changed` selects every suite (a shared path), so only the touched files' suites ran here; the PR's own check runs the rest.

**Before and after** (the client's view, no card): before, after the invoice was paid by hand the same link showed "Pay CAD 90.00" for INV-0005, an invoice it had never shown. After, it shows "This link has been used: the agreement is signed and nothing is left to pay on its invoice." with nothing to press. No new screen; the page's states are FO-6j's.

**On the demo:** after merge, at :4400, for a client with two issued invoices: sign the link, open it (it shows the first invoice), record that invoice paid by e-transfer as staff, open the link again: it says "used", never the second invoice.

**Cost:** US$0. Live AI off; live payments off (fake rail, no Stripe call). Context share: one runtime lane.

**For qa:** `check_r161_pay_states.ts` (merged with #4616) is changed here, only where this fix makes it assert the old behaviour: S3 now checks the binding at the first answer and that the Pay writes nothing; S10 asserts USED and no next invoice (it only printed INFO).

**Explainer**
What changed: a signed link now holds on to the invoice it first shows. If that invoice is paid any way, card or by hand, the link says "used".
Why: before, a link paid by hand moved on to the client's next invoice and asked for money it had never shown (QA-816, a Major money bug).
What could break: a pay link staff made for that same invoice before the client opened the signed link stops working at that first opening, not at the first card Pay (audited).

**Money PR:** the breaker runs; the Lead reads the diff before the label (P-423).

**Questions**
* None blocking. The qa S3 note above is for the qa lane.

Docs read: none (no new library API).

Card: `client-money/MODULE.rows/QA-816.md` and `front-office/MODULE.rows/QA-816.md` (P-712); no frozen line touched.

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, qa/BUGS.md on main, open PRs (titles: QA-816, R1.61, FO-6j, FO-7c, sign/pay) and main's code (`signedStep`, `signing_signer_id`, "first TO_PAY"): none. QA-816 is logged in open qa PR #4616 (not on main); #3177 is an older J-61 challenge.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJpBNFaDtmAHYtw2Rke

---
_Generated by [Claude Code](https://claude.ai/code)_

## Follow-up row
| Row | Area | What | Done when | Source · waits on · decisions |
|---|---|---|---|---|
| QA-816b | runtime (money: which pay link is newest; R1.61) | **A signed link decides "kept staff link" versus "a newer staff link" (REPLACED) by comparing hashes, never by sorting audit lines by time (#4662 reviewer N4, breaker m1 round 2).** On main after #4662, `card/pay.ts` `lastLinkLine` orders `invoice.pay_link_made` / `invoice.signing_link_bound` audit lines by `at`, which is the transaction's start time (`audit_event.at` default `now()`); `makeLink` opens its transaction before it takes the invoice row lock, so a first-read binding and a staff pay link landing within about one round trip can sort in the wrong order: the signing link then answers TO_PAY instead of REPLACED, and a later card Pay by the client ends the staff's newest link (audited; the money still goes to the right invoice). Not reproduced (100 trials). **Fix (no migration):** the `invoice.signing_link_bound` line stores the kept pay link's hash in its `detail` (`keptHash`); `keptAtBind` becomes "the invoice's stored `pay_link_token_hash` equals the `keptHash` of this link's binding line", and `staffLink` likewise compares hashes; no read orders by `at`. **Touch:** `api/src/client-money/card/pay.ts`, `tests/check_fo6j_sign_then_pay.ts`, `api/src/client-money/MODULE.rows/QA-816b.md` | Tested with a pass and a fail each in `tests/check_fo6j_sign_then_pay.ts`: • a staff pay link kept at the first read keeps the signing link TO_PAY, and the staff link works; • a staff pay link made after the binding answers REPLACED even when its audit line's `at` is set earlier than the binding line's (the test writes `at` by SQL to force the bad order); • the client's card Pay takes over only a kept link, never a newer one; • the audit detail carries the hash only, never a token. The FO-6j and qa R1.61 suites stay green | **Source:** #4662 round 2 (reviewer N4, breaker m1) · **Duplicate check:** none on main (BACKLOG*.md, qa/BUGS.md: "lastLinkLine", "keptHash") · **waits on:** #4662 merged · **decisions:** QA-816 ruling (Lead 18 on #4616), #4662 round 2 · reviewer and breaker (money) · **size:** 1 PR (~120 lines) |
