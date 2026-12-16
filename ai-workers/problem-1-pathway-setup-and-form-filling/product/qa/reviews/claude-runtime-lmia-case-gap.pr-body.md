migration: CS-98a — the LMIA file's own tables (R1.98 LMIA case side)

**CS-98a (Lead 46, R1.98's LMIA case-side gap, P-916), runtime lane.** First line: **migration** (`20261209160000_shared__cs98a_lmia_file`, re-dated on 8 Dec after main's newest, 20261207223000, CS-W4 part 4 (Lead 70), and named in the `shared` area because `.mergify.yml` has no `mig-case-corporate` slot and a product PR never edits it (pr-rules; Lead 71); new area file `prisma/schema/case-corporate.prisma`). Lead 46 held this PR until #5534 and #5606 merged (both on 7 Dec, 12:11 and 20:24 UTC). It was then re-stamped after main's newest (20261207181100, CS-W4 part 3); the earlier provisional 20261207120000 collided with main's `20261207120000_shared__csw4_form_instance_wall`. main was merged once, for a real conflict in `check_pf12_walls.ts` (P-270), with both sides kept. Additive: 7 new tables and 4 new enum types. The only change to existing models is Prisma back-relations: three lines on `Case` (the job's slot, plus a position's permit case and a link's target, breaker M1), one line each on `CaseClient` and `Party`. No existing table, column, row or function changes. The additive scanner says "read first" (a trigger function and the walls' `DO` block), so the Lead reads the migration before the label (P-823). Live AI off, US$0.

## Explainer
What changed: the database can now hold an LMIA file. That is the job (one per case), the employer's work locations, positions and their workers, advertising channels, the candidate log, officer contacts, and links to other cases. Nothing writes these tables yet; CS-98b-e do that. Every row belongs to one firm: the firm fills itself from the session, the database refuses any row that points at another firm's case, client, person or channel, and PF-12's wall hides each firm's rows from the others.
Why: R1.98 (Corporate clients, employers, LMIA) has its LMIA case-side half still to build (P-916: stays in Release 1, after 7 Dec). CS-98a is the first runtime row of that chain; CS-98b-e (set-up, recruitment, submission and decision, workers) all write these tables.
What could break: (1) nothing reads or writes the tables yet, so no screen or route changes. (2) Each new firm table carries PF-12's wall. The walls guard (`check_pf12_walls.ts`) names the one new trigger function, `corp_firm_fixed`, on its allow-list. (3) The migration only adds, so restores and the demo reset run it like any other.

## What and why
* **`prisma/schema/case-corporate.prisma` (new):**
  * `corp_employer_location`: client, label, address, province, region codes.
  * `corp_job`: one per case (unique `case_id`). Location, occupation, wage in whole cents beside its currency, hours, overtime rule, duties, positions requested and approved, start, months, stream proposed and confirmed, prevailing wage, wage check. `current_step` uses AG-17-14's nine steps plus `CLOSED`, default `SET_UP`, with the index `(firm_id, current_step)`.
  * `corp_position`: sequence, status, worker, linked permit case, six milestone dates.
  * `corp_recruitment_channel`, `corp_candidate`, `corp_officer_contact` (also `respond_by`, for AG-17-37's deadline).
  * `corp_case_link`: STREAM_CHANGED, REAPPLICATION_OF or WORKER_PERMIT.
  * Stream, occupation, channel kind, residence status, outcome and rejection reason are keys into the pack's and the release's tables (CS-98r), never lists in the schema (P-319).
* **Keys:** every child points at its file's job by `(case_id, firm_id)`. A position's permit case is keyed by `(linked_case_id, firm_id)` to `runtime_case`: NO ACTION, DEFERRABLE INITIALLY DEFERRED. A case still named at commit cannot be deleted, while the demo reset's one-statement delete of a workspace's cases passes (breaker round 2, N1). A link's target is keyed by `(to_case_id, firm_id)` (CASCADE: the link goes with its target). Both are breaker M1 and review Important 1, so `Case` has three relation lines. The location points at the client by `(client_id, firm_id)`, the worker at the party by `(worker_party_id, firm_id)`, and a candidate's channel by `(firm_id, case_id, channel_id)`, so the channel is on the same file.
* **The migration:** Prisma's generated SQL, then the rules Prisma cannot say:
  * checks: approved ≤ requested, positive figures, non-empty words, dates in order;
  * `corp_position_permit_case`: a permit case is never the file's own case (breaker m2);
  * `corp_firm_fixed()` (SECURITY INVOKER, search_path pinned, reads no table) on all seven tables: a row's firm never changes, for every role (breaker m1);
  * PF-12's forced policy and the firm-first gate on all seven tables.
  * Rollback: `rollback.sql`, one transaction; it also clears its own `_prisma_migrations` row.
* `tests/check_pf12_walls.ts`: `FIRM_FILL_INVOKER` names `corp_firm_fixed` with its reason.
* Module card: `api/src/MODULE.cases.rows/CS-98a.md` (frozen lines untouched).

## Plan
1. Duplicate check (below). 2. The area file and the generated migration (done). 3. The rules and walls (done). 4. The test: pass and fail lines for each Done-when line, plus the mutation (done). 5. The Opus reviewer and the breaker (schema). 6. Wait for #5534 and #5606, re-stamp after 20261207110000, re-run, then the opener opens the PR.

## Done when; stop after 3 tries on any step
All in `tests/check_cs98a_corporate_schema.ts`, measured right after its own migration (rev 16.7), written as the app (`SET ROLE xr_app`, `app.firm_id`):
* **DW1:** the first `corp_job` of a case is stored; a second one for the same case is refused.
* **DW2:** a position on another firm's file is refused by the composite key; so are a worker, client, location or channel of another firm (and of another file).
* **DW3:** approved equal to requested is stored; above it is refused (`corp_job_facts`).
* **DW4:** `firm_id` fills itself from `app.firm_id`; with no firm set, nothing is written.
* **DW5:** a link to another firm's case, a link from another firm's file, and a permit case of another firm are refused by the keys; the firm's own are stored. A permit case is never the file's own. A named permit case cannot be deleted; a link goes with its target. A row's firm never changes, even for the staff bypass role.
* **DW6:** applied after every other migration, it gives the same corp_ tables, keys, indexes, triggers and policies (it re-stamps cleanly). The stamp is later than every earlier one and unique. The rollback names its own folder and leaves nothing, its migration row included.
* **DW7:** firm B reads none of firm A's rows and cannot write one naming firm A; all seven tables have forced row-level security.
* **DW11:** a `current_step` outside the steps is refused by the database; the `(firm_id, current_step)` index exists; the steps are AG-17-14's, in order.
* **Line 7:** the demo reset (`check_s7_reset.ts`) and the checkpoint load (`check_b104_checkpoint.ts`) pass unchanged on a fresh isolated copy built from this branch.

Mutation: migration.sql `"positions_approved" <= "positions_requested"` removed -> check_cs98a_corporate_schema.ts fails ("CS-98a DW3 …" lines fail, exit 1)

## Checks and results (on ac5978b106: main merged, re-stamped; re-dated 8 Dec: the three suites below re-run on the renamed folder, same counts, exit 0)
* `tests/check_cs98a_corporate_schema.ts`: 33 passed, 0 failed, exit 0. Second mutation (on 8b56e82a47): the deferral line removed -> both breaker N1 lines fail (31 passed, 2 failed, exit 1).
* `tests/check_prisma_schema.ts` (migrate diff: the migrations give exactly the schema): 8 passed, 0 failed, exit 0.
* `tests/check_pf12_walls.ts`: 111 passed, 0 failed, exit 0.
* Demo reset `check_s7_reset.ts` on a fresh isolated copy rt_cs98b (:4672): 4 passed, 0 failed, exit 0.
* Checkpoint load `check_b104_checkpoint.ts` on a fresh isolated copy rt_cs98c (:4673): all passed, exit 0.
* `module-cards.py pr`: its only FAIL is `MODULE.cases.md: 41 lines, over 40`, and main has the same 41 lines (pre-existing; this PR leaves the card alone).
* `migration-additive.py`: "read first" (a `$` body: the trigger function and the walls' `DO` block), as AS-2c's was.
* Walk: none by screens. Schema only; nothing reads the tables yet.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (CS-98a, corp_job, LMIA file tables), the open PRs (none touches LMIA or case-corporate; the migrations in flight are #5534, #5606 and #5609, on other tables), main's code (`corp_`, `case-corporate`) and qa/BUGS.md; none.
Docs read: none (no new library API; Prisma schema attributes as already used in this schema)
Card unchanged: no; a row file beside the cases card.

## Reviews
* Breaker round 1 (0a208f562a): Changes.
  * M1 (a dangling permit case or link target): fixed in 4b87b3ae54 with keys.
  * m1 (firm-fixed on only two tables): fixed in 4b87b3ae54, now on all seven.
  * m2 (permit case = own case): fixed in 4b87b3ae54 with a check.
  * M2 (firm B can delete firm A's runtime_case and cascade into corp_ rows): not fixed, with a reason. runtime_case has no wall yet (CS-W4 walls it, #5534/#5606), so that exposure is already on main for every child of a case. This PR does not widen it.
* Opus reviewer round 1 (0a208f562a): Changes.
  * Important 1 (no keys on the case ids): fixed in 4b87b3ae54, the same fix as M1.
  * Important 2 (question file out of date): fixed in 4b87b3ae54, with Lead 46's answer appended.
  * Nits 1-3 (pointer, stamp check, rollback row): fixed in 4b87b3ae54.
* Opus reviewer round 2 (diff 0a208f562a..4b87b3ae54): Approve 4b87b3ae543929b3283245657515bc879a8f0251, with 0 Important and 1 Nit (a doubled `-- CreateEnum` comment in migration.sql). The Nit is dropped at the re-stamp. That commit moves the head, so the re-stamp diff gets a one-line round 3 before the Approve line below is staged.
* Breaker round 2 (same diff): Changes on 4b87b3ae54.
  * N1 (Major): the reset's one-statement delete failed on the immediate NO ACTION key. Fixed in 8b56e82a47: the key is deferred to commit, and a test runs the reset-shaped delete.
  * M1, m1 and m2 held; M2 is not re-raised.
* Opus reviewer round 3 (4b87b3ae54..8b56e82a47): Approve 8b56e82a4751b1f23bc53ec35a4313e077204d68, with 0 Important and 0 Nit. Under REVIEW.md §6 this round counts only with the Lead's `Lead allows round 3:` line (Question 5).
* Breaker round 3 (53d48a25c9..8b56e82a47): Breaker: Pass 8b56e82a4751b1f23bc53ec35a4313e077204d68. The key was tested deferred, in transactions, under SET CONSTRAINTS IMMEDIATE, with savepoints, with an id re-used in one transaction, and with both race orders; nothing dangles and no other firm's case is accepted. It also confirmed Question 4's location-before-client order for CS-98b.
* Lead 47 (7 Dec 12:2x IST), word for word: Lead allows round 3: CS-98a N1 deferral fix and the re-stamp diff
  * Lead 47 asked for a diff-only review of those two changes by a fresh reviewer. Fresh reviewer, part 1 (N1, 4b87b3ae54..8b56e82a47): Approve 8b56e82a4751b1f23bc53ec35a4313e077204d68, with 0 Important and 1 Nit.
    * It confirmed the cause by removing the ALTER line: both N1 checks fail without it.
    * The Nit is for the first runtime row that writes `linkedCaseId` (CS-98c): inside a Prisma `$transaction`, the key's error now comes at commit, so map it there too and test it.
  * Fresh reviewer, part 2 (the re-stamp diff 8b56e82a47..ac5978b106 and the merge's walls-list resolution): Approve, with 0 Important, 0 Nit. The CS-98a code is byte-identical to 8b56e82a47 apart from the folder name, the rollback's name line and the stamp comment. Both sides are kept in the merge.

Fresh reviewer: Approve ac5978b10649bf0dac4134ca4340becb44cca561 (the code; review nit: this restates the fresh reviewer's verdict, not a second approval)
Reviewer: Approve ef26b363bd57a8e4c2683d13c44d55742c53cf08 (fresh reviewer, records-only diff from ac5978b106; posted by Lead 56)
* 8 Dec re-date (Lead 70): the folder was renamed to 20261208193000 after main's newest (20261207223000). The SQL is unchanged; the stamp comment and the rollback's name line name the new folder. A fresh Opus diff-only review covers ef26b363bd to the new head; its Approve line names that full head and is given to the Lead in the lane's answer (it cannot sit in this file without moving the head again).
* 8 Dec rename (Lead 71): the folder became `20261208193000_shared__cs98a_lmia_file` (pr-rules: no merge slot for a `case-corporate` area). The test's folder pattern and the schema file's comment follow the name. `migration-slots.py check` passes, and the three suites re-ran on it with the same counts, exit 0. A fresh Opus diff-only review covers 165881180d to the new head. Its Approve is staged in `claude-runtime-lmia-case-gap.approve`, a staging-only commit on that head.

On the demo: nothing changes on a screen yet; the tables are empty until CS-98b.
Cost: US$0.

## Questions (also as 'Question for the tech lead' PR comments)
1. **Three relation lines on `Case`, not one:** the row asked for one slot line. The breaker (M1) and the reviewer (Important 1) both showed that a permit case or link target checked only by a trigger leaves a dangling id when the case is deleted (demo reset, PF-11c). So both are composite keys, and Prisma needs a back-relation line for each. Recommendation: accept.
2. **`positions_approved`** is not in the row's column list. It carries Done-when's "approved > requested cannot be stored". CS-98d writes it.
3. **Left-out work (reviewer, P-582):** the draft brief records Lead rulings on #1882 that the printed row does not carry: employer facts keyed to `fo_company_id`, `STREAM_CHANGED` in the close outcomes (AG-17-13), `corp_consistency_capture` (AG-17-32), `removed_at` plus a positions-count trigger, `other_channels_note`, and the refusal root cause and note (AG-17-41). Does the row stand as printed, with these as X-rows? Recommendation: X-rows on CS-98b-d, which need them.
4. **For CS-98b (reviewer):** the demo reset deletes `case_client` while `corp_employer_location` points at it (RESTRICT), and corp_ tables have no `workspace_id`, so the orphan sweep never sees them. CS-98b must delete locations before clients in the reset. Also (reviewer round 2): a permit case's NO ACTION key refuses one workspace's reset while a position in another workspace of the same firm names one of its cases. CS-98b keeps a permit case in the file's own workspace, or clears it before a reset.

5. **Round 3 (REVIEW.md §6):** the breaker's round 2 found N1 after the reviewer's round-2 Approve, so its fix needed a third reviewer round (Approve 8b56e82a47). The re-stamp after #5534/#5606 will move the head again, changing only the migration folder's name and the rollback's name line. Please post `Lead allows round 3:` covering the N1 fix and the re-stamp diff, or name a fresh reviewer.

## Status (P-557, in case this lane stops)
Done:
* schema, migration, test and walls entry;
* breaker and reviewer rounds 1-3 (breaker Pass and fresh reviewer Approve on 8b56e82a47);
* #5534 and #5606 merged; main merged for the walls-list conflict; re-stamped to 20261207210000, then re-dated to 20261208193000 (Lead 70);
* every suite re-run with exit codes on ac5978b106.

The fresh reviewer approved the re-stamp; the body is renamed to `.pr-body.md` for the qa PR opener. Questions 1-4 are for the Lead (Question 5 is answered).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKotk8Ybr9FcLAm3A89i
