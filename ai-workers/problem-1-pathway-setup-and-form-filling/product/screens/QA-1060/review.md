# QA-1060 review, round 1 (runtime: R1.5 passkey sign-in, BR-5 "same answer for every email" decoys)

Reviewed commit: `28224283a1831f52d424fc1b00599561b830b762` on `claude/runtime-qa1060-decoy-shape` (diff `origin/main...28224283`).
The branch head now is `1f18040365`, which adds only `product/qa/reviews/claude-runtime-qa1060-decoy-shape.pr-body.md` (a record, no code).
Reviewer: a fresh context that did not build this. Rules: root `REVIEW.md` (round 1, full review). **Risky PR** (permissions and sign-in, `platform/identity/`), so §5 applies.

**1 Important, 1 Nit, 0 Pre-existing**

## What I checked and ran
* `check_qa1060_passkey_decoy_shape.ts` on 28224283: **10 passed, 0 failed**.
* The same test on origin/main's code (scratch worktree, test file copied in): the Cognito BR-5 case **fails**
  (decoy keys `challenge,timeout,userVerification,allowCredentials`, timeout 300000; real keys add `rpId`, timeout 180000),
  then a TypeError on `decoyOptions`. So the Done-when line "fails on main, passes after" is proved.
* `check_pf4bp_passkey_port.ts` **51/0**; `check_pf4bp_passkey_manage.ts` **42/0** (the door's other users are unchanged).
* Deploy modes (`deploy/cdk/lib/service.ts`): passkeys only where `staff && !noDomain` (line 234); the pool's relying party is
  `passkeyRelyingPartyId: domain` (238); the service gets `PLATFORM_ADDRESS_SUFFIX: domain` only when not noDomain (295). Edge
  mode is refused unless noDomain (162), and noDomain sets the suffix to the CloudFront or load balancer name (409, 420), but in
  those modes there is no Passkey client (273), so `CognitoPasskeys` is not ready and the doors answer 503. No decoy is ever
  served there. `service-checks.ts:395-396` already fails a synthesized domain stack whose `PLATFORM_ADDRESS_SUFFIX` is not its
  domain. So `PLATFORM_ADDRESS_SUFFIX` is the pool's relying party in every mode that has passkeys.
* Does anything still tell an unknown email from a known one? Before any real start the decoy is now
  `{challenge, rpId, timeout: 180000, userVerification: "required", allowCredentials}`, which matches the recorded fake's keys, order
  and values. The challenge is 32 random bytes (same length, test asserts it). The sealed attempt is the same length (asserted).
  `decoyOptions()` calls no one (asserted), and the door's existing MIN_START_MS floor still evens out timing. After a real start
  the learned shape is used first, the same as before (asserted on both adapters). The 1 to 3 credential ids per email are unchanged design (BR-5, break r3 M1).
* The 180000 claim is marked honestly: `cognito-passkey.ts:57-60` says "NOT verified against the live pool". The PR body's
  "What could break" and its Question 1 say the same and route the check to the founder's QA-1059 device step.
* LocalPasskeys: on main it already had `rpId` (the `"rpId" in this.port` branch) and CEREMONY_MS. Its new `decoyOptions()`
  (`passkey.ts:128`) equals its real start (`passkey.ts:121-124`), and a comment ties the two together. No behaviour change.
* Judgement rule 12 (every file in the diff belongs to the row): yes, 5 files, all on the row's touch list. No rule-80 issue (no new account or key).

## Findings

**I1. Important. The wiring that fixes staging has no test. Bug class: test proves nothing (the wiring is unproven).**
`api/src/features/platform-staff-read.ts:39` passes `relyingPartyId: platformConfig().addressSuffix` into `CognitoPasskeys`.
This one line is what fixes the leak qa saw on staging. The new test builds `CognitoPasskeys` by hand with `relyingPartyId: RP`
(`check_qa1060_passkey_decoy_shape.ts:66`) and never goes through `passkeysFrom`. I found no other test that reaches the
Cognito branch of `passkeysFrom` (it is not exported). If the field is deleted from line 39, every suite stays green, and the
deployed decoy goes back to having no `rpId`. That is the original account-existence leak. The PR's mutation note covers
removing `relyingPartyId` from the *test's* config, not from the app's wiring.
Fix: export `passkeysFrom` (or move it into a small `cognitoPasskeysFrom(config)` helper). Then add one case to the QA-1060
test: with `PLATFORM_IDENTITY=cognito`, a valid pool, a Passkey client id and secret, and
`PLATFORM_ADDRESS_SUFFIX=staging.example.com`, the port it builds gives `decoyOptions().rpId === "staging.example.com"`.
Show that this case fails when the field is removed from the wiring. This is a fix to the root cause: the shape now comes
from configuration, not from what the server task happens to have learned.

**N1. Nit. A fallback contradicts its own comment. Bug class: misleading fallback.**
`settings.ts:287` reads `addressSuffix` as `PLATFORM_ADDRESS_SUFFIX ?? "expatready.com"`. So the wiring always passes a value,
and the "null → no rpId, never a guessed one" path (`cognito-passkey.ts:53-55`, test line 79) cannot happen in the running
app. A Cognito run outside the stack with no suffix set would get a guessed `rpId` of `expatready.com`. Every CDK mode that
has passkeys sets the variable, so this does no harm today. Fix (optional): pass the raw `PLATFORM_ADDRESS_SUFFIX` (null when
unset) at line 39, or reword the comments.

## Questions (left-out work, P-582)
* The live pool's request options (key set and order, `timeout` 180000) are taken from the recorded fake and not read from the
  live pool. The PR routes this to the founder's QA-1059 device step. Lead: please keep it on the staging proof list. If the
  live pool adds any key (for example `extensions` or `hints`), the decoy would differ until the first real start, as it does today.

## Journey score (reviewer's, the one score for this check)
**8.5 / 10. Pass.** Report: `screens/QA-1060/journey-test-reviewer-2026-12-09.md`. There is no UI change, so the journeys
ran at the door (in process, against the Cognito fake) and no browser walk was done (the caller agreed one was not needed).

## What I could not check
* The live Cognito pool's real options (no AWS access here). `tsc` and `run-suites.sh --changed` were not rerun: CI enforces them (§2).
* The PR number and its CI state: GraphQL is not reachable from this session.

Reviewer: Changes 28224283a1831f52d424fc1b00599561b830b762
Verdict: Changes 28224283a1831f52d424fc1b00599561b830b762

---

# Round 2, diff only (`git diff 28224283a1831f52d424fc1b00599561b830b762..a208de5d564ab360fc063d59f43ee804f5fe1bcf`)

**0 Important, 0 Nit, 0 Pre-existing** (no new findings).

The diff has five files. Two are code: `platform-staff-read.ts` and `check_qa1060_passkey_decoy_shape.ts`. The other three are records: the PR body, and this review and the journey report, both committed exactly as I wrote them in round 1.

* **I1 (the wiring had no test): fixed.**
  - `passkeysFrom` is now exported (`platform-staff-read.ts:40`).
  - The new "server wiring" case sets `PLATFORM_IDENTITY=cognito`, the Passkey client and `PLATFORM_ADDRESS_SUFFIX`. It asserts that the built port is Cognito's and that its `decoyOptions()` has that `rpId` and a `timeout` of 180000.
  - I ran it in a scratch worktree at a208de5d: **11 passed, 0 failed**.
  - I then removed `relyingPartyId` from the app's wiring and ran it again: **10 passed, 1 failed** (the wiring case; the decoy had no rpId). So the test now proves the line that fixes staging.
  - `check_pf4bp_passkey_port.ts` still gives 51/0.
* **N1 (the fallback contradicted its comment): fixed.** `relyingPartyId` is the loaded suffix only when `PLATFORM_ADDRESS_SUFFIX` is set; otherwise it is null. It no longer falls back to the firm-address default, and the comment now says so. Every deploy mode that has passkeys sets the variable (round 1), so deployed behaviour is unchanged.
* Nothing else in the diff raises a finding. The risky-PR rule (§5) is met: every Important is fixed.

The round-1 question for the Lead stands: confirm the live pool's option keys and its 180000 timeout on the founder's QA-1059 device step.

Reviewer: Approve a208de5d564ab360fc063d59f43ee804f5fe1bcf
Verdict: Approve a208de5d564ab360fc063d59f43ee804f5fe1bcf
