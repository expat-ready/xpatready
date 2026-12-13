// CS-T1 (R1.75 part p3; shape screens/tk-tasks/shape-r175.md p3; concept r2.1 BR-8, BR-12; AG-7-43, AG-7-88, AG-13-62):
// the Unassigned-cases queue and Take it on a case, behind PF-4's guard. The queue: open cases in the reader's case scope
// (case-access.ts) with no current OFFICER (a case with an officer but no reviewer is not in it), for `agent/case:edit`
// or `agent/case:assign`; nearest government deadline first (the earliest due date of the case's open government steps,
// CS-DL3's case_milestone), then the oldest case. Take it (`agent/case:edit`): the caller becomes the case officer, for
// themself only (no body: no one else can be named); the case row is locked, so the first wins and the second reads "<name> already has this case"; one audit
// line in the same transaction. The count on the Tasks badge (case-tasks-host.ts) is the same set.
import { Controller, Get, HttpCode, HttpException, Inject, Injectable, Param, Post, Req } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { caseScope, caseVisibleSql } from "./case-access.ts";
import { Audit, Db } from "./core.ts";
import { cannotBeOfficer } from "../../engine/runtime/team.ts";
import { caseIdOfStaff, firmById } from "./firms.ts";
import { SKIPPED } from "./team-handover.ts";
import { firmScope, notInFirm } from "./platform/firm-scope.ts";
import { forbidden, PermissionKeys, staffOf, type StaffContext } from "./platform/identity/keys.ts";

const EDIT = "agent/case:edit", ASSIGN = "agent/case:assign";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CAP = 200;
const conflict = (detail: string, extra: Record<string, unknown> = {}): never => {
  throw new HttpException({ type: "https://expatready.local/problems/case-conflict", title: "Case not changed", status: 409, detail, ...extra }, 409);
};

export type QueueItem = { id: string; caseNumber: string; client: string; deadline: string | null; openedAt: string; handedFrom?: string };

@Injectable()
export class CaseQueue {
  constructor(@Inject(Db) private readonly db: Db) {}

  /** GET unassigned: at most 200, with the total. */
  async unassigned(s: StaffContext): Promise<{ items: QueueItem[]; total: number }> {
    if (!s.keys.includes(EDIT) && !s.keys.includes(ASSIGN)) forbidden("Only people who can change or assign cases see unassigned cases.");
    const scope = await caseScope(this.db, s);
    // AG1-LEAVER (AG-1-50): "From <name>" when the case's latest ended officer slot is one a leaver's hand-over skipped.
    const rows = await this.db.$queryRaw<{ id: string; case_number: string; client: string | null; due: Date | null; created_at: Date; total: number; from_user: string | null }[]>`
      select c.id::text, c.case_number, cl.display_name as client, d.due, c.created_at, (count(*) over ())::int as total, f.from_user
        from runtime_case c
        left join case_client cl on cl.id = c.client_id
        left join lateral (select case when e.end_reason = ${SKIPPED} then e.user_id end as from_user from case_team_member e
                            where e.case_id = c.id and e.role = 'OFFICER' and e.ended_at is not null order by e.ended_at desc, e.id desc limit 1) f on true
        left join lateral (select min(m.due_on) as due from case_milestone m where m.case_id = c.id and m.cancelled_at is null and m.due_on is not null) d on true
       where c.firm_id = ${scope.firmId}::uuid and c.status = 'OPEN' and ${caseVisibleSql(scope)}
         and not exists (select 1 from case_team_member t where t.case_id = c.id and t.ended_at is null and t.role = 'OFFICER')
       order by d.due asc nulls last, c.created_at asc, c.id
       limit ${CAP}`;
    const names = new Map<string, string>();
    for (const u of new Set(rows.map((r) => r.from_user).filter((x): x is string => !!x))) names.set(u, await this.nameOf(this.db as never, s.firmId, u));
    return { items: rows.map((r) => ({ id: r.id, caseNumber: r.case_number, client: r.client ?? "", deadline: r.due ? r.due.toISOString().slice(0, 10) : null,   // utc-day: due_on is a date column (no time), read back as UTC midnight of that date
      openedAt: r.created_at.toISOString(), ...(r.from_user ? { handedFrom: names.get(r.from_user)! } : {}) })), total: rows[0]?.total ?? 0 };
  }

  /** The name a team row's user id stands for (a staff id or a staff member's actor id), else the id. */
  private async nameOf(tx: Prisma.TransactionClient, firmId: string, userId: string): Promise<string> {
    const p = await tx.platformStaff.findFirst({ where: firmScope(firmId, UUID.test(userId) ? { OR: [{ id: userId.toLowerCase() }, { actorId: userId }] } : { actorId: userId }), select: { displayName: true } });
    return p?.displayName ?? "Someone";
  }

  /** POST take: I become this open case's officer; the first wins (409 naming them); taking my own case again is no conflict. */
  async take(s: StaffContext, caseId: string): Promise<{ caseId: string; officer: { id: string; name: string } }> {
    if (!UUID.test(caseId)) return notInFirm("case");
    const id = caseId.toLowerCase(), scope = await caseScope(this.db, s);
    return this.db.$transaction(async (tx) => {
      const [c] = await tx.$queryRaw<{ workspace_id: string; firm_key: string; status: string; seen: boolean }[]>`
        select c.workspace_id::text, c.firm_key, c.status, ${caseVisibleSql(scope)} as seen from runtime_case c where c.id = ${id}::uuid and c.firm_id = ${scope.firmId}::uuid for update`;
      if (!c || !c.seen) return notInFirm("case");
      if (c.status !== "OPEN") conflict("Only an open case can be taken.", { code: "CLOSED" });
      // Review p3-r1 nit: my own row held (for share) to the end, as Tasks' Take it, so I cannot be deactivated meanwhile.
      const [me] = await tx.$queryRaw<{ actorId: string | null; displayName: string }[]>`
        select actor_id as "actorId", display_name as "displayName" from platform_staff where firm_id = ${firmScope(s.firmId).firmId}::uuid and id = ${s.staffId}::uuid and status = 'ACTIVE' for share`;
      if (!me) return forbidden("Only an active member of the firm can take a case.");
      const mine = [s.staffId, ...(me.actorId ? [me.actorId] : [])];
      const now = await tx.caseTeamMember.findFirst({ where: { caseId: id, role: "OFFICER", endedAt: null }, orderBy: { assignedAt: "asc" } });
      if (now) {
        if (mine.includes(now.userId)) return { caseId: id, officer: { id: s.staffId, name: me.displayName } };
        const name = await this.nameOf(tx, s.firmId, now.userId);
        conflict(`${name} already has this case`, { code: "TAKEN", officer: { name } });
      }
      // #4745 review: one identity for officers. The case team (team.ts: its view, hand-over and changes) knows a firm's
      // people by their case-side user id, so Take it is refused, as addOfficer refuses, to anyone the case's firm cannot
      // hold as an officer. IJ-2: the firm's people are its platform rows (firms.ts), each by their actor id, else their
      // staff id (an invited person), so a firm's own Case officer can take it; a person without the case duty cannot.
      const userId = caseIdOfStaff({ id: s.staffId, actorId: me.actorId });
      const firm = await firmById(tx, s.firmId);
      const why = !firm ? "Your account is not set up as a case officer of this firm yet. Ask your firm's admin." : cannotBeOfficer(firm, userId);
      if (why) return forbidden(why, "NOT_AN_OFFICER");
      await tx.caseTeamMember.create({ data: { workspaceId: c.workspace_id, caseId: id, userId, role: "OFFICER", assignedBy: userId } });
      await new Audit(tx as never).log(c.workspace_id, `staff:${s.staffId}`, "officer_taken", "case", id, `${me.displayName} took case ${id.slice(0, 8)} as its case officer (Unassigned cases)`);
      return { caseId: id, officer: { id: s.staffId, name: me.displayName } };
    });
  }
}

@Controller("api/platform/cases")
export class CaseQueueController {
  constructor(@Inject(CaseQueue) private readonly q: CaseQueue) {}
  // The guard's keys are all-of; the queue's gate is any-of (edit or assign), checked in the service. Every role that holds
  // either also holds agent/case:show (PF-3's seed; tests/check_cst1_queue.ts CST1-2 checks it), so `show` turns no one away.
  @Get("unassigned") @PermissionKeys("agent/case:show")
  unassigned(@Req() r: { platform?: StaffContext }) { return this.q.unassigned(staffOf(r)); }
  // Take it reads no body (#4745, PF-28): the signed-in caller is the only person it can name, so taking a case for
  // someone else cannot be asked; giving a case to someone else is a team change (team.ts).
  @Post(":id/take") @HttpCode(200) @PermissionKeys(EDIT)
  take(@Req() r: { platform?: StaffContext }, @Param("id") id: string) { return this.q.take(staffOf(r), id); }
}
