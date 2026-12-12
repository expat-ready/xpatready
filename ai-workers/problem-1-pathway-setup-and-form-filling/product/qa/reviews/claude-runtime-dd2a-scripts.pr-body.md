Title: runtime: DD-2a — npm test, lint, typecheck and openapi at the studio root (OpenAPI generated from the zod contracts)

**What and why.** BACKLOG row DD-2a (P-947, production readiness; the non-gate part of DD-2 CI-STANDARD). The studio's `package.json` had no scripts, so a new engineer had to know four long-hand commands. Now the studio root has the four standard entry points. Each calls the command CI already runs, so there is no second way to run them. No `.github/workflows` change: that is DD-2b (Sat 19 Dec, the founder merges).

**As built** (`prototype/studio/package.json` scripts, one new tool, one generated file):
- `npm test`: `c8 --reporter=text-summary … bash ../../product/tools/run-suites.sh --changed origin/main..HEAD`. The lane's own suite run (`/next` §4), under c8 12.0.0 (already a devDependency). It prints c8's line coverage % at the end, and exits with run-suites.sh's exit code. More arguments go to run-suites.sh (`npm test -- --only "check_engine.ts"`). Coverage data goes to `var/coverage/` (git-ignored).
- `npm run lint`: `eslint . --pass-on-unpruned-suppressions`, ci.yml job gates' eslint command (without its JSON report).
- `npm run typecheck`: `node ../../product/tools/typecheck.mjs`, ci.yml job types' command (tsc for api and web; only errors not in `typecheck-known.txt` fail).
- `npm run openapi`: `tsx tools/openapi.ts` writes `openapi.json` at the studio root. `npm run openapi -- --check` is the freshness check: exit 1 when `openapi.json` differs from what the contracts generate now.
- `tools/openapi.ts`: every zod schema exported by `contracts/*.ts` becomes one entry under `components.schemas`, named `<file>.<export>`, through zod 4's own `z.toJSONSchema` on a registry (draft 2020-12, OpenAPI 3.1's dialect; `io: "input"`). A schema used inside another registered one becomes a `$ref`. No new dependency, so no STANDARDS §1 gate: zod's own output expressed every contract (171 schemas from 42 files, 0 parts zod could not express; any such part would be printed by name). `paths` is empty: no route-to-schema map exists in the code today (question 1).

**Done when** (row DD-2a, from the Lead's brief): each of the four commands exits 0 at the studio root on a fresh isolated copy, and a broken file makes test, lint and typecheck each exit non-zero; `npm test` prints the line coverage %; the openapi output is generated, not hand-kept, and the freshness check exits 1 after a contract change without regeneration and 0 after regeneration.
* Stop after 3 tries.

**Checks and results** (fresh worktree of 001d64dddd, npm ci + prisma generate, 12 Dec): npm ci exit 0; prisma generate exit 0; `npm run openapi` exit 0 (171 schemas, the committed openapi.json unchanged). lint, typecheck and test: running; the broken-file and stale-openapi proofs follow.

Duplicate check: searched BACKLOG*.md (DD-2a, DD-2b only), open PRs ("DD-2", "openapi", "package.json scripts": none but #6398, a records inventory touching no file here), main's code (studio package.json had no `scripts`; no openapi file or generator) and qa/BUGS.md; none.
Docs read: zod@4.6.7 toJSONSchema with a registry, target, io, uri and unrepresentable (the package's own `node_modules/zod/v4/core/to-json-schema.d.ts` and `json-schema-processors.d.ts`; no Context7 in this cloud lane). c8@12.0.0 `--reporter`, `--temp-directory`, `--report-dir` (`c8 --help`).
Deletes: none. No README, skill or rule names a long-hand command the scripts replace (searched `.claude/`, `studio/DEVELOPING.md`, `WAY-OF-WORKING.md`, `STANDARDS.md`, `rules/`); the hits are dated records (reviews, reports), which keep their facts (P-188).
Card unchanged: no module card lists the studio's package.json or tools/; `module-cards.py` exit 0.

On the demo: nothing changes on :4400 (tooling only). In a copy: `cd prototype/studio && npm run typecheck`.

Cost: US$0 (no model call, no paid call; live AI off). Context share: about a fifth of this session.

**Questions for the tech lead**
1. **OpenAPI paths.** The document has the contract schemas but no `paths`: the routes (Nest controllers) do not name their zod schema anywhere a tool can read. Recommendation: a later row adds a small route-to-schema table per module (or a decorator) and the generator fills `paths` from it; not in this row's touch list.
2. **`npm test`'s default** is the lane's `--changed origin/main..HEAD` run (the smoke set on a clean branch), not every suite (about 1,050 suites, hours). run-suites.sh with no `--changed` stays the full run. Recommendation: keep the lane default here; DD-2b decides what CI calls.

Size: M (row size).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiRpvrLj7bbdw1RmCSW
