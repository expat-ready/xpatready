# Review, round 2: PF-4bs part 2b (staff sign-in, SignInPort's Cognito adapter, API only)

Reviewed head: `d37959c68a1875fcaab7ec4f8990dc80a0f51a04` (branch `claude/runtime-pf4bs-2b`). Diff only (REVIEW.md §4.2): `git diff 5dba8157e d37959c68`; round 1 was at `0412c4a7c`, and `5dba8157e` adds only the round 1 records.
Risky PR (sign-in, a public door): REVIEW.md §5 applies. `S` below = `prototype/studio/api/src/platform/identity/session/`.

**1 Important, 2 Nit, 1 Pre-existing**

## Evidence run
* `npx tsx --tsconfig api/tsconfig.json tests/check_pf4bs_sign_in.ts` at d37959c68, scratch Postgres on 127.0.0.1:54329 (up): **87 passed, 0 failed**, exit 0. Port 4400 was not used.
* Probe A, the give-back under a busy Cognito. A throwaway script, deleted afterwards; no PR file changed. It builds `SignInDoor` with a port that throws `SIGN_IN_PROVIDER_BUSY` and posts 200 times from one address, cycling 3 emails. Result: **200 × 503, and the provider was asked 200 times**, where the per-address limit is 25 per 15 minutes. Once Cognito is healthy, the same address gets 25 × 401 and then 429. So the limits apply again only after the failure ends.
* Probe B, the sealed attempt's length with `aesGcmSecretBox`, a 2,048-character Session and the new staff id field:
  * a 36-character (uuid) username: **2,985**;
  * a 128-character username (Cognito's maximum): **3,107**.
  Both are under 3,400.

## Round 1 findings
| # | Round 1 | Status at d37959c68 |
|---|---|---|
| 1 | Important: challenge answers sent the email alias as USERNAME | **Fixed.** `S/cognito-sign-in.ts:119-121,126` take `ChallengeParameters.USER_ID_FOR_SRP` and return `odd()` (502) when it is missing, so it fails closed. The fake now refuses anything but the `sub` in both challenge answers (`fake-sign-in.ts:311,317`). A DW8 line asserts every `AdminRespondToAuthChallenge` names `cUser.sub`. The assumption is now in the fake's "not verified" list and in the PR body. |
| 2 | Important: 2,000-character attempt cap below Cognito's 2,048-character Session | **Fixed.** `ATTEMPT_MAX` is 3,400 in both the seal check and `CodeInput` (`S/sign-in.ts:139,142,218`). The fake's Sessions are 2,048 characters (`fake-sign-in.ts:293`). The DW8 line checks a 2,048-character Session was used and the attempt stayed under 3,400. Probe B shows headroom even at Cognito's 128-character username maximum. `challenge.md` asks the Lead to change the concept line. That is the right route. |
| 3 | Nit: ServerName never set | Fixed: `features/platform-staff-read.ts:26` passes `STUDIO_PUBLIC_URL`'s host. |
| 4 | Nit: gate missed a not-ready adapter | Fixed: `S/sign-in.ts:169`. A DW8 line checks an off-region pool: 503 first, whatever the body. |
| 5 | Nit: 3-second deadline untested | Fixed: `fake.hangNext` honours the abort signal. A DW8 line checks a 300 ms deadline gives a 5xx in under 1.5 s. |

## New findings (all inside the diff)

**1. Important: while Cognito fails, the rate limits no longer bound the calls made to it, so one caller can keep a throttle going indefinitely.** Bug class: rate-limit bypass (give-back is too broad). Root cause of breaker M1, fixed too widely.
* Where: `S/sign-in.ts:210` gives back all three password tries (`byAddress`, `byEmailAddress`, `byEmail`) on any thrown provider error. `:241` gives back `byAddress`, `codesByPerson` and `tries.n` on the code door.
* What happens: each try is given back on `SIGN_IN_PROVIDER_BUSY` (throttle), `UNREACHABLE` (deadline) and every other 5xx. So while Cognito is failing, nothing counts. Probe A: 200 posts from one address, 200 calls to Cognito, against a cap of 25. The SDK also retries a throttled call once (`maxAttempts: 2`), so that is up to 400 calls.
* The attack:
  * an attacker bursts past Cognito's per-account authentication quota; 25 tries from each of a handful of addresses is enough to tip it;
  * every later call is throttled, so it is free, and they can hold the throttle indefinitely from those few addresses;
  * every staff member then gets "The sign-in service is busy" for as long as the attacker likes.
* Before the fix, each address burned out after 25 tries. This is a public door, so it counts as a bug the change adds.
* No guessing gain: a thrown error never carries a verdict, so no one learns whether a password or code was right. Cognito's own lockout still counts its wrong passwords. Only availability is at stake, so this is not a password or code bypass.
* Fix (keeps M1's purpose):
  * Give back only the person's tries: `byEmailAddress` and `byEmail` on the password door, `codesByPerson` and `tries.n` on the code door.
  * Keep the caller's `byAddress` try counted on both doors.
  * The person then is never locked out from everywhere and is never told "don't match" because of an outage. A caller who retries 25 times in 15 minutes during an outage gets the truthful 429 "Too many sign-in tries from here".
  * The existing DW8 M1 lines still pass (6 failures, under 25).
  * Add a failing-first line: 30 busy posts from one address ask Cognito at most 25 times.

**2. Nit: a subject mismatch on the code door leaves no audit line.** Bug class: missing audit on a security refusal.
* Where: `S/sign-in.ts:253` returns `refused()` silently when `samePerson` is false.
* Why it matters: Cognito's subject naming someone other than the person whose email was typed means the identity links are wrong. The firm's Owner and the platform should see that. The other refusals after a right password (not active, firm locked) write `refusedLine`.
* Fix: `await this.refusedLine(p, "subject mismatch")` for the person the email named, before `refused()`. Read the person from `a.p`.

**3. Nit: the ATTEMPT_MAX comment's figure is wrong.** Bug class: stale comment.
* Where: `S/sign-in.ts:137-138` says the sealed attempt "stays under 3,000".
* Probe B: 2,985 with a uuid username and 3,107 at Cognito's 128-character username maximum.
* Fix: say "about 3,100 at most (2,048-character Session, 128-character username)".

## Asked to check, found sound
* **No double give-back.**
  * On the password door, `:210` (thrown) and `:216` (success) are exclusive. The 502 for a too-long seal at `:218` comes after `:216` and outside the `try`.
  * On the code door, `:241` (thrown) and `:248` (success) are exclusive. A throw from `samePerson` or `authenticate` comes after `:248`, with no second give.
  * A give is reached only when every try was taken: `limited` returns before the provider is asked, and `codesByPerson` failing gives back `byAddress` and returns.
  * `Tries.give` pops the newest timestamp, so under parallel posts the count is right; only one timestamp's age shifts.
* **No guessing by forcing errors.** Every throw path either comes before Cognito's verdict (throttle, access denied, unreachable) or after a right answer (an odd shape, `AssociateSoftwareToken` failing, `noSecondStep`). Wrong passwords and codes come back as values (`{ok:false}`), never throws, so they stay counted. The one theoretical case is a deadline that fires after Cognito judged a guess (event-loop starvation). It answers a uniform 5xx, so nothing is learned, and Cognito still counts the guess. The only problem is availability, which is Important 1.
* **samePerson decodes without verifying, then authenticate verifies.**
  * Sound. The token comes from the SDK's TLS answer from Cognito, never from the caller.
  * `authenticate` then verifies the same string (signature, issuer, client, `token_use`), so the verified `sub` is the decoded one.
  * `samePerson` can only refuse, never admit.
  * It runs before `authenticate` records anything, as DW8 shows: no sign-in line on a swap.
  * Its case-insensitive compare is looser than `authenticate`'s exact `identitySubject` match (`platform/identity/service.ts:130`). It can still only refuse more, because `authenticate` decides who signs in.
  * Attempts sealed before this deploy have no `p` and are refused (`SIGN_IN_REFUSED`) for up to 15 minutes after a release. That is acceptable.
* **USER_ID_FOR_SRP.** Required, and fails closed. The per-person code limit is now keyed by the pool username, which is still one key per person. AdminInitiateAuth still sends the email as USERNAME, which the alias allows. A real pool is still unverified, and it is listed.
* **ATTEMPT_MAX 3,400.** Fits the documented maxima (Probe B). Neither the 320-character `SignInInput` email cap nor the body parser limit interferes. The concept change is correctly raised in `challenge.md`, not settled silently.
* **Ready gate.** `(port as {ready?}).ready === false`: `LocalSignIn` has no `ready`, so it passes. A `CognitoSignIn` with no ids or an off-region pool gets 503 before the body is parsed or a try is counted.
* **Other diff items.**
  * An access-denied error gives 503 in sign-in words.
  * An ended Session at `AssociateSoftwareToken` gives `ATTEMPT_EXPIRED`.
  * Another challenge gives a "challenge not supported" line: one line, checked in SQL.
  * `failAt` and `hangNext` in the fake are test-only.

## Breaker m6 (two sign-ins in the same second both keep tokens): agree it stays a question
**Pre-existing.** The cause is `authenticateIn`'s `lastSignInAt < auth_time` rule with `auth_time` in whole seconds (`platform/identity/service.ts:146-147`). That is earlier code, outside this diff, so round 2 may not raise it against 2b (REVIEW.md §4.2). 2b makes it reachable on the Cognito path. Two conditions apply:
* the attacker needs both factors;
* it holds only if Cognito accepts a code for the next step, which is unverified.

So it weakens AG-1-55 (one session at a time: a new sign-in ends the older session), but it does not bypass the second step. The PR body's recommendation is right: compare at millisecond precision, or end sessions whose `auth_time` is at or before the newest. It should be its own small runtime row. The Lead should add that row to `BACKLOG.md` so it is not lost in a PR body.

## Journey test (reviewer, round 2)
Same journeys as round 1 (`journey-test-reviewer-2026-12-03.md`), at the API doors on the recorded fake: suite 87/87 plus Probe A.

| Criterion | Score | Changed by |
|---|---|---|
| Task completed | 1 (was ½) | Round 1 findings 1 and 2 fixed |
| Next step obvious | 1 | |
| Plain words | 1 | |
| Feedback and state | 1 | |
| Correct data | 1 | |
| Error recovery | ½ | M1's lockout is fixed, but Important 1 lets one caller keep everyone at "busy" |
| Speed | 1 | Deadline now tested |
| Trust and sources | 1 (was ½) | The alias assumption is in the not-verified list |

Accessibility and Visual quality do not apply. Score: **7.5 of 8 that apply, scaled to 9/10.** Not tested: a real Cognito pool (the founder's staging proof).

## Verdict
Block. One Important is open after round 2 (REVIEW.md §4.3): finding 1, the give-back on the caller's `byAddress` try at `S/sign-in.ts:210` and `:241`. The fix is small: keep `byAddress` counted, and add one DW8 line. The tech lead decides whether a third round runs (a `Lead allows round 3:` line), or a fresh reviewer gives the verdict. Nits 2 and 3 are optional.

Reviewer: Changes d37959c68a1875fcaab7ec4f8990dc80a0f51a04
