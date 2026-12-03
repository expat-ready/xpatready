Migration: `20261203100000_evidence__csd1_case_document_store` (evidence.prisma, `CaseDocument` only: `firm_id` backfilled and required, `storage_key`, `path` nullable). R1.64 / R1.66, CS-D1 part 1: case documents stored and read through the platform's `FilesPort` and PF-F3's scan gate. **Closes QA-819** (Lead ruling on expat-ready/xpatready#4713).

Item: R1.64 (and R1.66's case-document half). Brief: `product/design/briefs/CS-D1.md` Part 1; started by Lead 6, 3 Dec 11:37 IST (founder A589, P-895). This lane holds the `evidence.prisma` baton.

**Done when:** `tsx studio/tests/check_csd1_files_port.ts` exits 0 with DW1-DW6 each passing and failing as named in the brief, a SCANNING read answers 409 and a QUARANTINED read 410 (QA-819), the migration backfills every existing row (counted, none empty), and ci is green.
**Stop rule:** stop after 3 tries on any one failing check, then a "Question for the tech lead" comment.

Duplicate check: read origin/main c2ed00c1e at 11:37 IST; PF-F2, PF-F3 parts 1-3 and PF-F4 on main; open PRs searched for `case_document`, `storage_key`, `FilesPort`, CS-D1 (none open); `git grep -n "storage_key\|FilesPort" api/src/case-*` on main: none; qa/BUGS.md: QA-819 is this part (qa H's gap list on #4713 puts it first); none.

Docs read: none (no new library API: the repository's own `FilesPort`, `gatedFiles`, `boundFiles`, Prisma calls already used here).

**What and why.**
* **Schema** (`prisma/schema/evidence.prisma`, one migration folder, stamp after main's newest `20261203063000`; renamed from `20261203060000` when main passed it): `case_document.firm_id` (uuid) backfilled from the person's case (`subject_id` → `case_participant.firm_id`, required since CS-W2 part cases), then `NOT NULL`; the migration stops with the ids listed (at most 20) if a row's person is on no case or on cases of two firms. `storage_key` (text, null) with a CHECK in `FileKey`'s shape; `path` becomes nullable and stays; a CHECK that a row keeps a key or a path. `rollback.sql` beside it.
* **One write helper** `api/src/documents/store.ts` (`storeCaseFile`): both upload paths (`CaseDocuments.storeVersion`, `CaseChecklists.storeOnLine`) put the bytes through `FilesPort.put(firm of the case, key, bytes, type)` **before** the row; the row carries `firm_id` and `storage_key`, no `path`. A failed transaction leaves only an unreferenced write-once key (the old `rmSync` clean-ups are gone).
* **Both readers** (`bytesOf` in `case-documents.ts` and `case-checklist.ts`) and the AG-9-31 "check unchanged" (`case-document-reads.ts`) read through `readCaseFile` / `caseFileBytes`: `FilesPort.get(firm_id, storage_key)` behind PF-F3's gate (409 "Still being checked" while SCANNING or SCAN_PENDING, 410 "Removed: unsafe file" once QUARANTINED), fallback to `path` while `storage_key` is null, then sha256 against the row (409 in today's words); no file → 404 "No such document.".
* **The rail's doors keep the rail's key** (`staff-door.ts` rule 6, `client-link-door.ts`): `onComplete` passes `file.key` so the document row points at the file the rail stored, with its `plat_file` row. No second copy. **This is what closes QA-819**: a STAFF or CLIENT_LINK upload is now refused while scanning and after quarantine.
* **The provider** `caseFilesProvider` (`gatedFiles(db, boundFiles())`, as `platform-messages`, firm export and entitlements take it), listed by the three features; no case-side file imports `front-office/files.ts` or makes a `LocalFiles` (contract gap 1 answered by PF-F1b's `boundFiles`, already on main).
* **The move tool** `tools/csd1-move-documents.ts`: idempotent; for each row with no `storage_key` reads `path`, checks its sha256, puts it, sets `storage_key`; prints `moved n, already n, missing n, changed n`, names each missing or changed id and exits 1 on any.
* Card row: `MODULE.cases.rows/CS-D1-1.md`.

**Departures from the brief (said, not silent):**
1. **Key folder `case-files/`, not `case-documents/`.** On main, the rail's doors already store under `case-documents/<person>/<upload id>` (CS-D1u, CS-D1 part 2), and PF-F3's gate rule 2b reads any bytes in an upload door's folder with no `plat_file` row as an upload still being finished: a multipart or moved file under `case-documents/` would answer 409 for ever. So case-side writes go under `case-files/<person>/<document id>.<ext>`, and rail uploads keep the rail's key. Part 2's "every write registers SCANNING" can then move both into the scan.
2. **Size limit unchanged (20 MB).** CS-D1t (on main) kept the case doors' own 20 MB under PF-F4's 25 MB, so `check_c64_storage_api.ts` lines 83-85 stay; DW4's 25 MB + 1 and 10 MB + 1 PNG are still refused (413).
3. **Touch list widened, tests only, by necessity:** seven suites read `case_document.path` or `workspaces/demo/people/<p>/documents/` to find the stored file; each now finds it at `front-office-files/<firm id>/<storage_key>` (same assertion, new place): `check_csd1t_file_type.ts`, `check_csd6_reads_keep.ts`, `check_csd6_reads_browser.ts`, `check_csd5_preview_browser.ts`, `journeys/j_67.ts`, `j_68.ts`, `j_69.ts`. And `api/src/case-document-reads.ts` (the third reader, CS-D6's "check unchanged", which joined `path` and would fail on every new row).
4. **PF-F4's `detect` is already in both upload paths on main** (CS-D1t's `checkedCaseFile`), so this part does not touch it.

**Checks and results** (isolated copies, never :4400; exit codes below):
* `tests/check_csd1_files_port.ts` (fresh copy, on `2cd8ddc21`): **16/16, exit 0** (twice: before and after review round 1). DW1 pass (backfill re-run in a rolled-back transaction: every row gets its case's firm, both Sample firms, none empty) and fail (an orphan stops it with its id); DW2 pass (key `case-files/<person>/<document>.pdf` under firm A's folder) and fail (firm B's read of the id → 404, nothing in firm B's folder, firm A's bytes unchanged); DW3 200 same bytes / 409 altered; DW4 refusals 415, 413, 413, 400 with no row and no key / a JPEG named .png stored as image/jpeg .jpg, a whole PDF passes; DW5 moved 1 then moved 0 / a missing file exits 1 naming the id; DW6 four versions, one current, the first readable / unknown id 404; QA-819 SCANNING → 409 "Still being checked", QUARANTINED → 410 "Removed: unsafe file".
* **QA-819 by the rail:** `tests/qa/check_qa818_case_document_scan_gate.ts` (qa H's script, `PLATFORM_IDENTITY=local`): **4/4, exit 0** (was 2/4 on main 52d3f0203): a STAFF upload read while SCANNING → 409, the EICAR file once QUARANTINED → 410.
* Neighbouring suites, each on its own fresh isolated copy, exit 0: `check_c64_storage_api` 48/48, `check_c65_documents_api` 74/74, `check_c65_document_rules` 45/45, `check_c615_document_sets` 34/34, `check_csd1_doors` 36/36, `check_csd1u_staff_door` 30/30, `check_csd1t_file_type` 59/59, `check_csd6_reads_keep` 51/51, `check_csd5_preview` 23/23, `check_csd5_preview_browser` 53/53, `journeys/j_64.ts` 20/20. (c64, c65 documents, CS-D1t, CS-D6 and CS-D5 first failed when run one after another on ONE shared copy: this suite opens a solo-firm case for Client A, as check_csd5_preview does, and later client calls then answer 409 "client in two firms". Each passes on its own fresh copy, as its usage line says.)
* `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0. `count-any.mjs --against origin/main`: 415 = 415. `module-cards.py tree`: PASS. `pr-body-check.py`: PASS.
**Mutations** (each a real run on a fresh isolated copy with that one rule removed, in a separate worktree, then put back):
Mutation: the STAFF door keeps the rail's key (`staff-door.ts`, `{ key: file.key }` removed) -> QA-818 A (SCANNING read → 200 instead of 409) and B (QUARANTINED read → 200, 708 bytes) fail (exit 1)
Mutation: the case side's FilesPort is behind the scan gate (`store.ts` provider: `boundFiles()` without `gatedFiles`) -> QA-819 pass and fail cases (200 instead of 409 and 410) fail (exit 1)
Mutation: the read checks the sha256 (`store.ts` `readCaseFile`) -> DW3 fail (altered file → 200) fails (exit 1)
Mutation: the migration stops on an orphan (`IF bad IS NOT NULL` disabled) -> DW1 fail (Postgres's own NOT NULL error, not ours with the id) fails (exit 1)
* `tsc -p api/tsconfig.check.json`: no error in `api/`, `tools/` or the changed tests (the test-file errors it prints are on main too).

**Review:** Opus reviewer (screen-reviewer agent, REVIEW.md) round 1 on `ca0c26ebf`: **Changes**, 3 Important, 3 Nit (`product/screens/csd1-part1/review.md`). Fixed in `2cd8ddc21`: I1 the CS-D5 browser suite (a comment had swallowed its line's code); I2 `check_csd1u_staff_door.ts` and `journeys/j_64.ts` read `path` (null for a rail upload) and now read the rail key in FilesPort (30/30, 20/20); I3 nothing proved the doors keep the rail's key: `check_qa818_case_document_scan_gate.ts` is named on the card row and mutation 1 shows it fails without it; nit: the move tool reports a failed row (`failed n`) and goes on; nit: store.ts comment. Not changed: nit 6 (a hand `psql -f` run of the migration commits the ADD COLUMNs before the DO block; `prisma migrate deploy` runs it as one transaction). Round 2 is owed on the head (GitHub's Claude Code Review when this is marked ready).

**Questions for the tech lead:**
1. The `case-files/` folder (departure 1): agree? **Recommendation:** yes; part 2 then registers both folders' writes for the scan.
2. `check unchanged` (CS-D6, AG-9-31) on a rail document still being scanned now answers the gate's 409 instead of writing a line. **Recommendation:** keep (nothing is read while scanning, AG-9-20).
3. The move tool on the demo: run once after this merges (`npx tsx tools/csd1-move-documents.ts`), until it says zero left; then a later migration drops `path`. **Recommendation:** the demo-update job or the Lead runs it once; I can add it to the demo reset if you prefer.

**On the demo:** nothing new to see; documents open as before. A file uploaded on the checklist now opens only after its virus check is clean ("Still being checked" for the first seconds), and an infected test file answers "Removed: unsafe file".

**Cost:** US$0, live AI off, no model call. Context: about half.

Explainer: none (no screen change).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJnzdpc5ekQJ7hswNtA
