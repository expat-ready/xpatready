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
