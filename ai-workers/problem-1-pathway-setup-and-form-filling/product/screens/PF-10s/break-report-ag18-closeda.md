# Break report: AG18-CLOSEDa, the import's Programs step (PF-10s, R1.35)

Draft PR #6425 at 7e90c4beef, 11 Dec. Breaker's own worktree; isolated copies on :4765 (`IMPORT_CHECK_TARGET=1
PLATFORM_IDENTITY=local`, Visitor visa released with `tests/runtime/setup_visitor_visa.ts`), each started and stopped in
one command. Scope: concept addendum `concept-addendum-ag18-closeda.md` §2-§6 and its Answers. Scripts in the session
scratchpad (not committed). Nothing fixed.

## Findings

| # | Sev | What I did | Expected | Actual | Where |
|---|-----|-----------|----------|--------|-------|
| 1 | Major | Dry run with "Visitor visa"+"VV" → `vv.single` and "Notary" → a service (both confirmed); then retired the combination (`combination.retired_at`) and deactivated the service; POST `/run` with the dry run's hash | Import refused or those rows noted "No program or service" (the run re-checks rows against the firm as it is now, AG-18-17; BR-4: only the firm's startable programs and active services) | 201, COMPLETED, 8 created; 3 `platform.import.check_matter` lines naming `PROGRAM:vv.single` (no longer offered) and the inactive service. The hash covers the map, not whether its targets still hold, and `run()` never re-reads `ImportPrograms` | `api/src/platform/import/engine.ts:278-296`; `programMap` checks only at dry run (:192) |
| 2 | Major | File whose program cell is 268 characters (the CSV takes it; GET `/programs` lists it in full); Programs step → Preview (UI, 1024 px) and the same body by API | Preview runs (the name is the file's own, shown truncated with full text on hover, §4 "long names") | 422 for the whole preview: "One field needs a change: programs.groups.1.names.0: This is too long: at most 200 characters." The person cannot shorten a file's name in the step, so the file cannot be previewed with its program column mapped; the message names an internal path | `ports/import-target.ts:95` (`names … max(200)`); screenshot `programs-longname-error.png` (scratchpad) |
| 3 | Major | POST `/api/front-office/services` "Рабочая виза" then "РАБОЧАЯ ВИЗА"; "Résidence permanente" then "RÉSIDENCE PERMANENTE"; "ÉTUDE" then "étude" | Second of each refused: "unique per firm ignoring case" (§2) | All 201: two services that differ only by case. Prisma `mode: "insensitive"` is `ILIKE`; the database is `C` collation/ctype, so only ASCII letters fold | `api/src/front-office/sales/services.ts:31` |
| 4 | Minor | With "Study permit" present: added "Study_permit", "S_udy permit", "Stud%", "%rmit" | "Stud%" and "%rmit" are new names | All 422 "Your firm already has a service with this name": `%` and `_` act as `ILIKE` wildcards, so a name with `%` can collide with any service (and answers another service's id) | `services.ts:31` |
| 5 | Minor | Program names "Café Visa" (NFC) and "Café Visa" (NFD) in one file | One group (they look identical; BR-1) | Two groups that read the same on screen; the NFD one also groups with "cafe visa" (the combining accent is stripped, the precomposed one is not) | `api/src/platform/import/programs.ts:17` (`norm` without `normalize`) |
| 6 | Minor | Names "🇨🇦 Visa", "🇺🇸 Visa", "Visa" | Kept apart (they differ in more than case, spaces, punctuation) | One group: symbols are stripped with punctuation | `programs.ts:17` |
| 7 | Minor | Names "AC", "Ab Cd", "Alpha Beta Charlie Delta" | "AC" joins only the name it spells ("Ab Cd") | All three in one group, marked joined by initials: a short name that joined a group carries that group into a second initials join (chained) | `programs.ts:47-55` |
| 8 | Minor | Programs step: chose a service and ticked Confirm, then reloaded | The step back, or a word that unsaved choices go | Lands on Columns; the choices made are gone silently (browser Back leaves for the File step of a new import) | `import-flow.tsx` (ProgramsStep state is in memory only) |
| 9 | Minor | 200 % zoom (512 CSS px) on the Programs step | Each group's choice and Confirm reachable without sideways scrolling, or a layout that stacks | The page fits (512 = 512) but the table is 759 px in a 478 px scroller: "Import as" and Confirm, the step's main action, sit off-screen to the right for every group | screenshot `programs-200pct.png` |
| 10 | Minor | A file with 5000 rows and 2838 distinct program names; GET `/programs` while a second, tiny request was sent | The tiny request answered at once | GET `/programs` 927 ms (828 ms again); the tiny request waited 642 ms (grouping and suggestions run synchronously on the event loop). In isolation, 5000 names with many short forms take 3.3 s to group and 2.0 s to suggest against 400 programs (`groupNames`, `suggestFor`, O(groups x groups) and O(groups x options)) | `programs.ts:44-56, 61-70` |

## What held
* **Permissions:** a staff member without `agent/import:run` gets 403 on GET `/programs`; another firm's staff gets 404 on
  that firm's batch (GET `/programs` and POST `/dry-run`). Service writer: without `agent/prospect:edit` 403 and nothing
  made; no session 401; `firmId`/`sortOrder` in the body 422; the solo firm's service goes to the solo firm.
* **BR-4:** another firm's service id and the firm's own inactive service: 404 "No such program or service in your
  firm." (same words as an unknown program); an upper-case service id is accepted as the same service.
* **Dry-run hash (M2):** the same map in another order gives the same hash; a map changed only in one group's Confirm
  gives a new hash; Import with the older hash: 409 `DRY_RUN_CHANGED`. Four dry runs at once with different maps: two
  409 `PREVIEW_BUSY`, two 201; the stored map, hash and dry-run rows belong to the last one. A sent `version: 999` is
  replaced by the release's version; names not in the file and names with spaces around them are dropped or trimmed.
* **Saved map (BR-7):** next file from the same source: the still-valid group comes back confirmed, the group whose
  service was deactivated comes back `gone` and unconfirmed, a new name is a new unconfirmed group. Another source and
  another firm with the same source name get nothing saved.
* **Grouping:** "Fed Skilled Worker"/"FSW", Cyrillic "Рабочая Виза"/"РВ"/"рв", Turkish "İstanbul Work"/"IW" join; an
  initials form that fits two names ("FSW": "Fed Skilled Worker", "Family Sponsor Wife"; "PR") stays apart; names of
  only punctuation stay separate; Exact and Near suggestions as BR-2.
* **Service writer:** 10 parallel adds of "Race One" in five spellings: one 201, nine 422, one row (advisory lock); a
  name equal to an inactive service's refused; empty, spaces only, 1, 81 characters, 81 emoji, emoji only, a zero-width
  space, a right-to-left override: 422; exactly 80 characters, Arabic, Arabic-Indic digits: 201; a line break becomes a
  space; one audit line per service.
* **Limits:** a 5000-group map of 50 long names each: 413 before any work; the 5000-row dry run with 2838 groups 5.0 s.
* **Scaffolding switch:** `checkTargetWanted` throws for `IMPORT_CHECK_TARGET=1` with `production`, and only the exact
  value "1" turns it on ("true", " 1" do not); no deploy, CI or workflow file sets it; on in `test` and `local`
  only, as the Answers allow.
* **UI:** 1024 px: the page fits (1024 = 1024) and the table fits its box; keyboard: "Add a service" opens with Enter, saves with
  Enter and the new service is chosen for that group; the stale-map block ("The programs changed") is covered by the
  builder's check and not re-tried here.

## Not attacked (out of this row's scope or not reachable)
Hostile PDF uploads, rules and hierarchy, and the 100-program/400-combination budgets are not part of this row (the step
takes CSV only; the pack's list came from two released combinations). Another firm's *program*: all firms read one
workspace's pack (`features/import-programs.ts`, `ws.id()`), so there is no other firm's program to try.
