# Review round 1: PF-4bp-stg2, step 0 (R1.5 staff passkeys, runtime lane): logging for staging's passkey 502

Reviewed: `b77a6cd7657b8ee74148c3b1c624f11d4309bb0d` on `claude/focused-pasteur-k4wh9p`, against `origin/main` `4ab32055b0a929d66a549ca77cc36915e20f097f` (`git diff origin/main...b77a6cd765`, 5 files, +67 / -12). Root `REVIEW.md` followed. The PR touches sign-in, so it is risky (§5).

**0 Important, 2 Nit, 1 Pre-existing**

This change only adds logging. Nothing in it proves the staging cause or fixes it, and that is the stated intent: it gathers evidence before any fix is made, so it follows rule 92 (no hit-and-trial). Every file in the diff belongs to the row (rule 12).

## What was checked, with evidence

1. **No value can reach a log line.** I checked each new interpolation in `api/src/platform/identity/session/cognito-passkey.ts`:
   * `op` and `why` are fixed text at every call site (lines 149, 167, 169-171, 192, 202, 205, 238).
   * `namesOf()` prints only `Object.keys(...)` (at most 12 keys, each cleaned by `nameOf` to `[A-Za-z0-9_]` and at most 60 characters), or `typeof` for anything that is not a plain object. That applies to the answer itself, `ChallengeParameters`, `AuthenticationResult`, the options and, in the list path, a credential object `c`. Every one of these keys is a field or parameter name from the SDK or Cognito, never a value.
   * `ChallengeName` is a Cognito enum. It is also cleaned by `nameOf`.
   * `Session` is printed only as `yes (N chars)` or `no`. Options print their key names plus `typeof opts.challenge`.
   * The raw error name is printed only for `OtherError`, cleaned by `nameOf`. If it is missing, `typeof e` is printed instead. The error message is never printed.
   * `objectOf` catches `JSON.parse` failures (line ~96), so `oddShape` cannot throw before it reaches `odd()`. That holds on the refresh path too, where the default `options` argument has not been parsed before.
   * The door (`passkey-door.ts:158`) logs only the length of the sealed attempt, `ATTEMPT_MAX`, `a.session.length`, `a.username.length` and the word real or decoy. It never logs an email, session, username or staff id.
2. **Behaviour is unchanged.** Every path that used to call `odd()` now calls `oddShape()`, which logs and then returns `odd()`: the same `problem(502, …SIGN_IN_PROVIDER_ERROR)`. Splitting `start()`'s combined condition into three checks (lines 169-171) reaches 502 from exactly the same inputs as before. Before that point, `{ok:false}` for a non-staff person and for any challenge other than WEB_AUTHN is untouched. So are `Said` → `{ok:false}`, `notOn` → 503 and `mapProviderError`. The door's 502 has the same status, words and code as before.
   On main's api files the four new checks still get `st: 502`. Only the log line is missing.
3. **The new checks fail on main and pass on the branch.** I ran the branch's tests in a scratch worktree with main's two api files copied in:
   * `npx tsx tests/check_pf4bp_passkey_port.ts`: **51 passed, 3 failed**, the three PF-4bp-stg2 checks (`said: ""` twice, then `"…refused (OtherError 400)"` without `raw`).
   * `npx tsx --tsconfig api/tsconfig.json tests/check_qa1060_passkey_decoy_shape.ts`: **11 passed, 1 failed**, the stg2 check (`said: ""`).
   * On the branch: **54 passed, 0 failed** and **12 passed, 0 failed**.
   The scratch worktree has been removed. The branch was not modified.
4. **Typecheck.** `tsc --noEmit` with `api/tsconfig.check.json` passed with no errors in two runs:
   * The two api files and their imports, 49 api sources (`--listFiles` confirms both changed files were checked; a planted type error in the same setup is reported).
   * The three changed test and fixture files.
   A full `tsc -p api/tsconfig.json` ran out of memory on this machine's default heap. That is the known P-214 heap issue; CI's `types` job uses 12 GB.
5. **The end-of-file "nothing printed" check** (`check_pf4bp_passkey_port.ts:186`) had to drop the literal `CREDENTIAL_REQUEST_OPTIONS`, because that parameter name is now logged on purpose. The replacement is `'{"challenge"'` (the options' JSON text) plus `RP` (the relying party, which appears in every options value). It is at least as strong for the options value.

## Findings

1. **Nit: the test proves less than its name.** `tests/check_pf4bp_passkey_port.ts:114-116`: the title says "never a value", but the check only rules out the username (`u.sub`), `RP` and `"public-key"`. It does not check for the Session value or the options' challenge value, and the end-of-file check (line 186) also says "a session" without checking one. Today the code logs only `Session.length`, so nothing leaks. But a later change that logged `a.Session` would still pass. Fix: add `!/[A-Za-z0-9_-]{40,}/.test(said)` to both stg2 checks, or have the fake expose its last session and challenge and assert that neither is in `said`.
2. **Nit: the new log lines on four paths are untested.** `cognito-passkey.ts:149, 192, 202/205, 238`: the `oddShape` lines for `registerStart`, `finish`, `listCredentials` and `refresh` have no check. Only `start()` (3 cases) and the door have one. They contain no values by construction, and their 502 status is unchanged. Fix (optional, later): one check per op, in the same style as lines 109-116.
3. **Pre-existing: the door's 502 skips the timing settle and only happens for real staff (timing and enumeration side channel).** `passkey-door.ts:158`: the 502 returns before `await settle(since)`. It can only fire on the real path, because a decoy attempt carries no Session. So whenever it fires, the answer and its timing tell a staff email apart from an unknown one (BR-5, the decoy rule). This diff only adds a log line and did not cause it. Fix in a later row: settle before the 502. Also, if staging's 502 turns out to be this path, give the decoy the same failure by sealing a padded decoy of the real attempt's length.

## Questions (work left out, P-582)
* The cause of staging's 502 is still unproven. The next step is a staging start with this build, reading the `passkeys:` warn line. The fix belongs to the next stg2 step, which the Lead should keep as an open row.
* Finding 3 needs a row if the Lead accepts it.

## Journey test
Not applicable to this commit. Nothing changes on screen and the API's answers are identical (point 2). A real passkey start needs a Cognito pool, which does not exist locally (the local port never takes these paths). So no journey score is given. The behaviour evidence is the fail-on-main / pass-on-branch runs in point 3.

Reviewer: Approve b77a6cd7657b8ee74148c3b1c624f11d4309bb0d

Verdict: Approve b77a6cd7657b8ee74148c3b1c624f11d4309bb0d
