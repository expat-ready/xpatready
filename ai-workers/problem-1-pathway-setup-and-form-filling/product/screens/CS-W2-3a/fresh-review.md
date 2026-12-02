# Fresh review: R1.3 (walls between firms) CS-W2 part `cases`, first half 3a

**0 Important, 2 Nit, 0 Pre-existing new** (round 1's Pre-existing 5 still stands. It is referred to here, not raised again.)

PR #4590 · branch `claude/busy-hypatia-odtykf` · whole head `cfde0f9abc94ed4ac4b744dae26e8c0cbe658f97` (base origin/main `ea7fa8297`).
This is a fresh reviewer after two rounds (REVIEW.md §6). Under §5 it is a risky PR (schema and migration). It changes the database only, with no screen, so the D1-D20 screen dimensions do not apply.
Read: the whole diff (`git diff ea7fa8297 cfde0f9ab`): the migration, `cases.prisma`, `filings.prisma`, `check_csw2_cases.ts`, `check_pf12_walls.ts`, `check_css1_index.ts`, and `review.md` and `break-report.md` here. I also read the PR body draft and the original `runtime_pin_frozen` (`20261023233000_runtime_r1_fix:30-32`).

## Runs (isolated copy `fr_csw2c` :4497, never :4400; live AI off; US$0; the copy was stopped and dropped afterwards)
* `check_css1_index.ts` (scratch databases): **55/55, exit 0**. The new refusal case passes, and so do both moves inside sample-firm.
* `check_csw2_cases.ts 4497 xr_studio_fr_csw2c`: **21/21, exit 0**. W3 passed: a case opened through the API has team 2, pin 1 and participants 5, all on the case's firm, and 0 rows differ.
* These passed unchanged: `check_pf12_walls` 110/110 and `check_c617_stages_migration` 23/23.
* `runtime/check_c611_team` 69/70. The one failure is the IMM 5475 form-key case that round 1 already recorded. Every team assertion passed.
* `runtime/check_c611_checkpoint` 9/14. Each failure comes from release content: `404 "No such section in this case's release."` and the IMM 5475/5476 representative items. In the copy's api.log:
  * no 5xx response;
  * none of this PR's constraint or trigger names (`*_firm_id_fkey`, `case_firm_fill`, `case_cases_firm_fixed`, `*_firm_id_present`);
  * the one write this suite makes to the four tables (`check_c611_checkpoint.ts:40`, ending a team member) keeps the firm. DW3.3 shows that write is allowed.

  I did not run it on main. So "not caused by this diff" rests on that evidence, not on a run of the base. qa's 7 Nov report had it at 14/14 on a full machine. The PR's GitHub check runs it there.

## Whether the newest commit keeps the suite's intent (dd42df71f..cfde0f9ab, `tests/check_css1_index.ts`)
* **Intent kept.** Before, DW2 (race) and DW4 moved a participant to sample-solo's case and checked three things: the index row follows to the new case, it keeps the same id, and nothing is left behind. Both cases now move the participant to a second sample-firm case and assert the same three things: `check_css1_index.ts:252-256` and `:297-300`. Each new case gets a principal, as `case_one_principal` needs.
* **The part that was dropped can no longer happen.** That part checked that the index *firm* changes on a move across firms. At head, no role can move a participant across firms:
  * the app role is refused by `case_participant_case_id_firm_id_fkey`, which the new case at `:248-250` proves;
  * the owner is refused the same way outside replica mode;
  * a row's firm never changes (`case_cases_firm_fixed`), and a case's firm never changes either (`case_firm_fixed`).

  The one gap is replica mode, which skips the foreign-key triggers. That is break m3, which was raised and accepted earlier, so it is not a new finding.
* **This is a root-cause fix.** The suite asserted a move that this PR makes impossible on purpose. It now asserts the move within a firm plus the refusal, and leaves no weakened check behind.
* **No other suite moves rows across firms.** I searched the head for updates that set `case_id` on `case_team_member`, `pack_work_pin`, `case_participant` and `case_task`: SQL in `tests/`, `acceptance/`, `tools/`, `api/` and `web/`, plus Prisma `update`, `updateMany` and `upsert` on the four models. The only hits are `check_css1_index.ts:248,252,298` (this commit) and `check_csw2_cases.ts:118-119` (expected refusals). The other updates on these tables change other columns: `applies` (`check_qa391_kept_forms_browser.cjs:104`), `ended_at` (`check_c611_checkpoint.ts:40`, `check_c611_team.ts:148`), `role` (`check_runtime_r1a.ts:318`, `check_a24_case_number_migration.ts:90-94`) and stage (`check_c617_stages_migration.ts:95`, which still refuses with its own words, 23/23). App code: `caseId` appears only in a `where` (`team.ts:101`) and is never written. No other suite will fail CI part 2 for this reason.

## Findings

**1. Nit · assertion looser than its name · `tests/check_css1_index.ts:250`.** The case says "the case key with the firm refuses it". But the regex also accepts `case_cases_firm_fixed`. That trigger is `BEFORE UPDATE OF firm_id`, so it never fires on an update that sets only `case_id`. In practice only the key answers, and the run's error confirms it. Fix: match `/case_participant_case_id_firm_id_fkey/` alone, so the case fails if the key is ever dropped.

**2. Nit · stale PR body count · PR body line 13.** The body says "5 files, +367 lines". At head it is 6 files and +381 lines, plus the reports, because `check_css1_index.ts` was added. Fix: update the number. It is still under the 800-line cap.

Round 1's Nit 4 (break m2, a session firm stamped by the column default) is still unchanged. The builder answered it with a reason, and it is not raised again. Round 1's Important 1 is fixed: `migration.sql:81-82` holds the `(no such filing)` and `(no such item)` stops, and they pass in my run ("DW3.1 fail (break m1)"). Round 1's Nit 3 is fixed: `check_csw2_cases.ts:124` expects `case_cases_firm_fixed` for all four tables.

## The rest of the head, checked and holding
* **Migration.** The four columns, indexes and `case_stage UNIQUE (id, firm_id)` are added. Then one locked DO block does the backfill, the worded stop and `SET CONSTRAINTS ALL IMMEDIATE` before the four validated CHECKs. After that come the ALWAYS fill, the ALWAYS fixed-firm guard, and seven composite keys with ON UPDATE RESTRICT. The stage key is NO ACTION, which matches its plain key.
* **The two triggers.** `case_cases_firm_fixed` is INVOKER with `search_path` pinned. `runtime_pin_frozen` is the original body plus `case_filings_firm_fill_only` (schema-qualified). The rollback steps are in the header. This is additive, in its own `cases__` folder.
* **Prisma.** `firmId String?` with optional composite relations, and back-relations in `filings.prisma`. The reason is given at each field. `check_prisma_schema` M passes, as the PR reports. The CHECK-instead-of-NOT-NULL choice is a question for the tech lead in the body, and round 1 accepted it.
* **Done when** is met at head: `check_csw2_cases` exits 0 on a fresh copy with a pass and a fail per DW rule, plus W3. `check_pf12_walls` passes. The four mutation lines in the body match the asserts.
* **Left-out work is named** under Questions: the 3b split (Party trio, `case_decision`, `case_milestone`) and `case_participant → answer_subject` for part `keys` (P-582, name what a PR leaves out).

## Journey score (reviewer; no screen in the diff, so an API and database journey)
Journeys:
* a case officer opens a case through the API (W3);
* a lead assigns and then ends a representative or officer (`check_c611_team` team assertions);
* a participant moves to another case of the same firm (`check_css1_index` DW2/DW4);
* a forced move to another firm's case is refused (`:248-250`);
* an operator's migration stops on bad rows, in its own words (DW3.1).

Data underneath: every row on the copy carries its case's firm (W3 fail case: 0). The caller limited me to this one file, so the score is here rather than in a separate journey-test file.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | W3 pass; c611_team team assertions pass |
| Next step obvious | 1 | screens unchanged |
| Plain words | 1 | the stop names the row and the `migrate resolve` step |
| Feedback and state | 1 | refusals carry 23514 and the table's name |
| Correct data | 1 | 0 rows differ from their case's firm; index follows a move inside a firm |
| Error recovery | 1 | missing filing, item or stage stops in the migration's own words, with nothing filled |
| Accessibility and screen sizes | 1 | no UI change |
| Speed | ½ | `(firm_id, case_id)` indexes added; not measured |
| Visual quality | 1 | no UI change |
| Trust and sources | 1 | contract and decision rows cited; no AI |

**9.5/10** (pass; no criterion at 0). Not tested:
* a browser walk (no screen changed);
* `check_c611_checkpoint` on main (see Runs);
* CI parts on this head (not yet visible to me).

Fresh reviewer: Approve cfde0f9abc94ed4ac4b744dae26e8c0cbe658f97

Verdict: Approve cfde0f9abc94ed4ac4b744dae26e8c0cbe658f97
