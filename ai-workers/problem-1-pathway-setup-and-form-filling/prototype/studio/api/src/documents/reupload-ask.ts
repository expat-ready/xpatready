// CS-D1 part 3 (R1.64, R1.66; AG-9-21, AG-9-55; DW9): when the virus check quarantines a case document uploaded through
// either case door (STAFF, CLIENT_LINK), the person the document is for is asked once to upload it again, through the
// platform's one send path (MessagePort: a system email, no Cc). The rules:
// 1. Runs as the door's onQuarantined, in the scan job's transaction that quarantines the file and writes file.quarantined
//    (PF-F3 part 4: once per file). A throw here would roll the quarantine back (and, after the job's retries, leave the
//    file SCAN_PENDING for good: never quarantined, its Owners never told), so the ask runs inside a savepoint: any
//    failure (the type's name, the message's store, the consent read, a refused firm) rolls back the ask alone, is logged,
//    and answers "not-sent"; the quarantine and the Owners' notice commit (review I-1, round 1).
// 2. The document row is kept and the line keeps its state (AG-9-21); the scan gate never serves the file (410), and the
//    checklist says "Removed — infected file" to staff (case-checklist.ts SCAN_WORDS). A line in Received still takes a
//    new file (UPLOAD_FROM), so the person can answer the ask on their link page.
// 2b. Only a document on a checklist line is asked for again: the link page offers uploads for lines only, so a
//    staff upload with no line (Other documents, a letter of invitation) is never asked of the client; staff see the
//    words on the case (fresh review I-1). The line must still take a file on the person's link page (lineOpen: it is
//    among their active lines and in UPLOAD_FROM); a line moved to waiting or not needed since has no button (Copilot).
// 3. The address is the person's own link's (an accepted one first, else the newest live one). A person with no link (the
//    principal, who has no email address in the case's records) is not emailed: staff read the words on the line.
// 3b. MessagePort answers SUPPRESSED (consent refused, a blocked address) without throwing: that is no ask (Copilot).
// 4. One email per file: the message's idempotency key is the file's id, so a repeated event queues nothing more.
// 5. The email names the document type only, never the file's name, the signature or the scanner (AG-9-55: no detail).
//    Queued in the transaction; the outbox sweep sends it after the commit.
import type { Prisma } from "@prisma/client";
import type { FileQuarantined } from "../../../ports/events/files.ts";
import type { MessagePort } from "../../../ports/messages.ts";
import { normaliseAddress } from "../../../ports/consent.ts";
import { logPort } from "../platform/observability/log.ts";

export const REUPLOAD_SUBJECT = "Please upload a document again (Sample)";
export const reuploadText = (document: string) =>
  `A file for your application (${document}) could not be kept: our virus check removed it.\nPlease upload it again through your link, with the upload button next to ${document}.\nIf you no longer have your link, ask the firm to send it again.`;
/** Rule 4: the same file never asks twice. */
export const reuploadKey = (fileId: string) => `case.document.reupload:${fileId}`;

/** Rule 1: the door's onQuarantined. Answers what it did, for the tests (nothing for a key that is no case document). */
export async function askAgain(tx: Prisma.TransactionClient, e: FileQuarantined, msg: MessagePort<Prisma.TransactionClient> | undefined, nameOf: (subjectId: string, documentType: string) => Promise<string>, lineOpen: (subjectId: string, lineId: string) => Promise<boolean>): Promise<"asked" | "no-address" | "not-a-case-document" | "no-line" | "line-closed" | "no-sender" | "not-sent" | "suppressed"> {
  const doc = await tx.caseDocument.findFirst({ where: { firmId: e.firmId, storageKey: e.key }, select: { subjectId: true, documentType: true, checklistLineId: true } });
  if (!doc) return "not-a-case-document";
  if (!doc.checklistLineId) return "no-line";   // rule 2b
  const links = await tx.personLink.findMany({ where: { subjectId: doc.subjectId, voidedAt: null }, orderBy: [{ sentAt: "desc" }, { id: "desc" }], select: { address: true, acceptedAt: true } });
  const to = links.find((l) => l.acceptedAt) ?? links[0];   // rule 3
  if (!to) return "no-address";
  // Rule 1: an address MessagePort would refuse is found here, before any write: a throw inside send would roll the
  // quarantine back and the job would retry it for ever.
  try { normaliseAddress("EMAIL", to.address); } catch { return "no-address"; }
  if (!msg) return "no-sender";
  await tx.$executeRawUnsafe("SAVEPOINT case_reupload_ask");
  let state: string;
  try {
    if (!(await lineOpen(doc.subjectId, doc.checklistLineId))) { await tx.$executeRawUnsafe("RELEASE SAVEPOINT case_reupload_ask"); return "line-closed"; }   // rule 2b
    ({ state } = await msg.send(tx, { firmId: e.firmId, person: { kind: "CASE_PARTY", id: doc.subjectId }, channel: "EMAIL", class: "TRANSACTIONAL", address: to.address,
      content: { subject: REUPLOAD_SUBJECT, text: reuploadText(await nameOf(doc.subjectId, doc.documentType)) }, idempotencyKey: reuploadKey(e.fileId) }));
  } catch (x) {
    await tx.$executeRawUnsafe("ROLLBACK TO SAVEPOINT case_reupload_ask");
    logPort.error("case_reupload_ask_failed", x, { firmId: e.firmId });
    return "not-sent";
  }
  await tx.$executeRawUnsafe("RELEASE SAVEPOINT case_reupload_ask");
  return state === "SUPPRESSED" ? "suppressed" : "asked";   // rule 3b
}
