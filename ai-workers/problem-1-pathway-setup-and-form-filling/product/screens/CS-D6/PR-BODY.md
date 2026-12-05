**What and why.** The founder desk, for Lead 12, 1 Dec. The nightly of 30 Nov ([run 46338366188](https://github.com/expat-ready/xpatready/actions/runs/46338366188), job 141583911339, suites 22) failed one check: `CS-D6 DW6 fail: a second weekly run in the same week queues nothing and tells nobody — [1,3]`. This PR fixes the cause in the test and pins its clock. It also explains why no nightly ran on 1 Dec.

**Root cause (fact; evidence below).** The product is right. The test read the wall clock.
* `tests/check_csd6_reads_keep.ts` starts DW6's fake clock at the real time (`new FakeClock(new Date())`), advances 14 days, then calls `weekly()` by hand. It expects that call to be the second of its ISO week.
* That holds only if the week's scheduled run (`KEEP_WEEKLY_CRON = "17 9 * * 1"`, Mondays 09:17 UTC) already fell inside the 14 days.
* The nightly started at 02:02 UTC on Monday 30 Nov, on main 1fd115751. 14 days from Monday 02:02 UTC ends on a Monday before 09:17 UTC, so that week's scheduled run had not happened yet. The hand call was the first run of its week. It queued one job per firm with a closed case (`q = 1`), and the job told 3 people (`[1,3]`).
* The same happened on every PR and merge batch that ran the suite that Monday morning (runs 46350316351 and 46350895510).
* Lead 3's commit 2a2ccff9 (30 Nov, 04:46 UTC, after this nightly) worked around it: it called `weekly()` once before the checked call. The test still depended on the real day and hour, and tested no week edge.
* The product's same-week rule is unchanged and correct. `weekly()` queues one `case_documents.keep_period_remind` job per firm, keyed `keep-period:<firm>:<ISO week, UTC>`. The job port drops a second job with the same key, and `remind()` ignores a job delivered in a later week.

**Plan.** Tests only, no product code changed. This body is at `product/screens/CS-D6/PR-BODY.md`, the repository's convention for a PR body; it is not at the repository root.
* The real-clock hand call (and the 2a2ccff9 workaround) is replaced. Each case is a pair of fixed instants on its own `FakeClock` and `fakeJobs`. `weekly()` runs at the first instant, the clock is set to the second, and `weekly()` runs again. No handler is registered, so nobody is told.
* **Same ISO week (13 pairs):** the second run queues 0, tells nobody, and both instants have the same `isoWeek`. The pairs are:
  * Each day Monday to Sunday, at noon and a minute later.
  * A Monday at 02:02 and 09:16 UTC: the nightly's hour, before the scheduled run.
  * The scheduled run's minute (09:17) and 09:18.
  * Toronto's Sunday 23:59 and Monday 00:00 (EST): one UTC week.
  * Sunday 23:58 and 23:59 UTC.
  * The first and last minute of one UTC week (Monday 00:00, Sunday 23:59).
  * Toronto's Monday 00:00 and Sunday 18:59 of the same UTC week.
* **Week turned (5 pairs):** the second run queues again, as many as the first. The pairs are:
  * Sunday 23:59 to Monday 00:00 UTC.
  * Toronto's Sunday 18:59 to 19:00 (EST), when the UTC week turns.
  * Toronto's Sunday 19:59 to 20:00 (EDT, June 2027).
  * One week later.
  * Across the ISO year: 3 Jan 2027 is 2026-W53, and 4 Jan 2027 is 2027-W01.
* **`isoWeek` at the year's edges:** 31 Dec 2026 is 2026-W53, 3 Jan 2027 is 2026-W53, 4 Jan 2027 is 2027-W01, and 29 Dec 2025 is 2026-W01.
* **The redelivery check is pinned too** (reviewer, 1 Dec, Important 1). Each done reminder job is now redelivered on a clock set to its own run time, so it is always inside its own week. Before, every done job was redelivered at the end of the 14 days. When the run started on a Monday before 09:17 UTC, those jobs belonged to earlier weeks, so `remind()` stopped at its stale-week guard and "adds no notification" never reached the notification port. 2a2ccff9's extra call had hidden this. The check now also requires that the redelivery asked the port again (`asked > 0`).
* Unchanged and day-independent: the rest of the 14-day flow on the real clock. Any 14 days hold exactly two Monday 09:17 UTC runs. The case-a-day-short check compares dates in the firm's zone, as `remind()` does.

**Why no nightly ran on 1 Dec (fact; cause on GitHub's side, judgement).**
* nightly.yml is active and unchanged on main since 28 Nov. Its cron is `23 20 * * *` (20:23 UTC). The last scheduled runs started late: 29 Nov 01:25 UTC (5 h late) and 30 Nov 02:02 UTC (5.6 h late). For the 30 Nov 20:23 UTC slot, no run had appeared by 1 Dec 08:25 UTC.
* All scheduled runs on this repository, from Actions' list (`event=schedule`):
  * 29 Nov 18:00 to 30 Nov 09:00 UTC: 14 runs, including nightly, guards, test-graph and xfa-engine.
  * 30 Nov 09:00 to 18:00 UTC: 7 runs. lab-proofs' 02:00 UTC report slot ran at 11:25 UTC, 9 h late.
  * 30 Nov 18:00 to 1 Dec 09:00 UTC: 5 runs, only label-guard, lead-gap, product-brake, queue-gate and pipeline-heartbeat. nightly (20:23), guards (21:47), lab-proofs (20:23 and 02:00), test-graph and xfa-engine did not start at all.
* So the scheduler dropped or delayed most cron slots that night, across workflows. Nothing in the repository changed that could stop nightly alone.
* pipeline-heartbeat noticed: at 06:05 UTC it printed "ALARM nightly: no scheduled nightly run since 00:00 IST today (due by 10:00 IST)".
* This PR changes nothing for that. A hand-started nightly is the Lead's call.
* I could not read githubstatus.com from this session: the session's network proxy blocked it.

**Checks and results** (each command and its result):
* `bash product/tools/cloud-setup.sh` → done (fresh packages, PostgreSQL, schema, web build).
* `zsh studio/tools/isolated.sh runtime_csd6 4494 start PLATFORM_IDENTITY=local && tsx studio/tests/check_csd6_reads_keep.ts 4494 xr_studio_runtime_csd6` → **51/51 passed**, exit 0, on the final head. A fresh isolated copy, started and stopped in the same command, live AI off. The redelivery line read `{"done":2,"asked":6,"sent":3,"sent0":3}`.
* The product broken on purpose, on the same isolated copy:
  * The job key per UTC day instead of per ISO week → 50/51, exit 1. The same-week check fails on the Monday 00:00 / Sunday 23:59 pairs.
  * The job key with no week → 49/51, exit 1. The week-turned check and the 14-day "twice" check fail.
  * The notification port's "one per person, case and kind" rule removed (`ports/notifications.ts`, fakeNotifications) → 50/51, exit 1. The redelivery check fails: `{"done":2,"asked":6,"sent":12,"sent0":6}`.
  * `keep-period.ts` and `notifications.ts` restored after each.
* `npx eslint tests/check_csd6_reads_keep.ts` → exit 0. `npx tsc --noEmit -p api/tsconfig.json` → nothing on this file.

**Before and after:** nothing visible (a test).

**On the demo:** nothing.

**Cost:** US$0 (no model call).

**Risk:** low. Tests only. The check makes 36 more `weekly()` calls on the isolated copy (18 pairs). Each writes its platform.bypass lines on the test database, as the 14-day flow already does.

**How to revert:** revert this commit. That brings back 2a2ccff9's real-clock version.

**Explainer**
What changed: the keep-period reminder's "a second run in the same week does nothing" check now runs on fixed dates and times, including each day of the week and the Sunday/Monday edge in UTC and in Toronto. It no longer depends on the day and hour the nightly happens to start.
Why: the 30 Nov nightly started on a Monday before the reminder's weekly time (09:17 UTC), so the test's "second" run was really the first. The reminder itself was right.
What could break: nothing in the product; only this test changed.

**Questions** (each with my recommendation):
1. Question for the tech lead: nightly.yml's cron is 20:23 UTC, and it has started 5-6 h late on recent nights, or not at all on 30 Nov. Should pipeline-heartbeat's alarm hand-start a nightly when the scheduled one has not started by a set hour? I recommend a separate PR if you want it. It is a pipeline change outside this item.

**Done when:** this PR is merged; `check_csd6_reads_keep.ts` passes in the next nightly whatever day it runs; Lead 12 has the root cause and the 1 Dec finding.

Docs read: none (no new library API)

Mutation: three mutations, each failing this test, listed above: two of `api/src/documents/keep-period.ts` (the job key per day, the job key with no week) and one of `ports/notifications.ts` (no dedupe)

Duplicate check: origin/main fc843ff3 on 1 Dec 08:2x UTC. The only earlier change for this check is 2a2ccff9, Lead 3's workaround, which this PR replaces. none

---
_Generated by [Claude Code](https://claude.ai/code)_

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01MXNda6fQGvcLwfqELhVytV
