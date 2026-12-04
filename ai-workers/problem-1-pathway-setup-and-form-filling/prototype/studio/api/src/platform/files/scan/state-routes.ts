// PF-F3 part 6 (R1.66; AG-9-55): GET /api/platform/files/state?key= for staff: the firm's file's scan state and its staff
// words ("Checking for viruses…", "Clean", "Removed — infected file"). The firm is the session's, never the request's.
import { Controller, Get, Inject, Query, Req } from "@nestjs/common";
import type { Request } from "express";
import { AnyStaff, staffOf, type StaffContext } from "../../identity/keys.ts";
import { FileStates } from "./state.ts";

@Controller("api/platform/files/state")
export class FileStateController {
  constructor(@Inject(FileStates) private readonly states: FileStates) {}

  @Get() @AnyStaff("PF-F3 part 6: any staff member may read a file's scan state in their own firm (AG-9-55); words only, no bytes")
  state(@Req() req: Request & { platform?: StaffContext }, @Query("key") key: unknown) {
    return this.states.of(staffOf(req).firmId, key, "staff");
  }
}
