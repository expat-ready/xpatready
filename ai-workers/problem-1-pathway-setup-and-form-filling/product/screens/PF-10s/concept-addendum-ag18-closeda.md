# PF-10s concept addendum: the Programs step (AG18-CLOSEDa, R1.35)

Runtime lane, 11 Dec. Status: for the tech lead's approval after a fresh challenge (P-223 (4); no board: one new step in
the existing wizard, existing components). Parent: `concept.md` (this folder) §4 steps 1-3. Row: BACKLOG AG18-CLOSEDa
(CR-560 part a; AG-18-10), ordered by the tech lead (Lead 98, #6424, 11 Dec 10:2x IST) between AG7-IMPORTCASE (#6424)
and AG18-CASE. Our own words only (P-1000).

## 1. Job and journey
**Job:** an Owner or Admin importing a file whose rows name a program (old matters, later key dates) says once, per
distinct name in the file, which program of the firm's released pack, or which of the firm's services, each name means,
so no row is ever placed on a guessed program. **Persona:** the Owner of a small RCIC firm whose old system wrote the same
program four ways. **Journey:** j_35 gains, only for a target with a program field, a step between Columns and Preview.
People (today's only target) has no program field: j_35 and `check_pf10s_import_browser.ts` stay unchanged.

## 2. Layers (STANDARDS §2)
* **Contract (shared, named in the PR's first line):** `ports/import-target.ts` gains a field kind `PROGRAM` and an
  optional `programs` part of `Mapping`: `{ groups: [{ names: string[], to: { kind: "PROGRAM", key } | { kind: "SERVICE", id } | null, confirmed: boolean }] }`.
  A target opts in by declaring one `PROGRAM` field; `check()` then receives the mapped program (`PROGRAM:<key>` or
  `SERVICE:<id>`) or the engine's skip reason, never the raw cell.
* **Engine** (`api/src/platform/import/engine.ts`): reads the mapped program column, lists distinct names (trimmed, the
  first spelling kept for display), groups look-alikes, suggests a target per group, refuses a dry run with an
  unconfirmed group, saves the confirmed map inside `PlatImportMapping.mapping` (JSON: no migration) and offers it again
  for the same source and target.
* **Lists offered:** the programs of the firm's released pack (the list "Open a case?" already reads, `Runtime.openable`)
  and the firm's active `FoService` rows. A new service from this step: `agent/prospect:edit` (MS-D18(8)), through the
  front office's existing service writer, never a second one.
* **UI:** one step "Programs" in `web/src/modules/platform/import/import-flow.tsx` (steps become File · Columns ·
  Programs · Preview when the target has a program field); copy in `contract.ts`.
* **Data:** none new. AI: none (the suggestion is string rules, below). Governance: `agent/import:run` as the other steps.

## 3. Business rules
* BR-1 Every distinct program name in the mapped column is listed once: trimmed; names equal ignoring case, spaces and
  punctuation fall in one group ("Fed Skilled Worker", "fed skilled worker." → one group). (AG-18-10)
* BR-2 A known short form joins its long name's group, from the pack's own short names only (a program's stated
  abbreviation in the released pack, e.g. "FSW"); no short form is invented. A group is pre-filled with a suggestion
  marked **Exact** (one pack name equal under BR-1) or **Near** (a short form, or one pack name within the look-alike
  rule); no suggestion otherwise.
* BR-3 Nothing is written from a suggestion: each group is confirmed by a person (one at a time, or "Map all selected
  to …"); a dry run with any unconfirmed group is refused (422) naming the group. (BR-2 of the row; AG18-D4)
* BR-4 A group maps to a program of the firm's released pack or to one of the firm's own services; another firm's
  service id, or a program not in the firm's pack, is refused (404, same words for both).
* BR-5 A group mapped to nothing makes each of its case rows skipped with "No program or service: not imported as a
  case"; the same row's client is still imported (BUILD-13). The target decides what "skipped" means for its record.
* BR-6 Adding a service from this step needs `agent/prospect:edit`; without it the "Add a service" action is not shown
  and the API answers 403.
* BR-7 The confirmed map is saved with the mapping (source + target) and offered again on the next import from the same
  source: groups already confirmed come back confirmed; a new name in the new file comes as a new, unconfirmed group.

## 4. Layout (pattern: the wizard's own table step, as Columns)
* Heading "Programs" and one line: "Your file names programs in its own words. Say once what each name means; nothing is
  imported on a guess."
* A table, one line per group: the names in the file (all spellings, with how many rows each), the suggestion chip
  (Exact · Near · none), "Import as" select (the pack's programs, then "Your services", then "Not a case (skip these
  rows)"), and a **Confirm** checkbox. A Near suggestion is pre-selected but never pre-confirmed; an Exact one is also
  left unconfirmed (BR-3: a person confirms every group).
* Row selection + "Map all selected to …" (one select and Apply) for files with many groups.
* "Add a service" link under the select (BR-6), opening the front office's existing service dialog; on save the new
  service is chosen for that group.
* Banner when a saved map was applied: "Programs from your last import from Old CRM." Unconfirmed count in the footer;
  **Preview** disabled with its reason while any group is unconfirmed ("Confirm every program first: 2 left.").
* States: loading, normal, long names (one line, full on hover), many groups (pages at 50), no program column mapped
  (step skipped), a saved map with a new name (that group highlighted, unconfirmed), error on Preview (the group named).

## 4b. Best in class (Unverified: from memory, not re-fetched today)
Spreadsheet-import tools that match a column's values to a fixed list (value matching with "create new option") and CRMs
that dedupe picklist values on import. We copy: one line per distinct value with its row count, a bulk "map all
selected". We beat them: nothing written before every group is confirmed, and the confirmed map is reused next time.

## 5. Copy
Exact chip tooltip: "This name matches a program of your pack." · Near: "This looks like a program of your pack. Check
it before confirming." · Not a case: "Rows with this name are not imported as cases. Their clients still are." ·
Preview refused: "Confirm the program for "<name>" first."

## 6. Contract and tests
`POST imports/:id/dry-run {columns, programs?, declared, saveMapping}` (programs as in §2); `GET imports/:id` returns
`programGroups` (names, counts, suggestion, saved choice) once a program column is mapped; services list and add through
the front office's existing routes. Tests: `tests/check_ag18_closeda_program_map.ts` (the row's cases, each pass and
fail) and `tests/check_ag18_closeda_browser.ts` (keyboard only, axe-core 0 serious, 1024 and 1440).

## 6b. Capability or scaffolding
Every element is capability. **Scaffolding needed for the proof (Question 1):** no real target has a program field until
AG18-CASE, so the checks need a target that declares one.

## 7. Questions (recommendation first)
1. **Which target proves it before AG18-CASE?** Recommend: the API check registers a check-only target in its own
   in-process app (as `check_pf10t_targets.ts` builds its app), and the browser check runs on an isolated copy started
   with a check-only switch (`IMPORT_CHECK_TARGET=1`, refused when the configuration's environment is production) that
   registers a "Sample matters (check)" target; AG18-CASE then re-runs the browser check on the real case target and
   the switch is removed in that PR. Alternative: build the Programs step's API now and its screen inside AG18-CASE.
2. **Where are a program's short forms?** Recommend: only short names the released pack itself carries (no list of
   our own); a name with no pack short form gets no Near suggestion through BR-2, only through BR-1. If the pack has
   none today, Near comes only from BR-1 and the row's "FSW" example stays unconfirmed until a person maps it (labelled
   in the check, not guessed).
3. **Values step:** the row says "after Values", and main has no Values step (value mapping is a later row). Recommend:
   Programs goes after Columns now; when Values lands it goes between them.

## Definition of ready
Acceptance tests named (§6). Row text: BACKLOG AG18-CLOSEDa. Decisions: AG18-D45, AG18-D4, BUILD-13, MS-D16(6),
MS-D18(8), P-992, P-967. Challenge: `challenge-addendum-ag18-closeda.md` (next), then the tech lead's approval.
