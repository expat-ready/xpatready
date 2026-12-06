# Review round 1: claude/gallant-bohr-qas9b2 at d8c08afeb3

R1.3 "Walls between firms", row CS-W3 part 4: the "clients" and "access" groups. Runtime only, no screen, so the screen-review and journey-test skills do not apply (no journey score). Reviewed `git diff origin/main..d8c08afeb3` (base df0d513ef5) and every caller of the six files. Not a risky PR under REVIEW.md §5: no schema or migration change (the walls are a scratch fixture), no money, permissions, CI or merge rules.

**1 Important, 1 Nit, 0 Pre-existing**

## Evidence I ran
* `check_csw3_firm_scope.ts` on my own isolated copy (`rvq9`, port 4517, `PLATFORM_IDENTITY=local`, stopped afterwards): **114/114**, exit 0.
* Callers, checked one by one:
  * `case-access.ts`: request code (case-queue, case-notes, case-document-reads, party-search, client-money visibility and metrics, person-export at :120, case-tasks-host, case-reports). Two background callers, both inside their own firm: keep-period `remind` (`documents/keep-period.ts:158`) and person-export's jobs (`platform/person-export/service.ts:331-332`, `withFirm(j.firmId)`). Keep-period runs as a PlatformJobs job that has a firm, and `platform-jobs.ts:69` wraps that in `withFirm`. **True.**
  * `case-reports.ts`: `caseMetrics` closures are called only by `platform/reports/routes.ts`. No report job exists in `platform/reports/`. **True.**
  * `case-tasks-host.ts`: the hosts are reached only through `TaskHosts` from `platform/tasks/{service,queries,bulk,notice-labels}.ts`. All of them are request code; notice-labels is used only by `notifications/routes.ts:41`. `platform/tasks/` has no job, timer or `asJob`. **True.**
  * `case-clients/client-link.ts`: `linkFirmClients` is called only by the `LINK_JOB` handler (`live.ts:73`). PlatformJobs runs that handler in `withFirm(job.firmId)`. **True.**
  * `case-clients/prospect-won.ts`: request callers are `clients.ts:144` (offerOf) and `runtime.ts:279` (openCaseFromOffer). The poll calls `catchUpProspectsWon` under `asBypass` with `touchedEach`, which applies `withFirm` to each prospect. **Not entirely true**: the file has its own command-line entry. See finding 1.
* The pass lines read back walled values, not just statuses. Reports and the badge compare to the owner's own counts and require more than zero. Task labels are compared to the walled `case_client` and `runtime_case` rows. My Tasks shows the after-filing ids from the newly walled `case_task`. The catch-up's clients are read back by firm. The link-job lines read back `fo_link_pending` and `fo_person_id`. Running with no firm reads nothing, so every one of these lines would fail, and the builder's mutation result (111/114) agrees.

## Findings

1. **Important. Census misses a start-up path (bug class: entry point not on the list; a claim the tests do not prove).** `api/src/case-clients/prospect-won.ts:223-240`, run as `tsx api/src/case-clients/prospect-won.ts` (documented at :13), is a non-request entry. It calls `catchUpProspectsWon(db, …)` with the default `each = fn()`: no `withFirm`, no `asBypass(CATCH_UP_USE)`, no platform.bypass line. Yet `tests/check_csw3_firm_scope.ts:781` puts the file on PROVEN as "each prospect made a client in its own firm, withFirm, the list on the poll's bypass use". `NO_ENTRY` (`:785`) does not match a `process.argv[1]` / `import.meta.url ===` main block, so the census passes anyway. On my copy the command connects as `xr_studio`, which has `rolbypassrls = t`. So it reads `module_event` and `case_client` across every firm and writes clients without a declared bypass use or a per-firm audit line. This is the exact class of path CS-W3 is meant to sort out before CS-W4.
   **Fix:** pick one.
   * (a) Make the command run what the poll runs: `asBypass(CATCH_UP_USE, () => catchUpProspectsWon(db, deps, touchedEach(db)))`, using the app's walled pool. Then move `prospect-won.ts` to SETS_FIRM (or keep the command in a separate tool file that goes on SETS_FIRM).
   * (b) Remove the command if nothing uses it. I found no script or doc that calls it outside the file's own comment.

   In either case, add `process\.argv\[1\]|import\.meta\.url ===` to `NO_ENTRY` so a PROVEN file with a main block fails the census. Add a fail line for it next to the existing "census fail" line.

2. **Nit. One claimed outcome has no assertion (bug class: assertion missing).** `tests/check_csw3_firm_scope.ts:596` proves that firm B is skipped and firm A is still queued. Nothing asserts the third part of the claim, "then the run fails" (`live.ts:101` throws, and `:103` logs `won_prospect_poll_failed`). Add a check on a captured `logPort` error, or on `poll2`'s outcome, beside the existing one. Not blocking: the part that matters for safety (no job for a firm without its bypass line) is proven.

## Judgements asked for
* **Bypass use** (`case-clients/client-link.bypass.ts`): correct under P-785 (2) ("a module declares its own bypass use"). It is declared in its own `.bypass.ts` beside the module, named `case_clients.link_waiting` rather than `job:<queue>` (so `asJob` never puts the link job on the bypass), with `outside: true`, `routes: []` and `audit: "per-firm"`. The poll calls `touchEachFirm` inside the use, filters out failed firms by the lowercased id (which matches `firmScope` normalisation), queues outside the bypass and outside any firm, then throws. The tests show both lines and the skip. Good.
* **Throttle** (`live.ts:30`, `:89-90`, `CASE_CLIENT_LINK_CHECK_MS`, default 10 min, Sample): acceptable.
  * Only the two database triggers set `fo_link_pending` (restores and the backfill). A new client is linked during its opening. So a delay of up to 10 minutes before a link job is queued has no user-facing cost.
  * It caps audit volume at one line per firm with a waiting client per 10 minutes, the same as the deadline sweeps.
  * Two side effects worth knowing, not findings. `linkChecked` is set before the listing, so a listing that fails also waits 10 minutes before it is tried again. The one-time `case_client_validate_link_check` is now reached at most once per interval.
  * State the behaviour change in the PR body and in `MODULE.cases.md`'s CS-K1 part 2 line (the row fragment `CS-W3-4ca.md` already covers it).
* **Feature files holding the registrations** (`features/case-reports.ts`, `features/case-tasks.ts`): on no census list. That is correct, because they register closures and run no query at start-up, and it follows the precedent of `features/case-at-risk-jobs.ts`. The move does not change runtime behaviour. Its only effect is that the PROVEN files pass `NO_ENTRY`, which is the agreed pattern.

## Questions (left-out work, P-582 "name what the PR leaves out")
* `live.ts:86` says "The outbox is walled (PF-12)", but `tests/check_pf12_walls.ts:42` lists `module_event` as not walled yet ("its wall has no owner row yet"). The comment is older than this PR. Worth an X-row so the comment and the wall agree when CS-W4 lands.

## Process note
During this review I mistakenly ran `git checkout d8c08afeb3` in the shared working copy. That detached HEAD, and the builder's records commit `b2279f5c9b` (PR body draft) was then made on the detached HEAD. I restored the working copy with `git switch claude/gallant-bohr-qas9b2 && git merge --ff-only b2279f5c9b`. The branch now ends at b2279f5c9b, 1 ahead of origin, with a clean tree. No other ref or file was changed, and the code reviewed here is unchanged by that commit.

Verdict: Changes d8c08afeb3
