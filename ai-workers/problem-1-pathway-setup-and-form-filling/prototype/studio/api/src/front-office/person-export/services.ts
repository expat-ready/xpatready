// PF-26 part 3b-2 (R1.34; AG-2-93 rules 3, 4, 5; SA-11-40; shape product/screens/PF-26/shape.md, part 3b): the rest of the
// front office's sections of one person's export (module `front-office.services`, one of part 2's REQUIRED_MODULES), beside
// the person record (person.ts) and the sales sections (sales.ts). For the person record and every earlier record merged
// into it (`s.records`, FO-9b's lineage), complete and unmasked (rule 5):
// * bookings, with their consultation type's name, the consult record (notes, recommendation, quoted fee) and video link;
// * assessments (with overrides and reviews) and the answers the person gave for them;
// * retainers the person was sent or signed, with every version and its fee rows;
// * signing: each time the person was a signer, with the request it belongs to and the stored evidence (file keys);
// * conflict checks run on the person; identity checks of the person;
// * "Tell the client" updates; what the person did in the portal; arrival receipts of their inquiries.
// Left out, with why (rule 3: never another person's data; a credential is not data about the person):
// * a conflict check's `matches` (the other parties found: other people's names, emails, phones); the count stays;
// * a signature request's other signers; a booking's link tokens; a signer's link, code and session hashes (hashes of a
//   credential).
// Never another person's row: every read is by the person's own ids. Nothing here is soft-deleted (a cancelled booking or
// withdrawn retainer is a state), so no item carries `deleted`. Read-only; the job's one transaction, in the firm's scope.
// Legal reading Unconfirmed: no counsel.
import type { Prisma } from "@prisma/client";
import type { ExportItem, ExportSubject, PersonExporter } from "../../../../ports/person-export.ts";
import { firmScope } from "../../platform/firm-scope.ts";

type Tx = Prisma.TransactionClient;
/** The row without the named columns (a credential, or another party's data: left out on purpose, said in the header). */
const drop = (row: object, ...keys: string[]): Record<string, unknown> => Object.fromEntries(Object.entries(row).filter(([k]) => !keys.includes(k)));
/** A row as plain JSON: times as ISO strings, a counter as text, nested rows the same, every other value as stored. */
const plainRow = (row: Record<string, unknown>): ExportItem => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, plainValue(v)])) as ExportItem;
const plainValue = (v: unknown): unknown => v instanceof Date ? v.toISOString() : typeof v === "bigint" ? v.toString() : Array.isArray(v) ? v.map(plainValue)
  : v && typeof v === "object" ? plainRow(v as Record<string, unknown>) : (v ?? null);
const byTime = [{ createdAt: "asc" as const }, { id: "asc" as const }];

export const servicesExporter: PersonExporter<Tx> = {
  module: "front-office.services",
  declares: ["bookings", "assessments", "assessment-answers", "retainers", "signing", "conflict-checks", "identity-checks", "client-updates", "whatsapp-messages", "portal-activity", "arrival-receipts"],
  async sections(tx: Tx, s: ExportSubject) {
    const ids = { in: s.records };
    const bookings = await tx.foBooking.findMany({ where: firmScope(s.firmId, { personId: ids }), orderBy: [{ startsAt: "asc" }, { id: "asc" }],
      include: { type: { select: { name: true, slug: true } }, consultRecord: true, video: true } });
    const assessments = await tx.foAssessment.findMany({ where: firmScope(s.firmId, { personId: ids }), orderBy: byTime,
      include: { overrides: { orderBy: [{ at: "asc" }, { id: "asc" }] }, reviews: { orderBy: [{ at: "asc" }, { id: "asc" }] } } });
    // The spouse's answers are stored under the same person with role SPOUSE: they are the spouse's, not this person's (rule 3).
    const facts = await tx.foAssessmentFact.findMany({ where: firmScope(s.firmId, { personId: ids, role: "PRINCIPAL" as const }), orderBy: [{ setAt: "asc" }, { id: "asc" }] });
    const retainers = await tx.foRetainer.findMany({ where: firmScope(s.firmId, { signerPersonId: ids }), orderBy: byTime,
      include: { versions: { orderBy: { n: "asc" }, include: { fees: { orderBy: { position: "asc" } } } } } });
    const signers = await tx.foSigner.findMany({ where: firmScope(s.firmId, { personId: ids }), orderBy: [{ requestId: "asc" }, { signOrder: "asc" }, { id: "asc" }],
      include: { request: { include: { evidence: true } } } });
    const conflicts = await tx.foConflictCheck.findMany({ where: firmScope(s.firmId, { personId: ids }), orderBy: [{ checkedAt: "asc" }, { id: "asc" }] });
    const identity = await tx.foIdentityCheck.findMany({ where: firmScope(s.firmId, { personId: ids }), orderBy: [{ checkedAt: "asc" }, { id: "asc" }] });
    const updates = await tx.foClientUpdate.findMany({ where: firmScope(s.firmId, { personId: ids }), orderBy: byTime });
    const whatsapp = await tx.foWaMessage.findMany({ where: firmScope(s.firmId, { personId: ids }), orderBy: [{ sentAt: "asc" }, { id: "asc" }] });   // FO-11 (d)
    const portal = await tx.foPortalActivityEvent.findMany({ where: firmScope(s.firmId, { personId: ids }), orderBy: [{ at: "asc" }, { id: "asc" }] });
    const arrivals = await tx.foArrivalReceipt.findMany({ where: firmScope(s.firmId, { personId: ids }), orderBy: [{ receivedAt: "asc" }, { id: "asc" }] });
    return [
      // A meeting's join link is a working credential for an upcoming meeting, not data about the person (break R1.34 finding 6).
      { name: "bookings", title: "Consultation bookings", items: bookings.map((b) => plainRow({ ...b, video: b.video ? drop(b.video, "meetingLink") : null })) },
      { name: "assessments", title: "Assessments", items: assessments.map(plainRow) },
      { name: "assessment-answers", title: "Assessment answers", items: facts.map(plainRow) },
      { name: "retainers", title: "Retainer agreements", items: retainers.map(plainRow) },
      { name: "signing", title: "Signatures", items: signers.map((x) => plainRow(drop(x, "linkTokenSha256", "portalLinkSha256", "codeSha256", "sessionSha256"))) },
      { name: "conflict-checks", title: "Conflict checks", items: conflicts.map(({ matches, ...c }) => ({ ...plainRow(c), matchCount: Array.isArray(matches) ? matches.length : null })) },
      { name: "identity-checks", title: "Identity checks", items: identity.map(plainRow) },
      { name: "client-updates", title: "Updates sent to the person", items: updates.map(plainRow) },
      { name: "whatsapp-messages", title: "WhatsApp messages from the person", items: whatsapp.map(plainRow) },
      { name: "portal-activity", title: "Portal activity", items: portal.map(plainRow) },
      { name: "arrival-receipts", title: "Inquiry arrivals", items: arrivals.map(plainRow) },
    ];
  },
};
