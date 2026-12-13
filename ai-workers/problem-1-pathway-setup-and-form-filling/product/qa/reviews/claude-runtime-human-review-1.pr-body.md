Title: runtime: R1.85 HUMAN-REVIEW-1 — a person's request for a human review of an automated result, logged in the privacy-request register and closed with the reviewer's outcome (migration)

migration: `prisma/migrations/20261213140000_platform-register__human_review/` (with `rollback.sql`), for the Lead's migration read before Ready (P-600, P-601). Stamp later than main's newest (`20261213010000_platform-client-identity__cp1_portal_switch`) and every open PR's (newest seen: #6749's `20261213120000`).

**What and why.** Golden journey GJ8 (privacy and rights) has a step "human review of an automated result" (Program Charter V2 :27, :430) that the product could not record: QA-1073 (Major, Gap). This row adds it to the register of requests made to ExpatReady (PF-21b part 3, console *Data requests to us*) as a fourth type, **Human review**, beside Access, Correction and Deletion:
- **Logging** one needs what it is about: *Result to review* (`ASSESSMENT_RESULT`, an assessment's result or score; or `AI_READ_VALUE`, a value an AI assist read or proposed) and a plain *Reference* (at most 200 characters, no other personal data). Both are refused on the other three types.
- **Working** it uses the same statuses, 30-day target (the register's own reminder, a code constant), daily overdue check and steps as the other types.
- **Completing** it needs the outcome, **Kept** or **Changed**, beside "What was done". The request page shows *To review* and *Outcome*.
- It never starts an erasure (the erasure definers already act on DELETION only; a test proves it), and it changes no assessment or AI code: the reviewer changes a value, if needed, where it lives.
- Out of scope (the row's words): a client-facing "Ask for a human review" button.
- **Priority:** Should, optional, never a blocker (the founder's ruling of 11 Dec). Legal reading: **Unconfirmed: no counsel** (whether a law requires this, its time limit and its wording are not confirmed).

**Plan.** (1) Migration: enum value `HUMAN_REVIEW`, enums `PlatReviewSubjectKind` and `PlatReviewOutcome`, three nullable columns, check `plat_data_request_review_set`, trigger `plat_data_request_review_fixed`, and three new definers (a 10-argument `plat_data_request_log`, a 7-argument `plat_data_request_move` holding the outcome check, the read `plat_data_request_reviews`) **beside** the old ones, which stay unchanged so an earlier image runs on this schema. (2) The service's body schemas and view (`review`, `outcome`). (3) The console: the two fields when the type is Human review; the outcome on completing and on the request page. (4) `tests/check_pf21b_human_review.ts`, a pass and a fail per Done-when line. (5) Existing suites unchanged.

**Migration read (for the Lead).** Additive: `ALTER TYPE … ADD VALUE` (the new value is never used in the same transaction: the check and the definers read the type as text); two `CREATE TYPE`; three `ADD COLUMN` (nullable, no default); one `ADD CONSTRAINT … CHECK` (every existing row passes: all three columns null on a non-review type); one new `BEFORE UPDATE` trigger on `plat_data_request` (refuses a change of the review kind or reference, nothing else); three new `SECURITY DEFINER` functions owned by `xr_wall_reader`, EXECUTE for `xr_data` only, each refused in a firm's session (`plat_data_request_system_only`), with the same `GRANT/REVOKE CREATE ON SCHEMA public TO xr_wall_reader` hand-over as `20261123200000_pf21b_data_requests`. No existing function, row or permission is changed. `rollback.sql` (one transaction) stops in words if a Human review is logged; otherwise it drops the new objects and swaps the enum back to three values (PF-21d's `plat_data_request_erase_on_set` check is dropped for the swap and put back word for word).

**Done when** (the row's own column, word for word):
> `tests/check_pf21b_human_review.ts`, each with a pass and a fail: • a staff member with `system/compliance:dsr-manage` logs a Human review with kind `ASSESSMENT_RESULT` and a reference → 201, listed as "Human review", PENDING, target = received + 30 days, one RECEIVED step (pass); without the kind or the reference → 400 with words, nothing written; a kind or reference on an ACCESS request → 400 (fail); • without the key → 403; • moving it to COMPLETED without an outcome → 400 "Say whether the result was kept or changed.", status unchanged; with `CHANGED` and actions taken → 200, one STATUS_CHANGED step and one audit line, the request page shows "Changed" (pass); • the daily check marks an overdue Human review OVERDUE as for the other types; • the erasure approval on a Human review → refused, no ERASURE_* step; • the same insert straight into the table with a bad kind or a missing outcome on COMPLETED → refused by the database; • the migration applies on empty and demo-data copies and `rollback.sql` restores the three-type enum (and stops in words if a Human review row exists); • `tests/check_pf21b_requests.ts`, `tests/check_pf21d_erasure.ts` and walk j_85 pass unchanged; breaker run (schema). Mutation: drop the outcome check from `plat_data_request_move` → the "COMPLETED without an outcome" line fails. GJ8's walk then shows a human review logged and closed. Stop after 3 tries, then "Question for the tech lead"

Results:
- `tests/check_pf21b_human_review.ts`: **22 PASS, 0 FAIL** (exit 0).
- `tests/check_pf21b_requests.ts`: **27 PASS, 0 FAIL** (unchanged file).
- `tests/check_pf21d_erasure.ts`: **41 PASS, 0 FAIL** (unchanged file).
- Walk j_85: pending (next step, on an isolated copy).
- Breaker (schema) and reviewer: pending.
- Typecheck: no new errors (15 known on main, 0 new; web 0).
- One deviation, said here rather than silently: the row says **400** for a field refusal; the register (like every field error in the app, `api/src/platform/http/input.ts` `FIELD_ERROR_STATUS`, Lead B rev 17.21) answers **422** with the words on the field. The test asserts 422 and the exact words. See Questions.

Mutation: drop the line `IF t = 'HUMAN_REVIEW' AND p_to = 'COMPLETED' AND p_outcome IS NULL THEN RETURN 'NO_OUTCOME'; END IF;` from the 7-argument `plat_data_request_move` → the line "moving it to COMPLETED without an outcome → 422 …" FAILS (the API answers 500 from the check instead of the words): run, 21 PASS, 1 FAIL; restored, 22 PASS.

Explainer: staff can now record, on *Data requests to us*, that a person asked for a human to review an automated result (an assessment score or an AI-read value), work it like any privacy request, and close it saying whether the result was kept or changed.

**On the demo:** http://localhost:4400/system/privacy/requests as the Platform Owner → *Log a request* → Type *Human review* → choose *Result to review* and give a *Reference* → open it → *Start work* → *Mark completed*: choose *Outcome of the review* (Kept or Changed) and say what was done → the page shows *Outcome: Changed*.

Duplicate check: searched `BACKLOG.md` (the row and its two merged-in lines), `history/BACKLOG-done-*.md`, `qa/BUGS.md` (QA-1073 only), main's code (`HUMAN_REVIEW`, `human review`: none), the 37 open PRs (titles and every PR's file list for `platform-register`, `register/requests`, `system/privacy`, migrations: none touch the register) and `git ls-remote --heads origin` (no branch naming the row); none.

Docs read: none (no new library API; zod `z.enum`/`strictObject`/`refine` and Prisma `$queryRaw` as already used in this file).

Cost: US$0 (live AI off). Context share: about 45%.

**Questions**
- Question for the tech lead: the row says 400 for field refusals; the app's convention (`FIELD_ERROR_STATUS` = 422, Lead B rev 17.21) and the register's other refusals answer 422. I kept 422 (recommended: one status for field errors across the API). Say if the row's 400 should win.
