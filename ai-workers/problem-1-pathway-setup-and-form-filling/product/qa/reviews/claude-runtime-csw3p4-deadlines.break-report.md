# Break report: #5109 CS-W3 part 4 deadline reminders (permissions pass)

Commit under test: 75d565e611 (diff `2d38884259..75d565e611`). Paths are under `prototype/studio/`. CS-W3 is the case-side firm walls and PF-12b is the bypass audit (see `GLOSSARY.md`).
Copy: `zsh tools/isolated.sh brk_dl 4498 start --ttl 30 PLATFORM_IDENTITY=local`, stopped in the same command, port 4498 only.
Probe: a tsx script run with `--tsconfig api/tsconfig.json` against the 75d565e611 sources, exported with `git archive` into the scratchpad.
- It uses the API's client shape: xr_app through `WalledPool`, `wallUnscopedQueries()` on, and each sweep run through `asJob(<queue>)` as `PlatformJobs.handle` runs it (`platform/jobs/platform-jobs.ts:69`).
- Seed: Sample firm A and Sample solo B, one open case each with a step due in 20 days and one 3 days past due, plus firm C with one open case whose only trace is a `case.closed` outbox row.
- I also ran the PR's own `tests/check_csw3_firm_scope.ts 4498 xr_studio_brk_dl`: 93/93 PASS (see the note at the end about the working tree).

**Verdict: Changes.** No firm's walled rows cross to another firm. One Major gap: a firm is skipped silently. Three Minors.

## Findings

### F1 Major: a firm whose platform.bypass line fails silently gets no deadline reminders and no at-risk marks
- What I did: I planted an audit failure for firm B (`onBypassAudit` throwing for B). Then I ran both sweeps through `asJob`.
- Expected: B is skipped and the skip is logged, as the PF-12b1m brief requires and the outbox sweep does (`platform/messages/send/messages.ts:354-355`: `messages_sweep_firm_skipped`, then the first error is rethrown).
- Actual:
  - Reminders: A was armed and B was not. Log lines: `[]`.
  - At-risk: `made: 1` (A only). Log lines: `[]`.
  - The job still succeeds, so neither the stuck-job check nor the dead letters see it. When B's line works again, B is marked on the next run. A failure that persists stops all of that firm's reminders with no trace.
- Where: both sweeps keep `failed` and drop `error`:
  - `api/src/case-deadlines/reminders.ts:168`: `const { failed } = await touchEachFirm(...)`
  - `api/src/case-deadlines/at-risk.ts:102`: the same.
- Repro: probe steps "(4) ... B's line failing".

### F2 Minor: the outbox read runs on the bypass role, and a firm whose events are read gets no line
- What I did: I ran `asJob("case_deadlines.sweep", () => dl.sweep())`.
  - The queue name `case_deadlines.sweep` matches the new declared use `job:case_deadlines.sweep`.
  - So `asJob` (`platform/firm-scope.ts:157-159`) wraps the whole handler in the use, not only the list.
- Expected: per PF-12b, each firm whose rows the use reads gets a `platform.bypass` line. The comment at `reminders.ts:147-148` says events are handled "never ... on the sweep's bypass".
- Actual:
  - `moduleEvent.findMany` (`reminders.ts:144`) ran as `{"u":"xr_staff_bypass","f":""}` under `job:case_deadlines.sweep`.
  - Firm C's `case.closed` row (its payload included) was read with no line for C ("firm C ... has a line?: false").
  - Only A and B got lines.
- Why only Minor: `module_event` is not walled today (`prisma/migrations/20261116013000_pf12_firm_walls/migration.sql:197-207`), so no wall is crossed yet. The gap becomes real the day CS-W4 walls `module_event`, which has `firm_id`.
- The same applies to `firmOfCase` (`reminders.ts:177-181`). It is a definer lookup, so it does no harm today.
- The at-risk sweep does no query before its list, so it is clean.

### F3 Minor: no audit check covers the two new uses
- `tests/check_pf12b_bypass_audit.ts` iterates `BYPASS_USES` only (the frozen list: lines 59, 74-80; the run check `misclassed` is fed `NEW_USES`). Declared uses (`bypassUses()`) are never run through it.
- At 75d565e611, `check_csw3_firm_scope.ts` asserts no `platform.bypass` line either.
- So "per-firm" on `job:case_deadlines.sweep` and `job:case_deadlines.at_risk_sweep` was unproven by CI. The probe shows it does hold: one line per listed firm per run.
- No check runs the failed-line skip path (F1) for these uses.
- The branch head 2000b88744 adds a per-firm line assertion to the csw3 suite. The pf12b check and the skip path are still uncovered there.

### F4 Minor: one line on every firm's activity record every 10 minutes
- Each reminders run writes one `platform.bypass` line for every firm with an open case on a cited route or an upcoming step, whether or not anything was armed.
- Probe: 3 runs gave 3 lines per firm. The database showed 7 and 6 lines after 6 runs.
- At `*/10` (`reminders.ts` `SWEEP_CRON`) that is 144 lines a day per active firm on its trail. That is noise in the firm's activity record, plus one audit-chain write per firm per run.
- The at-risk sweep adds lines for as long as a candidate stays unmarked, for example a passed step while its switch is off. Those are re-listed every run.

## What held
1. **No request route reaches either use.**
   - `asBypass` refused both uses on `GET /api/runtime/at-risk`, `GET /`, `GET /api/system/firms` and `GET /api/demo/reset`.
   - It also refused them inside a request plus `withFirm` (`withFirm` keeps the route: `firm-scope.ts:82-84`), by name string, and as a look-alike object.
   - Note: inside a firm scope with no route (a firm-scoped job), `outside: true` admits the use (`firm-scope.ts:285`, "(1b) ... no error"). No code enqueues these queues with a firm, so this is the general `outside` rule, not a finding.
2. **No walled read or write of a firm runs on the bypass after the list.**
   - `withFirm` drops `bypass`, so every arm ran as its own case's firm: `firmId|ranAs|bypass` = `A|A|-` and `B|B|-`.
   - The four event handlers, `deadlineDay`, `markFirm`, `mark`, `switchAt`, `recipients` and the notifications all run in `withFirm`.
   - pg-boss uses its own owner pool. Job rows carry the `firmId` read under the case's firm.
3. **One firm's data cannot steer work into another firm.**
   - A job for firm A with firm B's caseId (`runMilestoneReminder`) returned 0, because it reads with `firmId` and under A's walls.
   - Outbox rows are written only by server code, with case ids from firm-checked reads: `case-close.ts:90,207` and `features/case-milestones.ts:109,126`. No route takes a payload.
   - A forged event naming another firm's case would only re-derive that case's true state: the handlers are idempotent and state-checked. The handler does not compare the row's own `firm_id` with the case's firm. That is defence in depth only.
4. **touchEachFirm writes one line per listed firm per run, and a failed firm is skipped.**
   - The probe saw lines for A and B only. With B's line failing, B was neither armed nor marked.
   - Rows are compared in lower case, which matches `firmScope`.
5. **The at-risk marks landed in each step's own firm**, and a second run made none.

## Note for the caller
During this pass the shared checkout moved from 75d565e611 to 2000b88744. It also holds an uncommitted edit, not mine, to `api/src/case-deadlines/at-risk.ts:96`, which replaces `asBypass(AT_RISK_SWEEP_USE, ...)` with a pass-through.
- The 93/93 suite run used that tree. So the suite still passes with the at-risk inner `asBypass` removed: `asJob` already supplies the use.
- My probe results come from a clean 75d565e611 export.
- F1, F2 and F4 are unchanged at 2000b88744 by code reading: the reminders line numbers move by one.
