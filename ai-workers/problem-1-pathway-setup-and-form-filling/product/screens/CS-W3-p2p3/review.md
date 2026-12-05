# Review: CS-W3 parts 2 + 3 (R1.3, walls between firms), round 1

Branch `claude/kind-albattani-xyp993`, head `bed053bdc28cb3ca45f6d6db1a6b715c767df8fc`, base `origin/main` 8bfbfcf94. Fresh reviewer context.
Read: `git diff 8bfbfcf94..bed053bdc` (studio + PR body), `demo.ts` reset/wipe/sweep, `fill-case.ts` queue and job, `sample-case.ts`,
`firms.ts`, `platform/firm-scope.ts` withFirm, the case/party/client/form-copy models, migration `20261126160000_cases__csw1_firm_required`,
and the walls fixture `tests/fixtures/csw3/csw3-spike-walls.sql`. Not run: no isolated copy (port 4496 is the builder's; this review
was limited to code and git). Journey test: not run (runtime PR, no screen), so no journey score.

**2 Important, 3 Nit, 1 Pre-existing**

Not a risky PR in REVIEW.md §5's sense (no schema, migration, permission, money or CI change), but it is part of R1.3 (walls between firms).

## Important

**I1. The PR body and Done when do not describe the reviewed head.** Bug class: claim not evidenced.
`product/qa/reviews/claude-kind-albattani-xyp993.pr-body.md` (Checks, Done when and Hand-over) still records head f54d72c35 with
`check_csw3_firm_scope` at **69/70, exit 1**. It says W1 "is not met yet", "Reviewer and breaker: not run yet", and part 3's
Done when "W1 pass ... and the allow-list is empty" as unmet. Head bed053bdc changes `journeyW1`
(`tests/check_csw3_firm_scope.ts:340-345`, the `person.*` filter), but no run at this head is recorded, so the Done when
line "DW6, DW7 and W1 pass" is not shown. Fix: run `tsx studio/tests/check_csw3_firm_scope.ts` at bed053bdc on a fresh copy
(`PLATFORM_IDENTITY=local`) and record the count and exit code. Then update Checks, Done when and Hand-over. Rewrite part 3's
Done when so it cites the tech lead's agreement on the PR: the 31 ALLOW files and `tools/` `new Db()` stay as they are for
this PR. As written, that line is still unmet.

**I2. The DW6 fail case passes without this change, and the NO_CASE_FIRM path it names cannot be reached.** Bug class: test proves nothing.
`tests/check_csw3_firm_scope.ts:318` checks only `case_lookup.case_firm_of_case` in SQL: no firm for a made-up id, and the
right firm for k1. That lookup came with part 1, so the check passes on 8bfbfcf94 too. It never runs `runInCaseFirm`
(`api/src/fill-case.ts:394-398`). Its name still claims that "such a job never starts (it is marked failed: fill-case.ts NO_CASE_FIRM)".
That path cannot be reached today, for two reasons:
* `runtime_case.firm_id` is NOT NULL (`prisma/migrations/20261126160000_cases__csw1_firm_required/migration.sql:55`), so the
  lookup returns null only when the case is gone.
* `form_instance` cascades on case delete (`prisma/schema/answers.prisma:177`, `onDelete: Cascade`), so by then the copy is gone too.

If the path were ever reached, its `updateMany` at `fill-case.ts:397` would run in the scope of whichever request started the
drain (often another firm's), not in a firm of its own.

The PR body's "A copy whose case has no firm never starts and is marked failed with words (NO_CASE_FIRM). Test: DW6" is
therefore unproven. Fix, either way:
* (a) Say what is true. The branch is a guard that cannot be reached while firm_id is NOT NULL and the copy cascades. Rename
  the test to what it proves (the queue's lookup) and drop "marked failed" from the PR's claims and `MODULE.cases.md`'s new line.
* (b) Prove it. Queue a real QUEUED copy with a `caseId` that has no case, through a test hook or a direct call, and assert
  the copy is never RUNNING.

## Nit

**N1. The reset is no longer one transaction, and another firm's case now stops it.** Bug class: lost atomicity.
`api/src/demo.ts:564` commits each Sample firm's case side (`wipeCaseSide`, `demo.ts:615-626`) before the main transaction.
If the main transaction fails, the Sample cases are gone but the configuration stays. A re-run finishes the job, so this is
safe to leave.

The new behaviour on main is a different matter. Before, the reset deleted every case in the workspace. Now a case of a
non-Sample firm that points at a demo-workspace combination survives `wipeCaseSide`. The main transaction then fails on
`runtime_case.combination_id` (`prisma/schema/cases.prisma:51`, `onDelete: Restrict`) at `demo.ts:577`, with a raw
foreign-key error after the Sample cases are already deleted. Today only a fixture or a restore can write such a case: an
opening's firm comes from `samples/firms.json` (`runtime.ts:300-304`).

DW7's fixture avoids the situation. Its cases use combination `u(706)`, which does not exist and is inserted under
`session_replication_role = replica` (`tests/check_csw3_firm_scope.ts:369`).

Fix: one sentence in the `wipeCaseSide` comment or `MODULE.demo.md` naming both behaviours. Also see Question 2.

**N2. PROVEN checks each file's own entry points, not its callers.** Bug class: guard too narrow.
`NO_ENTRY` (`tests/check_csw3_firm_scope.ts:436`) reads only the file itself. Two PROVEN files are reached from outside a request:
* `clients.ts` `linkClient` is run by the `case_clients.link` job (`case-clients/client-link.ts:27`). That job is per firm,
  so it is safe today.
* `core.ts` `Audit.log` → `caseIdOf` (`core.ts:155-172`) queries `runtime_case` from any caller, jobs and the demo included.

Their PROVEN reasons at `:428` name only request journeys, and the PR body calls the 33 files "request-only". Fix: add the
job caller to those two reasons, or say in the comment above `PROVEN` that the rule covers a file's own entries only.

**N3. Without the change, DW6 pass fails only when the timing allows it.** Bug class: timing-dependent proof.
`tests/check_csw3_firm_scope.ts:305-311` proves the old code wrong only if firm S's copy is drained by the drain that firm O's
request started. The two asks run in `Promise.all`, so if O's job finishes before S's enqueue, both pass on the old code.
Fix: ask for S's copy once O's copy is `RUNNING`, or assert that both ran in one drain. The PR's mutation list has no
old-code run of DW6 pass.

## Pre-existing

**P1.** `sweepOrphans` (`api/src/demo.ts:631` onward) deletes every row of a deleted workspace with no firm filter. On main
(no walls) that includes other firms' cases and people, which goes against the new "never another firm's rows" line in
`MODULE.demo.md`. Under the walls it silently leaves them. This is not caused by this diff; log it for CS-W4.

## Checked and fine
* **Sample-firm rows on main:** the cases, people, counters and clients of both Sample firms are still all deleted.
  `runtime_case.firm_id` and `firm_case_counter.firm_id` are NOT NULL, and every case's firm comes from `FIRMS`.
* **Delete order:** cases go first, so their children cascade, before the people. The `caseClient` filter
  `OR [{firmId}, {firmId null, firmKey}]` covers clients the firm fill has not reached yet. `caseClientCounter` has no firm id,
  so filtering it by key is right. Null-firm people go in the main transaction.
* **Firm ids:** `forgetFirmIds()` runs before `wipeCaseSide`, so the firm ids are read fresh.
* **The queue across firms:** `withFirm` (`platform/firm-scope.ts:82-85`) opens a new scope with the given firm, so each job
  runs in its own case's firm, whichever request's scope started the drain. Start-up recovery goes through the same
  `enqueue` → `drain` → `runInCaseFirm` path.
* **The Sample case:** `openSampleCase` runs as `user-O`'s firm. `createCase`'s own check (`asFirm === platformFirm`) agrees,
  and a firm with no platform id is refused in words before anything is opened.
* **DW7:** without the change it fails on the old code. Under the walls, the old no-firm delete removes 0 cases
  (`:372`, run as `xr_app`), and the pass case needs `before > 0 && left === 0`. Its fail case keeps the fixture firm's rows.
* **Census:** ALLOW 67 → 31; the three lists are disjoint and complete against `csw3-spike.sh census`.
* **Rule 12:** every file in the diff belongs to the row.

## Questions (left-out work, P-582)
1. **Start-up recovery once form copies are walled.** `fill-case.ts:191-195` reads and updates `form_instance` with no firm.
   The spike fixture walls only 7 tables, not `form_instance` or `case_client`, so neither the recovery nor the `caseClient`
   filter is proven under real walls. Once CS-W2/CS-W4 wall them, the recovery reads nothing. Recommend a declared bypass use
   for the recovery's list in CS-W4.
2. **A non-Sample firm's case in the demo workspace (N1).** Recommend the reset refuse in words before it deletes anything,
   via a definer count of other firms' cases, as an X-row for CS-W4.
3. **The 31 ALLOW files and `tools/` `new Db()`.** Agreed by the tech lead on the PR. The two cross-firm deadline jobs still
   need their declared bypass use before CS-W4 (the PR's Question 1a).

**Reviewer: Changes bed053bdc28cb3ca45f6d6db1a6b715c767df8fc**
Fix list: I1 (record the suite at this head and correct the body and Done when), I2 (make DW6 fail prove its claim, or reword the claim).

---

# Round 2 (diff only, P-277: one review per change, then a diff-only second round)

Head `6b3d533b7f2da49ba79a7798aa9ddd06b7de4ce8`. Round 1 reviewed `bed053bdc`. Read: `git diff bed053bdc..6b3d533b7f`, without the
`qa/reviews` records and without what the merge of origin/main brought in, commit by commit:
* `971283c656`: DW6 on the queue step, the PROVEN reasons.
* `78aaf6bd60` and `6b3d533b7f`: the migration, `wipe()`, DW7 and DW8, the card lines.
* `1faf7e989e`: only the conflict resolution in `census()`.

This PR is now **risky** (REVIEW.md §5): it adds a migration, a SECURITY DEFINER function and a column grant.
Journey test: not applicable. This is a runtime PR with no screen, as in round 1, so there is no journey score.

**Runs, on my own isolated copy `rev_csw3` on :4497 (`PLATFORM_IDENTITY=local`, US$0, no live AI). The copy is stopped and its database dropped.**
* At head: `tsx --tsconfig api/tsconfig.json tests/check_csw3_firm_scope.ts 4497 xr_studio_rev_csw3` gave **75/75, exit 0**.
  This matches the builder's evidence.
* Mutation, fresh copy: I replaced `case_lookup.case_other_firms_in_workspace` in the copy's database with `select 0`, which
  is the same as `wipe()` having no count check. The run gave **72 PASS, 3 FAIL, exit 1**:
  * DW7's 409 check fails with `status 500`. The api log shows `P2003` on the combination's foreign key.
  * The "only as a count" check fails.
  * DW7's later pass check fails with `before = 0`: the Sample cases were already gone. This is exactly the breaker's F1.

  So the new DW7 assertion would fail without the change.
* Rollback, on a scratch database with every migration applied:
  * The function returns 0 for an unknown workspace and a null `firms`.
  * `rollback.sql` in one transaction gives `DROP FUNCTION`, `REVOKE`, `DELETE 1`. Afterwards the function, the
    `runtime_case.workspace_id` grant and the migration row are all gone.
  * Re-applying `migration.sql` then succeeds.

**0 Important, 2 Nit, 0 Pre-existing**

## Round-1 findings
* **Breaker F1 (Important): fixed, as the symptom guard Lead 19 chose with (A). It does not fix the root cause.**
  * `api/src/demo.ts:562-564` counts the other firms' cases. It runs after the Sample firms are seeded and their ids are
    re-read, and before `story`, `forgetQueue`, `scope`, `wipeCaseSide` and the transaction. If any are found, it fails with
    409 in plain words, before anything changes.
  * Reset, Reset to the six (`:198`) and the finished story (`:127`) all reach the check through `wipe()`. The finished
    story's catch (`:134-139`) records the 409's words as `story.failed`.
  * The root cause remains: the case side commits before the main transaction, so any other failure of that transaction
    still leaves half a demo. The tech lead ruled on this, and it is not raised again.
* **I1 (the PR body and Done when): fixed for `bed053bdc`** in `39cbd7b85d` (72/72 recorded). For the new head, see N5.
* **I2 (DW6 proves nothing): fixed, root cause.** `tests/check_csw3_firm_scope.ts:317-331` calls `CaseForms.runInCaseFirm`
  with a stand-in database. Without the step's own `withFirm`, the job would run as `u(904)` (the drain's firm), and the pass
  check would fail. The no-firm case asserts that the job never runs and that `updateMany` marks the copy FAILED with
  `NO_CASE_FIRM`.
* **N2 and N3: addressed.** The PROVEN reasons for `core` and `clients` now name their job callers. DW6 no longer depends on
  timing.

## Checked and fine (round-2 diff)
* **The definer function** (`prisma/migrations/20261205060000_cases__csw3_reset_other_firms/migration.sql:22-27`):
  * It is SQL, STABLE, SECURITY DEFINER. Its `search_path` is pinned with `pg_temp` last, and the table is written
    `public.runtime_case`.
  * Its owner is `xr_case_lookup`: NOLOGIN, NOBYPASSRLS, owns no table, and DW8 proves all of this.
  * EXECUTE is revoked from PUBLIC and granted to `xr_data` only. DW8 checks `has_function_privilege` for PUBLIC (false) and
    `xr_app` (true).
  * The read goes only through part 1's role-only `case_lookup_read` policy, plus one column grant. DW8's exact column list
    proves the grant adds nothing else.
  * What it reveals: a count of the cases in a workspace the caller names whose firm is outside a list the caller passes.
    Only app code (`xr_data`) can call it, and the only caller passes the demo workspace and the Sample firm ids. The 409
    words then show that count to the demo author. This is the narrow count Lead 19 ruled for.
* **A null or empty `firms`:** `coalesce($2, '{}')` makes every case count, so a missing Sample firm id gives a refusal
  rather than a wipe. That is the safe direction. In practice `seedSampleFirmsAsDemo` runs first, so both ids resolve.
  `n` comes back as an int4 number, and `otherFirmCases > 0` is right.
* **Races and bypasses:**
  * The count and the deletes are not atomic. Another firm's case written between them would bring back F1's 500.
  * Only a restore or a fixture can write such a case: an opening's firm comes from `samples/firms.json`.
  * The demo's `loading` claim serialises the reset, Reset to the six and the finished story.
  * No route reaches `wipeCaseSide` or the transaction without passing the check.
* **The test** (`tests/check_csw3_firm_scope.ts:376-408`):
  * The fixture case uses the copy's real Visitor visa combination, checked by the setup assertion.
  * The 409 check compares counts of cases, Sample cases, releases, people and combinations before and after the refused
    reset.
  * The pass check then runs with the fixture case removed.
  * `6b3d533b7f` passes the Sample ids as literals, because `platform_firm` is walled for `xr_app`. Calling the function
    as `xr_app` gives 1, while a plain read of the fixture case gives 0.
* **The merge resolution in `census()` (`:458-466`):**
  * ALLOW keeps main's two additions (`case-export/exporter`, `documents/reupload-ask`), so ALLOW has 33 files.
  * PROVEN has 33 and SETS_FIRM has 3. They are disjoint, and together they make the census count of 69.
  * Both census checks pass in my run: `extra` and `stale` are empty, and there are no duplicates.
* **Cards:** `MODULE.cases.rows/CS-W3.md`, `MODULE.demo.md` and `MODULE.demo.rows/CS-W3-3.md` name the new lookup and the
  409. They match the code.

## Nit
**N4. `firm_id <> ALL(firms)` undercounts when `firms` contains a null element.** Bug class: null in a NOT-IN or ALL test.
* Where: `migration.sql:24`.
* `x <> ALL('{a,NULL}')` is NULL when `x <> a`, so another firm's case is not counted: the check fails open.
* The only caller filters out falsy ids (`demo.ts:562`), so no in-tree path reaches it.
* Fix, if the function is touched again: `array_remove(coalesce($2, '{}'::uuid[]), NULL)`, or refuse a null element.

**N5. The PR body on GitHub, and the committed `qa/reviews/claude-kind-albattani-xyp993.pr-body.md` at this head, do not
describe round 2.** Bug class: claim not recorded. This is a new head, not a repeat of I1.
* The body still says "ALLOW (31) … 67 to 31". It does not mention the migration, the column grant or the 409. It also lacks
  the round-2 Done when (75/75) and keeps "Not done: the breaker's Important … is open".
* This PR now changes the schema and permissions, so the body should name them.
* An uncommitted draft of that file appeared in this copy during the review. It adds the round-2 bullets, "69 to 33", the
  round-2 Done when (75/75) and the round-2 mutation line, and it looked accurate against the code.
* Fix: push that draft and sync the GitHub body before merge. No code change is needed.

## Questions (left-out work, P-582)
1. **The reset is still not all-or-nothing** for failures other than another firm's case. The doc comment at `demo.ts:189`
   still says "A failure in the reset part changes nothing (one transaction)". The tech lead may want an X-row for CS-W4:
   either fix the atomicity or correct the comment.

**Reviewer: Approve 6b3d533b7f2da49ba79a7798aa9ddd06b7de4ce8**
