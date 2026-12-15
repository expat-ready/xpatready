Title: runtime: SA1B-VALIDITY — document validity against the filing date and the stay (migration 20261214210000_shared__sa1b_validity)

Migration (additive, after main's newest 20261214055200 and #7107's 20261214101500 and CP1-ACTIVITY's 20261214190000): `prisma/migrations/20261214210000_shared__sa1b_validity/`, with its `rollback.sql`. The tech lead reads it before it queues (P-601, P-823). It adds two nullable columns:
* `document_type.expiry_reference` (`SUBMISSION` or `END_OF_STAY`), with two checks: the value check, and a rule that a non-draft type carrying a reference day must have its citation.
* `filing.target_filing_on` (DATE).

No table is added and no existing column changes. `prisma/schema/library.prisma` and `prisma/schema/filings.prisma` each gain one field.

## Explainer
What changed: a document type can now name the day its expiry is checked against. Staff can set a filing's target filing date, and readiness warns when a document will have ended by then. A passport that ends before the requested end of stay on a work-permit or study-permit filing gives one warning, in fixed words. Nothing is ever blocked.
* The reference day is either **submission day** (the default) or **the requested end of stay** (the passport). It is read from the case's pinned release (SA-1B-22). It is set through the existing type-defaults approval by a second person, and it must be cited.
* The target filing date is set with `GET|POST /api/runtime/filings/:id/target-filing-date`. Only staff of the case's firm can set it. Each change is audited, a save over a newer change is refused with 409, and the date is read-only once the filing is submitted.
* Readiness compares each document to its own filing's target date (SA-1B-155). With no target date, today's rule (CS-D7) applies unchanged.
* At submission the check runs again, and the result is kept on the submission record as one `{ validity }` entry in `filed_facts`.
* The passport warning (SA-1B-156) says "Sample" until the IRCC rule is cited.

Why: row SA1B-VALIDITY (CR-580; SA-1B-22, SA-1B-155, SA-1B-156), which extends R1.70's expiry flags (CS-D7) and C6.19. Before this, an expiry was compared only with **today**.

What could break:
1. The CS-D7 flags. They are unchanged for any type without a reference day, and the new check stays silent on a document already expired today, so nothing is said twice. Guarded by `check_csd5_flags.ts` and `check_csd5_flags_browser.ts`, both unchanged.
2. The release snapshot. It is byte-identical when no type sets a reference day (`engine/snapshot.ts` `typeDefaults`).
3. The submission record's `filed_facts`. It gains one `{ validity }` entry, and the forms' entries are unchanged.

## What and why
* **Per filing, not per person** (review round 1, finding 1). A person on two filings is checked against each filing's own target date.
* **The requested end of stay is a fact the pack already asks** (the row: "a filing fact the pack already asks where it exists"). The table is `samples/stay-validity.json`, as data and not code (P-319): `document-validity.ts` names no combination or fact.
  * wp.family: the owner's `person.intended_employment_end_date` (IMM 1295, "Details of intended work: To").
  * wp.lmia_inside: `case.intended_employment_end_date` (review round 2, finding 6).
  * sp.outside: `case.study_end_date`.
  * No visitor-record combination exists in the sample library yet, so none is listed.
  * Reading these facts as "the requested end of stay" is the builder's Sample reading, for the immigration expert.
* **Applying people only:** the owner, plus applicants whose mode is `applying` (round 2, finding 7). This matches how readiness chooses its people.
* **Official values (P-170, AGENTS rule 4):** the IRCC rule behind the stay warning ("a permit is not normally given past the passport's expiry") is **not cited**.
  * canada.ca is refused by this lane's proxy.
  * The saved `official-sources/ircc/instructions/guide-5553.html` was read, and it does not state the rule.
  * So `citation` is null, and the warning begins "Sample:".
  * Reference days in the tests are test data.
* Builders never edit the tech lead's records (P-314), so the ASSUMPTIONS and compliance-trace rows are proposed below, not committed.

Duplicate check: searched `BACKLOG*.md` and `history/BACKLOG-done-*.md` for `SA1B-VALIDITY` (its own row only); `main`'s code (`git grep -n "end of stay\|requestedEnd\|expiry_reference\|target_filing_on"` under `prototype/`: only this branch's lines); `qa/BUGS.md` (none); remote branches (`claude/runtime-validity` only). No PR is open for this branch yet. Result: none.

Plan:
1. The migration and its rollback.
2. The type-defaults `expiry_reference` field, cited and approved like the other defaults.
3. `api/src/document-validity.ts`: the pure rule, the filing target-date route and the per-filing read.
4. Readiness (`case-document-flags.ts`, `case-prepare.ts`) and submission (`submission.ts`).
5. The Sample table.
6. The card rows.
7. The test.

Touch list: `api/src/document-validity.ts` (new), `api/src/features/document-validity.ts` (new), `api/src/case-document-flags.ts`, `api/src/case-prepare.ts`, `api/src/document-type-defaults.ts`, `api/src/submission.ts`, `engine/snapshot.ts`, `engine/validate.ts`, `samples/stay-validity.json` (new), the migration folder, `prisma/schema/filings.prisma`, `prisma/schema/library.prisma`, `api/src/MODULE.cases.rows/SA1B-VALIDITY.md`, `api/src/MODULE.library.rows/SA1B-VALIDITY.md`, `tests/check_sa1b_validity.ts` (new), and `screens/SA1B-VALIDITY/` (review, break report, journey test).

Docs read: none (no new library API; Nest decorators, zod and Prisma as already used in `document-type-defaults.ts` and `core.ts`).

## Checks and results
All the runs below were at merge `ec7445c889` (origin/main merged in), on isolated copy `rt_valid` :4437, which was started and stopped in the same command. AI was off and the run was US$0. All exit 0:
* `check_sa1b_validity.ts` **53/53**: the row's cases, each a pass and a fail. Part 1 is pure, on a fixed clock. Part 2 runs end to end through the type-defaults approval, the target-date route and submission.
* `check_csd5_flags.ts` **41/41** and `check_csd5_flags_browser.ts` **40/40**: CS-D7's flags, unchanged files.
* `check_csd5c_type_defaults.ts` **24/24**.

Also, at `75bbf158f0`:
* `utc-day-check.py origin/main`: ok, exit 0. It was red on two added lines at `ec7445c889`. The fix is comment-only: a `// utc-day:` reason on `document-validity.ts:31` (`day()` reads only `@db.Date` columns) and on `submission.ts:170` (`checkedOn` is an audit stamp that nothing compares). A round-4 diff review approved this commit (below).
* `migration-slots.py check origin/main..HEAD`: PASS. This PR has 1 new migration, after main's newest, 20261213150100.
* `graph.mjs --check`: exit 0.
* `count-any.mjs --against origin/main`: 413, the same as the base.
* `npm run typecheck`: no new errors. The api has the 15 known errors on main, 0 new; the web has 0.

`run-suites.sh --changed origin/main..HEAD` chose 986 suites, because the shared `engine/snapshot.ts` and `case-prepare.ts` are touched. As `/next` §4 says, I ran the suites of the files I touched (above); the PR's GitHub check runs the rest.

## Review
* **Reviewer:**
  * Round 1 on `f35ca87ea2`: Changes, with 2 Important and 3 Nit.
  * Round 2 on `5e3d92e388`: Changes. Finding 6 (Important) was new; finding 7 was a Nit.
  * Round 3, allowed by the founder, on `abc4015a39`: **Approve**, 0 Important and 1 Nit (8). Reviewer re-run: `check_sa1b_validity.ts` 53/53. They also ran it end to end on wp.lmia_inside: a passport ending at +400 days with an end of intended work at +500 days gave exactly one warning, and at +300 days there was none.
  * Full text: `screens/SA1B-VALIDITY/review.md`.
* **Breaker** (schema): Changes on round 1, with 4 Important (I1-I4) and 7 Nit. All Importants were fixed; it gave **Approve** at `5e3d92e388` (`screens/SA1B-VALIDITY/break-report.md`).
* **Journey test (reviewer):** 8/10, with no criterion at 0 (`screens/SA1B-VALIDITY/journey-test-reviewer-2026-12-13.md`). "Trust and sources" stays ½ until the two rows below are taken.
* **Since the Approve:**
  * `8c6a8d4ada` adds only the round-3 review files.
  * `ec7445c889` is a clean merge of origin/main, with no conflict (`/next` §5 step 2). The migration stamp 20261213160000 is still after main's newest, 20261213150100.
  * `75bbf158f0` adds the two comment-only `utc-day:` reasons (LR-138).
  * Otherwise the approved code is unchanged.
* **Round 4 (diff only, `abc4015a39..75bbf158f0`):** **Approve** `75bbf158f00f0704c20468c2071a4a825b98fa18`, with 0 Important and 2 Nit. Row test re-run: 53/53.
  * Both `utc-day:` reasons are true.
  * The merge of main overlaps only in `engine/snapshot.ts` and `engine/validate.ts`, and the hunks there are disjoint from this branch's code.
  * Nit 9: `day()` is also used on a UTC midnight built from a checked string, so the comment is narrower than the use.
  * Nit 10: `checked_on` is a bare UTC day stored beside the firm's `submitted_on`, so a filing recorded in the firm's evening shows the check a day later. It matches readiness's UTC "today" (`case-document-flags.ts:99`, on main). Both Nits are left as they are.
  * The later head `be91686f71` and its successors add only records (this body and the review files).
* **Nit 8, left as it is:** sp.outside's fact has no automated guard; it was checked by hand on both configured releases in round 3. Recommendation: a later Minor row that loops the data check over every row of the table.

## Rows for the Lead (proposed; builders do not edit them, P-314)
* `ASSUMPTIONS.md`:
  `| C13 | SA1B-VALIDITY (13 Dec 2026): the passport is checked against the requested end of stay on work permit and study permit filings (`samples/stay-validity.json`: wp.family, wp.lmia_inside, sp.outside; no visitor record combination in the sample library yet), the requested end of stay read as the end date the pack already asks: a work permit's end of intended work (IMM 1295; wp.family the filing owner's `person.intended_employment_end_date`, wp.lmia_inside `case.intended_employment_end_date`), a study permit's end of study (`case.study_end_date`) — the builder's reading, for the expert; the warning's IRCC rule is not cited (compliance-trace IRCC-P3-12), so its words begin "Sample". The type defaults' reference day (filing date or end of stay) in the tests is test data. | Sample; Lead 7 on SA1B-VALIDITY (13 Dec) | 40 | Medium |`
* `compliance-trace.md`:
  `| IRCC-P3-12 | SA1B-VALIDITY (SA-1B-156): a work permit, study permit or visitor record is not normally given past the passport's expiry, so a passport ending before the requested end of stay warns (never a block). | **Not cited yet.** canada.ca could not be read from the cloud lane on 13 Dec 2026 (the proxy refuses the host); the saved Guide 5553 (`official-sources/ircc/instructions/guide-5553.html`) was read and does not state it. Until the page, quote and date are added here and in `samples/stay-validity.json` (`citation`), the warning says "Sample". | Sample (not cited) | `prototype/studio/tests/check_sa1b_validity.ts` | R1.70, C6.19 |`
* Focus list: R1.70 is not on `focus-list.md`. Proposed line: `R1.70 — expiry flags against the filing date and the stay (SA1B-VALIDITY)`.
* BACKLOG: the row still reads "no migration expected ... S (0.5)", while Lead 7's ruling accepted M and one migration. Bring the row in line with the ruling.

Done when: `tests/check_sa1b_validity.ts` exits 0 with a pass and a fail each for:
* a police certificate ending 1 Feb against a target date of 15 Feb is flagged, and against 20 Jan is not;
* with no target date, today's rule applies unchanged;
* a passport ending 1 Jun 2027 on a work-permit filing asking to stay to 1 Sep 2027 gives one warning, and to 1 May 2027 gives none;
* a visitor-record filing with no requested end gives none;
* at submission the check re-runs, and its result is kept on the record;
* the citation is present, or the words say Sample.

Also, `tests/check_csd5_flags.ts` and `tests/check_csd5_flags_browser.ts` pass unchanged. Stop after 3 tries, then "Question for the tech lead" on the PR.

Mutation: `if (exp >= end) return [];` was removed from `validityWarnings` (`api/src/document-validity.ts`), so a passport is warned even when it outlasts the stay. `check_sa1b_validity.ts` then fails "SA-1B-156 fail: asking to stay to 1 May 2027 gives none" and exits 1 (isolated copy `rt_mut` :4438). The line was restored. The reviewer's round 3 also showed the stay check firing at +500 days and not firing at +300 days on wp.lmia_inside.

No Completes line: R1.70 has other parts, and qa reads this with R1.70.

On the demo: nothing visible yet. It is API only, and readiness shows the warnings in the case's document list once a type has a reference day and a filing has a target date. Cost: US$0, live AI off. Size: about 450 logic lines plus a 207-line test.

## Re-dated and merged (the tech lead, Lead 2, comment 7707004598)
The tech lead read the migration and its rollback on 070c3a6b3e: "No schema objection". They asked for three things: merge main once, re-date the folder, and run a diff-only review.
* `29049dbbc9`: merged origin/main once, with no conflict.
* `4fcf6a0c60` and `4ea8e784d1`: renamed the folder from `20261213160000_shared__sa1b_validity` to `20261214170000_shared__sa1b_validity`. The only other change is the header and DELETE line of `rollback.sql`; that edit was left out of 4fcf6a0c60 and added in 4ea8e784d1. The SQL body is unchanged, and no code, test or card named the old stamp. The review files keep the old name as history.
* At `4fcf6a0c60`, on isolated copy `rt_v5` :4442, all exit 0:
  * `check_sa1b_validity.ts` **53/53**
  * `check_csd5_flags.ts` 41/41
  * `check_csd5_flags_browser.ts` 40/40
  * `check_csd5c_type_defaults.ts` 24/24
* Also at `4fcf6a0c60`:
  * `migration-slots.py check origin/main..HEAD`: PASS, 1 new migration after main's newest, 20261214055200.
  * `utc-day-check.py`: ok.
  * `npm run typecheck`: no new errors (15 known, 0 new).
* **Round 5 (diff only, `75bbf158f0..4ea8e784d1`): Approve `4ea8e784d19bb7da7b2007c953460a193b583330`**, with 1 Important (fixed at the head) and 1 Nit. The reviewer re-ran `check_sa1b_validity.ts`: 53/53.
  * The rename is complete.
  * The stamp is after main's newest, 20261214055200, and no test's "newest migration" check breaks.
  * The merge touches only hunks separate from this row's code (`case-prepare.ts` `plainWhy`, the `validate.ts` provider wording). Main adds no writer of `document_type` and no reader of `filed_facts`, `expiry_reference` or `target_filing_on`.
  * Finding 11 (Important): at `4fcf6a0c60`, `rollback.sql` still named the old folder. It was fixed at its root in `4ea8e784d1`.
  * Nit 12 is left as it is: no test checks that `rollback.sql` names its own folder.
  * Every commit after `4ea8e784d1` is a record only.
  * Note: a builder copy that applied the migration under its old name needs its database reset. Re-applying under the new name fails on `ADD COLUMN`.

## Merged main again, checks re-run (unattended run, 14 Dec 2026)
* `ed8c7e708f`: merged origin/main (18 commits, no conflict). Main adds no migration after 20261214055200 and touches none of this row's files (its QA612 expired check is the front-office identity check).
* `run-suites.sh --changed` picked every suite (shared files), so only this row's suites ran here, by their usage lines (`/next` §4); the PR's own check runs the rest. On isolated copy `rt_v6` :4437, all exit 0:
  * `check_sa1b_validity.ts` **53/53**
  * `check_csd5_flags.ts` 41/41
  * `check_csd5_flags_browser.ts` 40/40
  * `check_csd5c_type_defaults.ts` 24/24
* `migration-slots.py check origin/main..HEAD`: PASS. `npm run typecheck`: exit 0. `graph.mjs --check`: exit 0. `count-any.mjs`: 413, the same as the base.
* Round 6 (diff only, `4ea8e784d1..head`: the merge of main and the records): its verdict is staged as `qa/reviews/claude-runtime-validity.approve` once the reviewer approves the exact head (reviewer-gate path 2).

## CS-W3/CS-W4 census (the tech lead, Lead 2, comment 7709526493)
pr-suites parts (19) on bb8ede9767 failed in `check_csw4_walls.ts`: {"unlisted":["filing: document-validity"]}. The new `api/src/document-validity.ts` queries the walled table `filing`, but it was not on CS-W3's census lists. Main's census had grown since this row was first reviewed. Fixed in `4244e70df9`, which changes test files only:
* **Proof that the filing reads are firm-scoped:**
  * `GET|POST /api/runtime/filings/:id/target-filing-date` are staff routes behind PF-4's guard (`@CaseRead`), so the door sets the signed-in firm.
  * `FilingTargets.reach` reaches the filing's case through `Runtime.reach` before any use, and an unknown or other-firm filing is the one 404.
  * `filingsOfCase` runs only inside `case-prepare.ts`'s readiness and `submission.ts`'s record, both PROVEN requests.
  * The file has no start-up, timer or queue entry.
* **The test:** `check_sa1b_validity.ts` gains a pass and a fail. The Sample solo firm's staff reading or setting this firm's filing get 404 on both doors, and nothing is written. The firm's own staff read it (200).
* **The census:** `tests/check_csw3_firm_scope.ts` puts `document-validity` on PROVEN with that proof. The census goes to 80 files, with 67 PROVEN and 13 SETS_FIRM. No check is loosened.
* **Results at `4244e70df9`, all exit 0:**
  * `check_csw4_walls.ts` 65/0
  * `check_csw3_firm_scope.ts` 166/166 (isolated copy `rt_csw3` :4496, local identity)
  * `check_sa1b_validity.ts` **55/55**, `check_csd5_flags.ts` 41/41, `check_csd5_flags_browser.ts` 40/40, `check_csd5c_type_defaults.ts` 24/24 (isolated copy `rt_v7` :4442)
* **Mutation:** with the PROVEN entry removed, `check_csw4_walls.ts` fails with the same "unlisted" line (then restored).
* Main was not merged again (no conflict; P-270).
* **Round 7 (diff only, `bb8ede9767..4244e70df9`): Approve `4244e70df9919ee7b7ae9f1df05aeee7e66928f7`**, with 0 Important and 1 Nit. Staged in `qa/reviews/claude-runtime-validity.approve`.
  * The reviewer re-ran `check_csw4_walls.ts` (65/0) and `check_sa1b_validity.ts` (55/55).
  * The proof holds: the routes are behind `@CaseRead`, `Runtime.reach` runs before the filing is used, and the only callers of `filingsOfCase` are on PROVEN. SETS_FIRM would be wrong, because the file has no `withFirm`.
  * Neither check is weakened.
  * Nit 14, optional, is left as it is: with the walls on, the other firm's 404 may come from the filing read itself, so the new test cannot tell whether `Runtime.reach` ran.

## Merged main once more (the tech lead, Lead 2, comment 7712825316)
* #7107 (AG18-PEOPLE) merged and also moved CS-W3's PROVEN list from 66 to 67, so Mergify dequeued this PR (`-conflict`). Merge `011e523e92` brings in origin/main (`29d5da58ed`). The only conflict was in `tests/check_csw3_firm_scope.ts`. Both PROVEN entries are kept (`case-clients/import-client` and `document-validity`), with PROVEN 68 and census 81. The census texts keep main's wording and add this row's step after it. No shared record conflicted.
* The migration stamp `20261214170000_shared__sa1b_validity` is kept: migration-slots PASS, 1 new migration against main's newest `20261214101500`.
* Checks re-run on the merge: check_csw4_walls 65 passed, 0 failed. check_csw3_firm_scope 166/166 (isolated copy, PLATFORM_IDENTITY=local). check_sa1b_validity 55/55, check_csd5_flags 41/41, check_csd5_flags_browser 40/40, check_csd5c_type_defaults 24/24 (isolated copy). Typecheck: no new errors (15 known, 0 fixed).

## Re-dated again and merged main (the tech lead, Lead 2, comment 7715651963)
* #6891 merged CP1-ACTIVITY's migration `20261214190000_front-office-activity__cp1_activity_view_document`, which adds one enum value to `FoPortalActivityKind` and touches nothing this row uses. That made this row's stamp older than main's newest, so pr-rules failed in the queue and the PR was dequeued.
* A first re-date to `20261214220800` (`13c2baa6cc`, the stamp pr-rules suggested) was replaced on the tech lead's comment by `20261214210000_shared__sa1b_validity`, which fits between the stamps in flight (#6780's 20261214200000 and #7032's 20261214220000). rollback.sql's header and its `DELETE FROM "_prisma_migrations"` line follow. `migration.sql` is byte-for-byte unchanged.
* origin/main was merged once, with no conflict.

## Question for the tech lead
* **Round 9 (diff-only review of the re-date):** `Lead allows round 9:`, then `Lead read the diff: <head>` and `Reviewer: Approve <head>` on the new head.
* **Round 8 (diff-only review of the merge of main for #7107's conflict):** `Lead allows round 8:`, then `Lead read the diff: <head>` and `Reviewer: Approve <head>` on the new head.
* **Rounds 4 and 5 need your lines (REVIEW.md §6):** `Lead allows round 5:` (and round 6, the diff-only review of this run's merge of main), as your comment 7707004598 offers, and then `Lead read the diff: <head>` on the head. Round 4 (comment-only LR-138 fix, `75bbf158f0`) and round 5 (merge and re-date) are both diff-only.

## Questions
1. **Visitor record:** no combination exists in the sample library, so none is listed. Recommendation: the row that configures one adds its key and fact to `samples/stay-validity.json`.
2. **The kind of an added filing** (M3-S2, for example a study permit on a work-permit case): the stay words take the kind from the case's combination. Recommendation: accept for now; a per-filing kind arrives with the added-filing row.
3. **IRCC citation (IRCC-P3-12):** a Mac task, because canada.ca is refused from the cloud. Recommendation: a Mac lane adds the page, quote and date to `citation`, and the "Sample:" prefix then drops by itself.
4. **A screen for the target filing date:** API only, as the row allows. Recommendation: a screens row on the filing's panel.

## Hand-over
Lane handed over at the account switch (14 Dec 2026). The earlier lane's commits are unchanged. This lane merged main, ran the checks and wrote this body. Next: the opener opens the draft, then the reviewer's `Reviewer: Approve` line on the current head, then the Lead's migration read.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKLrdcUh155ytahDh9e
