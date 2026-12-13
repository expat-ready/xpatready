// AG1-LEAVER (R1.75; AG-1-48, AG-1-50; P-967): the sales module's part of a leaver's hand-over (ports/work-handover.ts).
// Open work: the leads they own that are not closed and the prospects they own whose stage is not won or lost
// (owner_staff_id, front-office-sales.prisma). Handed to a person: each owner becomes that person. Skipped: each owner
// becomes empty, so the lead is in the Unassigned leads list, tagged "From <name>" (platform/identity/handed-from.ts,
// the audit line's `fromName`). Either way the leaver leaves every round-robin rotation (fo_assignment_rule.eligible_staff_ids): no new
// lead is ever turned to them. One audit line per record; no notice (the new owner sees them in Mine).
import type { Prisma } from "@prisma/client";
import { registerWorkHandover, type HandoverContext, type WorkHandoverPort } from "../../../../ports/work-handover.ts";
import { auditEvent } from "../../platform/audit/audit-event.ts";
import { firmScope } from "../../platform/firm-scope.ts";

type Tx = Prisma.TransactionClient;
const FIRST = 5;
const nameOf = (p: { givenNames: string | null; familyName: string | null }) => [p.givenNames, p.familyName].filter(Boolean).join(" ") || "(no name)";

const leadsOf = (tx: Tx, firmId: string, leaverId: string) => tx.foLead.findMany({ where: firmScope(firmId, { ownerStaffId: leaverId, state: { not: "CLOSED" as const } }),
  orderBy: [{ arrivedAt: "asc" }, { id: "asc" }], select: { id: true, number: true, person: { select: { givenNames: true, familyName: true } } } });
const prospectsOf = (tx: Tx, firmId: string, leaverId: string) => tx.foProspect.findMany({ where: firmScope(firmId, { ownerStaffId: leaverId, stage: { kind: { in: ["ACTIVE", "NURTURE"] as ("ACTIVE" | "NURTURE")[] } } }),
  orderBy: [{ createdAt: "asc" }, { id: "asc" }], select: { id: true, number: true } });

export const salesWorkHandover: WorkHandoverPort = {
  kind: "leads",
  keys: ["agent/prospect:edit"],
  async open(db, c) {
    const tx = db as Tx;
    const [leads, prospects] = await Promise.all([leadsOf(tx, c.firmId, c.leaverId), prospectsOf(tx, c.firmId, c.leaverId)]);
    const rotations = await tx.$queryRaw<{ n: number }[]>`select count(*)::int as n from fo_assignment_rule where firm_id = ${firmScope(c.firmId).firmId}::uuid and ${c.leaverId}::uuid = any(eligible_staff_ids)`;
    const notes = rotations[0]?.n ? [`Taken out of ${rotations[0].n === 1 ? "1 lead-sharing rotation" : `${rotations[0].n} lead-sharing rotations`}`] : [];
    return { kind: "leads", label: "Leads and prospects", count: leads.length + prospects.length,
      first: [...leads.map((l) => `${l.number} ${nameOf(l.person)}`), ...prospects.map((p) => p.number)].slice(0, FIRST), notes };
  },
  async apply(t, c: HandoverContext) {
    const tx = t as Tx, firmId = firmScope(c.firmId).firmId;
    // Rows locked first (an assign or take on them waits, then sees the new owner).
    await tx.$queryRaw`select id from fo_lead where firm_id = ${firmId}::uuid and owner_staff_id = ${c.leaverId}::uuid and state <> 'CLOSED' order by id for update`;
    await tx.$queryRaw`select p.id from fo_prospect p join fo_stage s on s.firm_id = p.firm_id and s.id = p.stage_id where p.firm_id = ${firmId}::uuid and p.owner_staff_id = ${c.leaverId}::uuid and s.kind in ('ACTIVE', 'NURTURE') order by p.id for update of p`;
    const [leads, prospects] = await Promise.all([leadsOf(tx, c.firmId, c.leaverId), prospectsOf(tx, c.firmId, c.leaverId)]);
    if (leads.length) await tx.foLead.updateMany({ where: firmScope(c.firmId, { id: { in: leads.map((l) => l.id) } }), data: { ownerStaffId: c.to } });
    if (prospects.length) await tx.foProspect.updateMany({ where: firmScope(c.firmId, { id: { in: prospects.map((p) => p.id) } }), data: { ownerStaffId: c.to } });
    const line = (entity: "fo_lead" | "fo_prospect", id: string, what: string) => auditEvent.record(tx, { firmId: c.firmId, actor: c.actor, action: `${entity === "fo_lead" ? "fo.lead" : "fo.prospect"}.handover`, entity, entityKey: id,
      summary: c.to ? `${what} handed over to ${c.toName} (its owner ${c.leaverName} was deactivated)` : `${what} put in Unassigned (its owner ${c.leaverName} was deactivated)`,
      detail: { from: c.leaverId, fromName: c.leaverName, to: c.to }, before: { ownerStaffId: c.leaverId }, after: { ownerStaffId: c.to } });
    for (const l of leads) await line("fo_lead", l.id, `Lead ${l.number}`);
    for (const p of prospects) await line("fo_prospect", p.id, `Prospect ${p.number}`);
    // Out of every rotation (AG-1-47 "never given work again"); a rotation left empty takes every eligible person, as before.
    const rules = await tx.$queryRaw<{ id: string; among: string[] }[]>`
      update fo_assignment_rule set eligible_staff_ids = array_remove(eligible_staff_ids, ${c.leaverId}::uuid), updated_by = ${c.actor}, updated_at = now()
       where firm_id = ${firmId}::uuid and ${c.leaverId}::uuid = any(eligible_staff_ids) returning id::text, eligible_staff_ids::text[] as among`;
    for (const r of rules) await auditEvent.record(tx, { firmId: c.firmId, actor: c.actor, action: "fo.assignment_rule.leaver_removed", entity: "fo_assignment_rule", entityKey: r.id,
      summary: `${c.leaverName} taken out of a lead-sharing rotation (deactivated)`, detail: { staffId: c.leaverId, left: r.among.length }, before: null, after: { eligible: r.among.length } });
    return { kind: "leads", moved: c.to ? leads.length + prospects.length : 0, unassigned: c.to ? 0 : leads.length + prospects.length, needs: [] };
  },
};

registerWorkHandover(salesWorkHandover);
