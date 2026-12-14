# Fresh review: SA1B-KEYDATES, PR #6741 (REVIEW.md §6, fresh reviewer)

Head reviewed: `98921e27c9eda476db7232158b05636791822c30`, the whole diff `git diff origin/main...98921e27c9` (13 files; code in `prototype/studio`: `contracts/milestones.ts`, `api/src/case-deadlines/milestones.ts`, `api/src/case-deadlines/reminders.ts`, `api/src/features/case-milestones.ts`, `api/src/features/case-status-expiry.ts`, `web/src/runtime/milestones.tsx`, `tests/check_sa1b_keydates.ts`, two MODULE row files). This is a fresh context with no earlier round on the PR. The earlier review's verdicts were not used.

**1 Important, 2 Nit, 0 Pre-existing**

## What I ran (13 Dec, from `prototype/`, Postgres 127.0.0.1:54329)
* `npx tsx --tsconfig studio/api/tsconfig.json studio/tests/check_sa1b_keydates.ts`: **22/22 passed, exit 0** (K0-K10, each with a pass and a fail line).
* `... studio/tests/check_csdl3_milestones.ts`: **43/43 passed**.
* `python3 -I product/tools/utc-day-check.py origin/main`: `ok utc-day ... (origin/main..HEAD)`, exit 0.
* `git diff --stat origin/main...98921e27c9 -- '*check_csdl3*' '*j_77*'`: empty, so those files are unchanged. I did not rerun the browser suite or walk j_77. The PR body records 22/22 and 76/76 on isolated copies.
* Requirement check: SA-01B v2.8 line 4232 (rule 5's example: 14 Jan 2027 gives 15 Dec, 30 Dec, 7 Jan and 12 Jan, and a closed day moves to the open day before) and line 4236 (rule 4: "Staff reminders for a `STATUS` date: 30, 15, 7 and 2 days before"). K1 and K3 match these. The offsets are labelled Sample with their source (`contracts/milestones.ts` STATUS_REMINDER_DAYS), so P-170 (values from official sources or labelled Sample) is met.

## Done when, line by line
| Line | Proved by | Holds |
|---|---|---|
| A date makes one milestone and its reminders | K1 pass/fail, K2 | yes |
| Past date 422 | K4 (in the firm's zone, at 23:30 Toronto while UTC is the next day) | yes |
| Refusal makes none | K5 (outcome check; a mutation is reported in the PR) | yes |
| Other firm 404 | K6 (another firm's case, and another firm's decision named on the firm's own case) | yes |
| check_csdl3_milestones*.ts and j_77 unchanged | diff --stat empty; 43/43 rerun | yes |

## Findings

### 1. Important: one status expiry per case blocks the second person's status date (wrong uniqueness scope; logic error)
`api/src/features/case-status-expiry.ts:59-60`: the "already open" check looks for any open `status_expiry` step on the **case** and answers 409 `STATUS_EXPIRY_EXISTS`.

A case holds **one filing per person**. Each filing has its own `subjectId` (`prisma/schema/filings.prisma:57`). The tests depend on this: `check_c82_filing_record_api.ts:34` ("one filing per person"), `check_bk13_zero_code_run.ts:207` (Work permit, Study permit and Visitor visa on one case) and `check_vv_prepare_store_api.ts:64`. Each filing gets its own decision (`case_decision.filing_id`). This route already reads the filing's latest decision per filing (line 51 and the `later` count). SA-1B-233 treats status dates as **person** dates. Its own example is "Client B's work permit expires Thu 14 Jan 2027" (SA-01B v2.8 line 4232), and rule 4 says "person `STATUS` dates only".

This breaks on a family case. Client A's work permit and Client B's open work permit are both approved. Staff record Client A's expiry. Then Client B's expiry is refused with "Cancel it with a reason first". The only way forward is to cancel Client A's valid status date, which also cancels Client A's reminders (K8 shows a cancel stops them). So a person's status reminders can be lost through the route's own instructions. The step also records no decision, filing or person, so the panel cannot say whose status it is.

No test covers two approved filings on one case, so 22/22 does not catch this.

Fix: scope the one-open rule to the decision's filing (or its subject), not to the case. Store the filing or decision id on the step so the check, and the panel's words, can name the person. The PR's Question 3 already proposes storing the decision id. Add a K-line with two approved filings: the second filing's expiry is accepted, and a second expiry on the same filing is 409. If the tech lead keeps a case-wide limit for now, the PR should say so with a one-line reason and a follow-up row (REVIEW.md §5 lets a reason resolve this).

### 2. Nit: the panel's intro still promises working-day reminders for every step (wording)
`web/src/runtime/milestones.tsx:105` says "What IRCC asked for, with the due date on its letter. Reminders are planned 7 and 2 working days before, and on the last working day by the due date." A status expiry is now listed in the same panel with 30, 15, 7 and 2 calendar-day reminders, and it is not something IRCC asked for. Each row's own words are right (K9). Fix: one clause in the intro, for example "a status expiry reminds 30, 15, 7 and 2 days before", or take the timings out of the intro.

### 3. Nit: the key parameter of `milestoneRemindersOf` is optional (an easy mistake for later callers)
`api/src/case-deadlines/milestones.ts:30` declares `key?: string`. If a future caller leaves out the key, it plans working-day reminders for a status expiry. On the cancel paths (`reminders.ts:116`, `:134`), the job keys would then not match, so the real reminders would stay armed after a cancel or a close. All five current callers pass the key, and K8 and K10 prove the cancel paths. Fix: make `key` required.

## Checked and found sound
* The write runs in one transaction under the case's `FOR UPDATE` lock (`caseOf(..., true)`). The idempotency replay and the fingerprint (with a different key: 409) are checked under that lock. Two record requests at once cannot both pass the "already open" check.
* Firm scope: the case is read by `firm_key`, and the decision by `caseId` plus `firmId`. Another firm gets 404 and nothing is written (K6).
* The audit line and the event carry ids and codes only, never the letter's reference (K8 fail line, DW7).
* The reminder sweep, the stale-job check, the cancel on close, and the cancel of a step all plan with the step's key. So a status expiry's jobs are found again by the same key (K2, K8, K10). Other steps keep CS-DL3's 7/2/0 working days (K9 fail line, CS-DL3 43/43).
* `countBack(daysBefore(due, n), 0, cal)` moves a closed-day point earlier, never later (K3).
* The new controller takes the same `@CaseRead()` and `@PermissionKeys("agent/case:edit")` as `CaseMilestonesController`. The generic record route still refuses `status_expiry` (K0 fail).
* The LR-138 UTC-day rule: the `utc-day:` comment at `milestones.ts:25` is accurate. That line is arithmetic on a stored YYYY-MM-DD date, not today's date.
* §9 judgement rules: nothing touched (no account or key, no founder-facing text beyond the PR body, organised folders).

## Journey test (reviewer role)
Score: **not applicable** for this head. The PR is API only: there is no screen to record a status expiry, and the demo shows nothing new. The only change people can see is the reminder words on the case's government-steps panel, which K9 covers and which the builder's `check_csdl3_milestones_browser.ts` (22/22) and walk j_77 (76/76) cover in the browser. A journey score belongs to the screens row that adds the Decision panel entry.

## Questions (left-out work, P-582, for the tech lead's rows)
1. The row's lane says "runtime + screens", but this PR is API only. The screen (recording the date from the case's Decision panel) needs its own row. The PR body names it but has no row id.
2. The PR's Questions 1-4 (watching after close plus the 90-day point, Sample offsets, a correction after recording, an inactive filing) stay open as follow-up rows. Finding 1's fix overlaps with Question 3 (storing the decision id on the step).

Fresh reviewer: Changes 98921e27c9eda476db7232158b05636791822c30

---

# Round 2 (diff only, REVIEW.md §6 and P-277): 98921e27c9..2d1527721d

Read only `git diff 98921e27c9eda476db7232158b05636791822c30..2d1527721d6390d071e0abab71e2d85e4c5f528f`. This PR now adds a migration, so it is a **risky PR** (REVIEW.md §5).

**1 Important, 0 Nit, 0 Pre-existing** (new in this diff; round 1's three findings are fixed)

## What I ran (13 Dec, Postgres 127.0.0.1:54329, head 2d1527721d)
* `check_sa1b_keydates.ts`: **26/26 passed** (K11 and K12 new).
* `check_csdl3_milestones.ts`: **43/43 passed**. `check_csc1_close.ts`: **55 passed, 0 failed**.
* Rollback text: the two function bodies in `rollback.sql` match `20261120170000_csdl3_case_milestone/migration.sql` word for word. The only difference is `CREATE OR REPLACE` in place of `CREATE`.
* Round trip on a scratch database. I applied every migration up to this one, saved `pg_get_functiondef` of the two functions, applied this migration and its rollback, and compared. The rollback ran, the column was gone, and the migration applied again. **The functions were not back to their state before the migration** (see R2-1).
* `check_pf12_walls.ts`: **110 passed, 1 failed, exit 1**. This check is not in the PR body's list.

## Round 1 findings
| # | Status | Evidence |
|---|---|---|
| 1 Important (one status expiry per case) | **Fixed, root cause** | `case-status-expiry.ts:61-63`: the open check is now per filing, through the decision ids of the decision's filing, under the case row's lock. `decision_id` is stored on the step. A partial unique index allows one open step per decision. K11 pass: two filings give two open steps. K11 fail: a second expiry on the same filing, even from a corrected decision row, is 409. |
| 2 Nit (panel intro) | Fixed | `milestones.tsx:105` now names the status expiry's 30, 15, 7 and 2 days. |
| 3 Nit (optional key) | Fixed | `milestones.ts:30`: `key: string` is required now. |

## New in this diff

### R2-1. Important: the migration removes CS-W4's wall settings from CS-DL3's two trigger functions (security setting silently reverted; migration)
Where: `prisma/migrations/20261213050000_cases__sa1b_keydates_decision/migration.sql:30-61`, and the same in `rollback.sql:3-27`.

What goes wrong:
* `CREATE OR REPLACE FUNCTION` replaces every property of a function, not only its body. CS-W4's walls migration (`20261206094900_shared__csw4_case_walls/migration.sql:57-58`) had set `case_milestone_refuse_change` and `case_milestone_check_insert` to `SECURITY DEFINER`, owner `xr_wall_reader`, with `SET search_path = pg_catalog, public, pg_temp`. That is so that, with `case_milestone` walled (FORCE row-level security), their checks across tables see every firm's rows.
* After this migration both functions run as the caller (`SECURITY INVOKER`). Their search_path becomes `pg_catalog, public` and `pg_catalog` (pg_temp is no longer pinned last).
* Before/after from my round trip. Before this migration: `SECURITY DEFINER` / `SET search_path TO 'pg_catalog', 'public', 'pg_temp'`. After it and its rollback: no `SECURITY DEFINER`, and `SET search_path TO 'pg_catalog', 'public'` and `'pg_catalog'`.
* The repository's own guard catches it. `check_pf12_walls.ts` fails "PF-12 guard pass: … every trigger function on a firm table runs as xr_wall_reader or is on the named allow-list" with `["case_milestone trigger function case_milestone_check_insert","case_milestone trigger function case_milestone_refuse_change"]`.
* The new insert check reads `case_decision` across tables, and now does so as the caller. That is the very case the definer setting exists for.
* The function stays owned by `xr_wall_reader`. So on a migration role that is not a superuser (RDS, as CS-W4's own comment at line 47 warns), `CREATE OR REPLACE` by a role that is not the owner is refused, and the migration would fail to apply there.
* The rollback has the same fault. "Word for word CS-DL3" is the wrong target, because the state before this migration is CS-DL3's text plus CS-W4's settings.

Fix:
* Put CS-W4's settings back in both files. Either write the functions with `SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp`, or follow each `CREATE OR REPLACE` with CS-W4's `ALTER FUNCTION … SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp`. Then check that the owner `xr_wall_reader` and the EXECUTE grants are kept, as CS-W4's loop sets them.
* Make sure the migration role is allowed to replace a function owned by `xr_wall_reader` (CS-W4's pattern, or ALTER instead of replace where you can).
* Prove it: `check_pf12_walls.ts` exits 0. Add a K12 line comparing `prosecdef`, owner and `proconfig` of both functions before the migration and after migration plus rollback. Add `check_pf12_walls.ts` to the PR's suite list.

Not a finding: the column without a foreign key (with its reason, CS-C1 DW7), the CHECK constraint, the partial unique index, and the extra check in the insert trigger are sound. K12 fail proves each refusal.

## Verdict
Round 1's findings are all fixed. R2-1 is a new Important inside this diff on a risky (migration) PR, and it is still open after round 2. Under REVIEW.md §6 that is a **Block**, and the tech lead decides: fix in a round 3 with `Lead allows round 3:`, or a fresh reviewer.

Fresh reviewer: Block 2d1527721d6390d071e0abab71e2d85e4c5f528f

---

## Round 3 (diff 2d1527721d..03bb1e4e36)

A fresh reviewer, diff only (REVIEW.md §6, P-277). I read only `git diff 2d1527721d6390d071e0abab71e2d85e4c5f528f 03bb1e4e36cea083874e1cea075e20f5e2f39fd5` (the code paths under `prototype/studio`). It is still a **risky PR** (a migration, REVIEW.md §5).

**0 Important, 2 Nit, 0 Pre-existing**

### What I ran (13 Dec, Postgres 127.0.0.1:54329, head 03bb1e4e36)
* `check_sa1b_keydates.ts`: **28/28 passed**, exit 0. The new K4 fail line and the second K12 pass line are included.
* `check_pf12_walls.ts`: **111 passed, 0 failed**, exit 0. At 2d1527721d it was 110 passed and 1 failed.
* `check_csdl3_milestones.ts`: **43/43 passed**, exit 0.
* My own scratch database with every migration applied. I listed the triggers on `case_milestone` in the order they fire, which is by name: `0_pf12_firm_first`, `case_cases_firm_fill`, `case_milestone_insert`, `case_milestone_no_delete`, `case_milestone_no_truncate`, `case_milestone_no_update`, `sa1b_status_expiry_decision_insert`, `sa1b_status_expiry_decision_update`.
  * All four functions are `prosecdef = t`, owner `xr_wall_reader`, `search_path=pg_catalog, public, pg_temp`.
  * CS-DL3's two functions keep CS-W4's ACL.

### Earlier findings
| # | Status | Evidence |
|---|---|---|
| R2-1 Important (CS-W4's walls stripped from CS-DL3's functions) | **Fixed, root cause** | The migration no longer touches `case_milestone_refuse_change` or `case_milestone_check_insert`; K12 asserts that neither name appears in `migration.sql`. The checks move to two new functions, which take PF-12 (firm walls) the way RQ-07 does (`20261212160000_shared__rq07_case_links/migration.sql:83-95`): `GRANT CREATE` while the owner changes, `SECURITY DEFINER`, pinned search_path, owner `xr_wall_reader`, then `REVOKE CREATE`. The rollback only drops the new objects. CS-DL3's functions are the same before the migration, after it, after the rollback and after it runs again (the K12 `walls()` comparison, and my catalogue read). `check_pf12_walls` is green. |
| Breaker M1 Major (the migration cannot run again after a rollback that kept rows) | **Fixed, root cause** | The CHECK is now one-way, `decision_id IS NULL OR milestone_key = 'status_expiry'`. "A status expiry needs a decision" is enforced on new rows only, in `case_milestone_decision_check_insert`. Kept rows with a NULL decision therefore pass `ADD CONSTRAINT`. The second K12 pass line runs the rollback with status expiry steps kept, runs the migration again, and sees more than 0 kept NULL rows. One leftover from this is Nit 2. |
| Breaker m3 Minor (no upper limit on the date) | Fixed | `case-status-expiry.ts:60-63`: dates more than 10 years after today (the firm's day) get 422 `DATE_TOO_FAR` at `expiresOn`. The limit is labelled Sample in the comment. On 29 Feb the limit string still compares correctly as text. K4 fail covers 2072 (refused) and exactly +10 years (accepted). |

### Semantics checked (no finding)
* **Insert of a status expiry with no decision:** refused by the new insert trigger with check_violation (K12 fail, `/names the decision whose letter gave it/`).
* **Insert of another step that names a decision:** refused by `case_milestone_decision_check` (K12 fail).
* **A refused decision, or another case's decision:** refused by the new insert trigger (K12 fail).
* **Cancel that also changes `decision_id`:** CS-DL3's `case_milestone_no_update` fires first, because it sorts before `sa1b_…`. Its column list does not include `decision_id`, so it lets the cancel through and sets `cancelled_at`. `sa1b_status_expiry_decision_update` then refuses it with restrict_violation (K12 fail). Any other UPDATE or DELETE is still refused by CS-DL3 first. The new update trigger does not modify NEW, so the order costs nothing.
* **Deleting the case:** the case's cascade still passes, because the new triggers are INSERT and UPDATE only.
* **Trigger names:** kept outside `case_milestone%` (CS-DL3 M1's own list), as the migration says.
* **Rollback:** `DROP FUNCTION` on functions owned by `xr_wall_reader` needs the same membership as RQ-07's rollback. This is not new.

### Nits
1. **Nit: a grant that does nothing; differs from the pattern (PF-12 wall pattern).** `prisma/migrations/20261213050000_cases__sa1b_keydates_decision/migration.sql:66-67`: `GRANT EXECUTE … TO current_user` runs while the migration role still owns the function, so it adds nothing. The next line hands ownership to `xr_wall_reader`, and the ACL ends as `{xr_wall_reader=X/xr_wall_reader}` (I read it from the catalogue). CS-W4 (`20261206094900_shared__csw4_case_walls/migration.sql:57-64`) changes the owner first and then grants, which leaves `xr_studio=X`. Either way the effect is safe (a trigger fires without EXECUTE), and it matches RQ-07's end state. Fix: move the `OWNER TO` line above the REVOKE and GRANT as CS-W4 does, or drop the GRANT line.
2. **Nit: after rollback and running again, a kept status expiry is invisible to the per-filing rule (documentation gap; leftover of the M1 fix).**
   * Where: `api/src/features/case-status-expiry.ts:67-68` counts open status expiries only through `decisionId IN (the filing's decisions)`. The rollback text is at `rollback.sql:1-3`.
   * What goes wrong: a kept row, now with a NULL decision, is not counted, so the same filing can get a second open status expiry. Both rows' reminders would fire.
   * Reach: only rows recorded before a rollback, and the rollback already says "export them first".
   * Fix: in the rollback's header, say "after the migration runs again, cancel each kept status expiry and record it again from its decision". Or, if you want, count open `status_expiry` rows with a NULL decision on the case as blocking too.

### Journey test (reviewer role)
Score: **not applicable** (as in round 1). This diff is a migration, a service check and test lines, with no screen.

### Verdict
R2-1 is fixed at the root, and so are breaker M1 and m3. No new Important. The two Nits do not block. **Approve** for 03bb1e4e36.

Fresh reviewer: Approve 03bb1e4e36cea083874e1cea075e20f5e2f39fd5
