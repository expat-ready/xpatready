# Review, round 1: J57-RED-CAUSE (R1.57, card payment of fees), branch claude/bold-edison-cw24vw

Head reviewed: d3e2d58981bb6574ad85df2248b82baea416236e (`git diff origin/main...HEAD`: 3 test files + PR body). Tests only, no screen, no app code.
Reviewer: independent reviewer agent, 16 Dec 2026, per root `REVIEW.md`.

**0 Important, 2 Nit, 0 Pre-existing.** Fix kind: root cause (a test-side race in j_57's step W5 (return page says "being confirmed")), not a symptom mask.

## 1. Is the claimed cause sound?
* Job log 152952510027 (one read-only `gh api` call) confirms the quoted lines: W4 PASS 22:07:55.610, W5 return-page FAIL 22:07:55.795, first relay event 22:07:55.958 → 200, the other three W5 lines and all of W6 PASS; 26/27.
* Old line (`git show origin/main:.../j_57.ts`, W5): `c.locator("main").innerText()` with no wait for state. Playwright waits only for `main` to be attached, and `Frame` renders `main` in every state, including `PayDonePage`'s `q.isPending` branch (`web/src/modules/client-money/pay/pay-page.tsx:113`, "Checking the invoice…", `data-pay-state="loading"`). So a read during the invoice fetch fails W5 even though the payment works. This is consistent with the log.
* Other explanations considered:
  * Event arriving early: the event came after the failed read (55.958 > 55.795). An early event would also be harmless: link closed → 404 and the tab still has its started mark → `data-pay-state="done"` with RECEIVED (pay-page.tsx:119-121), which matches the words.
  * The tab's started mark lost (sessionStorage): would give a stable "not-started" state (pay-page.tsx:143). It is same tab and same origin, the 2 h window (contract.ts:58) is not reached, and the 25 earlier runs were green, so a systematic cause is unlikely. It cannot be excluded from the log alone.
  * A transient API error (e.g. 429/5xx) giving `data-pay-state="error"` (pay-page.tsx:125): also cannot be excluded from the log alone.
  * The builder says so (the screenshot `w4-stripe-return-1440.png` sits in an artifact that cannot be reached). The fix covers this: W5 now prints the words it read, so a repeat names its own state. I accept the cause as the most likely one, shown by timing plus a slowed-fetch reproduction, with this stated gap.

## 2. Is the fix correct and minimal?
* `tests/journeys/pay-return.ts:14-17` waits for any `[data-pay-state]` other than `loading`. Every branch of PayDonePage carries a `data-pay-state` (not-found, loading, done ×2, closed, error, declined, not-started), so the wait ends for every settled state and only the loading state holds it. On time-out it throws, quoting the body's words (loud, no silent catch).
* j_57.ts:344-345: the throw becomes `not read: …`, which fails W5 explicitly and shows its message. When not paid, `paidOnStripe &&` still fails. A wrong page still fails: none of NOT_VALID, LINK_CLOSED/CLOSED_HELP, NO_PAYMENT_HERE, the declined words or problemWords matches `/being confirmed|payment received/i` (contract.ts:29-75). The pass test is no weaker than the old regex. Minimal: one step changed.

## 3. The check
* `./studio/node_modules/.bin/tsx studio/tests/check_j57_return_wait.ts` from `prototype/`: **5 passed, 0 failed, exit 0**. R1 (slow page) and R3 (never leaves loading) each have a real pass and fail case. Mutation (no wait) fails R1 and R3 as the body says (read from the code). R4 is a source guard on the W5 line.
* `run-suites.sh --list --changed origin/main..HEAD` lists `check_j57_return_wait.ts`, so CI runs it (its usage line has no server).

## 4. Repository rules
No personal names. No secret values (the `sk_test_` and `acct_1SampleJ57` matches are existing format regexes and sample ids). No pipeline or deploy file touched. The new wait fails loudly. The PR body states US$0.

## Findings
1. **Nit** (assertion by words, not state), `tests/journeys/j_57.ts:345`: W5 still passes on any page whose `main` text contains "payment received" or "being confirmed", including the invoice summary's line descriptions. The old line had the same weakness, so this is not a regression. Fix: also require `[data-pay-state="done"]` (the state the step names).
2. **Nit** (trigger path gap), `.github/workflows/walks-stripe.yml:37-50`: its paths do not list `tests/journeys/pay-return.ts`, so a later change to that file alone would not run the keyed j_57 walk. The PR body already raises this as Question 1 for a founder-merged pipeline PR; correctly not touched here.

## Questions (left-out work, P-582)
* Exit 0 of the keyed j_57 walk is proven only by walks-stripe on the merge (the lane has no Stripe key, by design). The tech lead should check the first post-merge j_57 run. If it is red at W5 again, its new detail names the state (loading, error or not-started).

## Journey test (reviewer role)
Not applicable: no screen or user-facing change (tests only), and the caller allowed writing this file only. Journey score: N/A (no screen to score). The j_57 walk was not re-run by this reviewer. The builder reports 27/29 on a fake-rail isolated copy, W5 PASS normal and slowed. The two reds are the keyed-only test-mode proof lines.

Reviewer: Approve d3e2d58981bb6574ad85df2248b82baea416236e
