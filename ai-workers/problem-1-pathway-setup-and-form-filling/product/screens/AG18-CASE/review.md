# AG18-CASE (R1.35) review, round 1

Reviewed: branch `claude/runtime-ag18-case`, head **656d8761122a3570f08af0a21027ac83a678140c** (`git diff origin/main...656d8761`, 13 files).
Reviewer: an independent Claude Code reviewer, following root `REVIEW.md`. The PR is risky (REVIEW.md §5) because it adds a schema migration, so each Important must be fixed, or resolved with a one-line reason, before Approve.
Row: runtime, no new screen. Journey test: **not scored**. No screen changed, and the caller asked for no browser walk unless one was needed. The engine path was exercised in process instead (below).

**3 Important, 3 Nit, 1 Pre-existing**

## What I ran
* `zsh tools/isolated.sh rev_ag18case 4761 start --ttl 60`, then `npx tsx --tsconfig api/tsconfig.json tests/check_ag18_case.ts 4761 xr_studio_rev_ag18case`: **25/25 passed**. The copy was stopped afterwards.
* `EXPLAIN` of the new case-search predicate with `enable_seqscan=off`: a BitmapOr of `runtime_case_workspace_id_firm_id_case_number_key` and the new `runtime_case_firm_id_old_system_number_idx`. The new index is used.
* Prisma probe on the same copy (a scratch script, not committed): `platformStaff.findMany({ where: { email: { equals: X, mode: "insensitive" } } })` produced `WHERE "email" ILIKE $1`. `se_ond.representative@…` matched `second.representative@…`, and `%` matched all 5 staff rows.

## Findings

**I1. Important. Unescaped LIKE wildcard: the client and owner lookups by email are pattern matches, not equality.**
* Where: `api/src/case-import-target.ts:146` (client: `foPerson … email: { equals: v.clientEmail, mode: "insensitive" }`) and `:159` (owner: `platformStaff.findFirst … mode: "insensitive"`).
* The bug: Prisma turns `equals` + `mode: "insensitive"` into `ILIKE $1` and does not escape `_` or `%` (probe above). `normaliseEmail` accepts both characters (`ports/matching.ts:16`).
  * A row for `a_b@x.com` finds the firm's client `axb@x.com`. The case opens for the wrong client: a similarity match with no person's confirm, which BR-2 forbids (AG-18-23 rule 1).
  * The owner lookup uses `findFirst`, so `j_smith@firm` can pick up `jxsmith@firm` as case officer.
  * When both people exist, the wildcard also raises a false `client_ambiguous`.
  * Firm isolation holds (both lookups are firm-scoped). The mistake is which record inside the firm gets matched.
* Also: the ILIKE cannot use `fo_person_firm_id_email_idx`, so every row's resolve, run twice (dry run and run), reads all of the firm's people.
* Fix: both columns are stored lower case by database checks (`fo_person_email_check`; `platform_staff_email_lower`), and `normaliseEmail` lower-cases the cell. Use plain `email: v.clientEmail` / `email: v.owner` with no `mode`. Add a test: a client `a_b@…` absent and `axb@…` present gives `client_not_found`.
* Bug class: unescaped LIKE wildcard / unintended fuzzy match.

**I2. Important. The dry run and the run decide differently: `resolve()` misses refusals that `createCase` then raises, and the run records them only as "Row: could not be saved".**
* The claim it breaks: the port's contract (`ports/import-target.ts`, the `resolve` doc: "the same answer in both for an unchanged firm") and the row's "the trial run shows 'Starts at: <stage>' on every row". With the firm unchanged, these rows show `CREATE` + "Starts at: …" in the trial run, then end as `ERROR write_failed` in the run (`engine.ts:370`).
* Refusals `resolve()` does not foresee, all deterministic at preview time:
  * **Client kind mismatch:** `resolve` finds only `displayKind: "PERSON"` clients (`case-import-target.ts:147`), but the program can be mapped to a Corporate pack program. `createCase` then refuses `CLIENT_KIND_MISMATCH` (`api/src/runtime.ts:403`).
  * **Representative of record:** in a firm with more than one licensed representative and no default, `openingTeam` returns a field error (`engine/runtime/team.ts:43`, called at `runtime.ts:358`). Every row of the batch fails in the run.
  * **Importer without case duty or full view:** an importer without the case duty fails `need(actor, "case")` (`runtime.ts:315`; AG-18-23 §8 requires `agent/case:create` beside `agent/import:run`). An importer with the own-cases-only view, when the owner or default officer is someone else, fails `staffWouldNotSee` (`runtime.ts:362`).
  * **Firm service's program not startable:** a `SERVICE:` pick whose program is not startable. `resolve` checks only `releases: { some: {} }` (`case-import-target.ts:178`), while `createCase` checks `startableMissing` (`runtime.ts:352`). The engine's `offered` check covers this only for `PROGRAM:` picks.
* Fix: in `resolve`:
  * refuse the kind mismatch as a named row reason (`groupOfCombination(tx, combinationId) === "corporate"` with a PERSON client);
  * check the opening team once per batch (the representative of record) and the importer's case duty;
  * check startability for a service's program.
* Each must be a reason with words, shown in the preview. Add a pass and a fail for the kind mismatch at least.
* Root cause: the target re-implements part of `createCase`'s guards instead of asking it. A `createCase` "check only" path would remove the class; that is the builder's choice, not required here.
* Bug class: preview/commit divergence.

**I3. Important (risky PR, rule): the migration exceeds the row's "at most one additive column".**
* Where: `prisma/migrations/20261212173000_cases__ag18_case/migration.sql:10-14`.
* The row's text (BACKLOG `AG18-CASE`: "**migration: at most one additive column (case-side baton)**") allows one column. The migration adds four: `old_system_number`, `automation_state`, `start_stage`, `submitted_on`.
  * `automation_state` is covered by Lead 14 (2).
  * `start_stage` and `submitted_on` are not. AG-18-95 field 7 says "No new field" (the stage is AG-07's `currentStageId`, the dates `CaseMilestone`).
* The PR raises this openly as Question (1), so it is not a silent deviation. On a schema PR it still needs a resolution before Approve (REVIEW.md §5).
* Fix: the tech lead's one-line answer to Question (1) on the PR (keep both until AG-07's stage list, or drop them). With that line this finding is resolved, and nothing in the code needs to change.
* Bug class: row limit exceeded.

**N1. Nit. A resumed row can turn into an error even though its case was made.**
* Where: `case-import-target.ts:206-207` with `runtime.ts:325-339`.
* The replay is guarded by a fingerprint over the whole request. That request includes values `resolve` re-derives on resume: the client's display name, and `caseOfficers`. If either changes between the crash and the resume (the client renamed, the owner deactivated), the resumed row gets a 409 "idempotency key already used…" and becomes `ERROR write_failed`. Its case exists, but no RUN row points to it.
* No second case is made, so DW6's claim holds; only the batch's tally and the case's link to its row are lost.
* Fix: fingerprint an import opening on `import:<batch>:<row>` plus the combination and client only.
* Bug class: stale read across a crash.

**N2. Nit. The audit lines disagree on an unassigned imported case.**
* Where: `runtime.ts:444`.
* After the commit, `createCase` writes "case officers <default officer>". The import's own line, and the ended team row, say the case is unassigned.
* Fix: say the default officer's row was ended in the import's line (it is in the team row's `endReason`), or pass `caseOfficers: []` if `openingTeam` is allowed to accept that.
* Bug class: misleading audit text.

**N3. Nit. "After today" uses the UTC day, not the firm's day.**
* Where: `case-import-target.ts:131`.
* A Vancouver firm importing in the evening accepts tomorrow's local date. Elsewhere the code reads the firm's day (`readFirmCalendar`).
* Bug class: time-zone day boundary.

**P1. Pre-existing. Imported openings skip the open-offer guard.**
* Where: `runtime.ts:463` with `runtime.ts:406`.
* `createImportedCase` always passes an `inTx` to `createCase`, so `OFFER_OPEN` (`given && !inTx && …`) never applies to an imported case. That guard exists to keep a won prospect's case opening from its offer.
* It comes from AG7-IMPORTCASE, not this diff. Log it for a later row.

## Checked and fine
* **Re-run key:** a crash between the case's own commit and the engine's row write is replayed by `import:<batch>:<row>`. `createCase` checks this key before and inside its advisory-locked transaction, so two jobs on the same row also get one case; the losing row write hits P2002, and the engine's `other` branch skips it. DW6 proves the crash case, and mutation M1 is recorded in the PR.
* **No lock between the two transactions:** the engine's row transaction holds only `FOR SHARE` on the combination or service (`import-programs.ts:29-32`). The opening's foreign keys take `FOR KEY SHARE`, which does not conflict. No advisory lock is taken, because the case target has no natural key.
* **Firm isolation:**
  * Client: `firmScope` on `fo_person` plus `firmId` on `case_client`; DW8.
  * Owner and service: `firmScope`.
  * Importer: `firmScope` on staff, and `createImportedCase` also refuses a batch of another firm.
  * Combinations are configuration-wide by design, as in `offeredCheck`.
* **Unassigned:** ending the default OFFICER row in the opening transaction matches PF-29c's own predicate (`case-tasks-host.ts:51`: no current `OFFICER`). The representative row stays.
* **Migration:**
  * Additive only: nullable columns, or a constant default (no table rewrite).
  * The three checks hold for existing rows (`NULL = NULL`-safe via `IS NOT DISTINCT FROM`).
  * The SUBMITTED/date coupling is tested (DW2 fail).
  * `rollback.sql` is one transaction.
  * The expression index has a precedent (`fo9a_duplicate_match`).
* **Search:** whole-value, upper case, firm-filtered. Hidden imported cases are counted in `hidden`, never listed. The ranking treats an old-number hit as exact.
* **Existing targets and engine paths:** `resolve`, `ruleWords` and `lines` are optional and read only where a target has them. `reasonWords` is unchanged without them, and `rowNumber` is optional on a strict schema. The builder reports pf10a/b/t and CLOSEDa green; I did not rerun them.

## Questions (left out, for the Lead's register)
* Find-door reach of AG-18-102 rule 2: `findQueryOf` sends a number only when the text matches `^[A-Za-z]{1,6}-?[0-9]…` (`ports/find.ts:39`) and inserts a dash ("OF2219" becomes "OF-2219"). Old numbers that are digits only ("2219"), contain a slash, or are stored without the dash cannot be found from Find. DW1's OF-2219 passes.
* AG-18-95 rule 4 says an unknown status text "starts at the first delivery stage". The code starts it at Submitted when a submission date is carried (dates win, as in rule 1). This looks right, but the card's wording differs.
* The PR's own Questions (2)–(4) (removing the check-only scaffolding target, undo of imported cases, Corporate clients by email) stay open for the Lead.

## To fix before Approve
1. I1: exact email equality for the client and owner lookups, plus a test with `_` in the address.
2. I2: `resolve` foresees the client-kind, representative-of-record, importer-duty and service-startability refusals as named row reasons, plus a test for the kind mismatch.
3. I3: the tech lead's line on Question (1) (four columns against "at most one").

Verdict: Changes 656d8761122a3570f08af0a21027ac83a678140c

---

# AG18-CASE (R1.35) review, round 2 (diff only)

Reviewed: `git diff 656d8761122a3570f08af0a21027ac83a678140c..8cfb57f628fde9e8cfb1fd5713e727463003473e -- prototype/studio` (7 files), head **8cfb57f628fde9e8cfb1fd5713e727463003473e**. This is round 2 under root `REVIEW.md` §6: only the diff is read, and nothing outside it is raised. The PR is still risky (§5: schema migration).
Journey test: **not scored**, as in round 1. This is a runtime row and no screen changed.

**1 Important, 1 Nit, 0 Pre-existing** (new in this round). Round 1's I3 is still open (below).

## What I ran
* `zsh tools/isolated.sh rv2_ag18 4781 start --ttl 60`, then `tests/check_ag18_case.ts 4781 xr_studio_rv2_ag18`: **34/34 passed**, exit 0.
* A scratch copy of that check with one probe added (deleted afterwards, nothing committed). Steps: the DW6 crash setup (`target.create` for row 1, no engine row), then the program no longer offered (`offeredCheck` → false), then `work()`. Output: `RV2PROBE <case id> ERROR|-|[{"rule": "program_gone", "field": "program"}] 1 FAILED`. The row is ERROR, 1 case exists for the batch, and the batch is FAILED (I4).
* The copy was stopped afterwards ("database and files removed").

## Round 1 findings
| Finding | Status at 8cfb57f6 |
|---|---|
| I1 / B1 (LIKE wildcards in the email lookups) | **Fixed, at the root cause.** Plain equality at `case-import-target.ts:170` and `:185`. Both columns are lower case by their database checks. Test: `j_doe-…`, `%-…` and owner `%@%.%`. |
| I2 / m1 (the trial run and the run decide differently) | **Resolved.** The Corporate program is now foreseen in the trial run (`:207`, tested inside a rolled-back transaction). The plan limit, the representative of record and the importer's own refusal are now named row reasons at the write (`refusedAsRow`, `:90-100`), never "could not be saved". I accept the PR's reason for leaving the rest to the write: the reason now says what to fix. Each mapping is tested. |
| I3 (four columns where the row allows one) | **Open.** It still needs the tech lead's one-line answer to the PR's Question (1). I could not read the PR's comments from this session, so if that line exists, I3 is resolved. |
| N1 / M2 (resumed row after a change) | **Partly fixed.** Fixed for a change that makes the opening refuse (rename, owner deactivated: 409 → `recover`). Not fixed when the re-decision itself is an error: see I4. |
| M1 (slow opening orphaned) | **Fixed.** The row transaction lasts 20 s when the target has `recover` (`engine.ts:363`), and the catch recovers by the key (`:374-379`). Tested with a forced throw after the commit. |
| M3 (old numbers of other shapes) | **Fixed.** `case-finder.ts:26` passes the text as typed (`oldNumber`), and `party-search.ts:116` matches `in (number, old)`. Tested with no dash, digits only, slashes and spaces, plus a near miss. |
| N3 / m3 (the firm's day) | **Fixed.** `:182` uses `localDate(readFirmCalendar(...).zone, now)`. Tested west of UTC. |
| m2 (month names) | **Fixed.** `monthOf` accepts a full name, a 3-letter form or "sept", and nothing else. Tested. |
| m4 (migration gaps) | **Fixed** for Not started (`migration.sql:16`, tested in DW2 fail). The PR gives reasons for the two gaps it leaves: a future date cannot go in a CHECK, and AG7-IMPORTCASE's cases have no stage. Accepted. |
| N2, P1 | Answered in the PR body; nothing changed, as allowed for a Nit and a Pre-existing finding. |

## Checked and fine (the points I was asked to look at)
* **Can a recovered CREATE point to someone else's case?** No. `recover` (`case-import-target.ts:249-252`) matches on the firm, `import_batch_id` and the key `import:<batch>:<row>`. Only an import opening sets `import_batch_id`, and the key carries both the batch and the row. So a case it finds is always this row's.
* **Can a genuine refusal be turned into a CREATE?** No. When a case with this row's key already exists, `createCase` replays or answers 409 before any other guard runs. In that case the case really is the row's, and CREATE is the truth. When no case exists, `recover` returns null and the named refusal is written.
* **Order in the catch.** The engine checks in this order: a store that cannot be reached (stops the job), then the batch no longer running, then a row written by another job, then `recover`, then the refusal. A row written by another job is never overwritten.
* **`decided` and `seen`.** `decided` is declared inside the loop, so it is never left over from an earlier row; it is `[]` if the failure happened before decide. On recovery, `seen` is restored to `before0`, then `keyOf` adds the row's key. That matches a written row. For the case target `keyOf` is null anyway.
* **Empty-string guard in the search SQL.** `cases()` runs only when `number || old` is set (`party-search.ts:74`). The case-number prefix is guarded by `${number} <> ''`, so it never becomes a match-all `like '%'`. `upper(old_system_number) in ('', X)` cannot match an empty value, because `runtime_case_old_system_number_ok` requires 1 to 100 characters. Both values are bound parameters, and hidden cases are still only counted.
* **Can `ImportRowRefused` leak a cell value?** No. The reason is always `{ field: "program" | "row", rule: <one of 5 fixed names> }`, the message is `row refused: <rule>`, and all 5 rules have words in `ruleWords`. Nothing from the HTTP response body is carried, except as input to the `includes` check.

## Findings

**I4. Important. A resumed row whose case already exists is still recorded as an error when its re-decision is an error (M2 fixed only on the exception path).**
* Where: `api/src/platform/import/engine.ts:349-357` with `:374`. `recover` is consulted only in the `catch`. Some re-decisions write an ERROR row inside the row's own transaction without throwing, so recovery never runs:
  * the program no longer offered (`:354-357`, `program_gone`);
  * `resolve` now refusing. Examples: the combination retired (`case-import-target.ts:204-206`, `program_unavailable`), or the client merged or its email changed (`client_not_found`).
* Breaker r1 M2 named "retiring the combination" as one of its variants. The probe above reproduces it: the row says ERROR ("nothing of it was imported"), 1 case exists for the batch, and the batch is FAILED. The importer re-imports and makes a duplicate case, which is the same outcome as M2.
* Root cause or symptom: **symptom.** The real question is "did this row's key already make a record?" That has to be asked before the row is decided again, not only after a throw.
* Fix: in the row transaction, after the advisory lock and before `decide`, look for the row's record when the target has `recover`. If it finds one, write `CREATE` with that `recordId` (with the decided notes if wanted) and return. The catch-path recovery stays for M1.
* Test: the DW6 crash setup, then `offeredCheck` → false (or the combination retired), then `work()`. Expect `CREATE|<crashed id>`, 1 case, and the batch COMPLETED. It fails at 8cfb57f6.
* Bug class: stale decision over committed state (partial idempotency recovery).

**N4. Nit. A doc comment now sits on the wrong class.** At `ports/import-target.ts:103-107`, `ImportRowRefused` and its comment were inserted between `ImportTargetUnavailable`'s comment ("A target's store cannot be reached…") and that class. The old comment now sits above the new comment and class, and `ImportTargetUnavailable` has none. Fix: move the new class and its comment below `ImportTargetUnavailable`. Bug class: misplaced doc comment.

## To fix before Approve
1. I4: check the row's existing record before the re-decision, plus the test above.
2. I3 (round 1): the tech lead's line on Question (1).

An Important is still open after round 2, so the verdict is Block (REVIEW.md §6); the tech lead decides. A fix push needs the tech lead's `Lead allows round 3:` line, or a fresh reviewer.

Verdict: Block 8cfb57f628fde9e8cfb1fd5713e727463003473e

## I3 answered (tech lead, Lead 15, PR comment 7653407107, 12 Dec)
Four columns where the row named one: accepted. Each column has its source: old_system_number (AG-18-102 search), automation_state (Lead 14's answer (2)), start_stage and submitted_on (AG-18-95, with the database check that SUBMITTED needs its date). None changes an existing column, and rollback.sql ships with them. I3 is closed.

---

# AG18-CASE (R1.35) review, round 3 (diff only)

Reviewed: `git diff 8cfb57f628fde9e8cfb1fd5713e727463003473e..1bf51c8d62505ad8e4abae41854b3133b56f4481 -- prototype/studio` (3 files: `engine.ts`, `ports/import-target.ts`, `tests/check_ag18_case.ts`), head **1bf51c8d62505ad8e4abae41854b3133b56f4481**. Round 3 is allowed by the tech lead on the PR ("Lead allows round 3: diff only since 8cfb57f6 (one engine block plus its test)"). Only that diff is read; nothing outside it is raised. The PR is still risky (REVIEW.md §5: schema migration), so each Important must be fixed or resolved first (LR-133).
Journey test: **not scored**, as in rounds 1 and 2. This is a runtime row, and no screen changed.

**0 Important, 1 Nit, 0 Pre-existing** (new in this round).

## What I ran
* `zsh tools/isolated.sh rv3_ag18 4783 start --ttl 60`, then `tsx --tsconfig api/tsconfig.json tests/check_ag18_case.ts 4783 xr_studio_rv3_ag18`: **35/35 passed**, exit 0. This includes the new "review r2 I4" test and the M1 test with the trial run's reasons.
* `tests/check_pf10b_import_engine.ts` (its own scratch database, a test target with no `recover`): **72 passed, 0 failed**, exit 0.
* The copy was stopped afterwards ("database and files removed"). Port 4400 was not used.

## Earlier findings
| Finding | Status at 1bf51c8d |
|---|---|
| I4 / breaker M2-r2 (a resumed row whose case exists, recorded as an error when its re-decision is an error) | **Fixed, at the root cause.** `engine.ts:351-357` asks `recover` inside the row's transaction, before `decide` and before the "still offered" check. So a record that this row's key already made is recorded as CREATE, whatever the firm looks like now. The test (crash, then the program no longer offered, then resume) expects `CREATE|<crashed id>|starts_first_delivery`, COMPLETED and 1 case. It passed here, and the builder's mutation M9 (no pre-check) makes it fail. The retired combination and the merged client (M2-r2 (a), (b)) take the same path: `recover` returns before `resolve` runs. |
| breaker m5 (a recovered row keeps a later re-decision's reasons) | **Fixed.** Both recovery paths (`:354`, `:386`) now copy the DRY_RUN row's reasons. `decided` is removed. The M1 test compares them with the trial run's reasons, and mutation M10 makes it fail. See N5 for the one narrow case left. |
| N4 (doc comment on the wrong class) | **Fixed.** `ports/import-target.ts:103-108`: each comment is above its own class. |
| I3 | Closed by the tech lead (Lead 15, recorded above). |

## Checked and fine (the points I was asked to look at)
* **Which targets does the pre-check apply to?** Only targets that define `recover` (`t.recover ? … : null`). In this codebase that is the case target alone (`case-import-target.ts:249`; `grep recover` finds no other import target). The case target's `recover` filters on the firm, `importBatchId` and the key `import:<batch>:<row>`, so it can never adopt another row's case or a DIRECT case (the breaker tested this in r2). Targets with no `recover` (contacts, the pf10b test target) behave as before: pf10b passes 72/72.
* **The extra `findFirst` on each row.** It runs only for the case target. It is one indexed read (`runtime_case @@index([importBatchId])`) inside a transaction that already opens a whole case. The DRY_RUN read runs only on a recovered row, through `@@unique([firmId, batchId, phase, rowNumber])`. The cost is negligible.
* **The advisory lock and two jobs at once.** For the case target, `naturalKey` is always null (`case-import-target.ts:161`), so no advisory lock is taken. `recover` still runs after the lock line, in line order. Concurrency rests on two unique keys: the RUN row's `@@unique([firmId, batchId, phase, rowNumber])` and the case's `@@unique([workspaceId, firmId, idempotencyKey])`. If job A's opening has committed and its RUN row has not, job B's pre-check finds the case and writes CREATE. Then A's RUN insert hits P2002, and the catch finds "other" and goes on: one RUN row, one case. If neither has committed, the opener's idempotency key replays or refuses, as before (the breaker's r2 test with three `work()` calls together). The pre-check adds no new race.
* **A recovered row with no DRY_RUN row.** `reasons` becomes `[]` (`dry?.reasons ?? []`), which is the column's own default and is read the same as a clean row (no words). A batch can only reach RUNNING after its dry run (`DRY_RUN_NEEDED` and the hash check), and the dry run writes one row per CSV row. So in practice the fallback is only a guard. One side effect is harmless: in the M1 test's SQL, an empty reasons array would make the concatenation NULL and fail the test. That only makes the test stricter.
* **`seen` on the pre-check path.** The row returns before `before0` matters. `keyOf` adds the row's key (null for cases), which matches a written row.

## Findings

**N5. Nit. The trial run's reasons can still differ from what the opening actually did, if the firm changed between the trial run and the first run's opening.**
* Where: `engine.ts:354` and `:386`.
* Example: the owner is deactivated after the preview and before Run. The opening makes an unassigned case and then crashes. The recovered row shows the trial run's reasons (no "unassigned" note), but the case has no officer.
* This needs a change in the firm before the run plus a crash, so it is rare. It is better than the round 2 behaviour (the resume's re-decision), and the case's own audit line ("…, unassigned") stays true.
* Fix (optional): the opening could store the reasons it decided on the case, or the engine could write the reasons before the opening commits. Or leave it, and say in the PR that recovered rows carry the trial run's reasons.
* Bug class: stale derived text.

## Verdict
I4, m5 and N4 are fixed, and I3 is closed by the tech lead. No Important is open, so the risky-PR condition (LR-133) is met. The builder may label `review: approved` for this commit only.

Verdict: Approve 1bf51c8d62505ad8e4abae41854b3133b56f4481

# AG18-CASE (R1.35) review, merge confirm on 5b61ac02d9 (diff only, REVIEW.md §6)

Scope: what the merge of origin/main (1624c66b80) into 35d2bf6266 changed, and nothing else (P-277, P-293). Earlier rounds approved 556cc4d543 and then 35d2bf6266.

**Summary: 0 Important, 0 Nit, 0 Pre-existing.**

## What I ran
* `git show --cc 5b61ac02d9`: the only hand-resolved hunk is in `prototype/studio/tests/check_csw3_firm_scope.ts` (census counts).
* For every file the PR changes (merge base 59ed8fbe08 to 35d2bf6266, 19 files), I compared the PR's own diff with the diff from main (1624c66b80) to the merge. The file lists match, and the changed lines match in 18 of the 19 files. The one that differs is `check_csw3_firm_scope.ts`, which is expected.
* The census itself, without a database: `bash tests/fixtures/csw3/csw3-spike.sh census` on 5b61ac02d9 reports 72 files. A small script checked the merged PROVEN and SETS_FIRM lists against that output: 60 PROVEN, 12 SETS_FIRM, nothing extra, nothing out of date, no file on two lists. The full suite needs an isolated copy (`tools/isolated.sh`), so I did not run it. CI runs it.

## Checked and fine
1. **The resolution keeps both sides.** `check_csw3_firm_scope.ts:1260` keeps AG18-CASE's `"case-import-target"` PROVEN entry. `:1274` keeps RQ-03's `"case-clients/open-for-client"` from main. The census counts change from 71 to 72 (`:1294`) and the PROVEN count from 59 to 60 (`:1295`-`:1296`). The history text names both items in merge order (RQ-03 at 71/59, AG18-CASE at 72/60). No other line changed.
2. **`check_case_rq07_case_links.ts` merged on its own and still holds together.** Main added the CS-V1 route-body checks at about line 171, which count `case_link` rows through `count()`. The PR changed the M2 hash of `runtime_case` at about line 184 so that it lists columns by name. The two edits touch different blocks and share no names. The merged file's change against main is exactly the PR's change. Every other PR file is the same as the PR's own diff, so it agrees with main.
3. **The migration order is still right.** Main's newest migration is `20261213010100_shared__qa1076_door_children`. The PR's `20261213050000_cases__ag18_case` is still the newest in the merged tree.
4. **Nothing else changed.** Against main, the merge differs only in the PR's 19 files, and only the census file differs from the PR's own diff, in the resolved lines above.

## Findings
None.

## Verdict
The merge keeps both census entries and changes nothing else. No Important is open.

Reviewer: Approve 5b61ac02d96092c0f5819d9a851fcfe95228b89b
