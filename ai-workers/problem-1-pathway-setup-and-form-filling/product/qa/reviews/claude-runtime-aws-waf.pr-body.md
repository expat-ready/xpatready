Title: runtime: AWS-WAF — AWS WAF on the edge CloudFront in CDK (count mode first, staging only)

No migration; no shared contract changed (deploy/cdk only).

## Explainer
What changed: the CDK estate now builds AWS WAF in front of the CloudFront address the app is served on. It is a firewall that reads every request before the app sees it. It has AWS's three standard rule sets (common attacks, known bad inputs, addresses with a bad reputation). It also limits sign-in attempts from one address: more than 100 in 5 minutes (Sample) gets blocked once block mode is on. Webhooks are only counted, so Stripe's payments are never blocked. Every request is logged to a bucket in Canada, with the session cookie and the token taken out.
Why: vendor audit item 2 and the founder's ask (14 Dec: "fix those real gaps … switch on those features, and test it"). PF-8cf built CloudFront and named WAF as a later row.
What could break: (1) In block mode, a rule from AWS's sets could refuse a real person's request (a false positive). Count mode comes first, so the log shows those before anything is blocked. (2) The staging deploy is a hand `cdk deploy` in an AWS session, not the image workflow (see Questions). (3) Cost: AWS charges per web ACL, per rule and per million requests. The founder's figure is about US$10–20 a month per stage. Staging only; production waits for the cost yes.

## What and why
Row AWS-WAF (BACKLOG, vendor-audit section; on `origin/claude/answers-vendor-rows-1214` until its records PR merges).
* **`xr-<stage>-waf` (us-east-1)**, built only in edge mode: web ACL `xr-<stage>-edge`, scope CLOUDFRONT, default allow. AWS makes a CloudFront ACL only in us-east-1 (aws-cdk-lib 2.278.0 `CfnWebACL.scope`: "For `CLOUDFRONT`, you must create your WAFv2 resources in the US East (N. Virginia) Region, `us-east-1`"). The stack uses `LegacyStackSynthesizer` (as `proof/audit-archive-proof.ts`), so us-east-1 needs no CDK bootstrap and gets no staging bucket outside Canada.
  1. `xr-sign-in-rate`: per IP, more than 100 per 300 s (Sample) to the sign-in doors, by prefix: `/api/platform/session/`, `/api/portal/session/`, `/api/portal/password/`, `/api/portal/invitations/`, `/api/system/session/`, `/api/system/invites/` → Block (Count in count mode). A test reads every API route marked `@StaffSignIn`, `@PortalSignIn` or `@SystemSignIn` and fails on one outside these prefixes.
  2. `xr-hooks-rate`: per IP, more than 300 per 300 s (Sample) to `/api/hooks/*` → **Count in both modes**.
  3–5. `AWSManagedRulesCommonRuleSet`, `AWSManagedRulesKnownBadInputsRuleSet`, `AWSManagedRulesAmazonIpReputationList`. Each is scoped to every path except `/api/hooks/*`, because a webhook body is Stripe's JSON, not a person's form. The common set's `SizeRestrictions_BODY` only counts, because tus and document uploads are large bodies. Override is none in block mode and count in count mode.
  * Logging (`AWS::WAFv2::LoggingConfiguration`): every request goes to `aws-waf-logs-xr-<stage>-<account>`, with every credential header redacted: `authorization`, `cookie`, `x-staff-session`, `x-support-session`, `x-api-key`. A test reads the web app and the API for credential-like header names and fails on one not redacted. AWS requires the `aws-waf-logs-` prefix (aws-cdk-lib 2.278.0 `CfnLoggingConfiguration`).
* **`xr-<stage>-waf-logs` (ca-central-1):** the WAF log bucket. S3's own key, owner-enforced, plain HTTP refused, lines kept 90 days (as CloudFront's). Its policy has the two lines WAF's log delivery needs (`delivery.logs.amazonaws.com`, this account only). `resourcePolicyFindings` allows exactly those two lines and nothing wider.
* **The distribution** takes the ACL by `-c xr:webAclArn:<stage>=<WebAclArn output>`. The ARN is checked against `arn:aws:wafv2:us-east-1:<12 digits>:global/webacl/xr-<stage>-edge/<uuid>`, so another stage's ACL or a bare id is refused in words. In edge mode a stage's home stack is built only once its ARN is given. The first step therefore deploys the WAF stacks alone, and no distribution is ever built without its ACL.
* **Guards:** `REGION_ALLOW` gains us-east-1: a stack there may hold only the two WAF types. On a distribution, only `WebACLId` may name that region, and only when it is a stage's own ACL ARN; every other setting is scanned as before. `wafAppFindings` runs over every stack: every web ACL and WAF logging sits in a stage's `xr-<stage>-waf` stack and passes `wafFindings`, and its log goes only to that stage's ca-central-1 bucket stack, which holds nothing else and has no condition. `ESTATE_TYPES` gains the two WAF types. `edgeFindings` now requires this stage's ACL ARN; before, it refused any `WebACLId`. The new `wafFindings` checks every rule above. It holds its own bar (`WAF_REQUIRED_GROUPS`, `WAF_BAR`: groups, limits as ceilings, window, doors, counted rules, redacted headers), not `waf.ts`'s values, so a looser value in the code is a finding. It also checks that the rate rules come before the groups and that metrics are strictly on, and refuses any condition in the WAF stack.
* **Mode:** `-c xr:wafMode:<stage>=count|block`, required, no default (count for one week on staging first, then block). Without it the stage's WAF and home stacks are not built. Sampled requests are off (they would keep whole requests in us-east-1).

## Plan
1. CDK: `lib/waf.ts`, app wiring, distribution `WebACLId` (done). 2. Checks `wafFindings` + guard allowances (done). 3. `test/waf.test.ts`, a pass and a planted fail per rule (done, 16 tests; round 1 added the breaker's plants). 4. Mutation (below). 5. `cdk diff xr-staging` against main (below). 6. Opus reviewer + breaker on the exact head. 7. After merge: staging deploy in count mode, then block, by the founder's AWS session (Questions).

## cdk diff xr-staging (shown first, as asked)
No AWS keys in the lane, so this is CDK's own `cdk diff` against main's synthesized template (`--template`), edge context `-c xr:domain=none -c xr:edge=cloudfront -c xr:cfPrefixList=pl-38a64351 -c xr:sesSender=verified@sample.example`, plus `-c xr:wafMode:staging=count -c xr:webAclArn:staging=<Sample ARN>` on the branch:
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
  * `cd …/deploy/cdk && npm test` → `# pass 293 # fail 0`, exit 0 (main: 275 tests; 18 new).
  * `npm run synth` (the deploy-synth job's command) → exit 0.
* **Staging part (after merge, the founder's AWS session; not done in this PR):** README "AWS WAF" › Order (1)–(4). The proofs: the WAF log objects in `aws-waf-logs-xr-staging-<account>`; a burst of 101+ `POST /api/platform/session/sign-in` in 5 minutes gets 403 from CloudFront in block mode (WAF's rate check runs about every few seconds, so a short tail passes; Unconfirmed: AWS's page not reached); `stripe trigger payment_intent.succeeded` in test mode against `https://<EdgeAddress>/api/hooks/stripe` shows 2xx in Stripe's delivery log.

Mutation: waf.ts the IP reputation group dropped (`MANAGED_GROUPS.slice(0, 2)`) -> waf.test.ts "AWS-WAF pass (staging|production …)", "any managed group removed …" and "lib/waf.ts's values meet the check's own bar" fail (`node --test test/waf.test.ts` exit 1, 5 of 18 fail, at the F-1/F-2 fix commit); restored: exit 0

## Checks and results
* `npm test` (deploy/cdk): exit 0, 293 pass, 0 fail. `npm run synth`: exit 0. `cdk diff xr-staging` at 18f5c5079: the same single change (`WebACLId`), exit 0.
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
Context share: about 50% of this lane's window.

## Review round 1 (reviewer and breaker at babe9d5de6; files `product/qa/reviews/claude-runtime-aws-waf.review.md`, `.break-report.md`)
* R1-1 Important, staff session in the WAF log: fixed in 18f5c5079 (`x-staff-session`, `x-support-session`, `x-api-key` redacted; test "every credential header … is redacted").
* R1-2 Important, the check read waf.ts's constants: fixed in 18f5c5079 (`WAF_BAR` literal; a test pins waf.ts to it).
* R1-3 Nit, rule order claimed not checked: fixed in 18f5c5079 ("runs before a rate rule").
* R1-4 Nit, RUNBOOK out of date: fixed in 18f5c5079 (RUNBOOK-deploy.md "AWS WAF in edge mode").
* R1-5 Nit / Break B1 Major, the WAF log bucket recognised by a name part: fixed in 18f5c5079 (exact name, and only in a stack holding just that bucket and its policy; a renamed home data bucket keeps every data rule: tested).
* R1-6 Pre-existing, tokens in URL paths reach the edge logs: not this row (CloudFront's own log already holds them); later row for the tech lead.
* Break A2 Major, any distribution could name us-east-1: fixed in 18f5c5079 (only `WebACLId`, only a stage's own ARN; origin, Lambda@Edge, foreign ACL plants caught).
* Break A1 Major, WAF logs to us-east-1 from a stray stack or a region `Ref`: fixed in 18f5c5079 (`wafAppFindings` over every stack, in edge.test.ts's whole-app guards).
* Break W1 Major, a condition switching the logging off: fixed in 18f5c5079 (no `Conditions` section and no resource `Condition` in either WAF stack).
* Break Minors: rule order, metrics `"false"`, doors outside the rule (callback, forgot, reset, invitations), the log stack removed, and `xr:wafMode` outside edge mode: all fixed in 18f5c5079 with a test each. Not fixed, with reasons: a web ACL ARN from another account (synth has no account to compare: the deploy's own account owns the ACL it just created, and CloudFront refuses another account's ACL, Unconfirmed); no `aws:SourceArn` on the log delivery grant (its ARN would name us-east-1 in the Canadian stack; the grant is this account's log delivery only, under `AWSLogs/<account>/`, and the bucket stays in Canada).

## Review round 2 (diff only from babe9d5de6; reviewer Block, breaker Approve, both at 3f1d54abf)
* R2-1 Important, the us-east-1 allowance held in every mode but `wafAppFindings` ran only on the edge app: fixed at the root in ff63a8a38 (the allowance names the stack, `xr-<stage>-waf`, so any other us-east-1 stack is refused in domain, F3 and edge mode; `wafAppFindings` joins the no-domain whole-app guard; a test plants a stray us-east-1 WAF stack in each mode).
* R2-2 Nit and break N1, the door scan bound to one line and one quote style: fixed in ff63a8a38 (decorator blocks over several lines, class-level marks, any quote style; the header scan reads backticks).
* R2-3 Nit and break S1, `/api/public/invitations/:token/accept` not covered: fixed in ff63a8a38 (added to `SIGN_IN_PATHS` and `WAF_BAR`).
* Break N2 Minor, no WAF stack required for a home stack naming an ACL: fixed in the next commit (`wafAppFindings`; WAF stack removed or emptied is a finding).
* Break N3 Minor, an `Fn::If` redaction list crashed the check: fixed in the next commit (read as empty, so a finding).
* Break N4 Minor, the credential-header word list: left. It is complete today, and the redaction list is checked against the bar, so a new header needs a deliberate edit. Break R1 (an ARN from another account) and P6 (no `aws:SourceArn`): reasons in round 1, unchanged.
* Round 2 was the last round (REVIEW.md §6), so a fresh reviewer reviews the whole head: `Fresh reviewer: <verdict> <sha>`.

## Fresh reviewer (whole head 277b855d8: Changes)
* F-1 Important, sampled requests kept whole and unredacted in us-east-1 (and the check required them): fixed in the next commit. Sampling is off on the ACL and every rule, and the check requires it off. aws-cdk-lib 2.278.0 `VisibilityConfig`: "any field redaction that you specify in your logging configuration doesn't affect sampling". Plants on the ACL, on one rule and with the value missing are each caught. Metrics (counts only) stay on.
* F-2 Important, block mode silently back to count on a deploy without the flag: fixed in the next commit. The mode is per stage, `-c xr:wafMode:<stage>=count|block`, with no default. Without it neither the stage's WAF stack nor its home stack is built, so the deploy stops instead of downgrading (tested). An unscoped `xr:wafMode` is refused. README and RUNBOOK say every deploy carries the stage's current mode.
* N-1 Nit, the README door list in rule (1): fixed ("the sign-in doors (below)").
* Second fresh reviewer (whole head fc3014c24): **Approve**, 0 Important. N-1 Nit (the addresses a rate rule is limiting sit in us-east-1): named in the README as Unconfirmed: no counsel, in the next commit. P-1 Pre-existing (one-time tokens in URL paths, `/api/portal/password/reset/…/:token` and `/api/public/invitations/:token`, reach CloudFront's log on main and now the WAF log, both in Canada for 90 days): a later row moves the tokens out of the path. Question for the tech lead: shape that row.

* RUNBOOK round (tech lead on #7026): fresh reviewer **Changes** on 754a73b (2 Important, 4 Nits, all fixed), then **Approve** on 24554dc5dab9a03125f97a8275adc3445c5473a1; its 2 Nits are noted in the review record (spread the burst and keep sending until 403s; replace the `EDGE` placeholders first).

## Questions
1. **Question for the tech lead: the staging deploy cannot run through the image deploy workflow.** `deploy.yml` deploys the image only. RUNBOOK-deploy.md line 96: "A change to the estate itself (`deploy/cdk/`) is deployed by hand with `cdk deploy` (README)". The staging role (`deploy-access.ts`) updates only `xr-staging` and has no us-east-1 or WAF grants. My recommendation: a founder settings step, once, in CloudShell (`ca-central-1`) after merge:
   ```bash
   npx cdk deploy xr-staging-waf -c xr:domain=none -c xr:edge=cloudfront -c xr:cfPrefixList=<pl-id> -c xr:sesSender=<address> -c xr:wafMode:staging=count
   ```
   ```bash
   npx cdk deploy xr-staging -c xr:domain=none -c xr:edge=cloudfront -c xr:cfPrefixList=<pl-id> -c xr:sesSender=<address> -c xr:wafMode:staging=count -c xr:webAclArn:staging=<WebAclArn output>
   ```
   Then a week in count mode, then the second command with `-c xr:wafMode:staging=block`; from then on every deploy carries it. Teaching the workflow to run `cdk deploy` is a pipeline-file change (founder merge), so it is not in this PR.
   **Answered (tech lead, 14 Dec 09:2x IST):** a founder/desk step; the exact staged commands (both `cdk diff`s first, then the count deploys, then block after a week, then the two proofs; production held; `deploy.yml` a later pipeline row) are now in RUNBOOK-deploy.md, "Staging WAF, step by step", so the desk reads them from main.
2. **Stripe's published IP list was not reached.** The hooks rule therefore counts and never blocks, the row's other option. Blocking non-Stripe floods on `/api/hooks/*` needs the list read from docs.stripe.com/ips and cited: a later step, or a founder network-allowlist step for `docs.stripe.com`. Recommendation: keep count-only until the count week's log shows abuse on that path.
3. **Unconfirmed (AWS's pages not reached):** that a CloudFront web ACL may log to an S3 bucket in ca-central-1, and the exact log-delivery policy. If AWS refuses the logging configuration at deploy, the fallback is a us-east-1 bucket, which needs a data-residency decision from the founder (the lines hold viewers' IP addresses). The first deploy's log objects settle it.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKouT3RTgzdPqGnncbuH
