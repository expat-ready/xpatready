# Review: R1.34 (one person's data as an export, logged), PF-26 part 3b-1: the platform's messages sections

Fresh review, round 1, the whole change. Branch `claude/runtime-pf26` at `887ad9f720e8c31a8aa6acdd6cbebffe324ef11c`,
compared with origin/main `1bf66ab66`. No PR number yet. Files: `api/src/platform/person-export/messages.ts` (new),
`api/src/features/platform-person-export.ts`, `api/src/platform/MODULE.rows/PF-26.md`, `tests/check_pf26_person_export.ts`
(all under `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/`). Not a risky PR under REVIEW.md §5: no
schema, migration, permission, money or CI change. It is a breaker row for personal data.

**2 Important, 2 Nit, 1 Pre-existing**

## What I ran
* `node_modules/.bin/tsx --tsconfig api/tsconfig.json tests/check_pf26_person_export.ts` from the studio folder, on local
  Postgres 18 at :54329. Result: **42 passed, 0 failed**, which matches the body.
* **Mutation A.** In `messages.ts:51` I emptied the prospect ids, so no email or address link filed to a prospect is
  read. Result: **42 passed, 0 failed**. The mutation survived.
* **Mutation B.** In `messages.ts:65` I emptied the WhatsApp suppression branch, so no suppression on the person's phone is
  read. Result: tested together with A, **42 passed, 0 failed**. The mutation survived.
* I put both mutations back afterwards, and `git status` was clean.
* I read the shape (part 3b), `ports/person-export.ts` with its exporter rules 3-5,
  `ports/contracts/person-export-port.contract.ts` (`exporterCases`) and `prisma/schema/platform-messages.prisma`.
  `task-spec.py PF-26` gave me AG-2-93 rules 3-5, 9 and 11 and SA-11-40. I also read the outbox writer
  (`platform/messages/send/messages.ts:122-126`), the callers of `mail.send` and `messages.send` and their `person`
  values, the eraser's mail and suppression counts (`front-office/erase/eraser.ts:76, 99-101`) and part 3a's
  `sales.ts:31`.

## Checked and fine
* **Subject kind.** Consents, withdrawals and outbox rows are read by `subjectKind: FO_PERSON` and `subjectId in
  s.records` (`messages.ts:36-42`). The STAFF row with the same id stays out, and the test proves it (its address holds the
  family marker). Every front-office `send` passes `person: { kind: "FO_PERSON" }`. The only sends with no person are
  client money's (`invoices/money.ts:288`, `trust/service.ts:392`), which belong to part 4, and the consultation
  agreement reminder to the representative.
* **Merged records and firm scope.** Every read goes through `firmScope(s.firmId, …)` and `s.records`. Merged and
  other-firm rows are proved by `exporterCases`.
* **Prospects.** A prospect is taken when the person is its subject or its primary contact. Part 3a's
  `sales.ts:31` does the same, and that part was approved. SA-11-40 rule 1 makes a person's leads and prospects part of
  their record.
* **Suppressions matched by address.** The match uses the person's own recorded addresses only: email in lower case,
  and the phone in E.164 kept by the database trigger. That is the same key the eraser's `do_not_contact` count uses on
  main (`eraser.ts:76`). If an address is shared, the suppression on it appears in both people's exports. It is a row
  about that address, not another person's data, so that is acceptable.
* **Consent evidence (AG-2-83 rule 3).** Each consent carries its wording text, version and hash, and the test checks
  this. Each message carries its delivery events. Only the rendered hash is exported, because the rendered text is held
  only as a file (`send/messages.ts:118`) and the hash is what the table stores. The body says this.
* **Registration.** The new provider's factory registers `platform.messages` once. Nest builds every provider at start,
  so the provider takes effect even though nothing injects it. The setup check calls its factory on a fresh registry.
  The 503 gate still waits for `front-office.services`, `case-side` and `client-money`.
* **Rule 4 (each declared section answered, even when empty):** proved by the "nobody" case. **Rule 5 (plain JSON):**
  dates go out as ISO strings, and `checkAnswer` passes.

## Findings

**I1. Important — test proves nothing.** `tests/check_pf26_person_export.ts:380-411` (`msgRows` and the count check).
The body and the module row claim three things: emails and address links filed to the person's **prospects** (and
address links filed to their leads), and suppressions on their **phone**. The seed never writes any of these rows:
* emails are filed only as `fo-person` and `fo-lead` (`:388`);
* the address link is filed only as `fo-person` (`:389`);
* the suppression is EMAIL only (`:390`).

Mutations A and B (`messages.ts:51`, `messages.ts:65`) both leave the check at 42/0. **Fix:**
* In `msgRows`, add a prospect with the person as its subject and one with the person only as its primary contact.
* File one email to each prospect as `fo-prospect`, and add one address link to the lead.
* Set a phone on the person and add a WHATSAPP suppression on its E.164 value.
* Seed the family member's prospect too, so that a family member's prospect mail is proved to stay out.
* Raise the counts at `:411`.

Afterwards, each mutation must fail the check.

**I2. Important — kind words with no writer.** `messages.ts:48-57` (emails and address links matched on
`filedKind` / `recordKind`, using the words `fo-person`, `fo-lead` and `fo-prospect`). Nothing on main writes
`msg_email.filed_kind` or `msg_address_link.record_kind`. The body's Question 2 says so, and the eraser's comment says
"nothing writes these yet" (`eraser.ts:98`). The only spelling of the person's record kind on main is PF-10a's
`fo_person`, with an underscore (`front-office/import-targets/person.ts:82`). The words in this PR come from one schema
comment (`platform-messages.prisma:513`). The eraser on main counts mail filed to the person by `filed_id` and
`record_id` alone, whatever the kind (`eraser.ts:99-100`).

So the first mailbox writer that spells a kind any other way (`fo_person`, `person`, `lead`) would leave its emails out
of the export without any error. Meanwhile the package still says it is complete and unmasked (AG-2-93 rule 5), and the
eraser would still count those emails. The test writes the same three words it reads, so it cannot catch this.

**Fix (root cause).** Match on `filedId in [person ids, lead ids, prospect ids]` and `recordId in […]` without the kind.
That is the eraser's rule. The ids are `gen_random_uuid()` values, so no other record's id can match and nothing about
another person comes in. It also removes the dependency on Question 2.

Another fix is acceptable: keep the kinds, but define them once in `ports/` as the words the mailbox writer must use,
and add a test that fails when a kind outside that list is filed. Either way, the item is resolved only in code, not
by the open question.

**N1. Nit — unused constant.** `messages.ts:30`: `PERSON_RECORD_KINDS` is exported but never used. Lines 49-51 spell the
same three words again. Either use it there or drop it (with I2's first fix it goes away).

**N2. Nit — completeness of the row.** `messages.ts:55-56` and `:41`: the email `select` leaves out held columns
(`rfcMessageId`, `inReplyTo`, `references`, `filedRule`, `createdAt`). Events leave out `providerEventId` and `detail`.
The schema says `detail` holds only ids and codes, so nothing personal is lost. Still, rule 5 says complete, and the
other sections export whole rows. Read the whole row and leave out only `mailboxId` and `wasFiled`, or add a one-line
reason for each column left out.

**P1. Pre-existing — eraser counts too narrow.** `front-office/erase/eraser.ts:99-100` (`mail_not_yet_erasable`) counts
`msg_email.filed_id` and `msg_address_link.record_id` against the person's own id only. It does not count mail filed to
the person's leads or prospects, which this exporter now treats as the person's. Once a mailbox writer exists, an
erasure could read COMPLETED while mail filed to the person's lead is still held. Not caused by this PR. Log a row for
the erasure owner (FO erasure / part 2c).

## Questions (left-out work to place, REVIEW.md §1, P-582)
1. **Unfiled email from the person.** `msg_email` rows with no filing that the person sent from their own address, and
   `msg_unmatched` rows whose `suggestions` name the person. The firm holds both, and the eraser already counts the
   second (`eraser.ts:101`). The 3b-3 excluded list in the body does not name them. They need either a section or an
   excluded-list line with a reason (AG-2-93 rule 9).
2. **Suppressions on the person's other addresses.** The match uses only the current `fo_person.email` and
   `phone_e164`. It does not cover an earlier address that the person's own outbox rows went to, or an address linked to
   them in `msg_address_link`. Decide whether these belong in the section. If so, add them to the same `in` list; it can
   only add the person's own addresses.
3. **The body's split (3b-1, 3b-2, 3b-3)** and Question 2 are for the tech lead. I2 settles Question 2 in code either
   way.

## Journey test
* **Journey score:** not applicable. This part is API only and changes no screen or route (the routes still answer 503
  until 3b-2 and part 4). j_34 belongs to part 6 (PF-26s), so this check gives no journey score.

## Verdict
Fix I1 (seed prospect, lead-link and phone rows; mutations A and B must fail) and I2 (match filed mail by id, not by
unwritten kind words, or pin the words in `ports/` with a failing test). Then ask for round 2, which will review the diff
only.

Reviewer: Changes 887ad9f720e8c31a8aa6acdd6cbebffe324ef11c

---

## Round 2 (diff only: `git diff 887ad9f72..2cfa81c2a`)

Head `2cfa81c2aa1169952dfccac6318946163da525ac`. I read only the diff: `messages.ts`, `check_pf26_person_export.ts`, and
the review and break-report records the builder added (records are skipped under §2).

**1 Important, 0 Nit, 0 Pre-existing** (new in this round; round-1 items are referred to by number)

### What I ran
* The full check at head: **42 passed, 0 failed**.
* **Round-1 mutations, again on the new code.**
  * A: the person's own prospects taken out of `ownTo`. Result: **41/1**, caught.
  * B: the WhatsApp branch emptied. Result: **41/1**, caught.
* **Mutations on the new code:**

| Mutation | Result | What it shows |
|---|---|---|
| D: a shared company prospect's mail taken without the own-address filter (the breaker's B1 put back) | 40/2 | caught by "no family member's rows" and by the counts |
| E: addresses linked to the person dropped from their own addresses (`messages.ts:55`, `...ownLinks.map((l) => l.address)` removed) | **42/0** | survives |
| C: shared prospects found only through the company contact (the primary-contact branch at `messages.ts:58` dropped) | 42/0 | survives, but this is not a finding: the sales code always makes a corporate prospect's primary contact a contact of its company (`corporate/service.ts:126`, `:286`, `:351`), and past contacts keep their row with `validTo` set; the companies query does not filter on `validTo`, so the branch is redundant today |

* I put each mutation back afterwards, and `messages.ts` is clean. The working tree also shows two `prototype/p2/runs/*.json`
  changes; they are not mine and not in this diff.

### Round-1 items
* **I1: fixed.** The seed now files an email and an address link to the record, the lead and an INDIVIDUAL prospect,
  sets a phone with a WHATSAPP suppression on it, and adds the shared CORPORATE prospect. The counts went up
  (emails 7, links 6, suppressions 4). Mutations A and B now fail.
* **I2: fixed at the root cause.** Mail and links are matched on `filedId` / `recordId` alone (`messages.ts:52-62`), the
  same rule the eraser uses. The test files with other kind words on purpose (`prospect`, `lead`), so the kind can no
  longer matter.
* **N1: fixed.** The unused constant is gone.
* **N2: fixed.** Emails are now whole rows plus the mailbox address, and events are whole rows.
* **P1 and the Questions:** unchanged. They are outside the fix. The unfiled-mail question is in the PR body for the Lead.

### Breaker B1 (checked within the diff)
* A company prospect is now matched only through a filter. The person's emails and links on it count only when they
  carry one of the person's own addresses (`from`, `to` or `cc`; the link's address). The match no longer depends on who
  is primary contact today. The fail test covers this: two contacts of one company, mail from each, a link of the family
  member's address, and the primary contact moved to the family member. Mutation D proves it.
* INDIVIDUAL prospects lose nothing. Their subject is always their primary contact (`prospects.ts:177`), so
  `subjectPersonId` alone is the same set as before.
* Matching addresses by exact value is safe. `msg_email` addresses are lower case by check (migration
  `20261125060000…`, `msg_email_from_check`, `msg_email_to_check`), and links are lower case by check too.

### Findings

**R2-I1. Important — claim not proved by a test.** `messages.ts:55`. This PR now counts addresses linked to the person
(`msg_address_link`) as their own. The PR body claims this ("suppressions on the person's own addresses (on their
records or linked to them)", the breaker's m1), and on a shared company prospect it also decides which emails are the
person's. No test depends on it: with the linked addresses removed (mutation E), the check stays at 42/0.
* The seed's linked addresses (`${m}.alt1-3@client.example`, test `:395`) carry no suppression.
* No company-prospect email comes from a linked address.

**Fix:** in `msgRows`, add an EMAIL suppression on `${m}.alt1@client.example`. In the B1 block, add one company-prospect
email from `own${k}.alt1@client.example`. Raise the counts (suppressions 6, emails 8), and mutation E must then fail.

### Verdict
I1 and I2 from round 1 are fixed, and the breaker's B1 is fixed and proved. One new Important is open (R2-I1). It is in
this diff and needs two seed rows to close. This is round 2, so under REVIEW.md §6 an open Important is a Block, and the
tech lead decides: accept the fix with a diff-only check of that push (`Lead allows round 3:`), or send it to a fresh
reviewer.

Reviewer: Block 2cfa81c2aa1169952dfccac6318946163da525ac
