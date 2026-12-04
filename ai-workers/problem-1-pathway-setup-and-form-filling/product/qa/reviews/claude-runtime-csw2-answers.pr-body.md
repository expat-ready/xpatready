migration: `20261204110000_answers__csw2_answers_firm_id` (one folder, area file `answers.prisma`; back-relation lines on `cases.prisma` and `filings.prisma`, which Prisma requires). No shared contract, no API change.

**What and why.** Walls between firms (R1.3) is Partial: qa's last score (3 Dec, `qa/reports/2026-12-03-capability-R1.64-R1.66-R1.3-R1.75-qaH.md`) names the missing parts, among them **CS-W2 `answers`** (answer_snapshot, entered_section, form_instance with no `firm_id`) and **CS-W2 `evidence`**. This PR is **CS-W2 part answers** (brief `design/briefs/CS-W2.md` part 4): the platform firm on all eight tables of `answers.prisma`, so a firm's answers, frozen snapshots, form copies, validated copies and portal ticks carry its firm at the database, and a row cannot point at another firm's parent. Part `evidence` follows in its own PR (one part, one PR, P-610).

**What it does (contract §8 steps 2, 2a, conditions 1 and 3; P-575, P-588 (4)):**
* **Case side, required** (as part cases 3a): `answer_snapshot`, `form_instance`, `entered_section` take the case's firm (CS-W1's `case_firm_fill`), `validated_copy` its form copy's. Backfilled, then `CHECK (firm_id IS NOT NULL)` validated. Optional in Prisma only because a composite relation over required fields would make every create through its parent name the firm (contract §1 rule 2).
* **Party side** (as cases 3b's `party_profile`): `answer_subject` takes its party's firm, `client_canonical_answer`, `client_fact_record`, `client_group_answer` their subject's (`case_answers_firm_fill`, the one new function, SECURITY INVOKER, search_path pinned). Under a party with no firm (3b leaves a few: parties on no case or on cases of two firms) the row stays empty, also with a session firm; CS-W4's sweep closes that.
* **Fourteen composite keys**, ON UPDATE RESTRICT: the case on the three case tables; entered_section's item and snapshot; form_instance's snapshot; validated_copy's copy; answer_subject's party; each client table's subject and its own superseded-by chain.
* A row's firm never changes (3a's `case_cases_firm_fixed`, ALWAYS), also from empty. The fill and the guard fire ALWAYS (replica-mode seeds are filled too).
* The four freeze guards (`runtime_snapshot_frozen`, `runtime_form_instance_guard`, `validated_copy_guard`, `runtime_answer_append_only`) let through only the one fill from empty (#3811's `case_filings_firm_fill_only`), which only this migration's backfill can do; every other update is refused as before (DW4.4 fail).
* Columns added with no default, the session default set after the backfill (3b's break M1).
* **Left for part "keys"** (child in another area file): case_participant, case_stage, filing, checklist_line, case_document, person_link → answer_subject; review_round_form → answer_snapshot (frozen, stamp); sign_step → form_instance. `answer_snapshot.subject_id` and `form_instance.subject_id` have no foreign key at all today (none added).

**Plan (as built).** `prisma/schema/answers.prisma` (the eight models: column, indexes, `@@unique([id, firmId])` on the six parents, the firm relations), `cases.prisma` (4 back-relation lines on Case and Party), `filings.prisma` (1 on FilingItem), the migration folder, `tests/check_csw2_answers.ts` (new).

**Done when** (row CS-W2, per part; each a pass and a fail; `tsx studio/tests/check_csw2_answers.ts <port> <db>`):
* No row with an empty `firm_id` (case side; party side only under a party with no firm), each its parent's: CS-W2 DW4.1, on a scratch copy with cases of both Sample firms; a portal section on another firm's item stops the migration in words, nothing filled.
* An insert with no firm gets its parent's; naming the other firm is refused; with `app.firm_id` = firm B, under a firm A parent refused: DW4.2.
* A child cannot point at another firm's parent, through each of the fourteen keys; a row's firm never changes: DW4.3.
* Migrations apply in order on a scratch database and `migrate diff` is empty (`check_prisma_schema.ts`); the new function is `case_answers_*`, INVOKER; the freeze guards still refuse: DW4.4.
* W4: a case opened through the API, an answer and a form copy generated, unchanged; every row carries the case's firm.
* The area's suites pass unchanged (below); full `ci` green on the head.
* Stop after 3 tries on any step.

Mutation: `case_answers_firm_fill` without its "a different firm is refused" branch -> tests/check_csw2_answers.ts fails (exit 1; DW4.2 fail red: the client answer naming firm B goes in)
Mutation: the key `entered_section_item_id_firm_id_fkey` left out of the migration -> tests/check_csw2_answers.ts fails (exit 1; DW4.3 fail red: a firm A portal section on firm B's item goes in)

**Checks and results** (isolated copy `rt_csw2a` :4433, live AI off, US$0, never :4400):
* `tsx tests/check_csw2_answers.ts 4433 xr_studio_rt_csw2a`: 22/22, exit 0.
* Neighbours, `run-suites.sh --only` (the schema selects ALL; the PR's own check runs the rest, `/next` §4): RESULTS_PENDING
* `graph.mjs --check`: exit 0 (G1 0 · G2 0 · G4 0 · G5 0); `count-any.mjs --against origin/main`: 413 = 413.

Duplicate check: searched BACKLOG.md and history/BACKLOG-done-* (CS-W2 rows: parts filings, links, review, submission, cases 3a/3b on main; answers and evidence not), open PRs (none on `answers.prisma`), `main`'s code (`git grep firm_id` on answers.prisma: none) and qa/BUGS.md (none); none (the Lead's dup check for plan-even-108 lane 6 agrees).
Docs read: none (no new library API; Prisma relation and migrate diff as used by parts 3a/3b, Prisma 7.10.1 `validate` run).

**Questions for the tech lead.** None blocking. Next on this lane: CS-W2 part evidence (checklist_line, document_review, read_value, answer_check; default, fill and keys on case_document), its own PR from main after this one merges (its keys to answer_subject need this part's `(id, firm_id)`).

Cost: US$0. Context: about 40% of one session.
