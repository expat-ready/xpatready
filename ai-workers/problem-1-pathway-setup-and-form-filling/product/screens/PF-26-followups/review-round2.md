# Review: PR #4534, R1.34 (capability R1.34), PF-26 (platform row 26: one-person data export) erasure follow-ups

Fresh reviewer, round 1, whole head `5ed0b0fa3335c4e3454c7dbb0d7e19a54c46bac9` (`git diff origin/main...HEAD`, 4 files).
Risky under REVIEW.md §5 (personal data, erasure): each Important must be fixed, or resolved with a one-line reason, before Approve.

**2 Important, 2 Nit, 1 Pre-existing**

## What I ran
* From the studio folder, Postgres on 127.0.0.1:54329 (already up):
  `tests/check_pf26_person_export.ts` exit 0 (38 PASS, 0 FAIL); `tests/check_pf21d_fo_eraser.ts` exit 0 (55 PASS, 0 FAIL).
* The builder's two mutations (logs in the shared scratchpad): the N1 count set back to `person_id` only turns the N1 check red; the F3
  comparison removed turns the F3 check red (`midRow` READY). Both are real fail-first tests.
* Two lock scenarios in a scratch database (`rv4534`, `rv4534h`, dropped after), copying the exact lock statements of `eraser.ts` and
  `finish()` (READ COMMITTED, the server default; `deadlock_timeout` 1s). Results under findings 1 and Nit 1.
* Journey test (`.claude/skills/journey-test`): **not applicable, no score**. The PR is API only (no screen, nothing a person clicks),
  and the skill's journeys are run through the UI.

## Answers to the brief's questions
* **Race, the export's own person:** closed in both orders. If the eraser commits first, `finish()`'s FOR SHARE waits on the eraser's
  FOR UPDATE (`eraser.ts:152-153`), then reads the committed row again (READ COMMITTED re-check), so the fingerprint differs and the
  export ends FAILED "(changed)". If `finish()` commits READY first, the eraser's FOR UPDATE waits, and its counts (new snapshot per
  statement, READ COMMITTED: `erasure/service.ts:187-200` sets no isolation level) see the READY row. The erasure transaction is not
  REPEATABLE READ, which would have broken this.
* **Race, merged records:** **not closed** (finding 1). The eraser locks only the person, never the records merged into them, and it
  counts before it changes them.
* **Undone-merge split-off in `finish()`:** yes. `finish()` locks `made.records`, the lineage the build read, so a record split off since
  then is still locked and compared.
* **Deadlock:** `finish()` updating `platform_person_export` against the eraser reading it is not a deadlock (the eraser takes no lock
  on export rows, and the update leaves `person_id` alone, so it takes no key-share lock on `fo_person`). The real deadlock is the lock
  order on merged records (Nit 1).
* **False FAILED:** acceptable. Only an edit that commits during the build's few seconds fails the export, the person sees the usual
  "could not be made. Try again.", and a retry succeeds. Failing safe is right for personal data.
* **Lost answer:** when `finish()` commits READY and its answer is lost, `finish()` throws and `recorded` stays false. The re-read finds
  `fileKey === stored.key`, so the file is kept. The new "failed" result has `fileKey` null, so the file is deleted, as intended. One
  hole is older than this PR (Pre-existing 1).
* **md5 and NULLs:** `concat_ws` skips NULLs, so (given NULL, family X) and (given X, family NULL) give the same fingerprint, and so does
  a `|` moved between fields. This does not matter for erasure: the eraser always writes "Erased person N" over the family name and
  nulls the rest (`eraser.ts:29-32`), so the fingerprint changes unless the record was already erased. A collision can only hide a
  swap that keeps the same words. Not a finding.
* **Does the merged-record test merge?** It sets `merged_into_id` and `merged_at` by SQL (`check_pf21d_fo_eraser.ts:198`). That is all the
  eraser reads, so it is a fair stand-in. But that check (and the N1 check's "undone merge", `:192`, which never merges at all: it only
  writes `records`) proves nothing this PR changed: it already passes on `origin/main` and passes under the N1 mutation (Nit 2).

## Findings

### 1. Important: race not closed for merged records (bug class: count before lock, TOCTOU)
`eraser.ts:152-159` and `:167-172`. The eraser takes FOR UPDATE on the person only. It runs `awaiting_other_eraser` for every merged
record (`people`) and only then changes those records (`ERASE_SQL` "merged-away records", `eraser.ts:34-39`). A merged record therefore
has no lock between the count and the change. Take a QUEUED export of record L, built before L was merged into P (its records are [L]).
Its `finish()` can lock L, see the fingerprint unchanged, and commit READY after the eraser counted 0 and before the eraser rewrites L.
The erasure of P then answers ERASED while a READY file holds L's old name, email and phone. That is what F3 was meant to stop, and the
new comment at `service.ts:222-227` ("Whichever of the two commits first, the other sees it") claims it cannot happen. The same gap
applies to an export of a former survivor that read a split-off record that has since been merged into someone else.
Evidence (scratch DB, the same statements): the eraser locked P and counted `count 0`. `finish` on [L] then printed its fingerprint and
set READY. The eraser then rewrote L. The end state was L `Erased` and the export `READY`.
Fix: right after `people` is read (`eraser.ts:156-159`), lock every record in `people` FOR UPDATE, ordered by id, before the KEPT_SQL loop.
The counts then wait for any `finish()` in progress and see its READY. Add a check: a QUEUED export of a merged record whose finish
commits between the person lock and the count.
This fixes the root cause. The fingerprint is right; the eraser's lock was too narrow.

### 2. Important: an export counted twice (bug class: double count, wrong data)
`eraser.ts:98`, run once per record in `people` (`eraser.ts:162-165`). An export of P made while L was merged into P has
`records = [P, L]` (lineage). When P is erased with L still merged, the loop counts it once for P (`person_id = P`) and again for L
(`L = ANY(records)`). The request's note then says "case, complaint or export rows 2" for one export. This is the common case (any merged
person with an export), and the number goes on the erasure request staff read. Before this PR it was counted once.
Fix: count exports once over all the ids: a single statement `… WHERE state = 'READY' AND (person_id = ANY($ids) OR records && $ids)`
outside the per-record loop, or keep this class out of KEPT_SQL's per-record sum. Add a check: an export with records [P, L], L merged
into P, erasing P gives "rows 1".

### Nit 1: lock-order deadlock (bug class: lock ordering)
`service.ts:43` (`order by id for share`) against `eraser.ts:152-153` and `:34-39`. When a merged record's id sorts before the person's,
`finish()` takes a share lock on L and then waits for P. The eraser holds P, then waits for L at its UPDATE. The result is a deadlock
(scratch DB: `ERROR: deadlock detected … while locking tuple`). `finish()` is always the one aborted, because it waited first. The build
then deletes its file and the job retries, so the data stays right; the cost is a wasted build. Finding 1's fix (the eraser locks
`people` before counting) shrinks the window but keeps the order P, then the rest. Locking `r0.personId` first in `finish()`, then the
rest, removes the deadlock.

### Nit 2: the merged-record check is labelled "fail" but proves nothing new (bug class: test proves nothing)
`check_pf21d_fo_eraser.ts:196-200`. This check passes on `origin/main` and under the N1 mutation, because the old `person_id = $2` query
already counted MGL's own export through `people`. It is a regression guard: label it "pass". It also misses the case this PR breaks
(finding 2: an export whose records include both P and L).

### Pre-existing 1: a failed re-read deletes a recorded file (bug class: error treated as absent)
`service.ts:284-285` (same code as `main`'s `won` path). If `finish()` committed READY but its answer was lost, and the re-read fails too
(`.catch(() => null)`), then `now2?.fileKey` is undefined, which differs from `stored.key`, so a READY export's file is deleted.
Download then answers FILE_MISMATCH. On a failed re-read, keep the file (rethrow) and let the job retry decide.

## Questions (left out, for the Lead's register)
* The fingerprint covers identity only (names, email, phone). A second erasure of a record already anonymised leaves those fields
  unchanged while it still clears leads, calls, bookings, language and time zone. An export finishing in that window would be READY with
  those words in it. This is rare, but the comment at `service.ts:226` ("a READY file never holds words already gone") is wider than
  what the code checks. Who owns this: part 2c, or a row?
* No test drives the real eraser against a build in progress (the F3 check changes `family_name` by SQL). Finding 1's new check would
  cover the merged case.

Verdict: Changes 5ed0b0fa3335c4e3454c7dbb0d7e19a54c46bac9
* Important 1: race not closed for merged records (`eraser.ts:152-172`): lock all `people` FOR UPDATE before counting.
* Important 2: one export counted twice (`eraser.ts:98`, loop `:162-165`): count exports once over all ids.
* Nit 1: lock-order deadlock (`service.ts:43`); Nit 2: mislabelled guard check (`check_pf21d_fo_eraser.ts:196-200`).
* Pre-existing 1: a failed re-read deletes a recorded file (`service.ts:284-285`).

---

# Round 2 (diff only: `git diff 5ed0b0fa3..ded9354eb`, head `ded9354ebcf5e647fb44515a61a654bd188adcff`)

**0 Important, 2 Nit, 0 Pre-existing** (new in this diff; round-1 Pre-existing 1 stays recorded on the PR, as agreed)

## What I ran
* From the studio folder: `check_pf21d_fo_eraser.ts` exit 0 (57 PASS / 0 FAIL); `check_pf26_person_export.ts` exit 0 (38/0);
  `check_pf26_person_export_port.ts` exit 0 (23/0).
* My own mutations, each a temporary edit restored with `git checkout` (the working tree is clean after):
  * Lock of every record removed (`eraser.ts:163`) → exit 1; the new I1 check is red with `"outcome":"ERASED"`.
  * Exports counted per record again (the round-1 query in the loop) → exit 1; the new I2 check is red with "export rows 2".
* A scratch-DB replay of the new lock order (`rv4534d`, dropped after): see Nit R2-1.

## Round-1 findings
* **Important 1 (race for merged records): fixed, root cause.** `eraser.ts:159-163` locks every record in `people` FOR UPDATE (ordered by
  id, after the person) before any count, so a finish step on any of them either commits first and is counted (READ COMMITTED, the
  counts run after the lock) or waits and sees the anonymised row. The new check (`check_pf21d_fo_eraser.ts:207-221`) really races:
  a second psql session holds LK FOR SHARE and inserts the READY export before it lets go, while the erasure starts; it fails without
  the lock (my mutation). If psql were slow to take its lock, the check would go red, never falsely green.
* **Important 2 (double count): fixed, root cause.** One statement over all ids (`eraser.ts:166-167`), added into
  `awaiting_other_eraser` once (`:171`); the per-record subquery is gone from KEPT_SQL (`:96-97`). New check `:201-206` ("rows 1",
  red under my mutation).
* **Nit 1 (deadlock): improved, one case left** (Nit R2-1).
* **Nit 2 (label): fixed** (`:200`, "pass … a regression guard").
* **Question (fingerprint scope):** `md5(row(...)::text)` keeps NULL, empty and `|` apart, and now covers language and time zone, which
  the eraser nulls (`service.ts:48-49`); build and finish use the same expression. The module-rows gap is now written down (wording:
  Nit R2-2).

## New findings (in this diff)

### Nit R2-1: a lock cycle remains with a chain of merges (bug class: lock ordering)
`service.ts:46` (export's person first) against `eraser.ts:163` (the erased person, then all by id). With M merged into L merged into P, M's
id below L's, and an export of L built while L was the survivor (records [L, M]), the export's finish holds L and waits for M, while the
eraser of P holds M and waits for L. Replay: `ERROR: deadlock detected … while locking tuple`. Here the **eraser** was the one aborted:
the erasure records "nothing was erased; the next run retries", and the next run counts the READY export, so the data stays right. This
needs a merge chain plus a concurrent build, so it is rare. If it is ever wanted: in `finish()`, take the share locks with `NOWAIT` and let
the build job retry, so the erasure is never the one that waits in a cycle.

### Nit R2-2: the fingerprint comment says the gap is covered (bug class: misleading comment)
`service.ts:41-42`: "an erasure that clears only those … is not seen here; the eraser's count covers that order (it locks first)". The
count covers only the order where the finish commits first. If the eraser commits first, a second erasure of an already-anonymised
record clears module words, the fingerprint is unchanged, and the export becomes READY with them. Say so: "not covered when the eraser
commits first; part 2c's". This is the gap round 1 asked the Lead to register; it is not a new finding.

## Notes
* This diff also commits round 1's `review.md` and a `break-report.md` to the branch (records, skipped under §2).

Verdict: Approve ded9354ebcf5e647fb44515a61a654bd188adcff
* Round 1 Important 1 and Important 2: fixed (root cause), each proved by a new check that is red without the fix.
* Nit R2-1: lock cycle with a chain of merges (`service.ts:46` against `eraser.ts:163`); self-healing, the erasure retries.
* Nit R2-2: comment at `service.ts:41-42` says the eraser-first order of the module-rows gap is covered; it is not.
