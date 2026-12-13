// PF-21d part 2b-1 (R1.85; brief product/screens/PF-21d-2/brief.md "Part 2b"; SA-11-16, SA-11-28, SA-11-40; P-819): what the
// front-office eraser does with each column that names a person record. The inventory is FO-9b's
// (duplicates/merge/columns.ts, which check_fo9b_merge keeps complete against the live schema); tests/check_pf21d_fo_eraser.ts
// fails on any column in it that is not classified here, so a later row's new person column turns it red until it is.
// ERASE: the rows it names have their personal words cleared or the person anonymised (eraser.ts, ERASE_SQL).
// KEEP: kept under a class, said so in the eraser's KEPT note (eraser.ts, KEPT_SQL). LINK: an id only, no personal words
// (the person's anonymised record is what it points at). ELSEWHERE: another module's eraser answers for it. NOT-PERSON: it
// names a company or a configurator profile, not a front-office person.
// The Sample classes (consent, signing, retainer, identity and conflict evidence, "do not contact") have no period in code:
// the founder's "Sample for now" (P-819). Legal reading Unconfirmed: no counsel.

export type EraseTreatment = "ERASE" | "KEEP" | "LINK" | "ELSEWHERE" | "NOT-PERSON";

/** `table.column` (FO-9b's inventory) → [treatment, why]. */
export const ERASE_COLUMNS: Readonly<Record<string, readonly [EraseTreatment, string]>> = {
  "fo_lead.person_id": ["ERASE", "the person's leads: interested_in_text, close_note and source_detail cleared"],
  "fo_lead.possible_match_person_id": ["LINK", "a possible-match flag on a lead: an id only"],
  "fo_client_update.person_id": ["ERASE", "the person's \"Tell the client\" messages (FO-14): body becomes 'Erased.' under the same narrow exception as notes (insert-only otherwise; Lead 11's ruling on #3701)"],
  "fo_wa_message.person_id": ["ERASE", "the WhatsApp messages the person sent (FO-11 (d)): body becomes 'Erased.' under the same narrow exception as \"Tell the client\" messages (insert-only otherwise); the sender's number stays, as msg_outbox keeps the address a message went to"],
  "fo_portal_activity_event.person_id": ["LINK", "what the client did in the portal (FO-14): a kind, ids, a source and a time, no personal words"],
  "fo_note.person_id": ["ERASE", "the person's notes: text becomes 'Erased.' under part 2b-2's narrow exception (insert-only otherwise)"],
  "fo_call.person_id": ["ERASE", "the person's calls: notes cleared"],
  "fo_arrival_receipt.person_id": ["ERASE", "the person's arrival receipts: ip_hash cleared (the payload hash and intake key hold no words)"],
  "fo_company_contact.person_id": ["LINK", "a company link: ids, role and dates only"],
  "fo_company_contact.company_id": ["NOT-PERSON", "names a company"],
  "fo_prospect.subject_person_id": ["ERASE", "the person's own prospects: lost_note cleared"],
  "fo_prospect.primary_contact_person_id": ["LINK", "the contact of a company's prospect: an id only (its words are about the company)"],
  "fo_prospect.subject_company_id": ["NOT-PERSON", "names a company"],
  "fo_booking.person_id": ["ERASE", "the person's bookings: cancel_reason cleared (the booker's required IANA zone is kept: no words); their consult records' notes cleared and recommended emptied"],
  "msg_consent.subject_id": ["KEEP", "consent: proof of consent is kept (Sample, P-819)"],
  "msg_consent_withdrawal.subject_id": ["KEEP", "consent: proof of a withdrawal is kept (Sample, P-819)"],
  "fo_person.merged_into_id": ["ERASE", "a record merged into this person keeps its own old words (a merge only marks it): anonymised too; the person record itself is anonymised in place (PERSON_ERASED)"],
  "fo_company.merged_into_id": ["NOT-PERSON", "names a company"],
  "fo_identity_check.person_id": ["KEEP", "identity_check: evidence of who was checked (Sample, P-819)"],
  "fo_conflict_check.person_id": ["KEEP", "conflict_check: evidence of who was checked, and another party's check naming this person in its matches (Sample, P-819)"],
  "fo_conflict_check.company_id": ["NOT-PERSON", "names a company"],
  "fo_retainer.signer_person_id": ["KEEP", "retainer: the agreement names who signed it (Sample, P-819)"],
  "fo_retainer.company_id": ["NOT-PERSON", "names a company"],
  "fo_signer.person_id": ["KEEP", "signing: signing evidence names who signed (Sample, P-819)"],
  "fo_assessment.person_id": ["ERASE", "the person's frozen assessments (FO-15a, insert-only): result becomes {\"erased\": true}, a re-run's reason and the overrides' and reviews' words 'Erased.' or null, under the job's narrow exception (FO-15b; the tech lead's answer 1 on FO-15a)"],
  "fo_assessment_fact.person_id": ["ERASE", "the person's answers for an assessment (FO-15a): deleted (FO-15b)"],
  "msg_outbox.subject_id": ["KEEP", "message_addresses: a message's address must stay a valid address (msg_address_ok); it says whom the message was sent to; named as not yet erasable; its events' detail is cleared"],
  "plat_complaint.subject_id": ["ELSEWHERE", "the platform's eraser (part 2c); until it is registered the front office counts these rows as KEPT (awaiting_other_eraser)"],
  "platform_client_account.person_id": ["ELSEWHERE", "a client's portal account (PF-4p): the platform's side answers for it; part 1 writes no account, and PF-4p part 2 (invite, the first writer) adds its erase treatment and its count in the eraser's KEPT note"],
  "platform_client_seat.fo_company_id": ["NOT-PERSON", "names a company (CP9-1's portal seat; the person is reached through its account and contact)"],
  "platform_client_roster_file.fo_company_id": ["NOT-PERSON", "names a company (CP9-1's roster)"],
  "plat_data_request.person_id": ["ELSEWHERE", "the register of requests is our record of the request, kept (part 2c, SA-11-28)"],
  "platform_person_export.person_id": ["ELSEWHERE", "PF-26's one-person export: the platform's eraser (part 2c) answers for it; the row (who asked, when, why) is the platform's record of the request; its file is deleted at its 7-day expiry unless a legal hold keeps it; until part 2c is registered a READY export counts as KEPT (awaiting_other_eraser, eraser.ts)"],
  "case_client.fo_person_id": ["ELSEWHERE", "the case side's eraser (CS-X2); until it is registered the front office counts these rows as KEPT (awaiting_other_eraser)"],
  "case_client.fo_company_id": ["ELSEWHERE", "the case side's eraser (CS-X2)"],
  "corp_job_offer.signer_person_id": ["ELSEWHERE", "AG17-OFFER: the signatory a sent LMIA job offer names (case side, write-once once sent, like the signing evidence it points at); the case side's eraser (CS-X2) answers for it; its values, Word file and PDF print the signatory's name, so until that eraser is registered the front office counts these rows, sent or not, as KEPT (awaiting_other_eraser)"],
  "money_credit_entry.person_id": ["KEEP", "client_financial: AUD-5's floor (7 years)"],
  "money_credit_entry.company_id": ["NOT-PERSON", "names a company"],
  "money_invoice.person_id": ["KEEP", "client_financial: AUD-5's floor (7 years)"],
  "money_invoice.company_id": ["NOT-PERSON", "names a company"],
  "money_move_line.person_id": ["KEEP", "client_financial: AUD-5's floor (7 years)"],
  "money_move_line.company_id": ["NOT-PERSON", "names a company"],
  "money_to_move.person_id": ["KEEP", "client_financial: AUD-5's floor (7 years)"],
  "money_to_move.company_id": ["NOT-PERSON", "names a company"],
  "money_trust_entry.person_id": ["KEEP", "client_financial: AUD-5's floor (7 years)"],
  "money_trust_entry.company_id": ["NOT-PERSON", "names a company"],
  "money_trust_request.person_id": ["KEEP", "client_financial: AUD-5's floor (7 years)"],
  "money_trust_request.company_id": ["NOT-PERSON", "names a company"],
  "money_trust_shortfall.person_id": ["KEEP", "client_financial: AUD-5's floor (7 years)"],
  "money_trust_shortfall.company_id": ["NOT-PERSON", "names a company"],
  "money_party_tax_treatment.person_id": ["KEEP", "client_financial: AUD-5's floor (7 years)"],
  "money_party_tax_treatment.company_id": ["NOT-PERSON", "names a company"],
  "money_trust_entry.payee_person_id": ["KEEP", "client_financial: AUD-5's floor (7 years)"],
  "money_trust_entry.payee_company_id": ["NOT-PERSON", "names a company"],
  "sample_fact.person_id": ["NOT-PERSON", "the configurator's Sample profile person"],
};

/** Rows that name the person by another path than a person column (FO-9b's inventory does not list them). */
export const ERASE_OTHER: Readonly<Record<string, readonly [EraseTreatment, string]>> = {
  "fo_lead_attribution.lead_id": ["ERASE", "the person's leads' attribution: click_id, landing_page, referrer_url, platform_lead_id and utm_* cleared under part 2b-2's exception"],
  "fo_dup_merge.loser_id": ["ERASE", "merge snapshots naming the person become {\"erased\": true} under part 2b-2's exception; the Undo then refuses"],
  "fo_dup_merge.survivor_id": ["ERASE", "merge snapshots naming the person become {\"erased\": true} under part 2b-2's exception; the Undo then refuses"],
  "msg_event.outbox_id": ["ERASE", "events of messages sent to the person: detail cleared under part 2b-2's exception"],
  "msg_suppression.address": ["KEEP", "do_not_contact: the address stays suppressed (Sample, P-819)"],
  "audit_event.entity_key": ["KEEP", "activity_log: AUD-5's floor (7 years), never touched: lines keyed on the person or their rows, or whose detail holds their email or phone"],
  "msg_email.filed_id": ["KEEP", "mail_not_yet_erasable: mail filed to the person's records, leads or own prospects, and on a shared company prospect mail from, to or cc their own addresses (PF-21m, personMailScope; nothing writes it yet; its eraser is a later row)"],
  "msg_address_link.record_id": ["KEEP", "mail_not_yet_erasable: an address linked to the person's records, leads or own prospects, or one of their own addresses linked to a shared company prospect (PF-21m)"],
  "msg_unmatched.suggestions": ["KEEP", "mail_not_yet_erasable: unmatched mail whose suggestions name the person's records, leads or own prospects (PF-21m)"],
  "msg_email.from_address": ["KEEP", "mail_not_yet_erasable: unfiled mail from, to or cc any of the person's own addresses, one another record also uses and one in a staff member's own mailbox included (PF-26u)"],
};

/** fo_person's own columns: anonymised in place (the id stays: money rows and evidence point at it). */
export const PERSON_ERASED = ["given_names", "family_name", "email", "phone", "language", "time_zone"] as const;
/** fo_person's columns that hold no personal words (ids, flags, times, keys the database recomputes). */
export const PERSON_NOT_WORDS = ["id", "firm_id", "phone_readable", "created_at", "updated_at", "merged_at", "merged_into_id", "created_by", "phone_e164", "name_key"] as const;
