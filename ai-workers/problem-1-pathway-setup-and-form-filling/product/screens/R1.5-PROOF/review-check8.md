# R1.5-PROOF check 8: fresh reviewer, round 1

PR #6442, branch `claude/r15-proof-1796971584`, head reviewed **5c822212be96d4b82675f47f8792831786509d18** (full diff `origin/main...HEAD`: 4 files under `prototype/studio`). The PR touches sign-in, so it counts as risky (REVIEW.md §5).

**1 Important, 3 Nit, 1 Pre-existing** (Important = Major in the brief's words; Nit = minor/nit)

## What I checked and ran
- I read `tools/passkey-smoke.mjs` (all of it), the check 8 diff in `tools/deploy-smoke.sh`, `tests/check_r15_passkey_smoke.ts` and the `check_pf8cs_smoke_signin.ts` diff. Against those I read `session/passkey-door.ts` (routes, step-up, `settle` BR-4, `whileLive`), `session/cognito-passkey.ts`, `session/cognito-sign-in.ts` (the password flow), `session/step-up.ts`, `session/service.ts` (`signOut`, `endSessions`), `identity/service.ts` (`authenticateIn`, `recordSignIn`), `webauthn.ts` (origin, UV, flags), `deploy/cdk/lib/service.ts:225-250` (relying party) and `.github/workflows/deploy.yml` (staging smoke step, runner, `SMOKE_INSECURE`, rollback).
- `npx tsx --tsconfig studio/api/tsconfig.json studio/tests/check_r15_passkey_smoke.ts`: **31/31, exit 0** (1 min 23 s).
- `npx tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf8cs_smoke_signin.ts`: **28/28, exit 0** (5 s; check 8 is a SKIP there, no `node` on PATH).
- My own mutation: the clean-up's fresh password sign-in in the `finally` removed (`if (!token) { again = true; }`). Result: **23/31, exit 1**. The three refused-sign-in runs leave the passkey (`after: 1`), and the deploy-smoke WARN and gate-fail cases fail too. I restored it with `git checkout HEAD -- …/passkey-smoke.mjs`; the worktree is clean at the head.
- The fake door's passkey side really is `LocalPasskeys` over `webauthn.ts`, the real check: exact origin (`webauthn.ts:74`), UV and UP flags (`:81`), the signature and the rpId hash. It is not a copy of the script's own logic. The PR's UV mutation and mine are both caught.

## Judged as asked
- **Cognito fields.** The credential has `id`/`rawId`/`type`/`response{clientDataJSON, attestationObject, transports, publicKey, publicKeyAlgorithm, authenticatorData}`/`clientExtensionResults`/`authenticatorAttachment`, which is RegistrationResponseJSON. The assertion has `userHandle` from `user.id`. Attestation is `none`, the AAGUID is zero, alg is -7, UP+UV is set, the sign count is 0 then 1. It passes the door's shape check (`passkey-door.ts:86`). Cognito's acceptance can only be proven on staging, and that is the point of the check. If `rp.id` is absent the run refuses before any add (`passkey-smoke.mjs:166`), which is safe.
- **rpId and origin.** The staff pool's relying party is the stack's `domain` (`service.ts:238`). The script accepts the URL's host or a parent domain (`:106`), and the origin is the staging URL's origin. Both are correct.
- **Reusing check 6's TOTP step.** It does not reuse it. `step6` is passed in and `freshStep` waits for a later step with 3 s left (`:80-86`). Check 6's sign-out happens before that step boundary, so sign-in (a) cannot hit check 6's revocation.
- **Next deploy's check 6 while passkey MFA is on, or a passkey is left behind.** Check 6 is unaffected. The password door is `ADMIN_USER_PASSWORD_AUTH` and accepts only `SOFTWARE_TOKEN_MFA`/`MFA_SETUP` (`cognito-sign-in.ts:112,122`). The pool uses `MULTI_FACTOR_WITH_USER_VERIFICATION`, and "a passkey is never a second step to a password" (`service.ts:225-226`). So the PR body's risk line, "check 6 could be asked for another step", is more cautious than it needs to be. A left passkey is also tolerated by the next run, because only the ids added since `before` are removed.
- **Secrets.** The secret goes in on stdin through the `printf` builtin in a forked subshell, so it never appears on a command line. Output lines carry only our own words, statuses, door codes and details, `rp.id` and the origin. The stderr line (`deploy-smoke.sh`, `head -1 … | head -c 160`) holds only Node's file:line on a crash or the script's usage text. The test's leak needles (email, password, key, codes at -6..+1 steps, tokens, challenges, ids) find nothing. No leak found.
- **WARN-only.** `gate()` calls `warn`, which never touches `fails`. Check 8 has no `exit`, and `set -u` has every variable it needs (`step6`, `signed6`, `TMP`, `SMOKE_TOTP_SECRET_ID`). The staging step rolls back only on the script's exit code (`deploy.yml:237-241`), so check 8 cannot fail the deploy or roll it back. The longest a run can take is about 30 s + 30 s of TOTP waits plus about 12 calls of 20 s idle timeout each, well inside the job's 120 min.
- **bash 3.2.** `local`, `${line#ok }`, `case`, `IFS= read -r`, `[ -ne ]` and env-prefixed commands in a pipeline all work in bash 3.2. Nothing needs bash 4.
- **Node on the runner.** `ubuntu-latest` has Node 20 preinstalled, and the script uses top-level await, `base64url` and JWK export, all of which Node 20 supports. Imports are `node:` only, and the test asserts it.
- **Personal names.** None in the diff. **No `.github` change.**
- **Journey test.** Not applicable: no screen and no UI change (the deploy log only), so there is no journey score for this PR.

## Findings

### 1. Important: the passkey sign-in right after the sign-out is refused about once in every few runs on Cognito (`tools/passkey-smoke.mjs:177-187`)
Bug class: **same-second race (timestamp precision)**.
Step (c) signs out and step (d) starts the passkey sign-in at once. The two writes involved use different time precision:
- `signOut` writes a revocation at `max(now_ms, …)` (`session/service.ts:82`, `endSessions`).
- Cognito's `auth_time` is whole seconds (`cognito.ts:58`). `authenticateIn` refuses any session with `authTime*1000 <= newest revokedAt` (`identity/service.ts:149-158`). The `another-device` row that `recordSignIn` adds is dated `authMs-1`, which is older than the sign-out row, so the sign-out row stays the newest.

So when Cognito issues the passkey token in the same wall-clock second as the sign-out (or earlier, with clock skew between the API task and Cognito), the door's `authenticate` inside `finish` (`passkey-door.ts:195`) answers 401 SESSION_REVOKED. The path is one `passkey/start` (at least 250 ms, `MIN_START_MS`), two Cognito calls and two runner round trips, typically well under a second. A large share of staging runs would therefore WARN for no product reason. That was not measured; the code paths above are the evidence.

Why it matters:
- It defeats "FAIL after two green deploys".
- After the flip, it would roll back staging at random.
- The fake door misses it: it uses opaque tokens and per-token sign-out (`check_r15_passkey_smoke.ts:58,78`), and the stand-in uses milliseconds with `revoked+1` (`identity/service.ts:222,233`).

Step (a) is safe only because of the TOTP wait, and the clean-up sign-in is safe for the same reason.

**Fix:**
- After a successful sign-out, wait until the clock is past the next whole second plus a margin before `session/passkey/start`, for example `await sleep(1000 - (Date.now() % 1000) + 1200)`. That covers small skew; up to about 2 s costs nothing here.
- Make the fake door model it: on sign-out, record `Date.now()` in ms. Have the passkey finish issue a token whose `authTime` is `Math.floor(Date.now()/1000)`, and refuse with 401 SESSION_REVOKED when `authTime*1000 <= lastSignOut`. Then removing the wait turns the pass runs red.

### 2. Nit: the clean-up's fallback sign-in covers "no token" only (`tools/passkey-smoke.mjs:168-169, 178-179, 196-197`)
Bug class: **incomplete clean-up path**.
- `added` is set only on a 200/201. An add that timed out (status 0) or got a 5xx after Cognito registered the credential never reaches the `finally`'s list-and-diff, so the passkey is left without the "still on the smoke staff user" line.
- If the sign-out answered non-200 but did end the session, `password1` is still set. The DELETE then gets 401, and no fresh sign-in is tried.

Impact is low: check 6 is unaffected (see above), and the next run tolerates the extra passkey.

Fix:
- Set a flag such as `tried = true` before the add POST, and in the `finally` run the clean-up whenever `tried`, using the list diff.
- When a DELETE or list with the held token answers 401, sign in again once and retry.

### 3. Nit: no-domain staging would WARN on every deploy (`tools/deploy-smoke.sh` check 8, `passkey_proof`)
Bug class: **missing skip condition**.
With `SMOKE_INSECURE=1` (no-domain staging), passkeys are off by design (`service.ts:232-234`), so `me/passkeys/start` answers 503 PASSKEYS_NOT_SET_UP. That is a WARN on every deploy now, and a permanent FAIL and rollback after the flip.

Fix: SKIP with its reason when `SMOKE_INSECURE=1`, or treat a 503 PASSKEYS_NOT_SET_UP from `me/passkeys/start` as `skip` and print it as SKIP. Add one test line for either.

### 4. Nit: the test writes its mutation copy into the source tree (`tests/check_r15_passkey_smoke.ts:201-202, 236`)
Bug class: **shared temp file (parallel runs)**.
The test writes `.deploy-smoke.gate-fail.sh` beside the real script. Two runs in one checkout race on that one name: one run's `finally` deletes it while the other is still spawning it. A killed run also leaves an untracked file in `tools/`.

Fix: give the file a random suffix (`.deploy-smoke.gate-fail.<hex>.sh`) in the same folder, which still satisfies `dirname "$0"`. Alternatively copy `passkey-smoke.mjs` beside a copy in `work`.

### 5. Pre-existing: any Cognito sign-in in the same second as the person's own sign-out is refused (`api/src/platform/identity/service.ts:149-158` against `session/service.ts:82`)
Bug class: **timestamp precision mismatch**.
This is the root cause behind finding 1. Whole-second `auth_time` is compared with a millisecond revocation, and `recordSignIn` does not date the new session after the newest revocation for Cognito (unlike the stand-in's `revoked+1`). A person can rarely hit this by hand, but scripts and fast re-sign-ins can. Log it for a later row; it is not to be fixed in this PR.

## Questions (left-out work)
- Flipping `PASSKEY_GATE` to `fail` should wait until finding 1 is fixed and two green deploys have passed after that fix, not just any two green deploys.

**Fix before Approve:** finding 1, the same-second race. Wait past the next whole second after the sign-out, and add a fake-door case that proves the wait is needed.

Verdict: Changes requested

---

# Round 2 (diff only)

Head reviewed: **f8eeeeb814aa8647a5d121e7bfcb19578b277f84**. I read only `git diff 5c822212..f8eeeeb8` (REVIEW.md §6).

**0 Important, 1 Nit, 0 Pre-existing (new)**

## What I ran
- `npx tsx --tsconfig studio/api/tsconfig.json studio/tests/check_r15_passkey_smoke.ts`: **33/33, exit 0**.
- `npx tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf8cs_smoke_signin.ts`: **28/28, exit 0**.
- My own mutation: `pastSignOut` emptied (`async () => {}`) gives **26/33, exit 1**. These fail:
  - both pass rounds;
  - the run that already had a passkey;
  - deploy-smoke check 8 PASS;
  - the two-sign-ins line.

  That matches the builder's number. I restored the file with `git checkout HEAD`, so the worktree is clean at the head apart from this appended section.

## Round-1 findings
1. **Important, finding 1 (same-second race): fixed, root cause on the script side.**
   - `signOut()` stamps `signedOutAt`.
   - `pastSignOut()` waits until 1.2 s past the next whole second (`passkey-smoke.mjs:157-159`). It runs before the passkey sign-in (`:193`) and before every clean-up sign-in (`fresh()`, `:209`).
   - The fake now models the server rule (`check_r15_passkey_smoke.ts`: `issue` stores `Math.floor(Date.now()/1000)` and sign-out sets a millisecond `revokedAt`). `live()` refuses when `authTime*1000 <= revokedAt` and counts it.
   - The pass runs assert `revokedRefusals === 0`, and the mutation above shows the test needs the wait.
   - In the fake, the refusal surfaces at `GET me` rather than inside the passkey finish (the real door calls `authenticate` in `finish`). Either way, removing the wait turns the runs red, which is what the test has to prove.
2. **Nit, finding 2 (clean-up paths): fixed.**
   - `tried` is set before the add is sent.
   - The `finally` reads the list (signing in again when there is no live session) and finds this run's passkey by `oursIn`. That covers an add that timed out or failed after Cognito registered it.
   - It retries once after a fresh sign-in on a DELETE 401.
   - Every token it holds is signed out at the end.
3. **Nit, finding 3 (no-domain staging): fixed**, with `SMOKE_INSECURE=1` as a SKIP (`deploy-smoke.sh`). Both paths are tested. See the new Nit below about the second half.
4. **Nit, finding 4 (shared mutation file): fixed** with a random suffix.
5. **Pre-existing, finding 5:** left for a later row, as REVIEW.md says. Accepted.

## New finding (in this diff)
### R2-1. Nit: a 503 PASSKEYS_NOT_SET_UP on the domain stage is now a SKIP, not a WARN/FAIL (`passkey-smoke.mjs:175`, `deploy-smoke.sh` `"skip "*` case)
Bug class: **weakened check**.
I offered this option myself in round 1. With the `SMOKE_INSECURE=1` SKIP in place, though, it only matters on the domain stage. There, a 503 PASSKEYS_NOT_SET_UP means something broke:
- the Passkey client or its secret is missing (`passkey-door.ts:124`);
- Cognito answered `WebAuthnNotEnabled`, `AccessDenied` and the like (`cognito-passkey.ts:156`).

That is exactly what the proof should report. Today it is only a named SKIP. After the flip to `fail`, it would let such a deploy through.

**Fix**, a one-liner and needed before the flip to `fail`: drop the 503→skip in the script, or make deploy-smoke print a script `skip` as `gate` when `SMOKE_INSECURE` is not 1. Then the `passkeysOff` test expects a WARN.

## Round 2 summary
- Every round-1 Important is fixed, and the test proves the fix (mutation 26/33).
- No new Important.
- One new Nit (R2-1), to settle before `PASSKEY_GATE` is flipped to `fail`.
- Journey test: not applicable (no screen).

Fresh reviewer: Approve f8eeeeb814aa8647a5d121e7bfcb19578b277f84

Verdict: Approve

---

# Round 3 (diff only: the push after the round-2 Approve)

Head reviewed: **86733b42edfecb3e7bab3bd1f8a02d05bd81020f**. I read only `git diff f8eeeeb8..86733b42` (REVIEW.md §6: a push after Approve gets a diff-only review). The coordinator's first message named 77b2e7eb, which does not exist in this repository. The coordinator then corrected it to 86733b42, which is the worktree's head.

**0 Important, 0 Nit, 0 Pre-existing (new)**

## What I ran
- `npx tsx --tsconfig studio/api/tsconfig.json studio/tests/check_r15_passkey_smoke.ts`: **33/33, exit 0**.
- The passkeys-off run prints `no adding: POST /api/platform/me/passkeys/start answered 503 PASSKEYS_NOT_SET_UP: …`. It exits 1, adds nothing and signs out.

## R2-1: fixed
- The 503→skip branch is removed from `passkey-smoke.mjs` (`:173-174` now holds only a comment). A 503 now falls through to the general `no adding: …` refusal.
- The `"skip "*` case is removed from `deploy-smoke.sh`, so the script's only lines are `ok` and `no`, read as PASS and WARN/FAIL.
- No-domain staging stays a SKIP earlier, through `SMOKE_INSECURE=1`, which is tested in round 2.
- The script has no `skip` output left (grep finds none). Both headers describe the new behaviour.
- The `passkeysOff` test now asserts exit 1, the `no` line and no `skip` line. Putting the skip back would fail it.

Nothing else changed in this diff.

## Note on the round count
REVIEW.md §6 says that a push after Approve, once two rounds are used, counts as round 3 and needs the tech lead's `Lead allows round 3:` line. The verdict below covers this exact head. Whether this round counts without that line is for the tech lead to confirm.

Fresh reviewer: Approve 86733b42edfecb3e7bab3bd1f8a02d05bd81020f

Verdict: Approve

# Round 4 (diff only, bcd82d97..aed83c8f; the tech lead asked for it)

Head reviewed: **aed83c8ff09ad047529b46b0c875182b4bc12cfe**. I read only `git diff bcd82d97 aed83c8f`: 2 files, 12 lines added and 7 removed (`tools/passkey-smoke.mjs`, `tests/check_r15_passkey_smoke.ts`). The tech lead asked for this round, so the round-3 count note does not apply here.

**0 Important, 0 Nit, 0 Pre-existing (new)**

## What I ran (from `studio/`)
- `tsx --tsconfig api/tsconfig.json tests/check_r15_passkey_smoke.ts`: **34/34**.
- `tsx --tsconfig api/tsconfig.json tests/check_pf8cs_smoke_signin.ts`: **36/36**.
- `eslint tools/passkey-smoke.mjs tests/check_r15_passkey_smoke.ts`: clean, exit 0.
- Mutation: I changed `endSession`'s check to `if (false)`, and the result was **33/34**. Only the new case, "the clean-up's last sign-out answering 500", fails. I restored the file afterwards, and `git status` is clean.

## Checked as asked
- **ESLint fixes (CI `gates`).** `removed` is now a `const`, declared where it is decided (`passkey-smoke.mjs:224`). It is not read anywhere else. The test's unused `f` became `[, words]` (`check_r15_passkey_smoke.ts:176`). Neither change alters behaviour.
- **`endSession` covers only the final sign-outs.** It is defined at `passkey-smoke.mjs:161` and called on both final paths. `:229` is the clean-up after an add was tried. `:230` is the path where no add was tried but password1 is held. The mid-run sign-outs still call plain `signOut`: step c at `:190` checks its own answer, and the re-sign-in in `fresh()` at `:212` ignores the answer on purpose, because a new password sign-in follows. Neither path reports twice.
- **The fake's 500-after-delete mode stays contained.** Each `direct()` builds its own `fakeStudio(o.mode)` (`check_r15_passkey_smoke.ts:138`). Only the new case passes `signOutFailsAfterDelete` (`:191`). The 500 is gated on `seen.deletes > 0`, so step c's sign-out and any `fresh()` before the DELETE behave as before. The case asserts exit 1, that `ok removed` is present, that the first `no` line is the clean-up refusal and that the passkey list is empty afterwards. Since the first `no` line is the sign-out one, no earlier step failed.
- **Under deploy-smoke it is a WARN, not a FAIL.** The new line begins with `no `, so `deploy-smoke.sh:269` sends it to `gate`. With `PASSKEY_GATE=warn` (`:252-253`), `gate` prints it as a WARN ("report only"). It sets `said=yes`, so the exit-1 fallback at `:272` does not add a second line.
- **Nothing new prints a secret.** The new line is `clean-up: signing out ${why(o)}, …`. `why` (`:65`) prints only the status, the problem code and up to 200 characters of the server's `detail`. That is the same helper every other `no` line already uses, and it prints no token, key, code or credential id. The existing "nothing printed holds…" assertions still pass.

## Findings
None.

Fresh reviewer: Approve aed83c8ff09ad047529b46b0c875182b4bc12cfe

Verdict: Approve
