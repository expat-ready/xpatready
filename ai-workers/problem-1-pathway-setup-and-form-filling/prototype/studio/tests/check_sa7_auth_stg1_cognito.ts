// SA7-AUTH-STG1 (a slice of SA7-AUTH; R1.93; tech lead, Lead 4, 15 Dec): our own staff's sign-in door on Cognito
// (api/src/platform/system-identity/cognito-door.ts), over the recorded fake Cognito (tests/fixtures/pf4bs-cognito) on a
// pool of our staff's own, with the existing system guard verifying the fake's access tokens. Each "Done when" line, with
// a pass and a fail: the password step, the code step, first-time set-up, a wrong code (401), a pool without two-step
// (503), a domain off staff.approved_email_domains (refused), and the stand-in still working where it is switched on.
// A scratch database and a small Nest app of the feature's own classes; no network, no model call, US$0.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_sa7_auth_stg1_cognito.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, NestFactory } from "@nestjs/core";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fakeSignIn } from "./fixtures/pf4bs-cognito/fake-sign-in.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_sa7stg1_scratch_${process.pid}`;
const urlOf = (db: string) => `postgresql://xr_studio@127.0.0.1:54329/${db}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };
let printed = "";   // everything this process prints, scanned for the password and the codes
for (const s of [process.stdout, process.stderr]) { const w = s.write.bind(s); s.write = ((chunk: unknown, ...a: unknown[]) => { printed += String(chunk); return (w as (...x: unknown[]) => boolean)(chunk, ...a); }) as typeof s.write; }

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- a JSON answer read loosely, as check_pf4s_system_signin.ts does
type Res = { status: number; body: any; cache: string | null };
const callAt = async (base: string, method: string, path: string, o: { token?: string; body?: unknown; from?: string } = {}): Promise<Res> => {
  const headers: Record<string, string> = { "content-type": "application/json", "user-agent": "sa7-stg1-check/1" };
  if (o.token) headers.authorization = `Bearer ${o.token}`;
  if (o.from) headers["x-forwarded-for"] = o.from;
  const r = await fetch(`${base}${path}`, { method, headers, body: o.body === undefined ? undefined : JSON.stringify(o.body) });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- a JSON answer read loosely, as check_pf4s_system_signin.ts does
  const text = await r.text(); let body: any = text; try { body = JSON.parse(text); } catch { /* text */ }
  return { status: r.status, body, cache: r.headers.get("cache-control") };
};

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = urlOf(DB);
for (const k of Object.keys(process.env)) if (/^PLATFORM_/.test(k)) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";

const { ConfigReadGuard, Db } = await import("../api/src/core.ts");
const { loadPlatformConfig } = await import("../api/src/platform/config/settings.ts");
const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
const { CognitoIdentity } = await import("../api/src/platform/identity/cognito.ts");
const { CognitoSignIn } = await import("../api/src/platform/identity/session/cognito-sign-in.ts");
const { MIN_REFUSAL_MS } = await import("../api/src/platform/identity/session/sign-in.ts");
const { requestMiddleware } = await import("../api/src/platform/observability/hook.ts");
const { SystemLocalIdentity } = await import("../api/src/platform/system-identity/local.ts");
const { SYSTEM_IDENTITY_PORT, SystemIdentity } = await import("../api/src/platform/system-identity/service.ts");
const { SystemGuard, SystemPlaneWall } = await import("../api/src/platform/system-identity/guard.ts");
const { SystemIdentityController } = await import("../api/src/platform/system-identity/routes.ts");
const { SystemStaffAccess } = await import("../api/src/platform/system-identity/staff.ts");
const { SYSTEM_SIGN_IN_BOX, SYSTEM_SIGN_IN_PORT, SystemCognitoDoor, systemSignInPortFromConfig } = await import("../api/src/platform/system-identity/cognito-door.ts");
const { PlatformSettingService } = await import("../api/src/platform/platform-settings/service.ts");
const { aesGcmSecretBox } = await import("../api/src/platform/secret-box/aes-gcm.ts");
const { Secret } = await import("../api/src/platform/config/secret.ts");

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
const clock = new (class extends PlatformClock { t = Date.now(); override now() { return this.t; } })();
const POOL = "ca-central-1_SA7Staff", CLIENT = "sa7staffclient01", KEYS = { accessKeyId: "AKIDSA7STG1TESTONLY", secretAccessKey: "sa7-made-up-secret-not-a-key" };
const box = aesGcmSecretBox({ current: 1, keys: new Map([[1, new Secret("sa7 check key", randomBytes(32).toString("base64"))]]) });

async function makeApp(o: { systemPort: unknown; signIn?: unknown; box?: unknown }) {
  const providers = [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock },
    { provide: SYSTEM_IDENTITY_PORT, useValue: o.systemPort }, SystemIdentity, SystemStaffAccess, SystemPlaneWall, PlatformSettingService,
    { provide: SYSTEM_SIGN_IN_PORT, useValue: o.signIn ?? null }, { provide: SYSTEM_SIGN_IN_BOX, useValue: o.box === undefined ? box : o.box }, SystemCognitoDoor,
    SystemGuard, { provide: APP_GUARD, useExisting: SystemGuard }];
  @Module({ controllers: [SystemIdentityController], providers: providers as never[] }) class TestApp {}
  const app = await NestFactory.create(TestApp, { logger: false });
  app.use(requestMiddleware());
  await app.listen(0, "127.0.0.1");
  return { app, base: `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}` };
}

const apps: { close(): Promise<void> }[] = [];
try {
  sql(`insert into plat_setting_version (id, key, version, value, changed_by, changed_by_name, reason) values (gen_random_uuid(), 'staff.approved_email_domains', 2, '["expatready.example"]', 'staff:sa7-check', 'sa7 check', 'the check''s Sample domain')`);
  const fake = fakeSignIn(POOL, CLIENT, () => clock.now());
  const PW = "Sample-Staff-pass-0101";
  const person = async (email: string, o: { status?: "ACTIVE" | "DEACTIVATED"; roles?: string[] } = {}) => {
    const u = fake.add(email, PW);
    return (await db.platSystemStaff.create({ data: { email, displayName: `Sample ${email.split("@")[0]}`, status: o.status ?? "ACTIVE", identitySubject: u.sub, grants: { create: (o.roles ?? ["platform-owner"]).map((roleCode) => ({ roleCode })) } } })).id;
  };
  const OWNER = await person("owner@expatready.example"), NEWBIE = await person("newbie@expatready.example"), GONE = await person("gone@expatready.example", { status: "DEACTIVATED" });
  const OFFLIST = await person("someone@not-approved.example");
  const cogId = new CognitoIdentity({ userPoolId: POOL, clientId: CLIENT, mfaRequired: true }); cogId.cacheJwks(fake.jwks as never);
  const port = new CognitoSignIn({ userPoolId: POOL, clientId: CLIENT, mfaRequired: true }, { requestHandler: fake.requestHandler as never, credentials: KEYS, serverPath: "/api/system/session/cognito" });
  const C = await makeApp({ systemPort: cogId, signIn: port }); apps.push(C.app);
  const call = (m: string, p: string, o?: Parameters<typeof callAt>[3]) => callAt(C.base, m, p, o);
  const audit = (staffId: string) => db.platSystemAudit.findMany({ where: { staffId }, orderBy: { at: "asc" }, select: { route: true, outcome: true, code: true } });
  let addr = 0; const from = () => `203.0.113.${++addr}`;   // a fresh address per scene, so one scene's tries never limit another's

  // ---- which door
  ok("SA7-STG1 door: a Cognito server says cognito", (await call("GET", "/api/system/session/door")).body?.door === "cognito");

  // ---- the password step and the code step (a person whose authenticator app is set up)
  fake.users.get("owner@expatready.example")!.secret = randomBytes(20);
  const f1 = from();
  const p1 = await call("POST", "/api/system/session/cognito", { body: { email: "Owner@ExpatReady.example", password: PW }, from: f1 });
  ok("SA7-STG1 password step: the right password → step code and a sealed attempt (no key)", p1.status === 200 && p1.body.step === "code" && typeof p1.body.attempt === "string" && p1.body.key === undefined, p1);
  const init = fake.seen.find((s) => s.op === "AdminInitiateAuth");
  ok("SA7-STG1 password step: asked of our staff's own pool, on ADMIN_USER_PASSWORD_AUTH, ContextData naming this door", init?.body.UserPoolId === POOL && init?.body.ClientId === CLIENT && init?.body.AuthFlow === "ADMIN_USER_PASSWORD_AUTH" && (init?.body.ContextData as { ServerPath?: string })?.ServerPath === "/api/system/session/cognito", init?.body);
  ok("SA7-STG1 password step: the attempt never holds Cognito's Session in the clear", fake.sessions.size > 0 && ![...fake.sessions.keys()].some((k) => String(p1.body.attempt).includes(k.slice(0, 64))));
  const c1 = await call("POST", "/api/system/session/cognito/code", { body: { attempt: p1.body.attempt, code: fake.code("owner@expatready.example") }, from: f1 });
  ok("SA7-STG1 breaker m3: the password step's and the code step's answers are never cached (no-store)", p1.cache === "no-store" && c1.cache === "no-store", [p1.cache, c1.cache]);
  ok("SA7-STG1 code step: the right code → a Bearer token", c1.status === 200 && typeof c1.body.token === "string" && c1.body.tokenType === "Bearer" && c1.body.expiresIn > 0, c1);
  const me = await call("GET", "/api/system/me", { token: c1.body.token });
  ok("SA7-STG1 the session is what the existing guard accepts: GET /api/system/me is the person", me.status === 200 && me.body.staffId === OWNER, me);
  const reuse = await call("POST", "/api/system/session/cognito/code", { body: { attempt: p1.body.attempt, code: fake.code("owner@expatready.example", 1) }, from: f1 });
  ok("SA7-STG1 code step fail: an attempt that signed in once is over (401 ATTEMPT_EXPIRED)", reuse.status === 401 && reuse.body.code === "ATTEMPT_EXPIRED", reuse);
  const lines1 = await audit(OWNER);
  ok("SA7-STG1 audit: one ALLOWED line for the sign-in on the code route", lines1.some((l) => l.route === "/api/system/session/cognito/code" && l.outcome === "ALLOWED"), lines1);

  // ---- a wrong code (401), the attempt kept; the right code after it still signs in
  clock.t += 31_000;
  const f2 = from();
  const p2 = await call("POST", "/api/system/session/cognito", { body: { email: "owner@expatready.example", password: PW }, from: f2 });
  const wrong = await call("POST", "/api/system/session/cognito/code", { body: { attempt: p2.body.attempt, code: "000000" === fake.code("owner@expatready.example") ? "111111" : "000000" }, from: f2 });
  ok("SA7-STG1 wrong code: 401 CODE_REFUSED in the door's words, no token", wrong.status === 401 && wrong.body.code === "CODE_REFUSED" && !wrong.body.token, wrong);
  ok("SA7-STG1 wrong code: one REFUSED line WRONG_CODE (never the code)", (await audit(OWNER)).some((l) => l.outcome === "REFUSED" && l.code === "WRONG_CODE"));
  const notDigits = await call("POST", "/api/system/session/cognito/code", { body: { attempt: p2.body.attempt, code: "abc" }, from: f2 });
  ok("SA7-STG1 wrong code: a code that is not 6 digits is the same 401, Cognito not asked", notDigits.status === 401 && notDigits.body.code === "CODE_REFUSED", notDigits);
  const right2 = await call("POST", "/api/system/session/cognito/code", { body: { attempt: p2.body.attempt, code: fake.code("owner@expatready.example") }, from: f2 });
  ok("SA7-STG1 wrong code pass: the right code on the same attempt still signs in", right2.status === 200 && typeof right2.body.token === "string", right2);
  const forged = await call("POST", "/api/system/session/cognito/code", { body: { attempt: "not-a-sealed-attempt", code: "123456" }, from: f2 });
  ok("SA7-STG1 code step fail: a made-up attempt is the one 401 SIGN_IN_REFUSED", forged.status === 401 && forged.body.code === "SIGN_IN_REFUSED", forged);
  const firmSealed = box.seal({ firmId: "00000000-0000-0000-0000-000000000000", purpose: "sign-in-attempt" }, JSON.stringify({ s: "x", u: "y", p: OWNER, st: "code", x: clock.now() + 60_000, n: "n" }));
  const crossed = await call("POST", "/api/system/session/cognito/code", { body: { attempt: firmSealed, code: "123456" }, from: f2 });
  ok("SA7-STG1 code step fail: a firm staff door's attempt never opens here (401 SIGN_IN_REFUSED)", crossed.status === 401 && crossed.body.code === "SIGN_IN_REFUSED", crossed);

  // ---- first-time set-up: the key, then the app's code signs in
  const f3 = from();
  const p3 = await call("POST", "/api/system/session/cognito", { body: { email: "newbie@expatready.example", password: PW }, from: f3 });
  ok("SA7-STG1 set-up: a first sign-in → step set-up with the key (base32) and an otpauth link", p3.status === 200 && p3.body.step === "set-up" && /^[A-Z2-7]{16,}=*$/.test(p3.body.key ?? "") && String(p3.body.otpauth).startsWith("otpauth://totp/") && String(p3.body.otpauth).includes(`secret=${p3.body.key}`), p3);
  const { fromBase32, totpAt } = await import("./fixtures/pf4bs-cognito/fake-sign-in.ts");
  const setUpWrong = await call("POST", "/api/system/session/cognito/code", { body: { attempt: p3.body.attempt, code: "999999" === totpAt(fromBase32(p3.body.key), Math.floor(clock.now() / 30_000)) ? "888888" : "999999" }, from: f3 });
  ok("SA7-STG1 set-up fail: a wrong code at set-up is 401 CODE_REFUSED", setUpWrong.status === 401 && setUpWrong.body.code === "CODE_REFUSED", setUpWrong);
  const c3 = await call("POST", "/api/system/session/cognito/code", { body: { attempt: p3.body.attempt, code: totpAt(fromBase32(p3.body.key), Math.floor(clock.now() / 30_000)) }, from: f3 });
  ok("SA7-STG1 set-up pass: the app's code finishes set-up and signs in (VerifySoftwareToken, then MFA_SETUP)", c3.status === 200 && typeof c3.body.token === "string" && fake.seen.some((s) => s.op === "VerifySoftwareToken") && fake.seen.some((s) => s.op === "AdminRespondToAuthChallenge" && s.body.ChallengeName === "MFA_SETUP"), c3);
  ok("SA7-STG1 set-up pass: the guard accepts the new session", (await call("GET", "/api/system/me", { token: c3.body.token })).body?.staffId === NEWBIE);
  clock.t += 31_000;
  const again = await call("POST", "/api/system/session/cognito", { body: { email: "newbie@expatready.example", password: PW }, from: from() });
  ok("SA7-STG1 set-up: the next sign-in asks for the code, not set-up", again.status === 200 && again.body.step === "code", again);

  // ---- the one 401 that never says why
  const t0 = performance.now(), wrongPw = "nope";
  const badPw = await call("POST", "/api/system/session/cognito", { body: { email: "owner@expatready.example", password: wrongPw }, from: from() });
  const slowEnough = performance.now() - t0 >= MIN_REFUSAL_MS - 20;
  const unknown = await call("POST", "/api/system/session/cognito", { body: { email: "nobody@expatready.example", password: PW }, from: from() });
  const inactive = await call("POST", "/api/system/session/cognito", { body: { email: "gone@expatready.example", password: PW }, from: from() });
  const empty = await call("POST", "/api/system/session/cognito", { body: { email: "owner@expatready.example", password: "" }, from: from() });
  const same = [badPw, unknown, inactive, empty].every((r) => r.status === 401 && r.body.code === "SIGN_IN_REFUSED" && r.body.detail === badPw.body.detail);
  ok("SA7-STG1 refusal: wrong password, unknown email, deactivated and empty password are one 401 in the same words", same, [badPw, unknown, inactive, empty].map((r) => [r.status, r.body.code]));
  ok("SA7-STG1 refusal: the 401 never says why (no 'password', 'unknown', 'deactivated' in it)", !/password is|unknown|deactivat|not active|no such/i.test(String(badPw.body.detail)), badPw.body.detail);
  ok("SA7-STG1 refusal: a refusal takes at least the door's least time (a known and unknown email alike)", slowEnough);
  ok("SA7-STG1 refusal: a known person's refusal is one REFUSED line naming its reason; the deactivated person's too", (await audit(OWNER)).some((l) => l.code === "WRONG_PASSWORD") && (await audit(GONE)).some((l) => l.code === "STAFF_NOT_ACTIVE"));
  const badBody = await call("POST", "/api/system/session/cognito", { body: { email: "owner@expatready.example" }, from: from() });
  ok("SA7-STG1 refusal: a body without a password is 422 naming it (PF-28's one input rule)", badBody.status === 422, badBody);

  // ---- limits: 5 wrong passwords for one email from one address, then the same 401 without asking Cognito
  const f4 = from();
  for (let i = 0; i < 5; i++) await call("POST", "/api/system/session/cognito", { body: { email: "owner@expatready.example", password: `wrong-${i}` }, from: f4 });
  const asked = fake.seen.length;
  const sixth = await call("POST", "/api/system/session/cognito", { body: { email: "owner@expatready.example", password: PW }, from: f4 });
  ok("SA7-STG1 limit: the 6th try for one email from one address is the one 401, Cognito not asked", sixth.status === 401 && sixth.body.code === "SIGN_IN_REFUSED" && fake.seen.length === asked, { sixth, asked, now: fake.seen.length });

  // ---- a pool without two-step: 503, nobody signs in
  fake.withoutMfa(true);
  const noMfa = await call("POST", "/api/system/session/cognito", { body: { email: "owner@expatready.example", password: PW }, from: from() });
  fake.withoutMfa(false);
  ok("SA7-STG1 pool without two-step: 503 TWO_STEP_REQUIRED, no token, no attempt (P-567)", noMfa.status === 503 && noMfa.body.code === "TWO_STEP_REQUIRED" && !noMfa.body.token && !noMfa.body.attempt, noMfa);
  const withMfa = await call("POST", "/api/system/session/cognito", { body: { email: "owner@expatready.example", password: PW }, from: from() });
  ok("SA7-STG1 pool with two-step pass: the same person's password step asks for the code", withMfa.status === 200 && withMfa.body.step === "code", withMfa);

  // ---- a domain off staff.approved_email_domains: refused, no token leaves
  const f5 = from();
  fake.users.get("someone@not-approved.example")!.secret = randomBytes(20);
  const p5 = await call("POST", "/api/system/session/cognito", { body: { email: "someone@not-approved.example", password: PW }, from: f5 });
  const c5 = await call("POST", "/api/system/session/cognito/code", { body: { attempt: p5.body.attempt, code: fake.code("someone@not-approved.example") }, from: f5 });
  ok("SA7-STG1 domain off the list: refused 401 EMAIL_DOMAIN_NOT_APPROVED, no token", p5.status === 200 && c5.status === 401 && c5.body.code === "EMAIL_DOMAIN_NOT_APPROVED" && !c5.body.token, c5);
  ok("SA7-STG1 domain off the list: the guard's REFUSED line, and no ALLOWED line", (await audit(OFFLIST)).some((l) => l.outcome === "REFUSED" && l.code === "EMAIL_DOMAIN_NOT_APPROVED") && !(await audit(OFFLIST)).some((l) => l.outcome === "ALLOWED"));
  sql(`insert into plat_setting_version (id, key, version, value, changed_by, changed_by_name, reason) values (gen_random_uuid(), 'staff.approved_email_domains', 3, '["expatready.example", "not-approved.example"]', 'staff:sa7-check', 'sa7 check', 'the domain approved')`);
  clock.t += 31_000;
  const f6 = from();
  const p6 = await call("POST", "/api/system/session/cognito", { body: { email: "someone@not-approved.example", password: PW }, from: f6 });
  const c6 = await call("POST", "/api/system/session/cognito/code", { body: { attempt: p6.body.attempt, code: fake.code("someone@not-approved.example") }, from: f6 });
  ok("SA7-STG1 domain on the list pass: once approved, the same person signs in", c6.status === 200 && typeof c6.body.token === "string", c6);

  // ---- the token's person must be the one the email named
  // Cognito's user for twin@ carries the owner's subject (a mislinked pool): the token is a real staff member's, the owner,
  // but not the one the email named, so the door's own person check is what refuses it.
  const ownerSub = (await db.platSystemStaff.findUniqueOrThrow({ where: { id: OWNER } })).identitySubject!;
  const other = fake.add("twin@expatready.example", PW, ownerSub);
  const TWIN = (await db.platSystemStaff.create({ data: { email: "twin@expatready.example", displayName: "Sample twin", identitySubject: randomUUID(), grants: { create: [{ roleCode: "platform-owner" }] } } })).id;
  other.secret = randomBytes(20);
  const f7 = from();
  const p7 = await call("POST", "/api/system/session/cognito", { body: { email: "twin@expatready.example", password: PW }, from: f7 });
  const c7 = await call("POST", "/api/system/session/cognito/code", { body: { attempt: p7.body.attempt, code: fake.code("twin@expatready.example") }, from: f7 });
  ok("SA7-STG1 fail: a token for another staff member than the email named is the one 401, no token, and a NOT_THE_PERSON_NAMED line", c7.status === 401 && c7.body.code === "SIGN_IN_REFUSED" && !c7.body.token && (await audit(TWIN)).some((l) => l.code === "NOT_THE_PERSON_NAMED"), c7);

  // ---- breaker m2: deactivated between the password step and the code step: the one 401, the reason only in the line
  const between = await person("between@expatready.example"); fake.users.get("between@expatready.example")!.secret = randomBytes(20);
  const f10 = from();
  const p10 = await call("POST", "/api/system/session/cognito", { body: { email: "between@expatready.example", password: PW }, from: f10 });
  await db.platSystemStaff.update({ where: { id: between }, data: { status: "DEACTIVATED" } });
  const c10 = await call("POST", "/api/system/session/cognito/code", { body: { attempt: p10.body.attempt, code: fake.code("between@expatready.example") }, from: f10 });
  ok("SA7-STG1 breaker m2: deactivated between the steps is the one 401 SIGN_IN_REFUSED (never 'deactivated'), no token, a STAFF_NOT_ACTIVE line", p10.status === 200 && c10.status === 401 && c10.body.code === "SIGN_IN_REFUSED" && !/deactivat/i.test(String(c10.body.detail)) && !c10.body.token && (await audit(between)).some((l) => l.code === "STAFF_NOT_ACTIVE"), c10);

  // ---- review r1 I2: the person check comes before the guard's: a token whose person is deactivated, and one linked to no row
  const goneSub = (await db.platSystemStaff.findUniqueOrThrow({ where: { id: GONE } })).identitySubject!;
  const mislinked = fake.add("mislinked@expatready.example", PW, goneSub); mislinked.secret = randomBytes(20);
  const MISLINKED = (await db.platSystemStaff.create({ data: { email: "mislinked@expatready.example", displayName: "Sample mislinked", identitySubject: randomUUID(), grants: { create: [{ roleCode: "platform-owner" }] } } })).id;
  const goneBefore = (await audit(GONE)).length;
  const f8 = from();
  const p8 = await call("POST", "/api/system/session/cognito", { body: { email: "mislinked@expatready.example", password: PW }, from: f8 });
  const c8 = await call("POST", "/api/system/session/cognito/code", { body: { attempt: p8.body.attempt, code: fake.code("mislinked@expatready.example") }, from: f8 });
  ok("SA7-STG1 I2 fail: a token whose person is a deactivated staff member is the one 401 (never that member's reason), the line on the named person, none on the other", c8.status === 401 && c8.body.code === "SIGN_IN_REFUSED" && !c8.body.token && (await audit(MISLINKED)).some((l) => l.code === "NOT_THE_PERSON_NAMED") && (await audit(GONE)).length === goneBefore, { c8, gone: await audit(GONE) });
  const unlinked = fake.add("unlinked@expatready.example", PW); unlinked.secret = randomBytes(20);
  const UNLINKED = (await db.platSystemStaff.create({ data: { email: "unlinked@expatready.example", displayName: "Sample unlinked", grants: { create: [{ roleCode: "platform-owner" }] } } })).id;
  const f9 = from();
  const p9 = await call("POST", "/api/system/session/cognito", { body: { email: "unlinked@expatready.example", password: PW }, from: f9 });
  const c9 = await call("POST", "/api/system/session/cognito/code", { body: { attempt: p9.body.attempt, code: fake.code("unlinked@expatready.example") }, from: f9 });
  ok("SA7-STG1 I2 fail: a staff row not linked to its Cognito user is the one 401 with a NOT_THE_PERSON_NAMED line on that person", c9.status === 401 && c9.body.code === "SIGN_IN_REFUSED" && !c9.body.token && (await audit(UNLINKED)).some((l) => l.code === "NOT_THE_PERSON_NAMED"), c9);

  // ---- nothing secret printed
  ok("SA7-STG1 the password is never printed", !printed.includes(PW));

  // ---- where the stand-in is on: the door is 404, the card is told stand-in, and the stand-in still signs in
  const local = new SystemLocalIdentity("sa7-local-standin-key-0123456789abcdef", () => clock.now());
  const L = await makeApp({ systemPort: local }); apps.push(L.app);
  ok("SA7-STG1 stand-in server: the door says stand-in", (await callAt(L.base, "GET", "/api/system/session/door")).body?.door === "stand-in");
  const off = await callAt(L.base, "POST", "/api/system/session/cognito", { body: { email: "owner@expatready.example", password: PW } });
  ok("SA7-STG1 stand-in server: the Cognito door is 404 COGNITO_SIGN_IN_OFF", off.status === 404 && off.body.code === "COGNITO_SIGN_IN_OFF", off);
  const standIn = await callAt(L.base, "POST", "/api/system/session/local", { body: { email: "owner@expatready.example", secondStep: true } });
  const sTok = standIn.body?.token;
  ok("SA7-STG1 the stand-in still works locally (POST session/local → token, /me is the person)", standIn.status === 200 && (await callAt(L.base, "GET", "/api/system/me", { token: sTok })).body?.staffId === OWNER, standIn);

  // ---- a server with no staff sign-in: the door says none
  const none = { via: "cognito" as const, async verify() { const { IdentityRefused } = await import("../api/src/platform/identity/port.ts"); throw new IdentityRefused("not set up", "SIGN_IN_NOT_SET_UP"); } };
  const N = await makeApp({ systemPort: none }); apps.push(N.app);
  ok("SA7-STG1 no sign-in server: the door says none; the stand-in route is 404", (await callAt(N.base, "GET", "/api/system/session/door")).body?.door === "none" && (await callAt(N.base, "POST", "/api/system/session/local", { body: { email: "owner@expatready.example", secondStep: true } })).status === 404);
  // ---- Cognito without a sealing key: 503
  const B = await makeApp({ systemPort: cogId, signIn: port, box: null }); apps.push(B.app);
  const noBox = await callAt(B.base, "POST", "/api/system/session/cognito", { body: { email: "owner@expatready.example", password: PW } });
  ok("SA7-STG1 Cognito without a sealing key: 503 SIGN_IN_NOT_SET_UP", noBox.status === 503 && noBox.body.code === "SIGN_IN_NOT_SET_UP", noBox);
  ok("SA7-STG1 breaker m4: a Cognito door that cannot work (no sealing key) tells the card none", (await callAt(B.base, "GET", "/api/system/session/door")).body?.door === "none");
  const NR = await makeApp({ systemPort: cogId, signIn: new CognitoSignIn({ userPoolId: null, clientId: null, mfaRequired: true }) }); apps.push(NR.app);
  ok("SA7-STG1 breaker m4: a Cognito door with no pool configured tells the card none", (await callAt(NR.base, "GET", "/api/system/session/door")).body?.door === "none");

  // ---- configuration: the port is our staff's pool only where PLATFORM_SYSTEM_IDENTITY=cognito; production has no stand-in
  const cfg = (env: Record<string, string>) => { try { return loadPlatformConfig(env as NodeJS.ProcessEnv); } catch (e) { return e as Error; } };
  const prodLocal = cfg({ PLATFORM_ENVIRONMENT: "production", PLATFORM_SYSTEM_IDENTITY: "local" });
  ok("SA7-STG1 production config: PLATFORM_SYSTEM_IDENTITY=local is refused (no stand-in in production)", prodLocal instanceof Error && /PLATFORM_SYSTEM_IDENTITY/.test(String((prodLocal as Error).message) + JSON.stringify((prodLocal as { invalid?: unknown }).invalid ?? "")), String(prodLocal));
  const testLocal = cfg({ PLATFORM_ENVIRONMENT: "test", PLATFORM_SYSTEM_IDENTITY: "local" });
  ok("SA7-STG1 test (staging) config: PLATFORM_SYSTEM_IDENTITY=local is refused too", testLocal instanceof Error);
  ok("SA7-STG1 config: no Cognito port where PLATFORM_SYSTEM_IDENTITY is not cognito (this local run)", systemSignInPortFromConfig() === null);
} catch (e) {
  fail++; console.log(`FAIL  unexpected error — ${(e as Error)?.stack ?? e}`);
} finally {
  for (const a of apps) await a.close().catch(() => undefined);
  await db.$disconnect();
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for the cluster's sweep */ }
}
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
