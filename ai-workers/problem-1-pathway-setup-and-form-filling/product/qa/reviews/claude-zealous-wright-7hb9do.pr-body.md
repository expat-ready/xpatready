**What and why.** R1.22's narrowed Done when (P-916) includes "the Owner downloads full data". Until now the firm's full data download held only the platform's and the front office's sections: client money (invoices, payments, trust entries) was not in it. This PR is **PF-11 part 2b** (Lead 31, 5 Dec): client money's sections in the whole-firm export.

First line: no migration, no API change. One shared line changed: the export's audit line (`platform/firm-export/service.ts` `counts()`) now carries each module's row total before its sections (break m2). It adds one exporter and one feature file, which register on the existing `FirmExportPort` (PF-11 part 1).

**What a person can now do.** A firm's Owner, in Trial, Active or Payment hold, asks for the firm's data download (`POST /api/platform/firm-export`) and gets one zip. It now also holds `client-money/*.csv`: payment settings, card payment accounts, numbering, tax treatments, invoices and their lines, credit notes, write-offs, payment plans and instalments, payments, refunds, receipts, trust requests, the trust ledger, money held to a client's credit, moves between operating and trust (batches and lines), and the monthly trust checks. A payment's evidence file comes under `client-money/files/`. Amounts are whole minor units beside their own currency and are never converted or added across currencies (AG-16-22). A text cell starting with `=` is neutralised, as for every section.

**Held back, with why** (`MONEY_HELD`, and the secret-name rule): an invoice's or a trust request's pay-link token hash (a credential), and a payment's or refund's retry key (`idempotency_key`: plumbing, no firm content). No table is left out (`MONEY_LEFT_OUT` is empty, and the schema check fails a new `money_` table until it is placed). A payment's evidence file is added only once PF-F3's virus check passed it (`plat_file.scan_state = CLEAN`). One still being checked, quarantined, or with no upload record is named in the README and left out. It never fails the whole download.

**Ruling recorded.** `product/screens/PF-11/challenge-part2.md`: PF-11 part 2's front-office half was done by #3686. The release after a closed locked account (the brief's part 3, `check_pf11_release.ts`, DW8) moves to R1.22-later beside PF-27's close. Option B (release on lock alone) was refused, because SA-2-37 says "closed".

**Plan (as built).**
* `studio/api/src/client-money/export/sections.ts` (new): `MONEY_TABLES` (all 19 `money_` models through part 1's `tableSection`), `MONEY_HELD`, `MONEY_LEFT_OUT`, `clientMoneySections` (sections plus evidence files, their sha256 from `plat_file`, the same firm).
* `studio/api/src/features/client-money-firm-export.ts` (new): registers module `client-money` on `PgFirmExport`. No edit to client money's services.
* `studio/tests/check_pf11_firm_export.ts`: DW10 (10 lines).
* `studio/api/src/client-money/MODULE.rows/PF-11-2b.md`: the card's row file.

**Done when** (each line has a named test, a pass and a fail):
* A held firm's Owner asks (201) and downloads (200), and the zip holds its invoices, invoice lines, payments and trust entries. Tested by `check_pf11_firm_export` DW10 pass (R1.22, P-916).
* The zip holds no other firm's rows: every money section has `firm_id` with firm A only, and firm B's invoice, payment, deposit, amounts and reference are absent. The exporter run as firm B for firm A reads nothing. Tested by DW10 fail (DW6 on every money table) and DW10 fail (walls).
* Schema check: every model in `client-money*.prisma` is a section or left out on purpose with a reason. Tested by DW10 fail (schema check).
* The pay-link hash and the retry key are not in the zip. Tested by DW10 fail.
* A clean evidence file is present with its bytes; one with no upload record is named in the README, not added. Tested by DW10 pass.
* Through the scan gate, an evidence file still being checked or quarantined is left out and named in the README, and the download is still made. Tested by DW10 fail (review round 1, Important 1).
* Amounts are minor columns naming their currency, written whole; CAD and USD stay apart; `=` is neutralised. Tested by DW10 pass (AG-16-22).
* With the platform, front office and client money all registered (as in production), the ready audit line counts each module (`module:<name>:<n>`, past AuditDetail's 50-entry limit) and holds no amount, reference or person. Tested by DW10 pass (DW7; break m2).
* `check_pf11_firm_export` passes twice on fresh isolated copies; pr-suites and ci green; reviewer and breaker (money, personal data).
* Stop after 3 tries on any one step.

Mutation: trust entries dropped from MONEY_TABLES -> tests/check_pf11_firm_export.ts fails (exit 1; 3 red: DW10 pass "holds its trust entries", the schema check, and the minor-column line)
Mutation: evidence listed whatever its scan answer (the QUARANTINED and not-CLEAN branches never taken) -> tests/check_pf11_firm_export.ts fails (exit 1; the build is FAILED through the scan gate, no zip)
Mutation: payments' retry key not held back (MONEY_HELD not applied to payments) -> tests/check_pf11_firm_export.ts fails (exit 1; DW10 fail "a retry key is not in the zip" red)
Mutation: counts() without the module totals (main's version) -> tests/check_pf11_firm_export.ts fails (exit 1; DW10 audit line red: no module:client-money)
Mutation (survives, said): the evidence read without its `firmId` filter -> tests/check_pf11_firm_export.ts passes (81/81): PF-12's walls (row-level security in the export's `withFirm` transaction) still hide every other firm's row; the filter is defence in depth. The walls themselves are proven by DW10's "run as firm B for firm A reads none of A's rows".

**Checks (this copy, 5 Dec).** `check_pf11_firm_export` 82/82 (was 71 on main; +11 DW10). `graph.mjs --check` exit 0; `count-any` 413 = base 413; `tsc --noEmit` exit 0. On two fresh isolated copies at dbe51aa0's code, each started and stopped in one command: 82/82 twice, exit 0 (and 81/81 twice at b53ec6c). `run-suites.sh --changed` selected the whole set (a shared file), so the lane ran its own file's suites and the PR's GitHub check runs the rest.

**Duplicate check:** searched BACKLOG (PF-11, PF-26 part 4: one person's money export, `client-money/person-export.ts`, not the firm's), open PRs and branches (`origin/claude/runtime-pf11-*`, none naming a client-money exporter), main's code (`FirmExport` registrations: `platform`, `front-office` only), qa/BUGS.md; none.

**Docs read:** none (no new library API; the Prisma calls follow part 1's and part 2's code).

**Card:** `api/src/client-money/MODULE.rows/PF-11-2b.md` (entry point, tables read, tests). Features card unchanged: one feature file, the existing pattern.

**On the demo:** no screen yet (PF-11s). On :4400, the Owner's `POST /api/platform/firm-export` with an `operationId`, then `GET /api/platform/firm-export/:id/download`: the zip now has `client-money/`.

**Cost:** US$0; live AI off.

**Review round 1 (b53ec6c), reviewer: Changes** (`screens/PF-11/review-part2b-round1.md`):
* Important 1 (an evidence file still being scanned or quarantined made the scan gate throw, failing the whole download): fixed. Only CLEAN files are listed, and the others are named in the README. DW10 now builds through `gatedFiles`, with a CLEAN, a QUARANTINED and a SCANNING file. The line failed first (72/73, FAILED build), then passed (82/82).
* Nit (Mutation 1's third red was a TypeError, not an assertion): fixed. `mCol` uses `?.`, and the Mutation line names the reds.
* Pre-existing (`service.ts:138`: a file-store refusal fails the whole build for any module): left for a platform row. It is a question below.

**Breaker round 1 (b53ec6c; `screens/PF-11/break-report-part2b.md`): 1 Blocker, 3 Minors.**
* B1, a SCANNING or QUARANTINED evidence file fails the whole download for good: the same finding as the reviewer's Important 1, fixed in 141f18ff.
* m1, the platform's README said client money was missing: fixed in 9b45833e.
* m2, client money's counts cut from the audit line by the 50-entry limit once three modules register: fixed. `counts()` puts each module's total first. DW10 now registers all three modules; the line failed first, then passed.
* m3, every row is read into memory before the 25 MB cap (1M payments ≈ 4 GB, 27 s, then refused): part 1's design, so it is question 3.
* Held: cross-firm keys, formula cells, credentials, currencies, roles, the audit line and schema coverage.

**Round 2 (dbe51aa0): reviewer Approve** (`screens/PF-11/review-part2b-round2.md`: 0 Important, 3 Nit). **Breaker: no Blocker or Major** (`break-report-part2b-round2.md`: 2 Minor). B1 and m2 were re-run and are fixed.
* Reviewer Nits 1 and 3 (the Mutation line's reds, the question order): fixed in this body.
* Reviewer Nit 2 / breaker n2: with more than about 12 left-out evidence files per reason, the README sentence is cut at 2,000 characters inside an id (the count stays). It is not fixed in this PR (a third code round). Follow-up: cap the ids per sentence by length, with "…".
* Breaker n1: a file that turns QUARANTINED between listing and packaging still fails that one build; the next try is READY. It is not reachable today (the scan job never moves a CLEAN file) and is the same platform cause as question 1.
* Commits after dbe51aa0 add only records: this body, the review and break reports, and the comments file.

**Questions for the tech lead:**
1. Pre-existing (reviewer): `platform/firm-export/service.ts` fails the whole build when the scan gate refuses any listed file (the front office's signing documents too). Recommendation: a small platform row that treats a refused file like a missing one, named in the README. This PR avoids it for client money by listing only clean files.
2. The README's per-file sha256 is copied from the record and never checked against the bytes (`package.ts`, all modules). Recommendation: check it in the same platform row.
3. (break m3) The export reads every section into memory before the 25 MB cap refuses it. A firm with millions of rows could exhaust the job's memory. Recommendation: a platform row that counts rows first, or streams sections and stops at the cap.
4. On the deployed store no virus scanner is bound yet (`features/platform-files.ts`), so every uploaded file stays SCANNING. Payment evidence files are then always named in the README and never included, until PF-F3's scanner is live. This is said, not hidden.
