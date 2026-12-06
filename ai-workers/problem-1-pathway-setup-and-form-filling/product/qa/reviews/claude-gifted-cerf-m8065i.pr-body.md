Title: CS-W2 part 7 evidence: the firm on the four evidence tables (R1.3, QA-897)

migration: one folder, `shared__csw2_evidence_firm_id` (area file `evidence.prisma`; back-relation lines only where Prisma requires them). No shared contract, no API change.

**What and why.** Walls between firms (R1.3) is Partial. qa's hand-over on #5429 logged QA-896 (firm B reads firm A's case on `/cases`, Critical, Lead 40), QA-897 (the case side is not walled at the database) and QA-898. Lead 40 on #5429 (6 Dec 19:4x IST): the CS-W2 `evidence` tables (answer_check, checklist_line, document_review, read_value; QA-897) are the runtime lane's, as **CS-W2 part 7 `evidence`** (brief `design/briefs/CS-W2.md` part 7); CS-W4's sweep then forces their walls. This PR is that part: the platform firm on the four tables, filled and checked at the database, and composite keys so an evidence row can never point at another firm's case, subject, line, document, read or value. QA-896 (the `/cases` read) is not this PR: Lead 40 has it re-tested first on main after #5286.

**Plan (to build).**
* `prisma/schema/evidence.prisma`: `firm_id` on checklist_line, document_review, read_value, answer_check (session-firm default set after the backfill, as part answers); case_document (has `firm_id` from CS-D1) gets the default, the fill and the keys only.
* One migration: columns, backfill from the case (case_document from its subject), stop in words on a mismatch, `CHECK (firm_id IS NOT NULL)`, fill triggers (CS-W1's `case_firm_fill`), the fixed-firm guard, `UNIQUE (id, firm_id)` on the parents, composite keys to runtime_case, answer_subject, case_stage, checklist_line, case_document, document_review, read_value; `case_document.checklist_line_id` (SetNull) gets a `case_evidence_firm_match` trigger, not a key (brief).
* `tests/check_csw2_evidence.ts` (new): DW7.1-DW7.4 and W7, a pass and a fail each.

**Done when** (row CS-W2, per part; `tsx studio/tests/check_csw2_evidence.ts <port> <db>`):
* No row of the five tables has an empty `firm_id`, each its parent's: CS-W2 DW7.1; a row whose parent is another firm's stops the migration in words.
* An insert with no firm gets its parent's; naming the other firm is refused; with `app.firm_id` = firm B under a firm A parent refused: DW7.2.
* A child cannot point at another firm's parent, through each composite key and the match trigger (one fail per key): DW7.3.
* Migrations apply in order and `migrate diff` is empty (`check_prisma_schema.ts`); new functions `case_evidence_*`, SECURITY INVOKER: DW7.4.
* W7: the evidence path on the API (checklist, upload, read, check) runs unchanged; every new row carries the case's firm.
* The area's suites pass unchanged, twice; full `ci` green on the head.
* Stop after 3 tries on the same test.

Duplicate check: fresh `git fetch` at 22:49 IST, origin/main `ae9a36f0dafeb44df2bd61fab366fb627afb3369`; searched BACKLOG.md and history/BACKLOG-done-* (CS-W2 parts filings, links, review, submission, cases, answers on main; evidence not), open PRs (none on `evidence.prisma`; #5286 CS-W4 part 1 is merged, 1477e6e5f2), `main`'s code (`firm_id` in evidence.prisma: only case_document's, CS-D1) and qa/BUGS.md (QA-897 is this); none.
Docs read: none (no new library API; Prisma relations and migrate diff as parts answers and cases used them).

Cost: US$0. Live AI off.
