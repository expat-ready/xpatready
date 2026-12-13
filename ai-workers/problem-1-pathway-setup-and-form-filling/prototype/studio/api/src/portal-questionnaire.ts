// CP1-PORTAL-Q (R1.62; CP-1-45, CP-1-103; CP1-D9; QD-21 A7): the signed-in client's door to their case's family-link
// questionnaire, with no new flow. The family link is the runtime client login of the case (`runtime_case.client_actor_id`,
// the simulated login that answers the questionnaire, x-actor); a portal session (@PortalClient) is let in as that same
// login, after the portal's own checks, and every read and save goes through the runtime's public methods with it, so the
// tabs, the privacy rules (C6.16 BR-7: a private adult is a count only) and the write rules are the family link's own.
//   GET    /api/portal/cases/:id/questionnaire                                  the client's view (the family link's, SQR)
//   PUT    /api/portal/cases/:id/answers/:subject[/:relation]/:field           one answer
//   POST   /api/portal/cases/:id/groups/:subject[/:relation]/rows              a row of a list
//   DELETE /api/portal/cases/:id/groups/:subject[/:relation]/rows/:row         a row taken out
//   PUT    /api/portal/cases/:id/groups/:subject[/:relation]/:group/none-apply "none of these apply"
//   POST   /api/portal/cases/:id/answers/:answer/reconfirm                    "this is right" on what the officer recorded
// Before any of them: the case is the client's own (ClientIdentity.case), its portal switch is on (CP1-PORTAL-SWITCH) and
// it is open. Anything else (another client's or firm's case, a portal-off case, a closed case, a malformed id) is the
// portal's one 404, the same as GET /api/portal/todos/:id. Nothing is minted, stored, emailed or superseded: no token, no
// link (Lead 18 on #6716; #6627 Q1 (b)); an adult's own link and its session are untouched and keep their own door.
import { Body, Controller, Delete, Get, Header, Inject, Injectable, Param, Post, Put, Req } from "@nestjs/common";
import { actorOf, Db, type Actor } from "./core.ts";
import { notInFirm } from "./platform/firm-scope.ts";
import { PortalClient, clientOf, type ClientContext } from "./platform/client-identity/keys.ts";
import { ClientIdentity } from "./platform/client-identity/service.ts";
import { Runtime } from "./runtime.ts";

type R = { portalClient?: ClientContext };

@Injectable()
export class PortalQuestionnaire {
  constructor(@Inject(ClientIdentity) private readonly id: ClientIdentity, @Inject(Db) private readonly db: Db) {}

  /** The case's family-link login, once the case is the client's own, its portal is on and it is open; else the one 404. */
  async familyLogin(c: ClientContext, caseId: string): Promise<{ caseId: string; actor: Actor }> {
    const own = await this.id.case(c, caseId);
    if (!own.portalOn || !own.open) return notInFirm("case");
    // Review N2: only the case's client login is read here; the runtime reads the whole case once, on the call.
    // CS-W3 PROVEN: in a request behind @PortalClient (the client's firm set on it), and named by that firm too.
    const row = await this.db.case.findFirst({ where: { id: own.caseId, firmId: c.firmId }, select: { clientActorId: true } });
    if (!row) return notInFirm("case");
    // Every case's client login is a simulated client (createCase refuses any other); one that is not stays the one 404.
    let actor: Actor;
    try { actor = actorOf(row.clientActorId); } catch { return notInFirm("case"); }
    if (!(actor.duties as readonly string[]).includes("answer")) return notInFirm("case");
    return { caseId: own.caseId, actor };
  }
}

@Controller("api/portal/cases")
export class PortalQuestionnaireController {
  constructor(@Inject(PortalQuestionnaire) private readonly door: PortalQuestionnaire, @Inject(Runtime) private readonly r: Runtime) {}
  private as(req: R, id: string) { return this.door.familyLogin(clientOf(req), id); }

  @Get(":id/questionnaire") @Header("Cache-Control", "no-store") @PortalClient("the family-link questionnaire of one of the client's own open cases whose portal is on; any other id is the one 404")
  async view(@Req() req: R, @Param("id") id: string) { const f = await this.as(req, id); return this.r.questionnaire(f.actor, f.caseId, {}); }

  @Put(":id/answers/:subject/:field") @PortalClient("one answer on the family-link questionnaire of the client's own open case whose portal is on")
  async answer(@Req() req: R, @Param("id") id: string, @Param("subject") s: string, @Param("field") k: string, @Body() b: unknown) { const f = await this.as(req, id); return this.r.putAnswer(f.actor, f.caseId, s, k, b); }
  @Put(":id/answers/:subject/:relation/:field") @PortalClient("one answer about a relative on the family-link questionnaire of the client's own open case whose portal is on")
  async relativeAnswer(@Req() req: R, @Param("id") id: string, @Param("subject") s: string, @Param("relation") rel: string, @Param("field") k: string, @Body() b: unknown) { const f = await this.as(req, id); return this.r.putAnswer(f.actor, f.caseId, `${s}/${rel}`, k, b); }

  @Post(":id/answers/:answer/reconfirm") @PortalClient("\"this is right\" on an answer the case officer recorded, on the family-link questionnaire of the client's own open case whose portal is on")
  async reconfirm(@Req() req: R, @Param("id") id: string, @Param("answer") x: string, @Body() b: unknown) { const f = await this.as(req, id); return this.r.reconfirm(f.actor, f.caseId, x, b); }

  @Post(":id/groups/:subject/rows") @PortalClient("a row of a list on the family-link questionnaire of the client's own open case whose portal is on")
  async addRow(@Req() req: R, @Param("id") id: string, @Param("subject") s: string, @Body() b: unknown) { const f = await this.as(req, id); return this.r.addRow(f.actor, f.caseId, s, b); }
  @Post(":id/groups/:subject/:relation/rows") @PortalClient("a row of a relative's list on the family-link questionnaire of the client's own open case whose portal is on")
  async relativeAddRow(@Req() req: R, @Param("id") id: string, @Param("subject") s: string, @Param("relation") rel: string, @Body() b: unknown) { const f = await this.as(req, id); return this.r.addRow(f.actor, f.caseId, `${s}/${rel}`, b); }

  @Delete(":id/groups/:subject/rows/:row") @PortalClient("a row taken out of a list on the family-link questionnaire of the client's own open case whose portal is on")
  async removeRow(@Req() req: R, @Param("id") id: string, @Param("subject") s: string, @Param("row") x: string) { const f = await this.as(req, id); return this.r.removeRow(f.actor, f.caseId, s, x); }
  @Delete(":id/groups/:subject/:relation/rows/:row") @PortalClient("a row taken out of a relative's list on the family-link questionnaire of the client's own open case whose portal is on")
  async relativeRemoveRow(@Req() req: R, @Param("id") id: string, @Param("subject") s: string, @Param("relation") rel: string, @Param("row") x: string) { const f = await this.as(req, id); return this.r.removeRow(f.actor, f.caseId, `${s}/${rel}`, x); }

  @Put(":id/groups/:subject/:group/none-apply") @PortalClient("\"none of these apply\" on the family-link questionnaire of the client's own open case whose portal is on")
  async noneApply(@Req() req: R, @Param("id") id: string, @Param("subject") s: string, @Param("group") g: string, @Body() b: unknown) { const f = await this.as(req, id); return this.r.noneApply(f.actor, f.caseId, s, g, b); }
  @Put(":id/groups/:subject/:relation/:group/none-apply") @PortalClient("\"none of these apply\" for a relative on the family-link questionnaire of the client's own open case whose portal is on")
  async relativeNoneApply(@Req() req: R, @Param("id") id: string, @Param("subject") s: string, @Param("relation") rel: string, @Param("group") g: string, @Body() b: unknown) { const f = await this.as(req, id); return this.r.noneApply(f.actor, f.caseId, `${s}/${rel}`, g, b); }
}
