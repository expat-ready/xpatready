# Break report, round 3: AG18-CLOSEDa, the import's Programs step (PF-10s, R1.35)

PR #6425 at e3ab774a, 11 Dec. Only the fixes since round 2 (`git diff 0d4ae8c6..e3ab774a`) were attacked:
(1) each row re-checks its program or service in its own write (`engine.ts` `work()`, `ImportPrograms.stillOffered`,
service row `FOR SHARE`), a gone one is an ERROR `program_gone`; (2) Preview is the current step when no program
column is mapped (`import-flow.tsx`). Two ways in: an isolated copy `ag18b3` on :4763 (`IMPORT_CHECK_TARGET=1
PLATFORM_IDENTITY=local`), started and stopped in one command, with the real worker and Playwright; and the round-2
scratch-database harness (spy target, `fakeJobs`, a `newestReleases` stub the test can change, slow down and count).
The scripts are in the session scratchpad and are not committed. Nothing was fixed.

## Findings

| # | Sev | What I did | Expected | Actual | Where |
|---|-----|-----------|----------|--------|-------|
| 1 | Major | Harness: 200 rows mapped to one program, confirmed; Import; counted the calls to the program list during the job (H4). Then a 3-row file (program, service, program) with the program list taking 5.5 s to read (H5) | The re-check costs about one small read per row, as the service check does. It does not depend on the size of the configuration, and a slow read never loses a row | 200 rows gave **200** calls to `newestReleases()`. Each call re-reads every combination that is not retired and runs `startableMissing` on each: the whole canonical-field library, `structureProblems`, `completenessProblems` (form lines, editions, inventory files, field maps). So with 100 programs or 400 combinations, every row reads the whole configuration (STANDARDS §9: "no request per row"). The read runs while the row's transaction is open, holding its connection and the advisory lock. That transaction has Prisma's default 5 s limit. With a 5.5 s read, both program rows ended as `write_failed` ("could not be saved") instead of `program_gone` or written, and the target's `create` had already been called. The batch was PARTIAL | `api/src/platform/import/import-programs.ts:30`; `api/src/programs.ts:332-346`; `engine.ts:333-341` (`$transaction` with no timeout set) |
| 2 | Minor | Code reading, confirmed with the harness stub. The PROGRAM branch of `stillOffered` reads `newestReleases()` through the shared client, not through `tx` | The program is re-checked "in the row's own write, so a later change never slips in" (`ports/import-target.ts:148-150`, `:20-22`), as the service is (`FOR SHARE`) | The program read runs on another connection and takes no lock. A retirement (`combination.retired_at`) or a new release that is not startable, committed between that read and the row's commit, is not seen, so the row is written on the program just retired. The window is one row's write long. The comment promises more than the code does for programs | `import-programs.ts:30` |
| 3 | Minor | Harness H6: `d1,Sample Program A` / `d1,Notary` (same reference). The preview reads row 1 To create and row 2 Skip "is the same as an earlier row of this file (that row is imported)". The program was retired after Import | The rows the preview showed, or row 2's skip still explained | Row 1 is ERROR `program_gone`. Row 2 is **CREATE on the Notary service**, a matter the preview said would not be imported, and its preview reason ("that row is imported") is now untrue. This matches the engine's existing rule for an earlier row that fails (an error does not claim the key), and the result CSV flags it "Different from the preview". But a switch-off or retirement now makes it happen easily | `engine.ts:341` (`seen` restored to before the row) |
| 4 | Minor | Browser at 1440 px: a file with a Program column; on Columns chose "Don't import" for it; Preview (3 steps, "3. Preview" current: correct). Back to columns, mapped Program again, "Back to the last preview" | The indicator describes the preview on screen (made without a program column) | 4 steps, "3. Programs" shown as done although it was never visited, "4. Preview" current, and a "Back to programs" button. Import is disabled ("The columns changed. Preview again before importing."), so nothing is written. After a reload it shows 3 steps again. Not new in e3ab774a (the old `hasPrograms ? 3 : 2` gave the same), but the fix still reads the unsaved local columns, not the previewed mapping | `web/src/modules/platform/import/import-flow.tsx:458-460` |

Finding 1 was not measured against a real configuration: this environment has 0 combinations (the isolated copy
and `xr_studio_demo` both). The finding rests on the call count (one full read per program row), the code of
`newestReleases`, and the stubbed slow read. The service branch costs nothing measurable: 300 rows took 4175 ms
mapped to a service and 4176 ms unmapped.

## What held
* **Round-2 attacks, repeated:**
  - Switch-off after Import was accepted (live, 1500 rows, the service switched off 1.5 s in): 154 created, then
    1346 `program_gone`. No `check_matter` line was written after the switch-off committed. PARTIAL.
  - Retire and switch off between 201 and the job (harness): the rows are errors.
  - Resumed job (Continue on a RUNNING batch after retire and switch-off, H1): 201, then all 3 rows `program_gone`,
    nothing written, FAILED.
  - Switch-off racing the click and the job (H3, 15 tries): 8 gave 409 `PROGRAMS_CHANGED` with the batch still
    DRY_RUN_READY. 7 gave 201 and PARTIAL with the service rows `program_gone`. 0 runs wrote the switched-off service
    (7 of 15 did in round 2).
* **New attacks:**
  - Program retired after row 3 of 10 (H2): rows 1-3 created, rows 4-10 `program_gone`.
  - Program back after row 5's check (H2b): rows 1-4 gone, rows 5-10 created.
  - Service off then on again mid-run (live): 1268 created, 232 gone, and one audit line per created row.
  - Every row gone (live, 50 rows): FAILED, created 0, `canUndo` false, no undo deadline, no person written.
* **Locks:** 20 switch-offs and switch-ons, 150 ms apart, during two 1200-row jobs on one service. Each `UPDATE`
  waited 9-14 ms (17 ms in the 1500-row run). Postgres counted 0 deadlocks. Every row of the first job was written or
  `program_gone`.
* **Final state and counts:** the batch view's totals and counts agree (PARTIAL, `created` 154, `errors` 1346).
  `noProgram` stays 0, so gone rows are not counted as "not imported as a case". The error rows page and the result
  CSV give the words "Program or service: was retired or switched off after the import started, so this row was not
  imported". The CSV also marks each such row "Different from the preview: Yes (preview: Created)".
* **Undo** of a PARTIAL batch (45 created, 1455 `program_gone`): UNDONE, removed 45, kept 0, errors 0. Undo rows
  were written only for the 45 created rows, and 0 persons were left.
* **Step indicator:**
  - A file with no program column (the builder's case), and one with a Program column set to "Don't import": 3
    steps, "3. Preview" current.
  - Preview made with the program column, then unmapped locally and "Back to the last preview": "3. Preview" is
    current. Before the fix no step was current in this case. Import is disabled until a new preview.
  - Through Programs: "3. Programs", then "4. Preview" current.
  - At 1024 px and at 512 CSS px (200 % zoom): no sideways scroll. No page errors.

## Not tried
A real configuration of 100 programs and 400 combinations, to time `newestReleases` per row (none can be loaded
here). Keyboard-only use of the indicator: the builder's browser check already covers Tab and Enter to Preview.
