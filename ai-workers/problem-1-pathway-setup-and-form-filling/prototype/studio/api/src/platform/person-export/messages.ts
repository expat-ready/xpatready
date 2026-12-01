// PF-26 part 3b-1 (R1.34; AG-2-93 rules 3, 4, 5; SA-11-40; shape product/screens/PF-26/shape.md, part 3b): the platform's
// messages sections of one person's export (module `platform.messages`, one of part 2's REQUIRED_MODULES). For the person
// record and every earlier record merged into it (`s.records`, FO-9b's lineage), complete and unmasked (rule 5):
// * consents (AG-2-83, SA-11-29): every consent given, live or withdrawn, with its evidence and the exact words the person
//   agreed to (the firm's wording, its version and hash);
// * consent withdrawals: every unsubscribe, STOP or staff withdrawal, stored as its own row (AG-10-24);
// * messages: every outbox row sent (or stopped) to the person, with its address, class, state, the template and version
//   it used and its delivery events; the rendered text is not stored on main (only its hash), so only the hash goes out;
// * emails: every email a connected mailbox filed to the person's record, lead or prospect (PF-19m), its addresses,
//   subject and times; its body and attachments as the file store's keys (references, as AG-2-93 rule 4 says of documents);
// * address links: a staff member's "this address belongs to this record" (PF-19m);
// * suppressions: the firm's "send nothing more" rows on an address recorded on the person (email lower case, phone E.164).
// Never another person's row: every read is by the person's own ids (subject id, filed record id) or the person's own
// recorded addresses; a family member is a person of their own and is never swept in (rule 3, SA-11-40). Staff in-app
// notifications (msg_notification) name staff and an item id only, never a person: not a section.
// Nothing in these tables is soft-deleted (consents and withdrawals are insert-only, a withdrawal is a date), so no item
// carries `deleted`. Read-only; the job's one transaction, in the firm's scope. Legal reading Unconfirmed: no counsel.
import type { Prisma } from "@prisma/client";
import type { ExportItem, ExportSubject, PersonExporter } from "../../../../ports/person-export.ts";
import { firmScope } from "../firm-scope.ts";

type Tx = Prisma.TransactionClient;

/** A row as plain JSON: times as ISO strings, every other value as stored (unmasked). */
const plain = (row: Record<string, unknown>): ExportItem =>
  Object.fromEntries(Object.entries(row).map(([k, v]) => [k, v instanceof Date ? v.toISOString() : (v ?? null)])) as ExportItem;

/** The record kinds an email or an address link may be filed to that are this person's (PF-19m's `filed_kind` /
 *  `record_kind` words; the person's record, their leads and their prospects). */
export const PERSON_RECORD_KINDS = ["fo-person", "fo-lead", "fo-prospect"] as const;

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
        events: { select: { kind: true, occurredAt: true }, orderBy: [{ occurredAt: "asc" }, { id: "asc" }] } } });

    // The person's own records, leads and prospects: what an email or an address link can be filed to about them.
    const ids = { in: s.records };
    const leads = await tx.foLead.findMany({ where: firmScope(s.firmId, { personId: ids }), select: { id: true } });
    const prospects = await tx.foProspect.findMany({ where: firmScope(s.firmId, { OR: [{ subjectPersonId: ids }, { primaryContactPersonId: ids }] }), select: { id: true } });
    const filed = [
      { kind: "fo-person", ids: s.records },
      { kind: "fo-lead", ids: leads.map((l) => l.id) },
      { kind: "fo-prospect", ids: prospects.map((p) => p.id) },
    ].filter((f) => f.ids.length);
    const emails = filed.length ? await tx.msgEmail.findMany({ where: firmScope(s.firmId, { OR: filed.map((f) => ({ filedKind: f.kind, filedId: { in: f.ids } })) }),
      orderBy: [{ sentAt: "asc" }, { id: "asc" }],
      select: { id: true, direction: true, fromAddress: true, toAddresses: true, ccAddresses: true, viaAddress: true, subject: true, sentAt: true,
        threadKey: true, bodyFileKey: true, attachmentFileKeys: true, filedKind: true, filedId: true, filedBy: true, filedAt: true, mailbox: { select: { address: true } } } }) : [];
    const links = filed.length ? await tx.msgAddressLink.findMany({ where: firmScope(s.firmId, { OR: filed.map((f) => ({ recordKind: f.kind, recordId: { in: f.ids } })) }),
      orderBy: [{ createdAt: "asc" }, { id: "asc" }] }) : [];

    // The addresses recorded on the person's records (email lower case, phone in E.164), for the suppressions on them.
    const people = await tx.foPerson.findMany({ where: firmScope(s.firmId, { id: ids }), select: { email: true, phoneE164: true } });
    const emailsOf = [...new Set(people.map((p) => p.email?.toLowerCase()).filter((x): x is string => !!x))];
    const phonesOf = [...new Set(people.map((p) => p.phoneE164).filter((x): x is string => !!x))];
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
