# Break report: claude/runtime-aws-waf @ babe9d5de6457c78cedc6911aef939d2238422a7

Scope: AWS-WAF (vendor audit item 2: AWS WAF on the edge CloudFront). Synth only: no AWS account, no running app.
Targets: `lib/checks.ts` (`wafFindings`, the us-east-1 entry in `REGION_ALLOW`, `wafLogDelivery`, the WAF-log branch of `bucketFindings`),
the WebACLId rule in `lib/service-checks.ts` `edgeFindings`, and the stacks built by `lib/waf.ts` and `lib/app.ts`.
Method: synthesized templates cloned and planted, as `test/waf.test.ts` `caught` does. Each planted template went through `wafFindings`
and the whole-app guards (`regionFindings` with `REGION_ALLOW`, `typeFindings`, `resourcePolicyFindings`, `bucketFindings`).
The scripts are in the session scratchpad, not committed. Baseline: `npm test` gives 286 pass, 0 fail; every guard is empty on the real edge app.

## Got through (findings)

| # | Attempt | Result | Sev | One-line fix |
|---|---|---|---|---|
| A2 | A second `AWS::CloudFront::Distribution` in a new ca-central-1 stack, with a Lambda@Edge ARN, an S3 origin and a log bucket all in `us-east-1` | **No finding.** `REGION_ALLOW` (checks.ts:20) lets *any* Distribution in *any* stack name us-east-1 *anywhere* in its properties. Before this commit, `regionFindings` refused it. | **Major** (data residency regression) | Drop the type-wide allowance. Skip only `DistributionConfig.WebACLId` when it matches `webAclArnPattern`, and region-scan the rest of the distribution as before. |
| A2c | The same distribution planted in the **non-edge** `xr-staging` home stack (there `edgeFindings` never runs) | **No finding** from the region, type, policy or bucket guards. | **Major** | The same fix as A2. |
| A1 | An extra us-east-1 stack holding a `WebACL` plus a `LoggingConfiguration` that logs to `arn:aws:logs:us-east-1:…` (or to a Firehose built from `{Ref: AWS::Region}`) | **No finding.** The `stackTypes` allowance plus `here()` treat WAF types in us-east-1 as "rules, not data". But a logging configuration ships viewers' addresses (personal data) to us-east-1. `wafFindings` runs only on the two stacks the tests name. | **Major** | In `regionFindings`, (or by running `wafFindings` on every stack that holds a WebACL), require every `AWS::WAFv2::LoggingConfiguration` to point at an S3 bucket defined in a scanned ca-central-1 stack. |
| W1 | `Condition: "Never"` (with `Conditions: {Never: Fn::Equals ["a","b"]}`) put on `WebAclLogging` | **No finding.** The logging resource is "present", but CloudFormation never creates it, so the WAF writes no log at all (the row's Done when needs one). No guard reads a resource's `Condition` attribute. | **Major** | `wafFindings` (and ideally every guard) refuses a `Condition` attribute on any resource, or a non-empty `Conditions` section. |
| B1 | A data bucket in the home stack (`ExportsBucket…`) renamed `aws-waf-logs-xr-exports-<account>`, with KMS, versioning, access logging and the 35-day version expiry all dropped, and AES256 and 90 days set | **No finding** from `bucketFindings`, `backupFindings`, `filesTaskFindings` or `resourcePolicyFindings`. The WAF-log branch (checks.ts:261) chooses buckets by a loose prefix (`"aws-waf-logs-xr-` anywhere in the name) and `continue`s past every data-bucket rule. On the documents bucket, `filesTaskFindings` catches it only by accident (a key mismatch). | **Major** | Use the WAF-log branch only for a bucket whose name matches `wafLogDelivery`'s exact regex, in a stack holding nothing else (1 bucket + 1 policy). Otherwise keep the data rules. |
| W2 | Priorities reordered so the three managed groups run first (0–2) and the rate rules last (3–4), block mode | **No finding.** The comment at checks.ts:668 says "the rate rules first", but the code checks only that priorities are unique. In block mode, a managed-group block ends evaluation before the sign-in rate rule counts that request. | Minor | Require `xr-sign-in-rate` and `xr-hooks-rate` to have priorities lower than every managed group's. |
| W3 | A rule's `VisibilityConfig.CloudWatchMetricsEnabled` / `SampledRequestsEnabled` set to the string `"false"`; also the ACL-level `VisibilityConfig` with both turned off | **No finding.** The check is truthy only (checks.ts:672; CloudFormation reads "false" as false), and the ACL-level config is never read. | Minor | Compare `=== true`, and check `p.VisibilityConfig` the same way. |
| S1 | Sign-in doors outside `SIGN_IN_PATHS` (waf.ts:43): `/api/platform/session/callback` (code + first password), `/api/portal/password/forgot` and `reset/:firmKey/:token`, `/api/portal/invitations/…/activate`, `/api/public/invitations/:token/accept` | **Not covered by the rate rule.** The test only proves that the three listed doors exist. A door that exists today, or one added later, is never matched. (Some have their own app-level limits, e.g. password.ts.) | Minor | Make the test list every `@StaffSignIn`/`@PortalSignIn`/`@SystemSignIn` POST route and require each to be covered by a prefix or named in a written exception list. |
| L1 | The `xr-staging-waf-logs` stack removed from the app (the WAF stack still logs to `aws-waf-logs-xr-staging-<account>`) | **No finding.** Nothing ties the WAF stack's destination to a bucket in a scanned ca-central-1 stack. (Deploy would most likely fail on a missing bucket. Unconfirmed: whether a same-named bucket in another account or region would be accepted.) | Minor | Add a whole-app check: every WAF stack's destination name equals the name of a bucket in a scanned ca-central-1 stack. |
| R1 | `-c xr:webAclArn:staging=` set to an ACL ARN in **another account** (`999999999999`) but named `xr-staging-edge` | **Synth builds it**, and `edgeFindings` passes. The pattern takes any 12 digits (waf.ts:36). | Minor | Document that the account is checked at deploy (the README step reads the output), or compare it with a supplied `xr:account`. |
| R2 | `-c xr:wafMode=block` (or `=off`) given **without** edge mode | **Silently ignored**: the app builds. `xr:webAclArn` in the same position is refused. | Minor | Outside edge mode, refuse `xr:wafMode` just as `xr:webAclArn:<stage>` is refused. |
| P6 | `wafLogDelivery` grants: conditions on `aws:SourceAccount` only, with no `aws:SourceArn` | Any `delivery.logs` source in this account (flow logs, other vended logs, any region) may write under `AWSLogs/<account>/`. The bucket stays in ca-central-1, so this is not a residency breach. | Minor | Add `ArnLike aws:SourceArn arn:aws:logs:us-east-1:<account>:*` once AWS's logging page confirms the shape (already Unconfirmed in the README). |

## Held (attempt, then what caught it)
* Managed group overridden to count in block mode, or `None` in count mode → "is not none" / "is not count". An `OverrideAction` wrapped in `Fn::If` is caught too, because the compare is exact.
* Any of the three managed groups removed, given a `Version`, given `ExcludedRules`, or given an extra `RuleActionOverrides` entry (Count, or `ActionToUse: Allow`) → caught.
* Scope-down removed from a managed group → caught. A Not/Or/And sibling key added beside it (W5, W5b) is not read by the guard, but AWS refuses a statement with two types. This is noted, not a finding.
* Rate rule: limit raised, key `CONSTANT`, window 600, one sign-in path dropped, an extra `URL_DECODE` transform, hooks scope-down removed → caught. `Action` set to Block on the hooks rule, or to Challenge/Captcha on the sign-in rule → caught (the compare is exact).
* `ForwardedIPConfig` or `RuleLabels` on a rate rule: not caught, but harmless (`AggregateKeyType` stays IP, and no rule reads labels).
* A sixth rule that allows (or anything else) → "rules, not 5" and "allows". A repeated priority → caught.
* Logging: a second configuration, a destination in another account or region (CloudWatch us-east-1, `aws-waf-logs-elsewhere`), cookie redaction dropped, a `LoggingFilter` → caught. Header name case (`Cookie`, `AUTHORIZATION`) is lowercased by the guard, and WAF reads header names without regard to case, so no bypass.
* A stray `AWS::S3::Bucket` in the WAF stack; an Output naming us-east-1; a Parameter → caught by `wafFindings` and by `regionFindings` `stackTypes`/Outputs. A nested stack would add `AWS::CloudFormation::Stack`, which is outside `WAF_STACK_TYPES`, so it would be caught.
* The WAF log stack moved to eu-west-1 or us-east-1 → "stack region" / a type that is not allowed.
* `wafLogDelivery` copies with an extra Condition key, a Service array, `Resource: "*"`, or `NotPrincipal` → "may only deny" / "cannot be read". A duplicate exact statement is harmless.
* Synth refusals: `xr:wafMode` `BLOCK`, `""`, `off` (in edge mode); an ARN with a trailing newline, uppercase hex, `regional/`, `aws-cn`, a non-string value, the other stage's ARN, or a ca-central-1 ARN; `xr:webAclArn` outside edge mode; `xr:edge=CloudFront` → all refused in words. A misspelled key (`xr:webAclArn:Staging`) builds no home stack, so no distribution goes out without its ACL.
* `edgeFindings` WebACLId: missing, `Fn::If`, the other stage's ARN, or no stage → caught. With a second distribution in the home stack (A2b), "2 distributions" is caught.

Verdict: five Majors (A1, A2/A2c, W1, B1). Each is a guard that a planted template or a careless edit gets past, and three of them are about data residency.

Breaker: Changes babe9d5de6457c78cedc6911aef939d2238422a7

## Round 2 @ 3f1d54abfff3dab2bd4bc10072ec8764574ef759 (diff babe9d5de6..3f1d54abf only)

Method: same as round 1, run on a `git archive` copy of 3f1d54abf. While this round ran, the branch moved to ff63a8a38f in the shared checkout; that commit was **not** reviewed.
Baseline at 3f1d54abf: every WAF test passes; `regionFindings`, `typeFindings`, `resourcePolicyFindings`, `bucketFindings` and `wafAppFindings` are empty on the edge app (count and block).

### Round-1 breaks, re-run
| # | Now | Finding text (abridged) |
|---|---|---|
| A2 | **Caught** (Lambda@Edge ARN, S3 origin, log bucket in us-east-1 on a 2nd distribution in a new ca-central-1 stack) | `xr-extra/D (AWS::CloudFront::Distribution) names region us-east-1` |
| A2c | **Caught** (2nd distribution in `xr-staging`) | `xr-staging/D2 (…Distribution) names region us-east-1` |
| A1 | **Caught** (an extra us-east-1 stack with an ACL logging to `arn:aws:logs:{Ref AWS::Region}`; a LoggingConfiguration in the home stack) | `xr-extra: AWS WAF resources outside a stage's xr-<stage>-waf stack`; in the home stack, the region finding as well |
| W1 | **Caught** (on the logging, on the ACL, on the log bucket's policy) | `WebAclLogging has a Condition: it may not be created`, `a Conditions section in the WAF stack`, `xr-staging-waf-logs: a condition (the bucket may not be created)` |
| B1 | **Caught** (documents bucket renamed `aws-waf-logs-xr-staging-<acct>`, set to AES256, versioning and access log removed) | `DocumentsBucket…: versioning not enabled` / `not KMS-encrypted` / `not logged to an access-log bucket` |
| W2 | **Caught** (groups at 0–2, rate rules at 3–4, block mode; also only the hooks rule moved to 7) | `a managed group (priority 0) runs before a rate rule (priority 4)` |
| W3 | **Caught** (`"false"` on a rule; the ACL's own VisibilityConfig off) | `…: metrics or sampled requests off`; `the web ACL's metrics or sampled requests are off` |
| L1 | **Caught** | `xr-staging-waf: no xr-staging-waf-logs stack (its log bucket)` |
| R2 | **Caught** (`block`, `off`, `count`, `null` outside edge mode) | `xr:wafMode is for xr:edge=cloudfront only …` |
| S1 | **Partly.** Every `@StaffSignIn`/`@PortalSignIn`/`@SystemSignIn` door is now under a prefix (18 doors, including callback, forgot, reset, activate). `POST /api/public/invitations/:token/accept` (an `@OpenRead` token door, named in round 1) is still outside `SIGN_IN_PATHS` (waf.ts:46) and outside the scan. | Minor, still open |
| R1 | **Not changed.** A staging ARN in account 999999999999 builds; `edgeFindings` and every guard pass | Minor, still open |
| P6 | **Not changed.** `aws:SourceAccount` only, no `aws:SourceArn` (waf.ts:87–90) | Minor, still open (Unconfirmed shape) |

### New code, attacked
| # | Attempt | Result | Sev |
|---|---|---|---|
| N1 | Door scan (test/waf.test.ts, the `@Controller`/route loop) with sample sources: the sign-in decorator on its own line above `@Post`; `@Post` above with the decorator below; `@Post('x')` in single quotes; `@Post()` with no path; `@PortalSignIn` on the class | **Not seen as a door in any of these** (0 doors, so the outside list is empty). The only safety net is the `>= 15` floor, and 18 doors exist today, so up to 3 can be lost silently. `@Controller({ path: "api/public/y" })` after a covered controller in the same file **inherits that controller's path**, so the door is reported as `/api/portal/session/door` and passes. A lone `@Controller()` fails the test (it is reported outside), which is safe. | Minor |
| N2 | `xr-staging-waf` emptied (no ACL, no logging), or removed from the stack list | `wafAppFindings` = `[]` and every whole-app guard = 0. It only checks stacks that already hold `AWS::WAFv2::*` resources, and never requires one WAF stack for each edge home stack. Today the per-stage `wafFindings` test in waf.test.ts catches it ("0 web ACLs", or a crash on the missing stack); `edge.test.ts`'s whole-app test alone does not. | Minor |
| N3 | `RedactedFields` wrapped in `Fn::If` (not an array) | `wafFindings` **throws** `TypeError: … .map is not a function` (checks.ts:718) instead of returning words. The test goes red, so the change cannot merge, but the reason is not given in words. | Minor |
| N4 | Credential-header scan regex (`x-…(session\|token\|auth\|key)…`, quoted literals only) | Today it finds `x-staff-session` and `x-support-session` (both redacted); the app's other request headers (`x-actor`, `x-request-id`, `x-xr-background`, `if-match`, `tus-resumable`) are not credentials. It would miss a future header named `…-secret`, `…-signature`, `…-csrf` or `…-password`, one without the `x-` prefix, or one built in a template literal or by concatenation. | Minor |

### Held (round 2)
* `withoutWebAcl`: it strips only a plain-string `WebACLId` that matches a stage's ARN pattern on an `AWS::CloudFront::Distribution`. Written as `Fn::Join`, the same ARN is scanned and caught (`names region us-east-1`). An `Fn::ImportValue` or parameter is caught by `opaque`. A classic-WAF UUID, or the other stage's ARN, passes the region guard (it names no region), and `edgeFindings` catches it (`is not this stage's web ACL ARN`). With `REGION_ALLOW` set to `types: []`, no type is allowed us-east-1 as a whole.
* `wafLogBucket`/`wafLogStackOnly`: the exact name together with a stack holding only a bucket and its policy is required. A copy of the logs stack under another name passes, but it is in ca-central-1 and its bucket name clashes with the real one at deploy (no residency path). A logs-stack policy pointed at a foreign bucket: `may only deny` plus `no policy refusing plain HTTP`. The logs stack moved to us-east-1: 3 findings.
* `wafAppFindings`: a nested `AWS::CloudFormation::Stack` in the WAF stack is caught three ways. A logging config in the home stack (its ARN region built with `Fn::Select`/`Fn::Split`) is caught by both guards.
* Rule order: a missing `Priority` gives NaN, which is a finding. Priorities as strings (`"0"`…) pass and keep the order. `0` and `"0"`, or a negative priority, are not flagged, but AWS refuses them at deploy (no bypass).
* `WAF_BAR`: the bar is now independent of waf.ts. The pin test fails if waf.ts loosens a value; a tighter limit passes, as the comment says.
* Note: the WAF log keeps URI paths with tokens (`/api/portal/password/reset/:firmKey/:token`, invitation links). The CloudFront and load-balancer logs already hold these, in the same kind of 90-day bucket, so this is not a new exposure and not a finding.

Verdict round 2: all five round-1 Majors (A1, A2/A2c, W1, B1) and the Minors W2, W3, L1 and R2 are now caught. Open: Minors S1 (the public invitation door), R1, P6, and the new N1–N4. No Blocker and no Major.

Breaker: Approve 3f1d54abfff3dab2bd4bc10072ec8764574ef759
