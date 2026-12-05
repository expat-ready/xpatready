# PF-8cf part 1: fresh reviewer (REVIEW.md §6), PR #4603, head 5aea55de46fd43449c3a00f410177bb77b8f9089

0 Important, 1 Nit, 0 Pre-existing

**Scope.** I had not built or reviewed this PR before. I read the whole diff against the merge base, `git diff ea7fa8297...5aea55de4`. Since that base, main has changed nothing under `studio/deploy/`. I formed my view from the code, the templates and the tests first, and read the earlier records (`review.md`, `break-report.md`) only afterwards. The spec is `task-spec.py PF-8cf`, part 1 only.

There is no screen, route or running app. So the screen walk and the journey test (`.claude/skills/journey-test`) do not apply, and there is **no journey score**: nothing at :4400 or at the builder's ports changes.

## What I ran (in `studio/deploy/cdk`, at 5aea55de4)
- **Tests:** `npm test` gave 176 pass, 0 fail. `npm run synth` exited 0.
- **The "nothing else moves" hashes, checked independently.** I added a scratch worktree at the merge base ea7fa8297 and hashed every stack: the domain app (4 stacks) and the F3 app (`xr:domain=none`, `xr:certArn`, 4 stacks). I did the same at the head. All 8 hashes are identical, and they match the `BEFORE` constants in `test/edge.test.ts:194-198`. The test is not blind: a planted SNS topic changes the hash (`:205-206`).
- **Mutations of `edgeFindings`.** I switched off five guards one at a time and ran `node --test test/edge.test.ts` each time. Every mutation turned at least one test red:

  | Guard switched off | Tests failing |
  |---|---|
  | The forward rule's `verified` check (origin header on both sides) | 1 |
  | The `Restrictions` check | 2 |
  | The `/assets/*` MinTTL check | 1 |
  | The resource `Condition` check | 1 |
  | The X-Forwarded-For `append` check | 1 |

  I restored the file afterwards, and the working tree is clean.
- **The synthesized production edge template, read by hand.**
  - The load balancer's group has one ingress: tcp 80 from `pl-38a64351`.
  - The load balancer attributes are idle 60, xff `append` and client port `false`.
  - The log bucket uses AES256 and ObjectWriter, expires lines after 90 days, blocks all public access and has a TLS-only deny.
  - The origin request policy is `allViewerAndWhitelistCloudFront` plus `CloudFront-Viewer-TLS`, with all cookies and all query strings.
  - The assets policy has MinTTL 0 and DefaultTTL 0.
  - The headers policy is as the row says.
  - The distribution's id is `EdgeDistribution`, with `CachingDisabled` and all seven methods on the default behaviour.
  - `PLATFORM_ADDRESS_SUFFIX` is `GetAtt EdgeDistribution.DomainName`, and the stack has the `EdgeAddress` output.

## Each Done-when line of part 1: test, real template, planted fail
| Line | Pass on the real edge templates | Planted fail caught |
|---|---|---|
| Origin locked | `edge.test.ts:47` (both stages) | `:67-77`: 443 from 0.0.0.0/0, 80 from ::/0, a second prefix list, a duplicate, an inline open rule, a 443 listener. Also `:212-243` (outside group, Fn::Sub, Fn::If) and `:285-291` (Select over a literal list, Properties as an intrinsic) |
| Header and TLS rule, 426 | `:47` | `:79-89` (forward default, no header, wrong value on either side, weaker TLS, no 426, stray redirect, second forward); `:245-251` (426 read before the forward rule) |
| No cache on /api | `:47` | `:92-98` (CachingOptimized, a cached `/api/*`, Host dropped, cookies dropped, fewer methods) |
| Assets | `:47` | `:100-103`; `:253-256` (DefaultTTL, legacy TTLs) |
| Headers | `:47` | `:105-113` |
| Viewer | `:47` | `:115-125` |
| Timeouts | `:47` | `:127-133` |
| Logs | `:47` and `:49-53` (`bucketFindings`) | `:135-151` |
| Modes | `:162-185` | Refusals in words for each combination the spec names; production on `none` without edge, refused in the same words (`:163`) |
| Nothing else moves | `:49-55` (every estate guard on both stages and the whole app) | `:199-207` (hashes); `:267-274` (`noEdgeFindings`: no CloudFront type in a domain or F3 stack) |

## The guards a weaker template must not pass (my own attacks, beyond the planted ones)
- **The allow list fails closed.**
  - The allow list admits only `Fn::Join`, `Fn::GetAtt`, `Fn::Select` over `Fn::Split`/`Fn::GetAZs`, `Fn::Split` and `Fn::GetAZs` (`service-checks.ts:506-522`). Each of these yields a string, or a value that every check compares to an exact literal.
  - So a `Ref` to a parameter, an `AWS::NoValue`, a `Fn::Join` that builds `*`, or a `GetAtt` in any read position gives a finding; none can hide a list or an object.
  - I tried a `Ref`/`NoValue` in place of each of these: `SecurityGroups`, `SecurityGroupIngress`, `LoadBalancerAttributes`, `Conditions`, `CustomErrorResponses`, `CacheBehaviors` and `DistributionConfig`. Each read either fails or is reported "cannot be read".
- **Ingress through `GetAtt GroupId`** is read: `refId` handles both `Ref` and `GetAtt` (`service-checks.ts:16`). A rule whose group cannot be read is a finding (`:533`).
- **The origin value must match on both sides.** It is the exact `Fn::Select 2 / Fn::Split "/" AWS::StackId` (`:497`), required on both the distribution and the rule (`:572`). The distribution carries only that one custom header (`:620`). The GUID is index 2 of `arn:…:stack/<name>/<guid>`, which is right.
- **Rules:** exactly one forward rule with exactly two conditions, one 426 rule with exactly one condition, and the forward rule first (`:573-589`). Any other action is a finding.
- **Cache:** the default behaviour must use the managed `CachingDisabled` id. There may be exactly one other behaviour, `/assets/*`, and an origin request policy given as a managed id instead of this stack's policy fails `fwdOk` (fails closed).
- **Context guards** (`service.ts:91-100`, `estate.ts:126-127`): any `xr:edge` value makes production no-domain, and then `AppService` refuses anything but `cloudfront`. `xr:cfPrefixList` without edge is refused. `xr:certArn` with edge is refused.
  - The certificate ternary at `service.ts:99` reads as `(noDomain && !edge) ? … : (!edge && certArn !== undefined)`, which is correct.
  - The early `return` in edge mode (`:300`) mirrors F3's (`:310`). Nothing after it applies to a no-domain stack.

## Docs and the gate note
- **README "Edge mode", RUNBOOK §2 and §3, and the gate note** say nothing false that I found.
- **Unconfirmed AWS facts are marked**, each one: the `CloudFront-Viewer-TLS` value format and `*` matching on it, that CloudFront refuses a self-signed origin, the default certificate's minimum TLS, the ACL need for logs, the prefix list's weight against the rule quota, edge metrics in us-east-1, and cost.
- **The data-location point is marked "Unconfirmed: no counsel".** The gate note says plainly that TLS ends at an edge that may be outside Canada and that the origin hop is plain HTTP.
- **The RUNBOOK names the production-without-`xr:edge` trap.** A command-line deploy without the edge settings would rebuild production in domain mode. The RUNBOOK says this, and the Lead ruled that the guard is a later row.
- **`PLATFORM_EDGE` is safe before part 2 lands.** It is unused until then, and the loader does not refuse unknown names.

## Findings
**Nits (1 of at most 3)**
1. **Nit: the PR body is stale.** Bug class: stale record.
   - Where: `product/screens/PF-8cf/pr-body.md:47-48` says "On head bb9d0d047 … 175 passed", and the round table at `:59` ends at round 3, "not run".
   - Why it is stale: the head is 5aea55de4 with 176 tests. The table has no row for round 3's records (review Approve at bb9d0d047, breaker R3-M1), the fix in 5aea55de4, or this fresh review.
   - Fix: update the Checks head and count, and add those rows.

## Questions (left out, for the Lead's X-rows; no new scope asked)
- **Bearer tokens through CloudFront (AWS proof).** The app reads `Authorization: Bearer` (`api/src/platform/identity/guard.ts:106`, `client-identity/guard.ts:67`, `features/case-firm-door.ts:63`).
  - The default behaviour is `CachingDisabled` plus an all-viewer origin request policy. I believe CloudFront forwards `Authorization` in that setup, but it is Unconfirmed (AWS docs are blocked here).
  - The AWS proof list checks health, HSTS, Host and TLS 1.1. One authenticated (Bearer) API request through the distribution would show it.
- **Already logged, not repeated:**
  - A guard refusing a production deploy without `xr:edge`: a later row (Lead 19).
  - The production smoke's firm address in edge mode: PR-body Question 2.
  - `exposureFindings` missing split CIDRs on the tasks' port: break R2-m3, pre-existing.
  - An edge alarm in us-east-1: needs a region-guard decision.
  - A556 and A565 as DECISIONS.md rows before the label: Lead.

Fresh reviewer: Approve 5aea55de46fd43449c3a00f410177bb77b8f9089
