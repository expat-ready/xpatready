// SOCIAL-SIGN-IN part b (design product/screens/social-sign-in/concept.md §2, §3; the founder, 17 Dec 15:4x IST: "use Amazon
// Cognito's own built-in federation … Write no custom OIDC code and add no new library"): SocialPort, the staff pool's
// built-in Google (and one Microsoft) federation, and its Cognito adapter. Only built-in pieces:
//   * Cognito's own OAuth endpoints on the pool's domain: /oauth2/authorize (with identity_provider, so Cognito's page is
//     skipped, and PKCE S256, state, nonce) and /oauth2/token (the code with our verifier, the Social client's secret by
//     HTTP Basic, as Cognito's token-endpoint page says for a client with a secret; a refresh token the same way).
//   * aws-jwt-verify (already in the API) with tokenUse "id" and the Social client: the ID token's signature, issuer,
//     audience and expiry; our nonce is checked by the door.
//   * The AWS SDK we already have: AdminGetUser (the invited person's username and links), AdminLinkProviderForUser
//     (Cognito_Subject = the provider's own subject) and AdminDeleteUser, only ever on a username Cognito made for the
//     provider (`<provider>_<subject>`): the grant cannot be narrowed to such users in IAM, so this adapter refuses any other.
// No token, code, verifier, secret, email or subject is ever logged; an error is logged by its name only.
import { AdminDeleteUserCommand, AdminGetUserCommand, AdminLinkProviderForUserCommand, CognitoIdentityProviderClient } from "@aws-sdk/client-cognito-identity-provider";
import { CognitoJwtVerifier } from "aws-jwt-verify";
import type { Jwks } from "aws-jwt-verify/jwk";
import { problem } from "../keys.ts";

export const SOCIAL_PORT = Symbol("SOCIAL_PORT");
export type SocialProvider = "google" | "microsoft";
/** The pool's provider names (deploy/cdk/lib/service.ts: Cognito's own "Google", our OIDC provider "Microsoft"). */
export const PROVIDER_NAME: Record<SocialProvider, string> = { google: "Google", microsoft: "Microsoft" };
export const SOCIAL_CALLBACK_PATH = "/api/platform/session/social/callback";

/** What the door reads from Cognito's ID token (already verified: signature, issuer, client, expiry). */
export type SocialIdentity = {
  /** The pool user's sub: the invited person's own sub once linked; a new `<provider>_…` user's before. */
  sub: string;
  /** The pool username the token names (cognito:username). */
  username: string;
  /** The provider and its own subject (the token's `identities`), or null for a pool user with no provider. */
  provider: SocialProvider | null;
  providerSubject: string | null;
  email: string | null;
  /** Only the boolean true or the text "true" count (Cognito maps the provider's claim as text). */
  emailVerified: boolean;
  nonce: string | null;
  authTime: number;
};
export type SocialTokens = { idToken: string; accessToken: string; refreshToken: string | null; expiresIn: number };
export type SocialRefresh = { ok: true; token: string; expiresIn: number; refreshToken: string | null } | { ok: false };

export interface SocialPort {
  readonly ready: boolean;
  /** Providers this server may use (the stack's PLATFORM_SOCIAL_PROVIDERS). */
  readonly providers: readonly SocialProvider[];
  authorizeUrl(a: { provider: SocialProvider; redirectUri: string; state: string; nonce: string; challenge: string }): string;
  /** The authorization code for tokens; null when Cognito refuses the code (used, old, another verifier). */
  exchange(code: string, verifier: string, redirectUri: string): Promise<SocialTokens | null>;
  /** The ID token checked, or null when it is not one of the Social client's. */
  identity(idToken: string): Promise<SocialIdentity | null>;
  /** The invited person's pool user: username and the provider subjects already linked to it, or null. */
  user(sub: string): Promise<{ username: string; linked: { provider: SocialProvider; subject: string }[] } | null>;
  /** Removes the user Cognito made for a provider sign-in (never any other user: refused). */
  removeProviderUser(username: string, provider: SocialProvider, subject: string): Promise<void>;
  /** Links the provider's subject to the invited person's pool user. */
  link(username: string, provider: SocialProvider, subject: string): Promise<void>;
  refresh(refreshToken: string): Promise<SocialRefresh>;
}

const notOn = (detail: string): never => problem(503, "Sign-in not set up", detail, { code: "SOCIAL_NOT_SET_UP" });
const odd = (): never => problem(502, "Sign-in provider error", "The sign-in service answered in a way we cannot use. Try again.", { code: "SIGN_IN_PROVIDER_ERROR" });
const nameOf = (v: unknown) => String(v).replace(/[^A-Za-z0-9_]/g, "").slice(0, 60) || "-";
const POOL_ID = /^ca-central-1_[0-9A-Za-z]+$/;
/** A username Cognito makes for a provider sign-in: the provider's name, "_", the provider's subject (any case). */
export const providerUsername = (provider: SocialProvider, subject: string) => `${PROVIDER_NAME[provider]}_${subject}`;
export const isProviderUsername = (username: string, provider: SocialProvider, subject: string) => username.toLowerCase() === providerUsername(provider, subject).toLowerCase();

/** Reads the `identities` claim (a JSON text in Cognito's ID token, or a list) into the provider and its subject. */
export function providerOf(raw: unknown): { provider: SocialProvider; subject: string } | null {
  let list: unknown = raw;
  if (typeof raw === "string") { try { list = JSON.parse(raw); } catch { return null; } }
  if (!Array.isArray(list) || list.length !== 1) return null;
  const i = list[0] as { providerName?: unknown; userId?: unknown };
  const provider = (Object.keys(PROVIDER_NAME) as SocialProvider[]).find((p) => PROVIDER_NAME[p] === i?.providerName);
  return provider && typeof i.userId === "string" && i.userId ? { provider, subject: i.userId } : null;
}
export function identityOf(p: Record<string, unknown>): SocialIdentity | null {
  if (typeof p.sub !== "string" || !p.sub || typeof p["cognito:username"] !== "string" || typeof p.auth_time !== "number") return null;
  const via = p.identities === undefined ? null : providerOf(p.identities);
  if (p.identities !== undefined && !via) return null;
  return { sub: p.sub, username: p["cognito:username"], provider: via?.provider ?? null, providerSubject: via?.subject ?? null,
    email: typeof p.email === "string" ? p.email : null, emailVerified: p.email_verified === true || p.email_verified === "true",
    nonce: typeof p.nonce === "string" ? p.nonce : null, authTime: p.auth_time };
}

export type CognitoSocialConfig = { userPoolId: string | null; clientId: string | null; clientSecret: { reveal(): string } | null; domain: string | null; providers: readonly SocialProvider[] };
export type CognitoSocialOptions = {
  /** Tests: the SDK's send and the token endpoint's fetch, never the network. */
  send?: Pick<CognitoIdentityProviderClient, "send">; fetch?: typeof fetch; credentials?: { accessKeyId: string; secretAccessKey: string };
};

export class CognitoSocial implements SocialPort {
  readonly providers: readonly SocialProvider[];
  private readonly notReady: string | null;
  private readonly verifier: ReturnType<typeof CognitoSocial.make> | null;
  private readonly client: Pick<CognitoIdentityProviderClient, "send"> | null;
  private readonly fetcher: typeof fetch;
  private static make(userPoolId: string, clientId: string) { return CognitoJwtVerifier.create({ userPoolId, tokenUse: "id", clientId }); }

  constructor(private readonly c: CognitoSocialConfig, o: CognitoSocialOptions = {}) {
    this.providers = c.providers;
    this.notReady = !c.userPoolId || !POOL_ID.test(c.userPoolId) ? "Sign-in with Google is not set up on this server (no Cognito pool in ca-central-1)."
      : !c.clientId || !c.clientSecret || !c.domain || !c.providers.length ? "Sign-in with Google is not set up on this server yet." : null;
    this.verifier = this.notReady ? null : CognitoSocial.make(c.userPoolId!, c.clientId!);
    this.client = this.notReady ? null : o.send ?? new CognitoIdentityProviderClient({ region: "ca-central-1", maxAttempts: 2, ...(o.credentials ? { credentials: o.credentials } : {}), requestHandler: { requestTimeout: 5_000, connectionTimeout: 1_000 } });
    this.fetcher = o.fetch ?? fetch;
  }
  get ready() { return !this.notReady; }
  /** Tests only: the key set the ID token is checked with (no network). */
  cacheJwks(jwks: Jwks) { this.verifier?.cacheJwks(jwks); }

  authorizeUrl(a: { provider: SocialProvider; redirectUri: string; state: string; nonce: string; challenge: string }) {
    if (this.notReady) return notOn(this.notReady);
    const q = new URLSearchParams({ response_type: "code", client_id: this.c.clientId!, redirect_uri: a.redirectUri, identity_provider: PROVIDER_NAME[a.provider],
      scope: "openid email profile", state: a.state, nonce: a.nonce, code_challenge: a.challenge, code_challenge_method: "S256" });
    return `${this.c.domain}/oauth2/authorize?${q}`;
  }

  private async token(body: Record<string, string>): Promise<Record<string, unknown> | null> {
    if (this.notReady) return notOn(this.notReady);
    const basic = Buffer.from(`${encodeURIComponent(this.c.clientId!)}:${encodeURIComponent(this.c.clientSecret!.reveal())}`).toString("base64");
    let r: Response;
    try { r = await this.fetcher(`${this.c.domain}/oauth2/token`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", authorization: `Basic ${basic}` }, body: new URLSearchParams(body).toString(), signal: AbortSignal.timeout(5_000) }); }
    catch (e) { console.warn(`social sign-in: the token endpoint did not answer (${nameOf((e as { name?: unknown })?.name)})`); return problem(503, "Try again", "Signing in could not be checked just now. Try again in a minute.", { code: "SIGN_IN_PROVIDER_BUSY" }); }
    const j = await r.json().catch(() => null) as Record<string, unknown> | null;
    if (r.status === 400 && j && typeof j.error === "string") { console.warn(`social sign-in: the token endpoint refused (${nameOf(j.error)})`); return null; }
    if (!r.ok || !j) { console.warn(`social sign-in: the token endpoint answered ${r.status}`); return r.status >= 500 ? problem(503, "Try again", "Signing in could not be checked just now. Try again in a minute.", { code: "SIGN_IN_PROVIDER_BUSY" }) : odd(); }
    return j;
  }
  async exchange(code: string, verifier: string, redirectUri: string): Promise<SocialTokens | null> {
    const j = await this.token({ grant_type: "authorization_code", client_id: this.c.clientId ?? "", code, redirect_uri: redirectUri, code_verifier: verifier });
    if (!j) return null;
    if (typeof j.id_token !== "string" || typeof j.access_token !== "string") return odd();
    return { idToken: j.id_token, accessToken: j.access_token, refreshToken: typeof j.refresh_token === "string" ? j.refresh_token : null, expiresIn: typeof j.expires_in === "number" ? j.expires_in : 3600 };
  }
  async refresh(refreshToken: string): Promise<SocialRefresh> {
    const j = await this.token({ grant_type: "refresh_token", client_id: this.c.clientId ?? "", refresh_token: refreshToken });
    if (!j || typeof j.access_token !== "string") return { ok: false };
    return { ok: true, token: j.access_token, expiresIn: typeof j.expires_in === "number" ? j.expires_in : 3600, refreshToken: typeof j.refresh_token === "string" ? j.refresh_token : null };
  }
  async identity(idToken: string): Promise<SocialIdentity | null> {
    if (!this.verifier) return notOn(this.notReady!);
    try { return identityOf(await this.verifier.verify(idToken) as unknown as Record<string, unknown>); }
    catch (e) { console.warn(`social sign-in: the ID token was refused (${nameOf((e as { name?: unknown })?.name)})`); return null; }
  }

  private async call<T>(op: string, run: (c: Pick<CognitoIdentityProviderClient, "send">) => Promise<T>, quiet: string[] = []): Promise<T | null> {
    if (!this.client) return notOn(this.notReady!);
    try { return await run(this.client); } catch (e) {
      const name = nameOf((e as { name?: unknown })?.name);
      if (quiet.includes(name)) return null;
      console.warn(`social sign-in: Cognito ${op} refused (${name})`);
      return name === "TooManyRequestsException" ? problem(503, "Try again", "Signing in could not be checked just now. Try again in a minute.", { code: "SIGN_IN_PROVIDER_BUSY" }) : odd();
    }
  }
  async user(sub: string) {
    const u = await this.call("AdminGetUser", (c) => c.send(new AdminGetUserCommand({ UserPoolId: this.c.userPoolId!, Username: sub })), ["UserNotFoundException"]);
    if (!u?.Username) return null;
    // A pool user's links are its `identities` attribute (Cognito writes it at AdminLinkProviderForUser). Unconfirmed on a
    // real pool until the staging round trip: read as none when absent.
    const raw = u.UserAttributes?.find((a) => a.Name === "identities")?.Value;
    let list: unknown = [];
    try { list = raw ? JSON.parse(raw) : []; } catch { list = []; }
    const linked = (Array.isArray(list) ? list : []).map((i) => providerOf([i])).filter((x): x is { provider: SocialProvider; subject: string } => !!x);
    return { username: u.Username, linked };
  }
  async removeProviderUser(username: string, provider: SocialProvider, subject: string) {
    if (!isProviderUsername(username, provider, subject)) { console.warn("social sign-in: refused to delete a user that is not a provider's own"); return odd(); }
    await this.call("AdminDeleteUser", (c) => c.send(new AdminDeleteUserCommand({ UserPoolId: this.c.userPoolId!, Username: username })), ["UserNotFoundException"]);
  }
  async link(username: string, provider: SocialProvider, subject: string) {
    await this.call("AdminLinkProviderForUser", (c) => c.send(new AdminLinkProviderForUserCommand({ UserPoolId: this.c.userPoolId!,
      DestinationUser: { ProviderName: "Cognito", ProviderAttributeValue: username },
      SourceUser: { ProviderName: PROVIDER_NAME[provider], ProviderAttributeName: "Cognito_Subject", ProviderAttributeValue: subject } })));
  }
}

/** Off: every social door answers 503 in plain words (no Social client, secret, domain or code key on this server). */
export class NoSocial implements SocialPort {
  readonly ready = false; readonly providers = [] as const;
  authorizeUrl(): string { return notOn("Sign-in with Google is not set up on this server."); }
  async exchange(): Promise<null> { return notOn("Sign-in with Google is not set up on this server."); }
  async identity(): Promise<null> { return notOn("Sign-in with Google is not set up on this server."); }
  async user(): Promise<null> { return notOn("Sign-in with Google is not set up on this server."); }
  async removeProviderUser(): Promise<void> { notOn("Sign-in with Google is not set up on this server."); }
  async link(): Promise<void> { notOn("Sign-in with Google is not set up on this server."); }
  async refresh(): Promise<SocialRefresh> { return { ok: false }; }
}
