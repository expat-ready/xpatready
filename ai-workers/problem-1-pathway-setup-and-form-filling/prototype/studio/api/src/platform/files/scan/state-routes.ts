// PF-F3 part 6 (R1.66; AG-9-55): GET /api/platform/files/state?key= for staff: the firm's file's scan state and its staff
// words ("Checking for viruses…", "Clean", "Removed — infected file"). The firm is the session's, never the request's.
// Behind `agent/document:show` (review I1), as every other staff route that reads a document's details: a role without
// it (Billing / Finance) is refused 403.
import { Controller, Get, Inject, Query, Req } from "@nestjs/common";
import type { Request } from "express";
import { parseInput } from "../../http/input.ts";
import { PermissionKeys, staffOf, type StaffContext } from "../../identity/keys.ts";
import { FileStates, StateQuery } from "./state.ts";

@Controller("api/platform/files/state")
export class FileStateController {
  constructor(@Inject(FileStates) private readonly states: FileStates) {}

  @Get() @PermissionKeys("agent/document:show")
  state(@Req() req: Request & { platform?: StaffContext }, @Query() q: Record<string, unknown>) {
    const { key } = parseInput(StateQuery, q ?? {});   // PF-28 (Lead 18 on #4952): the whole query, strictly; unknown or repeated → 422
    return this.states.of(staffOf(req).firmId, key, "staff");
  }
}
