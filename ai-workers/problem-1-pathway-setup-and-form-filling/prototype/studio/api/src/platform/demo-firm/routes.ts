// PF-118 part 1: POST /api/system/firms/:id/demo and /demo/clear, system/firm:edit (the Platform Owner and the Admin), a
// written reason, the guard leaving its line to the change (SystemChange). The controller only reads the request.
import { Body, Controller, HttpCode, Inject, Param, Post, Req } from "@nestjs/common";
import { ChangesFirm } from "../audit/access/declare.ts";
import { SystemChange, SystemKeys, SystemReason, systemStaffOf, type SystemStaffContext } from "../system-identity/keys.ts";
import { ReasonBody, type CallLine } from "../system-identity/staff.ts";
import { DemoFirms, FIRM_EDIT_KEY } from "./service.ts";

type R = { systemStaff?: SystemStaffContext; systemLine?: CallLine };
const lineOf = (r: R): CallLine => { if (!r.systemLine) throw new Error("PF-118: a change route without its guard line"); return r.systemLine; };

@Controller("api/system/firms")
export class DemoFirmController {
  constructor(@Inject(DemoFirms) private readonly demo: DemoFirms) {}

  @Post(":id/demo") @HttpCode(200) @SystemKeys(FIRM_EDIT_KEY) @SystemChange() @SystemReason(ReasonBody) @ChangesFirm("marks the firm as a demo firm")
  set(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.demo.set(systemStaffOf(r), lineOf(r), id, b); }

  @Post(":id/demo/clear") @HttpCode(200) @SystemKeys(FIRM_EDIT_KEY) @SystemChange() @SystemReason(ReasonBody) @ChangesFirm("clears the firm's Demo marker")
  clear(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.demo.clear(systemStaffOf(r), lineOf(r), id, b); }
}
