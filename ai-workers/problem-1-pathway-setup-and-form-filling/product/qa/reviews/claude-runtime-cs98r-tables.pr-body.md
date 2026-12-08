Title: runtime: CS-98r — migration; the LMIA rule tables as cited-or-Sample data on the corporate combination's release (shared files: engine/snapshot.ts, engine/validate.ts, api/src/studio.ts, api/src/library-changes.ts)

Migration: `20261208160000_shared__cs98r_rule_tables` (area file `prisma/schema/library-corporate-rules.prisma`): four enums, seven new platform-wide tables (no workspace, no firm column), one function `corp_rule_cited`, the write wall; additive only, no existing table, row or function changes. `shared__` because `.mergify.yml` has no slot for a new area (migration-slots.py's own fix; the founder adds `mig-library-corporate-rules` later). Shared files, each a small additive change: `engine/snapshot.ts` (an optional `corporate_rules` key), `engine/validate.ts` (one Review line kind), `api/src/studio.ts` (one release-race guard line on each release path), `api/src/library-changes.ts` (one release line, one withdraw kind).

## Explainer
What changed: the government-set LMIA values now have a home. Six platform-wide reference tables hold the wage threshold by province or territory, the prevailing wage, the advertising rules, the refusal-to-process and low-wage cap entries, the validity of a positive LMIA, and the reference lists those rules read. Each row is cited (page URL, page or section, quote, date read), marked "none published" with a reason, or labelled Sample; the database refuses anything else. A configuration author imports them from one JSON file, a second person approves, and the rows go out with each named combination's next release, frozen in its snapshot, so a file keeps the values of the release it is pinned to.
Why: CS-98r (Release 1, R1.98-later); CS-98b's stream proposal, CS-98c's advertising clock, CS-98d's validity clock and AG17-EVm (the Mac citations) read these tables.
What could break: nothing that runs today. A combination no rule row names gets no new key, so its release fingerprint is unchanged (tested). No value is shown on a screen yet; the case-side rows read them.

## What and why
Row CS-98r (Lead 67, 8 Dec), read with its brief `design/briefs/CS-98r.md` and Lead 61's rulings (comment 6901269297 on #1882). Requirements: AG-17-6@1b174e5c, AG-17-8@dc3f480a, AG-17-10@a606b70d, AG-17-11@7b6313c8, AG-17-23@616923e8, AG-17-40@86898d99, AG-17-42@9a73ca04, AG-17-5@b7a5e093, AG-17 BR-4, BR-5. Decisions: AGENTS rule 4, P-170, P-541, P-585 (3), P-496 (1), P-319, P-954, P-607 (5), Amendment 6 / rev 16.7.
**No value is cited or guessed in this PR.** canada.ca does not resolve from the cloud (ENOTFOUND, 8 Dec), so `samples/lmia-rules.json` is Sample row by row and every value is left empty ("not known"): 13 wage-threshold rows (one per province and territory code, value not known), one advertising rule, one validity rule and the 13-entry region list; no restriction or prevailing-wage row (none can be known without the pages). AG17-EVm fills each value with its page, section, quote and date on the Mac (a data PR, no code change). The province and territory codes and names are geography, not immigration values. `effective_from` is the day the Sample file was written, said so in its note.

Duplicate check: searched BACKLOG.md (the row's own "no LMIA rule table on main or in BACKLOG (15 Nov)"; CS-98s3a reads this row's `corporate_rules`), `grep -rni lmia prisma/schema api/src samples` on main c1b39cf4e (combination labels, sample form lines and employer case samples only; no rule table), `git grep corporate_rules\|wage_threshold\|corp_rule` on main (none), open PRs (#5845 is the case side's own tables, not these), branch `claude/runtime-lmia-demo-release` (old unrelated history), qa/BUGS.md (none); none.

## Plan (built)
AS-1g's score grids are the pattern (platform-wide cited data behind the write wall, imported through the guarded change, released in the snapshot).
1. Schema + migration: `corp_rule_set` (one imported file: key, label, import hash) and six rule tables, each row with `applies_to` (combination keys), `effective_from`/`effective_to`, and `source_entry`'s seven citation columns with the same names. `corp_rule_cited` makes each row exactly one of cited (URL with https, a quote with visible words, a date), none published (a reason with words) or Sample. A value column is empty only on a Sample or none-published row. `REVOKE INSERT, UPDATE, DELETE, TRUNCATE … FROM xr_data`; writes only as `xr_staff_bypass`.
2. `contracts/library-corporate-rules.ts`: the file's shape (zod) and `ruleProblems`: a row with neither a source nor Sample (named by table and row), a cited row with an empty value, two rows for one key current on one day for one combination (BR-5), a ONE_OF channel without its kind, a refusal entry with a cap.
3. `api/src/library-corporate-rules.ts`: `POST /api/library/corporate-rules` (an author proposes; checked whole, nothing written), approved by a second person through the existing `/api/library/changes/:id/approve` (an `APPROVAL_HOOKS` entry), written on the bypass use `configurator.corporate-rules.apply`; one audit line each. An approved import holds its key until a release carries it (`releaseCorporateRules`), as the grids. `rulesUnchanged` refuses a release if the rules changed after its snapshot was built.
4. `engine/snapshot.ts`: `corporate_rules` = the rows whose `applies_to` names the combination, present only when there are any; part of the hash. `engine/validate.ts`: the Review line "Corporate rules", each value with its source, for the expert's sign-off.
5. `engine/corporate-rules.ts`: `corporateRulesOf(snapshot)` and `ruleAt(rules, table, match, day)`, the case side's read of its **pinned** snapshot (never the tables); `ruleAt` never returns a row outside its dates (BR-5).

## Done when (row, word for word); stop after 3 tries on any failing step
Done when: Tested with a pass and a fail each: every row has a `source_ref` with URL, quote and date, or is labelled Sample (the test fails on a row with neither); the app role cannot write the tables (write wall); a released snapshot carries the tables and its hash changes when one value changes; a case pinned to release 1 keeps release 1's wage threshold after release 2 changes it (P-496 (1)); no immigration number appears in `api/src` or `engine` code (the P-319 guard's pattern). The migration test follows rev 16.7: it measures right after its own migration and never assumes it is the newest.

Each line's test in `tests/check_cs98r_lmia_rules.ts` (44 checks):
* cited or Sample: **DW1 fail** a row with neither → 400 `RULES_UNCITED` naming `wage_thresholds row 2`, nothing proposed; an invisible quote → 400; the database refuses a row with no answer, a URL without a quote, a blank none-published reason, a row both cited and Sample; **DW1 pass** the row as Sample, or cited with URL, quote and date.
* write wall: **pass** `xr_app` reads all seven tables; **fail** `xr_app` insert, update, delete, truncate → permission denied on each; **pass** only `xr_staff_bypass` writes them.
* released snapshot and hash: **DW2 pass** the draft and wp.family's release carry `corporate_rules`, the release's fingerprint changes; **DW2 fail** one threshold 1234 → 1235 cents changes the draft's fingerprint; a combination no row names keeps its fingerprint and gets no key; the same file again → 409 "already in the library exactly".
* pinned case: **DW3 pass** a case opened after release 1 still reads 1234 after release 2 carries 1235; **DW3 fail** 1235 approved but not released does not reach the published view; release 1's threshold edited underneath its fingerprint → prepare refused (409).
* no number in code: **DW6 pass** none in `api/src` or `engine`; **DW6 fail** six planted stand-ins found, a comment is not code.
* migration (rev 16.7): **DW7** its stamp later than every one before it (newest before named, never assumed newest); before it no `corp_rule_` table or function; right after it six cited checks and `xr_app` select-only; it does not apply twice; every function `corp_rule_*`; `migrate diff` empty.
* also: **DW4** `ruleAt` on a day before `effective_from` → no row, inside → the row; **DW5** a case officer → 403, the proposer cannot approve, the second person's approval writes every row with one audit line each.

Mutation: contracts/library-corporate-rules.ts the "neither a source_ref nor the label Sample" problem removed -> DW1 fail "a row with neither source_ref nor Sample is refused" fails (exit 1)
Mutation: engine/corporate-rules.ts ruleAt ignores effective_to -> DW4 pass "on a day inside each row's dates" fails (exit 1)
Mutation: migration.sql the write wall's REVOKE commented out -> DW7 pass "xr_app may select but not insert" fails (exit 1)
Mutation: engine/snapshot.ts corporate_rules written even with no rows -> DW2 fail "a combination no row names … its fingerprint is unchanged" fails (exit 1)
Mutation: engine/snapshot.ts the published branch of buildSnapshots reads the tables -> survives (exit 0): the published route serves the release's stored snapshot (api/src/studio.ts), so that branch is not what it reads; the pinned case reads the stored release too (DW3). Said, not hidden.

## Checks
* `tsx tests/check_cs98r_lmia_rules.ts 4436 xr_studio_runtime_cs98r`: 44 passed, 0 failed (exit 0) on an isolated copy built from the branch.
* Neighbour suites of the touched shared files (`--changed` selects ALL, so only these here; the PR's check runs the rest): `check_as1g_score_grids` 67/0 (same copy); `check_g1_sources_api` 55/55 on its own fresh copy (started and stopped in one command); `check_g1_source_register` 53/53; `check_b164_no_engine_keys` 68/0; `check_prisma_schema` 8/0; `check_contract_seams` 128/0.
* `migration-slots.py check origin/main..HEAD`: PASS. `check-migration-additive.sh`: 59/0. `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 = base. `eslint` on every changed file: clean (two accepted suppressions as AS-1g's: the shared invisible-character class, and `any` in the test). `tsc --noEmit` on the changed files: exit 0 (the whole `api` project runs out of memory in this container on main too; CI's job has the larger heap).
* Not run here: `check_pf8b_f5_pg18_grants` (needs `initdb`, which this container's PostgreSQL lacks; CI runs it). No screen in this row, so no 1440 px walk.
* Size: about 1,100 changed lines: the generated migration SQL and the Prisma models ~480, code ~330, the test 211, the Sample file 43. Over P-610's 800 (prose since #4684); a split into tables-and-import and release-and-read is possible if you want it.
* Card: `MODULE.library.rows/CS-98r.md` (entry points, tables, test).

## Deviations (said, not silent)
* **The brief's design, not the row's words, where they differ** (asked below): `corp_rule_*` tables with `source_entry`'s seven citation columns (the file's field is still `source_ref`), prevailing wage and reference lists (Lead 61 accepted), the snapshot key `corporate_rules`; the per-position fee is not a table here: it is a `per_position` line in `samples/fee-table.json`, the brief's part 2.
* **The import is the configurator's guarded change** (the row, and the library card's "never write a library row outside a LibraryChange"), not the brief's direct import.
* **No workspace column** (AS-1g's platform-wide pattern, P-585 (3)); the brief said `workspace_id`.
* **Not in G1's source register yet** (Lead 61's ruling 1): listing each rule value needs a new state in `contracts/source-register.ts` and the web Sources panel, outside this row's touch list and Done when. A rule row is cited by its own columns (checked by the database), so nothing unanswered can be released. Proposed as a follow-up row.
* **lm.high_wage cannot be released on main today** ("Nothing to release yet: no form is set up on this combination", its Sample forms are not in the library). Its draft carries the tables (tested); the release and the pinned case are proven on wp.family, which the fixture rows also name. The LMIA combination's release is part 2's (the brief's Sample low-wage combination) or CS-98b's.
* No demo loader line: score grids are not loaded by the demo either; a person imports the file through the API (or a later screen).

## Questions
**Question for the tech lead (1): is the configurator schema baton (P-438 (2)) free?** This PR changes `engine/snapshot.ts`. Recommendation: yes, and no other configurator row changes `snapshot.ts` until it merges.
**Question for the tech lead (2): accept the brief's design with the row's guarded change, as built?** Recommendation: yes (CS-98s3a already reads `corporate_rules`; Lead 61 ruled the two extra tables in).
**Question for the tech lead (3): G1 listing as a follow-up row, and the LMIA combination's release (no form yet) as part 2's?** Recommendation: yes to both; the G1 row touches the source register's contract and the Sources panel.
**Question for the tech lead (4), contract gap:** contract §3.6's `ReleasePort` has no read of a pinned release's data; the case side reads its pinned snapshot (`api/src/runtime.ts` `pinned`) through `corporateRulesOf`. Recommendation: accept that for Release 1 and add `ReleasePort.pinnedSnapshot` when the port is built.

On the demo: nothing visible. Try `GET /api/library/corporate-rules` after importing `samples/lmia-rules.json` (author proposes with `POST /api/library/corporate-rules`, approver approves on To review); the combination "High-wage position" then shows a "Corporate rules" change on its Review, each value "not known [Sample]".

## Cost
US$0 (no AI; live AI off; no priced button).

Docs read: none (no new library API: Prisma createMany, zod and NestJS as already used in library-score-grids.ts)
