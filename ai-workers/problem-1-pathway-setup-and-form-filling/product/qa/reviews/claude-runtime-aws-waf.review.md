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

# Round 2 (diff only)

Reviewed commit: `3f1d54abfff3dab2bd4bc10072ec8764574ef759`. Read only `git diff babe9d5de6..3f1d54abf` (REVIEW.md §6, P-277). Infrastructure (AWS CDK, synth only), so there is no screen or journey and no journey score.

**1 Important, 2 Nit, 0 Pre-existing**

## Evidence run
* `cd ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/deploy/cdk && npm test`: **exit 0, 291 tests, 291 pass, 0 fail** (about 52 s).
* Probe (a scratch test, removed afterwards; nothing committed): I built the **non-edge** app (`buildApp()`) and added a stack `xr-extra` in us-east-1. It held a `WebACL` and a `LoggingConfiguration` writing to `arn:aws:logs:us-east-1:…:log-group:aws-waf-logs-x`.
  * `regionFindings(…, REGION_ALLOW)`, `typeFindings`, `resourcePolicyFindings` and `bypassFindings` returned `[]`.
  * `wafAppFindings` returned `xr-extra: AWS WAF resources outside a stage's xr-<stage>-waf stack`.
* The same probe ran the door scan's line logic on a door whose `@PortalSignIn(…)` sits on the line after its `@Post(…)`: **0 doors found**.

## Round 1 findings
* **R1-1 (Important, credential headers in the WAF log): fixed, root cause.**
  * `REDACTED_HEADERS` now adds `x-staff-session`, `x-support-session` and `x-api-key` (waf.ts:59).
  * `wafFindings` requires every header in `WAF_BAR.redactedHeaders` (checks.ts:717). A planted template without `x-staff-session` is caught (waf.test.ts:100).
  * A source scan of api/src and web/src for `x-…session|token|auth|key` headers requires each one to be redacted.
  * I listed every `x-` header in both trees. The only other credential-like ones are webhook signatures (`x-hub-signature-256`, `x-boldsign-signature`). Each is an HMAC over one payload, not a reusable credential.
* **R1-2 (Important, the check read waf.ts's constants): fixed.**
  * checks.ts no longer imports the limits, paths, counted rules or headers from waf.ts. It holds its own literal `WAF_BAR` (checks.ts:641).
  * waf.test.ts pins waf.ts to the bar: an exact set for the counted rules, headers and paths, and ceilings for the limits.
  * New planted cases cover the hooks limit at 301 and a counted rule renamed to `CrossSiteScripting_BODY`.
* **R1-3 (Nit, rule order): fixed.** `rateLast < groupFirst` (checks.ts:701-703), with the planted case "runs before a rate rule".
* **R1-4 (Nit, runbook): fixed.** RUNBOOK-deploy.md now has an "AWS WAF in edge mode" paragraph with the fifth value and the order.
* **R1-5 (Nit, bucket by name) and break B1: fixed.**
  * `wafLogBucket` matches the whole `Fn::Join` name exactly.
  * `wafLogStackOnly` admits the WAF-log branch only in a stack holding exactly one bucket and one policy, and `wafLogDelivery` requires the same.
  * A home data bucket given that name keeps its data rules (tested).
  * This fails safe: an extra resource in the log stack sends the bucket back to the data-bucket rules, which it fails.
* **Break A2: fixed.**
  * The us-east-1 allowance now has `types: []`. `withoutWebAcl` drops only a distribution's `WebACLId`, and only when it is a plain string matching a stage's anchored `webAclArnPattern`. The rest of the distribution is scanned as before.
  * Planted us-east-1 origin, Lambda@Edge and foreign-ACL values are caught.
  * In an edge stack, a stage's ARN on the wrong stage is still caught by `edgeFindings`.
* **Break W1: fixed.** `wafFindings` refuses `Conditions`, `Transform` and `Mappings` sections and any resource `Condition`. `wafAppFindings` does the same for the log stack.
* **Break A1: fixed in edge mode only.** See finding R2-1.
* **wafAppFindings and stack names:**
  * It selects stacks by resource type (`AWS::WAFv2::*`), not by name. So WAF types in a stack with any other name are flagged (probe above).
  * WAF Classic or Regional types in a us-east-1 stack fall outside `WAF_STACK_TYPES` and are refused by the region guard's `stackTypes` rule.
* **R2 (`xr:wafMode` outside edge mode): fixed** (app.ts:24, tested).

## Findings

**R2-1. Important: the break A1 fix is wired only into the edge app (data-residency guard gap; fix covers the symptom, not the root cause).**
* **Where:**
  * `deploy/cdk/lib/checks.ts:22`: the us-east-1 `REGION_ALLOW` entry, which applies in every mode.
  * `deploy/cdk/test/edge.test.ts:56`: the only whole-app call of `wafAppFindings`.
  * The README's "Guards" line says "`wafAppFindings` runs over every stack".
* **The bug:** in domain (non-edge) mode, no test runs `wafAppFindings`. `service.test.ts:357` runs the whole-app guards without it, and waf.test.ts's non-edge check looks only for stack names containing `-waf`. The region guard still lets any us-east-1 stack hold `WAFv2::WebACL` and `LoggingConfiguration`. So a stack with another name that logs viewers' addresses to us-east-1 passes every guard (probe above). That is break A1, still open in the other mode.
* **Fix (failing test first), either of:**
  * Add `...wafAppFindings(nd, "count")` to the non-edge whole-app guard (`service.test.ts:357`, or the estate whole-app test), with the `xr-extra` plant from waf.test.ts:439 also run against `buildApp()`'s stacks.
  * Or limit the us-east-1 allowance to stacks named `xr-(staging|production)-waf`, inside `regionFindings`.

**R2-2. Nit: the source scans are bound to one line and to two quote styles (test scan too narrow).**
* **Where:** `deploy/cdk/test/waf.test.ts:147` and `:160`.
* **The door scan:** it counts a door only when the route decorator and `@StaffSignIn` / `@PortalSignIn` / `@SystemSignIn` sit on the **same line** (probe: a two-line door gives 0).
  * It also misses a class-level sign-in decorator. Nest reads these from the class as well (`getAllAndOverride(…, [handler, class])`, api/src/core.ts:139).
  * It misses `@Controller('…')` in single quotes and `@Controller({ path })`.
  * Every door is one-line today, and the `>= 15` floor would not notice one more door being missed.
* **The header scan:** it matches only `"…"` and `'…'`, so a header written in backticks is not seen (`x-staff-session` appears 8 times in backticks today; it is caught only through its double-quoted uses).
* **Fix:** for doors, gather each method's decorator block (the lines from one member to the next) and apply class-level marks to every route in that class. For headers, add the backtick to the quote class.

**R2-3. Nit: `/api/public/invitations/:token/accept` is outside the sign-in prefixes (README wording).**
* This door (`api/src/platform/identity/session/routes.ts:107`) is `@OpenRead`, not a sign-in decorator, so the scan is right not to list it. But the README's list of doors ("the client portal's password, forgot-password and invitation doors; our staff's invitations") reads as if firm staff invitations are covered. Breaker S1 named this door.
* **Fix:** in waf.ts:41-45 and the README, name it as not rate-limited and say why (a single-use token), or add `/api/public/invitations/` to both `SIGN_IN_PATHS` and `WAF_BAR`.

## Questions (left-out work, P-582)
* The wider `/api/platform/session/` prefix now also counts staff `refresh` and `end` against 100 per 5 minutes per address. In block mode a shared office address could reach that limit. The README names the count week as the control. Keep that step before `xr:wafMode=block`.
* Breaker minors not answered in this diff, for the Lead to row or close:
  * L1 is answered by `wafAppFindings`.
  * R1: an ACL ARN from another account passes the 12-digit pattern.
  * P6: no `aws:SourceArn` condition; still Unconfirmed.

## Verdict
Round 2 is the last round (REVIEW.md §6). One Important (R2-1) is still open, so the verdict is Block, and the tech lead decides: a fix with a `Lead allows round 3:` line, or a fresh reviewer.

Reviewer: Block 3f1d54abfff3dab2bd4bc10072ec8764574ef759

To fix: R2-1 (run `wafAppFindings` over the non-edge app as well, or limit the us-east-1 allowance to `xr-<stage>-waf` stacks, with the stray-stack plant as the failing test).

## Fresh reviewer (whole head)
Head `277b855d8306d5db33cd7966d2b573d767c23427`, whole diff `git diff origin/main...277b855d8` (REVIEW.md §6: the two rounds are used, so this is a fresh context with no earlier round). I formed this view before reading the rounds above and compared afterwards. Neither Important below was raised in rounds 1–2 or the break report.

**2 Important, 1 Nit, 0 Pre-existing**

Commands, in `prototype/studio/deploy/cdk`:
* `npm test`: **exit 0** (292 tests, 292 pass, 0 fail).
* `npm run synth`: **exit 0**.

Journey test (journey-test skill, reviewer role): **not applicable, no score.** This is infrastructure only (CDK synth, no UI, no running app). No screen and no port is involved.

What holds (checked, not findings):
* The Done-when line is met. Synth holds one web ACL per stage, scope CLOUDFRONT, in us-east-1, with the three managed groups and the two rate rules. The distribution carries it as `WebACLId` (edge.ts:120; `edgeFindings` service-checks.ts:701-703).
* `wafFindings` fails when any group or rate rule is removed (waf.test.ts:63-90), and it uses its own bar (`WAF_REQUIRED_GROUPS`, `WAF_BAR`), not waf.ts's values.
* The webhook rule counts in both modes. The managed groups are scoped off `/api/hooks/`.
* The log goes to the stage's ca-central-1 bucket (`wafAppFindings`).
* Round 2's open R2-1 is fixed: `stackNames` sits on the us-east-1 allowance (checks.ts:24), and a stray us-east-1 stack is refused in every mode (waf.test.ts:222-232).
* Edge mode without an ARN builds no home stack, so no distribution goes out without its ACL.

### F-1 Important: sampled requests keep full, unredacted requests (session tokens, viewers' addresses) in us-east-1, and the check requires them
* **Where:**
  * waf.ts:65 (`sampledRequestsEnabled: true` on the ACL and every rule).
  * checks.ts:660 and checks.ts:708 make "sampled requests off" a finding, so the guard *enforces* the leak.
  * The claim is wrong in waf.ts:5-7, checks.ts:19 ("The ACL holds rules, not data") and README.md:117 ("It holds rules, never data").
  * waf.ts:57-60 and README.md:122 ("every credential header redacted") are defeated by sampling.
* **Evidence:** from the pinned aws-cdk-lib 2.278.0, `node_modules/aws-cdk-lib/aws-wafv2/lib/wafv2.generated.d.ts`:
  * :7110: `sampledRequestsEnabled` makes AWS WAF "store a sampling of the web requests that match the rules … view the sampled requests through the AWS WAF console".
  * :7116: "Request sampling doesn't provide a field redaction option, and any field redaction that you specify in your logging configuration doesn't affect sampling."
  * :597 says the same from the logging side.
* **Effect:** a CLOUDFRONT web ACL lives in us-east-1. Its samples therefore hold viewers' addresses (personal data, SA-8-30, as waf.ts:4 itself says) and the `authorization`, `cookie`, `x-staff-session` and `x-support-session` headers, unredacted, outside Canada. This breaks the row's constraint "data must stay in Canada" and the redaction promise.
* **Bug class:** data residency, secret in logs, guard enforces the wrong value.
* **Fix:**
  * Set `sampledRequestsEnabled: false` in `visibility()` (keep CloudWatch metrics: they hold counts only).
  * Invert checks.ts:660 and :708 to require `SampledRequestsEnabled === false`.
  * Add a planted `true` (ACL-level and one rule) that `wafFindings` must catch.
  * Correct the "holds rules, never data" wording.
  * `DataProtectionConfig` is not a substitute: the samples would still sit in us-east-1.

### F-2 Important: block mode silently reverts to count on any later deploy that omits `-c xr:wafMode=block`
* **Where:**
  * app.ts:26 (`xr:wafMode ?? "count"`, one global default).
  * app.ts:33 (`xr-<stage>` depends on `xr-<stage>-waf`).
  * README.md:123 step (4) and RUNBOOK-deploy.md:62 ("`-c xr:wafMode=block` comes after the count week").
* **Effect:**
  * `cdk deploy xr-<stage>` deploys the stacks it depends on unless `--exclusively` is passed. Any later home-stack deploy (a task count, a secret, an SES change) therefore redeploys the web ACL.
  * Without the flag, that redeploy puts every rule back in count, with no error or warning. Sign-in rate limiting and the managed groups are switched off silently.
  * RUNBOOK-deploy.md:60 already lists the values "every production deploy carries". This PR adds `xr:webAclArn` to that list (and that one fails safe), but not `xr:wafMode`, which fails open.
* **Bug class:** silent security downgrade, missing runbook step.
* **Fix (either one):**
  * Say in README "AWS WAF" and RUNBOOK-deploy.md:62: "once a stage is in block mode, every `cdk deploy` of `xr-<stage>` or `xr-<stage>-waf` carries `-c xr:wafMode=block`; without it the ACL goes back to count".
  * Better: a per-stage key `xr:wafMode:<stage>`, so a staging deploy cannot change production's mode, and the runbook line above.

### N-1 Nit: README's rule list names fewer doors than the rule covers
* **Where:** README.md:118, rule (1), names only "the staff password, code and passkey doors or the client portal's password door".
* **The rule covers seven prefixes:** the system doors, both invitation prefixes and the public invitation link (waf.ts:47; README.md:121 lists them).
* **Fix:** say "the sign-in doors (below)".
* **Bug class:** doc drift.

### Questions (left-out work, P-582)
* Earlier breaker minors R1 and P6 are still open as the earlier round listed them: an ACL ARN from another account, and no `aws:SourceArn` on log delivery. No new finding.
* Teaching the deploy workflow to run `cdk deploy` (named in the PR body) is a founder-merged pipeline row.
* Cross-region S3 logging for a CLOUDFRONT ACL stays Unconfirmed until the first deploy's log objects arrive. If AWS refuses it, the deploy fails loudly, which is acceptable.

Fresh reviewer: Changes 277b855d8306d5db33cd7966d2b573d767c23427

To fix: F-1 (sampling off, check inverted, planted test) and F-2 (the block-mode persistence line, or a per-stage mode).

## Fresh reviewer 2 (whole head)
Head `fc3014c240bebdb983439dbe6a87538344cd46b9`, whole diff `git diff origin/main...fc3014c24` (REVIEW.md §6: a fresh context with no earlier round on this PR). I formed this view from the code first, then compared it with the sections above.

**0 Important, 1 Nit, 1 Pre-existing**

Commands, in `prototype/studio/deploy/cdk`:
* `npm test`: **exit 0** (293 tests, 293 pass, 0 fail).
* `npm run synth`: **exit 0** (default mode, no WAF stacks, as designed).
* An extra edge-mode synth (`CDK_CONTEXT_JSON` with `xr:edge=cloudfront`, `xr:wafMode:staging=block` and a Sample `xr:webAclArn:staging`, output in the scratchpad) gave **exit 0**. It produced `xr-staging-waf` (us-east-1) with one `AWS::WAFv2::WebACL` and one `LoggingConfiguration`, and `xr-staging-waf-logs` (ca-central-1). The rules in order: `xr-sign-in-rate` Block, `xr-hooks-rate` Count, then the three AWS managed groups with override None. `SampledRequestsEnabled` is false. The `xr-staging` distribution's `WebACLId` is the ARN given.

Journey test (journey-test skill, reviewer role): **not applicable, no score.** This change is infrastructure only (CDK synth): it has no screen and no running app, and no port is used.

What holds (checked, not findings):
* **The Done-when line is met.** Synth holds one web ACL per stage on the distribution, with the three managed groups and the two rate rules. `wafFindings` (lib/checks.ts) fails when any of them is removed (test/waf.test.ts:63-90), and it checks against its own bar (`WAF_REQUIRED_GROUPS`, `WAF_BAR`), not against waf.ts's values. The WAF log goes to the stage's ca-central-1 bucket (`wafAppFindings`).
* **Stripe's webhook senders are never blocked.**
  * `xr-hooks-rate` counts in both modes (waf.ts:129), and the check pins that.
  * The managed groups are scoped off `/api/hooks/` (waf.ts:111).
  * Every route under `/api/hooks/` is a signature-checked webhook: `stripe`, `stripe-connect` and `signing/:provider`.
* **The sign-in doors.** The door scan (waf.test.ts:139) finds every door the API marks with `@StaffSignIn`, `@PortalSignIn` or `@SystemSignIn` under `SIGN_IN_PATHS`. The `LOWERCASE` transform matches the case-insensitive routing Express uses by default.
* **The region guard.** A us-east-1 stack is allowed only under the name `xr-<stage>-waf` and only with the two WAF types. us-east-1 may appear on a distribution only in `WebACLId`, and only as a stage's own ACL ARN (checks.ts:24, `withoutWebAcl`).
* **No unapproved new spend in the pipeline (rule 80).** Nothing is deployed, the production hold and the founder's cost yes stand, and no workflow uses the new context keys.

Earlier fresh-reviewer findings, checked against this head:
* **F-1 (sampled requests in us-east-1): fixed at the root.**
  * `visibility()` sets `sampledRequestsEnabled: false` for the ACL and every rule (waf.ts:70).
  * The check now requires false (checks.ts:662 for the ACL, :711 for each rule).
  * Planted `true` and missing values are caught, at ACL level and for one rule in each mode (waf.test.ts:221-224).
  * The wording is corrected (checks.ts:19, README "AWS WAF" first bullet).
* **F-2 (block mode falling back to count): fixed at the root.**
  * The mode is now per stage (`xr:wafMode:<stage>`), required, with no default (app.ts:23-27). Without it, the stage's WAF stack and home stack are not built, so a deploy stops ("no stack matches") instead of downgrading.
  * An unscoped `xr:wafMode` is refused, and so is any mode outside edge mode.
  * Tests: waf.test.ts:239-253, including a mixed staging-block / production-count build.
  * RUNBOOK-deploy.md:62 and README step (4) say that every deploy carries the stage's current mode.
* **N-1: fixed.** The README rule list now says "the sign-in doors (below)".

### N-1 Nit: "holds rules and counts, not requests" leaves out the rate-limited address list kept in us-east-1
* **Where:** lib/checks.ts:19 and README.md:117 ("It holds rules and request counts").
* **The gap:** the two per-IP rate rules make AWS WAF keep the viewer addresses it is currently rate-limiting. aws-cdk-lib 2.278.0, `wafv2.generated.d.ts:1334`: "you can retrieve the list of IP addresses that AWS WAF is currently rate limiting for a rule through the API call `GetRateBasedStatementManagedKeys`". That list is held with the CLOUDFRONT ACL in us-east-1. It is short-lived personal data (SA-8-30), and the row's per-IP rate rules make it unavoidable, so it does not block this change.
* **Fix:** name it in the README "AWS WAF" bullet as "Unconfirmed: no counsel", next to the other residency notes, so the founder sees it.
* **Bug class:** incomplete residency claim.

### P-1 Pre-existing: one-time tokens in URL paths reach the edge logs
* **Where:** api/src/platform/client-identity/password.ts:265 and :268 (`/api/portal/password/reset/:firmKey/:token`), and the staff invitation link `/api/public/invitations/:token`.
* **The gap:** these tokens are part of the URL path. CloudFront's access log already records that path (lib/edge.ts:119, on main). The WAF log now records the same `uri` in the same account, in ca-central-1, for the same 90 days.
* **Why this change cannot fix it:** WAF can only redact the whole `UriPath`, and that would make the count week's log useless.
* **Root fix (a later row):** take the tokens out of the path, for example in a fragment or a POST body.
* **Bug class:** secret in URL.

### Questions (left-out work, P-582)
* The open questions listed above are unchanged: an ACL ARN from another account, no `aws:SourceArn` on log delivery, the deploy workflow running `cdk deploy`, and cross-region S3 logging for a CLOUDFRONT ACL (Unconfirmed until the first deploy). I raise nothing new on them.
* Stripe's published IP list, which would allow switching `xr-hooks-rate` to block, is a later row once the list is read and cited (waf.ts:15-19).
* P-1 above needs its own row.

Fresh reviewer: Approve fc3014c240bebdb983439dbe6a87538344cd46b9

## Round: RUNBOOK staged commands (tech lead on #7026), diff-only
* On 754a73b: **Changes**, 2 Important (`$EDGE` undefined and not word-split in zsh; the count-week rule "no counted match" could never be met and contradicted the README), 4 Nits (burst proof could lock out real users; placeholder ARN wording; edge mode must already be on; `npm ci` first). All fixed in 24554dc5dab9a03125f97a8275adc3445c5473a1.
* On 24554dc: **Approve**, 0 Important. Nits left for the person running it, not fixed (would move the head): spread the burst over the minute and keep sending within 5 minutes until 403s appear (WAF's rate rule acts after a delay); replace both `<…>` placeholders in the `EDGE=(…)` line before running it (a left `<` reads as a redirect and fails, safely).

## Round: gates eslint fix, diff-only
* `gates` on 9d18337: 5 no-unused-vars beyond the baseline (4 from this PR, 1 the baselined `_` at lib/checks.ts:100 pushed over its file count). Fixed in 6d40151; local eslint deploy/cdk clean, cdk npm test 293 pass. Fresh reviewer: **Approve** 6d40151f197eedbb650fcbda654f30eb7eb793e1, no findings.
