Title: CS-W2 part 7 evidence: the firm on the evidence tables, filled, keyed and fixed (R1.3, QA-897)

migration: `20261206173000_shared__csw2_evidence_firm_id` (one folder, area file `evidence.prisma`; back-relation lines on `cases.prisma` (Case, CaseStage), which Prisma requires). No shared contract, no API change, no app code.

**What and why.** Walls between firms (R1.3) is Partial. qa's hand-over on #5429 logged QA-896 (firm B reads firm A's case on `/cases`, Critical, Lead 40), QA-897 (the case side is not walled at the database) and QA-898. Lead 40 on #5429 (6 Dec 19:4x IST): the CS-W2 `evidence` tables (answer_check, checklist_line, document_review, read_value; QA-897) are the runtime lane's, as **CS-W2 part 7 `evidence`** (brief `design/briefs/CS-W2.md` part 7), and CS-W4's sweep then forces their walls. This PR is that part. The four tables get the platform firm, filled and checked at the database. Composite keys stop an evidence row pointing at another firm's case, stage, document, read or read value, and a match trigger stops a document sitting on another firm's checklist line. QA-896 (the `/cases` read) is not this PR: Lead 40 has it re-tested first on main after #5286.

This replaces #5486, which the PR opener opened ready while its head held only this plan (records only, P-915) and which merged so before the code could follow (my convert-to-draft and dequeue calls were refused, quoted on #5486). No force-push (AGENTS rule 1): the work moved to this branch from main.

**What it does (contract §8 steps 2, 2a, conditions 1 and 3; P-575, P-588 (4)):**
* **checklist_line, document_review, read_value, answer_check:** the case's firm (CS-W1's `case_firm_fill`: an empty firm is filled, a different one refused). Backfilled, then `CHECK (firm_id IS NOT NULL)` validated. Optional in Prisma only because a composite relation over required fields would make every create name the firm (contract §1 rule 2).
* **case_document** (firm required since CS-D1 part 1, set in code): the session's firm as default, and `case_evidence_document_firm_fill`. An empty firm takes its person's firm, a different firm is refused, and a person not found (another firm's, behind the walls) is refused. Under a person with no firm (part cases 3b leaves a few), the firm the code gives stands; CS-W4's sweep closes that.
* **case_document.checklist_line_id** is `ON DELETE SET NULL`, so it gets no composite key (the brief: it would null `firm_id` too). Instead `case_evidence_firm_match` refuses a document on another firm's line, on insert and on an update of either column.
* **Eight composite keys**, ON UPDATE RESTRICT: the case on the four tables; checklist_line's stage; document_review's document; read_value's read; answer_check's read value. `UNIQUE (id, firm_id)` on case_document, document_review, read_value.
* A row's firm never changes (3a's `case_cases_firm_fixed`, ALWAYS), on all five. The fills fire ALWAYS (replica-mode seeds are filled too).
* `c65_check_guard` (a resolved check is never rewritten) lets through only the one fill from empty (#3811's `case_filings_firm_fill_only`), which only the backfill can do. Everything else is refused as before (DW7.4 fail).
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
* Migrations apply in order on a scratch database and `migrate diff` is empty (`check_prisma_schema.ts`); the two new functions are `case_evidence_*`, INVOKER, with search_path pinned; the triggers fire ALWAYS; c65's guard still refuses: DW7.4.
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
* Neighbours, run 1 and run 2: SUITES_PENDING
* `graph.mjs --check`: exit 0 (G1 0 · G2 0 · G4 0 · G5 0); `count-any.mjs --against origin/main`: 413 = 413.

Duplicate check: fresh `git fetch` at 06 Dec 23:04 IST, origin/main `02534afd6d29e0fa37c7f3ebf60dc3f677258942`. Searched BACKLOG.md and history/BACKLOG-done-* (CS-W2 parts filings, links, review, submission, cases, answers are on main; evidence is not), open PRs (none touch `evidence.prisma`, `cases.prisma`, `check_pf12_walls.ts` or `check_csw4_walls.ts`; #5286, CS-W4 part 1, is merged as 1477e6e5f2; #5486 is this row's plan only), `main`'s code (`firm_id` in evidence.prisma: only case_document's, from CS-D1) and qa/BUGS.md (QA-897 is this one). None found.
Docs read: none (no new library API; Prisma composite relations and `migrate diff` as parts answers and cases used them, Prisma `validate` run).

Cost: US$0. Live AI off.
