# RQ-04 break report: a case's client type matches its pathway (R1.3)

Branch `claude/runtime-rq04`, head 14fb1b28012d34bb6a2b05ccd08208ef6d97f39b. This row has no screen, so the screen checks
(keyboard, 1024 px, zoom, uploads, budgets) do not apply. Scope is the design note's "What" for RQ-04: the API refusal
in `createCase`, plus the trigger `case_client_kind_match` on insert and on update of `client_id` or `combination_id`.
"The reverse" (a COMPANY client on an Individual combination) is not a finding. The tech lead's ruling of 12 Dec is that
it stays allowed. Commit 9b7a41c1b9 arrived on the branch during the run; it changes comments only, in the migration
and the suite.

How I tested: an isolated copy `rq04b` on :4761 (database xr_studio_rq04b), loaded with the configured checkpoint in
132 s, then stopped. The Corporate combination was made the way the suite makes it: a program re-parented under
`corporate.temporary_residence` for a moment. Direct writes were made as `xr_app` with `app.firm_id` set, inside
transactions that were rolled back.

## Breaks

**F1 · Minor · "Start next stage" answers 500 when the next stage is on a Corporate combination.**
- Steps:
  1. Open a case on `sp.outside` with a new PERSON client (201, case ce88b0ef…).
  2. Re-parent the `work_permits` program under `corporate.temporary_residence` (the route `study_then_work` goes
     `sp.outside` → `wp.lmia_inside`).
  3. `GET …/stages/next` answers `refused: null`, so the start is offered.
  4. `POST /api/runtime/cases/:id/stages/next {from_stage, stage_version:1}`.
- Expected: a 409 in plain words before anything is written, or the preview refusing the start.
- Actual: `HTTP 500 "Something went wrong on the server"`. The log shows Prisma P2039 at
  `api/src/case-stages.ts:266`, which is the trigger's refusal (the same UPDATE replayed in SQL raises
  `case_client_kind_match: this client is a person…`). Nothing was written, so the transaction holds.
- Cause:
  - `api/src/main.ts:181-230` (`ProblemErrors`) maps `combination_level` and `case_stage_*` to 409 but not
    `case_client_kind_match`.
  - `case-stages.ts` `compute()` has no kind pre-check.
  - Routes come from data (`samples/routes.json`, loaded by `api/src/routes-data.ts:32`), and `routeProblems` does not
    check the pathway type.
- Why Minor: no route in today's sample data crosses from Individual to Corporate. With the stages restored to
  Individual, the same start answers 201 and the case moves to `wp.lmia_inside`.

**F2 · Minor (database only) · Changing `case_client.display_kind` later is a way round the rule.**
- Steps, as `xr_app` with the firm set:
  1. With `visitors` under the Corporate pathway, the COMPANY client 70c67e41… holds cases C-2026-00004 and 00005.
  2. `UPDATE case_client SET display_kind='PERSON', fo_company_id=NULL, fo_person_id='<a person of the firm>'`.
- Actual: `UPDATE 1`. Both cases are now PERSON on COMPANY. There is no trigger on `case_client` for `display_kind`.
- API: not reachable. The only place the API changes the type is `api/src/case-clients/prospect-won.ts:88-91`. It
  takes the firm's `case-open` lock (the same lock `createCase` holds until commit) and changes the type only when the
  client has 0 cases. A race either way was checked by reading the code: whichever side takes the lock second sees the
  other side's commit.

**F3 · Minor (database only) · Re-parenting a program under a Corporate pathway leaves existing cases breaking the rule.**
- Steps, as `xr_app`: `UPDATE program_def SET parent_node_key='corporate.temporary_residence' WHERE
  program_node_key='visitors'`.
- Actual: `UPDATE 1`, and 3 existing cases now have a PERSON client on a Corporate combination. Nothing refuses it.
  Afterwards, only updates of `combination_id` or `client_id` on those cases are refused (`created_by` updates pass).
- API: not reachable. The Structure edit (`api/src/structure.ts:208-245`) changes only the label and the locations;
  nothing in `api/src` updates `parent_node_key` or `client_type`.

**F4 · Minor (note) · Rows written with the replica role skip the trigger.**
- The new trigger is `tgenabled = O`, while its neighbours `case_client_for_case`, `case_firm_from_key` and
  `case_firm_fixed` are `A` (ENABLE ALWAYS).
- As the owner under replica, inserting a PERSON client's case on Corporate passed (rolled back). `xr_app` cannot set
  the role: `permission denied to set parameter "session_replication_role"`.
- The suite itself relies on this to seed its bad row, so this looks deliberate. It is worth one line in the migration
  comment.

## What held
- **API refusal:** `POST /api/runtime/cases` with a PERSON `clientId` on a Corporate combination answers
  409 `CLIENT_KIND_MISMATCH`, plain words, `fields.clientId`. Counts of cases and clients were unchanged (6:4 before
  and after).
- **API variants:** the same 409 with an upper-case UUID, a UUID padded with spaces, and with an `idempotencyKey`.
  `clientId: null` → 400. The client role (`user-P`) → 403 before any check.
- **Direct writes as `xr_app` (firm set):**
  - PERSON insert → refused with the trigger's words.
  - `INSERT … ON CONFLICT DO UPDATE SET client_id` → refused.
  - A multi-row `UPDATE … SET client_id = CASE …` → refused.
  - An upper-case UUID literal → refused.
  - An update of `combination_id` to a Corporate one (a stage move replayed) → refused.
- **A case with no client** on Corporate gets a COMPANY client from `case_client_for_case`, which fires first (name
  order), and passes. Through the API with no `clientId`, a COMPANY client is made.
- **The offer door** (`POST /api/runtime/clients/:id/open-case`), read in the code at `prospect-won.ts:279`: it always
  passes `clientId: client.id` into `createCase`, so a PERSON client with a Corporate offer reaches the same 409 before
  any write. A COMPANY client with a Corporate program → 422 `PROGRAM_NOT_OFFERED` (FO-98c). Not exercised live: the
  checkpoint has no won prospect.
- **No false firing:**
  - The configured checkpoint loads cleanly.
  - `check_case_rq04_client_kind.ts` passes 17/17 on the copy.
  - `check_csk1_client.ts` passes 65/65, including its replica-role fixtures.
  - "Start next stage" on Individual combinations answers 201.
  - COMPANY clients on Individual cases are kept (the reverse, by ruling).
- **The migration's pre-check** stops in words with the count and the first case; the suite's scratch database
  confirms it. The rollback drops only the trigger and its function.

Verdict: Approve 14fb1b28012d34bb6a2b05ccd08208ef6d97f39b
