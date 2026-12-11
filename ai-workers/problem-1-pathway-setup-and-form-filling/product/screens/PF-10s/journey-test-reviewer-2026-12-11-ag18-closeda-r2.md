# Journey test (reviewer, round 2): AG18-CLOSEDa, the Programs step: PR #6425 at 0d4ae8c6c5ba0b59757d83394f779bf4cc3f5537

Score: **8 / 10** (round 1 gave 8.5). Round 2 is diff only, so I walked only the journeys this diff touches. The
copy was isolated, `ag18r2` on :4741, with `IMPORT_CHECK_TARGET=1 PLATFORM_IDENTITY=local`, started and stopped in
one command. I never used :4400.

| Journey | Result |
|---|---|
| Long program name (I1): file cell of 290 characters, then Preview (API, check DW-I1) | Passes: preview 2xx. A name over the cell limit is refused. |
| Service switched off after Preview, then Import (M1, check) | 409 `PROGRAMS_CHANGED`, nothing written, batch still `DRY_RUN_READY`. The words name the way on ("Open Programs, map those names again, then preview again"). |
| Add a service "РАБОЧАЯ ВИЗА" after "Рабочая виза"; "ÉTUDE" after "étude"; "Notar_" beside "Notary" (M3, check) | 422, 422, 201 as expected. |
| "Sample matters (check)", Program column set to "Don't import", then Preview (N2, browser probe at 1440 px) | **Fails orientation:** the steps read "1. File, 2. Columns, 3. Preview", but no step is current (`aria-current` missing) and Preview is styled as done (review I2). No page error. |
| The same with the Program column mapped, on Columns | "2. Columns" is current, with four steps listed. Correct. |

Why 8: the fixes hold in every journey above. The only regression is the missing current-step marker on Preview
when the program column is unmapped: a screen-reader user loses their place on the step where Import is pressed.
Round 1's narrow-layout Nit is unchanged. Not run in round 2: axe, the 400/1024 widths and the keyboard-only walk
(the diff changes no layout); a real screen reader. Probe script: session scratchpad, not committed.
