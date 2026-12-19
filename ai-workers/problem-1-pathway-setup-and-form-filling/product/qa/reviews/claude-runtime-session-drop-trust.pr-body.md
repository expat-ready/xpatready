Title: runtime: SESSION-DROP-TRUST — a signed-in walk through Settings › Trust and three pages after it; a second sign-in as the same Owner drops it exactly there (the staging walk still owed)

No migration, no schema, no money, no shared contract changed. Test only: one new browser check, no app code. Live AI off, US$0.

## For the founder (three lines)
1. The 17 Dec staging audit saw the session end when Settings › Trust was opened. On a copy of today's code that does not happen: the Owner opens Trust, presses Verify now, then three more pages and a reload, and stays signed in.
2. A new check walks exactly that, and fails if any page answers "not signed in", so a return of the drop is caught.
3. The likely cause is not the Trust page. Someone signing in as the same Owner in another browser ends the first session, and the check shows that happening on the Trust page itself. Staging is not proven yet: this run could not sign in there.

## Explainer
What changed: one new file, `prototype/studio/tests/check_session_drop_trust_browser.ts`.
* T1 pass: the Sample firm's Owner signs in on the real sign-in card (password, then the code step). This gives the same kind of session as staging: the token in memory, the HttpOnly refresh cookie and the "signed in here" mark. The check never hands the page a session the way other checks do. Then the walk: Settings in the side menu → Trust on the hub, the live box answers, Verify now answers 200. Then Settings, Home and My account by the menu, and a reload of My account (a new load uses the refresh cookie). On each page: signed in (the user menu shows, no sign-in card, no "Please sign in again"; on My account the Owner's own email shows). Across the whole walk: no `/api` call answered 401, and no revocation was written.
* T1 fail: the same walk, with Trust's live read answered 401 `SESSION_REVOKED`, stood in in the browser only (the server refuses nothing). The page ends its session on the spot and the next page shows the sign-in card. This shows how the page reacts to a 401, and that the check would see a drop. It does not reproduce the server side.
* T2, the leading suspect, on local code: the Owner is on Trust in browser A; the same Owner signs in in browser B; A presses Check again. A's call, `/api/platform/trust/live`, answers 401 `SIGNED_IN_ELSEWHERE`, and A shows "Signed in elsewhere · You signed in on another device." B stays signed in. This is one session at a time (AG-1-55), working as designed.
Why: row SESSION-DROP-TRUST in BACKLOG.md (Lead 21, 18 Dec; Critical in the 17 Dec staging audit; before Film 1 under P-1102).
What could break: nothing in the app; the check runs only on an isolated copy started with `PLATFORM_IDENTITY=local`.

## What the code says about the cause (read, not guessed)
* The Trust page's routes (`api/src/platform/trust/routes.ts`, `service.ts`) are `@AnyStaff`, read-only, and write nothing to the session. The walls probe runs as "no firm" and as an unknown firm in read-only transactions; the pooled connection sets its firm for the whole connection at checkout (`firm-scope.ts:603`, `set_config(..., false)`) and sets it again at the next checkout, so nothing carries over to another request. No step-up is asked.
* The page ends a session when a call answers 401 (`web/src/modules/platform/session.ts` `send`: "Any 401 ends the session here"), and also, with no 401, when a refresh returns another person's token (someone else signed in on the same browser, `session.ts:156`). The server answers 401 to a valid token in these cases (`identity/service.ts` `authenticateIn`):
  * a later sign-in of the same person (one session at a time, AG-1-55: `SIGNED_IN_ELSEWHERE`);
  * a revocation (`SESSION_REVOKED`);
  * a Cognito sign-in made outside our sign-in page (`SIGN_IN_REFUSED`);
  * a locked or closed firm, or a person who is not active.
* "Every page after it answered 401" fits the first case best (T2 shows it on local code): if anyone else (a walker, a film run, another browser) signed in as the same Owner while the audit ran, the audit's session ended at its next call, on whatever page it was. Not checked: who signed in on staging on 17 Dec (no staging access here).
* Not walked, read only: an access token that ran out after an hour is refreshed, not ended (PF-4br part 2's own check walks it); the 5-minute step-up window is asked only by Owner-level changes, never by Trust.
* A deploy should not end a session: the access token is Cognito's and the refresh cookie is sealed with the configured key, neither held by the running task (not walked across a deploy).

## Plan
1. Read the Trust page, its routes and the session code for anything that ends a session (above).
2. Walk it like a person on an isolated copy with a real sign-in, and write the walk as a check with a pass and a planted fail.
3. Staging walk: not possible from this lane (no staging sign-in here). Asked below.

## Done when
* "a check opens Trust and then three more pages while still signed in": `tests/check_session_drop_trust_browser.ts` T1 lines (16/16 on an isolated copy).
* "the cause is shown": **shown on local code, not on staging.** Trust drops nothing (T1); a second sign-in as the same Owner drops the session on the Trust page (T2). Which one happened on staging on 17 Dec needs a staging walk, the Lead's or qa's (Question 1). The row stays open until then.
* Stop after 3 tries: no app failure at any try. The check's own fixes (a detector, a re-used copy, the code-step wait, the elsewhere panel's selector) are test fixes, not retries of a failing test.

## Mutation
* The check's fail half is its own mutation: a 401 on `/api/platform/trust/live` ends the session, and the detectors read it signed out (T1 fail and T2). The whole check on main's code (no app file changes): 22/22.

## Checks
* `zsh studio/tools/isolated.sh runtime_sdt 4431 start PLATFORM_IDENTITY=local PLATFORM_SECRET_BOX_KEYS=… && tsx studio/tests/check_session_drop_trust_browser.ts 4431 xr_studio_runtime_sdt`: **22/22, exit 0**. It needs a freshly started copy, as its usage line says: the local door keeps a person's code set-up in its memory.
* Round 1 head: `run-suites.sh --changed origin/main..HEAD` **exit 0** (it chose the new check by its usage line, 16/16 then, plus the suites it picked); `graph.mjs --check` exit 0; `count-any.mjs --against origin/main` 413, the same as the base; `module-cards.py` exit 0. Re-run on the final head: below.

## Review
* Round 1, a fresh screen-reviewer on 5bff71ddaaab4b31a81b755f611ce87ecf346d65: **Changes**, 2 Important, 3 Nit, 0 Pre-existing (16/16 on two fresh restarts; notes in `product/screens/SESSION-DROP-TRUST/review.md`). No breaker: the PR changes no screen, money, permission or schema code.
  * Important 1 (a wait whose timeout was swallowed, `networkidle` `.catch`): fixed; the wait now throws, so the walk fails loudly.
  * Important 2 (the cause write-up claimed more than the code supports): fixed. The stood-in 401 is described as browser-only, the pool's `set_config` is described as it is, and the no-401 end (another person's refresh token) is added.
  * Nit 3 (the fail's last line passed on any slow page): fixed; it now waits for the sign-in card and no user menu.
  * Nit 4 (the reload's refresh not asserted): fixed; the refresh answers 200.
  * Nit 5 (the revocation line left out `another-device`): fixed; all kinds are counted, before and after the walk.
  * The reviewer's questions: the expired token and step-up are now listed as "not walked, read only"; its suggestion, the second sign-in, is T2.
* Round 2, a fresh screen-reviewer on 3cf407ac59ccf91c03ddc249f17429b199df7340, reading only the diff since 5bff71dd: **Approve**, 0 Important, 2 Nit, 0 Pre-existing (22/22 on a fresh copy, 58 s; journey score 8.5/10). Both round 1 Importants and all three Nits checked as fixed. Record: `product/qa/reviews/claude-runtime-session-drop-trust.review.md`.
  * Nit 1 (the file's header says T2's first browser "shows the sign-in card"; it shows the "Signed in elsewhere" panel, which the check asserts): left, listed here. Fixing it would move the code head and need a third round.
  * Nit 2 (T2's label says "on the Trust page" but asserts only the 401's code; the path is printed, and was `/api/platform/trust/live` in both runs): left, listed here for the same reason.
  * Follow-up for the next change to this file: correct both Nits.
* Step 4 on 3cf407ac59: `run-suites.sh --changed origin/main..HEAD` **exit 0** (the check 22/22); `graph.mjs --check` exit 0; `count-any.mjs` 413, the same as the base. origin/main merged in: already up to date (bd97aef89d).

Duplicate check: searched BACKLOG.md (only SESSION-DROP-TRUST names it), history/BACKLOG-done-*.md, open and closed PRs ("SESSION-DROP-TRUST", "Trust" with "session"/"401": none on this drop), main's tests (`check_ir8_trust_browser.ts` hands the page a stand-in session and walks no page after Trust; `check_pf4br_web_refresh.ts` walks the refresh cookie but not Trust) and qa/BUGS.md (no bug on a Trust 401); none.

Docs read: none (no new library API: Playwright's `page.route`, `waitForResponse` and `context.cookies` as the other browser checks use them).

Card unchanged: no entry point, table or app file changes.

Touches: `prototype/studio/tests/check_session_drop_trust_browser.ts`, this body.

On the demo: nothing changes. On :4400, sign in as an Owner, open Settings › Trust, press Verify now, then Home and My account: still signed in.

Cost: US$0.

Questions:
* Question for the tech lead 1: the staging walk the row asks for ("walk it on staging signed in as an Owner") needs a staging sign-in this lane does not have. Recommendation: qa (or the desk) walks the same steps on staging once, with nobody else signed in as that Owner; if it holds, close the row with this check plus that walk. If it drops, the screen tells the cause: "Signed in elsewhere" means another sign-in as the same person (T2). The sign-in card or "Please sign in again" means another cause, and the 401's `code` in the network tab names it.
* Question for the tech lead 2: if `SIGNED_IN_ELSEWHERE` is the cause, film and walker runs should each sign in as their own person on staging, not share the Owner. Recommendation: a one-line rule in the film runbook rather than a code change; one session at a time is AG-1-55's rule.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
