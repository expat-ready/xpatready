// FO-12c (R1.36; AG-2-90 §8, AG-2-91 §8): Message many, key agent/communication:bulk-send (Owner, Admin, Case Manager).
// Contract (kept stable once reviewed; FO-12s builds on it):
//   POST /api/front-office/message-many/preview      { listKind: "fo.sales.leads", filter, channel, templateKey, subject, body }
//        → { previewKey, total, willSend, skipped, byReason, line, people: [{ partyId, leadId, leadNumber, name, eligibility, reason }] }
//   POST /api/front-office/message-many              the same plus previewKey, requestId and the preview's people echoed
//        (FO-12s-f1: willSendIds [partyId], skippedAs { partyId: SKIPPED_* }) → 202 { id, state, recipientCount, skippedCount,
//        batches, repeated }; anyone joined or left since the preview → 409 PREVIEW_AGAIN; only willSendIds still eligible get it
//   GET  /api/front-office/message-many              the sender's sends (everyone's with agent/prospect:view.all)
//   GET  /api/front-office/message-many/:id          results: totals and each person
//   POST /api/front-office/message-many/:id/cancel   { id, state: "CANCELLED", cancelled, sentCount }
// Refusals in words: 403 TRIAL (firm not active), 409 WHATSAPP_NOT_CONNECTED, 409 PREVIEW_AGAIN, 409 TOO_MANY, 409
// NOT_SENDING, 422 UNKNOWN_FIELD and every strict-schema field error (PF-28); a path id that is not a uuid is 404.
import { Body, Controller, Get, HttpCode, Inject, Param, Post, Req } from "@nestjs/common";
import { z } from "zod";
import { idParam, parseInput } from "../../../platform/http/input.ts";
import { PermissionKeys, staffOf, type StaffContext } from "../../../platform/identity/keys.ts";
import { MessageMany, PreviewShape, SendShape } from "./service.ts";

export const BULK_KEY = "agent/communication:bulk-send";
type R = { platform?: StaffContext };
type B = Record<string, unknown>;

@Controller("api/front-office/message-many")
export class MessageManyController {
  constructor(@Inject(MessageMany) private readonly svc: MessageMany) {}

  @Post("preview") @HttpCode(200) @PermissionKeys(BULK_KEY)
  preview(@Req() r: R, @Body() b: B) { return this.svc.preview(staffOf(r), parseInput(PreviewShape, b ?? {})); }

  @Post() @HttpCode(202) @PermissionKeys(BULK_KEY)
  send(@Req() r: R, @Body() b: B) { return this.svc.send(staffOf(r), parseInput(SendShape, b ?? {})); }

  @Get() @PermissionKeys(BULK_KEY)
  list(@Req() r: R) { return this.svc.list(staffOf(r)); }

  @Get(":id") @PermissionKeys(BULK_KEY)
  results(@Req() r: R, @Param("id") id: string) { return this.svc.results(staffOf(r), idParam(id, "send")); }

  @Post(":id/cancel") @HttpCode(200) @PermissionKeys(BULK_KEY)
  cancel(@Req() r: R, @Param("id") id: string, @Body() b: B) { parseInput(z.strictObject({}), b ?? {}); return this.svc.cancel(staffOf(r), idParam(id, "send")); }
}
