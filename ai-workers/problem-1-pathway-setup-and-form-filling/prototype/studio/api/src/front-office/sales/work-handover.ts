// AG1-LEAVER (R1.75; AG-1-48, AG-1-50; P-967): the sales module's part of a leaver's hand-over (ports/work-handover.ts).
// Open work: the leads they own that are not closed and the prospects they own whose stage is not won or lost
// (owner_staff_id, front-office-sales.prisma). Handed to a person: each owner becomes that person. Skipped: each owner
// becomes empty, so the lead is in the Unassigned leads list, tagged "From <name>" (platform/identity/handed-from.ts,
// the audit line's `fromName`). Either way the leaver leaves every round-robin rotation (fo_assignment_rule.eligible_staff_ids): no new
// lead is ever turned to them. A rotation of the leaver alone is never emptied (an empty list reads "every eligible person",
// break F1): handed to a person, that person takes their place; skipped, the leaver stays in it, inactive, so it places
// nobody (Unassigned, as before), and the hand-over names it as needing people. One audit line per record; no notice (the new owner sees them in Mine).
import type { Prisma } from "@prisma/client";
import { registerWorkHandover, type HandoverContext, type WorkHandoverPort } from "../../../../ports/work-handover.ts";
import { auditEvent } from "../../platform/audit/audit-event.ts";
import { firmScope } from "../../platform/firm-scope.ts";
import { eligible } from "../assignment/place.ts";

type Tx = Prisma.TransactionClient;

const leadsOf = (tx: Tx, firmId: string, leaverId: string) => tx.foLead.findMany({ where: firmScope(firmId, { ownerStaffId: leaverId, state: { not: "CLOSED" as const } }),
  orderBy: [{ arrivedAt: "asc" }, { id: "asc" }], select: { id: true, number: true } });
const prospectsOf = (tx: Tx, firmId: string, leaverId: string) => tx.foProspect.findMany({ where: firmScope(firmId, { ownerStaffId: leaverId, stage: { kind: { in: ["ACTIVE", "NURTURE"] as ("ACTIVE" | "NURTURE")[] } } }),
  orderBy: [{ createdAt: "asc" }, { id: "asc" }], select: { id: true, number: true } });

export const salesWorkHandover: WorkHandoverPort = {
  kind: "leads",
  keys: ["agent/prospect:edit"],
  async open(db, c) {
    const tx = db as Tx;
    const [leads, prospects] = await Promise.all([leadsOf(tx, c.firmId, c.leaverId), prospectsOf(tx, c.firmId, c.leaverId)]);
    const rotations = await tx.$queryRaw<{ n: number; alone: number }[]>`select count(*)::int as n, count(*) filter (where cardinality(eligible_staff_ids) = 1)::int as alone from fo_assignment_rule where firm_id = ${firmScope(c.firmId).firmId}::uuid and ${c.leaverId}::uuid = any(eligible_staff_ids)`;
    const r = rotations[0] ?? { n: 0, alone: 0 }, shared = r.n - r.alone;
    const notes = [...(shared ? [`Taken out of ${shared === 1 ? "1 lead-sharing rotation" : `${shared} lead-sharing rotations`}`] : []),
      ...(r.alone ? [`Only person in ${r.alone === 1 ? "1 lead-sharing rotation" : `${r.alone} lead-sharing rotations`}: the new owner takes their place; skipped, it places no one`] : [])];
    return { kind: "leads", label: "Leads and prospects", count: leads.length + prospects.length,
      first: [], notes };   // counted, never named (review I2): the reader may not see every lead (the firm's own-versus-all rule)
  },
  async apply(t, c: HandoverContext) {
    const tx = t as Tx, firmId = firmScope(c.firmId).firmId;
    // Rows locked first (an assign or take on them waits, then sees the new owner).
    await tx.$queryRaw`select id from fo_lead where firm_id = ${firmId}::uuid and owner_staff_id = ${c.leaverId}::uuid and state <> 'CLOSED' order by id for update`;
    await tx.$queryRaw`select p.id from fo_prospect p join fo_stage s on s.firm_id = p.firm_id and s.id = p.stage_id where p.firm_id = ${firmId}::uuid and p.owner_staff_id = ${c.leaverId}::uuid and s.kind in ('ACTIVE', 'NURTURE') order by p.id for update of p`;
    const [leads, prospects] = await Promise.all([leadsOf(tx, c.firmId, c.leaverId), prospectsOf(tx, c.firmId, c.leaverId)]);
    if (leads.length) await tx.foLead.updateMany({ where: firmScope(c.firmId, { id: { in: leads.map((l) => l.id) } }), data: { ownerStaffId: c.to } });
    if (prospects.length) await tx.foProspect.updateMany({ where: firmScope(c.firmId, { id: { in: prospects.map((p) => p.id) } }), data: { ownerStaffId: c.to } });
    // Literal entities, one write each (the audit sweeps check_case_feed.ts and check_aud_values.ts read only literal entity, before and after).
    const said = (what: string) => c.to ? `${what} handed over to ${c.toName} (its owner ${c.leaverName} was deactivated)` : `${what} put in Unassigned (its owner ${c.leaverName} was deactivated)`;
    const detail = { from: c.leaverId, fromName: c.leaverName, to: c.to };
    for (const l of leads) await auditEvent.record(tx, { firmId: c.firmId, actor: c.actor, action: "fo.lead.handover", entity: "fo_lead", entityKey: l.id, summary: said(`Lead ${l.number}`),
      detail, before: { ownerStaffId: c.leaverId }, after: { ownerStaffId: c.to } });
    for (const p of prospects) await auditEvent.record(tx, { firmId: c.firmId, actor: c.actor, action: "fo.prospect.handover", entity: "fo_prospect", entityKey: p.id, summary: said(`Prospect ${p.number}`),
      detail, before: { ownerStaffId: c.leaverId }, after: { ownerStaffId: c.to } });
    // Out of every rotation (AG-1-47 "never given work again"). Never emptied (break F1: an empty list reads "every
    // eligible person"): a rotation of the leaver alone gets the new owner in their place, or, skipped, keeps the inactive
    // leaver (it places no one: Unassigned, as before) and is named as needing people.
    const rules = await tx.$queryRaw<{ id: string; among: string[] }[]>`
      update fo_assignment_rule set eligible_staff_ids = array_remove(eligible_staff_ids, ${c.leaverId}::uuid), updated_by = ${c.actor}, updated_at = now()
       where firm_id = ${firmId}::uuid and ${c.leaverId}::uuid = any(eligible_staff_ids) and cardinality(eligible_staff_ids) > 1 returning id::text, eligible_staff_ids::text[] as among`;
    for (const r of rules) await auditEvent.record(tx, { firmId: c.firmId, actor: c.actor, action: "fo.assignment_rule.leaver_removed", entity: "fo_assignment_rule", entityKey: r.id,
      summary: `${c.leaverName} taken out of a lead-sharing rotation (deactivated)`, detail: { staffId: c.leaverId, left: r.among.length }, before: null, after: { eligible: r.among.length } });
    // The new owner takes the place only if they can work leads (active, the sales key: the rule's own check; review
    // nit 8, break R2-1); else the rotation is left as when skipped, and named.
    const takes = c.to ? (await eligible(tx, c.firmId, [c.to])).length === 1 : false;
    const alone = takes
      ? await tx.$queryRaw<{ id: string }[]>`update fo_assignment_rule set eligible_staff_ids = array[${c.to}::uuid], updated_by = ${c.actor}, updated_at = now()
         where firm_id = ${firmId}::uuid and eligible_staff_ids = array[${c.leaverId}::uuid] returning id::text`
      : await tx.$queryRaw<{ id: string }[]>`select id::text from fo_assignment_rule where firm_id = ${firmId}::uuid and eligible_staff_ids = array[${c.leaverId}::uuid] order by id`;
    if (takes) for (const r of alone) await auditEvent.record(tx, { firmId: c.firmId, actor: c.actor, action: "fo.assignment_rule.leaver_replaced", entity: "fo_assignment_rule", entityKey: r.id,
      summary: `${c.toName} takes ${c.leaverName}'s place in a lead-sharing rotation (deactivated)`, detail: { from: c.leaverId, to: c.to }, before: null, after: { eligible: 1 } });
    const needs = takes ? [] : alone.map((r) => ({ id: r.id, label: "A lead-sharing rotation", why: c.to ? `${c.toName} cannot work leads, so no one is left in it: choose its people` : "No one left in it: choose its people" }));
    return { kind: "leads", moved: c.to ? leads.length + prospects.length : 0, unassigned: c.to ? 0 : leads.length + prospects.length, needs };
  },
};

registerWorkHandover(salesWorkHandover);
