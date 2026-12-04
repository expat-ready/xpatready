# Review: PF-4br part 1, round 1 (R1.5 staff sign-in: staff stay signed in for 28 days unused through an HttpOnly refresh cookie)

Reviewed SHA: `4c8cf3ce04c40a41adfaacd3f5d5cc7456d78839` (branch `claude/runtime-pf4br-refresh`), diff only against its stack base
`9b6d7348e5` (PR #4895, PF-4bs part 4). Root `REVIEW.md` rules. Risky path (identity, sessions, a cookie): each Important
needs a fix or a one-line reason before Approve (LR-133).

**1 Important, 2 Nit, 0 Pre-existing**

## What I ran and read
* `npx tsx --tsconfig api/tsconfig.json tests/check_pf4br_refresh.ts` on 127.0.0.1:54329 (its own scratch database): **54 passed, 0 failed**, the same as the PR body.
* Spec (`task-spec.py PF-4br`, part 1 only), the PR body, `refresh.ts`, the diffs of `routes.ts`, `sign-in.ts`, `cognito-sign-in.ts`,
  `platform-staff-read.ts`, the fake, the card row; for context the guard (`identity/service.ts` authenticate and recordSignIn) and `provider.ts` signOutEverywhere.

## What holds (checked against the code)
* **Cookie** (`refresh.ts:53-55`): `HttpOnly; Secure; SameSite=Strict; Path=/api/platform/session`, `Max-Age` 28 days; the clear uses the same attributes and `Max-Age=0`. The sealed value (`sb1.v1.` base64url) is cookie-safe; COOKIE_MAX 3,800 guards the 4 KB limit.
* **No leak**: the refresh token travels in `KEPT` (a WeakMap keyed by the answer object, `sign-in.ts:173-174`), never on the object, so Nest cannot serialize it; `localSessionAfterCode` returns a fresh object each time, so no wrong-key hand-off. `call()` logs only the operation and a known error name (`cognito-sign-in.ts:99`). DW7 scans every answer, everything printed and every row of every table.
* **Idle rule** (`refresh.ts:100`): `now - l > 28 days` refused, a future `last_used` refused; tested at 27 d 23 h (pass) and 28 d + 1 s (fail), and 60 daily refreshes (no maximum length).
* **Revocation and lock**: the pre-check (`refresh.ts:102-104`) uses the same `auth_time <= latest revocation` rule as the guard (`service.ts:155-157`), the same firm statuses (SECURITY_LOCK, DELETED), then `authenticate` runs on the new token. Each of AG-1-55, AG-1-67 (reset and password row), AG-1-41 (deactivation, sign-out everywhere), the firm lock, and a Cognito-refused token has a 200 before and a 401 after.
* **X-Requested-With** (`refresh.ts:92`): checked before anything else; the missing-header answer sets no cookie (DW5 asserts `cookies.length === 0`).
* **Sign-out** (`routes.ts:50-52`): our revocation first, then the cookie cleared and, on Cognito, `AdminUserGlobalSignOut` once (DW6 counts it); a provider failure leaves the sign-out done.
* **Firm scope (PF-12, every table read scoped by firm)**: `staffOf` resolves the firm through `platform_staff_firm` (the same pattern as `service.ts:228`), then both reads use `withFirm` + `firmScope`; `signedOut` likewise.
* **Not a sign-in**: Cognito path keeps `auth_time`, so the guard's `lastSignInAt < authMs` branch (`service.ts:150`) does not fire; DW2 checks `last_sign_in_at` and the sign-in audit lines are unchanged.

## Findings

### 1. Important: the "same session" check on a refreshed Cognito token has no fail test (bug class: claim the tests do not prove)
`refresh.ts:114-115` refuses a refreshed token whose subject or `auth_time` differs from the session's. This check is what keeps
"a refresh never moves `last_sign_in_at` and never records a sign-in" true if real Cognito answers a new `auth_time`: without
it, `authenticate` at `refresh.ts:118` would take the `lastSignInAt < authMs` branch (`service.ts:150`), record a sign-in, move
`last_sign_in_at` and write an `another-device` revocation. The PR body ("What is left") relies on exactly this refusal as the
safe outcome of the founder's staging walk. But the fake always answers the original `auth_time` and the same `sub`
(`fake-sign-in.ts` REFRESH_TOKEN_AUTH: `accessToken(u, k.auth)`), so deleting line 115 leaves all 54 lines green.
**Fix:** give the fake a switch (as `rotate()`) that answers a refreshed token with a later `auth_time`, and one with another
person's `sub`; add a fail line for each on Cognito: 401 `SIGN_IN_AGAIN`, the cookie cleared, `last_sign_in_at` and the
sign-in line count unchanged. Run the mutation (line 115 removed) and record that the new lines go red.

### 2. Nit: two trailing comments on one line (bug class: readability)
`sign-in.ts:48`: `// refreshToken: Cognito's (PF-4br)   // old-code: ...`. Fix: merge into one comment.

### 3. Nit: the missing-header refusal shares the ended-session code (bug class: ambiguous error code)
`refresh.ts:92` answers `SIGN_IN_AGAIN` "Please sign in again." while keeping the cookie. Part 2 will show the sign-in card for
it, so a web bug (header not sent) looks like an ended session and is hard to find. Fix (optional): keep 401 but a distinct code
(for example `REFRESH_HEADER_MISSING`); the spec only says 401 and nothing issued.

## Questions (left-out work, P-582; not findings)
1. **Rotation and two tabs (part 2):** with refresh token rotation on and no grace period, two tabs refreshing at once with the
   same cookie: one gets NotAuthorizedException, answers 401 and clears the cookie (`refresh.ts:111`), signing the person out.
   The CDK sets no rotation today (`deploy/cdk/lib` has none). Recommendation: part 2 keeps rotation off, or sets Cognito's retry
   grace period, and its browser check opens two tabs at once.
2. **`Secure` on plain http demo:** browsers differ on `Secure` cookies over `http://localhost` (Chromium and Firefox accept;
   Safari has refused them historically). Part 2's browser check should confirm the demo browser keeps the cookie.
3. PR Question 3 (no per-address limit on `/session/refresh`): agree none is needed now; each try needs a sealed cookie.

## Journey test (reviewer role)
Not applicable to part 1: it has no page (the web change is part 2). The API journey (sign in, refresh, idle, revocations,
sign-out) is the scripted check above, which I ran. Journey score: **N/A**; the browser journey and its score belong to part 2's
review (`tests/check_pf4br_refresh_browser.ts`). No separate journey-test report written.

## Could not check
* Real Cognito: whether a refreshed access token keeps `auth_time` (the founder's staging walk, 7 Dec).
* CI (`ci`, `pr-rules`) and `run-suites.sh --changed` results: the PR lists them as pending until #4895 merges.

Verdict: **Changes** (one Important with a clear fix; no approach problem).

Reviewer: Changes 4c8cf3ce04c40a41adfaacd3f5d5cc7456d78839
