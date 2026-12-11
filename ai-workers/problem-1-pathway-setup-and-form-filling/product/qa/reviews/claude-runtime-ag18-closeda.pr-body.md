Changed shared contract: `ports/import-target.ts` gains a `PROGRAM` field kind, an optional `programs` part of `Mapping`, an optional second argument `check(cells, { program })`, `ENGINE_RULE.noProgram` and the `ImportPrograms` port (all additive: People and every saved mapping read and hash as before). No migration.

## Explainer
What changed: the import wizard has a new "Programs" step (File · Columns · Programs · Preview) for a kind of record whose file names a program. Each distinct program name is listed once, look-alike spellings grouped ("FSW" with "Fed Skilled Worker"), with a suggestion marked Exact or Near. A person confirms what each group is: a program of the firm's released pack, one of the firm's services, or "Not a case". A group left unconfirmed maps to nothing: its rows read "No program or service: not imported as a case" and their clients are still imported. The confirmed map is saved per source and offered again next time. The firm can also add a service from the step (`POST /api/front-office/services`, the first writer of services).
Why: AG18-CLOSEDa (R1.35, CR-560 part a; AG-18-10). The tech lead put it between AG7-IMPORTCASE (#6424) and AG18-CASE (Lead 98 on #6424, 11 Dec 10:2x IST): AG18-CASE's case target needs the mapping, and doing it first avoids a rebuild.
What could break: the shared import contract changed (additively). People declares no program field, so its import, its hash and its saved mappings are unchanged (`check_pf10a/b/t`, `check_pf10s_import_browser.ts` pass unchanged). No real target has a program field yet: until AG18-CASE, the step is shown only on a copy started with the check-only switch `IMPORT_CHECK_TARGET=1` (scaffolding, refused in production).

## What and why
Order: concept addendum → fresh challenger (`challenge-addendum-ag18-closeda.md`) → the tech lead's approval (P-223 (4)) → build in this PR. No migration: the confirmed map lives in `PlatImportMapping.mapping` and the batch's `mapping` (JSON).

Built (studio/):
* `ports/import-target.ts`: the `PROGRAM` kind (at most one per target), `ProgramTo`/`ProgramGroup`/`ProgramMap`, `Mapping.programs?`, `CheckOptions`, `ENGINE_RULE.noProgram`, `ImportPrograms` (`listFor(firmId)`).
* `api/src/platform/import/programs.ts` (pure): BR-1 grouping (case, spaces, punctuation), BR-2's initials rule over the file's own names (a 2-6 letter name joins the one other group it spells; two: it stays apart), Exact/Near suggestions, the saved groups first (a split is kept), the canonical form for the hash.
* `engine.ts`: `GET imports/:id/programs?column=` (groups, rows, suggestion, the choice offered: the saved one while it holds, else the suggestion, never confirmed; a saved program no longer startable comes back unconfirmed, `gone`); the dry run takes `programs`, refuses another firm's service or a program not in the firm's startable releases with one 404 wording ("No such program or service in your firm."), stores the map in one order with the release version, puts it in `canonical()` and in the saved mapping (names of earlier files kept); `check(cells, { program })` gets `PROGRAM:<combinationKey>` / `SERVICE:<id>` or null (the raw cell never reaches it); a row with null is noted `no_program`, read as BUILD-13's line, and `GET imports/:id` counts them (`noProgram`).
* `import/import-programs.ts` + `features/import-programs.ts`: the port over `Programs.newestReleases` (startable only, by `combinationKey`) and the firm's active `FoService` rows (with a linked program's key).
* `front-office/sales/services.ts` + `features/front-office-services.ts`: `POST /api/front-office/services {label}` (agent/prospect:edit; the session's firm; 2-80 characters, unique in the firm ignoring case; next `sortOrder`; one audit line `fo.service.created`).
* Scaffolding (P-33): `front-office/import-targets/sample-matter-check.ts` "Sample matters (check)" and `features/import-check-target.ts`: registered only with `IMPORT_CHECK_TARGET=1`, start-up refused when the configuration's environment is production. A row is a client (the person target's) and a matter that is NOT written: a mapped row writes one check-only audit line naming the program or service; AG18-CASE removes both files and the switch.
* Web: `import-flow.tsx` ProgramsStep (groups table, chips with the §5 tooltips, "Import as" select (pack programs, your services with a linked program named, "Not a case"), Confirm, "Map all selected to …" + Apply, "Not this group", "Add a service" dialog only with agent/prospect:edit, the footer's count, the saved-map banner, pages of 50); File offers a choice when more than one target is registered (one: the fixed line as before); Preview shows the count of rows not imported as cases and "Back to programs"; Import waits with "The programs changed. Preview again before importing." when only the map changed. Words and helpers in `contract.ts`.

Deviation (said, not silent): `programGroups` is served by its own read `GET imports/:id/programs?column=` instead of inside `GET imports/:id` (§6), because the column is chosen on the page before any dry run and `GET imports/:id` is polled every 2 s while a run goes on (the pack's startable check is not cheap).

Duplicate check: searched `BACKLOG*.md` and `history/BACKLOG-done-*.md` for "program mapping", "programMap", "PROGRAM" field kind, "AG-18-10"; open PRs (import, AG18, closed); `main`'s code (`grep -rn "programMap\|PROGRAM" ports/import-target.ts api/src/platform/import`); `qa/BUGS.md`; none.

Docs read: none (no new library API: Prisma's JSON `array_contains`, Playwright's `route.fetch`/`fulfill({ response, json })` and axe-core are already used in this codebase).

## Checks and results
Run in this copy (Node 24.21.0, scratch databases and isolated copies on :4751-:4752, stopped in the same command):
* `tsx studio/tests/check_ag18_closeda_program_map.ts` → exit 0, 30 passed, 0 failed.
* `zsh studio/tools/isolated.sh ag18ca 4751 start IMPORT_CHECK_TARGET=1 PLATFORM_IDENTITY=local && tsx studio/tests/check_ag18_closeda_browser.ts 4751 xr_studio_ag18ca` → exit 0, 24/24 passed (keyboard only; axe-core 0 serious or critical at 1440 and 1024; no sideways scroll at 1024).
* Unchanged and passing: `check_pf10a_import_schema.ts` exit 0, 82 passed; `check_pf10b_import_engine.ts` exit 0, 72 passed; `check_pf10t_targets.ts` exit 0, 38 passed; `check_pf10s_import_browser.ts` (isolated copy :4752, no switch) exit 0, 21/21 passed.
* Also: `check_pf28_inputs.ts` (isolated copy :4753) exit 0, 52/52 passed (the new route's body reaches its zod parse in the controller); `check_features_registry.ts` exit 0, 27 passed; `node studio/tools/count-any.mjs`: 413 explicit any (baseline 433, none added).
* `npx tsc --noEmit -p api/tsconfig.check.json`: no error in this PR's files (the remaining errors are main's: `p2/`, `contracts/portal-capture.ts` and five older tests). `npx eslint` on every file changed: clean.
* `module-cards.py pr`: the only red is main's `api/src/MODULE.cases.md` at 41 lines (not touched here).

Mutation: (1) `picksOf` ignoring `confirmed` (an unconfirmed group mapped on its suggestion) → DW2 pass/fail, DW3 fail and DW3/DW4's run line fail (exit 1); (2) the firm check on a service id switched off (`if (false && …)`) → DW7 fail (another firm's service is not refused); (3) the program map taken out of `canonical()` → DW9 pass and fail and DW8 (the saved map) fail (PF-10a's trigger then refuses the changed mapping under the old code). In the browser check, a pre-confirmed suggestion fails "BR-3 fail", a Programs step on People fails the last "fail", and "Add a service" shown without the key fails "BR-6 fail". All restored; the runs above are on the restored code.

Card: row files `api/src/platform/MODULE.rows/AG18-CLOSEDa.md`, `api/src/front-office/MODULE.rows/AG18-CLOSEDa.md`, `api/src/features/MODULE.rows/AG18-CLOSEDa.md`, `web/src/MODULE.rows/AG18-CLOSEDa.md` (entry points, tables, tests; P-712).

On the demo: nothing changes on :4400 (no target there has a program field until AG18-CASE). To try it: start a copy with `IMPORT_CHECK_TARGET=1`, My account › Import › New import, choose "Sample matters (check)", a CSV with a "Program" column.

Done when (met, above): `tests/check_ag18_closeda_program_map.ts` passes and fails as the row says ("Fed Skilled Worker", "FSW", "fsw " and "Notary" give 4 names in 2 groups; an unconfirmed group → its case rows skipped with the BUILD-13 line and a count, nothing written on a suggestion (the row said a 422; the tech lead's answer 1 on #6425 follows AG-18-10); a confirmed group writes the pack program's key; a group mapped to a service writes the service id; adding a service without `agent/prospect:edit` → 403; an unmapped group's case row is skipped with its line and its client row still imports; another firm's service id → refused; the saved mapping reloads the groups), and `tests/check_ag18_closeda_browser.ts` (keyboard only, axe-core 0 serious, 1024 and 1440). Stop after 3 tries.

Cost: US$0, live AI off.

Not the item's last PR: R1.35 goes on in AG18-CASE, so no "Completes:" line.

## Questions
Answered by the tech lead (Lead 98, #6425, 11 Dec 10:4x IST): concept addendum approved, re-size M + S accepted; (1) an unconfirmed group is skipped (AG-18-10), not refused; (2) `IMPORT_CHECK_TARGET=1` yes; (3) Programs after Columns.

## Follow-ups
* **A Services settings row** can use `POST /api/front-office/services`; there is still no list, rename or retire of a service.
* **AG18-CASE removes `IMPORT_CHECK_TARGET`** (the check-only "Sample matters (check)" target) and re-runs `tests/check_ag18_closeda_browser.ts` on the real case target.
