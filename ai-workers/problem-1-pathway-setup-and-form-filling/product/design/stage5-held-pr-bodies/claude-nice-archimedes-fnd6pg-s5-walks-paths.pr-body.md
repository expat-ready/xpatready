Title: walks: packages/repo-paths in walks.yml's paths and walk-plan's APP (clean-up stage 5 prerequisite, Track C3)

**Gate files: `.github/workflows/walks.yml` and `prototype/studio/tools/walk-plan.mjs`. The founder merges.** Held with the rest of stage 5 until the Lead says 110 has landed.

## What and why
Clean-up stage 5 (`product/design/repo-cleanup-plan-2026-11-27.md`, P-674 to P-677) makes the studio read paths outside itself through `packages/repo-paths`, by way of `studio/engine/repo-paths.ts`. The journeys import that file through `api/src/core.ts` and the test helpers, so they now read `packages/repo-paths/index.ts` too.
* `walks.yml`: `packages/repo-paths/**` joins the pull_request paths (and the comment's list of folders), so a PR changing the package starts the walk plan. `tests/check_walk_plan.ts` W8 demands this.
* `tools/walk-plan.mjs`: `APP` gains `"packages/repo-paths/"`. W10 keeps `APP` equal to those paths; it also means a merged PR changing the package counts as an app change on main.

The stage-5 runtime PR (`claude/nice-archimedes-fnd6pg-s5-runtime`) and tests part 3 (`…-s5-tests-3`, the journeys) need this PR merged first. The acceptance area and tests parts 1 and 2 do not.

## Proof
* On main with this change: `tests/check_walk_plan.ts` 19/19 (adding a path the journeys don't read yet is harmless).
* On tests part 3 with this change: 19/19. Without it: 18/19, W8 `missed: ["packages/repo-paths/index.ts"]`. The runtime branch alone also fails W8.
* `node tools/walk-plan.mjs selftest`: T1 to T26 hold.

## Not in this PR
Other path-filtered workflows (`ci.yml` routes by script; `.mergify.yml` lists `packages/xfa-engine/**` for its own check) don't need `packages/repo-paths` for stage 5: no stage-5 PR changes the package. A later PR changing the package itself will want `packages/repo-paths/` in `.mergify.yml`'s scope rules too (a founder-merged change, like the `packages/xfa-engine` lines); the stage-6 move list already plans to generate the path filters from the package.

## Done when
ci green; a fresh reviewer's `Reviewer: Approve <head>`; the founder merges.

## Explainer
What changed: the walk-test trigger now also watches the small shared "where are the folders" package.
Why: the app's walk tests start reading that package once stage 5 lands; a change to it must start them.
What could break: nothing at run time; one more path can start the cheap planning job.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovWDwxJtMdx21qQEpF
