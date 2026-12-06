// FO-3s2 Amendment A (P-526: one OAuth helper for Google and Microsoft, for the calendar rows FO-3s2/FO-3s3 and the mailbox
// row PF-19mc; whichever lands second reuses it and adds only its own scopes and API calls). OAuth 2.0 authorisation code
// with PKCE (S256) for a person connecting their own account:
//  * the state is SEALED by SecretBoxPort for (firm, person, purpose "oauth-<what>"): it names the provider, the PKCE
//    verifier, a nonce and a 10-minute expiry. Anyone can read the firm and person ids beside it (they are ids, not
//    secrets), nobody can read or change the rest: a forged, edited, swapped or expired state is refused, and the
//    verifier never leaves the server unsealed. Each nonce is taken once (UsedNonces), so a state replays nowhere;
//  * code exchange, refresh and revoke are form POSTs through `fetch`, each with a time limit (5 s by default); no answer
//    in time is "TIMEOUT"; the provider's "invalid_grant" is "INVALID_GRANT" (a used or expired code at exchange, a
//    revoked or expired refresh token at refresh: the caller names which);
//  * no value here is logged; an error's message never holds a token, a code, a verifier or the provider's reply.
// Endpoints, field names and the S256 rule: read in Google's own Node library, google-auth-library 11.3.4
// (build/src/auth/oauth2client.js: oauth2AuthBaseUrl, oauth2TokenUrl, oauth2RevokeUrl, getTokenAsync,
// refreshTokenNoCache, generateCodeVerifierAsync), and RFC 6749 / RFC 7636. No package is added (plain fetch, node:crypto).
import { createHash, randomBytes } from "node:crypto";
import { SecretRefused, type SecretBoxPort } from "../../../../ports/secret-box.ts";
import type { Secret } from "../config/secret.ts";

export type OAuthRefusedCode = "STATE_INVALID" | "INVALID_GRANT" | "TIMEOUT" | "PROVIDER_ERROR";
/** A refusal. The message never holds a token, a code, a verifier or a provider's raw reply. */
export class OAuthRefused extends Error {
  constructor(readonly code: OAuthRefusedCode, message: string, readonly status?: number) { super(message); this.name = "OAuthRefused"; }
}

/** One OAuth client registration (one per provider, P-526: the calendar and the mailbox share it). */
export type OAuthClient = {
  provider: string;
  authUrl: string;
  tokenUrl: string;
  revokeUrl?: string;
  clientId: string;
  clientSecret: Secret;
  redirectUri: string;
};

export type FetchLike = (url: string, init: { method: string; headers: Record<string, string>; body?: string; signal?: AbortSignal }) => Promise<{ status: number; json(): Promise<unknown>; text(): Promise<string> }>;

export const STATE_TTL_MS = 10 * 60_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const b64url = (b: Buffer) => b.toString("base64url");

/** RFC 7636: a 43-128 character verifier of unreserved characters, and its S256 challenge. */
export function pkcePair(): { verifier: string; challenge: string } {
  const verifier = b64url(randomBytes(64)); // 86 characters of [A-Za-z0-9_-]
  return { verifier, challenge: b64url(createHash("sha256").update(verifier).digest()) };
}

/** Where taken nonces are kept until their state expires. The default is per process (each state is also bound to
 *  one code, and the provider refuses a used code: "invalid_grant"). */
export interface UsedNonces { take(nonce: string, expiresAt: number, now: number): boolean }
export function memoryNonces(max = 10_000): UsedNonces {
  const seen = new Map<string, number>();
  return {
    take(nonce, expiresAt, now) {
      for (const [n, x] of seen) if (x <= now) seen.delete(n);
      if (seen.has(nonce)) return false;
      // Full (break m4): the soonest-ending entry makes room, so sign-in never stops for everyone; a state whose entry
      // went early is still bound to one code, which the provider takes once.
      if (seen.size >= max) { let first: string | undefined, at = Infinity; for (const [n, x] of seen) if (x < at) { at = x; first = n; } if (first !== undefined) seen.delete(first); }
      seen.set(nonce, expiresAt);
      return true;
    },
  };
}

export type StateClaims = { provider: string; firmId: string; staffId: string; verifier: string };
const ownerOf = (purpose: string, firmId: string, staffId: string) => ({ firmId, personId: staffId, purpose: `oauth-${purpose}` });

/** The one per-process store every state uses unless a caller names its own, so an adapter built per request still
 *  takes each state once (review round 1 nit 4). */
let shared: UsedNonces | undefined;
const processNonces = (): UsedNonces => (shared ??= memoryNonces());

/** Seals and opens the state for one purpose ("calendar", "mailbox"). */
export function oauthState(box: SecretBoxPort, purpose: string, opts: { now?: () => number; nonces?: UsedNonces } = {}) {
  const now = opts.now ?? Date.now, nonces = opts.nonces ?? processNonces();
  const bad = () => new OAuthRefused("STATE_INVALID", "The sign-in link is not valid or has expired: start again.");
  return {
    issue(c: StateClaims): string {
      if (!UUID.test(c.firmId) || !UUID.test(c.staffId)) throw bad();
      const body = JSON.stringify({ p: c.provider, v: c.verifier, n: b64url(randomBytes(16)), x: now() + STATE_TTL_MS });
      return `${c.firmId}.${c.staffId}.${box.seal(ownerOf(purpose, c.firmId, c.staffId), body)}`;
    },
    /** The claims of a state this server sealed for this purpose, not expired and not taken before; else STATE_INVALID. */
    take(state: string): StateClaims {
      if (typeof state !== "string" || state.length > 4096) throw bad();
      const m = /^([0-9a-f-]{36})\.([0-9a-f-]{36})\.(.+)$/.exec(state);
      if (!m || !UUID.test(m[1]!) || !UUID.test(m[2]!)) throw bad();
      let body: { p?: unknown; v?: unknown; n?: unknown; x?: unknown };
      try { body = JSON.parse(box.open(ownerOf(purpose, m[1]!, m[2]!), m[3]!)); } catch (e) { if (e instanceof SecretRefused || e instanceof SyntaxError) throw bad(); throw e; }
      if (typeof body.p !== "string" || typeof body.v !== "string" || typeof body.n !== "string" || typeof body.x !== "number") throw bad();
      if (body.x <= now() || !nonces.take(body.n, body.x, now())) throw bad();
      return { provider: body.p, firmId: m[1]!, staffId: m[2]!, verifier: body.v };
    },
  };
}

/** The provider's consent page: response_type=code, the scopes, the sealed state, the S256 challenge, and
 *  access_type=offline + prompt=consent (Google: a refresh token at the first exchange). */
export function consentUrl(client: OAuthClient, scopes: readonly string[], state: string, challenge: string, extra: Record<string, string> = {}): string {
  const u = new URL(client.authUrl);
  const q: Record<string, string> = { client_id: client.clientId, redirect_uri: client.redirectUri, response_type: "code", scope: scopes.join(" "), state, code_challenge: challenge, code_challenge_method: "S256", ...extra };
  for (const [k, v] of Object.entries(q)) u.searchParams.set(k, v);
  return u.toString();
}

/** The token endpoint's answer (RFC 6749 §5.1), read strictly. */
export type TokenReply = { accessToken: string; refreshToken: string | null; expiresInS: number; scopes: string[] };

async function post(f: FetchLike, url: string, form: Record<string, string>, timeoutMs: number): Promise<{ status: number; data: Record<string, unknown> }> {
  let res;
  try {
    res = await f(url, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" }, body: new URLSearchParams(form).toString(), signal: AbortSignal.timeout(timeoutMs) });
  } catch (err) {
    if (err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError")) throw new OAuthRefused("TIMEOUT", "The provider did not answer in time.");
    throw new OAuthRefused("PROVIDER_ERROR", "The provider could not be reached.");
  }
  let data: unknown = null;
  try { data = await res.json(); } catch (err) {
    if (err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError")) throw new OAuthRefused("TIMEOUT", "The provider did not answer in time.");
  }
  return { status: res.status, data: data && typeof data === "object" ? (data as Record<string, unknown>) : {} };
}

function readTokens(status: number, d: Record<string, unknown>): TokenReply {
  if (status === 400 && d.error === "invalid_grant") throw new OAuthRefused("INVALID_GRANT", "The provider refused the grant.", status);
  if (status < 200 || status >= 300) throw new OAuthRefused("PROVIDER_ERROR", `The provider answered ${status}.`, status);
  const ok = typeof d.access_token === "string" && d.access_token.length > 0 && typeof d.expires_in === "number" && Number.isInteger(d.expires_in) && d.expires_in > 0 && d.expires_in <= 31_536_000
    && (d.refresh_token === undefined || (typeof d.refresh_token === "string" && d.refresh_token.length > 0)) && (d.scope === undefined || typeof d.scope === "string");
  if (!ok) throw new OAuthRefused("PROVIDER_ERROR", "The provider's token answer was not readable.", status);
  return { accessToken: d.access_token as string, refreshToken: (d.refresh_token as string | undefined) ?? null, expiresInS: d.expires_in as number, scopes: typeof d.scope === "string" ? (d.scope as string).split(" ").filter(Boolean) : [] };
}

/** Code → tokens, with the verifier the state held (RFC 7636 §4.5). */
export async function exchangeCode(client: OAuthClient, f: FetchLike, code: string, verifier: string, timeoutMs = 5000): Promise<TokenReply> {
  if (typeof code !== "string" || code.length < 1 || code.length > 2048) throw new OAuthRefused("INVALID_GRANT", "The provider refused the grant.");
  const r = await post(f, client.tokenUrl, { grant_type: "authorization_code", code, code_verifier: verifier, client_id: client.clientId, client_secret: client.clientSecret.reveal(), redirect_uri: client.redirectUri }, timeoutMs);
  return readTokens(r.status, r.data);
}

/** Refresh token → a new access token (the reply may hold no new refresh token: the old one stays). */
export async function refreshTokens(client: OAuthClient, f: FetchLike, refreshToken: string, timeoutMs = 5000): Promise<TokenReply> {
  const r = await post(f, client.tokenUrl, { grant_type: "refresh_token", refresh_token: refreshToken, client_id: client.clientId, client_secret: client.clientSecret.reveal() }, timeoutMs);
  return readTokens(r.status, r.data);
}

/** Revokes a token at the provider (a disconnect); an answer other than 2xx is reported, never thrown with the token. */
export async function revokeToken(client: OAuthClient, f: FetchLike, token: string, timeoutMs = 5000): Promise<boolean> {
  if (!client.revokeUrl) return false;
  const r = await post(f, client.revokeUrl, { token }, timeoutMs);
  return r.status >= 200 && r.status < 300;
}
