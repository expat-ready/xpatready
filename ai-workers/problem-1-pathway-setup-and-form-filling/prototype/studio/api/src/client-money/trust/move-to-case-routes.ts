// FO-7tm routes (R1.58 W3): /api/front-office/money/trust/moves-to-case, staff session only (PF-4's guard, default deny),
// firm from the session (PF-12's walls). Key agent/payment:record: the row's agent/trust:apply is not in PF-6b's catalogue
// (FO-7t.md "Keys": no agent/trust:* key exists), and a move between a client's holdings is recorded by the person who
// records money in and between the trust holdings (deposits AG-6-62 §8, To move AG-6-73 §8). Who sees: C5 (move-to-case.ts).
import { Body, Controller, Get, Inject, Post, Query, Req, Res } from "@nestjs/common";
import type { Response } from "express";
import { PermissionKeys, staffOf, type StaffContext } from "../../platform/identity/keys.ts";
import { TrustMoveToCase } from "./move-to-case.ts";

type R = { platform?: StaffContext };

@Controller("api/front-office/money/trust/moves-to-case")
export class TrustMoveToCaseController {
  constructor(@Inject(TrustMoveToCase) private readonly moves: TrustMoveToCase) {}

  /** The person's cases the caller sees (the "Move to a case" picker). */
  @Get("cases") @PermissionKeys("agent/payment:record")
  cases(@Req() r: R, @Query() q: unknown) { return this.moves.cases(staffOf(r), q); }

  /** 201 for a new move, 200 for the replay of one already made under the same idempotency key. */
  @Post() @PermissionKeys("agent/payment:record")
  async move(@Req() r: R, @Body() b: unknown, @Res({ passthrough: true }) res: Response) { const { replayed, ...m } = await this.moves.move(staffOf(r), b); if (replayed) res.status(200); return m; }
}
