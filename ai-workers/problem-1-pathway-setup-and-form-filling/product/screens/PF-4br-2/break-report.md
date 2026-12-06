# Break report: R1.5 PF-4br part 2 (staff web session: memory-only token, refresh through the HttpOnly cookie, new-tab restore, sign-out)

Tested SHA: `c4a1ec3ac6be09b4098367664efe0d24a8c0c376` (branch `claude/youthful-dirac-8qdtvr`), change `git diff origin/main...c4a1ec3ac6`.
Runtime row (no screen of its own): attacked `web/src/modules/platform/session.ts` in a real Chromium against an isolated copy.

**Verdict: Block.** 1 Blocker, 2 Major, 3 Minor.

## How it was run
* Isolated copy `runtime_pf4br2b` on :4592 (never :4400), `PLATFORM_IDENTITY=local`, the Sample secret-box key ring; stopped after.
  Playwright scripts kept outside the repository (scratchpad). Browser clock faked with `ctx.clock` (the server's is real);
  the cookie's `last_used` resealed with the Sample key (the check's `aged()`). Staff made by invitation as Case officer or Admin.
* While I worked, another session changed the shared tree (`tests/check_pf4br_web_refresh.ts` uncommitted; a `review.md`
  appeared here). No web or API file differed from the SHA, so the build I attacked is the SHA's. The builder's check was
  not run (it writes screenshots into `screens/PF-4br/`, outside this report).

## Findings

### B1 (Blocker): a tab refreshes into another person's session and keeps the first person's page
* `refreshStaffToken` (`session.ts:105`) takes whatever token the cookie gives and keeps `before.handle`. It never checks that
  the token's subject is the same person, so cached answers and query keys stay as they were. The cookie belongs to the
  browser and is shared by every tab. Each tab's memory session is its own.
* Repro (one browser profile, staff A and B, `s2`): tab 1 signs A in on the card. Tab 3 opens `/account` and is restored as A.
  Both are left unattended for 61 min, so both go dormant. Tab 1's session then ends locally without Sign out: M1 or M2
  below. Either clears the mark and sends no PF-31 sign-out message. Tab 2 opens `/account`, gets the plain card (no restore)
  and B signs in. The cookie is now B's. Back in tab 3 (A's), press Shift: the refresh is **200 with B's token**. The
  bearer subjects of tab 3's requests go `A,A,A,A,A,A,B,B,…`. Tab 3's My account now shows B's name, email and role, with
  no sign-in and no notice. Everything tab 3 does from then on is done and audited as B.
* Held, for contrast (`s1`): when tab 2 uses **Sign out** first, PF-31's broadcast (`drafts.tsx:76`) ends tab 1 as well,
  so no flip happens. The flip needs a local end that sends no broadcast, and M1 and M2 are two everyday ways to get one.
* Expected: a refreshed token for another subject (or another `auth_time`) is treated as a new person: `setStaffToken`,
  every answer dropped. Or the tab ends with "Please sign in again".

### M1 (Major): the first click after an idle hour on a direct-fetch download signs the person out here and leaves the cookie live
* A dormant remembered session has `staffToken() === null` (`session.ts:130`). Pages that call `fetch` directly, not
  `staffApi`, then send no bearer. Their 401 branch `staffToken() === token` (null === null) calls `setStaffToken(null)`,
  which clears the mark (`session.ts:77`). The refresh started by the same click's pointerdown then answers 200 and is
  thrown away (`memory !== before`).
* Repro (`s4`, Admin): `/money/exports` → Start export → wait for Download. Fast-forward 61 min twice (the timer
  refresh, then dormant). Click Download: `GET …/invoices.csv` **401 with no Authorization**, then `POST
  /session/refresh` 200. The page shows the plain "Sign in to your firm" card with no reason given, and localStorage has
  no mark. The cookie is still there, and replaying it is **200**. A new tab shows the card. So the person looks signed
  out, but a live 28-day session stays in the browser and Sign out was never called.
* Same pattern, by reading the code: `client-money/exports/page.tsx:29`, `settings/support-page.tsx:25`,
  `invoices/detail.tsx:30`, `monthly-check/page.tsx:29`, `send-statement.tsx:24`, `identity-panel.tsx:38/52`. Some
  direct fetches don't end the session but fail with a false error: `reports-page.tsx:125` ("The export did not
  work"), and the retainer, agreement and signature `fetch(l.url)` downloads send `Bearer null`.

### M2 (Major): a 503 on refresh ends the session here instead of "leaving it as it is"
* `refreshStaffToken` answers `!!read()` on a non-401 (`session.ts:111-112`), and `read()` returns a dormant remembered
  session (`:54`), so a refresh the server could not answer reports success. `staffApi` (`:198`) then sends with no bearer,
  the 401 goes to `setStaffToken(null)` (`:218`), and the session ends with the mark cleared. The comment at `:93`
  promises the opposite.
* Repro (`s2`, step 1): signed in, dormant (61 min). `page.route` answers 503 `SIGN_IN_PROVIDER_BUSY` on `/session/refresh`.
  Click a My account section: every call goes out with `auth=-` and gets 401 (`tasks/unassigned`, `me/terms`,
  `unread-count`, `banner`, `billing/hold`, `me/account`). The plain card shows with no reason, the mark is gone, and the
  cookie is still A's and still works. A short Cognito outage signs out every returning staff member. It is also a
  trigger for B1.

### m1 (Minor): a new tab whose restore gets a 503 shows the plain sign-in card and never tries again
* Repro (`s5`): signed in with a cookie. A new tab with `/session/refresh` answering 503 shows "Sign in to your firm" with
  no words about the outage, and the mark is kept. After the route is lifted, a key press on the card does nothing
  (`used()` only acts on a session already in memory). Only a reload helps. Expected: "Could not check your sign-in. Try
  again" with a retry.

### m2 (Minor, local stand-in only): a leftover cookie overrides the stand-in session handed to a tab
* Repro (`s5`): A signs in on the card (cookie and mark). A second tab gets R's stand-in token in sessionStorage (the
  checks' hand-off) and opens `/account`. `restore()` runs (memory is empty, the mark is set) and `read()` prefers a
  remembered session (`:54`). The tab shows **A**, after a first `/me` sent with R's token. Sample only (refused off
  `PLATFORM_IDENTITY=local`), but a check that hands in a stand-in session in a browser that used the card tests the wrong person.

### m3 (Minor): a sign-out that crosses an in-flight refresh can leave a (dead) cookie behind
* Repro (`s3`, step 5): dormant. Press a key, so the refresh is held 3 s at the browser. Click Sign out: `/session/end` 200
  clears the cookie, then the late refresh answer sets it again. The server refuses it (replay 401: the revocation row
  holds) and the mark is gone, so nothing signs back in after a reload. Harmless today, but a dead cookie stays until Max-Age.

## What held
* W1: the token is in no storage key. Only `xr-staff-signed-in` = "1" is kept, and `document.cookie` is empty (HttpOnly).
* Unattended: after one use, 4 h of fast-forward gives one timer refresh, then polls stop. No call is sent while dormant,
  the page shows no error words and no `[data-loading]` flash, and nothing keeps the session alive without the person.
* Dormant Sign out: the click refreshes, then `/session/end` 200. The cookie and the mark are cleared, and tabs on the
  same person are ended through PF-31's broadcast (`s1`).
* The mark set without a cookie: one refresh gets 401, and the card shows "Please sign in again". Sign out while live:
  the bearer sign-out clears the cookie.
* "Please sign in again" in place: the warn Notice (`role=status`), focus moves to the h1 "Sign in to your firm", and the
  layout is clean at 1024 px (screenshot kept in scratchpad). Keyboard sign-in from the message is the builder's W4. Not
  re-run: 200 % zoom and a real screen reader.
* CDK: `refreshTokenValidity` 3,650 days is set on the firm `staff` client only, as the concept says. `own-staff` and
  `clients` are not in scope.

Verdict: Block c4a1ec3ac6be09b4098367664efe0d24a8c0c376
