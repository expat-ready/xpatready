# PF-4bp part 4, PR 1 of 2: review, round 1 (fresh reviewer)

Reviewed: `a512fa6e641890909ffe35a5852aadecfb26868c` on `claude/dreamy-ramanujan-wkxpls`, against base `8b73ef8e38` (origin/main):
`git diff 8b73ef8e38..a512fa6e64`. Rules: root `REVIEW.md`. This is a risky PR (sign-in, §5). It has no screen change (API,
adapters, tests only), so this review covers code and behaviour, not visuals.

**0 Important, 3 Nit, 0 Pre-existing**

## What I checked
* The concept `product/screens/PF-4bp/concept.md` r2.1: §3 BR-3 (step-up before adding or removing), BR-4 (passkey MFA
  on while a passkey exists, the clean-up after a two-step reset, rule M3), BR-6 (one log line per add, remove or refusal,
  with no credential id and no email); §5 (the `me/passkeys` doors; rule M2, the refresh cookie); §7 (one passing and one
  failing test per rule).
* I ran both suites on the reviewed head (local Postgres :54329, no network):
  `tests/check_pf4bp_passkey_port.ts` 51 passed, 0 failed; `tests/check_pf4bp_passkey_manage.ts` 35 passed, 0 failed.
* The judgement rules (`rules/review-judgement-rules.md`): rule 12 (every file in the diff belongs to the row) holds. Rule
  80 holds: no new account, key or paid plan. Rule 105d (the POC is production tech) holds.

### The points the brief asked me to judge
1. **"Added before the last two-step reset": the time comparison is correct.** `settle` compares `k.addedAt < reset`
   (`passkey-door.ts:192`). `reset` is the newest `platform_session_revocation.revokedAt` with reason `two-step-reset`,
   read under the person's firm (`passkey-door.ts:204`). `endSessions` writes that value as
   `max(clock.now, lastSignInAt, …)` (`session/service.ts:82`). On the stand-in, `addedAt` uses the same `PlatformClock`
   (`features/platform-staff-read.ts:37`). On Cognito, `CreatedAt` comes from the pool's own clock. After a reset the
   person must sign in with a password, set up the app again and pass a fresh step-up before adding a passkey. That takes
   far longer than any clock drift. If Cognito truncates `CreatedAt` to whole seconds, an older passkey still lands before
   the reset, so the error goes the safe way. The PR body already names this precision as "NOT verified".
2. **Nobody can list, remove or change another person's passkeys.**
   * On the stand-in, list and remove use `owner.staffId`, which comes from the guard's actor, and another person's id
     answers not-found (`passkey.ts:378-386`; contract case "fail (part 4)" plus the manage suite's 404 case).
   * On Cognito, every call uses the person's own access token, the same bearer token the guard checked
     (`routes.ts:485-488`).
   * The `:id` value never reaches a log line or a query.
   * At a passkey sign-in, `settle` runs on the token only after `samePerson` has passed (`passkey-door.ts:171-173`).
3. **A Cognito failure partway through `settle` fails closed.** A list failure fails the call (503 or 502 in PF-4bs's
   words). A failed removal of an old passkey throws before passkey MFA can turn on, so an old passkey is never followed by
   "MFA on". Each successful removal writes its line before the next one runs, so a partial clean-up is still recorded. A
   failed MFA call is logged with its status only and fixed by the next run (rule m5; tested on both adapters). M3 is also
   safe on Cognito for a second reason: `resetTwoStep` already turns passkey MFA off at the provider
   (`session/provider.ts:283-292`), and only `settle` turns it on again, after the clean-up. A pre-reset passkey therefore
   gets Cognito's further challenge, which this PR now refuses (`cognito-passkey.ts:157`; contract case "passkey MFA off,
   the same passkey does not").
4. **The refresh cookie cannot be abused, and existing App-client cookies still work.**
   * `c` and `u` are inside the sealed cookie, so nobody can forge them without the secret box key.
   * `opened()` refuses any `c` other than `"passkey"`, `c` on the stand-in, a missing or over-long `u`, and `u` without
     `c` (`refresh.ts:151`).
   * Old cookies have neither `c` nor `u`, so they open and refresh through the App client as before (tested).
   * If `u` names someone else, the call has the wrong SECRET_HASH and Cognito refuses it. Even if it got through, the
     check after the refresh (same subject, same sign-in time) would still answer "sign in again".
   * A rotation keeps `c` and `u`, because `refresh()` reseals `{...r.k}`.
5. **Each business rule has a passing and a failing test, and the tests would catch a regression.**
   * BR-3: a sign-in older than 5 minutes is refused (local and Cognito, and Cognito is never called); a fresh sign-in
     removes the passkey.
   * BR-4: turned on at the add, stays on with one passkey left, turned off at the last removal.
   * M3: removed at the list (local and Cognito), refused at sign-in (stand-in), kept after a plain sign-out (Cognito).
   * m5: both adapters.
   * BR-6: the audit table is scanned for ids and emails.
   * M2: three passing and three failing cases.
   * The PR body lists six mutations. Each one targets a line whose test I read, and each test checks that line's result.
     I did not rerun them (I make no code changes).
6. **Nothing secret reaches a log or an audit line.** The new `console.warn` lines print an HTTP status or a cleaned
   challenge name (`[A-Z_]`, 40 characters at most). Audit lines carry `staffId` and `why` only. Both suites' "nothing
   printed holds …" checks pass, covering refresh tokens, the client secret and credential ids.

### The PR body's "Deviations"
* **List and Remove doors in PR 1:** acceptable. Concept §5 puts them in the contract, BR-4 is "rerun by list", and
  Remove's step-up is a permission rule that belongs in the runtime lane. PR 2 keeps the page.
* **BR-4 at every passkey sign-in:** acceptable, and it makes M3 stronger. The cost is two more Cognito calls per passkey
  sign-in. If the list call fails, that sign-in fails closed and the password still works.
* **The stand-in asks for passkey MFA before a passkey sign-in:** acceptable. It copies the Cognito behaviour quoted in the
  model text, and every add turns MFA on.
* **Lead 53's nit (the address's try given back later):** acceptable, and it is correct: a refused pre-reset sign-in now
  uses up a try.
* **A further challenge refused instead of 502:** acceptable. One effect: a passkey added under part 3, before this PR set
  passkey MFA, now gets the words "isn't one you added" until the person opens their list (Question 2).
* **NOT verified (username for SECRET_HASH, the challenge asked when MFA is off, page size and `CreatedAt` precision):**
  acceptable for the staging proof. One item is missing from it (Nit 3).

## Findings

### Nit 1: the Cognito branch of the M3 refusal at sign-in has no test
* Where: `passkey-door.ts:173`.
* Bug class: test gap on one branch.
* What: the M3 failing test ("a passkey sign-in with a passkey added before the person's two-step reset is refused …") and
  the matching mutation exercise only the stand-in branch (`passkey-door.ts:182`). Deleting line 173 would fail no test.
  M3 still holds on Cognito because the reset turns passkey MFA off (point 3 above), so this is a Nit, not an Important.
* Fix: one case in the manage suite's Cognito block. Add a passkey, record a reset, sign in with that passkey through
  `d.finish`, and expect `PASSKEY_REFUSED` and one `before-two-step-reset` line. The fake already supports this.

### Nit 2: a successful Remove can answer an error
* Where: `passkey-door.ts:222-224`.
* Bug class: error after commit.
* What: `remove` deletes the passkey and writes its line, then runs `settle`. If the list call inside `settle` fails, the
  DELETE answers 5xx although the passkey is gone, and a retry gets 404 `PASSKEY_NOT_FOUND`. The concept's own rule m5 lets
  a failed follow-up wait for the next list.
* Fix: keep the 204 after a successful remove. Catch `HttpException` from that `settle`, log its status only, and leave the
  repair to the next list.

### Nit 3: the credential id format is not checked
* Where: `passkey-door.ts:64` and `passkey-door.ts:200`.
* Bug class: unverified assumption.
* What: the DELETE door refuses any id that is not base64url, up to 1,400 characters (`CREDENTIAL_ID`). M3's `usedStale`
  compares the browser's `credential.id` with Cognito's `CredentialId`. Both assume Cognito's `CredentialId` is the same
  base64url string the browser gives. The recorded fake assumes it too, and the PR's "NOT verified" list does not name it.
* Fix: add "the format of Cognito's `CredentialId` (base64url, equal to the browser's `credential.id`)" to the NOT verified
  list for the staging proof.

## Questions (left-out work, for the Lead's X-row or register row)
1. **PR 2:** the Profile list with Remove, and the "Remove the last" confirmation words (concept §4).
2. **Part 3 passkeys on staging:** a passkey registered on a real pool before this PR has passkey MFA off. Its first
   passkey sign-in gets "That passkey isn't one you added" until the person opens their list. If no real pool has part 3
   passkeys yet, nothing needs doing; otherwise the staging proof should cover it.
3. **Add and remove at the same moment:** an add and a last-passkey removal running together can leave passkey MFA off
   while a passkey exists. It fixes itself at the next list, not at a sign-in. This is rare and could be a register row.

## Journey test (reviewer role)
I did not run it: this PR changes no screen. Score: not applicable (N/A of 10). The API steps (add, list, remove after a
step-up, reset clean-up, passkey sign-in, cookie refresh) are covered by the manage suite above. Part 3's browser suite is
reported green on this branch in the PR body. PR 2's review should run the journey test on the Profile list.

Verdict: Approve a512fa6e641890909ffe35a5852aadecfb26868c

## Round 2 (diff only)

Reviewed: `5b1d981a2a462cdfa21bfe7ef3553a7fda6e5741`, only `git diff a512fa6e641890909ffe35a5852aadecfb26868c..5b1d981a2a`
(REVIEW.md §6.2). The commits between those two are records only: this review and the breaker's
`break-part4.md`. The code change is in `passkey-door.ts` and `tests/check_pf4bp_passkey_manage.ts`.

**0 Important, 1 Nit, 0 Pre-existing**

I re-ran `tests/check_pf4bp_passkey_manage.ts` twice at `5b1d981a2a` (local Postgres :54329): 42 passed, 0 failed both
times.

### Round 1 findings
* **Nit 1** (no test for the Cognito branch of the M3 refusal at sign-in): **fixed**. The new Cognito case runs the
  door's `finish` with the pool's token after a reset. It expects `PASSKEY_REFUSED`, no session, the passkey deleted at the
  pool with that token, passkey MFA off, and one refusal line and one `before-two-step-reset` line. Deleting
  `passkey-door.ts:179` (round 1's line 173) now fails this case. The reset row is inserted directly, so the fake's passkey
  MFA stays on and the case really reaches `usedStale`.
* **Nit 2** (a successful Remove could answer an error): **fixed at the root cause**. `settleAfter`
  (`passkey-door.ts:215-218`) logs only the status of an `HttpException` and lets anything else through. Both add and
  remove use it. A 404 from the port also runs it, so a retry corrects passkey MFA. That covers a failed clean-up after a
  done change in general, not only the one call I named. Four new cases: 201 and then the next list turns MFA on, 204 and
  then the retry gets 404 with MFA off.
* **Nit 3** (Cognito's `CredentialId` format assumed): **answered**. It is now on the PR body's NOT-verified list.

### The new row lock (`whileLive`, `passkey-door.ts:222-230`), as asked
* **Lock order: no deadlock.** `whileLive` takes one lock: the person's `platform_staff` row `FOR UPDATE`. The reset's
  `inFirm` takes the firm row and then the same person row (`session/service.ts:61`, `:80`). The add never waits for the
  firm lock while it holds the person row, so the two cannot form a cycle. `whileLive` writes nothing, so no foreign-key
  lock is taken on the firm row either.
* **Waiting and starvation: bounded both ways.**
  * The add's wait is bounded by `lock_timeout = FIRM_LOCK_WAIT` (1.5 s) and `FIRM_TX` (2 s to get a connection, 12 s in
    all). A wait that runs out is 503 `FIRM_BUSY` with words for the person (`busyOnLockTimeout`). The test's 400 ms hold
    stays inside the bound.
  * The reset's own wait for the person row is bounded too (1.5 s). If an add's provider call holds the row longer, the
    reset answers 503 `FIRM_BUSY` and the Owner or Admin tries again. Nothing is half-done, because the transaction rolls
    back before the reset's provider call.
  * Starvation is not realistic. Each add needs a fresh step-up and a browser ceremony with a one-use challenge, so one
    person cannot keep their own row locked.
  * A sign-in's `lastSignInAt` update (`identity/service.ts:177`) can wait for an add's provider call, but only up to that
    call's 3 s deadline.
* **Holding the lock across the provider call: acceptable.** `registerFinish` makes one Cognito call with a 3 s deadline,
  well inside `FIRM_TX.timeout`. This is the pattern PF-4bc already uses for accept, sign-out-everywhere and the reset.
  The lock is held only for `registerFinish`: the audit line and `settleAfter` run after the commit.
* **The 401 and 503 paths are correct.** `unauthorized(... "SESSION_REVOKED")` throws inside the transaction. The
  transaction rolls back and `busyOnLockTimeout` passes the error on unchanged. The comparison
  `Math.round(authTime*1000) <= revokedAt` is the guard's own. Test (a) holds the row, inserts the reset row, and checks
  three things: the add is still pending at 400 ms, it then answers 401 `SESSION_REVOKED`, and no passkey or added line
  exists. Removing the lock fails that case (the PR body's mutation, 41 of 42).
* **`<=` on the reset's time** (`passkey-door.ts:198`): correct and on the safe side. Test (b) checks a passkey added in
  the reset's own millisecond.
* **Break m2 kept, with a reason:** acceptable. Two requests at once can leave passkey MFA wrong only until the next list
  or sign-in, and the reason given (not holding the row across several provider calls) is sound. This answers my round 1
  Question 3.

### Finding
**Nit 4: on Cognito, the fix for the race with a reset assumes Cognito's clock and ours agree to the millisecond.**
* Where: `passkey-door.ts:198`, with `whileLive` at `:222-230`.
* Bug class: unverified clock assumption.
* What: the fix argues "the add commits first, so the reset's time is later". On the stand-in both times come from one
  clock. On Cognito, the passkey's `CreatedAt` comes from Cognito's clock and the reset's `revokedAt` from ours. With the
  lock in place, the gap between them is only the commit plus the lock hand-over, a few milliseconds. If Cognito's clock
  is ahead of ours by more than that, a passkey from a racing add would count as after the reset and be kept, and the
  add's `settleAfter` could turn passkey MFA back on. This needs a race and clock drift together, and AWS keeps clocks
  close, so it is not an Important.
* Fix (either one): add "Cognito's `CreatedAt` clock compared with ours" to the NOT-verified list for the staging proof.
  Or treat a passkey as before the reset if it was added up to a few seconds after it (`addedAt <= reset + margin`).
  Nobody legitimately adds a passkey that soon after a reset, because they must sign in again, set up the app and pass a
  step-up first.

Nothing else in the diff raises a finding.

Verdict: Approve 5b1d981a2a462cdfa21bfe7ef3553a7fda6e5741
