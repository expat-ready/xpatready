# AG1-LEAVER: fresh reviewer, whole head (REVIEW.md §6)

Head `da35fc99798058359903874235f5aea0882168ef` on `claude/runtime-ag1-leaver`, against base 894427dfc8 (`git diff origin/main...da35fc9979`). Reviewed by a context with no earlier round on this PR. The earlier reports were not used to form these findings. Risky PR (deactivation, permission keys, firm data): every Important must be fixed, or resolved with a one-line reason, before Approve (REVIEW.md §5).

**2 Important, 2 Nit, 0 Pre-existing**

## What I ran
* `tsx … studio/tests/check_ag1_leaver_handover.ts` (own scratch database): **27 PASS, 0 FAIL**.
* Isolated copy `rt_fresh` on :4439 (AI_LIVE=off, PLATFORM_IDENTITY=local), then `check_ag1_leaver_dialog_browser.ts 4439 xr_studio_rt_fresh`: **6/6 PASS** (keyboard only, axe 0 serious at 1440, 1024 and 375 px, no sideways scroll, no page error). I stopped the copy afterwards. Port 4400 and the demo database were not used.
* My own API probes on :4439 (scratch scripts kept outside the repository):
  * Firm walls hold. `GET …/open-work` and `POST …/hand-over` with another firm's staff id both return 404. A deactivation that hands work to another firm's person returns 422 on `work` ("Choose a member of your firm."), and the person stays ACTIVE.
  * A CASE_OFFICER without `agent/staff:manage` (the key for managing staff) gets 403 on open-work.
  * The bulk reassign probe is under finding 2.

## Held (checked in code and by run)
* **Receivers are chosen by permission key, never by role name.** `workReceivers` (identity/work-handover.ts:53) requires every key that the leaver's open work needs. The leaver's work is moved only after `applyWork` checks the receiver again inside the transaction. The receiver row is held `for share`.
* **Licensed-representative rule.** `cannotRepresent` goes by duties, which come from permission keys (firms.ts:51), plus a licence. When the chosen person is not licensed, the slot goes to the firm's default lead representative. If there is no default, the slot stays and the case reads "Needs a lead representative" (L3 pass and fail).
* **Bookings are never cancelled.** A moved booking is a reschedule (status RESCHEDULED) with an audit line and an outbox row. Its emails go out after commit.
* **The savepoint keeps the lock-out.** `SAVEPOINT` / `ROLLBACK TO SAVEPOINT` wrap every module, so a failure moves nothing and the person stays deactivated (L7). The log line carries only the error class (work-handover.ts:121).
* **Rotations.** The leaver is removed from shared rotations. A rotation with the leaver alone is never left empty, and the new owner takes their place only if `eligible` passes.
* **Dialog and "Still with <name>" panel** behave as the row describes. Words come from the row ("Hand all open work to", "Only host: choose new host", "Needs a new host: …").

## Findings
1. **Important: the external calendar is read inside the deactivation's transaction, from the cache** (bug class: network call inside a transaction, stale read).
   * Where: `api/src/front-office/booking/service.ts:911`. `handOverHost` calls `this.ports.calendar.busyFor(this.db, …)` once per future booking, while the deactivation's transaction holds the firm, staff, booking and host locks.
   * Rule broken: the calendar module's own rule (`calendar/connections.ts:8`, AG-4-26 rule 8, an agent-side requirement) is "Never inside a booking's transaction: the caller reads first and passes the blocks in". On a cache miss, `busyFor` calls the provider over the network, up to its time limit, per booking. It also opens a second database connection while the transaction holds one (the #3635 rule cited in `tasks/bulk.ts:62`).
   * It is also weaker than FO-3's own check (FO-3 is the front-office booking row) that the row names. FO-3's write paths read `fresh: true` (`freshBusyForMove`, service.ts:747). This path reads the 60-second cache, so a booking can be moved onto a time that the receiver's calendar shows as busy.
   * The tests do not cover it: the "free at 2 of 3" case is proved only through a booking overlap, never through a calendar block.
   * Fix: read the receiver's busy blocks fresh, before the transaction, over the leaver's future bookings (for example, an optional `prepare(db, c)` on the port, called by `deactivate` and `handOver` before `inFirm` / `$transaction`). Pass them into `handOverHost(…, cal)` the way `warningsFor` already takes `cal`. Add a check with a fake calendar port: a busy block at one booking's time keeps that booking with the leaver ("their calendar is busy then"), and `busyFor` is called with `fresh: true` before the transaction opens.
2. **Important: a bulk reassign does not end the "From <name>" tag** (bug class: incomplete end-event list; break F5 fixed for the single path only, so this is the symptom rather than the root cause).
   * Where: `api/src/platform/tasks/queries.ts:161`. The tag ends only on `plat.task.assign` and `plat.task.take`. A bulk reassign writes `plat.task.bulk.reassign` (`tasks/bulk.ts:88`), which is not on that list.
   * Reproduced on :4439:
     1. Deactivate with `work: "skip"`. The Unassigned task shows "Sample fresh 18907".
     2. `POST /api/platform/tasks/bulk {action:"reassign", assigneeStaffId:<Owner>}`.
     3. The same call with `assigneeStaffId:null`. The task is back in Unassigned and still shows "From Sample fresh 18907". Its audit trail is `plat.task.handover`, `plat.task.bulk.reassign`, `plat.task.bulk.reassign`.
   * Fix: add `"plat.task.bulk.reassign"` to the ends list. Better still, end the tag on any line whose `after.assigneeStaffId` differs from `before`, so a future owner-changing action cannot bring the bug back. Extend L4 with the bulk assign and put-back as its fail case.
3. **Nit: the outcome names case numbers, which the open-work read deliberately counts and never names** (bug class: inconsistent privacy filter).
   * Where: `api/src/team-handover.ts:75` sets `label: s.case_number` for "Needs a lead representative", and `web/.../tasks/contract.ts:171` shows it in the toast.
   * It cannot be reached today: role permissions are global, and every seeded role with `agent/staff:manage` holds `agent/case:view.all` (case-access.ts header). That is why this is a Nit.
   * Fix: a neutral label ("A case") or the case-scope filter, matching review I2's own rule.
4. **Nit: the "Still with <name>" panel offers a hand-over that can never clear "Only host: choose new host"** (bug class: dead-end next step).
   * Where: `booking/work-handover.ts:46` with `deactivate-dialog.tsx:38`. A type the leaver hosts alone is fixed only in that type's booking settings. "Hand over their work" names it again every time.
   * Fix: for that note, link to the type's settings, or add one line saying where to choose the new host.

## Questions for the tech lead (left-out work, P-582)
* The PR body's questions 1 to 4 stand. My view: 1 (a refused receiver refuses the request) is acceptable, because it is a refusal of the admin's own input with an immediate re-pick, not a module failure. 3 needs your call on the "rescheduled" email for a host change.
* Firm walls on the three new entry points (open-work, hand-over, and `work.to`) are proved only by my manual probe above. `check_ag1_leaver_handover.ts` has no cross-firm check. I recommend adding one pass/fail pair for each.

## Journey test (reviewer role; the one score for this check)
Persona: firm Owner deactivating a leaver. I covered these journeys with the browser check and my probes:
* main path: hand over to the suggested person;
* alternate: skip, so the work goes to the Unassigned lists with "From <name>";
* recovery: a booking no one was free for, handed over later from the panel;
* error: wrong receiver, another firm's person, a forced module failure;
* wrong role: 403 without the staff-management key.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | AG1D-2, AG1D-3 and AG1D-5 pass; L1 to L7 pass |
| Next step obvious | ½ | Suggestion and why are pre-selected; the sole-host dead end (finding 4) |
| Plain words | 1 | Row words; neutral reasons; no zod text |
| Feedback and state | 1 | The toast names what moved and what still needs a person; the panel lists what is left |
| Correct data | ½ | Stale "From" tag after a bulk put-back (finding 2); calendar check weaker than FO-3's (finding 1) |
| Error recovery | 1 | "Nothing was moved", the person still deactivated; later hand-over from the panel |
| Accessibility and screen sizes | 1 | axe 0 serious at 1440, 1024 and 375 px; keyboard only |
| Speed | ½ | Not measured under JOURNEY_STRICT (LCP and CLS); the checks ran without waits |
| Visual quality | ½ | Headless only; no screenshots reviewed by eye |
| Trust and sources | 1 | No AI; times marked UTC; origin shown as "From <name>" |

**Score 8/10, no 0: pass.** What would raise it, most valuable first: findings 2 and 1, then finding 4, then a JOURNEY_STRICT timing run.

Not tested: a visible-browser walk by a person, a real screen reader, a real external calendar (D17 and D20 stay with the founder).

**Verdict: Block** (screen-review word; in REVIEW.md §4 terms this is Changes: 2 open Important on a risky PR, each with a clear fix). Fix list: finding 1 (read the calendar fresh, before the transaction) and finding 2 (bulk reassign ends the tag), each with a failing test first.

Fresh reviewer: Changes da35fc99798058359903874235f5aea0882168ef

## Fresh reviewer, round 2: diff only (`git diff da35fc9979..d21bd0f019`)
**0 Important, 0 Nit, 0 Pre-existing** (no new finding).

### What I ran
* `check_ag1_leaver_handover.ts` at d21bd0f: **30 PASS, 0 FAIL**. This includes L4 (fresh-review I2) and the L9 pass and fail checks.
* `check_ag1_leaver_dialog_browser.ts` on an isolated copy at :4439: **6/6 PASS**. I stopped the copy afterwards.

### The earlier findings
* **Finding 1 (Important): fixed, at the root cause.**
  * The port gains an optional `prepare` step (`ports/work-handover.ts:32`). `prepareWork` (`identity/work-handover.ts:95`) runs it before the transaction, both in `deactivate` (`identity/service.ts:387`) and in the later hand-over.
  * `BookingService.handOverBusy` reads the new host's busy times fresh, with `fresh: true`. It reads over the leaver's future bookings and their gaps, in spans of at most 60 days. That is within `busyFor`'s 62-day cap, counting its one-day margin on each side.
  * `handOverHost` no longer calls the calendar. It refuses to move a booking that falls outside what was read ("their calendar could not be read: try again"). A booking made after the read is still caught by FO-3's (the booking module's) overlap check inside the transaction.
  * A failed read leaves the booking unmoved, which is the safe side.
  * L9 proves both parts: a calendar block keeps that booking with the leaver while the free one moves, and every read is fresh. With the calendar call gone from `handOverHost`, no read can happen inside the transaction.
* **Finding 2 (Important): fixed** (`tasks/queries.ts:161`). The fix adds `plat.task.bulk.reassign` to the actions that end the tag. The builder reports a fail-first run (29 PASS, 1 FAIL without the fix). The new L4 check repeats my reproduction.
* **Nit 3:** kept, with a reason I accept. Every role that can manage staff sees all cases, and the admin needs to know which cases still need a person.
* **Nit 4:** fixed. The panel now links to Settings → Booking types, a route that exists (`front-office/routes.tsx:49`).
* **Firm-wall checks:** left with the tech lead as a possible qa row. The PR answer points to `check_pf12_walls.ts` and my probes in round 1 held. This is not blocking.

**Journey score:** 9/10. Correct data rises to 1; next step obvious stays at ½, and speed and visual quality stay at ½. No criterion is at 0, so it passes.

**Verdict: Approve.** No Important finding is open, and each earlier Important on this risky PR is fixed with a test.

Fresh reviewer: Approve d21bd0f019fe6ce9c7f7242d6d8153df857af1fe
