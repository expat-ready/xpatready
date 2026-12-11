// Firm, users and case team (C6.11, M3-11, BR-20; stand-ins SI-9 and SI-15). IJ-2: a firm and its people are its platform
// rows (firms.ts: sign-up, invitations, licence records; the Sample firms by the Local seed); the firm admin's only action is to
// assign and reassign a case's team, with history. One representative of record per case (the database refuses a
// second, migration 20261101130000_c611_case_team); a new representative asks for a new IMM 5476 (BR-12). Staff of
// one firm reach none of another firm's cases. Audit lines name people by their Sample user id, never by a typed value.
import { Body, Controller, Get, Headers, HttpCode, HttpException, HttpStatus, Inject, Injectable, Param, Post, Put } from "@nestjs/common";
import { z } from "zod";
import { AddCaseOfficer, ChangeRepresentative, EndCaseOfficer } from "../../contracts/runtime.ts";
import { problemFromZod } from "../../contracts/programs.ts";
import { cannotAssign, cannotBeOfficer, cannotRepresent, current, imm5476, representativeFacts, representativeOf, userIn, type Firm, type Member, type TeamRole } from "../../engine/runtime/team.ts";
import { actorOf, Audit, CaseRead, Db, fail, type Actor } from "./core.ts";
import { firmByKey, firmOfActor, STAND_IN } from "./firms.ts";
import { Runtime } from "./runtime.ts";

type H = string | undefined;
const short = (id: string) => id.slice(0, 8);
function parse<S extends z.ZodType>(schema: S, input: unknown): z.infer<S> {
  const r = schema.safeParse(input ?? {});
  if (!r.success) throw new HttpException(problemFromZod(r.error), HttpStatus.BAD_REQUEST);
  return r.data;
}
const refused = (detail: string, status = HttpStatus.CONFLICT): never => { throw new HttpException({ type: "https://expatready.local/problems/not-possible", title: "Not possible now", status, detail }, status); };
const fieldError = (field: string, message: string): never => { throw new HttpException({ type: "https://expatready.local/problems/validation", title: "Some details need fixing", status: 422, detail: message, errors: [{ field, message }] }, HttpStatus.UNPROCESSABLE_ENTITY); };
/** CS-T1 part p3 (AG-7-43; shape p3): a case officer's open cases to a colleague. `preview: true` counts and changes
 *  nothing; the move must carry the count the preview showed (`expected`), and a different count now moves none. */
const HandOver = z.strictObject({ from: z.string().min(1).max(200), to: z.string().min(1).max(200), reason: z.string().trim().min(1, "Give a reason for the hand-over").max(500), preview: z.boolean().optional(), expected: z.number().int().min(0).optional() });   // required to move (the preview's count), checked in handOver
const unique = (e: unknown) => (e as { code?: string }).code === "P2002";
const person = (firm: Firm, id: string) => { const u = userIn(firm, id); return { id, name: u?.name ?? id, licence: u?.licence ?? null }; };

@Injectable()
export class Team {
  constructor(@Inject(Db) private readonly db: Db, @Inject(Runtime) private readonly runtime: Runtime, @Inject(Audit) private readonly audit: Audit) {}

  /** The acting staff member's firm and its users (what "Open a case" offers). */
  async firm(actor: Actor) {
    const f = await firmOfActor(this.db, actor);
    if (!f) fail(`${actor.name} (simulated) is not staff of a firm.`, HttpStatus.FORBIDDEN);
    // IJ-1 (breaker M1): a signed-in staff member the firm's people do not list is themselves, with their duties from
    // keys; never a 500. IJ-2: the firm's people are its platform rows, so an invited person is listed (by staff id).
    const you = userIn(f!, actor.id) ?? { id: actor.id, duties: [...actor.duties] };
    return { key: f!.key, name: f!.name, solo: f!.solo, default_representative: f!.defaultRepresentative ?? null, stand_in: STAND_IN, you: { id: you.id, duties: you.duties },
      // IJ-2 (breaker m4): a person who left stays listed (`left`), so a page naming them by id still reads their name; they
      // hold no duty and no licence, so they are never offered (may_represent and may_be_officer are false).
      users: f!.users.map((u) => ({ id: u.id, name: u.name, duties: u.duties, licence: u.licence, may_represent: !cannotRepresent(f!, u.id), may_be_officer: !cannotBeOfficer(f!, u.id), ...(u.left ? { left: true } : {}) })) };
  }

  private async members(caseId: string): Promise<Member[]> {
    return (await this.db.caseTeamMember.findMany({ where: { caseId }, orderBy: [{ assignedAt: "asc" }, { role: "asc" }, { userId: "asc" }] })).map((m) => ({ ...m, role: m.role as TeamRole }));
  }

  /** The case team now, its history and IMM 5476's representative part. Staff of the case's firm only. */
  async team(actor: Actor, caseId: string) {
    const c = await this.runtime.reach(actor, caseId, "officer");
    const firm = (await firmByKey(this.db, c.firmKey))!;
    const all = await this.members(caseId), now = current(all), rep = representativeOf(all);
    const you = userIn(firm, actor.id);
    return {
      firm: { key: firm.key, name: firm.name, solo: firm.solo }, stand_in: STAND_IN,
      representative: rep ? { ...person(firm, rep.userId), since: rep.assignedAt } : null,
      officers: now.filter((m) => m.role === "OFFICER").map((m) => ({ ...person(firm, m.userId), since: m.assignedAt })),
      history: [...all].reverse().map((m) => ({ user: person(firm, m.userId).name, user_id: m.userId, role: m.role, assigned_by: person(firm, m.assignedBy).name, assigned_at: m.assignedAt, ended_at: m.endedAt, ended_by: m.endedBy ? person(firm, m.endedBy).name : null, reason: m.endReason })),
      imm5476: { facts: representativeFacts(firm, all), ...imm5476(all) },
      may_assign: !!you && !cannotAssign(firm, actor.id),
    };
  }

  /** The firm admin names a new representative of record. The earlier one's row ends with the reason (history kept); the
   *  case row is locked so two changes at once happen one after the other. */
  async changeRepresentative(actor: Actor, caseId: string, body: unknown) {
    const c = await this.runtime.reach(actor, caseId, "officer");
    const firm = (await firmByKey(this.db, c.firmKey))!;
    const no = cannotAssign(firm, actor.id); if (no) fail(no, HttpStatus.FORBIDDEN);
    const b = parse(ChangeRepresentative, body);
    const why = cannotRepresent(firm, b.userId); if (why) fieldError("userId", why);
    let earlier: string | null = null;
    try {
      await this.db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM runtime_case WHERE id = ${caseId}::uuid FOR UPDATE`;
        const rep = await tx.caseTeamMember.findFirst({ where: { caseId, role: "LEAD_REPRESENTATIVE", endedAt: null } });
        if (b.expectedRepresentative !== undefined && (rep?.userId ?? null) !== b.expectedRepresentative) refused("Someone changed the representative of record meanwhile; nothing changed. Look at the case team again.");
        if (rep?.userId === b.userId) refused(`${person(firm, b.userId).name} is already the representative of record; nothing changed.`);
        const at = new Date();
        if (rep) { earlier = rep.userId; await tx.caseTeamMember.update({ where: { id: rep.id }, data: { endedAt: at, endedBy: actor.id, endReason: b.reason } }); }
        await tx.caseTeamMember.create({ data: { workspaceId: c.workspaceId, caseId, userId: b.userId, role: "LEAD_REPRESENTATIVE", assignedBy: actor.id, assignedAt: at } });
      });
    } catch (e) { if (unique(e)) refused("The representative of record changed at the same moment; nothing changed. Reload and try again."); throw e; }
    await this.audit.log(c.workspaceId, actor.id, "representative_changed", "case", caseId, `${actor.name} made ${person(firm, b.userId).name} the representative of record on case ${short(caseId)}${earlier ? ` (was ${person(firm, earlier).name}); a new IMM 5476 is needed` : ""}`);
    return this.team(actor, caseId);
  }

  async addOfficer(actor: Actor, caseId: string, body: unknown) {
    const c = await this.runtime.reach(actor, caseId, "officer");
    const firm = (await firmByKey(this.db, c.firmKey))!;
    const no = cannotAssign(firm, actor.id); if (no) fail(no, HttpStatus.FORBIDDEN);
    const b = parse(AddCaseOfficer, body);
    const why = cannotBeOfficer(firm, b.userId); if (why) fieldError("userId", why);
    // CS-T1 part p3 (#4745 review): the case row is locked first, as Take it and the hand-over lock it, so an officer added
    // while a hand-over runs waits for it instead of slipping past its set of cases.
    try { await this.db.$transaction(async (tx) => { await tx.$queryRaw`SELECT id FROM runtime_case WHERE id = ${caseId}::uuid FOR UPDATE`; await tx.caseTeamMember.create({ data: { workspaceId: c.workspaceId, caseId, userId: b.userId, role: "OFFICER", assignedBy: actor.id } }); }); }
    catch (e) { if (unique(e)) refused(`${person(firm, b.userId).name} is already a case officer on this case; nothing changed.`); throw e; }
    await this.audit.log(c.workspaceId, actor.id, "officer_assigned", "case", caseId, `${actor.name} assigned ${person(firm, b.userId).name} as case officer on case ${short(caseId)}`);
    return this.team(actor, caseId);
  }

  async endOfficer(actor: Actor, caseId: string, userId: string, body: unknown) {
    const c = await this.runtime.reach(actor, caseId, "officer");
    const firm = (await firmByKey(this.db, c.firmKey))!;
    const no = cannotAssign(firm, actor.id); if (no) fail(no, HttpStatus.FORBIDDEN);
    const b = parse(EndCaseOfficer, body);
    const n = await this.db.caseTeamMember.updateMany({ where: { caseId, userId, role: "OFFICER", endedAt: null }, data: { endedAt: new Date(), endedBy: actor.id, endReason: b.reason } });
    if (n.count !== 1) refused("That person is not a case officer on this case now; nothing changed.", HttpStatus.NOT_FOUND);
    await this.audit.log(c.workspaceId, actor.id, "officer_ended", "case", caseId, `${actor.name} took ${person(firm, userId).name} off case ${short(caseId)} as case officer`);
    return this.team(actor, caseId);
  }
  /** POST team/hand-over (CS-T1 part p3): the firm admin moves every OPEN case where `from` is a current case officer
   *  to `to`, in one transaction (closed cases keep their team; the representative of record is never moved: a new one
   *  needs a new IMM 5476). Each moved case ends `from`'s row with the reason, adds `to`'s (unless already an officer)
   *  and writes one audit line. The cases are locked first, so a Take it or a team change waits. */
  async handOver(actor: Actor, body: unknown) {
    const f = await firmOfActor(this.db, actor);
    if (!f) return fail(`${actor.name} (simulated) is not staff of a firm.`, HttpStatus.FORBIDDEN);
    const no = cannotAssign(f, actor.id); if (no) fail(no, HttpStatus.FORBIDDEN);
    const b = parse(HandOver, body);
    if (!userIn(f, b.from)) fieldError("from", "Choose a member of your firm.");
    if (b.from === b.to) fieldError("to", "Choose someone other than the person handing over.");
    const why = cannotBeOfficer(f, b.to); if (why) fieldError("to", why);
    const where = { firmKey: f.key, team: { some: { role: "OFFICER", endedAt: null, userId: b.from } } };
    if (b.preview) {
      const [open, closed] = await Promise.all([this.db.case.count({ where: { ...where, status: "OPEN" } }), this.db.case.count({ where: { ...where, status: { not: "OPEN" } } })]);
      return { preview: true, open, kept: closed, from: person(f, b.from), to: person(f, b.to) };
    }
    if (b.expected === undefined) fieldError("expected", "Preview first, then send the number of open cases the preview showed.");
    const moved = await this.db.$transaction(async (tx) => {
      // The cases are locked first (Take it, addOfficer and team changes wait), but the moved set is the officer rows this
      // update actually ends (#4745 review p3-r1 I1): a second hand-over that waited on the locks finds them ended and moves
      // nothing, so no case gets a second officer and no audit line is written for a case it did not move.
      await tx.$queryRaw`select c.id from runtime_case c where c.firm_key = ${f.key} and c.status = 'OPEN'
           and exists (select 1 from case_team_member t where t.case_id = c.id and t.role = 'OFFICER' and t.ended_at is null and t.user_id = ${b.from})
         order by c.id for update`;
      const at = new Date();
      const ids = await tx.$queryRaw<{ id: string; workspace_id: string }[]>`
        update case_team_member t set ended_at = ${at}, ended_by = ${actor.id}, end_reason = ${b.reason}
          from runtime_case c where c.id = t.case_id and c.firm_key = ${f.key} and c.status = 'OPEN'
           and t.role = 'OFFICER' and t.ended_at is null and t.user_id = ${b.from}
        returning t.case_id::text as id, t.workspace_id::text as workspace_id`;
      if (b.expected !== ids.length) refused(`The number of open cases changed (now ${ids.length}); nothing moved. Look at the preview again.`);
      // #4745 review (no N+1): the new officer rows added in one insert; one audit line per case.
      if (ids.length) {
        const already = new Set((await tx.caseTeamMember.findMany({ where: { caseId: { in: ids.map((c) => c.id) }, userId: b.to, role: "OFFICER", endedAt: null }, select: { caseId: true } })).map((m) => m.caseId));
        await tx.caseTeamMember.createMany({ data: ids.filter((c) => !already.has(c.id)).map((c) => ({ workspaceId: c.workspace_id, caseId: c.id, userId: b.to, role: "OFFICER", assignedBy: actor.id, assignedAt: at })) });
      }
      for (const c of ids) await new Audit(tx as never).log(c.workspace_id, actor.id, "officer_handed_over", "case", c.id, `${actor.name} handed case ${short(c.id)} from ${person(f, b.from).name} to ${person(f, b.to).name} as case officer`);
      return ids.map((c) => c.id);
    });
    return { moved: moved.length, cases: moved, from: person(f, b.from), to: person(f, b.to) };
  }
}

@CaseRead()
@Controller("api/runtime")
export class TeamController {
  constructor(@Inject(Team) private readonly t: Team) {}
  @Get("firm") firm(@Headers("x-actor") a: H) { return this.t.firm(actorOf(a)); }
  @Get("cases/:id/team") team(@Headers("x-actor") a: H, @Param("id") id: string) { return this.t.team(actorOf(a), id); }
  @Put("cases/:id/team/representative") rep(@Headers("x-actor") a: H, @Param("id") id: string, @Body() b: unknown) { return this.t.changeRepresentative(actorOf(a), id, b); }
  @Post("cases/:id/team/officers") add(@Headers("x-actor") a: H, @Param("id") id: string, @Body() b: unknown) { return this.t.addOfficer(actorOf(a), id, b); }
  @Post("team/hand-over") @HttpCode(200) handOver(@Headers("x-actor") a: H, @Body() b: unknown) { return this.t.handOver(actorOf(a), b); }
  @Post("cases/:id/team/officers/:user/end") end(@Headers("x-actor") a: H, @Param("id") id: string, @Param("user") u: string, @Body() b: unknown) { return this.t.endOfficer(actorOf(a), id, u, b); }
}
