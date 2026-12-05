# Break report: PR #4470 part 2b (PF-29c, the task queues and bulk actions), round 1

Head `b333057ee`, branch `claude/clever-einstein-4h81vu`. API only, so the screen items in the brief (keyboard, 1024 px, 200 % zoom, uploads) do not apply.
Harness: a scratch copy of `tests/check_tk3_task_queues.ts`'s setup (every migration, the Sample firms, a Nest app with the real hosts, LocalIdentity tokens). All attacks went through HTTP. The scratch DB `xr_studio_brk_*` was dropped at the end. The script is outside the repo and nothing is committed. Times are from this cloud container.

## Findings

### M1 (Major): an Unassigned reader with `agent/task:assign` but not `view.all` sees tasks they cannot open, take, assign or bulk-reassign
* **What I did.** I removed `agent/task:view.all` from Case Manager, as TK3-3 does, and left `agent/task:assign`. Then, as that Case Manager, I opened Unassigned and acted on two of the rows it listed: a task on a case they can see, and a firm task.
* **Expected.** AG-13-62 (Unassigned queue access, `view.all` **or** `:assign`) is the reason this PR chose "or". A reader let in by `:assign` should be able to hand out the rows they see.
* **Actual.** Unassigned answered 200 and listed both tasks. Then `GET /tasks/:id` gave 404, `POST :id/take` 404, `POST :id/assign` 404, and `POST /bulk {action: reassign}` 404 "Nothing changed: 2 tasks could not be found."
* **Cause.** The queue's gate (`queries.ts:86`) lets in `view.all || assign`. The read rule for one task (`service.ts:147`, `readable`) and bulk's `unseen` check (`bulk.ts:198`) still need `mine || (host && view.all)`. So the "or" reader gets a list where every row answers "not found": a list they cannot act on, and a broken PF-3 promise ("listed means readable").
* **Reach.** No starter role has `:assign` without `view.all` (migration `20261114015002`, lines 1149-1175), so today only a custom role hits this. But it is exactly the case TK3-3 tests and names as the feature.
* **Fix direction (not done).** Read and bulk-reassign an unassigned open task for `:assign` holders who can see its host, or tie the gate to the read rule.

### m1 (Minor): a made-up page link (cursor) with a BC or year-0 date gives a 500
* **What I did.** Sent `cursor` = base64url of `{"d":"-271821-04-20T00:00:00.000Z","i":<uuid>}`, then the same with `"0000-01-01T00:00:00Z"` and `"-004714-01-01T00:00:00Z"`.
* **Result.** 500 "Internal server error" on both `/mine` and `/unassigned`. `Date.parse` accepts these dates, but PostgreSQL or Prisma rejects them.
* **Where.** `queries.ts:27` accepts any date `Date.parse` can read.
* **Expected.** 422 "A page link from this list", as every other bad cursor I tried got: garbage, `null`, numbers, arrays, too long. No data leaks, but it fails PF-3's "every refusal is a problem, never a 500".

### m2 (Minor): the `hostType` and `hostId` filters reveal what a Restricted task is on
* **What I did.** Made a task for a Case Officer on a case they cannot see. Their My Tasks shows it as `host: "RESTRICTED"`, `hostType: null`, as AG-13-67 (Restricted rows: no host name, page, type or context) requires (`service.ts:136-138`).
* **Actual.** `GET /mine?hostType=case` lists it and `?hostType=firm` does not, so the type leaks. `?hostId=<case id>` lists it with `total: 1`, which confirms which record it is on when the reader can guess or remembers the id.
* **Where.** `queries.ts:56-57` filter on the raw columns.
* **Why Minor.** The task is the reader's own, and the leak is only the type, plus a confirmation of a known id.
* **Expected.** Restricted rows never match a host filter.

### m3 (Minor): Unassigned can show an empty first page and `total: 0` while a task the reader can see is waiting
* **Setup.** 10,000 unassigned case tasks the reader cannot see, plus one unassigned firm task with no due date (sorted last). The reader is a Case Officer with task `view.all` and own-only case access.
* **Actual.** The first page answered `items: []`, `total: 0`, `totalCapped: true`, with a `next` link. It took 11 pages to reach the one visible task, 10 of them empty.
* **Cause.** It behaves as built: at most 5 batches per page (`queries.ts:107`), and the count reads only the first 2,000 rows by due date (`queries.ts:94-96`).
* **Why it matters.** "0 (capped)" reads as "nothing to do" in a large firm. The p4 screen needs to say "at least / keep looking", or the count needs a host-aware query.

### m4 (Minor): a bulk "Due date…" (reschedule) that changes nothing still bumps the version and writes an audit line
* **What I did.** Rescheduled the same task twice to `2026-12-07 09:00`.
* **Actual.** Both calls answered `changed: 1`. The version went 1 → 3, with two `plat.task.bulk.reschedule` audit lines.
* **Where.** `bulk.ts:236-237` always returns data. Reassign and reprioritise skip a no-op (`bulk.ts:232-233`).
* **Effect.** Stale-version 409s for other people's open edits, and noise in the audit log (BR-14, one audit line per changed task).

## What held
* **Query strings.** `?status=OPEN&status=COMPLETED` (an array), `status[x]=` (an object), `who=BY`, and `limit` of 1000, 1.5, -1 or empty all give 422, never a 500. `limit=1e2` is read as 100 (no harm).
* **Cursors.** Garbage, JSON `null`, numeric `d`, arrays and over-long cursors give 422. A far-future date and an upper-case id page normally.
* **Hidden hosts in Unassigned.** Absent for an officer, and absent from `total` and from a `hostId` filter. With case `view.all` removed, the Case Manager's Unassigned `total` and badge count only visible hosts (1 and 1).
* **Bulk body.** Duplicate and mixed-case ids are counted once (`changed: 1`, one audit line). An id padded with spaces gives 422.
* **Bad bulk bodies, all 422.** Empty array, string `ids`, no or unknown action, an extra field, non-UUID or numeric ids, reassign without `assigneeStaffId`, `__proto__`.
* **Bulk size and empty body.** 201 bad ids give 400 before the per-id checks. A `null` body gives 400.
* **Bulk reassign targets.** A suspended person, another firm's person, an unknown id, and a person with no task keys each give 422 with the field named. An upper-case staff id is accepted.
* **Wrong state.** Closed tasks mixed with open ones give 409 for complete, reprioritise, reassign and reschedule, naming only the closed id. Archiving a done and a cancelled task gives 200 (`changed: 2`). Archiving again gives 404, so archived means not found.
* **Hidden or other-firm ids in bulk.** 404 naming only the ids the caller sent. Nothing changed (TK3-5's other-firm case also held).
* **Concurrency.** Two bulk reprioritises over the same 150 ids in opposite order, plus a bulk reassign of 100 and 20 single PATCHes, all ran at once in 1.8 s.
  * No deadlock and no 500.
  * The single edits that ran after the bulk got a stale-version 409. One that ran first succeeded.
  * Final versions match the sum of the changes (50 at v3, 99 at v4, 1 at v5), with 401 audit lines (150 + 150 + 100 + 1).
* **Bulk timing.** 200 case-hosted tasks completed in 0.8 s, inside Prisma's 5 s transaction limit. Three parallel bulk reschedules of the same 200 ids all answered 200.
* **Reschedule zones.** Reschedule keeps the task's zone. A task with no zone and no host zone takes the reader's office zone (Toronto). A time in the DST gap (`2027-03-14 02:30`) moves forward to 03:30 EDT, without an error.
* **Day windows across DST.** Days that change clocks at midnight end correctly: America/Santiago (6 Sep 2026), America/Havana (14 Mar 2027). Australia/Lord_Howe's half-hour change also holds.
* **Scale.** With 10,000 unassigned tasks:
  * Unassigned answers in about 55 ms at limit 50 and limit 100.
  * The badge answers in about 27 ms (`tasks: 2000`, `tasksCapped`).
  * An officer's mostly-hidden Unassigned answers in about 110 ms.

## Not attacked
* The p4 screen items (keyboard, zoom, 1024 px): no screen in this PR.
* Uploads: there is no upload in this API.
* Home across a DST day: covered by TK3-10 and by the same `edgesAt` as above.

Verdict: Changes
