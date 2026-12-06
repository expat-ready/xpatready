# Break report, round 1: PF-11x (platform row: the case side's sections of the firm's full data download)

Branch `claude/magical-heisenberg-mw0hmo`, head `7db9932c8509a46862ca0141d023af6583675604`, API only. Reviewer: the breaker (qa lane).
Under test: `api/src/case-export/firm-sections.ts` (module `case-side`), `api/src/features/case-firm-export.ts`, run through
PF-11's (the whole firm's data download) `PgFirmExport` + `checkModuleExport` + `buildPackage`.

**How.** The committed head was checked out in a scratch worktree, because the shared working tree changed during the round:
`firm-sections.ts` and the check had uncommitted edits by someone else. Everything below is for the committed head only. The row's
own check passes (16/16). Probe scripts: `/tmp/claude-0/s/353714323735/scratchpad/probe.mts` and `cols.ts`. They used scratch
databases `xr_studio_brk11x_<pid>` on :54329, all dropped afterwards (checked: none left). Rows were written the check's way, and
cross-firm rows were also written with the triggers on. No repository code was edited.

## Findings

| # | Severity | What I did | Expected | Actual | Where |
|---|---|---|---|---|---|
| 1 | **Major** | Listed every model in the six `CASE_AREA_FILES` and compared the list with `CASE_TABLES` + `CASE_LEFT_OUT`. Built firm A's zip and looked for checklist and read sections. | The firm's full download holds all of its case data. Anything missing is either named as left out with a reason, or said in the README's words, as review rounds, portal links and at-risk flags are. | Four tables of case data in `evidence.prisma` have no `firm_id`, so the exporter skips them without saying so: **ChecklistLine** (each person's document checklist line, its state and the reason for Not applicable or Waived, the providers chosen with a reason), **DocumentReview** (each read of a document, and its Confirm and use), **ReadValue** (values read from passports and similar documents, with any correction), **AnswerCheck** (a typed answer that differs from the document, how it was resolved and why). Firm A's zip has no section for any of them, and `words` does not mention them. The coverage test cannot catch this, because it only counts models that have a `firmId` line (`check_pf11x_case_firm_export.ts:111`). The claim "a new table cannot slip by" (`check:8`, `firm-sections.ts:54-55`) is true only for tables that have a firm column. | `firm-sections.ts:28-50` (CASE_TABLES), `:54-61`; `prisma/schema/evidence.prisma` models ChecklistLine, DocumentReview, ReadValue, AnswerCheck |
| 2 | Minor | Inserted, with the triggers **on**, a `case_document` row with `firm_id` = A on firm B's `answer_subject`. | Refused, as the database refuses a note, filing item or answer of firm A on firm B's records. | Accepted, and it appears in firm A's `documents.csv` with firm B's subject id (an id only: none of B's content, no file, B's marker absent). This is a schema gap that came before this row; the exporter itself is right to trust `firm_id`. | `case_document` has no firm-of-subject trigger (compare `case_answers_firm_fill`) |
| 3 | Minor | Gave a document an empty name, `ПАСПОРТ паспорт.pdf`, and a 1000-character name. | A readable file name in the zip. | `document-<id>-` with no extension; `document-<id>-_______________.pdf`; cut to 150 characters. All are safe, and `documents.csv` keeps the original name, but a non-English name loses all its letters in the zip. | `firm-sections.ts:63` (`fileName`) |
| 4 | Minor | Read where `form_instance.error` is written. | No location on our server in the zip (`words`: "A location on our server (path) is not included"). | `error` is `Not generated: ${e.message}` (`fill-case.ts:429`), so a file-system error message could carry an absolute server path into `forms.csv`. Read in the code only; not reproduced. | `firm-sections.ts:44` (FormInstance exported with only `path` held back) |

## What held

- **Firm B's case planted next to firm A's:** firm A's zip holds none of B's markers, and firm B's zip holds none of A's. This also held when the exporter ran with no firm scope (`where firmId` on every read).
- **Rows with a null firm:** a party and an answer with `firm_id` null appear in neither firm's zip.
- **Rows linked by id to firm B's case, with the triggers on:** refused by the database for a case note (`case_note: firm … is not the firm of case …`), a filing item (`case_firm_fill`) and an answer (`case_answers_firm_fill`). A case participant was refused by the role trigger before the firm could be tested.
- **Another firm's file under the same key:** firm B's CLEAN `plat_file` under firm A's document key is never attached. `plat_file` is unique on (firm, key), the lookup is filtered by firm A, and the build reads bytes with `files.get(firmId, key)` (`service.ts:138`).
- **Odd and dangerous file names:** `../../../etc/passwd`, `..`, `/abs/path.pdf`, `C:\win\x.pdf`, CR/LF, the right-to-left mark `U+202E`, `CON`, and `=cmd|' /C calc'!A0`. All 14 entries match `case-side/files/document-<uuid>-[A-Za-z0-9._-]*`, the longest is 166 characters, and the formula is written as `'=cmd…` in `documents.csv`.
- **Names that differ only in letter case** (`OWN.PDF` / `own.pdf`), and two documents sharing one storage key: the names are unique because of the document's uuid (the `@db.Uuid` type is always lower case), so `checkModuleExport`'s case-blind duplicate rule cannot trip. One shared key is simply attached twice.
- **Could one odd document fail the whole firm's export?** No path found. A storage key over 300 characters, or one with `..`, is refused by `case_document_storage_key_check` and `plat_file_key_check`. A `plat_file` sha256 cannot be changed after insert (trigger). The `fileName` output always matches `ExportFile.name`.
- **Secrets:** I went through every column of all 35 tables. No credential-like column gets past `SECRET_FIELD`. `filing_form_addition.signature` is a channel word (HAND_SCANNED or NONE), not a key. `validated_copy.facts_hash` is held back. The `idempotency_key` columns are also exported by the front office's sections. `path` is held back in five tables, and `/srv/disk/` never appears in the zip. `result_json.report_file` is a bare file name.
- **Non-Owner:** `caseFirmSections` is reached only through `PgFirmExport.collect`, which only `FirmExports.build` calls. A build is queued only by `POST /api/platform/firm-export` (key `agent/firm-data-export:request`, plus the active-Owner re-check, `service.ts:73-74`), and the route is unchanged. The download goes to the requester only. Checked in the code, not over HTTP.
- **Read-only transaction:** every read goes through the `tx` that `PgFirmExport` passes in (REPEATABLE READ, `SET TRANSACTION READ ONLY`).
- **Volume:** 100,000 answers on one firm built in 2.5 s, with the process at 775 MB. 200,000 answers went over a 50 MB test cap and gave a clean `ExportTooLarge` (PF-11's cap; not this row).
- **Registration:** a second registration is refused, and the module is wired the same way as the front office's.

Verdict: Changes 7db9932c8509a46862ca0141d023af6583675604. Major 1: checklist lines, document reads, read values and answer checks are missing from the case side's download without being named.

## Round 2, head `423f939e83081d7393bb4af2339e6bc9a423a145`

**Scope.** Only `git diff 7db9932c8..423f939e8 -- …/prototype`: `throughCase` and `VIA_CASE` (the four case-linked tables),
`CaseAtRisk` and `AnswerSnapshot` now exported, `CasePartyIndex` left out with a reason, and the new `fileName`. **How.** Head
checked out in a scratch worktree. The row's check passes there (18/18). Probe: `/tmp/claude-0/s/353714323735/scratchpad/probe2.mts`
(the check plus `attack.ts`), output in `out2.txt`, scratch DB `xr_studio_brk11x2_<pid>` on :54329. It was dropped after each
run (checked: none left). Cross-firm rows were written with the triggers **on**. No repository code was edited.

| # | Severity | What I did | Expected | Actual | Where |
|---|---|---|---|---|---|
| R2-1 | Minor | With the triggers on, I wrote a checklist line, a document read, a read value and an answer check on **firm A's case**, using firm B's subject, document and answer ids (F). I also wrote the reverse on firm B's case with firm A's ids (R). | The database refuses a row that mixes firms, as it does for notes, filing items and answers (round 1). | All 8 inserts were accepted. The read-value and answer-check guards only check that each row matches its parent read; nothing ties the subject or document to the case's firm. Firm A's zip lists the F rows in `checklist.csv`, `document-reads.csv`, `document-read-values.csv` and `answer-checks.csv`, with firm B's subject, document and answer **ids**. None of B's content reaches A's zip (its document name, marker and case are absent). The R rows appear only in B's zip. The export follows the row's case, which is right. This is the same schema gap as round 1 Minor 2, now reaching four more files. | `c65_document_reads/migration.sql:136-165`; `firm-sections.ts:76-80` |
| R2-2 | Minor | Read how the new sections are checked after they are built. | Each section keeps the firm backstop, `checkModuleExport` DW6 ("any `firm_id` cell is this firm's only"). | The four via-case sections have no `firm_id` column, so DW6 cannot catch a wrong row in them. Their only wall is the `where` that the proxy rewrites. It is correct today: it replaces `where` whole, and tableSection does not paginate. The row's check covers it (`viaCaseKeys … rows.length === 5`, plus the PlantedB marker). This is defence in depth only; nothing leaked. | `firm-sections.ts:76-80`, `ports/firm-export.ts:52` |
| R2-3 | Minor | With the triggers on, wrote an `answer_snapshot` on firm B's case, firm B, naming **firm A's subject** id. | Refused. | Accepted (`answer_snapshot.subject_id` has no foreign key; its migration says so). Firm A's subject id shows in B's `form-inputs.csv`. Ids only. This is the same class as R2-1. | `20261205014100_shared__csw2_answers_firm_id/migration.sql:24` |

### What held (round 2)
- **Major 1 (round 1) is closed.** Checklist lines, document reads, read values and answer checks are each in firm A's zip with A's rows only. A firm B case's rows are never in A's zip, even with no firm scope set. The coverage check now counts tables that have only a `caseId` too, and it passes.
- **`case_at_risk` across firms:** a firm A mark on firm B's case is refused by `case_at_risk_check_insert` ("firm … is not the firm of case …"). A firm B mark appears in B's `case-at-risk.csv` only.
- **`answer_snapshot` across firms:** firm A on firm B's case is refused by `case_firm_fill`. That trigger fires even in replica mode, so a planted row was refused too. A null firm is filled with the case's firm (B), and the row appears in B's `form-inputs.csv` only.
- **A case with a null firm cannot exist:** `firm_id` null with a known `firm_key` is filled from the key (it became firm A and is exported as A's). With an unknown key it is refused (`runtime_case.firm_id` NOT NULL). So there is no orphan case whose evidence rows could fall outside every zip.
- **The new `fileName`** (23 hostile names: `...`, `.`, `.pdf`, `-.pdf`, `x.`, `x.pdf.exe`, `.htaccess`, `X.PDF` next to `x.pdf`, `x.pd<U+202E>fdp.exe`, `evil.php%00.pdf`, `CON.pdf`, `..\..\x.pdf`, `../../x`, `日本語`, 400-character names with `.pdf` and with a 10-letter extension, `x.ABCDEFGHIJK`):
  - All of them fit `ExportFile.name` (`^[A-Za-z0-9][A-Za-z0-9._-]{0,150}$`). The longest is 151 characters with its `case-side/files/` prefix taken off.
  - The 36-character uuid always survives the cut at 140, so no two names can collide, letter case aside, and `checkModuleExport` never refused the firm.
  - A name with no usable extension takes its storage key's (`.pdf`). `U+202E` becomes `_`.
  - `x.pdf.exe` stays `…-x.pdf.exe` and `.htaccess` becomes `document-<id>.htaccess`. Both keep the client's own extension on a file the scan passed, as the fix intends; not a finding.
- **Firm wall on files:** unchanged. Firm B's CLEAN file under firm A's key is still never attached.

Verdict: Approve 423f939e83081d7393bb4af2339e6bc9a423a145. Blocker/Major: none. Round 1 Major 1 is fixed. R2-1 to R2-3 are Minor
schema gaps from before this row (ids only, nothing leaked); they belong with round 1 Minor 2's follow-up.
