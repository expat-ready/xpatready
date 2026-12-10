# PF-4bp-stg2 review rounds (lines to post on the PR)

- Round 1 (fresh reviewer, whole change b77a6cd7657b8ee74148c3b1c624f11d4309bb0d): Approve, 0 Important, 2 Nit, 1 Pre-existing (product/screens/PF-4bp/review-stg2.md). Nit 1 fixed in 3533fc9a; Nit 2 answered (same oddShape helper; its own checks go to the fix row); the pre-existing door side channel (passkey-door.ts:158, the too-long 502 answers before settle() and only for a real staff member) is a question for the tech lead.
- Round 2 (diff only, b77a6cd765..3533fc9a): Approve, 0 Important, 0 Nit, 0 Pre-existing. The round-2 text, word for word as the reviewer wrote it (kept here so the commit staging this file is staging-only):

  > 
  > ## Round 2 (diff only: `git diff b77a6cd765..3533fc9ab874d9cc8a55ee1ba27d40f4ddab728d`)
  > 
  > **0 Important, 0 Nit, 0 Pre-existing (new)**
  > 
  > The diff has two parts. It commits this review file, unchanged from round 1 (checked line by line). It also adds 2 lines to `tests/check_pf4bp_passkey_port.ts`. Nothing outside this diff is raised.
  > 
  > * **Nit 1: fixed** (`tests/check_pf4bp_passkey_port.ts:116-118`). The shape-log check now also requires `!/[A-Za-z0-9_-]{40,}/.test(said)`. This check runs inside a loop, so it covers both cases: USERNAME dropped and CREDENTIAL_REQUEST_OPTIONS dropped.
  >   * The new check would catch a leak. The fake's Session is `randomBytes(256)` as base64url (342 characters) and its challenge is 32 bytes (43 characters). Either one in the log matches the pattern.
  >   * The names that are logged on purpose are all shorter than 40 characters. The longest is `CREDENTIAL_REQUEST_OPTIONS` at 26, so the check cannot fail on them.
  >   * The end-of-file title at `:186` still says "a session" without checking for one. I accept that: the stg2 checks above now cover session values in the new log lines.
  > * **Nit 2: answered, not fixed.** The answer is accepted: the four paths share the `oddShape` helper that the `start()` checks exercise. Their own checks are left for the fix row.
  > * **Pre-existing 3:** goes to the Lead as a question, as round 1 asked.
  > 
  > **Run on the head** (`3533fc9ab8`): `npx tsx tests/check_pf4bp_passkey_port.ts` gave **54 passed, 0 failed**. All three PF-4bp-stg2 checks pass.
  > 
  > Reviewer: Approve 3533fc9ab874d9cc8a55ee1ba27d40f4ddab728d

- Passkey suites on b77a6cd765: run-suites.sh --only (6 suites) exit 0; check_pf4bp_passkey_port.ts 54/0 on 3533fc9a.
- The commit adding this file and claude-focused-pasteur-k4wh9p.approve is staging-only (P-964).

(round 2 line, superseded by round 3 below) Reviewer: Approve 3533fc9ab874d9cc8a55ee1ba27d40f4ddab728d

- CodeQL on b77a6cd765 reported 3 new high alerts (2 "insufficient password hash" via the never-typed oddShape, 1 URL-substring in a test); all false positives, removed in 6e3ac5ffeb05767fbbd0ce221ca14fa4930b7758 (logShape returns void; each 502 path returns odd() as on main; the test compares no hostname). CodeQL on 6e3ac5ffeb05767fbbd0ce221ca14fa4930b7758: "No new alerts in code changed by this pull request".
- Round 3: fresh reviewer, whole head (REVIEW.md §6), git diff 4ab32055b...6e3ac5ffeb05767fbbd0ce221ca14fa4930b7758: Approve, 0 Important, 1 Nit (four log paths have no check of their own: the fix row), 1 Pre-existing (passkey-door.ts:158, the door side channel; Lead 98: a row at the fix step). The review, word for word:

  > # Fresh review: PF-4bp-stg2, step 0 (R1.5 staff passkeys, runtime lane): logging for staging's passkey 502
  > 
  > Reviewed: the whole change `git diff 4ab32055b...6e3ac5ffeb`, with head `6e3ac5ffeb05767fbbd0ce221ca14fa4930b7758` on `claude/focused-pasteur-k4wh9p` and `origin/main` at `4ab32055b0a929d66a549ca77cc36915e20f097f`. There are 4 commits and 8 files, +145 / -12. I am a fresh reviewer under root `REVIEW.md` §6, after the round limit, with no earlier round on this PR. The PR touches sign-in, so it is risky (§5).
  > 
  > **0 Important, 1 Nit, 1 Pre-existing**
  > 
  > * This change only adds diagnostics. It neither fixes staging's 502 nor claims to: it gathers evidence before any fix, which follows rule 92 (no hit-and-trial, evidence first).
  > * Every file in the diff belongs to the row (rule 12).
  > * The last commit replaces the `never`-returning `oddShape` with `logShape`, which returns nothing, followed by `return odd()`. I checked that commit as part of the whole change. CodeQL is reported clean on this head; I did not re-run CodeQL.
  > 
  > ## What was checked, with evidence (paths under `prototype/studio/api/src/platform/identity/session/`)
  > 
  > 1. **No value can reach a log line.** I read every interpolation in the new lines.
  >    * `op` and `why` are fixed text at every call site: `cognito-passkey.ts:149, 168, 170-172, 193, 203, 206, 239`. On the refresh path, `why` is a choice between two fixed strings.
  >    * `namesOf` (`:83`) prints only `Object.keys` (at most 12 keys, each passed through `nameOf`), or `typeof` for anything that is not a plain object. `nameOf` (`:82`) keeps only `[A-Za-z0-9_]`, at most 60 characters, so it also blocks log injection (no newlines or control characters).
  >    * `ChallengeName` is a Cognito enum and is also passed through `nameOf`.
  >    * `Session` is printed only as `yes (N chars)` or `no`.
  >    * The options print only their key names and `typeof challenge`.
  >    * `AuthenticationResult` prints only its key names, never a token.
  >    * The list path logs the key names of a credential object `c` (`:206`), never its id or name.
  >    * The raw error name is printed only for `OtherError`, after `nameOf`, and the error message is never printed (`:135`). Unknown names were already logged as `OtherError` on main, for staff and non-staff emails alike, so no new line tells the two apart.
  >    * In `start()`, a non-staff email returns `{ok:false}` (`:166`) before any `logShape`, so a decoy start never writes a shape line.
  >    * The door (`passkey-door.ts:158`) prints only numbers (attempt length, `ATTEMPT_MAX`, session and username lengths) and the words real or decoy.
  > 2. **Behaviour is unchanged against main, on every 502, `{ok:false}`, 401 and 503 path.**
  >    * Each former `return odd()` is now `logShape(...); return odd();`. `odd()` is untouched (`:80`).
  >    * `start()`'s combined condition is split into three `if`s (`:170-172`), and their OR is identical to main's. The registration-start ternary becomes an `if`/`return` with the same condition. The finish, list and refresh conditions are untouched.
  >    * `logShape` cannot throw, so no path can turn into a 500 instead of a 502:
  >      * `objectOf` catches `JSON.parse` failures (`:96-99`).
  >      * `Object.keys` is only called on objects.
  >      * `ChallengeName` is a string from the SDK.
  >      * On the list path, a `null` credential already throws at `c.CreatedAt` before `logShape` is reached, exactly as on main.
  >    * `Said` → `{ok:false}`, `tokenRefused` (401), `notOn` (503), `mapProviderError` and the `{ok:false}` for another challenge are not in the diff. The door's 502 keeps its status, words and code.
  >    * Proof: on main's api files all four new checks still get `st: 502`, and only the log line is missing (point 3).
  > 3. **The new checks fail on main and pass on the head.**
  >    * On the head:
  >      * `npx tsx tests/check_pf4bp_passkey_port.ts`: **54 passed, 0 failed**.
  >      * `npx tsx --tsconfig api/tsconfig.json tests/check_qa1060_passkey_decoy_shape.ts`: **12 passed, 0 failed**.
  >    * Main's api files: I made a scratch `git worktree` at `4ab32055b`, with the head's two tests and the fake fixture copied in, and ran both checks.
  >      * Port check: **51 passed, 3 failed**, and exactly the three PF-4bp-stg2 checks failed. Two gave `{"st":502,"said":""}`. The third gave `"…refused (OtherError 400)"` with no `raw` part.
  >      * Decoy check: **11 passed, 1 failed**, the stg2 check (`{"st":502,"said":""}`).
  >    * The worktree was removed and the branch was not modified (`git status` is clean apart from this file).
  >    * The tests are strong enough to catch a leak. `!/[A-Za-z0-9_-]{40,}/` would catch the fake's 342-character session or its 43-character challenge. The longest name logged on purpose is `CREDENTIAL_REQUEST_OPTIONS`, at 26 characters. The `"expatready"` checks (`check_pf4bp_passkey_port.ts:116, 188`) match a substring of the relying party `staging.lab.expatready.com`, so any options value that leaked would be caught.
  > 4. **Typecheck.** `tsc --noEmit` with a temporary config that extends `api/tsconfig.check.json` (deleted afterwards) reported **no errors**:
  >    * for `cognito-passkey.ts` and `passkey-door.ts` with their imports (`--listFiles` confirms both files were checked);
  >    * separately, for the three changed test and fixture files.
  > 
  > ## Findings
  > 
  > 1. **Nit (untested log path):** four of the new log calls are never run by a check: `cognito-passkey.ts:149` (registration start), `:193` (finish), `:203/:206` (list) and `:239` (refresh). Only `start()` and the door have checks. They hold no value by construction (the same `logShape`, see point 1), and their 502 is unchanged. Fix: add one check per op to the fix row, in the style of `check_pf4bp_passkey_port.ts:109-118`.
  > 2. **Pre-existing (timing and enumeration side channel):** `passkey-door.ts:158` returns the 502 before `await settle(since)` (`:159`), and it can only fire on the real path, because a decoy attempt carries no Session. Whenever it fires, the timing and the status tell a staff email from an unknown one (BR-5, the decoy rule). This diff only adds a log line and did not cause it. Fix in a later row: settle before the 502, and give the decoy the same failure if staging's 502 turns out to be this path.
  > 
  > Root cause or symptom: neither. This change only adds diagnostics, and the root cause is still to be found from the next staging log line.
  > 
  > ## Questions (work left out, P-582)
  > * Staging's cause is still unproven. Next step: a staging passkey start with this build, then read the `passkeys:` warn line. The fix belongs to the next stg2 step, which should stay an open row.
  > * Pre-existing 2 needs a row if the Lead accepts it.
  > * `product/qa/reviews/claude-focused-pasteur-k4wh9p.approve` still says `Reviewer: Approve 3533fc9a…`. That SHA is not this head, so it does not approve this head. If this verdict is staged, the builder replaces it with this head's SHA.
  > 
  > ## Journey test
  > Not scored. Nothing changes on screen, and the API's answers are identical to main's (point 2). A real passkey start also needs a Cognito pool, which does not exist locally. The behaviour evidence is the run in point 3: the checks fail on main and pass on the head.
  > 
  > Fresh reviewer: Approve 6e3ac5ffeb05767fbbd0ce221ca14fa4930b7758

- The commit adding this round is staging-only (P-964); the earlier staged line (3533fc9a) is replaced.

Reviewer: Approve 6e3ac5ffeb05767fbbd0ce221ca14fa4930b7758
