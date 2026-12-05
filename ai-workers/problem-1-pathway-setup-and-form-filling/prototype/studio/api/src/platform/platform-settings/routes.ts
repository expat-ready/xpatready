// PF-115 part 1: the platform settings registry under /api/system/platform-settings (PF-4s's guard: the keys, the step-up;
// each change is @SystemChange, its line written by the service in the change's transaction). No firm route.
// The reason is checked by the service with the value, so one 422 names every field (SA-12-27: a change needs a reason).
import { Body, Controller, Get, HttpCode, Inject, Param, Post, Put, Req } from "@nestjs/common";
import { SystemChange, SystemKeys, SystemStepUp, systemStaffOf, type SystemStaffContext } from "../system-identity/keys.ts";
import type { CallLine } from "../system-identity/staff.ts";
import { NoFirmData } from "../audit/access/declare.ts";
import { PLATFORM_CONFIG_MANAGE, PLATFORM_CONFIG_VIEW, PlatformSettingService } from "./service.ts";

type R = { systemStaff?: SystemStaffContext; systemLine?: CallLine };
const lineOf = (r: R): CallLine => { if (!r.systemLine) throw new Error("PF-115: a change route without its guard line"); return r.systemLine; };

@Controller("api/system/platform-settings")
export class PlatformSettingsController {
  constructor(@Inject(PlatformSettingService) private readonly settings: PlatformSettingService) {}

  @Get() @SystemKeys(PLATFORM_CONFIG_VIEW) @NoFirmData("ExpatReady's own platform settings, no firm's data")
  list(@Req() r: R) { return this.settings.list(systemStaffOf(r)); }

  @Put(":key") @SystemKeys(PLATFORM_CONFIG_MANAGE) @SystemStepUp() @SystemChange() @NoFirmData("ExpatReady's own platform setting, no firm's data")
  change(@Req() r: R, @Param("key") key: string, @Body() b: unknown) { return this.settings.change(systemStaffOf(r), lineOf(r), key, b); }

  @Post(":key/revert") @HttpCode(200) @SystemKeys(PLATFORM_CONFIG_MANAGE) @SystemStepUp() @SystemChange() @NoFirmData("ExpatReady's own platform setting, no firm's data")
  revert(@Req() r: R, @Param("key") key: string, @Body() b: unknown) { return this.settings.revert(systemStaffOf(r), lineOf(r), key, b); }
}
