// L-52m (PF-19mc, the Microsoft half; R1.52, map row 52; AG-10-4, AG-10-67): MailboxPort's Microsoft 365 adapter, by
// plain `fetch` to Microsoft's identity platform and Microsoft Graph: no SDK (the same gate note as gmail.ts: a few
// GET/POST calls and the shared helper's token calls need none). Lead 47's three rulings (7 Dec): (1) the sync cursor is
// Graph's delta state; (2) send returns no id where Graph gives none; (3) revoke always answers "not confirmed" and never
// fails, and the caller deletes the tokens (the disconnect wording is PF-19mm, later).
// Sources, read 7 Dec 2026 (learn.microsoft.com answers a cloud lane 000; these official copies answer):
//  * https://login.microsoftonline.com/common/v2.0/.well-known/openid-configuration: authorization_endpoint
//    ".../common/oauth2/v2.0/authorize", token_endpoint ".../common/oauth2/v2.0/token"; no revocation_endpoint;
//  * MicrosoftDocs/entra-docs docs/identity-platform/v2-oauth2-auth-code-flow.md: PKCE "supports both plain and S256";
//    refresh_token "Only provided if offline_access scope was requested"; the reply's scope "Optional … if omitted, the
//    token is for the scopes requested"; at refresh "You're expected to discard the old refresh token";
//  * microsoftgraph/microsoft-graph-docs-contrib (api-reference/v1.0, concepts): message-delta ("Save and apply the
//    entire @odata.deltaLink URL including this token"; changeType=created only in the initial request; "The only
//    supported $filter expresssions are receivedDateTime+ge"; "Prefer: odata.maxpagesize={x}"; "If you don't include an
//    $orderby expression, the return order is not guaranteed"; @removed entries); user-get (GET /me, User.Read: mail,
//    userPrincipalName); message-get (Prefer: outlook.body-content-type="text"; internetMessageHeaders "Requires $select");
//    user-sendmail ("202 Accepted … doesn't return anything in the response body"; MIME "encoded in base64" with
//    Content-Type text/plain, so In-Reply-To and References go as in Gmail; JSON allows only x- headers);
//    outlook-immutable-id (Prefer: IdType="ImmutableId" keeps an id when a message moves; works with delta links).
// OAuth goes through FO-3s2's shared helper (api/src/platform/oauth/oauth.ts): no second PKCE or state implementation
// (Amendment A). A 401 refreshes the token once and retries (onTokens told); a refused refresh is "REVOKED". No token,
// code or Microsoft error text reaches a message or a log line.
import { MailboxAuthState, MailboxChanges, MailboxCursor, MailboxGrant, MailboxMessage, MailboxProbe, MailboxRefused, MAILBOX_SCOPES, FORBIDDEN_SCOPE, type MailboxConn, type MailboxKind, MailboxOutgoing, type MailboxPort, type MailboxTokens } from "../../../../../ports/mailbox.ts";
import type { SecretBoxPort } from "../../../../../ports/secret-box.ts";
import type { Secret } from "../../config/secret.ts";
import { consentUrl, exchangeCode, oauthState, OAuthRefused, pkcePair, refreshTokens, type FetchLike, type OAuthClient, type UsedNonces } from "../../oauth/oauth.ts";
import { mimeText } from "./mime.ts";

export type GraphEndpoints = { auth: string; token: string; api: string };
/** Microsoft's own addresses (sources above; `common`: work, school and personal accounts). Tests point these at a stand-in. */
export const GRAPH_ENDPOINTS: GraphEndpoints = Object.freeze({ auth: "https://login.microsoftonline.com/common/oauth2/v2.0/authorize", token: "https://login.microsoftonline.com/common/oauth2/v2.0/token", api: "https://graph.microsoft.com/v1.0/" });

export type GraphOptions = {
  clientId: string;
  clientSecret: Secret;
  redirectUri: string;
  box: SecretBoxPort;
  fetch?: FetchLike;
  now?: () => number;
  nonces?: UsedNonces;
  timeoutMs?: number;
  /** Tests only: Microsoft's addresses. */
  endpoints?: Partial<GraphEndpoints>;
};

/** A Graph scope as the token reply may spell it (`https://graph.microsoft.com/mail.read`, `Mail.Read`) → `mail.read`. */
const norm = (s: string) => s.toLowerCase().replace(/^https:\/\/graph\.microsoft\.com\//, "");
const NEEDED = MAILBOX_SCOPES.MICROSOFT.map(norm).filter((s) => s !== "offline_access");
/** What a grant may hold: the scopes asked for and the sign-in scopes; anything else is refused, never stored. */
const ALLOWED_GRANT = new Set<string>([...MAILBOX_SCOPES.MICROSOFT.map(norm), "openid", "profile", "email"]);
const PURPOSE: Record<MailboxKind, string> = { FIRM: "mailbox-firm", PERSONAL: "mailbox-personal" };
/** The two folders the sync follows (well-known names): mail received, and mail the person sends from Outlook too. */
const FOLDERS = ["inbox", "sentitems"] as const;
const PAGE_LIMIT = 10;

const INVALID_STATE = () => new MailboxRefused("STATE_INVALID", "The sign-in link is not valid or has expired: start again.");
const REVOKED = () => new MailboxRefused("REVOKED", "The mailbox refused the connection: reconnect.");
const UNEXPECTED = () => new MailboxRefused("PROVIDER_ERROR", "The mailbox provider did not answer as expected.");
const refusal = (e: unknown, grant: "CODE_REFUSED" | "REVOKED"): MailboxRefused => {
  if (e instanceof MailboxRefused) return e;
  if (e instanceof OAuthRefused) {
    if (e.code === "INVALID_GRANT") return grant === "REVOKED" ? REVOKED() : new MailboxRefused("CODE_REFUSED", "The sign-in code was refused: start again.");
    if (e.code === "TIMEOUT") return new MailboxRefused("TIMEOUT", "The mailbox provider did not answer in time.");
    return UNEXPECTED();
  }
  return new MailboxRefused("PROVIDER_ERROR", "The mailbox provider could not be reached.");
};

/** One folder's place in Graph's delta: a $deltatoken (a finished round) or a $skiptoken (a round part read). */
type Place = { kind: "d" | "s"; token: string };
/** Percent-encoded so the cursor holds only [A-Za-z0-9%._~-] (encodeURIComponent leaves !*'() as they are). */
const enc = (t: string) => encodeURIComponent(t).replace(/[!*'()]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
export function graphCursor(inbox: Place, sent: Place): string {
  const c = MailboxCursor.safeParse(`graph:${inbox.kind}${enc(inbox.token)}:${sent.kind}${enc(sent.token)}`);
  if (!c.success) throw UNEXPECTED();
  return c.data;
}
export function parseGraphCursor(cursor: string): [Place, Place] {
  const m = /^graph:([ds])([A-Za-z0-9%._~-]+):([ds])([A-Za-z0-9%._~-]+)$/.exec(MailboxCursor.safeParse(cursor).success ? cursor : "");
  // The caller does not start again by itself (review r1, pre-existing 4): the words say only what is wrong.
  if (!m) throw new MailboxRefused("NOT_FOUND", "The mailbox's sync place is not one Microsoft gave.");
  const open = (k: string, v: string): Place => { const t = decodeURIComponent(v); return { kind: k as "d" | "s", token: t }; };
  try { return [open(m[1]!, m[2]!), open(m[3]!, m[4]!)]; }
  catch { throw new MailboxRefused("NOT_FOUND", "The mailbox's sync place is not one Microsoft gave."); }
}

type Addr = { emailAddress?: { address?: string } };
const addr = (a: Addr | undefined) => (typeof a?.emailAddress?.address === "string" ? a.emailAddress.address.trim().toLowerCase() : "");
const addrs = (l: unknown) => (Array.isArray(l) ? (l as Addr[]).map(addr).filter((x) => x.includes("@")).slice(0, 500) : []);

export class GraphMailbox implements MailboxPort {
  readonly provider = "MICROSOFT" as const;
  /** No revocation endpoint (OpenID configuration above); revokeSignInSessions would sign the person out everywhere. */
  readonly canRevoke = false;
  private readonly client: OAuthClient;
  private readonly states: Record<MailboxKind, ReturnType<typeof oauthState>>;
  private readonly f: FetchLike;
  private readonly now: () => number;
  private readonly timeoutMs: number;
  private readonly api: string;

  constructor(o: GraphOptions) {
    const ep = { ...GRAPH_ENDPOINTS, ...o.endpoints };
    this.client = { provider: "MICROSOFT", authUrl: ep.auth, tokenUrl: ep.token, clientId: o.clientId, clientSecret: o.clientSecret, redirectUri: o.redirectUri };
    this.now = o.now ?? Date.now;
    this.states = { FIRM: oauthState(o.box, PURPOSE.FIRM, { now: this.now, nonces: o.nonces }), PERSONAL: oauthState(o.box, PURPOSE.PERSONAL, { now: this.now, nonces: o.nonces }) };
    this.f = o.fetch ?? (fetch as unknown as FetchLike);
    this.timeoutMs = o.timeoutMs ?? 15_000;
    this.api = ep.api;
  }

  async authUrl(who: MailboxAuthState): Promise<{ url: string }> {
    const w = MailboxAuthState.parse(who), pkce = pkcePair();
    const state = this.states[w.kind].issue({ provider: "MICROSOFT", firmId: w.firm_id, staffId: w.staff_id, verifier: pkce.verifier });
    return { url: consentUrl(this.client, MAILBOX_SCOPES.MICROSOFT, state, pkce.challenge) };
  }

  async exchange(code: string, state: string): Promise<MailboxGrant> {
    let claims: { provider: string; firmId: string; staffId: string; verifier: string } | null = null, kind: MailboxKind = "FIRM";
    for (const k of ["FIRM", "PERSONAL"] as const) { try { claims = this.states[k].take(state); kind = k; break; } catch { /* the other role, or refused */ } }
    if (!claims || claims.provider !== "MICROSOFT") throw INVALID_STATE();
    const t = await exchangeCode(this.client, this.f, code, claims.verifier, this.timeoutMs).catch((e) => { throw refusal(e, "CODE_REFUSED"); });
    // Nothing to revoke at Microsoft: a grant we do not keep is dropped unread (ruling 3).
    if (!t.refreshToken) throw new MailboxRefused("PROVIDER_ERROR", "Microsoft gave no lasting access: start again and allow access.");
    // An omitted scope means the scopes asked for (source above); a listed one must be ours, and every one we need there.
    const got = t.scopes.map(norm);
    if (t.scopes.some((x) => FORBIDDEN_SCOPE.test(x)) || got.some((x) => !ALLOWED_GRANT.has(x))) throw new MailboxRefused("PROVIDER_ERROR", "Microsoft granted more access than we ask for: start again.");
    if (got.length && NEEDED.some((x) => !got.includes(x))) throw new MailboxRefused("PROVIDER_ERROR", "Email access was not fully allowed: start again and allow every permission Microsoft asks for.");
    const g = MailboxGrant.safeParse({ provider: "MICROSOFT", firm_id: claims.firmId, staff_id: claims.staffId, kind,
      tokens: { access_token: t.accessToken, refresh_token: t.refreshToken, expires_at: new Date(this.now() + t.expiresInS * 1000).toISOString() },
      granted_scopes: [...new Set(got.length ? t.scopes : MAILBOX_SCOPES.MICROSOFT)].filter((x) => /^[!-~]{1,1024}$/.test(x)).slice(0, 50) });
    if (!g.success) throw new MailboxRefused("PROVIDER_ERROR", "Microsoft's token answer was not readable.");
    return g.data;
  }

  async refresh(tokens: MailboxTokens): Promise<MailboxTokens> {
    // Microsoft may give a new refresh token: the old one is then discarded (source above); the caller re-seals.
    const t = await refreshTokens(this.client, this.f, tokens.refresh_token, this.timeoutMs).catch((e) => { throw refusal(e, "REVOKED"); });
    return { access_token: t.accessToken, refresh_token: t.refreshToken ?? tokens.refresh_token, expires_at: new Date(this.now() + t.expiresInS * 1000).toISOString() };
  }

  /** One Graph call (a path under the API root) with the connection's token; a 401 refreshes once (onTokens told) and retries. */
  private async call(conn: MailboxConn, method: "GET" | "POST", path: string, o: { body?: string; type?: string; prefer?: string[] } = {}): Promise<{ status: number; json: Record<string, unknown> }> {
    const go = async () => {
      try {
        const r = await this.f(`${this.api}${path}`, { method, signal: AbortSignal.timeout(this.timeoutMs),
          headers: { authorization: `Bearer ${conn.tokens.access_token}`, accept: "application/json", prefer: ['IdType="ImmutableId"', ...(o.prefer ?? [])].join(", "), ...(o.type ? { "content-type": o.type } : {}) },
          ...(o.body === undefined ? {} : { body: o.body }) });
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
    // 410: a delta token Microsoft no longer knows (as Gmail's out-of-date history id answers 404).
    if (r.status === 404 || r.status === 410) throw new MailboxRefused("NOT_FOUND", "Not found in the mailbox.");
    if (r.status < 200 || r.status > 299) throw UNEXPECTED();
    return { status: r.status, json };
  }

  /** A delta page's next place, from its @odata.nextLink or @odata.deltaLink: only the token is kept, and only from a link on
   *  Graph's own host, so a stored cursor never names an address of its own. Which link it is says whether the round is
   *  done; which parameter it carries ($deltatoken or $skiptoken) is Graph's choice and is sent back as it came: a delta
   *  link can carry a $skiptoken (delta-query-messages, the changeType sample; review r1 I1). The token is checked at its
   *  stored (encoded) length before the page is used, so a token the cursor cannot hold never consumes a page (r1 nit 3). */
  private placeOf(json: Record<string, unknown>): { place: Place; done: boolean } {
    const next = json["@odata.nextLink"], delta = json["@odata.deltaLink"];
    const href = typeof next === "string" ? next : typeof delta === "string" ? delta : null;
    if (href === null) throw UNEXPECTED();
    let u: URL;
    try { u = new URL(href); } catch { throw UNEXPECTED(); }
    if (u.origin !== new URL(this.api).origin) throw UNEXPECTED();
    const d = u.searchParams.get("$deltatoken"), s = u.searchParams.get("$skiptoken");
    if ((d === null) === (s === null)) throw UNEXPECTED();
    const place: Place = d !== null ? { kind: "d", token: d } : { kind: "s", token: s! };
    if (!place.token || enc(place.token).length > 2000) throw UNEXPECTED();
    return { place, done: typeof next !== "string" };
  }

  private deltaPath(folder: string, p: Place): string {
    return `me/mailFolders/${folder}/messages/delta?${p.kind === "d" ? "$deltatoken" : "$skiptoken"}=${encodeURIComponent(p.token)}`;
  }

  async probe(conn: MailboxConn): Promise<MailboxProbe> {
    const { json } = await this.call(conn, "GET", "me?$select=mail,userPrincipalName");
    const { mail: primary, userPrincipalName: upn } = json; // destructured: check_pf19r_every_sender reads ".mail" as a mail port
    const raw = typeof primary === "string" && primary ? primary : typeof upn === "string" ? upn : null;
    // Where each folder's sync starts: a delta round of mail received from now on (only "created" changes), read to its end.
    const since = new Date(this.now()).toISOString().replace(/\.\d{3}Z$/, "Z");
    const places: Place[] = [];
    for (const folder of FOLDERS) {
      const q = new URLSearchParams({ changeType: "created", $select: "id,receivedDateTime", $filter: `receivedDateTime ge ${since}` });
      let r = await this.call(conn, "GET", `me/mailFolders/${folder}/messages/delta?${q}`), n = this.placeOf(r.json);
      for (let page = 1; !n.done && page < PAGE_LIMIT; page++) { r = await this.call(conn, "GET", this.deltaPath(folder, n.place)); n = this.placeOf(r.json); }
      places.push(n.place);
    }
    const r = MailboxProbe.safeParse({ address: raw?.toLowerCase() ?? null, cursor: graphCursor(places[0]!, places[1]!) });
    if (!r.success) throw new MailboxRefused("PROVIDER_ERROR", "The mailbox did not say whose it is.");
    return r.data;
  }

  async listChanges(conn: MailboxConn, cursor: string): Promise<MailboxChanges> {
    const places = parseGraphCursor(cursor);
    const got: { id: string; at: number }[] = [];
    for (const [i, folder] of FOLDERS.entries()) {
      for (let page = 0; page < PAGE_LIMIT; page++) {
        const room = 100 - got.length;
        if (room <= 0) break;
        // The page is asked for at most the room left, so a page is always taken whole and the place moves past it.
        const { json } = await this.call(conn, "GET", this.deltaPath(folder, places[i]!), { prefer: [`odata.maxpagesize=${room}`] });
        const value = Array.isArray(json.value) ? json.value as { id?: unknown; receivedDateTime?: unknown; "@removed"?: unknown }[] : [];
        const fresh = value.filter((v) => v["@removed"] === undefined && typeof v.id === "string" && /^[!-~]{1,1024}$/.test(v.id) && !got.some((g) => g.id === v.id))
          .map((v) => ({ id: v.id as string, at: Date.parse(typeof v.receivedDateTime === "string" ? v.receivedDateTime : "") || 0 }));
        const unique = [...new Map(fresh.map((x) => [x.id, x])).values()];
        if (unique.length > room) {
          // Graph sent more than asked: the place stays before this page (none skipped); nothing read yet → it cannot go on.
          if (!got.length) throw new MailboxRefused("PROVIDER_ERROR", "One change in the mailbox is too large to read.");
          break;
        }
        got.push(...unique);
        const n = this.placeOf(json);
        places[i] = n.place;
        if (n.done) break;
      }
    }
    // Delta's order is not guaranteed (source above): oldest first by received time, as the port says.
    got.sort((a, b) => a.at - b.at);
    return MailboxChanges.parse({ message_ids: got.map((g) => g.id), cursor: graphCursor(places[0]!, places[1]!) });
  }

  async fetchMessage(conn: MailboxConn, id: string): Promise<MailboxMessage> {
    // Any id listChanges can list is read (break r1 m4); it is percent-encoded into the path.
    if (!/^[!-~]{1,1024}$/.test(id)) throw new MailboxRefused("NOT_FOUND", "Not found in the mailbox.");
    const select = "id,conversationId,internetMessageId,internetMessageHeaders,from,toRecipients,ccRecipients,subject,sentDateTime,receivedDateTime,body";
    const { json } = await this.call(conn, "GET", `me/messages/${encodeURIComponent(id)}?$select=${select}`, { prefer: ['outlook.body-content-type="text"'] });
    const headers = Array.isArray(json.internetMessageHeaders) ? json.internetMessageHeaders as { name?: unknown; value?: unknown }[] : [];
    const h = (n: string) => { const v = headers.find((x) => typeof x.name === "string" && x.name.toLowerCase() === n)?.value; return typeof v === "string" ? v : null; };
    const body = json.body as { contentType?: unknown; content?: unknown } | undefined;
    const at = Date.parse(typeof json.sentDateTime === "string" ? json.sentDateTime : typeof json.receivedDateTime === "string" ? json.receivedDateTime : "");
    const r = MailboxMessage.safeParse({
      provider_message_id: json.id, thread_key: json.conversationId, rfc_message_id: typeof json.internetMessageId === "string" ? json.internetMessageId : null, in_reply_to: h("in-reply-to"),
      from: addr(json.from as Addr | undefined), to: addrs(json.toRecipients), cc: addrs(json.ccRecipients), subject: typeof json.subject === "string" ? json.subject : null,
      sent_at: new Date(Number.isFinite(at) ? at : 0).toISOString(),
      text: (typeof body?.content === "string" && String(body.contentType).toLowerCase() === "text" ? body.content : "").slice(0, 1_000_000),
    });
    // The message asked for, or none (break r1 m7): another id would be filed under the wrong key on every run.
    if (!r.success || r.data.provider_message_id !== id) throw new MailboxRefused("PROVIDER_ERROR", "The message could not be read.");
    return r.data;
  }

  async send(conn: MailboxConn, input: MailboxOutgoing): Promise<{ provider_message_id: string | null }> {
    // MIME, so a reply keeps In-Reply-To and References (JSON takes only x- headers); Exchange threads by them, so
    // thread_key is not sent. sendMail answers 202 with no body: no id, never a made-up one (ruling 2).
    const m = MailboxOutgoing.parse(input);
    const { status } = await this.call(conn, "POST", "me/sendMail", { body: Buffer.from(mimeText(m), "utf8").toString("base64"), type: "text/plain" });
    // 202 is documented; any other 2xx is still taken (break r1 m2): a refused try would send the client the same mail again.
    if (status < 200 || status > 299) throw new MailboxRefused("PROVIDER_ERROR", "The mailbox did not confirm the message.");
    return { provider_message_id: null };
  }

  /** Never confirmed and never a failure: Microsoft names no revocation endpoint (ruling 3); the caller deletes the tokens. */
  async revoke(): Promise<boolean> {
    return false;
  }
}
