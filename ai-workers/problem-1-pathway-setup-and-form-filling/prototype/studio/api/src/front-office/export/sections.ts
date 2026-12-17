// PF-11 part 2 (brief lead-b-briefs/PF-11.md "What to build, part 2"; SA-2-33, AG-16-20): the front office's sections of the
// firm's full data download, registered from its own feature file (features/front-office-firm-export.ts); it reads the
// front-office tables only, firm-scoped, every column but those named like a secret, never masked; no edit to their
// services. Leads, people, prospects, companies and contacts, attribution, stages and stage moves, calls, notes, the web
// forms and arrivals, services and assignment rules; bookings and their set-up, video links and staff video preferences; staff calendar connections (FO-3s1: the calendars ticked, the booking calendar, health; the sealed provider tokens held back) and the bookings written to them; conflict and identity checks;
// consultation records; duplicate reviews and merges; retainers with their versions, fee rows and templates; signature
// requests, signers, signing documents and evidence; updates sent to clients and client portal activity; a lead's assessment answers, eligibility assessments, overrides and reviews (FO-15a); the WhatsApp connection (FO-11: the number, Meta's ids, where Meta keeps its messages; the sealed token and PIN held back) and its message templates. Stored files: each signing document, each sealed document and its
// audit trail, each retainer version's file, a retainer's offline-signed copy, a kept identity document copy and each
// template's current file. A signer's one-time code and session (their sha256) are held back. Left out on purpose: booking links
// (fo_booking_token: an access link, its hash only) and the signing provider's raw webhook receipts (plumbing, no firm
// content). Client money (invoices, payments, trust entries) registers its own exporter (the money lane, FO-7*).
import type { ModuleExportInput } from "../../../../ports/firm-export.ts";
import { tableSection, type TableSpec } from "../../platform/firm-export/platform-sections.ts";
import type { Tx } from "../../platform/firm-export/registry.ts";

export const FRONT_OFFICE_MODULE = "front-office";
/** The two front-office tables left out on purpose, each with its reason (the check compares the schema's fo_ tables with
 *  FO_TABLES plus these; PF-11x-p2's all-schema check reads the reasons). */
export const FO_LEFT_OUT: Readonly<Record<string, string>> = Object.freeze({
  FoBookingToken: "a booking link: an access link, kept as its hash only (a secret)",
  FoSigningHookReceipt: "the signing provider's raw webhook receipts (plumbing, no firm content)",
});

/** The front office's tables, in the order a person reads them. */
export const FO_TABLES: readonly TableSpec[] = [
  ["sales-setup", "Sales set-up", "FoSalesSetup", ["firmId"]], ["people", "People", "FoPerson"], ["leads", "Leads", "FoLead"],
  ["lead-attribution", "Lead attribution", "FoLeadAttribution", ["leadId"]], ["companies", "Companies", "FoCompany"], ["company-contacts", "Company contacts", "FoCompanyContact"],
  ["prospects", "Prospects", "FoProspect"], ["stages", "Stages", "FoStage"], ["reasons", "Reasons", "FoReason"], ["stage-moves", "Stage history", "FoStageMove"],
  ["calls", "Calls", "FoCall"], ["notes", "Notes", "FoNote"], ["web-forms", "Web forms", "FoWebForm"], ["arrivals", "Arrivals from the web form and other doors", "FoArrivalReceipt"],
  ["services", "Services", "FoService"], ["assignment-rules", "Assignment rules", "FoAssignmentRule"],
  ["consultation-types", "Consultation types", "FoConsultationType"], ["availability-sets", "Availability sets", "FoAvailabilitySet"], ["availability", "Availability windows", "FoAvailability"],
  ["consultation-hosts", "Consultation hosts", "FoTypeHostSet", ["typeId", "staffId"]], ["time-off", "Time off", "FoTimeOff"], ["bookings", "Bookings", "FoBooking"],
  ["booking-video-links", "Booking video links", "FoBookingVideo"], ["video-preferences", "Staff video preferences", "FoVideoPref"],
  ["calendar-connections", "Staff calendar connections", "FoCalendarConnection", undefined, ["token_credential"]], ["calendar-events", "Bookings written to staff calendars", "FoCalendarEvent"],
  ["consultation-records", "Consultation records", "FoConsultRecord"], ["conflict-checks", "Conflict checks", "FoConflictCheck"], ["identity-checks", "Identity checks", "FoIdentityCheck"],
  ["duplicate-reviews", "Duplicate reviews", "FoDupReview"], ["duplicate-merges", "Duplicate merges", "FoDupMerge"],
  ["retainer-templates", "Retainer templates", "FoRetainerTemplate"], ["retainers", "Retainers", "FoRetainer"], ["retainer-versions", "Retainer versions", "FoRetainerVersion"],
  ["retainer-fee-rows", "Retainer fee rows", "FoRetainerFeeRow"], ["signature-requests", "Signature requests", "FoSignatureRequest"], ["signers", "Signers", "FoSigner", undefined, ["code_sha256", "session_sha256", "portal_link_sha256"]],
  ["signing-documents", "Documents sent for signing", "FoSigningDocument"], ["signing-evidence", "Signing evidence (sealed documents and audit trails)", "FoSigningEvidence"],
  ["client-updates", "Updates sent to clients", "FoClientUpdate"], ["portal-activity", "Client portal activity", "FoPortalActivityEvent"],
  ["whatsapp-messages", "WhatsApp messages people sent to the firm", "FoWaMessage"],   // FO-11 (d)
  ["assessment-facts", "Assessment answers", "FoAssessmentFact"], ["assessments", "Eligibility assessments", "FoAssessment"],
  ["assessment-overrides", "Assessment overrides", "FoAssessmentOverride"], ["assessment-reviews", "Assessment reviews", "FoAssessmentReview"],
  ["assessment-client-copies", "Assessment client copies", "FoAssessmentShare"],   // AS-2c
  // FO-11 (L-11a PR 2): the firm's WhatsApp connection (the sealed token and PIN held back) and its synced message templates.
  ["whatsapp-connection", "WhatsApp connection", "FoWhatsAppAccount", undefined, ["credential"]], ["whatsapp-templates", "WhatsApp message templates", "FoWhatsAppTemplate"],
];

/** A stored file's name in the zip: the section, the row id, then the last part of its stored key (keeps its extension). */
const fileName = (prefix: string, id: string, key: string) => `${prefix}-${id}-${key.split("/").pop()!.replace(/[^A-Za-z0-9._-]/g, "_")}`.slice(0, 150);

/** The front office module's exporter. */
export async function frontOfficeSections(firmId: string, tx: Tx): Promise<ModuleExportInput> {
  const sections = [];
  for (const t of FO_TABLES) sections.push(await tableSection(tx, firmId, t));
  const where = { firmId }, files: { key: string; name: string; sha256: string }[] = [];
  for (const d of await tx.foSigningDocument.findMany({ where, orderBy: { id: "asc" }, select: { id: true, fileKey: true, sha256: true } })) files.push({ key: d.fileKey, name: fileName("signing-document", d.id, d.fileKey), sha256: d.sha256 });
  for (const e of await tx.foSigningEvidence.findMany({ where, orderBy: { id: "asc" }, select: { requestId: true, sealedFileKey: true, sealedSha256: true, auditFileKey: true, auditSha256: true } })) {
    files.push({ key: e.sealedFileKey, name: fileName("signed", e.requestId, e.sealedFileKey), sha256: e.sealedSha256 });
    files.push({ key: e.auditFileKey, name: fileName("signing-audit", e.requestId, e.auditFileKey), sha256: e.auditSha256 });
  }
  for (const v of await tx.foRetainerVersion.findMany({ where, orderBy: { id: "asc" }, select: { id: true, fileKey: true, originalSha256: true } })) files.push({ key: v.fileKey, name: fileName("retainer-version", v.id, v.fileKey), sha256: v.originalSha256 });
  for (const r of await tx.foRetainer.findMany({ where: { firmId, offlineFileKey: { not: null } }, orderBy: { id: "asc" }, select: { id: true, offlineFileKey: true, offlineFileSha256: true } }))
    if (r.offlineFileKey && r.offlineFileSha256) files.push({ key: r.offlineFileKey, name: fileName("retainer-signed-offline", r.id, r.offlineFileKey), sha256: r.offlineFileSha256 });
  for (const c of await tx.foIdentityCheck.findMany({ where: { firmId, copyFileKey: { not: null } }, orderBy: { id: "asc" }, select: { id: true, copyFileKey: true, copySha256: true } }))
    if (c.copyFileKey && c.copySha256) files.push({ key: c.copyFileKey, name: fileName("identity-document-copy", c.id, c.copyFileKey), sha256: c.copySha256 });
  for (const t of await tx.foRetainerTemplate.findMany({ where, orderBy: { id: "asc" }, select: { id: true, fileKey: true, fileSha256: true } })) files.push({ key: t.fileKey, name: fileName("retainer-template", t.id, t.fileKey), sha256: t.fileSha256 });
  for (const a of await tx.foAssessmentShare.findMany({ where, orderBy: { id: "asc" }, select: { id: true, fileKey: true, sha256: true } })) files.push({ key: a.fileKey, name: fileName("assessment-client-copy", a.id, a.fileKey), sha256: a.sha256 });   // AS-2c
  return { module: FRONT_OFFICE_MODULE, sections, files, words: "Each signed document is listed with its sealed copy and its audit trail; a retainer signed offline has its signed copy; a kept identity document copy is included; each client copy of an assessment is included. Each retainer template's current file is included, not its earlier files. Booking links, a signer's one-time code and session, and the signing provider's raw notices are not included." };
}
