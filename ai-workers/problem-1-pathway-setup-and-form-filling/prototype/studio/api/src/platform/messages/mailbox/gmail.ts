// PF-19mc (R1.52; AG-10-4, AG-10-67): MailboxPort's Gmail adapter, by plain `fetch` to Google's REST endpoints: no SDK
// (the gate note in the PR: four GET/POST calls and the shared helper's token calls need none).
// Sources, read 5 Dec 2026 (developers.google.com is not reachable from a cloud lane; these two official documents are):
//  * https://accounts.google.com/.well-known/openid-configuration: authorization_endpoint
//    "https://accounts.google.com/o/oauth2/v2/auth", token_endpoint "https://oauth2.googleapis.com/token",
//    revocation_endpoint "https://oauth2.googleapis.com/revoke", PKCE methods "plain" and "S256";
//  * Gmail's Discovery document https://www.googleapis.com/discovery/v1/apis/gmail/v1/rest (revision 20261201): rootUrl
//    "https://gmail.googleapis.com/"; users.getProfile GET gmail/v1/users/{userId}/profile → emailAddress, historyId;
//    users.history.list GET gmail/v1/users/{userId}/history (startHistoryId, historyTypes messageAdded, maxResults,
//    pageToken) → history[].messagesAdded[].message, historyId, nextPageToken ("an invalid or out of date startHistoryId
//    typically returns an HTTP 404"); users.messages.get GET gmail/v1/users/{userId}/messages/{id} format=full → id,
//    threadId, internalDate ("epoch ms"), payload.headers, payload.parts, body.data ("base64url encoded"); users.messages.send
//    POST gmail/v1/users/{userId}/messages/send {raw: "RFC 2822 formatted and base64url encoded"} → Message.
//  * `access_type=offline` and `prompt=consent` (a refresh token at the first exchange): as FO-3s2's calendar adapter
//    sends them, read there in google-auth-library 11.3.4 (oauth.ts consentUrl's note); not in the two documents above.
// OAuth goes through FO-3s2's shared helper (api/src/platform/oauth/oauth.ts: PKCE S256, the state sealed by
// SecretBoxPort for (firm, person, "oauth-mailbox-firm" or "oauth-mailbox-personal"), each state taken once; exchange,
// refresh and revoke): no second PKCE or state implementation (Amendment A). This file adds Gmail's scopes and calls.
// A 401 from Gmail refreshes the token once and retries (the caller re-seals through onTokens); a refused refresh is
// MailboxRefused "REVOKED". No token, code or Google error text reaches a message or a log line.
import { MailboxAuthState, MailboxChanges, MailboxGrant, MailboxMessage, MailboxProbe, MailboxRefused, MAILBOX_SCOPES, FORBIDDEN_SCOPE, type MailboxConn, type MailboxKind, MailboxOutgoing, type MailboxPort, type MailboxTokens } from "../../../../../ports/mailbox.ts";
import type { SecretBoxPort } from "../../../../../ports/secret-box.ts";
import type { Secret } from "../../config/secret.ts";
import { consentUrl, exchangeCode, oauthState, OAuthRefused, pkcePair, refreshTokens, revokeToken, type FetchLike, type OAuthClient, type UsedNonces } from "../../oauth/oauth.ts";

export type GmailEndpoints = { auth: string; token: string; revoke: string; api: string };
/** What a grant may hold: the scopes asked for, plus Google's sign-in scopes it can add. Anything else (Drive, labels, a
 *  scope that changes mail) is refused and revoked, never stored (an allow-list; break r1 m3). */
const ALLOWED_GRANT = new Set<string>([...MAILBOX_SCOPES.GOOGLE, "openid", "email", "profile", "https://www.googleapis.com/auth/userinfo.email", "https://www.googleapis.com/auth/userinfo.profile"]);

/** Google's own addresses (sources above). Tests point these at a stand-in server. */
export const GMAIL_ENDPOINTS: GmailEndpoints = Object.freeze({ auth: "https://accounts.google.com/o/oauth2/v2/auth", token: "https://oauth2.googleapis.com/token", revoke: "https://oauth2.googleapis.com/revoke", api: "https://gmail.googleapis.com/" });

export type GmailOptions = {
  clientId: string;
  clientSecret: Secret;
  redirectUri: string;
  box: SecretBoxPort;
  fetch?: FetchLike;
  now?: () => number;
  nonces?: UsedNonces;
  timeoutMs?: number;
  /** Tests only: Google's addresses. */
  endpoints?: Partial<GmailEndpoints>;
};

/** The state's purpose names the role, so the role comes back from the seal, never from the browser. */
const PURPOSE: Record<MailboxKind, string> = { FIRM: "mailbox-firm", PERSONAL: "mailbox-personal" };
const INVALID_STATE = () => new MailboxRefused("STATE_INVALID", "The sign-in link is not valid or has expired: start again.");
const REVOKED = () => new MailboxRefused("REVOKED", "The mailbox refused the connection: reconnect.");
const refusal = (e: unknown, grant: "CODE_REFUSED" | "REVOKED"): MailboxRefused => {
  if (e instanceof MailboxRefused) return e;
  if (e instanceof OAuthRefused) {
    if (e.code === "INVALID_GRANT") return grant === "REVOKED" ? REVOKED() : new MailboxRefused("CODE_REFUSED", "The sign-in code was refused: start again.");
    if (e.code === "TIMEOUT") return new MailboxRefused("TIMEOUT", "The mailbox provider did not answer in time.");
    return new MailboxRefused("PROVIDER_ERROR", "The mailbox provider did not answer as expected.");
  }
  return new MailboxRefused("PROVIDER_ERROR", "The mailbox provider could not be reached.");
};

/** "Client A <a@b.example>" → "a@b.example"; a list of them split on commas outside quotes and angle brackets. */
export function addressesOf(header: string | undefined): string[] {
  if (!header) return [];
  const out: string[] = [];
  let depth = 0, quoted = false, cur = "";
  for (const c of header) {
    if (c === '"') quoted = !quoted;
    else if (!quoted && c === "<") depth++;
    else if (!quoted && c === ">") depth = Math.max(0, depth - 1);
    if (c === "," && !quoted && depth === 0) { out.push(cur); cur = ""; } else cur += c;
  }
  out.push(cur);
  return out.map((p) => (/<([^<>]+)>/.exec(p)?.[1] ?? p).trim().toLowerCase()).filter((a) => a.includes("@")).slice(0, 500);
}

type Part = { mimeType?: string; body?: { data?: string }; parts?: Part[]; headers?: { name: string; value: string }[] };
function plainText(p: Part | undefined): string | null {
  if (!p) return null;
  if (p.mimeType === "text/plain" && p.body?.data) return Buffer.from(p.body.data, "base64url").toString("utf8");
  for (const c of p.parts ?? []) { const t = plainText(c); if (t !== null) return t; }
  return null;
}
/** RFC 2047 for a header with any non-ASCII character. */
const header = (v: string) => (/^[\x20-\x7e]*$/.test(v) ? v : `=?UTF-8?B?${Buffer.from(v, "utf8").toString("base64")}?=`);

export class GmailMailbox implements MailboxPort {
  readonly provider = "GOOGLE" as const;
  private readonly client: OAuthClient;
  private readonly states: Record<MailboxKind, ReturnType<typeof oauthState>>;
  private readonly f: FetchLike;
  private readonly now: () => number;
  private readonly timeoutMs: number;
  private readonly api: string;

  constructor(o: GmailOptions) {
    const ep = { ...GMAIL_ENDPOINTS, ...o.endpoints };
    this.client = { provider: "GOOGLE", authUrl: ep.auth, tokenUrl: ep.token, revokeUrl: ep.revoke, clientId: o.clientId, clientSecret: o.clientSecret, redirectUri: o.redirectUri };
    this.now = o.now ?? Date.now;
    this.states = { FIRM: oauthState(o.box, PURPOSE.FIRM, { now: this.now, nonces: o.nonces }), PERSONAL: oauthState(o.box, PURPOSE.PERSONAL, { now: this.now, nonces: o.nonces }) };
    this.f = o.fetch ?? (fetch as unknown as FetchLike);
    this.timeoutMs = o.timeoutMs ?? 15_000;
    this.api = ep.api;
  }

  async authUrl(who: MailboxAuthState): Promise<{ url: string }> {
    const w = MailboxAuthState.parse(who), pkce = pkcePair();
    const state = this.states[w.kind].issue({ provider: "GOOGLE", firmId: w.firm_id, staffId: w.staff_id, verifier: pkce.verifier });
    return { url: consentUrl(this.client, MAILBOX_SCOPES.GOOGLE, state, pkce.challenge, { access_type: "offline", prompt: "consent" }) };
  }

  async exchange(code: string, state: string): Promise<MailboxGrant> {
    // The role is the purpose the state was sealed for: only the right one opens it (and only that one takes its nonce).
    let claims: { provider: string; firmId: string; staffId: string; verifier: string } | null = null, kind: MailboxKind = "FIRM";
    for (const k of ["FIRM", "PERSONAL"] as const) { try { claims = this.states[k].take(state); kind = k; break; } catch { /* the other role, or refused */ } }
    if (!claims || claims.provider !== "GOOGLE") throw INVALID_STATE();
    const t = await exchangeCode(this.client, this.f, code, claims.verifier, this.timeoutMs).catch((e) => { throw refusal(e, "CODE_REFUSED"); });
    if (!t.refreshToken) {
      await revokeToken(this.client, this.f, t.accessToken, this.timeoutMs).catch(() => false);
      throw new MailboxRefused("PROVIDER_ERROR", "Google gave no lasting access: start again and allow access.");
    }
    if (t.scopes.some((x) => FORBIDDEN_SCOPE.test(x) || !ALLOWED_GRANT.has(x))) {
      await revokeToken(this.client, this.f, t.refreshToken, this.timeoutMs).catch(() => false);
      throw new MailboxRefused("PROVIDER_ERROR", "Google granted more access than we ask for: start again.");
    }
    if (MAILBOX_SCOPES.GOOGLE.some((x) => !t.scopes.includes(x))) {
      await revokeToken(this.client, this.f, t.refreshToken, this.timeoutMs).catch(() => false);
      throw new MailboxRefused("PROVIDER_ERROR", "Email access was not fully allowed: start again and allow every permission Google asks for.");
    }
    const g = MailboxGrant.safeParse({ provider: "GOOGLE", firm_id: claims.firmId, staff_id: claims.staffId, kind,
      tokens: { access_token: t.accessToken, refresh_token: t.refreshToken, expires_at: new Date(this.now() + t.expiresInS * 1000).toISOString() },
      granted_scopes: [...new Set(t.scopes)].filter((x) => /^[!-~]{1,1024}$/.test(x)).slice(0, 50) });
    if (!g.success) {
      await revokeToken(this.client, this.f, t.refreshToken, this.timeoutMs).catch(() => false);
      throw new MailboxRefused("PROVIDER_ERROR", "Google's token answer was not readable.");
    }
    return g.data;
  }

  async refresh(tokens: MailboxTokens): Promise<MailboxTokens> {
    const t = await refreshTokens(this.client, this.f, tokens.refresh_token, this.timeoutMs).catch((e) => { throw refusal(e, "REVOKED"); });
    return { access_token: t.accessToken, refresh_token: t.refreshToken ?? tokens.refresh_token, expires_at: new Date(this.now() + t.expiresInS * 1000).toISOString() };
  }

  /** One Gmail API call with the connection's token; a 401 refreshes once (onTokens told) and retries. */
  private async call(conn: MailboxConn, method: "GET" | "POST", path: string, body?: unknown): Promise<{ status: number; json: Record<string, unknown> }> {
    const go = async () => {
      try {
        const r = await this.f(`${this.api}gmail/v1/users/me/${path}`, { method, signal: AbortSignal.timeout(this.timeoutMs),
          headers: { authorization: `Bearer ${conn.tokens.access_token}`, accept: "application/json", ...(body === undefined ? {} : { "content-type": "application/json" }) },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
        return { status: r.status, text: await r.text() };
      } catch (e) {
        throw e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError") ? new MailboxRefused("TIMEOUT", "The mailbox provider did not answer in time.") : refusal(e, "REVOKED");
      }
    };
    let r = await go();
    if (r.status === 401) {
      conn.tokens = await this.refresh(conn.tokens);
      await conn.onTokens?.(conn.tokens);
      r = await go();
      if (r.status === 401) throw REVOKED();
    }
    let json: Record<string, unknown> = {};
    try { const v: unknown = r.text ? JSON.parse(r.text) : {}; if (v && typeof v === "object") json = v as Record<string, unknown>; } catch { /* not JSON */ }
    if (r.status === 404) throw new MailboxRefused("NOT_FOUND", "Not found in the mailbox.");
    if (r.status < 200 || r.status > 299) throw new MailboxRefused("PROVIDER_ERROR", "The mailbox provider did not answer as expected.");
    return { status: r.status, json };
  }

  async probe(conn: MailboxConn): Promise<MailboxProbe> {
    const { json } = await this.call(conn, "GET", "profile");
    const r = MailboxProbe.safeParse({ address: typeof json.emailAddress === "string" ? json.emailAddress.toLowerCase() : null, cursor: typeof json.historyId === "string" ? json.historyId : null });
    if (!r.success) throw new MailboxRefused("PROVIDER_ERROR", "The mailbox did not say whose it is.");
    return r.data;
  }

  async listChanges(conn: MailboxConn, cursor: string): Promise<MailboxChanges> {
    const q = new URLSearchParams({ startHistoryId: cursor, historyTypes: "messageAdded", maxResults: "100" });
    const { json } = await this.call(conn, "GET", `history?${q}`);
    const history = Array.isArray(json.history) ? json.history as { id?: string; messagesAdded?: { message?: { id?: string } }[] }[] : [];
    // maxResults counts history records, and one record can add several messages: whole records are taken while their ids
    // fit in 100, and the cursor is the last record taken, never past an id not returned (fresh review I2). The next
    // call starts after it.
    const ids: string[] = [];
    let last: string | null = null, cut = false;
    for (const h of history) {
      const add = (h.messagesAdded ?? []).map((a) => a.message?.id).filter((x): x is string => typeof x === "string" && !ids.includes(x));
      if (ids.length + new Set(add).size > 100) { cut = true; break; }
      for (const x of add) if (!ids.includes(x)) ids.push(x);
      if (typeof h.id === "string") last = h.id;
    }
    if (cut && last === null) throw new MailboxRefused("PROVIDER_ERROR", "One change in the mailbox is too large to read.");
    const next = cut || typeof json.nextPageToken === "string" ? last : json.historyId;
    return MailboxChanges.parse({ message_ids: ids, cursor: typeof next === "string" ? next : cursor });
  }

  async fetchMessage(conn: MailboxConn, id: string): Promise<MailboxMessage> {
    if (!/^[A-Za-z0-9_-]{1,200}$/.test(id)) throw new MailboxRefused("NOT_FOUND", "Not found in the mailbox.");
    const { json } = await this.call(conn, "GET", `messages/${id}?format=full`);
    const payload = json.payload as Part | undefined;
    const h = (n: string) => payload?.headers?.find((x) => x.name.toLowerCase() === n)?.value;
    const ms = Number(json.internalDate);
    const r = MailboxMessage.safeParse({
      provider_message_id: json.id, thread_key: json.threadId, rfc_message_id: h("message-id") ?? null, in_reply_to: h("in-reply-to") ?? null,
      from: addressesOf(h("from"))[0] ?? "", to: addressesOf(h("to")), cc: addressesOf(h("cc")), subject: h("subject") ?? null,
      sent_at: new Date(Number.isFinite(ms) ? ms : 0).toISOString(), text: (plainText(payload) ?? "").slice(0, 1_000_000),
    });
    if (!r.success) throw new MailboxRefused("PROVIDER_ERROR", "The message could not be read.");
    return r.data;
  }

  async send(conn: MailboxConn, input: MailboxOutgoing): Promise<{ provider_message_id: string }> {
    // Checked here too (PF-19mi part 2): every header value is one line, so nothing can add a header of its own.
    const m = MailboxOutgoing.parse(input);
    // PF-19mi part 2 (AG-10-9): a reply keeps In-Reply-To and the whole References chain (RFC 5322 §3.6.4: the parent's
    // References, then the parent's Message-ID), Cc as given, and is sent in the provider's thread (threadId).
    const refs = [...new Set([...(m.references ?? []), ...(m.in_reply_to ? [m.in_reply_to] : [])])];
    const lines = [`To: ${m.to.join(",\r\n ")}`, ...(m.cc?.length ? [`Cc: ${m.cc.join(",\r\n ")}`] : []), `Subject: ${header(m.subject)}`,
      ...(m.in_reply_to ? [`In-Reply-To: ${m.in_reply_to}`] : []), ...(refs.length ? [`References: ${refs.join("\r\n ")}`] : []),   // folded, one id (and one Cc) a line (RFC 5322 §2.2.3: lines of at most 998; break m6, PF-19mi-2b nit A)
      "MIME-Version: 1.0", "Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: base64", "", Buffer.from(m.text, "utf8").toString("base64")];
    const { json } = await this.call(conn, "POST", "messages/send", { raw: Buffer.from(lines.join("\r\n"), "utf8").toString("base64url"), ...(m.thread_key ? { threadId: m.thread_key } : {}) });
    if (typeof json.id !== "string" || !json.id) throw new MailboxRefused("PROVIDER_ERROR", "The mailbox did not confirm the message.");
    return { provider_message_id: json.id };
  }

  async revoke(tokens: MailboxTokens): Promise<boolean> {
    // Both tokens are sent, each on its own (a timeout on one never skips the other; break r1 M3). Confirmed means Google
    // took the refresh token, the lasting access; the access token's answer is not counted, because once the refresh
    // token is revoked Google may already refuse it as invalid (the stand-in does), and it ends at its expiry anyway.
    const one = (t: string) => revokeToken(this.client, this.f, t, this.timeoutMs).catch(() => false);
    const lasting = await one(tokens.refresh_token);
    await one(tokens.access_token);
    return lasting;
  }
}
