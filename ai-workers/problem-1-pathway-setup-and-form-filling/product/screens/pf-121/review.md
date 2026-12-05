# Review: PF-121 part 1 (R1.121, firm switches Escalation and At-risk marks), PR #4743, round 1

1 Important, 3 Nit, 1 Pre-existing

* Reviewed: `git diff c2ed00c1e..463ffd5e2` (branch claude/kind-hopper-pddahw), as asked. Independent reviewer; did not build it.
* Risky PR (REVIEW.md §5: database schema and a migration, a permission key): every Important must be fixed or resolved with a one-line reason before Approve.
* No screen in part 1, so no browser walk and no journey score (journey-test: not applicable; part 2 carries the screen).
* After the review began the builder pushed f51942190 (sweep limit from `localDate("Pacific/Kiritimati", clock.now())`, `isoDay` for `dueOn`). I read it: it touches none of the lines below and raises nothing new, but it is not this round's head; round 2 reads `git diff 463ffd5e2..HEAD`.

## What was run
* `npx tsx --tsconfig api/tsconfig.json tests/check_pf121_switches.ts` on 127.0.0.1:54329 (cluster had to be started first): **30/30 passed**.
* `tests/check_pf12_walls.ts`: **110 passed, 0 failed** (case_at_risk listed; the API starts as xr_app with the new feature loaded).
* `tools/safety/migration-check.py --base c2ed00c1e`: **0 reported** (additive).
* Scratch database with every migration, by hand: a mark on a case, then `delete from runtime_case` (the demo reset path, `api/src/demo.ts:567`) cascades and removes the mark (the delete trigger lets it through once the case row is gone); a lone `delete from case_milestone` is refused by CS-DL3's own trigger, so the milestone FK's cascade never meets the refusal trigger. Rollback and re-apply are covered by the suite.

## Checked and sound
* **Permissions:** PUT carries `@PermissionKeys("agent/firm-capability:manage")` and `change()` checks the key again (`features/case-at-risk.ts:41`); GET is `@AnyStaff`; the at-risk list is `@CaseRead` + `agent/case:show`. The firm is always the session's; a `firmId` in the body is a 422 (strict body).
* **Audit (AG-16-29):** through PF-3's `writeSetting` (one line, actor, from and to, no reason); the same value again writes nothing (`change()` compares first).
* **Firm isolation / PF-12 walls:** the candidate query is platform-wide raw SQL on tables without RLS (case_milestone, runtime_case, case_at_risk), like CS-DL1's sweep in `reminders.ts:155`; each firm then runs in `withFirm`; the insert trigger refuses a mark whose firm is not the case's firm, or a step that is not the case's with that due date (tested at S4).
* **Race safety:** `on conflict (milestone_id) do nothing returning id`, the event only when a row was inserted, both in one transaction; two concurrent sweeps make one mark and one event.
* **At-risk list visibility:** reuses `caseScope` / `caseScopeWhere` (all, own-or-team, none), and marks are filtered by the session's firm as well; 409 FEATURE_OFF while the switch is off.
* **Missed instant and time zone:** `due < today` in the firm's zone matches CS-DL3's `missed` (`case-deadlines/milestones.ts:37`); the missed instant is `zonedInstant(nextDate(due), "00:00", cal.zone)`; `changed_at` is `timestamptz` (`prisma/schema/platform.prisma:173`), so the Date comparison is exact.
* **Migration and rollback:** additive, one unique index per step, insert-only triggers with the cascade exception, `marked_at` set by the database; rollback drops the table and both functions, is idempotent, and leaves the settings rows (tested).

## Findings

### 1. Important: a deadline missed while the switch was on is never marked if the switch changes before the next sweep (logic error: rule applied at sweep time, not at miss time)
* `api/src/case-deadlines/at-risk.ts:110` (`if (!(await on(...))) return 0;`) and `:118` (`if (set && set.changedAt > missedAt) continue;`).
* AG-16-37 and the row's own words: "a change applies only to deadlines missed after it; switching off stops new marks and keeps the old ones". The code instead decides from the switch's state when the sweep runs:
  * Off case: a Toronto firm's step is due 20 Feb, so it is missed at 21 Feb 00:00 Toronto (05:00Z) with marks on. The Owner switches marks off at 05:03Z, before the 05:10Z sweep. `markFirm` returns 0 for every candidate, so a deadline missed while on gets no mark and no event.
  * Back on: the Owner switches on again at 05:20Z. Now `changedAt (05:20Z) > missedAt (05:00Z)`, so the step is skipped for ever as "missed while off", though it was missed while on.
  * The window is the sweep lag: up to 10 minutes normally, and unbounded when the runner is down or a firm's sweep keeps failing (`sweep()` logs and moves on, `:102`). Any off/on change in that window loses every mark that should have been made.
* Fix: decide by the switch's value **at the missed instant**, not now. Two ways:
  * Minimal: when the switch is off, still mark candidates with `missedAt < changedAt` (missed before it went off); when it is on, mark those with `missedAt >= changedAt`.
  * Exact: read the switch's history from its `platform.setting.change` audit lines (`entity_key = firmId:case.at_risk_marks`, ordered by `at`; the default is on before the first line) and mark when the value in force at `missedAt` was true.
* Add a pass and a fail test: a step missed, the switch turned off before `sweep()`, then a sweep marks it; and a step missed during an earlier on period, swept only after an off then on, is marked.
* Root cause: the rule "missed after the last change" is only right when nothing is waiting to be swept.

### 2. Nit: the Done-when line "an Owner and an Admin turn each one off and on" is half proven (test proves less than it claims)
* `tests/check_pf121_switches.ts:74-83`: the Owner toggles only At-risk marks and the Admin only Escalation. The Owner's Escalation changes at `:160` and `:164` are never checked for their audit lines, and the Admin never touches At-risk marks.
* Not Important: `change()` has no per-switch or per-role branch, so the untested pairs run the same code.
* Fix: loop the four role×switch pairs through the same off/on/line-count assertion.

### 3. Nit: the at-risk list's case visibility is not tested (test proves nothing)
* `tests/check_pf121_switches.ts:157`: `Array.isArray(officerList.cases)` passes whatever the officer sees, including every case.
* Fix: assert the Case Officer's list is empty, since they are on neither case's team and own neither client. Then add them to `case_team_member` for c1 and assert they see only c1.

### 4. Nit: the time-zone half of the "missed while off" rule is not pinned (missing boundary test)
* `tests/check_pf121_switches.ts:139,147`: the change times (13:00Z and 14:00Z) are hours away from both UTC midnight and Toronto midnight (05:00Z). A version that used UTC midnight, or the due date itself, would still pass.
* Fix: one case with `changed_at` between 00:00Z and 05:00Z on the day after the due date. In Toronto that is still the due date, so the step is missed after the change and must be marked.

### 5. Pre-existing: `writeSetting` moves `changed_at` on a save that changes nothing (stale timestamp)
* `api/src/platform/settings.ts:171-175`: the upsert sets `changedAt: new Date()` even when `changed` is false ("saved unchanged").
* This PR now uses that column as "the switch's last change" (`at-risk.ts:118`). Today nothing reaches it with an unchanged value: `change()` and the demo reset both skip equal values.
* A later caller that saves unchanged would silently stop marks for deadlines missed before that save.
* Fix (later row): set `changedAt` only when `changed`. Not for this PR.

## Questions (left-out work, for the Lead's register, P-582)
* **First sweep after deploy:** with no stored setting row, every open case's passed government deadline is marked on the first run, however old, with one event each. AG-16-37 speaks of changes, not the feature's arrival. Is a burst of old marks intended, or should marks start from the release date (a cut-off)? This is the Lead's ruling, not a finding.
* **Candidates re-read on every run:** steps skipped as "missed while off" stay candidates for ever. The query (`at-risk.ts`, the `not exists` select) re-reads them every 10 minutes with no limit, along with every passed step of firms whose marks are off. An X-row for a cut-off or a "skipped" record once the volume matters.
* Escalation stays inert until AG-11, per the Lead's ruling; part 2 (screens) is the second PR.

Reviewer: Changes 463ffd5e2dda8935af4575907767674222df57b4

---

# Round 2 (diff only: `git diff 463ffd5e2..affb3da89`)

0 Important, 1 Nit, 0 Pre-existing

* Read only the diff since round 1's head, which includes f51942190 (sweep limit from `localDate("Pacific/Kiritimati", clock.now())`, `isoDay`; read in round 1, nothing raised).
* `tests/check_pf121_switches.ts` at affb3da89: **35/35 passed**.

## Round 1 findings
* **1 (Important, missed while on lost on a change before the sweep): fixed, root cause.**
  * `AtRiskMarks.switchAt` (`api/src/case-deadlines/at-risk.ts:127-134`) replays the switch's `platform.setting.change` lines: default on, then each line's `to` from its `at`. `markFirm` (`:112-123`) marks a step only if the value at its missed instant (next-day midnight in the firm's zone) was on, whatever the switch is now.
  * S5b proves both sides. `mR`: missed while on, then off and on before the sweep → marked. `mW`: missed in the minutes it was off, on again at the sweep → not marked. Either fails on the round-1 code.
* **2 (Nit, Owner/Admin pairs): fixed.** The new S2 test runs the other two pairs (Admin × At-risk marks, Owner × Escalation) and checks the actor and the line count.
* **3 (Nit, visibility untested): fixed.** An own-cases-only officer gets none, then exactly c1 once on its team. The `Array.isArray` assertion is gone.
* **4 (Nit, zone boundary): fixed.** `mZ`: switched on at 03:00Z on 27 Feb, missed at 05:00Z (Toronto midnight) → marked. A UTC-midnight version would read it as missed while off (00:00Z) and fail.
* **5 (Pre-existing, `changed_at` on an unchanged save):** no longer matters here; the sweep no longer reads `changed_at`. Stays logged for a later row.

## Checked in the new code
* **Firm scoping under the PF-12 walls:** `audit_event` has no row wall by design (`tests/check_pf12_walls.ts:41`). The query filters `e.firm_id = firmId` and `entity_key = firmId:case.at_risk_marks`, so one firm's lines never decide another's. The app role already reads `audit_event` the same way (AUD-4, `platform/audit/firm-read/service.ts:136,162`).
* **A line whose `to` is not a boolean:** filtered out (`:132`), so it never counts as on. PF-3 keeps a boolean's `to` as itself (`settings.ts` `asDetail`), never as JSON pieces, so real lines are always booleans.
* **The demo reset's lines** (`by: system`, with a reason) carry a boolean `to` and are replayed like any change, which is right: they change the stored value.

## Round 2 finding
### R2-1. Nit: change order is the transaction's start time, not its commit order (ordering race)
* `api/src/case-deadlines/at-risk.ts:131` (`order by e.at, e.id`). `audit_event.at` defaults to `now()` (the transaction's start, `prisma/schema/audit.prisma:24`).
* **Scenario:** two staff save opposite values within milliseconds. The later-started transaction takes the setting row's lock first. The earlier-started one commits last, so its value is the one stored. The replay orders by `at` and ends on the other value, so the replay and the stored switch disagree until the next change.
* Equal `at` (one transaction) falls back to a random uuid `id`; the route never writes twice in one transaction.
* Not Important: it needs two opposite saves in the same instant, and it only shifts which deadlines in that instant are marked.
* **Fix:** order by AUD-1c's commit-order `seq` (`order by e.seq nulls last, e.at, e.id`; the lines share one chain key per firm), or take a `select … for update` on the setting row before `writeSetting` so start order equals commit order.

Nothing else new in the diff.

Reviewer: Approve affb3da89a75156714edfd66884c8c847b104973
