// PF-4bp part 3 (R1.5 passkeys, QA-643; concept product/screens/PF-4bp/concept.md r2.1 §3 BR-1..BR-6, §5, §6; P-934): the
// HTTP doors around part 2's PasskeyPort (passkey.ts), the sign-in page's "Sign in with a passkey" and My account › Profile's
// "Add a passkey":
//   POST /api/platform/session/passkey/start {email}               → {attempt, options}   (no session yet)
//   POST /api/platform/session/passkey       {attempt, credential} → {token, tokenType, expiresIn} (+ the refresh cookie)
//   POST /api/platform/me/passkeys/start     {}                    → {options}            (signed in, step-up, BR-3)
//   POST /api/platform/me/passkeys           {credential}          → 201 {added: true}    (signed in, step-up, BR-3)
//   GET  /api/platform/me/passkeys                                  → {passkeys: [{id, name, addedAt}]}  (signed in; part 4)
//   DELETE /api/platform/me/passkeys/:id                            → 204                  (signed in, step-up, BR-3; part 4)
// * BR-5 (M1): start answers the same shape for every email. An unknown email, a person with no passkey (or the provider
//   offering another challenge) gets decoy options: a fresh challenge, one to three stable made-up credential ids per email
//   (count and lengths from the HMAC of the email under a key every server task shares, break r3 M1) and the last real answer's other fields
//   (before any real start on the task, the port's decoyOptions: the provider's own shape with rpId and timeout, QA-1060); the attempt is sealed as a decoy and
//   refused at the finish as PASSKEY_REFUSED. Every start answers no sooner than MIN_START_MS after it arrived.
//   Break r1 M1: the decoy's options keep the real answer's field order, every attempt's sealed text is padded to one
//   length (ATTEMPT_PAD), and every refused finish also answers no sooner than MIN_START_MS. Break r2 M1: every attempt
//   expires CEREMONY_MS after its start, and an expired answer waits MIN_START_MS too.
// * BR-2 (m1): the attempt is sealed by the sign-in box (its own purpose "passkey-attempt", so a password attempt never
//   opens here, nor this one there), 15 minutes, one try; per address 25 tries in 15 minutes (the password door's Sample
//   number, LIMITS.address) then 429; a success gives its try back. A signed-in passkey answer runs the password door's
//   end: Cognito's token through the person check and `authenticate` (one session, AG-1-55), the stand-in through
//   `localSessionAfterCode` with its own sign-in line ("passkey, local stand-in"); Cognito also gets a line of its own
//   ("signed in with a passkey"). The refresh cookie: set on the stand-in; on Cognito not yet (the Passkey client's refresh
//   token needs that client and SECRET_HASH at refresh, concept M2: part 4), so a reload, a new tab or the hour's end asks
//   the person to sign in again.
// * BR-3: adding needs a sign-in in the last 5 minutes (requireStepUp), checked at both steps, before the browser dialog.
// * BR-6: added, refused and a refused sign-in each write one audit line, never a credential id, a challenge or an email.
// * Words (concept §6): PASSKEY_WORDS.
// * Part 4 (PR 1; Lead 52's rulings on #5767): BR-4 (m5, M3) is one idempotent step, `settle`, run by the list, after an
//   add and a remove, and at every passkey sign-in: the person's passkeys added before their last two-step reset (the
//   newest platform_session_revocation row with reason "two-step-reset") are removed with their own token, one audit line
//   each, then passkey MFA is turned on when a passkey is left and off when none. A failed MFA call is logged and left to
//   the next run (m5). A passkey sign-in with a passkey added before the reset is refused in our words, after the clean-up
//   (a lost device's passkey never comes back, M3). Removing needs a fresh step-up as adding does (BR-3). On Cognito the
//   refresh cookie names the Passkey client and the pool username, so refresh.ts refreshes through that client with
//   SECRET_HASH (M2). The Profile list with Remove is PR 2 (screens).
//   Break r1 M1 (part 4): an add finishes under the person's row lock, the lock a two-step reset's endSessions takes, and
//   checks inside it that this session has not been ended; so an add racing a reset either finishes first (then the
//   reset's time is later, and the passkey counts as before it) or waits and is refused (401 SESSION_REVOKED). "Before the
//   reset" is added at or before its time. Break r1 m1 (and review nit 2): once an add or a remove is done, a clean-up that
//   fails after it is logged and left to the next list, never answered as a 5xx for a change that was made.
// Sample: MIN_START_MS and the limits are Sample numbers, not the team's requirements. Unconfirmed: no counsel.
import { HttpException, Inject, Injectable, Optional } from "@nestjs/common";
import { createHmac, randomBytes } from "node:crypto";
import { z } from "zod";
import { SecretRefused, type SecretBoxPort } from "../../../../../ports/secret-box.ts";
import { Db } from "../../../core.ts";
import { firmScope, withFirm } from "../../firm-scope.ts";
import { parseInput, strict } from "../../http/input.ts";
import { actorWord, auditStaff } from "../audit.ts";
import { problem, unauthorized, type StaffContext } from "../keys.ts";
import { PlatformClock } from "../port.ts";
import { PlatformIdentity, emailOf } from "../service.ts";
import { CEREMONY_MS, PASSKEY_PORT, type PasskeyItem, type PasskeyJson, type PasskeyOwner, type PasskeyPort } from "./passkey.ts";
import { busyOnLockTimeout, FIRM_LOCK_WAIT, FIRM_TX } from "./firm-lock.ts";
import { ATTEMPT_MS, KEPT, LIMITS, SIGN_IN_BOX, SignInDoor, Tries, WINDOW_MS, type KeptSession, type Person } from "./sign-in.ts";
import { requireStepUp } from "./step-up.ts";

export const PASSKEY_WORDS = {
  refused: "That passkey isn't one you added to ExpatReady. Use a passkey you added in My account › Profile, or sign in with your password.",
  expired: "That took too long. Start again.",
  slow: "Too many sign-in tries from here. Wait 15 minutes and try again.",
  addRefused: "That passkey could not be added. Nothing was changed. Try again, or use another device.",
  addExpired: "Adding the passkey took too long. Nothing was changed. Try again.",
  notSetUp: "Passkeys are not set up on this server yet. Sign in with your password.",
  notFound: "That passkey is not on your account (it may have been removed already). Nothing was changed.",
} as const;
/** The reason a two-step reset writes on its revocation row (session/service.ts resetTwoStep). */
export const TWO_STEP_RESET = "two-step-reset";
/** A credential id as the browser and Cognito give it: base64url (Sample bound: WebAuthn ids are at most 1,023 bytes). */
const CREDENTIAL_ID = /^[A-Za-z0-9_-]{1,1400}$/;
/** The least time a start answers in (Sample), so a known email and an unknown one take the same time (BR-5). */
export const MIN_START_MS = 250;
/** The decoys' HMAC key (Buffer, 32 bytes), shared by every server task (break r3 M1). */
export const PASSKEY_DECOY_KEY = Symbol("PASSKEY_DECOY_KEY");
const OWNER = { firmId: "00000000-0000-0000-0000-000000000000", purpose: "passkey-attempt" } as const;
/** Cognito's Session (up to 2,048) with the username, staff id, expiry and nonce, sealed. PF-4bp-stg2 (break M1): the
 *  username may now be the email (up to 254 characters, up to 4 UTF-8 bytes each), so the pad and this bound grew. */
const ATTEMPT_MAX = 4600;
/** A browser's credential JSON is a few kilobytes; the JSON body limit (256 KB) bounds it, its signature is the port's to
 *  check. J-10 W2 (R1.5): its shape (W3C PublicKeyCredential JSON: type "public-key", id and rawId text, response an
 *  object) is checked here, so a wrong value is a field error naming `credential` (422) before the provider is asked, never
 *  the provider's 409 "Start again". One check, one plain sentence for every wrong value (not an object, a list, a key over
 *  64 characters, a missing part), never zod's "record" words (breaker, round 1). */
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isPasskeyShape = (c: unknown): c is Record<string, unknown> => isObject(c) && Object.keys(c).every((k) => k.length <= 64)
  && c.type === "public-key" && typeof c.id === "string" && typeof c.rawId === "string" && isObject(c.response);
const CREDENTIAL_WORDS = "This must be the passkey your browser made.";
const Credential = z.custom<Record<string, unknown>>(isPasskeyShape, { message: CREDENTIAL_WORDS });
export const PasskeyStartInput = strict({ email: z.string().max(320) });
export const PasskeyFinishInput = strict({ attempt: z.string().max(ATTEMPT_MAX), credential: Credential });
export const PasskeyAddInput = strict({ credential: Credential });

type Sealed = { k: "passkey"; s: string; u: string; p: string; x: number; n: string } | { k: "decoy"; x: number; n: string };
/** Every attempt's sealed text is padded to this many UTF-8 BYTES (a Cognito Session of up to 2,048, an email of up to
 *  254 characters of up to 4 bytes, and the rest fit), so a decoy's attempt is as long as a real one (break r1 M1;
 *  PF-4bp-stg2 break M1: counted in bytes, as the seal encrypts bytes, so a non-ASCII or long email shows nothing). */
const ATTEMPT_PAD = 3300;
/** Break r2 M1: credential id lengths in bytes a decoy may show, one fixed per email (Sample: common authenticators' lengths). */
const DECOY_ID_BYTES = [16, 20, 32, 64] as const;
const padded = (a: Sealed) => { const t = JSON.stringify(a); return JSON.stringify({ ...a, z: "0".repeat(Math.max(0, ATTEMPT_PAD - Buffer.byteLength(t, "utf8") - 7)) }); };
const settle = async (since: number) => { const left = MIN_START_MS - (performance.now() - since); if (left > 0) await new Promise((r) => setTimeout(r, left)); };
const refusedNow = () => unauthorized(PASSKEY_WORDS.refused, "PASSKEY_REFUSED");
const expired = () => unauthorized(PASSKEY_WORDS.expired, "ATTEMPT_EXPIRED");
const slow = () => problem(429, "Too many tries", PASSKEY_WORDS.slow, { code: "TOO_MANY_TRIES" });
const kept = <T extends object>(answer: T, k: KeptSession): T => { KEPT.set(answer, k); return answer; };

@Injectable()
export class PasskeyDoor {
  private readonly byAddress = new Tries(LIMITS.address, WINDOW_MS);
  private readonly usedNonces = new Map<string, number>();   // attempt nonce → its expiry
  /** The last real start's options, so a decoy has the same fields in the same order (Cognito's own included). */
  private shape: PasskeyJson | null = null;
  constructor(@Inject(PASSKEY_PORT) private readonly port: PasskeyPort, @Inject(SIGN_IN_BOX) private readonly box: SecretBoxPort | null,
    @Inject(Db) private readonly db: Db, @Inject(PlatformClock) private readonly clock: PlatformClock, @Inject(PlatformIdentity) private readonly id: PlatformIdentity,
    @Inject(SignInDoor) private readonly signIn: SignInDoor,
    /** The decoys' key (BR-5; break r3 M1): the same on every server task and across restarts, from the server's key ring
     *  (platform-staff-read.ts, `passkeyDecoyKey`), so one email's decoy never changes between tasks; random only when
     *  none is given (a test, or a local run with neither key ring nor local secret). */
    @Optional() @Inject(PASSKEY_DECOY_KEY) private readonly decoyKey: Buffer = randomBytes(32)) {}

  /** The doors' own gate first: passkeys set up here and a sealing key held, else 503 PASSKEYS_NOT_SET_UP. */
  private sealer(): SecretBoxPort {
    if (!this.port.ready || !this.box) return problem(503, "Passkeys not set up", PASSKEY_WORDS.notSetUp, { code: "PASSKEYS_NOT_SET_UP" });
    return this.box;
  }
  private seal(box: SecretBoxPort, a: Sealed) { return box.seal(OWNER, padded(a)); }
  private decoy(email: string): PasskeyJson {
    // Break r2 M1: the decoy's credential ids (how many, how long) are fixed per email by its HMAC, never by the last real
    // start, so asking twice, or after a real start, shows nothing new; any length is made without a 32-byte cut.
    const mac = (part: string) => createHmac("sha256", this.decoyKey).update(`${part}\u0000${email}`).digest();
    const pick = mac("shape"), count = 1 + (pick[0] % 3);
    const ids = Array.from({ length: count }, (_, i) => {
      const bytes = DECOY_ID_BYTES[pick[1 + i] % DECOY_ID_BYTES.length];
      return Buffer.concat([mac(`id${i}a`), mac(`id${i}b`)]).subarray(0, bytes).toString("base64url");
    });
    // QA-1060: before any real start on this server task, the provider's own shape (rpId and timeout included), never a
    // guess of ours, so an unknown email after a deploy looks as a staff member's does.
    const shape = this.shape ?? this.port.decoyOptions();
    return Object.fromEntries(Object.entries(shape).map(([k, v]) => [k, k === "challenge" ? randomBytes(32).toString("base64url") : k === "allowCredentials" ? ids.map((id) => ({ type: "public-key", id })) : v]));
  }
  private async line(p: Pick<Person, "staffId" | "firmId" | "firmKey">, action: string, summary: string, detail: Record<string, unknown> = {}) {
    await withFirm(p.firmId, () => this.db.$transaction((tx) => auditStaff(tx, { firmId: p.firmId, firmKey: p.firmKey, actor: actorWord(p.staffId), action, entityKey: p.staffId, summary, detail: { staffId: p.staffId, ...detail }, before: null, after: null })));
  }

  /** POST session/passkey/start: the browser's request options, real or decoy (BR-5), sealed with the attempt. */
  async start(input: unknown, address: string) {
    const since = performance.now(), box = this.sealer(), body = parseInput(PasskeyStartInput, input), now = this.clock.now();
    const email = emailOf(body.email);
    if (!this.byAddress.take(address, now)) { await settle(since); return slow(); }
    const p = await this.signIn.person(email);
    const a = await this.port.start(email, p);
    const n = randomBytes(16).toString("base64url"), x = now + ATTEMPT_MS;
    let out: { attempt: string; options: PasskeyJson };
    if (a.ok && p) {
      this.shape = a.options;
      out = { attempt: this.seal(box, { k: "passkey", s: a.session, u: a.username, p: p.staffId, x, n }), options: a.options };
    } else out = { attempt: this.seal(box, { k: "decoy", x, n }), options: this.decoy(email) };
    // PF-4bp-stg2: this 502 says the same words as the port's odd answer, so it logs its lengths (never a value).
    if (out.attempt.length > ATTEMPT_MAX) { console.warn(`passkeys: the sealed attempt is too long (${out.attempt.length} > ${ATTEMPT_MAX}; ${a.ok && p ? `real, Session ${a.session.length} chars, username ${a.username.length}` : "decoy"})`); return problem(502, "Sign-in failed", "The sign-in service answered in a way we cannot use. Try again.", { code: "SIGN_IN_PROVIDER_ERROR" }); }
    await settle(since);
    return out;
  }

  /** POST session/passkey: the browser's assertion → signed in, or refused in our words. */
  async finish(input: unknown, address: string) {
    const since = performance.now(), box = this.sealer(), body = parseInput(PasskeyFinishInput, input), now = this.clock.now();
    // Break r1 M1: a refusal (decoy, real, tampered) answers no sooner than MIN_START_MS, so its time tells nothing.
    const refused = async () => { await settle(since); return refusedNow(); };
    let a: Sealed;
    try { a = JSON.parse(box.open(OWNER, body.attempt)); } catch (e) { if (e instanceof SecretRefused || e instanceof SyntaxError) return refused(); throw e; }
    if (!a || (a.k !== "passkey" && a.k !== "decoy") || typeof a.x !== "number" || typeof a.n !== "string") return refused();
    for (const [k, v] of this.usedNonces) if (v <= now) this.usedNonces.delete(k);
    // Break r2 M1: every attempt, real or decoy, ends with the ceremony (CEREMONY_MS after its start), before the port is
    // asked, and an expired answer also waits MIN_START_MS, so an old decoy answers as an old real start does.
    const expiredLate = async () => { await settle(since); return expired(); };
    if (this.usedNonces.has(a.n) || a.x <= now || now >= a.x - ATTEMPT_MS + CEREMONY_MS) return expiredLate();
    if (!this.byAddress.take(address, now)) return slow();
    this.usedNonces.set(a.n, a.x);   // one try per attempt, as the provider's session
    if (a.k === "decoy") return refused();
    if (typeof a.s !== "string" || typeof a.u !== "string" || typeof a.p !== "string") return refused();
    const r = await this.port.finish({ session: a.s, username: a.u }, body.credential);
    if (!r.ok) {
      if (r.why === "expired") return expiredLate();
      const who = await this.signIn.personOf(a.p);
      if (who) await this.signIn.refusedLine(who, "passkey refused");
      return refused();
    }
    // Lead 53's nit (part 3): the address's try is given back only once the same-person and reset checks pass.
    if (r.token) {
      const same = await this.signIn.samePerson(a.p, r.token);
      if (same !== true) { if (same) await this.signIn.refusedLine(same, "not the person the email named"); return refused(); }
      if (await this.beforeReset(a.p, r.token, body.credential.id)) return refused();
      this.byAddress.give(address);
      const s = await this.id.signedInAtDoor(r.token);
      await this.line(s, "platform.staff.passkey_sign_in", "a staff member signed in with a passkey");
      // Concept M2: the refresh cookie names the Passkey client and the pool username, so refresh.ts refreshes through it.
      return kept({ token: r.token, tokenType: "Bearer", expiresIn: r.expiresIn ?? 3600 }, { staffId: a.p, refreshToken: r.refreshToken ?? null, client: "passkey", username: r.username });
    }
    // Lead 53's read: the stand-in signs in only the person the attempt named (as samePerson does for Cognito's token).
    if (r.username !== a.p) { const who = await this.signIn.personOf(a.p); if (who) await this.signIn.refusedLine(who, "not the person the email named"); return refused(); }
    if (await this.beforeReset(a.p, "", body.credential.id)) return refused();
    this.byAddress.give(address);
    const local = await this.id.localSessionAfterCode(r.username, "passkey, local stand-in");
    return kept(local, { staffId: r.username, refreshToken: null });
  }

  /** BR-4 (m5, M3): the person's passkeys after the clean-up, and passkey MFA set to match; `used`: whether the passkey a
   *  sign-in just used was one the clean-up removed. */
  private async settle(p: Pick<Person, "staffId" | "firmId" | "firmKey">, owner: PasskeyOwner, used?: unknown): Promise<{ left: PasskeyItem[]; usedStale: boolean }> {
    const all = await this.port.list(owner), reset = await this.lastReset(p);
    const stale = reset === null ? [] : all.filter((k) => k.addedAt <= reset);   // break r1 M1: at its time counts
    for (const k of stale) {
      const r = await this.port.remove(owner, k.id);
      if (r.ok) await this.line(p, "platform.staff.passkey_removed", "a passkey added before the person's last two-step reset was removed", { why: "before-two-step-reset" });
    }
    const left = all.filter((k) => !stale.includes(k));
    try { await this.port.mfa(owner, left.length > 0); }
    catch (e) { if (!(e instanceof HttpException)) throw e; console.warn(`passkeys: passkey MFA not set (${e.getStatus()}); the next list sets it`); }
    return { left, usedStale: typeof used === "string" && stale.some((k) => k.id === used) };
  }
  /** The person's last two-step reset (ms), or null: the newest revocation row with its reason, as the person's firm. */
  private async lastReset(p: Pick<Person, "staffId" | "firmId">): Promise<number | null> {
    const r = await withFirm(p.firmId, () => this.db.platformSessionRevocation.findFirst({ where: firmScope(p.firmId, { staffId: p.staffId, reason: TWO_STEP_RESET }), orderBy: { revokedAt: "desc" }, select: { revokedAt: true } }));
    return r ? r.revokedAt.getTime() : null;
  }

  /** Break r1 m1: BR-4 after a change that is already made; a provider failure here is logged, the next list repeats it. */
  private async settleAfter(p: Pick<Person, "staffId" | "firmId" | "firmKey">, owner: PasskeyOwner) {
    try { await this.settle(p, owner); }
    catch (e) { if (!(e instanceof HttpException)) throw e; console.warn(`passkeys: the clean-up after a change did not finish (${e.getStatus()}); the next list repeats it`); }
  }
  /** Break r1 M1: `fn` runs under the person's row lock (endSessions' lock, bounded as the reset's own waits are), and only
   *  while this session is live: a revocation at or after its sign-in (a two-step reset committed while this waited) is
   *  401 SESSION_REVOKED, as the guard says it. */
  private async whileLive<T>(actor: StaffContext, fn: () => Promise<T>): Promise<T> {
    return withFirm(actor.firmId, () => this.db.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(`set local lock_timeout = '${FIRM_LOCK_WAIT}'`);
      await tx.$queryRaw`select id from platform_staff where id = ${actor.staffId}::uuid and firm_id = ${firmScope(actor.firmId).firmId}::uuid for update`;
      const rev = await tx.platformSessionRevocation.findFirst({ where: firmScope(actor.firmId, { staffId: actor.staffId }), orderBy: { revokedAt: "desc" }, select: { revokedAt: true } });
      if (rev && Math.round(actor.authTime * 1000) <= rev.revokedAt.getTime()) return unauthorized("This session was ended. Sign in again.", "SESSION_REVOKED");
      return fn();
    }, FIRM_TX)).catch((e) => busyOnLockTimeout(e, "Your account is busy right now. Try again in a moment."));
  }

  /** GET me/passkeys: the signed-in person's own passkeys (BR-4 runs first). No credential id leaves in a log or a line. */
  async list(actor: StaffContext, token: string) {
    this.sealer();
    const { left } = await this.settle(actor, { staffId: actor.staffId, token });
    return { passkeys: left.map((k) => ({ id: k.id, name: k.name, addedAt: new Date(k.addedAt).toISOString() })) };
  }

  /** DELETE me/passkeys/:id: one of the person's own passkeys removed, after a fresh sign-in (BR-3); BR-4 after it. An id
   *  that is not theirs (unknown, another person's) is 404 PASSKEY_NOT_FOUND, nothing changed, no line. */
  async remove(actor: StaffContext, token: string, id: string) {
    requireStepUp(actor, this.clock.now(), "removing a passkey");
    this.sealer();
    if (!CREDENTIAL_ID.test(id)) return problem(404, "Not found", PASSKEY_WORDS.notFound, { code: "PASSKEY_NOT_FOUND" });
    const owner = { staffId: actor.staffId, token }, r = await this.port.remove(owner, id);
    // break r1 m1: a retry after a remove whose clean-up failed finds nothing, and still puts passkey MFA right
    if (!r.ok) { await this.settleAfter(actor, owner); return problem(404, "Not found", PASSKEY_WORDS.notFound, { code: "PASSKEY_NOT_FOUND" }); }
    await this.line(actor, "platform.staff.passkey_removed", "a staff member removed a passkey", { why: "by-the-person" });
    await this.settleAfter(actor, owner);
  }

  /** M3: BR-4 at a passkey sign-in; true (one refusal line written) when the passkey used was added before the person's
   *  last two-step reset, so the caller refuses it. */
  private async beforeReset(staffId: string, token: string, used: unknown) {
    const who = await this.signIn.personOf(staffId);
    if (!who) return true;
    const { usedStale } = await this.settle(who, { staffId, token }, used);
    if (usedStale) await this.signIn.refusedLine(who, "passkey added before a two-step reset");
    return usedStale;
  }

  /** POST me/passkeys/start: the browser's creation options for the signed-in person, after a fresh sign-in (BR-3). */
  async addStart(actor: StaffContext, token: string) {
    requireStepUp(actor, this.clock.now(), "adding a passkey");
    this.sealer();
    return this.port.registerStart({ staffId: actor.staffId, token });
  }

  /** POST me/passkeys: the browser's new passkey, checked by the provider; one audit line either way (BR-6). */
  async add(actor: StaffContext, token: string, input: unknown) {
    requireStepUp(actor, this.clock.now(), "adding a passkey");
    this.sealer();
    const body = parseInput(PasskeyAddInput, input);
    const r = await this.whileLive(actor, () => this.port.registerFinish({ staffId: actor.staffId, token }, body.credential));
    if (r.ok) {
      await this.line(actor, "platform.staff.passkey_added", "a staff member added a passkey");
      await this.settleAfter(actor, { staffId: actor.staffId, token });   // BR-4: passkey MFA on (and any pre-reset passkey gone)
      return { added: true };
    }
    await this.line(actor, "platform.staff.passkey_refused", `a passkey was not added (${r.why})`, { why: r.why });
    return r.why === "expired" ? problem(409, "Start again", PASSKEY_WORDS.addExpired, { code: "PASSKEY_ADD_EXPIRED" })
      : problem(422, "Passkey not added", PASSKEY_WORDS.addRefused, { code: "PASSKEY_ADD_REFUSED" });
  }
}
