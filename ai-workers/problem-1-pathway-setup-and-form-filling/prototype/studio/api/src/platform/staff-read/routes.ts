// PF-4b routes: the staff reads. Each declares its access (keys.ts); the platform guard does the rest (concept §6).
import { Body, Controller, Get, Inject, Optional, Param, Put, Req } from "@nestjs/common";
import { parseInput, strict } from "../http/input.ts";
import { AnyStaff, PermissionKeys, staffOf, type StaffContext } from "../identity/keys.ts";
import { IdentityInput } from "../identity/routes.ts";
import { StaffReads } from "./service.ts";
import { Db } from "../../core.ts";
import { OFFICE_CLOCK, OfficeClock } from "../settings/offices/clock.ts";
import type { OfficeClockPort } from "../../../../ports/offices.ts";

type R = { platform?: StaffContext };
/** PF-28 part 2a (R1.10): a person's own licence record, through the one input rule (the same fields as PUT staff/:id/credential). */
export const AccountInput = strict({ licence: IdentityInput.credential });

@Controller("api/platform")
export class StaffReadController {
  constructor(@Inject(StaffReads) private readonly s: StaffReads, @Inject(Db) private readonly db: Db,
    @Optional() @Inject(OFFICE_CLOCK) private readonly officeClock?: OfficeClockPort) {}
  /** The firm's zone through OfficeClockPort (platform-settings-personal provides it); a module built without that
   *  feature (the suites that mount this controller alone) reads it through the same real adapter. */
  private get offices(): OfficeClockPort { return this.officeClock ?? new OfficeClock(this.db); }
  @Get("staff") @PermissionKeys("agent/staff:manage")
  async list(@Req() r: R) {
    // QA-1365: the firm's zone, so Team writes "Last sign-in" and "Works until" in words in it, not the browser's zone.
    const s = staffOf(r), [list, zone] = await Promise.all([this.s.list(s), this.offices.zoneFor(s.firmId, null)]);
    return { ...list, zone };
  }
  @Get("roles") @PermissionKeys("agent/staff:manage")
  roles() { return this.s.roles(); }
  @Get("staff/:id") @PermissionKeys("agent/staff:manage")
  one(@Req() r: R, @Param("id") id: string) { return this.s.one(staffOf(r), id); }
  @Get("licences") @PermissionKeys("agent/firm-credential:manage")
  licences(@Req() r: R) { return this.s.licences(staffOf(r)); }
  @Get("me/account") @AnyStaff("a person's own account")
  account(@Req() r: R) { return this.s.myAccount(staffOf(r)); }
  @Put("me/account") @AnyStaff("a person's own licence record")
  saveAccount(@Req() r: R, @Body() b: unknown) { return this.s.saveMyAccount(staffOf(r), parseInput(AccountInput, b)); }
  @Get("settings/two-step") @PermissionKeys("agent/security-policy:manage")
  twoStep() { return this.s.twoStepSetting(); }
}
