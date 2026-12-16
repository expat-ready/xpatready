# Clean-up stage 6: the move list (prepared 7 Dec 2026, Track C3; not run)

Stage 6 (the folder move) runs **only in a window the Lead names with an empty merge queue (P-674)**. This list prepares it; nothing here has moved. Plans: `design/repo-cleanup-plan-2026-11-27.md` (target layout, phases) and the 17 Nov plan on branch `claude/repo-cleanup-plan-05e345` (rebase guide, `fromStored()` rule). Stage 7 (the rename to `platform`, P-675) is separate.
Measured on `origin/main` 7f07ae66f, 7 Dec. `P` = `ai-workers/problem-1-pathway-setup-and-form-filling`.

## 1. What moves where (`git mv` only, one pure-move PR; references in the next PR)
| # | Old path | New path | Files | Note |
|---|---|---|---:|---|
| 1 | `P/prototype/studio/` | `app/` | 4,249 | the Release 1 app; `api`, `web`, `engine`, `prisma`, `deploy`, `tests`, `acceptance` move with it, so paths inside the studio need no edit |
| 2 | `P/prototype/contracts/` | `app/contracts/shared/` or `packages/contracts/` | 12 | read by studio (`validate.ts` schema) and p2/p5: pick one in the window's PR |
| 3 | `P/prototype/p2/` (live spend guard, runs, jobs) | `packages/ai-spend/` (code) + `app/fixtures/p2/` (runs, jobs) | 617 | 94 studio imports; `p2/policy.ts` already finds the root by AGENTS.md (stage 2a). Stored run paths: `fromStored()` (17 Nov plan §7.1) |
| 4 | `P/prototype/p5/` (`transforms.ts`, `reader/`, `fill.py`, `page_fields.py`) | `app/engine/reader/` | 39 | 31 studio imports |
| 5 | `P/prototype/p1/` (inventories, `xfa_formats.py`) | `reference/form-inventories/` | 127 | read through `validate.ts`/`field-format.ts` by Solution-relative stored paths (`inventory_file`): `fromStored()` |
| 6 | `P/prototype/p3/releases/c1-v3/` | `app/fixtures/releases/c1-v3/` | 4 | demo sample release |
| 7 | `P/prototype/expected/` | `app/fixtures/expected/` | 19 | `own-yes-no.ts`, the AI guard, acceptance C4.5 |
| 8 | `P/prototype/tests/`, `env/`, `package.json`, `tsconfig.json`, `trace.csv`, `evidence-lane/`, `p2-results-brief-2026-10-20.md` | `app/fixtures/legacy/` (tests, env) and `reference/history/prototype/` (records) | 137 | `check_trace.py` reads `trace.csv` beside it; `p2_acceptance.py` imports `ai-workers/tools/s3-working/` |
| 9 | `P/official-sources/` | `reference/official-sources/` | 96 | Dockerfile `COPY`, ci fetch step, push guard |
| 10 | `P/domain/` | `reference/requirements/` | 74 | `sync-requirements.sh` writes it (Mac) |
| 11 | `P/product/{STATE,BACKLOG*,DECISIONS,ASSUMPTIONS}.md`, `decisions/` | `records/` | ~35 | the Lead's records (private split, PS-1b, may take some first) |
| 12 | `P/product/{RULES,WAY-OF-WORKING,STANDARDS,EXPERIENCE,PRODUCT,ENVIRONMENT,GLOSSARY}.md`, `rules/` | `rules/` | ~22 | |
| 13 | `P/product/screens/`, `design/` | `design/` | 3,873 | screenshots stay until phase 2 (stop committing test output) lands |
| 14 | `P/product/qa/` | `records/qa/` (BUGS, CAPABILITIES, reviews) + `evidence/qa/` (reports) | 2,717 | the qa PR opener reads `product/qa/reviews/` and `product/qa/pr-body/`: its rules move in the same window |
| 15 | `P/product/tools/` | `factory/tools/` | 237 | **23 of the 48 hook commands** in `.claude/settings.json` name `product/tools`; many start `[ -f "$f" ] \|\| exit 0` (e.g. `outside-write-guard.py`, `queued-push-guard.sh`, `lane-rest-guard.py`, `start-cap-guard.py`), so a missed path switches that guard off **silently**. Check each of the 23 fires after the move; plus `.githooks/*`, workflows; old-path stubs for 7 days (17 Nov plan stage 5) |
| 16 | `P/product/cockpit/`, `library/` | `factory/board/` | 50 | board feeds name 8+ paths |
| 17 | `P/product/history/`, `reports/`, `lanes/`, `inbox/`, `ops/`, `state/` | `records/history/` … | ~1,300 | `cockpit-data.py` and `check-docs.sh` read `history/BACKLOG-done-*.md` |
| 18 | `ai-workers/tools/prompt-log.sh`, `freshness.sh` | `factory/tools/` | 2 | UserPromptSubmit hook; screen-concept skill |
| 19 | `ai-workers/decisions.md` | `records/decisions-october.md` | 1 | |
| 20 | `P/product/{CURRENT-LEAD,PRIVATE-RECORDS,LEAD-START,STAND-INS,SECOND-MAC,RESUME-ON-NEW-ACCOUNT}.md`, `focus-list.md`, `cycle-plan.json` | `records/` | 8 | root `CLAUDE.md`/`AGENTS.md` and `current-lead.sh` name several: same window, founder merges |
| 21 | `P/product/{DEMO,QUALITY,MVP-CHECKLIST}.md`, `compliance-trace.md`, `BACKLOG-requirements*.md` | `rules/` (DEMO, QUALITY, MVP-CHECKLIST) and `records/` (trace, requirement backlogs) | 6 | `BACKLOG-requirements*` are also covered by row 11's `BACKLOG*` |
| 22 | `P/product/{research_notes,reference,pr-bodies,domain,evidence}/` | `records/research/`, `reference/notes/`, `records/pr-bodies/`, `reference/requirements/notes/`, `evidence/` | 22 | |
| 23 | `P/{CLAUDE.md,README.md,delivery-control.md,truth-review-2026-10-17.md,solution-1-one-pager*.html}`, `P/inputs/` | `reference/history/solution-1/` (the folder's `CLAUDE.md` is replaced by the root's) | 7 | October records |
| 24 | `P/product/scout/` (37), `P/prototype/p3/releases/c1-v1`, `c1-v2` (8) | retired in stage 3 (#5683; kept at tag `history/pre-cleanup-2026-11`) | 45 | if #5683 has not merged before the window, it goes first |
| 25 | `P/prototype/node_modules` (a tracked symlink) | removed or re-pointed with `env/node` (row 8) | 1 | |

Rows 1-25 cover every tracked file under `P` at 7f07ae66f (13,741). Counts are at 7f07ae66f; main moves on (the studio was 4,256 files 99 commits later): recount on the window's base.

## 2. Files that must change with the move (count of lines that name `P`)
| Where | Lines | Files | How |
|---|---:|---:|---|
| `.github/workflows/` | 169 | 20 | generate path filters from `packages/repo-paths` (27 Nov plan phase 6), never hand-edit |
| `.mergify.yml` | 249 | 1 | same: a glob that stops matching skips a required check silently (the stage's top risk) |
| `.claude/` (settings, skills, agents, approvals.yml) | 90 | — | founder merges |
| `.githooks/` | 5 | 3 | founder merges |
| `P/product/tools/` | 135 | 73 | one shell paths file (`factory/tools/paths.sh`), then the move |
| studio literals (`tools/`, `deploy/cdk/test`, tests) | 84 | — | stage 5's `LAYOUT` names; the rest by `repoPath` |
| studio code that climbs out of the studio by `..` | 27 (app code) + ~570 (tests, acceptance) | 16 + ~480 | stage 5 (on hold until 110 lands, Lead ruling 7 Dec); after it, only `packages/repo-paths` `LAYOUT` and `engine/repo-paths.ts`'s import change |
| studio module imports into prototype siblings | ~126 (`p2` 95, `p5` 31) + 110 files into `prototype/contracts` | ~170 files (most `contracts` imports are the studio's own `contracts/`, which moves with it) | rewritten by the move PR's codemod; or `packages/*` names |
| `studio/Dockerfile` + `studio/Dockerfile.dockerignore`, `start.sh`, `compose*.yml` | — | — | `ARG P`, `COPY` lines |
| root `CLAUDE.md`, `AGENTS.md`, `REVIEW.md`, `CONTRIBUTING.md` | 15 | 4 | founder merges |
| `docs/PATHS-MOVED.md` | — | 1 | one row per line of section 1 |

## 3. Before the window (checklist)
1. Stage 5 merged (app code first: `engine/repo-paths.ts` is the studio's one door); the tests' ~570 climbing paths done or listed in the move PR's codemod.
2. Phase 2 (test output out of git) decided: moving 3,219 screen files with their screenshots is most of the move's size.
3. The Lead names the window; the queue is empty; lanes stop pushing (~30 min); the founder is told in advance.
4. The move PR: `git diff -M100% --diff-filter=AMD origin/main...HEAD` prints nothing; every required check **ran** (not skipped); a dry run of the merge queue.
5. After: `git ls-files P` prints nothing (no file left behind: `git grep` finds stale references, not leftover files); `git grep problem-1` = 0 in live files; one green nightly; the Lead posts the rebase guide (`git -c merge.directoryRenames=true rebase origin/main`).

## 4. Stage 5 state (7 Dec)
* Runtime area (api/src, engine, Dockerfile): done on branch `claude/nice-archimedes-fnd6pg-s5-runtime` (46a480111), committed locally, **not pushed** (P-936 hold; stage 5 held until 110 lands). New and old paths compared: 7/7 identical.
* Not started (held): studio `tools/` (5 files, gate folder: founder merges), `acceptance/` (15 files, 18 lines), `tests/` (~463 files, ~570 lines: 3-4 PRs under 800 lines, by codemod), `deploy/cdk/test/estate.test.ts` (2 lines).
* Shell side (`product/tools`, hooks, settings): gate files, a founder-merged PR with one paths file.
