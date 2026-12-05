No `.github/` change, no schema, no app code, no new package (`aws-cdk-lib` 2.275.0 already holds CloudFront). Only `studio/deploy/cdk/**`, `studio/deploy/RUNBOOK-deploy.md` and one new gate note `product/design/tech-gate-cloudfront-2026-12-01.md` change. Synth only: no AWS account, no network.

Item: **R1.1** (Hosting, data, backups and logs in Canada), row **PF-8cf part 1** (CloudFront in front of the load balancer, production on AWS's own address). Founder A556 (no DNS, AWS's own address, as the tech lead relays it) and A565 ("Yes, add the row", 2 Dec 07:4x IST). Lead 17's brief: one small PR, reviewer plus breaker (new infra, P-303). Part 2 (the app: client address behind CloudFront, asset cache headers, the `PLATFORM_EDGE` loader setting) is a separate PR.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md for "CloudFront", "edge mode", "PF-8cf" (only the PF-8cf row itself); open PRs (read 2 Dec 08:1x IST: none adds CloudFront; #3421 and #3659 touch `service.ts`/`service-checks.ts`/`checks.ts` for other reasons and are unmerged since November, so whichever lands second rebases); `main`'s `deploy/cdk` (no CloudFront type); qa/BUGS.md (none). Lead 17 read origin/main ea7fa8297 at 08:01 IST: no open PR on it. None found.

## What and why
**Edge mode:** `-c xr:domain=none -c xr:edge=cloudfront -c xr:cfPrefixList=<pl-id>` serves both stages at the distribution's own `https://<id>.cloudfront.net`, on CloudFront's default certificate. So production gets trusted HTTPS without a domain, and **the self-signed certificate never serves production**: production on `xr:domain=none` without `xr:edge` is still refused, in the same words (`service.ts`, kept as Lead 16 ruled).
- **The distribution** (`lib/edge.ts`, logical id fixed `EdgeDistribution`, since a replaced distribution gets a new address): redirect to HTTPS, HTTP/2, IPv6, `PriceClass_100`, no geo restriction (expats apply from abroad), no custom error answers, no root object, no alias, default certificate (so no us-east-1 stack and no region-guard exception).
- **The origin is locked, both layers:** (a) the load balancer's security group has one ingress, tcp 80 from CloudFront's origin-facing managed prefix list; no 443 listener, no CIDR rule. (b) The one listener (HTTP 80) answers a fixed 403 by default and forwards to the tasks only when `X-Origin-Verify` equals this distribution's value (the stack id's GUID: in no code, secret or parameter) **and** `CloudFront-Viewer-TLS` is `TLSv1.2*` or `TLSv1.3*`. An older viewer gets 426.
- **Cache:** the default behaviour (the API and the pages) is `CachingDisabled`, all seven methods, with an origin request policy forwarding every viewer header (Host above all: the app reads the firm from it), `CloudFront-Viewer-TLS`, every cookie and query string, so tus uploads, Stripe's webhooks and the signing door's cookie reach the app as today. Only `/assets/*` (GET, HEAD, compressed) uses a cache policy with minimum TTL 0, so the app's `Cache-Control` rules.
- **Headers:** HSTS one year, overriding, without includeSubDomains or preload (cloudfront.net is not ours); nosniff; `strict-origin-when-cross-origin` not overriding (the app's `no-referrer` on `/sign/` and `/link` stays); `X-Powered-By` and `Server` removed; no X-Frame-Options and no CSP (FO-2's framed web form).
- **Timeouts:** origin read 60 s, keep-alive 30 s, below the load balancer's idle timeout, now stated as 60 s in edge mode.
- **Logs:** CloudFront's request lines (addresses are personal data, SA-8-30), without cookies, go to a new bucket in the stage's ca-central-1 stack. The bucket blocks public access, refuses plain HTTP, uses S3's own key, has ACLs on for the log delivery (ObjectWriter, aws-cdk-lib's own logging example), keeps lines 90 days (NFR5-14) and is not backed up. `checks.ts` `edgeLogBuckets` names this one bucket as the exception, held to its own rules by `bucketFindings`.
- **The app:** `PLATFORM_ADDRESS_SUFFIX` is the distribution's `DomainName`; `PLATFORM_EDGE=cloudfront` (the loader reads it in part 2; until then it is an unused variable).
- **Refused in words:** `xr:edge` with a domain or with `xr:certArn`; a missing or malformed `xr:cfPrefixList`; `xr:cfPrefixList` without `xr:edge`; any `xr:edge` other than `cloudfront`.
- **Nothing else moves:** the four domain-mode templates and F3's staging and production templates hash identical to main's (a test).
- Five new resource types join `ESTATE_TYPES` (the distribution, three policies, the listener rule).
- README "Edge mode"; RUNBOOK-deploy §2 (the order) and §3 (rollback); tech gate note (CloudFront is the first global AWS service in the estate).

## Plan
1. CDK edge mode in `lib/edge.ts` and `lib/service.ts`; context in `lib/estate.ts`. Done.
2. `edgeFindings` in `lib/service-checks.ts`; the log bucket's exception and the new types in `lib/checks.ts`. Done.
3. `test/edge.test.ts`: each rule passes on both real edge stacks and fails on a planted broken copy. Done.
4. Docs and gate note. Done.
5. Reviewer plus breaker on the exact head; fix each Important with a failing test; then the label.

## Done when (`deploy/cdk/test/edge.test.ts`, `npm test`, no account, no network; each fail is a planted broken template)
- [x] **Origin locked:** one ingress, tcp 80 from `xr:cfPrefixList`, passes. A planted `0.0.0.0/0` on 443, `::/0` on 80, a second prefix list, a duplicate rule, an inline open rule, or a 443 listener each give a finding.
- [x] **Header and TLS rule:** default fixed 403; one forward rule needing the distribution's `X-Origin-Verify` value and `TLSv1.2*`/`TLSv1.3*`; one 426 rule; passes. A planted forward default action, a forward rule with no header condition, a header value different from the distribution's (on either side), a weaker TLS condition, a missing 426 rule, a stray redirect rule or a second forward rule each give a finding.
- [x] **No cache on /api:** `CachingDisabled`, all seven methods, the forward-all policy, passes. A planted `CachingOptimized`, a cached `/api/*` behaviour, a policy that drops Host or cookies, or fewer methods each give a finding.
- [x] **Assets:** `/assets/*` GET and HEAD, minimum TTL 0, passes. A minimum TTL of 1, or all methods, gives a finding.
- [x] **Headers:** passes. A planted X-Frame-Options, a CSP, includeSubDomains, HSTS not overriding, the referrer policy overriding, or Server kept each give a finding.
- [x] **Viewer:** passes. `allow-all` (on either behaviour), `PriceClass_All`, a custom error answer, an alias, an ACM certificate, a geo restriction, a WAF, or another logical id each give a finding.
- [x] **Timeouts:** read 60, keep-alive 30 below the idle 60, passes. Keep-alive 60, an idle timeout of 20, read 120, an https-only origin or another origin host each give a finding.
- [x] **Logs:** passes. Cookies logged, another bucket as the log target, a 30-day expiry, versioning, owner enforced, public ACLs allowed, or a KMS key each give a finding. A documents bucket named as the log target is not taken as the log bucket, so it keeps every data rule and its backup.
- [x] **Modes:** production with `xr:domain=none` and no `xr:edge` is still refused in the same words; with `xr:edge=cloudfront` it synthesizes, both stages, no certificate. `xr:edge` with `xr:certArn` or a domain, a missing or malformed `xr:cfPrefixList` (8 bad shapes), `xr:cfPrefixList` alone, or an unknown `xr:edge` is refused in words. The suffix is the distribution's `DomainName`, and the logical id is the fixed one.
- [x] **Every estate guard passes on both edge apps:** region, bypass, resource policies, types, vaults, buckets, backup, availability, task settings, secrets, spread, exposure, roles, image, logs, files, sign-in, retention, alarms. `edgeFindings` fails a domain stack and an F3 stack; `listenerFindings` and `noDomainFindings` fail an edge stack, which is why `edgeFindings` replaces them there.
- [x] **Nothing else moves:** the four domain-mode templates and F3's two hash identical to main ea7fa8297, and the hash sees a planted change.
- [ ] **AWS proof** (held: AWS, staging first, production only after the founder's OK on the cost; part of the row, not of this PR): `curl https://<id>.cloudfront.net/api/health/live` 200 with HSTS; no connection to the load balancer's own name; an `openssl s_client -tls1_1` request answers 426 or fails the handshake; PF-8c's smoke passes against the CloudFront address; `aws cloudfront get-distribution-config` shows the settings above. Exit codes go in `deploy/evidence/`.

Stop after 3 tries on any step, then ask the tech lead (LR-121).

Mutation: each rule's planted fail above is the mutation; every `caught(...)` asserts the named finding appears on the broken copy, and the pass tests assert none on the real templates.

## Checks
On code head 5aea55de4 (later commits are records only):
- `npm test` (deploy/cdk): **176 passed, 0 failed** (146 before, 30 new in `test/edge.test.ts`); `npm run synth` exit 0; `npm audit --omit=dev --audit-level=high` exit 0 (deploy-synth.yml's three steps).
- eslint on the touched TypeScript files: exit 0.
- Domain mode and F3: the template hashes on this branch and on main ea7fa8297 are identical (computed in a main worktree; pinned in the test; the reviewer re-hashed all 8 stacks in round 2).
- `graph.mjs --check` exit 0; `count-any.mjs --against origin/main` exit 0 (415 at base, 415 now); `check-checks-changed.sh` 70 passed.
- `run-suites.sh --changed` selects ALL here, so per `/next` §4 only the touched files' suites ran (deploy-synth.yml's, above); no studio test reads `deploy/cdk`. The PR's GitHub check runs the rest.

## Review (P-303: reviewer plus breaker, new infra)
| Round | Head | Reviewer (Opus) | Breaker (Opus) |
|---|---|---|---|
| 1 | 8c6a04fd0 | Changes: I1 (a load-balancer group from outside the stack escapes the origin lock), 3 Nits | 3 Major (M1 = I1; M2 an ingress group written as Fn::Sub; M3 lists written as Fn::If read as empty), 7 Minor |
| 2 | edf292aba | **Approve** (diff-only; each of 16 new checks switched off fails its test) | 1 Major (R2-M1: a Transform or Fn::Transform include not refused), 3 Minor |
| 3 | bb9d0d047 | **Approve** (Nit R3-1: no test on the walk into lists) | 1 Major (R3-M1: Fn::Select over a literal list could hide a group's whole Properties), 1 Minor |
| fix | 5aea55de4 | Fresh reviewer (REVIEW.md §6, Lead 19): **Approve** the whole diff; 1 Nit (this table, now fixed) | — |

5aea55de4 answers R3-M1 (Fn::Select only over Fn::Split or Fn::GetAZs; Properties never an intrinsic), R3-m1 (an Fn:: key under Resources refused) and R3-1 (a test on the walk into lists).

bb9d0d047 answers R2-M1 with an allow list: only the template sections and intrinsics CDK writes here are accepted, anything else (a top-level Transform, an Fn::Transform include, Fn::If, Fn::Sub, imports, mappings) is a finding; and R2-m1 (attributes plain and each key once), R2-m2 (no Restrictions at all). Each with a planted failing test. R2-m3 (`exposureFindings` on the tasks' port misses split CIDRs) is pre-existing code, not reachable (the tasks have no public address), left for a later row. Records: `product/screens/PF-8cf/review.md`, `break-report.md`.

No screen, route or app code changes, so there is no 1440 px walk and nothing new on the demo. **On the demo:** nothing changes at :4400 (a deploy-only change).

## Cost
US$0 (synth only; live AI off). The AWS proof expects US$0 inside CloudFront's always-free allowance (Sample; Unconfirmed: the pricing page was not readable from this lane). No WAF, Shield, Origin Shield, real-time logs or edge functions: `edgeFindings` refuses a web ACL, function associations and real-time logs. Any charge above US$0 needs the founder's approval.

## Unconfirmed (docs.aws.amazon.com answers 403 from the cloud lane)
- CloudFront's standard logs need ACLs on the bucket (ObjectWriter is aws-cdk-lib's own example), and the log target cannot be KMS-encrypted with the stack key.
- The minimum viewer TLS of CloudFront's default certificate (so the 426 rule matters).
- The prefix list counts as many rules against the security group's quota.
- The deploy role may need `s3:GetBucketAcl`/`s3:PutBucketAcl` for CloudFront to add its log-delivery grant at deploy (the AWS proof shows it).

Docs read: aws-cdk-lib@2.275.0 aws-cloudfront README "Logging" and lib/*.d.ts (cache, origin request and response headers policies) (package's own docs, node_modules)
Docs read: aws-cdk-lib@2.275.0 aws-cloudfront-origins README "From a load balancer" and http-origin.d.ts (package's own docs, node_modules)
Docs read: aws-cdk-lib@2.275.0 aws-elasticloadbalancingv2 alb/conditions.d.ts and application-listener-action.d.ts; aws-ec2 peer.d.ts prefixList (package's own docs, node_modules)

DECISIONS rows A556/A565: on the Lead's records PR

For the AWS proof (fresh reviewer's question): add one signed-in API request through the distribution, to show `Authorization: Bearer` reaches the app (Unconfirmed until then; every viewer header is forwarded and nothing is cached).

## Rulings (Lead 19, 2 Dec ~09:3x IST)
- The plain-HTTP hop from CloudFront to the load balancer is accepted **for staging only**; production goes to the founder before go-live.
- The guard refusing a production deploy without the edge settings is a later row; the Lead shapes it.

## Questions for the tech lead (answered above, kept for the record)
1. **Question 1 of the row (the HTTP origin hop against "TLS 1.2+ everywhere").** Built as the row says: prefix list plus header. The hop from CloudFront to the load balancer is plain HTTP over AWS's network edge. My recommendation: accept it for staging now, and take it to the founder before production goes live, with the VPC origin (internal load balancer) as the fix if he refuses it.
2. **Production smoke on the edge address.** `deploy-smoke.sh` requires `SMOKE_FIRM_URL` for production (kept, as you ruled), and production on AWS's address has no firm address, so the production smoke cannot pass in edge mode until a row decides it. My recommendation: a small follow-up row, after the founder's OK on production. For example, the production smoke could take the stage's own address in place of a firm address only in edge mode, and say so. Not changed here.
3. **A556 in DECISIONS.md.** The row asks for the founder's own words as a DECISIONS.md row before the label; builders never edit DECISIONS.md. Will you add A556 and A565, or do you allow the label without it?

Context share: about 60% of this session's window.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01MXNda6RiziKTpc7k4mqDPk
