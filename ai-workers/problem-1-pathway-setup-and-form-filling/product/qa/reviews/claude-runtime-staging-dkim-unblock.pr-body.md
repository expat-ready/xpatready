Title: runtime: STAGING-DKIM-UNBLOCK (PL-4, R1.80) — no DKIM key length in the SES identity again, so the staging deploy stops failing; the check refuses only a length other than 2048

No migration. No changed shared contract. Touches `deploy/cdk/**` and `deploy/RUNBOOK-deploy.md` (merged by the founder); no `.github/workflows/**` change.

## Explainer
What changed: the stack's mail identity (Amazon SES, Easy DKIM) no longer names a DKIM key length, so its template carries no `DkimSigningAttributes`, exactly as before PL-4 (#7087). The stack's mail check (`mailFindings`) now refuses only an explicit length other than 2048-bit (e.g. `RSA_1024_BIT`), instead of requiring the attribute. The runbook gains a read-only post-deploy proof that the live key is 2048-bit, current and next.
Why: every xr-staging deploy fails. CloudFormation's `AWS::SES::EmailIdentity` update calls SES `PutEmailIdentityDkimSigningAttributes` with `NextSigningKeyLength=RSA_2048_BIT`, and SES answers 400 "The requested key length preference was already set" (stack event 09:46:31Z, 15 Dec; rolled back). The live identity is already 2048-bit (SES's Easy DKIM default), and SES refuses a "switch" to the length already configured.
What could break: nothing that is live. Synth for staging (`xr:domain=lab.expatready.com`, `xr:serviceTasks=1`) gives an EmailIdentity byte-identical to the one before #7087 (`220fc367`, #7087's parent), which is the template the failed deploy rolled back to. So the next deploy has no property change on `AppMail492160D2`. CloudFormation runs a resource's update handler only for a changed resource, so no SES call is made for it. The PF-8cf hash guard now holds this without PL-4's filter: the four domain-mode templates hash as recorded before PL-4.

## Safety finding (asked before the PR: does REMOVING DkimSigningAttributes call SES, and could it change the live key?)
* **The handler's code is not public.** The `AWS::SES::EmailIdentity` provider is not in aws-cloudformation/aws-cloudformation-resource-providers-ses (archived; its master is from May 2020, before this resource existed).
* **The documented behaviour says nothing about removal.** The CloudFormation reference on `DkimSigningAttributes` (awsdocs/aws-cloudformation-user-guide, `aws-resource-ses-emailidentity.md`) says "If your request includes this object, Amazon SES configures the identity to use Bring Your Own DKIM (BYODKIM) … or, configures the key length to be used for Easy DKIM", with "Update requires: No interruption". It also says: "When you verify a domain without specifying the DkimSigningAttributes properties, OR only the NextSigningKeyLength property … This verification method is known as Easy DKIM". The published schema (cfn-lint's copy of `aws-ses-emailidentity.json`) lists `ses:PutEmailIdentityDkimSigningAttributes` among the update permissions. Neither source says what an update with the object removed sends.
* **Why removal cannot change the live key here:**
  1. This PR does not remove the attribute from the deployed stack. The 09:46 update failed and rolled back to the pre-#7087 template, which had no `DkimSigningAttributes`. This branch's synth is byte-identical to it for the identity (both shown above), so CloudFormation sees no change and calls no handler for it.
  2. If a handler call did happen, it has no key length to send. The SES API (botocore `sesv2` model) changes the key length only through `NextSigningKeyLength`, "[Easy DKIM] The key length of the future DKIM key pair to be generated". The SES developer guide (awsdocs/amazon-ses-developer-guide, `send-email-authentication-dkim-easy.md`) says "you will have the choice to either accept the Amazon SES default of 2048 bits, or to override the default by selecting 1024 bits", and "You can't switch to the same key length as is already configured". The live identity is already 2048.
* The rule was "if removing could change the live key, stop and report". Under 1 and 2 it cannot, so the PR goes ahead. The runbook step below reads the live value after the deploy, so this is proven on AWS rather than only argued.
* `docs.aws.amazon.com` is not reachable from this cloud lane. The quotes above come from AWS's own documentation sources on GitHub (`awsdocs/*`, `boto/botocore`). The archived `awsdocs` CloudFormation guide could be older than the live page; the founder or desk can compare it with the live page before merging.

## What and why (exact lines that change, 6 files, +28 −10)
* `deploy/cdk/lib/service.ts:375`: `ses.DkimIdentity.easyDkim(ses.EasyDkimSigningKeyLength.RSA_2048_BIT)` becomes `ses.DkimIdentity.easyDkim()`, with a three-line comment saying why. aws-cdk-lib 2.278.0's `EasyDkim.bind` returns `undefined` signing attributes when no length is given, so there is no `DkimSigningAttributes` in the template.
* `deploy/cdk/lib/service-checks.ts` `mailFindings`: the finding is now `<id>: DKIM key length "<value>", not RSA_2048_BIT`, raised only when `NextSigningKeyLength` is set and is not `RSA_2048_BIT`. An absent attribute passes (SES default 2048). The doc comment says so.
* `deploy/cdk/test/service.test.ts`:
  * new "STAGING-DKIM-UNBLOCK: the SES identity carries no DKIM key length (no DkimSigningAttributes) on every stage";
  * "PL-4 fail" rewritten: `RSA_1024_BIT` (and an unknown `RSA_4096_BIT`) are caught, while none and `RSA_2048_BIT` both pass with `[]`.
* `deploy/cdk/test/edge.test.ts`: PL-4's hash-guard filter (it deleted a 2048 `DkimSigningAttributes` before hashing) is removed. The hashes now match the template as built, so any `DkimSigningAttributes`, 2048 included, fails the guard.
* `deploy/RUNBOOK-deploy.md` §2, new step 6: after a stack deploy on a stage with a domain, run from CloudShell, read-only:
  `aws sesv2 get-email-identity --email-identity <domain> --region ca-central-1 --query 'DkimAttributes.[CurrentSigningKeyLength,NextSigningKeyLength]'` (the query quoted so zsh does not read `[...]` as a glob).
  Step 5's "done" now includes it.
  It must read `RSA_2048_BIT` twice. `<domain>` is `staging.lab.expatready.com` on staging. Anything else is a finding for the tech lead, and nothing is changed by hand.
* `deploy/cdk/README.md` "Mail (PF-19b)": names the default and the runbook step.

## Plan
1. Drop the length (done). 2. The check and its tests, plus the hash guard (done). 3. The runbook proof (done). 4. A fresh reviewer on the exact head, its line in the hand-over comment, and no commit after it. Then the founder merges, the staging deploy runs, and runbook §2 step 6 is read.

## Done when; stop after 3 tries
* `cd deploy/cdk && npm test` is green, including:
  * "STAGING-DKIM-UNBLOCK: the SES identity carries no DKIM key length …";
  * "PL-4 fail: a DKIM key length other than 2048 bits is caught; none, or 2048 bits, passes";
  * "PF-8b pass (xr-staging|xr-production)";
  * "PF-8cf nothing else moves" (without PL-4's filter).
* Synth for staging with `xr:domain=lab.expatready.com`, `xr:serviceTasks=1` shows `AppMail492160D2` without `DkimSigningAttributes`.
* After the merge (desk/founder, not in this PR): the staging deploy goes green, and runbook §2 step 6 reads `RSA_2048_BIT` twice.

Mutation (each reverted; `node --test test/service.test.ts test/edge.test.ts`):
* M1, `easyDkim(RSA_2048_BIT)` again: "STAGING-DKIM-UNBLOCK …" and "PF-8cf nothing else moves" fail (2), exit 1.
* M2, `easyDkim(RSA_1024_BIT)`: the PF-8b pass for staging and production, "PF-8b the domain is a parameter", "STAGING-DKIM-UNBLOCK" and "PF-8cf" fail (5), exit 1.
* M3, the length line removed from `mailFindings`: "PL-4 fail: a DKIM key length other than 2048 bits is caught …" fails (1), exit 1.

## Checks
* `deploy/cdk`: `npm test` 298/298 pass, exit 0 (main: 297/297).
* Synth, run through the app with no CLI, no STS and no AWS credentials in the environment (README: never `npx cdk synth`): `CDK_CONTEXT_JSON='{"xr:domain":"lab.expatready.com","xr:serviceTasks":"1"}' node bin/app.ts`, exit 0. `xr-staging.template.json` `AppMail492160D2` is `{DkimAttributes:{SigningEnabled:true}, EmailIdentity:"staging.lab.expatready.com", MailFromAttributes:{MailFromDomain:"mail.staging.lab.expatready.com"}, Tags:[xr:stage=staging]}` with no `DkimSigningAttributes`.
* Against the same synth of `220fc367` (#7087's parent):
  * the EmailIdentity is identical;
  * the whole xr-production template is identical;
  * in xr-staging, only `AppTask786C7957` differs, from #7236 (merged after PL-4, not touched here).
* `run-suites.sh --changed` selects every suite for a `deploy/cdk` change (PL-4's PR saw the same), so per `/next` §4 only the touched files' suite ran (`deploy/cdk` `npm test`, above); the PR's GitHub check runs the rest.
* `graph.mjs --check` exit 0; `count-any.mjs` 413 = 413, exit 0.
* No AWS call was made from this lane.

Docs read: aws-cdk-lib@2.278.0 aws-ses `DkimIdentity.easyDkim` with no length (the package's own `node_modules/aws-cdk-lib/aws-ses/lib/email-identity.d.ts:182-187` and `email-identity.js` `EasyDkim.bind`: `this.signingKeyLength ? {nextSigningKeyLength} : void 0`)
Docs read: AWS::SES::EmailIdentity and DkimSigningAttributes (https://github.com/awsdocs/aws-cloudformation-user-guide, `doc_source/aws-resource-ses-emailidentity.md`, `aws-properties-ses-emailidentity-dkimsigningattributes.md`; schema https://raw.githubusercontent.com/aws-cloudformation/cfn-lint-visual-studio-code/HEAD/server/schema/resources/aws-ses-emailidentity.json)
Docs read: SES v2 PutEmailIdentityDkimSigningAttributes, DkimSigningAttributes, DkimAttributes (https://github.com/boto/botocore `botocore/data/sesv2/2019-09-27/service-2.json`); Easy DKIM default and key-length change rules (https://github.com/awsdocs/amazon-ses-developer-guide `doc-source/send-email-authentication-dkim-easy.md`)

On the demo: nothing visible (deploy code only); :4400 unchanged.
Cost: US$0 (synth only; nothing deployed, no AWS call; live AI off).
Size: S.

## Review
* Round 1 (fresh reviewer, eae324fc0ea0279d9236331e1d8f64bd5ecac09d): Approve, 0 Important, 2 Nit, 0 Pre-existing. N1, the runbook `--query` unquoted (zsh: "no matches found"): fixed, now quoted. N2, step 6 placed after step 5's "done": fixed, step 5's "done" names step 6. Its questions: the production identity (never deployed with #7087's pin; the desk's `cdk diff` covers it) and BYODKIM (any `DkimSigningAttributes` is still caught by the STAGING-DKIM-UNBLOCK test and the PF-8cf hash guard).
* Final: a fresh reviewer's whole-head review of the head after these fixes; its line is in the hand-over comment, and nothing is committed after it.

## Questions
* For the tech lead: PL-4's done-when reads "mutation: drop the pin → the check fails". After this PR, dropping the length is the correct state. The mutation that proves the row is now "set `RSA_1024_BIT` → the check fails" (M2/M3 above). Recommendation: the Lead rewords PL-4's done-when in BACKLOG (builders do not edit records), and qa's PL-4 count stands, because the guarantee (never a non-2048 key) is unchanged and now also proven live by runbook §2 step 6.
* For the desk after the founder's merge: run `cdk diff xr-staging` with the deploy's own context first. `AppMail492160D2` should not appear in it. If it does, stop and ask before deploying.

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, qa/BUGS.md, open PRs ("DKIM", "SES", "staging", "PL-4": none touch the mail block; #6117 STAGING-DOMAIN is the runbook §6 domain row, not this), main's code ("easyDkim", "NextSigningKeyLength", "DkimSigningAttributes"); none
