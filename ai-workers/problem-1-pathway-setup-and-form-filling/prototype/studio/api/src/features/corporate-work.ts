// CORP-HIDE-RETAIL (R1.80; founder P-1121, FILM-2-FIRM): the firm's switch "We also work for employers" (PF-3 setting
// case_delivery.corporate_work, registered in case-delivery/corporate/employers.ts; on by default, so no firm changes by itself). With it off, the five corporate places hide:
// the Corporate menu and the Clients and Cases filter follow GET /api/runtime/corporate and `corporate_offered` (both read
// case-kind.ts corporateOffered: plan allows it AND the switch is on or a corporate record is on file); Pipeline's Individual / Corporate switch, a lead's
// "Engage as: Corporate" and Reports' client type read the same answer (web: modules/platform/corporate-choices.ts useCorporateChoices).
// * Every staff member reads it (Settings › Advanced); an Owner or Admin (agent/firm-capability:manage) changes it, one
//   audit line through PF-3's writeSetting; the same value again writes nothing; others get 403.
// * Turning it off is refused (409 CORPORATE_ON_FILE), in words naming what is on file and where (a Lost prospect as
//   lost), while the firm has a company client, a corporate prospect in any state or a corporate case in any state (Lead
//   21: the same records that keep the menus shown, so a refusal never says "off" while nothing could hide). A record made after it is off (an open Engage panel,
//   the API, a race with the change) shows the menus again (employers.ts corporateShown): nothing that exists is hidden.
// * It hides menus and choices only: no permission, no rule on who may see a record changes.
import { Body, Controller, Get, Inject, Injectable, Put, Req } from "@nestjs/common";
import { z } from "zod";
import { corporateOffered } from "../case-kind.ts";
import { CORPORATE_WORK, corporateOnFile } from "../case-delivery/corporate/employers.ts";
import { Db } from "../core.ts";
import type { Feature } from "../features.ts";
import { FIELD_ERROR_STATUS, fieldsOf } from "../platform/http/input.ts";
import { platformAuditWorkspaceId } from "../platform/identity/audit.ts";
import { AnyStaff, forbidden, PermissionKeys, problem, staffOf, type StaffContext } from "../platform/identity/keys.ts";
import { readSetting, writeSetting } from "../platform/settings.ts";

const KEY = CORPORATE_WORK.changePermission;
const WORDS = "Off hides the Corporate menu and the corporate choices on Cases, Clients, Pipeline, leads and Reports, for a firm that serves only people and families. It hides menus only: it changes no one's access to a record.";
const Body_ = z.strictObject({ on: z.boolean() });
type R = { platform?: StaffContext };
const many = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`;

@Injectable()
export class CorporateWork {
  constructor(@Inject(Db) private readonly db: Db) {}

  /** GET: the switch, whether corporate is offered now (plan AND (switch on OR a corporate record on file)), its words and
   *  whether this person may change it. */
  async read(s: StaffContext) {
    return { on: await readSetting<boolean>(this.db, s.firmId, CORPORATE_WORK.key), offered: await corporateOffered(this.db, s.firmId),
      label: "We also work for employers", words: WORDS, canChange: s.keys.includes(KEY) };
  }

  /** PUT { on }: Owner or Admin; off refused while a corporate record is on file. Read, check and write under the firm's
   *  lock for this key, so two changes at once write one line. */
  async change(s: StaffContext, body: unknown) {
    if (!s.keys.includes(KEY)) forbidden("Only an Owner or Admin can change this switch.");
    const b = Body_.safeParse(body ?? {});
    if (!b.success) problem(FIELD_ERROR_STATUS, "Not saved", "Send on: true or false, and nothing else.", { code: "INVALID_BODY", fields: fieldsOf(b.error) });
    const workspaceId = await platformAuditWorkspaceId(this.db);
    const changed = await this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`firm_switch:${s.firmId}:${CORPORATE_WORK.key}`}))`;
      const before = await readSetting<boolean>(tx, s.firmId, CORPORATE_WORK.key);
      if (before === b.data.on) return false;
      if (!b.data.on) {
        const { companies, prospects, lostProspects, cases } = await corporateOnFile(tx, s.firmId);
        const held = [companies && many(companies, "company client", "company clients"), prospects && many(prospects, "corporate prospect", "corporate prospects"),
          lostProspects && many(lostProspects, "lost corporate prospect", "lost corporate prospects"), cases && many(cases, "corporate case", "corporate cases")].filter((x): x is string => !!x);
        const where = [companies && "Clients › Corporate", prospects && "Pipeline › Corporate", lostProspects && "Pipeline › Corporate › List, Stage: Lost", cases && "Cases › Corporate"].filter(Boolean).join("; ");
        if (held.length) problem(409, "Not turned off", `Your firm has ${held.join(", ")} on file (${where}). Corporate items stay shown while any is on file, so nothing that exists is hidden.`, { code: "CORPORATE_ON_FILE", companies, prospects, lostProspects, cases });
      }
      await writeSetting(tx, { firmId: s.firmId, key: CORPORATE_WORK.key, value: b.data.on, by: `staff:${s.staffId}`, workspaceId });
      return true;
    });
    return { ...(await this.read(s)), changed };
  }
}

@Controller("api/platform/corporate-work")
export class CorporateWorkController {
  constructor(@Inject(CorporateWork) private readonly svc: CorporateWork) {}
  @Get() @AnyStaff("the firm's switch We also work for employers, and whether corporate items show")
  read(@Req() r: R) { return this.svc.read(staffOf(r)); }
  @Put() @PermissionKeys(KEY)
  change(@Req() r: R, @Body() b: unknown) { return this.svc.change(staffOf(r), b); }
}

export default { controllers: [CorporateWorkController], providers: [CorporateWork] } satisfies Feature;
