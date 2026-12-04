# Review, fresh reviewer: PF-4bs part 2b (R1.5 staff sign-in, SignInPort's Cognito adapter, API only)

Reviewed head: `c767a8bc0380dae8e6205bd6755d3a0e073608f7` (branch `claude/runtime-pf4bs-2b`, worktree `/home/user/wt-2b`).
Scope, as briefed: `git diff d37959c68 c767a8bc0`. That covers `S/sign-in.ts`, `tests/check_pf4bs_sign_in.ts`, `tests/fixtures/pf4bs-cognito/fake-sign-in.ts` and the PR body. The round 2 records are read as records, not reviewed.
This is a fresh reviewer with no earlier round on this PR (REVIEW.md §6). The PR touches sign-in, so it is risky and §5 applies.
`S` = `prototype/studio/api/src/platform/identity/session/`.

**0 Important, 2 Nit, 1 Pre-existing**

## Evidence run
* **The suite.** `npx tsx --tsconfig api/tsconfig.json tests/check_pf4bs_sign_in.ts` at c767a8bc0, run from `prototype/studio`, on the scratch Postgres at 127.0.0.1:54329: **89 passed, 0 failed**, exit 0. This matches the PR body. Port 4400 was not used.
* **Failing first.** I swapped in d37959c68's `S/sign-in.ts` for a while (restored afterwards; `git status` clean) and ran the new tests against it: **86 passed, 3 failed**. The three that fail are the new ones:
  * "30 busy posts": 30 × 503 and 60 SDK calls;
  * "hung code posts": the right code then signs in;
  * the m2 refusal line.
  So each new line fails without its change.
* **Values seen.** Throwaway probe copies of the test, deleted afterwards; no PR file changed.
  * Busy test: 25 × 503, then 5 × 429; 50 `AdminInitiateAuth` calls (2 per post because of the SDK's `maxAttempts: 2`).
  * Hung test: 5 × `SIGN_IN_PROVIDER_UNREACHABLE`, then `ATTEMPT_EXPIRED`.
* **Mutations of the triggers.** Same throwaway method.
  * Busy test with the `failAt(TooManyRequestsException)` lines removed: **it still passes**.
  * Hung test with `fake.hangNext(1)` removed: **it still passes**.
  See Nit 1.

## Round 2's one request: fixed (root cause)
Round 2 asked for this: when the provider throws, give back the person's tries and never the address's, and keep counting a try lost to a timeout or an odd answer. The fix is at the root: one predicate, `notChecked` (`S/sign-in.ts:154`), now decides every give-back.

**Password door** (`:217-218`):
* On `SIGN_IN_PROVIDER_BUSY` or `SIGN_IN_NOT_SET_UP`, it gives back `byEmailAddress` and `byEmail` only.
* `byAddress` is never given back on a throw.

**Code door** (`:249-250`):
* On those two codes only, it gives back `tries.n` and `codesByPerson`.
* `byAddress` stays counted.

**Other throws** (`SIGN_IN_PROVIDER_UNREACHABLE` for a deadline or abort, `SIGN_IN_PROVIDER_ERROR` 502 for an odd answer or an unknown error, `TWO_STEP_REQUIRED`, and a DB error) give nothing back.

**How `notChecked` reads the code.** It uses `HttpException.getResponse().code`, which `problem()` sets (`keys.ts:62-63`). Optional chaining keeps it safe on a non-HttpException.

## Asked to check

### Are BUSY or NOT_SET_UP ever thrown after Cognito evaluated the guess?
I traced every call in `S/cognito-sign-in.ts` against the SDK 3.1161.0 `@throws` lists for the four commands, and through `mapProviderError` (`S/provider.ts:279-283`).

**Before any check (the common case).**
* BUSY comes from `TooManyRequestsException` or `LimitExceededException`, which is a throttle at Cognito's front door.
* NOT_SET_UP comes from three places:
  * `AccessDeniedException`, `UnrecognizedClientException` or `CredentialsProviderError` (`cognito-sign-in.ts:94`);
  * `ResourceNotFoundException`, `InvalidUserPoolConfigurationException`, `InvalidSignatureException` or `ExpiredTokenException` (provider.ts:122);
  * the adapter not being ready (`:83`).
* All of these concern the request, the server's credentials or the pool, not the password or code.
* `NotAuthorizedException` is in `NOT_SET_UP_ERRORS`, but it never gets that far on these doors. It is handled as `Said` on every sign-in call:
  * `REFUSED` (`:47`) on `AdminInitiateAuth`;
  * `ENDED` on `AssociateSoftwareToken`;
  * `handled` (`:131`) on both code calls.
* So a wrong password or a wrong code always comes back as a value, never as one of these two throws.

**After a check, but only a successful one.** Two calls can throw BUSY or NOT_SET_UP after Cognito has already accepted the guess:
* `AssociateSoftwareToken` (`cognito-sign-in.ts:123`) runs only after `AdminInitiateAuth` accepted the password (the `MFA_SETUP` branch).
* `AdminRespondToAuthChallenge` `MFA_SETUP` (`:139`) runs only after `VerifySoftwareToken` answered `SUCCESS`.

In both cases the guess was right, so the given-back try was not a wrong guess. No extra wrong guesses can be bought this way. The comment on `notChecked` ("thrown before Cognito checked") is slightly too broad; see Nit 2.

**A theoretical edge, not a finding.** The SDK retries once (`maxAttempts: 2`). Suppose a first attempt was evaluated, then failed with a retryable 500 (`InternalErrorException`), and the retry was throttled. That would surface as BUSY after an evaluation. An attacker cannot cause Cognito's 500s. No verdict leaks, because the answer is a uniform 503. Cognito's own lockout still counts the guess.

### No limit can now be bypassed
**Address limit.** Every password post and every code post takes a `byAddress` try before the provider is asked (`:206`, `:242`). Only a success gives it back (`:224`, `:257`). One address therefore reaches Cognito at most 25 times per 15 minutes, or 50 SDK calls with the retry, whatever Cognito answers. This closes round 2's throttle-holding attack, and the busy probe shows it. An attacker with N addresses is bounded at 25·N.

**Person and attempt limits.** These are given back only on a throw that carries no verdict and was either never evaluated or was evaluated right (above). Wrong guesses stay bounded:
* 5 per email and address;
* 25 per email;
* 5 per attempt;
* 10 codes per person.

**Timeouts and odd answers stay counted.** The hung test shows this. I traced the abort path: `requestTimeout` equals the port deadline, so an aborted request is not retried behind the door's back.

**No double give-back.** The thrown branch and the success branch are exclusive on both doors. A refusal after the code (the `samePerson` mismatch, or `authenticate`) comes after the success give-back, with no second give.

### No person is locked out by an outage that answers busy or not set up
* **Person keys.** On BUSY or NOT_SET_UP the person's keys come back on both doors.
* **Proof on the password door.** The existing DW8 M1 line: six `AccessDeniedException` failures, which is more than the pair limit of 5, then the right password still gets `step: "code"`.
* **Proof on the code door.** The changed line: six throttled code posts, more than the attempt's 5, then the same attempt signs in.
* **What a long outage still costs.** The address's try is kept by design (round 2). After 25 tries in 15 minutes a caller gets the truthful 429 "Too many sign-in tries from here" until the window passes. Staff behind one shared office address share those 25. That is the trade-off round 2 asked for, not a lockout of the person, who can sign in from any other address.
* **The server's own gate.** `sealer()` (`:170`) answers 503 before any try is taken, so a server that is not set up counts nothing.

### `samePerson`: `true | Person | null`, and the refusal line (`:190-200`, `:262`)
* **What it returns:**
  * `true` only when the token's decoded `sub` is a string, the staff row has an `identitySubject`, and the two match ignoring case;
  * a `Person` for a found staff row that does not match, including an undecodable token (`sub = null`);
  * `null` when the attempt has no staff id (a pre-deploy attempt), there is no firm, or there is no row.
* **The call site.** It refuses on anything but `true`. It writes `refusedLine(same, "not the person the email named")` only for a `Person`, and does so before `authenticate` records anything.
* **The line itself.** Its shape (`platform.staff.sign_in_refused`, `detail.staffId`, `detail.why`) matches the other refusals (`refusedLine`, `:184-186`). The line is written for the person the email named, which is right: that firm's Owner should see it.
* **Proof.** The DW8 m2 line now checks exactly one such row for `C.id`. It fails on the old code (evidence above).
* **Unused fields.** The `Person`'s `active` and `locked` fields are read but not used by `refusedLine`. That is harmless.

### The two new tests
* **Busy from one address** (`tests/check_pf4bs_sign_in.ts:404-410`). It uses a fresh address and a new email on each post, so only the address limit is in play. It fails on the old code and passes now.
* **Hung code posts** (`:411-418`). It fails on the old code: the sixth post signed in. It passes now.
* **The weakness: neither pins its trigger.** Each asserts only upper bounds or the final state, so each passes when its trigger never fires (the mutations above):
  * With no throttle injected, 25 × 401 and then 5 × 429 also satisfy "503 count ≤ 25, calls ≤ 50, last 5 are 429".
  * With no hang, the first post signs in and the sixth is `ATTEMPT_EXPIRED` because the nonce is used.
* So today they prove their claims (the probe shows the 503s and the UNREACHABLEs), but a fixture regression would turn them into silent passes. Nit 1.
* **The changed code-throttle line** (`:398-402`) now uses `TooManyRequestsException` twice per post, matching the SDK retry, and still proves the attempt's tries come back.
* **The fake's `clearForced()`.** It is test-only and correctly drops the failures left queued for the five 429 posts that never reached Cognito.

### PR body
* The counts (89 passed; DW8 28 = 26 + 2) and the round 2 line match the run.
* The two "Mutation:" lines are true: I confirmed both by running the new tests on the old `S/sign-in.ts`.
* The new "not verified" item (whether `ADMIN_USER_PASSWORD_AUTH`'s challenges carry `USER_ID_FOR_SRP`) is an honest addition for the staging proof.

## Findings

**1. Nit: the two new regression lines do not assert that their trigger happened.**
* Bug class: test passes vacuously.
* Where: `tests/check_pf4bs_sign_in.ts:409-410` and `:416-417`.
* Fix:
  * Busy test: assert exactly 25 × 503 with `body.code === "SIGN_IN_PROVIDER_BUSY"`, then 5 × 429, and `busyCalls === 50`.
  * Hung test: assert `hungAns2.every((c) => c === "SIGN_IN_PROVIDER_UNREACHABLE")`.
* Why only a Nit: both lines fail on the code they guard against (shown above), and the probe shows the triggers fire today.

**2. Nit: the `notChecked` comment overstates the case.**
* Bug class: imprecise comment.
* Where: `S/sign-in.ts:153` says "thrown before Cognito checked the password or code".
* What is true: busy or not-set-up can also come after a successful check, from `AssociateSoftwareToken` after the password and from `AdminRespondToAuthChallenge MFA_SETUP` after `VerifySoftwareToken SUCCESS` (`S/cognito-sign-in.ts:123`, `:139`). The behaviour is safe (above); only the comment is too broad.
* Fix: "…before Cognito checked it, or after a check that passed: never after a wrong password or code".

**3. Pre-existing: the adapter's header comment is stale.**
* Bug class: stale comment.
* Where: `S/cognito-sign-in.ts:27` still says "the fake's is 1,000 characters; the sealed attempt must stay under 2,000".
* What changed: since round 1 the fake's Session is 2,048 characters and `ATTEMPT_MAX` is 3,400.
* It sits outside this diff, so it is logged only. The builder may fix it with any later push.

## Journey test (reviewer role, `.claude/skills/journey-test/SKILL.md`)
Part 2b has no screen; the sign-in card is part 3. So there is no browser walk and no Playwright replay. I walked the outage journeys at the API doors on the recorded fake Cognito, through the suite and probes above. The persona is a firm staff member (the Owner of Client A's firm). Port 4400 was not used.

1. **Cognito busy, the person waits and retries.**
   * Each try answers 503 "The sign-in service is busy. Try again in a minute." Their own tries come back.
   * Once Cognito recovers, the right password then code signs in.
   * Held, on both doors.
2. **This server's access is refused.** 503 in sign-in words (never the admin API's), the person's tries come back, and they sign in afterwards. Held.
3. **The code step times out five times.** 5 × UNREACHABLE, then "That took too long. Start again." The person starts again with the password. Held. This is the intended cost of a try Cognito may have checked.
4. **One caller hammering during a throttle.** Cut off at 25 with 429 "Too many sign-in tries from here." Held.
5. **A token for someone else.** 401 with the one refusal wording, no token, and one refusal line on the named person's firm. Held.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | ½ | Works on the fake; a real pool is still unverified (PR body list) |
| Next step obvious | 1 | 503 says "try again in a minute"; 401 says "start again" |
| Plain words | 1 | SIGN_IN_WORDS and our own 503 texts; no Cognito text reaches the caller |
| Feedback and state | 1 | Distinct codes: BUSY, NOT_SET_UP, UNREACHABLE, ATTEMPT_EXPIRED, TOO_MANY_TRIES |
| Correct data | 1 | One refusal line for a subject mismatch; no sign-in recorded |
| Error recovery | 1 | An outage never ends in "don't match" or a lockout of the person |
| Speed | 1 | One 3 s deadline per port call; 250 ms settle |
| Trust and sources | ½ | SDK models cited; the real pool's behaviour is listed as unverified |
| Accessibility, visual | N/A | No screen in 2b |

**Journey score: 8.75/10 (7 of 8 applicable criteria, scaled).** No open Important. The half-points belong to the staging proof, which is the founder's and not a merge gate.

## Questions (left-out work, REVIEW.md §1)
* Staff behind one shared office address share the 25 address tries during an outage. If that matters for real firms, the Lead may want a register row on whether address limits should key on something finer. This is not raised against this PR.

Reviewer: Approve c767a8bc0380dae8e6205bd6755d3a0e073608f7
