# Break report: R1.75 part 2c (PF-29c, "My Tasks, Unassigned and handover", the rest of p2), round 1

Head **4c7b9b29e06f7d3203e6f65b25f556260907eff8** (branch `claude/tender-cray-4kfmy8`). API only. Scope: `pr-p2c-body.md`. The lane changed the
shared checkout while this ran: HEAD moved to bb89fc52, and there were uncommitted edits to service.ts, hosts.ts, the migration and the check.
So every result below comes from a clean `git archive` of 4c7b9b29 in the scratchpad. The PostgreSQL scratch database was built from every
migration, with PF-3's Sample firms and a Nest app with the real hosts and the notifications feature, and dropped at the end. The harness was
`…/scratchpad/break_p2c.mts`. Port :4400 was never used.

## Findings

**M1 (Major). A title or category the service accepts gets a 500 from the table's new word check.**
* What I did: `POST /api/platform/tasks` with these titles: "①", "❶", "〇", "々" and "🄁" (U+1F101, a digit with a comma). I also tried "①", "〇" and "❷" as a category, and `PATCH` of an existing title to "①".
* Expected: 201, or a 422 on the field. The PR says the table rule is "coarser than the service's" and that the service's Unicode test "stays the real rule".
* Actual: 500 `{"statusCode":500,"message":"Internal server error"}` for each one (Prisma P2039 / 23514 `plat_task_words_check`).
* Cause: the table removes whole blocks that hold letters or digits the service's `\p{L}\p{N}` test counts:
  * `　-〿` holds 〇 (Nl) and 々, 〻 (Lm/Lo);
  * `←-⯿` holds ①-⒛ (No) and ❶-➓ (No);
  * `\U0001F000-\U0001FAFF` holds 🄀-🄌 (No).
* So in these blocks the table is stricter than the service, and the user gets a plain 500, not RFC 9457 Problem Details (STANDARDS §4 [M]).
* Where: migration `20261201114500_…/migration.sql:24-26`; service.ts:33 (`HAS_WORD`) and :40/:43 (Title, Category); the write at service.ts:240 and :346.
* Note: the uncommitted edit seen in the working tree (`TABLE_STRIP` added to `HAS_WORD`) turned these into 422s when run on that tree. It is not on this head.

**m1 (Minor). A repeated create with the same key can be refused, because checks run before the key lookup.**
* What I did: created a task on a lead person with key K (201). I then merged that person into another, and sent the same body with K again.
* Expected (STANDARDS §4 idempotent create): 200 with the first task.
* Actual: 422 "This record was merged into another".
* Cause: the host lookup, the merged-away refusal, the `:assign` check and the zone check all run before `lockRequestKey`/`findFirst` (service.ts:221-227 against :230-237).
* The same applies if the maker loses `agent/task:assign`, or if the record goes out of their sight, between the two sends.

**m2 (Minor). A repeat after archiving returns a task the caller cannot open.**
* What I did: create with a key, complete, bulk archive, then send the same request again.
* Actual: 200 with the archived task's id. `GET` on that id is 404.
* Cause: the key lookup ignores `archivedAt` (service.ts:232).
* Defensible as "same answer". It is noted here so p4's screen does not open a dead link after a retry.

**m3 (Minor). My Tasks ignores `limit` on its last page and undercounts the total.**
* What I did: an officer with 251 open after-filing items called `GET /mine?limit=1`.
* Actual: one page with **200** items, and `total` 200. The 51 others are not counted, and `totalCapped` is not set.
* Cause: case-tasks-host.ts:224 (`take: 200`) and queries.ts:95-100 (all items appended to the last page; the total adds only the ones read).

**m4 (Minor). After-filing items of a closed case stay in My Tasks.**
* What I did: an open after-filing item with a CURRENT stage on a CLOSED case where the reader is officer.
* Actual: listed under "No due date", and complete answers 409 "Complete on the filing page."
* Cause: there is no `status: OPEN` filter on the case (case-tasks-host.ts:221-222). Whether a closed case's filing page still takes it is unconfirmed. This may be intended; flagged for the reviewer.

**m5 (Minor). A firm zone stored outside the settings API gives a 500.**
* What I did: stored `platform.time_zone` = "asia/kolkata", "Mars/Phobos" or "posix/Asia/Tokyo" by SQL.
* Actual: create with a due date, `GET /mine` and bulk reschedule are all 500. The cause is `readSetting` throwing ("no longer fits its schema"), reached through `offices.zoneFor` before `zoneIn` (service.ts:192, :200; settings.ts:91).
* Not reachable through the settings route, which refuses these values. The PR's "even when it comes from the firm's own setting, instead of a server error" holds only for a value the runtime accepts and PostgreSQL does not (US/Pacific-New).
* Mostly pre-existing in `readSetting`.

**m6 (Minor, cost). Bulk reassign sends one notice per task, with a preference read for each.**
* Reassigning 200 tasks gave 200 rows of "task assigned" to one person in 1.9 s (bulk.ts:77 → store.ts:31, a prefs read per call).
* This matches the stated rule (one per task). It floods the recipient's "Work handed to me" list, and is noted for p4/p5.

## What held
* **Idempotency-Key:**
  * 20 parallel creates with one key gave one row, one 201 and nineteen 200s, in 345 ms.
  * Two firms with one key made two tasks.
  * `K` and `"K"` are the same key (200, same id).
  * Header sent twice: 400. A 256-character key: 400; 255 characters: 201.
  * Key order in the body does not matter; a padded title is a different body (422 IDEMPOTENCY_KEY_REUSED).
  * A repeat after an edit returns the current task (v2).
  * A repeat after the assignee was deactivated: 200, and no second notice.
  * READ_ONLY with a key: 403.
  * The trigger refuses changing or clearing `request_key` (23514).
* **Titles:**
  * Thai, Hebrew, Hangul, "e"+U+0301 (stored NFC "é"), "12345", "Ⅻ", "x²", "ℕ", fullwidth "１２３", Tamil "௧", "ー", "ـ" and a keycap emoji: 201.
  * Padding with Ogham, figure and narrow no-break spaces is trimmed.
  * Zero-width space, RLM, LINE SEPARATOR, Mongolian vowel separator, filler only, blank braille only, combining marks only, a tag-sequence flag, "∑∞" and "・": 422.
  * 200 characters "あ": 201; 201 characters: 422.
* **Merge chain:** 63 and 64 merges are named after the survivor. At 65 the lead owner (not assignee) gets 404. A 2-cycle answers in about 60 ms, the task reads, and a new task is refused (422). Old tasks on a merged-away person can still be edited and assigned (200).
* **Savepoint:** a host failing with a parallel straggling query inside a transaction, called twice in one transaction: it sees nothing, the next host answers, and the transaction goes on. 10 parallel edits: all 200.
* **After-filing items:**
  * Shown only to the current OFFICER: team row by actor id or by staff id; not for an ended row.
  * Complete by another officer, the Owner, another firm, or on an ended row's item: 404.
  * An uppercase id or a missing version still gives 409 CASE_ITEM.
  * assign, cancel, edit, get, take and reopen on an item id: 404. Bulk complete: 404. The item stays open.
  * Hidden by the status=COMPLETED and window filters.
* **Notice:**
  * Once per task on create, Assign and bulk. None when assigning to myself, and none on a keyed repeat.
  * Reassigning back and forth keeps one row per task, set unread again.
  * Giving a task to a deactivated person: 422.
  * Someone who lost access (no task view.all) loses the label. An archived task's notice has no label and no link. Another firm sees nothing.
* **Zones:**
  * "utc", "Utc" → UTC; "etc/utc" → Etc/UTC; "us/eastern" → US/Eastern. Aliases are kept as IANA spells them (Asia/Calcutta, Europe/Kiev).
  * GMT, EST5EDT, posix/…, a trailing space, and a misspelling: 422.
  * Every zone Node's ICU lists is in `pg_timezone_names` here, so the office fallback gap could not be reached.
* Not tried: the database going down during the zone read.

Verdict: **changes needed**: one Major (M1, a 500 on titles the service accepts; the uncommitted fix in the working tree would close it once committed) and six Minors.
