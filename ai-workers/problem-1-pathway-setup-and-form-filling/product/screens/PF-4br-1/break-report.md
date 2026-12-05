# Break report: PF-4br part 1 (R1.5 staff sign-in: staff stay signed in for 28 days unused through an HttpOnly refresh cookie)

Tested SHA: `4c8cf3ce04c40a41adfaacd3f5d5cc7456d78839` (branch `claude/runtime-pf4br-refresh`), change under test `git diff 9b6d7348e5..4c8cf3ce04`.
Runtime row, no screen: attacked the API (`POST /api/platform/session/refresh`, `.../sign-in/code`, `.../sign-out`).

**Verdict: Changes.** 1 Major, 3 Minor. Nothing Blocker.

## How it was run
* The shared checkout had **uncommitted edits** while I worked (`git status`: `refresh.ts`, `sign-in.ts`, the check and the fake
  modified; `refresh.ts:116` read `void who;   // MUTANT`). Another lane is mutating that checkout, so every result below
  comes from a clean `git archive 4c8cf3ce04` copy in my scratchpad (node_modules linked), never from the shared tree.
* Harness: a scratch copy of `tests/check_pf4br_refresh.ts` (own scratch database on 127.0.0.1:54329, fake clock, local stand-in
  and the recorded Cognito fake), with the attacks added. Never :4400. Nothing committed.
* Baseline on the clean copy: **54 passed, 0 failed**.

## Findings

### M1 (Major): signing out needs a live access token. When the token has ended, the refresh cookie survives sign-out for 28 days
* Done-when: "sign-out clears the cookie and a later refresh with the old value is 401". `POST /session/sign-out` is
  `@AnyStaff` (`routes.ts:49-52`), so the guard refuses an expired or missing bearer before `StaffRefresh.signedOut`
  (`refresh.ts:126-127`) can clear the cookie. The cookie is HttpOnly, so page script cannot remove it. Only a server answer can.
* Repro (local): sign in (cookie c, token t); move the clock 2 h; `POST /session/sign-out` with `Bearer t` and cookie c gives
  **401, no Set-Cookie**. Without a bearer: 401, no Set-Cookie. Then `POST /session/refresh` with c and the header gives
  **200 and a new token**. Cognito takes the same guard path. The fake could not show it because aws-jwt-verify checks `exp`
  on the real clock, not the fake one.
* Why it matters: a laptop that slept past the hour, or a refresh that fails with a 503, then "Sign out" leaves the person
  signed in for anyone who opens a tab. Part 2's refresh-then-sign-out cannot get around this when the refresh itself fails.
  Fix direction (the builder's choice): sign-out always answers the clearing Set-Cookie, even on 401, or it also accepts the
  sealed cookie (with the header) as proof of whose session to end.

### m1 (Minor): a brief failure to verify the token during a refresh clears the cookie
* `refresh.ts:114` `verify(token).catch(() => null)` treats any error as "another session". `cognito.ts:44-45` already turns
  every verifier error, a failed key-set fetch included, into `IdentityRefused`.
* Repro (Cognito): make the first `verifier.verify` throw `FetchError("fetch failed")`, as a key-set fetch after a Cognito key
  rotation would. Refresh gives **401 SIGN_IN_AGAIN and `Max-Age=0`**. The same cookie value refreshes fine (200) on the next
  call, so an outage, not the session, was refused, but the browser has already deleted the cookie.
* Expected: 503, cookie kept, the same as the Cognito outages below (which hold).

### m2 (Minor): two cookies with the same name: the first one wins, including one planted by an attacker
* `cookieOf` (`refresh.ts:58-63`) takes the first `xr_staff_refresh`. Browsers send the cookie with the more specific path
  first, so a cookie set from a sibling subdomain (`Domain=` parent, `Path=/api/platform/session/refresh`) goes first.
* Repro (both adapters): `Cookie: xr_staff_refresh=junk; xr_staff_refresh=<valid>` gives 401 and clears the real cookie. The
  planted one stays, so every later refresh fails (a lasting lockout). `Cookie: xr_staff_refresh=<attacker's>; xr_staff_refresh=<victim's>`
  gives 200 with the **attacker's** session (`/me` shows the attacker's staff id). The victim then works inside the attacker's account.
* Needs the power to set a cookie on a sibling host. A `__Host-` name would block that, but it requires `Path=/`. Fix
  direction: refuse, without clearing, when more than one cookie has this name.

### m3 (Minor, Unconfirmed): rotation and two tabs; the rotation pass line may describe something Cognito does not offer
* Repro: `fake.rotate(true)`, then two refreshes with the same cookie at the same moment. One gives 200 and a new cookie; the
  other gives **401 and a cleared cookie**. Whichever answer arrives last decides whether the person stays signed in
  (`refresh.ts:111`). This is the same case as the review's question 1, and the CDK turns no rotation on today.
* Unconfirmed against AWS's documentation (not read today): with refresh token rotation on, Cognito issues refreshed tokens
  only through `GetTokensFromRefreshToken`, and `AdminInitiateAuth` `REFRESH_TOKEN_AUTH` is not available. If that is right,
  the check's "Cognito, rotation" PASS line tests a path that does not exist. Part 2's CDK should pin rotation off.

## Already raised by the review (not counted again)
The missing-header refusal shares the `SIGN_IN_AGAIN` code (review nit 3). At this SHA it answers 401 `SIGN_IN_AGAIN` and keeps the cookie.

## What held (pass at the tested SHA)
* **Idle edges:** exactly 28 days gives 200; 28 days + 1 ms gives 401 with the cookie cleared; `Max-Age` 2,419,200 s matches.
  A `last_used` 59 s in the future gives 200, 61 s gives 401. A sealed `auth_time` in the future gives 401.
* **Replay:** the first cookie still refreshes after a newer one was issued (200 at +1 h and at +20 days). The cookie is
  stateless, and the spec asks for no single use. Sign-out, a second sign-in, deactivation, a two-step reset and a firm lock
  each end every copy (verified for each).
* **Hostile cookies:** a value sealed for another purpose, a tampered value, or none gives 401. A 12 KB value gives 401; a 70 KB
  header gives 431 (Node refuses it).
* **Missing header:** no `X-Requested-With`, or an empty one, gives 401 with no Set-Cookie and the cookie kept. A cross-site
  request cannot sign anyone out.
* **Firm and person states:** a DELETED or SECURITY_LOCK firm gives 401 and clears the cookie. PAYMENT_HOLD, ABANDONED and
  PROVISIONING give 200, as the guard (`service.ts:144-146`) does. A suspended person gives 401. A person deactivated and then
  set ACTIVE again still gets 401 on the old cookie (the revocation row stays). The lock and its lift write revocation rows
  (`firm-lock/service.ts:80`).
* **Races (both adapters):** sign-out at the same time as a refresh: 8 tries, 0 tokens still accepted by `/me`, 0 cookies that
  refresh again. Deactivation at the same time as a refresh: 5 tries, 0 tokens left working.
* **Cognito answers:** a refreshed token with a later `auth_time`, or for another person's `sub`, gives 401 with the cookie
  cleared, and `last_sign_in_at` does not move. An empty `identity_subject` in our row gives 401. One 500 is retried by the
  SDK (200). A 500 on every retry gives 502 and a throttle on every retry gives 503, both with the cookie kept. A hang gives
  503 at 3.0 s with the cookie kept. `ResourceNotFound` gives 503 with the cookie kept. After each outage, the next refresh works.
* **Sign-out when Cognito fails:** if `AdminUserGlobalSignOut` gives 500, sign-out still answers 200, clears the cookie, and
  the later refresh is 401 (our revocation row). If Cognito hangs, sign-out answers 200 at 3.0 s with the cookie cleared.
  Signing out a session already ended by a newer sign-in gives 401 `SIGNED_IN_ELSEWHERE` and leaves the cookie, which is dead
  anyway: its next refresh is 401 and clears it.
* **Leaks:** no Cognito refresh token appears in any answer body or printed line in either attack run. The baseline also scans
  every row of every table. Log lines name only the operation and the error's name.

## Not tested
* A person moved to another firm: no door does that.
* Real Cognito: whether `auth_time` survives a refresh (the staging walk). Cognito's sign-out with an expired token:
  inferred from the guard path (see M1).
