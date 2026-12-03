**What and why.** R1.5 (staff sign-in with two-step) has our own sign-in page's doors (PF-4bs part 2a, #3815) and the page (part 3a, #4660), but only on the local stand-in: on a Cognito server every sign-in answers 503 SIGN_IN_NOT_SET_UP. This is PF-4bs part 2b (row PF-4bs, concept r3 §2 on #3214, approved 24 Nov): `SignInPort`'s Cognito adapter, API only, run on recorded Cognito answers (no network in CI). With it, a Cognito server signs staff in through the same two doors and the same page: email and password, then the authenticator code, with a first-time set-up.

**Plan.**
* `api/src/platform/identity/session/cognito-sign-in.ts` (new): `CognitoSignIn`.
  * Password step: `AdminInitiateAuth` (`ADMIN_USER_PASSWORD_AUTH`, the email as `USERNAME`, `ContextData` with the caller's address). `SOFTWARE_TOKEN_MFA` is the code step; `MFA_SETUP` calls `AssociateSoftwareToken` and is the set-up step, with Cognito's key. The challenge answers name the pool's username (`ChallengeParameters.USER_ID_FOR_SRP`), never the email alias (review r1 #1).
  * Code step: `AdminRespondToAuthChallenge` (`SOFTWARE_TOKEN_MFA`); for set-up, `VerifySoftwareToken` and then `MFA_SETUP`.
  * Wrong code: `CodeMismatchException`, `EnableSoftwareTokenMFAException` or `ExpiredCodeException`. Ended session: `NotAuthorizedException`, read as "expired".
  * Tokens with no challenge: 503 `TWO_STEP_REQUIRED` (P-567), so nobody signs in on the password alone. Any other challenge is refused, its audit line saying "challenge not supported" (break m4).
  * An ended Session at `AssociateSoftwareToken` is 401 `ATTEMPT_EXPIRED`; this server's access refused (`AccessDeniedException`) is 503 `SIGN_IN_NOT_SET_UP` in sign-in words (break m3).
  * An email that is not a staff member here is refused after asking Cognito, so a known email and an unknown one cost the same round trip.
  * Other errors go through PF-4bc's `mapProviderError` (busy, not set up, unreachable, 502). A log line names the call and a known error's name only.
  * One 3-second deadline per port call. The refresh and ID tokens are dropped here; PF-4br keeps the refresh token.
* `session/sign-in.ts`: `SignInPort.password` takes the caller's address. On a Cognito token the door runs `PlatformIdentity.authenticate` before answering (concept §2 door 2): the guard's checks, the sign-in recorded, the older session ended, one audit line. The not-set-up words no longer point at part 2b. After round 1: when Cognito refuses before checking anything (busy, or this server's access refused) the person's tries are given back on both doors, so an outage never turns into "don't match" or a lockout (break M1); the address's try always stays counted (review r2), and so does a try lost to a timeout or an odd answer, which Cognito may already have checked (break r2 n1); the sealed attempt keeps the staff id, and the code door refuses a token whose subject is not that person's, before `authenticate` records anything, with a refusal line "not the person the email named" (break m2, review r2 nit); the gate also answers 503 for an adapter that is not ready, e.g. a pool outside ca-central-1 (break m1); `ATTEMPT_MAX` is 3,400, so Cognito's 2,048-character Session fits (review r1 #2; `product/screens/PF-4bs-2b/challenge.md` asks the Lead to change the concept's 2,000).
* `features/platform-staff-read.ts`: `SIGN_IN_PORT` is `CognitoSignIn` when `PLATFORM_IDENTITY=cognito` with a pool and an app client, else 503 as before. `ContextData.ServerName` is `STUDIO_PUBLIC_URL`'s host (break m5).
* `ports/contracts/sign-in-port.contract.ts` (new): the port's contract, 5 cases, run by `LocalSignIn` and `CognitoSignIn` (P-606 (8)).
* `tests/fixtures/pf4bs-cognito/fake-sign-in.ts` (new): the recorded fake, the SDK's own `requestHandler`, as PF-4bc's. The real client builds and signs each request. The answers' shapes come from the SDK's models (3.1161.0). The access tokens are signed with a key made in the test, which our guard verifies as Cognito's.
* `tests/check_pf4bs_sign_in.ts`: the contract on both adapters, and DW8 on the doors over Cognito.
* No migration. No new package (`@aws-sdk/client-cognito-identity-provider` 3.1161.0 is already gated, PF-Lc #1820). No IAM change: the two admin calls are among part 1's seven, and `AssociateSoftwareToken` and `VerifySoftwareToken` take the challenge Session, not the task role.

**Checks and results** (each command and its exit code; round 1 fixes, 3 Dec):
* `npx tsx --tsconfig api/tsconfig.json tests/check_pf4bs_sign_in.ts` (scratch database): 89 passed, 0 failed, exit 0. That is 2a's checks, plus the contract on both adapters (5/5 each), plus DW8 (28 checks: 7 added for round 1's findings, 2 for round 2's).
* Round 1 (at 0412c4a7c): reviewer Changes (2 Important, 3 Nit), breaker Changes (2 Major, 6 Minor); records in `product/screens/PF-4bs-2b/`. All fixed except breaker m6, which is the earlier rule's (see Questions).
* Round 2 (at d37959c68): reviewer Changes (1 Important: tries given back on every provider error, the address's too; 2 Nit), breaker Approve (1 Minor, n1: a timeout after Cognito checked gave the try back). All fixed in the next commit; records `review-r2.md`, `break-report-r2.md`.
* `check_pf4bc_cognito_admin.ts` 56/56, `check_bypass_uses.ts` 52/52, `check_b164_no_engine_keys.ts` 67/67, `check_contract_seams.ts` 125/125: each exit 0. `tools/check-port-contracts.mjs` exit 0. `typecheck.mjs`: no new errors. eslint on the new files: clean.
* `run-suites.sh --changed` selects every suite that reads `api/src` (over 100). The suites above are the ones the files touch; the PR's GitHub check runs the rest.
* Review: a fresh reviewer, diff-only from d37959c68, approves c767a8bc0380dae8e6205bd6755d3a0e073608f7 (0 Important, 2 Nit, 1 Pre-existing; `product/screens/PF-4bs-2b/review-r3-fresh.md`; suite 89/89, and the old `sign-in.ts` fails exactly the 3 new lines). Its nits are left to keep the approved head: the two new tests could assert the exact answers (25 × 503 BUSY, 5 × 429; 5 × UNREACHABLE), and two comments are stale (`sign-in.ts` "before Cognito checked", `cognito-sign-in.ts` header's 1,000/2,000). Journey score 8.75/10 at the API doors. Commits after c767a8bc0 are records only.
* Lead: the label line, if you agree, is `Reviewer: Approve c767a8bc0380dae8e6205bd6755d3a0e073608f7`. The PR has had three reviewer rounds; the third was a fresh reviewer (review-rounds gate).

**Before and after:** nothing visible. The page is part 3a's. On a Cognito server, sign-in answered 503 before and now signs in.

**On the demo:** nothing changes at :4400 (the demo runs the local stand-in).

**Cost:** US$0. No network, no AWS, no model call.

**Risk:** high: a sign-in door on the real identity provider. Mitigations: the door's limits, the sealed attempt and its 15 minutes are part 2a's, unchanged. Every refusal is the door's one 401 or a 503 in our words. No token leaves before our guard accepts it. A no-MFA pool signs nobody in.

**How to revert:** revert this PR. No migration and no data; a Cognito server answers 503 again.

**Explainer**
What changed: on a server that uses Amazon Cognito, staff can now sign in on our page with email and password, then the authenticator code, and set the app up the first time.
Why: R1.5 needs staff sign-in to work on AWS (concept r3, approved 24 Nov); until now only the local stand-in could sign in this way.
What could break: a staff member could be refused if Cognito answers in a way the recorded shapes did not show (the list below); a no-MFA pool refuses everyone on purpose.

Rules settled: two-step sign-in for every staff member (AG-1-40 as changed by contracts §7 §1.2; P-567): a pool that gives tokens on the password alone signs nobody in; one session at a time (AG-1-55): the door records the sign-in and ends the older session before answering; one refusal for a wrong password and an unknown email (concept r3 §2 door 1, approved 24 Nov on #3214).

**Not verified against a real pool** (the staging proof is the founder's, not a merge gate):
* whether a Session stays usable after a wrong code (if Cognito ends it, the next try is "expired" and the page starts again);
* the exact error for a wrong code at `VerifySoftwareToken` (both names are taken as a wrong code);
* the real length of a Session (the fake's is the documented maximum, 2,048, and the sealed attempt is then under 3,400);
* that the challenge answers refuse the email alias and take `USER_ID_FOR_SRP` (the SDK's model text says so; the fake enforces it), and that `ADMIN_USER_PASSWORD_AUTH`'s challenges carry `USER_ID_FOR_SRP` at all (the SDK text promises it "in SRP challenges"; if a real pool leaves it out, every sign-in is 502: the staging proof's first check);
* the access token's claims beyond those our guard checks.

**Questions** (each with my recommendation):
* Answered by Lead 4, 3 Dec 06:2x IST: the 3,400-character attempt cap is accepted (`challenge.md`); breaker m6 becomes a separate runtime row (below).

**Follow-up row** (Lead 4 adds it to BACKLOG):
* **One session at a time for sign-ins in the same second (runtime, R1.5, AG-1-55).**
  * **Problem:** two sign-ins finished in the same second both keep a working session. `PlatformIdentity.authenticateIn` (`api/src/platform/identity/service.ts`) records a sign-in, and ends the older session, only when `lastSignInAt < auth_time`. `auth_time` is in whole seconds, so a second sign-in in the same second is not recorded and the first token stays valid. Breaker r1 m6 (`screens/PF-4bs-2b/break-report.md`) reached it on the Cognito door by finishing two attempts with the current and the next 30-second step's code. Whether real Cognito accepts the next step's code is not verified.
  * **Done when:** a test signs in twice in the same second, from two attempts or from the local stand-in, and the earlier token gets 401 while the newer works, with two sign-in audit lines. For example, end sessions whose `auth_time` is less than or equal to the newest instead of strictly less, keyed on the token id (`origin_jti` or `jti`) so the newest one survives. A test also shows that one token used twice is never refused by its own sign-in.
  * **Size:** small; API only; no migration expected.

**Done when** (each in `tests/check_pf4bs_sign_in.ts`, a pass and a fail; both adapters through the contract, the Cognito one on recorded answers):
* the right password, then the right code, gives a token our guard accepts (`/api/platform/me` 200), and the sign-in is recorded with one audit line; the earlier session ends;
* a wrong password and an unknown email give the same 401 `SIGN_IN_REFUSED` body; a person Cognito knows who is not our staff is refused the same way;
* a wrong code is 401 `CODE_REFUSED` and the attempt still works; an attempt past `AuthSessionValidity` is 401 `ATTEMPT_EXPIRED`; a tampered sealed attempt is 401 `SIGN_IN_REFUSED` with Cognito not asked; a Session Cognito ended is `ATTEMPT_EXPIRED`;
* the first sign-in answers `step: "set-up"` with the key and the `otpauth://` link, and a verified code finishes it; the next asks only for the code;
* the password and Cognito's Session appear in no log line, no answer and no stored row;
* a pool that gives tokens with no second step → 503 `TWO_STEP_REQUIRED`; Cognito busy → 503 in our words; no pool or client → 503 `SIGN_IN_NOT_SET_UP`.

Stop after 3 tries on the same test, then a "Question for the tech lead" comment. The suite exits 0 on a fresh scratch database; reviewer and breaker (identity, a public door) approve; `Reviewer: Approve <sha>`.

Docs read: @aws-sdk/client-cognito-identity-provider@3.1161.0 AdminInitiateAuth, ContextDataType, AdminRespondToAuthChallenge (MFA_SETUP, SOFTWARE_TOKEN_MFA), AssociateSoftwareToken, VerifySoftwareToken, AuthenticationResultType, errors (the installed package's `dist-types/models/models_0.d.ts`, `models_1.d.ts`, `errors.d.ts`; Context7 not reachable from this cloud lane)

Mutation: the door's `authenticate` before answering removed -> `check_pf4bs_sign_in` DW8 "the earlier Cognito session ends (its token → 401)" fails (exit 1)
Mutation: the no-MFA-pool refusal removed -> `check_pf4bs_sign_in` DW8 "a pool that gives tokens on the password alone → 503 TWO_STEP_REQUIRED" fails (exit 1)
Mutation: the not-staff refusal removed -> `check_pf4bs_sign_in` contract "a person who is not a staff member here" and DW8 "a person Cognito knows who is not a staff member here" fail (exit 1)
Mutation: an ended Session read as a wrong code instead of "expired" -> `check_pf4bs_sign_in` DW8 "a Session Cognito has ended … ATTEMPT_EXPIRED" fails (exit 1)
Mutation: the address's try given back on a provider error -> `check_pf4bs_sign_in` DW8 "30 posts from one address while Cognito is busy reach Cognito at most 25 times" fails (exit 1)
Mutation: a code try given back after a timeout -> `check_pf4bs_sign_in` DW8 "code posts cut off by the deadline stay counted" fails (exit 1)
Mutation: the provider's error names ignored -> `check_pf4bs_sign_in` contract "a wrong password is refused" and "a wrong code is refused" fail (exit 1)

Duplicate check: searched `BACKLOG*.md` (row PF-4bs, part 2b; no other row builds a Cognito sign-in adapter) and `history/BACKLOG-done-*.md` (none), open PRs (`4bs`, `cognito`, `SignInPort`: #4660 is part 3a, web only; #3214 the concept), main's code (`AdminInitiateAuth`, `AssociateSoftwareToken`, `CognitoSignIn`: none) and `qa/BUGS.md` (QA-623, the guard's MFA read from a setting; this PR refuses a no-MFA pool at sign-in but does not change the guard), 3 Dec; none.

Hand-over: built in the runtime lane's cloud session on 3 Dec after part 3a (#4660). This lane cannot open a PR or edit a PR body (refused here), so the body is this file. Branch `claude/runtime-pf4bs-2b`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJotiQGJKhpLFSXi7J2
