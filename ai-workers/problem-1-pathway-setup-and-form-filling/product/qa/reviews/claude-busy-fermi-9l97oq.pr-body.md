Title: runtime: R1.57 — FO-7c part 5: read the payment account from Stripe on the Owner's return and on "Check again"

No migration. No shared contract changed. One new staff route, `POST /api/front-office/money/payment-account/check`, in FO-7c's own controller (`agent/payment-rail:connect`, Owner only).

## Explainer
What changed: when the Owner comes back from Stripe's hosted onboarding (`?account=return`), or presses the new "Check again" button on Money › Getting paid › Card payments, the app now asks Stripe for the account's state and updates the firm's stored status right away.
Why: R1.57 (map row 57). On main the stored status changed only when Stripe sent an account event. Stripe's guidance is to check the account when the Owner returns from onboarding. Without that, j_57's W1 could not show the account going Active in a keyed run.
What could break: (1) The check uses the same rule as an account event (one shared `move()` in card/account.ts), so a change to that rule changes both paths. (2) Each check calls Stripe once. Checks of one firm that arrive together share one read, but there is no cooldown between checks sent one after another; the Stripe read happens while the firm's lock is held, as in part 1. (3) The Getting paid page's first read on `?account=return` is now the check, not the plain GET; if the check fails, the page falls back to the GET and shows the read-failed words.

## What and why
Lead 33's brief, 6 Dec: "FO-7c part 5: read the account from Stripe on return".
* **One rule, reused:** `apply()`'s body is now `move(tx, firmId, row, how, by, after)`: the rail's read through `stateFrom`, or a deauthorization; only on a change, the row update, one audit line (`payment_account.status_changed`, or `payment_account.broke` on a new break), and on a new break the email and home item to each Owner (outbox, sent after the commit). `apply()` (the event) and the new `check()` both call it. There is no second rule.
* **`check(actor)`:** the session's firm only, under the firm's advisory lock, in one transaction. No account, `NOT_CONNECTED` or `DISCONNECTED` → nothing is read (only a new sign-up reconnects a disconnected account, as `stateFrom` already says). The audit line's actor is the Owner (`staff:<id>`), detail `{ check: "owner" }`. The break email's key is `check:<firm>:<ms>`; a repeat of the same break is still stopped by `alertOn`, as for events. The answer is exactly GET's (status, the two switches, the alert).
* **Idempotent:** if Stripe reports the same state, nothing is written and no line is added.
* **Checks arriving together** (breaker Minor 1): checks of one firm that arrive while one is in flight wait for that one; each answers what that read gave, or its refusal (in this process).
* **RailAccountGone, and any other failed read** (breaker Nit 3): no change, 502 `PAYMENT_ACCOUNT_NOT_READABLE`, whose detail is the page's existing read-failed words ("Card payments could not be read just now. Nothing has changed. Try again in a minute."). No account id is answered. The server log gets `payment_account_check_gone` with the firm id.
* **Route:** no body (a field → 422, another type → 415, as the pay-link route does), `agent/payment-rail:connect`, firm from the session.
* **Page (Getting paid › Card payments):** back from Stripe, the first read is the check (one read, so an older GET answer can never land after it). "Check again" (outline button) is offered while Stripe may still change the state (Pending, Restricted), and its answer replaces the shown status. After Check again, focus goes to the status words, and a status line says "Checked with Stripe just now." plus the state, even when nothing changed (review N1, breaker Minor 2 and 3). A failed check shows the read-failed words alone, with no "Stripe now checks" line beside them, and keeps the stored status (breaker Nit 1). A server with no Stripe settings says so in words (breaker Nit 2). The return words now say "use Check again in a few minutes" instead of "reload this page".
* **j_57:** W1 calls the check. The seed stays PENDING, and the fake-rail mode is now seeded PENDING too (the SQL "ACTIVE" stand-in is gone; the copy's fake rail reads any account as charges enabled). New W1 lines: the same state changes nothing, a case officer is refused on the check (403), and another firm's Owner reaches only their own firm. Lead 33's addition: in keyed runs j_57 prints the key's own account from `GET https://api.stripe.com/v1/account` (its `acct_…` id, not a secret; the key is never printed) next to `J57_STRIPE_ACCOUNT`. If the check answers "cannot be read", j_57 prints a "Question for the tech lead" saying the key and the account are from different sandboxes. This is done in j_57.ts, so no workflow file changes and the founder does not need to merge this PR.

## Plan
1. Service: `move()` taken out of `apply()`, plus `check()` (done). 2. Route (done). 3. Page: check on return, Check again (done). 4. Scratch-database cases in `check_fo7c_card_payments.ts` (done, 53/53). 5. Browser cases in `check_fo7s2_card_browser.ts` S5 and S7 (done, 50/50). 6. j_57 W1 (done). 7. Mutations (below). 8. Reviewer and breaker on the exact head.

## Done when; stop after 3 tries on any one step
On the fake rail, a check moves PENDING → ACTIVE through the read, a case officer is refused (403), another firm is refused, and nothing changes when Stripe reports the same state, twice on fresh isolated copies; pr-suites and ci green; gate line staged; pushed.
* Fresh isolated copy 1 (`rt_check1`, :4471, `J57_RAIL=fake`): j_57 27/29. The 2 failing steps are the Stripe-only W1 and W4 lines ("part missing: test-mode proof, part 5"), as on main. Every FO-7c part 5 line passes: `R1.57 W1 (fake rail, FO-7c part 5)` PENDING → ACTIVE with one audit line by the Owner; `W1 fail` same state, no second line; `W1 fail` case officer 403 on the status and on the check; `W1 fail` another firm's Owner gets NOT_CONNECTED and firm A is untouched.
* Fresh isolated copy 2 (`rt_check2`, :4472): the same, 27/29, with the same two Stripe-only lines failing.
* Round 2 head, fresh copies 3 and 4 (`rt_check3` :4475, `rt_check4` :4476, run at the same time): 27/29 each, the same two Stripe-only lines failing, all 5 part 5 lines passing.
* `tests/check_fo7c_card_payments.ts` (scratch database, fake rail): 54 passed, 0 failed on the round 2 head (53 on round 1). Round 2 adds: five checks at once share one read; a second break found by checks sends a second email; the break makes each Owner's home item unread again. New lines: "FO-7c part 5 fail: a case officer … → 403 …; another firm's Owner checks only their own firm", "… takes no body", "… the same state: no change, no audit line", "… PENDING → ACTIVE …", "(idempotent) …", "… RailAccountGone → 502 …", "… the same break as an event …", "… a disconnected account is not read".
* `tests/check_fo7s2_card_browser.ts` on a fresh isolated copy: 53/53, exit 0 on the round 2 head (`rt_fo7s2b`, :4474; round 1 50/50). Round 2 adds: focus and the checked line, still Pending says checked, no Stripe settings in words (S5: one check on return; S7: the real check on return shows Active, Check again reads and shows Active, a failed check shows the read-failed words, no Check again with no account).

Mutation: account.ts check() never calls move -> "PENDING → ACTIVE", "same state", "idempotent", "RailAccountGone", "same break" fail (exit 1)
Mutation: account.ts move() without the same-state return -> "same state: no change, no audit line" and "(idempotent) … no second line" fail (exit 1)
Mutation: account.ts a gone account answers the view -> "RailAccountGone → 502" fails (exit 1)
Mutation: account.ts a DISCONNECTED account is read -> "a disconnected account is not read nor revived" fails (exit 1)
Mutation: account.ts no break mail from a check -> "the same break as an event … one email to each Owner" fails (exit 1)
Mutation: account.ts checks arriving together each read (no shared read) -> "five at once: one rail read" fails (exit 1)
Mutation: account.ts a constant break-email key for checks (`check:<firm>`) -> "(review N3) … a second break: one more email to each Owner" fails (exit 1)
Mutation: routes.ts the check on agent/case:read -> "a case officer … → 403" and every following part 5 line fail (exit 1)

## Review rounds
* Round 1 on 168eca2c78: reviewer Approve (0 Important; N1 focus, N2 two test lines weaker than their labels, N3 no test of the break-email key; P1 the Stripe read under the firm's lock, part 1's pattern, left for a later row). Breaker Approve (0 Blocker or Major; Minor 1 no limit on checks, Minor 2 no feedback when still Pending, Minor 3 focus lost; Nit 1 to 3). Reports: `product/screens/FO-7c/review-part5.md`, `break-report-part5.md`.
* Round 2 (9025fb7167): every finding above fixed, except P1 (pre-existing) and a cooldown between checks sent one after another (Question 1).

## Checks (this copy)
* Related suites, each exit 0: check_aud1m_case_writes, check_aud3_access, check_aud_values, check_b148_words, check_b164_no_engine_keys, check_bypass_uses, check_contract_seams, check_fo7c2b_card_event, check_fo7c2b_fake_pay_page, check_fo7c_pay_link, check_no_array_tx, check_pf19r_every_sender, check_pf19r_senders, check_pf23m_log_calls, check_qa182_no_box_words, check_stand_ins.
* `run-suites.sh --changed` chose 487 suites (shared files), so per `/next` §4 I ran only the suites of the touched files; the PR's check runs the rest.
* `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0 (exit 0). `count-any.mjs`: 413 = base 413. Web `tsc --noEmit`: clean.

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, qa/BUGS.md, the 47 open PRs and main's code (`readAccount`, `account=return`, `Check again`, `payment-account/check`); none. Main reads the account only inside the event handler (card/account.ts apply).
Docs read: none (no new library API; `rail.readAccount` is FO-7c part 1's port; Stripe's GET /v1/account is called in j_57 only, by plain fetch).

## On the demo
:4400 → sign in as the Owner → Money › Settings › Getting paid › Card payments. With a Pending account, "Check again" is next to "Continue set-up". After Stripe onboarding the page reads the account by itself.

## Cost and context
US$0: fake rail, live AI off, no Stripe call in CI. After merge the desk dispatches walks-stripe.yml (j_57 against acct_1UjSRVHcKzK7qc7x). The run log will show the key's own account, expected acct_1UbvT1HcKzI5jQfN, so a mismatch is visible at once. Context about 40%.

## Questions
1. Question for the tech lead: should Check again have a per-firm cooldown (for example 5 s, Sample) between checks sent one after another? Checks arriving together already share one read. My recommendation: not now. The button is Owner-only and Stripe allows 100 reads a second; a later row could add it together with P1 (the read under the lock).
2. If the keyed walk answers "cannot be read", the key and the connected account are from different sandboxes: j_57 prints both ids and a Question for the tech lead.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSoYH2g4kueamu2MDw
