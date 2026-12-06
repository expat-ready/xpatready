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
