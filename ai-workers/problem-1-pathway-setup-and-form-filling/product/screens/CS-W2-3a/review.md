# Review: R1.3 (walls between firms) CS-W2 part `cases`, first half 3a, round 1

**1 Important, 3 Nit, 1 Pre-existing**

Branch `claude/busy-hypatia-odtykf` · reviewed head `9c8fe7a3be55880bb965ccb700c1de52f03ea792` (base origin/main `ea7fa8297`) ·
database only, no screen (the D1-D20 screen dimensions do not apply) · risky PR under REVIEW.md §5 (schema and migration).
Read: the diff (5 files), brief `product/design/briefs/CS-W2.md` part 3 and DW<n>.1-4 and W<n>, the PR body draft, the merged
submission part (`20261201155900_shared__csw2_submission_firm_id`, `check_csw2_submission.ts`), CS-W1 part 2
(`20261126160000_cases__csw1_firm_required`), and every earlier trigger on the four tables.

**Note on the head.** While this review ran, the shared checkout moved to `1bc5b852f` (the builder's break-round-1 fix).
This review is of `9c8fe7a3b` only. I ran every probe on that commit's files (`git show 9c8fe7a3b:…`). `1bc5b852f` appears
to address Important 1 and Nit 1, but that is for round 2 (diff only) to confirm.

## Runs (isolated copy `rv_csw2c` :4494, never :4400; live AI off; US$0; the copy was stopped and dropped afterwards)
* `check_csw2_cases.ts 4494 xr_studio_rv_csw2c`: **20/20**. Prisma applied the migration to the demo copy: the `_prisma_migrations` row is finished.
* These passed unchanged: `check_csw1_firm_id` 47/47, `check_csw2_submission` 24/24, `check_prisma_schema` 8/8 (M: `migrate diff` empty),
  `check_pf12_walls` 110/110, `check_d1_reset_to_six` 25/25 (the demo reset), `check_a24_case_number_migration` 28/28,
  `check_c617_stages_migration` 23/23 and `check_css1_search` 62/62 (these three seed the four tables in replica mode).
* `runtime/check_c611_team` 69/70 and `runtime/check_runtime_r1a` 96/98 both failed. Every failure is about form keys and
  the question set (IMM 5475 designated-individual keys; questions no form reads), and nothing in this diff touches those.
  I did not run them on main to confirm. Every assertion on team, pin and database refusals passed.

## Findings

**1. Important · brief case not built or tested ("missing parent" stop) · `prisma/migrations/20261202030000_cases__csw2_cases_firm_id/migration.sql:74-80`, `tests/check_csw2_cases.ts:141-152`.**
Brief DW<n>.1 says "A forced row whose parent is missing stops the migration with words". The comment at :74 makes the
same promise ("or missing: a forced restore … stop first with ours"). But the stop check catches only a missing *stage*
(:80). A task whose `filing_id` or `item_id` names a row that does not exist is not caught.
Reproduced on a scratch database built from this commit's migrations. I forced a task with filing `…999` in replica mode,
then ran `psql -1 -f` (one transaction, as Prisma does). The result is Postgres's words, not the migration's:
`ERROR: insert or update on table "case_task" violates foreign key constraint "case_task_filing_id_firm_id_fkey"`.
Under plain `psql -f` the earlier statements stay committed, so "migrate resolve --rolled-back, and migrate again" would
then fail on "column already exists". The suite also has no missing-parent case at all: neither the stage branch nor
"(no firm on its case)" is exercised.
Fix: add `(no such filing)` and `(no such item)` branches for non-null ids, plus one DW3.1 fail test that forces a missing
parent and expects the `CS-W2 cases stopped: … (no such …)` words with nothing filled. This is a root-cause fix.
`1bc5b852f` (title: "a task naming a filing or item that is gone stops the migration in its own words; … 21/21") appears
to do this. Round 2 checks it.

**2. Nit · wrong comment · `migration.sql:64-65`.** "psql and Prisma run a migration file statement by statement" is
true for `psql -f` but not for `prisma migrate deploy`. Prisma sends the file as one simple-protocol batch, which Postgres
runs as one implicit transaction. That is why `migrate resolve --rolled-back` then works. Fix: say so. `1bc5b852f`'s title
says it does.

**3. Nit · test proves less than it says · `tests/check_csw2_cases.ts:121,124`.** In the "firm never changes" case,
`pack_work_pin` passes on `case_cases_firm_fixed` **or** `runtime_pin_frozen`. So this case alone does not prove the
pin's fixed-firm guard. Only DW3.4's trigger count (:136) catches its removal. Fix: expect `case_cases_firm_fixed` for the
pin too. It fires first because trigger names fire in alphabetical order, and `case_` comes before `trg_`.

**4. Nit · stop message misleads · `migration.sql:31-40` with `:70-73`.** `current_setting` is STABLE, so `ADD COLUMN …
DEFAULT` writes the migrating session's `app.firm_id`, if one is set, into every existing row once. The backfill fills
only `firm_id IS NULL`, so those rows keep the session's firm. The run then fails closed, but its stop message blames the
data. The breaker saw this too (break report m2), and earlier parts share the pattern. Fix: start the migration with
`SELECT set_config('app.firm_id', '', false);` or backfill `WHERE c.firm_id IS DISTINCT FROM p.firm_id`.

**5. Pre-existing · data shape, not walls · `case_task` filing and item.** A task may name a filing or item of
*another case of the same firm*. The breaker confirmed both an insert and an update go through. The stage is
already held to the task's case (`runtime_stage_row_current`, `check_c617_stages_migration.ts:104` "not this case"), but
filing and item never were, before this PR either. It is no regression, and the firm wall holds because both cases are the
same firm's. For a later row: composite keys `(filing_id, case_id)` and `(item_id, case_id)`.

## The four deliberate deviations
1. **`String?` in Prisma plus a validated `CHECK (firm_id IS NOT NULL)`: accepted.** Prisma does require a relation to be
   required when all its fields are required. `CaseStage` (required `firmId`) has no composite relation to `Case` for this
   reason. At the database the CHECK is equivalent: DW3.1 fail, with each table's `*_firm_id_present`. `migrate diff`
   stays empty. Side effect: `information_schema.columns.is_nullable` still says YES, so a later census in the style of
   `check_csw1_part2.ts:85` must read the CHECK too. The builder already asks the tech lead about this.
2. **No keep, follow or same-case triggers: accepted.** Keep (never emptied, never changed) is covered by the CHECK plus
   `case_cases_firm_fixed`. Follow is not needed: a case's firm is NOT NULL and fixed (`case_firm_fixed`), so it never
   arrives later. The submission part's same-case trigger existed for a null-firm row (its header, "#3831's breaker M1"),
   and that cannot happen here. Same-case for a task's filing or item was never enforced (finding 5), so dropping these
   triggers is no regression.
3. **The 3a/3b split: accepted, and named.** Party, PartyProfile and PartyRelationship (with the two `runtime.ts` lines)
   and `case_decision`/`case_milestone` go to 3b, under Questions. `case_client` already has its default and its own fill
   trigger (CS-K1). `case_client_merge` does not exist on this base. `case_participant → answer_subject` is named for part `keys`.
4. **`runtime_pin_frozen` replaced: accepted.** The body is the original's (`20261023233000_runtime_r1_fix:30-31`) plus
   `case_filings_firm_fill_only`, the same pattern as the submission part's four guards. After the CHECK, the
   fill-from-empty path can no longer be reached. DW3.4 fail shows any other update is still refused.

## Other checks that held
* Migration order: the four columns, the backfill, the stop and the CHECKs run in one locked DO block. `SET CONSTRAINTS
  ALL IMMEDIATE` fires `case_party_index_participant`, the deferred trigger the participant update queued, before `ALTER TABLE`.
  No other update trigger on the four tables blocks the fill. Under Prisma a stop rolls everything back.
* App writes (`runtime.ts:384-386`, `team.ts:77,90`, `case-stages.ts:257,267`, `release-update.ts:171`,
  `runtime.ts:533`, `submission-record.ts:90` `createMany … skipDuplicates`) never name `firmId`, so the database default
  and the fill apply. No loader or seed writes a firm. Replica-mode seeds in the suites insert the case first, so the
  ALWAYS fill finds it. A pg_dump restore creates triggers after the data, and `--disable-triggers` disables ALWAYS triggers too.
* Delete paths: case → the four tables cascade through both keys. Stage NO ACTION matches the existing plain key.
* Each DW case has a real pass and a real fail. The PR body's three mutations match the asserts.

## Journey score (reviewer; no screen in the diff, so an API and database journey)
Journeys: open a case through the API (W3); assign a representative and an officer, then end an assignment
(`check_c611_team` team asserts); move to a new release pin (`check_runtime_r1a` pin asserts); demo reset
(`check_d1_reset_to_six`). Data underneath: every row on the copy carries its case's firm (0 rows differ).

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | W3 pass; team and pin asserts pass |
| Next step obvious | 1 | screens unchanged |
| Plain words | 1 | the stop names the row and how to migrate again |
| Feedback and state | 1 | refusals carry the 23514 code and the table's name |
| Correct data | 1 | W3 fail case: 0 rows differ from their case's firm |
| Error recovery | ½ | finding 1: a missing filing or item stops in Postgres's words |
| Accessibility and screen sizes | 1 | no UI change |
| Speed | ½ | indexes added; not measured |
| Visual quality | 1 | no UI change |
| Trust and sources | 1 | contract and decision rows cited; no AI |

**8.5/10** (pass; no criterion at 0). Not tested: a browser walk (no screen changed). The breaker walked the real app on :4495.

## To fix before Approve (round 2, diff only from `9c8fe7a3b`)
* Important 1 (missing filing or item stop, plus its test). `1bc5b852f` appears to carry it.

Verdict: Changes 9c8fe7a3be55880bb965ccb700c1de52f03ea792

---

# Round 2 (diff only, P-277): `9c8fe7a3b..dd42df71f`

**0 Important, 0 Nit, 0 Pre-existing** (no new findings; round-1 items below by number)

Reviewed head `dd42df71f924b6246cf81c5a1b7c4bc7e6e2670d`. Read only `git diff 9c8fe7a3b dd42df71f`: 2 commits
(`1bc5b852f`, `dd42df71f`). The code is in `migration.sql` (+5 −2) and `tests/check_csw2_cases.ts` (+14 −2). The rest is
the round-1 review and the break report, committed as records.

## Run (isolated copy `rv2_csw2c` :4496, never :4400; live AI off; US$0; stopped and removed afterwards)
* `check_csw2_cases.ts 4496 xr_studio_rv2_csw2c`: **21/21**, including the new "gone" case. Its stop text reads
  `CS-W2 cases stopped: case_task …091 (no such fi…`.
* I did not re-run the neighbour suites. Only this migration's check block and this suite changed, so round 1's runs still hold.

## Round-1 findings
1. **Important 1 (missing filing or item stop): fixed, root cause.** `migration.sql:82-83` adds `(no such filing)` and
   `(no such item)` for non-null ids. Both sit inside the locked DO block, before `SET CONSTRAINTS` and before any key
   is added. The new test at `check_csw2_cases.ts:154-164` forces both parents away in replica mode, runs the file, and
   expects the migration's own words and no `violates foreign key`. Reading the code bears out the builder's mutation
   (lines removed gives 20/21): without the lines, the filing key's error is what comes back, and the regex fails. The
   stage branch was already tested by the earlier "bad" case.
2. **Nit 2 (comment): fixed.** `migration.sql:64-66` now says `psql -f` runs a file statement by statement and
   `prisma migrate deploy` sends it as one transaction.
3. **Nit 3 (pin test accepts either guard): fixed.** `check_csw2_cases.ts:123-124` now needs `case_cases_firm_fixed` for
   all four moves. Checked against the triggers: on `pack_work_pin`, `case_cases_firm_fixed` (BEFORE UPDATE OF firm_id,
   `migration.sql:121`) and `trg_pack_work_pin_frozen` (BEFORE UPDATE, `20261023233000_runtime_r1_fix:32`) fire in name
   order, so the firm guard answers first. The run shows it.
4. **Nit 4 (`app.firm_id` on the migrating session): not changed, reason accepted.** It fails closed, earlier parts share
   the pattern, and the PR records it as a follow-up. It was a Nit, so it does not block.
5. **Pre-existing 5: deferred to a later row, as the builder says.** Not this part.

Risky PR (REVIEW.md §5, migration): the only Important is fixed, and no open item needs a one-line reason.

## Journey score (reviewer, round 2)
Same journeys as round 1, with the "missing parent" error recovery checked again: Error recovery goes from ½ to 1 (the
missing filing or item now stops in the migration's words, naming the row and saying how to migrate again). **9/10**
(Speed stays ½, not measured).

Verdict: Approve dd42df71f924b6246cf81c5a1b7c4bc7e6e2670d
