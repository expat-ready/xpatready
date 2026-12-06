// PF-21d part 1a: our console's platform switches, under /api/system/switches (PF-4s's @SystemKeys; the change is
// @SystemChange, its line written by the service in the change's transaction; @SystemReason with its body schema, so a
// missing reason never hides another field: QA-882 (a)). No firm route.
import { Body, Controller, Get, HttpCode, Inject, Param, Post, Req } from "@nestjs/common";
import { SystemChange, SystemKeys, SystemReason, systemStaffOf, type SystemStaffContext } from "../system-identity/keys.ts";
import { NoFirmData } from "../audit/access/declare.ts";
import { DSR_KEY, type CallLine } from "../register/requests/service.ts";
import { PlatSwitches, SetBody } from "./service.ts";

type R = { systemStaff?: SystemStaffContext; systemLine?: CallLine };
const lineOf = (r: R): CallLine => { if (!r.systemLine) throw new Error("PF-21d: a change route without its guard line"); return r.systemLine; };

@Controller("api/system/switches")
export class PlatSwitchController {
  constructor(@Inject(PlatSwitches) private readonly switches: PlatSwitches) {}

  @Get() @SystemKeys(DSR_KEY) @NoFirmData("ExpatReady's own platform switches, no firm's data")
  list(@Req() r: R) { return this.switches.list(systemStaffOf(r)); }

  @Post(":key") @HttpCode(200) @SystemKeys(DSR_KEY) @SystemChange() @SystemReason(SetBody) @NoFirmData("ExpatReady's own platform switch, no firm's data")
  set(@Req() r: R, @Param("key") key: string, @Body() b: unknown) { return this.switches.set(systemStaffOf(r), lineOf(r), key, b); }
}
