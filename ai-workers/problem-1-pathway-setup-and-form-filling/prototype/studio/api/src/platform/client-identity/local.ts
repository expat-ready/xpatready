// PF-4p part 1 (R1.62; P-584 (4)): the local stand-in for clients' own pool, apart from the firm staff's and our own staff's: its own key,
// issuer and `plane: "client"` claim. Key: HMAC of PLATFORM_LOCAL_SECRET with its own label (tech gate entry 2), else random; local only.
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { IdentityRefused, type IdentityPort, type VerifiedIdentity } from "../identity/port.ts";

export const CLIENT_LOCAL_ISSUER = "expatready-local-standin-client";
/** A client's local session lasts one hour (Sample, as the staff stand-ins'). QA-1421: the portal warns 2 minutes before it ends
 *  and "Stay signed in" (POST /api/portal/session/stay) starts another hour; the length itself is unchanged. */
export const CLIENT_LOCAL_TTL_SECONDS = 3600;
const b64 = (b: Buffer | string) => Buffer.from(b).toString("base64url");
const HEADER = b64(JSON.stringify({ alg: "HS256", typ: "JWT" }));
const NOT_OURS = "This sign-in is not one this server issued for a client portal. Sign in again.";
/** The client plane's own key: never the firm stand-in's key itself. */
export const clientPlaneKey = (secret: string | null) => (secret ? createHmac("sha256", Buffer.from(secret, "utf8")).update("expatready client plane v1").digest() : randomBytes(32));

export class ClientLocalIdentity implements IdentityPort {
  readonly via = "local" as const;
  private readonly key: Buffer;
  /** How long a token this stand-in issues lasts: one hour, or a local test copy's PLATFORM_CLIENT_TEST_SESSION_SECONDS (QA-1421). */
  readonly ttlSeconds: number;
  constructor(secret: string | null, private readonly now: () => number, ttlSeconds?: number | null) { this.key = clientPlaneKey(secret); this.ttlSeconds = ttlSeconds ?? CLIENT_LOCAL_TTL_SECONDS; }

  private sign(body: string) { return createHmac("sha256", this.key).update(body).digest(); }

  /** Issues a token for one client account id. authTimeMs: when this sign-in happened (milliseconds). */
  issue(accountId: string, o: { authTimeMs: number; secondStep?: boolean }): string {
    const nowS = this.now() / 1000;
    const payload = b64(JSON.stringify({ iss: CLIENT_LOCAL_ISSUER, plane: "client", token_use: "access", sub: accountId, iat: nowS, exp: nowS + this.ttlSeconds, auth_time: o.authTimeMs / 1000, amr: o.secondStep ? ["pwd", "otp"] : ["pwd"] }));
    return `${HEADER}.${payload}.${b64(this.sign(`${HEADER}.${payload}`))}`;
  }

  async verify(token: string): Promise<VerifiedIdentity> {
    const parts = token.split(".");
    if (parts.length !== 3 || parts[0] !== HEADER || !/^[A-Za-z0-9_-]{43}$/.test(parts[2])) throw new IdentityRefused(NOT_OURS);
    const given = Buffer.from(parts[2], "base64url"), want = this.sign(`${parts[0]}.${parts[1]}`);
    if (given.length !== want.length || !timingSafeEqual(given, want)) throw new IdentityRefused(NOT_OURS);
    let c: Record<string, unknown>;
    try { c = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as Record<string, unknown>; } catch { throw new IdentityRefused("This sign-in cannot be read. Sign in again."); }
    if (!c || typeof c !== "object" || Array.isArray(c)) throw new IdentityRefused("This sign-in cannot be read. Sign in again.");
    const nowS = this.now() / 1000;
    if (c.iss !== CLIENT_LOCAL_ISSUER || c.plane !== "client" || c.token_use !== "access") throw new IdentityRefused(NOT_OURS);
    if (typeof c.exp !== "number" || c.exp <= nowS) throw new IdentityRefused("Your session has ended. Sign in again.", "TOKEN_EXPIRED");
    if (typeof c.iat !== "number" || c.iat > nowS + 60 || typeof c.auth_time !== "number" || c.auth_time > nowS + 60) throw new IdentityRefused("This sign-in is dated in the future. Sign in again.");
    if (typeof c.sub !== "string" || !c.sub) throw new IdentityRefused("This sign-in names nobody. Sign in again.");
    // AG16-23: a client's two-step is never forced; the token only says whether it was done (the guard never asks for it).
    return { via: "local", lookup: { staffId: c.sub }, authTime: c.auth_time, secondStep: Array.isArray(c.amr) && c.amr.includes("otp") };
  }
}
