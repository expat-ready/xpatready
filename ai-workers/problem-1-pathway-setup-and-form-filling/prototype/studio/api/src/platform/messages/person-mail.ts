// PF-21m (R1.34, R1.85; SA-11-28, SA-11-16, SA-11-40, AG-2-93): one answer to "which mail is this person's", read by the
// one-person export (person-export/messages.ts) and the front office's eraser (front-office/erase/eraser.ts), so export and
// erasure never disagree. #4565's rule (PF-26 part 3b-1), moved here unchanged:
// * `ownTo`: the ids mail can be filed to about this person alone: their records (the lineage, `records`), their leads and
//   the prospects they are the subject of;
// * `shared`: the CORPORATE prospects they share (they are its primary contact or a contact of its company). Of what is
//   filed there, only an email that carries one of the person's own addresses (from, to or cc), or a link of one, is theirs
//   (break round 1 B1 on #4565): never because of who is primary contact today;
// * `emails`: their own addresses: the email on their records (lower case) and every address linked to their own ids;
//   `phones`: the phone on their records (E.164);
// * `ownLinks`: the address links filed to their own ids (the export carries them as rows);
// * PF-26u, limit (a): `sharedEmails`, those of their own addresses the firm also holds for someone else: as the email of a
//   person record outside their lineage, or as an address link to a record that is not their own (not their records,
//   leads or own prospects; a shared company prospect is not their own), a staff member's address, or one of the firm's
//   own mailboxes (`firmEmails`; break round 1 M1). A spouse's same home address or a role address such as hr@ is one. `soleEmails`, the rest. Unfiled mail is matched on `soleEmails` only by the export, and on every
//   own address by the eraser (the export leaves out what may be someone else's; the erasure never claims done while
//   what may be the person's is held).
// Every read is by the person's own ids, in the caller's firm (firmScope); a family member is a person of their own and is
// never swept in. Read-only. Legal reading Unconfirmed: no counsel.
import type { MsgAddressLink, Prisma } from "@prisma/client";
import { firmScope } from "../firm-scope.ts";

type Tx = Prisma.TransactionClient;
export type PersonMailScope = { ownTo: string[]; shared: string[]; emails: string[]; phones: string[]; ownLinks: MsgAddressLink[]; soleEmails: string[]; sharedEmails: string[]; firmEmails: string[] };

export async function personMailScope(tx: Tx, firmId: string, records: readonly string[]): Promise<PersonMailScope> {
  const ids = { in: [...records] };
  const people = await tx.foPerson.findMany({ where: firmScope(firmId, { id: ids }), select: { email: true, phoneE164: true } });
  const leads = await tx.foLead.findMany({ where: firmScope(firmId, { personId: ids }), select: { id: true } });
  const own = await tx.foProspect.findMany({ where: firmScope(firmId, { subjectPersonId: ids }), select: { id: true } });
  const ownTo = [...new Set([...records, ...leads.map((l) => l.id), ...own.map((p) => p.id)])];
  const ownLinks = await tx.msgAddressLink.findMany({ where: firmScope(firmId, { recordId: { in: ownTo } }), orderBy: [{ createdAt: "asc" }, { id: "asc" }] });
  const emails = [...new Set([...people.map((p) => p.email?.toLowerCase()), ...ownLinks.map((l) => l.address)].filter((x): x is string => !!x))];
  const phones = [...new Set(people.map((p) => p.phoneE164).filter((x): x is string => !!x))];
  const companies = (await tx.foCompanyContact.findMany({ where: firmScope(firmId, { personId: ids }), select: { companyId: true } })).map((c) => c.companyId);
  const shared = (await tx.foProspect.findMany({ where: firmScope(firmId, { type: "CORPORATE" as const, OR: [{ primaryContactPersonId: ids }, { subjectCompanyId: { in: companies } }] }),
    select: { id: true } })).map((p) => p.id);
  // Limit (a): held for someone else too. Compared lower case (an address is matched lower case everywhere here).
  const elsewhere = emails.length ? await tx.$queryRawUnsafe<{ a: string }[]>(
    `SELECT DISTINCT lower(email) AS a FROM fo_person WHERE firm_id = $1::uuid AND NOT (id = ANY($2::uuid[])) AND lower(email) = ANY($3::text[])
     UNION SELECT DISTINCT lower(address) AS a FROM msg_address_link WHERE firm_id = $1::uuid AND NOT (record_id = ANY($4::uuid[])) AND lower(address) = ANY($3::text[])
     UNION SELECT DISTINCT lower(email) AS a FROM platform_staff WHERE firm_id = $1::uuid AND lower(email) = ANY($3::text[])
     UNION SELECT DISTINCT '#mailbox:' || lower(address) AS a FROM msg_mailbox WHERE firm_id = $1::uuid AND lower(address) = ANY($3::text[])`,
    firmId, `{${records.join(",")}}`, emails.map((e) => e.toLowerCase()), `{${ownTo.join(",")}}`) : [];
  // Break round 1 M1: a staff member's address or one of the firm's mailboxes is never one person's alone (export).
  // `firmEmails` (the eraser leaves these out): the firm's shared mailboxes (no staff owner), read whole, never through the
  // person's current address (review round 2 I1: after the first run nulls it, a kept message address can still be info@);
  // a staff member's own mailbox address stays matched (break round 2 N1: it may be their own mail as a client).
  const firmEmails = (await tx.$queryRawUnsafe<{ a: string }[]>(`SELECT DISTINCT lower(address) AS a FROM msg_mailbox WHERE firm_id = $1::uuid AND owner_staff_id IS NULL`, firmId)).map((r) => r.a);
  const taken = new Set(elsewhere.map((r) => r.a.replace(/^#mailbox:/, "")));
  const sharedEmails = emails.filter((e) => taken.has(e.toLowerCase())), soleEmails = emails.filter((e) => !taken.has(e.toLowerCase()));
  return { ownTo, shared, emails, phones, ownLinks, soleEmails, sharedEmails, firmEmails };
}
