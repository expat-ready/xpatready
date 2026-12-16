Title: runtime: DD-2a — npm test, lint, typecheck and openapi at the studio root (OpenAPI generated from the zod contracts)

**What and why.** BACKLOG row DD-2a (P-947, production readiness; the non-gate part of DD-2 CI-STANDARD). The studio's `package.json` had no scripts, so a new engineer had to know four long-hand commands. Now the studio root has the four standard entry points. Each calls the command CI already runs, so there is no second way to run them. No `.github/workflows` change: that is DD-2b (Sat 19 Dec, the founder merges).

**As built** (`prototype/studio/package.json` scripts, one new tool, one generated file):
- `npm test`: `c8 --reporter=text-summary --report-dir var/coverage bash tools/test.sh`. `tools/test.sh` (new, 2 lines of logic) runs `product/tools/run-suites.sh`: with no arguments it is the lane's own run, `--changed origin/main..HEAD` (`/next` §4); any arguments go to run-suites.sh instead (`npm test -- --only "check_engine.ts"`, `npm test -- --list`), because run-suites.sh refuses `--changed` with `--only`. c8 12.0.0 (already a devDependency) prints the line coverage % at the end; the exit code is run-suites.sh's. Coverage data goes to `var/coverage/` (git-ignored). c8's temp folder is left at its default, `<report-dir>/tmp` made absolute: a relative one was written under the repository root once run-suites.sh changed directory, and c8 read 0/0 (fixed in 71a474a492).
- `npm run lint`: `eslint . --pass-on-unpruned-suppressions`, ci.yml job gates' eslint command (without its JSON report).
- `npm run typecheck`: `NODE_OPTIONS=--max-old-space-size=12288 node ../../product/tools/typecheck.mjs`, ci.yml job types' command and heap (tsc for api and web; only errors not in `typecheck-known.txt` fail).
- `npm run openapi`: `tsx tools/openapi.ts` writes `openapi.json` at the studio root. `npm run openapi -- --check` is the freshness check: exit 1 when `openapi.json` differs from what the contracts generate now.
- `tools/test.sh` (above) and `tools/openapi.ts`. `tools/openapi.ts`: every zod schema exported by `contracts/*.ts` becomes one entry under `components.schemas`, named `<file>.<export>`, through zod 4's own `z.toJSONSchema` on a registry (draft 2020-12, OpenAPI 3.1's dialect; `io: "input"`). A schema used inside another registered one becomes a `$ref`. No new dependency, so no STANDARDS §1 gate. 171 schemas from 42 files; 0 parts zod refused (a refused part would be written as {} and printed by name; with `io: "input"` zod refuses almost nothing, because it emits only a pipe's input side). **Not expressed (review round 1, Important 2):** zod drops custom checks (`.refine`, `.superRefine`, `.check`) without a word, and no JSON Schema generator can carry a function; each place in the document that had one carries `"x-unexpressed-check": true`, including a check on the output side of a pipe, which zod leaves out with `io: "input"` (review round 2: `documents.Reject.reason`, `submission-record.CorrectNumber.uci.uci` and `.reason`), and a `.transform`, which zod writes as its input side, e.g. `z.unknown().transform(check)` as `{}` (review round 3: 14 request fields in `milestones.RecordMilestoneBody`, `CancelMilestoneBody`, `runtime.CaseDecisionBody`, `CaseReasonBody` and `CaseWithdrawBody`); 138 places, and the run prints the count. 24 places stay a bare `{}` because the contract itself declares `z.unknown()` there (e.g. `answer-keys.FamilyBody.label`, checked later by the engine): that is their schema. The schemas carry no `$id` or `$schema` (a fragment `$id` is not valid JSON Schema 2020-12; Important 1), and the document checks itself on every run: OpenAPI's name pattern, every `$ref` resolves, no `$id` or `$schema` left: exit 1 otherwise. `paths` is empty: no route-to-schema map exists in the code today (question 1).

**Done when** (row DD-2a, from the Lead's brief): each of the four commands exits 0 at the studio root on a fresh isolated copy, and a broken file makes test, lint and typecheck each exit non-zero; `npm test` prints the line coverage %; the openapi output is generated, not hand-kept, and the freshness check exits 1 after a contract change without regeneration and 0 after regeneration.
* Stop after 3 tries.

Mutation: delete rest.id instead of rest.$id (round 1's bug) -> npm run openapi -- --check exits 1 (`FAIL 171 problem(s)…: $id #/components/schemas/…`); restored: exit 0 (bf9800a2b0)
Mutation: no walk of a pipe's output side (round 2's gap) -> npm run openapi -- --check exits 1 (`FAIL openapi.json is stale`: Reject.reason loses its mark); restored: exit 0
Mutation: a pipe into a transform not marked (round 3's gap) -> npm run openapi -- --check exits 1 (stale: the 14 fields lose their mark); restored: exit 0
Mutation: engine/normalize.ts with a syntax error -> npm test -- --only check_engine.ts, npm run lint and npm run typecheck each exit 1 (below)

**Checks and results** (12 Dec; a fresh `git worktree` of the branch at 9ccd68492b in `/home/user/dd2a-fresh`, set up as cloud-setup.sh does: `npm ci` exit 0, `prisma generate` exit 0, the prototype packages `npm ci` exit 0; it uses this copy's running demo cluster through a link, since the cluster's port 54329 is fixed; every suite still builds its own isolated copy):
- `npm run openapi`: exit 0 (171 schemas; the committed openapi.json unchanged, so it is generated, not hand-kept).
- `npm run lint`: exit 0.
- `npm run typecheck`: exit 0 (`PASS no new type errors (15 known, 0 fixed)`; api 2,293 files, web 519).
- `npm test -- --only "check_engine.ts"`: exit 0, 44/44; `Lines : 69% ( 5509/7983 )`.
- `npm test -- --changed HEAD..HEAD` (what plain `npm test` runs on a branch with nothing changed, e.g. main after this merges: the smoke set): exit 1 in the fresh worktree, only `check_w1_start_setup.ts` failing (M1 and M4: its saved answer replays PARTIAL with 0 forms). The same suite fails there with `run-suites.sh --only` directly, with no npm script, so it is that worktree's setup, not this change (question 3). **In this lane's copy, same commit: `npm test -- --changed HEAD..HEAD` exit 0**, 6 PASS + check_screen01_api quarantined; `Lines : 59.95% ( 78265/130529 )`.
- Plain `npm test` on this branch selects every suite (package.json is a shared file for select-suites.mjs: about 1,050 suites, hours), so the default was shown on an empty range; a first try on the broken engine file with `--changed` selected hundreds of suites and was stopped at the 1-hour limit.

**A broken file** (`engine/normalize.ts` gains `export const broken = ;`, in the fresh worktree, never committed):
- `npm test -- --only "check_engine.ts"`: exit 1 (`check_engine.ts | FAIL | exit 1: Error: Transform failed with 1 error`).
- `npm run lint`: exit 1 (`engine/normalize.ts 121:22 error Parsing error: Expression expected`).
- `npm run typecheck`: exit 1 (`FAIL 1 new type error(s): api engine/normalize.ts(121): TS1109: Expression expected.`).

**Freshness check:** `contracts/runtime.ts`' first `z.string()` becomes `z.string().min(1)`: `npm run openapi -- --check` exit 1 (`FAIL openapi.json is stale…`); after `npm run openapi`, `--check` exit 0 (openapi.json: 2 insertions, 1 deletion). Restored: 0 files changed.

Lane checks (this copy): `node product/tools/graph.mjs --check` exit 0; `count-any.mjs --against origin/main` 413, the same as the base; `module-cards.py` exit 0; `run-suites.sh --changed` selects every suite (package.json is shared), and no suite reads the new files, so per `/next` §4 the PR's GitHub check runs them.

Duplicate check: searched BACKLOG*.md (DD-2a, DD-2b only), open PRs ("DD-2", "openapi", "package.json scripts": none but #6398, a records inventory touching no file here), main's code (studio package.json had no `scripts`; no openapi file or generator) and qa/BUGS.md; none.
Docs read: zod@4.6.7 toJSONSchema with a registry, target, io, uri and unrepresentable (the package's own `node_modules/zod/v4/core/to-json-schema.d.ts` and `json-schema-processors.d.ts`; no Context7 in this cloud lane). c8@12.0.0 `--reporter`, `--temp-directory`, `--report-dir` (`c8 --help`).
Deletes: none. No README, skill or rule names a long-hand command the scripts replace (searched `.claude/`, `studio/DEVELOPING.md`, `WAY-OF-WORKING.md`, `STANDARDS.md`, `rules/`); the hits are dated records (reviews, reports), which keep their facts (P-188).
Card unchanged: no module card lists the studio's package.json or tools/; `module-cards.py` exit 0.

On the demo: nothing changes on :4400 (tooling only). In a copy: `cd prototype/studio && npm run typecheck`.

Cost: US$0 (no model call, no paid call; live AI off). Context share: about a third of this session.

**Review rounds**
- Round 1, fresh reviewer on ed614d2d13: Changes (2 Important, 1 Nit, 1 Pre-existing). Fixed in bf9800a2b0: Important 1, every schema kept a fragment `$id` (zod writes `$id`, the code deleted `id`): now deleted, and a self-check fails the run on any `$id`, `$schema` or unresolved `$ref`; Important 2, "expressed every contract" was not true for refinements: they are now counted and marked, and this body says so. Nit, `io: "input"` also applies to response shapes (fields with defaults show as not required): kept, since one document cannot hold both views without `paths` to say which is which; it goes with question 1. Pre-existing: question 3.
- Round 2, fresh reviewer on 8e828d7a66: Block (1 Important, 1 Nit): Important 1 fixed at the root (Ajv2020, used only as a local check: 0 of 171 schemas fail); Important 2 still open for a check after a pipe (3 places unmarked). Fixed in the next commit: the marker also walks a pipe's output side (107 places; all 3 now marked; the mutation above). Nit 5, "122 zod schemas" counted zod objects, not places: the run now prints only the marked places. The review file is committed with this PR (`qa/reviews/claude-runtime-dd2a-scripts.review.md`). Round 3 is a fresh reviewer's whole-head review (REVIEW.md §6).
- Round 3, a fresh reviewer's whole-head review on 2420d90bb1 (a new count, REVIEW.md §6): Changes (1 Important, 1 Nit). Important: 14 request fields checked only inside `.transform` came out as `{}` with no mark while the run said "0 part(s) zod could not express": fixed in the next commit, a pipe into a transform is marked (138 places; header and this body reworded; the mutation above). Nit 7, CI runs the type check with a 12 GB heap: the script now sets the same `NODE_OPTIONS`. The same reviewer reads only that diff (its count's second round).

**Questions for the tech lead**
1. **OpenAPI paths.** The document has the contract schemas but no `paths`: the routes (Nest controllers) do not name their zod schema anywhere a tool can read. Recommendation: a later row adds a small route-to-schema table per module (or a decorator) and the generator fills `paths` from it; not in this row's touch list.
2. **`npm test`'s default** is the lane's `--changed origin/main..HEAD` run (the smoke set on a clean branch), not every suite (about 1,050 suites, hours). The full run is `npm test -- --skip-quarantined` (any argument replaces the default). Recommendation: keep the lane default here; DD-2b decides what CI calls.

3. **A fresh worktree's `check_w1_start_setup.ts`.** It fails in a second worktree of the same commit (saved answer replays PARTIAL, 0 forms) and passes in the lane copy. Not caused by this PR (same with run-suites.sh directly). Recommendation: a small qa row to find what the replay reads outside git (it matters for DD-2b and any new machine).

Size: M (row size).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiRpvrLj7bbdw1RmCSW
