// PF-4br part 1 (R1.5; AG-1-56 as AG1-D20 (2) rules it, AG-1-55, AG-1-41, AG-1-67): staff stay signed in through an
// HttpOnly refresh cookie and sign in again only after 28 days unused. Every "Done when" line of part 1 with a pass and a
// fail, on a fake clock, on both adapters: the local stand-in, and Cognito on the recorded fake
// (tests/fixtures/pf4bs-cognito, REFRESH_TOKEN_AUTH and AdminUserGlobalSignOut), our guard verifying its tokens. A scratch
// database and a Nest app of PF-4's and PF-4b's classes. No network, no model call, US$0.
//   tsx studio/tests/check_pf4br_refresh.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, NestFactory } from "@nestjs/core";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { Readable } from "node:stream";
import { fakeMail } from "../ports/mail.ts";
import { FetchError } from "aws-jwt-verify/error";
import { fakeSignIn, fromBase32, totpAt } from "./fixtures/pf4bs-cognito/fake-sign-in.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_pf4br_scratch_${process.pid}`;
const urlOf = (db: string) => `postgresql://xr_studio@127.0.0.1:54329/${db}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };
let printed = "";   // everything this process prints, scanned for refresh tokens
for (const s of [process.stdout, process.stderr]) { const w = s.write.bind(s); s.write = ((chunk: unknown, ...a: unknown[]) => { printed += String(chunk); return (w as (...x: unknown[]) => boolean)(chunk, ...a); }) as typeof s.write; }

type Body = { [k: string]: unknown; token?: string; tokenType?: string; expiresIn?: number; key?: string; attempt?: string; step?: string; code?: string; detail?: string; staffId?: string };
type Res = { status: number; body: Body; cookies: string[] };
type Opts = { token?: string; body?: unknown; cookie?: string | null; rawCookie?: string; xrw?: boolean };
const answers: string[] = [];   // every answer body, scanned for refresh tokens
const callAt = async (base: string, method: string, path: string, o: Opts = {}): Promise<Res> => {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (o.token) headers.authorization = `Bearer ${o.token}`;
  if (o.cookie) headers.cookie = `other=1; xr_staff_refresh=${o.cookie}`;
  if (o.rawCookie) headers.cookie = o.rawCookie;
  if (o.xrw) headers["x-requested-with"] = "XMLHttpRequest";
  headers["x-forwarded-for"] = `203.0.113.${(answers.length % 250) + 1}`;
  const r = await fetch(`${base}${path}`, { method, headers, body: o.body === undefined ? undefined : JSON.stringify(o.body) });
  const text = await r.text(); answers.push(text);
  let body: Body = { text }; try { body = JSON.parse(text) as Body; } catch { /* text */ }
  return { status: r.status, body, cookies: r.headers.getSetCookie() };
};
/** The refresh cookie a response sets: its value and attributes, or null. */
const cookieIn = (r: Res) => {
  const c = r.cookies.find((x) => x.startsWith("xr_staff_refresh=")); if (!c) return null;
  const [pair, ...attrs] = c.split(";").map((x) => x.trim());
  return { value: pair.slice("xr_staff_refresh=".length), attrs: attrs.map((a) => a.toLowerCase()), raw: c };
};

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [urlOf(DB), "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = urlOf(DB);
for (const k of ["PLATFORM_IDENTITY", "PLATFORM_ENVIRONMENT", "PLATFORM_SAMPLE_SEED", "PLATFORM_LOCAL_SECRET"]) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";

const { ConfigReadGuard, Db } = await import("../api/src/core.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
const { LocalIdentity } = await import("../api/src/platform/identity/local.ts");
const { IDENTITY_PORT, PlatformIdentity } = await import("../api/src/platform/identity/service.ts");
const { PlatformGuard } = await import("../api/src/platform/identity/guard.ts");
const { PlatformIdentityController } = await import("../api/src/platform/identity/routes.ts");
const { IDENTITY_ADMIN_PORT, LocalIdentityAdmin, CognitoIdentityAdmin } = await import("../api/src/platform/identity/session/provider.ts");
const { MAIL_PORT } = await import("../api/src/platform/identity/session/mail.ts");
const { PlatformSession } = await import("../api/src/platform/identity/session/service.ts");
const { PlatformSessionController, PlatformSignInController } = await import("../api/src/platform/identity/session/routes.ts");
const SI = await import("../api/src/platform/identity/session/sign-in.ts");
const RF = await import("../api/src/platform/identity/session/refresh.ts");
const { Secret } = await import("../api/src/platform/config/secret.ts");
const { aesGcmSecretBox } = await import("../api/src/platform/secret-box/aes-gcm.ts");
const { CognitoSignIn } = await import("../api/src/platform/identity/session/cognito-sign-in.ts");
const { CognitoIdentity } = await import("../api/src/platform/identity/cognito.ts");
const feature = (await import("../api/src/features/platform-staff-read.ts")).default;

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
const clock = new (class extends PlatformClock { t = Date.now(); override now() { return this.t; } })();
const DAY = 24 * 60 * 60_000, HOUR = 60 * 60_000;
const box = aesGcmSecretBox({ current: 1, keys: new Map([[1, new Secret("test ring", randomBytes(32).toString("base64"))]]) });
const POOL = "ca-central-1_PF4brTest", CLIENT = "pf4brclient0123456789", KEYS = { accessKeyId: "AKIDPF4BRTESTONLY", secretAccessKey: "pf4br-made-up-secret-not-a-key" };
const NIL = "00000000-0000-0000-0000-000000000000";
const LOCAL_PW = SI.LOCAL_SAMPLE_PASSWORD;   // the stand-in's Sample password
const COG_PW = `Cognito-${randomBytes(9).toString("base64url")}`;   // made here: never a password in a file

const appOf = async (signIn: unknown, identity: unknown, admin: unknown) => {
  const providers = [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: identity }, PlatformIdentity, PlatformGuard, { provide: APP_GUARD, useExisting: PlatformGuard },
    { provide: IDENTITY_ADMIN_PORT, useValue: admin }, { provide: MAIL_PORT, useValue: fakeMail() }, PlatformSession,
    { provide: SI.SIGN_IN_PORT, useValue: signIn }, { provide: SI.SIGN_IN_BOX, useValue: box }, SI.SignInDoor, RF.StaffRefresh];
  @Module({ controllers: [PlatformIdentityController, PlatformSessionController, PlatformSignInController] as never[], providers: providers as never[] }) class TestApp {}
  const nest = await NestFactory.create(TestApp, { logger: false }); await nest.listen(0, "127.0.0.1");
  return { nest, base: `http://127.0.0.1:${(nest.getHttpServer().address() as { port: number }).port}` };
};

const apps: { close(): Promise<void> }[] = [];
try {
  await seedSampleFirms(db);
  ok("setup: the feature registers StaffRefresh (the refresh door)", (feature.providers as unknown[]).includes(RF.StaffRefresh));
  const firm = sql(`select id from platform_firm where key = 'sample-firm'`);
  /** A fresh Case Officer in the Sample firm (each destructive check gets its own person). */
  const person = (tag: string) => {
    const email = `pf4br.${tag.toLowerCase()}.${randomBytes(3).toString("hex")}@example.com`;
    const id = sql(`insert into platform_staff (id, firm_id, email, display_name, updated_at) values (gen_random_uuid(), '${firm}', '${email}', 'Refresh ${tag}', now()) returning id`).split("\n")[0];
    sql(`insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), '${firm}', '${id}', 'CASE_OFFICER', 'seed')`);
    return { id, email };
  };
  const lastSignIn = (id: string) => sql(`select coalesce(extract(epoch from last_sign_in_at)::text, '') from platform_staff where id = '${id}'`);
  const signInLines = (id: string) => Number(sql(`select count(*) from audit_event where action = 'platform.staff.sign_in' and detail->>'staffId' = '${id}'`));

  type Adapter = { name: string; base: string; signIn(p: { id: string; email: string }): Promise<Res>; fake?: ReturnType<typeof fakeSignIn> };

  // ------------------------------------------------------------------------------------------------- the two adapters
  const localId = new LocalIdentity("pf4br-check-signing-key-0123456789abcdef", () => clock.now());
  const localPort = new SI.LocalSignIn(randomBytes(32), () => clock.now());
  const localAdmin = new LocalIdentityAdmin(() => clock.now());
  const L = await appOf(localPort, localId, localAdmin); apps.push(L.nest);
  const localA: Adapter = { name: "local", base: L.base, async signIn(p) {
    clock.t += 31_000;
    const a = await callAt(L.base, "POST", "/api/platform/session/sign-in", { body: { email: p.email, password: LOCAL_PW } });
    return callAt(L.base, "POST", "/api/platform/session/sign-in/code", { body: { attempt: a.body.attempt, code: SI.totp(localPort.secretOf(p.id), Math.floor(clock.now() / 30_000)) } });
  } };

  const fake = fakeSignIn(POOL, CLIENT, () => clock.now());
  const cogId = new CognitoIdentity({ userPoolId: POOL, clientId: CLIENT, mfaRequired: true }); cogId.cacheJwks(fake.jwks as never);
  const cogPort = new CognitoSignIn({ userPoolId: POOL, clientId: CLIENT, mfaRequired: true }, { requestHandler: fake.requestHandler as never, credentials: KEYS });
  // The two-step reset's two admin calls, which the sign-in fake does not keep, answer in PF-4bc's recorded shapes
  // (tests/fixtures/pf4bc-cognito/fake-cognito.ts: AdminGetUserAuthFactors, AdminSetUserMFAPreference); the rest goes to it.
  const recorded = (body: unknown) => ({ response: { statusCode: 200, headers: { "content-type": "application/x-amz-json-1.1", "x-amzn-requestid": "pf4br-recorded-0001" }, body: Readable.from([Buffer.from(JSON.stringify(body))]) } });
  type Req = { headers: Record<string, string>; body?: unknown };
  const adminHandler = { ...fake.requestHandler, async handle(req: Req, o?: { abortSignal?: AbortSignal }) {
    const op = String(req.headers["x-amz-target"] ?? req.headers["X-Amz-Target"] ?? "").split(".")[1] ?? "";
    const raw = typeof req.body === "string" ? req.body : req.body ? new TextDecoder().decode(req.body as Uint8Array) : "{}";
    if (op === "AdminGetUserAuthFactors") return recorded({ Username: JSON.parse(raw).Username, UserMFASettingList: ["SOFTWARE_TOKEN_MFA"], PreferredMfaSetting: "SOFTWARE_TOKEN_MFA", ConfiguredUserAuthFactors: ["PASSWORD", "SOFTWARE_TOKEN"] });
    if (op === "AdminSetUserMFAPreference") return recorded({});
    return fake.requestHandler.handle(req as never, o);
  } };
  const cogAdmin = new CognitoIdentityAdmin({ userPoolId: POOL, clientId: CLIENT, mfaRequired: true }, { requestHandler: adminHandler as never, credentials: KEYS, now: () => clock.now(), box });
  const C = await appOf(cogPort, cogId, cogAdmin); apps.push(C.nest);
  const keys = new Map<string, string>();   // email → the authenticator key Cognito gave at set-up
  const cogA: Adapter = { name: "Cognito", base: C.base, fake, async signIn(p) {
    clock.t += 31_000;
    if (!fake.users.has(p.email)) { const u = fake.add(p.email, COG_PW); sql(`update platform_staff set identity_subject = '${u.sub}' where id = '${p.id}'`); }
    const a = await callAt(C.base, "POST", "/api/platform/session/sign-in", { body: { email: p.email, password: COG_PW } });
    if (a.body.key) keys.set(p.email, a.body.key);   // kept for a reader of the check
    const code = a.body.step === "set-up" ? totpAt(fromBase32(String(a.body.key)), Math.floor(clock.now() / 30_000)) : fake.code(p.email);
    return callAt(C.base, "POST", "/api/platform/session/sign-in/code", { body: { attempt: a.body.attempt, code } });
  } };

  // A fresh Owner's token (its hour has not run out on the fake clock) on each app, for the admin doors (two-step reset, deactivation, sign-out everywhere).
  // On the stand-in through its local door; on Cognito the Sample Owner (user-R) signs in through the Cognito doors.
  const R = { id: sql(`select id from platform_staff where actor_id = 'user-R'`), email: sql(`select email from platform_staff where actor_id = 'user-R'`) };
  const ownerToken = async (base: string) => base === L.base
    ? (await callAt(base, "POST", "/api/platform/session/local", { body: { firmKey: "sample-firm", actorId: "user-R", secondStep: true } })).body.token as string
    : (await cogA.signIn(R)).body.token as string;

  for (const A of [localA, cogA]) {
    const call = (method: string, path: string, o: Opts = {}) => callAt(A.base, method, path, o);
    const refresh = (cookie: string | null, xrw = true) => call("POST", "/api/platform/session/refresh", { cookie, xrw });
    const tag = A.name;

    // ---------------------------------------------------- DW1: the cookie (HttpOnly, Secure, SameSite=Strict, its path)
    const P = person(`main-${tag}`);
    const s1 = await A.signIn(P);
    const c1 = cookieIn(s1);
    ok(`PF-4br DW1 pass (${tag}): the code step's success sets xr_staff_refresh HttpOnly, Secure, SameSite=Strict, Path=/api/platform/session`,
      s1.status === 200 && !!c1 && c1.attrs.includes("httponly") && c1.attrs.includes("secure") && c1.attrs.includes("samesite=strict") && c1.attrs.includes("path=/api/platform/session") && /^sb1\.v1\./.test(c1.value), [s1.status, s1.cookies]);
    ok(`PF-4br DW1 fail (${tag}): the answer body is the access token only ({token, tokenType, expiresIn}), never the cookie's value or a refresh token`,
      Object.keys(s1.body).sort().join() === "expiresIn,token,tokenType" && !JSON.stringify(s1.body).includes(c1?.value ?? "-") && !/refresh/i.test(JSON.stringify(s1.body)), s1.body);
    if (!c1) continue;

    // ---------------------------------------------------- DW2: 28 days unused (AG-1-56)
    const linesBefore = signInLines(P.id), lastBefore = lastSignIn(P.id);
    clock.t += 27 * DAY + 23 * HOUR;
    const r1 = await refresh(c1.value), c2 = cookieIn(r1);
    const me1 = await call("GET", "/api/platform/me", { token: r1.body.token });
    ok(`PF-4br DW2 pass (${tag}): a refresh 27 days 23 hours after the last use → 200 a new token that /me accepts as that person, and a new cookie`,
      r1.status === 200 && typeof r1.body.token === "string" && r1.body.token !== s1.body.token && r1.body.tokenType === "Bearer" && (r1.body.expiresIn ?? 0) > 0 && me1.status === 200 && me1.body.staffId === P.id && !!c2 && c2.value !== c1.value, [r1.status, r1.body, me1.status]);
    ok(`PF-4br DW2 pass (${tag}): a refresh does not move last_sign_in_at and writes no sign-in line (not a sign-in)`, lastSignIn(P.id) === lastBefore && signInLines(P.id) === linesBefore, [lastBefore, lastSignIn(P.id), signInLines(P.id) - linesBefore]);
    clock.t += 27 * DAY + 23 * HOUR;
    const r2 = await refresh(c2!.value), c3 = cookieIn(r2);
    ok(`PF-4br DW2 pass (${tag}): last_used moved: the new cookie works another 27 days 23 hours later`, r2.status === 200 && !!c3, r2.body);
    const stale = await refresh(c1.value);
    ok(`PF-4br DW2 fail (${tag}): the first cookie, last used 55 days ago, → 401 SIGN_IN_AGAIN "Please sign in again." and the cookie cleared (Max-Age=0)`,
      stale.status === 401 && stale.body.code === "SIGN_IN_AGAIN" && stale.body.detail === RF.SIGN_IN_AGAIN_WORDS && cookieIn(stale)?.value === "" && !!cookieIn(stale)?.attrs.includes("max-age=0"), [stale.status, stale.body, stale.cookies]);
    clock.t += 28 * DAY + 1000;
    const late = await refresh(c3!.value);
    ok(`PF-4br DW2 fail (${tag}): 28 days and 1 second unused → 401 SIGN_IN_AGAIN, cookie cleared, no token`, late.status === 401 && late.body.code === "SIGN_IN_AGAIN" && !late.body.token && cookieIn(late)?.value === "", [late.status, late.body]);

    // ---------------------------------------------------- DW3: no maximum length (a refresh a day for 60 days)
    const Q = person(`daily-${tag}`);
    let cq = cookieIn(await A.signIn(Q))!.value, days = 0;
    for (let d = 0; d < 60; d++) { clock.t += DAY; const r = await refresh(cq); const c = cookieIn(r); if (r.status !== 200 || !c) break; cq = c.value; days++; }
    const meDay60 = await call("GET", "/api/platform/me", { token: (await refresh(cq)).body.token });
    ok(`PF-4br DW3 pass (${tag}): a refresh every day for 60 days keeps working (no maximum session length)`, days === 60 && meDay60.status === 200, days);
    const cOld = cq; clock.t += 29 * DAY;
    ok(`PF-4br DW3 fail (${tag}): the same session after 29 days unused → 401 SIGN_IN_AGAIN`, (await refresh(cOld)).status === 401);

    // ---------------------------------------------------- DW4: revoked sessions (AG-1-55, AG-1-67, AG-1-41)
    const revocations: [string, (p: { id: string; email: string }) => Promise<unknown>][] = [
      ["a second sign-in elsewhere (one session, AG-1-55)", (p) => A.signIn(p)],
      ["a second-step reset (AG-1-67)", async (p) => call("POST", `/api/platform/staff/${p.id}/reset-two-step`, { token: await ownerToken(A.base) })],
      // No password-change door exists yet: the row AG-1-67's change will write (one revocation for the person), dated now.
      ["a password change (AG-1-67; its revocation row)", async (p) => sql(`insert into platform_session_revocation (id, firm_id, staff_id, revoked_at, reason) values (gen_random_uuid(), '${firm}', '${p.id}', to_timestamp(${clock.now() / 1000}), 'password-changed')`)],
      ["deactivation (AG-1-41)", async (p) => call("POST", `/api/platform/staff/${p.id}/deactivate`, { token: await ownerToken(A.base), body: { reason: "left the firm" } })],
      ["sign-out everywhere by an admin (AG-1-41)", async (p) => call("POST", `/api/platform/staff/${p.id}/sign-out-everywhere`, { token: await ownerToken(A.base) })],
    ];
    for (const [why, end] of revocations) {
      const V = person(`rev-${tag}`), cv = cookieIn(await A.signIn(V))!.value;
      clock.t += HOUR;
      const before = await refresh(cv);
      clock.t += 1000;
      const done = await end(V) as Res | string;
      clock.t += 1000;
      const after = await refresh(cookieIn(before)?.value ?? cv);
      ok(`PF-4br DW4 pass→fail (${tag}): before ${why} the refresh works (200); after it, the old cookie's refresh → 401 SIGN_IN_AGAIN, nothing issued`,
        before.status === 200 && after.status === 401 && after.body.code === "SIGN_IN_AGAIN" && !after.body.token && (typeof done === "string" || (done as Res).status < 300), [before.status, (done as Res)?.status, after.status, after.body]);
    }
    const W = person(`lock-${tag}`), cw = cookieIn(await A.signIn(W))!.value;
    sql(`update platform_firm set status = 'SECURITY_LOCK' where id = '${firm}'`);
    const locked = await refresh(cw);
    sql(`update platform_firm set status = 'ACTIVE' where id = '${firm}'`);
    ok(`PF-4br DW4 fail (${tag}): a locked firm (PF-27) → the refresh is 401 SIGN_IN_AGAIN`, locked.status === 401 && locked.body.code === "SIGN_IN_AGAIN", locked.body);
    const unlocked = await refresh(cookieIn(await A.signIn(W))!.value);
    ok(`PF-4br DW4 pass (${tag}): the firm unlocked and the person signed in again → the new session's refresh works`, unlocked.status === 200, unlocked.body);

    // ---------------------------------------------------- DW5: cross-site, another purpose, tampered
    const X = person(`csrf-${tag}`), cx = cookieIn(await A.signIn(X))!.value;
    const noHeader = await refresh(cx, false);
    ok(`PF-4br DW5 fail (${tag}): without X-Requested-With → 401 REFRESH_HEADER_MISSING and nothing issued (no token, no Set-Cookie: the cookie is kept)`, noHeader.status === 401 && noHeader.body.code === "REFRESH_HEADER_MISSING" && !noHeader.body.token && noHeader.cookies.length === 0, [noHeader.status, noHeader.cookies]);
    const withHeader = await refresh(cx);
    ok(`PF-4br DW5 pass (${tag}): the same cookie with the header → 200`, withHeader.status === 200 && !!withHeader.body.token, withHeader.body);
    const plain = box.open({ firmId: NIL, purpose: "staff-refresh" }, cookieIn(withHeader)!.value);
    const other = box.seal({ firmId: NIL, purpose: "sign-in-attempt" }, plain);
    const otherR = await refresh(other);
    ok(`PF-4br DW5 fail (${tag}): the same contents sealed for another purpose (sign-in-attempt) → 401, nothing issued`, otherR.status === 401 && !otherR.body.token && otherR.body.code === "SIGN_IN_AGAIN", otherR.body);
    const cv2 = cookieIn(withHeader)!.value, tampered = cv2.slice(0, -3) + (cv2.endsWith("AAA") ? "BBB" : "AAA");
    const tamperedR = await refresh(tampered), noneR = await refresh(null);
    ok(`PF-4br DW5 fail (${tag}): a tampered cookie, or none → 401 SIGN_IN_AGAIN, nothing issued`, tamperedR.status === 401 && !tamperedR.body.token && noneR.status === 401 && !noneR.body.token, [tamperedR.body, noneR.body]);
    const asAttempt = await call("POST", "/api/platform/session/sign-in/code", { body: { attempt: cv2, code: "123456" } });
    ok(`PF-4br DW5 fail (${tag}): the cookie's value does not open as a sign-in attempt either (→ 401 SIGN_IN_REFUSED)`, asAttempt.status === 401 && asAttempt.body.code === "SIGN_IN_REFUSED", asAttempt.body);

    // ---------------------------------------------------- DW6: sign-out
    const Z = person(`out-${tag}`), sz = await A.signIn(Z), cz = cookieIn(sz)!.value;
    const globalBefore = A.fake?.seen.filter((x) => x.op === "AdminUserGlobalSignOut").length ?? 0;
    const out = await call("POST", "/api/platform/session/sign-out", { token: sz.body.token, cookie: cz });
    ok(`PF-4br DW6 pass (${tag}): sign-out → 200 and clears the cookie (empty, Max-Age=0, the same path)`, out.status === 200 && cookieIn(out)?.value === "" && !!cookieIn(out)?.attrs.includes("max-age=0") && !!cookieIn(out)?.attrs.includes("path=/api/platform/session"), [out.status, out.cookies]);
    clock.t += 1000;
    const afterOut = await refresh(cz);
    const globalsAfterOut = A.fake?.seen.filter((x) => x.op === "AdminUserGlobalSignOut").length ?? 0;
    const zTokensLeft = A.fake ? [...A.fake.refreshTokens.values()].some((k) => k.email === Z.email) : false;
    ok(`PF-4br DW6 fail (${tag}): a later refresh with the old value → 401 SIGN_IN_AGAIN`, afterOut.status === 401 && afterOut.body.code === "SIGN_IN_AGAIN", afterOut.body);
    // Break M1: the access token has run out, so the bearer sign-out's guard refuses it; the cookie alone signs out.
    const E = person(`end-${tag}`), se = await A.signIn(E), ce = cookieIn(se)!.value;
    const end = (cookie: string | null, xrw = true) => call("POST", "/api/platform/session/end", { cookie, xrw });
    const endNoHeader = await end(ce, false), stillWorks = await refresh(ce);
    ok(`PF-4br DW6 fail (${tag}, break M1): /session/end without X-Requested-With → 401 REFRESH_HEADER_MISSING, no Set-Cookie, and the session goes on`,
      endNoHeader.status === 401 && endNoHeader.body.code === "REFRESH_HEADER_MISSING" && endNoHeader.cookies.length === 0 && stillWorks.status === 200, [endNoHeader.status, endNoHeader.cookies, stillWorks.status]);
    if (A === localA) {
      clock.t += 2 * HOUR;
      const expiredOut = await call("POST", "/api/platform/session/sign-out", { token: se.body.token, cookie: ce });
      ok("PF-4br DW6 (local, break M1): with the access token run out, the bearer sign-out is refused (401) and sets no cookie: why /session/end exists", expiredOut.status === 401 && expiredOut.cookies.length === 0, [expiredOut.status, expiredOut.cookies]);
    }
    const outLines = Number(sql(`select count(*) from audit_event where action = 'platform.staff.signed_out' and detail->>'staffId' = '${E.id}'`));
    const globalsAtEnd = A.fake?.seen.filter((x) => x.op === "AdminUserGlobalSignOut").length ?? 0;
    const ended = await end(ce);
    clock.t += 1000;
    const afterEnd = await refresh(ce);
    ok(`PF-4br DW6 pass (${tag}, break M1): /session/end with the cookie alone (no bearer) → 200, the cookie cleared, one signed_out line; a later refresh → 401`,
      ended.status === 200 && cookieIn(ended)?.value === "" && Number(sql(`select count(*) from audit_event where action = 'platform.staff.signed_out' and detail->>'staffId' = '${E.id}'`)) === outLines + 1 && afterEnd.status === 401 && afterEnd.body.code === "SIGN_IN_AGAIN", [ended.status, ended.body, ended.cookies, afterEnd.status]);
    if (A.fake) ok("PF-4br DW6 pass (Cognito, break M1): /session/end calls AdminUserGlobalSignOut exactly once", A.fake.seen.filter((x) => x.op === "AdminUserGlobalSignOut").length === globalsAtEnd + 1);
    const allOut = () => Number(sql(`select count(*) from audit_event where action = 'platform.staff.signed_out'`));
    const outBeforeJunk = allOut(), endJunk = await end("sb1.v1.junk");
    ok(`PF-4br DW6 fail (${tag}, break M1, review r2 nit 7): /session/end with a cookie that opens as nothing → 200 and the cookie cleared, and no sign-out line is written`, endJunk.status === 200 && cookieIn(endJunk)?.value === "" && allOut() === outBeforeJunk, [endJunk.status, endJunk.cookies, allOut() - outBeforeJunk]);
    const endDup = await call("POST", "/api/platform/session/end", { rawCookie: `xr_staff_refresh=sb1.v1.planted; xr_staff_refresh=${ce}`, xrw: true });
    ok(`PF-4br DW6 fail (${tag}, break m2 at /session/end): two cookies by the name → 401 REFRESH_COOKIE_DUPLICATE, nothing cleared, no sign-out line`, endDup.status === 401 && endDup.body.code === "REFRESH_COOKIE_DUPLICATE" && endDup.cookies.length === 0 && allOut() === outBeforeJunk, [endDup.status, endDup.cookies]);

    // Break m2: two cookies by the name (one planted from a sibling host) → refused, and neither is cleared.
    const D = person(`dup-${tag}`), cd = cookieIn(await A.signIn(D))!.value;
    const dup = await call("POST", "/api/platform/session/refresh", { rawCookie: `xr_staff_refresh=sb1.v1.planted; xr_staff_refresh=${cd}`, xrw: true });
    const single = await refresh(cd);
    ok(`PF-4br DW5 fail (${tag}, break m2): two cookies by the name → 401 REFRESH_COOKIE_DUPLICATE, no token and no Set-Cookie`, dup.status === 401 && dup.body.code === "REFRESH_COOKIE_DUPLICATE" && !dup.body.token && dup.cookies.length === 0, [dup.status, dup.body, dup.cookies]);
    ok(`PF-4br DW5 pass (${tag}, break m2): the same cookie alone → 200`, single.status === 200, single.body);

    if (A.fake) {
      // Review r2 I4: /session/end while Cognito cannot answer at all (refresh throttled, keys out of reach, the admin calls
      // failing): the session still ends in our tables (one signed_out line), the cookie is cleared, and with Cognito back
      // the old cookie's refresh is 401 (it was 200 before the fix).
      const DN = person("down"), sdn = await A.signIn(DN), cdn = cookieIn(sdn)!.value;
      const downOut = Number(sql(`select count(*) from audit_event where action = 'platform.staff.signed_out' and detail->>'staffId' = '${DN.id}'`));
      const throttle = { status: 400, type: "TooManyRequestsException", message: "Rate exceeded" };
      for (let i = 0; i < 4; i++) { A.fake.failAt("AdminInitiateAuth", throttle); A.fake.failAt("AdminGetUser", throttle); A.fake.failAt("AdminUserGlobalSignOut", throttle); }
      const verifier = (cogId as unknown as { verifier: { verify: (t: string) => Promise<unknown> } }).verifier, realVerify = verifier.verify.bind(verifier);
      verifier.verify = async () => { throw new FetchError("https://cognito-idp.ca-central-1.amazonaws.com/keys", "network down"); };
      const endDown = await end(cdn);
      verifier.verify = realVerify; A.fake.clearForced();
      clock.t += 1000;
      const afterDown = await refresh(cdn);
      ok("PF-4br DW6 pass (Cognito, review r2 I4): /session/end while Cognito cannot answer → 200, the cookie cleared and one signed_out line; with Cognito back the old cookie's refresh → 401",
        endDown.status === 200 && cookieIn(endDown)?.value === "" && Number(sql(`select count(*) from audit_event where action = 'platform.staff.signed_out' and detail->>'staffId' = '${DN.id}'`)) === downOut + 1 && afterDown.status === 401 && afterDown.body.code === "SIGN_IN_AGAIN", [endDown.status, endDown.body, afterDown.status]);
      ok("PF-4br DW6 fail (Cognito, review r2 I4): the access token from before /session/end is refused after it (the session ended, not only the cookie)", (await call("GET", "/api/platform/me", { token: sdn.body.token })).status === 401);

      // Break m1: Cognito's signing keys out of reach while the refreshed token is checked → 503, the cookie kept.
      const K = person("keys"), ck = cookieIn(await A.signIn(K))!.value;
      const inner = (cogId as unknown as { verifier: { verify: (t: string) => Promise<unknown> } }).verifier, real = inner.verify.bind(inner);
      inner.verify = async () => { throw new FetchError("https://cognito-idp.ca-central-1.amazonaws.com/keys", "network down"); };
      const keysDown = await refresh(ck);
      inner.verify = real;
      const keysBack = await refresh(ck);
      ok("PF-4br DW4 fail (Cognito, break m1): the pool's keys out of reach on a refresh → 503 SIGN_IN_PROVIDER_BUSY with no Set-Cookie (the cookie kept, never a sign-out)",
        keysDown.status === 503 && keysDown.body.code === "SIGN_IN_PROVIDER_BUSY" && keysDown.cookies.length === 0 && !keysDown.body.token, [keysDown.status, keysDown.body, keysDown.cookies]);
      ok("PF-4br DW4 pass (Cognito, break m1): the keys back, the same cookie refreshes (200)", keysBack.status === 200, keysBack.body);
      ok("PF-4br DW6 pass (Cognito): sign-out calls AdminUserGlobalSignOut exactly once, and Cognito holds none of the person's refresh tokens after it",
        globalsAfterOut === globalBefore + 1 && !zTokensLeft, globalsAfterOut - globalBefore);
      const refreshCalls = A.fake.seen.filter((x) => x.op === "AdminInitiateAuth" && x.body.AuthFlow === "REFRESH_TOKEN_AUTH");
      ok("PF-4br DW2 pass (Cognito): each refresh asks AdminInitiateAuth with REFRESH_TOKEN_AUTH and the REFRESH_TOKEN only", refreshCalls.length > 60 && refreshCalls.every((x) => Object.keys(x.body.AuthParameters ?? {}).join() === "REFRESH_TOKEN"), refreshCalls.length);
      // Rotation on: the answer's new refresh token replaces the old in the cookie, and the session goes on.
      A.fake.rotate(true);
      const RT = person("rotate"), cr = cookieIn(await A.signIn(RT))!.value;
      const rr1 = await refresh(cr), rr2 = await refresh(cookieIn(rr1)?.value ?? null), rrOld = await refresh(cr);
      A.fake.rotate(false);
      // Break m3: Unconfirmed whether a pool with rotation on answers REFRESH_TOKEN_AUTH at all (AWS documents rotation with
      // GetTokensFromRefreshToken); part 2 keeps rotation off. This only checks the adapter takes a new RefreshToken if one comes.
      ok("PF-4br DW2 pass (Cognito, an answer carrying a new RefreshToken; rotation stays off, Unconfirmed): the cookie carries the new one: the next refresh works, the first cookie's → 401",
        rr1.status === 200 && rr2.status === 200 && rrOld.status === 401, [rr1.status, rr2.status, rrOld.status]);
      // Cognito refusing the refresh token (revoked there, or past its validity) → sign in again.
      const RV = person("cog-revoked"), crv = cookieIn(await A.signIn(RV))!.value;
      for (const [k, v] of A.fake.refreshTokens) if (v.email === RV.email) A.fake.refreshTokens.delete(k);
      const cogRefused = await refresh(crv);
      // Review r1 I1: a refreshed token for another sign-in time, or another person, is refused, and records no sign-in.
      for (const [what, odd] of [["a later auth_time (a new sign-in)", { laterBy: 60 }], ["another staff member's sub (the Sample Owner's)", { sub: fake.users.get(R.email.toLowerCase())!.sub }]] as const) {   // review r2 nit 6: a real person's
        const OD = person("odd"), co = cookieIn(await A.signIn(OD))!.value;
        clock.t += HOUR;
        const lastAt = lastSignIn(OD.id), lines = signInLines(OD.id), revs = sql(`select count(*) from platform_session_revocation where staff_id = '${OD.id}'`);
        A.fake.oddNextRefresh(odd);
        const r = await refresh(co);
        ok(`PF-4br DW2 fail (Cognito, review I1): a refreshed token with ${what} → 401 SIGN_IN_AGAIN, cookie cleared, and last_sign_in_at, the sign-in lines and the revocations unchanged`,
          r.status === 401 && r.body.code === "SIGN_IN_AGAIN" && !r.body.token && cookieIn(r)?.value === "" && lastSignIn(OD.id) === lastAt && signInLines(OD.id) === lines && sql(`select count(*) from platform_session_revocation where staff_id = '${OD.id}'`) === revs, [r.status, r.body, lastAt, lastSignIn(OD.id)]);
        ok(`PF-4br DW2 pass (Cognito, review I1): after that refusal the person signs in again and the refresh works`, (await refresh(cookieIn(await A.signIn(OD))!.value)).status === 200);
      }
      ok("PF-4br DW4 fail (Cognito): a refresh token Cognito refuses (NotAuthorizedException) → 401 SIGN_IN_AGAIN, cookie cleared", cogRefused.status === 401 && cogRefused.body.code === "SIGN_IN_AGAIN" && cookieIn(cogRefused)?.value === "", cogRefused.body);
    } else {
      ok("PF-4br DW6 pass (local): the stand-in calls no provider at sign-out (its sign-out-everywhere list unchanged)", !(localAdmin as unknown as { signedOut: string[] }).signedOut.includes(Z.id));
    }
  }

  // ---------------------------------------------------- DW7: the refresh token in no answer, log line or stored row
  const tokens = [...fake.seen.flatMap((x) => (x.body.AuthParameters?.REFRESH_TOKEN ? [x.body.AuthParameters.REFRESH_TOKEN] : [])), ...fake.refreshTokens.keys()];
  // Every row of every table as text (pg_dump's data, without needing a pg_dump of the server's own version).
  const dump = sql(`select tablename from pg_tables where schemaname = 'public'`).split("\n").filter(Boolean)
    .map((t) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-q", "-At", "-c", `select coalesce(string_agg(x::text, E'\\n'), '') from "${t}" x`], { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 })).join("\n");
  ok("PF-4br DW7 pass: Cognito's refresh tokens (every one issued or sent) are in no answer body, nothing this process printed, and no stored row (every row of every table)",
    tokens.length > 60 && !tokens.some((t) => answers.some((a) => a.includes(t)) || printed.includes(t) || dump.includes(t)), tokens.length);
  ok("PF-4br DW7 fail: the check would see one (a refresh token is longer than 40 characters and the dump has rows)", tokens.every((t) => t.length > 40) && dump.length > 10_000);
} catch (e) {
  ok("the check ran to the end", false, String((e as Error)?.stack ?? e));
} finally {
  for (const a of apps) await a.close().catch(() => {});
  await db.$disconnect();
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for prune-test-dbs.sh */ }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
