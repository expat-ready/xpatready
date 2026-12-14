Title: runtime: AWS-WAF — AWS WAF on the edge CloudFront in CDK (count mode first, staging only)

No migration; no shared contract changed (deploy/cdk only).

## Explainer
What changed: the CDK estate now builds AWS WAF in front of the CloudFront address the app is served on. It is a firewall that reads every request before the app sees it. It has AWS's three standard rule sets (common attacks, known bad inputs, addresses with a bad reputation). It also limits sign-in attempts from one address: more than 100 in 5 minutes (Sample) gets blocked once block mode is on. Webhooks are only counted, so Stripe's payments are never blocked. Every request is logged to a bucket in Canada, with the session cookie and the token taken out.
Why: vendor audit item 2 and the founder's ask (14 Dec: "fix those real gaps … switch on those features, and test it"). PF-8cf built CloudFront and named WAF as a later row.
What could break: (1) In block mode, a rule from AWS's sets could refuse a real person's request (a false positive). Count mode comes first, so the log shows those before anything is blocked. (2) The staging deploy is a hand `cdk deploy` in an AWS session, not the image workflow (see Questions). (3) Cost: AWS charges per web ACL, per rule and per million requests. The founder's figure is about US$10–20 a month per stage. Staging only; production waits for the cost yes.

## What and why
Row AWS-WAF (BACKLOG, vendor-audit section; on `origin/claude/answers-vendor-rows-1214` until its records PR merges).
* **`xr-<stage>-waf` (us-east-1)**, built only in edge mode: web ACL `xr-<stage>-edge`, scope CLOUDFRONT, default allow. AWS makes a CloudFront ACL only in us-east-1 (aws-cdk-lib 2.278.0 `CfnWebACL.scope`: "For `CLOUDFRONT`, you must create your WAFv2 resources in the US East (N. Virginia) Region, `us-east-1`"). The stack uses `LegacyStackSynthesizer` (as `proof/audit-archive-proof.ts`), so us-east-1 needs no CDK bootstrap and gets no staging bucket outside Canada.
  1. `xr-sign-in-rate`: per IP, more than 100 per 300 s (Sample) to `/api/platform/session/sign-in` (password and code), `/api/platform/session/passkey` (start and finish) and `/api/portal/session/sign-in` → Block (Count in count mode).
  2. `xr-hooks-rate`: per IP, more than 300 per 300 s (Sample) to `/api/hooks/*` → **Count in both modes**.
  3–5. `AWSManagedRulesCommonRuleSet`, `AWSManagedRulesKnownBadInputsRuleSet`, `AWSManagedRulesAmazonIpReputationList`. Each is scoped to every path except `/api/hooks/*`, because a webhook body is Stripe's JSON, not a person's form. The common set's `SizeRestrictions_BODY` only counts, because tus and document uploads are large bodies. Override is none in block mode and count in count mode.
  * Logging (`AWS::WAFv2::LoggingConfiguration`): every request goes to `aws-waf-logs-xr-<stage>-<account>`, with the `authorization` and `cookie` headers redacted. AWS requires the `aws-waf-logs-` prefix (aws-cdk-lib 2.278.0 `CfnLoggingConfiguration`).
* **`xr-<stage>-waf-logs` (ca-central-1):** the WAF log bucket. S3's own key, owner-enforced, plain HTTP refused, lines kept 90 days (as CloudFront's). Its policy has the two lines WAF's log delivery needs (`delivery.logs.amazonaws.com`, this account only). `resourcePolicyFindings` allows exactly those two lines and nothing wider.
* **The distribution** takes the ACL by `-c xr:webAclArn:<stage>=<WebAclArn output>`. The ARN is checked against `arn:aws:wafv2:us-east-1:<12 digits>:global/webacl/xr-<stage>-edge/<uuid>`, so another stage's ACL or a bare id is refused in words. In edge mode a stage's home stack is built only once its ARN is given. The first step therefore deploys the WAF stacks alone, and no distribution is ever built without its ACL.
* **Guards:** `REGION_ALLOW` gains us-east-1: a stack there may hold only the two WAF types, and only the distribution may name that region (the ACL ARN). `ESTATE_TYPES` gains the two WAF types. `edgeFindings` now requires this stage's ACL ARN; before, it refused any `WebACLId`. The new `wafFindings` checks every rule above. It names the three groups in its own literal list (`WAF_REQUIRED_GROUPS`), not `waf.ts`'s, so a group dropped in the code is a finding, not a shorter list.
* **Mode:** `-c xr:wafMode=count` is the default (the row: count for one week on staging first). `block` is the second deploy.

## Plan
1. CDK: `lib/waf.ts`, app wiring, distribution `WebACLId` (done). 2. Checks `wafFindings` + guard allowances (done). 3. `test/waf.test.ts`, a pass and a planted fail per rule (done, 11 tests). 4. Mutation (below). 5. `cdk diff xr-staging` against main (below). 6. Opus reviewer + breaker on the exact head. 7. After merge: staging deploy in count mode, then block, by the founder's AWS session (Questions).

## cdk diff xr-staging (shown first, as asked)
No AWS keys in the lane, so this is CDK's own `cdk diff` against main's synthesized template (`--template`), edge context `-c xr:domain=none -c xr:edge=cloudfront -c xr:cfPrefixList=pl-38a64351 -c xr:sesSender=verified@sample.example`, plus `-c xr:webAclArn:staging=<Sample ARN>` on the branch:
```
npx cdk diff --no-notices --app <branch synth> -e xr-staging --template <origin/main synth>/xr-staging.template.json   # exit 0
Stack xr-staging
Resources
[~] AWS::CloudFront::Distribution App/Edge/Distribution EdgeDistribution
 └─ [~] DistributionConfig
     └─ [+] Added: .WebACLId
✨  Number of stacks with differences: 1
```
The home stack changes only `WebACLId`. `xr-staging-waf-logs` (1 bucket, 1 bucket policy) and `xr-staging-waf` (1 web ACL, 1 logging configuration, 1 output) are new stacks (`cdk diff` against an empty template: exit 0 each). The existing hash tests (`edge.test.ts`, "nothing else moves") pass, so no other resource in either mode moved.

## Done when; stop after 3 tries
Row: "`cdk synth` holds one web ACL on the distribution with the three managed groups and the two rate rules, and a `checks.ts` test fails if any is removed. Staging deployed in count mode, then block: a burst of sign-in requests over the limit gets 403 from CloudFront, and a signed Stripe test webhook still gets through (the delivery log shows 2xx). The WAF log goes to the stage's log bucket."
* **Synth part (this PR), each with its test:** `test/waf.test.ts` "AWS-WAF pass (staging|production, count and block)" (one ACL, three groups, two rate rules, logging); "the distribution carries this stage's web ACL"; "any managed group removed …" (each of the three removed → `0 rules use the managed group <g>`); "either rate rule removed …" (each removed → `0 rules named …`); "the web ACL's scope, default, name, and its log"; "the WAF log bucket's settings"; "edge mode builds a stage's home stack only with its own web ACL ARN"; "each sign-in door the rule covers is still a route in the API" (reads `api/src` routes, so a renamed door fails).
  * `cd …/deploy/cdk && npm test` → `# pass 286 # fail 0`, exit 0 (main: 275 tests; 11 new).
  * `npm run synth` (the deploy-synth job's command) → exit 0.
* **Staging part (after merge, the founder's AWS session; not done in this PR):** README "AWS WAF" › Order (1)–(4). The proofs: the WAF log objects in `aws-waf-logs-xr-staging-<account>`; a burst of 101+ `POST /api/platform/session/sign-in` in 5 minutes gets 403 from CloudFront in block mode (WAF's rate check runs about every few seconds, so a short tail passes; Unconfirmed: AWS's page not reached); `stripe trigger payment_intent.succeeded` in test mode against `https://<EdgeAddress>/api/hooks/stripe` shows 2xx in Stripe's delivery log.

Mutation: waf.ts the IP reputation group dropped (`MANAGED_GROUPS.slice(0, 2)`) -> waf.test.ts "AWS-WAF pass (staging|production …)" and "any managed group removed …" fail (`node --test test/waf.test.ts` exit 1, 3 of 11 fail); restored: exit 0

## Checks and results
* `npm test` (deploy/cdk): exit 0, 286 pass, 0 fail.
* `bash P/tools/run-suites.sh --changed origin/main..HEAD`: see the comment after the run (in progress at the first push).
* `node P/tools/graph.mjs --check`: see the comment.
* `count-any.mjs --against origin/main`: exit 0 (413 = base).
* Walk at 1440 px: none (no screen; infrastructure only). Live AI off.
* Reviewer (Opus) and breaker: rounds in PR comments (`Reviewer: <verdict> <sha>`).

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, qa/BUGS.md, open PRs (titles WAF), main's deploy/cdk (wafv2, WebACLId); none (PF-8cf named WAF as later; only edgeFindings' "WebACLId is set" refusal, replaced here).
Docs read: aws-cdk-lib@2.278.0 aws-wafv2 CfnWebACL (scope us-east-1, RateBasedStatement evaluationWindowSec 60/120/300/600, limit) and CfnLoggingConfiguration (aws-waf-logs- prefix; "For an Amazon S3 bucket, AWS WAF creates a bucket policy") (node_modules/aws-cdk-lib/aws-wafv2/lib/wafv2.generated.d.ts)
Docs read: aws-cdk-lib@2.278.0 aws-cloudfront Distribution webAclId ("use the ACL ARN"; "WebACL must be in the us-east-1 region") (node_modules/aws-cdk-lib/aws-cloudfront/lib/distribution.d.ts)
Docs read: Stripe webhook IPs, AWS WAF logging/pricing/rate pages: not reached (proxy refuses stripe.com, docs.stripe.com, docs.aws.amazon.com, aws.amazon.com; Lead 8: no new environment)

On the demo: nothing changes at :4400 (deploy code only).
Cost: US$0 in this PR (synth only). The staging deploy adds AWS WAF charges: the founder's figure is about US$10–20 a month (not read from AWS's pricing page). Production waits for the founder's cost yes, and STATE's production hold stands: no `cdk deploy xr-production`.
Context share: about 35% of this lane's window.

## Questions
1. **Question for the tech lead: the staging deploy cannot run through the image deploy workflow.** `deploy.yml` deploys the image only. RUNBOOK-deploy.md line 96: "A change to the estate itself (`deploy/cdk/`) is deployed by hand with `cdk deploy` (README)". The staging role (`deploy-access.ts`) updates only `xr-staging` and has no us-east-1 or WAF grants. My recommendation: a founder settings step, once, in CloudShell (`ca-central-1`) after merge:
   ```bash
   npx cdk deploy xr-staging-waf -c xr:domain=none -c xr:edge=cloudfront -c xr:cfPrefixList=<pl-id> -c xr:sesSender=<address>
   ```
   ```bash
   npx cdk deploy xr-staging -c xr:domain=none -c xr:edge=cloudfront -c xr:cfPrefixList=<pl-id> -c xr:sesSender=<address> -c xr:webAclArn:staging=<WebAclArn output>
   ```
   Then a week in count mode, then the same two with `-c xr:wafMode=block`. Teaching the workflow to run `cdk deploy` is a pipeline-file change (founder merge), so it is not in this PR.
2. **Stripe's published IP list was not reached.** The hooks rule therefore counts and never blocks, the row's other option. Blocking non-Stripe floods on `/api/hooks/*` needs the list read from docs.stripe.com/ips and cited: a later step, or a founder network-allowlist step for `docs.stripe.com`. Recommendation: keep count-only until the count week's log shows abuse on that path.
3. **Unconfirmed (AWS's pages not reached):** that a CloudFront web ACL may log to an S3 bucket in ca-central-1, and the exact log-delivery policy. If AWS refuses the logging configuration at deploy, the fallback is a us-east-1 bucket, which needs a data-residency decision from the founder (the lines hold viewers' IP addresses). The first deploy's log objects settle it.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKouT3RTgzdPqGnncbuH
