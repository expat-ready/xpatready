# Review round 1: PF-4bp-lim (stopping direct Cognito sign-ins), branch claude/gallant-albattani-byr5zs

Head reviewed: a2a49380dfeef46b2974a1bca35343beef07e5c7 (base origin/main 2e3f756857). Reviewer: Claude (Opus), fresh context, round 1 (REVIEW.md §6).
Risky PR (sign-in path, REVIEW.md §5).

**0 Important, 2 Nit, 1 Pre-existing**

## What was checked
* The whole diff (8 files), and every caller of `PlatformIdentity.authenticate` in `api/src`.
* `tests/check_pf4bs_sign_in.ts` run here: **103 passed, 0 failed, exit 0** (all three `R1.5 PF-4bp-lim` lines PASS).
* The PR's mutation run again here: `if (!atDoor) return this.doorlessRefused(...)` turned off in `service.ts:180` gives
  **100 passed, 3 failed, exit 1**, and the 3 failures are exactly the three PF-4bp-lim lines. The file was restored afterwards and the tree is clean.
  So the PR's claim holds, and the tests would fail without the change.
* I did not run `check_pf4_identity.ts` or `check_pf4bp_passkey_manage.ts` again: they need an isolated server copy. I read their diffs. The stubs now answer `signedInAtDoor`, which matches the two doors' new calls.

## Answers to the brief's questions
* **Can a new Cognito sign-in reach `authenticate` outside the two doors? No legitimate path does.** Our API gets Cognito tokens in only two places:
  `cognito-sign-in.ts` `code()`, called only from `sign-in.ts:297`, and `cognito-passkey.ts` `finish()`, called only from `passkey-door.ts:182/195`.
  Both doors now call `signedInAtDoor`. The password step never hands out a token: a sign-in that needs no second step is refused (`cognito-sign-in.ts:119`).
  * `refresh.ts:185`: both refresh routes keep `auth_time`, and `refresh.ts:182` refuses a refreshed token unless its sign-in time equals the cookie's, so it never reaches the new branch.
  * The extra check for sensitive actions (step-up: PF-4bp-su) gets its new token through the sign-in door's code step (the test's `suOk`).
  * The set-password callback on Cognito only redeems a code (`session/service.ts:199`). The password step then goes through the doors.
  * `case-person.ts:41` and `case-firm-door.ts:192` turn the 401 into `null`, which is correct for a door-less token.
  * The web app makes no Cognito call of its own (no amplify or cognito client in `web/src`).
  * `system-identity/guard.ts` and `client-identity/guard.ts` use other identity services and are not affected.
* **Is the de-dup bounded? Yes.** At most 10,000 keys of the form `staffId:authMs`; when full, the oldest key goes first (`service.ts:156`). Every key costs a real sign-in at Cognito, with a password and an app code, so this cannot be flooded cheaply.
* **Can the door's record race the guard? No.** The door commits `recordSignIn` before the token leaves it, so no request can carry the token earlier. The check reads the database, so it holds across both server tasks.
  Two door sign-ins of the same person in the same second behave as they did before (unchanged).
* **Does a refusal leak anything? No.** The checks that run first (firm closed or locked, staff not active) answer what the door itself answers after a correct password (`sign-in.ts:251-253`).
  The person holding the token already knows it is valid. The refusal line holds only the staff id and the reason: no token, no time.
* **Do the tests prove it? Yes.** The fake's `direct` does what a real direct sign-in does: it checks the password and the app code, then hands out the same tokens.
  The three PF-4bp-lim lines prove: the first call is refused with one line; later calls are refused with no second line; the person's own session goes on; and a later door sign-in is recorded as before.
  `check_pf4_identity.ts` adds a door-less refusal at the guard and sends its other door tokens through `signedInAtDoor`.

## Findings

1. **Nit: the audit line is lost when its write fails.** `api/src/platform/identity/service.ts:155-157`.
   The key is added to `doorlessLines` before the `$transaction` that writes the line. If that write throws (a database blip), the key stays in the set.
   That sign-in then never gets its `sign_in_refused` line, and this call answers with a 500 instead of the 401.
   Fix: add the key only after the write succeeds, or remove it in a `catch` and rethrow.

2. **Nit: there is an audit gap when the firm is locked or closed.** `api/src/platform/identity/service.ts:167-170` runs before `:180`.
   A direct sign-in of a staff member whose firm is under a security lock (PF-27) or closed gets `FIRM_LOCKED` or `FIRM_CLOSED`, but no `sign_in_refused` line.
   The door, by contrast, writes "firm locked" for the same person (`sign-in.ts:253`). A security lock is when stolen sign-in details are most likely in use, so the attempt our audit should catch leaves no trace.
   Fix: decide door-less first (Cognito, sign-in time later than `lastSignInAt`, not `atDoor`) and write the line in those branches too, or move the door-less refusal ahead of the status checks.
   The answer can stay as it is.

3. **Pre-existing (from #6349, not this diff): a direct sign-in's token also works at Cognito itself.** `deploy/cdk/lib/service.ts:266` allows `USER_AUTH` on the App client.
   The token carries the scope `aws.cognito.signin.user.admin`, so the person holding it can call Cognito's self-service operations directly, and our guard never sees those calls.
   Those operations are GlobalSignOut, ChangePassword (they already know the password), DeleteWebAuthnCredential, SetUserMFAPreference and UpdateUserAttributes.
   So the PR body's "a stranger with the password and code cannot push the person out" is true only for our API.
   Bug class: provider-side access around our guard. Fix belongs to a later row: option (b), no `USER_AUTH` on the App client, or a pre-token Lambda that strips the admin scope. Not to be fixed in this PR.

## Questions (left-out work, P-582)
* The row's headline reads "Our sign-in limits hold for a sign-in made at Cognito directly". With this option, our limits (25 per address, 10 wrong codes) still do not apply to guesses made at Cognito's own `InitiateAuth`.
  Only Cognito's own lockout applies, and we write no line. The PR body says this plainly, and the row's chosen option allows it.
  The Lead may want an X-row for option (b), which would close both this and finding 3.
* The same-second window that the PR body names: a door-less sign-in with the same `auth_time` as a door sign-in passes.
  If the Lead wants it closed, record the door token's `origin_jti` instead of relying on time alone.

## Journey test
Not applicable: this is a runtime (API) change with no screen, so no journey can be walked in a browser and **there is no score out of 10**.
The person's sign-in journey (password, then code, then signed in) is covered by the sign-in suite's DW8 path on the recorded fake Cognito, which passed (above).

Reviewer: Approve a2a49380dfeef46b2974a1bca35343beef07e5c7
