# Break report: R1.34 (one person's data as an export), PF-26 part 3b-1: the platform's messages sections

Break round 1. Branch `claude/runtime-pf26` at `887ad9f720e8c31a8aa6acdd6cbebffe324ef11c`, compared with origin/main
`1bf66ab66`. API and database only. I attacked the exporter rules 3 to 5 in `ports/person-export.ts`: only this one person
record and its merge lineage, never a family member, never another firm, unmasked, and every declared section answered.
The requirements are AG-2-93 and SA-11-40.

**Method.** I wrote a scratch script, `/tmp/claude-0/-home-user-xpatready/0d057834-f4d5-5aa7-bd77-c1cc7ee23505/scratchpad/break.mts`.
It runs on its own database (`xr_break_pf26msg_<pid>`) on 127.0.0.1:54329, which it migrates from scratch and drops at the
end. It seeds both Sample firms and the Sample front office. It runs the exporter as the job does: `withFirm(firm)` and
one transaction, as `xr_app` behind PF-12's walls (row-level security). It then checks the answer with `checkAnswer`.
I tested the **committed** `messages.ts` at 887ad9f, copied out with `git show` and only its imports re-pointed.

While I worked, someone else left uncommitted edits to `messages.ts` and to the test in the shared working tree (the
review round 1 fixes). I did not touch them. I also ran the script once on that edited copy, and B1 reproduces there too.

## Findings

**B1. Blocker: another person's email and address get into the package through a company prospect (rule 3, SA-11-40).**
Cause: `messages.ts:47` takes every prospect where the person is `primaryContactPersonId`. Lines 53 and 57 then export
every email and address link filed to those prospects.

For a CORPORATE prospect, the subject is the company, and mail filed to the prospect comes from any of the company's
contacts. Rule 3 says "never another person on the same case or prospect".

Reproduction (scratch script, case 1):
* Seed person P and person R in firm A. Both are contacts of company Acme (`fo_company_contact`: P PRIMARY, R HR).
* Seed a CORPORATE prospect with subject Acme and primary contact P.
* File an inbound email from `colleague-r@acme.example` to `fo-prospect`/<prospect>, subject "R-SALARY-DETAILS…". Add an
  address link from R's address to the same prospect.
* Export P. Expected: neither row is in it. Actual: **P's package holds R's email** (from address, to and cc
  addresses, subject, body and attachment file keys) **and R's address link**. R's own export holds neither, so
  the leak is one-way, to the wrong person.
* Case 1c: change the prospect's primary contact from P to R (an ordinary edit). P's own mail filed to the prospect
  **leaves P's export** (missing data, rule 5) and **appears in R's export** (a leak).

Part 3a's prospect rows (`sales.ts:31`) are only the prospect itself. The leak here is the people's mail and addresses
filed to it.

**m1. Minor: suppressions on the person's own addresses are missed (rule 5, complete).** `messages.ts:61-66` matches
suppressions only on the record's **current** `email` and `phone_e164`.
* Case 5: person P5 is mailed at `old5@`. The mail bounces, and `old5@` is suppressed. P5's email then changes to `new5@`.
  The suppression of P5's own bounced address is **not** in the package.
* The same happens for `alt5@`, an address staff linked to P5's own record (`msg_address_link`, which this exporter
  already reads). Its suppression is not in the package either.
* Both addresses are provably the person's: they are on the person's own outbox row and on their own address link.

**m2. Minor: delivery events and emails are cut to a subset of their columns (rule 5, unmasked and complete).**
* `messages.ts:42` exports only `kind` and `occurredAt` of each `msg_event`. Case 7: a BOUNCED event with
  `detail {"code":"550-5.1.1 mailbox unknown"}` goes out without its detail. The eraser treats that detail as the
  person's data (`front-office/erase/eraser.ts:62`).
* `messages.ts:54-55` leaves out these `msg_email` columns: `providerMessageId`, `rfcMessageId`, `inReplyTo`,
  `references`, `filedRule`, `wasFiled`, `mailboxId` and `createdAt`.
* The uncommitted working-tree edit appears to address both. That edit is not on the branch.

**m3. Minor: unmatched mail from the person is not in the package.** Case 8: an unfiled email from `p3@x.example`
(person P3's own address) has a `msg_unmatched` row that suggests P3. It is not in P3's package. The eraser counts the
same row as P3's data (`eraser.ts:99-101`, `mail_not_yet_erasable`), so the export and erasure disagree on what is
the person's. This may be intended, because the mail is unconfirmed. If so, the module row should say it is left out.

## What held
* **Same uuid, other subject kind (case 3).** STAFF and CASE_PARTY outbox rows and a CASE_PARTY withdrawal that use the
  person's id stay out (`subjectKind: FO_PERSON`).
* **Family member sharing the address (case 2).** Q's outbox row, email filed to Q, and address link on Q's lead stay
  out of P2's package. The firm's suppression on the shared address is in it (a row about the address, as the review
  accepted).
* **Mixed case.** `Home@Fam.Example` cannot be stored (`fo_person_email_check`; `msg_address_ok` on suppressions and
  outbox), so the lower-casing cannot miss.
* **Unreadable phone (case 6).** `phone_e164` stays null and no WhatsApp suppression can hold a non-E.164 number. A
  readable `+15145550100` finds its suppression.
* **PLATFORM_ACCOUNT outbox row** (no firm) to the person's address: excluded (firmScope plus the wall). It is not this
  firm's data.
* **Cross-firm (case 4).** Firm B's person id put in `records` for firm A gives nothing of B. Firm A's subject run under
  firm B's wall (`withFirm(B)`) gives nothing of B.
* **Merged record (case 9).** Email filed to a lead of the merged-away record, and the suppression on that record's
  address, are both in the package.
* **Scale (case 12).** 200 record ids and 3,001 outbox rows: 144 ms, `checkAnswer` passes.
* **Registration.** The `PLATFORM_PERSON_EXPORT` factory registers `platform.messages` once (Nest builds every provider
  at start). The 503 gate is unchanged.
* **Rule 4.** All six declared sections are answered, even when empty (cases 3 and 6).

Breaker: Block 887ad9f720e8c31a8aa6acdd6cbebffe324ef11c

## Round 2: the diff `887ad9f72..2cfa81c2a` (head `2cfa81c2aa1169952dfccac6318946163da525ac`)

**Method.** Same as round 1. I ran a new scratch script,
`/tmp/claude-0/-home-user-xpatready/0d057834-f4d5-5aa7-bd77-c1cc7ee23505/scratchpad/break2.mts`, against the head's
`messages.ts`, copied out with `git show` and only its imports re-pointed. The working tree again holds someone else's
uncommitted edit to `messages.ts`. I did not test it, and I did not run the suite, because the suite would read that edit.

**B1 is fixed.** I re-ran the round 1 reproduction (case R1):
* R's email and R's address link on the CORPORATE prospect are no longer in P's package, and they are in R's own package.
* P's own mail is still in P's package after the primary contact moves from P to R (case R1c), and it is not in R's.
* m2 is fixed: events carry their `detail`, and emails carry every stored column.

**Attempts to get another person's data in again:**
* **R2. Minor: a family member's address linked to the person's own record.** Staff link spouse Q's address to P2's record
  ("this address belongs to P2"). P2 and Q are both contacts of the company Beta, and Q is its prospect's primary contact.
  Q's own work email filed to Beta's prospect, Q's address link on that prospect, and the suppression on Q's address
  then all go into P2's package.
  Q's mail on Q's own lead stays out (R2b), and a link of P2's address on Q's lead stays out (R7).
  I rate this Minor, not a Blocker. It needs both a link that the firm itself recorded as P2's address and a shared
  company. The exporter follows the firm's own attribution, and without address history on main it cannot tell the two
  people apart. It is the same class as a shared address (round 1 case 2). The module row should name it.
* **R3. Minor (by design): a shared role address on a company prospect.** P3's recorded email is the company's
  `hr@gamma.example`. Colleague S3's mail sent from `hr@` and filed to Gamma's prospect goes into P3's package. The mail
  carries P3's recorded address, so this follows the stated rule. The module row should name it with R2.
* **R4. Held: an ended company contact** (`valid_to` in the past). Mail on that company's prospect from P4's own address,
  or with P4 in cc, is in the package (P4's own correspondence). The other contact T4's mail that does not carry P4's
  address stays out.
* **R5. Held: a prospect of a company P5 has no link to.** P5 is only in cc on mail filed to that company's prospect,
  and it stays out: shared prospects are limited to the person's companies and the prospects where they are primary
  contact.
* **R6. Minor (missing data, not a leak): a from address with a display name.** `from_address` has no format check,
  only lower case and a length limit, so `p sample <p@acme.example>` is accepted. That mail, filed to the company
  prospect, is missing from P's package because the exporter matches exact addresses. No writer on main sets
  `msg_email` yet, so this is latent.
* **Matched by id alone (reviewer I2).** The test files rows under kind words that differ from the exporter's on purpose.
  Uuids cannot collide across kinds, so this held.
* **m1 is partly fixed.** A suppression on an address linked to the person's records is now in the package. A former
  address is still not, because no address history exists on main, as the fix says.
* **R8. Held: scale.** 200 record ids: 32 ms.

No Blocker or Major in round 2. R2, R3 and R6 are Minor; R2 and R3 should be named in the module row. m3 (unmatched mail)
is with the Lead.

Breaker: Approve 2cfa81c2aa1169952dfccac6318946163da525ac
