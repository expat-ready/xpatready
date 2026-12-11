# Break report, round 2: AG18-CLOSEDa, the import's Programs step (PF-10s, R1.35)

PR #6425 at 0d4ae8c6, 11 Dec. Only the fixes since round 1 (`git diff 7e90c4be..0d4ae8c6`) were attacked: M1 (Import
refuses `PROGRAMS_CHANGED`), M3 (service names compared after NFC and Unicode lower case), I1 (program name up to 2000).
Isolated copy `ag18b2` on :4743 (`IMPORT_CHECK_TARGET=1 PLATFORM_IDENTITY=local`), started and stopped in one command,
plus a scratch-database harness built like `tests/check_ag18_closeda_program_map.ts` (spy target, `fakeJobs`), so job
timing could be controlled. The scripts are in the session scratchpad and are not committed. Nothing was fixed.

## Findings

| # | Sev | What I did | Expected | Actual | Where |
|---|-----|-----------|----------|--------|-------|
| 1 | Major | Live copy: a file of 1500 rows for "Sample matters (check)", "Live Race Service" mapped to that service and confirmed; ran the preview; POST `/run` (201 in 56 ms); straight away `update fo_service set active=false` | The rows still to be written are not written with the switched-off service: the job re-checks against the firm as it is now (AG-18-17), as round 1's M1 asked | The batch was COMPLETED with all 1500 `platform.import.check_matter` lines naming `SERVICE:<id>`, every one written after the service was switched off. The new check runs only once, in the web request, before the batch becomes RUNNING. `work()` and `decide()` never look at the program map's targets again | `api/src/platform/import/engine.ts:289-296` (the only check); `:310-328` (`work`, no check) |
| 2 | Major | Harness: the same map, with the program retired (removed from `newestReleases`) and the service switched off **after** `/run` answered 201 but before `jobs.runDue()` | 409, or rows noted "No program or service" | All 3 rows written: `PROGRAM:sample.program_a` and `SERVICE:<id>`, state COMPLETED | as #1 |
| 3 | Major | Harness: `/run` once (batch RUNNING); retired the program; `/run` again, as the screen's "Continue" button does (`import-flow.tsx:354`) | Continue refused `PROGRAMS_CHANGED` | 201. The check sits inside `if (b0.state === "DRY_RUN_READY")`, so a RUNNING batch that is resumed (a lost worker, AG-18-20) skips it and writes the retired program | `engine.ts:284` |
| 4 | Major | Harness: 15 times, POST `/run` and, while it was in flight (0-14 ms later), switched the service off | Each run either refused or writes no inactive service | 7 of 15 runs answered 201 and wrote the switched-off service. The check reads the options outside the transaction that moves the batch to RUNNING, and takes no lock on `fo_service` or the pack (time-of-check/time-of-use) | `engine.ts:292-299` |
| 5 | Minor | POST `/api/front-office/services` "İş vizesi" then "iş vizesi"; "IŞIK VİZE" then "ışık vize"; 10 adds at once of "Çalışma İzni" / "çalışma izni" / "ÇALIŞMA İZNİ" / NFD / padded | The second of each pair refused (§2: "unique per firm ignoring case"); one service from the race | Both of each pair 201. Under the race, 3 services were made from one Turkish name. `toLowerCase()` maps "İ" to "i" plus U+0307 and "I" to "i", so dotted and dotless capitals never match their lower-case forms | `api/src/front-office/sales/services.ts:33` |
| 6 | Minor | "Straße Visum" then "STRASSE VISUM"; "Ｖｉｓａ Ｓｕｐｐｏｒｔ" (full-width) then "Visa Support" | Refused as the same name in other letters (case folding; full-width letters are the same letters) | Both 201. Lower-casing is not case folding ("ß" and "SS" do not match), and NFC does not fold full-width or compatibility forms (NFKC would) | `services.ts:33` |

Findings 1-4 share one cause: `PROGRAMS_CHANGED` guards the moment Import is pressed. It does not guard the rows the job
writes. Round 1's finding 1 is therefore closed only when nothing changes between the click and the job's last row.
That window is seconds on a real file (1500 rows here) and longer when a job is resumed.

## What held
* **M1, request-time cases:** a retired program (gone from the newest releases), and a program whose newest release
  is no longer startable, each give 409 `PROGRAMS_CHANGED` with nothing written and the batch still `DRY_RUN_READY`
  (the builder's check covers a switched-off service the same way). A program renamed (same key, new label) runs. So do
  a program re-released as a new version, the same key under a new combination id, and a service switched off and on
  again, or renamed, before Import. Unconfirmed groups whose target is gone do not block the run, which is correct
  because they map to nothing. An upper-case service id in the map is stored lower-case at the dry run, so the exact
  `x.id === to.id` comparison does not refuse it by mistake. An upper-case program key is 404 at the dry run.
* **Service moved to another program** (`fo_service.combination_id` A to B between preview and Import): the run passes
  and writes `SERVICE:<id>`. The map names the service, not its program, so I do not count this as a finding. The
  preview's service option showed program A, though, and the case would now open under B.
* **M3:** NFD input ("Cafe" + U+0301; "Å" as A + U+030A) matches NFC and is stored NFC. Two spaces, a tab, NBSP and
  ideographic spaces all collapse to one space. Cyrillic, Greek with tonos ("Σοφία Βίζα" / "ΣΟΦΊΑ ΒΊΖΑ"), Greek
  final sigma ("ΒΙΖΑ ΣΠΟΥΔΩΝ" / "βιζα σπουδων"), Roman numeral letters ("Ⅻ"/"ⅻ") and title-case digraphs ("Ǆ"/"ǅ") all
  give 422. "Notar_" no longer collides with "Notary". 80 NFD "é" (160 code points before NFC) is accepted as 80
  characters. 1001 characters gives 422. In the race, the advisory lock still allows one row per key. 300 services in
  one firm make the full-table compare cost nothing measurable (an add takes 11 ms).
* **I1 (2000):** a 1500-emoji cell (3000 UTF-16 units) and a 2000-character CJK Extension B cell (4000 units) both
  upload, are listed, and preview with 201, so the code-point and UTF-16 limits do not disagree in a way that refuses
  a cell the reader accepted.

## Not tried
The screen's display of the `PROGRAMS_CHANGED` message and whether "Open Programs" then marks the gone group (no
browser this round). The Turkish case is reported as Minor because the label rule names no locale.
