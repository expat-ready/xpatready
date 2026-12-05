## What and why
QA-820 (j_6 test fault, `qa/BUGS.md`): R1.6's journey `tests/journeys/j_6.ts` (Permissions: deny by default, own versus all, money and licence apart) crashed at W1 step 3 on main (walks run 47074353282, 48 PASS then a thrown timeout at `j_6.ts:238`). After Accept it waited for My account's `[data-account]`; the app signs the new person in and lands on **Home** (PF-18h, `web/src/modules/platform/callback-page.tsx:61-62`), which Lead 7 ruled right. This PR changes only the journey: after Accept it waits for Home's `[data-home]` and checks the page is `/home`, the header names the person (`[data-staff-name]`) and Sign out is shown. No app code change. W1 step 6 still ends the walk on My account (row 5's first step) by the account menu, unchanged.

## Plan
1. j_6 line 238: wait for `[data-home]` instead of `[data-account]` with the email.
2. W1 step 3's check: URL path `/home`, one `[data-staff-name]`, one Sign out button.
3. Run j_6 on an isolated copy; mutation: put the old My account wait back, j_6 fails.

## Done when
* j_6 passes on GitHub on this PR (walks.yml walks j_6 because its own file changed; pr-suites runs the PR's affected suites).
* Mutation: revert the Home expectation -> j_6 fails (W1 step 3 times out waiting for My account's `[data-account]`, as on main).

Stop after 3 tries on any step; said on the PR if reached.

## Checks and results
Local, each on a fresh isolated copy (`isolated.sh`, `PLATFORM_IDENTITY=local`, live AI off, US$0), commit 36a6c0e47 on main df6bc0902:
* j_6 with the fix: **63/63 passed, exit 0** (copy :4481).
* Mutation: revert the Home expectation (put back the wait for My account's `[data-account]` with the new person's email) -> **j_6 fails, exit 1**: 48 PASS, then `locator.waitFor: Timeout 30000ms exceeded` at W1 step 3, the same stop as main's walks run 47074353282 (copy :4482; file restored after).
* GitHub: walks/pr-suites on this PR: pending.

## Duplicate check
Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, qa/BUGS.md (QA-820 is this row), open PRs touching `tests/journeys/j_6.ts` (none, tech lead 3 Dec 20:0x IST), main's code; none.

## Other
* Explainer: none (test-only change, nothing a person sees changes).
* On the demo: nothing changes (test only).
* Cost: US$0, live AI off (P-175).
* Docs read: none (no new library API; Playwright `locator.waitFor`, `page.url()` and `getByRole` already used in this file).
* No `Completes:` line (Lead 10): R1.6 counts as Works again only on qa's re-walk of j_6 on main after this merges.
* Questions: none.


🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJsRhoVuWZMUYiWThEL
