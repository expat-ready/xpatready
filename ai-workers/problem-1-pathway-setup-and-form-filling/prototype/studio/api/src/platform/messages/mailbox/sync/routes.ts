// PF-19mi part 3 (R1.52; AG-10-12, SA-11-39): the Unmatched inbox's routes and Move and Un-file, which PF-19ms's screens
// call. Who may see or change an email is the service's rule (unmatched.ts): a firm mailbox's email with
// agent/communication:resolve-unmatched, a personal mailbox's only its owner; anyone else, or another firm, is the one 404.
//   GET  /api/platform/mail/unmatched            the open Unmatched entries this person may see, newest first
//   POST /api/platform/mail/unmatched/:id/link   {record, learnAddress?} → files it to the record ("Add this address to [record]?")
//   POST /api/platform/emails/:id/move           {record} → a filed email moves to another record
//   POST /api/platform/emails/:id/unfile         → a filed email returns to Unmatched
import { Body, Controller, Get, Inject, Param, Post, Req } from "@nestjs/common";
import { AnyStaff, staffOf, type StaffContext } from "../../../identity/keys.ts";
import { UnmatchedInbox } from "./unmatched.ts";

type R = { platform?: StaffContext };
const WHO = "a firm mailbox's email with agent/communication:resolve-unmatched, a personal mailbox's its owner only, checked by the service";

@Controller("api/platform")
export class UnmatchedController {
  constructor(@Inject(UnmatchedInbox) private readonly u: UnmatchedInbox) {}
  @Get("mail/unmatched") @AnyStaff(WHO)
  list(@Req() r: R) { return this.u.list(staffOf(r)); }
  @Post("mail/unmatched/:id/link") @AnyStaff(WHO)
  link(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.u.link(staffOf(r), id, b); }
  @Post("emails/:id/move") @AnyStaff(WHO)
  move(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.u.move(staffOf(r), id, b); }
  @Post("emails/:id/unfile") @AnyStaff(WHO)
  unfile(@Req() r: R, @Param("id") id: string) { return this.u.unfile(staffOf(r), id); }
}
