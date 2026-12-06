runtime: PF-11x — the firm's full download holds the case side's cases, forms and documents (firm A only)

**PF-11x (the Lead's brief, Lead 35, 6 Dec; PF-11's "the case side registers its own"), runtime lane.** The firm's full data download (PF-11) gains a `case-side` folder: the firm's cases, forms and documents, read inside the exporting firm only. One new exporter file and its registration in `api/src/features/`, the same shape as the platform's and the front office's. No schema, no migration, no shared contract changed; no edit to PF-11's own files (so disjoint from #5220, client money, and #5221, the export screen). Live AI off, US$0.

## Explainer
What changed: when a firm's Owner downloads the firm's full data, the zip now has a `case-side/` folder with one CSV per table: the case side's clients, cases, stages, team, decisions, milestones, tasks, notes, the people on cases and their relationships (cases); answers with their history, filings, the forms and items on each filing, filled forms, validated copies, signing steps and submission records (forms); case documents, signed scans and fee receipts (documents). Each case document the virus scan passed is in the zip as a file; one quarantined or not scanned is listed only.
Why: PF-11 (map row 22; SA-2-33, AG-16-20) left the case side to register its own; until now the download said "client files … this download does not hold them yet" (review gap G5, 18 Nov).
What could break: (1) the download is bigger for firms with cases (PF-11's cap still applies: too large → FAILED with its reason). (2) A party-side row with no firm yet (CS-W2 part answers: allowed until CS-W4) is in no firm's download. (3) Signed scans, fee receipts and filled forms are listed with sha256 but their files are not attached: they live on the server's disk, not in the file store the download reads (said in the README).

## What and why
* `api/src/case-export/firm-sections.ts` (new): `caseFirmSections(firmId, tx)`, module `case-side`. `CASE_TABLES` (cases 13, forms 21, documents 7 tables) read through PF-11's `tableSection` (every scalar column but secret-named ones; `where firm_id = <exporting firm>`), plus files: case documents with a `storage_key` whose `plat_file` row **in the same firm** is `CLEAN` (zip name `document-<id>-<plain name>.<ext>`, the extension kept). The four case-linked tables with no firm column (checklist lines, document reads, read values, answer checks: `VIA_CASE`) are read through their case's firm (`where: { case: { firmId } }`, review r1 I1). A server path column (`path`) is held back. `CASE_LEFT_OUT` names the three tables left out, each with its reason (case-number counter, release pin, the case finder's derived search index).
* `api/src/features/case-firm-export.ts` (new): registers it on `PgFirmExport` (provider `CASE_FIRM_EXPORT_REGISTERED`), as `front-office-firm-export.ts` does.
* Module card rows: `MODULE.cases.rows/PF-11x.md`, `features/MODULE.rows/PF-11x.md` (frozen lines untouched).
* Walls (P-607): every read names the exporting firm itself, inside PgFirmExport's read-only REPEATABLE READ transaction in `withFirm(firmId)`; `checkModuleExport` refuses any row whose `firm_id` is another firm's. The test shows the exporter's own reads hold even with no firm scope set (the case tables' RLS is CS-W3/CS-W4's).

## Plan
1. Duplicate check (below). 2. Exporter and registration (done). 3. Pass and fail checks in `tests/check_pf11x_case_firm_export.ts` (done). 4. Mutation (done). 5. Opus reviewer and breaker (permissions, cross-firm) on the exact head.

## Done when; stop after 3 tries on any step
* **PF-11x pass:** firm A's zip lists its cases, forms and documents: every `case-side/<section>.csv` present; cases.csv, clients.csv and case-notes.csv hold A's case; forms.csv, filing-items.csv and answers.csv its form and answer; documents.csv its document and the clean file attached. Checks "PF-11x pass: firm A's zip …" in `tests/check_pf11x_case_firm_export.ts`.
* **PF-11x fail:** a firm B case planted in the copy never appears in firm A's zip (no zip entry holds its marker), and B's own zip has it. Checks "PF-11x fail: a firm B case planted …" and "PF-11x pass: firm B's own zip …".
* **PF-11x fail (files):** a quarantined document listed, never attached; a firm B CLEAN `plat_file` under firm A's document key never attached (also with no firm scope set); no server path in the zip.
* **PF-11x pass (review r1 I1):** firm A's zip lists its checklist, document reads, read values and answer checks; firm B's rows in them never in A's zip.
* **PF-11x coverage:** every firm or case-linked table of the case side's area files (cases, answers, evidence, filings, submission, case-notes, case-at-risk, case-search) is exported or left out with its reason (a new table cannot slip by).
* Breaker runs (permissions, cross-firm).

Mutation: firm-sections.ts the clean-file lookup without `firmId` (`where: { scanState: "CLEAN", … }`) -> "PF-11x fail: with no firm scope set, firm B's CLEAN file under firm A's key is still never attached" fails, 15/16 (exit 1)
Mutation: firm-sections.ts `throughCase` with `where: {}` (the case's firm dropped) -> "a firm B case planted … never appears in firm A's zip", "firm B's own zip …" and "with no firm scope set …" fail, 14/17 (exit 1)

## Checks and results
* `tests/check_pf11x_case_firm_export.ts` on a scratch database, live AI off: 18/18, exit 0 (on 423f939e8).
* `run-suites.sh --changed origin/main..HEAD` on a68dec7fe (code as 423f939e8): 65 suites chosen ("reads every file in api/src", smoke, runtime R1), 64 PASS (check_pf11x_case_firm_export.ts 18/18 among them), 1 quarantined (check_screen01_api.ts, P-205), exit 0. The row's pack (its own check) builds and drops its own scratch database each run.
* `node product/tools/graph.mjs --check` exit 0; `count-any.mjs --against origin/main` 413 at base 413 (no rise).
* Walk: none by screens; this row is API only (the export screen is #5221).

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (PF-11, "case side registers its own", firm-export, `FirmExportPort`), the open PRs (records PRs too: #5220 is client money's exporter, #5221 the screen, #5314 CS-W3 part 4 reports; none registers the case side), main's code (`PgFirmExport.register` callers: platform, front-office only; `case-export/exporter.ts` is PF-26's person export) and qa/BUGS.md; none. Note: the row PF-11x is not on main's BACKLOG.md (`task-spec.py PF-11x`: no row); built from the Lead's brief.
Docs read: none (no new library API)
Card unchanged: no; row files added under MODULE.cases.rows and features/MODULE.rows.
Reviewer and breaker: round 1 on 7db9932c8: reviewer Changes (1 Important: checklist lines, document reads, read values and answer checks left out unnamed, coverage blind to case-linked tables; 2 Nits; 1 Pre-existing), breaker Changes (Major 1, the same finding; 3 Minor). Fixed in 744715d20 (the four exported through their case's firm; at-risk marks and form inputs in; coverage counts case-linked tables) and 423f939e8 (breaker minor: file names keep an extension). Round 2 (diff 7db9932c8..423f939e8): reviewer **Approve**, 0 Important, 0 Nit; breaker **Approve**, 0 Blocker, 0 Major (3 Minor, all older schema gaps showing another firm's ids only, never content: Questions 3). Every commit after 423f939e8 is records only (this file, the review and break reports).

On the demo: Settings › Security & your data › Export (once #5221 merges), or `POST /api/platform/firm-export` as an Owner, then download: the zip has a `case-side/` folder.
Cost: US$0. Context share: about 30%.

## Questions (also as 'Question for the tech lead' PR comments)
1. **The platform's README words** (`platform-sections.ts`, held by #5220) still say client files are not in the download yet. Recommendation: #5220 or the next PF-11 change drops that sentence; this PR leaves the file alone to stay disjoint.
2. **Pre-existing (reviewer):** `SECRET_FIELD`'s `hash` word drops `validated_copy.facts_hash` (a content hash, not a secret). Recommendation: a small shared-contract row.
3. **Pre-existing schema gaps (breaker minors; ids only, never content):** with the triggers on, `case_document`, `checklist_line`, `document_review`, `read_value`, `answer_check` and `answer_snapshot` accept another firm's subject, document or answer id on a firm's case; the export follows the row's case, so A's zip can list B's ids. Recommendation: CS-W4's keys part adds `(…_id, firm_id)` keys to them. `form_instance.error` holds `e.message` (`fill-case.ts:429`, read only), which could carry a server path into forms.csv: same row, or a qa check.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiPzgvFb8PzUh9Qu1vS
