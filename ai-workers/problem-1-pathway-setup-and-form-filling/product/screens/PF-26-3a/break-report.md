# PF-26 part 3a (one person's data export: the front office's sales sections) — break report

Head `bcedb896ff36d9cba455d430ee36e14dc2d8b4de`, diff `origin/main...HEAD`. Harness: a copy of `tests/check_pf26_sales_export.ts`
as `studio/tests/zz_break_pf26_3a.ts`, with a scratch database on 127.0.0.1:54329. I deleted the copy after the run and its
database was dropped. API only; no screen in this part. R1.34 is one person's data export, logged. SA-11-40 is the rule
"only the subject's records, never another person's".

## Findings

**F1 — Blocker: an undone merge puts another live person's whole record into the survivor's export.**
`api/src/front-office/person-export/sales.ts:43` reads `foDupMerge` with `{ kind: "PERSON", survivorId: people }` and does
not filter on `undoneAt`. Undo (`duplicates/merge/service.ts:318,335`) clears the loser's `merged_into_id`, so the loser is a
separate live person again. The merge row stays, with `loser_snapshot.loser` holding the loser's full `fo_person` row (name,
email, phone, language).
Steps:
1. Create person S1 and person L1 (given name `LiveAgainLoser`).
2. Insert `fo_dup_merge` (PERSON, survivor S1, loser L1, `loser_snapshot` `{"loser":{"given_names":"LiveAgainLoser","email":"other@example.com"}}`, `undone_at` now), which is what Undo leaves.
3. Call `salesExporter.sections` for S1 with records `[S1]`.
Expected: the `merges` section is empty, because L1 is not in S1's records. Actual: `merges` holds the row, with
`LiveAgainLoser` and `other@example.com`. This breaks port rule 3 and SA-11-40. The section's own title, "Earlier records
merged into this one", is also untrue for an undone merge.

**F2 — Major: an erasure can still complete while an export of the person is in flight (F3 is only partly fixed).**
`erase/eraser.ts:95` counts QUEUED and READY exports when the eraser runs. That works only for exports that existed before
the erasure started. `PersonExports.request` and the build (`platform/person-export/service.ts` `seen`, `lineageOf`) use
plain SELECTs. They never wait on the eraser's `FOR UPDATE` on `fo_person` (`eraser.ts:51`).
Steps:
1. Open the eraser's firm transaction for person P11 (given name `RaceGiven11`). `frontOfficeEraser.erase` returns `ERASED` ("Cleared: person 1"), and the transaction is held open.
2. Insert a QUEUED `platform_person_export` for P11 from another connection.
3. Read `fo_person` for P11 in a `REPEATABLE READ READ ONLY` transaction, as the build does. This returns `RaceGiven11`.
4. Commit the eraser.
5. Mark the export READY.
Expected: the erasure is held, or the build sees the erased record. Actual: the outcome is `ERASED` while a READY export
holds the pre-erasure name. The comment at `eraser.ts:91-92` claims "the answer waits until no export of the person is in
flight"; that is not true for an export asked for during the erasure's transaction.

**F3 — Major: a lead's possible match names the other side of a duplicate pair.**
`sales.ts:37` exports the whole `fo_lead` row, including `possibleMatchPersonId` (`arrival.ts:106` fills it). That is another
person's record id. The file's own header (`sales.ts:7-8`) leaves out `fo_dup_review` for exactly this reason: it "name[s]
another person's record beside this one (SA-11-40)".
Steps:
1. Seed a lead for P2.
2. `update fo_lead set possible_match_person_id = M2`.
3. Export P2.
Expected: M2's id is absent. Actual: it is in `leads[].possibleMatchPersonId`.

**F4 — Minor: a company prospect where the person is only the primary contact carries a colleague's lead id.**
`sales.ts:38` exports the whole prospect row, and its `leadId` can be another contact's lead. Only direct SQL can make this
today: no code creates CORPORATE prospects (`sales/prospects.ts:177` makes INDIVIDUAL ones only).
Steps:
1. Create company Beta with contacts P3 and C3.
2. Create C3's lead `lc` and a CORPORATE prospect (lead `lc`, subject Beta, primary contact P3).
3. Export P3.
Expected: no id from C3's records. Actual: `prospects[].leadId = lc`. C3's lead source, attribution, call, note and their
note on the deal stay out (held).

**F5 — Minor: when the subject was the loser of a merge that was later undone, the export leaves out that merge row.**
Only `survivorId` is matched. Undone merge S1 to L1, exported for L1: the `merges` section is empty, although
`loser_snapshot` is L1's own earlier record (AG-2-93 rule 4 completeness). Fixing F1 should decide this case at the same time.

**F6 — Minor: a dead QUEUED export keeps an erasure KEPT with no end.**
A QUEUED row whose build job was lost is closed "(stale)" only when the same requester asks again (`service.ts:152-153`).
Nothing else sweeps it, so after the F3 change the erasure stays KEPT `awaiting_other_eraser` ("case, complaint or export
rows 1") indefinitely. It fails safe (never a false ERASED), but nothing ever releases it.

## What held
* exporterCases on front-office.sales: the person and the records merged into them are in it; a family member and another firm are not.
* The key (firm, lead, person) refuses a call or a note on P2's lead keyed to another person (insert refused).
* Corporate prospect: the colleague's lead source, attribution, call, note and note on the deal are not in P3's export.
* A COMPANY merge row whose `survivor_id` equals the person's id is not swept in (the `kind` filter).
* Cross-firm: firm B's subject asked inside firm A's transaction, and firm A's person asked in firm B, both return six empty sections with no data.
* An empty person: all six declared sections are answered, all empty (rule 4).
* A 2,000-times repeated Arabic and Chinese note (about 22,000 characters) comes back whole and unmasked (rule 5).
* Erasure with a QUEUED export: KEPT. READY: KEPT. FAILED: ERASED. EXPIRED: ERASED. `fo_lead_attribution` is insert-only; the trigger refuses updates.
* Erasing survivor Y while a READY export of X (merged into Y after that export) exists: KEPT, "export rows 1". The lineage gap I suspected is covered.
* Out of the build's scope (P-26): two scratch databases `xr_studio_pf26s_1196` and `xr_studio_pf26s_2165`, left by earlier runs, are still on :54329. Mine was dropped.
Verdict: Block bcedb896ff36d9cba455d430ee36e14dc2d8b4de

## Round 2 (diff `bcedb896f..46ffd34b2`; harness `tests/zz_break_pf26_3a_r2.ts` with the real `mergeRecords` and `unmergeRecords`, run and then deleted; 14 passed, 2 failed)
**G1 — Blocker: an undone merge still puts the other person into the merged-away person's export.** `sales.ts:69`: on the "merged away" side, `snapshot: m.loserSnapshot` is the whole MergeSnapshot. Its `survivorAfter` is the survivor's merged fields, and `changes[].to` carries the survivor's id for each row that was moved.
* (a) Create S9 (`KeptNine`, `kept9@example.com`) and L9; merge L9 into S9 with `choices {givenNames: SURVIVOR, email: SURVIVOR}`; Undo; export L9. Expected: nothing of S9. Actual: `merges[0].snapshot.survivorAfter = {givenNames: "KeptNine", email: "kept9@example.com", …}`.
* (b) Chain A into B, then B into C; Undo B into C (the only link that can be undone); export B. Expected: nothing of C. Actual: `survivorAfter {givenNames: "ChainC", email: "c@example.com"}`. With the default picks it leaks whenever a field kept the survivor's value. The person's own side is `loserSnapshot.loser`.
**Held in round 2:**
* F1: the survivor's export of an undone merge gets only `side: kept` with its own `survivorBefore`. F5: the merged-away side is now in that person's export.
* Chain: while it stands, C's lineage is C, B, A and both merge rows come whole; the inner link (A into B) cannot be undone while B into C stands; after the Undo, C's export holds nothing of A or B.
* F3: `possibleMatchPersonId` is gone. F4: a company prospect where P3 is only the primary contact has no `leadId`, and none of the colleague's lead, source, attribution, call or notes.
* Stage history: both moves of that company prospect are in, with `from` and `to` labels (`{key, label, kind}`); they hold only firm stage names, the cause and the staff actor.
* Labels: the closed lead's `closeReason` is `{key: ADDED_TO_PROSPECT, label, kind: LEAD_CLOSE}`, with `closeReasonId` kept and nothing masked. I did not test `interestedInService`: the sample firm has no service.
* F2 race, reproduced: while the eraser's transaction holds P11 FOR UPDATE, the request's new `FOR SHARE` read waits (1.5 s lock timeout). After the commit, a REPEATABLE READ read sees `given_names` null. A QUEUED export made first keeps the erasure KEPT ("export rows 1"). The end-to-end request is covered by `check_pf26_person_export.ts`, at its new "an erasure in flight" line.
* Cross-firm and empty: firm A's person asked in firm B returns nothing; an empty person gets all 7 sections, all empty.
**F6:** I agree with Minor. It fails safe (KEPT, never a false ERASED); it needs only a sweep of stale QUEUED rows later.
Verdict: Block 46ffd34b2fa750a7c760bd9e569cf1ed0904e148

## Round 3 (diff `46ffd34b2..b7d0097a9`; harness `tests/zz_break_pf26_3a_r3.ts` with the real `mergeRecords` and `unmergeRecords`, run and then deleted; 9 passed, 0 failed; the team's `check_pf26_sales_export.ts` 9/0)
**G1 holds.** The merged-away side of an undone merge now returns only `loserSnapshot.loser` (`sales.ts:69-72`), and `mergeRecords` (`service.ts:263`) is the only writer of merge rows. F2 to F5 are unchanged since round 2; F6 stays Minor.
* (a) L9 merged into S9 with every field SURVIVOR (S9 had a phone and its own lead, call and note), undone, then L9 exported: L9's merge row is `{side: "merged away", snapshot: <L9's own fo_person row>}`, with none of S9's words or id. S9's export has none of L9's.
* (b) A into B into C (C's values kept), B into C undone. B's export has the A into B row whole plus B's own merged-away side, and nothing of C. C's export has nothing of A or B. (c) Undone, then erased (both snapshots set to `{"erased": true}` with the update trigger off, on my scratch database only): both people's exports show `snapshot: {"erased": true}` and nothing else.
* (d) An undone pair later both merged into T: all three rows come whole in T's export (every side is T's). (e) The loser of an undone merge later merged into X: X's export holds nothing of the old survivor.
Verdict: Approve b7d0097a9faef4fe1df2e42de181c59705bf8ff3
