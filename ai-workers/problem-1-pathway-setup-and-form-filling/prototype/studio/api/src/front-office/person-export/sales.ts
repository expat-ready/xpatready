// PF-26 part 3a (R1.34; AG-2-93 rules 3, 4, 5; SA-11-40; shape product/screens/PF-26/shape.md, part 3a and rule 4): the
// front office's sales sections of one person's export, beside part 2's person record (person.ts). Every row of the
// person and of every earlier record merged into it (`s.records`, FO-9b's lineage), complete and unmasked (rule 5):
// leads (open, closed and engaged), prospects (open, won and lost; the person's own and those where they are the
// company's contact), calls, notes, the possible-match flags on the person's own leads (an id only), company links
// (rule 4: `fo_company_contact`, with the company's name) and the person's tasks (rule 4: `plat_task` hosted on the person).
// Never another person's row: a family member is a person of their own and is never swept in (rule 3).
// Nothing here is soft-deleted on main (no "Recently deleted" in these tables), so no item carries `deleted`.
import type { Prisma } from "@prisma/client";
import type { ExportItem, ExportSubject, PersonExporter } from "../../../../ports/person-export.ts";
import { firmScope } from "../../platform/firm-scope.ts";

type Tx = Prisma.TransactionClient;

/** A row as plain JSON: times as ISO strings, every other value as stored (unmasked). */
const plain = (row: Record<string, unknown>): ExportItem =>
  Object.fromEntries(Object.entries(row).map(([k, v]) => [k, v instanceof Date ? v.toISOString() : (v ?? null)])) as ExportItem;

const byTime = { createdAt: "asc" as const };

export const salesExporter: PersonExporter<Tx> = {
  module: "front-office.sales",
  declares: ["leads", "prospects", "calls", "notes", "possible-matches", "company-links", "tasks"],
  async sections(tx: Tx, s: ExportSubject) {
    const ids = { in: s.records };
    const leads = await tx.foLead.findMany({ where: firmScope(s.firmId, { personId: ids }), orderBy: [byTime, { id: "asc" }], include: { attribution: true } });
    const prospects = await tx.foProspect.findMany({ where: firmScope(s.firmId, { OR: [{ subjectPersonId: ids }, { primaryContactPersonId: ids }] }), orderBy: [byTime, { id: "asc" }] });
    const calls = await tx.foCall.findMany({ where: firmScope(s.firmId, { personId: ids }), orderBy: [{ startedAt: "asc" }, { id: "asc" }] });
    const notes = await tx.foNote.findMany({ where: firmScope(s.firmId, { personId: ids }), orderBy: [byTime, { id: "asc" }] });
    const links = await tx.foCompanyContact.findMany({ where: firmScope(s.firmId, { personId: ids }), orderBy: [{ validFrom: "asc" }, { id: "asc" }] });
    const companies = new Map((await tx.foCompany.findMany({ where: firmScope(s.firmId, { id: { in: [...new Set(links.map((l) => l.companyId))] } }), select: { id: true, operatingName: true } })).map((c) => [c.id, c.operatingName]));
    const tasks = await tx.platTask.findMany({ where: firmScope(s.firmId, { hostType: "fo_person", hostId: ids }), orderBy: [byTime, { id: "asc" }] });
    return [
      { name: "leads", title: "Leads", items: leads.map(({ attribution, ...l }) => ({ ...plain(l), attribution: attribution ? plain(attribution) : null })) },
      { name: "prospects", title: "Prospects", items: prospects.map(plain) },
      { name: "calls", title: "Calls", items: calls.map(plain) },
      { name: "notes", title: "Notes", items: notes.map(plain) },
      { name: "possible-matches", title: "Possible duplicate flags", items: leads.filter((l) => l.possibleMatchPersonId).map((l) => ({ leadId: l.id, possibleMatchPersonId: l.possibleMatchPersonId })) },
      { name: "company-links", title: "Company links", items: links.map((l) => ({ ...plain(l), companyName: companies.get(l.companyId) ?? null })) },
      { name: "tasks", title: "Tasks", items: tasks.map(plain) },
    ];
  },
};
