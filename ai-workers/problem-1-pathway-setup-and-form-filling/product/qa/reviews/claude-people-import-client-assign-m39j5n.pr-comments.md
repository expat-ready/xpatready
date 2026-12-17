# PR #7107 (AG18-PEOPLE point (2)): lines and asks for the Lead (P-911)

Reviewer: Changes 539d57fc762b16fb1302cb8362882bbfae250328
Reviewer: Approve 39cb037c1d8132f3c9839bae1d50a69b9e577ca4

Round 2 (diff only since 539d57fc): the reviewer and the breaker both Approve 39cb037c, with 0 Important and 0 Major. The commits after it change only `product/screens/AG18-PEOPLE/` (the two reports), the PR body and this file. The final head's Approve line is posted on the PR after a diff-only confirmation that nothing else changed.

Question for the tech lead: this PR adds a migration (`20261214101500_cases__ag18_people_client`: two nullable columns on `case_client`, a check, a unique partial index and a plain partial index; additive, with a rollback). P-823 needs your "Lead read the diff: <head>" line before the ready opener can make the draft ready.

Question for the tech lead: questions (1)-(3) and the pre-existing item in the PR body: the batch-wide file-owner question as its own row; a new firm's officer refused by AG18-CASE's opening; repeated old numbers in one file; no database rule of one client per person.

Question for the tech lead: CI `fast`/`ci` failed on `1c3f7c206e` (PF-0c: ImportClientPort had a real adapter and no contract). The next head adds `ports/contracts/import-client-port.contract.ts` and its run in `tests/check_ag18_people.ts` (26/26 on a fresh copy); no app code, no migration change. Please post "Lead allows round 3: <head>" so a reviewer can Approve the new head, and carry "Lead read the diff" to it (the migration is unchanged since `1c3f7c206e`).

Reviewer: Approve ae65e1184e02b8f1d4c41113275ee6f86365e161

Round 3 (diff only since 1c3f7c206e, the PF-0c contract): reviewer Approve, 0 Important, 3 Nits (owner_not_case_staff not covered by the contract; make never given a real file owner; the "another firm may hold it" case checks only oldNumberTaken). Left as follow-ups so the head does not move again. The commit after ae65e118 changes only `screens/AG18-PEOPLE/review.md` and this file.

Question for the tech lead: pr-suites `parts (12)` failed on `4782161bd3`: `check_ag18_closeda_program_map.ts` registers `FrontOfficeImportTargets` without the `Workspace` provider this PR's people import now needs (exit 1 at start). The next head adds the provider to that test only (43 passed locally; exit 1 without it). Please post "Lead allows round 4: <head>" and carry "Lead read the diff" to it (migration unchanged).

Reviewer: Approve 7be71872313af9c7d27c54d1702fc83ada3e5747
Reviewer: Approve 6febcde78f4c8c0c6b4752f79e46538897a7c8e6

Round 6: a merge of origin/main (PR 6805). The one conflict, the CS-W3 census, keeps main's lines and adds ours (80 files, 67 PROVEN; 166/166). Question for the tech lead: please post "Lead allows round 6: <head>" and "Lead read the diff: <head>" once the reviewer's line is posted.
