Title: runtime: R1.3 CS-W3 part 4 clients and access — six files proven with the walls on; ALLOW 25 to 19

Based on main (not stacked): #5139 (money) and #5284 (documents) are still open and also edit `tests/check_csw3_firm_scope.ts`. Whichever merges first, main is merged in here and the census counts are added up (the conflict is only in the census lines). Brief: Lead 33, 6 Dec IST: "CS-W3 ALLOW group 'clients' (3 files) plus 'access' (3 files): the same pattern as #5139 and #5284".

**R1.3 Walls between firms, CS-W3 part 4, areas clients and access.** App code: two start-up registrations moved word for word to their feature files, and one real fix in the client-link poll. No schema, no migration, no permission-key change. One new declared bypass use (`case_clients.link_waiting`): a permissions change for the Lead to read (P-423).

## What and why
Six ALLOW files are moved:
* `case-access` (the one `caseScope` rule) → PROVEN, no edit. Its callers are request routes, plus jobs that already run in their own firm (keep-period's reminder, the export job).
* `case-reports` (the case dashboard figures) → PROVEN. The reads run in the reporting door's request (`POST /api/platform/reports/query`, in the caller's firm). Its start-up registration `CaseReports` moved word for word to `features/case-reports.ts`, because the census allows no start-up entry in a PROVEN file.
* `case-tasks-host` (the task hosts `case` and `case_client`, the Unassigned-cases count, the after-filing items) → PROVEN. The hosts read when a request reads the tasks. Its `onModuleInit` registration on TaskHosts moved to a new class `CaseTaskHostsStart` in `features/case-tasks.ts`.
* `case-clients/prospect-won` → SETS_FIRM (review r1 I1, breaker M1). From the poll, the catch-up's list runs on the existing bypass use `cases.prospect-won.catch-up`, and each prospect is made a client in its own firm (`touchedEach` → `withFirm`). The offer and "Open a case?" functions run in requests. **Second defect fixed:** the file's command-line entry, `tsx api/src/case-clients/prospect-won.ts` (FO-8's documented catch-up), ran the catch-up with no firm, no bypass use and no platform.bypass line. Connected as the owner, it crossed every firm unaudited. It now runs as the poll does: on `cases.prospect-won.catch-up`, each firm's line written once before its first prospect, each prospect in `withFirm`. The census's `NO_ENTRY` now also matches a command-line main block (`process.argv[1]`, `import.meta.url ===`), so such an entry can no longer sit on PROVEN.
* `case-clients/client-link` → PROVEN, no edit. The link job runs only through PlatformJobs, which runs every firm job inside `withFirm(job.firmId)`. This follows the precedent of `core`, `clients` and `documents/reupload-ask`.
* `case-clients/live` (the poll: a start-up and a timer entry) → SETS_FIRM. **Real defect fixed:** the poll's list of clients waiting for their front-office link ran in no firm. With `case_client` walled it read nothing, so no link job was ever queued. The list now runs on its own declared use `case_clients.link_waiting` (`case-clients/client-link.bypass.ts`: `outside: true`, `audit: "per-firm"`, not named `job:<queue>`, breaker F2 on #5109). It reads firm and client ids only, and writes each such firm's platform.bypass line first (`touchEachFirm`). A firm whose line fails is skipped and logged (`case_clients_link_firm_skipped`); the other firms are queued, then the run fails (P-607, as the deadline sweeps do).

**Behaviour change (for the tech lead):** the waiting list now runs on the first poll, then at most once every `CASE_CLIENT_LINK_CHECK_MS` (Sample default 10 minutes, never under a minute: breaker m3), not on every 10-second poll. Each listing writes one platform.bypass line per firm with a waiting client. A client whose link keeps failing would otherwise add 8,640 lines a day to its firm's trail; this caps it at 144, the deadline sweeps' rate (breaker F4 on #5109). The link job itself is keyed on the firm's oldest waiting client, so queueing it less often loses nothing; pg-boss still retries a failed job.

## Plan (done)
1. Moved the two registrations (`CaseReports` → `features/case-reports.ts`; `CaseTaskHostsStart` → `features/case-tasks.ts`). `check_csr1_reports.ts` now imports `CaseReports` from the feature file.
2. `live.ts`: the waiting list on `LINK_WAITING_USE` with `touchEachFirm`, plus the `linkCheckMs()` throttle. `prospect-won.ts`: its command on `cases.prospect-won.catch-up` with each firm's line and `withFirm`.
3. Walls: new scratch fixture `tests/fixtures/csw3/csw3-part4-access-walls.sql` (case_task, review_finding; never a migration). The other tables these files read are walled already.
4. New section `clientsAndAccess` in `check_csw3_firm_scope.ts`: two Sample firms, walls on. Each pass line reads back a value only a firm-scoped read can give.
   * reports: each owner's open cases by stage and open review findings equal the owner's own SQL count of that firm, above zero. Fail: neither equals both firms together.
   * task hosts: firm A's badge counts its own unassigned cases, and B's badge never counts A's. A task on A's case and on A's client is labelled from the walled rows. Fail: a task on B's case or client asked by A is 404 and names nothing. Each officer's My Tasks lists its own firm's after-filing item (case_task walled). Fail: never the other firm's.
   * the poll: one tick makes each firm's won prospect a client in its own firm, with the person asked for in that firm and a catch-up line in each trail. It also queues each firm's link job with that firm, keyed on its waiting client, with one `case_clients.link_waiting` line per firm. Fail: no job is queued on the bypass, in another firm or naming the other firm's client. A second tick inside the wait lists nothing. With firm B's line unwritable, B is not queued, A still is, B's skip is logged and the run fails (review r1 N1). The `link_waiting` lines are counted from this process's own audit port, because the copy's API runs its own poll.
   * the catch-up's command, run as a separate process against the copy: it logs its own `platform_bypass` crossing on `cases.prospect-won.catch-up`, adds a catch-up line to firm A's trail, and tries firm A's won prospect in firm A. The real FoPersonPort finds no fo_prospect row for the Sample event, so the prospect is named failed in firm A and no client is made anywhere.
   * census: a fail line shows `NO_ENTRY` catches a command-line main block planted in a PROVEN file.
   * the link job (real FoPersonPort): firm A's job in firm A links A's waiting client. Fail: a job in firm A naming firm B links nothing and B's client still waits. Then B's own job links B's client.
5. Census: ALLOW 25 → 19, PROVEN 39 → 43, SETS_FIRM 5 → 7.

Done when: on fresh isolated copies, `check_csw3_firm_scope` passes twice with the six files moved and the new clients and access section (reports, task hosts, the poll and the link job, each firm's own and never the other's, walls on); `check_csr1_reports`, `check_pf12b_bypass_audit`, `check_bypass_uses`, `check_tk3_task_queues`, `check_csk1_client` and `check_pf23m_log_calls` pass; the census holds ALLOW at 19, PROVEN at 43, SETS_FIRM at 7.

Stop after 3 tries.

Duplicate check: searched the open PRs (titles; the files of #5139, #5284 and #5094, the only CS-W3 PRs: none touches the six files), BACKLOG.md (CS-W3, CS-W4, CS-K1, CS-R1, CS-T1 rows: no part 4 work on these files), qa/BUGS.md (no CS-W3 clients or access bug), branches `claude/runtime-csw3*`; none.

Requirement text: `task-spec.py CS-W3` answers "no Release 1 row"; the row text used is BACKLOG.md's CS-W3 row, the hand-over (`qa/reviews/claude-runtime-csw3p4-handover.md` on #5284's branch) and the Lead's brief.

Mutation: with the waiting list's `asBypass` removed (the list run in no firm; restored after), on a fresh copy of the final code: the three link-job lines fail (nothing listed, so no job queued and no line written): 113/116 (111/114 on the first commit). The command's pass line needs the command's own `platform_bypass` log line on `cases.prospect-won.catch-up`, so a command without `asBypass` fails it; that mutation was not run separately. The census NO_ENTRY line fails if `CaseReports` or the TaskHosts registration returns to its old file. The new setup lines assert that case_task, review_finding and the waiting clients read nothing as xr_app with no firm.

## Checks
The walls suite on the fix round's code (see Review and break); the other suites on d8c08afeb3. Each fresh copy was built from the branch, then started and stopped around its run.
* `check_csw3_firm_scope` on fresh isolated copies, twice on the final code: run 1 exit 0, 116/116; run 2 exit 0, 116/116. On d8c08afeb3: 114/114 (and the reviewer's and the breaker's own copies, 114/114 each). Baseline on main before the change: 96/96. The mutation run is above.
* `check_csr1_reports` exit 0, 43/43; `check_pf12b_bypass_audit` exit 0, 70/70; `check_bypass_uses` exit 0, 52/52; `check_tk3_task_queues` exit 0, 32/32; `check_pf23m_log_calls` exit 0, 15/15; `check_csk1_client` exit 0, 64/64 (its own fresh copy, by its usage line).
* `check_tk4_task_hosts` exit 1, 23/24: TK7 (a database constraint's error code for a `localtime` zone, 22023 rather than 23514) fails the same way on plain main in this container, so it is pre-existing and not touched here.
* `--changed` selects nearly every suite (files that read all of api/src), so only the suites of the touched files ran here; the PR's check runs the rest.
* eslint on the changed code files: clean, except the 4 pre-existing `no-explicit-any` in `check_csw3_firm_scope.ts` from main (lines 166, 172, 616; the hand-over's lint note). `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 at base, 413 now.
* No screen changes, so no walk at 1440 px is owed; the reports, tasks and poll run through the API and in-process in the suite.

Docs read: none (no new library API; the moved classes are the same code; `defineBypassUse`, `touchEachFirm` and `withFirm` are this repository's own)

Card unchanged: no module gains or loses a table or test file in its frozen lines. The row fragments carry it: new `MODULE.cases.rows/CS-W3-4ca.md` (the new use, the throttle, the two registrations' new homes); `FO-8.md`'s command entry is unchanged in name and now runs on its bypass use; `CS-R1.md` and `PF-29c.md` now name the feature files that register.

Explainer: nothing visible changes on the demo. Clients still waiting for their front-office link get their link job queued once CS-W4 forces the walls (today the job would silently never be queued). The case figures, the task labels and badge, and the won-prospect catch-up keep working with the walls on.

Cost: US$0, live AI off.

## Review and break
(filled in after the review rounds)
