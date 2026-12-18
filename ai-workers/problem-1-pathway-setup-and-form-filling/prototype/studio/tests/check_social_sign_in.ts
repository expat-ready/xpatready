// SOCIAL-SIGN-IN part b (design product/screens/social-sign-in/concept.md §3–§6, §10): invited staff sign in with Google (and
// Microsoft per firm) through the staff pool's built-in federation, our own code kept. Each rule with a pass and a fail,
// over HTTP (a Nest app of PF-4's, PF-4b's and the social door's classes on a scratch database):
//   * A fake identity provider stands in for Cognito's managed login, /oauth2/token and the Admin calls (SocialPort): it
//     makes a new `Google_<subject>` pool user for an unlinked sign-in, as Cognito does, and the linked person's own user
//     once linked. Access tokens are real RS256 tokens of a test key, checked by the real CognitoIdentity (aws-jwt-verify).
//   * Verified + invited + allowed → the set-up step, the code, the link, one silent round, the refresh cookie, a session.
//   * Refused, each in its words with one line: not invited, invitation not accepted, email not verified, deactivated (at
//     the callback and between callback and code), firm locked, provider off, another domain, Microsoft's email changed
//     (same subject: signs in; a new subject with the old email: refused), state, nonce, cancel, wrong and replayed codes.
//   * A Social token that skipped our code is refused on its first call (doorlessRefused); no token or code in any address
//     we write; the firm's setting (agent/staff:manage, step-up); the Cognito adapter's PKCE, Basic auth, and its refusal to
//     delete any user but a provider's own.
// No network, no model call, US$0.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_social_sign_in.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, NestFactory } from "@nestjs/core";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { createHash, createHmac, generateKeyPairSync, randomBytes, randomUUID, sign } from "node:crypto";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { fakeMail } from "../ports/mail.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_social_scratch_${process.pid}`;
const urlOf = (db: string) => `postgresql://xr_studio@127.0.0.1:54329/${db}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };
let printed = "";
for (const s of [process.stdout, process.stderr]) { const w = s.write.bind(s); s.write = ((chunk: unknown, ...a: unknown[]) => { printed += String(chunk); return (w as (...x: unknown[]) => boolean)(chunk, ...a); }) as typeof s.write; }

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [urlOf(DB), "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = urlOf(DB);
for (const k of ["PLATFORM_IDENTITY", "PLATFORM_ENVIRONMENT", "PLATFORM_SAMPLE_SEED", "PLATFORM_LOCAL_SECRET"]) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";

const { ConfigReadGuard, Db } = await import("../api/src/core.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
const { IDENTITY_PORT, PlatformIdentity } = await import("../api/src/platform/identity/service.ts");
const { PlatformGuard } = await import("../api/src/platform/identity/guard.ts");
const { PlatformIdentityController } = await import("../api/src/platform/identity/routes.ts");
const { IDENTITY_ADMIN_PORT, LocalIdentityAdmin } = await import("../api/src/platform/identity/session/provider.ts");
const { MAIL_PORT } = await import("../api/src/platform/identity/session/mail.ts");
const { PlatformSession } = await import("../api/src/platform/identity/session/service.ts");
const { PlatformSignInController, PlatformSocialController } = await import("../api/src/platform/identity/session/routes.ts");
const SI = await import("../api/src/platform/identity/session/sign-in.ts");
const RF = await import("../api/src/platform/identity/session/refresh.ts");
const SO = await import("../api/src/platform/identity/session/social.ts");
const SD = await import("../api/src/platform/identity/session/social-door.ts");
const { CognitoIdentity } = await import("../api/src/platform/identity/cognito.ts");
const { Secret } = await import("../api/src/platform/config/secret.ts");
const { aesGcmSecretBox } = await import("../api/src/platform/secret-box/aes-gcm.ts");
const { SIGN_IN_PROVIDERS, writeSetting } = await import("../api/src/platform/settings.ts");
const { platformAuditWorkspaceId } = await import("../api/src/platform/identity/audit.ts");
type SocialPort = import("../api/src/platform/identity/session/social.ts").SocialPort;
type SocialProvider = import("../api/src/platform/identity/session/social.ts").SocialProvider;

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
const clock = new (class extends PlatformClock { t = Date.now(); override now() { return this.t; } })();
const box = aesGcmSecretBox({ current: 1, keys: new Map([[1, new Secret("test ring", randomBytes(32).toString("base64"))]]) });
const POOL = "ca-central-1_SocialExample", APP = "socialappclient000000000", SOCIAL = "socialsocialclient0000000";
const ISS = `https://cognito-idp.ca-central-1.amazonaws.com/${POOL}`, ORIGIN = "https://staging.example.test";
const CODE_KEY = randomBytes(32);

// ---- the test key and real RS256 access tokens, as Cognito's
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const KID = "social-test-key";
const jwk = { ...(publicKey.export({ format: "jwk" }) as Record<string, string>), kid: KID, alg: "RS256", use: "sig" };
const jwt = (p: Record<string, unknown>) => {
  const h = Buffer.from(JSON.stringify({ alg: "RS256", kid: KID })).toString("base64url"), b = Buffer.from(JSON.stringify(p)).toString("base64url");
  return `${h}.${b}.${sign("RSA-SHA256", Buffer.from(`${h}.${b}`), privateKey).toString("base64url")}`;
};
const access = (sub: string, authTime: number, client = SOCIAL) => jwt({ sub, iss: ISS, client_id: client, token_use: "access", auth_time: authTime, iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600, scope: "openid email profile", username: sub });

// ---- the fake identity provider: Cognito's managed login, /oauth2/token and the Admin calls
type PoolUser = { sub: string; username: string; linked: { provider: SocialProvider; subject: string }[]; provider?: { provider: SocialProvider; subject: string } };
type Account = { provider: SocialProvider; subject: string; email: string; verified: boolean };
class FakeSocial implements SocialPort {
  ready = true; providers: SocialProvider[] = ["google", "microsoft"];
  users = new Map<string, PoolUser>();   // username → user
  codes = new Map<string, { account: Account; challenge: string; nonce: string; redirect: string }>();
  deleted: string[] = []; links: string[] = []; refused: string[] = [];
  native(email: string) { const u = { sub: randomUUID(), username: email, linked: [] }; this.users.set(u.username, u); return u; }
  authorizeUrl(a: { provider: SocialProvider; redirectUri: string; state: string; nonce: string; challenge: string }) {
    return `https://fake.auth.ca-central-1.amazoncognito.com/oauth2/authorize?${new URLSearchParams({ identity_provider: SO.PROVIDER_NAME[a.provider], redirect_uri: a.redirectUri, state: a.state, nonce: a.nonce, code_challenge: a.challenge, code_challenge_method: "S256", client_id: SOCIAL })}`;
  }
  /** The person at the provider's page: Cognito answers our callback with a code (and the state). */
  login(url: string, account: Account) {
    const q = new URL(url).searchParams, code = randomBytes(12).toString("hex");
    this.codes.set(code, { account, challenge: q.get("code_challenge")!, nonce: q.get("nonce")!, redirect: q.get("redirect_uri")! });
    return `${SD.SOCIAL_COOKIE_PATH}/callback?${new URLSearchParams({ code, state: q.get("state")! })}`;
  }
  exchanges = 0;
  async exchange(code: string, verifier: string, redirectUri: string) {
    this.exchanges++;
    const c = this.codes.get(code); this.codes.delete(code);
    if (!c || c.redirect !== redirectUri || createHash("sha256").update(verifier).digest("base64url") !== c.challenge) return null;
    const a = c.account;
    let u = [...this.users.values()].find((x) => x.linked.some((l) => l.provider === a.provider && l.subject === a.subject));
    if (!u) { const username = `${SO.PROVIDER_NAME[a.provider]}_${a.subject}`; u = this.users.get(username) ?? { sub: randomUUID(), username, linked: [], provider: { provider: a.provider, subject: a.subject } }; this.users.set(username, u); }
    const at = Math.floor(clock.now() / 1000);
    const id = { sub: u.sub, "cognito:username": u.username, identities: JSON.stringify([{ userId: a.subject, providerName: SO.PROVIDER_NAME[a.provider], providerType: a.provider === "google" ? "Google" : "OIDC", primary: "true" }]),
      email: a.email, email_verified: a.verified ? "true" : "false", nonce: c.nonce, auth_time: at };
    return { idToken: Buffer.from(JSON.stringify(id)).toString("base64url"), accessToken: access(u.sub, at), refreshToken: `refresh.${u.sub}.${at}`, expiresIn: 3600 };
  }
  async identity(idToken: string) { try { return SO.identityOf(JSON.parse(Buffer.from(idToken, "base64url").toString("utf8"))); } catch { return null; } }
  /** ms the next Admin reads take to answer what they saw when asked (the I5 race test: one slow, stale read). */
  userDelays: number[] = [];
  async user(sub: string) {
    const u = [...this.users.values()].find((x) => x.sub === sub && !x.provider), seen = u ? { username: u.username, linked: [...u.linked] } : null;
    const d = this.userDelays.shift(); if (d) await new Promise((r) => setTimeout(r, d));
    return seen;
  }
  async removeProviderUser(username: string, provider: SocialProvider, subject: string) {
    if (!SO.isProviderUsername(username, provider, subject)) { this.refused.push(username); throw new Error("refused"); }
    this.users.delete(username); this.deleted.push(username);
  }
  async link(username: string, provider: SocialProvider, subject: string) { this.users.get(username)!.linked.push({ provider, subject }); this.links.push(`${username}:${provider}`); }
  async refresh(r: string) { const [, sub, at] = r.split("."); return { ok: true as const, token: access(sub, Number(at)), expiresIn: 3600, refreshToken: null }; }
}

const fake = new FakeSocial();
const cognito = new CognitoIdentity({ userPoolId: POOL, clientId: APP, mfaRequired: true, socialClientId: SOCIAL });
cognito.cacheJwks({ keys: [jwk] } as never);

type Res = { status: number; body: Record<string, unknown>; cookies: string[]; location: string | null };
const apps: { close(): Promise<void> }[] = [];
try {
  await seedSampleFirms(db);
  const firm = sql(`select id from platform_firm where key = 'sample-firm'`);
  const person = (tag: string, o: { accepted?: boolean; role?: string; domain?: string } = {}) => {
    const email = `social.${tag.toLowerCase()}.${randomBytes(3).toString("hex")}@${o.domain ?? "example.com"}`;
    const u = o.accepted === false ? null : fake.native(email);
    const id = sql(`insert into platform_staff (id, firm_id, email, display_name, identity_subject, updated_at) values (gen_random_uuid(), '${firm}', '${email}', 'Social ${tag}', ${u ? `'${u.sub}'` : "null"}, now()) returning id`).split("\n")[0];
    sql(`insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), '${firm}', '${id}', '${o.role ?? "CASE_OFFICER"}', 'seed')`);
    return { id, email, sub: u?.sub ?? null };
  };
  const lines = (action: string, id: string, why?: string) => Number(sql(`select count(*) from audit_event where action = '${action}' and detail->>'staffId' = '${id}'${why ? ` and detail->>'why' = '${why}'` : ""}`));
  const setting = async (by: string, value: { google: boolean; microsoft: boolean; domain: string | null }) => { await db.$transaction(async (tx) => writeSetting(tx, { firmId: firm, key: SIGN_IN_PROVIDERS.key, value, by: `staff:${by}`, workspaceId: await platformAuditWorkspaceId(tx) })); };

  @Module({
    controllers: [PlatformIdentityController, PlatformSignInController, PlatformSocialController],
    providers: [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: cognito }, PlatformIdentity, PlatformGuard, { provide: APP_GUARD, useExisting: PlatformGuard },
      { provide: IDENTITY_ADMIN_PORT, useValue: new LocalIdentityAdmin(() => clock.now()) }, { provide: MAIL_PORT, useValue: fakeMail() }, PlatformSession,
      { provide: SI.SIGN_IN_PORT, useValue: new SI.NotSetUpSignIn() }, { provide: SI.SIGN_IN_BOX, useValue: box }, SI.SignInDoor, RF.StaffRefresh,
      { provide: SO.SOCIAL_PORT, useValue: fake }, { provide: SD.SOCIAL_CODE_KEY, useValue: CODE_KEY }, { provide: SD.SOCIAL_ORIGIN, useValue: ORIGIN }, SD.SocialDoor],
  }) class M {}
  const app = await NestFactory.create(M, { logger: false }); await app.listen(0, "127.0.0.1"); apps.push(app);
  const base = `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}`;
  const locations: string[] = [];
  const call = async (method: string, path: string, o: { cookie?: string; token?: string; body?: unknown; xrw?: boolean } = {}): Promise<Res> => {
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (o.cookie) headers.cookie = o.cookie; if (o.token) headers.authorization = `Bearer ${o.token}`; if (o.xrw) headers["x-requested-with"] = "XMLHttpRequest";
    const r = await fetch(`${base}${path.replace(ORIGIN, "")}`, { method, headers, redirect: "manual", body: o.body === undefined ? undefined : JSON.stringify(o.body) });
    const text = await r.text(); let body: Record<string, unknown> = { text }; try { body = text ? JSON.parse(text) : {}; } catch { /* text */ }
    const location = r.headers.get("location"); if (location) locations.push(location);
    return { status: r.status, body, cookies: r.headers.getSetCookie(), location };
  };
  const cookieOf = (r: Res, name: string) => r.cookies.map((c) => c.split(";")[0]).find((c) => c.startsWith(`${name}=`) && c.length > name.length + 1) ?? "";
  const secretOf = (staffId: string) => createHmac("sha256", CODE_KEY).update(`social-sign-in code ${staffId}`).digest().subarray(0, 20);
  /** One provider round: start → the person at the provider → our callback. */
  const round = async (account: Account, provider: SocialProvider = account.provider, startCookie?: string, nextUrl?: string) => {
    let url = nextUrl, cookie = startCookie;
    if (!url) { const s = await call("GET", `${SD.SOCIAL_COOKIE_PATH}/start?provider=${provider}`); url = s.location!; cookie = cookieOf(s, SD.SOCIAL_COOKIE); }
    const cb = await call("GET", fake.login(url, account), { cookie });
    return { cb, social: cookieOf(cb, SD.SOCIAL_COOKIE), refresh: cookieOf(cb, RF.STAFF_REFRESH_COOKIE) };
  };
  /** The person's own password session (App client, recorded at the door as the password door does): the only place a
   *  first link may start (#7588 review I4). */
  const pwSession = async (who: { sub: string | null }) => { const t = access(who.sub!, Math.floor(clock.now() / 1000), APP); await app.get(PlatformIdentity).signedInAtDoor(t); return t; };
  /** POST social/link with the person's session → Cognito's address and the start cookie. */
  const linkStart = async (token: string, provider: SocialProvider = "google") => { const r = await call("POST", `${SD.SOCIAL_COOKIE_PATH}/link`, { token, body: { provider } }); return { r, cookie: cookieOf(r, SD.SOCIAL_COOKIE), next: r.body.next as string | undefined }; };
  const errOf = (r: Res) => r.location ? new URL(r.location).searchParams.get("social_error") : null;
  const stepOf = (r: Res) => r.location ? new URL(r.location).searchParams.get("social") : null;
  /** The whole first-time (from the person's own session) or returning sign-in: round, code, silent round, refresh → an access token. */
  const signIn = async (who: { id: string; sub?: string | null }, account: Account, o: { link?: boolean } = {}) => {
    const ls = o.link ? await linkStart(await pwSession(who as { sub: string }), account.provider) : null;
    const r1 = ls ? await round(account, account.provider, ls.cookie, ls.next) : await round(account);
    const step = stepOf(r1.cb);
    clock.t += 31_000;
    const c = await call("POST", `${SD.SOCIAL_COOKIE_PATH}/code`, { cookie: r1.social, body: { code: SI.totp(secretOf(who.id), Math.floor(clock.now() / 30_000)) } });
    if (c.status !== 200) return { step, code: c, token: null as string | null };
    const r2 = await round(account, account.provider, cookieOf(c, SD.SOCIAL_COOKIE), String(c.body.next));
    const rf = await call("POST", "/api/platform/session/refresh", { cookie: r2.refresh, xrw: true });
    return { step, code: c, last: r2.cb, token: (rf.body.token as string) ?? null, refreshStatus: rf.status };
  };

  // ============================================================== provider off (the firm's default), then on
  const A = person("A"), gA: Account = { provider: "google", subject: "g-A-1", email: A.email, verified: true };
  const off = await round(gA);
  ok("off by default: the firm's setting refuses Google in its words (provider_off), one line", errOf(off.cb) === "provider_off" && lines("platform.staff.sign_in_refused", A.id, "provider_off") === 1, off.cb.location);
  ok("off: the new Google_ pool user Cognito made is removed at once; nothing linked", fake.deleted.includes("Google_g-A-1") && !fake.users.has("Google_g-A-1") && fake.links.length === 0);
  const owner = person("Owner", { role: "OWNER" });
  await setting(owner.id, { google: true, microsoft: false, domain: null });

  // ============================================================== first time: never on the provider alone (#7588 review I4)
  const bare = await round(gA);
  ok("I4: a first Google sign-in with no signed-in session is refused (not_linked), one line, the new pool user removed, no set-up step, nothing linked",
    errOf(bare.cb) === "not_linked" && lines("platform.staff.sign_in_refused", A.id, "not_linked") === 1 && !fake.users.has("Google_g-A-1") && fake.links.length === 0 && !bare.social, bare.cb.location);
  ok("I4: linking needs a signed-in session (401 without one)", (await call("POST", `${SD.SOCIAL_COOKIE_PATH}/link`, { body: { provider: "google" } })).status === 401);
  const aPw = await pwSession(A);
  clock.t += 6 * 60_000;
  const staleLink = await linkStart(aPw);
  ok("I4: linking needs a sign-in in the last 5 minutes (STEP_UP_REQUIRED)", staleLink.r.status === 401 && staleLink.r.body.code === "STEP_UP_REQUIRED", staleLink.r.body);
  const Bx = person("Bx"), bxPw = await pwSession(Bx), mism = await linkStart(bxPw);
  const mm = await round(gA, "google", mism.cookie, mism.next);
  ok("I4: a link started by one person with another person's Google account is refused (link_mismatch), nothing linked", errOf(mm.cb) === "link_mismatch" && fake.links.length === 0, mm.cb.location);

  // ============================================================== first time from A's session: set-up, code, link, silent round, session
  const aLink = await linkStart(await pwSession(A));
  ok("I4: the signed-in person starts the link: only where to go next (Cognito), the start cookie set", aLink.r.status === 200 && typeof aLink.next === "string" && !!aLink.cookie, aLink.r.body);
  const r1 = await round(gA, "google", aLink.cookie, aLink.next);
  ok("first time: verified, invited, accepted, allowed → the set-up step (no token in the address)", stepOf(r1.cb) === "set-up" && !/eyJ|token|code=/.test(r1.cb.location ?? ""), r1.cb.location);
  ok("first time: the start cookie is HttpOnly, Secure, SameSite=Lax, on the social path only", (await call("GET", `${SD.SOCIAL_COOKIE_PATH}/start?provider=google`)).cookies.some((c) => /HttpOnly/.test(c) && /Secure/.test(c) && /SameSite=Lax/.test(c) && /Path=\/api\/platform\/session\/social/.test(c)));
  const st = await call("GET", `${SD.SOCIAL_COOKIE_PATH}/step`, { cookie: r1.social });
  ok("the set-up step shows the key and an otpauth address for a new authenticator entry", st.status === 200 && st.body.step === "set-up" && typeof st.body.key === "string" && String(st.body.otpauth).startsWith("otpauth://totp/"), st.body);
  ok("not linked before the code", fake.links.length === 0);
  const wrong = await call("POST", `${SD.SOCIAL_COOKIE_PATH}/code`, { cookie: r1.social, body: { code: "000000" } });
  ok("a wrong code: 401 CODE_REFUSED in our words, one line, still not linked", wrong.status === 401 && wrong.body.code === "CODE_REFUSED" && lines("platform.staff.sign_in_refused", A.id, "wrong_code") === 1 && fake.links.length === 0, wrong.body);
  clock.t += 31_000;   // a person types the code a little after the password sign-in that started the link
  const good = await call("POST", `${SD.SOCIAL_COOKIE_PATH}/code`, { cookie: r1.social, body: { code: SI.totp(secretOf(A.id), Math.floor(clock.now() / 30_000)) } });
  ok("the right code: linked to the invited person's own pool user (Cognito_Subject), one sign_in_linked line", good.status === 200 && fake.links.includes(`${A.email}:google`) && lines("platform.staff.sign_in_linked", A.id) === 1, good.body);
  ok("the code answers only where to go next (Cognito, PKCE S256), no token", typeof good.body.next === "string" && /code_challenge_method=S256/.test(String(good.body.next)) && !("token" in good.body));
  const again = await call("POST", `${SD.SOCIAL_COOKIE_PATH}/code`, { cookie: r1.social, body: { code: SI.totp(secretOf(A.id), Math.floor(clock.now() / 30_000)) } });
  ok("the same attempt cannot be used twice", again.status === 401 && again.body.code === "ATTEMPT_EXPIRED", again.body);
  const aSignInsBefore = lines("platform.staff.sign_in", A.id);   // A's password sessions (pwSession) wrote their own lines
  const r2 = await round(gA, "google", cookieOf(good, SD.SOCIAL_COOKIE), String(good.body.next));
  ok("the silent second round signs in: to the page, the refresh cookie set (HttpOnly), no token in the address", stepOf(r2.cb) === "signed-in" && !!r2.refresh && r2.cb.cookies.some((c) => c.startsWith(`${RF.STAFF_REFRESH_COOKIE}=`) && /HttpOnly/.test(c)) && !/eyJ/.test(r2.cb.location ?? ""), r2.cb);
  const rf = await call("POST", "/api/platform/session/refresh", { cookie: r2.refresh, xrw: true });
  const me = await call("GET", "/api/platform/me", { token: String(rf.body.token) });
  ok("the page turns the cookie into an access token, which the guard accepts as this person", rf.status === 200 && me.status === 200 && JSON.stringify(me.body).includes(A.id), { rf: rf.status, me: me.body });
  ok("audit: social_sign_in with method google, and the platform sign-in line", lines("platform.staff.social_sign_in", A.id) === 1 && Number(sql(`select count(*) from audit_event where action = 'platform.staff.social_sign_in' and detail->>'method' = 'google' and detail->>'staffId' = '${A.id}'`)) === 1 && lines("platform.staff.sign_in", A.id) === aSignInsBefore + 1);
  const rf2 = await call("POST", "/api/platform/session/refresh", { cookie: cookieOf(rf, RF.STAFF_REFRESH_COOKIE) || r2.refresh, xrw: true });
  ok("a refresh of a social session goes through the Social client (stays signed in)", rf2.status === 200 && typeof rf2.body.token === "string", rf2.body);

  // ============================================================== returning: linked, the code step every time
  clock.t += 60_000;
  const back = await round(gA);
  ok("returning: already linked → the code step (not set-up), and no new pool user", stepOf(back.cb) === "code" && !fake.users.has("Google_g-A-1"), back.cb.location);
  ok("returning: the code step shows no key", !("key" in (await call("GET", `${SD.SOCIAL_COOKIE_PATH}/step`, { cookie: back.social })).body));
  const usedStep = Math.floor(clock.now() / 30_000);
  const c1 = await call("POST", `${SD.SOCIAL_COOKIE_PATH}/code`, { cookie: back.social, body: { code: SI.totp(secretOf(A.id), usedStep) } });
  ok("returning: the code passes", c1.status === 200, c1.body);
  const back2 = await round(gA);
  const replay = await call("POST", `${SD.SOCIAL_COOKIE_PATH}/code`, { cookie: back2.social, body: { code: SI.totp(secretOf(A.id), usedStep) } });
  ok("a code already used is refused (replay)", replay.status === 401 && replay.body.code === "CODE_REFUSED", replay.body);

  // ============================================================== #7588 review I2: the code passed binds person, subject and 2 minutes
  const F = person("F"), gF: Account = { provider: "google", subject: "g-F-1", email: F.email, verified: true };
  ok("F signs in (first time, linked)", (await signIn(F, gF, { link: true })).token !== null);
  clock.t += 60_000;
  /** A passes their own code; the start that carries "code passed for A" is then used for `account`'s round. */
  const passedByA = async () => { const b = await round(gA); clock.t += 31_000; const c = await call("POST", `${SD.SOCIAL_COOKIE_PATH}/code`, { cookie: b.social, body: { code: SI.totp(secretOf(A.id), Math.floor(clock.now() / 30_000)) } }); return { cookie: cookieOf(c, SD.SOCIAL_COOKIE), next: String(c.body.next), status: c.status }; };
  const pa1 = await passedByA(), asF = await round(gF, "google", pa1.cookie, pa1.next);
  ok("I2: A's passed code, then the second round as F: F gets the code step, no session (never F's session on A's code)", pa1.status === 200 && stepOf(asF.cb) === "code" && !asF.refresh, asF.cb.location);
  // planted: within the 2 minutes, A's Google subject is moved to F's pool user (only F has it now), so the token's subject
  // matches the passed code's and only the person bind can refuse
  const pa0 = await passedByA(), aUser = fake.users.get(A.email)!, fUser = fake.users.get(F.email)!, fLinks = [...fUser.linked];
  aUser.linked = aUser.linked.filter((l) => l.subject !== "g-A-1"); fUser.linked = [{ provider: "google", subject: "g-A-1" }];
  const moved = await round(gA, "google", pa0.cookie, pa0.next);
  aUser.linked.push({ provider: "google", subject: "g-A-1" }); fUser.linked = fLinks;
  ok("I2: A's passed code, then a round whose token is F's (same provider subject, moved): the code step, no session", pa0.status === 200 && stepOf(moved.cb) === "code" && !moved.refresh, moved.cb.location);
  fake.users.get(A.email)!.linked.push({ provider: "google", subject: "g-A-2" });   // a second subject on A (planted), to test the subject bind
  const pa2 = await passedByA(), asA2 = await round({ ...gA, subject: "g-A-2" }, "google", pa2.cookie, pa2.next);
  ok("I2: A's passed code, then the second round with another provider subject: the code step, no session", pa2.status === 200 && stepOf(asA2.cb) === "code" && !asA2.refresh, asA2.cb.location);
  fake.users.get(A.email)!.linked = fake.users.get(A.email)!.linked.filter((l) => l.subject !== "g-A-2");
  const pa3 = await passedByA(); clock.t += 121_000;
  const late = await round(gA, "google", pa3.cookie, pa3.next);
  ok("I2: A's passed code older than 2 minutes: the code step, no session", pa3.status === 200 && stepOf(late.cb) === "code" && !late.refresh, late.cb.location);

  // ============================================================== #7588 review I1: state, provider and one use at the callback
  const sx = await call("GET", `${SD.SOCIAL_COOKIE_PATH}/start?provider=google`);
  const realCb = fake.login(sx.location!, gA), realCode = new URL(`https://x${realCb}`).searchParams.get("code")!;
  const wrongState = await call("GET", realCb.replace(/state=[^&]+/, "state=other"), { cookie: cookieOf(sx, SD.SOCIAL_COOKIE) });
  ok("I1: a real code with a state that is not ours: refused (expired), Cognito's code never exchanged", errOf(wrongState) === "expired" && fake.codes.has(realCode), errOf(wrongState));
  const sg = await call("GET", `${SD.SOCIAL_COOKIE_PATH}/start?provider=google`);
  const viaMs = await call("GET", fake.login(sg.location!, { provider: "microsoft", subject: "m-A", email: A.email, verified: true }), { cookie: cookieOf(sg, SD.SOCIAL_COOKIE) });
  ok("I1: a Google start answered with a Microsoft identity: refused (refused)", errOf(viaMs) === "refused", viaMs.location);
  const so = await call("GET", `${SD.SOCIAL_COOKIE_PATH}/start?provider=google`), soCookie = cookieOf(so, SD.SOCIAL_COOKIE);
  const firstUse = await call("GET", fake.login(so.location!, gA), { cookie: soCookie });
  ok("I1: the callback clears the start cookie (Max-Age=0)", firstUse.cookies.some((c) => c.startsWith(`${SD.SOCIAL_COOKIE}=;`) && /Max-Age=0/.test(c)), firstUse.cookies);
  const replayed = await call("GET", fake.login(so.location!, gA), { cookie: soCookie });
  ok("I1: the same start cookie replayed after its callback: refused (expired) on the server", errOf(replayed) === "expired", replayed.location);

  // ============================================================== #7588 review I5: two first-time links for one person
  const G = person("G"), gPw = await pwSession(G);
  const l1 = await linkStart(gPw), l2 = await linkStart(gPw);
  const g1 = await round({ provider: "google", subject: "g-G-1", email: G.email, verified: true }, "google", l1.cookie, l1.next);
  const g2 = await round({ provider: "google", subject: "g-G-2", email: G.email, verified: true }, "google", l2.cookie, l2.next);
  ok("I5: two attempts with different Google subjects both reach set-up (nothing linked yet)", stepOf(g1.cb) === "set-up" && stepOf(g2.cb) === "set-up", [g1.cb.location, g2.cb.location]);
  clock.t += 31_000;
  const gc1 = await call("POST", `${SD.SOCIAL_COOKIE_PATH}/code`, { cookie: g1.social, body: { code: SI.totp(secretOf(G.id), Math.floor(clock.now() / 30_000)) } });
  clock.t += 31_000;
  const gc2 = await call("POST", `${SD.SOCIAL_COOKIE_PATH}/code`, { cookie: g2.social, body: { code: SI.totp(secretOf(G.id), Math.floor(clock.now() / 30_000)) } });
  ok("I5: the first links; the second, read again at its code, is refused (OTHER_ACCOUNT): one Google subject only", gc1.status === 200 && gc2.status === 409 && gc2.body.code === "OTHER_ACCOUNT" && fake.links.filter((l) => l === `${G.email}:google`).length === 1 && lines("platform.staff.sign_in_refused", G.id, "other_account") === 1, [gc1.status, gc2.body]);
  const H = person("H"), hPw = await pwSession(H), h1 = await linkStart(hPw), h2 = await linkStart(hPw);
  const hr1 = await round({ provider: "google", subject: "g-H-1", email: H.email, verified: true }, "google", h1.cookie, h1.next);
  const hr2 = await round({ provider: "google", subject: "g-H-2", email: H.email, verified: true }, "google", h2.cookie, h2.next);
  clock.t += 31_000;
  const at = Math.floor(clock.now() / 30_000);
  fake.userDelays = [700];
  // the first is inside its slow Admin read when the second arrives (staggered, so the replay rule takes the codes in order)
  const p1 = call("POST", `${SD.SOCIAL_COOKIE_PATH}/code`, { cookie: hr1.social, body: { code: SI.totp(secretOf(H.id), at - 1) } });
  await new Promise((r) => setTimeout(r, 150));
  const [hc1, hc2] = await Promise.all([p1, call("POST", `${SD.SOCIAL_COOKIE_PATH}/code`, { cookie: hr2.social, body: { code: SI.totp(secretOf(H.id), at) } })]);
  fake.userDelays = [];
  ok("I5: the same two links in parallel: one 200, never two links", [hc1.status, hc2.status].filter((x) => x === 200).length === 1 && fake.links.filter((l) => l === `${H.email}:google`).length === 1, [hc1.status, hc1.body.code, hc2.status, hc2.body.code]);

  // ============================================================== code kept: a Social token that skipped our code
  clock.t += 60_000;
  const skipped = await fake.exchange(fake.login(fake.authorizeUrl({ provider: "google", redirectUri: `${ORIGIN}${SO.SOCIAL_CALLBACK_PATH}`, state: "s", nonce: "n", challenge: createHash("sha256").update("v").digest("base64url") }), gA).split("code=")[1].split("&")[0], "v", `${ORIGIN}${SO.SOCIAL_CALLBACK_PATH}`);
  const direct = await call("GET", "/api/platform/me", { token: skipped!.accessToken });
  ok("a Social client token that never passed our code step is refused on its first call (doorlessRefused)", direct.status === 401 && lines("platform.staff.sign_in_refused", A.id, "outside our sign-in page") >= 1, direct.body);
  const noCode = await round(gA);
  ok("the callback alone never signs in: it stops at the code step with no refresh cookie", stepOf(noCode.cb) === "code" && !noCode.refresh);

  // ============================================================== the refusals
  const U = { provider: "google" as const, subject: "g-unknown", email: `nobody.${randomBytes(3).toString("hex")}@example.com`, verified: true };
  const notInv = await round(U);
  ok("not invited: refused in its words, the new pool user removed, nothing linked", errOf(notInv.cb) === "not_invited" && fake.deleted.includes("Google_g-unknown") && !fake.links.some((l) => l.startsWith(U.email)), notInv.cb.location);
  const B = person("B"), unverified = await round({ provider: "google", subject: "g-B", email: B.email, verified: false });
  ok("email not verified by the provider: refused (not_verified), one line, removed, not linked", errOf(unverified.cb) === "not_verified" && lines("platform.staff.sign_in_refused", B.id, "not_verified") === 1 && fake.deleted.includes("Google_g-B") && !fake.links.some((l) => l.startsWith(B.email)));
  const P = person("Pending", { accepted: false }), pending = await round({ provider: "google", subject: "g-P", email: P.email, verified: true });
  ok("invited but the invitation not accepted yet: refused (not_invited), one line", errOf(pending.cb) === "not_invited" && lines("platform.staff.sign_in_refused", P.id, "not_invited") === 1);
  const C = person("C"), gC: Account = { provider: "google", subject: "g-C", email: C.email, verified: true };
  const cOk = await signIn(C, gC, { link: true });
  ok("C signs in (first time, linked)", cOk.token !== null, cOk);
  sql(`update platform_staff set status = 'DEACTIVATED' where id = '${C.id}'`);
  const deact = await round(gC);
  ok("deactivated: refused at the callback in its words (not_active), one line", errOf(deact.cb) === "not_active" && lines("platform.staff.sign_in_refused", C.id, "not_active") === 1, deact.cb.location);
  ok("deactivated: the person's session is refused by the guard too", (await call("GET", "/api/platform/me", { token: String(cOk.token) })).status === 401);
  sql(`update platform_staff set status = 'ACTIVE' where id = '${C.id}'`);
  clock.t += 60_000;
  const mid = await round(gC);
  sql(`update platform_staff set status = 'DEACTIVATED' where id = '${C.id}'`);
  const midCode = await call("POST", `${SD.SOCIAL_COOKIE_PATH}/code`, { cookie: mid.social, body: { code: SI.totp(secretOf(C.id), Math.floor(clock.now() / 30_000)) } });
  ok("deactivated between the callback and the code: the code step refuses (NOT_ACTIVE)", midCode.status === 401 && midCode.body.code === "NOT_ACTIVE", midCode.body);
  sql(`update platform_staff set status = 'ACTIVE' where id = '${C.id}'`);
  sql(`update platform_firm set status = 'SECURITY_LOCK' where id = '${firm}'`);
  const locked = await round(gC);
  ok("firm locked: refused in the lock's words (firm_locked), one line", errOf(locked.cb) === "firm_locked" && lines("platform.staff.sign_in_refused", C.id, "firm_locked") === 1, locked.cb.location);
  sql(`update platform_firm set status = 'ACTIVE' where id = '${firm}'`);
  const ms = await round({ provider: "microsoft", subject: "m-C", email: C.email, verified: true });
  ok("Microsoft off for the firm: refused (provider_off)", errOf(ms.cb) === "provider_off");

  // ============================================================== Microsoft: the firm's domain, the subject is the key
  await setting(owner.id, { google: true, microsoft: true, domain: "firm.example" });
  const D = person("D", { domain: "firm.example" }), mD: Account = { provider: "microsoft", subject: "m-D-1", email: D.email, verified: true };
  const dOk = await signIn(D, mD, { link: true });
  ok("Microsoft, on the firm's domain, verified: links and signs in", dOk.token !== null && fake.links.includes(`${D.email}:microsoft`), dOk);
  clock.t += 60_000;
  const changed = await signIn(D, { ...mD, email: `renamed.${randomBytes(2).toString("hex")}@elsewhere.example` });
  ok("Microsoft, email changed at the provider, same subject: still signs in (the subject is the key, the email is not read)", changed.token !== null && changed.step === "code", changed);
  const imposter = await round({ provider: "microsoft", subject: "m-D-2", email: D.email, verified: true });
  ok("Microsoft, a new subject with the person's old email: refused (other_account), not linked", errOf(imposter.cb) === "other_account" && lines("platform.staff.sign_in_refused", D.id, "other_account") === 1 && fake.deleted.includes("Microsoft_m-D-2"), imposter.cb.location);
  const E = person("E"), off2 = await round({ provider: "microsoft", subject: "m-E", email: E.email, verified: true });
  ok("Microsoft, an address not on the firm's domain: refused (provider_off), never linked on the email", errOf(off2.cb) === "provider_off" && !fake.links.some((l) => l.startsWith(E.email)));
  const gE = await round({ provider: "google", subject: "g-E", email: E.email, verified: true });
  ok("Google too keeps to the firm's domain once it is set (provider_off)", errOf(gE.cb) === "provider_off");
  clock.t += 60_000;
  const dLink = await linkStart(await pwSession(D), "google");
  const dG = await round({ provider: "google", subject: "g-D", email: D.email, verified: true }, "google", dLink.cookie, dLink.next);
  const dStep = await call("GET", `${SD.SOCIAL_COOKIE_PATH}/step`, { cookie: dG.social });
  ok("I4: a person with Microsoft linked who links Google gets the code step, never the key again", stepOf(dG.cb) === "code" && dStep.body.step === "code" && !("key" in dStep.body), [dG.cb.location, dStep.body]);

  // ============================================================== state, nonce, cancel, a cookie from elsewhere
  const s1 = await call("GET", `${SD.SOCIAL_COOKIE_PATH}/start?provider=google`);
  const badState = await call("GET", `${SD.SOCIAL_COOKIE_PATH}/callback?code=x&state=other`, { cookie: cookieOf(s1, SD.SOCIAL_COOKIE) });
  ok("a state that is not ours: refused (expired) before any exchange", errOf(badState) === "expired");
  ok("no start cookie: refused (expired)", errOf(await call("GET", fake.login(s1.location!, gA))) === "expired");
  const s2 = await call("GET", `${SD.SOCIAL_COOKIE_PATH}/start?provider=google`), q2 = new URL(s2.location!).searchParams;
  ok("the person cancels at the provider: refused (cancelled)", errOf(await call("GET", `${SD.SOCIAL_COOKIE_PATH}/callback?error=access_denied&state=${q2.get("state")}`, { cookie: cookieOf(s2, SD.SOCIAL_COOKIE) })) === "cancelled");
  const s3 = await call("GET", `${SD.SOCIAL_COOKIE_PATH}/start?provider=google`);
  const forged = fake.login(s3.location!.replace(/nonce=[^&]+/, "nonce=forged"), gA);
  ok("an ID token whose nonce is not ours: refused (refused)", errOf(await call("GET", forged, { cookie: cookieOf(s3, SD.SOCIAL_COOKIE) })) === "refused");
  ok("a provider this server does not offer: back to the page (off)", errOf(await call("GET", `${SD.SOCIAL_COOKIE_PATH}/start?provider=github`)) === "off");
  const two = await call("POST", `${SD.SOCIAL_COOKIE_PATH}/code`, { cookie: `${back2.social}; ${back2.social}`, body: { code: "123456" } });
  ok("two social cookies by the name (one planted): neither trusted", two.status === 401 && two.body.code === "ATTEMPT_EXPIRED");

  // ============================================================== the firm's setting
  clock.t += 60_000;
  const ownerAcc: Account = { provider: "google", subject: "g-owner", email: owner.email, verified: true };
  await setting(owner.id, { google: true, microsoft: false, domain: null });
  const os = await signIn(owner, ownerAcc, { link: true });
  const get = await call("GET", "/api/platform/settings/sign-in-providers", { token: String(os.token) });
  ok("settings: the Owner reads the firm's setting and the providers this server offers", get.status === 200 && get.body.google === true && JSON.stringify(get.body.offered) === JSON.stringify(["google", "microsoft"]), get.body);
  const noDomain = await call("PUT", "/api/platform/settings/sign-in-providers", { token: String(os.token), body: { google: true, microsoft: true, domain: null } });
  ok("settings: Microsoft without the firm's domain is refused (400), nothing saved", noDomain.status === 400, noDomain.body);
  const saved = await call("PUT", "/api/platform/settings/sign-in-providers", { token: String(os.token), body: { google: false, microsoft: false, domain: null } });
  ok("settings: the Owner turns Google off (one settings line)", saved.status === 200 && saved.body.google === false && Number(sql(`select count(*) from audit_event where entity_key like '%platform.sign_in_providers%' or (detail->>'key') = 'platform.sign_in_providers'`)) >= 1, saved.body);
  const offNow = await round(ownerAcc);
  ok("settings: once off, the next Google sign-in is refused (rollback at firm level)", errOf(offNow.cb) === "provider_off");
  clock.t += 6 * 60_000;
  const stale = await call("PUT", "/api/platform/settings/sign-in-providers", { token: String(os.token), body: { google: true, microsoft: false, domain: null } });
  ok("settings: a change needs a sign-in in the last 5 minutes (STEP_UP_REQUIRED)", stale.status === 401 && stale.body.code === "STEP_UP_REQUIRED", stale.body);
  const cOfficer = await call("GET", "/api/platform/settings/sign-in-providers", { token: await pwSession(E) });
  ok("settings: a case officer may not read or change it (403)", cOfficer.status === 403, cOfficer.status);

  const offered = await call("GET", `${SD.SOCIAL_COOKIE_PATH}/providers`);
  ok("the page's buttons: the providers this server offers, nothing about a firm or a person", offered.status === 200 && JSON.stringify(offered.body) === JSON.stringify({ providers: ["google", "microsoft"] }), offered.body);
  const own = locations.map((x) => new URL(x)).filter((u) => u.hostname !== "fake.auth.ca-central-1.amazoncognito.com");
  ok("every page address the door writes is the web's /sign-in/social page on our origin", own.length > 0 && own.every((u) => u.origin === ORIGIN && u.pathname === "/sign-in/social"), own.map(String).filter((u) => !u.startsWith(`${ORIGIN}/sign-in/social?`)));
  ok("N2: the door's own backstop: Microsoft is never linked on an email without the firm's domain, even if a stored setting had none",
    SD.settingRefuses({ google: true, microsoft: true, domain: null }, "microsoft", "a@firm.example") === "provider_off" && SD.settingRefuses({ google: true, microsoft: true, domain: null }, "microsoft", null) === null
    && SD.settingRefuses({ google: true, microsoft: false, domain: null }, "google", "a@any.example") === null && SD.settingRefuses({ google: true, microsoft: true, domain: "firm.example" }, "microsoft", "a@firm.example") === null);

  // ============================================================== the Cognito adapter (no network)
  const sent: { name: string; input: Record<string, unknown> }[] = [], fetched: { url: string; init: RequestInit }[] = [];
  const adapter = new SO.CognitoSocial({ userPoolId: POOL, clientId: SOCIAL, clientSecret: new Secret("t", "made-up-social-secret-000000"), domain: "https://expatready-staging-staff.auth.ca-central-1.amazoncognito.com", providers: ["google"] },
    { send: { send: (async (c: { constructor: { name: string }; input: Record<string, unknown> }) => { sent.push({ name: c.constructor.name, input: c.input }); return {}; }) as never },
      fetch: (async (url: string, init: RequestInit) => { fetched.push({ url, init }); return new Response(JSON.stringify({ id_token: "i", access_token: "a", refresh_token: "r", expires_in: 3600 }), { status: 200 }); }) as never });
  const au = new URL(adapter.authorizeUrl({ provider: "google", redirectUri: `${ORIGIN}${SO.SOCIAL_CALLBACK_PATH}`, state: "st", nonce: "no", challenge: "ch" }));
  ok("adapter: Cognito's own /oauth2/authorize, Google named (Cognito's page skipped), PKCE S256, state, nonce, scopes openid email profile only, no secret",
    au.pathname === "/oauth2/authorize" && au.searchParams.get("identity_provider") === "Google" && au.searchParams.get("code_challenge_method") === "S256" && au.searchParams.get("scope") === "openid email profile" && !au.toString().includes("made-up-social-secret"), au.toString());
  await adapter.exchange("the-code", "the-verifier", `${ORIGIN}${SO.SOCIAL_CALLBACK_PATH}`);
  const f = fetched[0], fb = new URLSearchParams(String(f?.init.body));
  ok("adapter: /oauth2/token with the verifier and the client's secret by HTTP Basic (never in the body)", f?.url.endsWith("/oauth2/token") && fb.get("code_verifier") === "the-verifier" && fb.get("grant_type") === "authorization_code" && !fb.has("client_secret") && /^Basic /.test(String((f.init.headers as Record<string, string>).authorization)), fb.toString());
  await adapter.removeProviderUser("Google_123", "google", "123");
  ok("adapter: deletes a provider's own new user", sent.some((s) => s.name === "AdminDeleteUserCommand" && s.input.Username === "Google_123"));
  let refusedDelete = false; try { await adapter.removeProviderUser("someone@example.com", "google", "123"); } catch { refusedDelete = true; }
  ok("adapter: refuses to delete any other user (the grant cannot be narrowed in IAM)", refusedDelete && !sent.some((s) => s.input.Username === "someone@example.com"));
  await adapter.link("person@example.com", "google", "123");
  const l = sent.find((s) => s.name === "AdminLinkProviderForUserCommand")?.input as { DestinationUser?: Record<string, string>; SourceUser?: Record<string, string> } | undefined;
  ok("adapter: links on Cognito_Subject = the provider's subject, to the person's own pool user", l?.SourceUser?.ProviderAttributeName === "Cognito_Subject" && l?.SourceUser?.ProviderAttributeValue === "123" && l?.SourceUser?.ProviderName === "Google" && l?.DestinationUser?.ProviderName === "Cognito", l);
  // #7588 review I3: the adapter's own ID token check (aws-jwt-verify, tokenUse "id", the Social client), no network
  const idAdapter = new SO.CognitoSocial({ userPoolId: POOL, clientId: SOCIAL, clientSecret: new Secret("t", "made-up-social-secret-000000"), domain: "https://expatready-staging-staff.auth.ca-central-1.amazoncognito.com", providers: ["google"] }, { send: { send: (async () => ({})) as never } });
  idAdapter.cacheJwks({ keys: [jwk] } as never);
  const nowS = Math.floor(Date.now() / 1000);
  const idClaims = (o: Record<string, unknown> = {}) => ({ sub: "s-1", iss: ISS, aud: SOCIAL, token_use: "id", "cognito:username": "Google_123", auth_time: nowS, iat: nowS, exp: nowS + 3600, nonce: "no", email: "a@example.com", email_verified: "true", identities: JSON.stringify([{ userId: "123", providerName: "Google" }]), ...o });
  const other = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey;
  const signedBy = (k: typeof privateKey, p: Record<string, unknown>) => { const h = Buffer.from(JSON.stringify({ alg: "RS256", kid: KID })).toString("base64url"), b = Buffer.from(JSON.stringify(p)).toString("base64url"); return `${h}.${b}.${sign("RSA-SHA256", Buffer.from(`${h}.${b}`), k).toString("base64url")}`; };
  const good1 = await idAdapter.identity(jwt(idClaims()));
  ok("I3: adapter: a good ID token of the Social client gives the identity", good1?.sub === "s-1" && good1?.provider === "google" && good1?.providerSubject === "123" && good1?.nonce === "no", good1);
  const bad = { "a wrong-key signature": signedBy(other, idClaims()), "another issuer": jwt(idClaims({ iss: "https://cognito-idp.ca-central-1.amazonaws.com/ca-central-1_Other" })), "another client (aud)": jwt(idClaims({ aud: APP })),
    "an expired token": jwt(idClaims({ iat: nowS - 7200, exp: nowS - 3600 })), "an access token": access("s-1", nowS), "a plain base64 body": Buffer.from(JSON.stringify(idClaims())).toString("base64url") };
  for (const [why, tok] of Object.entries(bad)) ok(`I3: adapter: ${why} is refused (null)`, (await idAdapter.identity(tok)) === null);
  ok("identities claim: one provider only, else nobody", SO.providerOf(JSON.stringify([{ userId: "1", providerName: "Google" }]))?.subject === "1" && SO.providerOf(JSON.stringify([{ userId: "1", providerName: "Google" }, { userId: "2", providerName: "Microsoft" }])) === null && SO.providerOf("[{\"userId\":\"1\",\"providerName\":\"Facebook\"}]") === null);
  ok("email_verified: only true or \"true\" count", SO.identityOf({ sub: "s", "cognito:username": "u", auth_time: 1, email_verified: "false" })?.emailVerified === false && SO.identityOf({ sub: "s", "cognito:username": "u", auth_time: 1, email_verified: "true" })?.emailVerified === true && SO.identityOf({ sub: "s", "cognito:username": "u", auth_time: 1, email_verified: 1 })?.emailVerified === false);

  // ============================================================== #7588 review R1: the code step's limits and both expiries
  await setting(owner.id, { google: true, microsoft: false, domain: null });   // the setting section above left Google off
  const L = person("L"), gL: Account = { provider: "google", subject: "g-L-1", email: L.email, verified: true };
  ok("R1: L signs in (first time, linked)", (await signIn(L, gL, { link: true })).token !== null);
  clock.t += 16 * 60_000;   // L's own codes leave the per-person window
  const codeFor = (who: { id: string }) => SI.totp(secretOf(who.id), Math.floor(clock.now() / 30_000));
  const sendCode = (cookie: string, code: string) => call("POST", `${SD.SOCIAL_COOKIE_PATH}/code`, { cookie, body: { code } });
  // five wrong codes on one attempt
  const five = await round(gL), fiveAnswers: Res[] = [];
  for (let i = 0; i < 5; i++) fiveAnswers.push(await sendCode(five.social, "000000"));
  ok("R1: five wrong codes on one attempt: the first four CODE_REFUSED, the fifth ATTEMPT_EXPIRED (in our words)", fiveAnswers.slice(0, 4).every((r) => r.status === 401 && r.body.code === "CODE_REFUSED") && fiveAnswers[4].status === 401 && fiveAnswers[4].body.code === "ATTEMPT_EXPIRED" && fiveAnswers[4].body.detail === SD.SOCIAL_WORDS.wrongCodes, fiveAnswers.map((r) => r.body.code));
  clock.t += 31_000;
  const sixth = await sendCode(five.social, codeFor(L));
  ok("R1: a sixth try with the right code on that attempt is still refused (ATTEMPT_EXPIRED), no next round", sixth.status === 401 && sixth.body.code === "ATTEMPT_EXPIRED" && !("next" in sixth.body), sixth.body);
  // ten codes for one person across fresh attempts (each attempt below its own five)
  clock.t += 16 * 60_000;
  let r1Sent = 0;
  for (const n of [4, 4, 2]) { const a = await round(gL); for (let i = 0; i < n; i++) { await sendCode(a.social, "000000"); r1Sent++; } }
  clock.t += 31_000;
  const eleventh = await sendCode((await round(gL)).social, codeFor(L));
  ok("R1: the eleventh code for one person in 15 minutes (fresh attempts) is 429 TOO_MANY_TRIES, even the right one", r1Sent === 10 && eleventh.status === 429 && eleventh.body.code === "TOO_MANY_TRIES", eleventh.body);
  clock.t += 15 * 60_000 + 1_000;
  const afterWindow = await sendCode((await round(gL)).social, codeFor(L));
  ok("R1: once the 15 minutes pass, the right code passes again", afterWindow.status === 200 && typeof afterWindow.body.next === "string", afterWindow.body);
  // the code step's own 15 minutes
  clock.t += 60_000;
  const lateRound = await round(gL);
  ok("R1: a fresh code step answers its step", (await call("GET", `${SD.SOCIAL_COOKIE_PATH}/step`, { cookie: lateRound.social })).status === 200);
  clock.t += 15 * 60_000 + 1_000;
  const lateCode = await sendCode(lateRound.social, codeFor(L)), lateStep = await call("GET", `${SD.SOCIAL_COOKIE_PATH}/step`, { cookie: lateRound.social });
  ok("R1: a code-step cookie used 15 minutes and 1 second later: ATTEMPT_EXPIRED, the right code included, and its step too", lateCode.status === 401 && lateCode.body.code === "ATTEMPT_EXPIRED" && lateStep.status === 401 && lateStep.body.code === "ATTEMPT_EXPIRED", { lateCode: lateCode.body, lateStep: lateStep.body });
  // the start's own 15 minutes
  clock.t += 60_000;
  const s15 = await call("GET", `${SD.SOCIAL_COOKIE_PATH}/start?provider=google`), s15url = fake.login(s15.location!, gL);
  clock.t += 15 * 60_000 + 1_000;
  const exBefore = fake.exchanges, lateCb = await call("GET", s15url, { cookie: cookieOf(s15, SD.SOCIAL_COOKIE) });
  ok("R1: a start's callback 15 minutes and 1 second later: expired, and the provider's code is never exchanged", errOf(lateCb) === "expired" && fake.exchanges === exBefore, { at: lateCb.location, exchanges: fake.exchanges - exBefore });
  clock.t += 60_000;
  const s15b = await call("GET", `${SD.SOCIAL_COOKIE_PATH}/start?provider=google`);
  clock.t += 15 * 60_000 - 1_000;
  const inTime = await call("GET", fake.login(s15b.location!, gL), { cookie: cookieOf(s15b, SD.SOCIAL_COOKIE) });
  ok("R1: the same callback one second inside its 15 minutes is exchanged and reaches the code step", stepOf(inTime) === "code", inTime.location);
  // review round 3 Nit 1 and 2: wrong codes sent in parallel on one attempt are all counted
  clock.t += 16 * 60_000;
  const par = await round(gL);
  const parAnswers = await Promise.all(Array.from({ length: 6 }, () => sendCode(par.social, "000000")));
  const parRefused = parAnswers.filter((r) => r.body.code === "CODE_REFUSED").length, parEnded = parAnswers.filter((r) => r.body.code === "ATTEMPT_EXPIRED").length;
  ok("Nit 1: six wrong codes sent in parallel on one attempt: at most four CODE_REFUSED, the rest ATTEMPT_EXPIRED, all 401", parAnswers.every((r) => r.status === 401) && parRefused <= 4 && parRefused + parEnded === 6, parAnswers.map((r) => r.body.code));
  clock.t += 31_000;
  const parRight = await sendCode(par.social, codeFor(L));
  ok("Nit 1: the right code after those six parallel wrong codes is refused (ATTEMPT_EXPIRED), no next round", parRight.status === 401 && parRight.body.code === "ATTEMPT_EXPIRED" && !("next" in parRight.body), parRight.body);
  // review N-a: link()'s own checks
  clock.t += 16 * 60_000;
  await setting(owner.id, { google: false, microsoft: false, domain: null });
  const lOff = await linkStart(await pwSession(L));
  ok("N-a: linking while the firm has Google off: 409 PROVIDER_OFF in its words, no start cookie", lOff.r.status === 409 && lOff.r.body.code === "PROVIDER_OFF" && lOff.r.body.detail === SD.SOCIAL_WORDS.provider_off && !lOff.cookie, lOff.r.body);
  await setting(owner.id, { google: true, microsoft: false, domain: null });
  fake.providers = ["google"];
  const lNot = await linkStart(await pwSession(L), "microsoft");
  ok("N-a: linking a provider this server does not offer: 409 SOCIAL_NOT_SET_UP, no start cookie", lNot.r.status === 409 && lNot.r.body.code === "SOCIAL_NOT_SET_UP" && !lNot.cookie, lNot.r.body);
  fake.providers = ["google", "microsoft"];

  // ============================================================== nothing leaks
  ok("no address we wrote carries a token, a code verifier or an email", locations.every((x) => !/eyJ|code_verifier|%40|@/.test(x.replace(/^https:\/\/fake[^?]+\?/, "").replace(/redirect_uri=[^&]+/, ""))), locations.filter((x) => /eyJ|@/.test(x)));
  ok("nothing printed carries a token, an email or a subject", !/eyJ|social\.[a-z]+\.[0-9a-f]{6}@|g-A-1|m-D-1/.test(printed));
  ok("N1: nothing printed carries the code key or a person's derived code secret", ![CODE_KEY.toString("hex"), CODE_KEY.toString("base64"), CODE_KEY.toString("base64url")].some((k) => printed.includes(k)) && ![A, C, D, F, G, owner].some((p) => printed.includes(SI.base32(secretOf(p.id)))));
} catch (e) {
  ok("the check ran to the end", false, String((e as Error)?.stack ?? e));
} finally {
  for (const a of apps) await a.close().catch(() => {});
  await db.$disconnect();
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for prune-test-dbs.sh */ }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
