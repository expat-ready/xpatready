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

# PF-26u review, round 2 (diff only)

Reviewed: head `72df90cd50ff8ce073bebfceaea73c53ba38fade`. Read only `git diff a299adddec..72df90cd50` under `prototype/studio`
(5 files: `eraser.ts`, `person-mail.ts`, `person-export/messages.ts` and the two checks), and the "Review round 1" answers in
`qa/reviews/claude-runtime-pf26u.pr-body.md`. Round 1 had no Important. This round checks the breaker's M1, M2, m2 and m3
fixes and the round-1 Nit. Not a risky PR (REVIEW.md §5).

**1 Important, 0 Nit, 0 Pre-existing**

## What was run
Node 24.21.0, PostgreSQL 127.0.0.1:54329, from `prototype/studio`:
* `tests/check_pf26_person_export.ts`: **64 passed, 0 failed**.
* `tests/check_pf21d_fo_eraser.ts`: **81 passed, 0 failed**.
* **The new tests on round 1's code.** In a scratch copy, the three source files were put back to `a299adddec` and the
  round-2 tests were kept:
  * export: **60/64**. The 4 failing lines are break m2, both break M1 lines, and break m3.
  * eraser: **79/81**. The 2 failing lines are break M2 and break M1.
  * So each fix has a test that fails without it. This matches the PR's mutation line.
* **Journey test:** not applicable, no score. The row has no screen.

## Each round-1 finding
* **M1 (export): fixed.** `person-mail.ts:39-48` now also reads `platform_staff.email` and `msg_mailbox.address`.
  * Both reads are `firm_id = $1` and are bound only to the person's own addresses. Both tables have a non-null
    `firm_id`.
  * Such an address goes into `taken`, so it is shared under limit (a). Unfiled mail to it is left out and only counted.
  * The note names no address. Proved by the two "break M1" export lines.
* **M1 (eraser): fixed for a live record** (`eraser.ts:201`, `firmEmails` excluded). Proved by the eraser's "break M1"
  line (ERASED).
  * Not fixed on the new M2 path: see Important 1.
  * A staff member's address is still matched by the eraser. This is consistent with the rule that the erasure never
    claims done while mail that may be the person's is held. It is not a finding.
* **M2: fixed as far as kept data allows.**
  * `msg_outbox` addresses are read only when `before` is true: an earlier run anonymised a lineage record.
  * The read is `firm_id = $1`, `subject_kind = 'FO_PERSON'`, ids = the lineage, `EMAIL` only.
  * The eraser only counts these addresses. Nothing of them leaves in a package.
  * Proved by the "break M2" line (filed mail 1 on both runs).
  * The gap for an address that was never messaged stays with PF-21m question 1, as the PR says.
* **m2 / round-1 suggestion: fixed** (`messages.ts:48-51, 84`).
  * A suggestion is kept only if its JSON contains one of the person's own ids (`ownTo`, compared lower case).
  * A guess at a family member is dropped, label included. Proved by the "break m2" line.
  * A guess at a shared company prospect is dropped too. That is the safe side.
* **m3 / round-1 Nit: fixed** (`messages.ts:87-88`). Proved by the "break m3" line.

## Important
1. **The firm-mailbox exclusion is lost on a new request after anonymisation**
   * **Where:** `api/src/front-office/erase/eraser.ts:199-201` with `api/src/platform/messages/person-mail.ts:39, 46`.
   * **Bug class:** wrong count. This is M1 again, brought back by the M2 fix. Root cause.
   * **Cause:** `firmEmails` is worked out only from the person's current `fo_person.email` addresses (the `elsewhere`
     query runs only when `emails.length`). After the first run nulls the address, `firmEmails` is empty. But the
     new `sentTo` from `msg_outbox` still holds the firm mailbox address. So every unfiled email to `info@` is counted
     against the person.
   * **Reproduced on head**, in a scratch copy of `check_pf21d_fo_eraser.ts`:
     * Seed a person `info.pf21m@firm.example` with one `msg_outbox` EMAIL row to that address.
     * Run `eraseNew` twice.
     * Run 1: `message addresses 1` (no filed mail, correct).
     * Run 2: `message addresses 1, filed mail 8`. The 8 emails are other people's mail to the firm mailbox.
   * **Fix:** filter `addresses` against the firm's mailbox addresses, read on their own (not through the person's
     current emails). For example:
     ```ts
     const boxes = (await tx.$queryRawUnsafe<{ a: string }[]>(
       `SELECT lower(address) AS a FROM msg_mailbox WHERE firm_id = $1::uuid`, order.firmId)).map((r) => r.a);
     ```
     Then exclude `boxes`. Or let `personMailScope` return the firm's mailbox list. Add the repro above as a fail line
     ("a new request after anonymisation is not held by the firm mailbox's mail").

## Questions (not findings)
* None new.

Verdict: Block 72df90cd50ff8ce073bebfceaea73c53ba38fade
Important: 1 (eraser's firm-mailbox exclusion lost when a new request matches on msg_outbox addresses, `eraser.ts:199-201`).
## Round 3 (head b627aec494)

Round 3 is allowed by the Lead's line ("Lead allows round 3 for PF-21m (#4934) and PF-26u (#4937)", 4 Dec). This round reads only `git diff 72df90cd50 b627aec494`: 96b12f3514, the merge 9e0f40a2d5 of PF-21m's 275fce24e1, and b627aec494 (P-913). The change to `eraser.ts:195` (the "erased before" marker) is PF-21m's fix. It is reviewed in #4934, and here only its merge is checked. I read the code and did not run the suites, as the brief asked. The builder reports: export 64/64 (61/64 on round 2's exporter), eraser 84/84, port 23/23. Not a risky PR (REVIEW.md §5). Journey test: not applicable, because there is no screen.

**0 Important, 1 Nit, 0 Pre-existing**

### Earlier findings
* **I1 (round 2), root cause: closed.** `person-mail.ts:49` now reads `firmEmails` on its own: `msg_mailbox` rows with `owner_staff_id IS NULL`, firm-scoped. It no longer comes from the record's current address. So `eraser.ts:202` filters the `msg_outbox` addresses (`sentTo`) even after the first run nulls `fo_person.email`. The test is `check_pf21d_fo_eraser.ts:559-565`: a record at `info.pf21m@`, with a kept outbox row, erased twice, and neither run may count filed mail. On 72df90cd50 it fails, because run 2 read "filed mail 8" (round 2 repro).
* **N1 (breaker round 2): closed.** A staff member's own mailbox is no longer in `firmEmails`, so the eraser still matches its address. The test is `check_pf21d_fo_eraser.ts:566-571`: KEPT "filed mail N". It read ERASED on 72df90cd50.
* **N4 (breaker round 2): closed.** `messages.ts:52-55` keeps a suggestion only when its own `id`, or a bare string, is one of the person's ids. A nested array has no `id`, so it is dropped. That covers both of the breaker's shapes. The test is `check_pf26_person_export.ts:509-515`: a family member's suggestion whose `reason` holds the person's id. It fails on the old substring filter.

### P-913, checked against the row on origin/main
* **Any mailbox is in.** `messages.ts:80` drops the `ownerStaffId === null` filter. The include no longer selects `ownerStaffId`. The pass test is `check_pf26_person_export.ts:503-505`: the email in a staff member's own mailbox is in, with that mailbox's address, and the note is empty. It fails on round 2's exporter, which leaves the email out and counts it.
* **Limit (a) is kept, with its reason.** One item per reason: `{ reason: "shared-address", count, note }` (`messages.ts:93-95`). The note names categories ("another person, a staff member or the firm") and no address or record. These lines still prove it: `:520`, `:534` (no `@`, no ids) and `:525` (the reason field and the wording). SA-11-40 holds.
* **Limit (c) is dropped everywhere.** That covers the code comment (`messages.ts:67-74`), the PR body's limits, the Done-when lines, the mutation line and the Source line ("overruled for the export by P-913"). The eraser already counted personal-mailbox mail, so it does not change.
* **The "marked private" gap is honest and acceptable.** I confirmed that main has no message-level private marking. No prisma model has one: the only `keep_private` is C6.16's adult flag in `cases.prisma:412`, which is unrelated. The builder says so in the code (`messages.ts:72-74`) and in PR question 1, and recommends a new row. Until that row exists, the code over-includes rather than hides, which is the access duty P-913 rests on. Every email that comes in carries the person's own sole address, so the person is a party to it. This is not a hidden deviation. The Lead should add the row named in question 1.

### Findings
1. **Nit** (weak test), `tests/check_pf26_person_export.ts:506`. The P-913 "fail" line (a family member's email in the staff mailbox is not in) passes on round 2's code too, so it proves nothing about P-913's boundary. Fix: also seed an email in the staff mailbox that carries only a shared address (for example `home.pf26u@`), and assert that it is out and counted under `reason: "shared-address"`. This shows that limit (a) still applies inside a staff mailbox.

Verdict: Approve b627aec4941b92a5444a876fee8b871d2a967003
Important: none.
