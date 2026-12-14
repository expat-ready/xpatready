# Review round 1: claude/runtime-pl4-dkim (BACKLOG PL-4, R1.80 mail authentication; code part only)

Head reviewed: `dee14f74979b9f001a98f02d7a708d871d040944` (diff `origin/main...dee14f7`, 5 files: 4 code/test + the PR body).
Risky path: `deploy/` (founder merges). Rules: root `REVIEW.md` (severity, rounds, stopping) and `rules/review-judgement-rules.md`.

**0 Important, 1 Nit, 0 Pre-existing**

## What I checked and ran (CDK package `prototype/studio/deploy/cdk`)
* `npm test` on the head: 276 tests, 276 pass, exit 0. `npm run synth`: exit 0. `cdk.out/xr-staging.template.json` and
  `xr-production.template.json` each hold one `AWS::SES::EmailIdentity`; staging's `AppMail492160D2` is
  `{"DkimAttributes":{"SigningEnabled":true},"DkimSigningAttributes":{"NextSigningKeyLength":"RSA_2048_BIT"},…}`.
  The two `-copy` templates have no identity, so they do not move.
* Mutations, run in a scratch worktree at the head (source files here untouched):

| Mutation | Result |
|---|---|
| M1 drop the `dkimIdentity` line (`lib/service.ts:361`) | 273/276, exit 1: PF-8b pass (xr-staging), PF-8b pass (xr-production), "PF-8b the domain is a parameter (review t1)" fail. `node --test test/service.test.ts` alone: 55/58, matching the PR body |
| M2 drop the new check line (`lib/service-checks.ts:237`) | 275/276: only "PL-4 fail: a DKIM key left unpinned, or pinned to 1024 bits, is caught" fails, so the fail twin really depends on the check |
| M3 pin `RSA_1024_BIT` instead | 272/276: the three PF-8b mail tests plus the PF-8cf hash guard fail (the exclusion does not cover 1024) |
| M4 remove the edge.test.ts exclusion line | 275/276: only "PF-8cf nothing else moves" fails, which confirms the PR body's "before the hash-guard line: 275/276" |

## The caller's questions
1. **Is the pin right for aws-cdk-lib 2.278.0?** Yes. `node_modules/aws-cdk-lib/package.json` is 2.278.0;
   `aws-ses/lib/email-identity.d.ts` declares `DkimIdentity.easyDkim(signingKeyLength?: EasyDkimSigningKeyLength)` and the
   enum `RSA_1024_BIT | RSA_2048_BIT`. In `email-identity.js`, `EasyDkim.bind` returns `{nextSigningKeyLength}` only when a
   length is given (otherwise `undefined`, which is why main had no `DkimSigningAttributes`), and it creates the same three
   `DkimDnsToken1-3` CNAMEs either way. `dkimSigning: true` stays as `DkimAttributes.SigningEnabled`. The synth shows that
   only `DkimSigningAttributes` is added.
2. **Is the edge.test.ts exclusion narrow enough?** Yes. `test/edge.test.ts:241` deletes `DkimSigningAttributes` only on an
   `AWS::SES::EmailIdentity` whose whole object serialises to exactly `{"NextSigningKeyLength":"RSA_2048_BIT"}`. A 1024
   pin (M3), Bring-your-own-DKIM keys (`DomainSigningPrivateKey`/`DomainSigningSelector`), any extra key in the object, or
   any other identity property still changes the hash. A new identity is a new resource, so it changes the hash too. The
   only thing it hides is the pin, and the PF-8b pass tests (M1) and the PL-4 fail twin (M2) cover that. `BEFORE` is
   unchanged, so the four pinned hashes are unchanged, as the PR claims.
3. **Does the fail twin really fail without the check?** Yes (M2). Both cases (`undefined` and `"RSA_1024_BIT"`) go
   through the same `!== "RSA_2048_BIT"` condition, and removing it makes the first case's assertion fail.
4. **CloudFormation update risk on an existing identity.** Low, and not a finding. Adding `DkimSigningAttributes` with only
   `NextSigningKeyLength` keeps Easy DKIM (AWS-hosted keys behind the same three CNAMEs). The CFN resource docs say
   updating this property needs no replacement. I am quoting the CFN docs from memory: the typings in node_modules have no
   update-behaviour data, and I did not fetch the docs. The DNS tokens do not change. The real constraints: AWS lets the
   key length change at most once a day, so a deploy, rollback and redeploy within 24 h could fail on that property. AWS
   also rotates the key in the background, so signing does not stop. No stage has an identity deployed today (staging
   uses `-c xr:domain=none`, P-977, the decision that staging runs without a domain). The PR's plan for the desk
   ("`cdk diff` first, deploy only if the diff is only the SES identity") is the right safeguard.

## Claims in the PR body against the code
* `lib/service.ts:361`, `lib/service-checks.ts:230` and `:237`, `test/service.test.ts:39` and `:153-159`, and
  `test/edge.test.ts:239-241` are all exact. The code diff is 4 files, +15 −2 (`git diff --shortstat` on `prototype/`); the
  PR body file is the 5th file in the branch.
* Test counts: 276/276 confirmed; 275/276 without the guard line confirmed (M4); 55/58 confirmed, but see N1.
* `ses.generated.d.ts` documents `NextSigningKeyLength` as the Easy DKIM path (line 1090 in this install).

## Findings
**N1 (Nit, unclear evidence wording).** The PR body's "Mutation" line, `claude-runtime-pl4-dkim.pr-body.md:23`, says "55/58
(exit 1)" right after "Usage: `cd deploy/cdk && npm test`". That count is `node --test test/service.test.ts` alone; the
full `npm test` gives 273/276. Fix: write "55/58 in test/service.test.ts (273/276 for the whole `npm test`)".

## Judgement rules (REVIEW.md §9) touched
* 12 (every file in the diff belongs to the row): yes, each file is in PL-4's touch list, plus the edge.test.ts guard and
  the PR body.
* 80 (no new account, key or purchase): nothing is signed up for or bought, US$0, synth only.
* 92 (evidence, not hit-and-trial): the PR cites the package typings, and this review confirmed them.

## Journey test (`.claude/skills/journey-test/SKILL.md`, reviewer role)
Not applicable, so no score: this is deploy code only, with no screen or route and nothing visible on the demo. I did not
start the app, and :4400 was not used.

## Questions (work left out, P-582: left-out work is named)
* The PR leaves out the rest of PL-4 (R1.80), as it says itself: the Gmail "Show original" SPF/DKIM/DMARC = PASS
  evidence and the List-Unsubscribe check on a "message many" mail. Both wait on a stage with its own domain
  (STAGING-DOMAIN #6117). There is no `Completes:` line, so the row stays open; the Lead keeps PL-4 open for the desk's
  part.

Reviewer: Approve dee14f74979b9f001a98f02d7a708d871d040944

**Verdict: Approve** (no open Important; the one Nit is optional)
