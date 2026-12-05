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

---

# Round 2 (diff only, P-277)

Reviewed SHA: `dd57f4b2d149c007e417ea45257940278db081c1`; read only `git diff 4c8cf3ce04..dd57f4b2d1` (REVIEW.md §6.2). Risky path
(sign-in, sessions, a cookie): each Important fixed or resolved with a one-line reason before Approve (LR-133).

**1 Important, 3 Nit, 0 Pre-existing**

## What I ran
* `npx tsx --tsconfig api/tsconfig.json tests/check_pf4br_refresh.ts` (127.0.0.1:54329, its own scratch database, never :4400):
  **72 passed, 0 failed**, as the PR body says. Clean tree at `dd57f4b2d1` when run.

## Round 1 findings and the breaker's
| Earlier finding | State at dd57f4b2d1 |
|---|---|
| Review 1 (Important: the refreshed token's subject and `auth_time` check untested) | **Fixed, root cause.** `fake-sign-in.ts` `oddNextRefresh`; two Cognito fail lines (`check_pf4br_refresh.ts:313-321`) assert 401 `SIGN_IN_AGAIN`, the cookie cleared, `last_sign_in_at`, sign-in lines and revocations unchanged. The later-`auth_time` line is the one that proves `refresh.ts:150` (PR body: 57/58 with the check deleted; see Nit 6 for the `sub` line). |
| Review 2 (Nit: two trailing comments) | Fixed, `sign-in.ts:48`. |
| Review 3 (Nit: the missing header shared `SIGN_IN_AGAIN`) | Fixed: `REFRESH_HEADER_MISSING` (`refresh.ts:70`), asserted in DW5. |
| Breaker M1 (sign-out needs a live access token) | **Fixed for a healthy provider** by `POST /session/end` (`routes.ts:73-74`, `refresh.ts:108-117`), tested on both adapters. Not fixed when the provider is down: finding 4. |
| Breaker m1 (a key-fetch failure cleared the cookie) | Fixed, root cause: `cognito.ts:47` gives `FetchError` and `JwksNotAvailableInCacheError` the code `KEYS_UNAVAILABLE`; `refresh.ts:149,154` answer 503 and keep the cookie; DW4 lines with a thrown `FetchError` and the recovery. |
| Breaker m2 (two cookies with one name: the first won) | Fixed at `/session/refresh` (`refresh.ts:62-69,127`: 401 `REFRESH_COOKIE_DUPLICATE`, no Set-Cookie), tested. At `/session/end` the same case is caught and the cookie cleared, which is right for a sign-out, but nothing is ended: part of finding 4. |
| Breaker m3 (rotation, two tabs; Unconfirmed REFRESH_TOKEN_AUTH with rotation) | **Answered with a reason I accept:** the pass line is renamed and marked Unconfirmed, and PR Question 4 keeps rotation off in part 2's CDK with a two-tab browser check. |

## The new code, on the lead's questions
* **`withFirm` around `PlatformSession.signOut` (PF-12, the firm walls): sound.** The firm id comes from `this.id.authenticate(r.token)`
  (`refresh.ts:111`), the guard's own resolution of a token minted for the cookie's staff member, the same source the guard uses on
  the bearer route. `withFirm` runs `firmScope` on it (`firm-scope.ts:82-84`), and `inFirm` re-reads the person, grants and revocations
  under `firmScope(firmId, …)` with the firm row lock (`service.ts:58-67`). No other firm's id can reach it; no bypass.
* **Cross-site or cookie-less misuse: none found.** The cookie is `SameSite=Strict` and HttpOnly; `X-Requested-With` is required first
  (`refresh.ts:109`), and the API enables no CORS (no `enableCors` in `api/src`), so a cross-origin page cannot send the header
  without a refused preflight. Without the header: 401, no Set-Cookie, the session goes on (tested). Without a cookie (or a junk one):
  200 `signedOut` and a clearing Set-Cookie, ending nothing; a harmless no-op.
* **Can it answer `signedOut` and leave a live session? Yes:** finding 4.
* **`KEYS_UNAVAILABLE` at the guard:** `service.ts:130` passes `e.code` to `unauthorized`, so it stays a 401 with only the code changed;
  no web code matches `TOKEN_REFUSED` (the web shows its general "You were signed out" for any unnamed code, as before). Agreed: no
  behaviour change outside the refresh door.

## Findings

### 4. Important: `/session/end` answers `signedOut: true` while the session stays live whenever the provider cannot answer (bug class: success reported on failure; fix of M1 is symptom-only for an outage)
`refresh.ts:111-115`: `end()` asks `renew()` to mint a fresh access token at Cognito (`AdminInitiateAuth` REFRESH_TOKEN_AUTH) only to
learn who is signing out, and swallows every `HttpException`. When Cognito is throttled, failing or hanging (`cognito-sign-in.ts:102`
`mapProviderError`: 502/503), when its keys are out of reach (`busy()`, 503), or when two cookies share the name (401
`REFRESH_COOKIE_DUPLICATE`), `actor` stays null: no revocation row, no `platform.staff.signed_out` line, no `AdminUserGlobalSignOut`,
yet the answer is 200 `{ signedOut: true }`. Every copy of the cookie (the sealed value still opens and refreshes once Cognito is back)
and every copy of a live access token keep working. The PR body says "A live session ends exactly as at the bearer sign-out", and
part 2's web will call this door for every sign-out; the bearer sign-out deliberately makes no provider call (`service.ts:267`, #3217 r3-m2).
No line in the check covers `/session/end` during an outage.
**Fix (the builder's choice):** end the session from the sealed cookie without asking the provider: open it and run the local checks
(`renew`'s lines 125-137: one cookie, sealed, not idle, staff active, not already revoked), then write the revocation row and audit line
for staff `k.s` in its firm (as `PlatformSession.signOut` does, `withFirm` as now), clear the cookie, then try the global sign-out (a
failure there leaves the sign-out done, as at `signedOut`). At the least, a non-401 error from `renew` must not answer `signedOut: true`:
answer that 503 and keep the cookie so the page can say sign-out did not finish. **Test:** on Cognito, throttle every retry (or throw
`FetchError` from the verifier, as the m1 line does) during `/session/end`, then with the provider back the old cookie's refresh must be
401 (today it is 200), with one `signed_out` line.

### 5. Nit: "the cookie is cleared whatever happens" does not hold when `signOut` throws (bug class: cleanup skipped on throw)
`refresh.ts:114` runs outside the `try`, so `inFirm`'s re-check (401 `SESSION_REVOKED` when a revocation lands between line 111 and 114,
409 `ROLES_CHANGED`) or a database error answers before `clearCookie` at line 115. The session is already dead in the race, so the
next refresh clears it; harmless, but the comment at line 107 overstates it. Fix: clear the cookie in a `finally`.

### 6. Nit: the "another person's sub" line does not prove the subject comparison (bug class: test proves less than its title)
`check_pf4br_refresh.ts:313`: the odd `sub` (`6f1d7f0e-…abcd`) belongs to no staff member, so the guard's `authenticate` refuses it even
with the comparison at `refresh.ts:150` deleted. Fix: answer the `sub` of another real staff member of the same firm (whose token the
guard would accept), so only line 150 refuses it.

### 7. Nit: the junk-cookie `/session/end` line claims "no sign-out line written" but does not assert it (bug class: test proves less than its title)
`check_pf4br_refresh.ts:275`. Fix: compare the `platform.staff.signed_out` count before and after, as line 271 does.

## Questions (left-out work, P-582; not findings)
1. Part 2: which door the web calls at sign-out (bearer, `/session/end`, or both) decides how much finding 4 matters there; its browser
   check should sign out during a provider outage.

## Journey test (reviewer role)
Not applicable to part 1, as in round 1: no page changes; the API journey is the scripted check above, which I ran. Journey score: **N/A**
(part 2's review scores the browser journey). No separate journey-test report written.

## Could not check
* Real Cognito (the founder's staging walk, 7 Dec) and CI (`ci`, `pr-rules`; pending until #4895 merges).
* The PR body's mutation counts (57/58 for I1, 71/72 for m1): not rerun here (I may not edit the shared checkout); the code paths agree with them.

Verdict: **Block**. One Important (4) is open after round 2 (REVIEW.md §6.3: the tech lead decides: a `Lead allows round 3:` line,
or a fresh reviewer). The fix is small and clear; the approach is otherwise sound.

Reviewer: Block dd57f4b2d149c007e417ea45257940278db081c1

---

## Round 3 (diff-only)

Lead allows round 3: diff-only re-review of the fixes since round 2 (the tech lead's line, quoted in the brief). Reviewed head:
`7da0b446bedffd15a74c33064df0ce086bbc5b02` (branch head `15325f4b5a` adds only the PR-body and PR-comment records, no code). Read only
`git diff dd57f4b2d1..7da0b446be -- prototype/studio` (`refresh.ts`, `tests/check_pf4br_refresh.ts`). Risky path (sign-in, sessions, a
cookie): each Important fixed or resolved before Approve (LR-133, risky PR rule).

**0 Important, 1 Nit, 0 Pre-existing**

### What I ran
* `npx tsx --tsconfig api/tsconfig.json tests/check_pf4br_refresh.ts` (127.0.0.1:54329, its own scratch database, never :4400):
  **76 passed, 0 failed**, as the PR says.
* Two mutations in a throwaway worktree in my scratch folder (the shared checkout untouched):
  * the subject comparison removed from `refresh.ts:167`: **75 passed, 1 failed**, the "another staff member's sub" line (the refresh
    answered 200 with the Owner's token). Nit 6 now proves the comparison.
  * `end()` put back to round 2's provider-first form: **72 passed, 4 failed**: both I4 lines and both new duplicate-cookie lines.

### Round 2 findings
| Earlier finding | State at 7da0b446be |
|---|---|
| 4 (Important: `/session/end` reported `signedOut` while the session stayed live when the provider could not answer) | **Fixed, root cause.** `refresh.ts:114-125` no longer asks the provider: it opens the sealed cookie (`opened`, shared with `renew`, `refresh.ts:129-136`), reads the person and the latest revocation from our tables (`staffOf`), and ends a live session with `PlatformSession.signOut` (revocation row and `platform.staff.signed_out` line) before trying `AdminUserGlobalSignOut` (`signedOut`, whose failure is caught and logged). The test (`check_pf4br_refresh.ts:288-303`) throttles every Cognito call and makes the key fetch throw, then checks 200, the cookie cleared, one `signed_out` line, the old cookie's refresh 401 and the earlier access token 401; it fails on the old code (mutation above). |
| 5 (Nit: cookie not cleared when `signOut` throws) | Fixed: `finally { clearCookie(res); }` (`refresh.ts:125`). |
| 6 (Nit: the odd `sub` belonged to nobody) | Fixed: the Sample Owner's real Cognito `sub` (`check_pf4br_refresh.ts:333`); proved by mutation. |
| 7 (Nit: the junk-cookie line did not count lines) | Fixed: total `signed_out` count before and after (`check_pf4br_refresh.ts:274-276`). |

### The new `end()`, on the lead's questions
* **Firm scope (PF-12, every table read scoped by firm): sound.** The firm comes from `platform_staff_firm(k.s)` for the staff id inside a cookie only our box can seal (purpose `staff-refresh`); both reads run in `withFirm` + `firmScope` (`refresh.ts:190-198`), and `signOut` runs in `withFirm(actor.firmId)`, where `inFirm` re-reads the person, grants and revocations under `firmScope` with the firm row lock (`service.ts:58-67`). No caller-supplied firm reaches it.
* **No Cognito call before the sign-out:** none; the only provider call is the global sign-out after our revocation is committed, and its failure leaves the sign-out done.
* **Revoked cookie** (`k.a <= revokedAt`, the guard's own rule; `inFirm` repeats it in the transaction): 200, nothing written, cookie cleared. **Deactivated person or unknown staff id**: the same. **Junk or wrong-purpose cookie**: `opened` returns null: 200, cleared, no line (tested). **Expired (idle) cookie**: not refused, so a cookie unused for over 28 days still ends the person's session; harmless, because a later sign-in would already have revoked it (one session per person, AG-1-55), so it can only end the session it belongs to, which is dead by the idle rule anyway. Not a finding.
* **Duplicate cookie:** now 401 `REFRESH_COOKIE_DUPLICATE`, nothing ended, nothing cleared (tested on both adapters), matching `/session/refresh`. It does not report success, so it is not finding 4's class; see Question 1.
* **Error paths:** a non-`SecretRefused`/`SyntaxError` from the box, or a database error, propagates (500) with the cookie cleared by `finally`; a race with a revocation answers 401 `SESSION_REVOKED` from `inFirm` with the cookie cleared (the session is dead, right). One race is not clean: Nit 8.
* `staffOf` now also returns `firmId`, `firmKey` and active roles; `renew` ignores the new fields. No behaviour change at `/session/refresh` (its idle, status, firm-lock and revocation checks are unchanged apart from moving the cookie opening into `opened`, same logic).

### Findings

#### 8. Nit: a role change between `staffOf` and `signOut` answers 409 and leaves the session live (bug class: race reports failure without finishing)
`refresh.ts:120-122`: the synthesised actor carries the roles read by `staffOf`; if an Owner changes the person's roles before `inFirm`
takes the lock, `inFirm` answers 409 `ROLES_CHANGED` (`service.ts:66`), no revocation is written, and `finally` still clears the cookie.
The answer is not a false success (unlike finding 4) and the window is milliseconds, so it does not block. Fix (optional): on
`ROLES_CHANGED` at this door, re-read and retry once, or give `signOut` a path that skips the roles comparison (a self sign-out does not
depend on roles).

### Questions (left-out work, P-582; not findings)
1. Part 2: a duplicate cookie (one planted from a sibling host) now blocks the cookie sign-out with 401 `REFRESH_COOKIE_DUPLICATE` and
   leaves the person's own session and cookie live until the access token ends. The page should say sign-out did not finish (and use
   the bearer sign-out while the access token is live) rather than show the ordinary signed-out card; its browser check can cover it.
2. `/session/end` in a locked or closed firm (`SECURITY_LOCK`, `DELETED`) ends the session without a firm-status check; that only adds a
   revocation, so it is fine, but no line covers it.

### Journey test (reviewer role)
Not applicable to part 1, as in rounds 1 and 2: no page changes; the API journey is the scripted check above, which I ran. Journey score:
**N/A** (part 2's review scores the browser journey). No separate journey-test report written.

### Could not check
* Real Cognito (the founder's staging walk, 7 Dec) and CI (`ci`, `pr-rules`; pending until #4895 merges).

Finding 4 is fixed at its root cause with a test that fails without the fix; nits 5-7 are fixed; the one new Nit does not block.

Reviewer: Approve 7da0b446bedffd15a74c33064df0ce086bbc5b02

Verdict: **Approve**

## Round 4 (diff-only, 5 Dec)

0 Important, 0 Nit, 0 Pre-existing

Read: `git diff 7da0b446be..ca79ff6968` only (P-277 diff-only re-review; P-293, a push after Approve is reviewed diff-only and counts as a round).

* **The PR's own files (13, from `git diff --name-only origin/claude/laughing-newton-e7iho8...7da0b446be`):** `git diff 7da0b446be ca79ff6968` changes none of the
  code files. Only `qa/reviews/claude-runtime-pf4br-refresh.pr-body.md` and this review changed, and both are records. The shared
  files (`identity/session/routes.ts`, `sign-in.ts`, `fixtures/pf4bs-cognito/fake-sign-in.ts`, `features/platform-staff-read.ts`) are byte-identical,
  and the PR's code diff against #4895's head a2cb920a4c (`git diff origin/claude/laughing-newton-e7iho8 ca79ff6968 -- '*.ts'`) is identical to its round-3
  diff (`…...7da0b446be`). The stack holds: a2cb920a4c is an ancestor of ca79ff69.
* **Main's new code (5a8e2fd526) and the identity work:** none of it calls or implements the staff identity port, `cognito.ts`, `refresh.ts` or
  `cognito-sign-in.ts`. None of it reads the refresh cookie, `/session/refresh` or `/session/end`. Its only `identity/port.ts` use is the `PlatformClock`
  import (banner, tasks, scan, audit checker), and this PR does not touch `PlatformClock`. The new session calls in tests all go to `/session/local`.
  PF-113 part 2 (maintenance band, `web/src/lib/api.ts` 503 watch) does not change `maintenance/guard.ts`, so how a refresh behaves during maintenance
  is what round 3 saw.
* **Commits after 7da0b446 (`--first-parent`):** 15325f4b5a, 1cb821819c and ca79ff6968 change records only (`.md`). bae1bc7bbe and 32e06a5679 are the
  two merges, with no conflict resolution in the PR's files.
* **Re-run:** `run-suites.sh --only check_pf4br_refresh.ts` on ca79ff6968: PASS, 76 passed, 0 failed. The other suites quoted in the hand-over are the lane's runs; I did not re-run them.

Earlier findings: none Important was open. Nit 8 (round 3) is still optional and unchanged.

Journey test (reviewer role): N/A, as before. Part 1 has no page changes.

Could not check: CI on this head, real Cognito (the founder's staging walk), `check_pf4_identity` (cloud harness has no database).

Verdict: Approve ca79ff6968b0fc5166fd2ee7c490e89bcd3c3637

## Round 5 (diff-only, 5 Dec, after #4895 merged)

0 Important, 0 Nit, 0 Pre-existing

Read: only what changed since round 4's ca79ff6968 (P-277 diff-only re-review; P-293, a push after Approve is reviewed diff-only and counts as a round).

* **The PR's own files are unchanged by the merge:** `git diff ca79ff6968 aa452e746d -- $(git diff --name-only origin/main...aa452e746d)` touches
  only `qa/reviews/claude-runtime-pf4br-refresh.pr-comments.md` (+6) and this review (+28, the round-4 section), and both are records. No code file changed.
* **Nothing of #4895 is left as a diff:** the merge base is now e0e027a8ff (the #4895 merge). Main after that base (fec9474f7f) changes records only.
  `git diff --name-only origin/main...aa452e746d` has exactly 14 files: `platform-staff-read.ts`, `MODULE.rows/PF-4br.md`, `identity/cognito.ts`,
  `identity/port.ts`, `session/cognito-sign-in.ts`, `session/refresh.ts`, `session/routes.ts`, `session/sign-in.ts`, `tests/check_pf4br_refresh.ts`,
  `fixtures/pf4bs-cognito/fake-sign-in.ts`, plus four records (pr-body, pr-comments, break-report, this review). #4895's own files (`first-owner.ts`,
  `links.ts`, `provider.ts`, `session/service.ts`, `identity/service.ts`, `identity-admin-port.contract.ts`) are no longer in the diff.
* **Main's new code since 5a8e2fd526, apart from #4895:** none of it calls or implements the identity port, `cognito.ts`, `refresh.ts` or `cognito-sign-in.ts`.
  None of it reads the refresh cookie, `/session/refresh` or `/session/end`. Its only `identity/port.ts` uses are `PlatformClock` and `identityConfig`
  (tests, `tools/first-owner.ts`), and this PR changes neither. The one session change outside #4895 is in the browser: PF-115 part 2 (#5031,
  `web/src/modules/system/session.ts`). It keeps the session on a 401 `STEP_UP_REQUIRED` and adds `systemStepUp`, which signs in again through
  `/session/local`. A refresh cannot get around step-up: `refresh.ts:157` and `:167` keep the session's original `auth_time`, so
  `step-up.ts:9` still asks for a fresh sign-in after 5 minutes.
* **Commits after ca79ff69:** 1bc74c83 and cf0cd2d1 change records only. aa452e74 is the merge of origin/main and resolves no conflicts in the PR's files.
* **Suites:** the hand-over's results on aa452e74 are the lane's runs from isolated copies (check_pf4br_refresh 76/76 and the eight others, all PASS).
  My own run of `run-suites.sh --only check_pf4br_refresh.ts` did not start here (the script's shell lost its PATH: `git` and `rm` not found), so I
  am relying on the lane's results and round 4's 76/76 on identical code.

Earlier findings: no Important was open. Nit 8 (round 3) is still optional and unchanged.

Journey test (reviewer role): N/A, as before. Part 1 has no page changes.

Could not check: CI on this head, real Cognito (the founder's staging walk), `check_pf4_identity` (no database in the cloud harness), and my own suite re-run (see above).

Verdict: Approve aa452e746d3c2e9852856bfcc62d7722975d8938

## Round 6 (diff-only, 5 Dec, Lead 26 allowed)

Head reviewed: cdae1a2d2eacd549a597774651417cf6c372851f. Scope: `git diff aa452e746d..cdae1a2d2e -- tests/check_forms_qa53.ts` only (commits
dd27a004c1, 5232ee1f94 records, cdae1a2d2e). The round was needed because the merge queue failed check_forms_qa53 (PF-4t platform guard
routes, PF-4f m2 reviewed sign-in doors): this PR adds two `@StaffSignIn` doors.

**0 Important, 0 Nit, 0 Pre-existing.**

* **PR scope unchanged:** `git diff origin/main...HEAD --stat` still lists the same 10 code files plus the MODULE row and four records. The only
  code change since round 5 is `check_forms_qa53.ts` (+4/−2). Main's merged changes are not part of this review.
* **(1) Both statuses are right for this copy (401, not 503).** `StaffRefresh` is always provided: it sits in the providers list without a
  condition (`api/src/features/platform-staff-read.ts:35`). Its required inputs are all always registered, though `SIGN_IN_BOX` may be null.
  So in a copy started without PLATFORM_IDENTITY, `keep` is present and the 503 branches in `routes.ts:71` and `:74` are not taken.
  `refresh()` goes through `renew()`, and `renew()` returns `missingHeader()` first (`refresh.ts:142`). `end()` returns it on its first line
  (`refresh.ts:111`). Both answers are 401 `REFRESH_HEADER_MISSING`, before any cookie or `via` is read. The test's `ask`
  (`check_forms_qa53.ts:280`) sends only content-type and optionally x-actor, never X-Requested-With, so all four callers get 401. The body
  is `problem()` with `code`, which is inside PROBLEM_FIELDS, so `platformWrong` passes it.
* **(2) Key order matches:** the second list literal at `check_forms_qa53.ts:331` is local, callback, sign-in, sign-in/code, refresh, end. That
  is DOORS's key order at `:123-126`. The sorted comparison with `doorsOf(platformWrites)` and the mark count at `:335` (6 marks, 6 doors) both hold.
* **(3) Reasons:** `:125` and `:126` each give the door's proof and the exact code path with its outcome (refresh: nothing issued, cookie kept;
  end: nothing ended). Both match `refresh.ts:111/142` and the `renew()` comment ("the cookie is kept").
* **(4) Nothing weakened:** the planted-door fail tests (`:337` hidden door by mark count, `:339` added door) and the m1 fail at `:329` are
  unchanged and still work. An unreviewed door still maps to −1 at `:286`. Each new entry is an exact status, not a range.
* **My run:** `run-suites.sh --only "check_forms_qa53.ts"` on cdae1a2d2e: PASS, 53 passed, 0 failed (27 s, isolated copy, ports +14000).

Earlier findings: no Important open. Nit 8 (round 3) is still optional and unchanged.

Journey test (reviewer role): N/A, as before. No page changes.

Verdict: Approve cdae1a2d2eacd549a597774651417cf6c372851f
