// FO-11 part (d) (L-11i): the WhatsApp webhook's two routes and the staff read of a person's WhatsApp messages.
//   * GET /api/hooks/whatsapp: Meta's subscription check (the challenge, for our verify token only; else 403).
//   * POST /api/hooks/whatsapp: Meta's signed events, on the raw body (whatsappRawBody, mounted before the app's JSON
//     parser in main.ts, as Stripe's and the signing provider's doors); the signature first (webhook.ts).
//   * GET /api/front-office/people/:id/whatsapp (key agent/client:show): the person's newest 50 WhatsApp messages,
//     newest first, the person's whole merge tree (treeOf); a malformed id or another firm's person is the one 404.
import { Controller, Get, Headers, HttpCode, Inject, Param, Post, Query, Req } from "@nestjs/common";
import express from "express";
import { Db, OpenRead } from "../../core.ts";
import { firmScope, notInFirm, withFirm } from "../../platform/firm-scope.ts";
import { PermissionKeys, staffOf, type StaffContext } from "../../platform/identity/keys.ts";
import { treeOf } from "../activity/adapter.ts";
import { livePersonId } from "../duplicates/merge/follow.ts";
import { parseInput } from "../../platform/http/input.ts";
import { WaHandshakeQuery, WHATSAPP_HOOK_PATH, WhatsAppHook } from "./webhook.ts";

export const WHATSAPP_MESSAGES_SHOWN = 50;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Meta signs the exact bytes it sent: the door gets the raw body (1 MB, Sample), before the app's JSON parser. */
export function whatsappRawBody(app: { use: (...a: unknown[]) => unknown }) { app.use(WHATSAPP_HOOK_PATH, express.raw({ type: () => true, limit: "1mb" })); }

@Controller("api/hooks/whatsapp")
export class WhatsAppHookController {
  constructor(@Inject(WhatsAppHook) private readonly hook: WhatsAppHook) {}

  // PF-28: a strict query, an unknown field 422 (review I1). One line with its handler: QA-53's scan reads the mark as this route's.
  @OpenRead("Meta's subscription check: answers its challenge only for our verify token") @Get("") @HttpCode(200) handshake(@Query() q: unknown) { return this.hook.handshake(parseInput(WaHandshakeQuery, q ?? {})); }

  @Post() @HttpCode(200)
  receive(@Req() r: { body?: unknown }, @Headers("x-hub-signature-256") signature?: string) { return this.hook.receive(r.body, signature); }
}

export class WhatsAppMessages {
  constructor(@Inject(Db) private readonly db: Db) {}
  async forPerson(ctx: StaffContext, personId: string) {
    if (typeof personId !== "string" || !UUID.test(personId)) return notInFirm("person");
    const live = await livePersonId(this.db, ctx.firmId, personId.toLowerCase());
    if (!live) return notInFirm("person");
    return withFirm(ctx.firmId, async () => {
      const ids = await treeOf(this.db, ctx.firmId, live);
      const rows = await this.db.foWaMessage.findMany({ where: firmScope(ctx.firmId, { personId: { in: ids } }), orderBy: [{ sentAt: "desc" }, { id: "desc" }], take: WHATSAPP_MESSAGES_SHOWN + 1,
        select: { id: true, kind: true, body: true, sentAt: true } });
      return { messages: rows.slice(0, WHATSAPP_MESSAGES_SHOWN).map((m) => ({ id: m.id, direction: "IN" as const, kind: m.kind, body: m.body, at: m.sentAt })), more: rows.length > WHATSAPP_MESSAGES_SHOWN };
    });
  }
}

@Controller("api/front-office")
export class WhatsAppMessagesController {
  constructor(@Inject(WhatsAppMessages) private readonly svc: WhatsAppMessages) {}
  @Get("people/:id/whatsapp") @PermissionKeys("agent/client:show")
  read(@Req() r: { platform?: StaffContext }, @Param("id") id: string) { return this.svc.forPerson(staffOf(r), id); }
}
