# PR comment lines for the PR from branch claude/cool-lovelace-zoxhgu (PF-4bp part 2, R1.5 passkeys PR 1 of 2: pool and API), for Lead 43 and the desk to post

This cloud lane does not open the PR or comment on it. The qa PR opener App opens it from `claude-cool-lovelace-zoxhgu.pr-body.md`, not as a draft.
Post each line as its own comment, in this order, once the PR exists.

## Gate lines (P-293: the worse of the reviewer's and the breaker's verdict per round)

1. `Reviewer: Changes 0cc640a9e2e4d251744b17cba3610dc7e3e95576`
   * Round 1: the reviewer found I1 and I2; the breaker found M1 and m1 to m4.
2. `Reviewer: Changes 1c3cd0b7e4907248c4ba7e7a73d89d2a7943d84a`
   * Round 2: the reviewer said Approve; the breaker's re-check said Changes (M1 through Fn::Sub, m2 a weak modulus).
3. `Fresh reviewer: Approve 2e06141ca86579f0bd08c82b4c66ef294dedc827`
   * REVIEW.md §6, after the round limit: a fresh reviewer read the whole head and found 0 Important.
   * The breaker's re-check 2 said Approve on the same code (2c97f9da5f). The round-3 diff-only reviewer also said Approve 2c97f9da5f. That round had no `Lead allows round 3:` line, so it is recorded, not posted.

**After 2e06141ca8, every commit is records only:**
* the review file `screens/PF-4bp/review-fresh-part2.md`;
* the PR body;
* this file.

No code, test or deploy file changes after the approved head.

## Questions for the tech lead (each as its own "Question for the tech lead" comment)

4. Question for the tech lead: should line 3 be posted as it stands, with the head moved only by records, or should a records-only round run first? I recommend posting it, as on #5293 (REVIEW.md §6).
5. Question for the tech lead: the brief makes PR 2 the page only, but neither PR as written carries the HTTP doors (concept §5 contract; BR-2 to BR-6: limits, decoys, the sealed attempt, one session, audit lines, step-up before adding, the passkey MFA switch). I recommend that PR 2 carries the doors and the page together, with the virtual-authenticator browser test closing the row's Done-when. The other option is a third PR for the doors before the page.
6. Question for the tech lead: the own-staff pool also gets a Passkey client with a secret, but nothing reads it yet. Should it stay, so our own team's passkeys follow without a stack change? I recommend keeping it: its secret stays a placeholder until supplied, and `poolFindings` holds its settings.
7. Question for the tech lead: should `tools/check-port-contracts.mjs` be widened in its own row? It finds ports only in `ports/*.ts` and `identity/port.ts`, so it holds neither PasskeyPort nor SignInPort (both in `identity/session/`), though both run their contracts. I recommend yes.

## Outstanding: the real-pool proof (the founder's AWS step; never run by a lane)

8. **For the founder, after the deploy:**
   * Copy the Passkey client's secret from the Cognito console into `xr/staging/PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET` as plain text (`deploy/RUNBOOK-secrets.md`), then redeploy the service.
   * Then, on https://app.staging.lab.expatready.com: a passkey registers and signs in, and a passkey from another site is refused.
   * Confirm against the real pool:
     * the WEB_AUTHN challenge parameter names;
     * which username the answer's SECRET_HASH uses;
     * what a person with no passkey is offered;
     * whether registration takes an App client access token;
     * which exceptions the pool sends.
