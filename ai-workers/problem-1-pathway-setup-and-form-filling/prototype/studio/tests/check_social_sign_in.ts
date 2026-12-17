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
  async exchange(code: string, verifier: string, redirectUri: string) {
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
  async user(sub: string) { const u = [...this.users.values()].find((x) => x.sub === sub && !x.provider); return u ? { username: u.username, linked: [...u.linked] } : null; }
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
  const errOf = (r: Res) => r.location ? new URL(r.location).searchParams.get("social_error") : null;
  const stepOf = (r: Res) => r.location ? new URL(r.location).searchParams.get("social") : null;
  /** The whole first-time or returning sign-in: round, code, silent round, refresh → an access token. */
  const signIn = async (who: { id: string }, account: Account) => {
    const r1 = await round(account);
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

  // ============================================================== first time: set-up, code, link, silent round, session
  const r1 = await round(gA);
  ok("first time: verified, invited, accepted, allowed → the set-up step (no token in the address)", stepOf(r1.cb) === "set-up" && !/eyJ|token|code=/.test(r1.cb.location ?? ""), r1.cb.location);
  ok("first time: the start cookie is HttpOnly, Secure, SameSite=Lax, on the social path only", (await call("GET", `${SD.SOCIAL_COOKIE_PATH}/start?provider=google`)).cookies.some((c) => /HttpOnly/.test(c) && /Secure/.test(c) && /SameSite=Lax/.test(c) && /Path=\/api\/platform\/session\/social/.test(c)));
  const st = await call("GET", `${SD.SOCIAL_COOKIE_PATH}/step`, { cookie: r1.social });
  ok("the set-up step shows the key and an otpauth address for a new authenticator entry", st.status === 200 && st.body.step === "set-up" && typeof st.body.key === "string" && String(st.body.otpauth).startsWith("otpauth://totp/"), st.body);
  ok("not linked before the code", fake.links.length === 0);
  const wrong = await call("POST", `${SD.SOCIAL_COOKIE_PATH}/code`, { cookie: r1.social, body: { code: "000000" } });
  ok("a wrong code: 401 CODE_REFUSED in our words, one line, still not linked", wrong.status === 401 && wrong.body.code === "CODE_REFUSED" && lines("platform.staff.sign_in_refused", A.id, "wrong_code") === 1 && fake.links.length === 0, wrong.body);
  const good = await call("POST", `${SD.SOCIAL_COOKIE_PATH}/code`, { cookie: r1.social, body: { code: SI.totp(secretOf(A.id), Math.floor(clock.now() / 30_000)) } });
  ok("the right code: linked to the invited person's own pool user (Cognito_Subject), one sign_in_linked line", good.status === 200 && fake.links.includes(`${A.email}:google`) && lines("platform.staff.sign_in_linked", A.id) === 1, good.body);
  ok("the code answers only where to go next (Cognito, PKCE S256), no token", typeof good.body.next === "string" && /code_challenge_method=S256/.test(String(good.body.next)) && !("token" in good.body));
  const again = await call("POST", `${SD.SOCIAL_COOKIE_PATH}/code`, { cookie: r1.social, body: { code: SI.totp(secretOf(A.id), Math.floor(clock.now() / 30_000)) } });
  ok("the same attempt cannot be used twice", again.status === 401 && again.body.code === "ATTEMPT_EXPIRED", again.body);
  const r2 = await round(gA, "google", cookieOf(good, SD.SOCIAL_COOKIE), String(good.body.next));
  ok("the silent second round signs in: to the page, the refresh cookie set (HttpOnly), no token in the address", stepOf(r2.cb) === "signed-in" && !!r2.refresh && r2.cb.cookies.some((c) => c.startsWith(`${RF.STAFF_REFRESH_COOKIE}=`) && /HttpOnly/.test(c)) && !/eyJ/.test(r2.cb.location ?? ""), r2.cb);
  const rf = await call("POST", "/api/platform/session/refresh", { cookie: r2.refresh, xrw: true });
  const me = await call("GET", "/api/platform/me", { token: String(rf.body.token) });
  ok("the page turns the cookie into an access token, which the guard accepts as this person", rf.status === 200 && me.status === 200 && JSON.stringify(me.body).includes(A.id), { rf: rf.status, me: me.body });
  ok("audit: social_sign_in with method google, and the platform sign-in line", lines("platform.staff.social_sign_in", A.id) === 1 && Number(sql(`select count(*) from audit_event where action = 'platform.staff.social_sign_in' and detail->>'method' = 'google' and detail->>'staffId' = '${A.id}'`)) === 1 && lines("platform.staff.sign_in", A.id) === 1);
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
  const cOk = await signIn(C, gC);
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
  const dOk = await signIn(D, mD);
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
  const os = await signIn(owner, ownerAcc);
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
  const cOfficer = await call("GET", "/api/platform/settings/sign-in-providers", { token: String(changed.token) });
  ok("settings: a case officer may not read or change it (403)", cOfficer.status === 403, cOfficer.status);

  const offered = await call("GET", `${SD.SOCIAL_COOKIE_PATH}/providers`);
  ok("the page's buttons: the providers this server offers, nothing about a firm or a person", offered.status === 200 && JSON.stringify(offered.body) === JSON.stringify({ providers: ["google", "microsoft"] }), offered.body);
  ok("every page address the door writes is the web's /sign-in/social page", locations.filter((x) => x.startsWith(ORIGIN)).every((x) => x.startsWith(`${ORIGIN}/sign-in/social?`)));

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
  ok("identities claim: one provider only, else nobody", SO.providerOf(JSON.stringify([{ userId: "1", providerName: "Google" }]))?.subject === "1" && SO.providerOf(JSON.stringify([{ userId: "1", providerName: "Google" }, { userId: "2", providerName: "Microsoft" }])) === null && SO.providerOf("[{\"userId\":\"1\",\"providerName\":\"Facebook\"}]") === null);
  ok("email_verified: only true or \"true\" count", SO.identityOf({ sub: "s", "cognito:username": "u", auth_time: 1, email_verified: "false" })?.emailVerified === false && SO.identityOf({ sub: "s", "cognito:username": "u", auth_time: 1, email_verified: "true" })?.emailVerified === true && SO.identityOf({ sub: "s", "cognito:username": "u", auth_time: 1, email_verified: 1 })?.emailVerified === false);

  // ============================================================== nothing leaks
  ok("no address we wrote carries a token, a code verifier or an email", locations.every((x) => !/eyJ|code_verifier|%40|@/.test(x.replace(/^https:\/\/fake[^?]+\?/, "").replace(/redirect_uri=[^&]+/, ""))), locations.filter((x) => /eyJ|@/.test(x)));
  ok("nothing printed carries a token, an email or a subject", !/eyJ|social\.[a-z]+\.[0-9a-f]{6}@|g-A-1|m-D-1/.test(printed));
} catch (e) {
  ok("the check ran to the end", false, String((e as Error)?.stack ?? e));
} finally {
  for (const a of apps) await a.close().catch(() => {});
  await db.$disconnect();
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for prune-test-dbs.sh */ }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
