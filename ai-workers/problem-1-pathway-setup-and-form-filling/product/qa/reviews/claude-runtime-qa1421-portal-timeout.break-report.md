# Break report — QA-1421 (the portal warns before it signs a client out), PR #7736

Breaker (fresh context, did not build it), 18 Dec 2026. Commit under attack: `e6b489ee0dc376a3404c1265fe6d48dc40068a1c`
(branch `claude/runtime-qa1421-portal-timeout`). Own isolated copy `qa1421br` on :4438 (AI_LIVE=off, PLATFORM_IDENTITY=local,
PLATFORM_CLIENT_TEST_SESSION_SECONDS=60), stopped afterwards. Fixtures: the check's Sample-client pattern (SQL people, Owner
invite as user-R, activation link from the demo inbox). Scratch scripts outside the repo. US$0, no model call.
Note: while I ran, the owning session moved HEAD to `6e20623578` (a test-only commit) and left uncommitted edits in
`client-identity/service.ts` (stay now writes a `platform.client.session_kept` line), `staff/service.ts`, `session-warning.tsx`
(effect deps) and the check. None changes a finding below; re-check M1 against the audit-line version.
Scope: sessions and sign-in for the client portal (the PR body; no concept.md). Severity: Must = Blocker/Major, Should = Minor.

## Findings

### M1 (Must, Major) — one stolen client token now lives for ever; the PR says "no security change"
- Did: signed in as Client A, called `POST /api/portal/session/stay` with the token, then again with the new token (chained),
  and 20 times at once with the first token.
- Expected (brief: "Session length stays 60 minutes (no security change)"): a token, however obtained, gives at most what it gave
  before: 60 minutes, or a bounded extension tied to the person being there.
- Actual: every stay → 200 with a new full-length token for the same `auth_time`; chained stays → 200; 20 concurrent stays → 20
  × 200 = 20 distinct live tokens; the old token still opens `/api/portal/me` (200) after the stay. No absolute end
  (`auth_time` is never compared with a maximum), no rotation. So whoever holds a client bearer token (it sits in
  sessionStorage, readable by page script: the named PF-4ps-ck gap, `session.ts:5-6`) can call stay every 59 minutes and keep
  the account open indefinitely, also after the client closed the tab, until the client signs out or changes the password.
  Before this PR such a token died within 60 minutes. That is a change in the security property, not only an accessibility
  one; the PR body's "The session's length stays 60 minutes: no security change" is not true as written. The body's Question (1)
  asks only about attended sessions, not about a token taken from the page.
- Where: `api/src/platform/client-identity/service.ts:124-127` (stay issues from `c.authTime` with no cap and no
  revocation of the token it replaces); `routes.ts:25-27`.
- Fix options for the Lead (not mine to choose): an absolute cap from `auth_time` (e.g. N hours, then Sign in again), and/or
  stay refused for a token that was already renewed (rotation); or the Lead accepts it in writing and the PR body says so.

### S1 (Should, Minor) — the return-path filter can be walked out of with `..` (crafted entry only)
- Did: put `xr-portal-return` = `{ firmKey: "sample-firm", sub: <Client C>, path }` in sessionStorage, then signed in as C.
- Expected (`session.ts:64` "never sign-in, set-up or reset, never another firm's"): Home for any such path.
- Actual: `/portal/sample-firm/x/../../platform/firm` → landed on `/portal/platform/sign-in`; `/portal/sample-firm/%2e%2e/sample-solo`
  → landed on `/portal/sample-solo` (another firm's portal; arriving there with a sample-firm session ends it everywhere,
  `portalTokenFor`, `session.ts:122`); `/portal/sample-firm/x/../sign-in` → Sign in; `/portal/sample-firm/x/%2e%2e/reset/abc` →
  `/portal/sample-firm/reset/abc`. `returnable` checks the raw string prefix, but the browser resolves `..`/`%2e%2e` when the
  router pushes it. Same origin only (no open redirect found); needs script that can already write sessionStorage, and a real
  `location.pathname` never holds `..`, hence Minor.
- Where: `web/src/modules/portal/session.ts:65-70` (check `new URL(path, location.origin).pathname` instead of the raw string).

### S2 (Should, Minor) — the PR body says a pause ends the session; it does not
- Did: Client C signed in; account set SUSPENDED → stay 401 CLIENT_PAUSED; REVOKED → 401 CLIENT_REVOKED; set back ACTIVE → the
  pre-pause token's stay → 200.
- Expected (PR body: "Sign-out, a password change or a pause still end it"; `service.ts:121` comment says the same).
- Actual: a pause only refuses while it lasts (KEEPS_SESSION, by earlier design); after a restore the old session and stay work.
  Behaviour is pre-existing and arguably right; the words are wrong. Where: PR body; `service.ts:120-122`.

### S3 (Should, Minor) — Stay does not invalidate the token it replaces
- Did: stay, then `/api/portal/me` with the old token → 200 until its own end. Part of M1's mechanism; listed separately in case
  the Lead accepts M1 but wants rotation. Where: `service.ts:124-127`.

## What held (attempted, no finding)
- Stay with: no token (401 NOT_SIGNED_IN); a firm-staff token (401 "not one this server issued for a client portal"); a tampered
  `exp` (401); a forged signature and `alg: none` (401); an expired token (401 TOKEN_EXPIRED); after Sign out, new and old token
  (401 SESSION_ENDED); after a password change, the pre-change token and a token stayed before the change (401 SESSION_ENDED);
  after a forgot-password reset, the old token (401 SESSION_ENDED); paused (401 CLIENT_PAUSED); revoked (401 CLIENT_REVOKED); firm
  closed (401 FIRM_CLOSED). `GET` → 404. Answer carries `Cache-Control: no-store`; CORS preflight from another origin → no ACAO.
  Stay keeps `auth_time`, so sign-out and password change still end stayed sessions. (System-staff token not tried: the copy had
  no system sign-in; the client plane's own key and `plane: "client"` check refuse it by construction, `local.ts:32-41`.)
- Setting: loader refuses `PLATFORM_CLIENT_TEST_SESSION_SECONDS` outside `local`+`local` and under 10 s (`settings.ts:225-226`);
  off the local stand-in stay answers SIGN_IN_NOT_SET_UP (no Cognito client pool on main, as the PR says).
- Dialog (1440 px): `alertdialog`, name = its title, description = the end time and words; focus on Stay signed in; Tab/Shift+Tab
  stay inside (Sign out ↔ Stay); Escape and an outside click keep it open; the page behind is `aria-hidden`; the per-second
  "Time left" is not a live region (no chatter). Double-click Stay → one POST. Sign out from the dialog → "signed out on all
  your devices", old token 401, no return kept.
- Network off at Stay: "We couldn't reach the portal. Check your connection and try again." (`role=alert`), dialog stays open,
  focus back on Stay; network on, Stay again → closes. Retry works.
- Reload during the warning: the dialog is back at once with focus on Stay. Run-out: Sign in with "You were signed out after 1
  minute. Sign in again to carry on." in a `role=status` notice, focus on the H1; signing in as the same client returns.
- Return path: another client's case id → "We can't find that case" (no leak); another client signing in → Home (the check);
  `?next=https://evil.example` stays a same-origin query with no effect; `%5c%5c`, `..%2f` and U+2028 entries stay inside the portal.
- Two tabs (the second opened from the first, so its sessionStorage is a copy): both warn; Stay in one does not reach the other,
  which ends at its own time with the time-out words (per-tab sessions, as designed). A fresh tab after expiry → plain Sign in.
- 390 px, 1280×720 at 200 % (640×360 CSS px): the dialog fits, buttons 44 px high, axe 0, no sideways scroll. At 320×256 the
  dialog (294 px) is 19 px taller than the viewport and its title is cut off at the top with no scroll (`fixed`, centred);
  WCAG 1.4.10 asks for 320×256 only for content, so noted, not graded.
- Not tested: typing in the questionnaire page (`questions-page.tsx`) across Stay — no questionnaire fixture; its read is not
  keyed on the token and `io` is used only by saves, so it should hold.

## Recheck on 1f4faab285 (same copy qa1421br on :4438, fresh database, stopped after)
- **M1 closed.** Chained (each stay from the newest token): 11 × 200, the 12th and 13th → 401 SESSION_MAX_AGE. 30 at once from one
  token → exactly 11 × 200, 19 × SESSION_MAX_AGE; a second wave from those 11 tokens → all 401 (the count is per sign-in time, so
  any token of that sign-in shares it). Sign-out racing 20 stays: the stays that won (11) give tokens that answer 401
  SESSION_ENDED right after. A new sign-in racing a stay: both 200, the sign-in gets its own sign-in time and its own 11 (it needs
  the password, as intended); the old session stays at its limit. 11 audit lines, no float drift in `auth_time` across chained
  tokens (100,000 values tried). Browser: the 12th Stay lands on Sign in with "You've stayed signed in for as long as the portal
  allows. Sign in again to carry on.", keeps the page, and signing in returns to it. A taken token now lasts at most ~12 hours.
- **S1 mostly closed; one Should left (S1b, Minor).** Refused, now Home: `%2E%2E` (upper case), `.%2e`, `..%5C`, plain `\`,
  `%2f`, `x/..`, `./account`, a tab, `?/../..` and `#/../..`. `%252e%252e` stays literal inside the firm (Not found, no traversal).
  Still passing `returnable` (crafted sessionStorage only; a real pathname never carries them):
  `/portal/sample-firm/Sign-In`, `/SIGN-IN?x` and `/sign-in#x` → signed in on a **blank page** (Sign in's `Navigate` points at
  itself; only a reload recovers); `/Reset/abc` and `/Activate/abc` → the reset/activation page ("This link no longer works")
  while signed in. Cause: the router matches case-insensitively and `#` is not a stop character, while the regex is
  case-sensitive and stops only at `/`, `?` or the end (`web/src/modules/portal/session.ts:72`). Fix: test the lower-cased path
  and add `#` to the stop set (or refuse `#` outright).
- **S2 closed** (PR body and `service.ts` comment now say a pause refuses while it lasts). **S3 accepted** with its reason (the
  replaced token ends at its own time, ≤ 60 min; the stay limit now bounds it). **Open: no Must; one Should (S1b).**
