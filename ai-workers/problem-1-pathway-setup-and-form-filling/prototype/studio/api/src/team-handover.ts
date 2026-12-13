// AG1-LEAVER (R1.75; AG-1-48, AG-1-50; AG01-8; P-967): the case side's part of a leaver's hand-over
// (ports/work-handover.ts), beside the case team's rules (engine/runtime/team.ts). Open work: the firm's OPEN cases where
// the leaver holds a current team slot (case_team_member, ended_at null; their case-side id, firms.ts caseIdOfStaff).
//   * Case officer → the chosen person (if they may be one and are not already); skipped → the slot ends, so a case with
//     no other officer is in the Unassigned cases queue, tagged "From <name>" (the ended row's reason, SKIPPED below).
//   * Lead representative → the chosen person only if licensed (cannotRepresent), else the firm's default lead
//     representative (AG1-LICENCE), else the slot stays and the case reads "Needs a lead representative" (AG1-LICENCE's
//     own readiness line, "The representative of record has left the firm: choose a new one."). A new representative
//     asks for a new IMM 5476, as a change by hand.
// Closed cases keep their team (history). One audit line per case changed, through the case-side Audit.
import { Prisma } from "@prisma/client";
import { cannotBeOfficer, cannotRepresent } from "../../engine/runtime/team.ts";
import { registerWorkHandover, type HandoverContext, type HandoverResult, type WorkHandoverPort } from "../../ports/work-handover.ts";
import { Audit } from "./core.ts";
import { caseIdOfStaff, firmById } from "./firms.ts";
import { firmScope } from "./platform/firm-scope.ts";

type Tx = Prisma.TransactionClient;
/** The ended officer row's reason when the hand-over skipped it: the Unassigned queue reads it for "From <name>". */
export const SKIPPED = "Deactivated: left unassigned";
export const HANDED = "Deactivated: handed over";
export const NEEDS_REPRESENTATIVE = "Needs a lead representative";

async function caseIdOf(tx: Tx, firmId: string, staffId: string): Promise<string | null> {
  const s = await tx.platformStaff.findFirst({ where: firmScope(firmId, { id: staffId }), select: { id: true, actorId: true } });
  return s ? caseIdOfStaff(s) : null;
}
type Slot = { id: string; case_id: string; workspace_id: string; role: string; case_number: string };
const slotsOf = (tx: Tx, firmId: string, who: string, lock: boolean) => tx.$queryRaw<Slot[]>`
  select t.id::text, t.case_id::text, t.workspace_id::text, t.role, c.case_number from case_team_member t join runtime_case c on c.id = t.case_id
   where c.firm_id = ${firmScope(firmId).firmId}::uuid and c.status = 'OPEN' and t.ended_at is null and t.user_id = ${who}
   order by c.case_number, t.role ${lock ? Prisma.sql`for update of t, c` : Prisma.empty}`;

export const caseTeamWorkHandover: WorkHandoverPort = {
  kind: "cases",
  keys: ["agent/case:edit"],
  async open(db, c) {
    const tx = db as Tx, who = await caseIdOf(tx, c.firmId, c.leaverId);
    const slots = who ? await slotsOf(tx, c.firmId, who, false) : [];
    const cases = [...new Set(slots.map((s) => s.case_number))];
    const reps = slots.filter((s) => s.role === "LEAD_REPRESENTATIVE").length;
    return { kind: "cases", label: "Cases (their team slots)", count: cases.length, first: [],   // counted, never named (review I2): the reader may not open every case
      notes: reps ? [`Lead representative on ${reps === 1 ? "1 case" : `${reps} cases`}: only a licensed person takes it, else the firm's default lead representative`] : [] };
  },
  async sharedCases(db, c) {
    const tx = db as Tx, who = await caseIdOf(tx, c.firmId, c.leaverId), out = new Map<string, number>();
    if (!who) return out;
    const rows = await tx.$queryRaw<{ user_id: string; n: number }[]>`
      select o.user_id, count(distinct o.case_id)::int as n from case_team_member o
        join runtime_case c on c.id = o.case_id and c.status = 'OPEN' and c.firm_id = ${firmScope(c.firmId).firmId}::uuid
       where o.ended_at is null and o.user_id <> ${who}
         and exists (select 1 from case_team_member t where t.case_id = o.case_id and t.ended_at is null and t.user_id = ${who})
       group by o.user_id`;
    // The team names people by their case-side id: back to staff ids.
    const staff = await tx.platformStaff.findMany({ where: firmScope(c.firmId), select: { id: true, actorId: true } });
    for (const r of rows) { const s = staff.find((x) => caseIdOfStaff(x) === r.user_id); if (s) out.set(s.id, r.n); }
    return out;
  },
  async apply(t, c: HandoverContext): Promise<HandoverResult> {
    const tx = t as Tx, who = await caseIdOf(tx, c.firmId, c.leaverId);
    if (!who) return { kind: "cases", moved: 0, unassigned: 0, needs: [] };
    const slots = await slotsOf(tx, c.firmId, who, true);
    if (!slots.length) return { kind: "cases", moved: 0, unassigned: 0, needs: [] };
    const firm = await firmById(tx, c.firmId);
    if (!firm) throw new Error("the leaver's firm is not readable");
    const to = c.to ? await caseIdOf(tx, c.firmId, c.to) : null;
    const nameOf = (id: string) => firm.users.find((u) => u.id === id)?.name ?? id;
    const repTo = to && !cannotRepresent(firm, to) ? to : firm.defaultRepresentative && firm.defaultRepresentative !== who && !cannotRepresent(firm, firm.defaultRepresentative) ? firm.defaultRepresentative : null;
    const officerTo = to && !cannotBeOfficer(firm, to) ? to : null;
    const at = new Date(), needs: HandoverResult["needs"] = [], moved = new Set<string>(), unassigned = new Set<string>();
    const audit = new Audit(tx as never);
    for (const s of slots) {
      const role = s.role === "LEAD_REPRESENTATIVE" ? "LEAD_REPRESENTATIVE" : "OFFICER";
      const next = role === "OFFICER" ? officerTo : repTo;
      if (role === "LEAD_REPRESENTATIVE" && !next) { needs.push({ id: s.case_id, label: s.case_number, why: NEEDS_REPRESENTATIVE }); continue; }
      await tx.caseTeamMember.update({ where: { id: s.id }, data: { endedAt: at, endedBy: c.actor, endReason: next ? HANDED : SKIPPED } });
      if (next) {
        const has = await tx.caseTeamMember.findFirst({ where: { caseId: s.case_id, userId: next, role, endedAt: null }, select: { id: true } });
        if (!has) await tx.caseTeamMember.create({ data: { workspaceId: s.workspace_id, caseId: s.case_id, userId: next, role, assignedBy: c.actor, assignedAt: at } });
        moved.add(s.case_id);
      } else unassigned.add(s.case_id);
      const what = role === "OFFICER" ? "case officer" : "representative of record";
      await audit.log(s.workspace_id, c.actor, role === "OFFICER" ? "officer_handed_over" : "representative_changed", "case", s.case_id,
        next ? `${c.leaverName} (deactivated) handed case ${s.case_number} to ${nameOf(next)} as ${what}${role === "LEAD_REPRESENTATIVE" ? "; a new IMM 5476 is needed" : ""}`
          : `${c.leaverName} (deactivated) taken off case ${s.case_number} as ${what}; the case is in Unassigned`);
    }
    return { kind: "cases", moved: moved.size, unassigned: [...unassigned].filter((id) => !moved.has(id)).length, needs };
  },
};

registerWorkHandover(caseTeamWorkHandover);
