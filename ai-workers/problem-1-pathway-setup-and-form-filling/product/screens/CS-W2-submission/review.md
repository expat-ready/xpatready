# PR #3840 (CS-W2 part submission, R1.3): reviews
Committed on branch `review/3840` because the lane's GitHub comments are refused (founder A552, relayed by Lead 14). The Lead posts the last line on the PR, citing this file and commit.

Rounds on the PR before the take-over (rounds 1 and 2, Approve on 5677a96e) are in the PR's comments. Below: the fresh reviewer's round 1 (whole head 2551cfba) and round 2 (diff 2551cfba..7c3d40a4), the schema breaker's report (whole head 2551cfba), and the diff-only re-review of Lead 13's re-date (7c3d40a4..5cbc644d).

---

## Fresh reviewer, rounds 1 and 2
# Fresh reviewer (REVIEW.md §6): PR #3840, CS-W2 part "submission" (R1.3, walls between firms)

Head reviewed: 2551cfba3a75d98f839b310ce02629d812ed6398 (whole head, merged locally with today's origin/main in /home/user/wt-csw2s-r3; not pushed).
Risky PR (schema and migration, REVIEW.md §5).

**1 Important, 2 Nit, 1 Pre-existing**

## What I checked
* Migration `prisma/migrations/20261130032900_shared__csw2_submission_firm_id/migration.sql` line by line against #3811 (`20261126090000_shared__csw2_firm_id`), #3831 (`20261127005100_shared__csw2_review_firm_id`) and CS-W1 part 2 (`20261126160000_cases__csw1_firm_required`).
  - Additive: six nullable columns with the session default, seven indexes (one unique: `filing_record (filing_id, firm_id)`, safe because `filing_id` is already unique), eleven composite keys. ON DELETE matches each table's existing single-column key (CASCADE; RESTRICT for `filing_record → submission_group`). ON UPDATE RESTRICT throughout.
  - The four guards are replaced from their only definitions (c81, c82, b149; no later CREATE OR REPLACE on main). Each keeps its old body after a `case_filings_firm_fill_only` early return. `sign_step`'s and the person record's / correction's stage guard (`runtime_stage_row_via_filing`) already lets the fill through (#3811).
  - Backfill: the parent is the case for the four case-keyed tables and the filing for the other two. It is idempotent and REVOKEd from PUBLIC. The stop check has one "another firm" line per composite key (11 of 11), plus the missing-parent lines and the same-case lines, and it runs before any key is added. A database that fails it stops whole (ERRCODE 23514, rows named), so a restored database is never half-migrated.
  - Trigger order (alphabetical) is right: on insert `case_submission_firm_fill` → `case_submission_same_case` → the stage guard; on update `case_submission_case_fixed` / `_firm_keep` → `_same_case` → the table's guard.
  - The rollback header names every object the file creates, in an order that works (keys before the unique index they depend on).
  - P-504 (no specifics of the team's app in this public repository): none found. No personal names (roles and `user-O` / `user-P` only).
* Prisma files: the relations, `@@unique([filingId, firmId])` and the indexes match the SQL.
* `check_pf12_walls.ts`: the six tables are added to `FIRM_ID_ELSEWHERE`.
* Suite `tests/check_csw2_submission.ts`: I read each fixture against today's main. I then ran the suite's scratch-database part (sections DW6.1 to DW6.4 and both stop databases) against a copy of the migration with mutations (results under Important 1). `run-suites.sh --only check_csw2_submission.ts` result on the merged worktree: see the last section.

## Findings

### 1. Important: two of the four same-case triggers have no test that fails without them (bug class: test proves nothing)
`migration.sql:185` (`case_submission_same_case ON sign_step`) and `migration.sql:187` (`... ON filing_record`); tests at `tests/check_csw2_submission.ts:127-133` and `:138-141`.
* The PR claims the suite proves "same case (sign step, record, scan, fee receipt, as `xr_app`)". The label at :132 and the Mutation lines say the same. But the sign-step and record probes are UPDATEs, and their assertions also accept other triggers' messages:
  - `update sign_step set item_id …` (:128) is refused by `case_submission_case_fixed`, which fires first. That rule is tested separately (:135-136).
  - `update filing_record set submission_group_id …` (:129) and `… filing_id …` (:139) reach `case_submission_same_case` today. However, the regexes at :133 and :141 also accept C8.2's `changes only in its application number`, which answers the same probe once the trigger is gone. The `>= 2` count at :133 is met by :128 (`case_fixed`) plus :130 (the scan).
* Only the `signed_scan` insert (:130) and the `fee_receipt_file` insert (:138) need `case_submission_same_case` to pass.
* The INSERT path, the only way these two rules can actually be broken (`case_fixed` and C8.2 block every update), is never tried for `sign_step` or `filing_record`.
* Evidence. I made a copy of the migration with only lines 185 and 187 deleted, then ran the suite's scratch part against it: **21/21 PASS, exit 0**. On that database, run as `xr_app`, both of these inserts **succeed**:
  - a `filing_record` of case 3 naming case 1's second filing (a filing of the same firm with no record yet);
  - a `sign_step` of case 3 naming case 1's item.

  With the triggers in place both are refused with `case_submission_same_case: a filing_record|sign_step row can only name rows of its own case`.
* Failure scenario: a later edit drops or weakens one of these two triggers. Every suite stays green, and a record or sign step of one case starts pointing at another case's filing or item of the same firm. With CS-W1 part 2 on main, no key catches that (the PR body says so itself).
* Fix (tests only, the SQL stays as it is): in DW6.3, as `xr_app`, add two INSERT probes:
  - a `sign_step` with `case_id = case 3`, `item_id = case 1's item`;
  - a `filing_record` with `case_id = case 3`, `filing_id = u(330)` (case 1's second filing, no record) and `submission_group_id = case 3's group`. Ideally also one with `case 3`'s own new filing but `case 1's group`.

  Each must match `case_submission_same_case` only, not the alternation. Then fix the label at :132 and the PR's Mutation line so each table's trigger is named.

### 2. Nit: the header and the Prisma comments still say "NULLABLE until CS-W1 part 2" (bug class: stale comment)
`migration.sql:8-9`, `:13-14` ("a row of a case whose firm is still empty"), and the six `/// … Nullable until CS-W1 part 2` lines in `submission.prisma`.
* CS-W1 part 2 is on main. These columns stay nullable until the NOT NULL sweep. The same-case rule's real purpose now is "another case of the same firm", as the PR body says.
* The PR's Questions already raise this. Since the SQL must not change, fixing the Prisma doc comments and noting it for the sweep is enough.

### 3. Nit: two suite checks claim more than they test (bug class: label overclaims)
* `tests/check_csw2_submission.ts:80-81` ("DW6.1 fail") now tests CS-W1 part 2's NOT NULL on `runtime_case`, not anything in this migration. Removing any line of this PR leaves it green. Relabel it as context, or drop it from the count.
* `:122-124` says the firm "cannot be emptied … nor changed", but it only tries emptying. Add one `set firm_id = '<F2>'` probe, or drop "nor changed".

### 4. Pre-existing: the new fill and same-case triggers do not fire under `session_replication_role = replica` (bug class: trigger bypassed in replica mode)
`migration.sql:158-163, 185-188` (the same pattern as #3811 and #3831).
* CS-W1 part 2 made its fills `ENABLE ALWAYS` because the suites' restore-style seeds write in replica mode. A replica-mode insert into these six tables gets the session default or NULL as its firm. It skips the same-case rule, and the composite keys skip a NULL firm.
* The suite itself relies on this to build its RESTRICT fixture (:143-144: a sign step of case `u(14)` naming case 1's item).
* Not caused by this PR. Log it for the NOT NULL sweep or CS-W4: either ALWAYS on the CS-W2 fills and same-case triggers, or NOT NULL closing it.

## Questions (left-out work, for the Lead's register)
* `sign_step.copy_id → form_instance` has no firm key yet (named in the PR: part "keys").
* `filing_person_record.subject_id` and `filing_record_correction.subject_id` have no key at all, so no firm wall either. That is outside this part's brief; worth a line in part "keys".
* The case-side follow (`case_submission_firm_follow ON runtime_case`, :231) can no longer fire, because `case_firm_fixed` blocks it. The PR proposes dropping it in the NOT NULL sweep. Agreed.

## Suite run on the merged worktree
`run-suites.sh --only check_csw2_submission.ts` on /home/user/wt-csw2s-r3 (head merged with today's origin/main; isolated copy; :4400 not touched): **22/23, exit 1**.
* All 21 database checks PASS, and so does `W6 fail` (no sign step of another firm on the copy).
* `W6 pass` FAILED because the copy had no Visitor visa release: `tests/runtime/setup_visitor_visa.ts:154` crashed on an empty replay-draft response (`items` undefined), so `openCase` got 404.
  - This is the environment. The replay inputs (`sources/` and the saved run) are not in this cloud worktree.
  - It is not this PR. The setup step fails before any submission row is written, and the PR body reports 23/23 on a full copy.
  - I do not raise it as a finding. CI's run of W6 is the evidence for that check.
* Mutation run (scratch part of the suite, migration copy without lines 185 and 187): 21/21 PASS, exit 0. Basis of Important 1.

## Verdict
1 open Important on a risky (migration) PR, with a clear, test-only fix: Changes.

Fresh reviewer: Changes 2551cfba3a75d98f839b310ce02629d812ed6398

---

# Round 2 (diff only, P-277): `git diff 2551cfba3a75d98f839b310ce02629d812ed6398..7c3d40a44fdf8c3fa2a5db271b2494a5c9d9051f`

Scope: `tests/check_csw2_submission.ts` only (+11 −3). The migration is unchanged. Nothing outside this diff is raised.

**0 Important, 0 Nit, 0 Pre-existing**

## Important 1 (same-case triggers on sign_step and filing_record untested): fixed, root cause
* New check `crossIns` (DW6.3 "fresh review r3"). Two INSERTs as `xr_app`, of the same firm, so no key answers:
  - a `sign_step` of case 3 naming case 1's item;
  - a `filing_record` of case 3 naming case 1's filing `u(330)`.
* Each must match `case_submission_same_case: a (sign_step|filing_record) row can only name rows of its own case`. The old alternation of other triggers' messages is gone.
* My own run on /home/user/wt-csw2s-r3, with 7c3d40a4 merged locally (not pushed). Database part of the suite, each against a fresh copy of the migrations:

  | Migration copy | Result |
  |---|---|
  | unmutated | 22/22, exit 0 |
  | without `case_submission_same_case ON sign_step` | 21/22, exit 1 (the new check FAILs: sign step insert returns "") |
  | without `case_submission_same_case ON filing_record` | 21/22, exit 1 (the new check FAILs: record insert accepted) |

  The `signed_scan` and `fee_receipt_file` triggers were already covered (:130, :138). Each of the four triggers now has a check that fails without it, which matches the builder's 23/24 per mutation (their count includes W6).
* I did not re-run W6 here; my earlier run shows this environment cannot build the Visitor visa release. The builder reports 24/24 with W6 on a full copy.

## Earlier Nits
* Nit 3 (labels claim more than they test): both labels corrected in this diff.
  - :81 now says it is CS-W1 part 2's rule, the premise of the backfill.
  - :123 drops "nor changed" and says why.
  - The breaker-M1 label at :132 now describes what it actually probes.
* Nit 2 (stale "NULLABLE until CS-W1 part 2"): answered on the PR with a reason (the SQL stays the reviewed one; to be fixed in the NOT NULL sweep). Accepted.
* Pre-existing 4 and the Questions: for the Lead's register, unchanged.

## Observation, not a finding
* The `filing_record` insert probe exercises the filing branch of the rule (`f.case_id <> NEW.case_id`). The group branch (`g.case_id <> NEW.case_id`) is reached only by the update probe at :129, whose assertion also accepts C8.2's message.
* So if someone deleted only the group branch inside the function, no check would fail.
* My round-1 fix listed a group probe only as "ideally". This does not reopen Important 1, which asked for the trigger to be covered, and it now is. A one-line insert probe (case 3, case 3's own new filing, case 1's group) would close it if the builder wants to.

Verdict: Approve 7c3d40a44fdf8c3fa2a5db271b2494a5c9d9051f

---

## Schema breaker (whole head 2551cfba)
# Breaker (schema), round 3: expat-ready/xpatready#3840 @ 2551cfba3a75d98f839b310ce02629d812ed6398

Worktree /home/user/wt-csw2s-r3 (head merged with today's origin/main, d9fad1c29). Scratch databases xr_studio_brk_{r3a,main,r1,r1b,r2,r3,pr} on 127.0.0.1:54329, all migrations applied in order; all dropped at the end. Isolated copy brk_csw2s on :4494, stopped.
Seed: the suite's own seed (two Sample firms F1 = ...0003, F2 = ...0004; case 1 and case 3 of F1, case 2 of F2; one row in each of the six tables per case), written in replica mode before the migration.

## Findings

No Blocker. No Major.

**m1 (Minor): when a parent's firm is empty, the stop message says "another firm".** Migration lines 126-136 use `c.firm_id IS DISTINCT FROM p.firm_id`, so a filing or item with no firm (a replica-mode write after #3811) is reported as "names a row of another firm". The real fix is to run `case_filings_firm_backfill()`, which the migration could call before its own backfill ("parents first").
Repro, before the migration, as owner:
```sql
set session_replication_role = replica;
update filing set firm_id = null where id = '00000000-0000-4000-8000-000000000043';
update filing_item set firm_id = null where id = '00000000-0000-4000-8000-000000000053';
```
The migration says: `CS-W2 submission stopped: sign_step ...063 (item_id names a row of another firm), signed_scan ...073 (item_id ...), filing_record ...083 (filing_id names a row of another firm)`. After `select case_filings_firm_backfill()` (it filled 2 rows), the migration goes through.

**m2 (Minor): the stop message does not say how to retry.** Under `prisma migrate deploy` the file is atomic: after the stop, 0 of the 6 columns exist and `_prisma_migrations` is marked failed. The next deploy then answers P3009. CS-W1 part 2's stop message names `npx prisma migrate resolve --rolled-back <name>`; this one does not. I confirmed that recovery works: fix the rows, then `prisma migrate resolve --rolled-back 20261130032900_shared__csw2_submission_firm_id`, then deploy, and it applied. (Under `psql -f`, as the suite runs it, the columns and the backfill function stay committed after the stop. That only matters to the suite.)

**m3 (Minor): with app.firm_id set, ADD COLUMN stamps existing rows with that firm.** If the migrating session has `app.firm_id` set (role/database GUC or PGOPTIONS), `ADD COLUMN ... DEFAULT current_setting(...)` is volatile. It rewrites the table and gives every existing row that firm, and the backfill then skips those rows. The stop check catches it in its own words ("case_id names a row of another firm" on rows of the other firm), so nothing wrong gets stored, but the cause named is wrong. Repro: `PGOPTIONS="-c app.firm_id=00000000-0000-4000-8000-000000000004" psql -f migration.sql`, and it stops at line 155. Possible fix: ADD COLUMN without a default, then `ALTER COLUMN SET DEFAULT`. The sibling parts use the same pattern.

**Not run (environment, not the PR): W6 through the API.** On :4494 the suite's DB part passed 22/22. W6 failed because `setup_visitor_visa.ts` 4.2 (drafting replay) gets `spawn ENOENT`: `api/src/core.ts:20` PY = `.tools/solution-1-prototype/.venv/bin/python` is missing on this machine. Signed-scan and fee-receipt uploads need the same Python (pdfOpens). So print, sign, scan, filing record, fee receipt, UCI record and correction could not be driven through the API here. Static check instead:
- `prisma migrate diff --from-config-datasource --to-schema prisma/schema` gives an empty migration.
- Every API write to the six tables (`api/src/submission.ts:187,192,219,222,255,274-276`, `api/src/sign-steps.ts:178,215,246`, `case-prepare.ts:914`) uses unchecked input with no firmId, so the fill supplies it.
- `tsc` ran out of memory here.

Please re-run W6 on the Mac.

## What held (each tried as xr_app unless noted)
- **Inserts:**
  - sign_step of case 1 naming case 2's item (other firm): `case_submission_same_case`.
  - Explicit `firm_id = null`: filled with the case's firm.
  - `set local app.firm_id = F2`, then a sign step on case 1: `case_firm_fill` 23514.
  - app.firm_id = F2 with an explicit null firm on a person record: filled with the filing's firm (F1), not F2.
  - Fee receipt of case 3 naming case 1's record (same firm): same_case.
- **Updates of each FK column:**
  - `filing_person_record.filing_id`: "changes only in its UCI".
  - `filing_record_correction.filing_id`: append-only.
  - `fee_receipt_file.case_id`: same_case. It fires before the append-only guard and refuses either way.
  - `filing_record` case_id + filing_id + group together: "changes only in its application number".
  - `signed_scan` case_id + item_id: `case_submission_case_fixed`.
  - Filing firm F1 to F2: `case_filings_firm_keep`. Filing item case: `case_review_case_fixed`.
- **Guards:** `update ... set firm_id = firm_id` (a no-op) on signed_scan and correction is refused by append-only. Application-number and UCI corrections still pass. The fill-only path needs OLD.firm_id NULL, and xr_app cannot make a NULL-firm row: the insert fill always resolves, since case firm is NOT NULL and filing firm is filled and kept.
- **Privileges:** xr_app: `set session_replication_role` denied; `alter table ... disable trigger` "must be owner"; `case_submission_firm_backfill()` permission denied, and xr_data cannot run it either (acl `{xr_studio=X/xr_studio}`). No CREATE on schema public for xr_app or xr_data.
- **Functions:** the five new functions are SECURITY INVOKER with `search_path=pg_catalog, public, pg_temp`. The four re-created guards are INVOKER, unpinned as before, and call `public.case_filings_firm_fill_only` schema-qualified.
- **Restored-database stops, all in the migration's own words with ERRCODE 23514:**
  - case and item both missing, which names both;
  - record under another firm's group;
  - fee receipt naming another case's record (suite);
  - parent with an empty firm (m1).
  I found no path to a Postgres FK error at ADD CONSTRAINT: every composite key has a matching stop line, and missing parents are listed.
- **Scale and ended stages:** a case stage set to ENDED_NEXT_STARTED plus 2,000 extra superseded sign steps: the migration applies and 0 rows are left without a firm (the stage guard passes the firm fill first).
- **Prisma:** the migration is atomic under `prisma migrate deploy`; the failed run leaves no columns behind.
- **The suite itself:** 22/23 on this machine; the one failure is W6, environmental as above.

Verdict: Approve 2551cfba3a75d98f839b310ce02629d812ed6398

---

## Re-review of the re-date (diff-only 7c3d40a44fdf8c3fa2a5db271b2494a5c9d9051f..5cbc644db303cbd2511f095bc0cff4c1a67ec4da; Lead 13)
Verdict: Approve, 0 Important.
* `migration.sql` byte-identical: blob `a39639f7cf23992328893a761d85dcba6a35076b` at the old path (`20261130032900_shared__csw2_submission_firm_id`) and the new (`20261201155900_shared__csw2_submission_firm_id`); git sees a 100% rename. 7c3d40a4 is an ancestor of 5cbc644d (no rewrite).
* `migration-slots.py check origin/main..5cbc644d`: PASS, exit 0, against main's newest `20261201102100`; the stamp is also after #4548's `20261201114500`.
* `git grep 20261130032900 5cbc644d` finds nothing; the two references in `check_csw2_submission.ts` (header comment, `NEW` constant) are updated; nothing else changed.
* Main not merged in: a local test merge is clean (P-270). On that local merge: `check_csw2_submission` 24/24, `check_pf12_walls` 110/110, `check_prisma_schema` 8/8, all exit 0.

Reviewer: Approve 5cbc644db303cbd2511f095bc0cff4c1a67ec4da
