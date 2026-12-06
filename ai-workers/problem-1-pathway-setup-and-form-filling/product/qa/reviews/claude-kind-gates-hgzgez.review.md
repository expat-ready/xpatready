# Review: claude/kind-gates-hgzgez @ 5af0d46135c1d945c8dc13b1036951f6c45c1262 (CS-W4 part 1, R1.3 Walls between firms)

Round 1, full review against origin/main, by root `REVIEW.md`. **Risky PR** (§5: database schema, migration and permissions), so each Important must be fixed, or resolved with a one-line reason, before Approve.
Scope: the brief as the tech lead narrowed it (Lead 32): "FORCE RLS + one policy per case-side firm table that CS-W3 already wraps; tables still on ALLOW stay listed in the gate's allow file with their row; the cross-firm test as a merge-queue gate."
Journey test: not applicable. This is a schema and permissions row, not a screen, so it has no journey score.

**2 Important, 1 Nit, 1 Pre-existing**

Note: while I was reviewing, the builder pushed 18fdebaff8 (PR body only) and 6518ff2af0 ("breaker M1 … no longer runnable by PUBLIC"). This verdict is for 5af0d46. 6518ff2 is for round 2 (diff only) and is not reviewed here.

## What I checked, and how
* **Suites** (`run-suites.sh --only`, `COPY_PREFIX=rev`):
  * Code identical to 5af0d46 (HEAD was 18fdeba, which only adds the PR body): `check_csw4_walls` 27/27, `check_pf12_walls` 110/110 and `check_csc1_close` 55/55, each exit 0.
  * On 6518ff2 (5af0d46 plus the revoke): `check_csw3_firm_scope` 96/96 and `check_csx1_export` 13/13, exit 0.
* **Rollback is correct.** I built a scratch database from every migration on main, then took snapshots before the migration, after it, and after `rollback.sql` (run with `-1`). For every trigger function I compared the owner, SECURITY DEFINER and search_path, and the before and after-rollback snapshots are identical. For every public table I compared row-level security on/forced, the policy count and the trigger names: also identical. The 36 hard-coded entries in rollback.sql match what the migration changes. One limit: I checked this on a superuser cluster only.
* **The first gate (`0_pf12_firm_first`) against column defaults and fill triggers:** no problem.
  * PostgreSQL applies column defaults before BEFORE triggers run, so the gate sees CS-W2's default (the session's firm).
  * case_at_risk has no default. Its only writer, the at-risk sweep, sets the firm inside `withFirm`.
  * A fill trigger that changed the firm away from the session's firm would be refused by the policy's WITH CHECK anyway.
* **Trigger functions shared with unwalled tables**, now SECURITY DEFINER as xr_wall_reader: these include case_firm_fill, case_filings_firm_keep, case_cases_firm_fixed, runtime_stage_row_current and others, on runtime_case, filing, case_task and more. I found no unwanted behaviour change.
  * Unwalled tables have no policy, so bypassing row-level security changes what these functions see only where they read a table PF-12 already walls. In the converted set that is platform_firm, in case_milestone_check_insert and case_at_risk_check_insert. Both sit on tables that are now gated, so seeing every firm loses no check.
  * None of the 36 functions branches on current_user, session_user or the role.
  * Converting them is also needed: without it, a fill trigger on an unwalled child would read a newly walled parent and get nothing.
* **The 23-table list, file by file.** I scanned api/src for every Prisma model accessor and raw table name of the 23 tables.
  * Outside PROVEN and SETS_FIRM I found only comments and `platform/notifications/store.ts`, which reads case_milestone with `firmId`. That part of the list holds.
  * The static check misses relation reads (Important 2).
  * Background jobs: case-deadlines/reminders and case-deadlines/at-risk are SETS_FIRM (`withFirm`), and the case-number helper `runtime_next_case_number` is called only from runtime.ts (PROVEN).
* **Would the probes catch a missing or open policy?**
  * A policy opened for reads (`USING (true)`) fails 18 checks (the builder's mutation).
  * A missing first gate, or a missing WITH CHECK, fails the shape check.
  * The probes do not cover a path around the wall that does not go through the table itself: Important 1.

## Findings

**1. Important: any firm can read past the new walls by attaching a reader-owned trigger function to its own temporary table.** Bug class: SECURITY DEFINER function runnable by PUBLIC (missing authorisation check). `migration.sql:37-52` (`$readers$`; lines 48-49 make each function SECURITY DEFINER and give it to xr_wall_reader, which has BYPASSRLS).
* **Cause:** the 36 functions keep PUBLIC EXECUTE. xr_app has TEMP on the database, and PostgreSQL checks EXECUTE only at CREATE TRIGGER, not when the trigger fires. `case_firm_fill` reads the table named in its first trigger argument, so the caller chooses which walled table it reads.
* **Reproduced myself**, on a scratch database, as xr_app with firm A set, against one firm-B submission_group row:
  * A direct `select … where id = …` returns 0.
  * `create temp table p1(id uuid, gid uuid, firm_id uuid); create trigger t before insert on p1 for each row execute function public.case_firm_fill('submission_group','gid'); insert into p1(id, gid) values (…, '<firm B row id>')` then fills `firm_id = …4402`: firm B's row exists, and its firm shows.
  * The same function was SECURITY INVOKER on main. So this is new for the 23 tables, and also for PF-12's tables (for example fo_person), because the function now reads them as the reader.
  * The guard functions (c83_*, case_at_risk_check_insert) also work as yes/no tests of whether a walled row exists.
* The breaker found the same thing (M1 in `claude-kind-gates-hgzgez.break-report.md`). I count it once.
* **Fix:** in the `$readers$` loop, `REVOKE EXECUTE … FROM PUBLIC` (keep the migration role), mirrored in rollback.sql. Add a check_csw4_walls probe that xr_app cannot attach a reader function to a temporary table. 6518ff2 appears to do this; round 2 will check it.

**2. Important: the suite's list check does not prove its claim ("none read or written by a file on CS-W3's ALLOW list"). It misses Prisma relation reads, and two ALLOW files do read walled tables that way.** Bug class: test proves nothing (incomplete static check). `tests/check_csw4_walls.ts:48` (`queries` matches only `.model.` accessors and raw SQL), asserted at `:54`.
* `api/src/case-export/exporter.ts:50` includes `milestones` (case_milestone), `:55` includes `subject` (answer_subject), `:66` filters on the `subject` relation (answer_subject), and `:75` includes `record` (filing_record).
* `api/src/sample-validated.ts:80` selects `subject` (answer_subject), and `:85` selects `snapshot` (answer_snapshot) on formInstance.
* Both files are on CS-W3's ALLOW list, so four of the 23 walled tables (case_milestone, answer_subject, answer_snapshot, filing_record) are read by ALLOW files.
* Runtime impact: I found no broken journey today.
  * The exporter runs in the export job's firm scope, and `check_csx1_export` passes 13/13 walled.
  * `copiesWithHash` (sample-validated) is called from sample-case.ts, which is SETS_FIRM. `check_csw3_firm_scope` (W1, DW7) passes 96/96.
  * The `tools/*.ts` scripts that call it connect as the owner (a superuser locally).
* The problem is that the rule this PR rests on (walled = no ALLOW file reads it), the CS-W4.md card, the migration header and the PR body are all false as written, and the gate would not catch a future ALLOW-file include of a walled table. That include would silently come back empty, or throw Prisma's "required relation returned null".
* **Fix:** make `queries` also match relation fields whose type is a walled model, read from `prisma/schema` (an `include`, `select` or relation filter key naming such a field). Then do one of these:
  * (a) Name these two files as firm-scoped readers in the suite, each with the suite that proves it (check_csx1_export; check_csw3_firm_scope W1 and DW7), and correct the claim in the migration header, CS-W4.md and the PR body.
  * (b) Keep those four tables on the allow file.

**3. Nit: the PR body still says "25" in one place.** Bug class: stale count. `qa/reviews/claude-kind-gates-hgzgez.pr-body.md:16`: "now biting on the 25" should be 23.

**4. Pre-existing: PF-12's own reader-owned trigger functions (about 100 on main) also keep PUBLIC EXECUTE.** Bug class: SECURITY DEFINER function runnable by PUBLIC. It is the same channel as finding 1, but on main none of them takes a table name as an argument, so the risk is yes/no tests of whether a row exists. Found by the breaker; this diff did not cause it. It needs a later row, for example revoking PUBLIC on every xr_wall_reader-owned function, plus a check in check_pf12_walls.

## Questions (work this PR leaves out, for the Lead's X-row or register)
* **Invoker triggers on unwalled tables that read newly walled tables.** The `$readers$` loop does not convert these, because they sit on tables that are not forced:
  * `runtime_answer_party` on client_canonical_answer reads answer_subject.
  * `case_decision_check_insert` on case_decision reads filing_record.
  * `case_party_index_on_answer` and `case_party_index_on_participant` call `case_party_index_refresh`, which reads answer_subject and party_profile.

  With a firm set they behave correctly, and I found no writer that runs with no firm set (all writers are PROVEN files in a request). With no firm set, though, `case_party_index_refresh` takes its "NOT FOUND" branch and **deletes** the person's case_party_index row: a silent drop from party search, not an error. I recommend making them reader-owned, with PUBLIC EXECUTE revoked, in the part that walls the next tables, or adding a probe now.
* **person_link_session and demo_message** wait on a person-link.ts fix-up. That is the builder's own question in the PR body, and I agree it is a CS-W3 fix-up row first.
* **The other CS-W4 "Done when" lines** (the write wall on platform-wide tables, and exactly two named exceptions, ExtensionCodeTry and PersonLinkTry) are left to later parts, as the narrowed brief allows. They should be named in the BACKLOG row's hand-over.

Reviewer: Changes 5af0d46135c1d945c8dc13b1036951f6c45c1262

## Round 2: claude/kind-gates-hgzgez @ 0c03b7907b983446d39089bea885dec7afc4be1f (diff only, since 5af0d46135)

**0 Important, 0 Nit, 0 Pre-existing** (nothing new raised; finding 4 stays as recorded in round 1).

Scope: `git diff 5af0d46135..0c03b7907b`, that is migration.sql, rollback.sql, `tests/check_csw4_walls.ts` and the PR body. Journey test: still not applicable (schema and permissions, no screen).

### Round-1 findings
* **1 (Important, the breaker's M1): fixed, at the root cause.** `migration.sql:51-55`: the `$readers$` loop now revokes EXECUTE from PUBLIC on each function it moves and grants it to the migration role.
  * Reproduced my round-1 attack on a scratch database after the migration, as xr_app. `create trigger … execute function public.case_firm_fill('submission_group','gid')` on a temporary table now fails with `permission denied for function public.case_firm_fill`. The guard functions fail the same way (`c83_filing_guard`, `case_at_risk_check_insert`).
  * No reader-owned trigger function on the walled tables is runnable by xr_app.
  * The suite line (`check_csw4_walls.ts:177-192`) runs in both rounds and checks two things: the attach is refused, and no trigger function on a forced table is runnable by xr_app or xr_staff_bypass. Its planted fail (`case_firm_fill` given back to PUBLIC) leaks firm B's firm, as intended.
* **2 (Important): fixed.** `check_csw4_walls.ts:52-73, 87-92`: the check now collects every Prisma relation field whose type is a forced model and finds `field: true` or `field: {` in ALLOW files. The hits must equal `RELATION_READERS` exactly.
  * The hits are exporter (milestones, record, subject), sample-validated (snapshot, subject), and two non-Prisma name clashes: form-library `records` and studio `rounds`. The planted `signSteps` include is named.
  * I scanned the ALLOW files myself for every forced relation field followed by anything other than `true` or `{`, such as a variable `select`. Every hit was a type, a JSON payload key or a value, not a Prisma read.
  * The migration header and the PR body now say that relation reads are allowed only for these named readers. The CS-W4.md card makes no such claim.
* **3 (Nit): fixed.** The PR body now says "now biting on the 23".

### Rollback restores main's grants (risky PR, LR-133)
I built a scratch database from every migration before `20261206010000_shared__csw4_case_walls` (PG 18, 127.0.0.1:54329, xr_studio, a superuser) and took three snapshots: before the migration, after `migration.sql -1`, and after `rollback.sql -1`. For each public function each snapshot records:
* the owner, SECURITY DEFINER and proconfig;
* `aclexplode` of the ACL, where a NULL ACL is shown through its `acldefault`;
* `has_function_privilege` for PUBLIC, xr_app and xr_staff_bypass.

Tables (RLS on/forced, relacl), policies and triggers are in the snapshots too.

Results:
* **Before vs after rollback: identical** on every column except the raw `proacl` text. On main the ACL is NULL (the default); after rollback it is `{xr_studio=X/xr_studio,=X/xr_studio}`, the same grantees and grantors written out. The effective grants are the same.
* `case_review_mark_fill` is owner-only on main and owner-only after rollback.
* **After the migration:** exactly 35 functions lose PUBLIC, xr_app and xr_staff_bypass EXECUTE. The 36th, `case_review_mark_fill`, was already owner-only. Each ends as `xr_wall_reader` (owner) plus the migration role. No other function's effective grant changes.
* Same limit as round 1: checked on a superuser cluster only.

### Suites
`COPY_PREFIX=rv2 run-suites.sh --only "check_csw4_walls.ts check_pf12_walls.ts"` on 0c03b7907b exited 0:
* `check_csw4_walls`: 32 passed, 0 failed.
* `check_pf12_walls`: 110 passed, 0 failed.

The scratch database was dropped.

Reviewer: Approve 0c03b7907b983446d39089bea885dec7afc4be1f

**Verdict: Approve** (no open Important. On this risky PR, Importants 1 and 2 are both fixed and verified above.)

## Fresh reviewer (whole head): claude/kind-gates-hgzgez @ 09ec912d7a7e696a8519f7c5e1c39a5c41b35c57

REVIEW.md §6 fresh reviewer: no earlier round on this PR; whole head against origin/main (`git diff origin/main...09ec912d7a`). **Risky PR** (§5: migration and permissions). Journey test: not applicable. This row changes no screen, so there is no journey to walk and no journey score.

**1 Important, 1 Nit, 0 Pre-existing** (round 1's Pre-existing 4, PF-12's own reader functions runnable by PUBLIC, still stands. It is referred to here, not raised again.)

While I reviewed, the branch moved to 89158b958f and then ecf6b7915b. Both commits change only the PR body and the break report (`git diff --stat 09ec912 HEAD`: no code), so the suite runs below test 09ec912's code.

### What I checked, and how
* **Suites** (`COPY_PREFIX=fr run-suites.sh --only`, each on fresh copies), every run exit 0:
  * Run 1: `check_csw4_walls` 35/35 and `check_pf12_walls` 110/110.
  * Run 2: `check_csw4_walls` 35/35, `check_csw3_firm_scope` 96/96 and `check_csc1_close` 55/55.
  * So the cross-firm suite passed twice, which means four fresh scratch databases.
* **Migration, rollback and EXECUTE revokes, on my own scratch databases.** I built three, all dropped afterwards: every migration before this one (pre); every migration (all); all plus `rollback.sql -1` (rb).
  * For every public function I took a snapshot of: owner, SECURITY DEFINER, proconfig, and `has_function_privilege` for PUBLIC, xr_app, xr_staff_bypass and xr_data. For every public table: RLS on/forced, relacl, its policies (with their USING and WITH CHECK expressions) and its triggers.
  * **pre against rb: identical** (909 lines).
  * **pre against all:** exactly 60 lines change.
    * 23 are tables: forced, `pf12_firm`, `0_pf12_firm_first`.
    * 37 are functions: the 36 trigger functions plus `fo_dup_live_party`. Each is now owned by xr_wall_reader, and PUBLIC, xr_app, xr_staff_bypass and xr_data cannot run it.
    * No other function or table changes.
* **Dynamic SQL in reader-owned functions.** In "all", only three xr_wall_reader-owned functions contain EXECUTE at all: `fo_dup_live_party`, `case_firm_fill` and `case_answers_firm_fill`. xr_app can run none of them. In public, no SECURITY DEFINER function owned by a BYPASSRLS role or a superuser that xr_app can run contains EXECUTE.
* **Ownership.** The policies and gates are PF-12's own, word for word. The trigger functions are reader-owned with the search_path pinned and pg_temp last; `check_pf12_walls`'s `unguarded` also enforces this for every firm table. The migration role keeps EXECUTE, so later migrations can still CREATE TRIGGER with these functions.
* **The probes prove what they claim:**
  * Own row read 1/1 (the wall is not just empty), other firm's row by firm and by id, update and delete with 0 rows, move refused, insert naming the other firm refused, refused with no firm, owner finds both rows untouched, and the shape check. These run in two rounds on fresh databases.
  * If a table had no wall, its append-only triggers would raise on the update and delete probes rather than return 0 rows, so those probes fail too.
  * M1 checks no EXECUTE on any forced table's trigger function, and the attach really is refused. M2 checks no runnable reader-owned dynamic-SQL function. Both have planted fails that leak or name the function.
  * Limit: the M2 line's pattern (Nit 2).
* **The 23-table list.** I scanned every Prisma model accessor of the 23 tables, every raw-SQL file naming them, and every forced relation field outside the three CS-W3 lists.
  * ALLOW: as round 1 and 2 found. Relation reads only in the named `RELATION_READERS`.
  * Raw SQL: only PROVEN or SETS_FIRM files (case-work, case-queue, case-prepare, review-rounds, runtime, case-deadlines/at-risk, …).
  * Platform: `platform/notifications/store.ts:62` reads with `firmId`.
  * One case-side file is on no list: Important 1.

### Findings

**1. Important: the rule the 23 tables rest on is not what the gate checks, and one walled table already has a reader outside it.** Bug class: incomplete static check (test proves less than claimed).
* **The claim.** The PR body ("Which tables"), `challenge.md` point 1 ("`tests/check_csw4_walls.ts` re-checks this rule on every run") and the migration header say this: a table is walled only when every query of it in `api/src` is in a PROVEN or SETS_FIRM file.
* **What is checked.** `tests/check_csw4_walls.ts:76-78` checks only the negative: no **ALLOW** file queries it. A case-side file on none of the three lists is never looked at.
* **Why CS-W3's census does not cover it.** The census (`tests/fixtures/csw3/csw3-spike.sh:89`, `MODELS`) has no pattern for 7 of the 23 models: caseMilestone, caseAtRisk, validatedCopy, readinessPass, reviewCheck, assessmentOverride and assessmentReview. For readiness_pass, review_check, validated_copy and the two assessment tables, its raw-SQL pattern misses them too.
* **Evidence.** `api/src/case-deadlines/milestones.ts:45` (`db.caseMilestone.findMany`, a walled table) is on no CS-W3 list. `csw3-spike.sh census` does not list it, and `check_csw4_walls` passes.
* **Runtime today: safe.** Its only caller is `case-stages.ts:140` (PROVEN, in a request).
* **The risk.** A new job or helper outside the lists that reads one of these walled tables with no firm set would pass both gates. It would then silently read nothing: the failure this row's rule exists to prevent.
* **Fix**, in `theList`, with a planted fail (an unlisted `api/src/zz-planted.ts` reading `caseMilestone` is named):
  * For each forced table, collect every `api/src` file outside `platform/` and `front-office/` that queries it, by model, raw SQL or forced relation field.
  * Require each file to be PROVEN, SETS_FIRM, or on a short named helper list that gives its only callers (`case-deadlines/milestones`: called only from case-stages).
  * Alternatively, add the 7 models to the census `MODELS` and its table pattern, and list `case-deadlines/milestones` in CS-W3.

**2. Nit: the M2 line's dynamic-SQL pattern misses `EXECUTE <variable>`.** Bug class: narrow pattern. `tests/check_csw4_walls.ts:189` and `:194` match `execute\s+(format|'|\$)`. A reader-owned function that builds `q := format(…)` and then runs `EXECUTE q` would not be caught. All three such functions today use `EXECUTE format`, so nothing escapes now. Fix: match `\mexecute\M` and exclude `execute function` / `execute procedure`.

### Questions (left out; for the Lead's X-row or register)
* As in round 1: the invoker triggers on unwalled tables that read newly walled tables; person-link.ts before the two link tables; the rest of the CS-W4 row. Nothing new.

Fresh reviewer: Changes 09ec912d7a7e696a8519f7c5e1c39a5c41b35c57

**Verdict: Changes.** To fix: Important 1. This is a risky PR, so it must be fixed, or resolved with a one-line reason the reviewer accepts, before Approve.

## Fresh reviewer, re-check: claude/kind-gates-hgzgez @ d21663ace7f297a477d3563c5c60bef5ba0b2d82 (diff only, since 09ec912d7a)

Scope: `git diff 09ec912d7a..d21663ace7`. The code change is `tests/check_csw4_walls.ts` alone; the rest is the PR body, challenge.md and the records.

**0 Important, 0 Nit, 0 Pre-existing** (nothing new raised)

* **Important 1: fixed, at the root cause for model and raw-SQL reads.**
  * What the new check does: `theList` now reads every case-side file in `api/src` that git tracks, leaving out `platform/` and `front-office/`. Every file that queries a forced table by model or raw SQL must be on CS-W3's PROVEN or SETS_FIRM list (44 files), or be a named `HELPERS` entry.
  * The one helper: `case-deadlines/milestones`. Every file that imports it must be on its callers list and itself PROVEN or SETS_FIRM.
  * Planted fail: an unlisted `zz-planted-job.ts` that reads `caseMilestone` is named.
  * The challenge.md and PR-body wording now match what is checked.
  * Limit, not blocking: relation reads (`include`/`select`) from unlisted case-side files are not covered. I checked my earlier scan of those files by hand (checklist, programs, workspace, finder, lifecycle, health-verdict, field-draft-items, sources, impact). Every hit was a name clash: a JSON field, a local object, or another model's relation (`configRelease.snapshot`, `combination.forms`). None is a Prisma read of a forced table, so nothing escapes today. It is noted under Questions.
* **Nit 2: fixed.** Both dynamic-SQL lines now match `\mexecute\M` after removing `execute function|procedure`, so `EXECUTE <variable>` is caught. The planted `fo_dup_live_party` line still names exactly that function.
* **Suite:** `COPY_PREFIX=fr2 run-suites.sh --only "check_csw4_walls.ts"` on d21663ace7 exited 0 with 37 passed, 0 failed. That includes both new list lines and both wall rounds, each on a fresh scratch database.
* **Question (left out, for the Lead's register):** extend the case-side reader check to forced relation fields in unlisted case-side files, with a name-clash list as `RELATION_READERS` has for ALLOW.

Fresh reviewer: Approve d21663ace7f297a477d3563c5c60bef5ba0b2d82

**Verdict: Approve** (no open Important. On this risky PR, Important 1 is fixed and verified above.)

## Diff-only re-review, ea1502b575

Scope: `git diff 6c786ad0b9 ea1502b575` only (2 files, +8 −4). Previous head 6c786ad0b9 was approved; this push counts as a round (P-293). Nothing outside the diff is raised.

**0 Important, 0 Nit, 0 Pre-existing**

1. `prototype/studio/prisma/migrations/20261206010000_shared__csw4_case_walls/migration.sql:40,62`: `GRANT CREATE ON SCHEMA public TO xr_wall_reader` before the `$readers$` block and `REVOKE CREATE ON SCHEMA public FROM xr_wall_reader` after it. This fixes the root cause of the CI failure, not just the symptom. PostgreSQL lets a non-superuser hand a function to a new owner only when that owner holds CREATE on the function's schema. On RDS the migration role is not a superuser, so `ALTER FUNCTION runtime_snapshot_frozen() OWNER TO xr_wall_reader` failed. This is the same grant-around pattern as about 40 earlier migrations, among them FO-15b `20261205130010` (lines 45/49) and AS-2c `20261205174000` (lines 66/70).
   * **Can the revoke take away a CREATE the reader already had?** No. PF-8b F4 (`20261121230000_pf8b_f4_reader_create`, line 14) takes CREATE away from the reader for good, and says that every later hand-over grants it first and revokes it after. So on RDS the reader holds no CREATE before line 40, and the end state is the same as before the migration. On a superuser cluster the reader has no CREATE grant of its own (its rights come through role membership, which REVOKE does not touch). So the REVOKE only removes the grant made at line 40.
   * **Does rollback.sql need the same change?** No. It only hands functions from `xr_wall_reader` back to `current_user` (the migration role). The new owner needs CREATE on public, and the migration role has it. The FO-15b and FO-9b rollbacks wrap the grant only where they give a function *to* the reader, which this rollback never does. The checksum is not a concern either: the migration is not on main yet.
2. `prototype/studio/tests/check_csc1s_view.ts:95,103,110-111`: the replica-mode fixture now writes `firm_id` straight into `party`, `submission_group` and `filing_record`. In replica mode the fill triggers do not fire. The values match what the app writes:
   * `submission_group` and `filing_record` take the case's firm, as `case_filings_firm_fill` (`20261126090000_shared__csw2_firm_id:202`) and `case_submission_firm_fill` (`20261201155900_shared__csw2_submission_firm_id:160`) would set it, both through `case_firm_fill('runtime_case', 'case_id')`.
   * `party` takes the case's firm. That is the firm of the session that creates the case's person.
   * `answer_subject` takes its firm from the party through its ALWAYS trigger.
   No check was weakened and no assertion changed. Each row is filled the way the skipped trigger would fill it, so a wall failure would still show.

Local re-run at ea1502b575 (fresh copies, `COPY_PREFIX=rv1`, `run-suites.sh --only "check_pf8b_f5_pg18_grants.ts check_csc1s_view.ts"`): check_pf8b_f5_pg18_grants 14/14 passed, check_csc1s_view 26 passed, 0 failed.

Verdict: Approve

## Round: CS-W3 fix-up (41bcca0387)

Scope (Lead 34: two separate rounds): the CS-W3 fix-up only. That is the app change in `git diff 7abc301b95 41bcca0387 -- api/src/runtime.ts api/src/person-link.ts` (all in ad54a53ac7; 41bcca0387 does not touch `api/`) and the W3 expectation in `tests/check_csw2_cases_3b.ts:239-242`. The DW3.3 hunk in the same file belongs to 41bcca0387's neighbour-suite work, so it is left for the CS-W4 part 1 round. Nothing outside this diff is raised.

**0 Important, 3 Nit, 0 Pre-existing**

Answers to the questions in the brief:
* **Can `whole()` leak existence or change who may do what?** No.
  * In `reach` (`api/src/runtime.ts:185`), `whole` runs only after the 404 test (missing case, another client's case, another firm's case for staff). Another firm's actor still gets 404, never 409.
  * In `reachByLink` (`:201`), it runs after the `!c` 404, and the `/api/link/*` guard has already tied the session to this case.
  * The 409 names no person and no firm, and it reaches only an actor who may already reach the case.
* **The case is read in the right firm.** On `/api/runtime/*` the case door (`features/case-firm-door.ts`) tags every request before `reach` runs: staff get their own firm (and `reach` then requires `c.firmId` to be that firm), a client gets `case_firm_of_case`, and the link routes get the case's firm through the link or session. So `c` is read in the case's own firm. A participant's subject is then missing only when its record names no firm or another firm, which is exactly the state `whole` is meant to refuse.
* **Order of refusals in `send`** (`api/src/person-link.ts:162-167`).
  * Old order: 400 body, then adult, address, demo workspace, replay, then FIRM_CANNOT_SEND.
  * New order: 400 body, FIRM_CANNOT_SEND, the whole-case check, then the rest.
  * I grepped `tests/` for `FIRM_CANNOT_SEND`, "cannot send email yet" and "not all recorded". Only `check_pf19r_case_links.ts:141,152` (DW10 and B3, both with a valid adult and address, still 409 FIRM_CANNOT_SEND) and the W3 line match. No suite depends on the old order.
  * A replay on a B3-broken case is now refused instead of replayed. That is right: such a case sends nothing.
* **`sendingFirm` (and so `enterFirm`) moved before `replay`/`lineOf`.** This is safe.
  * By then `c.firmId` equals the request's firm (see above), and `sendingFirm` has checked it against the key's firm. So `enterFirm` either changes nothing or (on a direct call with no scope) returns at once. It cannot hit its another-firm 404.
  * The later reads (`replay`, `lineOf`, the transaction, `dispatch`) run in the same firm as before.
* **`inFirm` around `get()`** (`api/src/runtime.ts:423`): it uses the same rule as the write at `:364`. With no firm set, it runs as `platformFirm`. Otherwise it runs as `asFirm`, which `:361` has already required to equal `platformFirm` when both are set. It can never run in a firm other than the one the write used.
* **Root cause or symptom.**
  * (1) Opening and (3) the person-link send are root-cause fixes (read in the firm that wrote; check the firm first).
  * (2) `whole()` deliberately guards a data state. The cause is the legacy rows themselves, and they need the Lead's repair. The fix turns the bare 500 into a refusal in words with nothing written, which is the claim made.
* **Suites** at 41bcca0387, fresh copies, `COPY_PREFIX=rv2 run-suites.sh --only "check_pf19r_case_links.ts check_csw2_cases_3b.ts check_csw3_firm_scope.ts"`: exit 0. check_csw2_cases_3b 27/27, check_csw3_firm_scope 96/96, check_pf19r_case_links 21 passed, 0 failed.

Findings:
1. **Nit (read outside its firm, same class as the fix).** `api/src/runtime.ts:315-319`, used at `:321`, `:410` and `:413`: the opening's `replay()` still calls `this.get` outside `inFirm`.
   * When no firm is set (a direct service call; HTTP officer requests always carry a firm from the door), a replay or a lost race now gets `whole()`'s 409 "not all recorded" for a case that is fine, instead of the case.
   * Before this diff it was a 500, so the diff does not make it worse. But the fix's claim "opening reads back in its firm" covers only the fresh path.
   * Fix: work out `platformFirm`/`inFirm` before the first `replay()` and run its `get` inside it.
2. **Nit (comment says more than the code does).** `api/src/person-link.ts:163-164`: "so its people are read as that firm". But `c` was read by `reach` before `sendingFirm` enters the firm, and it is not read again. `whole(c)` is correct only because the door's firm already equals `c.firmId`. Fix: say that, or read `c` again after `sendingFirm` if a path with no firm is ever expected.
3. **Nit (test proves less than its name).** `tests/check_csw2_cases_3b.ts:240-242`: the check says "nothing is written: no new person", but `legacyRel` counts only `party_relationship` rows from the principal. Fix: also check that the case's `case_participant` count (or the workspace's `party` count) is unchanged.

Questions (left out, for the Lead):
* W3 reverses review f-77b72dcf's pass line. Adding a person to a case whose principal has no firm was 201 and is now 409. Because `whole()` sits in `reach`, every reach-based route (case page, stages, team, documents and so on) now refuses such a case, not only adding a person. Please confirm on the demo and production data that no `party`/`answer_subject` row with a null firm is still linked to a live case, or add the repair row. Otherwise those cases stop opening. A related effect: on such a case the quarantine re-upload email (`documents/reupload-ask.ts:49-55`, through `CaseChecklists.typeName` → `reachByLink`) now logs `not-sent`. The savepoint keeps the quarantine itself, so it is not unsafe.

Verdict: Approve

## Round: CS-W4 part 1 (d76ddfeacb)

Diff only: `git diff 6c786ad0b9 d76ddfeacb -- prisma/ tests/`, minus the CS-W3 fix-up files already approved (runtime.ts, person-link.ts, W3 in check_csw2_cases_3b). It is checked against Lead 34's ruling: firm-fill functions stay SECURITY INVOKER with search_path pinned (pg_temp last); integrity guards that must see past the wall run as xr_wall_reader, SECURITY DEFINER, with EXECUTE revoked from PUBLIC. This is a risky PR (schema and migration, permissions; LR-133).

**Summary: 0 Important, 3 Nit, 0 Pre-existing.**

What I checked, and how:
* **The migration on a scratch database.** I applied every migration up to just before 20261206010000 to a fresh database, listed every trigger function on the 23 walled tables (security, owner, proconfig, ACL), then applied migration.sql and then rollback.sql (`-1`).
  * Converted: 21 functions. These are the c76/c82/c83 guards, the append-only and freeze guards, `runtime_stage_row_*`, `filing_form_addition_mark_only`, and `case_milestone_*`/`case_at_risk_*` (their paths `pg_catalog` and `pg_catalog, public` do not match the skip string, so they are converted as intended). Each now runs as the reader, SECURITY DEFINER, pinned, with EXECUTE only for the reader and the migration role.
  * Skipped: exactly CS-W1/CS-W2/CS-S1's 15 functions with the pinned path. `case_review_mark_fill` stays a DEFINER owned by the migration role, owner-only EXECUTE. Before this migration no function on these tables was already owned by the reader, so the skip cannot leave an earlier reader-owned function open to PUBLIC. check_csw4_walls' `open` line would also name one.
* **Rollback.** Its VALUES list is exactly the 21 converted functions, no more and no fewer. After rollback each one has its owner, security and search_path back as before. The ACL changes from NULL (the default) to the explicit `owner=X, PUBLIC=X`, which grants the same rights. CS-W2's functions are untouched in both directions. The CREATE grant around the hand-over matches FO-9b, FO-15b and PF-10b. On this local cluster the reader already has CREATE through membership of `xr_studio`, so only RDS exercises the grant.
* **Could an allow-listed INVOKER function read past the wall?** No.
  * `case_firm_fill` builds its SQL with `format('%I', TG_ARGV[0])`. The table is fixed at CREATE TRIGGER and runs with the caller's rights, so the wall applies.
  * If the parent is unseen, `pf` is NULL. With a firm given, the function raises. With no firm given, it fills NULL, and the policy's WITH CHECK refuses the row. Both fail closed.
  * The `EXISTS … case_id <> NEW.case_id` guards (`case_review_same_case`, etc.) do pass when the parent is another firm's and so unseen. Another firm's parent is refused by the composite `(…, firm_id)` keys (foreign-key checks run past row security). A same-firm parent is always visible. So the INVOKER form loses nothing. check_csw4_walls M1 (attach to a temp table as firm A) proves the read stays inside the wall, and its planted line proves the DEFINER form would leak.
* **PF-12's guard** (`tests/check_pf12_walls.ts:140-143`). A function passes only if it is reader-owned, DEFINER and pinned, or it is on FIRM_FILL_INVOKER with INVOKER and pinned, or on OWN_DEFINER with DEFINER and pinned. The mutation line plants an unlisted INVOKER function and un-pins a listed one, and both are named. The six earlier rows' DW lines are unchanged.
* **Neighbour suites: can a check now pass for the wrong reason?** I read each changed assertion.
  * Same-case lines with a same-firm row, where the CS-W2 trigger is the thing under test: review `cross`/`mv`, submission `cross`/`crossIns`/`mv`/`sc`/the firm_keep line. They now run in firm A but **gained no 42501 alternation**. They still require the CS-W2 trigger's own message (`case_review_same_case`, `case_submission_same_case`/`case_fixed`, `≥ 2`/`≥ 3` counts unchanged).
  * The alternations that were added (`check_csw2_answers.ts:171`, `check_csw2_cases_3b.ts:151`, `check_csw2_review.ts:136`) each name the walled table the gate may answer for. The unwalled rows (`form_instance`, `party`) still need the trigger.
  * `check_csw2_answers.ts:191`: the chain key branch is now unreachable (the INVOKER fill answers first). The three superseded-by keys stay proven at `:154-156` with the fill and guards set aside.
  * `check_csw2_review.ts:136`: the firm_keep behaviour stays proven on all seven tables by the owner-run `kept` loop.
  * The fixture changes (css1, csc1s, the csk1 XActorDoor) set the case's firm the way the API does. XActorDoor acts only on `x-test-door` with `x-actor` and no bearer token, and uses the actor's own staff firm. The no-firm 409 is pinned in words.
* **Suites.** I ran from the problem folder: `COPY_PREFIX=rv3 bash product/tools/run-suites.sh --only "check_csw4_walls.ts check_pf12_walls.ts check_csw2_answers.ts check_csw2_review.ts check_csw2_submission.ts"`. It exited 0:
  * check_csw2_answers 26/26
  * check_csw2_review 27/27
  * check_csw2_submission 24/24
  * check_csw4_walls 37 passed, 0 failed
  * check_pf12_walls 111 passed, 0 failed

  During the run the branch moved to 139b396be9. That commit changes only the PR body and `screens/CS-W4/challenge.md`, with no `prisma/` or `tests/` change, so the result holds for d76ddfeacb's code.

Findings:
1. **Nit (allow-list broader than named; bug class: over-broad allow-list).** `tests/check_pf12_walls.ts:142-143`: the allow-list clause matches `f.proname` only. The query limits the table's schema but not the function's, so a same-named function in another schema attached to a public table would be admitted. Fix: add `f.pronamespace = 'public'::regnamespace` inside the `not (…)` clause.
2. **Nit (probe narrower than the rule; bug class: coverage gap).** `tests/check_csw4_walls.ts:210-211`: the "CS-W2's firm functions still run as the caller" probe matches `^case_(cases_|answers_)?firm_`. That covers 5 of the 14 FIRM_FILL_INVOKER names. If `case_review_same_case`, `case_submission_*`, `case_filings_firm_keep`, `case_party_index_on_profile` or `case_cases_party_firm_fill` were turned into a reader-owned DEFINER, it would pass both this probe and PF-12's guard (which accepts it as a reader function), against Lead 34's rule. Fix: read FIRM_FILL_INVOKER's keys from check_pf12_walls.ts (as this file already reads FIRM_ID_ELSEWHERE) and require each to be INVOKER and not owned by the reader.
3. **Nit (dead branch; bug class: test proves less than its wording).** `tests/check_csw2_answers.ts:171`, `tests/check_csw2_cases_3b.ts:151`: with the wall on, the first gate always answers for `answer_snapshot`, `answer_subject` and `party_profile`. So the `case_cases_firm_fixed` branch never runs for those three tables. The rule still holds: the same function is proven on `form_instance` and `party`, and DW4.4 checks it is attached ALWAYS on each table. But the line no longer shows the trigger itself on those three. Fix: expect the gate per walled table instead of either message, and/or add one owner-run firm change on `answer_subject` that must hit `case_cases_firm_fixed`.

No Important finding, so nothing is open under LR-133.

Verdict: Approve

## Diff-only re-review, b403efae2d

Scope: only `git diff d76ddfeacb b403efae2d -- prototype/studio/`, which changes two test files: `tests/check_pf12_walls.ts` (1 line) and `tests/check_csw4_walls.ts` (4 lines). The rest of the diff is records: the break report, the PR body and `screens/CS-W4/challenge.md`.

Summary: 0 Important, 0 Nit, 2 Pre-existing. Nits 1 and 2 from the round above are fixed, and so are breaker run 4's m3 parts P3 and P4 and m5's wording. Nothing is weakened.

* **Nit 1 (fixed, root cause).** `tests/check_pf12_walls.ts:142`: the allow-list clause now needs `f.pronamespace = 'public'::regnamespace`. So a same-named function in another schema (breaker P4, `evil.case_firm_fill`) is no longer admitted.
* **m3 P3 (fixed for the allow-list branch).** `tests/check_pf12_walls.ts:142`: the clause now needs `'search_path=pg_catalog, public, pg_temp' = any(coalesce(f.proconfig, '{}'))`. That is the exact proconfig element, so `…, pg_temp, evil` no longer matches. Is it strict but not broken? Yes. Each of the 14 FIRM_FILL_INVOKER functions is an INVOKER on a public table, and none is reader-owned, so the first condition at :141 names it. The guard passes 111/111 only because the exact element matches every one of them. If the entry were written differently, those functions would be named and the suite would fail.
* **Nit 2 (fixed, root cause).** `tests/check_csw4_walls.ts:40` reads FIRM_FILL_INVOKER's keys, and `:213` matches `p.proname = any(<those keys>)` instead of the regex `^case_(cases_|answers_)?firm_`. The old regex covered 5 names, and all 5 are on the list, so no coverage is lost. `:215` adds `FILL_INVOKER.length === 14`. That stops a broken parse from leaving an empty `any('{}')`, which would pass the line without checking anything. It fails loudly when the list changes.
* **Parse slices checked.** I ran both slices with node against the file at b403efae2d.
  * `const FIRM_FILL_INVOKER` (offset 4290) to `const OWN_DEFINER` (offset 5020) gives exactly the 14 keys of `check_pf12_walls.ts:45-51`, in order: `case_firm_fill` … `case_answers_firm_fill`. OWN_DEFINER's `case_review_mark_fill` is not among them.
  * `const FIRM_ID_ELSEWHERE` (offset 5149) to `const elsewhere` (offset 9531) gives 30 keys, `audit_event` … `client_group_answer`. That matches a separate count of the non-comment `key: "` entries in lines 53-88. The `//` comment lines do not match, because the regex needs the key at line start or after `{`/`,`.
  * Both start markers appear before their end markers, and each marker occurs once.
* **m5 wording (fixed, symptom: the line now states its limit).** `tests/check_csw4_walls.ts:193`: the update line now says "by a direct statement" and that a cascade from a parent without a wall is not covered. The assertion itself is unchanged. m5 stays open as the breaker's Minor, so it is named rather than hidden.

Pre-existing (outside this diff; not raised as findings, recorded so they are not lost):
1. **Pre-existing (guard looser than the allow-list; bug class: substring match).** `tests/check_pf12_walls.ts:141`: the reader-definer branch still treats a function as guarded on `proconfig::text ~ 'search_path=pg_catalog, public, pg_temp'`. So a reader-owned DEFINER pinned to `…, pg_temp, evil` still passes PF-12. This is the rest of breaker m3, together with P1, P2 and P5. Fix, in a later part: use the same `= any(proconfig)` test at :141.
2. **Pre-existing (scope; bug class: coverage gap).** `tests/check_csw4_walls.ts:212-213`: the INVOKER probe checks only trigger functions attached to the 23 forced tables, as the old regex probe did. A FIRM_FILL_INVOKER function attached only to tables without a wall (for example `case_filings_firm_keep` on the filings tables) and turned into a reader-owned DEFINER would pass this probe and PF-12. Fix, in a later part: drop the `c.relname = any(FORCED)` limit for the FILL_INVOKER test, or check those names in `pg_proc` directly.

Suites: from the problem folder at b403efae2d, I ran `COPY_PREFIX=rv5 bash product/tools/run-suites.sh --only "check_csw4_walls.ts check_pf12_walls.ts"`:
* check_csw4_walls PASS, 37 passed, 0 failed
* check_pf12_walls PASS, 111 passed, 0 failed

No Important finding is open under LR-133 (an Important must be fixed or answered before a risky PR merges).

Verdict: Approve

## Diff-only re-review, b403efae2d..f15fc85878

Scope: only `git diff b403efae2d f15fc85878 -- prototype/studio/`. That is one change, `api/src/runtime.ts:189-197` (`Runtime.whole`). Commit 446c5734e1, which sits between them, changes records only. Suites were not rerun here; the builder runs check_csd1_doors, check_csk1_client, check_csw2_cases_3b, check_pf19r_case_links and check_csw4_walls.

Summary: 0 Important, 0 Nit, 0 Pre-existing. This fixes the root cause of CS-D1 SL3 (sample-solo staff bridged to a sample-firm case user). Before, `whole()` reported hidden people (409) for a case that is not the request firm's case at all. Now another firm's case is "not found", which is what the upload door's own firm check answers.

Checked:
* **A legitimate same-firm request cannot get the new 404.** `currentFirm()` is normalised to lower case by `firmScope` (`platform/firm-scope.ts:19`). `Case.firmId` is `@db.Uuid` (`prisma/schema/cases.prisma:34`) and NOT NULL since CS-W1 part 2a, so Postgres also returns it in lower case. A same-firm comparison therefore cannot fail on letter case. Every caller of whole() takes the request firm from the case or from the actor's own firm:
  * **`reach` (`runtime.ts:178-186`).** For an officer, the case-side door (`features/case-firm-door.ts`) tags staff with `firmIdOfActor`. reach already requires `c.firmId === firmIdOfActor(actor)`, so the new line only repeats a test that has passed. For a client, the door uses the firm of the case in the path (`case_firm_of_case`). Without a case in the path it uses `case_firm_of_client`, and a client with cases in two firms is already refused there (409). PF-25 host routing already refuses another firm's tag (404) at the door.
  * **Case opening (`runtime.ts:321-323`).** The replay's `inFirm` runs `get` → `reach` as `platformFirm`, which is `case_firm_id_of_key(firm.key)`. That is the same lookup as `firmIdOfActor` → `firmIdByKey` (`firms.ts:21-31`), and the case was written with `firmId = firmIdOfActor`. When the opener runs as another firm, `:322` refuses first (403).
  * **`reachByLink`.** The door tags link routes with `case_firm_of_link` or `case_firm_of_link_session`, which is the link's own case's firm.
  * **`person-link.ts:162-168` send().** `reach(..., false)` is followed by `sendingFirm`, whose `enterFirm(firmId)` throws `notInFirm` on a different firm already set (`firm-scope.ts:116`). It also refuses a `c.firmId` that differs from the key's firm (`person-link.ts:87`). So by the time `whole(c)` runs, `currentFirm() === c.firmId`.
  * **Jobs and platform code.** Grep over `api/src/front-office` and `api/src/platform` finds no call to `reach`, `reachByLink` or `whole`, so no `withFirm` job scope reaches this check.
* **The no-firm 409 is kept.** When `asFirm` is undefined, the new line is skipped and the hidden-people 409 answers as before. That is the case Lead 35 pinned in check_csk1_client.
* **No information leak.** The 404 uses reach's own words and status ("No such case.", `runtime.ts:184`), so a case of another firm now looks exactly like a missing case. Before, the 409 told a caller of firm A that the id was a real case whose people were hidden from them. That leaked more, and the change removes it.
* **Wording.** The doc comment says why the 404 comes first and names CS-D1 SL3. The user-facing words are the existing not-found words. The 409 text is unchanged.

Nothing is open under LR-133 (an Important must be fixed or answered before a risky PR merges).

Verdict: Approve

## Diff-only re-review, f15fc85878..467135c5ea (merge of main + person_link exemption)

Scope: (1) the PR's own change, `git diff 9e434ab630 467135c5ea`: one line, `tests/check_csw4_walls.ts:96-98`, which adds `person_link` to the exemption list in `theList()`'s `stillAllowed` check and gives the reason in a comment. (2) The merge 9e434ab630 (origin/main, which brings #5284 CS-W3 part 4 documents). Commits 16a3156d12 and 7862a2f138 change records only.

Summary: 0 Important, 1 Nit, 0 Pre-existing.

Checked:
* **The merge resolved no conflicts in this PR's files.** For each of the 16 PR files under `prototype/studio` (`git diff origin/main...467135c5ea --name-only`), `git diff f15fc85878 9e434ab630 -- <file>` is empty. Main's own diff from the merge base to 9e434ab630^2 is also empty for each file. So the merge left this PR's files alone: no hand resolution, and nothing of main's lands in them. `git show --cc 9e434ab630` shows no combined hunks.
* **The exemption is correct and honest.** I grepped `api/src` for `personLink` / `person_link` at 467135c5ea. The code readers are:
  * `documents/client-link-door.ts:34` and `documents/reupload-ask.ts:39`. #5284 moved both to CS-W3's proven list, so neither is an ALLOW file any more.
  * `person-link.ts` (lines 136, 174, 183, 201-259, 291-450). It is on CS-W3's PROVEN list (`check_csw3_firm_scope.ts:877`, "DW2, DW9, W1").
  * `platform/messages/channels/email/local.ts:3`. This is a comment only.

  No ALLOW file reads `person_link`, so the CI failure on 7862a2f138 is what the check is meant to raise: "the last reader moved, wall it next". Walling it in this PR would widen a risky migration (schema, firm walls) during a merge fix. The open "Question for the tech lead" on this PR covers it: person-link.ts and the two link tables beside it (`person_link_session`, `demo_message`, whose entries say DW2, DW9 and W1 fail with them walled). Nothing proves that every `person_link` read in person-link.ts has a firm set. linkByToken (`:291`) finds the link by token, and the door sets the firm from `case_firm_of_link` (`features/case-firm-door.ts:116`). But no run has walled `person_link` and passed DW2, DW9 and W1. So deferring with a stated reason is the right call, and claiming it is safe to wall now would not be. The new comment does not overclaim: it says "no ALLOW file reads it since #5284" and that walling "waits on the tech lead's answer".
* **The check still bites.** The exemption names one table. Any other table left on the allow file that loses its last ALLOW reader still fails `stillAllowed`. FORCED is unchanged (23), so the migration is unchanged.
* **Suite run.** At the working tree on 467135c5ea, `npx tsx tests/check_csw4_walls.ts` gives 37 passed, 0 failed, including "each case table left on the allow file is still read or written by an ALLOW file". I did not rerun check_csw3_firm_scope, check_pf12_walls or check_csd1_doors. The builder reports 119/119, 111/0 and 36/36 on 9e434ab630 with this change.

Findings:
1. **Nit (bug class: stale record).** `tests/check_pf12_walls.ts:70`: the gate's allow-file reason for `person_link` still says "ALLOW files documents/client-link-door, documents/reupload-ask". Since the merge brought #5284, that is false. This PR wrote the text (main's entry is the bare "case side (CS-W2 links; CS-W4)"), and the new comment at `check_csw4_walls.ts:95` points readers to "their entries". Fix: reword it to the real reason, for example "case side (CS-W2 links; CS-W4): no ALLOW file since #5284; person-link.ts (PROVEN) reads it; walling waits on the tech lead's person-link question". This is a fix to the symptom: the check and the comment are already right.

No Important finding is open under LR-133 (an Important must be fixed or answered before a risky PR merges).

Verdict: Approve

Nit 1 fixed in 31fa45adc9: `git diff 467135c5ea 31fa45adc9 -- prototype/studio` is one line, `tests/check_pf12_walls.ts:70`. The `person_link` reason now says "no ALLOW file since #5284; person-link.ts (PROVEN) reads it; walling waits on the tech lead's person-link question", which matches the code. No other studio change. Approve 31fa45adc9.

## Diff-only re-review, 29b508b599..2ea2797c6a (merge of main, runtime.ts conflict)

Scope: the merge 2ea2797c6a (origin/main d590cf4877, which brings #5289 QA-877 feature usage, CS-106c lead assessment, FO-8-f2 and others). It has one hand-resolved conflict, in `prototype/studio/api/src/runtime.ts`, at the end of case opening.

Summary: 0 Important, 0 Nit, 0 Pre-existing.

Checked:
* **The combined hunk is the only one, and it is right.** `git show --cc 2ea2797c6a` shows one combined hunk, `api/src/runtime.ts:429-434`. Main's `await featureUsed(platformFirm, PLAN_GATED.caseOpen);` is kept, and after it comes this PR's `return { ...(await inFirm(() => this.get(actor, id!))), created: true };` with its CS-W4 comment. Main's old bare `this.get` return is gone. The usage line still runs once, after the transaction and the audit line, and only on a new case (a replay returns earlier, at `:325-330`). That is QA-877's intent. If a later read-back fails, the case already exists, so counting it is correct.
* **No main change is reverted.** `git diff origin/main 2ea2797c6a --stat` lists 21 files. All of them are this PR's: the records, the CS-W4 challenge and row, `person-link.ts`, `runtime.ts`, the csw4 migration and rollback, and the test files. Inside `runtime.ts`, `git diff 29b508b599 2ea2797c6a -- api/src/runtime.ts` shows exactly main's additions: the `offerOf` import, the `featureUsed` import, FO-8-f2's open-offer 409 at `:387-393`, and the usage line.
* **featureUsed works outside inFirm.** `platform/analytics/usage.ts:39` wraps its own insert in `withFirm(firmId, …)`. It writes only `platform_feature_usage`. That table is walled by PF-118's own migration (`20261205213000_shared__pf118_analytics/migration.sql:70-71`), not by this PR, and it is not one of the 23 FORCED tables in `20261206010000_shared__csw4_case_walls/migration.sql:27-32`. The firm it is given is `platformFirm`, the same firm that `inFirm` uses. When a simulated staff member already has a firm set (`asFirm`), `:323` refuses any firm other than `platformFirm`, so the nested `withFirm` sets the same firm. Unbound, or with no firm, it records nothing and never throws (`:24-27`).
* **Main's new code reaches none of the 23 walled tables.** I grepped `git diff 29b508b599 2ea2797c6a -- prototype/studio/api prototype/studio/prisma` for all 23 table names and their Prisma model names (`answerSnapshot` … `validatedCopy`). Neither added nor removed lines match. I read through the main-side code:
  * CS-106c `assessments.ts` (`fromLead`, `lead`, `gridInputs`, `staleOf`) reads `case_client`, `module_event` and `config_release`.
  * The CS-106c migration (`20261205230000`, ordered before this PR's `20261206010000`) adds a column and a trigger on `case_client`. That table is not forced here, so the csw4 migration's trigger-owner loop (`:46-52`, `c.relname IN (…23…)`) does not pick up its new trigger function.
  * FO-8-f2's `offerOf` (`case-clients/prospect-won.ts:170`) reads `module_event`, `case`, `fo_retainer_version`, `config_release` and `platform_staff`. It runs inside the opening transaction, which already runs in the firm.
  * `case-clients/live.ts`, `client-link.bypass.ts`, `case-reports`, `case-tasks` and `client-money/card` touch none of the 23.
* **Suite runs.** I did not rerun them. The builder reports check_qa877_feature_usage, check_csk1_client, check_csw4_walls, check_csw3_firm_scope, check_pf12_walls, check_csw2_cases_3b, check_csd1_doors and check_cs106c_case_scores green locally on 2ea2797c6a.

Findings: none.

No Important finding is open under LR-133 (an Important must be fixed or answered before a risky PR merges).

Verdict: Approve

## Diff-only re-review, 2ea2797c6a..5079b8c54e (review_finding, case_team_member next to wall)

Scope: `git diff 2ea2797c6a 5079b8c54e -- prototype/studio`. Two test files changed: `tests/check_csw4_walls.ts:95-100` gets a NEXT list and its comment, and `tests/check_pf12_walls.ts:74,78` rewords two FIRM_ID_ELSEWHERE reasons. The migration is unchanged (still 23 forced tables).

Summary: 0 Important, 1 Nit, 0 Pre-existing.

Checked:
* **No ALLOW file reads either table.** CS-W3's ALLOW list at this head (`tests/check_csw3_firm_scope.ts:1069-1070`) has 9 files: case-export/exporter, search/party-search, case-count, form-library, health, routes-data, sample-validated, studio and where-used. I grepped all 9 (case-insensitive) for `reviewFinding`, `caseTeamMember`, `review_finding`, `case_team_member` and `team_member`, and got no hits. That also covers the raw SQL in party-search, case-count, form-library, health and where-used. The schema's relation fields that point at the two models are `findings`, `reviewFindingsFirm` and `teamMembersFirm`. None of the 9 files names any of them either. The files that read the tables (`git grep` over `api/src`) include case-reports, case-access and client-money/visibility-adapter. All three are now PROVEN (`check_csw3_firm_scope.ts:1058,1062`). The `platform/reports/dashboards.ts:28` hit is a widget key string, not a read.
* **The reasons are true and claim no more than that.** `check_pf12_walls.ts:74,78` say "no ALLOW file since CS-W3 part 4 (clients and access)". That matches the census above, and the census line at `check_csw3_firm_scope.ts:1077` ("9 after clients and access"). "Walled in a later CS-W4 part" is stated as a plan, not as a wall. Neither table is in the migration's FORCED list, so nothing claims they are walled now. Neither reason says that some other check proves the tables firm-safe.
* **A table that newly loses its last ALLOW reader still fails.** NEXT names exactly the three tables, and the filter (`check_csw4_walls.ts:100`) leaves out only those three plus the five earlier named exceptions. As a probe, I copied the check to the scratchpad with form-library and where-used removed from ALLOW. The line failed with `["pack_work_pin"]` (35 passed, 2 failed; the second failure is form-library's RELATION_READERS entry going stale). The real check passes.
* **Runs (local, 5079b8c54e):** check_csw4_walls 37 passed, 0 failed. check_pf12_walls 111 passed, 0 failed (with `TSX_TSCONFIG_PATH=api/tsconfig.json`; the audit_write_error lines in its log come from its own fixtures). I did not rerun the merge's other suites; the builder reports them green.

Findings:
1. **Nit: a planned wall that no row tracks yet (record gap).** `tests/check_csw4_walls.ts:97-98` and `tests/check_pf12_walls.ts:74,78` say the two tables are "walled in a later CS-W4 part (asked on #5286)". Neither `BACKLOG.md` nor any other file in this repository has a row for that work. The row the comment cites, CS-W4-pl, appears only in this comment. If nobody takes the work, NEXT quietly becomes a permanent exemption. Fix: when the tech lead answers on #5286, name review_finding and case_team_member in the CS-W4-pl row (or in a new row), and cite that row in the NEXT comment. This does not block.

No Important finding is open under LR-133 (an Important must be fixed or answered before a risky PR merges).

Verdict: Approve

## Diff-only re-review, 1c86b2a5fa..33c0ea2740 (merge-queue fixes: finished story, C7.3 tick)

Scope: `git diff 1c86b2a5fa 33c0ea2740 -- prototype/studio`, limited to this PR's own changes. `git show --cc c5d0ef6ffb` (the merge of origin/main) has no combined hunks, so main's files came in unchanged. The PR's own changes are `git diff c5d0ef6ffb 33c0ea2740`: 9 lines added and 1 removed, in `api/src/sample-validated.ts` (3ce20ebadc) and `api/src/case-prepare.ts` (33c0ea2740).

Summary: 0 Important, 1 Nit, 0 Pre-existing.

Checked:
* **Finished story (sample-validated.ts:80-86).** `copiesWithHash` now reads the case's `firmId` from `runtime_case` only when `currentFirm()` is unset. `runtime_case` is not among the csw4 migration's 23 forced tables, so this read works with no firm. The function then runs its reads (case_participant, subject, form_instance) inside `withFirm(firmId)`. The callers:
  * `features/checkpoint/200-finished-story.ts:16` → `storyValidatedFile` → `matchStoryValidated(copiesWithHash)` (`:170`). It runs with no firm, so it now reads as the case's firm. This was the TypeError on `p.subject`.
  * `sample-case.ts:114` → `replaySavedReadBacks` (`:142`). This caller is on SETS_FIRM and already runs as the Sample firm. With the firm set, the new branch is skipped, so its behaviour is unchanged.
  * Only the reads are wrapped. The upload door call (`forms.validated`) inside `replaySavedReadBacks` still runs in the caller's context, so the firm never widens past the lookup.
  * An empty-firm request cannot reach this through an HTTP route. `copiesWithHash` has no route caller; it is used only by the two demo loaders and check_qa285.
  * The fix belongs here rather than in the caller. Here it covers both callers with a single lookup, and a call that already has a firm is left alone.
* **CS-W3 census (Walls between firms, census of case-table queries).** The census at `tests/check_csw3_firm_scope.ts:1075-1081` checks four things: list membership, counts (ALLOW 9 / PROVEN 51 / SETS_FIRM 9), that PROVEN files have no start-up, timer or queue entry, and that SETS_FIRM files contain `withFirm(`. Nothing forbids a file on ALLOW from calling `withFirm`. The builder reports the census at 141/141.
* **check_qa285 still passes.** Its `fakeDb().case.findUnique` returns no `firmId`, so the new branch falls through to the unscoped read. Local run at 33c0ea2740 (`TSX_TSCONFIG_PATH=api/tsconfig.json`): 15/15 passed.
* **C7.3 tick (case-prepare.ts:876).** `mayReach(actor, "officer")` now runs before the `filing_item` read. It is a pure function with no database access, and `Runtime.reach` (`runtime.ts:181`) calls the same function again later, so the words and statuses come from one place. Outcomes for the three callers (`sheet`, and the tick on and off at `:792,819,848`):
  * **Configuration author (no firm):** 403 "… works on configuration, not on cases." Before this fix it was 404, because the wall hid the item. That 404 was the C7.3-20/24 failure.
  * **Client:** 403 "Only the case officer can do this.", the same words `reach` gave on main. A client request may carry no firm, which could otherwise have turned this into a 404 under the walls; it no longer can.
  * **Officer of another firm:** passes `mayReach`. The walled read in the request's own firm finds no item, so the answer is 404 "No such item." No 403 leaks, and the outcome is unchanged from 1c86b2a5fa.
  * **Officer of the case's firm:** unchanged.
  * **Item that does not exist:** a non-officer now gets 403 instead of 404. This tells them nothing about any item, and it matches reach's own order (duty first, then the row).
* **Runs.** I reran only check_qa285. The builder reports check_c102_paper_readback 8/0, check_c102_finished_story_refusals 20/0, check_csw3_firm_scope 141/141, check_csw4_walls 37/0, the C7.3 packs 15/15, 15/15 and 19/19, and the C10.2 pack 14/14. check_pf117_deactivate_handover fails the same way on origin/main, so that failure does not come from this PR.

Findings:
1. **Nit: the walls check still says sample-validated runs only as the Sample firm (stale justification).** `tests/check_csw4_walls.ts:68` still says `sample-validated` is "called only from sample-case (SETS_FIRM), inside its withFirm as the Sample firm". The migration header (`20261206010000_shared__csw4_case_walls/migration.sql:7`) says the same. That wrong premise is how the finished-story path (`200-finished-story.ts:16`, with no firm) slipped through, and the new comment at `sample-validated.ts:81-82` now contradicts it. sample-validated also names `withFirm` itself, so it now behaves like a SETS_FIRM file sitting on ALLOW. Fix: reword the `:68` reason to "sets the case's firm itself when none is set (copiesWithHash); callers sample-case and checkpoint 200-finished-story". When CS-W3 part 4 next takes files off ALLOW, move sample-validated from ALLOW to SETS_FIRM (the counts become 8 and 10). Fixing that comment fixes the root cause; the code change fixes the symptom. This does not block.

No Important finding is open under LR-133 (an Important must be fixed or answered before a risky PR merges).

Verdict: Approve

Nit 1 fixed in bd6b343e87: Approve bd6b343e87. The diff 33c0ea2740..bd6b343e87 in prototype/studio changes one line, the sample-validated reason at `tests/check_csw4_walls.ts:68`. It now names both callers and the firm each one reads in, and that matches `sample-validated.ts:80-86`. The check's fields and logic are unchanged (builder: 37/0). The same claim in the migration header (`migration.sql:7`) is left alone on purpose, so that the Lead's read of the migration still holds, and goes to the Lead. Moving sample-validated from ALLOW to SETS_FIRM stays with CS-W3 part 4.

## Round 14 (diff-only: merge cda0fbbe17 + re-stamp c74c4ab2ea)

Scope: two commits on top of the approved code head bd6b343e87 (its records-only successor is dfa68643da). For the merge I read `git show --remerge-diff cda0fbbe17`; its only conflict is the import line in `api/src/sample-validated.ts`. I also read `git diff 'cda0fbbe17^1' cda0fbbe17` (what main brought in) for its api/src, prisma and tests changes. For the re-stamp I read `git show c74c4ab2ea`.

Summary: 1 Important, 2 Nit, 0 Pre-existing.

Checked:
* **The conflict (sample-validated.ts).** The resolution keeps the branch's import, `currentFirm, withFirm`, and adds main's comment. Apart from that line, the merged file matches main's `storyValidatedFile` and the branch's `copiesWithHash` exactly.
* **The two firm reads coexist correctly.**
  * `storyValidatedFile` (`:169-175`) looks up the firm with `case_lookup.case_firm_of_case` and calls `copiesWithHash` inside `withFirm`. Inside that call `currentFirm()` is set, so `copiesWithHash` (`:83`) skips its own `runtime_case` read. There is no second lookup.
  * Both reads take `runtime_case.firm_id` for the same case id, so they cannot pick different firms.
  * An unknown case gives `[]` from main's guard. Before the merge it gave an unscoped read of nothing. Same outcome.
  * `replaySavedReadBacks`, called from `sample-case.ts:114` inside sample-case's own `withFirm`, is unchanged.
  * No other caller of `copiesWithHash`, `replaySavedReadBacks` or `storyValidatedFile` exists in api/src.
* **Main's new code against the 23 forced tables.** I grepped every added line under api/src for each forced table, by Prisma model name and by SQL name. The one hit is `fo_assessment_override` (front-office), which is a different table from `assessment_override`. Main's other new reads are msg_mailbox, platform_staff, platform_analytics_snapshot, audit_event, runtime_case/case_client (client-identity/stream.ts, filtered by firm) and fo_*. So no new code reads a forced table without a firm.
* **CS-W3 census lists.** The merge result's `tests/check_csw3_firm_scope.ts` is main's file byte for byte, because the branch never changed it. Main moved six files off ALLOW and left ALLOW at 4: search/party-search, form-library, health, where-used. sample-validated is now on SETS_FIRM, with main's reason (case_firm_of_case). It contains `withFirm(`, so it meets the SETS_FIRM rule. The branch's extra fallback at `:83` does not change that.
* **Walls lists.** `tests/check_pf12_walls.ts` at c74c4ab2ea: 111 passed, 0 failed (local, `--tsconfig api/tsconfig.json`). `tests/check_csw4_walls.ts` at c74c4ab2ea: **35 passed, 2 failed** (see Important 1). Both rounds of database probes and every planted fail still pass. Only two list checks fail, and both fail because main shrank ALLOW. check_csw3_firm_scope needs a running API on :4496, so I did not run it; its census lines are main's own.
* **Re-stamp (c74c4ab2ea).**
  * The migration moves unchanged; only `rollback.sql` changes, in one line, its own name.
  * The references in `check_csw4_walls.ts` (WALLS and the header), `check_pf12_walls.ts`, `MODULE.cases.rows/CS-W4.md` and `screens/CS-W4/challenge.md` now use `20261206094900`.
  * `python3 …/product/tools/migration-slots.py check origin/main..HEAD` passes: "1 new migration(s) against main's newest 20261206050000 (20261206094900_shared__csw4_case_walls)".
  * `git grep 20261206010000` still finds the old name in the review, break-report and pr-body records. Review and break-report are history; the pr-body is not (see Nit 2).

Findings:
1. **Important: the merge breaks two of check_csw4_walls' list checks. This is a semantic conflict with main's CS-W3 part 4 "export and Studio" step.** Main took case-export/exporter, case-reports, case-count, routes-data, sample-validated and studio off ALLOW. The check is built to trip in exactly that case, and it now fails:
   * `:101` "each case table left on the allow file is still read or written by an ALLOW file". The following 16 tables no longer have any ALLOW reader: case_decision, case_stage, case_note, filing, filing_applicant, assessment, filing_change, filing_person_record, filing_record_correction, case_participant, case_task, party_relationship, case_document, client_canonical_answer, client_fact_record, client_group_answer.
   * `:119-120` (review r1 Important 2). RELATION_READERS still lists case-export/exporter, sample-validated and studio. Of these files only form-library is still on ALLOW, so the hits are `{form-library: [records]}` and the list wants four entries.

   CI runs this suite, so the PR cannot go green as it stands. Fix:
   * Remove the three entries for files that are no longer on ALLOW from RELATION_READERS (`:67-70`).
   * Decide what happens to the 16 tables. The check's own rule is "when the last one moves, it is walled next". Either wall them here, which adds scope and needs a call from the Lead, or add them to `NEXT` (`:98`) with a backlog row that names them (the same record gap as the earlier Nit on review_finding and case_team_member).
   * Rerun check_csw4_walls to 37/0 and check_csw3_firm_scope.
2. **Nit: the PR body record still names the old migration.** `product/qa/reviews/claude-kind-gates-hgzgez.pr-body.md:1` still says `20261206010000_shared__csw4_case_walls`, and this file feeds the live PR body. Fix: update it to `20261206094900` and push the body again. This does not block.
3. **Nit: `copiesWithHash`'s fallback is now redundant and depends on `runtime_case` staying unwalled.**
   * Since the merge, both callers reach `copiesWithHash` with a firm already set: sample-case through its withFirm, the finished story through main's case_firm_of_case. So the fallback at `sample-validated.ts:83` never runs in the product.
   * It reads `db.case.findUnique` with no firm set. That works only while `runtime_case` is not forced. The CS-W3 spike fixture (`tests/fixtures/csw3/csw3-spike-walls.sql`) already forces runtime_case, and under it this read returns null and falls through to an unscoped read of nothing.
   * Fix, when convenient: use `case_lookup.case_firm_of_case` as main does, or drop the fallback and keep main's single lookup. This does not block.

Important 1 is open. Under LR-133 it must be fixed or answered before this risky PR merges.

Verdict: Request changes

## Round 15 (diff-only: 325d335fb6 + c1e00bc796, round 14's fixes)

Scope: `git diff c74c4ab2ea c1e00bc796`. Five files changed: `tests/check_csw4_walls.ts` (NEXT and RELATION_READERS), `tests/check_pf12_walls.ts` (16 reasons), `api/src/sample-validated.ts` (back to main's), the pr-body record, and round 14 in this file.

Summary: 0 Important, 3 Nit, 1 Pre-existing.

Checked:
* **Important 1 is fixed: the 16 tables have no ALLOW reader.** CS-W3's ALLOW list at HEAD (`tests/check_csw3_firm_scope.ts:1222`) has 4 files: search/party-search, form-library, health and where-used. I ran the check's own matcher (Prisma model `.model.` or raw SQL naming the table) over those 4 files for every key of FIRM_ID_ELSEWHERE, in a scratch copy of its logic. Results:
  * ALLOW readers remain for runtime_case (party-search, form-library, where-used), case_client, case_party_index and party (party-search), pack_work_pin (form-library, where-used) and form_instance (health).
  * Every other key has no reader. These are the 16 named in the diff, the three earlier NEXT tables, and the five named exceptions (audit_event, module_event, case_client_counter, person_link_session, demo_message).
  * So NEXT gains exactly the 16 tables that lost their last reader. No table that still has an ALLOW reader went onto NEXT, so nothing was wrongly dropped.
  * A looser case-insensitive name search found only comment or word hits (for example "filing" in where-used, which is not a query).
  * None of the 16 is among the migration's 23 forced tables, so nothing claims they are walled now.
* **Reasons (check_pf12_walls.ts:62-88).** Each of the 16 now says "no ALLOW file since CS-W3 part 4 (export and Studio); walled in a later CS-W4 part". This matches the census and main's line at `check_csw3_firm_scope.ts:1229` ("4 after export and Studio"). It states a plan, not a wall.
* **RELATION_READERS (check_csw4_walls.ts:66-68).** It keeps only form-library. case-export/exporter, sample-validated and studio are gone, and none of the three is on ALLOW at HEAD.
* **The check still trips.** The filter (`:100`) leaves out only the named exceptions and NEXT, so a table that newly loses its last ALLOW reader still fails, as in the earlier probe.
* **Nit 2 is fixed: sample-validated.ts is main's file.** `git diff origin/main HEAD -- api/src/sample-validated.ts` is empty (origin/main a7b27b9e07), and so is the diff against the merge base.
  * `storyValidatedFile` (`:163-168`) reads the case's firm with case_firm_of_case and calls `copiesWithHash` inside `withFirm`.
  * sample-case calls `replaySavedReadBacks` inside its own withFirm.
  * check_qa285's fakeDb never relied on the fallback; on main it falls through to plain reads.
  * No caller in api/src or tests relies on the dropped fallback. Main's census line "copiesWithHash with no firm set finds no copy" (`check_csw3_firm_scope.ts:818`) now holds again.
* **Nit 1 is fixed.** The pr-body record names `20261206094900_shared__csw4_case_walls` and no longer names 20261206010000. I did not read the live PR body (no GitHub read in this run).
* **Runs (local, c1e00bc796).** check_csw4_walls: 37 passed, 0 failed. I did not rerun the others. The builder reports check_pf12_walls 111/0 on 325d335fb6. The revert does not touch either walls test.

Findings:
1. **Nit: the Mac-only tools read walled tables with no firm. This PR's walls cause it; main does not have it.**
   * `tools/record-validated-samples.ts:30-31`, `tools/finished-story-paper-copy.ts:15` and `tools/xfa-writer-trial.ts:130` call `copiesWithHash` through `new Db()`. That pool connects as xr_app (`core.ts:39`), with no firm set.
   * `copiesWithHash` selects `snapshot` (answer_snapshot), and record-validated-samples also reads `db.validatedCopy` (validated_copy). Both tables are among this PR's 23 forced tables. With no firm, both read nothing.
   * As a result, record-validated-samples finds no passed read-back and records nothing, and any `familyHash` it computed would come from empty facts.
   * The other two tools use only `path` (form_instance, which is not forced), so they still work.
   * On main the case tables are not walled, so main does not have this problem. The fallback that was dropped covered only the snapshot half, never the validatedCopy read, so the revert does not make this worse in any way that matters.
   * Fix, when convenient: each tool reads `firmId` with its `db.case.findFirst` (runtime_case is not forced) and runs its body inside `withFirm(firmId, …)`. CI does not run these tools. This does not block.
2. **Nit: no backlog row names the 16 tables (record gap, the same as the earlier Nit).** `check_csw4_walls.ts:93-96` cites only #5286 for them. The CS-W4-pl row (`BACKLOG.md:939`) and its "Also" cover person_link, review_finding and case_team_member, not these 16. If nobody takes the work, NEXT quietly becomes a permanent exemption for most of the case side. Fix: the tech lead adds the 16 to CS-W4-pl or to a new CS-W4 row, and the NEXT comment cites that row. This does not block.
3. **Nit: one reason still names a file that is no longer on ALLOW.** `check_pf12_walls.ts:85` says form_instance has "ALLOW files health, sample-validated". sample-validated is on SETS_FIRM since main's export and Studio step. Fix: "ALLOW file health". This does not block.

Pre-existing (not from this diff): the reasons for runtime_case (`:60`), case_client (`:61`) and party (`:81`) still name files that earlier CS-W3 part 4 steps took off ALLOW (case-access, case-count, case-reports, case-export/exporter, case-clients/*, client-money/*, documents/keep-period). Each table still has a real ALLOW reader (party-search and others), so the gate is right. Only the words are stale. Refresh them with the next CS-W4 part.

No Important finding is open under LR-133 (an Important must be fixed or answered before a risky PR merges).

Verdict: Approve
