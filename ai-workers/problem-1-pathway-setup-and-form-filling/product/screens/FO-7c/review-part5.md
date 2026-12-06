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

---

## Round 2 (diff only, P-277): `git diff 168eca2c78..9025fb7167 -- prototype` (c91c7a6162 adds only the PR body)

0 Important, 0 Nit, 0 Pre-existing (new). Nothing raised outside the diff.

### Earlier findings, each checked
| Finding | Where in the diff | Fixed? |
|---|---|---|
| R1 N1 / breaker Minor 3: focus lost after Check again | `section.tsx`: status words get `ref` + `tabIndex={-1}`; `checkAgain`'s `finally` focuses them on the next frame (success and failure). Browser line in `check_fo7s2_card_browser.ts` asserts `activeElement` is `[data-card-words]`. | Yes |
| R1 N2(a): home-item assert always true | `check_fo7c_card_payments.ts`: Owners' items marked read first, then asserted `itemsA().length === ownersA.length && every(!read)`, so the break must make each item unread again. | Yes |
| R1 N2(b): j_57 "firm A untouched" | `j_57.ts:154` now also asserts `seeded === "PENDING"` and `checkLines() === lines1` (no firm A line from firm B's check). It checks lines, not firm A's row status, but the label now says that. | Yes |
| R1 N3: break-mail key not pinned | New scratch line: break → check to ACTIVE → break again → `mail.sent.length === m0 + 2 * ownersA.length`, 4 lines. The builder's constant-key mutation fails it. | Yes |
| Breaker Minor 1: no limit on concurrent checks | `account.ts:197-213`: per-firm in-process single-flight (`checking` map). Correctness read: (1) the map key is the session's firm, so firms never share; (2) a refusal (502, or a 500 from mail or `mailReady`) rejects the one shared promise, and every waiter `await`s it, so each gets the same error and no rejection is left unhandled; (3) `.finally` deletes the key once settled, and a key is set only when absent, so no later run is dropped by mistake; (4) `this.view(actor)` runs per caller after the shared run, so each caller gets its own answer. The audit line names the first caller as actor; with two Owners of one firm pressing at once, only one read happens, so one line naming one of them is right. A check that arrives while a run is finishing (mail dispatch after the commit) gets that run's read, which is fresh to within that run. Single process only, as the docblock says; the scripted-token throttle stays the round 1 Question. New test: five at once → one rail read, five 200s with GET's shape; the builder's no-sharing mutation fails it. | Yes (reasoned for one process) |
| Breaker Minor 2: no feedback when still Pending | `section.tsx`: a `role="status"` line "Checked with Stripe just now. <status words>" after a successful check; browser line with a routed Pending answer asserts it and that Check again is still offered. | Yes |
| Breaker Nit 1: failed return check also shows "Stripe now checks" | `back` is computed only when there is no `checkError`; browser line asserts no `[data-card-back]` and an empty checked line beside the error. | Yes |
| Breaker Nit 2: 503 no-settings said as "try again in a minute" | `checkWords` maps `PAYMENT_ACCOUNT_NOT_SET_UP` to `refusalWords` ("Card payments are not set up on this server yet. Nothing was changed."), on the return check and on Check again; browser line covers Check again. | Yes |
| Breaker Nit 3: other rail errors gave 500 | `account.ts:217-231`: any non-`HttpException` from the transaction is logged (`payment_account_check_failed`, firm id plus error) and answered with the same 502 read-failed words. The transaction has rolled back, so "nothing changed" holds. A database failure inside the transaction gets the same words too. That is acceptable: nothing changed and trying again is the right advice. `HttpException` is imported (`account.ts:15`). | Yes |
| R1 P1 (Stripe read under the lock) | Not in scope; unchanged, still for a later row. The single-flight makes it smaller (one connection per firm, not one per click). | Pre-existing, open |

Something I noticed, not raised as a finding: after a successful Check again, a screen reader may read the status words twice, once from focus and once from the "Checked …" live line. That is harmless repetition, not lost information.

### Runs on 9025fb7167
* `check_fo7c_card_payments.ts` (Postgres 127.0.0.1:54329): **54 passed, 0 failed**.
* `tsc -p web/tsconfig.json --noEmit`: clean. The API compile ran through tsx in the scratch check.
* I did not re-run the fo7s2 browser check or j_57. I read the new browser lines against `section.tsx`, and each one matches the code. The builder reports fo7s2 53/53 and j_57 fake 27/29 (the 2 Stripe-only lines, as on main and as in my round 1 run).

### Journey score (journey-test, reviewer role): 9 / 10. Pass
This carries the round 1 table (`journey-test-reviewer-2026-12-06.md`) with the N1 half points recovered. Focus now lands on the status words, and a still-Pending check says so. The leftover half point is round 1's plain-words mismatch ("in a few minutes" next to "in a minute"), which this diff did not touch. Per the round 2 rule I did not run a new walk.

### Verdict
**Verdict: Approve.** No open Important. Every round 1 Nit and every breaker finding is fixed. Minor 1 is fixed for one process, with the reason given above. P1 stays Pre-existing for a later row.

Reviewer: Approve 9025fb716744bcb0c8572052f10d0da73eb35e13

---

## Fresh reviewer (whole head), REVIEW.md §6: `de46dead3f733d40598586677bfdbcbd93645a5c`

This reviewer context had no earlier round on this PR. I read the whole diff (`git diff 7312709e44..de46dead3f -- prototype`): account.ts, routes.ts, contract.ts, section.tsx, the scratch check, the fo7s2 browser check and j_57. f6d1e92cb0 (j_57.ts:154 expects `seeded` to be "none" on the unkeyed walk) and de46dead3f (account.ts:170 types `by.detail` as `Record<string, string>`; both callers pass strings, so it is type-only) were also checked on their own.

**1 Important, 2 Nit, 0 Pre-existing** (round 1's P1, the Stripe read under the firm's lock, still stands; it is not repeated here)

Risky PR (money and permissions, §5): FI1 must be fixed, or resolved with a one-line reason, before Approve.

### What held (correctness, money, permissions)
* **One rule.** `apply()` and `check()` both go through `move()` (account.ts:159-190). The event path is unchanged: it reads `row.stripeAccountId`, which equals `ev.account` because the row is found by that value; same actor, detail and mail key. `stateFrom` keeps DISCONNECTED and NOT_CONNECTED, and `checkOnce` does not read them.
* **Permissions and walls.** `@PermissionKeys("agent/payment-rail:connect")` (routes.ts:31). The firm comes from the session only. No body is accepted (`strict({})`, 422/415). Scratch line 214 shows that firm B's check reads nothing and leaves firm A's row unchanged. No step-up is needed: the check moves no money and only records what the processor already says.
* **Money safety.** No payment, refund or trust entry is written (DW10 line). A break found by a check sends the same alert, home item and email as an event. The mail key `check:<firm>:<ms>` is serialised by the advisory lock and pinned by the review N3 line.
* **Errors.** RailAccountGone and any other read failure give 502 with the page's own words; the transaction rolls back, so nothing changes. The log carries the firm id only (DW10 scan passes).
* **Page.** On `?account=return` the first query is the check itself, so there is no GET/check race. A refused check falls back to GET. Check again uses `setQueryData` only after data has loaded.

### Findings
**FI1. Important: the "five at once: one rail read" line is flaky (bug class: timing assumption in a test).** `studio/tests/check_fo7c_card_payments.ts:222-225` asserts `readsUp === 1` for five concurrent POSTs. The single-flight at `api/src/client-money/card/account.ts:204` only joins checks that overlap. The five requests pass the guard and sign-in asynchronously, so a late one can arrive after the first run has settled; it then does a second read, which correctly finds "no change". On de46dead3f, 3 of 6 runs ended `53 passed, 1 failed`; both failures I captured were this line, with readsUp 2. The code behaves correctly; the test claims a guarantee the code does not make. The suite runs in the merge queue and nightly. Fix (test only): hold the rail read until all five have entered the service, then keep `=== 1`.

**FN1. Nit: j_57's firm-B line measures firm A before firm B checks (bug class: test proves less than its label).** `studio/tests/journeys/j_57.ts:145` reads `seeded` before `checkB` at :146, yet the label at :154 says "still the seeded PENDING when firm B checked". On a copy reused after the fo7s2 run (firm A left DISCONNECTED), the line failed although firm B's check was right. Scratch line 214 proves the property, hence Nit. Fix: read firm A's row again after `checkB` and compare it with `seeded`.

**FN2. Nit: the generic read failure → 502 path has no test (bug class: missing test).** `api/src/client-money/card/account.ts:225-231`: no case makes the rail throw anything other than RailAccountGone. Fix: one scratch line with `readAccount` throwing a plain `Error` → 502, row unchanged, no line.

### Runs (never :4400; tracked screenshots restored)
Scratch check: on f6d1e92cb0, 54/54 once; on de46dead3f, 54/54 ×3 and 53/54 ×3 (FI1). typecheck.mjs: no new type errors. fo7s2 browser check on :4436: 53/53. j_57 unkeyed on fresh :4437: 12/26 (the firm-B line passes; the rest are "needs part 5"). j_57 fake on fresh :4438: 27/29 (the Stripe-only W1 and W4 lines fail).

### Questions (left-out work, §1)
Round 1's two Questions still stand: no per-firm throttle across processes or tokens, and the keyed proof waits for walks-stripe.yml.

### Journey score (journey-test, reviewer role): 9 / 10. Pass
`journey-test-fresh-reviewer-2026-12-06.md`.

### Verdict
**Verdict: Changes.** FI1 is open.

Fresh reviewer: Changes de46dead3f733d40598586677bfdbcbd93645a5c

(This section was first written to the shared working tree before 9b2994b945. It was not in that commit and had been dropped from the tree, so it is written again here with the same findings.)

---

## Fresh reviewer round 2 (diff only, REVIEW.md §6): `git diff de46dead3f..9b2994b945` (`9b2994b9452bc98923bbf0ec24f7cefecb810eeb`)

Tests only: `check_fo7c_card_payments.ts`, `j_57.ts`, plus my journey report committed as I wrote it. No app file changed.

**0 Important, 1 Nit, 0 Pre-existing** (new)

| Finding | Where in the diff | Fixed? |
|---|---|---|
| FI1: flaky five-at-once line | `check_fo7c_card_payments.ts:221-229`: `svc5.check` is wrapped to count entries, and `rail.readAccount` waits on a gate that releases at the 5th entry. Both are restored afterwards; `=== 1` is kept. Why this is deterministic: the 5th call increments the counter, then runs `check()` up to the map lookup synchronously. The first run cannot settle before the gate opens, so all five share it. I ran it **8 times: 55/55 every time**. Mutation (in a throwaway worktree): with the single-flight disabled (`let run = undefined`) this line fails. Root cause fixed: the test no longer depends on timing. | Yes |
| FN1: j_57 measures firm A before firm B | `j_57.ts:147`: `afterB` is read after `checkB`, the line asserts `afterB === seeded`, and the label says "firm A's row as seeded after firm B's check". This holds whatever the copy's starting state (unkeyed "none", or PENDING on either rail). I read it and did not re-run j_57; the builder reports 12/26 unkeyed and 27/29 fake with this line passing. | Yes |
| FN2: generic read failure untested | New scratch line: `readAccount` throws a plain Error → 502 `PAYMENT_ACCOUNT_NOT_READABLE` with the page's words, row unchanged, no line, `payment_account_check_failed` logged; `read5` is restored afterwards. Mutation: making the catch rethrow (`throw e`) fails this line. | Yes |

**RN1. Nit: the gate has no way out, so a refused request hangs the suite instead of failing the line (bug class: test can hang).** `check_fo7c_card_payments.ts:224-225`: if any of the five requests is refused before it reaches `check()` (401, 403, 503), `entered` never reaches 5, `allIn` never resolves, and the first request waits forever. The check would then hang until CI's job timeout instead of printing a FAIL. Fix: also release on a timer (for example `setTimeout(release, 5000)`), so a broken run fails with `readsUp`/`entered` in its evidence.

Runs on 9b2994b945: scratch check 8/8 runs 55/55; typecheck.mjs `PASS no new type errors (15 known, 0 fixed)`; the two mutations above each fail their line (54/55).

Journey score: unchanged at 9/10 (tests-only diff; no new walk, per the round 2 rule).

### Verdict
**Verdict: Approve.** No open Important; FI1 is fixed at the root and proved by the mutation. FN1 and FN2 are fixed. RN1 is a Nit. Round 1's P1 stays Pre-existing for a later row.

Fresh reviewer: Approve 9b2994b9452bc98923bbf0ec24f7cefecb810eeb
