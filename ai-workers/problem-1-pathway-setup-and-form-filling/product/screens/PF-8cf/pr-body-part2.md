App code only, no migration, no shared contract (`api/src/main.ts`'s static block moves to a new module; the `PlatformConfig` type gains one field), no new package, no `.github/` change.

Item: **R1.1** (Hosting, data, backups and logs in Canada), row **PF-8cf part 2** (the app behind CloudFront) plus **PF-8d (ready names environment)**, which has no BACKLOG row yet (Question 1). Started by Lead 6 (3 Dec 12:23 IST) under founder A589 / P-895. Part 1 (deploy/cdk, the distribution and the origin lock) merged in #4603; it already sets `PLATFORM_EDGE=cloudfront` in edge mode.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md for "PF-8cf", "PF-8d", "PLATFORM_EDGE", "environment" on the ready route; open PRs (Lead 6 read origin/main c2ed00c1e at 12:23 IST: no open PR on PF-8cf part 2); main's code (`PLATFORM_EDGE` only in deploy/cdk; `health.ts` had no "environment"); qa/BUGS.md (none). None found.

## What and why
- **(a) The client address behind CloudFront.** Behind CloudFront the last `X-Forwarded-For` hop is the CloudFront edge (the load balancer appends it), so every sign-in through one edge shared one limit and one audit address. With `PLATFORM_EDGE=cloudfront`, `signInAddressOf` (`identity/session/routes.ts`) takes the second-to-last hop, the one CloudFront appended: the viewer. Anything a viewer writes in the header sits further left and is never read. A single hop keeps the last one (the stricter, edge-wide reading). Without the setting nothing changes. This is trusted only because part 1 locks the load balancer to CloudFront. The other `req.ip` readers are not this row's (the row says so).
- **(b) Cache headers** (`main.ts`'s static block, moved to `platform/http/web-static.ts` so it can be tested on a bare app): a real `/assets/` file answers `public, max-age=31536000, immutable`; a missing one answers 404 `no-store`, never `index.html` (a rolling deploy would otherwise cache the page under an asset name); `index.html` (every page path, and `/index.html` itself) answers `no-cache`. C6.16 and FO-6cs's `no-referrer` on `/link` and `/sign/` moves unchanged.
- **(c) `PLATFORM_EDGE`** (`none` or `cloudfront`, default `none`) joins the one settings loader; any other value is refused in words, naming the setting, never the value.
- **PF-8d:** `GET /api/health/ready` answers `environment` (`local`, `test` or `production`; only the name, no other setting), which `tools/deploy-smoke.sh` needs; without it the first deploy's smoke ends red and the deploy rolls back (`design/aws-staging-needs-2026-12-03.md` point 3, `RUNBOOK-deploy.md`: "PF-8d merges before the first deploy").

## Plan
1. Loader setting; hop rule; cache headers; ready's environment. Done.
2. `tests/check_pf8cf_edge_address.ts`: a pass and a fail per line; one line added to `check_pf23_observability.ts` on a real server. Done.
3. Opus reviewer (P-303); no breaker (not money, schema, permissions or a new screen). Round 1 Changes (I1) fixed; round 2 Approve.

## Done when (`tests/check_pf8cf_edge_address.ts`, no server or database; plus `check_pf23_observability.ts`)
- [x] **(a)** with `PLATFORM_EDGE=cloudfront`, `X-Forwarded-For: 203.0.113.9, 198.51.100.7` gives `203.0.113.9` (pass); a forged `6.6.6.6, 203.0.113.9, 198.51.100.7` still gives `203.0.113.9` (fail), also through the doors' own call reading the loaded setting (review I1); without the setting the last hop is kept, as today.
- [x] **(c)** unset gives `none`; `none` and `cloudfront` are read (pass); `CloudFront`, `akamai`, `true` are refused by the loader in words (fail).
- [x] **(b)** `/assets/<real file>` answers `immutable` (pass); `/assets/missing.js` answers 404 `no-store`, not the page, on GET and HEAD (fail); `/`, a page path and `/index.html` answer `index.html` with `no-cache`.
- [x] **PF-8d** ready names `local` on a copy started with `PLATFORM_ENVIRONMENT=local` (pass, in-process and on a real server in `check_pf23_observability.ts`); with no loadable configuration it says `not set`, which the smoke refuses (fail).
- [ ] ci green on this PR.

Stop after 3 tries on any one failing check, then ask the tech lead (LR-121).

Mutation: each fail line fails on main's code (the reviewer checked: forged hop, the setting's refusal, the environment field, the missing asset); and with `edgeOfThisServer` forced to `"none"` the I1 line fails ("198.51.100.7"), run here on 9683be461.

## Checks
- `run-suites.sh --changed` selects ALL (`main.ts` is shared), so per `/next` §4 the touched files' suites ran: check_pf8cf_edge_address 15/15, check_pf23_observability 101/101, check_pf4bs_sign_in 89/89, check_pf24_secrets 84/84, check_pf24w_environment 28/28, check_pf4p_client_identity 67/67; all exit 0. The PR's GitHub check runs the rest.
- eslint on the touched files exit 0 (`main.ts`'s `any` suppressions 41 → 39); `graph.mjs --check` exit 0; `count-any.mjs --against origin/main`: 413 (base 415).
- Walk: no screen changes; a person sees the same pages (only their cache headers change).

## Review (P-303)
| Round | Head | Reviewer (Opus) |
|---|---|---|
| 1 | 6fc7214af | Changes: I1 (the setting's path to the doors untested), 2 Nits (sign-in.ts comment; catch too broad) |
| 2 | 9683be461 | **Approve** (diff-only since 6fc7214af; no new findings) |

Card: `api/src/platform/MODULE.rows/PF-8cf.md` (entry points and test). Docs read: none (no new library API; `useStaticAssets`'s `setHeaders` option is already typed in the pinned @nestjs/platform-express and exercised by the test).

On the demo: nothing visible changes; `http://localhost:4400/api/health/ready` now shows `"environment": "local"`.

Cost: US$0 (no model call, no AWS). Context share: about 35% at the PR.

## Questions
1. **PF-8d has no BACKLOG row** (Lead 6's brief: add it to this PR). Recommendation: the tech lead adds a one-line done row "PF-8d (ready names environment)" pointing at this PR; builders do not edit BACKLOG's Lead-owned rows here.
2. **IPv6 viewers** (reviewer): the per-address sign-in limit counts each full IPv6 address, so one person can rotate within a network; the per-email limit still bounds a lock-out. Recommendation: a later row counts by /64 network.
3. **AWS proof** (part of the row, held: AWS): add a sign-in through the distribution with a forged `X-Forwarded-For`, showing the audit address is the viewer's.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJsCMPBFCJaXnhcgowE
