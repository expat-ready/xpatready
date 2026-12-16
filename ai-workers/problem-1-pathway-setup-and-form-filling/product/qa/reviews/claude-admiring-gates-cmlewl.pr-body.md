Title: runtime: PF-8cs (R1.1) — the deploy smoke test signs in on staging and signs out

No migration. No changed shared contract. Touches `deploy/cdk/**` (the staging deploy role's grants); no `.github/workflows/**` change.

## Explainer
What changed: after each staging deploy, the smoke test now signs in as a test staff member through our own sign-in page (password, then the 6-digit authenticator code), checks that Home's read answers, and signs out. The test user's details live in one AWS secret that only the staging deploy role may read.
Why: R1.1 (b), BACKLOG PF-8cs. Until now the smoke test only showed that the cloud address answers. It never showed that a real person can sign in there.
What could break: (1) Until the founder makes the secret `xr/staging/SMOKE_STAFF_TOTP` and redeploys `xr-deploy-access`, the step is a SKIP that names why, so a deploy never fails because the secret is missing. (2) Once the secret exists, a wrong password, a wrong key or a user who has not finished set-up fails the smoke test, and staging rolls back to the earlier image (on purpose). (3) Cognito takes each code once, so a second run within the same 30 seconds is refused.

## What and why
PF-8cs, built as its BACKLOG row describes. `tools/deploy-smoke.sh` gains **check 6, signed-in** (staging only):
* It reads `xr/staging/SMOKE_STAFF_TOTP` (ca-central-1) with the caller's AWS credentials. In the deploy those are the staging role's, which already sit in the job's environment, so deploy.yml does not change. The secret is a JSON object `{"email", "password", "totpKey"}`.
* Door 1: `POST /api/platform/session/sign-in` with the body read from a file (so the password never appears on a command line). The answer must be step `code`; step `set-up` FAILS ("has not finished setting up the authenticator app").
* Door 2: `POST /api/platform/session/sign-in/code` with a code the script makes itself (RFC 6238: SHA-1, 6 digits, 30 s; HMAC built over `openssl dgst -sha1 -binary` on stdin, so the key never appears on a command line or in a file). If fewer than 3 seconds are left in the step, it waits for the next one.
* `GET /api/platform/me` must answer 200 (Home's read). Then `POST /api/platform/session/sign-out` must answer 200, and the same token must then answer 401.
* SKIP with a named reason: the secret does not exist; these credentials may not read it (absent, or `SmokeStaffRead` not deployed yet); no AWS credentials; expired credentials; no `aws` command; production (no smoke staff user there). Every other aws error, a malformed secret or a bad key FAILS with a plain reason. The script prints no value of the secret, the code or the token.
* `deploy/cdk/lib/deploy-access.ts`: staging's role gains one statement, `SmokeStaffRead`: `secretsmanager:GetSecretValue` on the one secret `xr/staging/SMOKE_STAFF_TOTP` only (its ARN with the six characters Secrets Manager appends, `-??????`). Production's role does not get it. `test/deploy-access.test.ts`: the exact Sid list, plus three planted-wider cases (every staging secret, an extra action, production holding it).
* `deploy/RUNBOOK-deploy.md` §2: what the step checks, and how the founder makes the secret once. `deploy/cdk/README.md`: the grant.

## Plan
1. Grant and its CDK tests (done). 2. Check 6 in the script (done). 3. `tests/check_pf8cs_smoke_signin.ts`: a fake of our two doors (the real `SIGN_IN_WORDS` and `totp()` imported from `sign-in.ts`) plus a fake `aws`; both sides twice (done, 26/26). 4. Runbook and README (done). 5. Opus reviewer on the exact head, then push.

## Done when; stop after 3 tries on any step
The script's test passes both sides twice: right code PASS, wrong code FAIL with our words, no secret SKIP named. `deploy-synth` is green (synth plus `npm test`). The gate line is staged. The branch is pushed. The row's last line, "the deploy run's smoke shows the signed-in step PASS against https://app.staging.lab.expatready.com", needs the founder's two AWS steps (Questions) and then one deploy run. It cannot be proven from a lane.
* `tests/check_pf8cs_smoke_signin.ts` (usage: `tsx studio/tests/check_pf8cs_smoke_signin.ts`, no server):
  * right key, rounds 1 and 2: two PASS lines (signed in plus Home 200; signed out plus token 401). The door gets exactly `{email, password}` (a quote and a backslash in the password survive). One code try. Nothing printed holds the password, the key, a code or the token.
  * wrong key, rounds 1 and 2: one FAIL line quoting "That code didn't work. Check the code in your authenticator app and try again." (`SIGN_IN_WORDS.code`), and the run exits 1.
  * no secret, rounds 1 and 2: one SKIP naming `xr/staging/SMOKE_STAFF_TOTP` and "does not exist". The doors are not asked.
  * SKIP named: not readable, no credentials, expired credentials, no aws command, production.
  * Any other aws error FAILS: a throttle (naming ThrottlingException), and an answer with no error code (an unreachable endpoint).
  * FAIL: a wrong password (the door's own refused words); set-up not finished; a malformed secret three ways (not JSON, no totpKey, a bad key).
  * The script's code equals the door's `totp()` (RFC 6238 vectors and a random base32 key). The script's secret name equals `SMOKE_STAFF_SECRET_ID` in deploy-access.ts.

Mutation: deploy-smoke.sh "secret does not exist" turned into a PASS -> "no secret SKIP (round 1)" and "(round 2)" fail, 21/23 (exit 1)
Mutation: deploy-smoke.sh dynamic truncation without the 31-bit mask -> "the script's RFC 6238 code is the door's own totp()" fails, 22/23 (exit 1)
Mutation: deploy-smoke.sh the catch-all aws error a SKIP, and expired credentials a PASS (the reviewer's round-1 mutation) -> "expired credentials (review f1)", "other aws error FAIL (throttled)" and "(nocode)" fail, 23/26 (exit 1)
(Each run on this copy, then reverted.)

## Checks
* `tests/check_pf8cs_smoke_signin.ts`: 26/26, exit 0, twice after the rename (and twice at b8f2b10519; 23/23 at cec14bec96), about 3 s. `deploy/cdk` again after the rename: synth 0, synth:access 0, `npm test` 236/236.
* `run-suites.sh --changed` (at 4be39cb40c, before the rename): every chosen suite passed but two, neither from this change: `check_launch_options` (S4 names `tests/qa/qa_r118_part2_walk.ts`, a file on main) and `check_pf4_identity` (a psql path that exists only on the Mac, `/opt/homebrew/opt/postgresql@18/bin/psql`); `check_screen01_api` quarantined.
* `deploy/cdk`: `npm ci`, `npm run synth` exit 0, `npm run synth:access` exit 0, `npm test` 236/236 pass, exit 0 (the deploy-synth workflow's steps).
* `bash -n tools/deploy-smoke.sh` OK. eslint on the new test: clean.

Note on commit ids: cec14bec96 (round 1 reviewed), b8f2b10519 (its fixes) and ce83415308 (round 2 approved) were local commits, never pushed; they are folded into this PR's first commit (Lead 33's rename, above). The round-3 review reads the diff ce83415308..<this head>.

## Round 1 findings, each answered once (Opus reviewer Changes cec14bec96: 1 Important, 2 Nits)
* **Important f1 (the catch-all FAIL and the expired SKIP were never exercised; the reviewer's mutation survived 23/23): fixed in b8f2b10519.** Three fake-aws answers added (ThrottlingException → FAIL naming it; no error code → FAIL "(no error code in the aws answer)"; ExpiredTokenException → SKIP naming it); the same mutation now fails 3 checks.
* **Nit f2 (a missing jq FAILED before an absent secret's SKIP): fixed in b8f2b10519.** jq is checked after the secret is read.
* **Nit f3 (with SMOKE_INSECURE=1 the password and code go over curl -k): fixed in b8f2b10519.** Said in the script header and RUNBOOK §2 (the smoke user is a Sample staging user with no other access).
* Reviewer's question, passed on: once the grant is deployed, an AccessDenied means the grant broke, yet stays a SKIP. Recommendation: a later row that makes it a FAIL after the grant is live, or has deploy.yml surface every SKIP as a warning (a workflow change: the founder's merge).

## Questions
* Waits-on cleared: PF-4bs part 4 and PF-4br are on main; PF-4bv is done (Lead 35 via the desk, 6 Dec: the staging sender verified in SES ca-central-1, VerificationStatus Success). Nothing in this PR depended on PF-4bv's code.
* Resolved (Lead 33, 6 Dec): the push guard refused `SMOKE_SECRET="xr/staging/…"` (the secret's name read as an assignment). Not widened: the variable is renamed `SMOKE_TOTP_SECRET_ID` (the CDK constant `SMOKE_STAFF_SECRET_ID`); the never-pushed local commits were folded into one so the old line is in no pushed commit. Diff-only re-review on the new head.
* Question for the tech lead: the secret holds the password as well as the authenticator key (`{"email", "password", "totpKey"}`). The row names only the TOTP secret, and a password must come from somewhere. My recommendation: one secret, as built (one grant, one place to rotate).
* Question for the tech lead: the secrets live check's rule S8 (`secrets-proof.ts`) reports any `xr/staging/*` secret that is not one of the stack's own, so this hand-made secret will show up there. My recommendation: record an S8 exception for `xr/staging/SMOKE_STAFF_TOTP` rather than have the stack make it.
* For the founder (after merge): redeploy `xr-deploy-access` (RUNBOOK-deploy.md §1) and create the secret (§2). Then one deploy run proves the row's last line.

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, qa/BUGS.md, open PRs ("PF-8cs"), main's code ("SMOKE_STAFF_TOTP"); none
Docs read: none (no new library API; RFC 6238 and RFC 2104 for the code, AWS CLI's existing `secretsmanager get-secret-value` as the CDK's secrets checks already use it)
Card unchanged: no api-platform entry point, table or invariant changes (deploy tooling only)
On the demo: nothing changes at :4400 (deploy tooling only).
Cost: US$0 (no model call; the fake aws and fake doors in CI).
Context share: about 35%.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSNSRNFaCwffE98nTp
