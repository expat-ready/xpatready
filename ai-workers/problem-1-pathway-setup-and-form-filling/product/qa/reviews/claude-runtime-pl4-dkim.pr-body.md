Title: runtime: PL-4 (R1.80) — the SES identity's DKIM key pinned to 2048 bits, and the synth check refuses any other

No migration. No changed shared contract. Touches `deploy/cdk/**` (merged by the founder); no `.github/workflows/**` change.

## Explainer
What changed: the mail identity the stack creates (Amazon SES, Easy DKIM) now names its DKIM signing key length, RSA 2048-bit, instead of leaving it to AWS's default. The stack's own mail check (`mailFindings`, run by `npm test` in deploy-synth) now fails a template whose identity does not pin 2048.
Why: R1.80, BACKLOG PL-4 (CR-349, P-944): mail authentication production-grade (P-938). Gmail and Yahoo sender rules expect a 2048-bit DKIM key; unpinned, the key length depends on the account default.
What could break: nothing in a stage without a domain (staging today runs `-c xr:domain=none`, P-977: no SES identity is built, so its template does not change). In a stage with a domain, the next deploy updates the identity's `DkimSigningAttributes.NextSigningKeyLength` in place (CloudFormation: no replacement; AWS lets the key length change at most once a day). Nothing is deployed by this PR.

## What and why (exact lines that change, 4 files, +15 −2)
* `deploy/cdk/lib/service.ts:361` (mail block), one line added in `new ses.EmailIdentity(this, "Mail", …)`:
  `dkimIdentity: ses.DkimIdentity.easyDkim(ses.EasyDkimSigningKeyLength.RSA_2048_BIT), // PL-4: pinned, never 1024`
  Synth result (`cdk.out/xr-staging.template.json`, domain mode): `AppMail492160D2` gains `"DkimSigningAttributes": {"NextSigningKeyLength": "RSA_2048_BIT"}`; nothing else moves.
* `deploy/cdk/lib/service-checks.ts:230` the doc comment names the 2048-bit key; `:237` one line added in `mailFindings`: a finding `<id>: DKIM key not pinned to RSA_2048_BIT` unless `DkimSigningAttributes.NextSigningKeyLength === "RSA_2048_BIT"`.
* `deploy/cdk/test/service.test.ts:39` the pass test's label names 2048-bit; `:153-159` new fail twin "PL-4 fail: a DKIM key left unpinned, or pinned to 1024 bits, is caught".
* `deploy/cdk/test/edge.test.ts:239-241` the PF-8cf "nothing else moves" hash guard takes out exactly `{"NextSigningKeyLength":"RSA_2048_BIT"}` on SES identities (held by the PL-4 tests above), the same way it takes out earlier rows' own changes; any other DKIM change still changes the hash. The four pinned hashes are unchanged.

## Plan
1. Pin the key in the identity (done). 2. The check and its fail twin (done). 3. Hash guard (done). 4. Reviewer on the exact head, verdict line staged. Then the desk: staging deploy (`cdk diff` first, deploy only if the diff is only the SES identity) and the Gmail test send, once a stage has its domain (STAGING-DOMAIN #6117).

## Done when; stop after 3 tries
The synth check fails a stack whose DKIM key is not 2048-bit (mutation: drop the pin → the check fails). Usage: `cd deploy/cdk && npm test` (the deploy-synth workflow's step).
* Pass: `PF-8b pass (xr-staging|xr-production): SES signs with DKIM (2048-bit), …` → `[]`.
* Fail twin: `PL-4 fail: a DKIM key left unpinned, or pinned to 1024 bits, is caught` (both cases).
* Not in this PR (the row's other lines, the desk's after merge): the Gmail "Show original" SPF/DKIM/DMARC = PASS evidence under `evidence/`, and the List-Unsubscribe check on a "message many" mail; they need a stage with a domain (STAGING-DOMAIN #6117). So no `Completes:` line.

Mutation: lib/service.ts the `dkimIdentity` line removed -> "PF-8b pass (xr-staging): SES signs with DKIM (2048-bit) …", "(xr-production)" and "PF-8b the domain is a parameter (review t1)" fail, 55/58 in test/service.test.ts (273/276 for the whole `npm test`), exit 1; reverted.

## Checks
* `deploy/cdk`: `npm test` 276/276 pass, exit 0; `npm run synth` exit 0 (both templates carry `RSA_2048_BIT`).
* `run-suites.sh --changed origin/main..HEAD` selects every suite (277 units; stopped by its 15-min timeout here, exit 124), so per `/next` §4 only the touched files' suites ran (`deploy/cdk` `npm test`, above); the PR's GitHub check runs the rest. `graph.mjs --check` exit 0; `count-any.mjs` 413 = base 413.
* Before the hash-guard line: 275/276, the PF-8cf hash guard failed on xr-staging (expected: the pin is a real template change); after: 276/276.

Docs read: aws-cdk-lib@2.278.0 aws-ses EmailIdentity `dkimIdentity`, `DkimIdentity.easyDkim`, `EasyDkimSigningKeyLength` (the package's own typings, `node_modules/aws-cdk-lib/aws-ses/lib/email-identity.d.ts:171-232`, and `ses.generated.d.ts:1318` `NextSigningKeyLength` "RSA_1024_BIT | RSA_2048_BIT")

On the demo: nothing visible (deploy code only); :4400 unchanged.
Cost: US$0 (synth only; nothing deployed, no live AWS resource touched; live AI off).
Size: S.

## Review
* Round 1 (dee14f74979b9f001a98f02d7a708d871d040944): Approve, 0 Important, 1 Nit (`qa/reviews/pl4-dkim-review-r1.md`). Nit N1 (the 55/58 count named without its file): fixed in this body.

## Questions
* None blocking. For the desk after the founder's merge: `cdk diff xr-staging` with the deploy's own context; with `-c xr:domain=none` the diff should be empty (no identity in that mode), so the pin first reaches AWS when staging gets its domain (#6117) or in production.

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, qa/BUGS.md, open PRs and branches ("PL-4", "DKIM", "mail auth"), main's code ("dkimIdentity", "NextSigningKeyLength"); none
