// PF-5t part 1 routes (checklist row 100). Each declares its access (keys.ts); the platform guard does the rest, and lets
// the two /me/terms routes through while terms are pending (gate.ts TERMS_OPEN_ROUTES).
import { Body, Controller, Get, HttpCode, Inject, Optional, Post, Query, Req } from "@nestjs/common";
import { AnyStaff, PermissionKeys, staffOf, type StaffContext } from "../identity/keys.ts";
import { PlatformTerms } from "./service.ts";
import { Db } from "../../core.ts";
import { OFFICE_CLOCK, OfficeClock } from "../settings/offices/clock.ts";
import type { OfficeClockPort } from "../../../../ports/offices.ts";
import { parseInput, query } from "../http/input.ts";

type R = { platform?: StaffContext };

@Controller("api/platform")
export class PlatformTermsController {
  constructor(@Inject(PlatformTerms) private readonly t: PlatformTerms, @Inject(Db) private readonly db: Db,
    @Optional() @Inject(OFFICE_CLOCK) private readonly officeClock?: OfficeClockPort) {}
  /** The firm's zone through OfficeClockPort (platform-settings-personal provides it); a module built without that
   *  feature (the suites that mount this controller alone) reads it through the same real adapter. */
  private get offices(): OfficeClockPort { return this.officeClock ?? new OfficeClock(this.db); }

  /** The current versions this person must accept (an Owner also sees the firm's terms no Owner has accepted). */
  @Get("me/terms") @AnyStaff("a person's own pending terms")
  mine(@Req() r: R) { return this.t.mine(staffOf(r)); }

  @Post("me/terms/accept") @HttpCode(200) @AnyStaff("a person accepts terms; firm terms need an Owner (checked in the service)")
  accept(@Req() r: R, @Body() b: unknown) { return this.t.accept(staffOf(r), b); }

  /** The firm's acceptances: who, when and which version, newest first, a page at a time (?limit=1..200, ?cursor=). */
  @Get("terms/acceptances") @PermissionKeys("agent/settings:list")
  async acceptances(@Req() r: R, @Query() q: Record<string, unknown>) {   // PF-28 part 2b
    const { cursor, limit } = parseInput(query("cursor", "limit"), q), s = staffOf(r);
    // QA-922: the firm's zone, so the page writes "8 Dec 2026, 20:34" in it (not the browser's zone).
    const [list, zone] = await Promise.all([this.t.acceptances(s, { cursor, limit }), this.offices.zoneFor(s.firmId, null)]);
    return { ...list, zone };
  }
}
