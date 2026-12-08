// IR-8 routes: the Trust page's live reads, firm side only (every signed-in staff member; the firm is the session's, no
// firm id is taken from the request). The public /trust page calls no route (BR-8).
import { Controller, Get, HttpCode, Inject, Post, Req } from "@nestjs/common";
import { AnyStaff, staffOf, type StaffContext } from "../identity/keys.ts";
import { TrustService } from "./service.ts";

type R = { platform?: StaffContext };

@Controller("api/platform/trust")
export class TrustController {
  constructor(@Inject(TrustService) private readonly s: TrustService) {}
  @Get("live") @AnyStaff("the Trust page's live checks of the person's own firm (IR-8)")
  live(@Req() r: R) { return this.s.live(staffOf(r)); }
  @Post("verify-chain") @HttpCode(200) @AnyStaff("Verify now on the person's own firm's audit chain, read-only (IR-8, P-937)")
  verify(@Req() r: R) { return this.s.verify(staffOf(r)); }
}
