# Part 2c (PF-29c): the draft PR this lane could not open

(Opened by Lead 13 as draft PR #4548.) GitHub refused this cloud session's `POST repos/expat-ready/xpatready/pulls` (as it refused its PR edits and comments on #4470). For the tech lead:

1. Open a draft PR from `claude/tender-cray-4kfmy8` into `main` with the title and body below.
2. Read the migration `20261201233500_platform-tasks__pf29c2_request_key_rules` before the label (P-601).
3. The reviewer and breaker reports for the head will be beside this file (`review-p2c-r*.md`, `break-report-p2c-r*.md`).

Title: migration + changed shared contract (ports/notifications.ts, additive) — runtime: R1.75 — PF-29c part 2c: zone rule, #4421's carried items, Idempotency-Key, after-filing items in My Tasks, the task-assigned notice

Body (everything below the line):

---

**migration + changed shared contract (ports/notifications.ts, additive).** R1.75 "My Tasks, Unassigned and handover on screen and API", part 2c of the shape (`product/screens/tk-tasks/shape-r175.md`, p2): the rest of the p2 row, split from #4470 (merged 1 Dec) as agreed with Lead 11 and Lead 12. API only.

**What and why.** #4470 delivered PF-29c's queues and bulk. This PR closes the p2 row's remaining items: the zone rule left from part 1's review (N2-N4), #4421's five carried fixes, `Idempotency-Key` on task create (STANDARDS §4), the case officer's after-filing items read-only in My Tasks (P-806 (1)), and the "task assigned" notice through `NotificationPort`. It proposes, for the tech lead (BACKLOG is the Lead's file, P-314), PF-29c's corrected acceptance line: "a Case Manager without `:view.all` and without `:assign` → 403 on Unassigned" (AG-13-62; Lead 11's decision on #4470).

**Explainer** (schema, permissions)
* What changed: task create can be repeated safely with a request key (two new columns on the task table); the table also refuses padded titles and categories on new and changed rows; the rest is service behaviour, listed below.
* Why: STANDARDS §4 (idempotent creates), part 1's review (zones), #4421's carried items, P-806 (1), and the notice the shape names.
* What could break: nothing saved stops the migration (the padding checks are NOT VALID), and a row part 1 saved with padding is trimmed by its next change rather than refused; a caller that relied on a zone PostgreSQL does not know now gets a 422; a case officer now sees after-filing items in My Tasks.

In plain words:
* **Zones:** a due date's time zone is accepted in any letter case ("utc", "asia/kolkata") and stored as IANA spells it. A zone PostgreSQL does not know (a retired name like US/Pacific-New) is refused with a clear message, even when it comes from the firm's own setting, instead of a server error.
* **Merged people:** after a duplicates merge, tasks follow up to 64 merges, not 5. A person who was merged away takes no new task; add it on the surviving record.
* **Titles:** blank-looking padding (Hangul fillers, blank braille, no-break spaces) is trimmed, and the database now also refuses padding on new and changed rows. A title or category with no letter or digit (only emoji, punctuation or symbols such as "①") is refused by the service on the field (422). An older task saved with padding is trimmed the next time anything on it changes.
* **Safe repeat:** a create sent twice with the same `Idempotency-Key` makes one task. The key is optional, so callers without one behave as today.
* **After-filing items:** a case officer sees their cases' open after-filing items (C8.2) at the end of My Tasks under "No due date", read-only, with "Open the filing". They are never tasks; marking one done through the task routes answers "Complete on the filing page." (409).
* **Notice:** when someone gives you a task (on create, Assign or bulk reassign), you get a "task assigned" notification. Taking a task yourself, or giving one to yourself, sends none. The notice names the task only while you can still read it.

**What changed.**
* `platform/tasks/service.ts`: zones checked against PostgreSQL's `pg_timezone_names` (read once per process, any letter case; a failed read is an error, never "unknown"), including the office and firm fallback (N2, N4); `REPEATED` and the Idempotency-Key path in `create` (`platform/idempotency.ts`, as complaints); a `retired` host refuses a new task; padding trimmed; `told()` sends TASK_ASSIGNED in the change's transaction; `complete` answers 409 for an after-filing item.
* `platform/tasks/hosts.ts`: `cutText` (whole graphemes, `Intl.Segmenter`); `HostView.retired`; each host runs in a savepoint inside a transaction (one after another; a failing host no longer aborts the caller's transaction); `registerCaseItems`.
* `front-office/tasks-host.ts`: the merge chain in one recursive query, up to 64 steps; `retired` when merged; whole-character name cuts.
* `case-tasks-host.ts`: the after-filing items of cases where the reader is the current OFFICER, matched by the reader's own ids (a `view.all` Case Officer included), in their case scope; `cutText`.
* `platform/tasks/queries.ts`: My Tasks (assigned to me) ends with those items on its last page when no filter leaves them out.
* `platform/tasks/bulk.ts`: reschedule uses a record's zone only when it is on the list (the fresh reviewer's nit on #4470).
* `platform/tasks/notice-labels.ts` (new): labels notification items of kind `task` by `Tasks.canRead`.
* `ports/notifications.ts`: `TASK_ASSIGNED` (group WORK_HANDED_TO_ME) and item kind `task`, added lines only.
* Migration `20261201233500_platform-tasks__pf29c2_request_key_rules` (additive, no UPDATE): `request_key` and `request_hash` (NULL), their shape check, a partial unique index per firm, a never-changes trigger; the padding checks on title and category, NOT VALID (rows part 1 saved are not scanned).
* `prisma/schema/platform-tasks.prisma`: the two columns; N3's orphan comment line removed.
* `features/platform-tasks.ts`: the optional `NOTIFICATION_PORT` and `TaskNotificationLabels`.

**Done when** (`tests/check_tk3c_task_part2c.ts`, a pass and a fail each; 27 checks):
* C1 zone rule: "utc" and "asia/kolkata" are kept as UTC and Asia/Kolkata; US/Pacific-New is 422; a firm zone PostgreSQL does not list is 422 (not 500); Asia/Kolkata as the firm zone is used.
  * Mutation: `zoneIn` matching only the exact spelling -> C1 fails (exit 1)
  * Mutation: the office or firm fallback not checked against the list -> C1 fails (exit 1)
* C2 #4421's items: 10 merges still name the survivor, 66 are Restricted; a merged-away person refuses a new task, the survivor takes it; padding trimmed; the table refuses padded, emoji-only and punctuation-only titles and keeps Cyrillic, Devanagari, Arabic-Indic and CJK; a family emoji is cut whole; a failing host inside a transaction sees nothing and the transaction goes on.
  * Mutation: `MERGE_MAX = 5` -> C2 fails (exit 1)
  * Mutation: the `retired` refusal skipped -> C2 fails (exit 1)
  * Mutation: no savepoint around a host inside a transaction -> C2 fails (exit 1)
* C6 old padded rows (Lead 13, option 1): a row part 1 saved with padding is completed, assigned, edited and bulk-changed (200, title and category trimmed); a refused change (a stale edit, Take it on a held task) heals nothing; a new padded row is still refused by the table.
  * Mutation: `change()` without `healed(row)` -> C6 fails (exit 1)
  * Mutation: bulk without `healed(r)` -> C6 fails (exit 1)
* C3 Idempotency-Key: the same key and body → 201 then 200, one row; another body or person → 422 IDEMPOTENCY_KEY_REUSED; a malformed key → 400; no key → two tasks.
  * Mutation: the reused-key check without the maker -> C3 fails (exit 1)
* C4 after-filing items: the officer's My Tasks ends with the item (read-only, No due date, "Open the filing", `/cases/<id>`); a view.all officer sees theirs; another case's item, another officer, the Owner on the team as representative, and a window filter without No due date see none; completing it → 409, it stays open; another case's → 404.
  * Mutation: the current-OFFICER filter dropped -> C4 fails (exit 1)
  * Mutation: the 409 for an after-filing item skipped -> C4 fails (exit 1)
* C5 notice: a task given to someone on create and on Assign tells them once, and their list names it; a task given to myself tells no one.
  * Mutation: `told()` without the "not myself" rule -> C5 fails (exit 1)

Stop after 3 tries on the same test, then a "Question for the tech lead" comment. No `Completes:` line: p5 completes R1.75.

**Rules settled:** STANDARDS §4 (idempotent creates); P-806 (1) (after-filing items, read-only, never tasks; AG-13-65); AG-13-2 and AG-7-39 r10 (the notice, ids only); AG-13-67 (the notice labelled by the one read rule); #3635 review r2 M2 and break m1 (IANA names as named, retired names refused); p1 review r3 N2-N4; #4421 round 2's carried items.

**Checks and results.**
* `run-suites.sh --only` (the task, input, wall, schema and notification suites): `check_tk1_tasks` 42/0, `check_tk3_task_queues` 32/0, `check_tk3c_task_part2c` 27/0, `check_pf28_inputs` 51/51, `check_pf12_walls` 110/0, `check_pf3_platform_schema` 75/0, `check_pf18n_notifications` 34/0, `check_pf18np_port` 11/0, `check_pf18n2_lead_notices` 32/0. `check_tk4_task_hosts` 23/1: **Pre-existing, environment** (TK7's `localtime` row gets 22023 in this cloud container; origin/main fails the same line here, and CI's runner passed it on #4470).
* `typecheck.mjs` (CI's, 12 GB heap): no new type errors (15 known). `count-any`: 415, unchanged. `graph.mjs --check`: exit 0. The migration applies on a fresh database after every other migration.
* Mutations: 12 run, 12 caught (lines above). Mutation C4a first survived and found a real bug: a Case Officer holding `agent/case:view.all` (every starter Case Officer) saw no after-filing items, because a view.all scope carries no team ids. Fixed in 1541216f2 with a check for a view.all officer.
* Walk at 1440 px (P-352): not applicable, API only (no screen until p4).

**Review round 1 (4c7b9b29e):** reviewer Changes (`review-p2c-r1.md`: I1, I2, three nits), breaker Changes (`break-report-p2c-r1.md`: M1 = I1, six minors). Fixed in 842945417 and the next commit:
* I1 / M1: the table's word check refused titles the service accepted ("①", "々", "🄁"), a 500. The service now asks the same strip as the table (`TABLE_STRIP`, built from the migration's ranges), so such a title is a 422 on the field; C2 tests "①" and "々" (422) and the table (23514).
* I2: part 1 trimmed with `String.trim`, which keeps Hangul fillers and blank braille, so a saved row could have padding. The padding and word checks are `NOT VALID`: saved rows are not scanned, so no row can stop the migration; every new or changed row is checked.
* Nits: the notice label is cut to 100 characters (the list keeps up to 200 UTF-16 units); an empty `Idempotency-Key` header gets a sentence; the savepoint comment corrected.
* m1: a repeat with the same key is answered before the record and permission checks (it gets its task after the record was merged away); C3 tests it. m3: the after-filing items are capped at 200 with `totalCapped` past that. m4: a closed case's items are not listed; C4 tests it.
* **Kept, with reasons:** m2 (a repeat of a task archived since answers with its id, which then reads 404): the archive is what happened to it, and the repeat must not make a second task. m5 (a firm zone written by SQL outside the settings API, such as "asia/kolkata", gives a 500): the cause is `readSetting`, before this PR, and the settings route refuses those values; for the platform settings owner. m6 (bulk reassign of 200 tasks sends 200 notices): one notice per task is AG-7-39's rule (one per person, item and kind).

**Review round 2 (ccb868726):** reviewer Changes (`review-p2c-r2.md`: I2 still open), breaker Changes (`break-report-p2c-r2.md`: M1-r2, the same finding; ~1,050 fuzzed titles, no 500). NOT VALID only moved I2: PostgreSQL checks the whole row on every update, so a part-1 row with padding or a title like "①" could not be changed (500). The question went to the tech lead (`p2c-question-for-lead.md`).

**Round 3 (Lead 13 on #4548: "Lead allows round 3: option 1"), fixed in 62213dfc5:** the table keeps no word check (the service's rule, 422, is the only one); the padding checks stay NOT VALID; every change (edit, assign, take, complete, reopen, cancel, bulk) also writes the title and category trimmed (`healed()`), so a part-1 padded row heals on its next change. The migration stays additive (no UPDATE). C6 tests it.

**Judgement calls, for the reviewer:**
* `Idempotency-Key` is **optional** on task create (complaints require it): requiring it would break every caller and the existing suites before p4's screen exists. Recommend p4 always sends one, and a later row makes it required.
* The notice's link is the task's record page when the reader can see the record, else `/tasks` (that page arrives in p4).
* Minor 6 from p1's review r3 (records): round 2's Minors 1-3 (the audit-before test shows only in a race; an edit deep in a long description leaves no trace; subdivision flags and emoji-only titles are refused) stay as they are; named here so they are recorded (P-557).

**Migration in flight (WAY-OF-WORKING "Shared files"):** this adds columns and checks on `plat_task` only, a table this lane owns. Other open PRs carry migrations (for example #3840, #3647, #3478, #3411, #2129), none touching `plat_task`. Question for the tech lead: read the migration before the label (P-601).

**On the demo:** nothing visible yet (API only). With the demo running: `POST /api/platform/tasks` twice with one `Idempotency-Key`, and `GET /api/platform/tasks/mine` as a case officer with an after-filing item.

**Docs read:** `Intl.Segmenter` (grapheme granularity), MDN, read 1 Dec (built-in JavaScript, no package); PostgreSQL 18 `pg_timezone_names` and ARE `\u`/`\U` escapes, postgresql.org docs, read 1 Dec. No new package.

**Cost:** US$0 (no model call). Context share: this session continues after #4470 (one row, then hand-over).

**Card:** `MODULE.rows/PF-29c.md` in `platform/` (entry points, tables, tests), `MODULE.cases.rows/PF-29c.md`, and new `front-office/MODULE.rows/PF-29c.md`.

Duplicate check: searched open PRs (73 open, 1 Dec: "PF-29", "task", "idempot", "migration"), BACKLOG.md's PF-29c row, and main's code (`registerCaseItems`, `TASK_ASSIGNED`, `request_key` on plat_task); the p2 items are named only in #4470's body as split to this part. None.

---
_Generated by [Claude Code](https://claude.ai/code)_
