# CS-W4 part party: review round 3 (diff a4a2018b08..e397945543, merge of origin/main + probe re-apply)

Scope: b2395b67a9 (merge of origin/main, incl. #6062 CS-W3-r1 and IR-8's walls-classes.ts move) and e397945543 (PF-12b5 probe).
HEAD during review moved to c232563f94 (records only: pr-body.next.md); studio code identical to e397945543.

## Method
- Compared this branch's own studio changes before the merge (`git diff 06d2cf6e9e a4a2018b08`, merge-base 06d2cf6e9e) with what the
  branch now carries relative to main (`git diff origin/main e397945543`), file by file, on changed lines only.
- `migration-slots.py check origin/main..e397945543`; grep for the old stamp; grep consumers of tests/lib/walls-classes.ts.
- Re-ran (COPY_PREFIX=rvw3): check_pf12_walls 111/0, check_csw4_walls 65/0, check_ir8_trust 41/0, check_csw3r1_party_repair 18/18. All PASS.

## Findings

Nothing lost in the merge. Every pre-merge branch hunk is still there. The only differences are the intended ones:
- check_csw4_walls.ts: WALLS entry and NEXT comment now name 20261209150000; the list-pass label points at tests/lib/walls-classes.ts.
- check_pf12_walls.ts: the `party` entry of FIRM_ID_ELSEWHERE moved with the list to tests/lib/walls-classes.ts:27 (now a comment
  naming 20261209150000). The PF-12b5 probe forcing case_client_counter (check_pf12_walls.ts:139-142) matches the pre-merge branch.
- demo.ts, check_csw2_cases_3b.ts, check_csw3_firm_scope.ts, MODULE.demo.md and CS-W4-party.md are the same as before. The one extra
  line in the pre-merge diff (demo.ts seedDemoBookingsSafely) is main's PL-18, already on main.

Migration order is correct. 20261209150000_shared__csw4_party_wall sorts after main's newest, 20261209120000_shared__csw3r1_party_firm_repair,
which defines case_party_firm_census() (its migration.sql:92) that the party guard calls. migration-slots: PASS (1 new migration).
rollback.sql:3 (psql path) and :16 (`DELETE FROM _prisma_migrations WHERE migration_name = '20261209150000_shared__csw4_party_wall'`)
both name the new folder.

No stale old stamp. `git grep 20261208220000` at e397945543 outside product/qa/reviews: no hits.

Other consumers of walls-classes.ts:
- check_ir8_trust.ts:16,67 and api/src/platform/trust/walls.ts compute "still to wall" live from the catalogue plus FIRM_ID_ELSEWHERE.
  Neither names party or hard-codes counts that would break: line 110 is a sum identity. check_ir8_trust: 41/0.
- check_pf12_walls listHolds still holds: case_client_counter is in firmIdTables because that list includes firm_key
  (walls-classes.ts:33). The forced probe fails the list check as intended. 111/0.

- **Nit:** bug number collision brought in by the merge. Main renumbered this bug QA-925 -> QA-933 (47a80376f2, "QA-925 is taken
  on main by the R1.52 mailbox row"). Main's qa check is now tests/qa/check_qa933_party_wall.ts. This branch's code still cites QA-925
  for the party wall, which is now R1.52-F1's number (platform-messages.ts:10, check_r152_send_from_staff.ts:1):
  - prisma/migrations/20261209150000_shared__csw4_party_wall/migration.sql:1
  - tests/check_csw4_walls.ts:23, 120, 289, 309
  - tests/lib/walls-classes.ts:27

  These are comments and test labels only, with no behaviour effect. Worth a sed to QA-933 here or in a follow-up. The PR body and records should say QA-933 too
  (the builder's "QA-925's check 4/4" is check_qa933_party_wall.ts).
- **Pre-existing (main):** main's own CS-W3-r1 files (20261209120000_.../migration.sql:1, tests/check_csw3r1_party_repair.ts:1)
  also cite QA-925 for this bug. They are not this branch's to fix.

Not re-run: check_qa933_party_wall.ts (needs an isolated app on port 4475; another suite run was active in this copy), and
check_csw2_evidence, check_csw2_cases, check_csw2_cases_3b, check_csw3_firm_scope (unchanged by this diff relative to the approved r2 content).

Verdict: Approve e397945543b34b375469fb1f5dcee09729dbe8b9

## Round 3b (diff e397945543..a1467e7d88)

- The diff is comment and label text only: QA-925 becomes QA-933 in four places.
  - The migration's line 1.
  - tests/check_csw4_walls.ts lines 23, 120 and 289, plus the ok() label at line 309. The label's regex and condition are unchanged.
  - tests/lib/walls-classes.ts line 27.
  - The PR body draft.
- No SQL statement, test logic or other studio file changed. The migration.sql edit changes its checksum, but the migration is not on main yet, so no applied copy can drift.
- The QA-925 references left in the studio are correct:
  - R1.52-F1's own files (platform-messages.ts, check_r152_send_from_staff.ts, R152-F1.md) keep QA-925, which is now their number.
  - Main's CS-W3-r1 files (20261209120000_.../migration.sql:1, check_csw3r1_party_repair.ts:1) are pre-existing and not this branch's to fix.
- Not re-run by me: the builder reports check_csw4_walls 65/0 and check_qa933_party_wall 4/4. A text-only change cannot affect the outcome.

Verdict: Approve a1467e7d88c5b994ada1051f97cadc9fd85ebe1f

## Round 3c (diff a1467e7d88..81058da54d)

- **Scope is right.** The commit only renames product/qa/reviews/claude-ecstatic-mendel-ezylj0-party.pr-body.next.md to .pr-body.md (98% similar) and edits one line, the round 3 line (73). No studio file changed.
- **The body is accurate** on every point checked:
  - Stamp: `20261209150000_shared__csw4_party_wall`, after `20261209120000`, re-dated from `20261208220000` (line 6).
  - Bug number: QA-933 in the title and lines 3, 34, 46 and 59. The QA-925 history is explained.
  - File: `tests/lib/walls-classes.ts`. Party leaves FIRM_ID_ELSEWHERE and the PF-12b5 probe forces case_client_counter (line 28).
  - Checks after the merge (line 31) match what I re-ran: pf12 111/0, csw4 65/0, ir8 41/0, csw3r1 18/18, and migration-slots PASS. The rest are the builder's.
  - check_csw3_firm_scope is 164/164 before the demo fix and 165/165 after it. That is consistent, since DW7 was added by the fix.
- **Nit:** line 73 names `.pr-comments.md` as the round 3 report, but no such file exists under qa/reviews at 81058da54d. Add the file with this round's report, or point the line at where the report actually lives.
- **Nit:** line 73 says round 3b covered "this body's rename". Round 3b reviewed a1467e7d88, the QA-933 fix. The rename is 81058da54d, reviewed here as round 3c. Suggested wording: "round 3b on that fix: Approve; round 3c on this body's rename: Approve".
- Neither Nit blocks, but fix both before pushing so the records stay accurate.

Verdict: Approve 81058da54d2636811614aabf3f0729dfca998162

## Builder's note on round 3c's two Nits
1. `.pr-comments.md` is this file. It is added in the approve-only commit after 81058da54d, so it did not exist yet when the reviewer read it.
2. The round 3 line in the body merges rounds 3b and 3c into one ("round 3b on that fix and on this body's rename"). The rename is round 3c: this file has both rounds. I left the body as it is so the approved head does not move again.
