# Review: claude/runtime-aws-waf, round 1

Reviewed commit: `babe9d5de6457c78cedc6911aef939d2238422a7` (AWS-WAF, vendor-audit section). Against `origin/main` (merge base `ceed1f1e73`).
The branch head `e39dd8e482` adds only `qa/reviews/claude-runtime-aws-waf.pr-body.md`; the code is the same as `babe9d5de6`.
Rules: root `REVIEW.md` (round 1, full review). This is infrastructure (AWS CDK, synth only), so there was no screen or journey to walk and no journey score.

**2 Important, 3 Nit, 1 Pre-existing**

## Evidence run
* `cd ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/deploy/cdk && npm test` (node --test test/*.test.ts): **exit 0, 286 tests, 286 pass, 0 fail** (about 49 s).
* What I read: the full diff of the 14 files. In the API, the sign-in and hook controllers (`api/src/platform/identity/session/routes.ts`, `platform/client-identity/routes.ts`, `platform/billing/routes.ts`, `client-money/card/routes.ts`). In the web client, the request headers it sends (`web/src/lib/api.ts`, `api/src/features/case-firm-door.ts`). Also `deploy/RUNBOOK-deploy.md` and the region guard (`lib/checks.ts` `regionFindings`).
* I did not fetch stripe.com or docs.aws.amazon.com, as the brief said.

## What holds (checked, no finding)
* **Done when (synth part):** synth gives one web ACL (scope CLOUDFRONT, default allow) on each stage's distribution (`WebACLId`, checked by `edgeFindings` against that stage's ARN pattern). The ACL holds the three managed groups and the two rate rules.
  * `wafFindings` fails when any of the five rules is removed (waf.test.ts:64, :75, :76).
  * The group list is written out separately in checks.ts (`WAF_REQUIRED_GROUPS`), so it is not read from waf.ts, and it is pinned equal to `MANAGED_GROUPS`.
  * The WAF log goes to the stage's ca-central-1 bucket `aws-waf-logs-xr-<stage>-<account>`, and the log destination is checked.
* **Stripe webhooks:** `xr-hooks-rate` is count-only in both modes, and the check fails on Block (waf.test.ts:82). All three managed groups have a `NotStatement` scope-down that excludes `/api/hooks/` (LOWERCASE text transformation). That matches Express's case-insensitive routing, so `/API/HOOKS/...` is treated the same as `/api/hooks/...`. The test checks that both hook controllers are `@Controller("api/hooks")`. In block mode, no rule can block a Stripe webhook.
* **Rule semantics:**
  * Rate rules are per IP with a scope-down, so only matching requests are counted. The window is 300 s, a valid value.
  * `STARTS_WITH /api/platform/session/sign-in` also covers `sign-in/code`, and `.../passkey` also covers `passkey/start`.
  * Override action: `none` in block mode and `count` in count mode. The only rule override is `SizeRestrictions_BODY` → count.
  * No group is pinned to a version. There are no allow rules, priorities are unique, and the rate rules come before the managed groups.
* **Deploy order:** in edge mode, a stage's home stack is built only when `xr:webAclArn:<stage>` is given. The ARN must be that stage's own `xr-<stage>-edge` ACL in us-east-1 (waf.test.ts:108-117). `xr-<stage>-waf` depends on `xr-<stage>-waf-logs`, and the home stack depends on the WAF stack. If the ARN is missing, `cdk deploy xr-<stage>` fails with no matching stack, so the distribution is never left without its ACL.
* **Guard relaxations:**
  * `REGION_ALLOW` gives us-east-1 stacks only `AWS::WAFv2::WebACL` and `AWS::WAFv2::LoggingConfiguration`. estate.test.ts:41 pins that exact list in words, so it does not just repeat waf.ts.
  * The bucket-policy Allow (`wafLogDelivery`) matches exactly two statements. The principal is `delivery.logs.amazonaws.com` and `aws:SourceAccount` must be this account. PutObject is limited to `AWSLogs/<account>/*` with `bucket-owner-full-control`, and the second statement is GetBucketAcl. Both apply only on a bucket named `aws-waf-logs-xr-(staging|production)-<account>`. Widening the Resource fails the check (waf.test.ts:104).
* **New technology / accounts:** none. aws-cdk-lib's own `aws_wafv2` is used, and there are no new keys or sign-ups (rule 80).

## Findings

1. **Important: token written to a log (staff session token in the WAF log).**
   * **Where:** `deploy/cdk/lib/waf.ts:54` (`REDACTED_HEADERS = ["authorization", "cookie"]`) and `lib/waf.ts:127`.
   * **The bug:** the signed-in staff member's session token travels in the `x-staff-session` request header on every case call (`web/src/lib/api.ts:51-52` and :25, `api/src/features/case-firm-door.ts:20`, `api/src/core.ts:150`). AWS WAF logs keep every request header unless it is redacted. So each case request's live staff token would be stored in clear in the WAF log bucket for 90 days.
   * **Why the comment and README are wrong:** waf.ts:53 ("Never written to the WAF log: the session cookie and any bearer token") and the README's "Log" line both say this cannot happen. CloudFront's standard access log does not record request headers, so this leak is new with this diff.
   * **Fix:**
     * Add `x-staff-session` to the redacted headers.
     * Check the other credential-bearing headers the browser sends (`x-actor` is a stand-in person name, not a secret; confirm) and add any that carry a credential.
     * Add a planted-template test that fails when `x-staff-session` is not redacted. Finding 2 covers making that list literal in checks.ts.

2. **Important: the check reads the same constant as the code it checks.**
   * **Where:** `deploy/cdk/lib/checks.ts:683` (`for (const h of REDACTED_HEADERS)`), `:663` (`COUNTED_CORE_RULES`) and `:643` (`rb.Limit <= limit`, with `SIGN_IN_LIMIT` and `HOOKS_LIMIT`). All of these values come from `lib/waf.ts`.
   * **The bug:** if a later edit removes `"cookie"` from `REDACTED_HEADERS`, or adds `CrossSiteScripting_BODY` / `GenericLFI_BODY` to `COUNTED_CORE_RULES` (turning off body checks in block mode), or raises `SIGN_IN_LIMIT` to 100000, both the template and the check change together, and every test stays green.
   * **Where the tests fall short:** they plant breaks only in the template (waf.test.ts:67, :77, :95), never in the constants. The file already shows the right pattern for the groups: `WAF_REQUIRED_GROUPS`, written out "not read from lib/waf.ts, so a group dropped there is a finding" (checks.ts:615-616). That pattern was not applied to the redaction list or the counted-rule list, and those two are the security-relevant ones.
   * **Fix:**
     * In checks.ts, write literal lists: the required redacted headers (at least `authorization`, `cookie`, `x-staff-session`) and the allowed counted core rules (exactly `SizeRestrictions_BODY`).
     * Write literal maximum limits too.
     * Assert in waf.test.ts that the waf.ts constants meet those literals, as `assert.deepEqual(MANAGED_GROUPS, WAF_REQUIRED_GROUPS)` does.

3. **Nit: a claimed check that does not exist (rule order not checked).**
   * **Where:** `deploy/cdk/lib/checks.ts:668`.
   * **The problem:** the comment reads "the order: the rate rules first (a managed group's block never hides a sign-in burst from the count)", but the code below it checks only that priorities are unique. Swapping the priorities of `xr-sign-in-rate` and `aws-AWSManagedRulesCommonRuleSet` passes.
   * **Fix:** check that both rate rules have lower priorities than every managed group, or reword the comment.

4. **Nit: runbook out of date (edge deploy steps).**
   * **Where:** `deploy/RUNBOOK-deploy.md:60` was not updated. It still says "every production deploy carries the same four values" and gives the first edge deploy without the WAF step.
   * **Effect:** an operator who follows it now gets "no stack matches xr-production". That fails safely, but the runbook is wrong.
   * **Fix:** add the WAF stack step and the fifth value `-c xr:webAclArn:<stage>=<WebAclArn>` there, pointing to README "AWS WAF".

5. **Nit: guard relaxation keyed on a name (WAF log bucket).**
   * **Where:** `deploy/cdk/lib/checks.ts:261`.
   * **The problem:** `bucketFindings` treats any bucket whose name contains `"aws-waf-logs-xr-` as the WAF log bucket, in any stack, and then `continue`s past the data-bucket checks. The result is S3's own key instead of KMS, and 90-day expiry. The edge-log branch, by contrast, finds its bucket by structure (`edgeLogBuckets`).
   * **Fix:** limit the branch to the exact `aws-waf-logs-xr-(staging|production)-<account>` Fn::Join shape that `wafLogDelivery` already uses, and to a stack holding nothing but that bucket and its policy.

6. **Pre-existing: tokens in URL paths reach the edge logs.**
   * **Where:** invitation tokens are part of the URL path (`api/src/platform/identity/session/routes.ts:103-108` `api/public/invitations/:token`, `platform/client-identity/routes.ts:40` `api/portal/invitations/:firmKey/:token/activate`, `platform/client-identity/staff/routes.ts:46`).
   * **Not caused by this diff:** CloudFront's access log (PF-8cf) already records those paths. The WAF log adds a second 90-day copy in the same region. These are single-use links, but the problem class is real.
   * **For a later row:** move such tokens out of the path, or redact `UriPath` on those routes.

## Questions (left-out work, for the Lead to row, P-582)
* **Other sign-in doors:** `POST /api/platform/session/callback` is a `@StaffSignIn` door: the sign-in code, and with `{code, password}` the first password plus the password step. It is not in `SIGN_IN_PATHS`. The code is presumably high-entropy, so this is not a finding.
  * The test at waf.test.ts:122 shows that the covered doors still exist, but it would not catch a new `@StaffSignIn` / `@PortalSignIn` / `@SystemSignIn` door added later.
  * Two options: derive the list from those decorators, or name the callback's exclusion and its reason.
* **Block-mode false positives on uploads and form text:** in block mode the core set's other body rules still block. Examples: `CrossSiteScripting_BODY`, `GenericLFI_BODY`, `GenericRFI_BODY`, `EC2MetaDataSSRF_BODY`. They apply to tus `PATCH` chunks (binary) and free-text form answers. The count week is the right control. The README step (4) "read the log and set the limits" should also say "read which core rules counted on `/api/uploads`, tus and form saves before switching to block".
* **Unconfirmed, as the PR says** (not reachable from the lane):
  * whether a CloudFront web ACL can log to an S3 bucket in ca-central-1 (cross-region);
  * whether AWS's own bucket policy also adds an `aws:SourceArn` `arn:aws:logs:...` condition.
  * The first staging deploy proves both. If the cross-region bucket is refused, the `xr-staging-waf` deploy fails and rolls back; nothing breaks silently.
* **The production WAF stack:** `xr-production-waf` is synthesized in every edge-mode synth, though production stays held. It is deployed only when it is named, so this is fine. Confirm it is never deployed before the founder's cost yes.

## Verdict
Reviewer: Changes babe9d5de6457c78cedc6911aef939d2238422a7

To fix before Approve:
1. Redact `x-staff-session` (and any other credential header) in the WAF log, with a failing test first (finding 1).
2. In checks.ts, make the redacted-header list, the counted core rules and the rate limits literal, and pin the waf.ts constants to them (finding 2).
