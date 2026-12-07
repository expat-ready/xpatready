migration: CS-98a — the LMIA file's own tables (R1.98 LMIA case side)

**CS-98a (Lead 46, R1.98's LMIA case-side gap, P-916), runtime lane.** First line: **migration** (`20261207120000_case-corporate__cs98a_lmia_file`; new area file `prisma/schema/case-corporate.prisma`). The stamp is provisional. Lead 46 holds this PR until #5534 and #5606 merge; then it is re-stamped after 20261207110000 and opened. Additive: 7 new tables and 4 new enum types. The only change to existing models is Prisma back-relations: one slot line on `Case`, one line each on `CaseClient` and `Party`. No existing table, column, row or function changes. The additive scanner says "read first" (a trigger function and the walls' `DO` block), so the Lead reads the migration before the label (P-823). Live AI off, US$0.

## Explainer
What changed: the database can now hold an LMIA file. That is the job (one per case), the employer's work locations, positions and their workers, advertising channels, the candidate log, officer contacts, and links to other cases. Nothing writes these tables yet; CS-98b-e do that. Every row belongs to one firm: the firm fills itself from the session, the database refuses any row that points at another firm's case, client, person or channel, and PF-12's wall hides each firm's rows from the others.
Why: R1.98 (Corporate clients, employers, LMIA) has its LMIA case-side half still to build (P-916: stays in Release 1, after 7 Dec). CS-98a is the first runtime row of that chain; CS-98b-e (set-up, recruitment, submission and decision, workers) all write these tables.
What could break: (1) nothing reads or writes the tables yet, so no screen or route changes. (2) Each new firm table carries PF-12's wall. The walls guard (`check_pf12_walls.ts`) names the one new trigger function on its allow-list. (3) The migration only adds, so restores and the demo reset run it like any other.

## What and why
* **`prisma/schema/case-corporate.prisma` (new):**
  * `corp_employer_location`: client, label, address, province, region codes.
  * `corp_job`: one per case (unique `case_id`). Location, occupation, wage in whole cents beside its currency, hours, overtime rule, duties, positions requested and approved, start, months, stream proposed and confirmed, prevailing wage, wage check. `current_step` uses AG-17-14's nine steps plus `CLOSED`, default `SET_UP`, with the index `(firm_id, current_step)`.
  * `corp_position`: sequence, status, worker, linked permit case, six milestone dates.
  * `corp_recruitment_channel`, `corp_candidate`, `corp_officer_contact` (also `respond_by`, for AG-17-37's deadline).
  * `corp_case_link`: STREAM_CHANGED, REAPPLICATION_OF or WORKER_PERMIT.
  * Stream, occupation, channel kind, residence status, outcome and rejection reason are keys into the pack's and the release's tables (CS-98r), never lists in the schema (P-319).
* **Keys:** every child points at its file's job by `(case_id, firm_id)`, so `Case` gains one slot line only. The location points at the client by `(client_id, firm_id)`, the worker at the party by `(worker_party_id, firm_id)`, and a candidate's channel by `(firm_id, case_id, channel_id)`, so the channel is on the same file.
* **The migration:** Prisma's generated SQL, then the rules Prisma cannot say:
  * checks: approved ≤ requested, positive figures, non-empty words, dates in order;
  * `corp_case_same_firm()` (SECURITY INVOKER, search_path pinned): a position's permit case and a link's target case must be cases of the row's own firm, and a row's firm never changes;
  * PF-12's forced policy and the firm-first gate on all seven tables.
  * Rollback: `rollback.sql`.
* `tests/check_pf12_walls.ts`: `FIRM_FILL_INVOKER` names `corp_case_same_firm` with its reason.
* Module card: `api/src/MODULE.cases.rows/CS-98a.md` (frozen lines untouched).

## Plan
1. Duplicate check (below). 2. The area file and the generated migration (done). 3. The rules and walls (done). 4. The test: pass and fail lines for each Done-when line, plus the mutation (done). 5. The Opus reviewer and the breaker (schema). 6. Wait for #5534 and #5606, re-stamp after 20261207110000, re-run, then the opener opens the PR.

## Done when; stop after 3 tries on any step
All in `tests/check_cs98a_corporate_schema.ts`, measured right after its own migration (rev 16.7), written as the app (`SET ROLE xr_app`, `app.firm_id`):
* **DW1:** the first `corp_job` of a case is stored; a second one for the same case is refused.
* **DW2:** a position on another firm's file is refused by the composite key; so are a worker, client, location or channel of another firm (and of another file).
* **DW3:** approved equal to requested is stored; above it is refused (`corp_job_facts`).
* **DW4:** `firm_id` fills itself from `app.firm_id`; with no firm set, nothing is written.
* **DW5:** a link to another firm's case, a link from another firm's file, and a permit case of another firm are refused; the firm's own are stored.
* **DW6:** applied after every other migration, it gives the same corp_ tables, keys, indexes, triggers and policies (it re-stamps cleanly); its rollback leaves nothing.
* **DW7:** firm B reads none of firm A's rows and cannot write one naming firm A; all seven tables have forced row-level security.
* **DW11:** a `current_step` outside the steps is refused by the database; the `(firm_id, current_step)` index exists; the steps are AG-17-14's, in order.
* **Line 7:** the demo reset (`check_s7_reset.ts`) and the checkpoint load (`check_b104_checkpoint.ts`) pass unchanged on a fresh isolated copy built from this branch.

Mutation: migration.sql `"positions_approved" <= "positions_requested"` removed -> check_cs98a_corporate_schema.ts fails ("CS-98a DW3 …" lines; 23 passed, 2 failed, exit 1)

## Checks and results (on 0a208f562a)
* `tests/check_cs98a_corporate_schema.ts`: 25 passed, 0 failed, exit 0.
* `tests/check_prisma_schema.ts` (migrate diff: the migrations give exactly the schema): 8 passed, 0 failed.
* `tests/check_pf12_walls.ts`: 111 passed, 0 failed, exit 0.
* Demo reset and checkpoint load on isolated copy rt_cs98a (:4671): pending (running).
* `module-cards.py pr`: its only FAIL is `MODULE.cases.md: 41 lines, over 40`, and main has the same 41 lines (pre-existing; this PR leaves the card alone).
* `migration-additive.py`: "read first" (a `$` body: the trigger function and the walls' `DO` block), as AS-2c's was.
* Walk: none by screens. Schema only; nothing reads the tables yet.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (CS-98a, corp_job, LMIA file tables), the open PRs (none touches LMIA or case-corporate; the migrations in flight are #5534, #5606 and #5609, on other tables), main's code (`corp_`, `case-corporate`) and qa/BUGS.md; none.
Docs read: none (no new library API; Prisma schema attributes as already used in this schema)
Card unchanged: no; a row file beside the cases card.

Reviewer: pending (Opus reviewer and breaker on 0a208f562a).

On the demo: nothing changes on a screen yet; the tables are empty until CS-98b.
Cost: US$0.

## Questions (also as 'Question for the tech lead' PR comments)
1. **No key into runtime_case for a permit case or a link's target:** the row allows `Case` one slot line, so those two columns are firm-checked by a trigger rather than a foreign key. If the target case is deleted, its id is left behind (cases are not deleted in Release 1; closing keeps the row). Recommendation: accept. The other option is two more back-relation lines on `Case`.
2. **`positions_approved`** is not in the row's column list. It carries Done-when's "approved > requested cannot be stored". CS-98d writes it.

## Status (P-557, in case this lane stops)
Done: schema, migration, test, walls entry, pushed on 0a208f562a. Next: the review rounds; once #5534 and #5606 merge, re-stamp after 20261207110000, re-run the suites, rename this file to `.pr-body.md` and push, so the qa PR opener opens it.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKotk8Ybr9FcLAm3A89i
