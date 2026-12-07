Title: clean-up stage 5 (acceptance): acceptance packs read outside paths through packages/repo-paths (Track C3)

**Held: stage 5 stays local until the Lead says 110 has landed.** No `.github/`, hook, tool, settings or `.claude/` file.

Independent of the walks-paths gate PR (`claude/nice-archimedes-fnd6pg-s5-walks-paths`): no journey reads the changed acceptance files, so `tests/check_walk_plan.ts` stays 19/19 on this branch alone. The runtime area and the tests parts do need that PR first.

## What and why
Track C3, clean-up stage 5, area 2 of 4 (`product/design/repo-cleanup-plan-2026-11-27.md` phase 5). The acceptance packs stop counting `..` levels to reach `prototype/`, `official-sources/` or the repository root, so the folder move (stage 6) changes `packages/repo-paths` `LAYOUT`, not the packs. Behaviour is unchanged.
* `studio/engine/repo-paths.ts`, the studio's one door to `packages/repo-paths` (byte-identical to the runtime area's copy: whichever merges first adds it, the other merges cleanly).
* 18 paths in 15 files: `C1.6`, `C2.4`, `C2.6`, `C3.4`, `C3.12`, `C4.5`, `C6.5`, `C7.3`, `C9.1`, `C11.8`, `C11.15`, `lib/application-type.ts`, `lib/declared.ts`, `lib/pack1.ts`, `lib/pack2.ts`. Rewritten by a codemod that resolves each climbing `join(...)` to its folder and names the area (`repoPath("official", "ircc")`, `repoPath("prototype", "p2", "runs")`, `ROOT` for `.tools/`), then three by hand (`C1.6` prompts, `C7.3` the Python path, `C11.8` the spelled-out studio path → `${LAYOUT.studio}`).

## Proof
* The escape scan over `acceptance/` finds nothing left but one comment line (a run example in `C11.8`).
* `eslint` on the changed files: clean. `lib/pack1.ts`, `pack2.ts`, `declared.ts`, `application-type.ts` load under tsx; `RUNS` resolves to the same folder and exists.
* **Suite selection unchanged:** `select-suites.mjs` finds a data file's readers by its folder names as quoted strings, and `repoPath("official", …)` no longer spells `"official-sources"`. Fed 8 data files (the IRCC manifest, a form, a checklist, a Canada page, a p2 run, a p2 prompt schema, an expected source text, a p1 inventory), main and this branch select the same 846 suite lines; only one "through" note differs (`C1.6` now names `"p2", "prompts"` itself).

## Done when
ci and pr-suites green (gate B runs the packs these touch); a fresh reviewer's `Reviewer: Approve <head>`.

## Explainer
What changed: the acceptance tests ask one helper where the shared folders are.
Why: so the folder move is one line, not fifteen hidden breakages.
What could break: a pack whose data folder is not found would fail loudly, not silently pass; the paths are checked identical.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovWDwxJtMdx21qQEpF
