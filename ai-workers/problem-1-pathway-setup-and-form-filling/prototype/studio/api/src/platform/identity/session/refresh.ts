// PF-4br part 1 (R1.5; AG-1-56 as AG1-D20 (2) rules it: "no short idle timeout and no maximum session length; after 28 days
// unused, sign in again"; AG1-D20 (6): tokens not readable by page script). A staff member stays signed in through a refresh
// cookie that page script cannot read:
//   * At the code step's success (sign-in.ts SignInDoor.code, routes.ts) the answer also sets one cookie, xr_staff_refresh:
//     HttpOnly, Secure, SameSite=Strict, Path=/api/platform/session. Its value is sealed by the secret box for the purpose
//     "staff-refresh" (so it opens as nothing else, and nothing else opens as it) and holds: the provider (local | cognito),
//     the staff member, the session's sign-in time (auth_time: the session's id, which the revocation rows are compared
//     with), Cognito's refresh token (none on the stand-in) and `last_used`.
//   * POST /api/platform/session/refresh (no bearer; the cookie plus a required X-Requested-With header, which a cross-site
//     form cannot send) answers {token, tokenType, expiresIn} and re-seals the cookie with last_used now. It refuses, 401
//     SIGN_IN_AGAIN and the cookie cleared, when last_used is more than STAFF_REMEMBERED_IDLE_DAYS old, when the session was
//     ended since (platform_session_revocation at or after its sign-in time: a sign-in elsewhere, AG-1-55; a password change
//     or second-step reset, AG-1-67; sign-out, sign-out everywhere; deactivation, AG-1-41), when the person is not active,
//     when the firm is locked or closed, or when the provider refuses the refresh token. Without the header: 401 REFRESH_HEADER_MISSING and
//     nothing issued, the cookie kept (a cross-site request cannot sign anyone out).
//   * A refresh keeps the session's sign-in time (the stand-in issues it again; Cognito keeps auth_time on a refreshed token,
//     checked here: a token with another subject or sign-in time is refused), so it never moves last_sign_in_at, never
//     counts as a sign-in for the one-session rule, and writes no sign-in line.
//   * POST /api/platform/session/end (break M1): the same sign-out with the cookie alone, for a page whose access token has
//     run out; the cookie is cleared whatever happens. Two cookies by the name are refused and neither is cleared (break m2);
//     Cognito's signing keys out of reach is 503 with the cookie kept (break m1).
//   * Sign-out (routes.ts) clears the cookie and, on Cognito, calls AdminUserGlobalSignOut once (IdentityAdminPort
//     signOutEverywhere), so the refresh token dies at Cognito too.
// PF-4bp part 4 (PR 1; concept M2): a Cognito passkey sign-in (passkey-door.ts) gets the cookie too. Its refresh token was
// issued to the staff pool's Passkey client, which has a secret, so the cookie also holds `c: "passkey"` and the pool
// username `u`, and a refresh goes through that client (cognito-passkey.ts refresh) with SECRET_HASH; a cookie without `c`
// refreshes through the public App client as before. A cookie naming the Passkey client on a server whose passkeys are not
// set up (no PASSKEY_PORT, or not the Cognito adapter) is "sign in again".
// The refresh token is never in an answer body, a log line or a stored row (the cookie is the only place it lives).
// Sample: STAFF_REMEMBERED_IDLE_DAYS = 28 is the team's seeded value of `platform.session.remembered_idle_days`; the 1-365
// setting itself is a later row. Unconfirmed against a real pool (the staging walk, the founder's): that a refreshed
// access token keeps auth_time. Unconfirmed: no counsel.
import { HttpException, Inject, Injectable, Optional } from "@nestjs/common";
import { SecretRefused, type SecretBoxPort } from "../../../../../ports/secret-box.ts";
import { Db } from "../../../core.ts";
import { firmScope, withFirm } from "../../firm-scope.ts";
import { CognitoIdentity } from "../cognito.ts";
import { problem, type StaffContext } from "../keys.ts";
import { LocalIdentity } from "../local.ts";
import { IdentityRefused, KEYS_UNAVAILABLE, PlatformClock } from "../port.ts";
import { PlatformIdentity } from "../service.ts";
import { CognitoPasskeys } from "./cognito-passkey.ts";
import { CognitoSignIn } from "./cognito-sign-in.ts";
import { PASSKEY_PORT, type PasskeyPort } from "./passkey.ts";
import { SOCIAL_PORT, type SocialPort } from "./social.ts";
import { IDENTITY_ADMIN_PORT, type IdentityAdminPort } from "./provider.ts";
import { PlatformSession } from "./service.ts";
import { KEPT, SIGN_IN_BOX, SIGN_IN_PORT, type SignInPort } from "./sign-in.ts";

export const STAFF_REFRESH_COOKIE = "xr_staff_refresh";
export const STAFF_REFRESH_PATH = "/api/platform/session";
/** Sample: the team's seeded `platform.session.remembered_idle_days` (AG-1-56); the setting is a later row. */
export const STAFF_REMEMBERED_IDLE_DAYS = 28;
export const IDLE_MS = STAFF_REMEMBERED_IDLE_DAYS * 24 * 60 * 60_000;
export const SIGN_IN_AGAIN_WORDS = "Please sign in again.";
const OWNER = { firmId: "00000000-0000-0000-0000-000000000000", purpose: "staff-refresh" } as const;
/** Well under a browser's 4,096 bytes per cookie (a real Cognito refresh token is about 1,800 characters; Unconfirmed). */
const COOKIE_MAX = 3800;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** `c`/`u` (part 4): the Passkey client and the pool username, for a Cognito passkey session only. */
type Kept = { v: 1; via: "local" | "cognito"; s: string; a: number; r: string | null; l: number; c?: "passkey" | "social"; u?: string };
export type CookieRes = { append(name: string, value: string): unknown };
export type CookieReq = { headers?: Record<string, string | string[] | undefined> };

const attrs = `Path=${STAFF_REFRESH_PATH}; HttpOnly; Secure; SameSite=Strict`;
const setCookie = (res: CookieRes | undefined, value: string) => res?.append("Set-Cookie", `${STAFF_REFRESH_COOKIE}=${value}; ${attrs}; Max-Age=${Math.floor(IDLE_MS / 1000)}`);
export const clearCookie = (res: CookieRes | undefined) => res?.append("Set-Cookie", `${STAFF_REFRESH_COOKIE}=; ${attrs}; Max-Age=0`);
const header = (r: CookieReq, name: string) => { const h = r.headers?.[name]; return Array.isArray(h) ? h[0] : h; };
/** The cookie's value from the Cookie header and how many cookies carry its name (break m2: more than one is refused). */
export function cookieOf(r: CookieReq): { value: string | null; count: number } {
  let value: string | null = null, count = 0;
  for (const part of (header(r, "cookie") ?? "").split(";")) {
    const i = part.indexOf("="), name = part.slice(0, i).trim();
    if (i > 0 && name === STAFF_REFRESH_COOKIE) { count++; value ??= part.slice(i + 1).trim() || null; }
  }
  return { value, count };
}
const missingHeader = (): never => problem(401, "Header missing", "This request needs the X-Requested-With header. Nothing was issued.", { code: "REFRESH_HEADER_MISSING" });
const busy = (): never => problem(503, "Try again", "Signing in could not be checked just now. Try again in a minute.", { code: "SIGN_IN_PROVIDER_BUSY" });

/** QA-1078: why a refresh says "sign in again", for its one log line (fixed phrases only). */
const ENDS = {
  emptyCookie: "the cookie opens as nothing",
  noCookie: "no cookie",
  idle: "unused past the idle limit, or last used in the future",
  inactive: "not an active person of an active firm",
  ended: "the session was ended since",
  noPasskeys: "passkeys are not set up on this server",
  noSocial: "social sign-in is not set up on this server",
  notCognito: "the sign-in port is not Cognito's",
  providerRefused: "the provider refused the refresh token",
  unverified: "the refreshed token did not verify",
  otherPerson: "the refreshed token names another person",
  otherSignIn: "the refreshed token has another sign-in time",
  guardRefused: "the guard refused the refreshed token",
} as const;

@Injectable()
export class StaffRefresh {
  constructor(@Inject(Db) private readonly db: Db, @Inject(PlatformClock) private readonly clock: PlatformClock, @Inject(PlatformIdentity) private readonly id: PlatformIdentity,
    @Inject(SIGN_IN_PORT) private readonly port: SignInPort, @Inject(SIGN_IN_BOX) private readonly box: SecretBoxPort | null,
    @Optional() @Inject(IDENTITY_ADMIN_PORT) private readonly admin?: IdentityAdminPort, @Optional() @Inject(PlatformSession) private readonly session?: PlatformSession,
    @Optional() @Inject(PASSKEY_PORT) private readonly passkeys?: PasskeyPort, @Optional() @Inject(SOCIAL_PORT) private readonly social?: SocialPort) {}

  private get via(): "local" | "cognito" | null { return this.id.port instanceof LocalIdentity ? "local" : this.id.port instanceof CognitoIdentity ? "cognito" : null; }
  private seal(k: Kept) { return this.box!.seal(OWNER, JSON.stringify(k)); }

  /** At the code step's success: sets the cookie for the answer's session (sign-in.ts KEPT), and answers the body unchanged.
   *  No sealing key, an answer that is not a session, or a value too long for a cookie: no cookie (the person signs in again
   *  when the access token ends, as before). */
  async issue<T>(answer: T, res: CookieRes | undefined): Promise<T> {
    const k = answer && typeof answer === "object" ? KEPT.get(answer as object) : undefined, token = (answer as { token?: unknown } | null)?.token;
    const via = this.via;
    if (!k || !this.box || !via || typeof token !== "string" || !k.staffId) return answer;
    if (via === "cognito" && !k.refreshToken) return answer;
    const who = await this.id.port.verify(token);
    if (via === "cognito" && k.client === "passkey" && !k.username) return answer;
    // SOCIAL-SIGN-IN: a social session names the Social client (no username: its token endpoint takes the secret alone).
    const passkey = via === "cognito" && k.client === "passkey" ? { c: "passkey" as const, u: k.username! } : via === "cognito" && k.client === "social" ? { c: "social" as const } : {};
    const value = this.seal({ v: 1, via, s: k.staffId, a: Math.round(who.authTime * 1000), r: via === "cognito" ? k.refreshToken : null, l: this.clock.now(), ...passkey });
    if (value.length <= COOKIE_MAX) setCookie(res, value);
    else console.warn("staff refresh: the sealed session is too long for a cookie; none set");
    return answer;
  }

  /** POST /api/platform/session/refresh. */
  async refresh(req: CookieReq, res: CookieRes | undefined) {
    const r = await this.renew(req, res);
    setCookie(res, this.seal({ ...r.k, r: r.rotated, l: this.clock.now() }));
    return { token: r.token, tokenType: "Bearer", expiresIn: r.expiresIn };
  }

  /** POST /api/platform/session/end (break M1): sign-out with the cookie alone, for a page whose access token has run out
   *  (the bearer sign-out's guard refuses it, and page script cannot remove an HttpOnly cookie). Review r2 I4: the session is
   *  ended from the sealed cookie and our own tables, never by asking the provider first, so it ends while Cognito is down
   *  too: a live session gets the bearer sign-out's revocation row and audit line (PlatformSession.signOut, as the person's
   *  firm), then Cognito's global sign-out is tried (a failure there leaves the sign-out done). The cookie is cleared in
   *  every outcome but a missing header or two cookies by the name (both refused, nothing ended, nothing cleared). */
  async end(req: CookieReq, res: CookieRes | undefined) {
    if (!header(req, "x-requested-with")) return missingHeader();
    const { value: raw, count } = cookieOf(req);
    if (count > 1) return problem(401, "Sign in again", SIGN_IN_AGAIN_WORDS, { code: "REFRESH_COOKIE_DUPLICATE" });
    try {
      const k = raw ? this.opened(raw) : null;
      if (!k) return { signedOut: true };   // a cookie that opens as nothing: nothing to end
      const staff = await this.staffOf(k.s);
      // Already ended (a revocation since its sign-in, a deactivation) or not a person here: nothing live to end.
      if (!staff || staff.status !== "ACTIVE" || (staff.revokedAt !== null && k.a <= staff.revokedAt)) return { signedOut: true };
      const actor: StaffContext = { staffId: k.s, firmId: staff.firmId, firmKey: staff.firmKey, roles: staff.roles, keys: [], duties: [], authTime: k.a / 1000, via: k.via };
      // As the person's firm (PF-12): no guard ran on this door, so the request has no firm of its own.
      if (this.session) { const sess = this.session; await withFirm(actor.firmId, () => sess.signOut(actor)); }
      await this.signedOut(actor, undefined);
      return { signedOut: true };
    } finally { clearCookie(res); }   // review r2 nit 5: cleared in every outcome, an error included
  }

  /** The cookie's contents, or null when it opens as nothing (another purpose, tampered, not ours) or has the wrong shape. */
  private opened(raw: string): Kept | null {
    const via = this.via;
    if (!this.box || !via) return null;
    let k: Kept;
    try { k = JSON.parse(this.box.open(OWNER, raw)) as Kept; } catch (e) { if (e instanceof SecretRefused || e instanceof SyntaxError) return null; throw e; }
    if (k?.v !== 1 || k.via !== via || typeof k.s !== "string" || !UUID_RE.test(k.s) || typeof k.a !== "number" || typeof k.l !== "number" || (via === "cognito" ? typeof k.r !== "string" || !k.r : k.r !== null)) return null;
    // Part 4: a passkey session names its client and a pool username, on Cognito only; any other `c` or `u` opens as nothing.
    if (k.c === "social" ? via !== "cognito" || k.u !== undefined : k.c !== undefined ? k.c !== "passkey" || via !== "cognito" || typeof k.u !== "string" || !k.u || k.u.length > 128 : k.u !== undefined) return null;
    return k;
  }

  /** The cookie's session, still live, and a fresh access token for it; else 401 SIGN_IN_AGAIN with the cookie cleared,
   *  or (the cookie kept) 401 for a missing header or two cookies by the name, 503 while the provider cannot answer. */
  private async renew(req: CookieReq, res: CookieRes | undefined): Promise<{ token: string; expiresIn: number; k: Kept; rotated: string | null }> {
    // The cookie is kept, and the code is its own (review nit): a page that forgets the header is not told the person signed out.
    if (!header(req, "x-requested-with")) return missingHeader();
    // QA-1078: each "sign in again" names its reason (a fixed phrase, never a value) and the session's kind in one log line,
    // so a refusal on a real pool names itself (staging's passkey sessions were lost on a page load with no line at all).
    // The line holds only a key of ENDS (a fixed phrase), the guard's code cut to A-Z and _, and the kind (PF-23m: never an
    // error's or a provider's own words).
    let kind = "no session opened";
    const again = (end: keyof typeof ENDS, code = ""): never => { console.warn(`staff refresh: sign in again (${ENDS[end]}${code ? `: ${code}` : ""}; ${kind})`); clearCookie(res); return problem(401, "Sign in again", SIGN_IN_AGAIN_WORDS, { code: "SIGN_IN_AGAIN" }); };
    const { value: raw, count } = cookieOf(req), via = this.via, now = this.clock.now();
    // Break m2: two cookies by this name (one planted from a sibling host): neither is trusted, and neither is cleared.
    if (count > 1) return problem(401, "Sign in again", SIGN_IN_AGAIN_WORDS, { code: "REFRESH_COOKIE_DUPLICATE" });
    const k = raw ? this.opened(raw) : null;
    if (!k) return again(raw ? "emptyCookie" : "noCookie");
    kind = k.c === "passkey" ? "a passkey session" : k.c === "social" ? "a social session" : `a ${k.via} password session`;
    // The idle rule (AG-1-56): unused for more than 28 days → sign in again. A last_used in the future is refused too.
    if (now - k.l > IDLE_MS || k.l > now + 60_000) return again("idle");
    // The session must still be live in our tables before the provider is asked.
    const staff = await this.staffOf(k.s);
    if (!staff || staff.status !== "ACTIVE" || staff.firmStatus !== "ACTIVE_LIKE") return again("inactive");
    if (staff.revokedAt !== null && k.a <= staff.revokedAt) return again("ended");
    let token: string, expiresIn: number, rotated: string | null = k.r;
    if (via === "local") {
      token = (this.id.port as LocalIdentity).issue(k.s, { authTimeMs: k.a, secondStep: true }); expiresIn = 3600;
    } else {
      // Part 4 (concept M2): a passkey session's refresh token refreshes only through the Passkey client, with SECRET_HASH.
      const out = k.c === "passkey" ? (this.passkeys instanceof CognitoPasskeys && this.passkeys.ready ? await this.passkeys.refresh(k.u!, k.r!) : null)
        : k.c === "social" ? (this.social?.ready ? await this.social.refresh(k.r!) : null)
        : this.port instanceof CognitoSignIn ? await this.port.refresh(k.r!) : null;
      if (!out) return again(k.c === "passkey" ? "noPasskeys" : k.c === "social" ? "noSocial" : "notCognito");
      if (!out.ok) return again("providerRefused");
      token = out.token; expiresIn = out.expiresIn; rotated = out.refreshToken ?? k.r;
      // The refreshed token must be this session's: the same person and the same sign-in time (so it records no sign-in).
      // Break m1: Cognito's signing keys out of reach is an outage (503, the cookie kept), not a refused session.
      let who;
      try { who = await this.id.port.verify(token); } catch (e) { if (e instanceof IdentityRefused && e.code === KEYS_UNAVAILABLE) return busy(); return again("unverified"); }
      if (!("identitySubject" in who.lookup) || !staff.subject || who.lookup.identitySubject.toLowerCase() !== staff.subject.toLowerCase()) return again("otherPerson");
      if (Math.round(who.authTime * 1000) !== k.a) return again("otherSignIn");
    }
    // The guard's own checks on the new token, as every request gets them (a change between the read above and now).
    try { await this.id.authenticate(token); } catch (e) {
      if (e instanceof HttpException && e.getStatus() === 401) { const code = (e.getResponse() as { code?: unknown })?.code; return code === KEYS_UNAVAILABLE ? busy() : again("guardRefused", typeof code === "string" ? code.replace(/[^A-Z_]/g, "").slice(0, 40) : "no code"); }
      throw e;
    }
    return { token, expiresIn, k, rotated };
  }

  /** After POST /api/platform/session/sign-out ended the session in our tables: the cookie cleared, and on Cognito the
   *  person's refresh tokens revoked there (AdminUserGlobalSignOut, once). A provider that cannot answer leaves the sign-out
   *  done (our revocation row already refuses the refresh). */
  async signedOut(actor: StaffContext, res: CookieRes | undefined) {
    clearCookie(res);
    if (this.via !== "cognito" || !this.admin) return;
    const s = await withFirm(actor.firmId, () => this.db.platformStaff.findFirst({ where: firmScope(actor.firmId, { id: actor.staffId }), select: { identitySubject: true, email: true } }));
    if (!s) return;
    try { await this.admin.signOutEverywhere({ staffId: actor.staffId, subject: s.identitySubject, email: s.email }); }
    catch (e) { console.warn(`staff sign-out: the provider's sign-out did not finish (${e instanceof HttpException ? e.getStatus() : "error"})`); }
  }

  /** The staff member, as their own firm: status, firm status (active-like or not), subject and last revocation time. */
  private async staffOf(staffId: string) {
    const firmId = (await this.db.$queryRaw<{ f: string | null }[]>`select platform_staff_firm(${staffId}::uuid, null::text)::text as f`)[0]?.f;
    if (!firmId) return null;
    return withFirm(firmId, async () => {
      const s = await this.db.platformStaff.findFirst({ where: firmScope(firmId, { id: staffId }), select: { status: true, identitySubject: true, firm: { select: { key: true, status: true } }, grants: { where: { endedAt: null }, select: { role: true } } } });
      if (!s) return null;
      const rev = await this.db.platformSessionRevocation.findFirst({ where: firmScope(firmId, { staffId }), orderBy: { revokedAt: "desc" }, select: { revokedAt: true } });
      return { firmId, firmKey: s.firm.key, roles: s.grants.map((g) => g.role as string), status: s.status, subject: s.identitySubject, firmStatus: s.firm.status === "SECURITY_LOCK" || s.firm.status === "DELETED" ? "LOCKED" : "ACTIVE_LIKE", revokedAt: rev?.revokedAt.getTime() ?? null };
    });
  }
}
