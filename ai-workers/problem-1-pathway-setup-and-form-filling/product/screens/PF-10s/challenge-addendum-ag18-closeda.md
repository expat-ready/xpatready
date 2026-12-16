# PF-10s addendum challenge: the Programs step (AG18-CLOSEDa)

Fresh challenger, 11 Dec, on branch `claude/runtime-ag18-closeda`. Read: `concept-addendum-ag18-closeda.md`, `concept.md`,
the BACKLOG row, AG-18-10 (name-free copy `requirements-2026-12-08`), `ports/import-target.ts`, `platform/import/engine.ts`,
`import-flow.tsx`, `contract.ts`, `import-targets/person.ts`, `FoService`, `Runtime.openable`, `Programs.newestReleases`,
`ProgramDef`, `engine/snapshot.ts`, `samples/`. `ai-workers/tools/freshness.sh` failed in this copy (no `code/` folder):
team sources are marked **Unverified** for freshness; the requirement copy used is the newest in `domain/`.

## Verdict
**Build after these changes.** The shape (one opt-in field kind, the map in the mapping JSON, string rules, a person confirms)
is right. Two promises rest on things that do not exist (pack short names; a service writer and dialog), and the concept
departs from AG-18-10 in two places without saying so.

## Objections

### Blocker
**B1. The row's grouping test cannot pass: no pack carries a short name.** *Needed for the proof.* Fact (high confidence):
`grep -rniE "short|abbrev|acronym"` over `engine/` and `samples/` finds no program short-name field; `ProgramDef` holds
`label`, `nameKey`, `description`; a snapshot's `combination` holds `key`, `label`, `program`, `pathway`; keys look like
`retail.temporary_residence`, never "FSW". So BR-2's "pack's own short names" is always empty, and with BR-1 alone
"Fed Skilled Worker", "FSW", "fsw ", "Notary" give **3** groups, not the row's 2; Question 2's recommendation leaves the
row's first test failing and makes the **Near** chip unreachable (BR-1 equality already means Exact). AG-18-10 rule 2 asks
the look-alikes among the **file's own names** to group; it does not need a pack list. **Fix:** group by the file's names:
BR-1 plus one stated rule, "a name of 2-6 letters with no spaces groups with a name in the same file whose words' first
letters spell it (ignoring case)"; Near = a group whose long name shares all its words, in order, with a pack name after
dropping 2-letter words, or whose initials equal a pack name's initials (state one rule, test it pass and fail). Drop
"pack short names" and Question 2. Judgment: initials are a rule over names, not an invented list (AG-18-10 §4 allows rules).

**B2. "The front office's existing service writer" and "existing service dialog" do not exist.** *Needed for the proof.*
Fact: no `@Post/@Put/@Patch` route in `api/src` writes `FoService`; it is created only by `firm-seed.ts` and
`demo-front-office.ts`; no service dialog exists under `web/src`. BR-6 and the row's 403 test have nothing to call.
**Fix:** either (a) this row adds the one service writer (`POST` under front office, `agent/prospect:edit`, firm-scoped,
AG-02's audit entry, label unique per firm) and a small dialog, named in the PR and sized up, or (b) "Add a service" moves to
the row that builds Settings → Services, and this row tests 403 on that route once it exists. Recommend (a) only if the
Lead accepts the size; it is a second contract change.

### Major
**M1. Unconfirmed group: the concept refuses (422), AG-18-10 skips.** *Needed for the proof.* AG-18-10 rule 5 says an
unconfirmed suggestion **counts as unmapped**, and its failure test runs the trial run and skips those case rows with the
BUILD-13 line. The row and BR-3 refuse the dry run with 422. That is a conflict between the requirement and the row
(AGENTS rule 2): it goes to the founder, not settled in the concept. Question 1 below.

**M2. The pack version is not saved with the map; the preview code does not cover the map.** *Needed for the proof.*
AG-18-10 rule 9 saves the map **with the pack version it was made against** (AG-18-11 rule 5 then handles a removed
program); BR-7 saves names only. And `engine.ts` `canonical()` hashes only `columns` and `declared`, the run re-hashes the
stored mapping (line ~201), and the upsert at line ~155 writes `{columns, declared:false}`: unless both change, a second
dry run that alters only the program map keeps the same hash, so Import writes a map the person did not preview, and the
saved map loses the programs. **Fix:** `programs` and each target's release version go into `canonical()` and the saved
JSON; on reuse a group whose saved target is no longer in the newest startable releases comes back **unconfirmed**,
marked "No longer in your pack". Tests: changed map → `DRY_RUN_CHANGED`; retired target → unconfirmed.

**M3. "Program" and `key` are undefined, and `Runtime.openable` cannot be called from the import engine.** *Needed for the
proof.* Fact: `openable` returns combinations (`combination_id`, label, version, `startable`), not program keys; it needs a
studio `Actor` with duty `case`, while the engine runs as a platform `StaffContext` with keys. A case opens on a
combination (AG18-CASE needs one). **Fix:** the list is `Programs.newestReleases(workspace)` filtered to `startable`
(read through a small port the engine gets, not the runtime controller); the stored value is
`{kind:"PROGRAM", combinationKey, releaseVersion}` (key stable across releases, version for M2); say that the mapping
reaches the combination level (AG-18-10 §12 leaves depth open: Unverified decision). Non-startable releases are not offered.

### Minor
**m1. A wrong group cannot be split.** With grouping being a guess (B1 widens it), a person who sees "PR" grouped wrongly
must map all its names to one target. *Needed for the proof.* Fix: a name can be taken out to its own group (one action).
**m2. A service linked to a combination.** `FoService.combinationId` (unique per firm) means a service may stand for a pack
program; listing both can map the same matter two ways. *Not built.* Fix: show the link in the service's option text.
**m3. The skip reason through `check(cells)`.** `cells` is field → trimmed cell; passing "the engine's skip reason" there is
implicit. *Needed for the proof.* Fix: a named `ENGINE_RULE.noProgram` and the cell set to the resolved value or absent.
**m4. The check-only switch is scaffolding (P-33).** `IMPORT_CHECK_TARGET` in product code: test that it is refused when
the environment is production and that AG18-CASE's PR removes it (a grep check). *Needed for the proof.*
**m5. Sample data.** The only released sample is the work-permit combination: the Exact test maps a Sample name to it,
labelled Sample (AGENTS rule 4); no FSW program is invented. *Needed for the proof.*

## What is sound
* Opt-in by a `PROGRAM` field kind: People, j_35 and `check_pf10s_import_browser.ts` stay unchanged.
* The map lives in `PlatImportMapping.mapping` JSON (no migration), keyed by firm, source and target as today.
* No AI; nothing pre-confirmed, Exact included; "Map all selected" as an explicit person act.
* BR-4: another firm's service and a program outside the pack give the same 404 words (no tenant leak).
* BR-5 leaves "skipped" to the target, so AG18-CASE owns the client-still-imported rule (BUILD-13).
* Question 3 (Programs after Columns until Values exists) is the right call. Copy is plain and states consequences.

## Back-end plan (element → record → API → rule → test)
| Element | Record | API | Rule | Test (`check_ag18_closeda_program_map.ts`) |
|---|---|---|---|---|
| Group list | batch file + target's `PROGRAM` field | `GET imports/:id` `programGroups` | BR-1, B1 initials | 4 names → 2 groups; a near-miss stays apart |
| Suggestion chip | newest startable releases | same | BR-2 as rewritten | Exact on equal name; Near per B1 rule; none |
| Confirm / Map all | `Mapping.programs` | `POST imports/:id/dry-run` | BR-3 / M1 outcome | unconfirmed → founder's choice (422 or skipped) |
| Import as program | `{combinationKey, releaseVersion}` | dry run, run | BR-4, M3 | writes the key; not in pack → 404 |
| Import as service | `FoService.id` (firm) | dry run, run | BR-4 | writes the id; other firm's → 404 |
| Not a case | group `to: null` | dry run | BR-5 | row skipped with the line; target decides |
| Add a service | `FoService` | B2 route | BR-6 | 403 without `agent/prospect:edit` |
| Reuse | `PlatImportMapping` | `POST imports` | BR-7, M2 | reloads; new name unconfirmed; retired target unconfirmed; hash changes |

## Questions for the founder
1. **A group left unconfirmed at Preview** (M1). Recommend: follow AG-18-10: the preview runs, its case rows show "No
   program or service: not imported as a case", and the footer says how many groups are unconfirmed. Alternative: keep the
   row's 422 (stricter, but the requirement's failure test then needs your change).
2. **Short forms** (B1). Recommend: group by initials within the file's own names (a stated rule, tested); no list of our
   own and no pack field. Alternative: no short-form grouping until the pack carries codes, and the row's test changes to
   3 groups.
3. **Adding a service** (B2). Recommend: build the one service writer in this row (re-size to L). Alternative: move "Add a
   service" to the Services row and ship this step without it.

## Lead response

## Agreement

## Build discoveries
