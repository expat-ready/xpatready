// SA7-AUTH-STG1 (a slice of SA7-AUTH; R1.93; tech lead, Lead 4, 15 Dec): our own staff's real sign-in door where
// PLATFORM_SYSTEM_IDENTITY=cognito. The firm staff's door (identity/session/sign-in.ts) on our own staff's pool
// (PLATFORM_SYSTEM_COGNITO_USER_POOL_ID / _CLIENT_ID), through the same adapter (identity/session/cognito-sign-in.ts):
//   POST /api/system/session/cognito      {email, password} → {step: "code" | "set-up", attempt, key?, otpauth?}
//   POST /api/system/session/cognito/code {attempt, code}    → {token, tokenType, expiresIn}
//   GET  /api/system/session/door         → {door: "cognito" | "stand-in" | "none"}: which sign-in the console card shows
// * The same refusals as the firm door: a wrong password, an unknown email, a person not active and a try over a limit are
//   one 401 SIGN_IN_REFUSED that never says why; a pool that hands out tokens on the password alone is 503
//   TWO_STEP_REQUIRED (P-567), so nobody signs in. A wrong code is 401 CODE_REFUSED; a used, ended or too-old attempt 401
//   ATTEMPT_EXPIRED.
// * The token answered is Cognito's own access token for our staff's pool: exactly what the existing guard accepts
//   (service.ts SystemIdentity.authenticate over CognitoIdentity, two-step required). Before it leaves, the door runs that
//   same authenticate on it, so a refusal the guard would make at the first call (staff.approved_email_domains, not active,
//   no second step, sessions ended, not our staff) is the answer instead, with the guard's REFUSED line; and the token's
//   person must be the one the email named (else the one 401).
// * Attempts are sealed by the secret box for their own purpose ("system-sign-in-attempt"), so a firm staff attempt never
//   opens here and the browser never holds Cognito's Session. Limits and the slow refusal are the firm door's (Tries,
//   LIMITS, MIN_REFUSAL_MS), in this door's own counters.
// * Audit: one plat_system_audit line per sign-in, ALLOWED or REFUSED, for a known staff member only (an unknown email
//   names nobody), below the limits; the password and the code are never logged, stored or echoed.
// * Not in this slice (SA7-AUTH keeps them): passkeys, recovery codes, the leaked-password list, forgot-password. Our
//   console's refresh of a Cognito token and "Confirm it's you" on Cognito are not here either (PR body, Questions).
import { Inject, Injectable, Optional } from "@nestjs/common";
import { randomBytes } from "node:crypto";
import { SecretRefused, type SecretBoxPort } from "../../../../ports/secret-box.ts";
import { Db } from "../../core.ts";
import { platformConfig } from "../config/settings.ts";
import { parseInput } from "../http/input.ts";
import { CognitoSignIn } from "../identity/session/cognito-sign-in.ts";
import { ATTEMPT_MS, CodeInput, LIMITS, MIN_REFUSAL_MS, SIGN_IN_WORDS, SignInInput, Tries, WINDOW_MS, type CodeAnswer, type PasswordAnswer } from "../identity/session/sign-in.ts";
import { problem, unauthorized } from "../identity/keys.ts";
import { IdentityRefused, PlatformClock } from "../identity/port.ts";
import { emailOf } from "../identity/service.ts";
import { SystemIdentity } from "./service.ts";
import { SystemLocalIdentity } from "./local.ts";

/** Our own staff's Cognito sign-in (the adapter on our pool), or null where PLATFORM_SYSTEM_IDENTITY is not cognito. */
export const SYSTEM_SIGN_IN_PORT = Symbol("SystemSignInPort");
/** The box that seals this door's attempts (null: no key ring on this server, the door answers 503). */
export const SYSTEM_SIGN_IN_BOX = Symbol("SystemSignInBox");
export const SYSTEM_COGNITO_PATH = "/api/system/session/cognito";
const OWNER = { firmId: "00000000-0000-0000-0000-000000000000", purpose: "system-sign-in-attempt" } as const;
const ATTEMPT_MAX = 3400;
type Port = { password(email: string, password: string, person: { staffId: string } | null, from?: string): Promise<PasswordAnswer>; code(a: { session: string; username: string; step: "code" | "set-up" }, code: string): Promise<CodeAnswer>; ready?: boolean };
type Staff = { id: string; displayName: string; status: string };
const refused = () => unauthorized(SIGN_IN_WORDS.refused, "SIGN_IN_REFUSED");
const expired = () => unauthorized(SIGN_IN_WORDS.expired, "ATTEMPT_EXPIRED");
const slow = (detail: string) => problem(429, "Too many tries", detail, { code: "TOO_MANY_TRIES" });
const settle = async (since: number) => { const left = MIN_REFUSAL_MS - (performance.now() - since); if (left > 0) await new Promise((r) => setTimeout(r, left)); };
/** A provider error thrown before Cognito checked anything (busy, or this server's access refused): the try is given back. */
const notChecked = (e: unknown) => { const c = (e as { getResponse?: () => { code?: unknown } })?.getResponse?.()?.code; return c === "SIGN_IN_PROVIDER_BUSY" || c === "SIGN_IN_NOT_SET_UP"; };

/** The port this server's configuration names: our pool's adapter when PLATFORM_SYSTEM_IDENTITY=cognito, else null. */
export function systemSignInPortFromConfig(): CognitoSignIn | null {
  const c = platformConfig().systemIdentity;
  if (c.via !== "cognito") return null;
  let serverName: string | undefined;
  try { serverName = new URL(process.env.STUDIO_PUBLIC_URL ?? "").host || undefined; } catch { serverName = undefined; }
  return new CognitoSignIn({ userPoolId: c.userPoolId, clientId: c.clientId, mfaRequired: true }, { serverName, serverPath: SYSTEM_COGNITO_PATH });
}

@Injectable()
export class SystemCognitoDoor {
  private readonly byEmailAddress = new Tries(LIMITS.emailAddress, WINDOW_MS);
  private readonly byEmail = new Tries(LIMITS.email, WINDOW_MS);
  private readonly byAddress = new Tries(LIMITS.address, WINDOW_MS);
  private readonly codesByPerson = new Tries(LIMITS.codesPerPerson, WINDOW_MS);
  private readonly wrongCodes = new Map<string, { n: number; x: number }>();
  private readonly usedNonces = new Map<string, number>();
  constructor(@Inject(SystemIdentity) private readonly id: SystemIdentity, @Inject(Db) private readonly db: Db, @Inject(PlatformClock) private readonly clock: PlatformClock,
    @Optional() @Inject(SYSTEM_SIGN_IN_PORT) private readonly port?: Port | null, @Optional() @Inject(SYSTEM_SIGN_IN_BOX) private readonly box?: SecretBoxPort | null) {}

  /** Which sign-in this server offers our staff: Cognito's door, the local stand-in, or none (the card says so). */
  door(): { door: "cognito" | "stand-in" | "none" } {
    // Breaker m4: only a door that can sign someone in is "cognito" (a pool and app client in ca-central-1, and a sealing key).
    if (this.port) return { door: this.port.ready !== false && this.box ? "cognito" : "none" };
    return { door: this.id.port instanceof SystemLocalIdentity ? "stand-in" : "none" };
  }

  /** The door's own gate, after the body is parsed (PF-28: a wrong body is 422 everywhere, as session/local's parseInput then
   *  standInOn): 404 where this server's staff sign-in is not Cognito; 503 when the pool is not
   *  configured in ca-central-1 or no sealing key is held. */
  private gate(): { port: Port; box: SecretBoxPort } {
    if (!this.port) return problem(404, "Not available", "Sign-in with a password is not switched on for ExpatReady staff on this server (PLATFORM_SYSTEM_IDENTITY=cognito).", { code: "COGNITO_SIGN_IN_OFF" });
    if (this.port.ready === false) return problem(503, "Sign-in not set up", "Sign-in for ExpatReady staff is not set up on this server (no Cognito pool or app client is configured).", { code: "SIGN_IN_NOT_SET_UP" });
    if (!this.box) return problem(503, "Sign-in not set up", "Sign-in for ExpatReady staff is not set up on this server yet (no sealing key).", { code: "SIGN_IN_NOT_SET_UP" });
    return { port: this.port, box: this.box };
  }

  /** The staff row a token names by its verified subject (our pool's), or null (not verifiable, or no row linked to it). */
  private async staffOfToken(token: string): Promise<string | null> {
    let id;
    try { id = await this.id.port.verify(token); } catch (e) { if (e instanceof IdentityRefused) return null; throw e; }
    if (!("identitySubject" in id.lookup)) return null;
    return (await this.db.platSystemStaff.findUnique({ where: { identitySubject: id.lookup.identitySubject }, select: { id: true } }))?.id ?? null;
  }
  private staffOf(email: string): Promise<Staff | null> { return email ? this.db.platSystemStaff.findUnique({ where: { email }, select: { id: true, displayName: true, status: true } }) : Promise.resolve(null); }
  private line(s: { staffId: string; name: string }, route: string, outcome: "ALLOWED" | "REFUSED", code: string | null, device: string | null) {
    return this.id.audit({ staff: s, method: "POST", route, target: {}, outcome, code, reason: null, device });
  }

  async password(input: unknown, call: { address: string; device: string | null }) {
    const since = performance.now(), body = parseInput(SignInInput, input), { port, box } = this.gate(), now = this.clock.now();
    const email = emailOf(body.email), pair = `${email}\u0000${call.address}`;
    // Counted before any await, as the firm door (break M2 there); a success gives its tries back.
    if (!this.byAddress.take(call.address, now)) { await settle(since); return slow(SIGN_IN_WORDS.slow); }
    const limited = !this.byEmailAddress.take(pair, now) || !this.byEmail.take(email, now);
    const staff = await this.staffOf(email);
    const refuse = async (code: string | null) => { if (staff && code) await this.line({ staffId: staff.id, name: staff.displayName }, SYSTEM_COGNITO_PATH, "REFUSED", code, call.device); await settle(since); return refused(); };
    if (!body.password || limited) return refuse(null);   // over a limit: Cognito is not asked, and no line
    // A person not active is asked of Cognito as an unknown one is (the same round trip), then refused the same way.
    const person = staff && staff.status === "ACTIVE" ? { staffId: staff.id } : null;
    let a: PasswordAnswer;
    try { a = await port.password(email, body.password, person, call.address); }
    catch (e) { if (notChecked(e)) { this.byEmailAddress.give(pair); this.byEmail.give(email); } throw e; }
    if (!a.ok) return refuse(!staff ? null : staff.status !== "ACTIVE" ? "STAFF_NOT_ACTIVE" : a.why === "challenge" ? "CHALLENGE_NOT_SUPPORTED" : "WRONG_PASSWORD");
    this.byAddress.give(call.address); this.byEmailAddress.give(pair); this.byEmail.give(email);
    const attempt = box.seal(OWNER, JSON.stringify({ s: a.session, u: a.username, p: staff?.id ?? null, st: a.step, x: now + ATTEMPT_MS, n: randomBytes(16).toString("base64url") }));
    if (attempt.length > ATTEMPT_MAX) return problem(502, "Sign-in failed", "The sign-in service answered in a way we cannot use. Try again.", { code: "SIGN_IN_PROVIDER_ERROR" });
    return a.step === "set-up"
      ? { step: a.step, attempt, key: a.key, otpauth: `otpauth://totp/ExpatReady%20Console:${encodeURIComponent(email)}?secret=${a.key}&issuer=ExpatReady%20Console&algorithm=SHA1&digits=6&period=30` }
      : { step: a.step, attempt };
  }

  async code(input: unknown, call: { address: string; device: string | null }) {
    const body = parseInput(CodeInput, input), { port, box } = this.gate(), now = this.clock.now();
    let a: { s: string; u: string; p?: string | null; st: "code" | "set-up"; x: number; n: string };
    try { a = JSON.parse(box.open(OWNER, body.attempt)); } catch (e) { if (e instanceof SecretRefused || e instanceof SyntaxError) return refused(); throw e; }
    if (typeof a?.s !== "string" || typeof a.u !== "string" || (a.st !== "code" && a.st !== "set-up") || typeof a.x !== "number" || typeof a.n !== "string") return refused();
    for (const m of [this.usedNonces, this.wrongCodes] as Map<string, number | { x: number }>[]) for (const [n, v] of m) if ((typeof v === "number" ? v : v.x) <= now) m.delete(n);
    if (this.usedNonces.has(a.n) || a.x <= now) return expired();
    const tries = this.wrongCodes.get(a.n) ?? { n: 0, x: a.x };
    if (tries.n >= LIMITS.codesPerAttempt) { this.usedNonces.set(a.n, a.x); return expired(); }
    if (!this.byAddress.take(call.address, now)) return slow(SIGN_IN_WORDS.slow);
    if (!this.codesByPerson.take(a.u, now)) { this.byAddress.give(call.address); return slow(SIGN_IN_WORDS.codes); }
    tries.n++; this.wrongCodes.set(a.n, tries);
    let r: CodeAnswer;
    try { r = /^\d{6}$/.test(body.code) ? await port.code({ session: a.s, username: a.u, step: a.st }, body.code) : { ok: false as const, why: "code" as const }; }
    catch (e) { if (notChecked(e)) { tries.n--; this.codesByPerson.give(a.u); } throw e; }
    const staff = a.p ? await this.db.platSystemStaff.findUnique({ where: { id: a.p }, select: { id: true, displayName: true } }) : null;
    const who = staff ? { staffId: staff.id, name: staff.displayName } : null;
    if (!r.ok) {
      if (r.why === "expired") return expired();
      if (who) await this.line(who, `${SYSTEM_COGNITO_PATH}/code`, "REFUSED", r.why === "old-code" ? "OLD_CODE" : "WRONG_CODE", call.device);
      if (tries.n >= LIMITS.codesPerAttempt) { this.usedNonces.set(a.n, a.x); return expired(); }
      return problem(401, "Code not accepted", SIGN_IN_WORDS.code, { code: "CODE_REFUSED" });
    }
    if (this.usedNonces.has(a.n)) return expired();   // a parallel try on this attempt signed in first
    this.usedNonces.set(a.n, a.x); this.byAddress.give(call.address); this.codesByPerson.give(a.u);
    if (!r.token) return problem(502, "Sign-in failed", "The sign-in service answered in a way we cannot use. Try again.", { code: "SIGN_IN_PROVIDER_ERROR" });
    // First (review r1 I2, as the firm door's break m2): the token's person must be the staff row the email named at the
    // password step, checked before the guard's checks, so a mislinked or unlinked token is the one 401 with the named
    // person's line, and never another staff member's reason or a line on someone who did not try to sign in.
    if (!a.p || (await this.staffOfToken(r.token)) !== a.p) { if (who) await this.line(who, `${SYSTEM_COGNITO_PATH}/code`, "REFUSED", "NOT_THE_PERSON_NAMED", call.device); return refused(); }
    // Then the guard's own checks on the new token, before it leaves: its refusal (with its REFUSED line) is the answer.
    // Breaker m2: a person deactivated between the two steps gets the one 401 that never says why (the REFUSED line keeps the
    // reason); the approved-domains refusal keeps its own words (briefed: "refused", and the person can ask a Platform Owner).
    const ctx = await this.id.authenticate(r.token, (s, code) => this.line(s, `${SYSTEM_COGNITO_PATH}/code`, "REFUSED", code, call.device))
      .catch((e: unknown) => { const c = (e as { getResponse?: () => { code?: unknown } })?.getResponse?.()?.code; if (c === "STAFF_NOT_ACTIVE") return refused(); throw e; });
    await this.line({ staffId: ctx.staffId, name: ctx.name }, `${SYSTEM_COGNITO_PATH}/code`, "ALLOWED", null, call.device);
    return { token: r.token, tokenType: "Bearer", expiresIn: r.expiresIn ?? 3600 };
  }
}
