// PF-26 part 3b-2 (R1.34; AG-2-93 rule 9, "Every new AG-02 table that holds data about a person is either an export section
// or on the excluded list with a written reason. The completeness test fails otherwise."): where each column that names a
// front-office person record goes in one person's export. The inventory is FO-9b's (duplicates/merge/columns.ts, which
// check_fo9b_merge keeps complete against the live schema); tests/check_pf26_services_money_export.ts fails on any column in
// it that is not placed here, and on a section placed here that its module does not declare. So a later row's new person
// column turns it red until it is placed.
// SECTION: the module and section that export the rows it names. EXCLUDED: left out, with the written reason. LATER: data
// about the person no exporter on main reads yet; the follow-up is named (a named gap, never a silent one).

export type ExportPlace = readonly ["SECTION", string, string] | readonly ["EXCLUDED", string] | readonly ["LATER", string];

/** `table.column` (FO-9b's inventory) → its place in the export. */
export const EXPORT_COLUMNS: Readonly<Record<string, ExportPlace>> = {
  "fo_person.merged_into_id": ["SECTION", "front-office.person", "person"],
  "fo_lead.person_id": ["SECTION", "front-office.sales", "leads"],
  "fo_lead.possible_match_person_id": ["SECTION", "front-office.sales", "possible-matches"],
  "fo_note.person_id": ["SECTION", "front-office.sales", "notes"],
  "fo_call.person_id": ["SECTION", "front-office.sales", "calls"],
  "fo_company_contact.person_id": ["SECTION", "front-office.sales", "company-links"],
  "fo_prospect.subject_person_id": ["SECTION", "front-office.sales", "prospects"],
  "fo_prospect.primary_contact_person_id": ["SECTION", "front-office.sales", "prospects"],
  "fo_arrival_receipt.person_id": ["SECTION", "front-office.services", "arrival-receipts"],
  "fo_booking.person_id": ["SECTION", "front-office.services", "bookings"],
  "fo_identity_check.person_id": ["SECTION", "front-office.services", "identity-checks"],
  "fo_conflict_check.person_id": ["SECTION", "front-office.services", "conflict-checks"],
  "fo_retainer.signer_person_id": ["SECTION", "front-office.services", "retainers"],
  "corp_job_offer.signer_person_id": ["EXCLUDED", "AG17-OFFER: names the employer's signatory on the employer's LMIA job offer, a record of the company's file, not of the person; what the person did (the request, their signer row, their signature) is exported in front-office.services signing (fo_signer.person_id)"],
  "fo_signer.person_id": ["SECTION", "front-office.services", "signing"],
  "fo_portal_activity_event.person_id": ["SECTION", "front-office.services", "portal-activity"],
  "fo_client_update.person_id": ["SECTION", "front-office.services", "client-updates"],
  "fo_wa_message.person_id": ["SECTION", "front-office.services", "whatsapp-messages"],
  "fo_assessment.person_id": ["SECTION", "front-office.services", "assessments"],
  "fo_assessment_fact.person_id": ["SECTION", "front-office.services", "assessment-answers"],
  "msg_consent.subject_id": ["SECTION", "platform.messages", "consents"],
  "msg_consent_withdrawal.subject_id": ["SECTION", "platform.messages", "consent-withdrawals"],
  "msg_outbox.subject_id": ["SECTION", "platform.messages", "messages"],
  "case_client.fo_person_id": ["SECTION", "case-side", "clients"],
  "money_invoice.person_id": ["SECTION", "client-money", "invoices"],
  "money_trust_request.person_id": ["SECTION", "client-money", "trust-requests"],
  "money_trust_entry.person_id": ["SECTION", "client-money", "trust-entries"],
  "money_trust_entry.payee_person_id": ["SECTION", "client-money", "trust-paid-to-person"],
  "money_credit_entry.person_id": ["SECTION", "client-money", "credit-entries"],
  "money_move_line.person_id": ["SECTION", "client-money", "moves"],
  "money_party_tax_treatment.person_id": ["SECTION", "client-money", "tax-treatment"],
  // ---- excluded, with the reason
  "fo_company.merged_into_id": ["EXCLUDED", "names a company, not a person (a contact is exported through their own record, AG-2-93 rule 3)"],
  "fo_company_contact.company_id": ["EXCLUDED", "names a company; the person's side of the link is in company-links"],
  "fo_prospect.subject_company_id": ["EXCLUDED", "names a company; a company prospect the person is contact of comes in through primary_contact_person_id"],
  "fo_conflict_check.company_id": ["EXCLUDED", "names a company"],
  "fo_retainer.company_id": ["EXCLUDED", "names a company"],
  "case_client.fo_company_id": ["EXCLUDED", "names a company"],
  "money_invoice.company_id": ["EXCLUDED", "names a company: the company's money is the company's"],
  "money_trust_request.company_id": ["EXCLUDED", "names a company"],
  "money_trust_entry.company_id": ["EXCLUDED", "names a company"],
  "money_trust_entry.payee_company_id": ["EXCLUDED", "names a company"],
  "money_credit_entry.company_id": ["EXCLUDED", "names a company"],
  "money_move_line.company_id": ["EXCLUDED", "names a company"],
  "money_party_tax_treatment.company_id": ["EXCLUDED", "names a company"],
  "money_to_move.person_id": ["EXCLUDED", "a view worked out from the trust entries and move lines already in client-money's sections"],
  "money_to_move.company_id": ["EXCLUDED", "a view; names a company"],
  "money_trust_shortfall.person_id": ["EXCLUDED", "a view worked out from the trust entries already in client-money's trust-entries"],
  "money_trust_shortfall.company_id": ["EXCLUDED", "a view; names a company"],
  "platform_person_export.person_id": ["EXCLUDED", "the export requests themselves: the firm's record of who asked, when and why (the requester's, not the person's, data)"],
  "plat_data_request.person_id": ["EXCLUDED", "the register of privacy requests: the firm's record of the request (SA-11-28)"],
  "sample_fact.person_id": ["EXCLUDED", "the configurator's Sample profile person, not a front-office person"],
  // ---- data about the person no exporter reads yet: named follow-ups
  "plat_complaint.subject_id": ["LATER", "the platform's complaints about the person: a platform section, follow-up row for the Lead (PF-26 complaints)"],
  "platform_client_account.person_id": ["LATER", "the person's portal account (PF-4p): a platform section once PF-4p part 2 writes accounts, follow-up row for the Lead"],
  "platform_client_seat.fo_company_id": ["EXCLUDED", "names a company; the seat itself is the person's portal access, reached through its account (platform_client_account.person_id, LATER) when PF-4p's platform section is built"],
  "platform_client_roster_file.fo_company_id": ["EXCLUDED", "names a company"],
};
