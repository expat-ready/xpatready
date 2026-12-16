// FO-11 part (b) and (c) (P-574 (4); gate note design/tech-gate-whatsapp-2026-12-07.md: Meta's Cloud API direct, no
// provider, no new library): WhatsAppPort's real adapter. Plain HTTPS to Meta's Graph API through an injected fetch
// (Node's own by default); CI and lanes give it recorded answers (tests/fixtures/fo11-whatsapp/), never the network.
//   * The firm's token travels only in the Authorization header, never in a URL, a log line or an error's message; our
//     app secret travels only in the code exchange's query, as Meta's OAuth endpoint takes it, and that URL is never
//     logged (no logger here at all: callers log codes, never values).
//   * A next-page link is followed only when it is https on Meta's own Graph host (else BAD_ANSWER), at most 100 pages,
//     with any access_token, client_secret or appsecret_proof taken out of it first (Meta repeats the token there).
//   * Every answer is read through a zod shape; anything else is BAD_ANSWER, never half-read.
//   * Canada local storage (Lead 47, 7 Dec, answer 2; R1.1): `register` asks `data_localization_region: "CA"`; when Meta
//     refuses that request as an invalid parameter, it registers again without it and answers `dataRegion: null`.
// The Graph paths and shapes below are written from Meta's documentation as the gate note lists it; they are confirmed
// against Meta's own pages by the Lead before this PR's label (Lead 47, answer 3). GRAPH_VERSION is Sample until then.
import { z } from "zod";
import {
  MetaId, WhatsAppNumber, WhatsAppRefused, WhatsAppTemplate, TemplateCategory, TemplateStatus,
  type DataRegion, type WhatsAppPort, type WhatsAppRefusal,
} from "../../../../ports/whatsapp.ts";
import type { Secret } from "../../platform/config/secret.ts";
import type { FetchLike } from "../../platform/oauth/oauth.ts";

/** Sample: the Graph API version pinned for every call (Meta retires versions on a schedule; to confirm on the Mac). */
export const GRAPH_VERSION = "v24.0";
export const GRAPH_HOST = "graph.facebook.com";
/** Sample: how long one call may take before it is TIMEOUT. */
export const CALL_TIMEOUT_MS = 10_000;
/** Break m4: 100 pages of 100 (Meta allows a verified business thousands of templates). */
export const MAX_PAGES = 100;

export type MetaOptions = { appId: string; appSecret: Secret; fetch?: FetchLike; timeoutMs?: number };

const MetaError = z.object({ error: z.object({ code: z.number().int().optional(), error_subcode: z.number().int().optional(), type: z.string().optional() }).passthrough() }).passthrough();
const Success = z.object({ success: z.literal(true) }).passthrough();
const Token = z.object({ access_token: z.string().regex(/^[A-Za-z0-9_\-.|]{16,4000}$/) }).passthrough();
const Number_ = z.object({ id: MetaId, display_phone_number: z.string().min(1).max(200), verified_name: z.string().min(1).max(200).optional() }).passthrough();
const Paging = z.object({ next: z.string().max(4096).optional() }).passthrough().optional();
const Numbers = z.object({ data: z.array(z.object({ id: MetaId }).passthrough()).max(1000), paging: Paging }).passthrough();
const RawTemplate = z.object({
  name: z.string(), language: z.string(), status: z.string(), category: z.string(),
  components: z.array(z.object({ type: z.string(), text: z.string().optional() }).passthrough()).max(50).optional(),
}).passthrough();
const Templates = z.object({ data: z.array(RawTemplate).max(1000), paging: Paging }).passthrough();

/** Meta's error code → the port's refusal. 190: the token is invalid or revoked; 4, 80007, 130429: rate limits;
 *  100 with subcode 33 or HTTP 404: an object that does not exist or that this token may not see. */
const errorOf = (body: unknown) => (MetaError.safeParse(body).success ? (body as z.infer<typeof MetaError>).error : null);
/** Sample, to confirm with Meta's error-code page: 133005 is Meta's "two-step verification PIN mismatch". */
export const PIN_MISMATCH_CODE = 133005;
export function refusalOf(status: number, body: unknown): WhatsAppRefusal {
  const e = errorOf(body);
  if (e?.code === 190) return "TOKEN_REVOKED";
  if (e?.code === PIN_MISMATCH_CODE) return "PIN_MISMATCH";
  if (e?.code === 4 || e?.code === 80007 || e?.code === 130429 || status === 429) return "RATE_LIMITED";
  if (status === 404 || (e?.code === 100 && e.error_subcode === 33)) return "NOT_FOUND";
  return "REFUSED";
}
const words: Record<WhatsAppRefusal, string> = {
  CODE_INVALID: "Meta refused the sign-up code (used, expired or not ours).",
  PIN_MISMATCH: "The number already has another two-step PIN.",
  TOKEN_REVOKED: "Meta refused the firm's token (revoked or expired).",
  NOT_FOUND: "Meta does not know this number or account for this token.",
  RATE_LIMITED: "Meta asked us to slow down.",
  TIMEOUT: "Meta did not answer in time.",
  BAD_ANSWER: "Meta's answer was not in the expected shape.",
  REFUSED: "Meta refused the request.",
};
const refused = (c: WhatsAppRefusal) => new WhatsAppRefused(c, words[c]);

/** Where a next-page link may go: https, Meta's Graph host, no user part. Break m3: Meta's own next links repeat the
 *  token as `access_token=`; it is taken out (the token goes in the Authorization header only), as is any app secret. */
export function safeNext(link: string | undefined): string | null {
  if (!link) return null;
  try {
    const u = new URL(link);
    if (u.protocol !== "https:" || u.hostname !== GRAPH_HOST || u.username || u.password || u.port) return null;
    for (const k of ["access_token", "client_secret", "appsecret_proof"]) u.searchParams.delete(k);
    return u.toString();
  } catch { return null; }
}

const mapStatus = (s: string) => (TemplateStatus.options as string[]).includes(s) ? (s as z.infer<typeof TemplateStatus>) : "OTHER";
const mapCategory = (s: string) => (TemplateCategory.options as string[]).includes(s) ? (s as z.infer<typeof TemplateCategory>) : "OTHER";
/** A body's parameters: numbered ({{1}}, {{2}}: the highest number) or named ({{first_name}}: distinct, in order of
 *  first use). Review I3: a named template is never read as taking none. */
export function paramsIn(body: string | null): { count: number; named: string[] } {
  if (!body) return { count: 0, named: [] };
  if (body.length > 4096) throw refused("BAD_ANSWER");   // break m1: Meta's own limit, before any counting
  const numbered = [...body.matchAll(/\{\{\s*([0-9]{1,3})\s*\}\}/g)].map((m) => Number(m[1]));
  const named = [...new Set([...body.matchAll(/\{\{\s*([a-z_][a-z0-9_]{0,59})\s*\}\}/g)].map((m) => m[1]!))];
  return named.length ? { count: named.length, named } : { count: numbered.reduce((a, b) => Math.max(a, b), 0), named: [] };
}

export class MetaWhatsAppAdapter implements WhatsAppPort {
  private readonly fetch: FetchLike;
  constructor(private readonly o: MetaOptions) {
    this.fetch = o.fetch ?? ((url, init) => globalThis.fetch(url, init));
  }
  private url(path: string, query: Record<string, string> = {}) {
    const u = new URL(`https://${GRAPH_HOST}/${GRAPH_VERSION}/${path}`);
    for (const [k, v] of Object.entries(query)) u.searchParams.set(k, v);
    return u.toString();
  }

  /** One call: the answer's JSON, or a refusal. Never echoes the URL, a header or Meta's message (it may quote input). */
  private async call<T>(url: string, shape: z.ZodType<T>, init: { method: "GET" | "POST"; token?: string; body?: unknown }, onError?: (status: number, body: unknown) => WhatsAppRefusal): Promise<T> {
    const headers: Record<string, string> = { accept: "application/json" };
    if (init.token) headers.authorization = `Bearer ${init.token}`;
    if (init.body !== undefined) headers["content-type"] = "application/json";
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), this.o.timeoutMs ?? CALL_TIMEOUT_MS);
    let status: number, body: unknown;
    try {
      const r = await this.fetch(url, { method: init.method, headers, ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}), signal: ac.signal });
      status = r.status;
      try { body = await r.json(); } catch { body = null; }
    } catch {
      throw refused("TIMEOUT");
    } finally { clearTimeout(t); }
    if (status < 200 || status > 299) throw refused(onError ? onError(status, body) : refusalOf(status, body));
    const p = shape.safeParse(body);
    if (!p.success) throw refused("BAD_ANSWER");
    return p.data;
  }

  async exchangeCode(code: string): Promise<{ accessToken: string }> {
    const url = this.url("oauth/access_token", { client_id: this.o.appId, client_secret: this.o.appSecret.reveal(), code });
    // On the OAuth endpoint any refusal of the code itself (Meta answers 400 OAuthException) is the code's fault.
    const r = await this.call(url, Token, { method: "GET" }, (status, body) => { const c = refusalOf(status, body); return c === "RATE_LIMITED" ? c : "CODE_INVALID"; });
    return { accessToken: r.access_token };
  }

  async readNumber(token: string, wabaId: string, phoneNumberId: string): Promise<WhatsAppNumber> {
    MetaId.parse(wabaId); MetaId.parse(phoneNumberId);
    let owned = false, next: string | null = this.url(`${wabaId}/phone_numbers`, { fields: "id", limit: "100" });
    for (let page = 0; next && page < MAX_PAGES && !owned; page++) {
      const r: z.infer<typeof Numbers> = await this.call(next, Numbers, { method: "GET", token });
      owned = r.data.some((d) => d.id === phoneNumberId);
      next = r.paging?.next ? safeNext(r.paging.next) ?? (() => { throw refused("BAD_ANSWER"); })() : null;
    }
    if (!owned) throw refused("NOT_FOUND");
    const n = await this.call(this.url(phoneNumberId, { fields: "id,display_phone_number,verified_name" }), Number_, { method: "GET", token });
    if (n.id !== phoneNumberId) throw refused("BAD_ANSWER");
    // Break m2: the port's own shape (one printable line), so a bad name is BAD_ANSWER before anything is written at Meta.
    const out = WhatsAppNumber.safeParse({ phoneNumberId, wabaId, displayPhoneNumber: n.display_phone_number, verifiedName: n.verified_name ?? null });
    if (!out.success) throw refused("BAD_ANSWER");
    return out.data;
  }

  async register(token: string, phoneNumberId: string, pin: string, region: DataRegion): Promise<{ dataRegion: DataRegion }> {
    MetaId.parse(phoneNumberId);
    const url = this.url(`${phoneNumberId}/register`);
    if (region === "CA") {
      // Review I1: only Meta's invalid-parameter refusal of the region (a 4xx with code 100, not an object miss) falls
      // back; a 5xx, a rate limit, a PIN refusal or no answer is thrown as it is, never a quiet move to the US.
      let regionRefused = false;
      try {
        await this.call(url, Success, { method: "POST", token, body: { messaging_product: "whatsapp", pin, data_localization_region: "CA" } }, (status, body) => {
          const e = errorOf(body);
          regionRefused = status >= 400 && status < 500 && status !== 404 && e?.code === 100 && e.error_subcode !== 33;
          return refusalOf(status, body);
        });
        return { dataRegion: "CA" };
      } catch (e) {
        if (!regionRefused) throw e;
      }
    }
    await this.call(url, Success, { method: "POST", token, body: { messaging_product: "whatsapp", pin } });
    return { dataRegion: null };
  }

  async subscribe(token: string, wabaId: string): Promise<void> {
    MetaId.parse(wabaId);
    await this.call(this.url(`${wabaId}/subscribed_apps`), Success, { method: "POST", token });
  }

  async templates(token: string, wabaId: string): Promise<WhatsAppTemplate[]> {
    MetaId.parse(wabaId);
    const out: WhatsAppTemplate[] = [];
    let next: string | null = this.url(`${wabaId}/message_templates`, { fields: "name,language,status,category,components", limit: "100" });
    for (let page = 0; next; page++) {
      if (page >= MAX_PAGES) throw refused("BAD_ANSWER");
      const r: z.infer<typeof Templates> = await this.call(next, Templates, { method: "GET", token });
      for (const t of r.data) {
        const body = t.components?.find((c) => c.type === "BODY")?.text ?? null;
        const params = paramsIn(body);
        const p = WhatsAppTemplate.safeParse({ name: t.name, language: t.language, status: mapStatus(t.status), category: mapCategory(t.category), bodyParams: params.count, namedParams: params.named, body });
        if (!p.success) throw refused("BAD_ANSWER");
        out.push(p.data);
      }
      next = r.paging?.next ? safeNext(r.paging.next) ?? (() => { throw refused("BAD_ANSWER"); })() : null;
    }
    return out;
  }
}
