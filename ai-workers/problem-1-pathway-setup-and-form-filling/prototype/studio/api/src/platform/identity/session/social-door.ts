// SOCIAL-SIGN-IN part b (design product/screens/social-sign-in/concept.md §3–§6; the founder, 17 Dec 15:3x and 15:4x IST):
// invited staff sign in with Google (Microsoft per firm) through the staff pool's built-in federation (social.ts), and our
// own authenticator code is still asked after it (AWS, user-pool-settings-mfa: "In the case of federated users, Amazon
// Cognito delegates all authentication processes to the IdP and doesn't offer them additional authentication factors").
//   GET  /api/platform/session/social/start?provider=google  → 302 to Cognito's /oauth2/authorize (identity_provider, PKCE
//        S256, state, nonce sealed in an HttpOnly cookie, 15 minutes)
//   GET  /api/platform/session/social/callback?code&state     → 302 to /sign-in/social?social=<step> or ?social_error=<code>
//   GET  /api/platform/session/social/providers               → {providers}: what the sign-in page offers (no firm, no person)
//   GET  /api/platform/session/social/step                    → {step, provider, key?, otpauth?}  (the cookie is the proof)
//   POST /api/platform/session/social/code {code}             → {next}: one more round at Cognito, which signs in
//   POST /api/platform/session/social/link {provider}         → {next}: a signed-in person (fresh sign-in) links a provider
//   GET|PUT /api/platform/settings/sign-in-providers          → the firm's setting (agent/staff:manage; PUT needs step-up)
// The rules:
// * Tokens never reach the browser in a URL or a body from this door: the callback holds Cognito's answer on the server;
//   only the last round's session leaves, as the refresh cookie (refresh.ts), which the page turns into an access token.
// * Code first, session after (the founder: "our code kept after social sign-in"): a first round only proves the provider
//   and reaches the code step; the code passed, the door seals "code passed for this person and this provider subject" (2
//   minutes) into a fresh start, and that second round (the provider's own session, usually no page) issues the session
//   through signedInAtDoor. A Social token our door did not finish this way is refused on its first call (doorlessRefused).
// * Linking (§3.3; #7588 review I4): a first link starts only from the person's own signed-in session (password and their
//   two-step code, signed in in the last 5 minutes: POST social/link), so a provider account alone never sets up the code
//   that guards the person's sign-in (P-567); a provider sign-in that is not linked yet is refused (not_linked) and told to
//   link on their Profile page (web: account-page.tsx, social-sign-in.tsx SocialLinks). The set-up key is shown only while the person has no provider linked at all; a second
//   provider's link asks for the code the person already has.
//   A sign-in whose pool user is a provider's own new user (`<Provider>_<subject>`) is always removed from
//   the pool at once; it is linked to the invited person's pool user, after the code, only when the provider said
//   email_verified, the address is an invited, active staff member's whose invitation is accepted, the firm allows the
//   provider and (when set, always for Microsoft) the address is on the firm's domain, and the person has no other
//   subject of that provider linked. Once linked, the provider's subject is the key; the email is never read again (§3.4).
// * Deactivation, a locked or closed firm, and the provider turned off refuse at the callback, again at the code step and
//   at the guard on every call (§3.6). Every refusal and sign-in writes one audit line, never an email, token or subject.
// * The code: RFC 6238 (sign-in.ts totp), each person's secret derived from PLATFORM_SOCIAL_CODE_KEY and their staff id
//   (no table); one code once (replay refused, per task), 5 wrong codes per attempt, 10 per person in 15 minutes (the
//   password door's Sample limits). Known limit (in the PR): a two-step reset does not change this secret yet.
// Sample: the limits and minutes are Sample numbers. Unconfirmed: no counsel.
import { Inject, Injectable, Optional } from "@nestjs/common";
import { createHash, createHmac, randomBytes } from "node:crypto";
import { z } from "zod";
import { SecretRefused, type SecretBoxPort } from "../../../../../ports/secret-box.ts";
import { Db } from "../../../core.ts";
import { firmScope, withFirm } from "../../firm-scope.ts";
import { parseInput, strict } from "../../http/input.ts";
import { readSetting, SIGN_IN_PROVIDERS, writeSetting } from "../../settings.ts";
import { actorWord, auditStaff, platformAuditWorkspaceId } from "../audit.ts";
import { problem, type StaffContext } from "../keys.ts";
import { PlatformClock } from "../port.ts";
import { FIRM_CLOSED, FIRM_LOCKED, PlatformIdentity, emailOf } from "../service.ts";
import { KEPT, LIMITS, SIGN_IN_BOX, SignInDoor, Tries, WINDOW_MS, base32, sameText, totp, type KeptSession } from "./sign-in.ts";
import { PROVIDER_NAME, SOCIAL_CALLBACK_PATH, SOCIAL_PORT, isProviderUsername, type SocialIdentity, type SocialPort, type SocialProvider } from "./social.ts";
import { requireStepUp } from "./step-up.ts";

export const SOCIAL_COOKIE = "xr_social";
export const SOCIAL_COOKIE_PATH = "/api/platform/session/social";
/** The key each person's code secret is derived from (Buffer), PLATFORM_SOCIAL_CODE_KEY; none: social sign-in is off. */
export const SOCIAL_CODE_KEY = Symbol("SOCIAL_CODE_KEY");
/** The page's address on this server (the callback and the page are the same origin): STUDIO_PUBLIC_URL. */
export const SOCIAL_ORIGIN = Symbol("SOCIAL_ORIGIN");
const ATTEMPT_MS = 15 * 60_000, PASSED_MS = 2 * 60_000;
const OWNER = { firmId: "00000000-0000-0000-0000-000000000000", purpose: "social-attempt" } as const;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The page's words for each refusal (concept §4); the page shows them by code (social_error=<code>). */
export const SOCIAL_WORDS = {
  not_invited: "We couldn't find an invitation for this account. Ask your firm's Owner or Admin to invite this email address.",
  not_verified: "Your provider hasn't confirmed this email address. Confirm it with them, or sign in with your email and password.",
  not_active: "This staff account has been deactivated. Ask your firm's Owner or Admin.",
  firm_locked: FIRM_LOCKED,
  firm_closed: FIRM_CLOSED,
  provider_off: "Your firm signs in with email and password.",
  other_account: "Your staff account is already linked to another account with this provider. Sign in with that account, or with your email and password.",
  not_linked: "This account isn't linked yet. Sign in with your email and password, then link it on your Profile page.",
  link_mismatch: "This account's email isn't the one you're signed in with. Choose the account with your work email.",
  expired: "That took too long. Start again.",
  cancelled: "Sign-in was cancelled. Start again, or sign in with your email and password.",
  refused: "That didn't work. Start again, or sign in with your email and password.",
  off: "Sign-in with Google is not set up on this server. Sign in with your email and password.",
  code: "That code didn't work. Check the code in your authenticator app and try again.",
  wrongCodes: "Too many wrong codes. Start again.",
  slow: "Too many wrong codes. Wait 15 minutes, then sign in again.",
} as const;
export type SocialRefusal = keyof typeof SOCIAL_WORDS;

/** `l`: the staff id whose own signed-in session started this round to link the provider (POST social/link). */
type Start = { k: "start"; st: string; no: string; v: string; p: SocialProvider; x: number; ok?: { s: string; ps: string; x: number }; l?: string };
type CodeStep = { k: "code"; s: string; p: SocialProvider; ps: string; step: "set-up" | "code"; d: string | null; x: number; n: string };
type Staff = { staffId: string; firmId: string; firmKey: string; status: string; firmStatus: string; subject: string | null };
export type CookieOut = { append(name: string, value: string): unknown };
export type CookieIn = { headers?: Record<string, string | string[] | undefined>; query?: Record<string, unknown> };
export const SocialCodeInput = strict({ code: z.string().max(20) });
export const SocialLinkInput = strict({ provider: z.enum(["google", "microsoft"]) });
export const SignInProvidersInput = strict({ google: z.boolean(), microsoft: z.boolean(), domain: z.string().max(253).nullable() });

type SignInProviders = { google: boolean; microsoft: boolean; domain: string | null };
/** The firm's setting for one provider: off → provider_off; for a first link (an email given), the address must be on the
 *  firm's domain when one is set, and always for Microsoft (never linked on an email alone, even if a stored value somehow
 *  has no domain: the settings schema refuses that, this is the door's own backstop, tested directly). */
export function settingRefuses(s: SignInProviders, p: SocialProvider, email: string | null): "provider_off" | null {
  if (!s[p]) return "provider_off";
  if (email !== null && (s.domain !== null || p === "microsoft") && email.split("@")[1] !== s.domain) return "provider_off";
  return null;
}
const attrs = `Path=${SOCIAL_COOKIE_PATH}; HttpOnly; Secure; SameSite=Lax`;
const kept = <T extends object>(answer: T, k: KeptSession): T => { KEPT.set(answer, k); return answer; };
const b64url = (b: Buffer) => b.toString("base64url");

@Injectable()
export class SocialDoor {
  private readonly codesByPerson = new Tries(LIMITS.codesPerPerson, WINDOW_MS);
  private readonly wrong = new Map<string, { n: number; x: number }>();   // attempt nonce → wrong codes
  private readonly used = new Map<string, number>();                     // attempt nonce → expiry (one success each)
  private readonly lastStep = new Map<string, number>();                 // staff id → last code step accepted (replay)
  private readonly spent = new Map<string, number>();                    // start state → expiry: each start answers one callback
  private readonly linking = new Set<string>();                          // staff ids with a link in flight (one at a time)
  // spent and linking are this process's own (known limit 2): with more than one API task each holds only on its task; the
  // re-read of the person's links before a link still narrows the second.
  constructor(@Inject(SOCIAL_PORT) private readonly port: SocialPort, @Inject(SIGN_IN_BOX) private readonly box: SecretBoxPort | null,
    @Inject(Db) private readonly db: Db, @Inject(PlatformClock) private readonly clock: PlatformClock, @Inject(PlatformIdentity) private readonly id: PlatformIdentity,
    @Inject(SignInDoor) private readonly signIn: SignInDoor,
    @Optional() @Inject(SOCIAL_CODE_KEY) private readonly codeKey: Buffer | null = null,
    @Optional() @Inject(SOCIAL_ORIGIN) private readonly origin: string = "") {}

  get ready() { return this.port.ready && !!this.box && !!this.codeKey; }
  private get redirectUri() { return `${this.origin}${SOCIAL_CALLBACK_PATH}`; }
  /** The web's own social page (web: modules/platform/social-page.tsx), which shows the step or the refusal by its code. */
  private page(q: string) { return `${this.origin}/sign-in/social?${q}`; }
  private refusedAt(why: SocialRefusal) { return this.page(`social_error=${why}`); }
  private seal(v: Start | CodeStep) { return this.box!.seal(OWNER, JSON.stringify(v)); }
  private setCookie(res: CookieOut, v: Start | CodeStep) { res.append("Set-Cookie", `${SOCIAL_COOKIE}=${this.seal(v)}; ${attrs}; Max-Age=${ATTEMPT_MS / 1000}`); }
  private clear(res: CookieOut) { res.append("Set-Cookie", `${SOCIAL_COOKIE}=; ${attrs}; Max-Age=0`); }
  private opened(req: CookieIn): Start | CodeStep | null {
    if (!this.box) return null;
    const h = req.headers?.cookie, raw = (Array.isArray(h) ? h.join(";") : h ?? "").split(";").map((x) => x.trim()).filter((x) => x.startsWith(`${SOCIAL_COOKIE}=`));
    if (raw.length !== 1) return null;   // none, or two by the name (one planted from a sibling host): neither trusted
    try { return JSON.parse(this.box.open(OWNER, raw[0].slice(SOCIAL_COOKIE.length + 1))); } catch (e) { if (e instanceof SecretRefused || e instanceof SyntaxError) return null; throw e; }
  }
  /** A fresh start: state, nonce and the PKCE verifier sealed in the cookie; Cognito's authorize address to go to. */
  private begin(res: CookieOut, p: SocialProvider, ok?: Start["ok"], l?: string) {
    const st = b64url(randomBytes(24)), no = b64url(randomBytes(24)), v = b64url(randomBytes(48));
    this.setCookie(res, { k: "start", st, no, v, p, x: this.clock.now() + ATTEMPT_MS, ...(ok ? { ok } : {}), ...(l ? { l } : {}) });
    return this.port.authorizeUrl({ provider: p, redirectUri: this.redirectUri, state: st, nonce: no, challenge: b64url(createHash("sha256").update(v).digest()) });
  }

  /** GET social/providers: the providers this server offers (the page's buttons); none while it is not set up. */
  providers() { return { providers: this.ready ? [...this.port.providers] : [] }; }

  /** POST social/link: the signed-in person (a sign-in in the last 5 minutes) starts linking a provider this server offers
   *  and their firm allows; the round comes back to the same callback, which links only to this person (#7588 review I4). */
  async link(actor: StaffContext, input: unknown, res: CookieOut) {
    if (!this.ready) return problem(503, "Sign-in not set up", SOCIAL_WORDS.off, { code: "SOCIAL_NOT_SET_UP" });
    requireStepUp(actor, this.clock.now(), "linking a sign-in account");
    const { provider: p } = parseInput(SocialLinkInput, input);
    if (!this.port.providers.includes(p)) return problem(409, "Not offered", SOCIAL_WORDS.off, { code: "SOCIAL_NOT_SET_UP" });
    const who = await this.staffBy({ id: actor.staffId });
    const no = who ? await this.allowed(who, p, null) : "not_invited";
    if (no) return problem(409, "Not allowed", SOCIAL_WORDS[no], { code: no.toUpperCase() });
    return { next: this.begin(res, p, undefined, actor.staffId) };
  }

  /** GET social/start: a provider this server offers → Cognito; otherwise back to the page in words. */
  start(provider: unknown, res: CookieOut): string {
    if (!this.ready) return this.refusedAt("off");
    const p = (Object.keys(PROVIDER_NAME) as SocialProvider[]).find((x) => x === provider);
    if (!p || !this.port.providers.includes(p)) return this.refusedAt("off");
    return this.begin(res, p);
  }

  private async staffBy(where: { id?: string; identitySubject?: string }): Promise<Staff | null> {
    const firmId = (await this.db.$queryRaw<{ f: string | null }[]>`select platform_staff_firm(${where.id ?? null}::uuid, ${where.identitySubject ?? null}::text)::text as f`)[0]?.f;
    if (!firmId) return null;
    const s = await withFirm(firmId, () => this.db.platformStaff.findFirst({ where: firmScope(firmId, where), select: { id: true, status: true, identitySubject: true, firm: { select: { key: true, status: true } } } }));
    return s ? { staffId: s.id, firmId, firmKey: s.firm.key, status: s.status, firmStatus: s.firm.status, subject: s.identitySubject } : null;
  }
  private async line(p: Pick<Staff, "staffId" | "firmId" | "firmKey">, action: string, summary: string, detail: Record<string, unknown>) {
    await withFirm(p.firmId, () => this.db.$transaction((tx) => auditStaff(tx, { firmId: p.firmId, firmKey: p.firmKey, actor: actorWord(p.staffId), action, entityKey: p.staffId, summary, detail: { staffId: p.staffId, ...detail }, before: null, after: null })));
  }
  private async refuse(who: Staff | null, why: SocialRefusal, p: SocialProvider): Promise<string> {
    if (who) await this.line(who, "platform.staff.sign_in_refused", `a sign-in with ${PROVIDER_NAME[p]} was refused (${why.replace(/_/g, " ")})`, { why, method: p });
    else console.warn(`social sign-in: refused (${why}; ${p}; no staff member)`);
    return this.refusedAt(why);
  }
  /** The person's state and the firm's setting for the provider (and, for a first link, its domain). */
  private async allowed(who: Staff, p: SocialProvider, email: string | null): Promise<SocialRefusal | null> {
    if (who.firmStatus === "DELETED") return "firm_closed";
    if (who.firmStatus === "SECURITY_LOCK") return "firm_locked";
    if (who.status !== "ACTIVE") return "not_active";
    const s = await withFirm(who.firmId, () => readSetting<SignInProviders>(this.db, who.firmId, SIGN_IN_PROVIDERS.key));
    return settingRefuses(s, p, email);
  }

  /** GET social/callback: the page's address to go to next (never a token in it), and on the last round the signed-in
   *  answer, which the controller turns into the refresh cookie only (StaffRefresh.issue), never a body. */
  async callback(req: CookieIn, res: CookieOut): Promise<{ to: string; session?: { token: string; tokenType: string; expiresIn: number } }> {
    const to = (x: string) => ({ to: x });
    if (!this.ready) return to(this.refusedAt("off"));
    const a = this.opened(req), q = req.query ?? {}, now = this.clock.now();
    this.clear(res);   // one use: the start is spent whatever happens next
    for (const [k, x] of this.spent) if (x <= now) this.spent.delete(k);
    if (!a || a.k !== "start" || typeof a.st !== "string" || a.x <= now || this.spent.has(a.st) || typeof q.state !== "string" || !sameText(q.state, a.st)) return to(this.refusedAt("expired"));
    this.spent.set(a.st, a.x);   // one use on the server too: a copy of the cookie replayed after this callback is refused
    if (typeof q.error === "string") return to(this.refusedAt("cancelled"));
    if (typeof q.code !== "string" || !q.code || q.code.length > 2048) return to(this.refusedAt("refused"));
    const t = await this.port.exchange(q.code, a.v, this.redirectUri);
    if (!t) return to(this.refusedAt("expired"));
    const i = await this.port.identity(t.idToken);
    if (!i || i.nonce === null || !sameText(i.nonce, a.no) || i.provider !== a.p || !i.providerSubject) return to(this.refusedAt("refused"));
    return isProviderUsername(i.username, i.provider, i.providerSubject) ? to(await this.firstTime(i, a, res)) : this.linked(i, a, t, res);
  }

  /** Already linked: the pool user is the invited person's own (the token's sub is theirs). */
  private async linked(i: SocialIdentity, a: Start, t: { accessToken: string; refreshToken: string | null; expiresIn: number }, res: CookieOut) {
    const who = await this.staffBy({ identitySubject: i.sub }), p = a.p, now = this.clock.now();
    if (!who) return { to: await this.refuse(null, "not_invited", p) };
    const no = await this.allowed(who, p, null);
    if (no) return { to: await this.refuse(who, no, p) };
    if (a.ok && a.ok.s === who.staffId && sameText(a.ok.ps, i.providerSubject!) && a.ok.x > now) {
      await this.id.signedInAtDoor(t.accessToken);   // records the sign-in (AG-1-55: older sessions end) or refuses in words
      await this.line(who, "platform.staff.social_sign_in", `a staff member signed in with ${PROVIDER_NAME[p]} and their code`, { method: p });
      const session = kept({ token: t.accessToken, tokenType: "Bearer", expiresIn: t.expiresIn }, { staffId: who.staffId, refreshToken: t.refreshToken, client: "social" });
      return { to: this.page("social=signed-in"), session };
    }
    this.setCookie(res, { k: "code", s: who.staffId, p, ps: i.providerSubject!, step: "code", d: null, x: now + ATTEMPT_MS, n: b64url(randomBytes(16)) });
    return { to: this.page("social=code") };
  }

  /** Not linked yet: Cognito made a new user for this provider sign-in. It is removed now, whatever follows. */
  private async firstTime(i: SocialIdentity, a: Start, res: CookieOut): Promise<string> {
    const p = a.p;
    await this.port.removeProviderUser(i.username, p, i.providerSubject!);
    const email = i.email ? emailOf(i.email) : null;
    const person = email ? await this.signIn.person(email) : null;
    const who = person ? await this.staffBy({ id: person.staffId }) : null;
    if (!i.emailVerified) return this.refuse(who, "not_verified", p);
    if (!who) return this.refuse(null, "not_invited", p);
    const no = await this.allowed(who, p, email);
    if (no) return this.refuse(who, no, p);
    const u = who.subject ? await this.port.user(who.subject) : null;
    if (!u) return this.refuse(who, "not_invited", p);   // invited, but the invitation is not accepted yet
    if (u.linked.some((l) => l.provider === p && l.subject !== i.providerSubject)) return this.refuse(who, "other_account", p);
    // #7588 review I4: a first link only from the person's own signed-in session (the start names them), never on a provider alone
    if (!a.l) return this.refuse(who, "not_linked", p);
    if (a.l !== who.staffId) return this.refuse(who, "link_mismatch", p);
    // the key only while nothing is linked: a person with a provider already linked proves the code they already have
    const step = u.linked.length === 0 ? "set-up" : "code";
    this.setCookie(res, { k: "code", s: who.staffId, p, ps: i.providerSubject!, step, d: u.username, x: this.clock.now() + ATTEMPT_MS, n: b64url(randomBytes(16)) });
    return this.page(`social=${step}`);
  }

  private secretOf(staffId: string) { return createHmac("sha256", this.codeKey!).update(`social-sign-in code ${staffId}`).digest().subarray(0, 20); }
  private codeStep(req: CookieIn): CodeStep {
    const c = this.opened(req);
    if (!c || c.k !== "code" || typeof c.s !== "string" || !UUID_RE.test(c.s) || c.x <= this.clock.now() || this.used.has(c.n)) return problem(401, "Start again", SOCIAL_WORDS.expired, { code: "ATTEMPT_EXPIRED" });
    return c;
  }

  /** GET social/step: which step the page shows; the key only for the set-up step. */
  step(req: CookieIn) {
    if (!this.ready) return problem(503, "Sign-in not set up", SOCIAL_WORDS.off, { code: "SOCIAL_NOT_SET_UP" });
    const c = this.codeStep(req);
    if (c.step === "code") return { step: c.step, provider: c.p };
    const key = base32(this.secretOf(c.s)), label = encodeURIComponent(`ExpatReady (${PROVIDER_NAME[c.p]} sign-in)`);
    return { step: c.step, provider: c.p, key, otpauth: `otpauth://totp/${label}?secret=${key}&issuer=ExpatReady&algorithm=SHA1&digits=6&period=30`,
      words: "Add this key to your authenticator app as a new entry, then type the 6-digit code it shows. You'll use this entry each time you sign in this way." };
  }

  /** POST social/code: the code checked; then one more round at the provider, which signs in. */
  async code(req: CookieIn, input: unknown, res: CookieOut) {
    if (!this.ready) return problem(503, "Sign-in not set up", SOCIAL_WORDS.off, { code: "SOCIAL_NOT_SET_UP" });
    const body = parseInput(SocialCodeInput, input), c = this.codeStep(req), now = this.clock.now();
    for (const m of [this.used, this.wrong] as Map<string, number | { x: number }>[]) for (const [k, v] of m) if ((typeof v === "number" ? v : v.x) <= now) m.delete(k);
    // #7588 review round 3 Nit 1: each try is counted here, before anything waits (the password door's order, sign-in.ts), so
    // tries sent in parallel share one count: at most five codes are ever checked on one attempt, and the sixth is refused here
    const tries = this.wrong.get(c.n) ?? { n: 0, x: c.x };
    if (tries.n >= LIMITS.codesPerAttempt) { this.used.set(c.n, c.x); this.clear(res); return problem(401, "Start again", SOCIAL_WORDS.wrongCodes, { code: "ATTEMPT_EXPIRED" }); }
    if (!this.codesByPerson.take(c.s, now)) return problem(429, "Too many tries", SOCIAL_WORDS.slow, { code: "TOO_MANY_TRIES" });
    const mine = ++tries.n; this.wrong.set(c.n, tries);
    const who = await this.staffBy({ id: c.s });
    if (!who) return problem(401, "Start again", SOCIAL_WORDS.expired, { code: "ATTEMPT_EXPIRED" });
    const no = await this.allowed(who, c.p, null);   // deactivated, locked or turned off since the callback
    if (no) { this.used.set(c.n, c.x); this.clear(res); await this.refuse(who, no, c.p); return problem(401, "Sign-in refused", SOCIAL_WORDS[no], { code: no.toUpperCase() }); }
    const code = body.code.replace(/\s+/g, ""), s = this.secretOf(c.s), at = Math.floor(now / 30_000), last = this.lastStep.get(c.s) ?? -1;
    const hit = /^\d{6}$/.test(code) ? [at - 1, at, at + 1].find((x) => x > last && sameText(totp(s, x), code)) : undefined;
    if (hit === undefined) {
      // #7588 review R1: the fifth counted try, when wrong, spends the attempt before the audit line waits, so a later try
      // meets codeStep's one-use check (and the count above refuses it even before that)
      const spent = mine >= LIMITS.codesPerAttempt;
      if (spent) this.used.set(c.n, c.x);
      await this.line(who, "platform.staff.sign_in_refused", `a sign-in with ${PROVIDER_NAME[c.p]} was refused (wrong code)`, { why: "wrong_code", method: c.p });
      if (spent) { this.clear(res); return problem(401, "Start again", SOCIAL_WORDS.wrongCodes, { code: "ATTEMPT_EXPIRED" }); }
      return problem(401, "Code not accepted", SOCIAL_WORDS.code, { code: "CODE_REFUSED" });
    }
    if (this.used.has(c.n)) return problem(401, "Start again", SOCIAL_WORDS.expired, { code: "ATTEMPT_EXPIRED" });   // a parallel try won
    this.used.set(c.n, c.x); this.lastStep.set(c.s, hit); this.codesByPerson.give(c.s);
    if (c.d !== null) {   // first time: the provider's subject linked to the invited person's pool user, after the code
      // #7588 review I5: one link at a time per person, and the person's links read again now (the callback's read may be 15
      // minutes old): another subject of this provider linked since → refused, never a second link
      if (this.linking.has(c.s)) { this.clear(res); return problem(409, "Start again", SOCIAL_WORDS.expired, { code: "ATTEMPT_EXPIRED" }); }
      this.linking.add(c.s);
      try {
        const u = who.subject ? await this.port.user(who.subject) : null;
        if (!u || u.username !== c.d || u.linked.some((l) => l.provider === c.p && l.subject !== c.ps)) {
          this.clear(res); await this.refuse(who, "other_account", c.p);
          return problem(409, "Sign-in refused", SOCIAL_WORDS.other_account, { code: "OTHER_ACCOUNT" });
        }
        if (!u.linked.some((l) => l.provider === c.p && l.subject === c.ps)) {
          await this.port.link(c.d, c.p, c.ps);
          await this.line(who, "platform.staff.sign_in_linked", `a staff member linked ${PROVIDER_NAME[c.p]} sign-in to their account`, { method: c.p });
        }
      } finally { this.linking.delete(c.s); }
    }
    return { next: this.begin(res, c.p, { s: c.s, ps: c.ps, x: now + PASSED_MS }) };
  }

  /** GET settings/sign-in-providers: the firm's setting, and which providers this server offers. */
  async settings(actor: StaffContext) {
    const value = await withFirm(actor.firmId, () => readSetting(this.db, actor.firmId, SIGN_IN_PROVIDERS.key));
    return { ...(value as object), offered: this.ready ? this.port.providers : [] };
  }
  /** PUT settings/sign-in-providers: the Owner or Admin, with a fresh sign-in; one settings line (writeSetting). */
  async setSettings(actor: StaffContext, input: unknown) {
    requireStepUp(actor, this.clock.now(), "changing how staff sign in");
    const v = parseInput(SignInProvidersInput, input);
    const value = { ...v, domain: v.domain === null ? null : v.domain.trim().toLowerCase() };
    await withFirm(actor.firmId, () => this.db.$transaction(async (tx) => writeSetting(tx, { firmId: actor.firmId, key: SIGN_IN_PROVIDERS.key, value, by: actorWord(actor.staffId), workspaceId: await platformAuditWorkspaceId(tx) })));
    return this.settings(actor);
  }
}
