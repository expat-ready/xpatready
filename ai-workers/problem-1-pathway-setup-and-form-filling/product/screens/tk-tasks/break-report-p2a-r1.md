# Break report: PR #4421 (R1.75 part 2a, PF-29d's `fo_person` host and CS-T1's `case` / `case_client` hosts), head 66caad832d0ee6581aded136f33dcffa37fc04bf

Breaker, round 1. Focus: who can see what across modules, then the schema. Harness: tests/check_tk4_task_hosts.ts copied to
`/tmp/claude-0/-home-user-xpatready/f899cc57-d989-5a75-8645-9adf50fcd166/scratchpad/brk2/` (`base.mts` = the PR's check, 18/18 here; `p1.mts` = hosts,
`p2.mts` = concurrency and roles, `p3.mts`/`p5.mts` = load). Run each one from `studio/` with
`node_modules/.bin/tsx --tsconfig api/tsconfig.json <file>`. Each run gets its own scratch database on :54329, dropped at the end. I changed no repository file.
**Warning:** while I worked, another process edited the checkout without committing (case-tasks-host.ts, tasks-host.ts, hosts.ts,
service.ts and check_tk4: the hosts are now handed the transaction's `db`). That made some of my runs give misleading results. So I re-ran every
result below on a clean `git archive` of 66caad832 at `/tmp/claude-0/-home-user-xpatready/f899cc57-d989-5a75-8645-9adf50fcd166/scratchpad/head/` (the `h_*.mts` files).
The edit has since been committed on the branch as 2104884f8 ("review r1 I1"), which addresses M1. M2, m1, m2 and m3 are in code it does not change.
In p1, CASE_OFFICER's `agent/prospect:view.all` is removed, so Officer Two can only see their own leads and none of the unassigned ones.

## Findings

**M1 (Major): 10 task changes at once on case or fo_person tasks all fail with 500, and they hold up the app's database connections for 5 s.**
Repro (`h_p2.mts`, `h_p3.mts`, on the clean head): an officer on case X's team makes N tasks on X, then sends N `POST …/complete` at the same time.
N = 2, 4, 5, 6 and 8 all give 200. N = 10 gives **10 × 500**, each after about 5,090 ms. With 30 at once on Done, title edit and due edit, on case
and fo_person tasks: 500 ×30 on Done, plus 6-10 × 500 on each edit run. Firm tasks are 200 in every case.
Expected: all 200, or 409 when stale. That is the PR's own N1 measure, TK8 (20 at once, all 200), applied to a real host.
Cause: `change()` (service.ts:279-291) opens a transaction and then calls `readable(s, id, tx)` → `hostsOf` → `TaskHosts.see`. The
hosts read through their own injected `Db` (tasks-host.ts:28, 37-45; case-tasks-host.ts:86, 92, 99, 115-116), not through `tx`.
So each transaction needs a second connection from the same pool, which holds 10 (`walledPool`, the pg default). At 10 at once,
every connection is held by a transaction that is waiting for one more, until Prisma's 5 s timeout. This is the exact mechanism of round-3 N1,
which was rated Major. The PR fixes it only for `zoneOf`. TK8 passes only because FIRM_HOST makes no query (hosts.ts:151).
Every change route (edit, assign, Done, reopen, cancel) on every real host is affected. The uncommitted change in the checkout is
a fix for this. With it applied, the same runs gave all 200 up to 100 at once.

**M2 (Major): after a duplicate merge, every task on the merged-away person goes Restricted for good, even for the lead's owner.**
Repro (`h_p1.mts`, A10): OFF owns lead L of person B and adds a task (host B, context LEAD L), assigned to OFF. Then merge B into survivor S
the way FO-9b does it: `update fo_lead set person_id = S` (merge/service.ts:156) and `update fo_person set merged_into_id = S`.
Expected: OFF still reads the task with its name and link. AG-2-16 rule 2 says "Re-parent all, delete nothing", and
merge/columns.ts:4-6 says a reader follows `merged_into_id` to the survivor.
Actual: `GET` gives OFF `200 host:"RESTRICTED"`. Anyone else who held `task:view.all` and could see the lead now gets 404.
The same happens to tasks made in a PROSPECT context, because the merge also moves `subject_person_id` / `primary_contact_person_id` (service.ts:163).
Cause: front-office/tasks-host.ts:52 and :56 compare the lead's or prospect's person with `r.id` exactly and never follow
`merged_into_id`. The task can't be re-pointed either: `plat_task_write` refuses any change to `host_id`
(…pf29a_plat_task/migration.sql, the trigger). The merge's column register can't catch this, because
check_fo9b_merge reads only foreign keys and `plat_task.host_id` has none. Concept BR-9 ("the prospect page lists every task on its
`fo_person` host") loses those tasks after any merge, and Undo merge is the only way back.

**m1 (Minor): the `case` and `case_client` hosts accept any context, keep it, and show it to every reader.**
Repro (`h_p1.mts`, B4): OWNER creates `{type:"case", id:C2, contextType:"LEAD", contextId:<firm B's lead id>}` and gets 201, and the view returns
`context:{type:"LEAD", id:<firm B id>}`. Two more go through the same way (also 201, with the context returned):
`{type:"case_client", id:C2.client, contextType:"CASE", contextId:<another case>}` and a random uuid in CASE context.
Expected: a context that is not the host's own record is refused. The fo_person host already refuses one (tasks-host.ts:6, "a context of another person … nothing").
Cause: case-tasks-host.ts:101-104 and :118-122 never read `r.contextType` / `r.contextId`. The database check
`plat_task_context_check` allows any host and context pair. Once written, the context can't be corrected (the write trigger).
The concept shows the context on the record panel (BR-9), so it would show a wrong record. Only the uuid echoes back, and the
maker supplied it, so nothing new is exposed.

**m2 (Minor): a long name in astral characters makes the record unusable as a host.**
Repro (`h_p1.mts`, A11): a person named `"𠀀".repeat(100)` with a lead owned by OFF. OFF adds a task and gets `404 "No such record."`.
B7 is the same for a client named `"𠀀".repeat(150)`: the case and client hosts both give 404, and any existing tasks go Restricted.
Cause: hosts.ts:175 caps `v.label.length <= 200` in UTF-16 units, but tasks-host.ts:19-23 and case-tasks-host.ts:82 cut by code
points (150, 180 and 200 of them). Any name past roughly 92 astral characters (CJK Extension B, emoji) is dropped without a sound.
Related: tasks-host.ts:57 `p.stage.label.slice(0, 30)` can split a surrogate pair and leave half a character in the label.

**m3 (Minor): a blank-looking category is still saved.**
Repro (p2, D3): POST a firm task with `category` set to "ㅤ" (Hangul filler), "⠀" (braille blank) or "ᅟ". Each gets 201.
The new `plat_task_category_trimmed_check` (migration.sql:193) says "not only blank-looking characters" but strips only
U+0020, U+00A0, U+200B, U+3000 and U+FEFF. The service's `Category` (service.ts:39) has no word test, though `Title` has one (`HAS_WORD`).

## Attempts that held
* Lead whose owner is deactivated (A1) or suspended (A2): view.own Officer Two gets 404 to create and 404 to read. OWNER
  (view.all + assign) sees it as Unassigned, which matches leads.ts:116-117.
* Unassigned lead (A3): view.own gets 404 and OWNER gets 201. Prospect with no owner (A4): 404 for both, because "everyone sees all" is off,
  which matches prospects.ts:139.
* Primary contact of a CORPORATE prospect who is not its subject (A5): the owner gets 201, labelled "Contact Sample · Corporate talks P-…",
  typed Corporate; another view.own person gets 404.
* A lead of person B in a task whose host is person A (A6): 404. Context PROSPECT given a lead id, or CASE on fo_person (A8): 404.
  Firm B's person and lead, or a firm A person with firm B's lead (A9): 404.
* Upper-case uuids in `id` / `contextId` (A7): stored lower-case and read back named.
* Case where the reader's team row has ended (B1): 404 on both the case and the client. A client's file owner with no case (B3): 201 for
  them, 404 for another officer. Reader with view.all but no `agent/case:show` (B5): 404. Firm B's client (B6): 404.
* Writing the table as xr_app or xr_data (p2, D1): un-archiving, or editing an archived row, is 23514. DISABLE TRIGGER and DROP
  CONSTRAINT are refused (42501, not the owner). `SET session_replication_role` is refused. Calling the trigger function directly is refused (EXECUTE revoked).
  DELETE is refused. The triggers still fire for xr_app, so the REVOKE did not stop them.
* No service write breaks the new checks. Reopen clears the assignee and who-assigned together. Assign, Take, Done, Cancel and
  create all satisfy the pair, trimmed and zone checks. D5: Etc/GMT+5, America/Argentina/Buenos_Aires, Etc/UTC and
  America/Port-au-Prince are accepted. US/Pacific, utc and GMT get 422, never 500.
* Concurrency on the clean head: firm tasks give 200 for 10/30 at once. Fewer than 10 at once on real hosts give 200 (see M1). A due edit and a title edit on the same version give 409 + 200. Three Takes at once give 200 + 409 TAKEN ×2, naming
  the winner. A stale version with a due date gives 409 STALE. The assignee without :edit gets 403 on a due edit, 403 on a title edit and 200 on Done.

M1 (Major): host reads run on a second pool connection inside change()'s transaction; 10 concurrent changes on case or fo_person tasks give 10 × 500 after 5 s (service.ts:279; the hosts' own Db).
M2 (Major): tasks on a merged-away person go Restricted for good; the host doesn't follow merged_into_id (tasks-host.ts:52,56).
Verdict: Changes 66caad832d0ee6581aded136f33dcffa37fc04bf
