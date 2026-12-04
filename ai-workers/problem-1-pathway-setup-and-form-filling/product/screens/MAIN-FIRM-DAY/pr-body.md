## What and why
Main-always-works fix (founder ask, ahead of the queue). Three checks built "today" from the UTC day (`new Date().toISOString().slice(0, 10)`), but the app counts the **firm's** day (`platform.time_zone`, Sample default America/Toronto) through `firmDay` in `api/src/client-money/invoices/facts.ts`. Between 00:00 UTC and the firm's midnight (00:00–05:00 UTC in December = 05:30–10:30 IST) the two differ by one, so these checks failed on every PR in that window (they were holding #4804 and #4799). Each now takes today from `firmDay`, the same helper the app uses:
* `tests/check_fo7r_statement.ts` S4: expected `oldestOverdueDays` counts from the firm's day (as `reports/summary.ts`).
* `tests/check_fo7r_statement_send.ts` break M2: "As of <today>" is the firm's day (as `reports/send.ts`'s `issuedOn`).
* `tests/check_fo7s3c_refund_browser.ts`: `today`/`tomorrow` for the refund date field are the firm's day and the day after (the panel's limit is the summary's `today`, `firmDay`).

Tests only: no app code.

## Plan
1. Replace the three UTC days with `firmDay(<prisma>, <firm A>, new Date())`.
2. Run the three checks inside the window (real clock, 00:4x UTC 4 Dec) before and after.

## Done when
* The three checks pass at a UTC time between 00:00 UTC and the firm's midnight (run at 00:47–00:50 UTC, 4 Dec: see below), and on GitHub on this PR (pr-suites runs them: their own files changed).
* Mutation: the unfixed files (origin/main's) fail in the same window: S4, M2 and the refund walk.

Stop after 3 tries on any step; said on the PR if reached.

## Checks and results
All on the real clock inside the window (`date -u`: Fri Dec 4 00:46–00:50 UTC; firm day Thu 3 Dec), live AI off, US$0:
* Mutation (before, main 44ad507fb's files): `check_fo7r_statement.ts` **45 passed, 1 failed, exit 1** (FAIL S4 oldest overdue days); `check_fo7r_statement_send.ts` **42 passed, 1 failed, exit 1** (FAIL break M2 "As of <today>"); `check_fo7s3c_refund_browser.ts` on an isolated copy (:4756, `PLATFORM_IDENTITY=local`) **7/8, exit 1** (the walk stops: the panel refuses the UTC date as in the future, `locator.waitFor: Timeout 30000ms exceeded`).
* After (commit 09a9515597): **46/46 exit 0**, **43/43 exit 0**, **33/33 exit 0** (same copy).
* `run-suites.sh --changed origin/main..HEAD`: **exit 0** (the three PASS; check_screen01_api quarantined, P-205). `graph.mjs --check`: exit 0. `count-any.mjs`: 413 = base.

## Duplicate check
Duplicate check: searched open PRs (none for this fix, Lead 12 and the desk, 4 Dec 06:11 IST), BACKLOG*.md, qa/BUGS.md, main's code (the three files still use the UTC day on 44ad507fb); none.

## Other
* Explainer: none (test-only change, nothing a person sees changes).
* On the demo: nothing changes (test only).
* Cost: US$0, live AI off (P-175).
* Docs read: none (no new library API; `firmDay` is the app's own helper).
* No `Completes:` line: a test fix, no item moves.
* Pre-existing, not fixed here (tests only): `api/src/client-money/trust/service.ts:317,346` pass `today: dayOf(this.clock.now())` (the UTC day) to applyTrust and refundTrust, while the refund panel's limit is the firm's day. In the window the server accepts a refund dated the firm's tomorrow if sent by the API. Question for the tech lead: a runtime row to count the firm's day there too? Recommendation: yes, one small PR with a pass/fail test at a faked clock.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJrn29ZBsTX5eNYDByQ
