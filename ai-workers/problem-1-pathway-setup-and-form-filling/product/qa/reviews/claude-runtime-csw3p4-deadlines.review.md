# Review round 1: PR #5109 (claude/runtime-csw3p4-deadlines) at 75d565e6113fc56fb081064580ed69f9b6e18f5c

2 Important, 2 Nit, 1 Pre-existing

Scope: Release 1 capability R1.3 (firm walls on the case side), CS-W3 part 4 (case-side firm scope proof, part 4), second
area: the deadline reminders. Stacked on #5097, so only `git diff 2d38884259..75d565e611` is reviewed (9 files, +187/-52).
No visible change, so there is no screen walk and no journey score. Paths below are under
`ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/`.
Risky under REVIEW.md §5? **Yes**: permissions. Two new declared bypass uses (`job:case_deadlines.sweep`,
`job:case_deadlines.at_risk_sweep`). Each Important below must be fixed, or resolved with a one-line reason, before Approve.

## What holds (checked)
* **Bypass scope in production.** `platform/jobs/platform-jobs.ts:69` runs a job with no firm through `asJob(name, ...)`.
  Now that `job:case_deadlines.sweep` and `job:case_deadlines.at_risk_sweep` are declared, `asJob`
  (`platform/firm-scope.ts:157-159`) wraps each whole sweep handler in its bypass use. Inside it:
  - The inner `asBypass(REMINDER_SWEEP_USE | AT_RISK_SWEEP_USE, ...)` is the same use, so it runs in place
    (`firm-scope.ts:293`, `store?.bypass === use`). It writes no second operations line and is not refused.
  - `touchEachFirm` writes each firm's `platform.bypass` line, because `currentBypass()` is set.
  - `withFirm` (`firm-scope.ts:82-84`) builds a new scope with no `bypass` key. So `arm`, the four event handlers,
    `markFirm` and their `deadlineDay` reads all run as the firm, not on the bypass role.
  - Only three things still run on the bypass in production: the outbox read (`reminders.ts:144`), `firmOfCase`
    (`reminders.ts:177-181`) and `localDate` (no query). None of them crosses a wall. `module_event` is not on PF-12's
    walled list (`prisma/migrations/20261116013000_pf12_firm_walls/migration.sql:197-207`), and
    `case_lookup.case_firm_of_case` is the narrow definer lookup. So no firm's walled rows are read on the bypass without
    that firm's audit line.
* **Skipping a case with no firm is behaviour-identical.** `firmOfCase` returns null when the case has no firm or does
  not exist. Before this PR:
  - `arm` already returned `[]` for a case with no firm (`reminders.ts:84`).
  - So no reminder job was ever armed for such a case, and `onCaseClosed` and `onMilestoneCancelled` had nothing to cancel.
  - A missing case read as null in every handler.

  The only difference is the payload with no valid `caseId` (Nit 2).
* **Cursor.** `this.seen` moves past an event when its lookup throws, or when the case has no firm. That is the same
  rule the handlers already had: errors are logged and the cursor still moves. The cursor lives only in memory, so a
  restart reads everything again, and every consumer is idempotent. The every-10-minute open-case list re-arms anything a
  skipped `recorded` or `reopened` event missed. A skipped `closed` or `cancelled` event leaves a job that finds the case
  not OPEN, or the step cancelled, and tells no one (`remind`, `remindStep`). This PR adds no new loss.
* **The `remind` and `remindStep` split is behaviour-identical.** `p.data` becomes `p` and `job.key` becomes `key`. The
  guards, the reads, the transaction and the return values are unchanged. Exceptions still reach the caller through
  `withFirm`. The extra `withFirm(firmId)` repeats `platform-jobs.ts:69`, which is harmless, and also covers any other
  JobPort.
* **`AtRiskJobs` moved word for word.** I diffed the `const registered ... }` block at base against the new
  `features/case-at-risk-jobs.ts`: identical. `features.ts:18-20` loads every `*.ts` in `features/` and uses its default
  export, so `{ providers: [AtRiskJobs] }` is picked up. `features/case-at-risk.ts` still uses every import it keeps.
  `tests/check_pf121_switches.ts:18` does not import `AtRiskJobs`.
* **Census.** ALLOW is 25 entries: 4 removed (case-deadlines/at-risk, case-deadlines/reminders, features/case-at-risk,
  features/case-milestones). PROVEN is 37 + 2 = 39, SETS_FIRM is 3 + 2 = 5, and no file is on two lists. Both sweep
  files contain `withFirm(`. Neither new PROVEN file matches `NO_ENTRY`.
* **Fixture.** `case_at_risk` gets the same ENABLE, FORCE and policy as the other four tables. The setup probe counts 5
  forced tables, and `xr_app` reads 0 rows with no firm.
* **Withdrawn-firm lines.** Both sweeps drop the rows of a firm whose `platform.bypass` line failed
  (`failed.has(firm_id.toLowerCase())`). This matches `touchEachFirm`'s lowercasing through `firmScope`.

## Findings

### 1. Important: the test passes with either `asBypass` removed, and "run as xr_app" is not what happens
Bug class: test proves nothing. Location: `tests/check_csw3_firm_scope.ts:384,417-427,432-434`.

The test process never calls `wallUnscopedQueries()`. Other suites that emulate the API do call it, for example
`tests/check_csr1_reports.ts:157` and `tests/check_aud3_access.ts:78`. So `unscoped` stays `"direct"`
(`firm-scope.ts:248`), and `WalledPool.connect` (`firm-scope.ts:575-577`) runs every query with no scope **on the bypass
role** (`xr_staff_bypass`, BYPASSRLS).

The run's own log shows it. In `d-csw3-1.log:74` the first query of the reminders sweep logs
`{"event":"platform_bypass","use":"direct-process"}` before the `job:case_deadlines.sweep` line.

So:
* **At-risk sweep.** Without `asBypass(AT_RISK_SWEEP_USE, ...)` (`case-deadlines/at-risk.ts:96`), the candidate list
  still reads every firm's rows, on the direct bypass. `markFirm` still runs under the existing `withFirm`, and
  "pass (at-risk sweep)" still passes.
* **Reminders sweep.** Without `asBypass(REMINDER_SWEEP_USE, ...)` (`reminders.ts:163`), the open-case list also reads
  everything on the direct bypass. Separately, a new `CaseDeadlines` starts at `seen = 0n`, so the outbox loop also
  arms `midA` and `midB`, from the two `case.milestone_recorded` events the test's own POSTs wrote, in the right firm.
  So even with walled unscoped queries, the open-case list's bypass is masked.
* **What does fail.** Removing either `withFirm` in `reminders.ts` is caught by the "fail (reminders sweep)" line
  (`ranAs` undefined).

The core claim, that the sweeps no longer "silently do nothing" under FORCE row-level security, is therefore not proved
by any line. Neither is the claim that each firm's `platform.bypass` line is written, which is the audit half of a
bypass use. The comment at line 384 and both pass-line titles also say "as xr_app", which is false for the unscoped part.

Fix (root cause):
1. After each sweep, assert that `audit_event` holds a `platform.bypass` line for both firms with that use. For example:
   `select count(distinct firm_id) from audit_event where action = 'platform.bypass' and detail->>'use' = 'job:case_deadlines.sweep' and firm_id in ('<fA>','<fB>')` = 2.
   Do the same for `job:case_deadlines.at_risk_sweep`. Take a count before each sweep, so that earlier lines do not
   satisfy the check. This fails without `asBypass`, because `touchEachFirm` returns early outside a bypass
   (`firm-scope.ts:390`).
2. Then make the "xr_app" wording true. Either call `wallUnscopedQueries()` for the sweeps, which means running
   `deadlines` after the sections that need the direct mode, since the switch cannot be undone. Or drop the "as xr_app"
   claim from the comment and the titles.

Optionally, drive one sweep through a fake `handle` wrapped in `asJob(SWEEP_JOB, ...)`. That also proves the
same-use nesting path that production takes.

### 2. Important: the features row file fails the module-card check (P-712, one row file per row)
Bug class: broken path reference. Location: `api/src/features/MODULE.rows/CS-W3-4d.md:1`.

`ROOT=$PWD BASE=2d38884259 python3 ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/module-cards.py pr <the 9 changed files>`
prints:
```
FAIL  .../api/src/features/MODULE.rows/CS-W3-4d.md: names features/case-at-risk-jobs.ts, which exists neither from the card's folder, the studio nor the repository root
FAIL  .../api/src/features/MODULE.rows/CS-W3-4d.md: names features/case-at-risk.ts, which exists neither from ...
```
The path is resolved from the card's own folder (`api/src/features/`), so `features/...` points to
`api/src/features/features/...`.

Fix: write `case-at-risk-jobs.ts` and `case-at-risk.ts` (relative to the card), or the `api/src/features/...` form.
CI's module-cards workflow would refuse this anyway. It is listed because the caller asked about the row files. The
`MODULE.cases.rows/CS-W3-4d.md` paths resolve and pass.

### 3. Nit: stale header in `features/case-at-risk.ts`
Bug class: stale comment. Location: `api/src/features/case-at-risk.ts:1-5`.

The header still says the file holds "the at-risk sweep on PF-14's runner" and that "it registers when the app starts".
The new footer comment (lines 90-91) says the opposite. Fix: drop those two clauses from the header.

### 4. Nit: an event with no valid case id is now skipped silently
Bug class: lost error signal. Location: `case-deadlines/reminders.ts:149-150`.

Before this PR, a payload with no valid `caseId` made `...Payload.parse` throw, and the catch logged
`case_deadlines_consume_failed`. Now `firmOfCase` returns null and the event is skipped with no line.

Fix: log a warning (type and seq) when `firm` is null. A firm-less case and a malformed payload are worth seeing in
operations.

### 5. Pre-existing: `api/src/MODULE.cases.md` is 41 lines, over the card limit of 40
Bug class: size limit breach. The card is 41 lines at base `2d38884259` and on `origin/main` (7905ad9822).
`module-cards.py pr` fails on it for any PR that touches the cases module, this one included. That needs a Lead fold of
the cases card, or a row to do it, not a fix in this PR.

## Questions (left-out work, P-582)
* `module_event` carries `firm_id` itself. The sweep could take each event's firm from the row instead of a second
  lookup per event. Not a finding; the lookup matches the form-copy queue's. Say whether that choice is deliberate.
* The census leaves 25 files on ALLOW for the next part 4 areas, as planned. Nothing in this area is left out.

## Evidence read
* `d-csw3-1.log` and `d-csw3-2.log`: 92/92 each. Line 74 shows the `direct-process` bypass used by the unscoped queries
  (finding 1).
* `d-check_*` logs: csdl1, csdl3, pf121, pf12b_bypass_audit and pf12_walls, as stated in the brief. I did not re-run the
  suites: there is no free port and no database here. The full tsc was not run either, because it runs out of memory in
  this container.
* Module-card check run locally, output quoted in finding 2.

Reviewer: Changes 75d565e6113fc56fb081064580ed69f9b6e18f5c
