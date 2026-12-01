// PF-26 part 3a (R1.34; AG-2-93 rule 4 "every lead and every prospect, including closed and lost ones, with their source
// and attribution; calls; … company links; notes"; rule 3 the merge lineage): the front office's sales sections of one
// person's export, module `front-office.sales`. Every row of the person's records (s.records: the person and every earlier
// record merged into it), complete and unmasked (rule 5): leads with their attribution, prospects where the person is the
// subject or the primary contact, calls, notes (internal ones too), the companies they are a contact of, and the merges
// that folded an earlier record into this one (with the earlier record's snapshot, which is this person's own data).
// Left out, with the reason kept for part 3b's completeness list: duplicate review pairs (fo_dup_review), which name
// another person's record beside this one (SA-11-40). No front-office row is soft-deleted today, so nothing is marked
// "deleted" here (AG-2-93 rule 11 applies where a module keeps a Recently deleted).
import type { Prisma } from "@prisma/client";
import type { ExportItem, ExportSubject, PersonExporter } from "../../../../ports/person-export.ts";
import { firmScope } from "../../platform/firm-scope.ts";

type Tx = Prisma.TransactionClient;

/** A row as plain JSON: dates as ISO text, big integers and decimals as text, nested JSON kept (rule 5: never masked). */
export function plainRow(row: Record<string, unknown>): ExportItem {
  const plain = (v: unknown): unknown => {
    if (v === null || v === undefined) return null;
    if (v instanceof Date) return v.toISOString();
    if (typeof v === "bigint") return v.toString();
    if (typeof v === "number" || typeof v === "string" || typeof v === "boolean") return v;
    if (Array.isArray(v)) return v.map(plain);
    if (typeof v === "object" && typeof (v as { toFixed?: unknown }).toFixed === "function" && !(Symbol.iterator in (v as object))) return String(v);   // Prisma Decimal
    if (typeof v === "object") return Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([k]) => k !== "__proto__").map(([k, x]) => [k, plain(x)]));
    return String(v);
  };
  return plain(row) as ExportItem;
}

export const salesExporter: PersonExporter<Tx> = {
  module: "front-office.sales",
  declares: ["leads", "prospects", "calls", "notes", "company-links", "merges"],
  async sections(tx: Tx, s: ExportSubject) {
    const where = (extra: Record<string, unknown>) => firmScope(s.firmId, extra);
    const people = { in: s.records };
    const leads = await tx.foLead.findMany({ where: where({ personId: people }), include: { attribution: true }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] });
    const prospects = await tx.foProspect.findMany({ where: where({ OR: [{ subjectPersonId: people }, { primaryContactPersonId: people }] }), orderBy: [{ createdAt: "asc" }, { id: "asc" }] });
    const calls = await tx.foCall.findMany({ where: where({ personId: people }), orderBy: [{ startedAt: "asc" }, { id: "asc" }] });
    const notes = await tx.foNote.findMany({ where: where({ personId: people }), orderBy: [{ createdAt: "asc" }, { id: "asc" }] });
    const links = await tx.foCompanyContact.findMany({ where: where({ personId: people }), include: { company: { select: { id: true, operatingName: true } } }, orderBy: [{ validFrom: "asc" }, { id: "asc" }] });
    const merges = await tx.foDupMerge.findMany({ where: where({ kind: "PERSON", survivorId: people }), orderBy: [{ at: "asc" }, { id: "asc" }] });
    return [
      { name: "leads", title: "Leads (closed and lost ones too), with source and attribution", items: leads.map((r) => plainRow(r)) },
      { name: "prospects", title: "Prospects (closed and lost ones too)", items: prospects.map((r) => plainRow({ ...r, role: s.records.includes(r.subjectPersonId?.toLowerCase() ?? "") ? "subject" : "primary contact" })) },
      { name: "calls", title: "Calls", items: calls.map((r) => plainRow(r)) },
      { name: "notes", title: "Notes", items: notes.map((r) => plainRow(r)) },
      { name: "company-links", title: "Companies this person is a contact of", items: links.map((r) => plainRow(r)) },
      { name: "merges", title: "Earlier records merged into this one", items: merges.map((r) => plainRow(r)) },
    ];
  },
};
