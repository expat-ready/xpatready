# PF-4bs part 2b: break report, round 2 (R1.5 staff sign-in: SignInPort's Cognito adapter, API only)

Head under test: `d37959c68` (branch `claude/runtime-pf4bs-2b`), read and run in `/home/user/wt-2b`. Nothing was checked out in the shared folder, no worktree was created or removed, no app code was changed, and port 4400 was not used.
Suite: `tests/check_pf4bs_sign_in.ts` at this head: **87 passed, 0 failed**.
Harness: round 1's throwaway script, extended (scratchpad `brk2b-r2.mts`). It builds the suite's in-process Nest app on a scratch database on 127.0.0.1:54329, with the recorded fake (`tests/fixtures/pf4bs-cognito/fake-sign-in.ts`) behind a request handler that can change any answer, fail a named call, or **hold an answer back after the fake has already checked the guess** (the abort is respected, as the SDK's real handler does). For the slow cases, a second door uses `deadlineMs: 300` so the runs stay short.
Paths: `S` = `prototype/studio/api/src/platform/identity/session/`.

## Round 1 repros at the new head
| Item | Repro | Round 2 result | Status |
|---|---|---|---|
| M1 (provider failure counted as a wrong password) | 27 right-password posts from one address while Cognito answers AccessDenied, then a healthy post | 27 × 503, then 200 with step `code`. With throttling (TooManyRequests twice per post, so the SDK's retry also fails): 27 × 503, then 200. On the code door, 12 posts while Respond answers InternalError twice, then the right code on the **same** attempt: 12 × 502, then 200 | Fixed (`S/sign-in.ts:210, :241`) |
| M2 (2,000-character cap below Cognito's 2,048 Session) | Sessions of 2,048 characters (the fake's default now) | Code step: the attempt is 2,982 characters, 200. Set-up: 2,985, 200. A 2,048 Session with a 128-character USER_ID_FOR_SRP (Cognito's username maximum) gives 3,105, 200. The email is no longer in the attempt. A Session of 2,600 (over Cognito's maximum) gives 502 | Fixed (`ATTEMPT_MAX = 3400`, `S/sign-in.ts:139`). The concept line is challenged in `challenge.md`, which is for the Lead |
| m1 (pool outside ca-central-1) | Door with `us-east-1_Abc` | `{}` to both doors gets 503 SIGN_IN_NOT_SET_UP. Seven real posts all get 503 SIGN_IN_NOT_SET_UP: no 401 and no 429 | Fixed (`S/sign-in.ts:169`) |
| m2 (token person differs from the email's person) | O's sub moved to another firm's staff member; O signs in with email, password and code | Password 200, code **401 SIGN_IN_REFUSED**, no token, 0 sign-in lines | Fixed (`S/sign-in.ts:253`) |
| m3 (ended Session gets "not set up" words) | AssociateSoftwareToken answers NotAuthorized | 401 ATTEMPT_EXPIRED, "That took too long. Start again." AccessDenied on Associate or on Initiate gets 503, "Staff sign-in is not set up on this server (its access to the sign-in service is refused)." | Fixed (`S/cognito-sign-in.ts:94, :124`) |
| m4 (other challenges recorded as a wrong password) | `challengeNext` with NEW_PASSWORD_REQUIRED, SMS_MFA or SELECT_MFA_TYPE | 401, audit line "a sign-in was refused (challenge not supported)" | Fixed |
| m5 (ServerName is always "unknown") | Code read | `features/platform-staff-read.ts:26-28` passes STUDIO_PUBLIC_URL's host. Only when that variable is unset does it fall back to "unknown" | Fixed |
| m6 (two sign-ins in the same second) | Not re-run | Left with the Lead (the earlier rule) | Open question |

## Attacks on the fixes

**Minor n1: when Cognito's answer comes after our deadline, the guess has already been checked, but the try is given back. With codes, the next post shows the result, so the per-attempt cap of 5 no longer holds while Cognito is slow.**
- **Password door.** Repro: the fake checks each wrong password, then holds its answer past the deadline. Posted 40 times from one email and address.
  - Actual: 40 × 503. The fake checked all 40, and a healthy wrong password afterwards was still checked (no limit reached). The limits are 5 per email and address, and 25 per address.
  - The attacker learns nothing from a lost answer, because the right password also gets 503. So this costs nothing on the password door.
- **Code door.** Repro: one attempt, 30 wrong codes while Respond's answers are held back, then the right code.
  - Actual: 30 × 503, all 30 checked by the fake, then **200 with a token on the same attempt**. The cap is 5 per attempt.
  - The result can be read: after a lost **right** code, the attempt's next posts get ATTEMPT_EXPIRED (Cognito used up the Session). After a lost **wrong** code, they get CODE_REFUSED (N2e).
  - In-flight posts stay bounded: tries are taken before the await, so at most 5 per attempt and 10 per person are in flight. Each lost guess costs the deadline of 3 s. In 15 minutes, that is about 3,000 code guesses per person with the password, roughly a 1% chance at ±1 step. Cognito's own per-user and per-Session limits and AuthSessionValidity (3–15 min) bound it further; none of these is verified against a real pool.
- **Why Minor:** an attacker cannot make Cognito slow from our door, and the password must already be known.
- **Expected:** give a try back only when Cognito surely did not check the guess, for example: throttled, access refused, connection refused or reset before sending, or not set up. An abort or timeout after sending should stay counted. Abort and TimeoutError are the ones that matter here.
- **Evidence:** `S/sign-in.ts:241` (`tries.n--` on every throw), `:210`; `S/cognito-sign-in.ts:91` maps an abort to AbortError, and it then leaves as a thrown 503.

**Note (not a finding): the subject mismatch is refused without a trace.** In the m2 case, no `sign_in_refused` line is written (0 lines). The person, who gave the right password and code, is told "That email and password don't match." The refusal is correct, but the data disagreement it reveals (a Cognito subject held by the wrong staff row) is not recorded anywhere. The concept does not ask for a line here, so this is for the builder's judgement.

## What held
- **No double give-back (N2):**
  - 10 AccessDenied failures, then 8 wrong passwords from one email and address: Cognito checked exactly 5.
  - 8 parallel slow posts (5 got 503; 3 were over the limit while those were in flight), then 8 wrong ones: Cognito checked 5.
  - 4 parallel slow code posts, then 7 wrong ones on that attempt: CODE_REFUSED × 4, then ATTEMPT_EXPIRED; Cognito checked 5.
  - 6 parallel slow code posts on one attempt: 5 × 503, and the sixth ended the attempt (ATTEMPT_EXPIRED). Every post after it got ATTEMPT_EXPIRED, so giving the tries back did not reopen it.
  - Each `give` follows its own `take` on the same path; no path gives twice. `Tries.give` cannot go below empty.
- **samePerson, which decodes before verifying (N3).** The token comes from our own server-side call to Cognito, never from the caller, and `authenticate` still verifies it afterwards. Cases tried:
  - a bad signature with the right sub: 401 TOKEN_REFUSED;
  - an upper-case sub with the signature now wrong: 401 TOKEN_REFUSED;
  - another person's sub, unsigned: 401 SIGN_IN_REFUSED;
  - a sub that is an array, or a token that is not a JWT: 401 SIGN_IN_REFUSED.
  None of them gave a token or wrote a sign-in line. An attempt sealed before this change (no `p`) gets 401, so 15 minutes after a deploy, in-flight sign-ins must start again. A `p` that is not a uuid gives 500, but it can only be made with the sealing key, so it is not reachable.
- **USER_ID_FOR_SRP (N4):**
  - missing, a number, empty, or 5,000 characters: 502 SIGN_IN_PROVIDER_ERROR, never 500, and no attempt is sealed;
  - a space, the email, or another person's sub: the challenge answer is refused, so 401 ATTEMPT_EXPIRED, and no token;
  - 30 right-password posts with it missing: all 502, never counted.
  - Open for the staging proof: the SDK's model text promises USER_ID_FOR_SRP "in SRP challenges" (`models_0.d.ts:1851-1855`), while the adapter uses ADMIN_USER_PASSWORD_AUTH. If a real pool leaves it out on MFA_SETUP or SOFTWARE_TOKEN_MFA, every sign-in gets 502. The code fails closed, and the fake's header lists this as not verified.
- **The 3,400 cap (N5):** 1,000 random 3,400-character attempts from one address: all 401 SIGN_IN_REFUSED in 1,162 ms (about 1.2 ms each, cheap AES-GCM opens). A 3,401-character attempt gets 422. The larger cap adds no measurable cost and no new oracle.
- **The suite:** 87 passed at this head.

Verdict: Approve
