Title: runtime: R1.5 PF-4br part 2 — staff stay signed in across tabs (token in memory, refresh cookie) and Cognito keeps the refresh token 28 days

Shared contract: none. No migration. Changes the staff web session (`web/src/modules/platform/session.ts`) and the CDK staff app client.

## Explainer
What changed: a firm staff member who signed in on the sign-in page (password and code) now stays signed in across hours and tabs. The web keeps the access token in the page's memory only (no longer in sessionStorage), refreshes it a minute before it ends through part 1's HttpOnly cookie, and a new tab or a reload opens already signed in, with no password. When the server answers 401 `SIGN_IN_AGAIN` (unused for 28 days, or the session ended elsewhere) the sign-in card says "Please sign in again". On AWS, the firm staff pool's app client and its Passkey client (from main) both keep refresh tokens for 28 days, as the brief says (the tech lead's answers, Lead 45 on this PR).
Why: R1.5 PF-4br part 2 (AG-1-56 as AG1-D20 (2) rules it: "no short idle timeout and no maximum session length; after 28 days unused, sign in again"; AG1-D20 (6): tokens not readable by page script). Part 1 (#4961) built the cookie and the refresh door; nothing used them yet.
What could break: a tab left open and untouched no longer refreshes by itself (an unattended tab is not "use"): its token runs out quietly and the person's next key or click refreshes it. The browser holds one refresh cookie, the last person to sign in on the sign-in page: another person's open tab then ends with "Please sign in again" at its next refresh, never turning into them, and nothing that tab does (sign out, its revocation) signs the other person out or clears their cookie or mark. The local stand-in's door (Sample, no cookie, refused on Cognito) still keeps its per-tab copy and ends after its hour, as before.

## What and why
PF-4br part 2 only, the files the row names plus the web files that start and end a session (`frame.tsx`: the sign-in card's words and sign-out; `password-sign-in.tsx`: marks the session as refreshable; `front-office/sales/sales-frame.tsx`: the Sales header's Sign out, review r2), one assertion of `tests/check_pf4bs_signin_page_browser.ts` (the token is no longer in sessionStorage) and the web module card's row file.

## Plan
1. `session.ts`: the session in memory only; a refresh `REFRESH_LEAD_MS` (60 s) before expiry when the person used the page since the token was issued, else on their next key, click, touch or return to the tab; a new tab's first load asks `POST /api/platform/session/refresh` (with `X-Requested-With`) when this browser signed in here (a localStorage mark "1", never a token); 401 `SIGN_IN_AGAIN` ends the session with that reason; `staffApi` refreshes a run-out remembered token before sending and retries once on 401 `TOKEN_EXPIRED`; `signOutStaff()` signs out with the bearer, or with the cookie alone (`/session/end`) when the token has run out. Pages get a stable session handle from `useStaffToken`, so an hourly refresh reloads nothing.
2. `frame.tsx`: "Checking who is signed in…" while a new tab restores; the sign-in card's "Please sign in again" notice; Sign out through `signOutStaff()`.
3. CDK: `STAFF_REFRESH_DAYS = 28` on the firm staff pool's client only (Lead 45: no to 3,650 days); `passkeyFindings` pins it (value and unit).
4. New `tests/check_pf4br_web_refresh.ts` on an isolated copy (the row names `check_pf4br_refresh_browser.ts`; the brief names `check_pf4br_web_refresh.ts`: I used the brief's, review r1 nit).
5. Review r1/r2 (below): a refresh that names another person ends this tab's session ("Please sign in again"), the other person's mark kept; while a remembered token has run out unused ("dormant"), `setStaffToken(null)` and `endSession(reason)` refresh instead of ending (a dormant token is never sent, so such a 401 says nothing), `endSession(null)` still signs out; a refresh the server cannot answer sends nothing without a token and is tried again at most every 30 s; Sales' Sign out uses `signOutStaff()`.
6. Fresh break (2311276): the "signed in here" mark is a one-way hash of the cookie holder's person (never a token), so a tab knows whether the browser's cookie is its person's; a sign-out sends the cookie (and ends a session through it, and clears the mark) only when it is; a tab ending clears the mark only when it was its person's; a tab on the sign-in card takes up a sign-in made in another tab (a `storage` listener).

## Done when; stop after 3 tries on any one failing step
Done when: `tests/check_pf4br_web_refresh.ts` passes with a pass and a fail per rule; `deploy/cdk/test/service.test.ts` pins the staff client's `RefreshTokenValidity` (pass) and a shorter one gives a finding (fail); `check_pf4br_refresh.ts` 76/76 and `j_5` 28/28 still green, twice, on a fresh isolated copy.

## Checks
* `tsx studio/tests/check_pf4br_web_refresh.ts` (isolated copy, Sample key ring in its usage line): 40/40 at the fresh-break fix (32/32 at 9e7d52efb). W1 memory only, W2 new tab, W3 refresh before expiry only after use, W4 the 28-day idle limit ("Please sign in again", axe clean, keyboard only back in), W5 Sign out, W6 two people in one browser, W7 a page's own fetch while dormant, W8 refresh outage, W9 Sales' Sign out, W10-W12 two people: A's dormant and live sign-out and A's revocation leave C's session, cookie and mark, and a tab on the card takes up C's sign-in: a pass and a fail each.
* At 3020f9e on fresh isolated copies, twice: check_pf4br_web_refresh 40/40, check_pf4br_refresh 76/76, j_5 28/28 (exit 0 each); once: check_pf4bs_signin_page_browser 32/32, check_pf6_staff_browser 93/93, check_pf6a_frame_browser 52/52, check_pf31_multitab_browser 76/76, check_pf6f_callback_browser 11/11, check_fo4_sales_browser 47/47.
* Queue fix (test only): W7 waited on the wrong attribute and swallowed its timeout, so on a slow runner the clock moved before the Activity log had loaded (queue drafts #5550, failed its first try, and #5552, failed twice). Fixed wait: check_pf4br_web_refresh 40/40 twice on fresh copies.
* `deploy/cdk`: `npm test` 242/242 (two new: the firm staff client's refresh life pinned, pass on both domain and no-domain stacks; at 28 days since Lead 45's answer: 10 years, Cognito's 30-day default, a day short, days as the unit or none fail; `edge.test.ts`'s hash takes out only that pinned value).
* Merge of origin/main (f84d303, Lead 45 on this PR, a P-270 exception: GitHub showed a conflict in `deploy/cdk/lib/service.ts`): the App client keeps this PR's refresh line, main's Passkey block follows unchanged but for one line: the firm staff pool's Passkey client gets the same `refreshTokenValidity: Duration.days(STAFF_REFRESH_DAYS)`; `service-checks.ts` checks it the same way (the own staff pool's Passkey client keeps Cognito's default). `deploy/cdk` `npm test` 254/254 after the merge (two new: the Passkey client's 28 days pass on both staff pools' rules; Cognito's 30-day default, 10 years, none, or the wrong unit (hours, days) fail).
* `run-suites.sh --only` on fresh isolated copies at ed20e29/788780/c7ed02a: check_pf4br_refresh 76/76, check_pf4bs_signin_page_browser 32/32, check_pf6_staff_browser 93/93, check_pf6a_frame_browser 52/52, check_pf31_multitab_browser 76/76, check_pf6f_callback_browser 11/11, check_fo4_sales_browser 47/47, check_pf18ns_bell_browser 28/28, check_pf5t_terms_browser 35/35, check_csd6_reads_browser 19/19, check_aud4s_activity_log_browser 63/63, check_csk1s_clients_browser 33/33, check_csc1s_decision_browser 52/52 (all exit 0). `j_5` 28/28.
* `--changed` selects ALL (a shared web session file): the PR's check runs the rest.
* Web `tsc --noEmit` clean; eslint clean on the changed files. `graph.mjs --check` exit 0. `count-any.mjs --against origin/main`: 413, the same as the base.
* `module-cards.py pr`: only `api/src/MODULE.cases.md: 41 lines, over 40`, the same on main (not touched here).
* Walk at 1440 px: the check's own journey (sign in on the card, a second tab, idle, "Please sign in again", back in by keyboard, Sign out); screenshots `product/screens/PF-4br/screenshots/part2-*.png` (git-ignored).

Mutation: session.ts a remembered session written to sessionStorage -> W1 pass fails (exit 1)
Mutation: service.ts STAFF_REFRESH_DAYS back to 3650 -> deploy/cdk "the firm staff client's refresh token lasts 28 days" pass and its fail test fail (2 fail, exit 1)
Mutation: service.ts the firm staff Passkey client without its refresh line -> deploy/cdk Passkey pass and fail tests and the stack checks fail (11 fail, exit 1)
Mutation: service-checks.ts the Passkey check without its unit half -> deploy/cdk the Passkey fail test fails (1 fail, exit 1)
Mutation: session.ts the timer refreshes without use since the token -> W3 fail and W3 pass fail (exit 1)
Mutation: session.ts no restore at a new tab's first load -> W2 pass and W4 pass fail (exit 1)
Mutation: frame.tsx again={false} -> W4 fail fails (exit 1)
Mutation: session.ts (before review r1) no person check, no dormant guard, a 503 refresh reported as success -> W6 fail, W7 fail, W8 fail fail (exit 1)
Mutation: session.ts (before review r2) no "ended here" stop, no 30-second pause, the mark cleared by a page's "none" -> W6 (m4), W6 mark, W8 (m5) fail (exit 1)
Mutation: sales-frame.tsx setStaffToken(null) (before review r2) -> W9 fail and W9 pass fail (exit 1)
Mutation: session.ts signOutStaff takes any remembered session's cookie as its own (fresh break M1, m1) -> W10 fail, W10 C still in, W11 fail, W11 pass fail (exit 1)
Mutation: session.ts an ending tab clears the mark whoever's it is (fresh break m2) -> W12 fail and W12 pass fail (exit 1)
Mutation: session.ts no storage listener (fresh break m3) -> W10 pass fails (exit 1)
Mutation: check_pf4br_web_refresh.ts W7's old wait (the `disabled` attribute, timeout swallowed) with the Activity log answering 3 s late -> W7 TimeoutError at the Export click, as in queue runs #5550 and #5552 (exit 1); the new wait (aria-disabled, no swallow) with the same delay -> 40/40

## Review findings, each answered once
* Round 1 reviewer (c4a1ec3) I1, a tab could become another person at its refresh: fixed in c7ed02a (W6). Breaker B1: the same.
* Round 1 reviewer I2, a page's own fetch while dormant signed the person out: fixed in c7ed02a, centrally (W7). Breaker M1: the same.
* Round 1 breaker M2, a 503 refresh sent calls with no token: fixed in c7ed02a (W8).
* Round 1 reviewer nit, the test file's name: the brief's name kept (plan item 4).
* Round 1 reviewer pre-existing: part 1's refresh answers SIGN_IN_AGAIN for every refusal, so an unattended tab shows "Please sign in again", not AG-1-55's "You signed in on another device": part 1's server, not changed here; a later row if the Lead wants the reason carried.
* Round 2 reviewer finding 5 / breaker B2, Sales' Sign out on a dormant tab refreshed instead: fixed in 9e7d52e (W9). Breaker M3, Sales' Sign out never reached the server (in round 1's build too): fixed in 9e7d52e (W9: the cookie cleared).
* Round 2 reviewer nit, a doubled doc line: removed in 9e7d52e.
* Breaker m4 (calls without a token after a refused refresh; the other person's mark cleared): fixed in 9e7d52e (W6). m5 (no pause in an outage): fixed in 9e7d52e (W8).
* Fresh breaker (2311276) M1, a dormant tab's Sign out ended the other person's session through their cookie: fixed in a148d63 (W10). m1, a live sign-out cleared the other person's cookie and mark: fixed in a148d63 (W11). m2, a revoked tab cleared the other person's mark: fixed in a148d63 (W12). m3, a tab on the card did not notice a sign-in in another tab: fixed in a148d63 (W10 pass). Fresh reviewer (2311276): Approve, its one nit the test file's name (as round 1 nit, kept).
* Round 3 (32cc406, Lead allows round 3): fresh reviewer Approve; its nit (the Checks line named only #5552) fixed in this commit.
* Round 6, diff-only (b7240b9..b188965, the merge and the Passkey line): reviewer Approve; its nit (no unit-only case in the Passkey fail test, so the check's unit half was untested) fixed in the next commit with the App client test's two unit cases.
* Fresh round 2 (3020f9e): reviewer Approve (one nit), breaker Approve (three minors); answered:
* Fresh reviewer nit, a storage error when writing the mark fails open (a dormant tab's Sign out then sends nothing, the cookie lives to its idle limit): not changed; it needs localStorage to refuse while the cookie works, and the server's 28-day idle limit still ends it.
* Fresh breaker n1, the same person signing in twice in one browser: their older tab says "You signed in on another device" and clears the mark, so a later new tab shows the card: not changed; part 1's one-session-per-person rule ends the older session (AG-1-55), and one sign-in on that card recovers.
* Fresh breaker n2, a refresh answer landing after another person's sign-in takes the browser back to the first person: not changed; a one-round-trip window, the cookie write is part 1's server, and only a person already signed in on that browser gets it back, no one new.
* Fresh breaker n3, a sign-in card being typed on is replaced when another person signs in in another tab of the same browser: not changed; nothing is gained (a new tab would open as that person anyway), the typed email is lost.
* Breaker m1 (a new tab whose restore gets 503 shows the plain card, no retry): not changed; the mark is kept, so the next load tries again; one reload in an outage.
* Breaker m2 (local only: a leftover cookie overrides a stand-in session handed to a tab): the restore now never runs over a session the tab holds (stand-in included); the stand-in is refused on Cognito.
* Breaker m3 (a sign-out crossing a refresh leaves a cookie behind): not changed; the server already refuses it (the session is revoked).
* Breaker m6 (the first direct-fetch download after an idle hour says it could not download; the second works): not changed; that click's own refresh brings the session back, nothing is lost; making every page's own fetch wait for the refresh touches ~20 files outside this row.

## Questions
Answered by the tech lead (Lead 45, 7 Dec): NO to 3,650 days, a security change nobody approved; set back to the brief's 28 days (`STAFF_REFRESH_DAYS = 28`). Consequence, for the record: with REFRESH_TOKEN_AUTH not rotating the token, a person signed in every day signs in again after 28 days on Cognito.
Question for the tech lead (review r4 nit 1): with the refresh token at 28 days and REFRESH_TOKEN_AUTH not rotating it, AG-1-56's "no maximum session length" is not met on Cognito (a daily user signs in again on day 28; part 1's test "a refresh every day for 60 days keeps working" proves it only on the local stand-in). Recommendation: an X-row for refresh with token rotation (GetTokensFromRefreshToken), or a DECISIONS row accepting the 28-day limit. Which?

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (only the PF-4br row), open PRs (none names PF-4br or a staff refresh; Lead 43 at 00:2x IST, again here), main's code at b386eedbb (`refresh` in web: none; `RefreshTokenValidity` in deploy: none) and qa/BUGS.md; none.
Docs read: aws-cdk-lib@2.278.0 UserPoolClientOptions.refreshTokenValidity and refreshTokenRotationGracePeriod (node_modules/aws-cdk-lib/aws-cognito/lib/user-pool-client.d.ts; docs.aws.amazon.com is not reachable from this cloud session)
Docs read: @aws-sdk/client-cognito-identity-provider@3.1161.0 RefreshTokenValidity, RefreshTokenRotationType, GetTokensFromRefreshTokenRequest (dist-types/models/models_0.d.ts)
Retry fix: check_pf4br_web_refresh.ts
Cost: US$0 (no model call; live AI off). Context share: about 40% of this session.
On the demo: at :4400 sign in on the sign-in card with a password and code, then open a second tab on /home: it opens signed in.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovi6KX7CSB3QceLX2g
