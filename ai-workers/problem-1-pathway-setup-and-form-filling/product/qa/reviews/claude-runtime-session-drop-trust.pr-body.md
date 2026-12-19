Title: runtime: SESSION-DROP-TRUST — a signed-in walk through Settings › Trust and three pages after it (no drop on a local copy; the staging cause still needs a staging walk)

No migration, no schema, no money, no shared contract changed. Test only: one new browser check, no app code. Live AI off, US$0.

## For the founder (three lines)
1. The 17 Dec staging audit saw the session end when Settings › Trust was opened. On a copy of today's code that does not happen: the Owner opens Trust, presses Verify now, then three more pages and a reload, and stays signed in.
2. A new check walks exactly that, and fails if any page answers "not signed in", so a return of the drop is caught.
3. The staging cause is still not proven: this run had no way to sign in on staging. The leading suspect is a second sign-in as the same Owner elsewhere (one session at a time ends the older one), not the Trust page.

## Explainer
What changed: one new file, `prototype/studio/tests/check_session_drop_trust_browser.ts`.
* T1 pass: the Sample firm's Owner signs in on the real sign-in card (password, then the code step). This gives the same kind of session as staging: the token in memory, the HttpOnly refresh cookie and the "signed in here" mark. The check never hands the page a session the way other checks do. Then the walk: Settings in the side menu → Trust on the hub, the live box answers, Verify now answers 200. Then Settings, Home and My account by the menu, and a reload of My account (a new load uses the refresh cookie). On each page: signed in (the user menu shows, no sign-in card, no "Please sign in again"; on My account the Owner's own email shows). Across the whole walk: no `/api` call answered 401, and no revocation was written.
* T1 fail: the same walk, with Trust's live read answered 401 `SESSION_REVOKED` (stood in). The session ends on the spot and the page after it is signed out. This proves the check would see a drop.
Why: row SESSION-DROP-TRUST in BACKLOG.md (Lead 21, 18 Dec; Critical in the 17 Dec staging audit; before Film 1 under P-1102).
What could break: nothing in the app; the check runs only on an isolated copy started with `PLATFORM_IDENTITY=local`.

## What the code says about the cause (read, not guessed)
* The Trust page's routes (`api/src/platform/trust/routes.ts`, `service.ts`) are `@AnyStaff`, read-only, and write nothing to the session. The walls probe sets its firm only inside its own read-only transaction (`firm-scope.ts` `probeWalls`, `set_config` local). No step-up is asked.
* The page ends a session only when a call answers 401 (`web/src/modules/platform/session.ts` `send`: "Any 401 ends the session here"). The server answers 401 to a valid token in these cases (`identity/service.ts` `authenticateIn`):
  * a later sign-in of the same person (one session at a time, AG-1-55: `SIGNED_IN_ELSEWHERE`);
  * a revocation (`SESSION_REVOKED`);
  * a Cognito sign-in made outside our sign-in page (`SIGN_IN_REFUSED`);
  * a locked or closed firm, or a person who is not active.
* "Every page after it answered 401" fits the first case best: if anyone else (a walker, a film run, another browser) signed in as the same Owner while the audit ran, the audit's session ended at its next call, on whatever page it was. Not checked: who signed in on staging on 17 Dec (no staging access here).
* A deploy should not end a session: the access token is Cognito's and the refresh cookie is sealed with the configured key, neither held by the running task (not walked across a deploy). An expired access token is refreshed, not ended (PF-4br part 2).

## Plan
1. Read the Trust page, its routes and the session code for anything that ends a session (above).
2. Walk it like a person on an isolated copy with a real sign-in, and write the walk as a check with a pass and a planted fail.
3. Staging walk: not possible from this lane (no staging sign-in here). Asked below.

## Done when
* "a check opens Trust and then three more pages while still signed in": `tests/check_session_drop_trust_browser.ts` T1 lines (16/16 on an isolated copy).
* "the cause is shown": **not met on staging.** Shown for local code (no drop; the 401 is the only way a session ends, and the planted 401 reproduces exactly what the audit saw). The staging walk is the Lead's or qa's (Question 1).
* Stop after 3 tries: the check passed on the third run (runs 1-2: my own detector and a re-used copy, fixed; no app failure).

## Mutation
* The check's fail half is its own mutation: a 401 on `/api/platform/trust/live` ends the session, and the "still signed in" detector reads it signed out (2 lines PASS in T1 fail). The pass half on main's code: 16/16.

## Checks
* `zsh studio/tools/isolated.sh runtime_sdt 4431 start PLATFORM_IDENTITY=local PLATFORM_SECRET_BOX_KEYS=… && tsx studio/tests/check_session_drop_trust_browser.ts 4431 xr_studio_runtime_sdt`: **16/16, exit 0** (a fresh copy: the local door keeps a person's code set-up in its memory, so the check needs a freshly started copy, as its usage line says).
* Step 4 results: below.

## Review
* Below.

Duplicate check: searched BACKLOG.md (only SESSION-DROP-TRUST names it), history/BACKLOG-done-*.md, open and closed PRs ("SESSION-DROP-TRUST", "Trust" with "session"/"401": none on this drop), main's tests (`check_ir8_trust_browser.ts` hands the page a stand-in session and walks no page after Trust; `check_pf4br_web_refresh.ts` walks the refresh cookie but not Trust) and qa/BUGS.md (no bug on a Trust 401); none.

Docs read: none (no new library API: Playwright's `page.route`, `waitForResponse` and `context.cookies` as the other browser checks use them).

Card unchanged: no entry point, table or app file changes.

Touches: `prototype/studio/tests/check_session_drop_trust_browser.ts`, this body.

On the demo: nothing changes. On :4400, sign in as an Owner, open Settings › Trust, press Verify now, then Home and My account: still signed in.

Cost: US$0.

Questions:
* Question for the tech lead 1: the staging walk the row asks for ("walk it on staging signed in as an Owner") needs a staging sign-in this lane does not have. Recommendation: qa (or the desk) walks the same steps on staging once, with nobody else signed in as that Owner; if it holds, close the row with this check plus that walk. If it drops, open the browser's network tab: the 401's `code` names the cause (`SIGNED_IN_ELSEWHERE` = another sign-in as the same person).
* Question for the tech lead 2: if `SIGNED_IN_ELSEWHERE` is the cause, film and walker runs should each sign in as their own person on staging, not share the Owner. Recommendation: a one-line rule in the film runbook rather than a code change; one session at a time is AG-1-55's rule.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
