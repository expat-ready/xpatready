# Review: FO-7c part 5 (R1.57, card payments through the firm's own account): read the payment account from Stripe on the Owner's return

PR branch `claude/busy-fermi-9l97oq`, head `168eca2c78c52ddac154fb32f8f25f213323df50`, base `7312709e44`. Round 1 (full review). Reviewer context: no earlier round on this PR. Rules: root `REVIEW.md` (wins on severity, rounds, stopping), `.claude/skills/screen-review`, `.claude/skills/journey-test` (reviewer role; report `journey-test-reviewer-2026-12-06.md` beside this file).

**0 Important, 3 Nit, 1 Pre-existing**

Risky PR (money and permissions, REVIEW.md §5): there is no open Important, so nothing is left to resolve before Approve.

## What I checked, against Lead 33's brief
| Brief line | Where | Held? |
|---|---|---|
| Reuse: the same stateFrom / audit / break-mail path as apply(), no second rule | `account.ts:159-190`: `apply()` now calls `move()`; `check()` calls the same `move()` with `how: "read"`. The event path's words and keys are unchanged (`mailKey: ev.id`, actor `system:stripe-connect`, detail `{eventId, eventType}`). The GONE text is the same string as before, now a constant. | Yes |
| Firm-scoped | `check()` takes the firm from the session only (`actor.firmId`), row read with `firmScope(firmId)`. The route takes no body (`strict({})`; 422 for a field, 415 for another type). Scratch check: firm B's Owner gets NOT_CONNECTED, nothing is read, firm A unchanged. | Yes |
| Requires `agent/payment-rail:connect` | `routes.ts:31` `@PermissionKeys("agent/payment-rail:connect")`; 403 for a case officer and 401 unsigned (scratch check, j_57, and my own POST as user-O: 403) | Yes |
| Idempotent; same audit line | `move()` returns "no change" before any write when the state is the same; a second check adds no line (scratch check, j_57, my walk J3: two clicks → 1 request, 1 line). Same action names (`payment_account.status_changed` / `.broke`). The actor is the Owner (`staff:<id>`) and the detail is `{check:"owner"}`, which is right for an Owner-started read. | Yes |
| Lock / transaction | `check()` calls `mailReady` before the lock (PF-19r, as `handle()`), then one transaction with the same advisory key as events (`money_payment_account:<firm>`, `account.ts:76`). So a check and an event on the same firm are serialised, and the second one sees "no change". Outbox mail is dispatched only after the commit (`after`). | Yes |
| Break-mail key `check:<firm>:<ms>` | `account.ts:207`, used as `payment-account-break:check:<firm>:<ms>:<owner>`. Two checks in the same millisecond are serialised by the lock, and the second finds no change, so they cannot collide. A repeat of the same break is still stopped by `alertOn(prev)`. The clock is `systemClock` in the app (`features/client-money-card.ts:91`). See N3 for the missing test. | Yes |
| RailAccountGone shows the existing words | 502 `PAYMENT_ACCOUNT_NOT_READABLE`; the detail is `CHECK_GONE_WORDS`, which is the same text as web `READ_FAILED`. No account id is in the answer (scratch check asserts no `acct_`). The log line `payment_account_check_gone` carries the firm id only. The page never shows the server's text: it shows its own READ_FAILED (browser S7, my walk J4). | Yes |
| Page race between GET and check | `section.tsx:31-42`: when the Owner is back from Stripe, the query's first fetch is the check itself, so there is one request and no GET that could land after it. A failed check falls back to GET. `refetchOnWindowFocus` is off app-wide (`web/src/lib/api.ts:52`), and "Check again" is shown only once data has loaded, so `setQueryData` cannot be overwritten by an older in-flight GET. My walk: J1 1 check; J6 reload → still 1 (the `?account=` query is dropped). | Yes |
| j_57 W1 calls the read and keeps the seed PENDING | `j_57.ts:135-154`: both rails are seeded PENDING. The SQL "ACTIVE" stand-in is gone. My run on my own copy (rv57 :4481, `J57_RAIL=fake`): 27/29, and the 2 failing lines are the Stripe-only W1 and W4 lines, as the builder said | Yes |
| Keyed j_57 prints the key's own `acct_` id; no key leak | `j_57.ts:97-106`: the key is read from the env, its shape is checked (`sk_test_` only, the same pattern as walks-stripe.yml's key-check), and it is sent only in the Authorization header to api.stripe.com. Only these are printed: an id that matches `^acct_[A-Za-z0-9]{1,64}$`, an HTTP status, or an error's `name`. Error messages and response bodies are never printed. The env name matches the workflow (`walks-stripe.yml:176`). No workflow file changed. | Yes, no leak path |

Runs I made on the exact head: `check_fo7c_card_payments.ts` → 53 passed, 0 failed (all 8 part 5 lines). j_57 fake → 27/29 as above. Browser walk (my own Playwright script in the scratchpad against my copy, not the builder's check): see the journey report. I did not re-run the builder's mutations; each one is plausible against the asserts I read.

## Findings

**N1. Nit: focus is lost after "Check again" (bug class: focus management).** `web/src/modules/client-money/settings/card-payments/section.tsx:96`. When the check moves the account to Active, the button that had focus is removed and focus falls to `<body>`. My walk J2: `document.activeElement` = BODY after Enter. The new status line (`data-card-words`) is not a live region, so a screen-reader user hears nothing. Fix: after a successful `checkAgain`, move focus to the status line (`tabIndex={-1}` plus a ref, as the page already does with `refused`), or give the status line `role="status"`.

**N2. Nit: two asserts prove less than their labels say (bug class: test proves nothing).** (a) `tests/check_fo7c_card_payments.ts:234`: "their home item" is asserted as `notes.sent().length >= n0 && notes.sent().length >= ownersA.length`, and `>= n0` is always true. Fix: `notes.sent().length === n0 + ownersA.length`. (b) `tests/journeys/j_57.ts:154` says "firm A's account is untouched by it", but it checks only that firm B has no row. Fix: also assert firm A's row is still `ACTIVE` after `checkB`. The scratch check does prove both properties elsewhere, so this is a Nit.

**N3. Nit: the check's break-mail key is not pinned by a test (bug class: missing test).** `api/src/client-money/card/account.ts:207`. No case makes a second break by check after a recovery (break → ACTIVE → break). So a constant key (for example `check:<firm>`) would silently drop the second break's email and every test would still pass. Fix: add break → check to ACTIVE → break again → one more email per Owner to the part 5 block.

**P1. Pre-existing: the Stripe read runs inside the firm's transaction and advisory lock (bug class: network call under lock).** `account.ts:177` (inside `move()`), with transaction timeout 30 s (`account.ts:152`, `:208`). This is part 1's event-path pattern. The diff now also reaches it from an Owner's button, so a slow Stripe holds a pooled DB connection and that firm's lock (its webhooks wait) for up to 30 s per check. Log it for a later row (read the account before the transaction, then lock and compare, or put a short client timeout on `readAccount`). Do not fix it in this PR.

## Questions (left-out work, REVIEW.md §1, for the Lead's X-row or register)
* There is no per-firm throttle on `POST …/check`. The page guards double clicks, but a scripted Owner token can call Stripe as often as it likes against the platform key's shared read limit. The PR names this under "What could break" (2); it needs a register row if the Lead wants one.
* The keyed proof (j_57 W1 and W4 against Stripe test mode) still waits for walks-stripe.yml after merge. Until then R1.57 W1 is proved on the fake rail only.

## Journey score (journey-test, reviewer role): 8.5 / 10. Pass (8 or more, no criterion at 0)
Full table and evidence: `journey-test-reviewer-2026-12-06.md`. The half points are feedback and state (N1), accessibility (N1 focus) and plain words (the return notice says "in a few minutes" while the error says "in a minute", both on one screen).

## Verdict
**Verdict: Approve.** No open Important. N1-N3 are Nits and P1 is Pre-existing.

Reviewer: Approve 168eca2c78c52ddac154fb32f8f25f213323df50
