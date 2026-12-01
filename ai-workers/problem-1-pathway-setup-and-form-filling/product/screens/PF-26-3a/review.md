# PF-26 part 3a: independent review, round 1 (R1.34 "one person's data as an export, logged")

Reviewer: independent, fresh context (P-303). Diff `origin/main...HEAD`, head `bcedb896ff36d9cba455d430ee36e14dc2d8b4de`
(code at `f8fb9b138`). Rules: root `REVIEW.md` (severity, rounds), `.claude/skills/screen-review`, `.claude/skills/journey-test`.
Not a risky PR in REVIEW.md §5 terms: no money, permission, schema, migration or CI change. The eraser edit is an erasure-safety change, so it got the same care.

**Summary: 4 Important, 2 Nit, 0 Pre-existing.** The tests pass as the PR says. The sales sections come through
unmasked. Leads, prospects, calls, notes, company links and merges are read over the whole merge lineage. But the merges
section puts another person's data into the package (I1), and the F3 fix closes only part of the race (I2).

## Checks run (DB 127.0.0.1:54329 up; no lane setup, no prisma generate, no app port used: API only)
* `check_pf26_sales_export.ts`: **5 passed, 0 failed**. `check_pf21d_fo_eraser.ts`: **51 passed, 0 failed**.
* My own script, `/tmp/claude-0/-home-user-xpatready/2a6e01b7-e4a5-57d7-8751-5842eee952bc/scratchpad/undo.mts` (a copy of the test's setup):
  it records C merged into B, then Undo (`undone_at` set; Undo clears `fo_person.merged_into_id`, `duplicates/merge/service.ts:318`).
  It exports B with `records: [B]`. The merges section holds `loserSnapshot {"loser":{"email":"c.secret@example.com","given_names":"ClientC"}}`. **FAIL**.

## Findings
**I1 (Important, SA-11-40 "privacy requests work per person record"; bug class: another person's data swept in).**
`api/src/front-office/person-export/sales.ts:42` selects merges by `survivorId` only. After an Undo, the loser is a separate
person again, but the merge row stays (`undone_at` stamped, never deleted). Its `loser_snapshot` holds the loser's full row
and the rows the merge moved. Failing case: the script above. B's export contains C's email and name.
Fix: `where({ kind: "PERSON", survivorId: people, loserId: people })`. That keeps a merge only while both records are in
the lineage. Add `undoneAt: null` if you want it stated outright. Add a test line: an undone merge's snapshot is not in the survivor's package.

**I2 (Important, the F3 fix: it fixes the symptom, not the root cause; bug class: check-then-act race).** `eraser.ts:95` now counts
QUEUED exports. That closes the case F3 named: an export already QUEUED when the eraser counts. It does not cover an export
*requested during* the erasure transaction. The eraser runs `KEPT_SQL` at `eraser.ts:149-153`, after its `FOR UPDATE`, and
only then erases and commits, with the other erasers still to run in the same transaction (`platform/erasure/service.ts:196`).
`request()` (`platform/person-export/service.ts:146-157`) takes no lock on `fo_person`. Failing case: the eraser counts 0
exports; a request commits a QUEUED row; its build opens its REPEATABLE READ snapshot (`service.ts:238-251`) before the
erasure commits, so it reads the old words; the erasure commits ERASED; the build writes READY with the pre-erasure copy.
The comment at `eraser.ts:91-92` ("waits until no export of the person is in flight") therefore claims more than the code does.
Fix (root cause): in `request()`'s transaction, `SELECT 1 FROM fo_person WHERE firm_id = $1 AND id = $2 FOR SHARE` before
the insert. FOR SHARE conflicts with the eraser's FOR UPDATE, so a request either commits before the count (then it is counted)
or waits for the erasure to commit (then its build reads erased data). The proof is a two-connection test. The other route:
narrow the comment and name the window as a later row, with the Lead's one-line acceptance.

**I3 (Important, AG-2-93 rule 4 "every prospect, including closed and lost ones"; bug class: data present but unreadable).**
`sales.ts:38` exports the prospect row as it is stored. A prospect's status is "its stage's kind (read through the stage, never
copied)" (`front-office-sales.prisma`, FoProspect comment). The package therefore holds only an opaque `stageId`. A reader cannot
tell a lost or won prospect from an open one. `lostReasonId`, the lead's `closeReasonId` and `interestedInServiceId` are bare ids too.
Fix: `include: { stage: { select: { key: true, label: true, kind: true } }, lostReason: { select: { label: true } } }`,
plus the lead's close reason and service label. Test it with a prospect at the LOST stage (see I4).

**I4 (Important, the claim the tests do not prove; bug class: test proves nothing).** Two claimed proofs are missing.
(a) `tests/check_pf26_sales_export.ts:82` checks `foFeature.providers?.length === 1`, which was already true before this PR.
With `registry.register(salesExporter)` removed it still passes. Fix: run the provider's `useFactory` on a
`new PersonExportRegistry()` and check that `exporters().map(e => e.module)` includes `front-office.sales`.
(b) The test header (line 4), `MODULE.rows/PF-26-3a.md` and the PR body all say a **lost** prospect is in the package. The
test's prospects sit at the first stage (`stageOf`, lines 71-72), and no prospect is LOST. Fix: move one to the pipeline's LOST stage with a lost reason and check it.

**N1 (Nit, consistency; bug class: rule applied unevenly).** `fo_dup_review` is left out because it "names another person's record"
(`sales.ts:7-8`), yet `leads` exports `possibleMatchPersonId` (`sales.ts:37`), which does exactly that. The approved shape
(`PF-26/shape.md`, part 3a row) also lists "duplicate flags" in this part. Pick one rule and apply it to both. Then say in the
PR that you deviated from the shape (it says "Questions: none").

**N2 (Nit, erasure liveness).** A QUEUED row whose job was lost (a crash between commit and enqueue) is closed only when the
same staff member requests again (`service.ts:151-153`). Until then it now holds the person's erasure at PARTIAL. That is the
safe direction (never a false COMPLETED). Consider counting only QUEUED rows younger than `STALE_MS`.

## Questions (left-out work, P-582: for the Lead's X-row or register row)
* `fo_arrival_receipt` has `person_id`, but it is neither a section nor named as excluded. AG-2-93 rule 9 names it as a candidate for the excluded list.
* `fo_stage_move` (a prospect's stage history) is not exported. It has no person column, so 3b's completeness test will not catch it.
* Calls and notes on a Corporate prospect, written against *another* contact's person, are correctly left out (SA-11-40). Name that in the 3b list.

## Asked to judge
* **Complete (rule 4)?** Mostly. Every person-keyed table in `front-office-sales.prisma` and `-duplicates.prisma` is covered
  except `fo_arrival_receipt` (Questions) and `fo_dup_review` (N1). The status gap is I3.
* **Another person's data?** Yes, through an undone merge (I1). Primary-contact-only prospects are correct under AG-2-93 rule 3
  ("for a company, each contact is exported through their own person record"). Only the prospect row is included, never other
  contacts' calls or notes. A standing merge's snapshot is this person's own data.
* **Unmasked?** Yes. `plainRow` keeps every column and nested JSON. Dates become ISO text; nothing is dropped except `__proto__`.
* **F3 correct and sufficient?** It is correct for the case F3 described, and its test fails if the change is removed (mutation in the PR body). It is not sufficient (I2).

## Screen-review items
API only (part 6 is the screen). Concept fit, keyboard, 1024 px, D1-D20 and the BIC-01-BIC-20 scorecard: N/A, no screen.
I did not run the graph tool (`graph.mjs`): it writes `qa/GRAPH.md`, and this review may write only its own files.
Journey test (reviewer role): `journey-test-reviewer-2026-12-01.md` beside this file, **score 5.0/10 (fail: correct data scored 0)**.

**Verdict: Block** in the skill's two-way terms (an open Important finding means no Approve and no `review: approved` label).
In REVIEW.md's terms that is **Changes**: the approach is sound and each fix is clear (Block there means the approach is wrong).

Reviewer: Changes bcedb896ff36d9cba455d430ee36e14dc2d8b4de

Verdict: Changes bcedb896ff36d9cba455d430ee36e14dc2d8b4de

## Round 2 (diff only: `git diff bcedb896ff36d9cba455d430ee36e14dc2d8b4de 46ffd34b2fa750a7c760bd9e569cf1ed0904e148`)

**Summary: 1 Important, 0 Nit, 0 Pre-existing** (new in this diff; round-1 findings are referred to by number).
Suites at 46ffd34b, rerun by me: `check_pf26_sales_export.ts` 9/0, `check_pf21d_fo_eraser.ts` 51/0, `check_pf26_person_export.ts` 34/0.

**Round-1 findings**
* **I1: fixed for the survivor's side.** An undone merge no longer gives B the other person's snapshot or id (`sales.ts`, `merge()`; test "a merge that was undone holds no trace of the other person"). The new loser side introduces I5 below.
* **I2: fixed, root cause.** `request()` now locks `fo_person` FOR SHARE first (`platform/person-export/service.ts:147-150`). The eraser takes FOR UPDATE before its counts, and each count is a fresh READ COMMITTED statement. So a request is either committed before the count (and counted) or waits for the erasure's commit (and is built from erased data). There is no lock cycle: the request takes no further `fo_person` lock. The new waiting test is in `check_pf26_person_export.ts`, and the `eraser.ts:92-93` comment is now accurate.
* **I3: fixed.** The stage (key, label, kind), the lost reason, the close reason and the service now carry labels, and there is a `prospect-stage-history` section. A LOST prospect is tested.
* **I4: fixed.** The registration is tested on a real `PersonExportRegistry`, and a lost prospect is seeded and checked.
* **N1: fixed** (`possibleMatchPersonId` dropped; the lead id is dropped for primary-contact-only prospects). **N2:** left open as a Minor. It fails safe, and that is accepted.

**I5 (Important, SA-11-40 "privacy requests work per person record"; bug class: another person's data swept in; a regression from the I1 fix).**
On the "merged away" side, `sales.ts` `merge()` returns `snapshot: m.loserSnapshot` whole. The snapshot mergeRecords really writes is
`{ loser, changes, copied, survivorAfter, present }` (`duplicates/merge/service.ts:35, 262`).
* `survivorAfter` holds the *survivor's* field values after the merge: B's name, email and phone.
* `changes[].to` and `present` hold B's record id.

So once a merge is undone, C (now a separate person) gets B's data in C's own export. The new test seeds a flat
`{"givenNames":"UndoneC",...}` snapshot that mergeRecords never writes, so it cannot see this (bug class: test fixture not the real shape).

Failing case: `/tmp/claude-0/-home-user-xpatready/2a6e01b7-e4a5-57d7-8751-5842eee952bc/scratchpad/r2.mts` gives the undone merge a snapshot in mergeRecords' shape and exports C with `records: [C]`.
C's `merges[0].snapshot.survivorAfter` = `{"email":"b.secret@example.com","phone":"+15550001111","givenNames":"ClientB",…}`, and `changes[0].to` and `present[0]` are B's id. FAIL.

Fix:
* On the loser side, return only `(m.loserSnapshot as MergeSnapshot).loser`. Handle `{"erased": true}` as it is.
* Seed the test's undone merge in the real shape. A real `mergeRecords` then `unmergeRecords` is best; otherwise a snapshot with `survivorAfter`, `changes` and `present` naming B.
* Check that C's export has no B email, phone or id.

The survivor side (`survivorBefore`, B's own pre-merge values) is correct.

**Journey score, round 2 (reviewer role):** the same five criteria apply. Task ½ (I5); plain words 1; correct data 0 (I5: another person's data still reaches a package); error recovery 1 (I2 fixed); trust ½→1 (labels now readable).
That is 3.5 of 5 applicable, **7.0/10 scaled: fail** ("correct data" is 0).

Round 2 is the last round without the tech lead's `Lead allows round 3:` line (REVIEW.md §6). An Important still open after round 2 is a Block, and the tech lead decides.

Reviewer: Block 46ffd34b2fa750a7c760bd9e569cf1ed0904e148

Verdict: Block 46ffd34b2fa750a7c760bd9e569cf1ed0904e148

## Round 3 (diff only: `git diff 46ffd34b2fa750a7c760bd9e569cf1ed0904e148 b7d0097a9faef4fe1df2e42de181c59705bf8ff3`)

**This round has no standing yet (REVIEW.md §6).** The tech lead has not posted `Lead allows round 3:`. So this verdict is for
the tech lead to accept with that line, or to replace with a fresh reviewer's `Fresh reviewer: <verdict> <sha>`. It is not an
approval the builder can label `review: approved` on by itself.

**Summary: 0 Important, 0 Nit, 0 Pre-existing.** The code change is one function in `sales.ts` `merge()`, plus the test seed. The rest of the diff is records (the break report, this file, the PR body).
* **I5: fixed.** On the merged-away side, `loserOwn()` now returns only the snapshot's `loser`. That is the loser's own `fo_person` row, read before the tombstone, so its `merged_into_id` is still empty and names no one (`duplicates/merge/service.ts:262`). `{"erased": true}` passes through unchanged.
* My round-2 script (`/tmp/claude-0/-home-user-xpatready/2a6e01b7-e4a5-57d7-8751-5842eee952bc/scratchpad/r2.mts`, real snapshot shape) now **PASSES**: C's export holds no email, phone or id of B.
* The test now seeds the real `MergeSnapshot` shape, with `survivorAfter`, `changes[].to` and `present` naming B. It checks for B's after-fields, email and id. `check_pf26_sales_export.ts` at b7d0097a: **9 passed, 0 failed** (rerun by me).
* One remark, not a finding: a snapshot with no `loser` key passes through whole. mergeRecords always writes `loser`, so only hand-seeded rows would take that path.

**Journey score, round 3 (reviewer role):** task 1, plain words 1, correct data 1, error recovery 1, trust 1. That is 5 of the 5 criteria that apply, **10/10 scaled, pass**. No browser criteria apply until part 6.

Reviewer: Approve b7d0097a9faef4fe1df2e42de181c59705bf8ff3 (stands only with the tech lead's `Lead allows round 3:` line)

Verdict: Approve b7d0097a9faef4fe1df2e42de181c59705bf8ff3
