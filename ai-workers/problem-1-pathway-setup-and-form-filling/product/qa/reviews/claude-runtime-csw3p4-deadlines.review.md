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

---

# Review round 2 (the last, P-916): PR #5109 at cb299a426d646fd82f2cf2465eef19179ec4e560

0 Important, 1 Nit, 0 Pre-existing (round 1's #5 is still the only module-card failure, not repeated)

Diff only: `git diff 75d565e611..cb299a426d` (4 commits: 2000b88744, 887340125d, bac3336ce4, cb299a426d records). Paths
are under `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/`. Still risky (permissions, REVIEW.md §5):
each round-1 Important is checked below. No visible change, so there is no screen walk and no journey score in this round
either (the journey-test skill has no journey to run on a job-only change).

## Round-1 Importants
* **#1 (test proves nothing): fixed, root cause.** `tests/check_csw3_firm_scope.ts:414` calls `wallUnscopedQueries()`
  before the sweeps, so an unscoped query reads nothing as in the API. The first reminders and at-risk sweeps are called
  directly (`:432`, `:457`), so only each sweep's own `asBypass` can cross. Two steps written with no outbox event on two
  new cases (`:417-420`) can be armed only through the list, which removes the masking by the `case.milestone_recorded`
  events. Per-firm `platform.bypass` lines are counted before and after, by use and firm (`:421`, `:429`, `:440-441`,
  `:456-459`). The mutant run `m2-csw3.log` (both `asBypass` replaced by a pass-through) fails exactly the five lines
  that should fail: the two reminders pass lines (`rA0..rB` all 0), the at-risk pass line (`made: 0`), the at-risk list
  and the repeat sweep (`again: 2`). The "as xr_app" wording is now true.
* **#2 (row paths): fixed.** `api/src/features/MODULE.rows/CS-W3-4d.md:1` names `case-at-risk-jobs.ts` and
  `case-at-risk.ts` from the card's folder. `module-cards.py pr` over the PR's changed files (base 2d38884259) now fails
  only on `api/src/MODULE.cases.md` at 41 lines (round 1 #5, pre-existing).
* Nits #3 and #4: fixed (`features/case-at-risk.ts:1-5`; `reminders.ts:150` logs `case_deadlines_event_no_firm`).

## Breaker findings in this diff
* **F1 (a skipped firm was silent): fixed.** Both sweeps now log each skipped firm and throw the first error after the
  other firms' work. `reminders.ts:169-176` (log :170, return :171): the callback returns `{ rows, error }`, the loop runs over `open.rows`, then
  `if (open.error) throw open.error`. `at-risk.ts:94,104-105,115`: `listError` is assigned inside the `asBypass`
  callback, which `asBypass` awaits (`firm-scope.ts:299`, `scope.run(..., async () => await fn())`), so it is set when
  `rows` comes back; the throw sits after the marks loop. Both are the messages sweep's rule (log, go on, rethrow).
  The reminders path has a fail line (`check_csw3_firm_scope.ts:442-447`); the at-risk path has none (Nit 6).
* **F2 (asJob put the whole sweep on the bypass): fixed.** The uses are now `case_deadlines.sweep_list` and
  `case_deadlines.at_risk_list` (`deadlines.bypass.ts:9,15`). Production path checked:
  - `platform-jobs.ts:69` calls `asJob("case_deadlines.sweep" | "case_deadlines.at_risk_sweep", ...)`. Neither
    `job:case_deadlines.sweep` nor `job:case_deadlines.at_risk_sweep` is on `BYPASS_USES` or declared any more (grep of
    `api/src`, `tests`, `tools`: no other reference), so `asJob` (`firm-scope.ts:157-160`) runs `fn()` with no scope.
  - The inner `asBypass` with no scope is allowed because both uses are `outside: true` (`firm-scope.ts:285`). A direct
    call in the test is therefore the same path production now takes, and the repeat at-risk sweep through `asJob`
    (`:465`) proves it end to end.
  - Nothing walled runs before the listing. The outbox read (`reminders.ts:144`, `module_event`) is on PF-12's
    firm-id-elsewhere list, not walled (`tests/check_pf12_walls.ts:42`). `firmOfCase` (`reminders.ts:180-183`) calls
    `case_lookup.case_firm_of_case`, a SECURITY DEFINER function owned by `xr_case_lookup` with a `USING (true)` read
    policy (`prisma/migrations/20261121100000_csw3_case_door/migration.sql:29-39`), so it answers with no firm.
    `since` (`reminders.ts:161`) and `localDate` (`at-risk.ts:93`) are pure. `deadlineDay` runs only inside `withFirm`
    (`steps`, `live`, `markFirm`). So the reminders sweep consumes events in production exactly as before, now off the
    bypass, and the at-risk sweep does no query before its list.
  - `tests/check_bypass_uses.ts` (the declared-use guard: name shape, file, uniqueness, run-time crossing) re-run here
    on cb299a426d: 52 passed, 0 failed.
* F3 and F4: answered on the PR and asked of the Lead (Questions below). Not raised again.

## Findings (round 2, all in this diff)

### 6. Nit: the at-risk sweep's skip-and-fail path has no test line
Bug class: half-tested fix. Location: `api/src/case-deadlines/at-risk.ts:104-105,115`; test
`tests/check_csw3_firm_scope.ts:442-447` covers the reminders sweep only, and neither line asserts the
`*_sweep_firm_skipped` log line. Deleting `if (listError) throw listError` from at-risk.ts would pass every suite.
Not Important: the code is the same shape as the tested reminders path, and I checked by reading that `listError` is
set before the throw (above). Fix: mirror the F1 line for `AtRiskMarks.sweep()` (firm B's line throws: B gets no mark,
A does, the run throws), and capture the log port in both to assert the skip line.

## Questions (left-out work, P-582)
* F3 remainder: `tests/check_pf12b_bypass_audit.ts` still runs only the frozen `BYPASS_USES`, not declared uses. A row
  for that suite, not this PR.
* F4: one `platform.bypass` line per active firm per 10-minute run, on both sweeps. The builder asks the tech lead
  whether sweeps should touch only firms with work; a rule for all sweeps, not this PR.
* The builder's "one earlier run with no bypass lines and no cause" (`f-csw3-1.log`, 91/93): explained. That run's log
  shows operations lines for the new names (`case_deadlines.sweep_list`, `case_deadlines.at_risk_list`) while the test
  at 887340125d still counted `job:case_deadlines.sweep` (`git show 887340125d:...check_csw3_firm_scope.ts:429`): a
  half-edited tree, source renamed before the test. It cannot recur on cb299a426d, where both sides use the new names.

## Evidence read
* `h-csw3-1.log`, `h-csw3-2.log`: 94/94 each, including the F1 fail line (`:79`) and the asJob repeat (`:86`); both
  logs show two operations lines per new use.
* `m2-csw3.log`: 88/93, the five expected failures (above).
* `g-check_*-{1,2}.log`: csdl1 64/64, csdl3 43/43, pf121 37/37, pf12_walls 110/0, pf12b_bypass_audit 70/0, twice each.
  The g runs (06:05-06:08) predate the bac3336ce4 commit (06:11) but carry its rename (h logs at 06:09-06:10 show the
  same names); neither walls suite references the deadline uses.
* Run here: `tests/check_bypass_uses.ts` 52/0; `module-cards.py pr` (above). No server or database started (no port used).

Reviewer: Approve cb299a426d646fd82f2cf2465eef19179ec4e560

## Merge review (2fe7ced)

Scope: the conflict resolution in merge commit 2fe7ced0c30c0c4daa828a55e53453c4d3dddc4b only (parent 1 = the branch at
the commit approved above, parent 2 = origin/main). Diff only (P-277, P-293): `git diff 2fe7ced^1 2fe7ced`, `git diff
2fe7ced^2 2fe7ced -- studio/api/src/features/ studio/tests/check_csw3_firm_scope.ts`, `git show 2fe7ced^2:<path>`. No
server, database or port used; nothing committed.

**Summary: 0 Important, 1 Nit, 1 Pre-existing.**

Checked:
* **Nothing of main's change is lost.** Against main, `features/case-at-risk.ts` differs only in the header comment (the
  part 1 lines now point to `case-at-risk-jobs.ts`; main's PF-121 part 2 header lines kept word for word), the import
  lines (drop `OnModuleInit`, `systemClock`, `JobPort`, `AtRiskMarks`, `PlatformJobs`), the removed `AtRiskJobs` block and
  the default export (`providers: [FirmSwitches]`, plus a two-line comment). `FirmSwitches.ofCase` and
  `OneCaseAtRiskController` are byte-for-byte main's; the export keeps `controllers: [FirmSwitchesController,
  CaseAtRiskController, OneCaseAtRiskController]`. Across `api/src/features/` only four files differ from main: this one,
  `case-at-risk-jobs.ts` and `MODULE.rows/CS-W3-4d.md` (both the branch's) and the test.
* **AtRiskJobs registered once.** It is defined and exported only in `features/case-at-risk-jobs.ts` (same as parent 1),
  and its body is identical to main's `AtRiskJobs` (the `registered` WeakSet guard, `register({ sweep: true })`, the
  delete-on-throw). `registerFeatures` (api/src/features.ts) loads each feature file once and adds each class once; no
  other file names `AtRiskJobs` (git grep at 2fe7ced). `tests/check_pf121_switches.ts:18` imports only
  `CaseAtRiskController, FirmSwitches, FirmSwitchesController`, so nothing imports `AtRiskJobs` from its old place.
* **Imports.** Every name still imported in `case-at-risk.ts` is used outside the import lines (`CaseRead` at :102 and
  :110, `isoDay` and `on` in `ofCase`, `z` in `SwitchBody`, and the rest); none of the dropped names is used.
  `case-at-risk-jobs.ts` imports exactly what `AtRiskJobs` uses.
* **Census.** `case-at-risk.ts` at 2fe7ced has no match for NO_ENTRY
  (`/onModuleInit|onApplicationBootstrap|setInterval\(|asJob\(|registerJob|void this\.\w+\(/`), so it can stay on PROVEN;
  the PROVEN/SETS_FIRM/ALLOW lists and counts are unchanged by the merge (parent 1 to merge touches only the six test
  lines below in that file).
* **New test lines** (`tests/check_csw3_firm_scope.ts:465-470`). The pass line needs 200 for both firms, the body to
  carry `lA`/`lB` (the milestone ids, which the route can only return as `milestoneId` read from `case_at_risk`, one of
  the five tables the part 4 walls force) and `atRisk === true` (which needs the walled `case_milestone` read for
  `standing`). A route that ran without the firm would 404 on the walled `runtime_case` read or return no marks, so the
  line fails: it is a real proof. The cross-firm line needs 404 both ways and no other-firm milestone id in the body; it
  is backed by the pass line, so an always-404 route cannot pass both. Sound.

Findings:
1. **Nit** (stale record, `studio/api/src/features/MODULE.rows/PF-121.md:2`): the merge takes main's row, which still says
   `features/case-at-risk.ts` registers "`FirmSwitches` and `AtRiskJobs` (the at-risk sweep at start)"; at 2fe7ced it
   no longer does. The branch's own row was already stale in the same way before the merge, and `CS-W3-4d.md` states the
   move, so a reader can find the truth. Fix (optional, if row files may be corrected by a later item): end the row with
   "(`AtRiskJobs` moved to `case-at-risk-jobs.ts` by CS-W3 part 4)". Symptom only; no code effect.
2. **Pre-existing** (lint, `tests/check_csw3_firm_scope.ts:165, :171, :480`, no-explicit-any): all four `any`s that eslint
   reports are on main already, at main's lines 163, 169 and 305 (two on 305, the `formOf` line); `git blame` gives
   3e1e3be601 (R1.64 CS-D1 part 2, 1 Dec) and 26beab4da1 (CS-W3 parts 2 + 3, 4 Dec), and both are ancestors of
   2fe7ced^2. The string at :664 is inside a planted file's text, not code. None comes from this branch or this merge; the
   baseline of 2 is out of date on main. Lint is report-only. Fix (separate item): type `Res.body` as `unknown` with a
   narrow helper, or raise the baseline to 4.

Reviewer: Approve 2fe7ced0c30c0c4daa828a55e53453c4d3dddc4b
