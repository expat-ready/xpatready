// PF-4bs part 2a (R1.5; concept r3 §2, approved by the tech lead 24 Nov on #3214): our own sign-in page's two doors, behind
// SignInPort: the local stand-in here, the Cognito adapter in cognito-sign-in.ts (part 2b, on recorded answers). Requirements: AG-1-40 as changed
// by contracts §7 §1.2 (two-step for every staff member, an authenticator app, no SMS, no email code), AG-1-55 (one
// session: the older one ends), AG-1-10 (first sign-in sets up the app).
//   POST /api/platform/session/sign-in      {email, password} → {step: "code" | "set-up", attempt, key?, otpauth?}
//   POST /api/platform/session/sign-in/code {attempt, code}    → {token, tokenType, expiresIn}
// * Wrong password, unknown person and a try over the limit: one answer, 401 SIGN_IN_REFUSED "That didn't work. If you're
//   sure of your password, wait 15 minutes and try again." (QA-831). A wrong or old code writes sign_in_refused with
//   reason wrong_code or old_code, never the code (QA-833).
// * `attempt` is sealed by the secret box (AES-GCM, the owner {platform, "sign-in-attempt"} is the additional data), so the
//   browser never holds the provider's challenge session and no table is needed (works on either task). It carries the
//   provider's session, the username, the step, an expiry (15 minutes, the staff client's AuthSessionValidity) and a nonce.
// * Limits, kept in this task's memory (no migration, concept N3), each task at half the target so two tasks give it
//   (Sample), each counted before the provider is asked (no await between the check and the count, so parallel tries
//   cannot slip past it; break M2), a success giving its try back:
//     - per email and address: 5 wrong passwords per 15 minutes (target 10), the same 401, the provider is not asked;
//     - per email from every address: 25 (target 50), the same 401: a backstop, so a stranger must use many addresses
//       to keep a person out (break M4; one address alone no longer can);
//     - per address: 25 refused tries (target 50), then 429: wrong passwords, and codes once their attempt opened and
//       is still live (a made-up, used or expired attempt is refused before any count);
//     - per person: 10 wrong codes (target 20), then 429; per attempt: 5 wrong codes, then the attempt ends (M2, review M2).
//   The address is the last X-Forwarded-For hop (the load balancer's, concept §2: the one trusted hop), else the socket's;
//   behind CloudFront (PLATFORM_EDGE=cloudfront, PF-8cf part 2) the second-to-last, the one CloudFront appended (routes.ts).
// * Every refusal of the password door answers no sooner than MIN_REFUSAL_MS after it arrived, so a known email and an
//   unknown one take the same time (review M1, break M1); a refusal line is written only below the limits (m2).
// * The password is never logged, stored or echoed (the test scans everything the process prints).
// * Unconfirmed: no counsel. The Sample numbers above are not from the team's requirements (none name them).
import { Inject, Injectable } from "@nestjs/common";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { SecretRefused, type SecretBoxPort } from "../../../../../ports/secret-box.ts";
import { Db } from "../../../core.ts";
import { firmScope, withFirm } from "../../firm-scope.ts";
import { parseInput, strict } from "../../http/input.ts";
import { actorWord, auditStaff } from "../audit.ts";
import { problem, unauthorized } from "../keys.ts";
import { PlatformClock } from "../port.ts";
import { FIRM_LOCKED, PlatformIdentity, emailOf } from "../service.ts";
import { passwordBreaksRule } from "./provider.ts";

export const SIGN_IN_PORT = Symbol("SIGN_IN_PORT");
/** The secret box that seals attempts (null: not set up on this server, every sign-in answers 503). */
export const SIGN_IN_BOX = Symbol("SIGN_IN_BOX");

/** The staff member an email names (read by the door through platform_staff_of_email, as their firm). */
export type Person = { staffId: string; firmId: string; firmKey: string; active: boolean; locked: boolean };
export type Step = "code" | "set-up";
export type PasswordAnswer = { ok: true; step: Step; session: string; username: string; key?: string } | { ok: false; why?: "challenge" };
export type CodeAnswer = { ok: true; username: string; token?: string; expiresIn?: number; refreshToken?: string } | { ok: false; why: "code" | "old-code" | "expired" };   // refreshToken: Cognito's (PF-4br); old-code: a code already used, or from an earlier window (QA-833)

/** The provider's side of sign-in. Cognito (part 2b): AdminInitiateAuth (ADMIN_USER_PASSWORD_AUTH), then
 *  AdminRespondToAuthChallenge (SOFTWARE_TOKEN_MFA, or MFA_SETUP after AssociateSoftwareToken). */
export interface SignInPort {
  readonly via: "local" | "cognito";
  /** `from`: the caller's address (Cognito: ContextData.IpAddress). */
  password(email: string, password: string, person: Person | null, from?: string): Promise<PasswordAnswer>;
  code(a: { session: string; username: string; step: Step }, code: string): Promise<CodeAnswer>;
}

// ------------------------------------------------------------------------------------- RFC 6238 over node:crypto
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export function base32(b: Buffer): string {
  let bits = 0, v = 0, out = "";
  for (const x of b) { v = (v << 8) | x; bits += 8; while (bits >= 5) { out += B32[(v >>> (bits - 5)) & 31]; bits -= 5; } }
  return bits ? out + B32[(v << (5 - bits)) & 31] : out;
}
/** RFC 4226 HOTP over RFC 6238's 30-second steps, SHA-1, 6 digits (what authenticator apps use by default). */
export function totp(secret: Buffer, step: number): string {
  const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(step));
  const h = createHmac("sha1", secret).update(c).digest(), o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}
/** Constant-time text compare with no hash (CodeQL js/insufficient-password-hash, alerts 154/155): both sides are padded
 *  with zero bytes to one length, compared with timingSafeEqual, and then their true lengths must match too (so a value
 *  padded with zero bytes, a prefix or a longer one is refused). */
export function sameText(a: string, b: string): boolean {
  const x = Buffer.from(a, "utf8"), y = Buffer.from(b, "utf8"), n = Math.max(x.length, y.length, 1);
  const px = Buffer.alloc(n), py = Buffer.alloc(n); x.copy(px); y.copy(py);
  const same = timingSafeEqual(px, py);
  return same && x.length === y.length;
}

/** The local stand-in's password for every staff member: Sample, only where PLATFORM_IDENTITY=local (local environment). */
export const LOCAL_SAMPLE_PASSWORD = "Sample-pass-01";

/** The local stand-in of the provider's sign-in. Each person's authenticator key is derived from the stand-in's key and
 *  their staff id, so it survives a restart with PLATFORM_LOCAL_SECRET set; a code is accepted once (a replay is refused).
 *  As Cognito, it asks for set-up until the person has finished it at this door (break m1): kept in this process's
 *  memory, so after a restart the key is shown again (the same key). */
export class LocalSignIn implements SignInPort {
  readonly via = "local" as const;
  private readonly used = new Map<string, number>();   // username → the last step accepted
  private readonly enrolled = new Set<string>();
  /** AG1-RECOVER: the stand-in's reset codes (email → code, expiry, wrong tries) and the passwords set with one (this process only). */
  private readonly resets = new Map<string, { code: string; until: number; wrong: number }>();
  private readonly resetTo = new Map<string, string>();
  /** `setByCallback` (PF-4bs part 4): the password a person set at the set-password callback on the stand-in, if any
   *  (provider.ts LocalIdentityAdmin.passwordOf); the Sample password keeps working beside it. */
  constructor(private readonly key: Buffer, private readonly now: () => number, private readonly setByCallback: (email: string) => string | undefined = () => undefined) {}
  secretOf(staffId: string) { return createHmac("sha256", this.key).update(`pf4bs totp ${staffId}`).digest().subarray(0, 20); }
  async password(email: string, password: string, person: Person | null): Promise<PasswordAnswer> {
    const own = this.resetTo.get(email) ?? this.setByCallback(email);
    if (!(sameText(password, LOCAL_SAMPLE_PASSWORD) || (own !== undefined && sameText(password, own))) || !person) return { ok: false };
    const step: Step = this.enrolled.has(person.staffId) ? "code" : "set-up";
    return { ok: true, step, session: randomBytes(24).toString("base64url"), username: person.staffId, ...(step === "set-up" ? { key: base32(this.secretOf(person.staffId)) } : {}) };
  }
  /** AG1-RECOVER: as Cognito's ForgotPassword, a 6-digit code for 1 hour (a new one replaces the old), handed to the door,
   *  which mails it through the same custom sender's words (email-sender.ts); Cognito mails it itself. */
  async forgot(email: string): Promise<{ localCode: string }> {
    const code = String(randomBytes(4).readUInt32BE(0) % 1_000_000).padStart(6, "0");
    this.resets.set(email, { code, until: this.now() + RESET_CODE_MS, wrong: 0 }); return { localCode: code };
  }
  /** AG1-RECOVER: as ConfirmForgotPassword: the newest code, once, within its hour, at most 5 wrong tries; the pool's rule. */
  async confirmForgot(email: string, code: string, password: string): Promise<{ ok: true } | { ok: false; why: "code" | "rule" | "slow" }> {
    const r = this.resets.get(email);
    if (!r || r.until <= this.now() || r.wrong >= 5) return { ok: false, why: "code" };
    if (!sameText(code, r.code)) { r.wrong++; return { ok: false, why: "code" }; }
    if (passwordBreaksRule(password)) return { ok: false, why: "rule" };
    this.resets.delete(email); this.resetTo.set(email, password); return { ok: true };
  }
  async code(a: { username: string; step: Step }, code: string): Promise<CodeAnswer> {
    const s = this.secretOf(a.username), at = Math.floor(this.now() / 30_000), last = this.used.get(a.username) ?? -1;
    const hit = [at - 1, at, at + 1].find((t) => t > last && sameText(totp(s, t), code));
    if (hit === undefined) {
      // QA-833: a code from the next step back through an attempt's whole life (15 minutes, 30 steps), an accepted code
      // replayed included, is "old", not wrong (only the reason differs; PR #4754 Copilot: a replay after 10 steps).
      const old = Array.from({ length: ATTEMPT_MS / 30_000 + 2 }, (_, i) => at + 1 - i).some((t) => sameText(totp(s, t), code));
      return { ok: false, why: old ? "old-code" : "code" };
    }
    this.used.set(a.username, hit);
    if (a.step === "set-up") this.enrolled.add(a.username);
    return { ok: true, username: a.username };
  }
}

/** A sliding window of tries per key, in this task's memory (Sample limits; see the header). `take` checks and counts in
 *  one step (no await between); `give` hands a try back (a success). Keys are kept in the order they were last tried, so
 *  keys whose window has passed are swept from the front (constant work per call, never a scan of the map), and at the
 *  cap the key tried longest ago goes. A blocked key that is tried again moves to the back, so a flood of fresh keys does
 *  not reset it, and a full map never refuses everyone (break R2-M1; review m1, break m5). */
export class Tries {
  private readonly seen = new Map<string, number[]>();
  constructor(private readonly max: number, private readonly windowMs: number, private readonly cap = 50_000) {}
  private sweep(now: number) { for (const [k, t] of this.seen) { if (t[t.length - 1] > now - this.windowMs) break; this.seen.delete(k); } }
  private live(k: string, now: number) { const t = (this.seen.get(k) ?? []).filter((x) => x > now - this.windowMs); this.seen.delete(k); return t; }
  over(k: string, now: number) { const t = this.seen.get(k)?.filter((x) => x > now - this.windowMs) ?? []; return t.length >= this.max; }
  take(k: string, now: number) {
    this.sweep(now);
    const t = this.live(k, now), ok = t.length < this.max;
    if (ok) t.push(now);
    if (t.length) this.seen.set(k, t);   // to the back: tried just now
    while (this.seen.size > this.cap) this.seen.delete(this.seen.keys().next().value!);
    return ok;
  }
  give(k: string) { const t = this.seen.get(k); if (t?.length) { t.pop(); if (!t.length) this.seen.delete(k); } }
  get size() { return this.seen.size; }
}

export const ATTEMPT_MS = 15 * 60_000, WINDOW_MS = 15 * 60_000;
/** AG1-RECOVER: how long a reset code works (Cognito's forgot-password code: 1 hour). */
export const RESET_CODE_MS = 60 * 60_000;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const LIMITS = { emailAddress: 5, email: 25, address: 25, codesPerPerson: 10, codesPerAttempt: 5 } as const;
/** The least time a refused password answer takes (Sample), measured on the real clock, not the test clock. */
export const MIN_REFUSAL_MS = 250;
const settle = async (since: number) => { const left = MIN_REFUSAL_MS - (performance.now() - since); if (left > 0) await new Promise((r) => setTimeout(r, left)); };
/** The attempt's owner in the secret box: the platform itself (the nil uuid stands for "no firm"), its own purpose. */
const OWNER = { firmId: "00000000-0000-0000-0000-000000000000", purpose: "sign-in-attempt" } as const;
/** Cognito's Session may be 2,048 characters (API reference, Session maximum length); sealed with the username (up to 128),
 *  step, staff id, expiry and nonce it stays under about 3,110 (review r1 #2, measured in review r2). */
const ATTEMPT_MAX = 3400;
/** A missing field or a wrong type is 422 naming it (PF-28, the one input rule); an empty password is the door's own 401. */
export const SignInInput = strict({ email: z.string().max(320), password: z.string().max(1000) });
export const CodeInput = strict({ attempt: z.string().max(ATTEMPT_MAX), code: z.string().max(20) });
export const SIGN_IN_WORDS = {
  // QA-831 (Lead 6 on #4738, OWASP Authentication Cheat Sheet: generic responses): one answer for an unknown email, a wrong
  // password and a try over the limit, so a guesser learns nothing and a person is never told their right password is wrong.
  refused: "That didn't work. If you're sure of your password, wait 15 minutes and try again.",
  code: "That code didn't work. Check the code in your authenticator app and try again.",
  expired: "That took too long. Start again.",
  // QA-832: the attempt ended by its wrong codes says so, not the timeout's words (same code, so the page starts again).
  wrongCodes: "Too many wrong codes. Start again.",
  slow: "Too many sign-in tries from here. Wait 15 minutes and try again.",
  codes: "Too many wrong codes. Wait 15 minutes, then sign in again.",
  inactive: "This staff account is not active. Ask your firm's Owner or Admin.",
} as const;
const refused = () => unauthorized(SIGN_IN_WORDS.refused, "SIGN_IN_REFUSED");
const slow = (detail: string) => problem(429, "Too many tries", detail, { code: "TOO_MANY_TRIES" });
/** A provider error thrown before Cognito checked the password or code: busy (a throttle), or this server's access refused. */
const notChecked = (e: unknown) => { const c = (e as { getResponse?: () => { code?: unknown } })?.getResponse?.()?.code; return c === "SIGN_IN_PROVIDER_BUSY" || c === "SIGN_IN_NOT_SET_UP"; };
const expired = () => unauthorized(SIGN_IN_WORDS.expired, "ATTEMPT_EXPIRED");
const endedByCodes = () => unauthorized(SIGN_IN_WORDS.wrongCodes, "ATTEMPT_EXPIRED");
/** PF-4br part 1: a signed-in answer's session, for the refresh cookie: the staff member and Cognito's refresh token (null on
 *  the stand-in). Held beside the answer object, so it can never be serialized into the answer. */
/** PF-4bp part 4 (concept M2): `client` "passkey" names the staff pool's Passkey client, whose refresh token refreshes only
 *  through that client with SECRET_HASH for `username` (the pool's); absent: the public App client, as before. */
export type KeptSession = { staffId: string | null; refreshToken: string | null; client?: "passkey"; username?: string };
export const KEPT = new WeakMap<object, KeptSession>();
const kept = <T extends object>(answer: T, k: KeptSession): T => { KEPT.set(answer, k); return answer; };

@Injectable()
export class SignInDoor {
  private readonly byEmailAddress = new Tries(LIMITS.emailAddress, WINDOW_MS);
  private readonly byEmail = new Tries(LIMITS.email, WINDOW_MS);
  private readonly byAddress = new Tries(LIMITS.address, WINDOW_MS);
  private readonly codesByPerson = new Tries(LIMITS.codesPerPerson, WINDOW_MS);
  private readonly wrongCodes = new Map<string, { n: number; x: number }>();   // attempt nonce → wrong codes, until the attempt expires
  private readonly usedNonces = new Map<string, number>();   // attempt nonce → its expiry
  constructor(@Inject(SIGN_IN_PORT) private readonly port: SignInPort, @Inject(SIGN_IN_BOX) private readonly box: SecretBoxPort | null,
    @Inject(Db) private readonly db: Db, @Inject(PlatformClock) private readonly clock: PlatformClock, @Inject(PlatformIdentity) private readonly id: PlatformIdentity) {}

  /** The doors' own gate first, whatever the body (as the local door's, check_forms_qa53 DOORS): the provider side is set up
   *  and a sealing key is held, else 503 SIGN_IN_NOT_SET_UP. */
  private sealer() {
    if (this.port instanceof NotSetUpSignIn || (this.port as { ready?: boolean }).ready === false) return problem(503, "Sign-in not set up", NOT_SET_UP_WORDS, { code: "SIGN_IN_NOT_SET_UP" });
    return this.box ?? problem(503, "Sign-in not set up", "Sign-in is not set up on this server yet (no sealing key).", { code: "SIGN_IN_NOT_SET_UP" });
  }

  /** The staff member the email names, read as their firm (PF-12's walls), or null. */
  /** Also read by the passkey door (passkey-door.ts, PF-4bp part 3). */
  async person(email: string): Promise<Person | null> {
    const staffId = (await this.db.$queryRaw<{ s: string | null }[]>`select platform_staff_of_email(${email})::text as s`)[0]?.s;
    const firmId = staffId && (await this.db.$queryRaw<{ f: string | null }[]>`select platform_staff_firm(${staffId}::uuid, null::text)::text as f`)[0]?.f;
    if (!staffId || !firmId) return null;
    const s = await withFirm(firmId, () => this.db.platformStaff.findFirst({ where: { id: staffId, firmId }, select: { status: true, firm: { select: { key: true, status: true } } } }));
    if (!s || s.firm.status === "DELETED") return null;
    return { staffId, firmId, firmKey: s.firm.key, active: s.status === "ACTIVE", locked: s.firm.status === "SECURITY_LOCK" };
  }
  /** The person an attempt was opened for (its staff id), read as their firm, or null (QA-833's line on a wrong code). */
  /** Whether every session of this person was ended at or after `since` (a revocation row other than another device's sign-in). */
  private async endedSince(staffId: string | null | undefined, since: number): Promise<boolean> {
    const p = await this.personOf(staffId);
    if (!p) return false;
    const r = await withFirm(p.firmId, () => this.db.platformSessionRevocation.findFirst({ where: firmScope(p.firmId, { staffId: p.staffId, revokedAt: { gte: new Date(since) }, reason: { not: "another-device" } }), select: { revokedAt: true } }));
    return !!r;
  }
  async personOf(staffId: string | null | undefined): Promise<Person | null> {
    if (!staffId || !UUID_RE.test(staffId)) return null;
    const firmId = (await this.db.$queryRaw<{ f: string | null }[]>`select platform_staff_firm(${staffId}::uuid, null::text)::text as f`)[0]?.f;
    if (!firmId) return null;
    const s = await withFirm(firmId, () => this.db.platformStaff.findFirst({ where: { id: staffId, firmId }, select: { status: true, firm: { select: { key: true, status: true } } } }));
    return s ? { staffId, firmId, firmKey: s.firm.key, active: s.status === "ACTIVE", locked: s.firm.status === "SECURITY_LOCK" } : null;
  }
  async refusedLine(p: Person, why: string) {
    await withFirm(p.firmId, () => this.db.$transaction((tx) => auditStaff(tx, { firmId: p.firmId, firmKey: p.firmKey, actor: actorWord(p.staffId), action: "platform.staff.sign_in_refused", entityKey: p.staffId, summary: `a sign-in was refused (${why})`, detail: { staffId: p.staffId, why }, before: null, after: null })));
  }

  /** Whether the provider token's subject is the staff member the password door looked up (break m2): true, or the person
   *  looked up (for the refusal line, review r2 nit), or null when there is none. */
  async samePerson(staffId: string | null | undefined, token: string): Promise<true | Person | null> {
    let sub: unknown;
    try { sub = JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8"))?.sub; } catch { sub = null; }
    if (!staffId) return null;
    const firmId = (await this.db.$queryRaw<{ f: string | null }[]>`select platform_staff_firm(${staffId}::uuid, null::text)::text as f`)[0]?.f;
    if (!firmId) return null;
    const s = await withFirm(firmId, () => this.db.platformStaff.findFirst({ where: { id: staffId, firmId }, select: { identitySubject: true, status: true, firm: { select: { key: true, status: true } } } }));
    if (!s) return null;
    if (typeof sub === "string" && !!s.identitySubject && s.identitySubject.toLowerCase() === sub.toLowerCase()) return true;
    return { staffId, firmId, firmKey: s.firm.key, active: s.status === "ACTIVE", locked: s.firm.status === "SECURITY_LOCK" };
  }

  async password(input: unknown, address: string) {
    const since = performance.now(), box = this.sealer(), body = parseInput(SignInInput, input), now = this.clock.now();
    const email = emailOf(body.email), password = body.password, pair = `${email}\u0000${address}`;
    // Counted now, before any await (break M2): a success gives its tries back below.
    if (!this.byAddress.take(address, now)) { await settle(since); return slow(SIGN_IN_WORDS.slow); }
    const limited = !this.byEmailAddress.take(pair, now) || !this.byEmail.take(email, now);
    const refuse = async (p: Person | null, why: string | null) => { if (p && why) await this.refusedLine(p, why); await settle(since); return refused(); };
    if (!password) return refuse(null, null);
    const p = await this.person(email);
    if (limited) return refuse(null, null);   // over a limit: the provider is not asked, and no line (m2)
    let a: PasswordAnswer;
    // break M1: Cognito refusing before it checked anything (busy, or this server's access refused) is not a wrong password:
    // the person's tries are given back, so an outage never locks them out. The address's try stays counted (review r2:
    // one caller cannot keep a throttle going), and so does every try after a timeout or an odd answer, which Cognito may
    // already have checked (break r2 n1).
    try { a = await this.port.password(email, password, p, address); }
    catch (e) { if (notChecked(e)) { this.byEmailAddress.give(pair); this.byEmail.give(email); } throw e; }
    if (!a.ok) return refuse(p, a.why === "challenge" ? "challenge not supported" : "wrong password");
    // Not active is a refusal (break r4 m1): its tries stay counted, so over a limit it is the same 401 with no line.
    if (p && !p.active) { await this.refusedLine(p, "not active"); return unauthorized(SIGN_IN_WORDS.inactive, "STAFF_NOT_ACTIVE"); }
    // PF-27 (SA-2-34): a locked firm's staff, said only after the right password; counted like any refusal (the reason is never said).
    if (p?.locked) { await this.refusedLine(p, "firm locked"); return problem(401, "Account locked", FIRM_LOCKED, { code: "FIRM_LOCKED" }); }
    this.byAddress.give(address); this.byEmailAddress.give(pair); this.byEmail.give(email);
    const attempt = box.seal(OWNER, JSON.stringify({ s: a.session, u: a.username, p: p?.staffId ?? null, st: a.step, x: now + ATTEMPT_MS, t: now, n: randomBytes(16).toString("base64url") }));
    if (attempt.length > ATTEMPT_MAX) problem(502, "Sign-in failed", "The sign-in service answered in a way we cannot use. Try again.", { code: "SIGN_IN_PROVIDER_ERROR" });
    return a.step === "set-up"
      ? { step: a.step, attempt, key: a.key, otpauth: `otpauth://totp/ExpatReady:${encodeURIComponent(email)}?secret=${a.key}&issuer=ExpatReady&algorithm=SHA1&digits=6&period=30`, words: "Install an authenticator app, add this key to it, then type the 6-digit code it shows." }
      : { step: a.step, attempt };
  }

  async code(input: unknown, address = "unknown") {
    const box = this.sealer(), body = parseInput(CodeInput, input), now = this.clock.now();
    let a: { s: string; u: string; p?: string | null; st: "code" | "set-up"; x: number; t?: number; n: string };
    try { a = JSON.parse(box.open(OWNER, body.attempt)); } catch (e) { if (e instanceof SecretRefused || e instanceof SyntaxError) return refused(); throw e; }
    if (typeof a?.s !== "string" || typeof a.u !== "string" || (a.st !== "code" && a.st !== "set-up") || typeof a.x !== "number" || typeof a.n !== "string") return refused();
    for (const m of [this.usedNonces, this.wrongCodes] as Map<string, number | { x: number }>[]) for (const [n, v] of m) if ((typeof v === "number" ? v : v.x) <= now) m.delete(n);
    if (this.usedNonces.has(a.n) || a.x <= now) return expired();   // used, ended by its wrong codes, or too old: start again (review m4)
    // Each try is counted before the provider is asked (review M2 scenario C): per attempt, per person and per address.
    const tries = this.wrongCodes.get(a.n) ?? { n: 0, x: a.x };
    if (tries.n >= LIMITS.codesPerAttempt) { this.usedNonces.set(a.n, a.x); return expired(); }
    if (!this.byAddress.take(address, now)) return slow(SIGN_IN_WORDS.slow);
    if (!this.codesByPerson.take(a.u, now)) { this.byAddress.give(address); return slow(SIGN_IN_WORDS.codes); }
    tries.n++; this.wrongCodes.set(a.n, tries);
    // QA-840: spaces are not part of a code ("123 456" as authenticator apps show it, or pasted with a trailing space).
    const code = body.code.replace(/\s+/g, "");
    let r: CodeAnswer;
    // break M1, review r2, break r2 n1: as on the password door, only a try Cognito refused before checking is given back,
    // per attempt and per person; the address's stays counted.
    try { r = /^\d{6}$/.test(code) ? await this.port.code({ session: a.s, username: a.u, step: a.st }, code) : { ok: false as const, why: "code" as const }; }
    catch (e) { if (notChecked(e)) { tries.n--; this.codesByPerson.give(a.u); } throw e; }
    if (!r.ok) {
      if (r.why === "expired") return expired();
      // QA-833 (Lead 6 on #4738): a wrong or old code writes one refusal line, as a wrong password does; never the code itself.
      const who = await this.personOf(a.p);
      if (who) await this.refusedLine(who, r.why === "old-code" ? "old_code" : "wrong_code");
      if (tries.n >= LIMITS.codesPerAttempt) { this.usedNonces.set(a.n, a.x); return endedByCodes(); }
      return problem(401, "Code not accepted", SIGN_IN_WORDS.code, { code: "CODE_REFUSED" });
    }
    if (this.usedNonces.has(a.n)) return expired();   // a parallel try on this attempt signed in first
    this.usedNonces.set(a.n, a.x); this.byAddress.give(address); this.codesByPerson.give(a.u);
    // AG1-RECOVER break B3: an attempt opened before the person's sessions were all ended (a password reset, a sign-out
    // everywhere, deactivation; never another device's sign-in) cannot be finished after it: start again.
    if (await this.endedSince(a.p, a.t ?? a.x - ATTEMPT_MS)) return expired();
    // Cognito (part 2b): our authenticate runs before answering (concept §2 door 2): the guard's checks on the new token, the
    // sign-in recorded, the older session ended, one audit line. A refusal there (not a staff member, not active, firm locked)
    // is the answer, and no token leaves.
    // break m2: the token's person must be the one the email named at the password door, checked before authenticate records anything.
    if (r.token) { const same = await this.samePerson(a.p, r.token); if (same !== true) { if (same) await this.refusedLine(same, "not the person the email named"); return refused(); } }
    // PF-4br part 1: what the refresh cookie keeps goes beside the answer (KEPT), never in it; routes.ts seals it.
    if (r.token) { await this.id.signedInAtDoor(r.token); return kept({ token: r.token, tokenType: "Bearer", expiresIn: r.expiresIn ?? 3600 }, { staffId: a.p ?? null, refreshToken: r.refreshToken ?? null }); }
    const local = await this.id.localSessionAfterCode(r.username);
    return kept(local, { staffId: r.username, refreshToken: null });
  }
}

/** A server with no sign-in set up (no Cognito pool and app client, and not the local stand-in): every sign-in answers 503. */
const NOT_SET_UP_WORDS = "Staff sign-in is not set up on this server (no Cognito pool or app client is configured).";
export class NotSetUpSignIn implements SignInPort {
  readonly via = "cognito" as const;
  async password(): Promise<PasswordAnswer> { return problem(503, "Sign-in not set up", NOT_SET_UP_WORDS, { code: "SIGN_IN_NOT_SET_UP" }); }
  async code(): Promise<CodeAnswer> { return problem(503, "Sign-in not set up", NOT_SET_UP_WORDS, { code: "SIGN_IN_NOT_SET_UP" }); }
}
