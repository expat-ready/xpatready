# PF-121 part 1 (#4743): answers to Copilot's review (on 463ffd5e2)

For the Lead to post on the PR. Both were traced against the head; neither needs a code change. The second was made moot by review round 1's fix in affb3da89.

**1. "Declare and audit the cross-firm job bypass" (at-risk.ts:85, High).** No bypass is used, so none needs to be declared or audited.
- A recurring run with no firm goes through `asJob(name, …)` (`platform/jobs/platform-jobs.ts:69`). For a queue with no declared use, `asJob` runs the handler as it is (`firm-scope.ts:157-160`). The pool then connects with no firm and role `none` (`WalledPool.connect`, `firm-scope.ts:575-577`), never `xr_staff_bypass`.
- The sweep's one cross-firm read touches only case-side tables: `case_milestone`, `runtime_case` and `case_at_risk`. None of them has row-level security until CS-W4. They are listed in `tests/check_pf12_walls.ts` `FIRM_ID_ELSEWHERE`, and `case_at_risk` is added there by this PR. CS-DL1's `CaseDeadlines.sweep` (`case-deadlines/reminders.ts`) makes the same read the same way.
- Each firm's own work (its switch history in `audit_event`, its calendar, its marks and outbox events) then runs inside `withFirm(firmId, …)`. That sets `app.firm_id` to that firm with role `none`, so the walls admit that firm's rows only. No wall is crossed, so no `platform.bypass` line is owed.
- `documents/keep-period.ts:122-128` is different: it lists firms from walled `platform_*` tables, which only a bypass can read.
- When CS-W4 walls the case side, this sweep and CS-DL1's will both need a declared use. That belongs to CS-W4's row, not this one.

**2. "Recheck the switch before each mark insert" (at-risk.ts:117, Medium).** This no longer applies.
- Since review round 1 (affb3da89, I1), the sweep reads the switch's value at each deadline's missed instant. It replays the switch's audit lines in commit order (`AtRiskMarks.switchAt`; a48757617 orders by the firm's audit chain `seq`). It no longer reads the current value.
- Every candidate was missed before the sweep started (its due date is before the firm's today). So a change made while the sweep runs is later than every candidate's missed instant, and under AG-16-37 it applies only to deadlines missed after it.
- Marking a deadline that was missed while the switch was on is therefore right, even if the switch is turned off mid-run. Re-checking the current value inside each insert would wrongly drop those marks. Test S5b covers this: a deadline missed while on is still marked after the switch went off and on again before the sweep.
