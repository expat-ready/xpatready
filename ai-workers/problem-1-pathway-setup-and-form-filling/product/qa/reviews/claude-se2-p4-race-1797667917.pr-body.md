Title: tests: SE-2 P4 no longer races the Case officer card's firm sign-in (check_se2_picker_session_browser, red about 1 run in 2 on main)

**Why** (Lead 21, 13:25 IST 19 Dec): `check_se2_picker_session_browser.ts` failed twice in the UI-9 lane (#7732). Run alone on a clean origin/main f1eb0db6e8 with nothing else running, it failed once and passed once:
`FAIL unexpected error — locator.waitFor: Timeout 20000ms exceeded … waiting for locator('[data-stand-in-sign-in]')` at line 86 (P4).

**Cause.** P4 clicked the Case officer card on Sign in, then went to `/home` at once. Since QA-1342 (dd01fbf46e, 17 Dec) the Case officer has staff pages: the card first signs in to the firm (an async call), and only then moves on.
- If that sign-in answered before the test's `goto`, the tab held a staff session, so `/home` showed the staff Home and the stand-in form never appeared: timeout.
- If the `goto` cut it off, the form appeared: pass.
The cause is not UI-3b (#7826). The app is right: a firm person picked on the cards is signed in to their firm.

**Fix (the test's set-up only; no assertion loosened).** P4 starts from a person with no staff pages (the Approver card), waits for that card's own navigation, then checks the tab has no staff session (a new PASS line) before `/home`. The P4 assertion itself (a deliberate stand-in staff session is kept when the person changes) is unchanged.

**Results:** (to come)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQ9yXK7YoSTr9itwJu
