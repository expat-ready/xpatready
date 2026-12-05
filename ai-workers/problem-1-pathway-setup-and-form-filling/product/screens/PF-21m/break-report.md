# PF-21m: break report, round 1

Head `5c1831ff92b112e721bbfdf2d871e9634df2fef6` (branch claude/runtime-pf21m, base origin/main a914b787b). This row checks that the front office's eraser counts every piece of the person's mail by the export's rule (R1.85 the eraser, R1.34 the one-person export).
Under test: `api/src/platform/messages/person-mail.ts` (`personMailScope`), `api/src/front-office/erase/eraser.ts` (`MAIL_CLASS` in `KEPT_SQL`, the loop in `erase`), `api/src/platform/person-export/messages.ts`.
Method: a scratch database built from the migrations, with Sample rows inserted as the owner. The eraser and the exporter run as the walled app inside `withFirm`. Script (not committed): `/tmp/claude-0/s/117210409644/scratchpad/breaker/pf21m_break.mts`. Paths below are relative to `prototype/studio/`.

## Findings

### M1 (Major): after the first run, mail on a shared company prospect is no longer the person's. A second request then ends COMPLETED while that mail is still stored (SA-11-28: never a false "COMPLETED")
- **Did:** Person S1 has email `s1.brk@…` on their record and no address link. S1 is a contact, not the primary one, of a CORPORATE prospect. One email from `s1.brk@…` is filed to that prospect. I ran the eraser for request r1, ran it again for r1, then ran it for a new request on the same person.
- **Expected:** every run reads KEPT `filed mail 1` while the email is stored. The row's Done-when says "a second run reads KEPT again (the mail is still held), never ERASED".
- **Actual:** run 1 gave `KEPT "filed mail 1"`. The second run on r1 and the run on the new request both gave `NOTHING "nothing left to clear"`. The email is still in `msg_email` (count 1).
  - The export for S1 went from 1 email before the erasure to **0** after it. The kept mail is now in no export and has no owner.
  - The same happens to a merged-away record's old address (S1b): run 1 `KEPT filed mail 1`, then the new request `NOTHING`.
- **Why:** the eraser's own `person` / `merged-away records` statements set `fo_person.email = NULL` (`eraser.ts:31`, `:38`). `personMailScope` builds the person's own addresses from `fo_person.email` (`person-mail.ts:22`, `:27`), so on a re-run the shared-prospect clause (`eraser.ts:106-108`, `$4`) has nothing to match.
- **Impact:**
  - On the same request the job still ends PARTIAL, because it adds up earlier KEPT marks (`platform/erasure/service.ts:239`).
  - A new DELETION request for the same person has no earlier marks, so all NOTHING gives **COMPLETED** while the person's mail is stored.
  - The later row that erases mail cannot find this mail through `personMailScope` either.
  - The added check only covers the second run for lead-filed mail (`tests/check_pf21d_fo_eraser.ts`, "PF-21m pass (second run)"). Lead-filed mail matches by id, so that check passes.
  - This is latent: nothing writes `msg_email` on main yet.
- **Repro:** S1 and S1b in the script.

### M2 (Major): an unmatched row that was already resolved (LINKED) still counts. Another person's email holds this person's erasure, and one email can be counted twice (SA-11-40, SA-11-28)
- **Where:** `eraser.ts:109` counts every `msg_unmatched` row whose suggestions name an own id, in any `state`.
- **Case S4, another person's mail held:**
  - Did: an unmatched email listed the prospects of P and of P's family member F. Staff resolved it (state `LINKED`) and filed it to F's prospect. Then I erased P.
  - Expected: ERASED. P has no mail; the export of P holds none of it.
  - Actual: `KEPT "filed mail 1"`. The family member's email holds P's request, and the outcome email would tell P that mail of theirs is kept. The export and the eraser now disagree: the "one rule" claim does not hold for unmatched rows.
- **Case S3, one email counted twice:**
  - Did: an unmatched email suggested P's prospect, was resolved (`LINKED`) and filed to P's prospect.
  - Expected: `filed mail 1`.
  - Actual: `filed mail 2`, once as `msg_email` and once as its resolved `msg_unmatched` row.
- **Introduced here:** on main the count matched the person id only. Suggestions hold `fo-prospect` ids, so on main this almost never matched. Widening it to own prospects makes it live.
- **Repro:** S3 and S4 in the script.

### m1 (Minor): a suggestion id in upper case is missed
- **Where:** `eraser.ts:109` uses `strpos(suggestions::text, own.id::text)`, and `uuid::text` is lower case.
- **Did:** suggestions `[{"kind":"fo-prospect","id":"<P's prospect id in UPPER CASE>"}]`.
- **Expected:** KEPT. **Actual:** `ERASED`.
- **Context:** no writer exists yet, and the schema note (`platform-messages.prisma`, MsgUnmatched) says `<uuid>` but sets no case rule. A false ERASED would follow if a future writer stores upper case.
- **Repro:** S5.

## What held
- **Leads, own prospects, lineage, firm:** the row's own 13 PF-21m lines pass. `tests/check_pf21d_fo_eraser.ts`: 70/0 at head.
- **Shared company prospect:** another contact's mail is not counted, whether this person or the other contact is the primary contact (S2, and the row's corp2/corp3 cases).
- **Person with no email and no link (S2):** the empty `$4` array binds without error, and the outcome is ERASED (correct: only the other contact's mail).
- **Former company contact (S7, `valid_to` set):** mail from their own address is still counted (KEPT 1).
- **Address case:** `fo_person_email_check` refuses an upper-case email, and `msg_email_from_check` / `msg_email_to_check` force lower case. A mismatch between the person's email and `from_address` cannot be stored.
- **Suggestion shapes (S5b):** a bare string array naming the person's lead is counted, and an empty `[]` row is not counted.
- **No double count across merged records:** one query over the whole lineage, with `EXISTS` for unmatched rows.
- **Firm walls:** `firmScope` plus the RLS policies on `msg_*`.
- **Scale:** 300 leads, eraser in 34 ms.
- **Mutations named in the row** would each turn a check red: leads left out (ML), own-address filter dropped (mc3), unmatched on the person id only (MU), count per lineage record (MS).
- **`tests/check_pf26_person_export.ts`:** 43/0. The file is unchanged in this PR; the spec's "42" looks stale.
- **`product/tools/graph.mjs --check`:** exit 0.

## Not findings (out of this row)
- Unfiled mail matched by address: the row names it PF-26u.
- Mail filed to a case: CS-X2 (the case side's own eraser).
- A concurrent filer racing the count: no writer on main.

Breaker: Changes 5c1831ff92b112e721bbfdf2d871e9634df2fef6

# Round 2

Head `d7a9852abb987617b59d91d8ced9ee9996cb18a8`. Same method; script `/tmp/claude-0/s/117210409644/scratchpad/breaker/pf21m_break2.mts` (not committed).

## Re-tests
- **M1 resolved.** S1: run 1, re-run of r1 and a new request each read `KEPT filed mail 1`; S1b (merged-away record's old address): run 1 and a new request `KEPT filed mail 1`. The export of S1 still drops from 1 to 0 after the erasure (the pre-existing P1 the challenge names; not this row).
- **M2 resolved.** S3 (resolved, filed to own prospect): `filed mail 1`, no longer 2. S4 (resolved, filed to the family member's prospect): `ERASED`.
- **m1 resolved.** S5 (upper-case suggestion on unfiled mail): `KEPT filed mail 1`.
## New findings

### R2-M1 (Major): staff add an email to an erased record, then a new request reads ERASED while the person's mail is held (SA-11-28)
- **Did:** S is a contact of a CORPORATE prospect; one email from S's address is filed there. Erasure r1: `KEPT filed mail 1`. Staff then add a new address to the erased record (QA-779's `PATCH /api/front-office/people/:id {email}`, `api/src/front-office/people/edit.ts:122` has no erased-record guard; done in the script as the walled app). A new DELETION request for S.
- **Expected:** `KEPT filed mail 1` (the email is still stored).
- **Actual:** `ERASED "Cleared: person 1."`; the email is still in `msg_email`. With no earlier marks on the new request, the request ends COMPLETED.
- **Why:** the "already erased" test (`eraser.ts:189`) needs `email IS NULL`. Once the record holds any email, `$5` is false, the old address is gone, and the shared-prospect clause has nothing to match. The person returning after an erasure and being given a new address is the likely way this happens. A test on the name alone, or a kept "erased once" mark, would not depend on the email column.
- **Repro:** N4. Latent like M1: nothing writes `msg_email` on main.

### R2-m1 (Minor): the conservative rule also fires on a first run, so another contact's mail holds a request that was never erased before
- **N1:** a merged-away record that an earlier request anonymised (email null), merged into survivor S, which was never erased. Only another contact's email is on the shared company prospect. S's first run reads `KEPT filed mail 1`. Expected ERASED.
- **N2:** a never-erased person whose family name is typed as "Erased person 12" and who has no email. The first run reads `KEPT filed mail 1` (the other contact's email). With an email on the record (N2b): `ERASED`, as expected.
- The challenge describes the cost as "after the first run only". N1 and N2 show it also applies on a first run. This leans to HELD, so it is never a false COMPLETED: Minor.

### R2-m2 (Minor, for the Lead's ruling already asked for): a person whose erasure completed becomes HELD on a re-run, by mail that was never theirs
- **N7:** a former contact (`valid_to` set) of a company whose prospect holds 50 emails from another contact. The first run reads `ERASED` (correct). A new request reads `KEPT filed mail 50`.
- The later mail eraser clears this person's mail only, so these 50 can never clear, and every later request stays HELD. The outcome note also tells the person that 50 of "their" emails are kept.
- This is the trade-off sent to the Lead; recorded so the ruling weighs a request that can never complete, not one held for a while.

## What held (round 2)
- **Unfiled mail resolved later (N5):** while unfiled and suggested: 1. Resolved but not yet filed: 1. Filed to an own prospect: 1, not 2 (no double count). Refiled to another person's prospect: NOTHING. Unfiled and DISMISSED but still naming the person: 1, which leans to HELD.
- **Double counting:** `msg_unmatched` is unique on `(firm_id, email_id)`. An email has one `filed_id`. N3 (no email, address only on a link on own lead): link 1 + own email 1 = 2, while another contact's email is not counted.
- **Firm scope (N6):** another firm's unfiled email and its unmatched row naming P's prospect id are not counted (ERASED). The join is firm to firm, and the FK is `(firm_id, email_id)`. The `before` query names the firm.
- **Look-alike name with an email (N2b):** not treated as erased. **Scale:** 300 leads, 33 ms.
- **Tests at head:** `tests/check_pf21d_fo_eraser.ts` 74/0; `tests/check_pf26_person_export.ts` 43/0.

Breaker: Changes d7a9852abb987617b59d91d8ced9ee9996cb18a8 (Major: R2-M1)
