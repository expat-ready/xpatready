# Fresh break report: R1.5 PF-4br part 2 (staff web session: token in memory, refresh through the HttpOnly cookie)

Tested SHA: `2311276dd3ef45b7fe2c4fd6a9f6494d5294c135` (PR #5530), change `git diff origin/main...2311276dd3`. Tree clean at the SHA.
Fresh round: I attacked first and read the earlier rounds (`break-report.md`, the PR body's minors) only afterwards, so known items are marked as known.

**Verdict: Changes.** 0 Blocker, 1 Major, 3 Minor (new), plus 1 known Minor seen again.

## How it was run
* Isolated copy `runtime_pf4br2g` on :4594 (never :4400), `PLATFORM_IDENTITY=local`, the Sample key ring from the task; stopped after
  (database and files removed). I ran a Playwright script (Chromium, browser clock faked with `ctx.clock`) built on the helpers in
  `tests/check_pf4br_web_refresh.ts`, with staff added by invitation as Case officer. Each scenario ran twice. The script lived in
  the git-ignored `studio/var/` and is deleted. "Two people in one browser" uses the same setup as the builder's W6: tab b was
  already showing the sign-in card (no mark) when the other person signed in there.

## Findings

### M1 (Major): signing out of a dormant tab ends the *other* person's session, and the audit log says that other person signed out
* Code: `signOutStaff` (`session.ts:200-207`) sees no live token in a dormant remembered tab and sends `POST /session/end` with
  the browser's cookie. It never checks whose cookie that is. The same key or click also starts the person-check refresh
  (`used()`, `:153`), but `signOutStaff` reads `memory` before that answer arrives. So the "another person" check
  (`:130`) comes too late to stop the cookie sign-out.
* Repro (X2): context with A signed in on tab a. Tab b is on the card, and C signs in there, so the cookie is now C's. Tab a is
  fast-forwarded 61 min (dormant). Click Sign out on tab a (Playwright mouse click, and also Tab-focus plus Enter). Tab a sends
  `POST /session/refresh`, then `POST /session/end`. Results (2 of 2 mouse runs, 1 of 1 keyboard run):
  * C's `platform_session_revocation` rows go 1 to 2; A's stay at 1.
  * `audit_event` gets `platform.staff.signed_out` with actor **C** (`staff:958bda1b…`, `staff:b7b09697…`).
  * The cookie is cleared and the mark is removed.
  * C's own tab then refreshes 401 and shows "Please sign in again".
* On Cognito, `end()` also calls `AdminUserGlobalSignOut` for C (`refresh.ts:113`), which ends C's sessions on every device.
  Meanwhile A's own server session gets no revocation row.
* Expected: A's Sign out ends A, never another person. For example, it waits for the in-flight refresh and skips
  `/session/end` when the refresh named someone else, or `/session/end` is told whose session to end.
* Severity: Major. It ends the wrong person's session and writes a false audit line. It needs two people in one browser, which
  is the same scenario the PR handles for refresh (W6).

### m1 (Minor): Sign out while the token is live clears the other person's cookie
* Repro (X1): the same two-people setup, but A's token is live. A clicks Sign out. The bearer sign-out ends A correctly (A's
  revocations go 1 to 2, C's are unchanged), and `signedOut()` clears the cookie, which is the other person's. Also
  `mark(false)` (`session.ts:208`).
* Result: the other person's tab keeps working until its next refresh. That refresh gets 401, and the tab shows "Please sign
  in again". A new tab shows the plain card.
* Their server session is not revoked. They just lose "stay signed in" with no reason given. Part 1's server clears the
  cookie whoever owns it; part 2 is where it gets called.

### m2 (Minor): a revoked stale tab clears the browser's mark for the person who is signed in now
* Repro (X3): the same setup (A on tab a, B's cookie and mark). The owner calls `POST /platform/staff/{A}/sign-out-everywhere`.
  A clicks a My account section on tab a: the call gets 401, then `endSession(code)` runs, then `drop()`, then
  `put(..., keepMark: false)`, which runs `mark(false)` (`session.ts:106, :90`).
* Result: B's mark is gone, but B's cookie is still live. A new tab shows the plain card, with no refresh (0 refresh calls),
  instead of opening as B.
* Earlier m4 fixed this only for `setStaffToken(null)` and the refresh path. The live-token 401 path (`send`, `:252`, and
  each page's own fetch) still clears the mark.

### m3 (Minor): a tab already on the sign-in card never notices a sign-in in another tab; signing in there shows "You signed in on another device" in the same browser
* Repro (X5): tab b is on the card. Person C signs in on tab a, then (tab b showed no change) signs in on tab b too. Tab a's
  next click shows "Signed in elsewhere / You signed in on another device" with "Sign in again here", and the mark is cleared.
  A new tab is not restored, though the cookie is C's and live.
* Nothing listens for the mark (no `storage` event), so the second tab invites a second sign-in. AG-1-55's "another device"
  wording is then wrong.

### Known, seen again (not counted): a new tab whose restore gets 503 shows the plain card, and a key does not retry (round 1 m1, left as is in the PR body).

## What held
* Unattended tab (X6): signed in on the Activity log and left 5 h with no use (10 fast-forwards of 30 min). It made 0 refreshes
  and sent 0 calls without a token. The page stayed as it was. Nothing keeps a session alive without the person.
* Same-person sign-out across windows: PF-31's broadcast (`drafts.tsx:76`) ends the other windows. This was the earlier
  rounds' result, and it was not contradicted.
* Token and cookie: the access token is in module memory only (no sessionStorage or localStorage key on the card path). The
  mark is "1". The cookie is `HttpOnly; Secure; SameSite=Strict; Path=/api/platform/session`, and the refresh door needs
  `X-Requested-With`. `document.cookie` cannot read it.
* A refresh that names another person (key path): the tab ends with "Please sign in again" and never takes on the other
  person (builder's W6; not contradicted here).
* After the restore 503, the outage pause (one refresh per 30 s) and the dormant 503 path send nothing without a token
  (builder's W8; not contradicted).
* CDK: `refreshTokenValidity: Duration.days(3650)` is set on `name === "staff"` only (`service.ts`). `own-staff` and `clients`
  are unchanged.
* Not run this round: 200 % zoom, 1024 px, screen reader (the earlier round checked the notice at 1024 px). No paid calls, US$0.

Verdict: Changes 2311276dd3ef45b7fe2c4fd6a9f6494d5294c135

## Fresh round 2 (diff 2311276..3020f9e)

Tested SHA `3020f9e56e2e7f71c1d3b402c6926abce3437c55` (diff: `web/src/modules/platform/session.ts`, W10-W12 in
`tests/check_pf4br_web_refresh.ts`). Isolated copy `fresh_brk2` on :4613, `PLATFORM_IDENTITY=local`, the Sample key ring; stopped
after (database and files removed). A Playwright script built on the test's helpers (twoPeople-style setup, `signInOnCard`,
`nextCode`; browser clock faked), kept in the git-ignored `studio/var/` and deleted. Two people: A and C, Case officers.

### Round 1 findings
* **M1 fixed.** X2 re-run (mouse and Tab+Enter): A's dormant Sign out sends 0 `POST /session/end`. C's revocations 2→2 and 3→3. No
  `signed_out` audit row for C. The cookie and C's mark are kept, and a new tab opens as C. Gate: `cookieIsOf` (`session.ts:57, :216-223`).
* **m1 fixed.** X1 re-run: A's live sign-out goes with `credentials: "omit"`. A's revocations 4→5 and C's stay at 4. C's cookie and
  mark are kept, and a new tab opens as C.
* **m2 fixed.** X3 re-run: after the owner's sign-out-everywhere on A, A's tab is 401 and shows the card. C's mark is kept, and a
  new tab opens as C (one refresh).
* **m3 fixed for its repro.** X5 re-run: tab b, already on the card, takes up C's sign-in from tab a by itself (one refresh, no
  password) through the `storage` listener (`:164`). Clicks in both tabs afterwards: no "another device". The same-person case
  below is still open.

### New findings (0 Blocker, 0 Major, 3 Minor)
* **n1 (Minor): the same person signing in twice in one browser still clears the live mark and says "another device".**
  * Why: the mark names the person, not the session (`cookieIsOf`, `:57`). Each sign-in revokes the person's older sessions
    (`service.ts:192`).
  * Repro N1: A is signed in on tab a. Tab b is on the card with no mark, and A signs in there. Tab a's next click gets 401
    `SIGNED_IN_ELSEWHERE`. `put` sees the mark equal to A's hash and removes it (`:96`).
  * Result: tab a shows "You signed in on another device" inside the same browser. The mark becomes `null` while A's new cookie
    is live, and a new tab shows the plain card (0 refreshes).
  * When it happens: the m3 listener makes this rarer, but a card that did not restore (the known 503 case) or the sign-in page
    opened directly still reaches it. This is round 1 m2 and m3 for one person.
* **n2 (Minor): a stale tab's refresh answer can take the browser's cookie and mark back from the person who signed in later.**
  * Repro N3: A's dormant tab a sends its refresh. The answer is held, using Playwright's `route.fetch()` and then a held
    `fulfill`. Meanwhile C signs in on tab b, and then the answer lands.
  * Why: the refresh re-seals the cookie with `Set-Cookie` (`refresh.ts:100`). `refreshStaffToken` keeps it because tab a's
    `memory` did not change (`:130`), and it writes the mark back to A's hash (`:141`).
  * Result: the cookie and mark are A's again. C's tab then refreshes as A, so it ends with "Please sign in again". A new tab
    opens as **A**, although C signed in last.
  * Limits: the window is one refresh round trip, and A was already signed in on that browser, so no third person gains
    access. The cookie overwrite comes from part 1; the mark write-back is new in this diff.
* **n3 (Minor): a tab where someone is typing on the card is replaced without notice when another sign-in happens in the browser.**
  * Repro N8: A's tab showed "Please sign in again" because the cookie was C's. A typed their email into the card. Meanwhile C
    signed out and signed in again on another tab.
  * Result: tab a became C's account, and A's typed email was gone. This adds no access, because a new tab opens as C anyway.
    But A is looking at someone else's account mid-task, with no message.
  * The listener (`:164`) does not check whether the card is being used, or whether this tab's last session was someone else's.

### What held (round 2)
* **Same person, one session, two tabs (N1b).** A's live sign-out ends the restored tab d (card), clears the cookie and the mark,
  and the next new tab shows the plain card.
* **Mark flips back (N2).** The order was A, then C, then A again on tab e. C's dormant tab refreshes, gets A's token, and ends
  with "Please sign in again" (the mark stays A's). C's Sign out then sends no `/session/end`. Revocations are unchanged
  (A 7→7, C 2→2), the cookie is kept, tab e stays A, and a new tab opens as A.
* **Forged mark (N4).**
  * A garbage mark is corrected by the next restore.
  * C's live sign-out under a forged mark keeps the cookie, but the bearer sign-out revoked it, so the next new tab shows the
    card. The mark is only a hint: page script that could forge it could call `/session/end` itself.
* **Stand-in session with C's cookie (N5).** The stand-in's sign-out sends no cookie (`remembered` is false), ends only A
  (9→10, C 4→4), and keeps C's cookie and mark. It made 0 refreshes.
* **Storage storm (N6).** Five tabs on the card: C's sign-in brought exactly 1 refresh per tab, all signed in as C. C's
  sign-out put all five back on the card with 0 refreshes. A's sign-in then brought 1 more per tab. There was no loop: the
  same-value `setItem` and the `null` value fire nothing.
* **Sign-out during a held refresh, same person (N7).** One `/session/end` was sent, A's revocations went 12→13, there was 1
  `signed_out` audit row for A, and the cookie and mark were cleared. The tab shows the plain card, not "Please sign in
  again", and a new tab shows the card.
* No page errors. No paid calls, US$0. Not run: zoom, 1024 px, screen reader (the diff changes no layout).

Verdict: Approve 3020f9e56e2e7f71c1d3b402c6926abce3437c55
