# FO-7c2b part 2 (the copy's own fake card pay page): review

## Round 2

Reviewed: `claude/runtime-fo7c2b-pay` at **ed22f8ae28420a91d68af49b6252fdcfeca1c947**. Diff only: `git diff 9bd4c870a..ed22f8ae2` (P-277, P-293), 12 files. Round 1's full report (Changes on 9bd4c870a) is this file as committed at ed22f8ae2 (git history). Risky PR (money, a public route): REVIEW.md §5 applies. Every round 1 Important is fixed (LR-133).

**0 Important, 1 Nit, 0 Pre-existing** (new in this round). Round 1's I1, I2, N1, N2, N3 and P1 are all fixed (status below).

### Round 1 findings: status
* **I1 (Important): fixed (root cause).** `card/account.ts:38` adds `AccountPorts.onboardNotReady`, and `onboard` calls `ready(notReady ?? onboardNotReady)` (`:75`). `receive` still calls `ready()` on `notReady` alone (`:119`), so on `local` the hook verifies and onboarding is the plain 503. `features/client-money-card.ts:49` sets `onboardNotReady: NOT_SET` on local, `:51` on test and production, and `:44` sets null with Stripe; `:90-91` passes it to `PaymentAccounts`. `CardPay` is unchanged. Part 1's check (`tests/check_fo7c_card_payments.ts:216-224`) now proves both sides. On local, onboarding is 503 and the hook gives 400 SIGNATURE for another secret. On test, both give 503. The 503 names no setting, and the log line appears once per service (2). Run here: **43/43** (41/43 at 9bd4c870a). The PR body lists the mutation "onboardNotReady null on local", which fails both checks. I read it, but did not rerun it (no code changes in review).
* **I2 (Important): fixed.** `qa/reviews/claude-runtime-fo7c2b-pay.pr-body.md:10` names the :4400 demo (`start.sh` sets local), the card offered for an ACTIVE account, and onboarding still 503. `:68` gives a true "On the demo:" line.
* **N1 (Nit) / breaker m1: fixed.** `card/rail.ts` `pageEvent` captures the intent's status, failure and paid time, and returns `undo()`. `card/fake-pay-page.ts:97` calls it on a non-2xx or thrown hook call, and the 502 now says "No test card was charged and nothing was recorded. Go back and try again." Tests `tests/check_fo7c2b_fake_pay_page.ts:137` and `:140` pass. After the 502 the intent is not succeeded, so the poll finds nothing, and the page is still open; a retry records exactly one payment. One edge is left: Nit N4 below.
* **N2 (Nit): fixed.** `card/fake-pay-page.ts:56` `gone(res)` gives an HTML 404 with the page headers and the words "This test payment page does not work. It may already be paid, declined or expired." All four 404 paths use it (`:75`, `:88`, and through `fake()` returning null on any environment other than local). `problem` is no longer imported. The tests read the words, `text/html` and no-store.
* **N3 (Nit): fixed.** `read()` now keeps the content-type, cache-control and CSP headers. `:110` asserts `text/html`, `no-store`, `default-src 'none'` and `frame-ancestors 'none'` on the GET. The 303 check asserts no-store and the CSP.
* **P1 (Pre-existing): fixed as written.** `tests/journeys/j_61.ts:65` `REFUSED` now includes `has been used`, and the W6/W7 page checks pass. The two W6/W7 API checks still fail, for another reason: a timing problem in the journey script, outside this diff (see the journey report). Not raised as a finding.
* **Breaker M1 / m2: fixed.** `card/rail.ts:145`: when `payBase` is set (local copies only), the ids are `cs_fake_<n>r<24 hex>` and `pi_Fake<n>r<24 hex>`, with 96 random bits from `randomBytes(12)`. Tests and other rails without `payBase` keep `cs_fake_<n>` (`check_fo7c_pay_link.ts`, `check_fo7c2b_card_event.ts:125` still green). `SESSION` (`fake-pay-page.ts:37`) requires the random part. Tests `:118` (a guessed id or the bare counter gives the 404) and `:148` (two fresh rails never share an id) pass.
* **Breaker n1: fixed.** The form actions are absolute (`fake-pay-page.ts:58-59`, `/${FAKE_PAY_ROUTE}/<id>/pay|decline`), and `id` is escaped. Test `:114` opens the page with a trailing slash.
* **Breaker n2: fixed.** `AbortSignal.timeout(HOOK_MS)` with 10 s (Sample, `fake-pay-page.ts:38,93`). A timeout counts as not delivered, so the 502 and undo apply.
* **Question (guessable ids, round 1): answered** by M1/m2. No register row is needed.

### New in this round

**N4 (Nit). After a hook timeout, the page undoes the card although the hook may still record the payment.** Bug class: the message can be untrue in a rare timeout.
`card/fake-pay-page.ts:93,97`: `AbortSignal.timeout` stops only the page's wait. The hook request on the same server keeps running and may commit the payment after 10 s. The page then calls `undo()` and says "nothing was recorded". The money stays safe: a retry sends the same intent id, and `recordCard` reads it as a replay (`card/payments.ts:79`), so there is no second payment. The poll also finds nothing to add. Only the words can be wrong, and only on a loopback call slower than 10 s.
Fix (optional): on a timeout (`AbortError`/`TimeoutError`) do not undo, and say "The test payment may still be recorded; open the invoice's pay link to see." Or keep `undo` for a non-2xx answer only.

### Checks run here (ed22f8ae2)
* `check_fo7c2b_fake_pay_page.ts` **22 passed, 0 failed**.
* `check_fo7c_card_payments.ts` **43 passed, 0 failed** (I1).
* `check_fo7c2b_card_event.ts` **53 passed, 0 failed**.
* j_61 on an isolated copy (:4432) gave **18/20** (round 1: 16/20). W5 passes. The two W6/W7 API checks fail on the journey script's inbox-count timing.
* Mutations: read in the PR body (`:28-33`), not rerun.

Note: at 10:47 UTC, after the runs above, the shared working tree had uncommitted edits by another session. They change `card/rail.ts` (`undo` only while the intent is as the event left it) and `check_fo7c2b_fake_pay_page.ts` (breaker round 2 r2-m1/r2-m2, new 502 words). They overlap N4. The suite counts above (22) are for ed22f8ae2's content. Those edits are not reviewed here; once pushed, they are a diff-only review of that push (P-293).

### Journey score (reviewer): 8.5/10
Report: `product/screens/FO-7c2b/journey-test-reviewer-2026-12-03-round2.md`. Plain words, feedback and recovery are now full marks (N1, N2). Half marks remain for accessibility and sizes (axe and widths not run), speed (not timed) and visual quality (no screenshots).

Reviewer: Approve ed22f8ae28420a91d68af49b6252fdcfeca1c947

**Verdict: Approve** at ed22f8ae28420a91d68af49b6252fdcfeca1c947. There is no open Important, and every round 1 Important is fixed. N4 is optional.

## Round 3 (diff only, P-293): ed22f8ae2..e4ab93519

0 Important, 0 Nit, 0 Pre-existing.

Read only `git diff ed22f8ae2..e4ab93519 -- '*.ts'` and the PR body's changes.

* **r2-m1 and N4 (fixed, root cause of the untrue words):** `fake-pay-page.ts:97` the 502 now says "This copy did not confirm the test payment. Open the invoice's pay link to see whether it was paid ..."; it claims nothing, so it is true whether the hook failed before or after recording, or timed out. The new test ("a hook that records and then fails") proves one payment, a settled door (404) and a second Pay that does not record twice; the old test now also refuses the old words.
* **r2-m2 (fixed, root cause):** `rail.ts:185` the undo runs only while status, failure and paid are as this event set them (`set`, declared at `rail.ts:196` before `undo` can be called, so no temporal-dead-zone risk). Identity compare on `failure` and `paid` errs safe: any later event (a Pay, or another Decline with its own failure object) makes the undo a no-op. Test "a late Decline's undo after a Pay keeps the payment" covers it.
* Nothing new outside these fixes. Note, not a finding: a hook that records and then fails still runs its own undo, so the fake intent goes back to unpaid while the ledger has the payment; the door is settled and a second Pay is a replay (the new test accepts 303 or 404), so no double charge and no money risk on the local copy only.
* `npx tsx --tsconfig api/tsconfig.json tests/check_fo7c2b_fake_pay_page.ts`: 24 passed, 0 failed.

**Verdict: Approve** on e4ab935190882729237725620cf784587195c601.

## Round 4 (diff only, P-293): e4ab93519..f06d2af98

0 Important, 0 Nit, 0 Pre-existing.

Read only `git diff e4ab93519..f06d2af98`.

* **CI fix, PF-23m (log-call scan) (fixed, root cause):** `card/account.ts:66-68` the parameter is renamed to `reason` and the log call is `{ why: reason }`; same behaviour (once per process, then the 503), no value beyond the fixed reason reaches the log. `check_pf23m_log_calls.ts` 15 passed, 0 failed.
* **j_61 W6/W7 (fixed, root cause of the flaky count):** `tests/journeys/j_61.ts:232` counts only mails whose subject says "code" and whose body has six digits. The signing code mail (`signing/link-mail.ts:53-54`, `Your code to sign with <firm>` / `Your one-time code is <6 digits>`, `door-code.ts:53`) always matches, so a new code sent at W6 or W7 still raises the count and fails the check; the card receipt (`invoices/money.ts:362`, `Receipt <n> for invoice <n>`) never matches, so its outbox timing no longer matters. W6/W7 still prove "no new signing code", together with the code door's own status (`code6`/`code7` >= 400).
* **Copilot, event id (fixed, root cause):** `card/rail.ts:179` the fake page's event id gains 96 random bits (`randomBytes` already imported, `rail.ts:7`); it still fits `EventEnvelope`'s `^evt_[A-Za-z0-9_]{1,250}$` (`rail.ts:73`). The new test in `check_fo7c2b_fake_pay_page.ts:163-165` fails without the random part. The Copilot answers file matches the change.
* `npx tsx --tsconfig api/tsconfig.json tests/check_fo7c2b_fake_pay_page.ts`: 25 passed, 0 failed.
* Journey score: 8.5/10, unchanged from round 2 (no screen change in this diff; the j_61 change is test-only).

Reviewer: Approve f06d2af989b75b43837df140302953b88061c356

**Verdict: Approve** on f06d2af989b75b43837df140302953b88061c356.

## Round 5 (diff only, P-293): 89cc8e2fd..e92f33933

0 Important, 1 Nit, 0 Pre-existing.

Read only `git diff 89cc8e2fd..e92f33933` (merge queue shard 11: QA-53 and QA-65 did not name the fake pay page). Not re-run (the builder's isolated run: 53/53).

* **REVIEWED entry (accurate):** `tests/check_forms_qa53.ts:68` `/api/public/fake-rail/pay/:id` "open" matches the controller (`api/src/client-money/card/fake-pay-page.ts:61,71`, `@OpenRead` on `@Get(":id")`). Each claim holds: registered on local only (`features/client-money-card.ts:88`), start refused elsewhere (`fake-pay-page.ts:31-33,65`), session id a counter plus 96 random bits (`card/rail.ts:145`, `randomBytes(12)`, checked by `SESSION` at `fake-pay-page.ts:38`), any other id the one 404 (`gone()`, `:72-73`), the read writes nothing.
* **PUBLIC_WRITES (accurate, sorted):** `check_forms_qa53.ts:81` gains `/api/public/fake-rail/pay/:id/decline` and `/:id/pay` (`fake-pay-page.ts:78,81`), placed between `consultation-agreements/open` and `firms/...` ("c" < "fa" < "fi"; "decline" < "pay"), so `publicWrites.sort()` still equals the list.
* **route-sweep ALLOW (accurate):** `tools/safety/route-sweep.ts:61-62` names both POSTs; the reason ("local copies only: its random session id is the key") is true for the same lines above.
* **New 404 check (proves a 404):** `check_forms_qa53.ts:263-264` posts Pay and Decline with `cs_fake_1r` + 24 zeros, which passes `SESSION`, so the request reaches `pageEvent`; the isolated copy runs with `PLATFORM_ENVIRONMENT=local` (`tools/isolated.sh:90`) and no processor key, so the page is registered and the fake bound. No such session exists, so `act()` returns `gone()` before any hook call: 404, no change.
  1. **Nit (weak assertion, test):** `check_forms_qa53.ts:264` asks only the status. A copy where the page was not registered would also answer 404 (Nest's own), so this line alone does not tell the page's 404 from a missing route. It matches the sign-fake check above it (`:261`), and `check_fo7c2b_fake_pay_page.ts:177` already asks the page's own 404 for an unknown id. Fix if wanted: also check that the body contains "This test payment page does not work". Not blocking.
* PR body line (`qa/reviews/claude-runtime-fo7c2b-pay.pr-body.md:67`) matches the change.
* Journey score: 8.5/10, unchanged (test and safety-list change only, no screen change).

Reviewer: Approve e92f339331c22b3c1b2ae8bea962856c6b07ad18

**Verdict: Approve** on e92f339331c22b3c1b2ae8bea962856c6b07ad18.
