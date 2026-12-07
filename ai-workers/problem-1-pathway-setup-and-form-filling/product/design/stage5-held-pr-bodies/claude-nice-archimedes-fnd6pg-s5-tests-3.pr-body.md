Title: clean-up stage 5 (tests, part 3 of 3): journeys, qa, runtime and fixture tests read outside paths through packages/repo-paths (Track C3)

**Held (Lead ruling 7 Dec): stage 5 waits until 110 lands. Pushed only after the Lead says so.** Tests plus the shared hub `engine/repo-paths.ts` (a re-export, no logic): no other app code, `.github/`, hook, tool, settings or `.claude/` file. **Depends on `claude/nice-archimedes-fnd6pg-s5-walks-paths` (gate, the founder merges), which must merge first: the journeys now read `packages/repo-paths` (check_walk_plan W8).**

## What and why
Track C3, repository clean-up plan stage 5 (`product/design/repo-cleanup-plan-2026-11-27.md`; P-674 to P-677), tests area split in three PRs under 800 lines. Each test that climbed out of the studio by counting `..` (or typed the long folder name) now asks `engine/repo-paths.ts`, the studio's one door to `packages/repo-paths`. The folder move (stage 6) then changes the package's `LAYOUT`, not 127 test files. What the tests check is unchanged.
* `engine/repo-paths.ts` is the same file as in the other stage-5 branches (they merge cleanly in any order).
* A path out of the studio becomes `repoPath("<area>", …)`, the root `REPO_ROOT` (imported under that name, because many tests have their own `ROOT`), and a typed folder name `` `${LAYOUT.studio}/…` ``. Paths inside the studio stay relative to their file.
* Constants left unused by the rewrite (`STUDIO`, `PROTO`, `dirname`, `fileURLToPath`) are removed, so no file goes over its eslint suppression count.
* Not changed: `tests/check_repo_paths.ts` (it compares the package with the old folder counting), `tests/scout/` (stage 3 retires it), comment-only run examples.

## Proof (whole tests area, then per part)
* Every changed test, on this tree and on main: the same result, except `check_walk_plan` W8 on part 3 without the gate PR (18/19 → 19/19 with it).
* eslint over the changed files: findings identical to main (0 new). esbuild parses every changed file. A name-clash scan (an import shadowing a local) finds 0.
* `tests/check_walk_plan.ts` on this branch: 19/19 with the gate PR, 18/19 without.
* 128 files changed, 300 insertions(+), 168 deletions(-).

## Done when
ci and pr-suites green; a fresh reviewer's `Reviewer: Approve <head>`.

## Explainer
What changed: the tests ask one helper where shared folders are, instead of counting folders up from themselves.
Why: so the coming folder move breaks no test.
What could break: a test run outside a full copy of the repository (no root `AGENTS.md`) now stops with a clear message.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovWDwxJtMdx21qQEpF
