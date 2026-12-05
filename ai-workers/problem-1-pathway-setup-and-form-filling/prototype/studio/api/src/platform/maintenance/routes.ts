// PF-113 part 1: our console's maintenance mode, under /api/system/maintenance (PF-4s's @SystemKeys; the change is
// @SystemChange, its line written by the service in the change's transaction, and @SystemReason with its body schema, so
// one 422 names every field). The key: the team's system/maintenance-mode:toggle, the Platform Owner only (Sample).
// Part 2: GET …/indicator, the band's on/off and end for any signed-in staff member (no key).
import { Body, Controller, Get, HttpCode, Inject, Post, Req } from "@nestjs/common";
import { NoFirmData } from "../audit/access/declare.ts";
import { AnySystemStaff, SystemChange, SystemKeys, SystemReason, systemStaffOf, type SystemStaffContext } from "../system-identity/keys.ts";
import type { CallLine } from "../system-identity/staff.ts";
import { PlatMaintenance, SetBody, TOGGLE_KEY } from "./state.ts";

type R = { systemStaff?: SystemStaffContext; systemLine?: CallLine };
const lineOf = (r: R): CallLine => { if (!r.systemLine) throw new Error("PF-113: a change route without its guard line"); return r.systemLine; };

@Controller("api/system/maintenance")
export class MaintenanceController {
  constructor(@Inject(PlatMaintenance) private readonly maintenance: PlatMaintenance) {}

  @Get() @SystemKeys(TOGGLE_KEY) @NoFirmData("ExpatReady's own platform-wide maintenance state, no firm's data")
  read(@Req() r: R) { return this.maintenance.read(systemStaffOf(r)); }

  /** PF-113 part 2 (BR-1, SA-12-22): the console's "Maintenance is ON" band for every signed-in staff member, key or not:
   *  `{ on, estimatedEnd, known }` only (no message, reason or who). */
  @Get("indicator") @AnySystemStaff("the console's maintenance band") @NoFirmData("ExpatReady's own platform-wide maintenance state, no firm's data")
  indicator() { return this.maintenance.indicator(); }

  @Post() @HttpCode(200) @SystemKeys(TOGGLE_KEY) @SystemChange() @SystemReason(SetBody) @NoFirmData("ExpatReady's own platform-wide maintenance state, no firm's data")
  async set(@Req() r: R, @Body() b: unknown) {
    const v = await this.maintenance.set(systemStaffOf(r), lineOf(r), b);
    return { on: v.on, messageEn: v.messageEn, messageFr: v.messageFr, estimatedEnd: v.estimatedEnd?.toISOString() ?? null };
  }
}
