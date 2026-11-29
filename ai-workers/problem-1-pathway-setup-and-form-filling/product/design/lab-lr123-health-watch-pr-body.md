Item: none (tooling)
Started by: Lab lane starter routine (A451)
Register: LR-123 health-watch part: Built by this PR (check-health-watch.sh, guards.d/OS-0lr123.sh); Proven when guards is green on main with it. The qa-after-merge part was already Proven (#3902).

**What and why.** LR-123's second half, "health watch runs with the Mac off", was marked not built in the register (27 Nov). It is built: `pipeline-heartbeat.yml` (CK-2, since 17 Nov: no-merge, queue-stuck, stalled lane, nightly missing, conformance, GitHub unreadable) and `lead-gap.yml` (LR-168: the Lead's check stamp too old) both run on GitHub-hosted ubuntu runners on a schedule, with no Mac in the loop. What was missing was proof and a fence: nothing stopped a later PR moving a watch onto the Mac runner, dropping its schedule, or reading a Mac-only path. This PR adds the check that fails on any of those, and the guards.d rows that prove the check bites.

**Plan.** One new check, one guards.d item file; no workflow, no tool and no existing check edited.

**Checks and results** (each command and its exit code):
* `bash product/tools/check-health-watch.sh` → exit 0: main passes; the unchanged copy passes; 12 one-edit fixtures each refused (self-hosted runner, macOS runner, no cron on each watch, a write permission, `statuses: write` on the heartbeat, a `/Users/` path in pipeline-heartbeat.py, `launchctl` in lead-gap, the queue-stuck / nightly / read-error alarm gone, the heartbeat tool missing).
* The four rows of `guards.d/OS-0lr123.sh` applied one at a time to a copy (as check-guards.sh does) → check-health-watch.sh fails each time (heartbeat on `self-hosted`; lead-gap's cron removed; the check's runner rule off → fixture self-hosted still passes; the Mac-path rule off → fixture mac-path still passes).
* `bash product/tools/check-guards-d.sh` → 18 passed, 0 failed (exit 0).
* `bash product/tools/orphan-checks.sh` → 0 orphan check-*.sh (exit 0).
* `bash product/tools/check-guard-parts.sh` → 13 passed, 0 failed (exit 0).

**Proof the watch runs with the Mac off (read 29 Nov 23:5x IST):**
* pipeline-heartbeat scheduled run [46286601133](https://github.com/expat-ready/xpatready/actions/runs/46286601133), 29 Nov 16:54Z (22:24 IST): job `heartbeat` on runner "GitHub Actions 1000151248", labels `["ubuntu-latest"]` (GitHub-hosted; the Mac runner is not involved). Its conclusion is failure: an open alarm, which is the watch working, not this PR's subject.
* lead-gap scheduled runs 46261433255 (12:16Z), 46220173890 (03:23Z), 46199055175 (28 Nov 22:55Z): success, all on `ubuntu-latest`.
* Known gap (written, not hidden): GitHub fires these schedules late (lead-gap's `*/10` ran about every 4 to 9 hours on 28 to 29 Nov; heartbeat's OS-83 note says 8 to 11 h). Pushes to main and ci runs also start the heartbeat, but with no merges overnight the alarm can be hours late. Not fixed here; a faster external trigger would be a separate row.

**Before and after:** nothing visible.

**On the demo:** nothing.

**Cost:** US$0 (static check, no network).

**Risk:** low. A new test inside guards; it can only make guards red if a later PR moves a watch onto the Mac, removes its schedule, or adds a write permission, and that is what it is for. A false red would come from a legitimate change such as a new ubuntu label (`ubuntu-24.04` passes) or a deliberate new write permission; the message names the rule.

**How to revert:** revert this PR.

**Explainer**
What changed: a new check, check-health-watch.sh, and its guards.d file make sure the two health watches (pipeline-heartbeat, lead-gap) run on GitHub's own runners on a timer, read-only, with no Mac path.
Why: LR-123 asks that the queue/CI health watch keep running when the Mac is off; it already does, and now a change that would tie it to the Mac fails guards.
What could break: only guards: a later PR that moves a watch to the Mac runner, drops its schedule or gives it write rights goes red until the check is changed on purpose.

**Questions** (each with your recommendation):
* For the tech lead: the heartbeat's scheduled runs are red now (open alarm). Not touched here. Recommendation: read its job summary in the next lead-watch.

**Done when:** a merge starts qa with no person (run link); health watch runs with the Mac off (LR-123; the qa part is Proven, this PR is the health-watch part)

Duplicate check: read origin/main fb0e6f5080fc64e8629781947de57490a9714f80 at 23:49 IST; searched open PRs for LR-123, "health watch"; none
