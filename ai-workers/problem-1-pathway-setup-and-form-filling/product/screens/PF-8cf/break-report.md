# PF-8cf part 1: break report, round 1

Branch `claude/quirky-curie-ul4h6m`, head 8c6a04fd0. This is synth only, with no account. Each attack is a node script that builds the edge app (`buildApp` with `xr:domain=none xr:edge=cloudfront xr:cfPrefixList=pl-38a64351`), edits a clone of `xr-production`'s template, and runs `edgeFindings(t, PL)` plus every estate guard that `test/edge.test.ts` runs. On this head `npm test` gives 165 pass and 0 fail. The paths below are under `prototype/studio/deploy/cdk/`. Common setup: `t = clone(xr-production template)`. `LbSg` is `AppLbSg4B09523E`, `Lb` is `AppLb1EBAC9E2`, and `Cond = {Always: {"Fn::Equals": ["a","a"]}}`.

## Major

**M1. The load balancer's security group list is read only through `refId`. A group that is not a resource in the template is invisible (origin lock).** `lib/service-checks.ts:494` keeps `refId` of each `SecurityGroups` entry. A literal id or an `Fn::ImportValue` maps to `undefined`, and nothing refuses it.
- What I did: `t.Resources[Lb].Properties.SecurityGroups.push("sg-0123456789abcdef0")`, and separately `.push({"Fn::ImportValue": "open-sg"})`. In CDK this is `lb.addSecurityGroup(ec2.SecurityGroup.fromSecurityGroupId(...))`.
- Expected: a finding, because a group that is not in the template could admit 0.0.0.0/0 on 80.
- Actual: `edgeFindings` returns `[]`. `exposureFindings` has the same blind spot, but that part is older code.
- The check should: refuse any `SecurityGroups` entry that is not a `Ref` or `Fn::GetAtt [<id>, "GroupId"]` to an `AWS::EC2::SecurityGroup` of this template. In edge mode, require exactly one such group.

**M2. A separate `SecurityGroupIngress` whose `GroupId` is not in the `{Ref}` or `{"Fn::GetAtt": [id, attr]}` array form is skipped (origin lock).** `lib/service-checks.ts:497` keeps only the ingress resources where `refId(GroupId)` is one of the load balancer's groups. `Fn::Sub` is valid CloudFormation.
- What I did: added two resources: `{Type: "AWS::EC2::SecurityGroupIngress", Properties: {GroupId: {"Fn::Sub": "${AppLbSg4B09523E.GroupId}"}, IpProtocol: "tcp", FromPort: 80, ToPort: 80, CidrIp: "0.0.0.0/1"}}`, and the same with `128.0.0.0/1`. The string form `{"Fn::GetAtt": "AppLbSg4B09523E.GroupId"}` has the same result.
- Expected: findings, because the two rules together open the load balancer to the whole IPv4 internet with no prefix list.
- Actual: `edgeFindings` returns `[]`, and every estate guard returns `[]`. `exposureFindings` matches only the exact `0.0.0.0/0` and `::/0` strings.
- The check should:
  - Refuse any `AWS::EC2::SecurityGroupIngress` whose `GroupId` it cannot resolve to a template group.
  - Count a rule toward the load balancer only after resolving it, and treat an unresolved rule as a finding, not as "not ours".
  - In `exposureFindings`, treat any CIDR other than a /32 as open, or at least any prefix shorter than /8.

**M3. A list property written as `Fn::If` is read as an empty list (fail-open).** The `arr()` helper (`lib/service-checks.ts:12`) turns any value that is not an array into `[]`. CloudFormation accepts a whole list given as `{"Fn::If": [cond, [...], {"Ref": "AWS::NoValue"}]}`. Three cases:
- **(a) Origin lock.** What I did: added `t.Conditions = Cond` and set `t.Resources[LbSg].Properties.SecurityGroupIngress = {"Fn::If": ["Always", [{IpProtocol: "-1", CidrIp: "0.0.0.0/0"}], {Ref: "AWS::NoValue"}]}`. The real prefix-list rule stays as its own resource, so the "exactly one prefix rule" count still passes. Result: `edgeFindings` returns `[]`. `exposureFindings` uses the same `arr()` and also misses it.
- **(b) Cache.** What I did: set `DistributionConfig.CustomErrorResponses = {"Fn::If": ["Always", [{ErrorCode: 404, ResponseCode: 200, ResponsePagePath: "/index.html", ErrorCachingMinTTL: 300}], {Ref: "AWS::NoValue"}]}`. Result: `[]` (line 545 calls `arr(...).length`). This caches the SPA's fallback page at the edge in place of the app's 404, for /api too. The plain-array form of the same plant is caught.
- **(c) Smaller misses of the same kind.** `LoadBalancerAttributes` as `Fn::If` with `idle_timeout` 4000 is missed, because line 503 then assumes 60 and the keep-alive comparison passes. `Restrictions` as `Fn::If` with a CA whitelist is also missed.
- The check should: refuse any intrinsic (an object with an `Fn::` or `Condition` key) where a list or an object it must read is expected. Or refuse a template with a `Conditions` section in the estate stacks, like the "cannot be read" rule `checks.ts` already has for IAM `Policies`. Apply this to `edgeFindings` and `exposureFindings`.

## Minor

- **m1. Rule priorities are not read.** What I did: swapped the priorities, so `OldTlsRule` is 1 and `StudioRule` is 2. Expected: a finding, because the 426 rule needs only the origin header, so every request through CloudFront would get 426, an outage. Actual: `[]`. The check should require the forward rule's `Priority` to be lower than the 426 rule's. This is not a security leak, and the AWS proof would show it.
- **m2. `/assets/*` reads only `MinTTL`.** What I did: set the cache policy's `DefaultTTL` to 86400, and separately to 31536000. Actual: `[]`. If the origin answers a missing asset without `Cache-Control`, CloudFront caches the fallback for `DefaultTTL`. Only part 2's `no-store` prevents that. The check should also require `DefaultTTL` 0, which is today's value, so the edge never caches what the app did not mark.
- **m3. Paid and code-running features are read only on the default behaviour** (line 548). These plants all return `[]`:
  - On `/assets/*`: `FunctionAssociations`, `LambdaFunctionAssociations` and `RealtimeLogConfigArn`.
  - On the origin: `OriginShield: {Enabled: true}`, which is paid, and the row says "no Origin Shield".
  - On the distribution: `ContinuousDeploymentPolicyId`.
  - On the origin: `OriginPath: "/api"`, which would send every path under /api.

  The check should loop the feature list over every behaviour and refuse those origin and distribution keys.
- **m4. The new types are allowed in every mode, with no guard outside edge mode.** `lib/checks.ts:525` adds `AWS::CloudFront::Distribution` and the three policy types to the global `ESTATE_TYPES`. What I did: planted in domain-mode `xr-production` a distribution on the load balancer with `CachingOptimized` on the default behaviour, `allow-all` and `PriceClass_All`. Expected: a finding. Actual: every domain-mode guard returns `[]`. Today only the hash pin in `edge.test.ts` would catch it, and that pin is re-recorded whenever domain mode changes. The check should refuse a CloudFront type unless the stack is in edge mode, for example "no distribution unless `edgeFindings` runs". A planted domain-mode `ListenerRule` that forwards plain HTTP is already caught by `listenerFindings`.
- **m5. The X-Forwarded-For settings part 2 relies on are not pinned.** What I did: set the load balancer attribute `routing.http.xff_header_processing.mode=preserve`, and separately `routing.http.xff_client_port.enabled=true`. Actual: `[]`. With `preserve`, the load balancer stops appending the edge hop. Part 2's "second-to-last hop" would then be the address the viewer forged. With the client port enabled, the hop becomes `ip:port`. The check should require both attributes to be absent or at their defaults (`append` and `false`). This is on the edge of scope (c), and it becomes Major when part 2 lands unless part 2 pins it.
- **m6. "Production with `xr:domain=none` and no `xr:edge` is refused in words" holds only at the `AppService` constructor.** That is how the test does it (`edge.test.ts`, the "modes" test). Through `buildApp` or `cdk`, `{xr:domain: none, xr:certArn: ARN}` builds production in domain mode without a word: one issued certificate, no self-signed certificate (`lib/estate.ts:127`, older behaviour). It is safe, because the self-signed certificate never serves production, but it is not the refusal the done-when names. The check should either refuse that combination in words or reword the done-when.
- **m7. `xr:cfPrefixList` is checked for shape only.** A valid-looking id of a customer-managed list, for example one holding 0.0.0.0/0, passes synth and `edgeFindings`, because the test passes the same id it expects. Synth cannot see this. RUNBOOK §2 should check the id's name with `describe-managed-prefix-lists` before deploying. That is the same read the row already names, plus a recorded exit code.

## What held

- **Origin lock:**
  - Planted ingress on the load balancer's group is caught when written as a `GetAtt` array: 0.0.0.0/0 or ::/0 on any port, `IpProtocol -1`, protocol `"6"` (a false refusal, which is acceptable), a second prefix list, a duplicate rule, and a second group in the template with inline 0.0.0.0/0.
  - A 443 or second listener, a listener on another load balancer, and a rule on another listener are caught.
  - A forward default action is caught.
  - On the header: a forward rule without the header, with a guessed value, with the value plus `"*"`, or with a third condition is caught. So is a 426 rule that needs anything else, a second forward rule, and a redirect rule.
  - A lower-case header name passes, which is correct: the load balancer ignores header-name case.
  - The value is the stack id's GUID. It holds no wildcard characters and is not guessable from outside the account. CloudFront overwrites a viewer's own `X-Origin-Verify`.
  - Dualstack does not open IPv6, because the only rule is the IPv4 prefix list.
- **Cache:**
  - `CachingOptimized` on the default behaviour, a cached `/api/*` behaviour, `/assets*`, and a policy dropping Host, cookies or `CloudFront-Viewer-TLS` (including the managed AllViewer id) are all caught.
  - A second origin, an origin on another host, `https-only`, and an `/assets/*` `MinTTL` of 1 or more are caught.
  - Legacy `ForwardedValues` and `MinTTL` on the default behaviour are caught.
  - A plain-array `CustomErrorResponses`, including one with only `ErrorCachingMinTTL`, is caught.
  - Cookies are set only on /api paths, which are not cached.
- **Old TLS:** the forward rule's `TLSv1.2*`/`TLSv1.3*` set is compared exactly (`TLSv1*` is caught). A missing 426 rule is caught. An HTTP viewer is redirected by CloudFront before it reaches the origin.
- **Logs exception (e):**
  - A data bucket cannot pose as the log bucket without breaking another check. `PLATFORM_FILES_BUCKET` pointed at the log bucket is caught by `filesTaskFindings`, which pins the `DocumentsBucket` id and its KMS key.
  - A task-role grant on the log bucket is caught by the files grants and the bypass check.
  - A documents bucket named as the log target loses the exception.
  - A 90-day rule narrowed to a prefix, versioning, KMS, `BucketOwnerEnforced`, public ACLs and 30-day expiry are caught.
- **Context guards (f):**
  - With `xr:certArn` empty or real, `xr:edge` set to `null`, `false`, `0`, `"cloudfront "` or `"CloudFront"`, `xr:domain=None`, or `xr:edge` without `none`, synth is refused in words.
  - With edge and `serviceTasks=0`, production still synthesizes with no certificate.
  - No combination I tried makes production serve the self-signed certificate or run with no edge and no domain.
- **Shapes (g):**
  - `Fn::If` on `DefaultCacheBehavior`, `CacheBehaviors`, `Origins`, `OriginCustomHeaders`, listener `DefaultActions` or rule `Conditions`, and on the default behaviour's features, gives a finding. These fail closed.
  - Empty `Aliases`, `CNAMEs` and every `ViewerCertificate` variant other than `{CloudFrontDefaultCertificate: true}` are caught. That includes the default certificate with `MinimumProtocolVersion`, a false refusal, which is acceptable.
  - CloudFormation's schema rejects lower-case keys and single objects in place of lists, so those are not attack paths.

Breaker: 3 Major

## Round 2 (head edf292aba, diff only)

**Method:** I re-ran round 1's plants on a detached worktree at edf292aba, then added new plants aimed at the new checks. `npm test` gives 173 pass and 0 fail.

**Fixed (each plant now gives a finding):**
- M1: a literal `sg-` id, an import, or a second group in the stack.
- M2: a group id written with `Fn::Sub` or as a `GetAtt` string.
- M3: a `Conditions` section, `Fn::If` on ingress, `CustomErrorResponses` or attributes, and `Restrictions`.
- m1: rule priorities in the wrong order.
- m2: an `/assets/*` default TTL above 0, and legacy settings on `/assets/*`.
- m3: Function, Lambda@Edge, real-time logs and field-level encryption on any behaviour; Origin Shield, `OriginPath`, `ContinuousDeploymentPolicyId`.
- m4: `noEdgeFindings` catches a distribution planted in a domain stack.
- m5: X-Forwarded-For set to `preserve`, and the client port turned on.
- m6 and m7 are now written in the README and RUNBOOK.

**Major**
- **R2-M1. `Fn::Transform` and a top-level `Transform` are not refused, so CloudFormation can rewrite the template at deploy time and the check never sees the result.** The new intrinsic block (`service-checks.ts`, step (0)) lists only `Fn::If`, `Fn::Sub`, `Fn::ImportValue` and `Fn::FindInMap`. `AWS::Include` is provided by AWS and pulls properties from an S3 object while a change set is created, which is how CDK deploys.
  - What I did: `Object.assign(t.Resources.AppLbSg4B09523E.Properties, {"Fn::Transform": {Name: "AWS::Include", Parameters: {Location: "s3://some-bucket/open-ingress.yaml"}}})`. The S3 snippet would carry `SecurityGroupIngress` 0.0.0.0/0.
  - Expected: a finding. Actual: `edgeFindings`, `exposureFindings`, the type, bypass, resource-policy, region and bucket guards all return `[]`.
  - The same `Fn::Transform` inside `DistributionConfig` (it could add `CustomErrorResponses` or a caching behaviour) or inside the listener's Properties: also `[]`.
  - `t.Transform = ["OpenEverything"]` (a macro already in the account rewrites the whole template) and `t.Transform = "AWS::LanguageExtensions"`: also `[]`. One related plant was caught: an `Fn::Transform` entry directly under `Resources` has no Type, so `typeFindings` refuses it. `bypassFindings` crashes on it instead of returning a finding.
  - The check should: refuse a top-level `Transform` key and any `Fn::Transform` anywhere in the template, in edge mode at least. Better: refuse every `Fn::` key outside a short allow-list of what CDK writes here (`Ref`, `Fn::GetAtt`, `Fn::Join`, `Fn::Select`/`Fn::Split` on the stack id, `Fn::GetAZs`), so that any other intrinsic is refused rather than read as missing.

**Minor**
- **R2-m1. A load balancer attribute written as `Fn::Select` is not read.** An element `{"Fn::Select": [0, [{Key: "idle_timeout.timeout_seconds", Value: "4000"}]]}` is missed, and the stated 60 s is assumed.
  - `{"Fn::Select": [0, [{Key: "routing.http.xff_header_processing.mode", Value: "preserve"}]]}` placed beside the plain `append` is also missed. So is a plain duplicate `preserve` entry. Which duplicate the load balancer applies is Unconfirmed. If the last one wins, part 2 reads a forged hop.
  - The check should: require every attribute element to be a plain `{Key, Value}` pair of strings, and refuse duplicate keys.
- **R2-m2.** `Restrictions: {GeoRestriction: {"Fn::Select": [...whitelist CA]}}` is missed. The same allow-list fix covers it.
- **R2-m3, older code and not reachable today.** `exposureFindings` misses `0.0.0.0/1` plus `128.0.0.0/1`, and a `Fn::Join` CIDR, on the task group's port 8080. The tasks get no public address, and that is still refused (N3), so this does not open the origin.

**Held in round 2:**
- `Fn::Select`/`Fn::Split` used on the load balancer's group list, an inline ingress element, or the listener's default action is caught. So is `Fn::Join` in an ingress rule's `CidrIp` or `SourcePrefixListId`.
- I found no second way to the tasks without the header and the TLS condition:
  - A second target group behind the one forward rule reaches the same tasks under the same conditions.
  - A forward default action is caught, including when wrapped in `Fn::Select`.
  - Other groups do not help: the tasks have no public address and sit behind their own group, which admits only the load balancer.

Breaker: 1 Major

## Round 3 (bb9d0d047, diff `cbd47527d..bb9d0d047`; working tree eeec3aafe, CDK files identical)

**Method:** I re-ran every plant from rounds 1 and 2, then added new plants aimed at the allow list. `npm test` gives 175 pass and 0 fail.

**Fixed (each plant now gives a finding):**
- R2-M1: `Fn::Transform` in a resource's Properties or beside Type, and a top-level `Transform` (a macro or `AWS::LanguageExtensions`).
- R2-m1: an attribute wrapped in `Fn::Select`, and a duplicate key such as `idle_timeout` or the X-Forwarded-For mode.
- R2-m2: a geo restriction, wrapped or not.

**Major**
- **R3-M1. `Fn::Select` over a literal list is allowed anywhere, so it can replace a whole `Properties` block. The load balancer's group then reads as having no inline ingress.**
  - What I did: `t.Resources.AppLbSg4B09523E.Properties = {"Fn::Select": [0, [{...Properties, SecurityGroupIngress: [{IpProtocol: "-1", CidrIp: "0.0.0.0/0"}]}]]}`.
  - Expected: a finding. Actual: `edgeFindings`, `exposureFindings`, and the type, bypass, resource-policy and region guards all return `[]`.
  - Why: the check reads `sg.Properties.SecurityGroupIngress` as undefined, which means "no inline rules". The real prefix-list rule is still a separate resource, so the count passes.
  - Unconfirmed: that CloudFormation resolves an intrinsic at the root of `Properties`. AWS's pages were not readable from this lane. The same position with `Fn::If` is refused by the allow list now. I tried the same wrapper on the other resources the check reads; each fails closed:
    - The load balancer, the listener, the forward rule, the separate ingress and `DistributionConfig` all give findings.
    - So the group's inline ingress is the one open case. The task group would be a second, but it is unreachable.
  - CDK writes `Fn::Select` only over `Fn::Split` (14) or `Fn::GetAZs` (12) in both edge stacks. I counted this on the PR head.
  - The check should:
    - Allow `Fn::Select` only when its list is an `Fn::Split` or an `Fn::GetAZs`.
    - Refuse any intrinsic as a resource's whole `Properties` or as the whole value of a property it reads.

**Minor**
- **R3-m1. An `Fn::Transform` entry directly under `Resources` (its logical id is "Fn::Transform") is missed by `edgeFindings`.** The intrinsic walk looks inside each resource but never at the ids themselves. `typeFindings` refuses it, because the entry has no Type, so the estate still holds. `edgeFindings` should refuse any `Resources` key that starts with `Fn::`.

**Held in round 3:**
- **Intrinsic keys:** `Fn::Transform` as a key beside Type is caught. `Metadata`, `DependsOn`, `DeletionPolicy`/`UpdateReplacePolicy` set to Retain, and `UpdatePolicy` change no rule on the group, so they are not findings.
- **`Fn::Select` in other positions:** wrapping the inline ingress list, an inline ingress element, a forward-rule condition, a TLS value (`*`), the listener's or rule's whole `Properties`, or `DistributionConfig` is caught.
- **`Ref AWS::NoValue`:** used as the ingress list, a condition's `Field`, the 426 rule's only condition, or a third forward condition, it is caught. Each fails closed.
- **Parameters:** a planted SSM-backed parameter used as the origin header value on both sides is caught. So is a parameter given as the load balancer's group.
- **Composed or guessable header values:** `Fn::Join` making `*`, a known string on both sides, the `Fn::Select` index 0 (the guessable ARN prefix), and `AWS::StackName` in place of `AWS::StackId` are all caught. The value must be exactly the stack id's GUID on both sides.
- **Outputs:** an export of the GUID only shows it to people who can already read the account. That is the limit the row already states.

Breaker: 1 Major
