# PF-26u review, round 1 (runtime lane, R1.34)

Reviewed: branch `claude/runtime-pf26u`, head `a299adddecccb67608b595ef116d9037ab246823`, this row's own diff only
(`git diff d7a9852abb..a299adddec`, 3 commits incl. merge c0e6661fc3 of PF-21m round 2). Rules: root `REVIEW.md`
(LR-130, LR-135) and `product/rules/review-judgement-rules.md` (LR-155). Not a risky PR (REVIEW.md §5): no money, permission,
schema, migration or CI change.

**0 Important, 1 Nit, 0 Pre-existing**

## What was run
From `prototype/studio`, Node 24.21.0, PostgreSQL 127.0.0.1:54329:
* `npx tsx --tsconfig api/tsconfig.json tests/check_pf26_person_export.ts`: **60 passed, 0 failed** (expected 60/60).
* `npx tsx --tsconfig api/tsconfig.json tests/check_pf21d_fo_eraser.ts`: **79 passed, 0 failed** (expected 79/79).
* Journey test (`journey-test` skill): **not applicable, no score**. This row has no screen. It changes an exporter and
  the eraser's count. No journey score is given for this check.

## What was checked, with the result
Focus: other people's personal data must never come in (SA-11-40, the export's privacy rule).
* **(a) Shared-address detection** (`api/src/platform/messages/person-mail.ts:39-45`):
  * **Case:** addresses are lower case on both sides. The schema enforces lower case on `msg_email.from/to/cc` and
    `msg_address_link.address` (migration `20261125060000…/migration.sql:181-182`, :162). `fo_person.email` is lowered
    in `emails` and again in the `elsewhere` query. A mixed-case spouse record still marks the address shared.
  * **Lineage:** `fo_person` rows are excluded by `records`, the full merge lineage. Links are excluded by `ownTo`
    (records, leads, own prospects). Proved by the "lineage" pass test (a merged record holding the same address is
    not shared).
  * **Links:** a role address linked to another person's record is shared. Proved by the `hr.pf26u` fail test.
  * **Firm:** both arms are `firm_id = $1`. Firm B's person with the same address does not mark firm A's address
    shared: the "own address" pass test would fail if it did.
  * **Parameters:** the parameters are bound. The uuid arrays come from `ExportSubject` or database ids.
* **(b) Suggestions are never a match:** `unfiled` is selected only by from/to/cc against `emailsOf`
  (`messages.ts:65-66`), and `isOwn` again on `soleEmails`. No path reads `msg_unmatched` to select. Proved by the
  `e.suggested` fail test.
* **(c) Personal mailboxes:** `mailbox.ownerStaffId === null` is required (`messages.ts:69`). The personal email is
  counted in the note line, with no address named.
  * The note line holds only the count. The same note covers (a) and (c), so a colleague cannot tell which reason
    applies.
  * Proved by the personal pass/fail pair and its twin in the firm mailbox.
* **Every read is firm-scoped:**
  * `firmScope` on the unfiled `findMany`.
  * `firm_id` in both raw arms of `elsewhere` and in the eraser's new subquery.
  * Mailbox and Unmatched are joined through the composite `[firmId, …]` relations.
* **Exporter contract** (`ports/person-export.ts` rules 3-5):
  * Both new sections are declared, answered once, and empty when there is nothing (rule 4 test).
  * Items go through `plain`. The Unmatched entry's dates become ISO strings, and `suggestions` is jsonb (already plain).
  * `exporterCases` on `platform.messages` runs over the 3b-1 seed, which now holds an unfiled email with an Unmatched
    row: green.
  * Rule 3: `elsewhere` reads other records only to find which of the person's own addresses they also hold. It returns
    only those addresses and puts nothing of theirs in the package.
* **Eraser counts once** (`eraser.ts:117-120`):
  * The new subquery covers `filed_id IS NULL` only, so it never overlaps the filed arm (`filed_id = ANY(...)`).
  * The Unmatched arm now skips any email that already carries an own address. This is the merge's "keeps both rules".
  * The "counted once (filed mail 1, never 2)" test fails without the `AND NOT (...)`.
  * The empty-array edge (`$4 = '{}'`) gives `NOT(false)`, so the arm still counts by suggestion as before.
* **Done-when lines:** each line has a pass and a fail test. Each named mutation is caught by at least one test:
  * from only: the to/cc pass test.
  * shared test dropped: the `home` and `hr` fail tests.
  * personal filter dropped: the personal fail test.
  * suggestions taken: the suggested fail test.
  * the eraser's unfiled count dropped: the eraser's `UO` cc-only case has no Unmatched row, so it would read ERASED.
* **Judgement rule 12** (every file in the diff belongs to the row): yes. The 8 files are the code, the tests, the row
  file and the PR body.

## Findings
1. **Nit** (wording, grammar), `api/src/platform/person-export/messages.ts:83`: with `leftOut === 1` the note reads
   "1 unfiled email carry an address …". The fix: pick the verb from the count too (`carries`/`carry`, `is`/`are`
   held), or reword as "Unfiled emails left out: N (…)". The note's wording reaches the client (rule 99, business
   language, Nit only).

## Questions (not findings; left-out work named, P-582)
* **PR Q1, the note carried as a second section:** acceptable. It keeps `ExportSection` unchanged, and the package
  still says why mail is missing. Let the Lead decide whether the PDF (part 5) shows it as a note rather than a table.
* **PR Q3, the shared company prospect counts as "not their own":** this follows the row's words. The 3b-1 fixture shows
  the cost: a person's own recorded address, once staff link it to their company's prospect, drops **all** their
  unfiled mail from the export (only counted). In a firm that links contacts' addresses to corporate prospects as a
  habit, that could be most of a corporate contact's unfiled mail. Suggest the Lead confirm it, or narrow it to an
  address that is also on another *person* or linked to another person's own record.
* **The Unmatched entry's suggestions** (the row asks for "state and suggestions"): `suggestions` is a list of
  `{kind, id}` guesses and can name another person's record id (for example, a spouse guessed by name). An opaque id
  reveals little, but SA-11-40 reads "never another person". Suggest the Lead decide whether suggestions are kept to
  the person's own ids (`ownTo`) in the package. The guesses about others would then be a count only.
* **PR Q4, re-runs after erasure:** this is the same gap as PF-21m question 1, and that ruling closes it here too. It is
  not raised again.
* **PR Q2, limit (c):** with the founder, as the row says.

Verdict: Approve a299adddecccb67608b595ef116d9037ab246823
Important: none.
