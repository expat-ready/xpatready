// PF-19mc (R1.52): the mailbox connection routes.
//   GET  /api/platform/mailboxes                  the firm's mailboxes (Owner, Admin) and the person's own, masked, with health
//   POST /api/platform/mailboxes/connect          {kind: FIRM|PERSONAL} → {url}: the provider's consent page (FIRM needs the key),
//                                                 and an HttpOnly cookie, sent only to the callback, naming this browser
//   POST /api/platform/mailboxes/connect-imap     PF-19mx: {kind, address, user, password, imap_host, imap_port, imap_tls,
//                                                 smtp_host, smtp_port, smtp_tls} → the mailbox, Connected only after both
//                                                 servers sign in over TLS; a refusal is 422 with its reason, nothing stored
//   POST /api/platform/mailboxes/:id/check        checks it again: Connected only when the probe answers
//   POST /api/platform/mailboxes/:id/disconnect   revokes, DISCONNECTED, purges unfiled email
//   GET  /api/public/mailbox/callback             the provider sends the browser back here (public: the sealed state is
//                                                 the authority, AG-10-33); 303 to the page the person started from, with
//                                                 the outcome only (no token, code or address in the address bar)
// Another firm's mailbox, another person's personal one, or a firm one without the key all answer the same 404.
import { Body, Controller, Get, Inject, Param, Post, Query, Req, Res } from "@nestjs/common";
import { z } from "zod";
import { OpenRead } from "../../../core.ts";
import { parseInput } from "../../http/input.ts";
import { AnyStaff, staffOf, type StaffContext } from "../../identity/keys.ts";
import { browserCookieName, MailboxConnections, type CallbackOutcome } from "./connections.ts";

type Res = { status(c: number): Res; setHeader(k: string, v: string): unknown; end(b?: string): unknown };
export const CALLBACK_PATH = "/api/public/mailbox/callback";
/** Sample: where the browser lands until Settings → Connections and My account → Email exist (their screens are a later
 *  row; this row's touch list has no screen). */
export const LANDING_PATH = "/account";

/** The landing address for an outcome: only the outcome, the role and a fixed reason word. */
export function landing(appUrl: string, o: CallbackOutcome): string {
  const q = new URLSearchParams({ mailbox: o.outcome, ...(o.kind ? { kind: o.kind.toLowerCase() } : {}), ...(o.reason ? { reason: o.reason } : {}) });
  return `${appUrl}${LANDING_PATH}?${q}`;
}
/** PF-28: the provider's return. Its own words (OAuth 2.0 §4.1.2, §4.1.2.1) and the extras Google adds; any other field
 *  is refused by name (422), never read, nothing stored. */
const ret = z.string().max(4096).optional();
export const CallbackQuery = z.strictObject({ code: ret, state: ret, error: ret, error_description: ret, error_uri: ret, scope: ret, authuser: ret, prompt: ret, hd: ret, iss: ret });
/** The browser cookie: only to the callback's path, script cannot read it, sent on the provider's top-level redirect
 *  back (Lax), Secure when the app is served over https; 10 minutes, as the state. */
export function browserCookie(appUrl: string, state: string, value: string, maxAgeS = 600): string {
  return `${browserCookieName(state)}=${value}; Path=${CALLBACK_PATH}; Max-Age=${maxAgeS}; HttpOnly; SameSite=Lax${appUrl.startsWith("https:") ? "; Secure" : ""}`;
}
/** This consent's browser cookie value from a Cookie header, if there is exactly one. */
export function browserKeyOf(header: unknown, state: string | undefined): string | undefined {
  if (typeof header !== "string" || !state) return undefined;
  const name = `${browserCookieName(state)}=`;
  const v = header.split(";").map((x) => x.trim()).filter((x) => x.startsWith(name)).map((x) => x.slice(name.length));
  return v.length === 1 && /^[A-Za-z0-9_-]{43}$/.test(v[0]!) ? v[0] : undefined;
}

@Controller("api/platform")
export class MailboxController {
  constructor(@Inject(MailboxConnections) private readonly m: MailboxConnections, @Inject("MAILBOX_APP_URL") private readonly appUrl: string) {}
  @Get("mailboxes") @AnyStaff("the person's own mailboxes for everyone; the firm's with agent/integration-mail-receive:manage, checked by the service")
  list(@Req() r: { platform?: StaffContext }) { return this.m.list(staffOf(r)); }
  @Post("mailboxes/connect") @AnyStaff("PERSONAL for everyone (AG-10-68 rule 7); FIRM needs agent/integration-mail-receive:manage, checked by the service")
  async connect(@Req() r: { platform?: StaffContext }, @Body() b: unknown, @Res({ passthrough: true }) res: Res) {
    const { url, browserKey } = await this.m.start(staffOf(r), b);
    res.setHeader("Set-Cookie", browserCookie(this.appUrl, new URL(url).searchParams.get("state") ?? "", browserKey));
    return { url };
  }
  @Post("mailboxes/connect-imap") @AnyStaff("PERSONAL for everyone (AG-10-68 rule 7); FIRM needs agent/integration-mail-receive:manage, checked by the service")
  connectImap(@Req() r: { platform?: StaffContext }, @Body() b: unknown) { return this.m.connectImap(staffOf(r), b); }
  @Post("mailboxes/:id/check") @AnyStaff("one's own personal mailbox, or a firm one with agent/integration-mail-receive:manage, checked by the service")
  check(@Req() r: { platform?: StaffContext }, @Param("id") id: string) { return this.m.verify(staffOf(r), id); }
  @Post("mailboxes/:id/disconnect") @AnyStaff("one's own personal mailbox, or a firm one with agent/integration-mail-receive:manage, checked by the service")
  disconnect(@Req() r: { platform?: StaffContext }, @Param("id") id: string) { return this.m.disconnect(staffOf(r), id); }
}

@Controller("api/public")
export class MailboxCallbackController {
  constructor(@Inject(MailboxConnections) private readonly m: MailboxConnections, @Inject("MAILBOX_APP_URL") private readonly appUrl: string) {}
  @OpenRead("PF-19mc: the provider's OAuth callback (AG-10-33): the sealed, single-use state is the only authority; it stores a mailbox only after its probe") @Get("mailbox/callback") async callback(@Query() query: unknown, @Req() req: { headers: { cookie?: unknown } }, @Res() res: Res) {
    const q = parseInput(CallbackQuery, query ?? {}), state = q.state;
    const o = await this.m.callback({ code: q.code, state, error: q.error }, browserKeyOf(req.headers.cookie, state));
    res.status(303);
    res.setHeader("Location", landing(this.appUrl, o));
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Referrer-Policy", "no-referrer");
    if (state) res.setHeader("Set-Cookie", browserCookie(this.appUrl, state, "", 0));
    res.end();
  }
}
