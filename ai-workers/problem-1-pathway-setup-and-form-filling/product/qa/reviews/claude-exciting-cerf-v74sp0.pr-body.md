Title: deploy: R1.5 — PF-4bp part 1 (staging's staff pools take passkeys, relying party app.staging.lab.expatready.com) and the passkey concept r1

**What and why.** R1.5 (staff sign-in with two-step), PF-4bp (passkeys on Cognito), Lead 32's brief (6 Dec): the concept first, because "Sign in with a passkey" is a new sign-in option, and part 1 beside it, because it changes no screen. Two things in one branch: this cloud lane may push only its one session branch.
* **Part 1 (deploy, synth only).** Staging runs in no-domain mode (`-c xr:domain=none -c xr:certArn=<arn>`) at https://app.staging.lab.expatready.com, where the staff pools had passkeys off: no domain, so no relying party. A new context value `-c xr:passkeyRp=<host>` (staging only) turns both staff pools' passkey settings on with that host as the relying party, exactly as a domain stack already does with its domain (QA-643): first factors password and passkey, user verification required, a verified passkey counting as both steps. It is refused in words with a domain, in edge mode, on production and for a near-miss host. Without it every template is as before. The app clients do not change (PF-4bs: the admin password flow and refresh only); passkey sign-in on our page is part 2.
* **The concept** `product/screens/PF-4bp/concept.md` r1 with its board `design/board.html` and the fresh challenge `challenge.md`: the "Sign in with a passkey" button on our sign-in page (email first: Cognito has no email-less start), adding and removing a passkey in My account › Profile after a fresh step-up, the error words, the contract, the tests, three PRs.

**Explainer**
What changed: staging can be deployed with its staff sign-in pools ready for passkeys tied to app.staging.lab.expatready.com; and the written plan for the passkey screens, challenged, waiting for the founder's early look.
Why: R1.5's passkey sign-in (AG-1-40) needs the pool's relying party on the host staging answers on before any page can register a passkey there.
What could break: nothing until someone deploys with `-c xr:passkeyRp=app.staging.lab.expatready.com`. Then Cognito updates both staff pools in place; it refused some passkey changes in the 22 Nov rollback, so that deploy is on the staging proof list (README).

## Plan
1. Part 1: `lib/service.ts` takes `passkeyRp` (refusals first, then `rp = noDomain ? passkeyRp : domain`); `lib/estate.ts` passes `xr:passkeyRp` to staging only; `poolFindings` already checks the relying party against the value it is given; README's no-domain section; `test/passkey-rp.test.ts`.
2. Concept r1 and board; a fresh challenger; the Lead's response and the founder question staged for the desk.

## Done when (this branch); stop after 3 tries on any one step
Done when: the concept with its challenge is pushed with the founder question staged for the desk, and part 1's CDK test passes with deploy-synth green, gate line staged, pushed.
* Part 1 pass: with `xr:passkeyRp`, both no-domain staff pools take a passkey with user verification as both steps, relying party that host; the clients' pool and the app clients do not move; without the value and in production every template is identical; every estate guard passes (`test/passkey-rp.test.ts`, 4 pass tests).
* Part 1 fail: another relying party, passkeys off, verification preferred, a passkey as one step only, each caught by `poolFindings`; the value refused in words with a domain, in edge mode, on production and as a near-miss host (2 fail tests).
* The row's own Done-when (browser test with a virtual authenticator; another relying party's passkey refused in our words; QA-643 re-tested) belongs to parts 2 and 3, named in concept §7.

Mutation: `lib/service.ts` the relying party set to `staging.lab.expatready.com` when xr:passkeyRp is given -> `passkey-rp.test.ts` "PF-4bp part 1 pass: ... relying party that host" fails (exit 1)
Mutation: `lib/service.ts` the domain/edge refusal removed -> "PF-4bp part 1 fail: the value is refused in words ..." fails (exit 1)
Mutation: `lib/service.ts` `rp = noDomain ? undefined : domain` (the value ignored) -> two tests fail (exit 1)

## Checks
* `deploy/cdk`: `npm test` exit 0 (242 pass, 0 fail; `test/passkey-rp.test.ts` 6 of 6), `npm run synth` exit 0, `npm audit --omit=dev --audit-level=high` exit 0 (deploy-synth.yml's own steps).
* Each mutation above: run and caught (exit 1), then reverted; the reviewer's mutations too (round 2: the production guard's removal now fails the test).
* Templates without `xr:passkeyRp`: byte-identical to origin/main under three contexts (default domain, no-domain, no-domain with CloudFront), 12 templates (reviewer round 1).
* `run-suites.sh --changed origin/main..HEAD` chose 202 suites (mostly "names service.ts", the app's many `service.ts` files), so per `/next` §4 only the suite that reads the changed files ran: `check_pf8s_sealed_stores.ts` (reads `deploy/cdk/lib/service.ts`) 46 passed, 0 failed (exit 0). The PR's own check runs the rest.
* `graph.mjs --check` exit 0; `count-any.mjs --against origin/main`: 413, the same as the base; `migration-slots.py check`: 0 new migrations (no slot taken); merges cleanly onto origin/main 7312709e44.
* No walk at 1440 px: no screen in this branch (the concept's board is `design/board.html`).

## Review
* Part 1, screen-reviewer (Opus), `screens/PF-4bp/review-part1.md`: round 1 `Changes 0fd83bffa48bdd541af467d39cfb60263ee6f12c` (I1: the README contradicted the change and its deploy steps left out `xr:passkeyRp`, so a routine redeploy would take passkeys off the live pools; N1, N2: a dead production guard and a test comment that matched other guards' words): **all fixed in b6861fe4ad**. Round 2 (diff-only) `Approve b6861fe4adf737d51f67a1d04dd1a392bf08b948`, 0 Important. Left as a Nit outside that diff: the code comment at `lib/service.ts:140` still says "the host its certificate is for" (the README is right); fixed in part 2.
* Concept, fresh challenger, `screens/PF-4bp/challenge.md`: Build after these changes, 0 Blocker, 4 Major, 7 Minor; **concept r2 (e9e31d299b) answers each, tagged M1-M4, m1-m7**: one answer at `start` for every email with decoy options (M1), the refresh cookie names its client (M2), old passkeys deleted before passkey MFA turns back on after a reset (M3), the fail test split into API, browser and recorded-Cognito parts (M4).
* The whole final head: a fresh reviewer's line, staged in `qa/reviews/claude-exciting-cerf-v74sp0.pr-comments.md` (REVIEW.md §6).

## Questions
* Question for the founder (staged for the desk in `qa/reviews/claude-exciting-cerf-v74sp0.pr-comments.md`): where is "Add a passkey" offered? Recommended: only in My account › Profile.
* Questions for the tech lead: concept §9 (1) a second staff app client with a secret for USER_AUTH, (2) our own WebAuthn check for the local stand-in, no new package, (3) the row's page PR split into API then page, and BR-3's step-up; plus the challenge's points in `challenge.md` "Lead response".

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (only PF-4bp; PF-4bs says passkeys are "a later row"), open PRs (none on PF-4bp, passkey or xr:passkeyRp), `main`'s code at 7312709e4 (`passkeyRelyingPartyId` only with a domain; no `StartWebAuthnRegistration`, no passkey door) and qa/BUGS.md (QA-643 is the pool half this builds on); none.
Docs read: aws-cdk-lib@2.278.0 aws-cognito `UserPoolProps.passkeyRelyingPartyId`, `passkeyUserVerification` (the installed package's user-pool.d.ts, 5 Dec); @aws-sdk/client-cognito-identity-provider@3.1161.0 `WebAuthnConfigurationType.RelyingPartyId`, StartWebAuthnRegistration, CompleteWebAuthnRegistration, USER_AUTH `PREFERRED_CHALLENGE`, `WEB_AUTHN` (the installed package's dist-types, 5 Dec; docs.aws.amazon.com is refused by this lane's network)
Cost: US$0 (no model call; live AI off). Context share: about 55% of this session.
On the demo: nothing changes (no app code; part 3 adds the page).
Card unchanged: no app module touched (deploy/cdk has no module card; its README is updated).
Not here: no screen, so no walk at 1440 px; no migration (no slot taken).
