Title: CS-W2 part 7 evidence: the firm on the evidence tables, filled, keyed and fixed (R1.3, QA-897)

migration: `20261206173000_shared__csw2_evidence_firm_id` (one folder, area file `evidence.prisma`; back-relation lines on `cases.prisma` (Case, CaseStage), which Prisma requires). No shared contract, no API change, no app code.

**What and why.** Walls between firms (R1.3) is Partial. qa's hand-over on #5429 logged QA-896 (firm B reads firm A's case on `/cases`, Critical, Lead 40), QA-897 (the case side is not walled at the database) and QA-898. Lead 40 on #5429 (6 Dec 19:4x IST): the CS-W2 `evidence` tables (answer_check, checklist_line, document_review, read_value; QA-897) are the runtime lane's, as **CS-W2 part 7 `evidence`** (brief `design/briefs/CS-W2.md` part 7), and CS-W4's sweep then forces their walls. This PR is that part. The four tables get the platform firm, filled and checked at the database. Composite keys stop an evidence row pointing at another firm's case, stage, document, read or read value, and a match trigger stops a document sitting on another firm's checklist line. QA-896 (the `/cases` read) is not this PR: Lead 40 has it re-tested first on main after #5286.

This replaces #5486, which the PR opener opened ready while its head held only this plan (records only, P-915) and which merged so before the code could follow (my convert-to-draft and dequeue calls were refused, quoted on #5486). No force-push (AGENTS rule 1): the work moved to this branch from main.

**What it does (contract §8 steps 2, 2a, conditions 1 and 3; P-575, P-588 (4)):**
* **checklist_line, document_review, read_value, answer_check:** the case's firm (CS-W1's `case_firm_fill`: an empty firm is filled, a different one refused). Backfilled, then `CHECK (firm_id IS NOT NULL)` validated. Optional in Prisma only because a composite relation over required fields would make every create name the firm (contract §1 rule 2).
* **case_document** (firm required since CS-D1 part 1, set in code): the session's firm as default, and `case_evidence_document_firm_fill` on insert and on an update of its person or firm (break r1 M3). An empty firm takes its person's firm, a different firm is refused, and a person not found (another firm's, behind the walls) is refused. As the table owner, under a person with no firm (part cases 3b leaves a few) the firm the code gives stands; as the app's role such a person is not visible (answer_subject is walled), so the row is refused (fails closed; CS-W4's sweep closes those people).
* **The person on the four case tables** (no key: a person's firm can be empty): `case_evidence_subject_match` refuses a person of another firm, or one the caller cannot see, on insert and on an update of either column (break r1 M1).
* **c65's three guards** pin their search_path (pg_temp last), so a temporary table never stands in for the tables they read (break r1 M2).
* **case_document.checklist_line_id** is `ON DELETE SET NULL`, so it gets no composite key (the brief: it would null `firm_id` too). Instead `case_evidence_firm_match` refuses a document on another firm's line, on insert and on an update of either column.
* **Eight composite keys**, ON UPDATE RESTRICT: the case on the four tables; checklist_line's stage; document_review's document; read_value's read; answer_check's read value. `UNIQUE (id, firm_id)` on case_document, document_review, read_value.
* A row's firm never changes (3a's `case_cases_firm_fixed`, ALWAYS), on all five. The fills fire ALWAYS (replica-mode seeds are filled too).
* `c65_check_guard` (a resolved check is never rewritten) and `c65_read_value_guard` let through only the one fill from empty (#3811's `case_filings_firm_fill_only`), which only the backfill can do. Everything else is refused as before (DW7.4 fail).
* Columns added with no default; the session default is set after the backfill (3b's break M1). A mismatch stops the migration in words, naming the rows, in one transaction with the backfill.
* **Not here:**
  * Row-level security on these tables (CS-W4's sweep, Lead 40).
  * The keys checklist_line and case_document → answer_subject: a person's firm can be empty. These go to part "keys" and row CS-W4-kd.
  * `read_value.document_id` and `answer_check.document_id`/`answer_id` have no foreign key today; c65's guards tie them to their read, and none is added.

**Plan (as built).**
* `prisma/schema/evidence.prisma`: column, indexes and firm relations; `prisma format` realigned the touched models.
* `cases.prisma`: 5 back-relation lines.
* The migration folder, with `rollback.sql`.
* `tests/check_csw2_evidence.ts` (new).
* Two neighbour tests adjusted, test-only:
  * `check_pf12_walls.ts` names the four tables as case-side firm tables walled by CS-W4's sweep (as part answers and CS-D1 part 1 did);
  * `check_csw4_walls.ts` adds them to its NEXT list, since no ALLOW file reads them.

**Done when** (row CS-W2, per part; each a pass and a fail; `tsx studio/tests/check_csw2_evidence.ts <port> <db>`):
* No row of the five tables has an empty `firm_id`, and each has its parent's: CS-W2 DW7.1, on a scratch copy with cases of both Sample firms and a resolved check. A read on another firm's document stops the migration in words, with nothing filled.
* An insert with no firm gets its parent's; naming the other firm is refused; with `app.firm_id` = firm B, an insert under a firm A parent is refused; a document whose person is not found is refused: DW7.2.
* A child cannot point at another firm's parent through each of the eight keys; a document cannot sit on another firm's line (match trigger); a row's firm never changes: DW7.3.
* Migrations apply in order on a scratch database and `migrate diff` is empty (`check_prisma_schema.ts`); the three new functions are `case_evidence_*`, INVOKER, with search_path pinned; the triggers fire ALWAYS; c65's guard still refuses: DW7.4.
* W7: the evidence path on the API, unchanged (upload on the line, read, Confirm & use opening a check, the check resolved); every evidence row of the case carries its firm.
* The area's suites pass, twice; full `ci` green on the head.
* Stop after 3 tries on the same test.

Mutation: `case_evidence_document_firm_fill` without its "a different firm is refused" branch -> tests/check_csw2_evidence.ts fails (exit 1; DW7.2 fail red: a document naming firm B under a firm A person goes in)
Mutation: the key `document_review_document_id_firm_id_fkey` left out of the migration -> tests/check_csw2_evidence.ts fails (exit 1; DW7.3 fail red: a firm A read of a firm B document goes in)
Mutation: `c65_check_guard` without the fill-from-empty exemption -> tests/check_csw2_evidence.ts fails (exit 1; the migration stops on the resolved check: "a resolved check is never reopened or rewritten")
Mutation: the trigger `case_evidence_zfirm_match` left out -> tests/check_csw2_evidence.ts fails (exit 1; DW7.3 fail red: a document on another firm's checklist line goes in; DW7.4 pass red)

**Checks and results** (isolated copies, never :4400; live AI off, US$0):
* `tsx tests/check_csw2_evidence.ts 4433 xr_studio_rt_csw2e` on a fresh `rt_csw2e` copy: 25/25, exit 0. The four mutations above, each alone with the file put back after: exit 1 each.
* `check_pf12_walls` 111/111 and `check_csw4_walls` 37/37 after the test-only list lines (before: check_csw4_walls 36/37, the four tables not on NEXT).
* The suite after breaker round 1 (M1-M3, each red first on f72f954's test): 31/31; after review r1 N1: 32/32. The four mutations above stay red.
* Neighbours, 24 suites, `run-suites.sh --only`, each on a fresh copy, **run A** on 69f36b4 (code as 40ce509 except the evidence test's N1 case and rollback.sql) and **run B** on dc09cdd (code = 40ce509), both exit 0: check_csw2_evidence 32/32 (both), check_prisma_schema 8/8, check_csw1_firm_id 47/47, check_csw2_answers 26/26, check_csw2_cases 21/21, check_csw2_cases_3b 27/27, check_csw2_filings 24/24, check_csw2_links 24/24, check_csw2_review 27/27, check_csw2_submission 24/24, check_csw3_firm_scope 160/160, check_csw4_walls 37/37, check_pf12_walls 111/111, check_d1_reset_to_six 25/25, check_c10_1_configured 48/48, check_c64_storage_api 48/48, check_c65_documents_api 74/74, check_c65_document_rules 45/45, check_csd1_doors 36/36, check_csd1_files_port 24/24, check_csd1_part3 22/22, check_bk19_upload_api 10/10, check_c617_stages_migration 23/23, check_csx1_export 13/13. The schema selects ALL (933): the PR's own check runs the rest (`/next` §4).
* An earlier run (on 5338c96, before the fixes) found one red, test-only: check_csd1_files_port re-runs CS-D1's backfill by emptying case_document.firm_id, which the new guards refuse; it now sets them aside inside its rolled-back transaction (69f36b4), 24/24.
* rollback.sql, then the migration again, on a scratch database: both clean (and on API-made data by the fresh reviewer).
* `graph.mjs --check`: exit 0 (G1 0 · G2 0 · G4 0 · G5 0); `count-any.mjs --against origin/main`: 413 = 413.

Duplicate check: fresh `git fetch` at 06 Dec 23:04 IST, origin/main `02534afd6d29e0fa37c7f3ebf60dc3f677258942`. Searched BACKLOG.md and history/BACKLOG-done-* (CS-W2 parts filings, links, review, submission, cases, answers are on main; evidence is not), open PRs (none touch `evidence.prisma`, `cases.prisma`, `check_pf12_walls.ts` or `check_csw4_walls.ts`; #5286, CS-W4 part 1, is merged as 1477e6e5f2; #5486 is this row's plan only), `main`'s code (`firm_id` in evidence.prisma: only case_document's, from CS-D1) and qa/BUGS.md (QA-897 is this one). None found.
Docs read: none (no new library API; Prisma composite relations and `migrate diff` as parts answers and cases used them, Prisma `validate` run).

**Review round 1 (5338c96):** reviewer **Changes** (I1 the document fill on insert only; I2 c65_check_guard's search_path not pinned; N1 the fixed-firm test passed without the guard; N2 rollback.sql named c65's bodies only in a comment; N3 the no-firm claim), breaker **Changes** (M1 a read, value, check or line naming another firm's person; M2 a temporary table standing in for c65's tables; M3 = I1; m1-m3). All Important and Major fixed with a test red first: f72f954 (M1, M2 = I2, M3 = I1), 798d8e0 (N1, N2). `screens/CS-W2-evidence/review-r1.md`, `break-report-r1.md`.
**Round 2 (40ce509):** breaker **Approve** (each round-1 Major re-run and refused; minors m4, m5), `break-report-r2.md`; **fresh reviewer, whole head: Approve 40ce5090383cd527795cfb69ec8e344ac74c7c46** (0 Important, 3 Nit, 1 Pre-existing; 21 mutations red; every earlier finding confirmed fixed), `review-fresh.md`. The commits after 40ce509 add only review records, this body and the comments file (no code or test).

**Left open, with reasons (Nit or Minor, none Important):**
* Fresh N1: check_csd1_files_port's re-run does not also set aside `case_evidence_zfirm_match`, so it fails 22/24 on a copy an earlier suite left with documents on lines. CI gives every suite a fresh copy (run-suites.sh), and runs A and B pass. A one-line test fix, left so the approved head stays unchanged; proposed for the next evidence PR.
* Fresh N2 = review r1 N3 = break m1, m5: the migration's comment says a person with no firm keeps the code's or the case's firm. That holds as the owner; as xr_app the walled answer_subject hides that person, so the row is refused, closed, in "person must be of its firm" words. No such person exists on a fresh copy; CS-W4's sweep closes them. The body above now says so.
* Break m4: with c65's value guard opened for the fill only, legacy rows written in replica mode whose `read_value.document_id`, `answer_check.document_id` or `answer_id` name another firm's row migrate without a stop (no key on those three columns; the app's role cannot write them). Proposed: add the three shapes to the stop list with the CS-W4-kd keys.
* Pre-existing (CS-W1's `case_firm_fill`, review r1 P1 = break m3): an explicit NULL firm is filled from the parent without comparing the session's firm.

**Questions for the tech lead.**
1. The two follow-ups above (fresh N1 test line; break m4 stop shapes): fold into row CS-W4-kd, or a new small row? My recommendation: CS-W4-kd, which adds the document keys anyway.

Cost: US$0. Live AI off.
