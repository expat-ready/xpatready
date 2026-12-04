// FO-7m (R1.58; AG-6-74 §8): the monthly trust check's routes, staff session only (PF-4's guard, default deny), each behind
// agent/payment:record; the firm is the session's (PF-12's walls). The CSV is the saved checks, as an attachment.
import { Body, Controller, Get, Inject, Post, Query, Req, Res } from "@nestjs/common";
import type { Response } from "express";
import { PermissionKeys, staffOf, type StaffContext } from "../../platform/identity/keys.ts";
import { MonthlyChecks } from "./service.ts";

type R = { platform?: StaffContext };

@Controller("api/front-office/money/monthly-check")
export class MonthlyCheckController {
  constructor(@Inject(MonthlyChecks) private readonly checks: MonthlyChecks) {}

  @Get("parts") @PermissionKeys("agent/payment:record")
  parts(@Req() r: R, @Query() q: unknown) { return this.checks.parts(staffOf(r), q); }

  @Post() @PermissionKeys("agent/payment:record")
  save(@Req() r: R, @Body() b: unknown) { return this.checks.save(staffOf(r), b); }

  @Get("history") @PermissionKeys("agent/payment:record")
  history(@Req() r: R, @Query() q: unknown) { return this.checks.history(staffOf(r), q); }

  @Get("history.csv") @PermissionKeys("agent/payment:record")
  async csv(@Req() r: R, @Query() q: unknown, @Res() res: Response) {
    const f = await this.checks.csv(staffOf(r), q);
    res.status(200).set({ "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${f.name}"`, "cache-control": "no-store", "x-content-type-options": "nosniff" }).send(f.text);
  }
}
