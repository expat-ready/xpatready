# qa capability R1.3 re-score, 6 Dec 2026

Run: `/qa capability R1.3`, cloud qa, Opus 5.5 medium, for Lead 39 (local_c6cdc317). Main **de676f74** (#5412's merge; holds ab9df4d41, the merge of #5314, CS-W3 part 4 export and Studio). Suites through `product/tools/run-suites.sh --only`, each on a fresh isolated copy as its usage line says, twice. Two-firm walk on two more fresh copies (`PLATFORM_IDENTITY=local`). Live AI off, US$0; :4400 not touched.

## Verdict
**R1.3 Walls between firms: Partial (unchanged). Both clauses `not`. The case side still needs CS-W4 (part 1 is open as #5286); new QA-896 (the case pages' simulated-person door lets firm B's signed-in person read firm A's case by URL), QA-897 (clause 1, case side not walled at the database), QA-898 (clause 2, no case-side wall gate).**
* **PF/FO side holds, in the UI, the API and the database.** Signed in on the card as firm B, typing firm A's lead URL shows "Lead not found. There is no such lead in your firm, or it is not one you may see." with nothing of A's. Each firm's All open list shows its own lead only. B's token gets 404/403 on A's lead, timeline, person and case, and every write is refused (take, close, note, case note), with A's row byte-identical afterwards. As the app role with B's firm set, A's `fo_lead` and `fo_person` rows read nothing. check_pf12_walls 110/110 twice.
* **Case side: the API under the staff session holds, but neither the screen nor the database does.**
  * **Screen (QA-896):** B, signed in, types `/cases/<A's case id>`. The page shows A's whole case: the reference, Client A's name, forms, fees and the to-do lines. It runs as the Studio's simulated person ("Acting as … Simulated", firm A's Case officer). The staff-session panels on the same page do say "Not available to you: This case is not in the firm you are signed in to". Under the screen, `GET /api/runtime/cases/<A>` with only `x-actor: user-O` answers **200** with no session at all; with B's session plus that header it answers 403. Nothing in `core.ts` ConfigReadGuard closes this door in production. Only case opening is closed there (QA-621). This is the Q2 scaffolding gap QA-622 names for deactivation, seen here as a cross-firm read. `/c/<id>` shows nothing of A's.
  * **Database (QA-897):** as the app role with B's firm set, A's `runtime_case` row reads (1 row). Fresh copy of de676f74 (`2026-12-06-capability-R1.3/rls-probe.txt`): 184 tables with `firm_id`, 132 forced, **52 not forced**. 40 tables with `case_id`, **6 forced** (fo_client_update, fo_portal_activity_event, money_credit_entry, money_invoice, money_trust_entry, money_trust_request). 4 case tables have no `firm_id` at all (answer_check, checklist_line, document_review, read_value: CS-W2 `evidence`). The walls #5314 proves are again a scratch-copy fixture (`tests/fixtures/csw3/csw3-part4-export-walls.sql`), not a migration.
  * **Gate (QA-898):** check_csw3_firm_scope (160 checks) and check_pf12_walls run in the merge queue, but the case side's cross-firm checks run against fixture walls. No migration forces a case table, so no gate fails when a case table loses its wall. CS-W4 part 1 (#5286, open) brings the forced policies on 23 tables, takes them off `FIRM_ID_ELSEWHERE` and adds the gate.

## CS-W3 progress since 5 Dec
The census in check_csw3_firm_scope on main: **ALLOW 4** (search/party-search, form-library, health, where-used), PROVEN 54, SETS_FIRM 11, 69 files. It was ALLOW 25 on e892863384. #5314's title says "ALLOW 25 to 19"; with the other CS-W3 part 4 merges since 5 Dec, main's census reads 4.

## Suites (de676f74, fresh copies, twice)
| Suite | Round 1 | Round 2 |
|---|---|---|
| check_pf12_walls | 110/110 | 110/110 |
| check_csw2_cases | 21/21 | 21/21 |
| check_csw2_cases_3b | 27/27 | 27/27 |
| check_csw2_answers | 26/26 | 26/26 |
| check_csw3_firm_scope (#5314 extended it; no new file) | 160/160 | 160/160 |
| check_pf117_deactivate_handover (#5314 touched it) | 34/34 | 34/34 |
| CS-W4 suite | none on main (#5286 open) | — |

GitHub (P-339): #5314's PR ci run 47623846358 is green, but its shard, packs and regression jobs were skipped. On main's head, item-proof 47633914692 skipped prove, and walks 47633914830 passed with no j_3 on main. So no GitHub run on de676f74 ran the R1.3 pack. Partial either way.

## Two-firm walk (`tests/qa/check_qa_r13_two_firm_walk.ts`, new)
Firm A = sample-firm (Owner user-R), firm B = sample-solo (Owner user-S), each signed in on the card at /account. Round 1 at 1440 px on a fresh copy: **30 passed, 3 failed**. Round 2 at 400 px on a fresh copy: **30 passed, 3 failed**, the same 3. Logs: `walk-r1-1440.txt`, `walk-r2-400.txt`. Screenshots are kept locally only (`qa/**/*.png` is git-ignored).
* W1 screens: both add a lead on Leads › Add a lead (201 each). Each lead is stored under its own firm. Each All open list shows only its own lead.
* W2 by URL: B on A's lead URL and A's id on the prospect URL show nothing of A's; A on B's lead URL the same; A on its own lead works. **FAIL ×2**: B on `/cases/<A>` shows A's case, and the persona door answers 200 (QA-896).
* W3 API: B's token, 4 reads and 4 writes on A's records, all refused. Nothing changed underneath.
* W4 data: the FO tables are walled for B's firm. **FAIL**: `runtime_case` is not (QA-897).
The check fails today and passes when QA-896 and QA-897 are fixed.

## Bugs
3 new, all Major: QA-896, QA-897, QA-898 (in `qa/BUGS.md`). I took the numbers myself: the highest on main is QA-888, and open PRs use QA-889 to QA-895 (#5420, #5421).

## Not tested
* The built-in browser: none is attached to a cloud session. The walk is Playwright, headless, as a person clicks.
* The read-only walk on :4400.
* c8 coverage.
* 1024 px and 200 % zoom, axe.
* The Mac-side Lead message (local_c6cdc317 cannot be reached from a cloud session): the PR comment is the record.

## Questions for the tech lead
1. QA-896: is a firm-B staff member reading firm A's case through the `/cases` persona door Critical (cross-firm data through the UI), or does it stay Major as the labelled Q2 scaffolding? Should CS-W4 or a separate row close the persona door for reads in production, the way QA-621 closed it for case opening?
2. Who owns CS-W2 `evidence` (4 case tables with no `firm_id`)? CS-W4 cannot wall them, so R1.3 cannot reach Works without them.

## Suggestions
* Needed for the proof · Capability: when CS-W4 lands, R1.3's re-score should rerun this walk. Its W2 `/cases` step and W4 `runtime_case` step are the person-level proof of clause 1.
