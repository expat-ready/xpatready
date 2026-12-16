# PF-10s review, round 2: the Programs step (AG18-CLOSEDa, R1.35) — PR #6425

1 Important, 3 Nit, 0 Pre-existing

Reviewer: the same reviewer context as round 1. Round 2 is diff only (root `REVIEW.md` §6): `git diff
7e90c4beef1b6e3b5def05a69a5e353bd57c32d2..0d4ae8c6c5ba0b59757d83394f779bf4cc3f5537`. Code in that diff: `services.ts`,
`engine.ts`, `ports/import-target.ts`, `import-flow.tsx`, `tests/check_ag18_closeda_program_map.ts`. Not a risky PR (§5):
no schema, migration, money, permission map or CI file. Journey score (the one for this check): **8 / 10**,
`journey-test-reviewer-2026-12-11-ag18-closeda-r2.md` in this folder.

## What I ran (isolated copy `ag18r2` on :4741, started and stopped in the same command with a trap)
* `npx tsx --tsconfig api/tsconfig.json tests/check_ag18_closeda_program_map.ts` → **35 passed, 0 failed** (30 in
  round 1, plus I1 pass/fail, M3 fail/pass and M1 fail).
* My own Playwright probe (scratchpad, not committed) on the copy started with `IMPORT_CHECK_TARGET=1
  PLATFORM_IDENTITY=local`: "Sample matters (check)", Program column set to "Don't import", Preview. Output below (I2).

## Round-1 findings: status
* **I1 (Important, round 1): a program name longer than 200 characters cannot be previewed. Fixed, at the root
  cause.** `ports/import-target.ts:98-99` sets `MAX_PROGRAM_NAME = 2000`, equal to `csv.ts:9` `MAX_CELL`, and the test
  fails if the two numbers ever differ (`check_ag18_closeda_program_map.ts` I1 pass). A 290-character name now previews,
  and a name longer than `MAX_CELL` is refused. The unit edge is N3.
* **N1 (Nit, round 1): narrow layout.** Not in this diff. It stays as the round-1 Nit, not raised again.
* **N2 (Nit, round 1): "3. Programs" still listed when the step is skipped. The wording is fixed, but the fix adds the
  regression in I2.**
* **Breaker M1 (Major): Import ran with a program or service retired after the preview. Fixed as a gate when Import
  starts, not at write time (it fixes the symptom).** `engine.ts:289-296` reads the firm's programs and active services
  again and refuses with 409 `PROGRAMS_CHANGED` before the batch moves to RUNNING. Service ids are stored in lower case
  at dry run (`engine.ts:202`), so comparing `to.id` exactly is correct. Only confirmed groups with a target are
  checked, which is right: an unconfirmed or "Not a case" group writes nothing. The page shows the 409 detail in its
  `role="alert"` line (`import-flow.tsx:328`), and Back to Programs marks the group `gone` (`engine.ts:224-226`). For the
  race, see Questions.
* **Breaker M3 (Major) and its wildcard Minor: duplicate service names were matched with ILIKE. Fixed at the root
  cause.** `services.ts:33-34` compares NFC-normalised, Unicode lower-cased names in JavaScript over all of the firm's
  services, inactive ones included, as the header says. This runs inside the existing advisory-locked transaction, so
  the race guard from round 1 still holds. No pattern matching is left, so `%` and `_` are ordinary letters. The test
  covers Cyrillic, accented capitals and "Notar_". `addService` has one caller (`services.ts:47`, the controller), so no
  other writer is affected. The other `fo_service` writers are seeds.

## Findings (in the diff)

**I2 (Important): on Preview, with a program field but no program column mapped, no step is marked current.** Bug
class: index out of range after a list changed length (orientation regression). This is a fix PR for N2, and the fix
covers only the symptom. `import-flow.tsx:467` now passes `programs={!!programColumn}`, but `at` is still worked out
from `hasPrograms` (`import-flow.tsx:460`: `step === "preview" ? (hasPrograms ? 3 : 2)`). So Preview gets `at = 3`
against the three-item `STEPS` list (`:25`), and `Steps` (`:30`) marks no item `aria-current="step"`. It also styles
"3. Preview" as a step already done. Before this diff, "4. Preview" was highlighted.

Probe output on :4741:
```
columnsMapped:   "1. File|2. Columns|3. Programs|4. Preview"  current ["2. Columns"]
columnsUnmapped: "1. File|2. Columns|3. Preview"              current ["2. Columns"]
previewUnmapped: "1. File|2. Columns|3. Preview"              current []
```
A screen-reader user loses "current step" on the step where Import is pressed (EXPERIENCE D8 orientation, D13
accessibility).

The browser check misses this: `check_ag18_closeda_browser.ts:193` compares only the list's text, and only for People,
which has no program field.

Fix: work out `at` from `programColumn` as well, for example `step === "preview" ? (programColumn ? 3 : 2)`, with the
render branch at `:472` changed to `(at === 2 && !programColumn) || at === 3`. Then add a failing browser case for
this state. It should check that `li[aria-current="step"]` reads "3. Preview" for "Sample matters (check)" with the
Program column set to "Don't import", and "4. Preview" when the column is mapped.

**N1 (Nit): the M1 test covers only the service half.** Bug class: half a claim tested. `engine.ts:294` also refuses a
retired *program*, but the only new case (`check_ag18_closeda_program_map.ts:222-229`) switches off a service. The
program branch reads the same `opts.programs` list that DW8 fail already shows drops a release that is no longer
startable, which is why this is a Nit. Fix: add one line that makes `sample.program_b` not startable before the same
Import and expects 409.

**N2 (Nit): "ignoring case" is lower-casing, not case folding.** Bug class: incomplete Unicode case comparison.
`services.ts:33` uses `toLowerCase()`, so "Straße" and "STRASSE", and "İstanbul" and "istanbul", still count as two
names (checked with node: both `false`). This is far narrower than round 1's ASCII-only fold. Fix, if wanted: also
compare after `.toLocaleUpperCase("und").toLowerCase()`, or write down that `toLowerCase` is the rule.

**N3 (Nit): the two limits count different units.** Bug class: limit mismatch between layers (units). `csv.ts:27`
counts code points (`[...cell].length`), but zod's `.max(MAX_PROGRAM_NAME)` (`ports/import-target.ts:99`) counts UTF-16
code units. A cell of more than 1,000 characters outside the Basic Multilingual Plane (emoji, rare CJK) is accepted by
the reader and refused on Preview. That is not a realistic program name, so this is a Nit. Fix: refine the name with
`[...s].length <= MAX_PROGRAM_NAME`.

## Questions (left-out work, P-582)
* **M1's remaining window.** The gate reads programs and services (`engine.ts:293`) before the RUNNING transaction
  (`:297`), and the rows are written later by the job (`work()`). A retirement or deactivation inside that window still
  runs. Moving the read into the transaction would not close the gap to the job. The real fix is the write-time
  re-check that round 1 already put on AG18-CASE's real target (the check target writes nothing that matters). It is
  named here so the Lead keeps that row.
* The round-1 suggestion that a refused group should be named in words, not by path (`programs.groups.0.names.0`), is
  not in this diff. After I1 the 422 can only be reached through the N3 edge, so it is left to the Lead.

## Could not check
A real screen reader. I did not rerun `check_ag18_closeda_browser.ts` in full; my probe covers the only UI line in this
diff.

**Verdict: Block** (REVIEW.md §6: an Important still open after round 2 is a Block, and the tech lead decides). The one
fix is I2: work out `at` from `programColumn`, with its failing browser case first. N1-N3 do not block. A third round
needs the tech lead's `Lead allows round 3:` line. Otherwise a fresh reviewer reviews the whole head.

Reviewer: Block 0d4ae8c6c5ba0b59757d83394f779bf4cc3f5537
