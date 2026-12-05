// PF-26 part 3b-1 (R1.34; AG-2-93 rules 3, 4, 5; SA-11-40; shape product/screens/PF-26/shape.md, part 3b): the platform's
// messages sections of one person's export (module `platform.messages`, one of part 2's REQUIRED_MODULES). For the person
// record and every earlier record merged into it (`s.records`, FO-9b's lineage), complete and unmasked (rule 5):
// * consents (AG-2-83, SA-11-29): every consent given, live or withdrawn, with its evidence and the exact words the person
//   agreed to (the firm's wording, its version and hash);
// * consent withdrawals: every unsubscribe, STOP or staff withdrawal, stored as its own row (AG-10-24);
// * messages: every outbox row sent (or stopped) to the person, with its address, class, state, the template and version
//   it used and its delivery events; the rendered text is not stored on main (only its hash), so only the hash goes out;
// * emails: every email a connected mailbox filed to the person's record, lead or own prospect (PF-19m), and, on a company
//   prospect they are a contact of, those carrying one of their own addresses; every stored column;
//   its body and attachments as the file store's keys (references, as AG-2-93 rule 4 says of documents);
// * address links: a staff member's "this address belongs to this record" (PF-19m);
// Emails and address links are matched on the filed record's id alone, never on its kind word (`filed_kind`,
// `record_kind`): no writer on main fixes those words, and the ids are random uuids, so another record's row cannot match
// (review round 1, I2; the eraser matches the same way).
// * suppressions: the firm's "send nothing more" rows on the person's own addresses (on their records or linked to them).
// Never another person's row: every read is by the person's own ids (subject id, filed record id) or the person's own
// recorded addresses; a family member is a person of their own and is never swept in (rule 3, SA-11-40). Staff in-app
// notifications (msg_notification) name staff and an item id only, never a person: not a section.
// Nothing in these tables is soft-deleted (consents and withdrawals are insert-only, a withdrawal is a date), so no item
// carries `deleted`. Read-only; the job's one transaction, in the firm's scope. Legal reading Unconfirmed: no counsel.
import type { Prisma } from "@prisma/client";
import type { ExportItem, ExportSubject, PersonExporter } from "../../../../ports/person-export.ts";
import { firmScope } from "../firm-scope.ts";
import { personMailScope } from "../messages/person-mail.ts";

type Tx = Prisma.TransactionClient;

/** A row as plain JSON: times as ISO strings, every other value as stored (unmasked). */
const plain = (row: Record<string, unknown>): ExportItem =>
  Object.fromEntries(Object.entries(row).map(([k, v]) => [k, v instanceof Date ? v.toISOString() : (v ?? null)])) as ExportItem;

export const messagesExporter: PersonExporter<Tx> = {
  module: "platform.messages",
  declares: ["consents", "consent-withdrawals", "messages", "emails", "address-links", "suppressions"],
  async sections(tx: Tx, s: ExportSubject) {
    const subject = { subjectKind: "FO_PERSON" as const, subjectId: { in: s.records } };
    const consents = await tx.msgConsent.findMany({ where: firmScope(s.firmId, subject), orderBy: [{ givenAt: "asc" }, { id: "asc" }],
      include: { wording: { select: { locale: true, version: true, text: true, textHash: true } } } });
    const withdrawals = await tx.msgConsentWithdrawal.findMany({ where: firmScope(s.firmId, subject), orderBy: [{ withdrawnAt: "asc" }, { id: "asc" }] });
    const outbox = await tx.msgOutbox.findMany({ where: firmScope(s.firmId, subject), orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      include: { templateVersion: { select: { version: true, template: { select: { key: true, kind: true, language: true } } } },
        events: { orderBy: [{ occurredAt: "asc" }, { id: "asc" }] } } });

    // Which mail is this person's: PF-21m's one rule (messages/person-mail.ts), the same the eraser counts with. Of what is
    // filed to a shared company prospect, only an email carrying one of the person's own addresses, or a link of one.
    const { ownTo, shared, emails: emailsOf, phones: phonesOf, ownLinks } = await personMailScope(tx, s.firmId, s.records);
    const mine = { in: emailsOf };
    const emails = await tx.msgEmail.findMany({ where: firmScope(s.firmId, { OR: [{ filedId: { in: ownTo } },
      ...(shared.length && emailsOf.length ? [{ filedId: { in: shared }, OR: [{ fromAddress: mine }, { toAddresses: { hasSome: emailsOf } }, { ccAddresses: { hasSome: emailsOf } }] }] : [])] }),
      orderBy: [{ sentAt: "asc" }, { id: "asc" }], include: { mailbox: { select: { address: true } } } });
    const sharedLinks = shared.length && emailsOf.length ? await tx.msgAddressLink.findMany({ where: firmScope(s.firmId, { recordId: { in: shared }, address: mine }) }) : [];
    const links = [...ownLinks, ...sharedLinks].sort((x, y) => x.createdAt.getTime() - y.createdAt.getTime() || x.id.localeCompare(y.id));

    const suppressions = emailsOf.length || phonesOf.length ? await tx.msgSuppression.findMany({
      where: firmScope(s.firmId, { OR: [{ channel: "EMAIL" as const, address: { in: emailsOf } }, { channel: "WHATSAPP" as const, address: { in: phonesOf } }] }),
      orderBy: [{ createdAt: "asc" }, { id: "asc" }] }) : [];

    return [
      { name: "consents", title: "Consent records", items: consents.map(({ wording, ...c }) => ({ ...plain(c), wording: wording ? plain(wording) : null })) },
      { name: "consent-withdrawals", title: "Consent withdrawals", items: withdrawals.map(plain) },
      { name: "messages", title: "Messages sent", items: outbox.map(({ templateVersion, events, ...m }) => ({ ...plain(m),
        template: templateVersion ? { ...templateVersion.template, version: templateVersion.version } : null, events: events.map(plain) })) },
      { name: "emails", title: "Emails filed to this person", items: emails.map(({ mailbox, ...e }) => ({ ...plain(e), mailboxAddress: mailbox.address })) },
      { name: "address-links", title: "Addresses linked to this person", items: links.map(plain) },
      { name: "suppressions", title: "Addresses that get no more messages", items: suppressions.map(plain) },
    ];
  },
};
