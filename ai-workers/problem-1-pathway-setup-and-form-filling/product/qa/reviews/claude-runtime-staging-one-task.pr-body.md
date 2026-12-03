Title: pipeline-free deploy: R1.1 staging may run one app copy

No `.github/` change, no schema, no app code, no new package. Only `studio/deploy/cdk/` (lib/service.ts, lib/estate.ts comment, README.md, test/service.test.ts). Synth only: no AWS account, no network.

Item: **R1.1** (Hosting, data, backups and logs in Canada). The founder chose staging with one app copy (relayed by Lead 7, 3 Dec 13:4x IST). Duplicate check: searched BACKLOG*.md, open PRs and main's `deploy/cdk` for `serviceTasks` and "one task"/"one copy": none; #4758 (PF-8cf part 2) touches no CDK code.

## What and why
`-c xr:serviceTasks` accepted 0 or 2. It now accepts **0, 1 or 2 for staging**; production keeps 2 only. A 0 or 1 meant for production is refused in words, `xr:serviceTasks=1 is for staging only: production always runs 2 tasks` (and the context never reaches production anyway: `estate.ts` passes production no value). Near misses (` 1`, `01`, `1.0`, `[1]`) are refused as before, with the message `xr:serviceTasks must be 0 or 1 or 2 (default 2)`. A one-task staging deploys without dropping to zero: minimum 100 % and maximum 200 % start the new task before the old one stops. `deploy.yml` reuses the previous template, so once staging is deployed with `=1`, later deploys keep 1. Edge mode is unchanged; staging stays in its domain mode.

## Done when (`deploy/cdk/test/service.test.ts`, `npm test`)
- [x] Pass: `xr:serviceTasks=1` (string and number) gives staging DesiredCount 1, in domain and no-domain mode; production stays 2.
- [x] Fail: `AppService` with `stage: production` and 1 (number or string) is refused with the new words; near misses refused with the updated message.
- [x] The two-task estate rule (`spreadFindings`) still names a one-task staging (a deliberate staging setting, never the default).
- [x] A one-task staging rollout keeps minimum 100 %, maximum 200 % and the circuit breaker with rollback, in domain and no-domain mode (Copilot's finding 1); setting minimum to 0 fails the test (run here).
- [ ] ci green.

Stop after 3 tries on one failure, then ask the tech lead (LR-121).

Mutation: putting the old production guard back (`tasks === 0`) fails the new test (run here); the reviewer put main's `service.ts` back and both service-count tests fail with `xr:serviceTasks must be 0 or 2`.

## Checks
- `npm test` (deploy/cdk): 177 passed, 0 failed (176 before, 1 new; the Copilot fix adds asserts to it); `npm run synth` exit 0; eslint on the two TypeScript files exit 0.

## Review (P-303)
| Round | Head | Reviewer (Opus) |
|---|---|---|
| 1 | 0f02fa6ef | **Approve**; 1 Nit (two-task wording), fixed in the CDK files this PR touches (service.ts comment, README) |
| 2 | 97994bcba | **Approve** (diff only) |

## Copilot (review on 97994bcba), answered here (this lane cannot post PR comments)
1. **Medium, "Assert one-task rollout configuration in the test":** agreed and fixed: the one-copy test now asserts `MinimumHealthyPercent` 100, `MaximumPercent` 200 and `DeploymentCircuitBreaker` `{ Enable: true, Rollback: true }` on both staging modes; a planted minimum of 0 fails it.
2. **Low, "Preserve the chosen staging task count in redeployment guidance":** agreed and fixed in README: after the secrets, redeploy with the chosen count (staging 1, or 2), step 4 says `-c xr:serviceTasks=1`, and the restart wording now says a deploy briefly runs the new copy beside the old one, while between deploys a crashed task leaves staging unanswered until ECS replaces it.

Docs read: none (no new library API).

On the demo: nothing changes (deploy code only). Cost: US$0 here; on AWS one staging task instead of two halves staging's Fargate task cost (estimate not recomputed; Questions 1).

## Questions
1. `product/design/aws-staging-needs-2026-12-03.md` still plans and prices staging at 2 tasks (row 6, the cost table, step F's `-c xr:serviceTasks=2`). Recommendation: the tech lead updates it to `=1` and halves the task line.
2. Still saying "two keep serving" (outside this PR's ask, left unchanged): `deploy/RUNBOOK-deploy.md:49` and `tools/rollback.sh:10`. Recommendation: the next row that touches them says "never below the desired count (staging may run 1)".
3. Per-task limits that assume two tasks (`identity/session/sign-in.ts:11`, `files/uploads/rail.ts:19`) make staging's sign-in limit half the intended total: stricter, not looser. Worth knowing when R1 proofs test sign-in limits on staging.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJsCMPBFCJaXnhcgowE
