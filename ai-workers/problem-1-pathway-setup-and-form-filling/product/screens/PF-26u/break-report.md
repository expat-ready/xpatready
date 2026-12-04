# PF-26u: break round 1 (runtime lane, R1.34)

Head `a299adddecccb67608b595ef116d9037ab246823` (claude/runtime-pf26u, stacked on claude/runtime-pf21m d7a9852abb).
Scope: one person's export (PF-26, AG-2-93 "Export one person's data"), section `unfiled-emails` of `platform.messages`, its
limits (a) shared address, (b) suggestions, (c) staff member's own mailbox, and the eraser's (PF-21d) count of unfiled mail.
Method: a scratch database per run (127.0.0.1:54329), all migrations, sample firms seeded, `messagesExporter.sections` and
`frontOfficeEraser.erase` called as the app (xr_app, `walledPool`, `withFirm`). Script:
`/tmp/claude-0/s/117210409644/scratchpad/breaker26u/attack.mts` (outside the repo). Both row checks pass at this head:
`check_pf26_person_export.ts` 60/0, `check_pf21d_fo_eraser.ts` 79/0.

## Findings

**M1 (Major): a firm or staff address on a person record pulls other people's unfiled mail into the package.**
Limit (a) (`person-mail.ts:39-42`) treats an address as "held for someone else" only when another `fo_person.email` or an
`msg_address_link` holds it. The firm's own mailbox addresses (`msg_mailbox.address`) and staff addresses
(`platform_staff.email`) are not checked.
- Repro X1: firm mailbox `info@firm-a.example`. Three unfiled emails from three strangers (c1@, c2@, c3@client.example) sent to
  `info@firm-a.example`. A person record whose email is `info@firm-a.example` (a test lead, a web-form lead or a forwarded lead):
  their export's `unfiled-emails` holds **all 3 strangers' emails** with every column, and the note is empty (`n:3, strangers:3, note:[]`).
- Repro X1b: a staff member who is also a client (a firm employee who is immigrating themselves) has a person record with
  their work address (`representative@sample-firm.example.com`). An unfiled firm-mailbox email from another client that cc's
  that staff member goes into the staff member's package (`inc:true, note:[]`).
- Expected: the firm's mailbox addresses and its staff addresses count as shared under (a). Those emails should be left out
  and counted in the note.
- Actual: other people's mail goes out, unmasked, in a package the person receives. The row's own aim was "other people's
  mail must never come in".

**M2 (Major): a second erasure request reads NOTHING (so COMPLETED) while unfiled mail with the person's address is still held.**
The eraser counts unfiled mail only by the addresses the person's records still hold (`eraser.ts:117`, `$4` = `mail.emails`).
The first run sets `fo_person.email` to NULL (`eraser.ts:31,38`). After that, the person's address is in no list.
PF-21m's `$5` ("erased before") repair covers mail on shared company prospects only (`eraser.ts:115-116`). It does not cover
the new unfiled subquery.
- Repro X3: person `rerun@client.example`, one unfiled email from that address in the firm mailbox. First erase:
  `KEPT "filed mail 1"` (correct). Second erase, a new request: `{"outcome":"NOTHING","note":"nothing left to clear"}`, while
  `select count(*) from msg_email where from_address='rerun@client.example'` = 1.
- A new request's all-NOTHING result ends COMPLETED (`platform/erasure/service.ts:12,239-242`; only a KEPT mark from the same
  request keeps it PARTIAL). This is the false COMPLETED that SA-11-28 forbids, the same class as PF-21m's break M1.
- Expected: KEPT, as with `$5` for shared prospects. The row's Done-when tests only first runs (`check_pf21d_fo_eraser.ts:511-537`).

**m1 (Minor): an address stored with a display name or surrounding spaces gives ERASED while the mail is held.**
The database accepts `from_address` and `to`/`cc` entries that are lower case but not bare addresses
(`msg_email_from_check` / `msg_email_to_check` check case only). Both sides compare exact strings.
- Repro X2: person `dn@client.example`. Held unfiled emails: from `client two <dn@client.example>`, from ` dn@client.example`,
  and to `dn@client.example ` (trailing space). The export holds none of them (expected under limit (e) for the display-name
  case). The eraser answers `{"outcome":"ERASED","note":"Cleared: person 1."}`.
- Limit (e) names the display-name miss "as in #4565". The spaces are not named. The row also says the eraser should lean
  towards holding. No writer of `msg_email` exists on main yet, so today this is latent. It becomes real when the sync job
  stores raw header values.

**m2 (Minor): an exported item's Unmatched suggestions name other people's records.**
`messages.ts:125-126` copies `unmatched.suggestions` unchanged.
- Repro X4: an unfiled email from the person's own address. Its Unmatched row suggests the spouse's record (`id`, plus a
  stored `label`). The person's package carries the spouse's record id and label (`true`).
- The row asks for "state and suggestions", so this follows the letter of the spec. But it names another record in the
  package, which the row forbids for the note. Filtering suggestions to the person's own ids would keep the useful part.

**m3 (Minor): the note line's grammar.** For a count of 1 it reads `1 unfiled email carry an address another record also
uses, or are held in a staff member's own mailbox; they are not included` (`messages.ts:129`). The verb does not agree
with a count of 1. It also differs from the row's text ("N unfiled emails carry an address another record also uses; they
are not included") because it adds the mailbox reason. That addition is reasonable, but the wording should agree with the count.

## What held
- Case: every address column is lower case by database checks (`fo_person_email_check`, `msg_email_from_check`,
  `msg_email_to_check`, `msg_address_ok` on links). Inserting `X13@Client.example` or `Up@Client.example` is refused, so
  case attacks cannot get in. Limit (a) also compares with `lower()`.
- Family member: a family member's own address, and mail to and cc others only, stay out (row tests plus X-runs).
- Another firm: firm B's record holding the same address does not make it shared in firm A. Firm B's email never appears
  in firm A's package (X5: A's in, B's out). The eraser counts 1.
- Shared address (a): a spouse's record with the same address keeps the email out of both packages, note count 1, no
  address or id in the note (row test). A spouse record merged away into a third person still counts as shared, which errs
  on the safe side (X9).
- Lineage: an address held on a record merged into the person is not shared. The eraser counts mail from the merged
  record's address (X12: `filed mail 1`, merged-away records cleared).
- (b): a suggestion alone never brings an email in (row test).
- (c): a staff member's own mailbox email stays out, is counted 1 in the note, and names no address (X10).
- Double count: one unfiled email from the person's address, to their linked address, cc'ing them, with an Unmatched row
  that suggests both their lead and their person record, counts once. With its link: `filed mail 2` (X7).
- Concurrency: the export reads in one REPEATABLE READ, READ ONLY transaction (`person-export/service.ts:273`), so an email
  filed during the build cannot fall between `emails` and `unfiled-emails`.
- Volume: 5,000 unfiled emails. Export 256 ms, eraser 27 ms, `filed mail 5000` (X15).
- Address linked to the person's own lead by staff (X6): it is in. This follows PF-21m's rule that a link says "this
  address belongs to this record", so it is not a finding.

Breaker: Changes a299adddecccb67608b595ef116d9037ab246823
Blocker: none. Major: M1 (a firm or staff address on a person record brings other people's unfiled mail into the package), M2 (a second erasure request reads NOTHING, so COMPLETED, while unfiled mail with the person's former address is held).
