Title: pipeline: staging deploys itself on each merge to main (L-PIPE10) — founder merges

**L-PIPE10**, ruled by Lead 59 at 06:2x IST on 8 Dec on the founder's "Yes, send to Lead 59". Tooling and workflow files only; no product behaviour change. Pipeline files (`.github/workflows/deploy.yml`, `ci.yml`): **the founder merges** (person-merge rule), and only after R1.1 and R1.5 are proven on staging today. Live AI off, US$0.

**Merging this PR is itself the first auto-deploy**: it changes `deploy.yml` and the runbook under the studio folder, so the push to main starts a `deploy` run (staging only; production skipped).

## What changes
`.github/workflows/deploy.yml`:
1. **Start rules.** `on:` gains `push: branches: [main]` with `paths:` the studio folder (`…/prototype/studio/**`) and `.github/workflows/deploy.yml`, so a records-only or qa-only merge builds no image. `workflow_dispatch` stays.
2. **Gate** (was line 57): it now lets through `push:refs/heads/main` and `workflow_dispatch:refs/heads/main` (a `case` statement). Everything else is still refused in words. The repository check, the main-only check and the role-ARN checks are unchanged.
3. **Production never runs on a push.** Its `if:` is now `github.event_name == 'workflow_dispatch' && vars.AWS_PRODUCTION_DEPLOY_ROLE_ARN != ''`. `environment: production` and its approval (P-875) are unchanged.
4. **Queueing (P-371).** `build` gets `concurrency: { group: deploy-staging-build, cancel-in-progress: false }`, the same shape as staging's `deploy-staging`. A newer run replaces a build that is still waiting, never one that is building. Staging's group is unchanged.
5. The smoke test and its rollback are unchanged. A failed auto-deploy shows as a red `deploy` run on main, which lead-watch sees.

**AWS trust: no change.** `deploy-access.ts:44` trusts only `…:ref:refs/heads/main` for staging. A push to main from a job with no `environment:` presents that same subject, so no environment was added to gate, build or staging.

Also changed:
- **`ci.yml`**: one line in the tools step runs `check-deploy-trigger.sh` (below), so these rules stay guarded.
- **`RUNBOOK-deploy.md`**: §1.4 and §2.1 now describe the push start.

### Challenge (never deviate silently): build's group name
The brief said to give build "the same concurrency as staging (deploy-staging style)". I took "style" to mean the same shape in a group of its own, `deploy-staging-build`, rather than the shared `deploy-staging`.

Evidence: GitHub keeps one running and one pending job per concurrency group, and a newly pending job cancels the older pending one. With one shared group:
- run 1's staging job (pending once its build finishes) and run 2's build (pending) would replace each other;
- either run 1 never deploys, or run 2 is cancelled before it builds.

With two groups, builds run in order, staging deploys run in order, and the newest digest wins. Test T4 checks that the two groups differ. If the Lead wants one group, it is a one-word change.

## Duplicate check (what I searched)
- `BACKLOG.md`: grep for `auto-?deploy`, `deploys itself`, `deploy on merge`, `PIPE10`. No row found.
- Open PRs: `gh api repos/expat-ready/xpatready/pulls?state=open&per_page=100`, filtered for deploy/pipe/staging. Found only #5888 (L-PIPE9 quality gates) and #5684 (SES sender). Neither touches deploy triggers.
- `.github/workflows/`: deploy-synth.yml (synth on PRs, no deploy), nightly, qa-pr-opener, ready-opener, skeleton and walks-*. None deploys on a push or reads `deploy` runs.
- `prototype/studio/deploy/`: the RUNBOOKs, cdk and compose.test.yml. Nothing about deploying on merge.

## Proof plan (before the merge: script tests, exit codes quoted)
- **`bash ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/check-deploy-trigger.sh`** passes on this branch: 39 passed, 0 failed, **exit 0**. Run against `origin/main`'s deploy.yml it gives 28 passed, 11 failed, **exit 1**, so the test detects the change. It reads deploy.yml with a YAML parser and covers:
  - **T1 gate.** Runs the real gate step under bash.
    - Passes, exit 0: push on main; dispatch on main.
    - Refuses, exit 1: push or dispatch on another branch, a tag, `pull_request`, `pull_request_target`, `schedule`, `refs/heads/main-x`, a push in another repository, a wrong staging role ARN.
  - **T2 paths filter** (GitHub glob rules).
    - Starts a deploy: an app change, the Dockerfile, a migration, deploy.yml itself, records plus an app change.
    - Starts none: records only, qa only, another workflow, a product tool, a sibling of the studio folder.
    - Also checked: main only, no tags, dispatch kept.
  - **T3 production.** The real `if:` is evaluated: skipped on a push (role variable set or empty); runs only on dispatch with the variable set; `environment: production` and `needs: staging` kept.
  - **T4 trust and queueing.** Gate, build and staging have no environment. deploy-access.ts still trusts only `ref:refs/heads/main` for staging. Build and staging queue with cancel-in-progress false in different groups. There is no workflow-level concurrency.
- **actionlint v1.7.7** (built with `go install`) on `deploy.yml` and `ci.yml`: **exit 0**. Shellcheck is not installed in this container, so actionlint's shell-script pass did not run.
- `check-workflow-security.sh`: 24 passed, **exit 0**. `ci-and-lists.mjs`: **exit 0**. `check-docs.sh`: **exit 0**.

## Done when (the Lead's; after the founder merges)
1. A test push of an app change to main deploys staging with the same image digest the build made, and the smoke test passes. Quote the run id.
2. A records-only push to main starts no `deploy` run. Quote the push's commit and the empty run list for it.
3. The production job shows **skipped** on both.

The merge of this PR is itself step 1's first push.

## Rows for the Lead
- **BACKLOG / STATE:** L-PIPE10 is in review on `claude/pipeline-staging-autodeploy`, founder merge. After the merge, record the first auto-deploy's run id and digest under Done when.
- **DECISIONS (if the Lead agrees):** "Staging deploys itself on each push to main that changes the studio folder or deploy.yml. Production deploys only by hand, with its approval (P-875). Builds and staging deploys queue separately: a newer run replaces a waiting one, never a running one (P-371)."
- **CAPABILITIES / runbook owners:** §2.1 of RUNBOOK-deploy.md now describes the push start.

No `.claude/lane` was created (P-948).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovkTT1ABCYQknfxj1F
