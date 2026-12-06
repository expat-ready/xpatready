# Every pipeline and quality need, mapped to a built-in (3 Dec 2026, about 06:05 IST)

Rule (founder 3 Dec): use what already exists and is proven; write custom code only where nothing exists. Four researchers read the official pages on 3 Dec (GitHub, Claude Code, the standard quality tools) and our own app. "Checked" = official page opened that day; "to confirm" = well-known official feature not re-opened. Sources at the end. Companion files: `../history/lab-2026-12-06/lab-audit-2026-12-03.md`, `lab-cleanup-checklist-2026-12-03.md`.

## 1. The picture in one table

| Layer | Built-in that does the job | What we run today | Custom left after the change |
|---|---|---|---|
| Merge gate | GitHub ruleset on `main` (PR, required checks, 1 approval of the latest push) | Comment line → script → label | None |
| Approval | Claude Approvals (policy file, `claude[bot]` review) + Claude Code Review on risky paths | Reviewer line from the owner's account | The policy file |
| Queue | Mergify (kept) or GitHub merge queue | Mergify with 8 custom conditions | Mergify scopes only |
| Fixing red PRs | PR Steward / Auto-fix | Lead and lanes by hand | None |
| Watching | Cloud scheduled tasks; Projects overview | Mac enforcer, lead-watch, desk scripts | Prompts only |
| Security | Secret scanning + push protection, CodeQL, Dependabot, dependency review | Partly on; plus home-made audit report | A names check, a path check |
| Tests | Vitest, Playwright Test, JUnit and HTML reports | 1,177 home-made scripts, bash runner | Domain fixtures only |
| Status | GitHub Projects | Hand-edited capabilities file, cockpit scripts | Capability list |

## 2. GitHub: need → built-in

| Need | Built-in (where) | State in our repo | Note |
|---|---|---|---|
| CI must pass before merge | Ruleset "Require status checks" (checked) | **On** | |
| One approval tied to the latest push | Ruleset "Require a pull request": approvals 1, dismiss stale, approval of most recent push (checked) | **Off** (0 approvals) | Author's own account never counts; `claude[bot]` is the second identity |
| Merge when green | "Allow auto-merge" repository switch (checked) | **Off** | One click |
| Serialise merges | Mergify, or ruleset "Require merge queue" (checked) | Mergify on | GitHub's queue needs `merge_group` in CI; Mergify stays (per-area scopes) |
| A check no PR can weaken | Organisation ruleset "Require workflows to pass" (checked) | Off | The workflow is read from a named branch, not the PR |
| Protect pipeline files | Ruleset "Required reviewers" by file pattern; Approvals risky rules (checked) | Approvals rules on | CODEOWNERS cannot work with one account |
| Fast lane for pipeline changes | Ruleset bypass "for pull requests only" (checked) | Bypass list empty | A person merges a green config PR directly |
| No force push, no delete | Ruleset (checked) | **On** | |
| Secrets never pushed | Secret scanning + push protection, free on public repos (checked) | Scanning on; push protection **to confirm** | |
| Vulnerable code | CodeQL default setup; ruleset "Require code scanning results" (checked) | CodeQL runs; not required | |
| Vulnerable packages | Dependabot alerts, security and version updates, groups; `dependency-review-action` (checked) | On; 17 open alerts (1 critical), 9 unmerged update PRs | Replaces our audit report script |
| Actions hygiene | Actions policy: allow-list, SHA pinning required, read-only token (checked) | Allow-list and read-only token on; all 128 actions pinned | |
| `pull_request_target` | Blocked by default in public repos since 2 Dec 2026 unless an Actions event policy allows it (checked) | **This stalled our six gate workflows on 2 Dec** | Retire those workflows; do not rely on the allowance |
| Delete merged branches, suggest branch updates | Repository switches (to confirm) | **Off** | One click each |
| Label by path, close stale PRs | `actions/labeler`, `actions/stale` (to confirm) | Home-made | |
| Status board | Projects built-in workflows, auto-add (checked) | Not used | Needs an App token from Actions |
| Rule changes tried safely | Ruleset Evaluate mode + Rule Insights (checked) | Not used | Use for every rule change |
| AI review on GitHub's side | Copilot code review as a ruleset rule (checked) | Not used | About US$1.50 a review; alternative to Claude Code Review, not needed with it |

**No GitHub built-in exists for (custom justified, keep small, inside the one `ci` job):** blocking folders, file types and sizes on a *public* repository (push rulesets are for private repositories only); a personal-names check (custom secret patterns need a paid add-on); a PR size limit; rendering test reports (use the runner's report plus the job summary); waking an agent on PR state (Claude's scheduled tasks with GitHub triggers cover it).

## 3. Claude Code: need → built-in

| Need | Built-in (where) | State | Note |
|---|---|---|---|
| Independent review of a PR | Claude Code Review; trigger set per repository at claude.ai/admin-settings/claude-ship: once / every push / manual; Quick, Standard, Deep (checked) | On in some mode; **gives no result on our risky PRs** | Team plan; billed by tokens with a monthly cap; "pass" = no Important finding open |
| Approval recorded on GitHub | Claude Approvals, `.claude/approvals.yml` (checked) | **Enforcing since 3 Dec 06:01 IST**; approved 5 routine PRs within a minute | Public beta. Cannot read CI. **Mergify is not covered by the official pages** |
| Fix red CI, conflicts, review comments | PR Steward (same settings page), Auto-fix in sessions (checked) | Steward Manual since 30 Nov | Steward skips PRs "opened by a bot"; ours are opened by the owner account. Never approves or merges |
| Scheduled and event-driven agents | Cloud scheduled tasks: schedule (1 h minimum), API, GitHub events (checked) | One Mac task (enforcer) | Research preview; under 1 h needs Actions cron or a desktop task |
| Many builders with an overview | Projects: coordinator, threads, overview (checked) | Lanes started by hand; watching scripts | Public beta; threads ignore repository hooks |
| Hard guard rails | `permissions.deny`, auto mode, sandbox, a few hooks (checked) | 23 hook commands | Anthropic: "a hook is for a rule with zero exceptions"; at forty "most are probably preferences" |
| Instructions | CLAUDE.md under 200 lines, `.claude/rules/` by path, skills (checked) | 16 skills, long rule files | |
| Cost control | Per-service monthly caps, review and Steward analytics pages (checked) | Caps set 27 Nov | Replaces cost dashboards |
| Local quality helpers | `/code-review`, `/verify` (checked) | Custom `verify` skill | |

**No Claude built-in exists for:** a tester (qa) lane; domain checks (immigration sources, names); schedules under one hour; replies from cloud sessions to a supervisor; a hard cap on parallel threads.

**By design, never autonomous:** approving or merging changes to the policy file, review rules, workflows or settings; turning the Ship agents on or setting caps (Owner only); `@claude` commands from bots. Anthropic's own practice keeps a person on risky code and samples the automated approvals.

## 4. Product code quality: need → standard tool

Facts from our app (read 3 Dec): 832 + 149 + 35 check scripts, 74 journey walks, 87 capability packs; each prints PASS/FAIL and each suite drops, creates and migrates its own database (201 migrations). No Vitest, Jest or Playwright Test in the studio (the forms engine already uses Vitest). Lint is report-only with 3,926 suppressions in 1,002 files (already in ESLint's official suppressions format). 15 allowed type errors and 433 allowed `any`. No OpenAPI description although `STANDARDS.md` §6 requires one. Strict TypeScript, shared zod contracts (194 files) and accessibility checks (290 tests) are in place.

| Need | Standard tool | Replaces | Effort |
|---|---|---|---|
| API and unit tests | Vitest (NestJS's own default for new projects), one template database cloned per worker | 1,016 scripts, bash runner, per-suite database build | Large |
| Browser journeys | Playwright Test: fixtures, shards, merged report, traces, flaky status | 216 library suites, journey videos, flaky ledger | Medium |
| Only affected tests on a PR | Vitest `--changed`, Playwright `--only-changed` | `select-suites.mjs` | Medium |
| Test reports on the PR | JUnit + merged HTML report, a reporter action | PASS/FAIL printing, evidence lines | Small |
| Lint and types that block | ESLint suppressions (official), `tsc` with zero allowed errors, knip | Report-only lint, home-made baselines | Small |
| Tests that really assert | Coverage on changed lines; StrykerJS incremental (niche, but fits agent-written tests) | "Mutation:" line in PR text | Medium |
| Safe database changes | `prisma migrate diff --exit-code`, Squawk (PostgreSQL migration linter) | Four home-made migration scripts | Small |
| API contract | `@nestjs/swagger` + `oasdiff` breaking-change check | Nothing today (a gap against our own standard) | Small |
| Deploy checks | `cdk diff` on the PR, cdk-nag | Hand-written template checks | Small |
| Accessibility | `@axe-core/playwright` | Already in use | Keep |
| Which capability works | Playwright tags by capability ID → a status table → Projects | Hand-edited capabilities file | Small |

**First step that needs no rewrite:** one standard test file runs each existing script as it is and asserts exit code 0. Reports, shards and summaries become standard at once; conversion then goes area by area behind it, with a count check so the number of tests never falls.

**Stays custom because it is our product:** immigration rule and form fixtures, PDF form comparisons, the firm-isolation test matrix, the capability list, the cost guard on paid AI calls.

## 5. Open risks found by this research

1. **Claude Code Review returns no result on risky-path PRs**, so Claude never approves them. The trigger is an Owner setting in the Team organisation; not readable from the signed-in browser account.
2. **Mergify + Claude Approvals is undocumented.** Two built-in ways to connect them, to test in Evaluate mode: (a) the ruleset requires 1 approval and Mergify reads GitHub's decision; (b) risky rules become `claude: blocks` so the "Claude Approvals" check itself fails until review passes, and both GitHub and Mergify require that check.
3. **PR Steward may skip our PRs** depending on who opens them; test on one PR before relying on it.
4. **Claude Approvals and Projects are public beta; scheduled tasks are research preview.** Keep `ci` as the hard gate; these sit beside it.

## Sources
GitHub: rulesets https://docs.github.com/en/enterprise-cloud@latest/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets · bypass https://docs.github.com/en/enterprise-cloud@latest/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/creating-rulesets-for-a-repository · auto-merge https://docs.github.com/en/enterprise-cloud@latest/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/automatically-merging-a-pull-request · merge queue https://docs.github.com/en/enterprise-cloud@latest/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue · security features by plan https://docs.github.com/en/get-started/learning-about-github/about-github-advanced-security · `pull_request_target` https://docs.github.com/en/enterprise-cloud@latest/actions/reference/security/securely-using-pull_request_target · Actions policies https://docs.github.com/en/actions/how-tos/administer/control-workflow-execution · Projects https://docs.github.com/en/issues/planning-and-tracking-with-projects/automating-your-project/adding-items-automatically · Copilot review https://docs.github.com/en/copilot/concepts/agents/code-review
Claude Code: https://code.claude.com/docs/en/claude-ship · /code-review · /code-review-setup · /code-review-costs · /approvals · /approvals-policy · /approvals-github-rules · /pr-steward · /routines · /claude-projects · /permission-modes · /best-practices · https://claude.com/blog/how-anthropic-secures-its-ai-native-software-development-lifecycle
Quality tools: https://docs.nestjs.com/recipes/swc · https://vitest.dev/guide/cli · https://playwright.dev/docs/test-cli · https://playwright.dev/docs/test-sharding · https://eslint.org/docs/latest/use/suppressions · https://www.prisma.io/docs/orm/reference/prisma-cli-reference · https://github.com/sbdchd/squawk · https://docs.nestjs.com/openapi/cli-plugin · https://github.com/oasdiff/oasdiff-action · https://stryker-mutator.io/docs/stryker-js/incremental/ · https://github.com/cdklabs/cdk-nag · https://dora.dev/capabilities/working-in-small-batches/ · https://2025.stateofjs.com/en-US/libraries/testing/
