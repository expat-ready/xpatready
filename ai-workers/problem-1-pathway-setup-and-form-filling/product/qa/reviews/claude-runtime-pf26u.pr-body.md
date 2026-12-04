Stacked on claude/runtime-pf21m (PF-21m: one answer to which mail is the person's). Merge that first; this PR's own diff is `claude/runtime-pf21m..claude/runtime-pf26u`.
Depends-On: claude/runtime-pf21m

**What and why.** PF-26u (R1.34 one person's export: unfiled mail matched by address). Today an email no rule filed (`msg_email.filed_id` null, often with a `msg_unmatched` row, AG-10-12) that the person sent, or that was sent to them, is in nobody's package, while the eraser already counts the Unmatched rows that suggest them. The Lead ruled on #4565 (Question 2, Lead 16, 1 Dec) that this is its own part with its own rule and tests, because matching by address can pull in other people's mail. This answers #4565's break round 1 m3 and review round 1 Question 1.

First line: no migration, no route, no shared contract change (`ports/` untouched). The platform's messages exporter gains two sections, PF-21m's helper gains the shared-address test, the eraser counts unfiled mail by address.

**The rule.** An unfiled email of this firm is in the person's package when its from, to or cc address is one of the person's own email addresses (`personMailScope`: email on their records and addresses linked to their own records, leads and own prospects, lower case). It goes in a new section `unfiled-emails` ("Emails not yet filed that carry your address") of `platform.messages`, with every stored column, the mailbox address and its Unmatched entry (state, suggestions, created and resolved times) if it has one. Limits, each with its own fail test:
* (a) **The address is the person's alone.** An address the firm also holds on another person record outside the lineage (`fo_person.email`), or as an address link to a record that is not the person's own (not their records, leads or own prospects; a shared company prospect is not their own), brings no unfiled email in. Examples: a spouse's same address, a role address such as hr@. An email that carries one of the person's sole addresses as well is in.
* (b) **A suggestion is not a match.** An Unmatched suggestion naming the person, on an email with none of their addresses, never brings it in.
* (c) **Dropped by P-913 (round 3).** Mail in ANY connected mailbox, the firm's or a staff member's, is in the package (PIPEDA Sch. 1 4.1, 4.9.1; OPC access bulletin). P-913's one exclusion, mail a staff member marked private and unrelated to the firm's business, has no marking on main (no column, no screen), so nothing is left out for it: a named gap (question 1).
* (d) Phone: no inbound WhatsApp table on main; nothing matches by phone. (e) As in #4565: no address history; a from address stored with a display name is missed.
* What (a) leaves out is counted with its reason, section `unfiled-emails-not-included` ("Emails not yet filed that were left out"): one item per reason, `{ reason: "shared-address", count, note: "N unfiled emails carry only addresses someone else also uses (another person, a staff member or the firm); they are not included, as they may not be about you" }`, no address and no other record named; empty when N is 0 (question 2 on its form).
* **The eraser:** `mail_not_yet_erasable` also counts every unfiled email from, to or cc any of the person's own addresses, the shared-address and personal-mailbox ones included, each once (an Unmatched row of an email already counted by address is not counted again). The export leaves out what may be someone else's; the erasure never claims done while what may be the person's is held. Legal reading Unconfirmed: no counsel.

**Plan (as built).**
* `api/src/platform/messages/person-mail.ts`: `soleEmails`, `sharedEmails` (one read: other person records' email and links to records not their own, lower case).
* `api/src/platform/person-export/messages.ts`: `declares` gains `unfiled-emails` and `unfiled-emails-not-included`; one read of the unfiled mail carrying any own address, in any mailbox, split in code by (a) only (P-913).
* `api/src/front-office/erase/eraser.ts`: the unfiled count in `MAIL_CLASS`'s SQL; `api/src/front-office/erase/columns.ts`: a `msg_email.from_address` line in `ERASE_OTHER`.
* Row file `api/src/platform/MODULE.rows/PF-26u.md` (PF-26.md is at its 6 lines).
* Not here: 3b-3's completeness list (not on main yet; it should name `msg_unmatched` as carried in `unfiled-emails`).

**Review round 1 (a299adddec).** Reviewer: Approve (0 Important, 1 Nit; `screens/PF-26u/review.md`). Breaker: Changes (2 Majors, 3 Minors; `screens/PF-26u/break-report.md`). Each answered with a test that failed first (60/64 and 79/81 on a299adddec's code, then 64/64 and 81/81):
* M1 (a person record carrying the firm mailbox's address, or a staff member's work address, received strangers' unfiled mail to it): fixed: such an address is shared for limit (a) (`personMailScope` also reads `platform_staff.email` and `msg_mailbox.address`), and the eraser never matches on the firm's own mailbox addresses (`firmEmails`), so info@ mail never holds a request. Tests "break M1" (export, two; eraser, one).
* M2 (a new request after the first run nulled the address read NOTHING while unfiled mail from it is held): fixed as far as kept data allows: once a lineage record was anonymised, the eraser also matches on the addresses the firm sent the person messages at (`msg_outbox`, kept as "message addresses"). An address never messaged and only on the record is still lost on a new request: the same gap as PF-21m question 1 (keep the address while mail is held), question 4 below. Test "break M2".
* m2 / reviewer question (an Unmatched entry's suggestions named another person's record): fixed: only suggestions naming the person's own ids are kept (SA-11-40). Test "break m2".
* m3 / reviewer Nit ("1 unfiled email carry"): fixed. Test "break m3".
* m1 (an address stored with a display name or a space is missed, so the eraser reads ERASED): not changed: limit (e) of the row names display names; spaces join it here. Nothing writes `msg_email` yet; the mailbox writer stores bare lower-case addresses (the schema refuses upper case).

**Review round 2 (72df90cd50).** Reviewer: Block (1 Important; `review.md` "Round 2"). Breaker: Changes (1 Major, 3 Minors; `break-report.md` "Round 2"). Fix prepared in the next commit, each with a test that fails on 72df90cd50's code (63/64 and 81/83, then 64/64 and 83/83); **round 3 needs the Lead's `Lead allows round 3:` line** before its review:
* I1 / N2 (after the first run nulls a firm-mailbox address on the record, a kept message address to info@ made every unfiled email to the firm's mailbox the person's): fixed: the eraser leaves out the firm's shared mailboxes read whole (`msg_mailbox` with no staff owner), never through the person's current address.
* N1 (Major, regression of round 1's M1 fix: a staff member's own mailbox address on their client record read ERASED while their mail is held): fixed: a staff member's own mailbox stays matched by the eraser (the export still leaves it out as shared).
* N4 (a suggestion naming another person kept because its other words held the person's id): fixed: by each suggestion's own `id`.
* N3 (Minor: an address the firm messaged the person at, which is the spouse's, counts the spouse's unfiled mail on a second request only): not changed: a count only, nothing leaves; it leans to HELD; it goes with question 4's ruling.

**Done when** (each a pass and a fail; `tests/check_pf26_person_export.ts`, the exporter read in firm A's walled scope, plus `exporterCases` on `platform.messages` with an unfiled email seeded per record; and `tests/check_pf21d_fo_eraser.ts`):
* own address: an unfiled email in the firm mailbox from the person's recorded address is in, with its mailbox address and Unmatched entry. Fail: one from a family member's address is not.
* to and cc: one sent to the person and one cc'ing them are in. Fail: one to and cc others only is not.
* linked address: one from an address linked to the person's lead is in. Fail: one from an address linked to another person's prospect is not.
* shared address (a): the person's address is also on a spouse's record: the email is in neither package; each note says 1, no address or record named. Also a role address linked to another person's record. Pass: an address held on a record merged into the person is not shared; its email is in.
* suggestion only (b): an Unmatched row suggesting the person, on an email with none of their addresses, is not in.
* any mailbox (P-913): one from the person's address in a staff member's own mailbox is in, with that mailbox's address, and nothing is counted. Fail: a family member's email in the same staff mailbox is not in.
* merged and firm: one from a merged record's address is in. Fail: firm B's unfiled email from the same address is never in firm A's package.
* rule 4: a person with no unfiled mail gets both sections, empty, declared.
* eraser: an unfiled email cc'ing the person, a shared-address one and a personal-mailbox one are each counted in "filed mail" (KEPT, HELD / partial); one also suggested is counted once. Fail: an unfiled email carrying none of their addresses, no suggestion of them → ERASED.
* Stop after 3 tries on any test.

Mutation: from only (to and cc dropped from the exporter's match) -> tests/check_pf26_person_export.ts fails (58/60, exit 1: to and cc, exactly these)
Mutation: the shared-address test dropped (every own address treated as sole) -> tests/check_pf26_person_export.ts fails (56/60, exit 1: the three shared-address lines and the exporterCases counts)
Mutation: round 2's exporter put back (the personal-mailbox filter `mailbox.ownerStaffId === null` and its note) -> tests/check_pf26_person_export.ts fails (61/64, exit 1: the P-913 any-mailbox, exactly-these and note-reason lines); with P-913: 64/64, exit 0
Mutation: suggestions taken as matches (an email whose Unmatched entry names a record of the person comes in) -> tests/check_pf26_person_export.ts fails (50/60, exit 1: suggestion only and nine others)
Mutation: round 1's code (no staff or mailbox address shared, suggestions unfiltered, no outbox addresses) -> tests/check_pf26_person_export.ts fails (60/64, exit 1) and tests/check_pf21d_fo_eraser.ts fails (79/81, exit 1)
Mutation: the eraser's unfiled count dropped -> tests/check_pf21d_fo_eraser.ts fails (72/75, exit 1: the three eraser pass lines)

**Checks and results** (this copy, scratch databases, live AI off, US$0):
* `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf26_person_export.ts`: 60/60 at round 1, 64/64 at round 2, exit 0 (43 on PF-21m).
* `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf21d_fo_eraser.ts`: 79/79 at round 1 (after merging PF-21m round 2), 81/81 at round 2, exit 0 (74 on PF-21m).
* The five mutations above, each applied alone and put back: exit 1 each.
* Further checks (typecheck, graph, count-any, module cards, `run-suites.sh --changed`) and reviews: in the comments file.

**Questions for the tech lead.**
1. **P-913's private marking, a gap.** Limit (c) is dropped (P-913, Lead 19's line, 4 Dec). P-913 lets one class out, mail a staff member marked private and unrelated to the firm's business, with a count and the reason; main has no way to mark an email private (no `msg_email` column, no screen). Recommendation: a new row (a migration column, the marking on the mailbox screen, the exporter's second reason line); until then everything is in, which over-includes rather than hides. The eraser is unchanged by P-913 (it already counts a staff member's own mailbox).
2. **The note's form.** `ExportSection` (ports/person-export.ts, a shared contract) has no note field, so the "one line" is a second declared section with one item `{ count, note }`. Recommendation: keep it (no contract change); a `note` field on a section is a later port change if the PDF (part 5) wants it under the section.
3. **A shared company prospect is "not their own" for (a).** An address of the person's that staff also linked to a company prospect they share becomes shared, so their unfiled mail from it is left out (counted in the note). This follows the row's words ("not their records, leads or own prospects"). Recommendation: as built (the company's other contacts may use it).
4. **Re-runs after erasure** (as PF-21m question 1): once the first run nulls `fo_person.email`, an address that was only on the record no longer finds unfiled mail, so a new request could miss it. The same ruling as PF-21m's (keep the address while mail is held) closes it.

Duplicate check: searched BACKLOG.md, BACKLOG-requirements*.md, history/BACKLOG-done-*.md, qa/BUGS.md, origin/main's code (no `unfiled-emails` section, no `soleEmails`) and remote branches; Lead 17 checked open PRs at 14:4x IST: none.

Docs read: none (no new library API; Prisma `findMany` with `include` of a one-to-one relation and `$queryRawUnsafe` as already used in these files).

Source: AG-2-93@rules 4, 5, 9; SA-11-40 rule 1; AG-10-12; AG-10-69 rule 4 (overruled for the export by P-913). Decisions: P-913 (limit (c) dropped).

Not completing R1.34: this PR is PF-26u only (one PR); R1.34 stays Partial (PF-26s, CS-X1, part 3b-3 and two exporters missing).
