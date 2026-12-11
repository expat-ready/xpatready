Changed shared contract (planned, not yet in this PR): `ports/import-target.ts` gains a `PROGRAM` field kind and an optional `programs` part of `Mapping`. The concept addendum is approved; the build follows in this PR.

## Explainer
What changed: for now, only the design. `screens/PF-10s/concept-addendum-ag18-closeda.md` describes a new "Programs" step in the import wizard: when a file has a program column, each distinct program name (with its look-alike spellings grouped) is mapped once, by a person, to a program of the firm's released pack or to one of the firm's services, before any preview. Nothing is imported on a guess; the confirmed map is reused next time.
Why: AG18-CLOSEDa (R1.35, CR-560 part a; AG-18-10). The tech lead put it between AG7-IMPORTCASE (#6424) and AG18-CASE (Lead 98 on #6424, 11 Dec 10:2x IST): AG18-CASE's case target needs the mapping, and doing it first avoids a rebuild.
What could break: nothing yet (documents only). The build will change the shared import contract; the people target declares no program field, so today's people import stays as it is.

## What and why
Order: concept addendum → fresh challenger (`challenge-addendum-ag18-closeda.md`) → the tech lead's approval (P-223 (4)) → build in this PR. No migration expected: the confirmed map lives in `PlatImportMapping.mapping` (JSON).

Duplicate check: searched `BACKLOG*.md` and `history/BACKLOG-done-*.md` for "program mapping", "programMap", "PROGRAM" field kind, "AG-18-10"; open PRs (import, AG18, closed); `main`'s code (`grep -rn "programMap\|PROGRAM" ports/import-target.ts api/src/platform/import`); `qa/BUGS.md`; none.

Docs read: none (no new library API yet).

## Checks and results
None yet (documents only). Planned: `tests/check_ag18_closeda_program_map.ts` and `tests/check_ag18_closeda_browser.ts` (the row's cases, each a pass and a fail).

Done when: `tests/check_ag18_closeda_program_map.ts` passes and fails as the row says ("Fed Skilled Worker", "FSW", "fsw " and "Notary" give 4 names in 2 groups; an unconfirmed group → its case rows skipped with the BUILD-13 line and a count, nothing written on a suggestion (the row said a 422; the tech lead's answer 1 on #6425 follows AG-18-10); a confirmed group writes the pack program's key; a group mapped to a service writes the service id; adding a service without `agent/prospect:edit` → 403; an unmapped group's case row is skipped with its line and its client row still imports; another firm's service id → refused; the saved mapping reloads the groups), and `tests/check_ag18_closeda_browser.ts` (keyboard only, axe-core 0 serious, 1024 and 1440). Stop after 3 tries.

Cost: US$0, live AI off.

## Questions
Answered by the tech lead (Lead 98, #6425, 11 Dec 10:4x IST): concept addendum approved, re-size M + S accepted; (1) an unconfirmed group is skipped (AG-18-10), not refused; (2) `IMPORT_CHECK_TARGET=1` yes; (3) Programs after Columns.

## Follow-ups
* **AG18-CASE removes `IMPORT_CHECK_TARGET`** (the check-only "Sample matters (check)" target) and re-runs `tests/check_ag18_closeda_browser.ts` on the real case target.
