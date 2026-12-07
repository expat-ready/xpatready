# Review: clean-up stage 3, `claude/nice-archimedes-fnd6pg` @ d98e61ebf against `origin/main` 7f07ae66f

Fresh reviewer (a subagent in its own worktree that did not write the change), 7 Dec 2026. Round 1.

**0 Important, 2 Nit, 0 Pre-existing**

## What it checked
* Scope: merge base 7f07ae66f (main's head); 60 files changed, 53 deleted (`--diff-filter=D`): `product/scout/` (37), `product/lanes/scout.md`, `studio/tests/scout/` (7), `p3/releases/c1-v1` and `c1-v2` (4 each). The edits are the ones the PR body names.
* No live reader: `git grep -E 'scout/|lanes/scout|tests/scout|c1-v1|c1-v2|FINDINGS\.md'` outside records gives only `c1-v3/release.json` (data text), `prototype/trace.csv` lines 26-28 (`check_trace.py` checks shape only; the two isolation guards only list it as must-not-write) and `lane.sh:45` (a branch-name case). A case-insensitive "scout" search of `.github/`, `.mergify.yml`, Dockerfiles, `.githooks`, `.claude/settings*`, skills, agents, CLAUDE.md, AGENTS.md, REVIEW.md: nothing. `lane.sh` reads `lanes/$ln.md` only for lanes in `LANES` (no scout) and skips a missing file.
* c1-v3 is the only release read: `demo.ts`, `engine/import.ts`, `checkpoint/_constants.ts` + `300-reviewed-release-documents.ts`, `check_engine.ts`, `check_forms_f3a0.ts`, `check_g1_source_register.ts`, `check_studio_browser.cjs`, `runtime/check_qa289_rep_phone.ts`, `acceptance/C5.4.test.ts`. `demo.ts preserved()` is computed before and after a reset in the same request (lines 573, 613); no test pins its count or hash. No code resolves `supersedes` to c1-v2.
* Recoverable: blob ids of all 53 paths compared with tag `history/pre-cleanup-2026-11` (7dcef1e7): 47 byte-identical; the 6 `tests/scout/*.cjs` differ there (older copies) and are at 7f07ae66f. All 53 are in main's tree at 7f07ae66f.
* `eslint-suppressions.json` parses (1001 keys); only the two scout entries are gone, every other entry identical; `studio-lint.yml` runs `--pass-on-unpruned-suppressions`, no fixed count. `.gitignore`: only the scout reports line removed.
* `check-docs.sh` on the branch: "docs OK".

## Findings
* **Nit 1:** `docs/PATHS-MOVED.md` says c1-v3 is read by "the demo and four tests"; at least six tests read it, plus the importer and the checkpoint code. The count only; the conclusion stands.
* **Nit 2:** `c1-v3/release.json` (its `supersedes` hash, "approved unchanged in c1-v2") and `prototype/trace.csv` name releases no longer in the tree. Records, allowed by P-188; PATHS-MOVED says how to get them back. Worth knowing if a check ever resolves `supersedes` to a file.

## The "Not done" calls
Agrees with all four: keep `history/lab-2026-12-06/` (gate files point into it: the Lead's call); p3 has only `releases/`, `trace.csv` and the p2 brief rightly stay; `launch.json` serves `ai-workers/`, which exists; the scout lane-name cases in gate tools are harmless. Founder merges (the qa skill edit); nothing under `.github/`, hooks, tools or settings.

Reviewer: Approve d98e61ebf6e58b8d1900a0a83d1015ec85901174
