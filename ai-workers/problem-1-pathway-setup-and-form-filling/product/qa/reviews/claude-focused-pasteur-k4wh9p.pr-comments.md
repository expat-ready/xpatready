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

Reviewer: Approve 3533fc9ab874d9cc8a55ee1ba27d40f4ddab728d
