# Fresh review: PR #6448, R1.5-PROOF (passkey and case-page proofs on staging) browser half (staging-walk.yml + check_r15_staging_walk.ts)

Head reviewed: `3b3dd8f65744b2a2f47e80d9f3a2e13ab3a4e9b3` (branch claude/r15-walk-1796972493). Fresh reviewer, round 1 of a
fresh count (REVIEW.md §6). Risky PR (CI workflow, cloud permissions, sign-in; REVIEW.md §5).

**2 Important, 3 Nit, 0 Pre-existing**

## What I checked and ran
* Read the diff (3 files), the PR body, `.github/workflows/deploy.yml` (gate, OIDC step, staging smoke and rollback),
  `deploy/cdk/lib/deploy-access.ts` (staging trust `DEPLOY_SUBJECTS.staging` = `…:ref:refs/heads/main` only; `SmokeStaffRead`),
  `tools/deploy-smoke.sh` check 6, `web/src/modules/platform/password-sign-in.tsx`, `account-page.tsx`, `frame.tsx`,
  `web/src/App.tsx` routes, `api/src/platform/identity/service.ts` (one session at a time; revocation compare),
  `session/service.ts` (sign-out revocation), `session/passkey-door.ts` and `cognito-passkey.ts` (list order: oldest first,
  so "last item = newest" holds), `acceptance/lib/launch-options.cjs`, `run-suites.sh` SKIP, `write-token.py` rules.
* Ran: `check-workflow-security.sh` 24 passed / 0 failed; `ci-and-lists.mjs` clean (28 files); `check-deploy-trigger.sh`
  39/0; `check-write-token.sh` 44/0. No staging, AWS or GitHub contact; no local dry run (the builder's is in the PR body).
* Held: workflow-level `permissions: {}`; the walk job only `contents: read, id-token: write`; actions SHA-pinned;
  `persist-credentials: false`; `npm ci --ignore-scripts`; no `${{ }}` of PR-written text in a `run:`; workflow_dispatch
  from a branch runs the branch's copy but its token's subject is `ref:refs/heads/<branch>`, which the staging role refuses
  (AWS is the boundary, as for deploy.yml); a fork cannot start either trigger with this repository as `head_repository`.
  OIDC: for `workflow_run` GitHub sets the ref to the default branch, so the subject is `…:ref:refs/heads/main`, the one the
  staging role trusts. Masking: email, password and key are `::add-mask::`ed before the walk runs; the walk prints none of
  them, no code and no token; Playwright error first lines name locators, not filled values. Screenshots mask every input
  (so the code field), `[data-staff-name]`, and any element whose text holds the email (the code step's "For <email>" and
  Profile's Email row). Report-only: `WALK_GATE="warn"` exits 0 on every WARN path, the step stays green.
* Same-second sign-out/sign-in rule (`identity/service.ts:157`: refused when `auth_time*1000 <= revokedAt`): respected
  within the walk. Step 4 waits 2.2 s after Sign out (`check_r15_staging_walk.ts:159`); every finally re-sign-in after a
  sign-out comes either after that wait or after the 30 s heading timeout (`:152`); the end sign-outs (`:210`, `:212`)
  are followed by no sign-in in this run. Step-up (5 minutes): Add follows the password sign-in by seconds; Remove follows
  the passkey sign-in by at most about 2 to 5 minutes (three case visits, each up to ~95 s in the worst case); if it runs
  out, "Confirm it's you" opens, the walk WARNs and the finally signs in afresh and removes it, so clean-up still holds.
* Selectors: every one the walk uses exists in the web source (`data-step`, `data-code-field`, `data-sign-in-error`,
  `data-passkeys`/`-item`/`-none`/`-said`/`-result`, "Sign in to your firm", "Sign in with a passkey", "Add a passkey",
  dialog "Remove this passkey?", "Remove passkey", `data-staff-name`). "Case pages need a signed-in staff member" is in no
  source file (harmless extra test). No personal names in the diff.

## Findings

### 1. Important: a tag named `main` runs unmerged code with the staging role and the smoke secret (bug class: untrusted checkout in a privileged workflow_run)
`.github/workflows/staging-walk.yml:25`, `:57-60`, `:81`, `:111`. The filter `branches: [main]` and the gate's
`RUN_BRANCH = main` read `workflow_run.head_branch`. For a run started by a tag push, GitHub puts the **tag name** in
`head_branch`. The repository has no tag ruleset (`deploy/RUNBOOK-deploy.md:22`: "a tag can point at an unmerged commit
whose own copy of the workflow would run"; a ruleset is a later row). So anyone who can push a branch can push a tag
`refs/tags/main` on an unmerged commit whose own workflow file is `name: deploy` with `on: push: tags: [main]` and succeeds
trivially. That run has `head_branch = main`, `head_repository = expat-ready/xpatready` and `conclusion = success`, so every
gate line passes. Then main's copy of this workflow checks out that unmerged `head_sha` (`:81`), assumes the staging role
(the token's subject is `ref:refs/heads/main`, because a workflow_run runs as the default branch), writes the keys to
`GITHUB_ENV` (`:99`), and runs the commit's own `tests/check_r15_staging_walk.ts` and `node_modules` with them and with the
smoke secret on stdin (`:111`). The staging role can update the staging stack through CDK's administrator execution role
(`deploy-access.ts:18-20`). Today that role is reachable only by reviewed main code. This PR turns "can push a tag" into
"runs code as the staging role". The header line `:9` ("never a branch's copy") is true of the workflow file, not of the
code it runs. `write-token.py` T1 would refuse `ref: workflow_run.head_sha`, but only sees it here through the gate output.
**Fix:** in the gate, accept a `workflow_run` only when the deployed commit is on main: check out with
`fetch-depth: 0` (or `git fetch origin main`) and require `git merge-base --is-ancestor "$RUN_SHA" origin/main`. Better
still, check out `github.sha` (main's tip, always reviewed) for the walk's code and keep `RUN_SHA` only as the label. Also
require `workflow_run.path == '.github/workflows/deploy.yml'` and `workflow_run.event` ∈ {push, workflow_dispatch} as a
second line of defence. Read the secret in the same step that assumes the role, and do not export the keys to
`GITHUB_ENV`: the walk itself never needs AWS.

### 2. Important: the walk can make a later deploy's signed-in smoke check fail, and that rolls back staging, so "it never touches the deploy" is false (bug class: shared test account race)
`.github/workflows/staging-walk.yml:16-17`, `check_r15_staging_walk.ts:62-68`, `:93-106`, `:151`, `:207-212`, against
`deploy.yml:237-241` and `tools/deploy-smoke.sh` check 6. Check 6 is on main now and is a FAIL, not a WARN: a failed smoke
test puts the earlier digest back. The walk and check 6 use the same smoke staff user. Three ways the walk breaks a
concurrent check 6:
- (a) Cognito takes each TOTP code once, and the walk spends the current 30-second step's code. Check 6 takes the current
  step's code with no memory (`deploy-smoke.sh` "door 2"), so the code is refused.
- (b) One session at a time: a new sign-in by the walk ends check 6's session (`identity/service.ts:150-157`), and its
  `GET /me` answers 401.
- (c) The walk's Sign out writes a revocation at "now" (`session/service.ts:82`), which ends check 6's session.

When this happens:
- Deploy N finishing starts walk N, which takes about 2 minutes of set-up and then 2 to 5 minutes of walking.
- Merges here are automatic and frequent. Deploy N+1's build runs in its own group in parallel. Its staging job starts
  as soon as N's ends, and its smoke test runs a few minutes later.
- So walk N and deploy N+1's check 6 can overlap. That rolls a good staging deploy back, caused by a report-only proof.
- The PR body's Question 1 treats this as "a rare WARN". On deploy N+1's side it is a FAIL and a rollback.
- Check 8 (#6442) adds a fourth way: two passkeys on the account at once.

**Fix (before merge, since staging rollbacks are at stake):** the walk must not sign in while a deploy's staging job can
reach its smoke test. Give the gate `actions: read` and skip with a named SKIP (not WARN) when any `deploy` run on main is
queued or in progress, and check again just before each sign-in. Or have deploy.yml's staging job and the walk share a
lock that does not replace a waiting deploy: for example, the walk waits for the deploy-staging group to be idle and then
re-checks. Or change the header and the PR's "cannot change a deploy's outcome" and accept the risk by the founder's
decision. One of these is needed.

### 3. Nit: the step 4 PASS line says Home, but the walk proves Profile (bug class: proof wording)
`check_r15_staging_walk.ts:90`, `:162-165`. `signedIn` waits for `[data-account]`, Profile's `<dl>`
(`account-page.tsx:130`), because Sign out leaves the walk on `/account`. The PASS line says "Home shows", and the row
says "Home". **Fix:** after the passkey sign-in, go to `/` and wait for Home's own marker, or say "Profile".

### 4. Nit: the screenshot mask leaves Profile's Name row (bug class: claim wider than the code)
`check_r15_staging_walk.ts:20`, `:78-82`. "The signed-in name" is masked only in the header. Profile's Name row
(`account-page.tsx:131`, `displayName`) is shown in the `signed-in-profile`, `passkey-added`, `passkey-signed-in` and
`removed` shots. It is the Sample smoke user, so this is not a secret. **Fix:** mask
`p.getByText(<displayName>)`, or narrow the header comment's claim.

### 5. Nit: self-signed staging gives a WARN where it should say why (bug class: missing precondition)
`staging-walk.yml:76`, `check_r15_staging_walk.ts:75`. With `STAGING_SELF_SIGNED=1`, browsers refuse WebAuthn behind
certificate errors (`screens/PF-4b-qa643/review.md:35`). Add a passkey would then WARN with a misleading reason.
Staging has its domain today, so this is latent. **Fix:** when `SMOKE_INSECURE=1`, print one SKIP line naming the reason
and exit 0.

## Questions (left-out work, P-582)
* Picking its own passkey as "the newest when exactly one is new" (`:111-115`) is right in the normal case. In a rare
  overlap with check 8 it can go wrong: the walk's add fails, but `va.count()>0` still sets `added`, while check 8's
  passkey is present. In that case the walk would remove check 8's passkey. Matching by the virtual authenticator's
  credential (`WebAuthn.getCredentials`) against the list's "Added …" time would close it. Recorded for the tech lead;
  not a finding.

## Journey score
Not scored (N/A). The PR changes no screen and no app code. Its only journey is the staging walk itself, which runs on
main against staging only. This review may not contact staging, and the builder's local dry run is the evidence for its
steps. No /10 score is given, rather than inventing one.

Changes requested
Verdict: Changes requested

---

# Round 2 (diff only, REVIEW.md §6)

Head reviewed: `2237364c406933406653d17c32e482d0f03bc997`. I read only `git diff 3b3dd8f65744..2237364c40`: `staging-walk.yml`,
`check_r15_staging_walk.ts`, and this file.

**0 Important, 1 Nit, 0 Pre-existing**

**Ran on this head:**

| Check | Result |
|---|---|
| `check-workflow-security.sh` | 24 passed / 0 failed |
| `ci-and-lists.mjs` | clean (28 files) |
| `check-deploy-trigger.sh` | 39/0 |
| `check-write-token.sh` | 44/0 |
| `write-token.py` | 0 findings |

No staging, AWS or GitHub contact.

## Round 1 findings
* **Finding 1 (a tag named `main` runs unmerged code with the staging role): fixed, root cause.**
  * The walk's code is now always main's. For `workflow_run`, GitHub sets `GITHUB_SHA` to the last commit on the default
    branch and `GITHUB_REF` to the default branch, so `echo "sha=$SHA"` gives main's tip. The deploy run's commit is no
    longer checked out.
  * The other gate lines are defence in depth:
    * `workflow_run.path` must be `.github/workflows/deploy.yml`.
    * The run's event must be `push` or `workflow_dispatch`.
    * Compare direction: `compare/$RUN_SHA...main` is base...head. `ahead` means main (the head) is ahead of the deployed
      commit, and `identical` means they are equal. Both mean main holds the commit. `behind` and `diverged` are refused,
      which is right.
    * A commit the API cannot find answers 404. `gh api` then fails, and `set -e` stops the gate red.
  * The keys stay in one step's shell and are used only for the secret read. They are blanked after it, never written to
    `GITHUB_ENV`, and the session is 900 s.
* **Finding 2 (the walk could fail a deploy's check 6 and roll staging back): fixed, as far as a report-only walk needs.**
  * The open-run check runs after `npm ci` and the Chromium install, just before any AWS call or sign-in. A deploy that
    starts during set-up is caught by it.
  * Every sign-in, code and sign-out is gated by `inBudget()`, including the second code attempt, the clean-up re-sign-in
    and both final sign-outs. The budget is 240 s from the script's start, a few seconds after the check.
  * A deploy that starts after the check reaches its smoke test only after these steps:
    * Its build: always a fresh `docker buildx build --pull` (`deploy.yml:118-130`), about 2 min.
    * The migration task: about 80 s.
    * The service rollout: about 215 s on run 48735643375.
  * The shortest case is a re-run of the staging job alone, which skips the build. It still has the migration and, unless
    staging already runs that digest (`rollback.sh:56`: "nothing to do"), the rollout. That is still more than about
    4.2 min.
  * The residual overlap needs a deploy whose image staging already runs, re-run without a build, starting in the few
    seconds after the check. I accept that for a report-only walk.
  * The header now states the risk truthfully (`staging-walk.yml` header, the walk's header).
* **Nits 3, 4 and 5: fixed.** The step 4 line now says "My account shows the account". `[data-account] dd` first masks
  Profile's Name row. `SMOKE_INSECURE=1` gives one SKIP line and exit 0, before stdin is read.

## Your question: could a passkey left behind change check 6's sign-in?
From the identity code: **no, with one AWS point Unconfirmed.**
* The password door uses `AdminInitiateAuth` `ADMIN_USER_PASSWORD_AUTH`. It accepts only `SOFTWARE_TOKEN_MFA` or
  `MFA_SETUP` (`api/src/platform/identity/session/cognito-sign-in.ts:119-128`).
* The pool's MFA second factor is the authenticator app only (`deploy/cdk/lib/service.ts:243-244`, as read in
  `screens/PF-4bp/break-stg2.md:51`), so a `SELECT_MFA_TYPE` challenge cannot come up.
* `settle`'s `mfa(on)` turns on TOTP, which is already on, and `WebAuthnMfaSettings` (`cognito-passkey.ts:255-262`).
  AWS describes the latter as making "passkey sign-in available when MFA is required", which concerns the passkey door
  (`USER_AUTH` / `WEB_AUTHN`), not the password flow.
* Unconfirmed: I did not see AWS's answer to a password sign-in on staging with passkey MFA on.
* A leftover passkey does change check 8's count and this walk's `before`. The walk then still removes only its own
  newest passkey, and the leftover stays until a person removes it. The walk says so in its WARN.

## New finding (inside this diff)
### R2-1. Nit: past the budget, clean-up does not use the session it still holds (bug class: missed recovery path)
`check_r15_staging_walk.ts:166` throws "stop" when step 3 is past the budget, while `p` is still signed in. The `finally`
(`:223-226`) then tries only a new password sign-in, which the budget refuses, so the passkey is left on the user.

`p`'s sign-in is less than 240 s old, inside the 5-minute window that Remove's fresh sign-in check
(`session/step-up.ts:9`) accepts. Remove needs no sign-in or sign-out, so the budget does not block it.

**Fix:** in the `finally`, when `p` still shows `[data-account]`, try `removeOurs(p, before, …)` first, and fall back to
the new sign-in only when that fails. This path is rare: steps 1 and 2 would have to take over 4 minutes.

Fresh reviewer: Approve 2237364c406933406653d17c32e482d0f03bc997
Verdict: Approve
