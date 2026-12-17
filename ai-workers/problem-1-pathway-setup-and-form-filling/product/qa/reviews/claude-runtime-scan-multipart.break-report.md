# Break report: SCAN-MULTIPART (R1.66, virus scan of the multipart uploads), PR #5685

Head: `3aaf28375f1cb38f0215fdb91e6624d47cb91ecd` · branch `claude/runtime-scan-multipart` · breaker (Opus), 16 Dec 2026.
Copy: `isolated.sh scanbrk 4479 … PLATFORM_IDENTITY=local` (db `xr_studio_scanbrk`), stopped at the end. Live AI off, US$0.
Scripts outside the repo (scratchpad `brk.mts`, `brk2.mts`, run with `tsx --tsconfig api/tsconfig.json`), plus curl and psql.
`tests/check_scan_multipart.ts 4479 xr_studio_scanbrk`: 17/17 PASS on this head before the attacks.

Claim under attack: every file the two multipart routes store (`POST /api/runtime/cases/:id/documents`,
`POST /api/runtime/checklist-lines/:id/documents`) gets its `plat_file` scan record in the document row's transaction, is
scanned at once, is never served before CLEAN (409 `file-still-checking` / 410 `file-removed-unsafe`) and is never left
with no record. Out of scope (logged): SCAN-BACKFILL (older files, move tool), SCAN-ROUTES (the other three routes).

## Findings

**N1 · Nit · caused by this PR** (`api/src/documents/store.ts:75`, `door: "STAFF"`). The door is hard-coded STAFF,
but `CaseActorGuard` (`case-checklist.ts:710`) also lets a client with the `answer` duty use both routes (and the family
link's uploads come through the line route, `familyAct`, `case-checklist.ts:727`). Request:
`POST /api/runtime/cases/<case>/documents` as `x-actor: user-P` (the case's client), a clean PDF,
`documentType=letter_of_invitation` → `201`; `plat_file.door|scan_state` = `STAFF|CLEAN`. The scan record and any
`file.quarantined` event then name a client's upload as a staff upload. No byte leaks (both case doors share the same
`askAgain`), so a wording/attribution Nit: pick the door from the actor (STAFF vs CLIENT_LINK/CLIENT_PORTAL) or say in the
row why STAFF is right for both.

No Important or Blocker found.

## Attempts that held (request → answer)

1. Infected file on each route: EICAR after `%%EOF` (PDF), EICAR mid-PDF before `xref`, EICAR after a PNG's `IEND`,
   EICAR in a PNG `tEXt` chunk, EICAR at the end of a 19.8 MB PDF (20,723,618 bytes) → each `201`, `STAFF|QUARANTINED`
   when the route answered; `GET /api/runtime/documents/<id>/file` → `410 file-removed-unsafe`, body never the bytes.
2. Preview: link signed while CLEAN, then the row set to SCANNING by SQL → `GET /api/runtime/document-previews/<token>`
   `409 file-still-checking`; second link, row set QUARANTINED → `410`. `POST …/preview-link` on a held file → 409/410.
3. Extraction: Client A's passport line whose current file is quarantined → `POST …/sections/personal_details/
   fill-from-documents` and `…/travel_document/…` (`mode: replay`) → `410` (the MRZ reader reads through the gate).
4. Readiness: `POST /api/runtime/checklist-lines/<line>/accept` on a Received line whose only file is QUARANTINED →
   `422` "cannot be accepted: the virus check removed its file". Checklist shows `scan: QUARANTINED`, "Removed — infected file".
5. Concurrency: 8 parallel case-route uploads → 8× `201`, 8× `STAFF|CLEAN`, exactly 1 current. 6 parallel line uploads at
   the same version → one `201`, five `409` "Someone changed this line…". Stale version → `409`. After each:
   0 `plat_file` rows with no document, 0 documents with no row; losers' keys deleted (tombstoned `.meta`, no bytes).
6. Whole database at the end: `case_document` with a `case-files/` key and no `plat_file` row = 0 of 20; stray
   `plat_file` rows = 0.
7. Rescan safety net: a CLEAN multipart file set back to SCANNING by SQL was re-scanned CLEAN by the minute sweep in
   about 10 s (so a scan that throws at upload is not left SCANNING for ever).
8. Versions replacing each other (the 8 parallel letters, then the infected ones on the same type): each version has its
   own key and its own `plat_file` row (no key reuse, unique per firm and key); the current one is judged by its own record.
9. Other read paths read in code: case export / firm export (`case-export/exporter.ts:96`, `firm-sections.ts:131`) attach
   CLEAN files only; `case-document-reads.ts` re-hash check goes through `caseFileBytes` (gate errors rethrown);
   recruitment evidence (`recruitment.ts:146`) only counts document ids, reads no bytes. No other route reads these keys.
10. Wrong actor: a client cannot read the checklist (`403`); the bytes route reaches the case as `officer` first.

## Not breaks (stand-in scanner limits, out of scope, or design to note)

- EICAR inside a PDF text string (`textPdf` escapes `\` `(` `)`) is CLEAN: the bytes no longer hold the EICAR string;
  a stand-in limit, not this PR. A 19.9 MB PNG was refused `413` (images limited to 10 MB), so not tried bigger.
- The file-type check (`checkedCaseFile`) parses the bytes before the scan, as on the rail (pre-existing design).
- The case route's `201` body does not say the file was quarantined (no `scan` field; the line route's does, via the
  line). Staff learn it from the case view. Design note, not a leak.
- A line stays Received with a quarantined current file (AG-9-21, `reupload-ask.ts` rule 2): pre-existing design; accept is
  refused (held, item 4).
- One quarantined document makes the whole section's fill answer 410 rather than listing it apart: pre-existing gate
  behaviour in `readOnce`, not this diff.

Breaker: Approve 3aaf28375f1cb38f0215fdb91e6624d47cb91ecd
