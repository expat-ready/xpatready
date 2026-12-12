// CP1-PORTAL-SWITCH (R1.62, GJ10; CP-1-30, CP-1-35; AG15-D9 "three switches per case; one firm default for the portal
// switch"; SA-06 v3.20 keys agent/portal:configure-visibility and agent/portal:configure-policy): the file's portal switch.
// * A case's switch is platform_client_case_visibility.portal_on (CP9-1's row, one per case): true or false when staff set
//   it on the case; no row, or null, follows the firm's default (the setting portal.portal_on_default, Sample: off). The
//   default is for new cases (SA-06 v3.20:1400): changing it first saves the old value on every case that followed it.
// * Staff with agent/portal:configure-visibility read and set a case's switch (GET|PUT /api/platform/cases/:caseId/
//   portal-switch); staff with agent/portal:configure-policy read and set the firm's default (GET|PUT /api/platform/
//   portal/default). The platform guard answers 403 without the key; another firm's case or a malformed id is the one 404.
// * Each change writes one audit line in its transaction (a case's on platform_client_case_visibility; the default's
//   through the settings home, PF-3); setting the value it already has writes nothing.
// * `portalOn(db, firmId, caseId)` is the read port CP1-PORTAL-TODO and later portal rows call; the client's own case read
//   (GET /api/portal/cases/:id) carries it as `portalOn`. Messaging and firm-produced-documents switches are later rows.
import { Body, Controller, Get, Inject, Injectable, Param, Put, Req } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { Db } from "../../core.ts";
import { auditEvent } from "../audit/audit-event.ts";
import { firmScope, notInFirm, withFirm } from "../firm-scope.ts";
import { parseInput, strict } from "../http/input.ts";
import { actorWord, platformAuditWorkspaceId } from "../identity/audit.ts";
import { PermissionKeys, staffOf, type StaffContext } from "../identity/keys.ts";
import { readSetting, registerSetting, writeSetting } from "../settings.ts";

export const VISIBILITY_KEY = "agent/portal:configure-visibility", POLICY_KEY = "agent/portal:configure-policy";
/** AG15-D9: the firm's default for the portal switch on its cases. Sample default off (CP9-1: "no row reads as every
 *  switch off"); the firm changes it. */
export const PORTAL_ON_DEFAULT = registerSetting({
  key: "portal.portal_on_default", ownerModule: "platform", changePermission: POLICY_KEY,
  description: "The client portal switch for a case staff have not set (AG15-D9): on shows the case's items to its client in the portal. Sample default off.",
  schema: z.boolean(), default: false,
});

type Reader = Prisma.TransactionClient | Db;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const Switch = strict({ on: z.boolean() });
export type PortalSwitchView = { caseId: string; portalOn: boolean; setOnCase: boolean; firmDefault: boolean };

/** The read port: whether the case's items show in its client's portal (the case's own value, else the firm's default).
 *  Runs in the caller's firm (the walls); the case must already be known to be the firm's own. */
export async function portalOn(db: Reader, firmId: string, caseId: string): Promise<boolean> {
  return (await switchOf(db, firmId, caseId)).portalOn;
}

async function switchOf(db: Reader, firmId: string, caseId: string): Promise<PortalSwitchView> {
  const row = await db.platClientCaseVisibility.findFirst({ where: firmScope(firmId, { caseId }), select: { portalOn: true } });
  const firmDefault = await readSetting<boolean>(db, firmId, PORTAL_ON_DEFAULT.key);
  const own = row?.portalOn ?? null;
  return { caseId, portalOn: own ?? firmDefault, setOnCase: own !== null, firmDefault };
}

@Injectable()
export class PortalSwitch {
  constructor(@Inject(Db) private readonly db: Db) {}

  /** The read port, as an injectable (CP1-PORTAL-TODO). */
  isOn(firmId: string, caseId: string) { return withFirm(firmId, () => portalOn(this.db, firmId, caseId)); }

  /** GET (agent/portal:configure-visibility): the case's switch, whether staff set it on the case, and the firm's default. */
  async read(ctx: StaffContext, caseId: string) {
    return withFirm(ctx.firmId, async () => switchOf(this.db, ctx.firmId, await this.ownCase(this.db, ctx, caseId)));
  }

  /** PUT { on } (agent/portal:configure-visibility): staff set the case's switch; one audit line when it changes. */
  async set(ctx: StaffContext, caseId: string, input: unknown) {
    // PF-28's order: a malformed id is the one 404 before the body is read; then the body (422); then the case (404).
    if (typeof caseId !== "string" || !UUID.test(caseId)) return notInFirm("case");
    const { on } = parseInput(Switch, input);
    const id = await withFirm(ctx.firmId, () => this.ownCase(this.db, ctx, caseId));
    return withFirm(ctx.firmId, () => this.db.$transaction(async (tx) => {
      // One row per case (CP9-1's unique key): made first if missing (null: still the firm's default), then locked, so two
      // requests on the same case run one after the other and each change writes its one line.
      const by = actorWord(ctx.staffId);
      await tx.$executeRaw`insert into platform_client_case_visibility (id, firm_id, case_id, updated_by) values (${randomUUID()}::uuid, ${ctx.firmId}::uuid, ${id}::uuid, ${by})
        on conflict (firm_id, case_id) do nothing`;
      const [row] = await tx.$queryRaw<{ id: string; portal_on: boolean | null }[]>`select id::text, portal_on from platform_client_case_visibility
        where firm_id = ${ctx.firmId}::uuid and case_id = ${id}::uuid for update`;
      const before = row.portal_on;
      if (before !== on) {
        await tx.platClientCaseVisibility.update({ where: { id: row.id }, data: { portalOn: on, updatedBy: by, updatedAt: new Date() } });
        await auditEvent.record(tx, { firmId: ctx.firmId, actor: by, action: on ? "platform.portal.switched_on" : "platform.portal.switched_off",
          entity: "platform_client_case_visibility", entityKey: row.id, caseId: id, summary: on ? "the client portal was switched on for a case" : "the client portal was switched off for a case",
          detail: { caseId: id }, before: { portalOn: before }, after: { portalOn: on } });
      }
      return switchOf(tx, ctx.firmId, id);
    }));
  }

  /** GET (agent/portal:configure-policy): the firm's default. */
  async readDefault(ctx: StaffContext) {
    return withFirm(ctx.firmId, async () => ({ on: await readSetting<boolean>(this.db, ctx.firmId, PORTAL_ON_DEFAULT.key) }));
  }

  /** PUT { on } (agent/portal:configure-policy): the firm's default, for new cases only (SA-06 v3.20:1400 "the firm's
   *  default for the portal switch on new cases"; AG15-D9 "New cases: …"). In one transaction: every case that so far
   *  followed the default keeps the value it had (saved on the case, one line saying how many), then the setting changes
   *  (the settings home's one line). A case opened afterwards has no value of its own and follows the new default. */
  async setDefault(ctx: StaffContext, input: unknown) {
    const { on } = parseInput(Switch, input);
    return withFirm(ctx.firmId, () => this.db.$transaction(async (tx) => {
      // One default change per firm at a time (a transaction lock: the setting may have no row to lock yet), so two clicks at
      // once write one change and no "saved unchanged" line (break F1).
      await tx.$executeRaw`select pg_advisory_xact_lock(hashtextextended(${`cp1-portal-default:${ctx.firmId}`}, 0))`;
      const old = await readSetting<boolean>(tx, ctx.firmId, PORTAL_ON_DEFAULT.key);
      if (old === on) return { on };
      const by = actorWord(ctx.staffId);
      const made = await tx.$executeRaw`insert into platform_client_case_visibility (id, firm_id, case_id, portal_on, updated_by)
        select gen_random_uuid(), r.firm_id, r.id, ${old}, ${by} from runtime_case r where r.firm_id = ${ctx.firmId}::uuid
        on conflict (firm_id, case_id) do nothing`;
      const kept = await tx.$executeRaw`update platform_client_case_visibility set portal_on = ${old}, updated_by = ${by}, updated_at = now()
        where firm_id = ${ctx.firmId}::uuid and portal_on is null`;
      if (made + kept > 0) await auditEvent.record(tx, { firmId: ctx.firmId, actor: by, action: "platform.portal.default_kept_on_cases", entity: "platform_client_case_visibility",
        entityKey: `${ctx.firmId}:portal.portal_on_default`, summary: `the firm's portal default changed for new cases; ${made + kept} existing case(s) kept their portal switch ${old ? "on" : "off"}`,
        detail: { cases: made + kept }, before: null, after: { portalOn: old } });
      await writeSetting(tx, { firmId: ctx.firmId, key: PORTAL_ON_DEFAULT.key, value: on, by, workspaceId: await platformAuditWorkspaceId(tx) });
      return { on };
    }));
  }

  /** The firm's own case; another firm's, an unknown or a malformed id is the one 404. */
  private async ownCase(db: Reader, ctx: StaffContext, caseId: string): Promise<string> {
    if (typeof caseId !== "string" || !UUID.test(caseId)) return notInFirm("case");
    const c = await db.case.findFirst({ where: { id: caseId.toLowerCase(), firmId: ctx.firmId }, select: { id: true } });
    return c?.id ?? notInFirm("case");
  }
}

type R = { platform?: StaffContext };

@Controller("api/platform")
export class PortalSwitchController {
  constructor(@Inject(PortalSwitch) private readonly svc: PortalSwitch) {}

  @Get("cases/:caseId/portal-switch") @PermissionKeys(VISIBILITY_KEY)
  read(@Req() r: R, @Param("caseId") id: string) { return this.svc.read(staffOf(r), id); }

  @Put("cases/:caseId/portal-switch") @PermissionKeys(VISIBILITY_KEY)
  set(@Req() r: R, @Param("caseId") id: string, @Body() b: unknown) { return this.svc.set(staffOf(r), id, b); }

  @Get("portal/default") @PermissionKeys(POLICY_KEY)
  readDefault(@Req() r: R) { return this.svc.readDefault(staffOf(r)); }

  @Put("portal/default") @PermissionKeys(POLICY_KEY)
  setDefault(@Req() r: R, @Body() b: unknown) { return this.svc.setDefault(staffOf(r), b); }
}
