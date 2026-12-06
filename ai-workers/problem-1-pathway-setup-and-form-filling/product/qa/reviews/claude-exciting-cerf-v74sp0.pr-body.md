Title: deploy: R1.5 — PF-4bp part 1 (pin: staging's staff pools take passkeys whose relying party covers app.staging.lab.expatready.com) and the passkey concept r2

**What and why.** R1.5 (staff sign-in with two-step), PF-4bp (passkeys on Cognito), Lead 32's brief (6 Dec): the concept first, because "Sign in with a passkey" is a new sign-in option, and part 1 beside it, because it changes no screen. Both are on one branch, because this cloud lane may push only its one session branch.
* **Part 1 (deploy, a test only).** The brief asked for the pool's WebAuthn setting and a relying party for app.staging.lab.expatready.com. That is already live:
  * Staging is deployed in domain mode with `-c xr:domain=lab.expatready.com` (qa/evidence/2026-12-05-R1.66-guardduty-live-proof.md steps 2-3).
  * The 4 Dec AWS read shows both staff pools with `PASSWORD WEB_AUTHN` and relying party `staging.lab.expatready.com`, user verification required (reports/aws-evidence/2026-12-04/16-p23.out).
  * A WebAuthn relying party works on its own host and on every host under it, so app.staging.lab.expatready.com is covered.
  * So part 1 adds no setting. `deploy/cdk/test/passkey-rp.test.ts` pins this on staging's exact deploy context: both staff pools take passkeys with user verification as both steps, and their relying party covers the app's host. Any change that moves the relying party off that host fails the test.
  * An earlier draft on this branch added a `-c xr:passkeyRp` value for no-domain mode. The fresh reviewer showed staging is not in that mode, and following that draft's README would have taken staging out of domain mode. That code is reverted: `lib/` and `README.md` equal origin/main.
* **The concept** is `product/screens/PF-4bp/concept.md` r2.1, with its board `design/board.html` (r2) and the fresh challenge `challenge.md` (Build after these changes; r2 answers each finding). It covers:
  * the "Sign in with a passkey" button on our sign-in page (email first: Cognito has no email-less start), and one answer at the start for every email;
  * adding and removing a passkey in My account › Profile after the existing step-up;
  * a second staff app client with a secret, the error words, the contract and the tests, in three PRs.

**Explainer**
What changed: one CDK test proving staging's staff sign-in pools are already ready for passkeys on app.staging.lab.expatready.com. The written plan for the passkey screens is challenged and revised, and waits for the founder's early look.
Why: R1.5's passkey sign-in (AG-1-40) needs the pools' relying party to cover the host staging answers on before a page can register a passkey there. It already does, and now a test keeps it so.
What could break: nothing. The only file outside records is one test. No template, setting or deploy step changes.

## Plan
1. Part 1: confirm staging's deploy context and the live pools from the repository's own AWS evidence, and pin them in `test/passkey-rp.test.ts`.
2. Concept r1 and board; a fresh challenger; concept r2 answering it; the founder question and the tech-lead questions staged.

## Done when (this branch); stop after 3 tries on any one step
Done when: the concept with its challenge is pushed with the founder question staged for the desk, and part 1's CDK test passes with deploy-synth green, gate line staged, pushed.
* Part 1 pass: on staging's deploy context (`xr:domain=lab.expatready.com`, `xr:serviceTasks=1`):
  * both staff pools take passkeys with user verification as both steps, relying party `staging.lab.expatready.com`, and `poolFindings` finds nothing;
  * that relying party covers app.staging.lab.expatready.com (2 pass tests).
* Part 1 fail (1 fail test):
  * a sibling, a longer host, a look-alike suffix and another site do not cover the app's host;
  * a pool whose relying party is moved off it is refused by `poolFindings`.
* The row's own Done-when (a browser test with a virtual authenticator; another relying party's passkey refused in our words; QA-643 re-tested) belongs to parts 2 and 3, named in concept §7.

Mutation: `lib/service.ts` relying party `other.${domain}` -> `passkey-rp.test.ts` both "relying party" pass tests fail (exit 1)
Mutation: `lib/service.ts` passkeys off for staff pools -> `passkey-rp.test.ts` 2 tests fail (exit 1)

## Checks
* `deploy/cdk`: `npm test` exit 0 (239 pass, 0 fail; `test/passkey-rp.test.ts` 3 of 3); `npm run synth` exit 0; `npm audit --omit=dev --audit-level=high` exit 0. These are deploy-synth.yml's own steps.
* Each mutation above was run and caught (exit 1), then reverted.
* `lib/`, `bin/` and `README.md` under deploy/cdk equal origin/main (`git diff origin/main` lists only the test), so every template is unchanged.
* `check_pf8s_sealed_stores.ts` (reads `deploy/cdk/lib/service.ts`): 46 passed, 0 failed (exit 0), run when the draft changed service.ts.
* `graph.mjs --check` exit 0. `count-any.mjs --against origin/main`: 413, the same as the base. `migration-slots.py check`: 0 new migrations (no slot taken). Merges cleanly onto origin/main 7312709e44.
* No walk at 1440 px: there is no screen in this branch (the concept's board is `design/board.html`).

## Review
* **Fresh reviewer** on the whole head 41675d2cfb (`screens/PF-4bp/review-fresh.md`): Changes, 1 Important, 1 Nit.
  * I1: staging is in domain mode with passkeys already on, so the `xr:passkeyRp` records were false and their README steps harmful. **Fixed:** that code is reverted, part 1 is now the pin test, and the records are corrected (this body, concept F3 and §8).
  * N1: the body called the concept r1. **Fixed.**
  * Its line for the fixed head is staged in `qa/reviews/claude-exciting-cerf-v74sp0.pr-comments.md`.
* **Earlier reviewer** on the reverted draft, kept as history in `screens/PF-4bp/review-part1.md`: round 1 Changes, round 2 Approve b6861fe4ad. That approval covers code no longer on the branch, so its line is not to be posted.
* **Concept, fresh challenger** (`screens/PF-4bp/challenge.md`): Build after these changes; 0 Blocker, 4 Major, 7 Minor. Concept r2 answers each one, tagged M1-M4 and m1-m7:
  * M1: one answer at the start for every email, with decoy options;
  * M2: the refresh cookie names its client;
  * M3: old passkeys are deleted before passkey MFA turns back on after a reset;
  * M4: the fail test is split into API, browser and recorded-Cognito parts.

## Questions
* Question for the founder, staged for the desk in `qa/reviews/claude-exciting-cerf-v74sp0.pr-comments.md`: where is "Add a passkey" offered? Recommended: only in My account › Profile.
* Question for the tech lead: part 1 became a pin test rather than a new setting, because the setting is already live. Agree that part 1 is done with it?
* Concept §9, for the tech lead: (1) a second staff app client with a secret for USER_AUTH; (2) our own WebAuthn check for the local stand-in, with no new package; (3) the row's page PR split into API, then page. The Lead response in `challenge.md` is yours to fill.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (only PF-4bp; PF-4bs says passkeys are "a later row"), open PRs (none on PF-4bp or passkey), `main`'s code at 7312709e4 (the staff pools' passkey settings are QA-643's; no passkey door, no `StartWebAuthnRegistration` call) and qa/BUGS.md (QA-643 is the pool half this builds on); none.
Docs read: aws-cdk-lib@2.278.0 aws-cognito `UserPoolProps.passkeyRelyingPartyId`, `passkeyUserVerification` (the installed package's user-pool.d.ts, 5 Dec); @aws-sdk/client-cognito-identity-provider@3.1161.0 `WebAuthnConfigurationType.RelyingPartyId`, StartWebAuthnRegistration, CompleteWebAuthnRegistration, USER_AUTH `PREFERRED_CHALLENGE`, `WEB_AUTHN` (the installed package's dist-types, 5 Dec; docs.aws.amazon.com is refused by this lane's network)
Cost: US$0 (no model call; live AI off). Context share: about 70% of this session.
On the demo: nothing changes (no app code; part 3 adds the page).
Card unchanged: no app module touched (deploy/cdk has no module card).
Not here: no screen, so no walk at 1440 px; no migration (no slot taken).
