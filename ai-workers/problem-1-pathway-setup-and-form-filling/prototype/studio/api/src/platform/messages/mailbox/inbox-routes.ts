// PF-19ms (R1.52, PR 1): the Unmatched inbox's and a record's email routes (the services: sync/unmatched.ts, threads.ts).
//   GET  /api/platform/unmatched              the open entries this person may see: total, a page, `next` (a cursor),
//                                             each with "via" masked and its suggestions labelled (challenge M3, M7)
//   POST /api/platform/unmatched/:id/link     {record, learnAddress}: files the email to the record in one action
//                                             (agent/communication:resolve-unmatched and a record the person may open)
//   POST /api/platform/emails/:id/move       {record, from?}: moves a filed email to another record (PF-19mi part 3, SA-11-39)
//   POST /api/platform/emails/:id/unfile?fromKind=&fromId=  un-files a filed email back to Unmatched (PF-19mi part 3, SA-11-39)
//                                             (both: a firm mailbox's with agent/communication:resolve-unmatched, a personal
//                                             one its owner's, Lead 48; and the records the person may open, AG-10-83 §8)
//   GET  /api/platform/emails?kind=&id=       one record's email as threads (agent/communication:view and the record's
//                                             own read rule)
// Every person may ask (their own personal entries list without a key); the services decide what each one sees.
import { Body, Controller, Get, HttpCode, Inject, Param, Post, Query, Req } from "@nestjs/common";
import { AnyStaff, staffOf, type StaffContext } from "../../identity/keys.ts";
import { UnmatchedInbox } from "./sync/unmatched.ts";
import { RecordEmails } from "./threads.ts";

type R = { platform?: StaffContext };

@Controller("api/platform")
export class MailInboxController {
  constructor(@Inject(UnmatchedInbox) private readonly inbox: UnmatchedInbox, @Inject(RecordEmails) private readonly emails: RecordEmails) {}

  @Get("unmatched") @AnyStaff("one's own personal mailbox's entries for everyone; a firm mailbox's with agent/communication:resolve-unmatched, checked by the service")
  list(@Req() r: R, @Query() q: unknown) { return this.inbox.list(staffOf(r), q); }

  @Post("unmatched/:id/link") @HttpCode(200) @AnyStaff("agent/communication:resolve-unmatched and a record the person may open, checked by the service (the entry must be one they may see)")
  link(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.inbox.link(staffOf(r), id, b); }

  @Post("emails/:id/move") @HttpCode(200) @AnyStaff("a firm mailbox's email with agent/communication:resolve-unmatched, a personal one its owner's, and both records the person may open, checked by the service")
  move(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.inbox.move(staffOf(r), id, b); }

  @Post("emails/:id/unfile") @HttpCode(200) @AnyStaff("a firm mailbox's email with agent/communication:resolve-unmatched, a personal one its owner's, and the record it is filed to the person may open, checked by the service")
  unfile(@Req() r: R, @Param("id") id: string, @Query() q: unknown) { return this.inbox.unfile(staffOf(r), id, q); }

  @Get("emails") @AnyStaff("agent/communication:view and the record's own read rule (MailMatchRegistry.visible), checked by the service")
  read(@Req() r: R, @Query() q: unknown) { return this.emails.read(staffOf(r), q); }
}
