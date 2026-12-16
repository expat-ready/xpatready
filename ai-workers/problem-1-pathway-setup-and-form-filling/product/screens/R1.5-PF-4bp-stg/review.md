# Review, round 1: R1.5 PF-4bp-stg (the staff App client allows USER_AUTH where passkeys are on)

Branch `claude/stoic-turing-7wtlhw` at 0e9e2be6751f179bc2e0e89a470024ccd74eaa2e, against origin/main 607c00380. Reviewer lane, 10 Dec.
Rules: root `REVIEW.md` (wins on severity, rounds and stopping) and `product/rules/review-judgement-rules.md`.
**Risky PR (REVIEW.md §5): sign-in.** It changes which sign-in flows Cognito accepts on the staff pools' public app client.
So every Important finding must be fixed, or resolved with a one-line reason, before Approve.

**3 Important, 1 Nit, 1 Pre-existing**

## Journey test
This change is infrastructure only: CDK synth (`deploy/cdk`) and its tests. It changes no screen, so nobody can walk a
journey through it. **No journey score is given.** The real proof is the desk's staging walk after the founder's deploy
("Add a passkey" shows the browser's passkey prompt).

## What I checked and ran
* **Tests at the head commit:** `npm test` in `deploy/cdk` gave 274 passed, 0 failed, exit 0. `node_modules` was
  already installed.
* **Mutation 1** (the body's own mutation): I took `...(passkeys(staff) ? { user: true } : {})` out of
  `lib/service.ts:262`. Result: 263 passed, 11 failed, the same count the body gives. The failures include
  `R1.5 PF-4bp-stg fail`, `PF-4bp part 2 pass`, `QA-643 pass` and `PF-4bs pass` (xr-staging and xr-production with a
  domain). The tests really do fail without the fix.
* **Mutation 2:** I turned USER_AUTH on for the staff App client in every mode, including no domain. Result: 270
  passed, 4 failed (`PF-4bp part 2 pass: with no domain…`, `PF-8b F3 no domain`, `PF-4br part 2 pass`,
  `PF-4bs pass (xr-staging, no domain)`). So the "no domain: unchanged" side is held too.
  I made both mutations in the shared checkout and undid each one with `git checkout lib/service.ts`; the tracked tree
  is clean. The breaker's report mentions a short-lived outside edit to `lib/service.ts:262`: that was mutation 2.
* **Synth diff (my own run):** I built staging's template with its deploy settings (`xr:domain=lab.expatready.com`,
  `xr:serviceTasks=1`) from a worktree of main 607c00380 and from this branch, then diffed them. Exactly 2 lines
  differ: `ALLOW_USER_AUTH` is added to `AppPoolstaffApp1A6E888E` and `AppPoolownstaffApp718240B9`. The Passkey clients
  and the clients' pool are unchanged. The body's Step 3 claim is true.
* **Check (3), the edge hash exclusion** (`test/edge.test.ts:219-223`): it is narrow enough. It removes
  `ALLOW_USER_AUTH` only from clients that have no secret and belong to a `-staff` or `-own-staff` pool. The clients'
  pool and both Passkey clients (which have a secret) still change the hash. It does also hide the no-domain case, but
  mutation 2 shows `passkeyFindings` catches that. See Nit N1.
* **Check (4), the deploy's `-c` values:** `-c xr:domain=lab.expatready.com -c xr:serviceTasks=1` matches the
  recorded live deploy (`product/qa/evidence/2026-12-05-R1.66-guardduty-live-proof.md` steps 2-3). It also matches
  P-979 (staging's domain is staging.lab.expatready.com, set with `-c xr:domain=lab.expatready.com`) and Lead 44's
  step list. The body is right to disagree with the brief's "no -c":
  * With no `-c`, staging is built for `DEFAULT_DOMAIN`, which replaces the zone, the mail identity and the relying
    party.
  * With `xr:serviceTasks` left out, staging runs the default 2 tasks instead of the founder's 1.
  * The rule "diff first, and deploy only if it shows exactly the two clients" is correct.
* **Check (1), the security reasoning:** findings I1 and I2.

## Findings

**I1 (Important). A recorded sign-in ruling is reversed without asking for a ruling, and the code now contradicts itself.**
Bug class: unrecorded security decision. If the diagnosis holds, the fix addresses the root cause.
* Two earlier rulings keep passkey sign-in off the public client:
  * PF-4bs (staff sign-in only through our own page; Lead 23, 24 Nov): "the public client id goes around nothing".
  * P-934 (Lead 39 on #5293): passkey sign-in goes on a second client, `Passkey`, which has a secret.
* `lib/service.ts:262` now turns on USER_AUTH, which includes passkey sign-in, on the public App client.
* Three lines below, `lib/service.ts:265-267` still says: "On the public App client it would let anyone sign in at
  Cognito around our door (limits, one session, audit), so it lives on a second client." With this change, the
  Passkey client's secret no longer controls who can do a passkey sign-in, because the same sign-in works without
  SECRET_HASH on the App client.
* `api/src/platform/config/settings.ts:233` now describes the App client wrongly: "the public client that takes no
  passkey flow".
* The PR body calls the diagnosis "Lead 97's reading". Its Questions ask only whether the cause is confirmed and
  never ask the Lead to accept reversing the two rulings.
* The change also reaches production. `passkeys(staff)` is true on every stack with a domain, and the
  `PF-4bs pass (xr-production, with a domain)` test fails under mutation 1. So the next production `cdk deploy` carries
  this change too, but the body's deploy section names only xr-staging.

Fix:
* Add a "Question for the tech lead" that names PF-4bs (Lead 23) and P-934 (Lead 39) as reversed, states the trade-off
  (I2), and offers the choice between (a) and (b). Get the Lead's written acceptance on the PR, or a DECISIONS row.
* Update the comments at `lib/service.ts:253` and `:264-267`, `lib/service-checks.ts:326`, and the `expects` text at
  `settings.ts:233`.
* Say in the body that the next production deploy carries the same change.

**I2 (Important). The body's security argument claims things that are false in effect and leaves out some of what is lost.**
Bug class: security claim not true.
* Body line 28 counts "no SRP, no plain password, no custom auth (caught by `passkeyFindings`)" among what "still
  holds". That is true only of the separate flow names (`ALLOW_USER_SRP_AUTH`, `ALLOW_USER_PASSWORD_AUTH`).
  * The staff pool's first factors are `["PASSWORD","WEB_AUTHN"]` (my synth). With those, USER_AUTH itself offers a
    plain password step and an SRP step (PASSWORD and PASSWORD_SRP) on the public client id. This is Cognito's
    choice-based sign-in. AWS's pages were not reachable from this lane either (proxy 403 on docs.aws.amazon.com), so
    this is Unconfirmed from AWS's pages.
  * The comments at `service.ts:253` and `service-checks.ts:326` ("SRP stays off") have the same problem.
  * The new test `PF-4bp part 2 fail: SRP, a plain password flow or custom auth …` (`test/passkey-client.test.ts`)
    pins only the flow names.
* Body line 29 says the only loss is "our sign-in door's own attempt limits". Three more losses are not named:
  * Refused tries made directly at Cognito leave no refusal line in our audit. Our door writes one
    (`session/sign-in.ts` header, lines 19-25).
  * Our door gives the same answer, in the same time, to a wrong password and an unknown person. Cognito answers a
    right password with the authenticator-app challenge and a wrong one with NotAuthorized. So the public client id
    now tells a guesser whether a password is right, limited only by Cognito's own lockout.
  * A passkey sign-in no longer needs our server's secret (I1).
* These claims are true:
  * The API accepts App-client tokens (`cognito.ts:23`).
  * Two steps are still needed. My synth shows MfaConfiguration ON, the authenticator app only, and
    MULTI_FACTOR_WITH_USER_VERIFICATION with `required`.
  * The one-session rule and the sign-in audit line still run on the token's first call
    (`identity/service.ts:151-155`).

Fix: rewrite lines 28-29 of the body (and the comments above) so they state these losses. Keep "Unconfirmed: no
counsel". The Lead's ruling in I1 then covers the full trade-off.

**I3 (Important). The cause is not confirmed, and the brief's evidence line was dropped from the Done-when list.**
Bug class: unproven root cause (judgement rule 92: no hit-and-trial; evidence and root cause first).
* The brief's Done-when (BACKLOG row PF-4bp-stg) says: "the cause is named from the log line and the
  describe-user-pool output (quoted)". Its step 2 checks the live pool's first factors, relying party, user
  verification and tier.
* The body quotes the log line, but it has no `describe-user-pool` output. Its "although the staff pool has passkeys
  on" (line 6) comes from the template, not from the live pool.
* The body's Done-when list (lines 46-51) leaves the brief's line out without saying so. The plan is "deploy; if it
  still fails, revert and take (b)", which is trying and seeing on a sign-in path. It also widens the public client
  before the cause is known.

Fix: put the brief's line back. Add it to the founder's CloudShell steps before `cdk deploy`, with both outputs quoted
in the PR:
* `aws cognito-idp describe-user-pool --user-pool-id <staging staff pool>`, for SignInPolicy, the WebAuthn settings
  and the tier;
* `aws cognito-idp describe-user-pool-client` on the App client.

If a lane that can reach docs.aws.amazon.com (the Mac) can cite AWS's passkey or choice-based sign-in page linking
`WebAuthnNotEnabledException` to the client's `ALLOW_USER_AUTH`, add that citation too (page, quote, date). Otherwise,
the Lead waives the line in writing.

**N1 (Nit). The edge hash exclusion also covers the no-domain case** (`test/edge.test.ts:221-223`).
Bug class: broader test exclusion. Without a domain, the flow must never appear. The miss is held elsewhere
(mutation 2: 4 tests fail). For a tighter version, take the flow out only on pools that have a
`WebAuthnRelyingPartyID`.

**P1 (Pre-existing). A passkey sign-in on Cognito is probably refused at our API.**
Bug class: wrong client allow-list.
* `api/src/platform/identity/cognito.ts:23` builds the verifier with a single `clientId`, the App client.
* `session/passkey-door.ts:192` passes the Passkey client's access token (from `cognito-passkey.ts:174`) to
  `authenticate`.
* So the token would most likely be refused with "This sign-in token is for another application". The builder raised
  this as Question 2. It needs a runtime row (the verifier accepts both client ids) or a check on the same staging
  walk. It was not caused by this diff.

## Left out (for the Lead's X-row or register)
* Proof that the cause is right on the live pool (I3), and the founder's `cdk diff` / `cdk deploy` outputs. Both are
  after-merge steps and are named in the body.
* P1 above.

## Verdict
Changes: 3 open Important findings (I1-I3), each with a clear fix, on a risky sign-in PR. Under the screen skill's
two-way verdict this is **Verdict: Block** until I1-I3 are fixed or resolved. To fix: I1 (a ruling on the PR or a
DECISIONS row, stale comments updated, production named), I2 (complete and correct the security argument), I3 (the
brief's describe-user-pool evidence line back in, or a written waiver).

Reviewer: Changes 0e9e2be6751f179bc2e0e89a470024ccd74eaa2e

---

# Round 2 (diff only): 0e9e2be675..b617c44faf

Rules: REVIEW.md §6.2. I read only `git diff 0e9e2be6751f179bc2e0e89a470024ccd74eaa2e..b617c44faf78809a8652ee141707f01153f28116`
and raise nothing outside it. `npm test` in `deploy/cdk` at b617c44faf: 274 passed, 0 failed. The code change in this
round is comment and message text only (`lib/service.ts`, `lib/service-checks.ts`, `settings.ts:233`); `authFlows` and
`passkeyFindings` are as in round 1.

**0 Important, 2 Nit, 0 Pre-existing** (new in this round; round 1's I1-I3 are checked below)

## Round 1 findings
* **I1 (unrecorded reversal of a ruling): resolved.**
  * The body's "What could break" and Question 1 now name the two reversed rulings, PF-4bs (Lead 23) and P-934
    (Lead 39 on #5293), and ask the tech lead for written acceptance, with a DECISIONS row as the recommendation.
  * The stale comments are fixed: `lib/service.ts` (the PF-4bs block, the App client and the Passkey client) and
    `settings.ts:233` (the message no longer says the public client "takes no passkey flow").
  * Production is named, both under the synth diff and in Question 1.
  * Only the tech lead can give the acceptance itself. The PR records it correctly as an open item: the deploy
    section says the deploy comes "after the tech lead's acceptance, Question 1", and a change on this sign-in path
    cannot open without the Lead's `Lead read the diff` line. I accept this as resolved with that reason (REVIEW.md §5).
    See N2 for how to make it plainer.
* **I2 (security claim not true): fixed.**
  * "What (a) keeps and what it gives up" now states three things: the separate flows stay off, but USER_AUTH itself
    offers a password and SRP first factor (marked Unconfirmed).
  * It names the three losses: the limits, with `sign-in.ts:19-21`; the refusal audit line; and the same answer to a
    right or wrong password.
  * It states the Passkey client's secret no longer keeps out a direct sign-in.
  * The code comments say the same (`service.ts` App client block, `service-checks.ts:326-328`).
  * I found nothing false in the new text.
* **I3 (unproven root cause): resolved as an open founder step.**
  * The brief's line "the cause is named from the log line and the describe-user-pool output (quoted)" is back under
    Done when and marked "Not done yet".
  * The deploy section now asks for two read-only describe commands before `cdk diff` / `cdk deploy`. It gives the
    expected output and a stop rule: if the pool shows passkeys off, the cause is the pool and this PR is not the fix.
  * Question 2 keeps the plan to revert and take (b) if the walk still fails.
  * That outputs from AWS can only come from the founder is recorded correctly.
* **N1:** not taken, with a reason (`passkeyFindings` catches the no-domain case). Accepted.
* **P1:** now Question 3. Accepted.

## New findings in this diff
**N2 (Nit). The tech lead's acceptance is not one of the Done-when lines** (body, "Done when" list).
Bug class: open gate not listed. Question 1 and the deploy section hold it, but the Done-when list has only "Lead read
the diff". Add one line: "the tech lead's acceptance of Question 1 (a DECISIONS row or a line on the PR)". That way
merging cannot be read as accepting.

**N3 (Nit). The staging pool id in the founder's commands has no source** (body lines 38 and 41,
`ca-central-1_VKHZMwBsB`). Bug class: unsourced identifier. The id appears nowhere else in the repository, while the
client id beside it is a placeholder. The commands are read-only, so a wrong id fails harmlessly, but it wastes a
founder step. Either cite where the id was read, or use a placeholder the founder fills in, e.g.
`<PLATFORM_COGNITO_USER_POOL_ID of the staging service>`, which the task definition already sets.

## Verdict
No open Important. I1 and I3 wait on the tech lead and the founder, and the PR records both correctly as open items
(Question 1, and the Done-when line plus the deploy-section steps).

Reviewer: Approve b617c44faf78809a8652ee141707f01153f28116

# Fresh reviewer (whole head 2b0e61a495)

REVIEW.md §6 fresh reviewer: I had no earlier round on this PR (#6349). I read the whole diff `607c00380..2b0e61a495`
(5 commits, 10 files) before the two earlier rounds and the break report. This is a risky PR because it touches sign-in
(§5). **No journey score:** no screen changed (a CDK synth change and one settings message), so
`.claude/skills/journey-test` has no journey to walk.

**0 Important, 2 Nit, 0 Pre-existing**

## What I checked and ran
* **`npm test` in `deploy/cdk` passes:** 274 tests, 274 passed, 0 failed (node_modules was already present).
* **Mutation test:** I took `, ...(passkeys(staff) ? { user: true } : {})` out of `lib/service.ts:266`. The result was
  263 passed, 11 failed. The failures included `R1.5 PF-4bp-stg fail`, `PF-4bp part 2 pass` (2), `QA-643 pass`,
  `PF-8b pass` (staging and production), `PF-4br part 2 pass` and `PF-4bs pass` (3). That matches the body's
  "11 fail" line. I restored the file with `git checkout`, and the tree is clean.
* **My own synth diff, main 607c00380 against this head:** I used `buildApp({ context: { "xr:domain":
  "lab.expatready.com", "xr:serviceTasks": "1" } })` and compared every resource property, plus Outputs, Parameters
  and Conditions, on all stacks.
  * Exactly four resources change: `AppPoolstaffApp1A6E888E` and `AppPoolownstaffApp718240B9`, on `xr-staging` and
    on `xr-production`.
  * The only property that changes on them is `ExplicitAuthFlows`, which gains `ALLOW_USER_AUTH`.
  * Nothing else differs, so the body's Step 3 and its note about production (break m2) are true.
* **The pin (`lib/service-checks.ts:317-338`) holds.**
  * The flows are sorted before they are compared, so the order in the synth output does not matter.
  * The App client is picked as the pool's client with no secret (`isPasskeyClient` = `GenerateSecret === true`,
    line 306). `ALLOW_USER_AUTH` on it does not make it look like a Passkey client.
  * Line 254 still requires exactly one public client per pool.
  * With no domain, the list is unchanged.
  * The new test `PF-4bp part 2 fail` shows that SRP, plain password and custom auth flows are still caught.
* **The body's "what still holds" claims match the code.** `identity/service.ts:128-162` (`authenticate`) refuses
  people who are inactive, deactivated or suspended, and firms that are closed or locked. On the token's first call it
  records the sign-in, ends older sessions (one session at a time) and writes the `platform.staff.sign_in` audit line
  (`recordSignIn`, :175-196). The limits cited (`session/sign-in.ts:19-21`: 25 per address, 10 per person, 5 per
  attempt) are right.
* **The trust in the second step still rests on the pool's required MFA, which stays required here.**
  `identity/cognito.ts:54` sets `secondStep: true` for every Cognito token, whichever flow issued it. That is not
  new, and the body states it.
* **`settings.ts:233` only rewords a message.** `tests/check_pf4bp_passkey_port.ts:130` checks for
  `never PLATFORM_COGNITO_CLIENT_ID`, and the new text still contains it. I did not rerun that suite; round 2 recorded
  51/0.
* **The tech lead's acceptance is on the PR itself.** I read it there: issue comment 2026-12-10T11:18:33Z, Lead 98,
  with three conditions. The body copies it faithfully. The comment numbers the verifier question "Question 2", and the
  body files it, correctly by its content, as Question 3. So earlier findings I1 (decision reversed without a ruling)
  and M1 are resolved with a recorded reason (§5).
* **Earlier I2 (incomplete security claims) and I3 (unproven cause):** resolved as before. The cause stays proven only
  by the describe commands and the staging walk, and Lead 98's condition 1 sets the revert path.
* **Earlier N2 and N3 were taken:** the acceptance is now a Done-when line, and the pool id now names its source with
  a fallback.

## Is this a root-cause fix or a symptom fix?
**Root cause, if Lead 97's reading is right.** Cognito's passkey calls are refused on a token whose client lacks
`USER_AUTH`. That reading is not confirmed from AWS's documentation. The body says so (Unconfirmed), and the staging
walk is the agreed proof.

## Findings
**N4 (Nit). The two comments still say the acceptance is being asked.** Bug class: stale comment.
* Where: `lib/service.ts:265` ("the tech lead's acceptance is asked on the PR") and `lib/service-checks.ts:328`
  ("the tech lead's acceptance asked on the PR").
* Lead 98 has since accepted it on #6349, with three conditions.
* Fix: say "accepted by Lead 98 on #6349; production waits on PF-4bp-lim". The second half is the part a future
  reader of the code needs.

**N5 (Nit). Follow-up row PF-4bp-lim, option (b): the files to change are too narrow and the size too small.**
Bug class: under-scoped follow-up.
* Where: PR body line 78.
* The row's **Touch** gives option (b) only `deploy/cdk/lib/service.ts`, `service-checks.ts` and their tests, and the
  size as "1 PR".
* But the body's own Step 2 (line 23) says (b) "rewrites the sign-in and refresh doors (`session/sign-in.ts`,
  `refresh.ts`, `cognito-sign-in.ts`)".
* (b) also needs our API to accept the Passkey client's tokens. Today `identity/cognito.ts:23` accepts only the App
  client's id: that is Question 3's issue.
* Fix: under (b), name `api/src/platform/identity/session/*` and `identity/cognito.ts`, and say that (b) waits on or
  includes the Question 3 change to the token check. Size (b) as "2 PRs", or leave the size for the builder's pick.
* Otherwise the row is accurate and can be acted on: it has a clear Done-when, sources, a duplicate check and the
  waits/blocks lines.

## Questions (left out, for the Lead)
1. **Nothing in the repository stops a production deploy before PF-4bp-lim; only the backlog row does.** Condition 3
   is held only by that row's "blocks" line. Production's template already carries the change, so any later hand
   `cdk deploy xr-production` (for an unrelated estate change, too) ships it. Should the Lead add a line to
   `deploy/RUNBOOK-deploy.md`, or a STATE hand-over item, until PF-4bp-lim lands?
2. **The "Lead read the diff" line is for 83f7b37d42.** The only change since then is in the body (records only:
   `git diff 83f7b37d42..2b0e61a495` = the body file, 8+/1-). Lead 98's "Next" asks for this review on this head, so
   I read the line as covering it. That call is the Lead's.

## Verdict
No open Important. Every earlier Important is resolved: I1 by Lead 98's written acceptance, I2 by the rewritten
trade-off, and I3 by an open founder step with a stop rule. N4 and N5 can be fixed in a records-only commit, or left.

Fresh reviewer: Approve 2b0e61a49595e5ad73a9ee00cf08034bd2cb855e
