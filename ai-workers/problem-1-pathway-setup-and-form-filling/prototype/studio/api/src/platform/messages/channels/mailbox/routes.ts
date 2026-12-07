// PF-19mi part 2 (R1.52): the reply route PF-19ms's thread panel calls (concept §6, "PR 2: Reply only, through PF-19mi
// part 2's send route").
//   POST /api/platform/emails/:id/reply   {text, removeCc?, idempotencyKey} → the outbox row (QUEUED, or SUPPRESSED with
//                                         the gate's reason), its To and Cc. From the mailbox the email belongs to: one's
//                                         own personal mailbox, or a firm one with agent/communication:send-email (checked
//                                         by the service); another firm's email, or one the person may not see, is 404.
import { Body, Controller, Inject, Param, Post, Req } from "@nestjs/common";
import { AnyStaff, staffOf, type StaffContext } from "../../../identity/keys.ts";
import { MailboxReplies } from "./reply.ts";

@Controller("api/platform")
export class MailboxReplyController {
  constructor(@Inject(MailboxReplies) private readonly r: MailboxReplies) {}
  @Post("emails/:id/reply") @AnyStaff("one's own personal mailbox, or a firm one with agent/communication:send-email, checked by the service")
  reply(@Req() req: { platform?: StaffContext }, @Param("id") id: string, @Body() b: unknown) { return this.r.reply(staffOf(req), id, b); }
}
