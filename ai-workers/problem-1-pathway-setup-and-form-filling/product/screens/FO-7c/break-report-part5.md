# FO-7c part 5: break report (R1.57, the account read on the Owner's return / "Check again")

Head `168eca2c78c52ddac154fb32f8f25f213323df50` (branch `claude/busy-fermi-9l97oq`, base `7312709e44`). Breaker, 6 Dec.
The copy: isolated `brk5`, PLATFORM_IDENTITY=local, fake card rail (`anyAccount`). It ran on :4497. :4481 was taken
over mid-run by another lane's `rv57` copy (same port), so the first run was repeated on :4497. Copy stopped at the end.
Paths are under `prototype/studio/`.

## Findings

**No Blocker. No Major.**

**Minor 1: no limit on checks, and each one holds a pooled DB connection while it waits for the firm's lock and then for
Stripe.** `api/src/client-money/card/account.ts:198-208`: `check()` runs `mailReady` (its own transaction), then opens a
transaction, takes `pg_advisory_xact_lock(firm)` and calls `rail.readAccount` (network) while holding it. There is no
per-firm or per-session limit (`routes.ts:31-32`). Repro: Owner token for sample-firm, 300 parallel
`POST /api/front-office/money/payment-account/check`. All 300 answered 200 and only one audit line was written (correct),
but another firm's `GET /payment-account` slowed from 0.024 s to 1.56 s during the flood, even with the fake rail
answering at once. With real Stripe (hundreds of ms per read, done one after another under the lock) the queued checks hold
pool connections up to the 30 s transaction timeout. The reads also count against the platform's single Stripe rate limit,
which every firm's pay links share. So one firm's Owner, or a script with their token, can slow every firm. The button's
own one-at-a-time guard does not stop this. The webhook `handle()` uses the same pattern, but Stripe paces that door; this
one the user drives. Suggest a short per-firm cooldown, or reading the rail before the lock and applying it under the lock.

**Minor 2: pressing "Check again" while Stripe still says Pending gives no feedback.** `web/.../card-payments/section.tsx:46`:
`setQueryData` with the same answer re-renders nothing. The button shows busy and then returns, with no "Still being
checked" and no announcement. The "Stripe now checks your details" line shows only on `?account=return`
(`contract.ts backWords`). The Owner cannot tell whether the check ran. Repro: seed PENDING with a rail that reports charges
off (or stub the check with a PENDING answer), open Getting paid, press Check again: the page is unchanged.

**Minor 3 (keyboard): focus is lost when the check succeeds.** `section.tsx:96`: the button is shown only while
`checkable(a.status)`. When a check moves PENDING to ACTIVE, the focused button is removed and focus falls to `<body>`.
A keyboard or screen-reader user loses their place, and the new "Clients can pay invoices by card" words (`data-card-words`,
no live region when not broken) are not announced. The page's own refusal path moves focus on purpose (FO-7s2 review m2);
this path does not. Repro: Tab to Check again on a seeded PENDING account (local rail), press Enter, then check
`document.activeElement`.

**Nit 1: two messages that disagree on a failed return check.** When the check on `?account=return` fails, the page shows
both "Back from Stripe. Stripe now checks your details; use Check again…" and "Card payments could not be read just now.
Nothing has changed." (see S7 output in `tests/check_fo7s2_card_browser.ts`, step "a check Stripe cannot answer"). Correct
but muddled. When the check fails, the back line could be left out.

**Nit 2: the read-failed words also cover a 503 from a server that is not set up.** `section.tsx:38,46` catch every error
as `READ_FAILED` ("try again in a minute"). On a server without Stripe settings, `check()` answers 503
PAYMENT_ACCOUNT_NOT_SET_UP (`account.ts:199`) and waiting a minute will not help. This barely matters: such a server
cannot onboard, so the Owner does not reach `?account=return` there.

**Nit 3: Stripe errors other than "account gone" become a generic 500.** A rate-limit, connection or API error from
`StripeCardRail.readAccount` (`stripe-rail.ts:47-49`) is rethrown and goes to `main.ts`'s 500 "Server error". The page
handles it (`READ_FAILED`). Nothing leaks: `console.error(e)` writes Stripe's message, which can include an `acct_` id but
never a secret, to the server log only. A 502 in the page's words, like the gone case, would be more consistent.

## What held (tried and seen)

- **Roles:** case officer → 403 MISSING_PERMISSION. No token → 401. GET or PUT on `/check` → 404. Body `{firmId: <A>}`
  → 422 field not allowed. `?firmId=<A>` and an `x-firm-id` header are ignored: sample-solo's Owner got its own
  NOT_CONNECTED, firm A's row was untouched, and nothing was read from the rail.
- **Bodies:** `null` or a string → 400 BODY_NOT_JSON. `[]` → 422. Form or text/plain → 415. `{"__proto__":…}` → 422.
  3 MB → 413. None of these read the rail (counted in the scratch check).
- **Concurrency:** 20 and then 300 parallel checks on PENDING gave exactly one `payment_account.status_changed` line
  (PENDING→ACTIVE, actor `staff:<Owner>`, detail `check: owner`) and the same 200 answer for every request. The
  break-once rule could not be tried live because the local rail always reports charges on. The scratch check shows one
  `broke` line, one email per Owner, and nothing on the second check. The code (the firm's advisory lock, then `move`'s
  no-change exit) also covers an event and a check racing.
- **No revival:** a DISCONNECTED row with an account id → 200 DISCONNECTED with the alert, no read, no line.
  NOT_CONNECTED with an id, PENDING without an id, and a malformed id are all refused by the table's own CHECK
  constraints, and the code guards them too (`account.ts:206`). RESTRICTED charges off → ACTIVE through the same rule.
  A payouts-only change gives one line.
- **Gone account:** 502 PAYMENT_ACCOUNT_NOT_READABLE, the page's words, no `acct_` in the answer, log line keyed by firm
  only (scratch check, `check_fo7c_card_payments.ts`).
- **Page:** one check per return, not one per render. The return check is inside the query, so no older GET can land after
  it. A 502 keeps the stored status and Check again and never shows the server's text. With no account, no Check again.
  Keyboard reach, axe 0 serious, and 375/1024/1440 px without sideways scroll: `check_fo7s2_card_browser.ts` on this
  copy, 50/50.
- **j_57 key printing:** `keyAccount()` (`tests/journeys/j_57.ts:97-106`) prints only the platform's `acct_` id (matched
  by a regex) or `HTTP <status>` / the error's name. The key itself is never printed. It runs on keyed (LIVE) runs only.
- **Scratch check** `check_fo7c_card_payments.ts`: 53 passed, 0 failed.

## Verdict for 168eca2c78c52ddac154fb32f8f25f213323df50

**Approve.** Nothing blocks. Minor 1 (no limit on a user-driven Stripe read held under a lock) is worth a follow-up row.
Minors 2 and 3 are small page fixes.
