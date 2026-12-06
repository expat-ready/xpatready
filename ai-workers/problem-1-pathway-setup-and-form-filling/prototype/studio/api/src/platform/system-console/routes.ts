// PF-17 part 1 (R1.93): our console's firms list and one firm's health, under /api/system/firms. Both declare PF-4s's
// @SystemKeys("system/firm:read") (SA-07 Appendix A "Firm list and detail (read-only)"); the system guard writes its one
// audit line per call, allowed or refused. Read only. The controller only reads the request and calls the service.
// PF-117 part 2 (SA-2-26, SA-7-30): a firm's account manager set or reassigned (PUT /api/system/firms/:id/account-manager)
// and the handover after a deactivation (POST /api/system/staff/:id/handover), each system/firm:edit (the Platform Owner
// and the Admin: the key that edits a firm record), the guard leaving its line to the change (SystemChange).
import { Body, Controller, Get, HttpCode, Inject, Param, Post, Put, Query, Req } from "@nestjs/common";
import { SystemChange, SystemKeys, SystemStepUp, systemStaffOf, type SystemStaffContext } from "../system-identity/keys.ts";
import type { CallLine } from "../system-identity/staff.ts";
import { FIRM_EDIT_KEY } from "../demo-firm/service.ts";
import { AccountManagers } from "./account-manager.ts";
import { FIRM_READ_KEY, SystemFirms } from "./firms.ts";
import { ChangesFirm, ReadsAcrossFirms, ReadsFirm } from "../audit/access/declare.ts";

type R = { systemStaff?: SystemStaffContext; systemLine?: CallLine };
const lineOf = (r: R): CallLine => { if (!r.systemLine) throw new Error("PF-117: a change route without its guard line"); return r.systemLine; };

@Controller("api/system/firms")
export class SystemFirmsController {
  constructor(@Inject(SystemFirms) private readonly firms: SystemFirms) {}

  @Get() @SystemKeys(FIRM_READ_KEY) @ReadsAcrossFirms("the firms list")
  list(@Req() r: R, @Query() q: Record<string, unknown>) { return this.firms.list(systemStaffOf(r), q); }

  @Get(":id") @SystemKeys(FIRM_READ_KEY) @ReadsFirm("id")
  one(@Req() r: R, @Param("id") id: string) { return this.firms.one(systemStaffOf(r), id); }
}

@Controller("api/system")
export class AccountManagerController {
  constructor(@Inject(AccountManagers) private readonly managers: AccountManagers) {}

  @Put("firms/:id/account-manager") @HttpCode(200) @SystemKeys(FIRM_EDIT_KEY) @SystemChange() @ChangesFirm("sets or reassigns the firm's account manager")
  set(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.managers.set(systemStaffOf(r), lineOf(r), id, b); }

  @Post("staff/:id/handover") @HttpCode(200) @SystemKeys(FIRM_EDIT_KEY) @SystemStepUp() @SystemChange() @ChangesFirm("hands the firms of an account manager to another")
  handover(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.managers.handover(systemStaffOf(r), lineOf(r), id, b); }
}
