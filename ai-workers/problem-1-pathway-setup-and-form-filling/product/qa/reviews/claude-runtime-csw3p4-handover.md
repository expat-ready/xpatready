# Hand-over: CS-W3 part 4 (R1.3 Walls between firms), for the next runtime lane

Written 5 Dec IST by the runtime lane, at the tech lead's request (Lead 26: "after this area, write a hand-over … for a fresh
lane to take the next areas, then stop"). The record is the PRs below; this note is how to carry on.

## Where it stands
* **Goal:** CS-W3's census in `prototype/studio/tests/check_csw3_firm_scope.ts` reaches **ALLOW = 0**. Every case-side file
  that queries a case table must be on PROVEN (it runs only inside a request behind the door, and its area passes with the
  walls on) or on SETS_FIRM (it runs outside a request and sets its firm itself with `withFirm`). Then CS-W4 can land: first
  the gate suite, then the migration with rollback.sql. Challenge record: #5094 (no code).
* **Done:**
  * #5097: queue and notes (case-queue, case-notes/service, timeline, person-timeline). Approved; Reviewer line posted
    by the Lead on 2d38884259; with the ready-opener and Mergify.
  * #5109: deadline reminders (case-deadlines/reminders, case-deadlines/at-risk, features/case-milestones,
    features/case-at-risk). Stacked on #5097. Real fix: the two sweeps now list on declared bypass uses and work each
    firm in its own scope. Round 2 approved cb299a426d; the Lead posted "Reviewer: Approve 32ae293680" (only records
    after cb299a426d). On 5 Dec 13:3x IST, at the Lead's request, origin/main
    was merged in (merge 2fe7ced0c3): the conflict in features/case-at-risk.ts kept main's PF-121 part 2 (one case's marks,
    `OneCaseAtRiskController`) and this branch's move of `AtRiskJobs` to case-at-risk-jobs.ts. The merge review approved it.
    The gate line for 4e0ffc75bf is staged in `claude-runtime-csw3p4-deadlines.pr-comments.md`. If main moves again before
    #5109 merges, merge it in again the same way. #5097 was still open; #5109 now holds main as well.
* **Census after #5109:** ALLOW 25, PROVEN 39, SETS_FIRM 5 (census total 69; the suite has 96 lines after the merge). The 25 left are exactly the files listed
  below; the `ALLOW` constant in the test is the record.

## The next areas, in Lead 26's order (then the rest)
"entries" = a start-up, timer or queue entry (the census's NO_ENTRY pattern): such a file cannot go on PROVEN. Its run
outside a request must set its firm, and the file goes on SETS_FIRM.
1. **Trust money and money reports:**
   * client-money/trust/service (no entry)
   * client-money/reports/metrics (1 entry)
   * client-money/reports/exports (names a bypass already)
   * client-money/visibility-adapter, client-money/reads/parties (no entry)

   Money, so the breaker runs.
2. **Export and the keep-period job:**
   * case-export/exporter (no entry)
   * documents/keep-period: 3 entries; the weekly job already lists on a bypass and uses touchEachFirm, so check
     that each firm's work runs under `withFirm`.
3. **The rest:**
   * documents/client-link-door, documents/reupload-ask, features/case-document-door (1 entry), case-document-reads
   * case-access, case-tasks-host (1 entry), case-reports (1 entry)
   * search/party-search
   * case-clients/prospect-won, case-clients/client-link, case-clients/live (2 entries; already has a bypass and withFirm)
   * case-count
   * the configuration-side files form-library, health, routes-data, sample-validated, studio and where-used (check
     whether they read case tables at all, or only the census's patterns match)

## How each area was done (copy this)
1. **Branch:** stacked on the open part 4 PR if it is not merged yet (both edit the CS-W3 test), with "Stacked on #n" in
   the body; else fresh from origin/main.
2. **Read each file's callers.** Request-only → PROVEN, no edit. A job or start-up entry: either move the registration
   into its own feature file (as `features/case-at-risk-jobs.ts`), or make the job list on a declared bypass use
   (`<name>.bypass.ts` beside the module, `outside: true`, `audit: "per-firm"`, `touchEachFirm`) and work
   each firm under `withFirm` (as `case-deadlines/deadlines.bypass.ts` (name the use `area.what`, not `job:<queue>`, so asJob does not put the whole job on the bypass; breaker F2 on #5109), the scan sweep and the trust To-move sweep). A
   job keyed by a case finds its firm with `case_lookup.case_firm_of_case` (as `fill-case.ts` runInCaseFirm).
3. **Wall the area's tables** in `tests/fixtures/csw3/csw3-part4-walls.sql` (scratch copies only; never a migration), and
   update the setup line's count in `queueAndNotes`.
4. **Add a section** to `check_csw3_firm_scope.ts`:
   * Staff tokens come from `POST /api/platform/session/local` with `{firmKey, actorId, secondStep: true}`: user-O for
     sample-firm, user-S for sample-solo.
   * Each pass line must fail if the code ran with no firm. Read back a value the walled table holds, not just a status
     code: review round 1 on #5097 caught two weak lines.
   * Jobs run in this process as xr_app through `WalledPool` (see the `deadlines` section), with a fake JobPort that
     records `currentFirm()`.
5. **Census:** move the files, update the ALLOW, PROVEN and SETS_FIRM counts and the label.

## Gotchas met in this container
* **The suite needs a fresh copy for every run** (the walls fixture cannot be applied twice):
  `zsh tools/isolated.sh rt_csw3 4496 stop; zsh tools/isolated.sh rt_csw3 4496 start --ttl 60 PLATFORM_IDENTITY=local`,
  then `node_modules/.bin/tsx --tsconfig api/tsconfig.json tests/check_csw3_firm_scope.ts 4496 xr_studio_rt_csw3`. Without
  `--tsconfig` tsx stops on a decorator error; the file's header line omits it.
* **`check_csnt1t_person_timeline` needs its own copy:**
  `isolated.sh csnt1t 4432 start AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SAMPLE_SEED=on`.
* **If the database stops** (after a session restart, "start the demo database first"):
  `PATH=/opt/homebrew/opt/postgresql@18/bin:$PATH pg_ctl -D /home/user/xpatready/.tools/solution-1-prototype/pg18-data -l /home/user/xpatready/.tools/solution-1-prototype/pg18-data/server.log -w start`.
* **If the copy refuses to build** ("web/dist does not match", an unresolved import): `npm ci` in studio. `lane.sh bind`
  had checked out an old lane branch and its node_modules.
* **The full `tsc --noEmit -p api/tsconfig.json` ran out of memory (8 GB)** once several suites were running; the PR's `ci`
  type check is the record.
* **P-911 (lane GitHub writes):**
  * One plain `gh api -X POST` command: no `cd … &&`, and no `;` even inside the title.
  * Comments must not hold gate lines ("Reviewer: …"); put those in `product/qa/reviews/<branch>.pr-comments.md` for
    the Lead.
  * The PR body cannot be edited after opening, so put later results in a comment.
* **Tell the reviewer not to push** to the branch; one round-2 reviewer pushed its notes itself and moved the head.

## Left for the next lane
* **#5109 Nit 6 and breaker F4 (audit volume: one bypass line per active firm every 10 minutes):** the Lead sends both to
  follow-up rows; not part of the next area unless the Lead's brief says so. Nit 6 is: add an F1 line for
  `AtRiskMarks.sweep()` and check the `*_sweep_firm_skipped` log line in both F1 tests.
* **Breaker F3 (open question):** `check_pf12b_bypass_audit` checks only the frozen list, not declared uses.
* **Lint baseline (pre-existing, from main):** check_csw3_firm_scope.ts has 4 no-explicit-any against a baseline of 2
  (`Res.body` and two in `formOf`). The edit hook reports them on every edit to the file. The fix is a separate item: type `Res.body` as
  `unknown`, or raise the baseline.
