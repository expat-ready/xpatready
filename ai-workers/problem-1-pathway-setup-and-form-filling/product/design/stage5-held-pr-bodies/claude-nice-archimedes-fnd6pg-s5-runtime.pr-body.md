Title: clean-up stage 5 (runtime): api/src and engine read outside paths through packages/repo-paths (Track C3)

**Held (Lead ruling 7 Dec): stage 5 waits until 110 lands. Pushed only after the Lead's "hold lifted".** No `.github/`, hook, tool, settings or `.claude/` file is touched. `studio/Dockerfile` and its ignore list change (two lines): read them first.

**Depends on `claude/nice-archimedes-fnd6pg-s5-walks-paths` (gate: `walks.yml` and `studio/tools/walk-plan.mjs`, the founder merges), which must merge first.** The journeys now read `packages/repo-paths` through `engine/repo-paths.ts`. Without that PR, `tests/check_walk_plan.ts` W8 fails (18/19): `walks.yml`'s pull_request paths miss `packages/repo-paths/index.ts`. With it, 19/19.

## What and why
Track C3, repository clean-up plan stage 5, area 1 of 4 (`product/design/repo-cleanup-plan-2026-11-27.md` phase 5; P-674 to P-677): the app's runtime code stops counting `..` folder levels or naming the long folder, so the folder move (stage 6) changes `packages/repo-paths` `LAYOUT` and one import line, not the app. Behaviour is unchanged.

* New `studio/engine/repo-paths.ts`: the studio's one door to `packages/repo-paths` (one relative import; no decorators, so gate B's tsx and plain tests load it).
* `api/src/core.ts`: `STUDIO`, `PROTOTYPE`, `SOLUTION`, `OFFICIAL` from `repoPath(area)`; `ROOT` from the package (found by AGENTS.md). Every consumer of core's constants (sources.ts, demo.ts, …) follows without an edit.
* `engine/import.ts`, `engine/validate.ts` (also the predicate schema), `engine/field-format.ts`, `api/src/canada.ts`, `filing.ts`, `fill-trials.ts`, `own-yes-no.ts`, `sample-validated.ts`, `sources.ts` (the run-file prefix was the long folder name typed out).
* `Dockerfile` copies `packages/repo-paths`; `Dockerfile.dockerignore` lets it in. Without it the image's API would not start.
* Paths inside the studio stay relative to their file: the studio moves as one folder.

## Proof
* Old and new paths compared for every area used (studio, prototype, solution, root, official/ircc, prototype/contracts, prototype/expected): 7/7 identical. Nothing sets `REPO_ROOT` (`git grep`), so the package's override cannot change a path.
* The nine changed modules load under tsx; `core.ts`, `engine/import.ts` and `canada.ts` give the same `SOLUTION` and `OFFICIAL`; the official manifest reads (57 items).
* `tests/check_repo_paths.ts` 21/21, `tests/check_engine.ts` 44/44, `tests/check_forms_f3a0.ts` 7/7 (local, Node 22; CI runs Node 24).
* `product/tools/typecheck.mjs` (CI's type check, 12 GB heap): api 2,112 files, web 465 files, 0 errors in any changed file. Its 8 "new" errors locally are all `p2/` and `contracts/` files missing `ajv` and `@anthropic-ai/sdk`, the prototype packages CI installs with `cloud-setup.sh` and this copy did not.
* After: the escape scan over `api/src` and `engine` finds no path that climbs out of the studio (one hit left: `join(NODE, "..")`, the Node binary's folder).

## Done when
ci and pr-suites green; the image builds and `/api/health` answers (deploy-synth / skeleton job); a fresh reviewer's `Reviewer: Approve <head>`.

## Explainer
What changed: the app now asks one helper where the shared folders are, instead of each file counting folders up from itself.
Why: so the coming folder move is one line in one place, not dozens of hidden breakages.
What could break: a server copy that holds the app but not `packages/repo-paths` or the root's `AGENTS.md` refuses to start, with a clear message. The image now copies both.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovWDwxJtMdx21qQEpF
