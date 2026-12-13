// AG1-LICENCE (AG-1-68, AG-7-104; P-967): the firm setting "Default lead representative for new cases", behind PF-4's guard
// (a staff session; the firm is always the session's, never the request's). Anyone of the firm reads it, with the people
// who may be chosen; Owner and Admin change it (agent/settings:edit, the key PF-3 registered it with). None by default;
// only a licensed active person (AG-1-58: platform/identity/licensed.ts, the retainers' own rule) may be set, else 422 on
// the field, nothing saved. Every change is one audit line through PF-3's writeSetting; the same value again writes nothing.
// A new case reads it through firms.ts (engine openingTeam), after a signed retainer's representative. Test:
// tests/check_ag1_licence.ts.
import { Body, Controller, Get, Inject, Injectable, Put, Req } from "@nestjs/common";
import type { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { Db } from "../core.ts";
import type { Feature } from "../features.ts";
import { FIELD_ERROR_STATUS, fieldsOf } from "../platform/http/input.ts";
import { platformAuditWorkspaceId } from "../platform/identity/audit.ts";
import { AnyStaff, forbidden, PermissionKeys, problem, staffOf, type StaffContext } from "../platform/identity/keys.ts";
import { licensedStaff } from "../platform/identity/licensed.ts";
import { DEFAULT_LEAD_REPRESENTATIVE, readSetting, writeSetting } from "../platform/settings.ts";

type R = { platform?: StaffContext };
const KEY = DEFAULT_LEAD_REPRESENTATIVE.changePermission;
/** A change: a staff id, or null for none; nothing else. */
const Change = z.strictObject({ staffId: z.uuid().nullable() });

@Injectable()
export class DefaultLeadRepresentative {
  constructor(@Inject(Db) private readonly db: PrismaClient) {}

  /** GET /api/platform/settings/default-lead-representative: the person set (null: none), whether they may still be
   *  used, and the licensed people who may be chosen. */
  async read(s: StaffContext) {
    const value = await readSetting<string | null>(this.db, s.firmId, DEFAULT_LEAD_REPRESENTATIVE.key);
    const choices = await licensedStaff(this.db, s.firmId);
    const set = value ? choices.find((c) => c.staffId === value.toLowerCase()) ?? null : null;
    return { label: "Default lead representative for new cases", staffId: value, name: set?.name ?? null, usable: value ? !!set : null, choices, canChange: s.keys.includes(KEY) };
  }

  /** PUT … { staffId | null }: an unlicensed, inactive or unknown person is 422 on staffId, nothing saved. */
  async change(s: StaffContext, body: unknown) {
    if (!s.keys.includes(KEY)) forbidden("Only an Owner or Admin can change the firm's default lead representative.");
    const b = Change.safeParse(body ?? {});
    if (!b.success) problem(FIELD_ERROR_STATUS, "Not saved", "Send staffId: a person's id, or null for none, and nothing else.", { code: "INVALID_BODY", fields: fieldsOf(b.error) });
    const id = b.data.staffId?.toLowerCase() ?? null;
    if (id && !(await licensedStaff(this.db, s.firmId)).some((c) => c.staffId === id)) {
      const why = "Only a licensed active person (a licence record and the representative's permissions) can be the default lead representative.";
      problem(FIELD_ERROR_STATUS, "Not saved", why, { code: "NOT_LICENSED", fields: { staffId: why } });
    }
    const before = await readSetting<string | null>(this.db, s.firmId, DEFAULT_LEAD_REPRESENTATIVE.key);
    const changed = (before?.toLowerCase() ?? null) !== id;
    if (changed) await writeSetting(this.db, { firmId: s.firmId, key: DEFAULT_LEAD_REPRESENTATIVE.key, value: id, by: `staff:${s.staffId}`, workspaceId: await platformAuditWorkspaceId(this.db) });
    return { ...(await this.read(s)), changed };
  }
}

@Controller("api/platform/settings/default-lead-representative")
export class DefaultLeadRepresentativeController {
  constructor(@Inject(DefaultLeadRepresentative) private readonly svc: DefaultLeadRepresentative) {}
  @Get() @AnyStaff("the firm's default lead representative for new cases (read-only for most staff)")
  read(@Req() r: R) { return this.svc.read(staffOf(r)); }
  @Put() @PermissionKeys(KEY)
  change(@Req() r: R, @Body() b: unknown) { return this.svc.change(staffOf(r), b); }
}

export default { controllers: [DefaultLeadRepresentativeController], providers: [DefaultLeadRepresentative] } satisfies Feature;
