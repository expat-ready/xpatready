# qa capability R1.3 re-score, 5 Dec 2026

Run: `/qa capability R1.3`, cloud qa, Opus 5.5 medium, started by the desk for Lead 27. Main **e892863384** (#5149's merge; holds f73840e383, the merge of #5109). Suites through `product/tools/run-suites.sh --only`, each on a fresh isolated copy as its usage line says (two Sample firms, `PLATFORM_IDENTITY=local` where named, live AI off), twice. US$0; :4400 not touched.

## Verdict
**R1.3 Walls between firms: Partial (unchanged). Parts missing: CS-W3 part 4 (25 files still on ALLOW), CS-W2 `evidence`, CS-W4. No verdict (P-606).**
* **PF/FO side: holds.** check_pf12_walls 110/110 twice: every platform_*, fo_*, money_*, msg_*, auto_* and plat_complaint* table, and every other firm_id table not on the named list, has its forced policy for the session's firm; the doors refuse the other firm over HTTP; it runs in every merge-queue batch (not quarantined).
* **Case side: not walled at the database on main.** Probe on a fresh copy of e892863384 (`2026-12-05-capability-R1.3/rls-probe.txt`): 177 tables with `firm_id`, 125 forced, **52 not forced** (50 case-side tables on check_pf12_walls' `FIRM_ID_ELSEWHERE` list, "walled with the case side (CS-W4)", plus `audit_event` and `module_event`, shared by design). Of 40 tables with `case_id`, 6 are forced.
* **#5109 did not ship CS-W4's policies.** Its walls are a test fixture, `tests/fixtures/csw3/csw3-part4-walls.sql`, applied by check_csw3_firm_scope to its scratch copy only; the file says "Never a migration: CS-W4 makes them real". No migration on main adds FORCE row-level security to a case table, and there is no `tests/check_csw4_walls.ts`. CS-W4 is still draft #5094 (a challenge, no build).
* So clause 1 (every case-side table refuses the other firm's row at the database) and clause 2 (the case-side cross-firm gate) stay **not**.

## Duplicate check (#5094)
Draft #5094 (branch `claude/runtime-csw4-walls`) says CS-W3 had 33 files on ALLOW on ffc6e9ec8. Since then, #5097 (queue and notes) and #5109 (deadline reminders) moved 8 off: **ALLOW is 25 on main now** (39 PROVEN, 5 SETS_FIRM); the census check asserts exactly that. Open: #5139 (draft, CS-W3 part 4 money: 5 money files) would take it to 20.

## ALLOW on main e892863384 — the builder's next parts (`2026-12-05-capability-R1.3/allow-on-main.txt`)
| Area | Files (api/src/…) |
|---|---|
| money (#5139 in flight) | client-money/trust/service, client-money/reports/metrics, client-money/reports/exports, client-money/visibility-adapter, client-money/reads/parties |
| documents | case-document-reads, documents/client-link-door, documents/reupload-ask, documents/keep-period, features/case-document-door |
| clients | case-clients/prospect-won, case-clients/client-link, case-clients/live |
| case export, reports, search | case-export/exporter, case-reports, search/party-search |
| case access, tasks, count | case-access, case-tasks-host, case-count |
| Studio-wide | form-library, health, routes-data, sample-validated, studio, where-used |

Also missing at the schema: **CS-W2 `evidence`**: `answer_check`, `checklist_line`, `document_review`, `read_value` have no `firm_id` (`prisma/schema/evidence.prisma`), so CS-W4 cannot wall them yet.

## Suites (e892863384, fresh copies, twice)
| Suite | Round 1 | Round 2 |
|---|---|---|
| check_pf12_walls | 110/110 | 110/110 |
| check_csw2_cases | 21/21 | 21/21 |
| check_csw2_cases_3b | 27/27 | 27/27 |
| check_csw2_answers (#4948) | 26/26 | 26/26 |
| check_csw3_firm_scope | 96/96 | 96/96 |
| CS-W4 suites | none on main | — |

check_csw3_firm_scope (96, was 48 on 3 Dec) includes the part 4 checks with the fixture walls: queue, notes and deadline reminders answer for the firm's own case and 404 for the other firm's, and write nothing there. That is the API proof for the areas moved; the database proof waits on CS-W4's migration.

## Bugs
0 new. Note: the brief named "#5109 … with the CS-W4 row-level security policies"; #5109 carries only the scratch-copy fixture (above). Not a bug: the fixture is as designed.

## Not tested
Headed walk (no display; the row is database and API, no screen); the read-only walk on :4400; c8 coverage; GitHub's runners on this head (P-339: this session cannot read Actions runs).

## Questions for the Lead
1. #5094 asks whether the lane starts CS-W3 part 4 first; parts 4 queue/notes, deadlines and money (#5139) are under way, so the answer seems given. Can #5094 be closed or retitled to the CS-W4 build, waiting on the last ALLOW areas and CS-W2 `evidence`?
2. Who owns CS-W2 `evidence` (4 tables)? No open PR for it.

## Suggestions
* Needed for the proof · Capability: CS-W4 should take each case table off `FIRM_ID_ELSEWHERE` in the same migration that forces it, so check_pf12_walls gates a missing policy (as #5094 proposes).

## Evidence
`2026-12-05-capability-R1.3/`: rls-probe.txt, allow-on-main.txt, suites-r1.txt, suites-r2.txt.
