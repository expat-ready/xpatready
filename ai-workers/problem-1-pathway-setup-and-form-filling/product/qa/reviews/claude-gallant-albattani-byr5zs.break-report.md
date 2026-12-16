# Break report: claude/gallant-albattani-byr5zs at a2a49380df (R1.5 staff sign-in, PF-4bp-lim)

Scope: `git diff 2e3f756857 a2a49380df`. The claim: a Cognito sign-in made directly (public App client, USER_AUTH) is
refused on its token's first call to our API (401 SIGN_IN_REFUSED, one `sign_in_refused` line), because only the two doors
call `PlatformIdentity.signedInAtDoor`.

Method: the in-process harness of `tests/check_pf4bs_sign_in.ts` (recorded fake Cognito, `fake.direct()`), copied to the
scratch script `/tmp/claude-0/s/746090054362/scratchpad/brk.mts`. It runs lines 1-427 of the suite, then my attack block
(source: `/tmp/claude-0/s/746090054362/scratchpad/attack-block2.ts`), then the suite's teardown. It uses a scratch database
on :54329 only. The demo on :4400 was not touched and nothing was committed. Result: **92 passed, 0 failed**. That is the
suite's 85 lines plus my 7 asserted attacks (B1-B4, B7-B10); B5, B6 and B11 only print counts.
Note: the fake refuses a TOTP code step that was already used, as Cognito does, so every new sign-in needs a fresh code step.

## Attempts
| # | What I did | Expected | Actual | Severity |
|---|---|---|---|---|
| B1 | Direct sign-in, then refreshed its RefreshToken at Cognito (`cogPort.refresh`), then called `/api/platform/me` with the new access token | 401 (the refresh keeps auth_time) | 401 SIGN_IN_REFUSED | Held |
| B2 | Door sign-in, then a direct sign-in in the same second (using the next TOTP step) | Accepted (the PR body says so) | 200 for both | Minor (stated in the PR) |
| B3 | Direct sign-in first (refused, line written), then a door sign-in in the same second | Stated in the PR | The token that was refused now gets **200** | Minor, see m1 |
| B4 | Door session, a direct sign-in 1 s later, then 30 parallel calls with the direct token | All 401, 1 line, door session still works | All 401, exactly 1 line, door token 200 | Held |
| B5 | 20 direct sign-ins, 30 s apart | One line each | 20 lines. This is bounded: each needs the password and a fresh code step | Held (as documented) |
| B6 | One direct token seen by two tasks (a second Nest app with its own PlatformIdentity) | One line per task (the PR body says so) | 2 lines | Held (as documented) |
| B7 | Door sign-in with its refresh cookie (`StaffRefresh.issue`), then a later direct sign-in, then `StaffRefresh.refresh` with the cookie | The person's session goes on | New token, 200 | Held |
| B8 | Password step, then the person deactivated, then the code step | 401, no token, no state change | 401, no token; `last_sign_in_at` and the sign_in lines unchanged | Held |
| B9 | Direct token, then the firm put under SECURITY_LOCK, then a call | 401 FIRM_LOCKED | FIRM_LOCKED, no door-less line (the reviewer's nit 2 already covers the missing line) | Held / nit |
| B10 | Direct sign-in, then a door sign-in 31 s later, then a call with the direct token | Refused as an older session | 401 SIGNED_IN_ELSEWHERE, no new line, door token 200 | Held |

Read, not run:
* `guard.ts:108`, `refresh.ts:185`, `case-person.ts:41` and `case-firm-door.ts:192` all call `authenticate`. A door-less token
  gets 401 (the case doors turn it into null) and one line. None of these paths records a sign-in.
* `system-identity/guard.ts:111` and `client-identity/guard.ts:67` use their own identity services, not PlatformIdentity.
* Only `sign-in.ts:297` and `passkey-door.ts:195` call `signedInAtDoor`, each with the token Cognito's admin flow just
  returned, after the same-person check. A door that refuses throws before the token leaves it.
* The Set is changed synchronously before the first `await` (`service.ts:154-155`), so parallel calls write only one line.

## Findings (no Blocker, no Major)
**m1 (Minor): the same-second window also brings back a token that was already refused.**
Where: `service.ts:175` (`lastSignInAt < authMs`) together with the revocation at `authMs - 1` ms.
What happens: a direct sign-in at second S is refused and its line is written. If the person then signs in at a door in the
same second S, that token is accepted from then on (B3). The PR body's "same second" sentence covers this in principle, but
not the refused-then-accepted flip.
How hard it is: the attacker needs the password, a different valid code step (Cognito refuses a reused step), and the
person's door sign-in in the same second. The reviewer's `origin_jti` idea would close it.

**m2 (Minor; pre-existing from #6349, adds to the reviewer's finding 3): the direct token still works at Cognito.**
Its admin scope lets the holder use Cognito's self-service operations without ever calling our API. So our refusal and its
line happen only if the attacker chooses to call our API. Two specific uses:
* (a) The holder can register a passkey at Cognito (StartWebAuthnRegistration and CompleteWebAuthnRegistration with the
  token, `cognito-passkey.ts:21-22`). Our passkey door then accepts that passkey: `passkey-door.ts:268-273` and `:212`
  remove only passkeys added before a two-step reset. The result is a door session logged as `passkey_sign_in`, with no
  `passkey_added` line anywhere (`:290` is written only by our own add flow).
* (b) The holder can replace the person's TOTP device (AssociateSoftwareToken and VerifySoftwareToken) with no line here.
Not checked against the fake: it does not model these operations. Not a defect in this diff's claim. It belongs in the PR
body's "does not do" list and in the Lead's production-hold decision on option (b).

**m3 (Minor; the reviewer's finding 1, confirmed by reading).**
The key is added to the Set before the audit write (`service.ts:155-157`). If that write fails, this task never writes the
line for that sign-in.

## What held
* A direct token is refused on the first call and on every later call, with one line per sign-in per task.
* A refresh of a direct sign-in at Cognito stays refused.
* The person's door session and its cookie refresh are not ended by a direct sign-in.
* A door sign-in that is refused leaves no state behind.
* Parallel calls write only one line.
* A direct sign-in older than the last door sign-in gets SIGNED_IN_ELSEWHERE.
* The locked-firm and deactivated checks still come first.

Verdict: Approve
