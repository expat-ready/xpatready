For the Lead to post on #6780 (P-911: gate lines are the Lead's; refused to the lane with "Rule P-911 (lane REST): the body holds gate line(s) the Lead posts, not a lane"):

Reviewer: Changes 938fcd10a825524803cb16109e0bc463f0ed2087

(Round 1. Every finding is fixed in 54096ce99e; round 2's verdict on the new head will be added below when the reviewer answers.)

Also for the Lead (refused to lanes by P-911): the PR's title should be the body's first line, "migration: runtime: AG17-OFFER — the LMIA file's job offer from a firm template, sent for signature (GJ7)"; Ready and the labels once round 2 approves and the migration is read (P-600, P-601).

Round 2 (reviewer's own line; under REVIEW.md §6 an Important open after round 2 reads as a Block, the tech lead decides):

Reviewer: Changes ce93a6197916eb0f902d0285898ff481bfbdb548

All three Importants (I4-I6), N3 and the breaker's round-2 breaks are fixed in 349d10439b8ef76b26848d2605a18b3a2e4bcd9b, with the re-stamp to 20261213150000.

Round 3 (the Lead allowed it, diff-only ce93a61979..349d10439b), both verdict lines for the Lead to post:

Breaker: Approve 144c00e17067978f9f2176dbe5a123030c5928b7
Reviewer: Block 144c00e17067978f9f2176dbe5a123030c5928b7

The Block is for I7 alone (a column missing from the person merge and export inventories, `check_fo9b_merge` 88/1). It is fixed in the next commit, which touches only the two inventory files: `check_fo9b_merge` 89/0 and `check_pf26_services_money_export` 19/0. Under §6 the Lead decides: accept the fix, or send a fresh reviewer on the whole head.

Round 6 (the Lead allowed it, confirm-only 5126a09b3e..b46e0f6015), the reviewer's verdict line for the Lead to post:

Reviewer: Block b46e0f6015916f53b8c144735d21b520dd783b5a

The Block is for I1 alone: the eraser classed `corp_job_offer.signer_person_id` ELSEWHERE without counting it in `awaiting_other_eraser`, so an unsent offer's signatory could end ERASED with their name still in the offer. Fixed in the next commit (the count, the note, and a B2 case in `check_pf21d_fo_eraser`, 86/0, failing 85/1 without the count). The one-line HUMAN-REVIEW-1 test fix (CI parts (22)) goes in the commit after it.

## Staged for the founder (09:00): Approve after the main merge

Answers Lead's tail read: `Lead read the diff: 0fba6041b9d1476fcb23e5d3f8ef85f95f442e76`. The merge is clean: the same 35 per-file patches as the approved a677a661, and the remerge-diff is empty. Suites on the merge are in the PR comment of 22:2x UTC.

    Reviewer: Approve 0fba6041b9d1476fcb23e5d3f8ef85f95f442e76

This file's own commit comes after 0fba6041 and changes only this records file. If the ready-opener needs the Approve to name the PR's head, post it with the head as it is at 09:00.

## Staged for the founder (09:00): Approve after the second main merge (replaces the 0fba6041 line above)

Answers Lead's tail read: `Lead read the diff: 332744a3a89644d70b258f9685597fd4306926b8`. This merge brings in main feaadc42 (#6665). 33 of 34 file patches are identical to 0fba6041's. `check_pf21b_human_review.ts` drops out of this PR, since it now equals main's (CS-98r-2). The 0fba6041 line above no longer applies.

    Reviewer: Approve 332744a3a89644d70b258f9685597fd4306926b8

This commit changes only this review file, which keeps the read.

## Tail for the 09:00 read: third main merge (Answers Lead, 02:34 UTC: "the Approve carries over", PIPE-247c)

Tail after the read head 332744a3a89644d70b258f9685597fd4306926b8:
1. 2744fb615d changes only this review file (the staged Approve line).
2. f36304dafb1c6658d0a95724ef54b4e95e3255d1 is the merge of origin/main (28 commits). It has no conflict and brings only main's changes; this PR's own files are untouched. migration-slots PASS (20261213150300 against main's newest 20261213140100). Suites on the merge: AG17-OFFER 35/0, PF-21d 86/0, CS-W4 65/0, FO-9b 89/0, PF-11x 18/0, B164 68/0, HUMAN-REVIEW-1 22/0, DEMO-SCRIPT 7/0, PF-12 111/0, PF-26 64/0, 23/0 and 19/0, CS-W3 166/166 on a fresh isolated copy.
3. The commit that adds this note changes only this review file.

The merge started the fresh pr-suites run. On 2744fb61, part 6 timed out after 50 minutes on the full set (job 151314878766; the last suite to start was check_qa401_person_rights_browser.cjs).

## Tail for the read: fourth main merge (tech lead, 14 Dec 11:5x IST: "Lead read: OK 785a47344cee4f90b137b13c5bc36ec3e0b1e58c")

Tail after 74db77050174efef0ac0c19b0409c9c80c44fc42 (the whole-diff read):
1. 785a47344cee4f90b137b13c5bc36ec3e0b1e58c merges origin/main after the 05:53 UTC `-conflict` dequeue. The only change beyond Git's auto-merge is the CS-W3 census: SA1B-KEYDATES's case-status-expiry plus this row's job-offer, giving 75 files, 62 PROVEN and SETS_FIRM 13. migration-slots PASS (20261213150300 against main's newest 20261213150100). Suites on the merge are in the PR comment of 05:5x UTC; CS-W3 166/166 on a fresh isolated copy.
2. The commit that adds this note changes only this review file.

Expected next: #6661 (AG18-CASE) goes first, so there will be one more census conflict here, 76 files / 63 PROVEN.

## Tail for the Lead's re-read: fifth main merge (CS-98b, #6749) and the migration re-stamp

Tail after the read head 785a47344cee4f90b137b13c5bc36ec3e0b1e58c:
1. d9052e96b9 changes only this review file (the tail note above).
2. c5ff23a512c01ff508c1b719c94b7f43ee2304f5 merges origin/main (CS-98b brought migration 20261214000800). Changes beyond Git's auto-merge:
   * Migration folder re-stamped `20261213150300_shared__ag17_offer` -> `20261214095000_shared__ag17_offer` (git mv, contents unchanged); `rollback.sql` names the new folder. migration-slots PASS against 20261214000800.
   * `api/src/case-export/firm-sections.ts`: both case tables kept (`lmia-job-offers` and main's `lmia-warning-passes`).
   * `prisma/schema/case-corporate.prisma`: both models kept (`CorpJobOffer` and main's `CorpWarningPass`); `CorpJob` already lists both back-relations.
   * `tests/check_cs98a_corporate_schema.ts` DW6: main's filter, comment names both AG17-OFFER and CS-98b.
   * `tests/check_csw3_firm_scope.ts` census: 78 files, 65 PROVEN, SETS_FIRM 13 (main's 77/64 plus this row's job-offer).
   Suites on the merge: AG17-OFFER 35/0, PF-21d 86/0, CS-W4 65/0, FO-9b 89/0, PF-11x 18/0, B164 68/0, HUMAN-REVIEW-1 22/0, DEMO-SCRIPT 7/0, PF-12 111/0, PF-26 64/0, 23/0 and 19/0, CS-98a 33/0, CS-98b 47/47 and CS-W3 166/166 (each on a fresh isolated copy).
3. The commit that adds this note changes only this review file.

## Diff-only review and Approve: sixth main merge (AG18-CASE, #6661), as the tech lead asked (Lead 2, 14 Dec)

Tail after the read head 0f6f1e9dc3211a02e60f9ca1a580a96422d7e48c:
1. f939451b7409e5defbf75c96d0467fd313d76e31 merges origin/main (f383b08e, with AG18-CASE). The one conflict was the CS-W3 census in `tests/check_csw3_firm_scope.ts`. Main's entries were kept (AG18-CASE's `case-import-target`) and this row's `case-delivery/corporate/job-offer` was added on top: 79 files, 66 PROVEN, SETS_FIRM 13. The migration stays `20261214095000_shared__ag17_offer`, after main's newest `20261214055200_cases__ag18_case`; migration-slots PASS.
2. The commit that adds this note changes only this review file.

Suites on the merge: AG17-OFFER 35/0, PF-21d 86/0, CS-W4 65/0, FO-9b 89/0, PF-11x 18/0, B164 68/0, HUMAN-REVIEW-1 22/0, DEMO-SCRIPT 7/0, PF-12 111/0, PF-26 64/0, 23/0 and 19/0, CS-98a 33/0, CS-W3 166/166 (fresh isolated copy).

Fresh reviewer, a context that did not make the merge, diff-only on 0f6f1e9d..f939451b:
* **The remerge-diff:** it shows only the census lines. The PROVEN, SETS_FIRM and ALLOW maps hold 66, 13 and 0 keys. The 79 keys are unique. `case-delivery/corporate/job-offer` and `case-import-target` each appear once, on PROVEN. The live census (`csw3-spike.sh census`) lists 79 files.
* **The PR's own files:** `git diff merge-base..0f6f1e9d` and `git diff f383b08e..f939451b` match exactly (33 files, +1217/-36). The only differences are the three census lines.
* **The migration:** the merge leaves its folder unchanged, and `migration-slots check f939451b^2..f939451b` passes.
* **Findings:** none.

    Reviewer: Approve f939451b7409e5defbf75c96d0467fd313d76e31

## Diff-only review and Approve: seventh main merge (CP1-PORTAL-Q, #6805, and others), as the desk asked for Lead 2 (14 Dec 21:55 IST)

Tail after the approved head da651f7ed1a0728d9d978f974170310ca8cb295f:
1. dda63f59efc28b2aa291d99356ece61b9699aad3 merges origin/main (fbca9672, with CP1-PORTAL-Q and four others). The one conflict was the CS-W3 census in `tests/check_csw3_firm_scope.ts`. Main's entries were kept (CP1-PORTAL-Q's `portal-questionnaire`) and this row's `case-delivery/corporate/job-offer` was added on top: 80 files, 67 PROVEN, SETS_FIRM 13. The migration stays `20261214095000_shared__ag17_offer`, after main's newest `20261214055200_cases__ag18_case`; migration-slots PASS.
2. The commit that adds this note changes only this review file.

Suites on the merge: AG17-OFFER 35/0, PF-21d 86/0, CS-W4 65/0, FO-9b 89/0, PF-11x 18/0, B164 68/0, HUMAN-REVIEW-1 22/0, DEMO-SCRIPT 7/0, PF-12 111/0, PF-26 64/0, 23/0 and 19/0, CS-98a 33/0, CS-W3 166/166 (fresh isolated copy).

Fresh reviewer, a context that did not make the merge, diff-only on da651f7e..dda63f59:
* **The remerge-diff:** it shows only the three census lines. The merged maps hold PROVEN 67, SETS_FIRM 13 and ALLOW 0, with 80 unique keys. `job-offer` and `portal-questionnaire` each appear once, on PROVEN. The live census lists 80 files.
* **The PR's own files:** `git diff f383b08e..da651f7e` and `git diff fbca9672..dda63f59` are the same 33 files (+1233/-36). They differ only in the census lines and two hunk offsets.
* **The migration:** its tree is identical before and after the merge, and `migration-slots check fbca9672..dda63f59` passes.
* **Findings:** none.

    Reviewer: Approve dda63f59efc28b2aa291d99356ece61b9699aad3

## Diff-only review and Approve: eighth main merge (AG18-PEOPLE (2) #7107, #7001, #6866) and the re-date to 20261214200000 (tech lead, comment 7712824906)

Tail after the approved head 34ec09ab28adfd7cfd56ef080dbc85439ca146b0:
1. 1cb118b6c1f8def0fd1b95523349186ca5c506db merges origin/main (66f35504). Changes beyond Git's auto-merge:
   * **CS-W3 census conflict:** main's entries were kept (AG18-PEOPLE's `case-clients/import-client`) and this row's `job-offer` was added on top: 81 files, 68 PROVEN, SETS_FIRM 13.
   * **Re-date:** the migration folder `20261214095000_shared__ag17_offer` becomes `20261214200000_shared__ag17_offer`, the stamp the tech lead assigned. `migration.sql` is byte-identical, and `rollback.sql` changes only in its DELETE line. pr-rules had refused 20261214095000, because main's newest is now 20261214101500.
   * **PR body:** its migration paragraph (line 16) names the new folder.
2. The commit that adds this note changes only review records: this file, plus the reviewer's Nit fixed in the PR body's line 16 ("byte-identical since 20261213150000").

Checks on the merge:
* typecheck: PASS, no new type errors.
* migration-slots: PASS against 20261214101500. pr-migration-stamp: PASS.
* AG17-OFFER 35/0, PF-21d 86/0, CS-W4 65/0, FO-9b 89/0, PF-11x 18/0, B164 68/0, HUMAN-REVIEW-1 22/0, DEMO-SCRIPT 7/0, PF-12 111/0, PF-26 64/0, 23/0 and 19/0, CS-98a 33/0.
* CS-W3 166/166, on a fresh isolated copy.

Fresh reviewer, a context that did not make the merge, diff-only on 34ec09ab..1cb118b6:
* **The remerge-diff:** it holds only the census, the rename and the PR-body line. The maps hold PROVEN 68, SETS_FIRM 13 and ALLOW 0, with no duplicates. The live census lists 81 files, the same set as the maps.
* **The re-stamp:** `migration.sql` is unchanged, and `rollback.sql` changes only on line 11. The old stamps remain only in review records, and no test names the folder literally: `check_ag17_offer_generate.ts:20` finds it by pattern.
* **The PR's own content:** it is otherwise unchanged. In `retainers/service.ts` only the hunk offsets moved, plus one context line that main changed.
* **Findings:** no Important. One Nit: the PR body claimed "byte-identical through every re-stamp", but the first re-stamp, 349d1043, also changed the body. The Nit is fixed in this commit.

    Reviewer: Approve 1cb118b6c1f8def0fd1b95523349186ca5c506db
