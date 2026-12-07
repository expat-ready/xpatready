// FO-11 parts (b) and (c) (P-574 (4); AG-16-18): the firm's WhatsApp connection, Settings → WhatsApp. Every route needs
// `agent/integration-whatsapp:manage` (the starter roles' Owner and Admin, PF-3); connect and disconnect also need a
// sign-in in the last 5 minutes (step-up, as connecting the payment account). Bodies and queries are strict (PF-28).
//   GET    /api/front-office/whatsapp                  the connection: number, storage words, privacy line, template counts
//   POST   /api/front-office/whatsapp/connect          { code, wabaId, phoneNumberId } from Meta's Embedded Signup, or
//          { accessToken, wabaId, phoneNumberId }: a token from Meta's app dashboard typed in (the live check's way)
//   POST   /api/front-office/whatsapp/templates/sync   read the account's templates from Meta again
//   GET    /api/front-office/whatsapp/templates        the stored templates, with their status
//   DELETE /api/front-office/whatsapp                  disconnect (the token is deleted)
//   GET    /api/front-office/whatsapp/opt-in-wording   the firm's opt-in wording, current and older versions (English)
//   POST   /api/front-office/whatsapp/opt-in-wording   { locale: "en", text, baseVersion } publish version n+1 (409 stale)
// A person's WhatsApp contact (FO-11u concept §6, approved on #5718; through ConsentPort, contact.ts):
//   GET    /api/front-office/people/:personId/whatsapp/contact          agent/client:show, the person visible
//   POST   /api/front-office/people/:personId/whatsapp/contact/opt-in   { wordingId, how } agent/prospect:edit
//   POST   /api/front-office/people/:personId/whatsapp/contact/opt-out  {} agent/prospect:edit
// Never in an answer: the token, the PIN, the sign-up code (AG-16-18: status and a hint only).
import { Body, Controller, Delete, Get, Headers, HttpCode, Inject, Injectable, Param, Post, Query, Req } from "@nestjs/common";
import express from "express";
import { z } from "zod";
import type { ClockPort } from "../../../../ports/clock.ts";
import { PublishWordingInput } from "../../../../ports/consent.ts";
import { MetaId, SignupCode, WhatsAppCredential } from "../../../../ports/whatsapp.ts";
import { FIELD_ERROR_STATUS, idParam, parseInput } from "../../platform/http/input.ts";
import { PermissionKeys, problem, staffOf, type StaffContext } from "../../platform/identity/keys.ts";
import { requireStepUp } from "../../platform/identity/session/step-up.ts";
import { WhatsAppConnectRefused, type WhatsAppAccounts, type WhatsAppView } from "./accounts.ts";
import { HOW, RECORD_KEY, WhatsAppContacts } from "./contact.ts";
import { Db, OpenRead } from "../../core.ts";
import { firmScope, notInFirm, withFirm } from "../../platform/firm-scope.ts";
import { treeOf } from "../activity/adapter.ts";
import { livePersonId } from "../duplicates/merge/follow.ts";
import { WaHandshakeQuery, WHATSAPP_HOOK_PATH, WhatsAppHook } from "./webhook.ts";

export const WHATSAPP_SOURCE = Symbol.for("front-office.WhatsAppSource");
/** The server's binding: the accounts service (null: not available here), our Meta app id for the sign-up page, the clock. */
export type WhatsAppSource = { accounts: WhatsAppAccounts | null; appId: string | null; clock: ClockPort; notReady: string | null };
export const KEY = "agent/integration-whatsapp:manage";

type R = { platform?: StaffContext };
const Empty = z.strictObject({});
/** Embedded Signup's code, or (Lead 48, 7 Dec) a token from Meta's app dashboard typed in by the Owner; never both.
 *  One strict object (not a union), so an unknown field is answered 422 naming it, as PF-28's rule asks (CI parts 19 on #5791). */
export const ConnectBody = z.strictObject({
  code: SignupCode.optional(),
  // Review nit 2: a token copied from Meta's dashboard often carries a space or line break at its ends.
  accessToken: z.string().trim().pipe(WhatsAppCredential.shape.accessToken).optional(),
  wabaId: MetaId, phoneNumberId: MetaId,
}).refine((b) => (b.code === undefined) !== (b.accessToken === undefined), { path: ["code"], message: "Give the sign-up code or a token, not both." })
  .transform((b): { wabaId: string; phoneNumberId: string } & ({ code: string } | { accessToken: string }) =>
    b.code !== undefined ? { code: b.code, wabaId: b.wabaId, phoneNumberId: b.phoneNumberId } : { accessToken: b.accessToken as string, wabaId: b.wabaId, phoneNumberId: b.phoneNumberId });

const notHere = (why: string | null) => problem(503, "Not available", why ?? "WhatsApp is not available on this server yet. Nothing was changed.", { code: "WHATSAPP_NOT_AVAILABLE" });
const STATUS: Record<WhatsAppConnectRefused["code"], number> = { CODE_INVALID: 422, NUMBER_NOT_IN_ACCOUNT: 422, PIN_MISMATCH: 409, NUMBER_IN_USE: 409, TOKEN_REVOKED: 409, NOT_CONNECTED: 409, META_UNAVAILABLE: 502 };
async function said<T>(f: () => Promise<T>): Promise<T> {
  try { return await f(); }
  catch (e) { if (e instanceof WhatsAppConnectRefused) problem(STATUS[e.code], e.code === "META_UNAVAILABLE" ? "Try again" : "Not possible now", e.message, { code: e.code }); throw e; }
}

/** The opt-in wording (concept BR-5): English only in this row; `baseVersion` is the version the writer read (null: none). */
export const PublishBody = z.strictObject({ locale: z.literal("en", { error: "Only English (en) wording can be published for now." }), text: z.string().trim().max(4000, "The wording is at most 4,000 characters."), baseVersion: z.number().int().min(1).nullable() });
export const OptInBody = z.strictObject({ wordingId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "The wording shown (its id)."), how: z.enum(HOW, { error: "How they agreed: CALL, IN_PERSON or IN_WRITING." }) });
export const READ_KEY = "agent/client:show";

export type WhatsAppPanel = WhatsAppView & { available: boolean; appId: string | null };

@Injectable()
export class WhatsAppSettings {
  constructor(@Inject(WHATSAPP_SOURCE) private readonly src: () => WhatsAppSource) {}
  private get s() { return this.src(); }
  private accounts() { const a = this.s.accounts; if (!a) notHere(this.s.notReady); return a!; }

  async view(ctx: StaffContext, query: unknown): Promise<WhatsAppPanel> {
    parseInput(Empty, query ?? {});
    const a = this.s.accounts;
    if (!a) return { connected: false, status: null, displayPhone: null, verifiedName: null, wabaId: null, phoneNumberId: null, dataRegion: null, storageWords: null, privacyLine: null, keyVersion: null, connectedAt: null, templatesSyncedAt: null, templates: { approved: 0, total: 0 }, available: false, appId: null };
    return { ...(await a.view(ctx.firmId)), available: true, appId: this.s.appId };
  }
  async connect(ctx: StaffContext, body: unknown): Promise<WhatsAppPanel> {
    const b = parseInput(ConnectBody, body);
    const a = this.accounts();
    requireStepUp(ctx, this.s.clock.now().getTime(), "connecting WhatsApp");
    await said(() => a.connect(ctx, b));
    return this.view(ctx, {});
  }
  async sync(ctx: StaffContext, body: unknown): Promise<WhatsAppPanel> {
    parseInput(Empty, body ?? {});
    const a = this.accounts();
    await said(() => a.syncTemplates(ctx.firmId, `staff:${ctx.staffId}`));
    return this.view(ctx, {});
  }
  async templates(ctx: StaffContext, query: unknown) {
    parseInput(Empty, query ?? {});
    return { templates: await this.accounts().templates(ctx.firmId) };
  }
  async disconnect(ctx: StaffContext, query: unknown): Promise<WhatsAppPanel> {
    parseInput(Empty, query ?? {});
    const a = this.accounts();
    requireStepUp(ctx, this.s.clock.now().getTime(), "disconnecting WhatsApp");
    await said(() => a.disconnect(ctx));
    return this.view(ctx, {});
  }
}

@Controller("api/front-office/whatsapp")
export class WhatsAppController {
  constructor(@Inject(WhatsAppSettings) private readonly c: WhatsAppSettings) {}
  @Get() @PermissionKeys(KEY) read(@Req() r: R, @Query() q: Record<string, unknown>) { return this.c.view(staffOf(r), q); }
  @Post("connect") @HttpCode(200) @PermissionKeys(KEY) connect(@Req() r: R, @Body() body: unknown) { return this.c.connect(staffOf(r), body); }
  @Post("templates/sync") @HttpCode(200) @PermissionKeys(KEY) sync(@Req() r: R, @Body() body: unknown) { return this.c.sync(staffOf(r), body); }
  @Get("templates") @PermissionKeys(KEY) templates(@Req() r: R, @Query() q: Record<string, unknown>) { return this.c.templates(staffOf(r), q); }
  @Delete() @PermissionKeys(KEY) disconnect(@Req() r: R, @Query() q: Record<string, unknown>) { return this.c.disconnect(staffOf(r), q); }
}

@Controller("api/front-office/whatsapp/opt-in-wording")
export class WhatsAppWordingController {
  constructor(@Inject(WhatsAppContacts) private readonly c: WhatsAppContacts) {}
  @Get() @PermissionKeys(KEY) read(@Req() r: R, @Query() q: Record<string, unknown>) { parseInput(Empty, q ?? {}); return this.c.wording(staffOf(r).firmId); }
  @Post() @HttpCode(200) @PermissionKeys(KEY) async publish(@Req() r: R, @Body() body: unknown) {
    const b = parseInput(PublishBody, body);
    // The port's own wording rule (PublishWordingInput: 1-4,000 characters with visible words, no control character)
    // answered on the field, never a 500 (review I1: one rule, never a copy that drifts).
    if (!PublishWordingInput.safeParse({ firmId: staffOf(r).firmId, channel: "WHATSAPP", purpose: "SERVICE", locale: b.locale, text: b.text, by: "staff:check" }).success) problem(FIELD_ERROR_STATUS, "Check the details", "One field needs a change: text: Write the wording clients agree to. Nothing was published.", { code: "INVALID", fields: { text: "Write the wording clients agree to." } });
    return this.c.publish(staffOf(r), b);
  }
}

@Controller("api/front-office/people/:personId/whatsapp/contact")
export class WhatsAppContactController {
  constructor(@Inject(WhatsAppContacts) private readonly c: WhatsAppContacts) {}
  @Get() @PermissionKeys(READ_KEY) read(@Req() r: R, @Param("personId") id: string, @Query() q: Record<string, unknown>) {
    const p = idParam(id, "person"); parseInput(Empty, q ?? {}); return this.c.contact(staffOf(r), p);
  }
  @Post("opt-in") @HttpCode(200) @PermissionKeys(RECORD_KEY) optIn(@Req() r: R, @Param("personId") id: string, @Body() body: unknown) {
    const p = idParam(id, "person"); return this.c.optIn(staffOf(r), p, parseInput(OptInBody, body));
  }
  @Post("opt-out") @HttpCode(200) @PermissionKeys(RECORD_KEY) optOut(@Req() r: R, @Param("personId") id: string, @Body() body: unknown) {
    const p = idParam(id, "person"); parseInput(Empty, body ?? {}); return this.c.optOut(staffOf(r), p);
  }
}

// FO-11 part (d) (L-11i): the WhatsApp webhook's two routes and the staff read of a person's WhatsApp messages.
//   * GET /api/hooks/whatsapp: Meta's subscription check (the challenge, for our verify token only; else 403).
//   * POST /api/hooks/whatsapp: Meta's signed events, on the raw body (whatsappRawBody, mounted before the app's JSON
//     parser in main.ts, as Stripe's and the signing provider's doors); the signature first (webhook.ts).
//   * GET /api/front-office/people/:id/whatsapp (key agent/client:show): the person's newest 50 WhatsApp messages,
//     newest first, the person's whole merge tree (treeOf); a malformed id or another firm's person is the one 404.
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
