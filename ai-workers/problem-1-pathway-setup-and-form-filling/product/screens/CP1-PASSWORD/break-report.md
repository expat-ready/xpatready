# CP1-PASSWORD break report (PR #6567, head c99d7decc0)

Breaker run, 12 Dec 2026, on an isolated copy: http://localhost:4463, database xr_studio_cp1pw, PLATFORM_IDENTITY=local (the app code is the same as c308b68, which the copy runs). Clients were made with the fixture from `studio/tests/check_cp1_password_browser.ts`. Scripts were kept outside the repository. Nothing was fixed.
File references are relative to `prototype/studio/`.

## Findings

### B1 Blocker: a revoked account's reset link works again after a re-invite to a new address
- Steps: (1) Client B asks for a reset link (POST password/forgot), and the link goes to the old address. (2) The Owner revokes the client (POST /api/platform/clients/:id/portal/revoke). (3) The client's record gets a new email. (4) The Owner re-invites; the new address activates with its own password. (5) Within 30 minutes, the old link is opened: GET reset → **200**, POST {password} → **200**, and that password signs in to the account at the **new** address.
- Expected: revoking an account kills its live reset links. A link sent to an address the firm removed never opens the account at a new address.
- Actual: anyone who still reads the old mailbox takes over the re-invited account.
- Where: `api/src/platform/client-identity/password.ts:214` (`liveLink` checks only that the account is ACTIVE *now*). `staff/service.ts:223` voids invitations on revoke but not `platform_client_password_reset` rows. `staff/service.ts:194` re-uses the same account row and changes only its email.

### B2 Major: changing the password or signing out of all devices leaves reset links alive
- Steps: ask for a link, then sign in, then POST password/change (200), then POST session/end (200). The link still answers GET → 200, and POST {password} → 200. Afterwards the client's new password gets 401 and the link's password signs in. The staff action "end sessions" (POST …/portal/sessions/end) also leaves the link alive.
- Expected: a client who changes the password, or signs out everywhere, after their mailbox was read gets rid of every way back in.
- Actual: an outstanding link (up to 30 minutes old) undoes the change. Only a new forgot request or a reset voids links.
- Where: `password.ts:181-193` (change has no `updateMany … voidedAt`). The session/end path in `service.ts:123`. `staff/service.ts:222`.

### B3 Major: a suspended account's link comes back to life on unsuspend
- Steps: ask for a link → GET 200. The Owner suspends ("suspected takeover") → GET 404. The Owner unsuspends → GET **200**, and POST {password} → 200; that password signs in.
- Expected: suspending kills live links, since suspension is the firm's answer to a suspected takeover.
- Where: `password.ts:214`. Neither suspend nor unsuspend touches reset rows (`staff/service.ts:211-229`).

### B4 Major: anonymous forgot requests use up the firm's daily email cap; no limit per email
- Steps: POST password/forgot with one client's email, changing the address each time. On this copy (PLATFORM_EDGE none) the address is the last X-Forwarded-For hop (`identity/session/routes.ts:22-25`), so `x-forwarded-for: 9.9.9.<i>` is enough; behind CloudFront it takes real addresses. 31 requests made 31 links and 31 outbox emails for one account. The firm's `msg_send_counter` rose by the same amount.
- Expected: a cap per email whatever the address, as the sign-in door has (`LIMITS.email 25`, `sign-in.ts:143`; the header at `password.ts:8` says "as the sign-in door's", but the door has only the email+address pair).
- Actual: the limit is per email+address only (`password.ts:89`). Every link counts against `DAILY_CAP` (TRIAL 50 / ACTIVE 2000, `ports/messages.ts:21`; held at `platform/messages/send/messages.ts:308`). A few addresses can therefore (a) flood a client's inbox, (b) void every earlier link and so lock the client out of resetting, and (c) hold **all** of a trial firm's email (invitations, real reset links) for the rest of the day.

### B5 Minor: the first email to arrive can carry an already-voided link
- Steps: 4–6 forgot requests in parallel from different addresses. Polling the demo inbox, the first reset email to land was a **dead** link while the live one was still QUEUED; about 15 s later all were DELIVERED and the newest was the live one.
- Effect: a client who asks twice and clicks the first email to arrive sees "This link no longer works". This follows from voiding links (`password.ts:121`) while delivery is asynchronous (`password.ts:97`).

### B6 Minor: the "reset requested" audit line names the client as actor, though anyone can trigger it
- `platform.client.password_reset_requested` is written with `actor = person:<id>`, `actor_type CLIENT` (`password.ts:123`, `line` at 220). The request is anonymous: in B4, 31 such lines claim the client asked. The words should not attribute the request to the client.

### Nits
- N1: the new password can be the same as the current one (change → 200) and the same as the old one on reset.
- N2: `no-referrer` is a `<meta>` added by React after load (`sign-in-page.tsx` ResetPasswordPage effect). The HTML answer for `/portal/*/reset/*` sends no `Referrer-Policy` header, so it depends on the browser's default.
- N3: the forgot and change limits are in-memory `Tries` (`password.ts:76-77`): one per server process, reset on restart (the same as sign-in's).

## What held
- Enumeration: a known and an unknown email get the same 202 status and the same body and ETag. Headers are the same apart from `x-request-id`. Timing over 10 tries each: known 403–407 ms, unknown 402–407 ms. A non-English email, an unknown firm and a paused account are also silent. Malformed input fails the same way whether or not the account exists (422 in about 2 ms; input-dependent only).
- Rate limit: letter case, edge spaces and NBSP all count as one email: 8 variants from one address → 5 links. The change limit: 5 wrong tries, then 429, per account across sessions.
- Links: a race of 10 parallel POST reset → exactly one 200, and only that password works. A used link, another firm's key (sample-solo), an upper-case firm key, a token with one letter's case flipped, a bad format, a dot-dot path and 500 characters → the one 404 RESET_LINK_DEAD. A GET does not use up the link. An invalid body on a live link → 422 and the link stays live; on a dead link → 404 before the body is read. Parallel forgots leave exactly one live link.
- Sessions: after a reset, older sessions → 401 SESSION_ENDED, no session is handed out, the old password is refused and the new one works. Change: the old token and other devices → 401, the fresh token → 200. Change with a session ended by session/end → 401 and nothing changes. A new password equal to the email (any case or spaces) → 422.
- Planes: a staff token on password/change and session/end → 401. A client token on staff suspend and sessions/end → 401. No token → 401.
- Input: extra fields, wrong types, a 200 000-character password, `__proto__`, arrays → 422. Non-JSON or `null` → 400. Answers are `no-store`.
- Secrets: 220 audit lines from this run contain no password, email, token or `/reset/` link (`row_to_json` scan). The api.log records the route template only (`/reset/:firmKey/:token`).
- UI at 1024 px: triple Enter on Forgot, double-click on Save new password, Change password and Sign out of all devices → one POST each. After a reset the token leaves the address (replace), and Back goes to Forgot, not the token page. A dead link shows "This link no longer works" with no form and "Ask for a new link". Reload after a change stays signed in, and Back after sign-out-all stays at Sign in. Keyboard order: password, Show password, Save new password. 512 px (200 % of 1024) has no sideways scroll. No page errors.

## Round 2 (head 799134ce; app code unchanged at 44da8663)

Fresh isolated copy `cp1brk` on :4466 (database xr_studio_cp1brk, PLATFORM_IDENTITY=local; stopped and removed after the run). The round-1 scripts were re-run against it, then the new code was attacked.

### R2-1 Major: five forgot requests with a made-up firm key lock a client out of password reset
- Steps: send POST /api/portal/password/forgot `{firmKey:"no-such-firm", email:<client's email>}` 5 times from 5 addresses. Then send the client's own request with the real key `sample-firm` from a new address → 202, but **no link is made and no email is sent**. The same happens when the 5 tries use another firm's key (`sample-solo`) with the email in other letter cases or with spaces.
- Expected: the per-email limit (B4's fix) counts only requests that could reach this account. It should not stop the client's own request for a link.
- Actual: `forgotEmailTries.take(email, now)` (`password.ts`, forgot) runs before the firm is looked up, and its key is the email alone, shared by every firm. Anyone who knows the address can repeat 5 bogus-firm requests every 15 minutes. The client then never gets a reset email, and nothing is written to the audit trail. The fake firm key means none of the attacker's requests puts a live link in the client's inbox.

### Nits
- R2-N1: in theory, a link can outlive a sign-out made in the same millisecond. `signOut` takes `max(now, authTime, last_sign_in_at)` (`service.ts:122`) and ignores the account's earlier `sessions_ended_at`. A link pushed one millisecond ahead (`born = set_at + 1` after a change or reset in that millisecond) is then younger than the ending. I could not hit this on the real clock: 10 rounds of forgot and sign-out in parallel left every link dead.
- R2-N2: a sign-in with the **new** password whose check overlaps the reset's commit is refused as a wrong password (`stale`, `sign-in.ts:95,107`). It happened only in the sub-millisecond window. All later tries worked, so this is noted, not a finding.

### Round-1 findings re-checked
- B1 holds: revoke, then a new email, then re-invite and activate → the old link gives GET 404 and POST 404, and its password does not sign in.
- B2 holds: after change and then sign-out-all, the old link gives GET 404 and POST 404, and the client's password still works. After the firm's End sessions the link gives 404.
- B3 holds: suspend then unsuspend → the link gives GET 404 and POST 404.
- B4 holds for flooding: 8 requests from 8 addresses → 5 links. R2-1 is the new gap the fix opened.
- B5 holds: the 3 links that had arrived were all live (GET 200); using the oldest voided every other link (404) and left 0 live rows.
- B6 holds: all 34 request lines have actor `system:portal-forgot-password` (SYSTEM).
- N1 holds: changing to the same password → 422 "Choose a password that is different from your current one." With a wrong current password, the wrong-password error comes first, so there is no oracle.

### Also held in round 2
- A link asked for right after sign-out-all, right after a change, or after a plain sign-in → live (200). The link from before the change → 404.
- Race of 10 parallel POST reset → exactly one 200, and only that password signs in.
- Sign-in race, old password, against a reset: 16 resets, 11 old-password sign-ins accepted while each reset was in flight, 0 of those sessions alive afterwards. Against a change: 21 accepted, 0 alive.
- Sign-in race, new password, during a reset: refused until the reset commits, then 200 every time.
- Enumeration: the known and unknown email both take 403 ms and get the same 202. 201 audit lines contain no password, email or link.
