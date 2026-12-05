# Review: PF-8cf part 1 (R1.1: CloudFront in front of the load balancer, production on AWS's own address), round 1

Reviewer: independent reviewer context (no earlier round on this PR). Branch `claude/quirky-curie-ul4h6m`, head
`8c6a04fd0bfaf85ddf48402317398fabbc3f77c8` (one commit on origin/main `ea7fa8297`). Rules: root `REVIEW.md`; the 18
judgement rules (`product/rules/review-judgement-rules.md`) read: none breached (no new account, key or purchase, rule 80;
the cost is stated as US$0 and Unconfirmed).

**1 Important, 3 Nit, 1 Pre-existing**

Not a risky PR in `REVIEW.md` §5's sense (no money, permissions, schema, migration, CI or merge rule). This is
infrastructure as code (synth only), with no screen, route or UI. So the screen-review D-dimensions and the journey test
do not apply. **Journey score: not applicable (no user journey to walk; nothing changes at the demo).**

## What I ran
* `npm test` in `prototype/studio/deploy/cdk` at the head: **165 pass, 0 fail** (19 tests in the new `test/edge.test.ts`).
* **Hash check, done myself:** I made a fresh worktree of origin/main `ea7fa8297` and hashed every stack of the domain app
  and the F3 app (`xr:domain=none` + `xr:certArn`) there and at the head, using the same `JSON.stringify` and sha256 as the
  test. The output is **identical** (8 stacks), and it equals the hashes pinned in `edge.test.ts` `BEFORE`. Domain mode
  and F3 do not move.
* **Production's self-signed guard:** `service.ts:98` has the same words as main's `service.ts:85`. It now also needs
  `!edge`. With edge mode on, a `certArn` is refused (`service.ts:95`) and no HTTPS listener or certificate is built, so
  the self-signed certificate never serves production. The test at `edge.test.ts:161` checks the words.
* **About 20 planted weaker templates of my own, run against the real edge production template** (a scratch script that
  imports the branch's `lib/`; no repository file was edited). Caught: an `Allow *` on the log bucket's policy (by
  `resourcePolicyFindings`), a disabled lifecycle rule, a second 10-day rule on a prefix, an expiry date in place of 90
  days, a documents bucket renamed to the log bucket's id (it still fails the data-bucket rules), a disabled
  distribution, an explicit `MinimumProtocolVersion`, a standalone ingress by `Ref`, and an open task security group (by
  `exposureFindings`). Missed: the cases in findings 1 to 3 below.

## Done-when lines (part 1) against the tests
Each line has a pass on both real edge stacks (`edge.test.ts` "PF-8cf pass") and planted fails asserting the named finding:
origin locked (4 named plants, plus an inline rule and the wrong expected list); header and TLS (forward default, no
header, a wrong value on either side, weaker TLS, no 426 rule, a stray rule, a second forward rule); no cache on /api
(CachingOptimized, a cached `/api/*`, a policy without Host or cookies, fewer methods); assets (MinTTL 1); headers
(X-Frame-Options, CSP, includeSubDomains, no override, referrer overriding, Server kept); viewer (allow-all on either
behaviour, PriceClass_All, a custom error answer); timeouts (keep-alive 60, idle 20); logs (30 days, cookies, versioned,
owner enforced, public ACLs, KMS); modes (each refusal in words, the suffix, the fixed logical id); nothing else moves
(hashes plus a blind-check guard). None of these checks is blind: each plant fails for the reason named. The gap is
finding 1.

## Findings

### 1. Important: the origin lock accepts a load balancer security group from outside the template
* **Where:** `lib/service-checks.ts:494` (`lbSgs = new Set(arr(lb.Properties?.SecurityGroups).map(refId))`, then
  lines 495-499).
* **Bug class:** guard blind to input from outside the template.
* **What goes wrong:** `refId` only resolves `Ref` and `Fn::GetAtt`. A security group given as a literal id or an
  `Fn::ImportValue` is dropped from `lbSgs`, so its rules are never read. The check's own doc comment ("the load
  balancer's security groups admit exactly one rule") and the Done-when line ("the load balancer's security group has
  exactly one ingress") are therefore not proved.
* **Failing case (run):** take the real `xr-production` edge template and push `"sg-0123456789abcdef0"` (or
  `{"Fn::ImportValue":"OpenSg"}`) onto `AppLb…`'s `Properties.SecurityGroups`. `edgeFindings(t, "pl-38a64351")` returns
  `[]`, and so does `exposureFindings(t)`. A group made by hand or a default group with `0.0.0.0/0` on 80 attached that
  way would open the load balancer to the internet. The listener's header rule would still stop a direct hit, but the
  row asks for both layers, and the template passes with only one.
* **Fix:** in `edgeFindings`, require `SecurityGroups` to have exactly one entry, and require that entry to resolve to an
  `AWS::EC2::SecurityGroup` of this template. Add the two plants above to the "origin locked" test.

### 2. Nit: the order of the two listener rules is not checked
* **Where:** `lib/service-checks.ts:517-531`.
* **Bug class:** rule order not checked.
* **What goes wrong:** with the forward rule's `Priority` set to 2 and the 426 rule's to 1, the template passes, and
  every request through CloudFront would get 426. The AWS proof's `curl … 200` would show it, so this is not blocking.
* **Fix:** require the forward rule's priority to be lower than the 426 rule's.

### 3. Nit: the paid and code-running features are checked on the default behaviour only, and the docs say more
* **Where:** `lib/service-checks.ts:548` checks only `DefaultCacheBehavior.*` and does not check `OriginShield`. The gate
  note (`product/design/tech-gate-cloudfront-2026-12-01.md:23`) and the PR body ("Cost") say "`edgeFindings` refuses a
  web ACL, function associations and real-time logs".
* **Bug class:** the claim is wider than the check.
* **Failing case (run):** Lambda@Edge or a CloudFront Function on the `/assets/*` behaviour, or
  `Origins[0].OriginShield.Enabled: true` (a paid feature the row excludes), each pass.
* **Fix:** check every behaviour in `CacheBehaviors` too, and each origin's `OriginShield`. Otherwise, narrow the
  wording to "on the default behaviour".

### 4. Nit: some AWS facts the design rests on are stated as fact, not marked Unconfirmed
* **Where:** `lib/edge.ts:5` ("CloudFront refuses a self-signed origin"); `lib/edge.ts:21-22` and README line 106 (the
  `CloudFront-Viewer-TLS` value starts `TLSv1.2` or `TLSv1.3`, and the load balancer's header condition matches it with
  `*`); gate note line 22 ("Edge metrics live in us-east-1").
* **What goes wrong:** none of these is in the aws-cdk-lib 2.275.0 READMEs or `.d.ts` files I read. The README covers
  only the origin-facing prefix list (`aws-cloudfront-origins/README.md:727`), the logging example with `OBJECT_WRITER`
  and the timeout quotas. If the header format is wrong, the forward rule never matches and the whole site answers 426.
  The AWS proof would show that, so this is a wording fix.
* **Fix:** add these to the PR's "Unconfirmed" list and mark them in the README and the gate note.
* For comparison, these marks are right: ObjectWriter, the minimum viewer TLS, the prefix-list quota and the cost are all
  marked Unconfirmed. The package README's timeout note (`aws-cloudfront-origins/README.md:606`: response timeout "1-120
  seconds" by default) contradicts the spec's "60 s, the most CloudFront allows". The diff does not repeat that claim,
  so nothing to fix here.

### 5. Pre-existing: `exposureFindings` has the same blind spot as finding 1
* **Where:** `lib/service-checks.ts:149`.
* **What goes wrong:** the domain-mode exposure guard also builds the load balancer's groups through `refId`, so it skips
  a group from outside the template in every mode. This dates from before the row; log it for a later row and do not fix
  it here (finding 1 fixes edge mode only).

## Questions (work this PR leaves out, for the tech lead; `REVIEW.md` §1, P-582)
1. **Forgetting the context on a later production deploy.** At the command line, production with `xr:domain=none` and no
   `xr:edge` is not refused. `estate.ts:127` builds production in domain mode instead, as on main. So once production
   runs in edge mode, a deploy without `-c xr:edge=cloudfront -c xr:cfPrefixList=…` would replace the template with
   domain mode. That removes the distribution, and its address is lost for good. It also adds a hosted zone and a
   DNS-validated certificate that cannot validate. The README's "Refused in words: … production on `xr:domain=none`
   without `xr:edge`" is true of the service, not of the command line. Two options: a later row could make PF-8c's
   deploy pin the mode (or retain the distribution), or the RUNBOOK could say so. This is not a defect in this diff.
2. The PR's own Questions 1 to 3 (the HTTP origin hop, the production smoke on the edge address, A556 in DECISIONS.md)
   stand. The label also waits on A556's DECISIONS.md row and the tech lead's gate-note approval, as the row says.

Reviewer: Changes 8c6a04fd0bfaf85ddf48402317398fabbc3f77c8

## Round 2 (diff only: `git diff 8c6a04fd0..edf292aba`, head `edf292aba`)

**0 Important, 0 Nit, 0 Pre-existing (new)**

I read only the diff. The commit between the two heads, `d871fc6f4`, holds only the round-1 review record and the break
record. Nothing outside the diff is raised.

### What I ran
* **`npm test` in `deploy/cdk` at `edf292aba`:** 173 pass, 0 fail.
* **Hash check:** I hashed the domain and F3 apps again with my own script. All 8 stacks are still identical to origin/main
  `ea7fa8297`. The new load-balancer attributes in `service.ts` are written only in edge mode.
* **Do the new tests fail without the fixes?** In a scratch worktree of `edf292aba`, I switched off each new branch of
  `edgeFindings` and `noEdgeFindings` one at a time, then ran `test/edge.test.ts`. All 16 changes made the matching new
  test fail:
  * I1: exactly one load-balancer security group, defined in this stack;
  * M2: an ingress rule whose group cannot be read;
  * M3: the `Fn::If`/`Fn::Sub`/`Fn::ImportValue`/`Fn::FindInMap` scan, a `Conditions` section, a resource made under a
    condition, and a distribution list that is not a list;
  * N2: the forward rule's priority before the 426 rule's;
  * N3: features on every behaviour, the target origin, Origin Shield and origin path, continuous deployment;
  * m2: the `/assets/*` default TTL and the legacy cache settings there;
  * m4: `noEdgeFindings`;
  * m5: the `X-Forwarded-For` mode and the client port.
  
  I also removed the `setAttribute("routing.http.xff_client_port.enabled", "false")` line from `service.ts`. Both edge
  pass tests and the m5 test then fail, so the attribute is held on the real template.
* **My round-1 plants, run again at the new head:** each case I named is now caught.
  * A literal or imported load-balancer security group: "not exactly one group of this stack", or "a Fn::ImportValue
    value".
  * The 426 rule placed first: "is not before the 426 rule's".
  * Origin Shield, Lambda@Edge or a CloudFront Function on `/assets/*`, and a stray `TargetOriginId`.
  * A standalone ingress rule given by `GroupName`: "cannot be read".
  
  The plants still not caught are not weaker templates: cookies in the assets cache key, a dual-stack load balancer, a
  lower-case header name. An open task security group is still caught, by `exposureFindings`.

### Round-1 findings
* **1 (Important), fixed (root cause):** `service-checks.ts` edgeFindings (1) now needs exactly one security group, given
  as a `Ref` or `Fn::GetAtt … GroupId` of an `AWS::EC2::SecurityGroup` in this stack. Section (0) refuses any value the
  check cannot read. Tested with a literal id, an import and a second group.
* **2 (Nit), fixed:** the forward rule's priority must come before the 426 rule's. Tested.
* **3 (Nit), fixed:** edge code, real-time logs, signed URLs, field-level encryption and a stray target origin are now
  checked on every behaviour, and Origin Shield, an origin path and access control on the origin. The gate note's wording
  now matches the check.
* **4 (Nit), fixed:** "Unconfirmed" is now on: the `CloudFront-Viewer-TLS` value format and the `*` match
  (`edge.ts:20-22`, README); CloudFront refusing a self-signed origin (`edge.ts:5-6`, README); the edge metrics' region
  (gate note, README).
* **5 (Pre-existing):** unchanged, as it should be. `exposureFindings:149` is for a later row.
* **The Question:** answered in docs. README "Refused in words" now says that production at the command line without
  `xr:edge` builds domain mode. RUNBOOK §2 says that every production deploy carries the three context values once
  production runs on CloudFront. A refusing guard is left for a later row (the tech lead's X-row). I accept this: the
  docs are now true.

Reviewer: Approve edf292aba8ae8b2946c53f3bf0d302d32c10a956

## Round 3 (diff only: `git diff cbd47527d..bb9d0d047`; the Lead allowed this round on PR #4603)

**0 Important, 1 Nit, 0 Pre-existing (new)**

The commits after `bb9d0d047` (`fa14c12d7`, `eeec3aafe`) change only `screens/PF-8cf/pr-body.md`. I read only the two
files in the diff: `lib/service-checks.ts` and `test/edge.test.ts`.

### What I ran
* **`npm test` in `deploy/cdk` at `eeec3aafe`:** 175 pass, 0 fail.
* **Hash check:** I hashed the domain and F3 apps again with my own script. All 8 stacks are still identical to origin/main
  `ea7fa8297`.
* **The allow list against what CDK really writes:** I walked every edge stack.
  * Intrinsics in `Resources`: `Fn::Join`, `Fn::GetAtt`, `Fn::Select`, `Fn::GetAZs` and `Fn::Split` in `xr-staging` and
    `xr-production`, and only `Fn::Join` and `Fn::GetAtt` in the two copy stacks.
  * Top-level sections: `Resources`, `Parameters`, `Outputs`, `Rules`.
  * Both lists are inside `EDGE_INTRINSICS` and `EDGE_SECTIONS`, and both edge pass tests still pass.
  * Taking `Fn::Split` out of the intrinsics list, or `Rules` out of the sections list, makes both pass tests fail. So
    neither list holds entries nobody needs, and neither misses anything CDK writes.
* **Is the allow list blind?** I planted my own cases on the real `xr-production` template. All were caught:
  * `Fn::If` inside a list inside a list (`AllowedMethods`), and `Fn::Sub` inside a `Tags` array.
  * A top-level `Hooks` section.
  * The allowed `Fn::Select` used to hide something: the inline ingress list, one ingress item, `DefaultCacheBehavior`,
    `CacheBehaviors`, `Logging`, `ViewerCertificate`, `SecurityHeadersConfig`, the whole attributes list. Each fails
    the positive checks.
  * `Fn::Join` building the origin-header name.
* **Do the new tests fail without the checks?** I switched off each new check in a scratch worktree of `bb9d0d047`, since
  removed.
  * These make their test fail: the sections allow list, the intrinsics allow list, the walk into objects, attributes as
    plain string `{Key, Value}`, a key set twice, and no `Restrictions` at all.
  * The two updated tests ("no geo restriction", "a top-level Conditions section") still fail on their plants.
  * One change survives: finding R3-1.

### Finding

**R3-1. Nit: no test pins the walk into lists in the intrinsics scan.**
* **Where:** `lib/service-checks.ts`, the `if (Array.isArray(x)) x.forEach(...)` line in `intrinsics`, inside edgeFindings
  step (0).
* **Bug class:** test proves less than it claims.
* **What I saw:** I replaced that line with `{}` and all 175 tests still pass. Every R2-M1 plant sits in an object
  (`Properties`, `DistributionConfig`, a listener), never inside an array. The code is right today: my plants of `Fn::If`
  inside `AllowedMethods` and `Fn::Sub` inside `Tags` are caught. But a later edit could drop the array branch without
  any test failing. That would be blind exactly where the test's title says "anywhere".
* **Fix:** one more `caught(...)`, for example
  `set(dist(t), "CacheBehaviors.0.AllowedMethods", ["GET", { "Fn::If": ["c", "HEAD", "PUT"] }])` expecting "a Fn::If
  value". This can go in part 2 or any later push. It does not block, because the behaviour is correct and the claim holds
  on the current code.

### Notes (not findings)
* An `Fn::Transform` inside `Outputs` is not refused, because the intrinsics scan reads only `Resources`. An `AWS::Include`
  or macro snippet there replaces only that snippet (Unconfirmed: AWS's page was not readable), so it cannot add or change
  a resource. A top-level `Transform` is refused, so this is not a finding.
* The comment in step (0) says "the five CDK writes", but `EDGE_SECTIONS` has seven entries. This is wording only.

### Round-2 findings by the breaker (R2-M1, R2-m1, R2-m2)
Each is fixed at the root cause:
* **R2-M1:** an allow list replaces the old list of forbidden things, and it walks the whole resource.
* **R2-m1:** each load-balancer attribute must be a plain key and value, each key once.
* **R2-m2:** `Restrictions` must be absent.

Each is tested by a planted fail that fails without its check, except for the walk into lists (R3-1, Nit).

Reviewer: Approve bb9d0d0473e790af7c04a76a46ee9b74f2fe6453
