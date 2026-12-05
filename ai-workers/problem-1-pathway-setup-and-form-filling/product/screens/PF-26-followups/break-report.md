# Break report: PF-26 erasure follow-ups (R1.34 one-person data export; PF-21d front-office eraser), round 1

PR #4534, branch `claude/runtime-pf26-erase-followups`, head 5ed0b0fa3335c4e3454c7dbb0d7e19a54c46bac9. Breaker, focus: personal data and concurrency.
Scope: the two changes only. (1) `eraser.ts:98`: `awaiting_other_eraser` now also counts READY exports whose `records` include the record. (2) `service.ts:41-46, 230`: the build fingerprints the identity it read; finish re-reads it FOR SHARE and records FAILED "(changed)"; the attempt's file is deleted unless READY is recorded.

How: probe `/tmp/claude-0/-home-user-xpatready/58354d26-5c31-5527-93a3-a07275534d2c/scratchpad/probe/fu.mts`, scratch DB `xr_breaker_fu_<pid>` (dropped afterwards), all migrations. The real `PersonExports.build` and `frontOfficeEraser.erase` run on two pooled connections as xr_app (`new Db()`, PF-12 walls, `withFirm`). Proxies around the transactions pause each side at chosen points (before finish, after its FOR SHARE, before its commit; eraser after its FOR UPDATE, before its first change, before its commit). While a side is paused, `pg_stat_activity` confirmed the other side really waits on a lock. Files go to `fakeFiles`. Base suites at the head: check_pf26_person_export 38/0, check_pf21d_fo_eraser 55/0. :4400 not touched.

## Findings

### F1 (Major): a merge after the snapshot lets an erasure answer ERASED while a READY export holds the merged record's old words
- **What I did (probe S5):** person L (`S5LoserWords`) is exported on its own. After the build's snapshot, L is merged into S (`merged_into_id`; the merge only marks L, so L's identity fingerprint does not change). The erasure of S starts. Its eraser locks only S FOR UPDATE (`eraser.ts:153`). It reads the merged-away list without a lock (`:157`) and counts exports (`:162`); L's export is still QUEUED, so it counts 0. I paused the eraser there, before its first UPDATE (`:168`), and let finish run. Finish locks [L] FOR SHARE, which nothing blocks because the eraser has not touched L yet. The fingerprint matches, and finish commits READY. The eraser then anonymises L and commits.
- **Expected:** KEPT, "case, complaint or export rows 1", or FAILED "(changed)".
- **Actual:** `ERASED: Cleared: person 1, merged-away records 1.` The export is `READY` and its file contains `S5LoserWords`. L now reads `∅|Erased person 1145661279`. Through the job, an all-ERASED run ends COMPLETED.
- **Why:** the guarantee "whichever commits first, the other sees it" (doc comment at `service.ts:223-227`) holds only for rows the eraser locked before it counted. Merged-away records are locked only later, by the UPDATE. The same window opens when a merge lands between the eraser's list read and its UPDATE (C8 shows that a merge after the snapshot leaves `records` = [L] only).
- **Severity:** Major. It needs a merge and an erasure inside the build's window, but it breaks exactly the property this PR adds. (Not a fix request, only where the gap is: the people set is counted before it is locked.)

### F2 (Minor): finish and the eraser deadlock when a merged record sorts before its survivor
- **What I did (probe S6):** export of S with records [S, L], where L's id sorts before S's. The eraser holds S FOR UPDATE (`eraser.ts:153`). Finish locks L FOR SHARE (`order by id for share`, `service.ts:43`), then waits on S. The eraser's merged-away UPDATE of L then waits on finish.
- **Actual:** after 1.1 s, `40P01 deadlock detected`, and finish was the victim. The eraser answered ERASED. The row stays QUEUED, and the attempt's file was deleted (the store count did not change). The job retry rebuilds from the erased words, so no personal data leaks.
- **Severity:** Minor. Lock order is the reverse of the eraser's: the eraser locks the survivor first, then the merged records. If PostgreSQL picks the eraser as the victim instead, the whole erasure rolls back and waits for the next run. The brief asked for this check; the deadlock is real.

### F3 (Minor): the fingerprint covers names, email and phone only, so a second erasure's other clears are missed
- **S7:** a record that is already anonymised (given NULL, "Erased person 77", no email or phone) gets a new lead whose `source_detail` is `S7SecretWords`. The erasure commits after the snapshot: `ERASED: Cleared: leads 1.` Finish sees the same fingerprint and records **READY, and the file still holds `S7SecretWords`** (the lead now reads ∅). That contradicts "a READY file never holds words already gone" (`service.ts:225`).
- **C6:** the eraser also clears `language` and `time_zone` (`eraser.ts:30`). A change to those fields alone gives READY with the old values.
- **Severity:** Minor. A first erasure always changes the name, so only a repeat erasure or a fields-only change gets through.

### F4 (Minor): one export is counted twice in the erasure note
- **N1, export [S, L], erase S:** `KEPT … case, complaint or export rows 2` for one export and one file. The count runs once per person in `people` (`eraser.ts:164`), and `ANY(records)` (`:98`) now matches both S and L. The outcome (KEPT) is right; the note overstates. Introduced here: before, only `person_id` matched.

### F5 (Minor, nit): `concat_ws` drops NULLs and does not escape '|'
- **C4:** given 'C4Ann', family NULL → given NULL, family 'C4Ann': same fingerprint, READY.
- **C3:** ('C3A|C3B', 'C3C') → ('C3A', 'C3B|C3C'): READY, and the file still has the given name `C3A|C3B`.
- The words are the same characters re-split across fields, so no erased words survive.
- NULL vs '': cannot collide. '' is kept as an empty element, and an empty email is refused by a check (C5 threw; that attempt's file was deleted).

## What held
- **S1 / S4:** the eraser commits first. Lock held before counting or before commit; finish's FOR SHARE was seen waiting (`waiting=1`). Eraser ERASED, export `FAILED|(changed)|`, no file.
- **S2 / S3:** finish first. FOR SHARE held, before or after the READY update; the eraser's FOR UPDATE was seen waiting. The eraser re-reads under READ COMMITTED (the job's own default) and answers KEPT, export rows 1. READY file present.
- **No deadlock** in the one-record cases, or when the survivor's id sorts first.
- **N1 edge cases:**
  - An upper-case id in `records` is normalised by `uuid[]` and counted.
  - An EXPIRED row is not counted (as documented, N2).
  - Another firm's READY export that names the uuid in its records is not counted (`firm_id` filter).
  - A QUEUED row is not counted; the finish check covers it.
- **F3 (the identity check) works:**
  - C1: a change to a merged record only → FAILED "(changed)".
  - C2: changed then reverted → READY. That is fine: the build's RR snapshot equals the current words.
  - C7: no change → READY, under xr_app FOR SHARE with the walls.
- **Files:** across all scenarios, 10 READY rows ↔ 10 stored files. Every FAILED "(changed)" attempt, the deadlock victim and the attempt whose hook threw left no file. No recorded READY file was deleted. The lost-answer re-read (`service.ts:284-285`) keeps a recorded file. Out of this diff and unchanged: a failing re-read (`.catch(() => null)`) would still delete it.

## Findings by grade
- Blocker: none.
- Major: F1. A merge after the snapshot, plus an erasure of the survivor, gives ERASED (COMPLETED through the job) with a READY copy of the merged record's old words.
- Minor: F2 (deadlock, recovers by retry), F3 (the fingerprint misses a re-erasure's clears and language/time zone), F4 (export counted twice in the note), F5 (concat_ws NULL/'|' collisions, no erased words survive).

Verdict: Changes 5ed0b0fa3335c4e3454c7dbb0d7e19a54c46bac9
