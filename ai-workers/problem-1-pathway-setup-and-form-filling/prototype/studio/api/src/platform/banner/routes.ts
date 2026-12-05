// PF-114 part 1: the platform banner's routes (contract.ts). Our staff's under /api/system/banners (PF-4s's guard: the keys
// of PF-115's seed; each change is @SystemChange, its line written by the service in the change's transaction). A firm's
// staff's under /api/platform/banner (PF-4's guard: any signed-in staff member; @HoldOpen, so a held firm's frame still
// shows a platform notice).
import { Body, Controller, Get, HttpCode, Inject, Param, Patch, Post, Req } from "@nestjs/common";
import { NoFirmData } from "../audit/access/declare.ts";
import { HoldOpen } from "../billing/routes.ts";
import { AnyStaff, staffOf, type StaffContext } from "../identity/keys.ts";
import { SystemChange, SystemKeys, systemStaffOf, type SystemStaffContext } from "../system-identity/keys.ts";
import type { CallLine } from "../system-identity/staff.ts";
import { PLATFORM_CONFIG_MANAGE, PLATFORM_CONFIG_VIEW } from "./contract.ts";
import { BannerConsole, FirmBanner } from "./service.ts";

type R = { systemStaff?: SystemStaffContext; systemLine?: CallLine };
const lineOf = (r: R): CallLine => { if (!r.systemLine) throw new Error("PF-114: a change route without its guard line"); return r.systemLine; };
const NONE = "ExpatReady's own platform banner, no firm's data";

@Controller("api/system/banners")
export class BannerConsoleController {
  constructor(@Inject(BannerConsole) private readonly banners: BannerConsole) {}

  @Get() @SystemKeys(PLATFORM_CONFIG_VIEW) @NoFirmData(NONE)
  list(@Req() r: R) { return this.banners.list(systemStaffOf(r)); }

  @Post() @SystemKeys(PLATFORM_CONFIG_MANAGE) @SystemChange() @NoFirmData(NONE)
  publish(@Req() r: R, @Body() b: unknown) { return this.banners.publish(systemStaffOf(r), lineOf(r), b); }

  @Patch(":id") @SystemKeys(PLATFORM_CONFIG_MANAGE) @SystemChange() @NoFirmData(NONE)
  edit(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.banners.edit(systemStaffOf(r), lineOf(r), id, b); }

  @Post(":id/end") @HttpCode(200) @SystemKeys(PLATFORM_CONFIG_MANAGE) @SystemChange() @NoFirmData(NONE)
  end(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.banners.end(systemStaffOf(r), lineOf(r), id, b); }
}

type F = { platform?: StaffContext };

@Controller("api/platform/banner")
export class FirmBannerController {
  constructor(@Inject(FirmBanner) private readonly banner: FirmBanner) {}

  @Get() @HoldOpen() @AnyStaff("the platform banner every signed-in staff member sees")
  read(@Req() r: F) { return this.banner.read(staffOf(r)); }

  @Post(":id/dismiss") @HttpCode(200) @HoldOpen() @AnyStaff("a person dismisses the platform banner for themselves")
  dismiss(@Req() r: F, @Param("id") id: string) { return this.banner.dismiss(staffOf(r), id); }
}
