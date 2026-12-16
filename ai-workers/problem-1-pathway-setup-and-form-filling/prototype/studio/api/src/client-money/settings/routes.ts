// L-60: /api/front-office/money/payment-settings, staff session only (PF-4's guard, default deny), firm from the session
// (PF-12's walls). The read is any staff member's (Getting paid shows every section to every staff member, AG-6-82); the
// write is the Owner's only, checked by the service as the trust answer is (AG-6-59 r8), with step-up.
import { Body, Controller, Get, HttpCode, Inject, Post, Req } from "@nestjs/common";
import { AnyStaff, staffOf, type StaffContext } from "../../platform/identity/keys.ts";
import { PaymentSettingsSetUp } from "./service.ts";

type R = { platform?: StaffContext };

@Controller("api/front-office/money/payment-settings")
export class PaymentSettingsController {
  constructor(@Inject(PaymentSettingsSetUp) private readonly settings: PaymentSettingsSetUp) {}

  @Get() @AnyStaff("any staff member reads whether the firm's payment settings are saved: AG-6-82")
  read(@Req() r: R) { return this.settings.read(staffOf(r)); }

  @Post() @HttpCode(200) @AnyStaff("Owner only, with step-up, checked by the service: AG-6-59 r8")
  setUp(@Req() r: R, @Body() b: unknown) { return this.settings.setUp(staffOf(r), b); }
}
