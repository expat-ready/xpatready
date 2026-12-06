# Break report: claude/gallant-bohr-qas9b2 at d8c08afeb3 (R1.3 walls between firms, CS-W3 part 4 "clients" and "access")

Scope: `git diff origin/main..d8c08afeb3`. Six case-side files leave ALLOW: case-access, case-reports, case-tasks-host,
case-clients/prospect-won and case-clients/client-link go to PROVEN; case-clients/live goes to SETS_FIRM on the new bypass
use `case_clients.link_waiting`. Isolated copy `brk_csw3` on :4497 only (PLATFORM_IDENTITY=local), stopped at the end. Live AI off, US$0.

Runs:
1. The suite `tests/check_csw3_firm_scope.ts 4497 xr_studio_brk_csw3`: **114/114 passed**.
2. A fresh copy (`CASE_CLIENT_LINK_CHECK_MS=3000 PROSPECT_WON_POLL_MS=1000`): Visitor visa released, cases k1 and k3 opened in sample-firm (A)
   and k2 in sample-solo (B), then the three walls fixtures (spike, part4, part4-access) applied by hand. Probes used staff
   tokens from `POST /api/platform/session/local` (user-O, user-R for A; user-S for B), with the running API's own poll.

Note: while I worked, someone else edited `prospect-won.ts` and `tests/check_csw3_firm_scope.ts` in this working tree
(uncommitted, "review r1 I1/N1"). I judged only the commit d8c08afeb3 and did not touch those edits.

## Findings

**M1 (Major): a PROVEN file still has an entry point that runs outside any request, with no firm and no declared bypass use.**
`api/src/case-clients/prospect-won.ts:223-240` (at d8c08afeb3) runs when the file is started directly
(`if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)`). It calls `catchUpProspectsWon(db, {...})`
with the default `each = (_f, fn) => fn()` (line 121). That means no `asBypass`, no `withFirm`, and no platform.bypass line
in any firm's trail. Its default database address is the owner's (`xr_studio`, which is a superuser with BYPASSRLS on the copy:
`pg_roles`). So the command reads every firm's outbox and writes clients in every firm, straight past the walls, and leaves
no audit line. Run as xr_app with the walls on, it reads nothing. Either way it breaks PROVEN's promise ("each prospect made
a client in its own firm, withFirm, the list on the poll's bypass use"). The census missed it because `NO_ENTRY`
(`tests/check_csw3_firm_scope.ts:785`, `/onModuleInit|onApplicationBootstrap|setInterval\(|asJob\(|registerJob|void this\.\w+\(/`)
does not catch a main-module entry like `process.argv[1]`/`import.meta.url`. Expected: the command runs as the poll does
(on the declared use, each firm's line written, each prospect handled in its own firm), or the file stays off PROVEN, and the
census catches this kind of entry. The other five files have no `process.argv` entry (checked at d8c08afeb3).

**m1 (Minor): audit volume has no backoff for a firm that is stuck.** `live.ts:94-100`. Each check (default every 600 000 ms)
writes one platform.bypass line per firm with a waiting client, even when nothing new can happen. The link job key is
`firm:oldest waiting client`, and pg-boss keeps a used key for good (`pgboss-jobs.ts:7-9`). So after that job has
dead-lettered, every later `enqueue` does nothing, yet the firm still gets a line every 10 min: 144 lines a day per firm,
forever (14 400 a day for 100 stuck firms). Observed: firm A got 3 lines and B got 1 in the ~10 s each waited for its job at
a 3 s check. The catch-up's `touchedEach` backs off to an hour (about 33 a day); this list does not.
It is in line with the deadline sweeps' 10 minutes, so it is not a blocker.

**m2 (Minor): one failed enqueue holds up the remaining firms for a full check period, and their lines are already written.**
`live.ts:90,100`. `linkChecked` is set before the listing. If `jobs.enqueue` throws for one firm (for example JobRefused), the
loop stops: the later firms already have their platform.bypass line, but no job is queued for them until the next check,
10 min later (before this change it was 10 s). The same 10-min wait follows a failed `findMany`.

**m3 (Minor): the throttle can be switched off from the environment.** `live.ts:30`. `CASE_CLIENT_LINK_CHECK_MS=-1` (or any value
from 1 to 199) is raised to the 200 ms floor, so the list runs on every poll: 8 640 lines a day per firm at the default 10 s
poll. The floor sits far below the 10-min intent (compare `pollMs`'s own floor).

## What held (tried with the walls on, through the API unless noted)
- Reports (`POST /api/platform/reports/query`): firm A's owner reads A's figures only (case_load = 2; B's own reads 1). User-O with
  `staffId` set to B's staff gets 403 OWN_ONLY. B's owner with `staffId` set to A's staff gets 200 with empty or zero figures on all four
  metrics (`caseScope` refuses a person who is not in the firm: `case-access.ts:27`; `frameOf` also pins `c.firm_id`). A `firmId` filter gives 422
  "not a field here", and an injected `staffId` gives 422.
- Tasks (`POST /api/platform/tasks`): a host on B's case or client gives 404. A host on A's own case with `contextId` naming B's case gives 404.
  A host on A's own client with a context naming B's case, or A's case of another client (k3), gives 404. An upper-case id is accepted for A's own
  case. A 5 000-character title gives 422.
- `GET /tasks/on` for B's case, B's client, or A's client with a context naming B's case: 404. `GET /tasks/:id` on B's task: 404.
  Bulk complete on B's task: 404 "could not be found". The badge, home, unassigned and mine pages show only the firm's own rows
  (suite: the after-filing items and unassigned counts on both sides).
- Offer and open-case on A's client by B's staff (`/api/runtime/clients/:id/offer`, `/open-case`): 404 "No such client."
- The poll in the running API with the walls on: waiting clients in A and B are listed on `case_clients.link_waiting`, each
  firm's line lands in its own trail, and both clients are linked within a few seconds by jobs run in their own firm.
  With nothing waiting, no audit line is written (only one info log per check). The check constraint was validated
  only when nothing was waiting (`convalidated = t` after a start with zero waiting). `!waiting.all` counts the skipped firms,
  so validation never runs while any client waits. The suite covers a failed line for one firm: that firm is skipped, the other
  is still queued, and the run fails.
- A waiting client whose `firm_id` (A) differs from its case's firm (B): the job is queued and run in the client's own firm
  (A), and the fo_person is made in A. The poll never crosses into the case's firm. The row's own firm is the wall, and
  the mismatch itself is older bad data, not caused by this change.
- The link job's last step, `case_client_validate_link_check()`, is SECURITY DEFINER and owned by `xr_studio` (a superuser),
  so it sees every firm's rows under FORCE RLS. A job in firm A therefore never "validates" while B's clients wait.
- Callers of case-access outside a request (keep-period reminder, person-export build): all run as PlatformJobs handlers
  inside `withFirm(job.firmId)`. The task hosts are reached only from request paths: task routes, notifications
  `labels.of` on GET. The case metrics are read only by the reports route. Moving the registrations to
  `features/case-reports.ts` and `features/case-tasks.ts` keeps the census rule "no start-up entry in a PROVEN file" for
  case-reports and case-tasks-host.

Verdict: Changes d8c08afeb3
