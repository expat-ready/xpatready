// PF-26 part 3a (R1.34; AG-2-93 rule 4 "every lead and every prospect, including closed and lost ones, with their source
// and attribution; calls; … company links; notes"; rule 3 the merge lineage): the front office's sales sections of one
// person's export, module `front-office.sales`. Every row of the person's records (s.records: the person and every earlier
// record merged into it), complete and unmasked (rule 5): leads with their attribution, prospects where the person is the
// subject or the primary contact, calls, notes (internal ones too), the companies they are a contact of, and the merges
// that folded an earlier record into this one (with the earlier record's snapshot, which is this person's own data).
// Left out, with the reason kept for part 3b's completeness list: duplicate review pairs (fo_dup_review) and a lead's
// possible match (possible_match_person_id), which name another person's record beside this one (SA-11-40); arrival receipts
// (fo_arrival_receipt) hold only a hash of the payload (AG-2-93 rule 9's candidate for the excluded list). No front-office row is soft-deleted today, so nothing is marked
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

/** Another person's id a row may carry: never in the package (SA-11-40; break F3, N1): the lead's possible match names the
 *  other side of a duplicate pair, as fo_dup_review does. */
const OTHER_PERSON_FIELDS = ["possibleMatchPersonId"] as const;
const label = (x: { key?: string; label: string; kind?: string } | null | undefined) => x ? { key: x.key ?? null, label: x.label, ...(x.kind ? { kind: x.kind } : {}) } : null;

export const salesExporter: PersonExporter<Tx> = {
  module: "front-office.sales",
  declares: ["leads", "prospects", "prospect-stage-history", "calls", "notes", "company-links", "merges"],
  async sections(tx: Tx, s: ExportSubject) {
    const where = (extra: Record<string, unknown>) => firmScope(s.firmId, extra);
    const mine = new Set(s.records.map((r) => r.toLowerCase())), people = { in: s.records };
    const leads = await tx.foLead.findMany({ where: where({ personId: people }), include: { attribution: true, closeReason: true, interestedIn: true }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] });
    const prospects = await tx.foProspect.findMany({ where: where({ OR: [{ subjectPersonId: people }, { primaryContactPersonId: people }] }), include: { stage: true, lostReason: true }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] });
    const moves = prospects.length ? await tx.foStageMove.findMany({ where: where({ prospectId: { in: prospects.map((p) => p.id) } }), include: { fromStage: true, toStage: true }, orderBy: [{ at: "asc" }, { seq: "asc" }] }) : [];
    const calls = await tx.foCall.findMany({ where: where({ personId: people }), orderBy: [{ startedAt: "asc" }, { id: "asc" }] });
    const notes = await tx.foNote.findMany({ where: where({ personId: people }), orderBy: [{ createdAt: "asc" }, { id: "asc" }] });
    const links = await tx.foCompanyContact.findMany({ where: where({ personId: people }), include: { company: { select: { id: true, operatingName: true } } }, orderBy: [{ validFrom: "asc" }, { id: "asc" }] });
    // Break F1, F5 (review I1): a merge comes in only from the side of the record that is this person's. While it stands, both
    // its sides are the person's records (the lineage): the whole row. Once undone, the merged-away record is a separate person
    // again: only this person's own side, never the other one's snapshot.
    const merges = await tx.foDupMerge.findMany({ where: where({ kind: "PERSON", OR: [{ survivorId: people }, { loserId: people }] }), orderBy: [{ at: "asc" }, { id: "asc" }] });
    const lead = (r: (typeof leads)[number]) => {
      const { closeReason, interestedIn, ...row } = r;
      const plain = plainRow({ ...row, closeReason: label(closeReason), interestedInService: interestedIn ? { label: interestedIn.label } : null });
      for (const f of OTHER_PERSON_FIELDS) delete plain[f];
      return plain;
    };
    const prospect = (r: (typeof prospects)[number]) => {
      const { stage, lostReason, ...row } = r;
      const subject = !!r.subjectPersonId && mine.has(r.subjectPersonId.toLowerCase());
      // Break F4: as a company's primary contact only, the prospect's lead may be a colleague's: its id stays out.
      const { leadId, ...rest } = row;
      return plainRow({ ...(subject ? row : rest), role: subject ? "subject" : "primary contact", stage: label(stage), lostReason: label(lostReason) });
    };
    const merge = (m: (typeof merges)[number]) => {
      const both = mine.has(m.survivorId.toLowerCase()) && mine.has(m.loserId.toLowerCase());
      if (both) return plainRow(m);
      // Review I5, break G1: the merged-away side's own data is only the snapshot's `loser` (MergeSnapshot): its
      // survivorAfter, changes[].to and present name the survivor. An erased snapshot ({"erased": true}) comes as it is.
      const loserOwn = (snap: unknown) => (snap && typeof snap === "object" && "loser" in snap ? (snap as { loser: unknown }).loser : snap);
      const ownSide = mine.has(m.loserId.toLowerCase()) ? { side: "merged away", snapshot: loserOwn(m.loserSnapshot) } : { side: "kept", snapshot: m.survivorBefore };
      return plainRow({ id: m.id, at: m.at, undoneAt: m.undoneAt, ...ownSide });
    };
    return [
      { name: "leads", title: "Leads (closed and lost ones too), with source and attribution", items: leads.map(lead) },
      { name: "prospects", title: "Prospects (won and lost ones too), with their stage", items: prospects.map(prospect) },
      { name: "prospect-stage-history", title: "Stage moves of those prospects", items: moves.map(({ fromStage, toStage, ...m }) => plainRow({ ...m, from: label(fromStage), to: label(toStage) })) },
      { name: "calls", title: "Calls", items: calls.map((r) => plainRow(r)) },
      { name: "notes", title: "Notes", items: notes.map((r) => plainRow(r)) },
      { name: "company-links", title: "Companies this person is a contact of", items: links.map((r) => plainRow(r)) },
      { name: "merges", title: "Earlier records merged into this one", items: merges.map(merge) },
    ];
  },
};
