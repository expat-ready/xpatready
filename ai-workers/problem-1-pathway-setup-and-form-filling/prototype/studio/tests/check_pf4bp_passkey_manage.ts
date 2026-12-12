// PF-4bp part 4, PR 1 (R1.5 passkeys; concept product/screens/PF-4bp/concept.md r2.1 §3 BR-3, BR-4, BR-6, §5, §7; Lead 52's
// rulings on #5767): a person's own passkeys listed and removed, BR-4's passkey MFA switch and the two-step reset clean-up
// (M3, m5), and the Cognito refresh cookie through the Passkey client (M2). Each rule with a pass and a fail:
//   * Local, over HTTP (a Nest app of PF-4's, PF-4b's and the passkey door's classes on a scratch database, the stand-in's
//     passkeys, a fake clock): GET me/passkeys, DELETE me/passkeys/:id (step-up, BR-3), audit lines (BR-6), MFA on/off
//     (BR-4), a passkey added before a two-step reset removed at the list and refused at sign-in (M3), a failed MFA call
//     put right by the next list (m5).
//   * Cognito, in process (the door on CognitoPasskeys and the recorded fake, tests/fixtures/pf4bp-passkey; the same
//     scratch database for the audit lines and the reset row): the same rules through the person's own access token.
//   * The refresh cookie (refresh.ts, concept M2): a Cognito passkey session's cookie names the Passkey client and the pool
//     username; a refresh goes through that client with SECRET_HASH, never the public App client; a cookie of the App
//     client still refreshes through it; a server without Cognito passkeys refuses a passkey cookie (sign in again).
// No network, no model call, US$0.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf4bp_passkey_manage.ts
import "reflect-metadata";
import { HttpException, Module } from "@nestjs/common";
import { APP_GUARD, NestFactory } from "@nestjs/core";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { createHmac, randomBytes } from "node:crypto";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { fakeMail } from "../ports/mail.ts";
import { softAuthenticator } from "./fixtures/pf4bp-passkey/authenticator.ts";
import { fakeCognitoPasskey } from "./fixtures/pf4bp-passkey/fake-cognito-passkey.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_pf4bp4_scratch_${process.pid}`;
const urlOf = (db: string) => `postgresql://xr_studio@127.0.0.1:54329/${db}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };
let printed = "";   // everything this process prints, scanned for credential ids and tokens
for (const s of [process.stdout, process.stderr]) { const w = s.write.bind(s); s.write = ((chunk: unknown, ...a: unknown[]) => { printed += String(chunk); return (w as (...x: unknown[]) => boolean)(chunk, ...a); }) as typeof s.write; }

type Body = { [k: string]: unknown; token?: string; code?: string; detail?: string; attempt?: string; options?: Record<string, unknown>; passkeys?: { id: string; name: string | null; addedAt: string }[] };
type Res = { status: number; body: Body; cookies: string[] };
let hop = 0;
const callAt = async (base: string, method: string, path: string, o: { token?: string; body?: unknown } = {}): Promise<Res> => {
  const headers: Record<string, string> = { "content-type": "application/json", "x-forwarded-for": `203.0.113.${(hop++ % 250) + 1}` };
  if (o.token) headers.authorization = `Bearer ${o.token}`;
  const r = await fetch(`${base}${path}`, { method, headers, body: o.body === undefined ? undefined : JSON.stringify(o.body) });
  const text = await r.text(); let body: Body = { text }; try { body = text ? JSON.parse(text) as Body : {}; } catch { /* text */ }
  return { status: r.status, body, cookies: r.headers.getSetCookie() };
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
const { IDENTITY_ADMIN_PORT, LocalIdentityAdmin } = await import("../api/src/platform/identity/session/provider.ts");
const { MAIL_PORT } = await import("../api/src/platform/identity/session/mail.ts");
const { PlatformSession } = await import("../api/src/platform/identity/session/service.ts");
const { PlatformSessionController, PlatformSignInController, PlatformPasskeyController } = await import("../api/src/platform/identity/session/routes.ts");
const SI = await import("../api/src/platform/identity/session/sign-in.ts");
const RF = await import("../api/src/platform/identity/session/refresh.ts");
const PK = await import("../api/src/platform/identity/session/passkey.ts");
const PD = await import("../api/src/platform/identity/session/passkey-door.ts");
const { CognitoPasskeys } = await import("../api/src/platform/identity/session/cognito-passkey.ts");
const { CognitoSignIn } = await import("../api/src/platform/identity/session/cognito-sign-in.ts");
const { CognitoIdentity } = await import("../api/src/platform/identity/cognito.ts");
const { Secret } = await import("../api/src/platform/config/secret.ts");
const { aesGcmSecretBox } = await import("../api/src/platform/secret-box/aes-gcm.ts");

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
const clock = new (class extends PlatformClock { t = Date.now(); override now() { return this.t; } })();
const MIN = 60_000;
const box = aesGcmSecretBox({ current: 1, keys: new Map([[1, new Secret("test ring", randomBytes(32).toString("base64"))]]) });
const ORIGIN = "http://localhost:4471";
const POOL = "ca-central-1_Pf4bp4Example", CLIENT = "pf4bp4passkeyclient000000", MADE_UP_KEY = "pf4bp4-made-up-client-key-0000000000000000000000";
const KEYS = { accessKeyId: "AKIDEXAMPLEPF4BP4", secretAccessKey: "made-up-secret-key-for-recorded-answers" };
const RP = "staging.lab.expatready.com", COG_ORIGIN = "https://app.staging.lab.expatready.com";

const apps: { close(): Promise<void> }[] = [];
try {
  await seedSampleFirms(db);
  const firm = sql(`select id from platform_firm where key = 'sample-firm'`);
  const person = (tag: string, subject?: string) => {
    const email = `pf4bp4.${tag.toLowerCase()}.${randomBytes(3).toString("hex")}@example.com`;
    const id = sql(`insert into platform_staff (id, firm_id, email, display_name, identity_subject, updated_at) values (gen_random_uuid(), '${firm}', '${email}', 'Passkey ${tag}', ${subject ? `'${subject}'` : "null"}, now()) returning id`).split("\n")[0];
    sql(`insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), '${firm}', '${id}', 'CASE_OFFICER', 'seed')`);
    return { id, email };
  };
  const lines = (action: string, id: string, why?: string) => Number(sql(`select count(*) from audit_event where action = '${action}' and detail->>'staffId' = '${id}'${why ? ` and detail->>'why' = '${why}'` : ""}`));
  const refusedWhy = (id: string) => sql(`select summary || ' ' || coalesce(detail::text, '') from audit_event where action = 'platform.staff.sign_in_refused' and detail->>'staffId' = '${id}' order by "at" desc limit 1`);

  // =================================================================================== local, over HTTP
  const localId = new LocalIdentity("pf4bp4-check-signing-key-0123456789abcdef", () => clock.now());
  const localAdmin = new LocalIdentityAdmin(() => clock.now());
  const passkeys = new PK.LocalPasskeys(ORIGIN, () => clock.now());
  // m5: the next MFA call fails once (the provider busy), when `failMfa` is set.
  let failMfa = false, failList = false;
  const mfa = passkeys.mfa.bind(passkeys), listOf = passkeys.list.bind(passkeys);
  passkeys.list = async (o) => { if (failList) { failList = false; throw new HttpException({ code: "SIGN_IN_PROVIDER_BUSY" }, 503); } return listOf(o); };
  passkeys.mfa = async (o, on) => { if (failMfa) { failMfa = false; throw new HttpException({ code: "SIGN_IN_PROVIDER_BUSY" }, 503); } return mfa(o, on); };
  const providers = [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: localId }, PlatformIdentity, PlatformGuard, { provide: APP_GUARD, useExisting: PlatformGuard },
    { provide: IDENTITY_ADMIN_PORT, useValue: localAdmin }, { provide: MAIL_PORT, useValue: fakeMail() }, PlatformSession,
    { provide: SI.SIGN_IN_PORT, useValue: new SI.LocalSignIn(randomBytes(32), () => clock.now()) }, { provide: SI.SIGN_IN_BOX, useValue: box }, SI.SignInDoor, RF.StaffRefresh,
    { provide: PK.PASSKEY_PORT, useValue: passkeys }, PD.PasskeyDoor];
  @Module({ controllers: [PlatformIdentityController, PlatformSessionController, PlatformSignInController, PlatformPasskeyController] as never[], providers: providers as never[] }) class TestApp {}
  const nest = await NestFactory.create(TestApp, { logger: false }); await nest.listen(0, "127.0.0.1"); apps.push(nest);
  const base = `http://127.0.0.1:${(nest.getHttpServer().address() as { port: number }).port}`;
  const call = (method: string, path: string, o: { token?: string; body?: unknown } = {}) => callAt(base, method, path, o);
  const signIn = async (email: string) => { clock.t += 1000; const r = await call("POST", "/api/platform/session/local", { body: { firmKey: "sample-firm", email, secondStep: true } }); if (!r.body.token) throw new Error(`setup: local sign-in refused: ${r.body.detail}`); return r.body.token; };
  const owner = async () => { clock.t += 1000; return (await call("POST", "/api/platform/session/local", { body: { firmKey: "sample-firm", actorId: "user-R", secondStep: true } })).body.token as string; };
  const add = async (token: string, a: ReturnType<typeof softAuthenticator>) => {
    const s = await call("POST", "/api/platform/me/passkeys/start", { token });
    const c = a.create(s.body.options!), r = await call("POST", "/api/platform/me/passkeys", { token, body: { credential: c } });
    return { r, id: String(c.id) };
  };
  const list = async (token: string) => (await call("GET", "/api/platform/me/passkeys", { token })).body.passkeys ?? [];
  const passkeySignIn = async (email: string, a: ReturnType<typeof softAuthenticator>) => {
    const s = await call("POST", "/api/platform/session/passkey/start", { body: { email } });
    return call("POST", "/api/platform/session/passkey", { body: { attempt: s.body.attempt, credential: a.get(s.body.options!) } });
  };

  // ---------------------------------------------------- list (pass, fail) and BR-4 on after an add
  const P = person("list"), tp = await signIn(P.email), a1 = softAuthenticator(ORIGIN), a2 = softAuthenticator(ORIGIN);
  const t0 = clock.now(), first = await add(tp, a1);
  const l1 = await call("GET", "/api/platform/me/passkeys", { token: tp });
  ok("R1.5 PF-4bp part 4 pass: GET me/passkeys lists the person's own passkey: its id, no name on the stand-in, when it was added; no-store",
    first.r.status === 201 && l1.status === 200 && l1.body.passkeys?.length === 1 && l1.body.passkeys[0].id === first.id && l1.body.passkeys[0].name === null && Date.parse(l1.body.passkeys[0].addedAt) === t0, l1.body);
  ok("R1.5 PF-4bp part 4 BR-4 pass: adding a passkey turns passkey MFA on for the person", passkeys.mfaOf(P.id));
  const noOne = await call("GET", "/api/platform/me/passkeys");
  ok("R1.5 PF-4bp part 4 fail: GET me/passkeys with no session is refused (401)", noOne.status === 401, noOne.body);
  const Q = person("other"), tq = await signIn(Q.email), aq = softAuthenticator(ORIGIN), theirs = await add(tq, aq);
  ok("R1.5 PF-4bp part 4 fail: one person's list never shows another person's passkey", (await list(tp)).every((k) => k.id !== theirs.id) && (await list(tq)).every((k) => k.id !== first.id));

  // ---------------------------------------------------- remove: BR-3 step-up (fail, pass), not-found (fail), BR-4 off at the last
  const second = await add(tp, a2);
  clock.t += 6 * MIN;   // the sign-in is now older than the step-up's 5 minutes; the token (an hour) still works
  const old = await call("DELETE", `/api/platform/me/passkeys/${first.id}`, { token: tp });
  ok("R1.5 PF-4bp part 4 BR-3 fail: removing a passkey with a sign-in older than 5 minutes → 401 STEP_UP_REQUIRED, nothing removed, no line",
    old.status === 401 && old.body.code === "STEP_UP_REQUIRED" && (await list(tp)).length === 2 && lines("platform.staff.passkey_removed", P.id) === 0, old.body);
  const tp2 = await signIn(P.email);
  const nf1 = await call("DELETE", `/api/platform/me/passkeys/${theirs.id}`, { token: tp2 }), nf2 = await call("DELETE", "/api/platform/me/passkeys/not.an%20id", { token: tp2 });
  ok("R1.5 PF-4bp part 4 fail: removing another person's passkey, or an id that is not one, → 404 PASSKEY_NOT_FOUND in our words; theirs still there; no line",
    nf1.status === 404 && nf1.body.code === "PASSKEY_NOT_FOUND" && nf1.body.detail === PD.PASSKEY_WORDS.notFound && nf2.status === 404 && (await list(tq)).length === 1
      && lines("platform.staff.passkey_removed", P.id) === 0 && (await passkeySignIn(Q.email, aq)).status === 200, { nf1: nf1.body, nf2: nf2.body });
  const rm1 = await call("DELETE", `/api/platform/me/passkeys/${first.id}`, { token: tp2 });
  ok("R1.5 PF-4bp part 4 BR-3 pass: after a fresh sign-in the person removes one passkey (204), one removed line by the person; the other still listed",
    rm1.status === 204 && lines("platform.staff.passkey_removed", P.id, "by-the-person") === 1 && JSON.stringify((await list(tp2)).map((k) => k.id)) === JSON.stringify([second.id]), rm1);
  ok("R1.5 PF-4bp part 4 BR-4: with one passkey left passkey MFA stays on", passkeys.mfaOf(P.id));
  const gone = await passkeySignIn(P.email, a1);
  ok("R1.5 PF-4bp part 4 fail: the removed passkey no longer signs in (401 PASSKEY_REFUSED)", gone.status === 401 && gone.body.code === "PASSKEY_REFUSED", gone.body);
  const tp3 = await signIn(P.email), rm2 = await call("DELETE", `/api/platform/me/passkeys/${second.id}`, { token: tp3 });
  ok("R1.5 PF-4bp part 4 BR-4 pass: removing the last passkey turns passkey MFA off; the list is empty", rm2.status === 204 && !passkeys.mfaOf(P.id) && (await list(tp3)).length === 0, rm2);

  // ---------------------------------------------------- M3: a passkey added before a two-step reset (at the list; at sign-in)
  const resetOf = async (id: string) => { clock.t += 1000; const r = await call("POST", `/api/platform/staff/${id}/reset-two-step`, { token: await owner() }); if (r.status !== 200) throw new Error(`setup: reset refused ${JSON.stringify(r.body)}`); clock.t += 1000; };
  const M = person("reset-list"), am = softAuthenticator(ORIGIN), before = await add(await signIn(M.email), am);
  await resetOf(M.id);
  const tm = await signIn(M.email), lm = await list(tm);
  ok("R1.5 PF-4bp part 4 BR-4 (M3) pass: after a two-step reset the list removes the passkey added before it, with one line saying so, and passkey MFA is off",
    before.r.status === 201 && lm.length === 0 && lines("platform.staff.passkey_removed", M.id, "before-two-step-reset") === 1 && !passkeys.mfaOf(M.id), { lm, lines: lines("platform.staff.passkey_removed", M.id) });
  const am2 = softAuthenticator(ORIGIN), after = await add(tm, am2);
  ok("R1.5 PF-4bp part 4 BR-4 (M3) pass: a passkey added after the reset is kept, MFA back on, and it signs in; the old one does not",
    after.r.status === 201 && JSON.stringify((await list(tm)).map((k) => k.id)) === JSON.stringify([after.id]) && passkeys.mfaOf(M.id)
      && (await passkeySignIn(M.email, am2)).status === 200 && (await passkeySignIn(M.email, am)).status === 401);
  const S = person("reset-sign-in"), as = softAuthenticator(ORIGIN), old2 = await add(await signIn(S.email), as);
  await resetOf(S.id);
  const signInsBefore = lines("platform.staff.sign_in", S.id), refusedBefore = lines("platform.staff.sign_in_refused", S.id);
  const stale = await passkeySignIn(S.email, as);
  ok("R1.5 PF-4bp part 4 BR-4 (M3) fail: a passkey sign-in with a passkey added before the person's two-step reset is refused in our words, no session, no cookie, one refusal line saying why",
    old2.r.status === 201 && stale.status === 401 && stale.body.code === "PASSKEY_REFUSED" && stale.body.detail === PD.PASSKEY_WORDS.refused && !stale.body.token && !stale.cookies.some((c) => c.startsWith("xr_staff_refresh="))
      && lines("platform.staff.sign_in", S.id) === signInsBefore && lines("platform.staff.sign_in_refused", S.id) === refusedBefore + 1 && refusedWhy(S.id).includes("before a two-step reset"), { stale: stale.body, why: refusedWhy(S.id) });
  ok("R1.5 PF-4bp part 4 BR-4 (M3): that sign-in also removed the old passkey (one line) and turned passkey MFA off", lines("platform.staff.passkey_removed", S.id, "before-two-step-reset") === 1 && !passkeys.mfaOf(S.id) && passkeys.count(S.id) === 0);
  const N = person("no-reset"), an = softAuthenticator(ORIGIN); await add(await signIn(N.email), an);
  ok("R1.5 PF-4bp part 4 BR-4 pass: a person never reset keeps their passkey at the list and signs in with it", (await list(await signIn(N.email))).length === 1 && (await passkeySignIn(N.email, an)).status === 200);

  // ---------------------------------------------------- m5: a failed MFA call after an add is put right by the next list
  const F = person("mfa-fails"), tf = await signIn(F.email), af = softAuthenticator(ORIGIN);
  failMfa = true;
  const fa = await add(tf, af);
  ok("R1.5 PF-4bp part 4 BR-4 (m5) fail: the MFA call failing after an add leaves the passkey added (201) and passkey MFA off; nothing printed holds the credential id",
    fa.r.status === 201 && !passkeys.mfaOf(F.id) && (await passkeySignIn(F.email, af)).status === 401 && !printed.includes(fa.id), fa.r.body);
  ok("R1.5 PF-4bp part 4 BR-4 (m5) pass: the next list turns passkey MFA on, and the passkey signs in", (await list(tf)).length === 1 && passkeys.mfaOf(F.id) && (await passkeySignIn(F.email, af)).status === 200);

  // ---------------------------------------------------- break r1 m1: a clean-up failing after a done change is not a 5xx
  const G = person("list-fails"), tg = await signIn(G.email), ag = softAuthenticator(ORIGIN);
  failList = true;
  const ga = await add(tg, ag);
  ok("R1.5 PF-4bp part 4 (break r1 m1) fail: the provider's list failing right after an add still answers 201 (the passkey was added), MFA left for the next list",
    ga.r.status === 201 && passkeys.count(G.id) === 1 && !passkeys.mfaOf(G.id), ga.r);
  ok("R1.5 PF-4bp part 4 (break r1 m1) pass: the next list puts passkey MFA on", (await list(tg)).length === 1 && passkeys.mfaOf(G.id));
  const tg2 = await signIn(G.email);
  failList = true;
  const gr = await call("DELETE", `/api/platform/me/passkeys/${ga.id}`, { token: tg2 });
  ok("R1.5 PF-4bp part 4 (break r1 m1) fail: the list failing right after removing the last passkey still answers 204; MFA still on with none",
    gr.status === 204 && passkeys.count(G.id) === 0 && passkeys.mfaOf(G.id), gr);
  const retry = await call("DELETE", `/api/platform/me/passkeys/${ga.id}`, { token: tg2 });
  ok("R1.5 PF-4bp part 4 (break r1 m1) pass: a retry answers 404 and puts passkey MFA off", retry.status === 404 && !passkeys.mfaOf(G.id), retry.body);

  // ---------------------------------------------------- break r1 M1: an add racing a two-step reset
  // (a) The reset holds the person's row (its endSessions) and has not committed: the add waits, then is refused.
  const X = person("race"), tx0 = await signIn(X.email), ax = softAuthenticator(ORIGIN);
  const opts = (await call("POST", "/api/platform/me/passkeys/start", { token: tx0 })).body.options!, cred = ax.create(opts);
  let raced: Res | null = null, pendingWhileHeld = false;
  clock.t += 1000;
  await db.$transaction(async (tx) => {
    await tx.$queryRawUnsafe(`select id from platform_staff where id = '${X.id}' for update`);
    await tx.$executeRawUnsafe(`insert into platform_session_revocation (id, firm_id, staff_id, revoked_at, reason) values (gen_random_uuid(), '${firm}', '${X.id}', '${new Date(clock.now()).toISOString()}', 'two-step-reset')`);
    const p = call("POST", "/api/platform/me/passkeys", { token: tx0, body: { credential: cred } }).then((r) => { raced = r; });
    await new Promise((r) => setTimeout(r, 400));
    pendingWhileHeld = raced === null;
    void p;
  });
  for (let i = 0; i < 50 && !raced; i++) await new Promise((r) => setTimeout(r, 50));
  const rr = raced as Res | null;
  ok("R1.5 PF-4bp part 4 BR-4 (break r1 M1) fail: an add while a two-step reset holds the person waits for it, then is refused (401 SESSION_REVOKED); no passkey kept, no added line",
    pendingWhileHeld && rr?.status === 401 && rr.body.code === "SESSION_REVOKED" && passkeys.count(X.id) === 0 && lines("platform.staff.passkey_added", X.id) === 0, { pendingWhileHeld, r: rr?.body });
  // (b) The add finished first, in the same millisecond as the reset's time: it counts as before the reset.
  const Y = person("same-ms"), ty = await signIn(Y.email), ay = softAuthenticator(ORIGIN), yk = await add(ty, ay), at = clock.now();
  sql(`insert into platform_session_revocation (id, firm_id, staff_id, revoked_at, reason) values (gen_random_uuid(), '${firm}', '${Y.id}', '${new Date(at).toISOString()}', 'two-step-reset')`);
  clock.t += 1000;
  const ys = await passkeySignIn(Y.email, ay);
  ok("R1.5 PF-4bp part 4 BR-4 (break r1 M1) fail: a passkey added in the reset's own millisecond is removed and does not sign in",
    yk.r.status === 201 && ys.status === 401 && ys.body.code === "PASSKEY_REFUSED" && passkeys.count(Y.id) === 0, ys.body);

  // ---------------------------------------------------- BR-6: no credential id or email in any line
  const ids = [first.id, second.id, theirs.id, before.id, after.id, old2.id, fa.id, ga.id, yk.id, String(cred.id)];
  const leak = sql(`select count(*) from audit_event where action like 'platform.staff.passkey%' and (${ids.map((i) => `detail::text like '%${i}%' or summary like '%${i}%'`).join(" or ")} or detail::text like '%@example.com%')`);
  ok("R1.5 PF-4bp part 4 BR-6: no passkey line holds a credential id or an email", leak === "0" && Number(sql(`select count(*) from audit_event where action = 'platform.staff.passkey_removed'`)) === 6, leak);

  // =================================================================================== Cognito, in process
  const fake = fakeCognitoPasskey(POOL, CLIENT, MADE_UP_KEY, RP, () => clock.now());
  const cog = new CognitoPasskeys({ userPoolId: POOL, passkeyClientId: CLIENT, passkeyClientSecret: new Secret("PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET", MADE_UP_KEY) }, { requestHandler: fake.requestHandler as never, credentials: KEYS });
  const actorOf = (id: string) => ({ staffId: id, firmId: firm, firmKey: "sample-firm", roles: ["CASE_OFFICER"], keys: [], duties: [], authTime: clock.now() / 1000, via: "cognito" }) as never;
  const door = (signIn: unknown = null, id: unknown = null) => new PD.PasskeyDoor(cog, box, db as never, clock, id as never, signIn as never);
  const cogAdd = async (d: InstanceType<typeof PD.PasskeyDoor>, staffId: string, token: string, a = softAuthenticator(COG_ORIGIN)) => {
    const { options } = await d.addStart(actorOf(staffId), token);
    return d.add(actorOf(staffId), token, { credential: a.create(options) });
  };
  const ops = (from: number) => fake.seen.slice(from).map((x) => x.op);
  {
    const d = door(), C = person("cog-add"), u = fake.add(C.email), m0 = fake.seen.length;
    const r = await cogAdd(d, C.id, u.token);
    const sets = fake.seen.slice(m0).filter((x) => x.op === "SetUserMFAPreference"), set = sets[1];
    // (e) TOTP is set as an MFA method first (in its own call), then passkey MFA, both with the person's own token
    ok("R1.5 PF-4bp part 4 BR-4 pass (Cognito): after an add the door lists the person's passkeys and turns passkey MFA on with their own token",
      (r as { added?: boolean }).added === true && u.mfa && sets.length === 2 && sets[0].body.AccessToken === u.token && (sets[0].body as { SoftwareTokenMfaSettings?: { Enabled?: boolean } }).SoftwareTokenMfaSettings?.Enabled === true && set?.body.AccessToken === u.token && set?.body.WebAuthnMfaSettings?.Enabled === true && ops(m0).includes("ListWebAuthnCredentials"), ops(m0));
    const l = await d.list(actorOf(C.id), u.token);
    ok("R1.5 PF-4bp part 4 pass (Cognito): the list gives the pool's name and the time for each passkey (ISO)", l.passkeys.length === 1 && l.passkeys[0].name === "Passkey 1" && !Number.isNaN(Date.parse(l.passkeys[0].addedAt)), l);
    // actorOf gives a sign-in made now; this one is 6 minutes old
    const staleActor = { ...(actorOf(C.id) as object), authTime: (clock.now() - 6 * MIN) / 1000 } as never, s0 = fake.seen.length;
    const code = await d.remove(staleActor, u.token, l.passkeys[0].id).then(() => "none", (e: HttpException) => ((e.getResponse() as { code?: string }).code));
    ok("R1.5 PF-4bp part 4 BR-3 fail (Cognito): a sign-in older than 5 minutes cannot remove; Cognito is never asked; the passkey stays", code === "STEP_UP_REQUIRED" && fake.seen.length === s0 && u.keys.length === 1, code);
    const nf = await d.remove(actorOf(C.id), u.token, "bm90LW9uZS1vZi10aGVpcnMtMDAwMDAw").then(() => "none", (e: HttpException) => ((e.getResponse() as { code?: string }).code));
    ok("R1.5 PF-4bp part 4 fail (Cognito): an id the pool does not hold for the person (ResourceNotFoundException) → 404 PASSKEY_NOT_FOUND", nf === "PASSKEY_NOT_FOUND", nf);
    const m1 = fake.seen.length;
    await d.remove(actorOf(C.id), u.token, l.passkeys[0].id);
    const del = fake.seen.slice(m1).find((x) => x.op === "DeleteWebAuthnCredential");
    ok("R1.5 PF-4bp part 4 BR-4 pass (Cognito): removing the last passkey is DeleteWebAuthnCredential with the person's token, then passkey MFA off",
      del?.body.AccessToken === u.token && del?.body.CredentialId === l.passkeys[0].id && u.keys.length === 0 && !u.mfa && lines("platform.staff.passkey_removed", C.id, "by-the-person") === 1, ops(m1));
  }
  {
    const d = door(), C = person("cog-reset"), u = fake.add(C.email);
    await cogAdd(d, C.id, u.token);
    clock.t += 1000;
    sql(`insert into platform_session_revocation (id, firm_id, staff_id, revoked_at, reason) values (gen_random_uuid(), '${firm}', '${C.id}', to_timestamp(${clock.now() / 1000}), 'two-step-reset')`);
    clock.t += 1000;
    const m0 = fake.seen.length, l = await d.list(actorOf(C.id), u.token);
    ok("R1.5 PF-4bp part 4 BR-4 (M3) pass (Cognito): after a two-step reset the list deletes the older passkey with the person's own token (no Admin call), one line, MFA off",
      l.passkeys.length === 0 && u.keys.length === 0 && !u.mfa && ops(m0).includes("DeleteWebAuthnCredential") && !ops(m0).some((o) => o.startsWith("Admin")) && lines("platform.staff.passkey_removed", C.id, "before-two-step-reset") === 1, ops(m0));
    await cogAdd(d, C.id, u.token);
    ok("R1.5 PF-4bp part 4 BR-4 (M3) pass (Cognito): a passkey added after the reset is kept and MFA is on", u.keys.length === 1 && u.mfa && (await d.list(actorOf(C.id), u.token)).passkeys.length === 1);
    // a revocation for another reason (a sign-out) removes nothing
    const D = person("cog-signout"), v = fake.add(D.email); await cogAdd(d, D.id, v.token); clock.t += 1000;
    sql(`insert into platform_session_revocation (id, firm_id, staff_id, revoked_at, reason) values (gen_random_uuid(), '${firm}', '${D.id}', to_timestamp(${clock.now() / 1000}), 'signed-out')`);
    ok("R1.5 PF-4bp part 4 BR-4 fail (Cognito): a sign-out (not a two-step reset) removes no passkey", (await d.list(actorOf(D.id), v.token)).passkeys.length === 1 && v.keys.length === 1 && v.mfa);
  }
  {
    const d = door(), C = person("cog-m5"), u = fake.add(C.email);
    fake.failOnce("SetUserMFAPreference", "InternalErrorException");
    const r = await cogAdd(d, C.id, u.token);
    ok("R1.5 PF-4bp part 4 BR-4 (m5) fail (Cognito): the MFA call failing leaves the passkey added and MFA off", (r as { added?: boolean }).added === true && u.keys.length === 1 && !u.mfa);
    await d.list(actorOf(C.id), u.token);
    ok("R1.5 PF-4bp part 4 BR-4 (m5) pass (Cognito): the next list turns MFA on", u.mfa);
  }

  {
    // Review nit 1: the Cognito branch of M3 at sign-in (the door's finish with the pool's token)
    const C = person("cog-reset-sign-in"), u = fake.add(C.email);
    const personRow = { staffId: C.id, firmId: firm, firmKey: "sample-firm", active: true, locked: false };
    const refusals: string[] = [], signIns: string[] = [];
    const signInStub = { person: async () => personRow, personOf: async () => personRow, samePerson: async () => true, refusedLine: async (_: unknown, why: string) => { refusals.push(why); } };
    const d = door(signInStub, { signedInAtDoor: async () => { signIns.push(C.id); return actorOf(C.id); } }), a = softAuthenticator(COG_ORIGIN);
    await cogAdd(d, C.id, u.token, a);
    clock.t += 1000;
    sql(`insert into platform_session_revocation (id, firm_id, staff_id, revoked_at, reason) values (gen_random_uuid(), '${firm}', '${C.id}', '${new Date(clock.now()).toISOString()}', 'two-step-reset')`);
    clock.t += 1000;
    const s = await d.start({ email: C.email }, "198.51.100.8");
    const f = await d.finish({ attempt: s.attempt, credential: a.get(s.options) }, "198.51.100.8").then(() => "signed in", (e: HttpException) => ((e.getResponse() as { code?: string }).code));
    ok("R1.5 PF-4bp part 4 BR-4 (M3) fail (Cognito, review nit 1): a passkey added before the reset signs no one in: PASSKEY_REFUSED, deleted at the pool with the token Cognito just gave, MFA off, one refusal line saying why",
      f === "PASSKEY_REFUSED" && signIns.length === 0 && u.keys.length === 0 && !u.mfa && refusals.includes("passkey added before a two-step reset") && lines("platform.staff.passkey_removed", C.id, "before-two-step-reset") === 1, { f, refusals, keys: u.keys.length });
  }

  // =================================================================================== M2: the refresh cookie through the Passkey client
  {
    const C = person("cog-refresh"), u = fake.add(C.email);
    sql(`update platform_staff set identity_subject = '${u.sub}' where id = '${C.id}'`);
    const d0 = door(); await cogAdd(d0, C.id, u.token);
    // The door's finish on Cognito: the same-person check and authenticate are PF-4bs's (stubbed here; their own suites test them).
    const personRow = { staffId: C.id, firmId: firm, firmKey: "sample-firm", active: true, locked: false };
    const signInStub = { person: async () => personRow, personOf: async () => personRow, samePerson: async () => true, refusedLine: async () => {} };
    const idStub = { authenticate: async () => actorOf(C.id), signedInAtDoor: async () => actorOf(C.id) };
    const d = door(signInStub, idStub), a = softAuthenticator(COG_ORIGIN);
    // the person's own passkey: register a second one with this authenticator so it signs in
    await cogAdd(d, C.id, u.token, a);
    const s = await d.start({ email: C.email }, "198.51.100.7"), f = await d.finish({ attempt: s.attempt, credential: a.get(s.options) }, "198.51.100.7");
    const k = SI.KEPT.get(f as object);
    ok("R1.5 PF-4bp part 4 (M2) pass: a Cognito passkey sign-in keeps the refresh token for the cookie, naming the Passkey client and the pool username",
      typeof (f as { token?: string }).token === "string" && k?.client === "passkey" && k.username === u.sub && typeof k.refreshToken === "string" && k.refreshToken.length > 40, { k: k ? { ...k, refreshToken: "…" } : k });

    const AUTH = clock.now();
    const cogIdentity = Object.create(CognitoIdentity.prototype) as InstanceType<typeof CognitoIdentity>;
    // the fake's access tokens are JWT-shaped (header.payload.sig, payload.sub); the stubs here use access.<sub>.<tag>
    const subOf = (t: string) => { const p = t.split(".")[1] ?? ""; try { return (JSON.parse(Buffer.from(p, "base64url").toString("utf8")) as { sub?: string }).sub ?? p; } catch { return p; } };
    Object.assign(cogIdentity, { verify: async (t: string) => ({ authTime: AUTH / 1000, lookup: { identitySubject: subOf(t) } }) });
    let appRefreshes = 0;
    const appClient = Object.create(CognitoSignIn.prototype) as InstanceType<typeof CognitoSignIn>;
    Object.assign(appClient, { refresh: async () => { appRefreshes++; return { ok: true, token: `access.${u.sub}.app`, expiresIn: 3600 }; } });
    const identity = { port: cogIdentity, authenticate: async () => actorOf(C.id), signedInAtDoor: async () => actorOf(C.id) };
    const keep = (pk: unknown) => new RF.StaffRefresh(db as never, clock, identity as never, appClient as never, box, undefined, undefined, pk as never);
    const jar = () => { const set: string[] = []; return { set, res: { append: (_: string, v: string) => set.push(v) } }; };
    const cookieOf = (set: string[]) => set.map((c) => /^xr_staff_refresh=([^;]*)/.exec(c)?.[1]).filter((x): x is string => x !== undefined).pop() ?? null;
    const req = (v: string) => ({ headers: { cookie: `xr_staff_refresh=${v}`, "x-requested-with": "XMLHttpRequest" } });
    const answerOf = (kk: object) => { const ans = { token: `access.${u.sub}.signin`, tokenType: "Bearer", expiresIn: 3600 }; SI.KEPT.set(ans, kk as never); return ans; };

    const j1 = jar(); await keep(cog).issue(answerOf(k!), j1.res);
    const c1 = cookieOf(j1.set);
    const r0 = fake.seen.length, j2 = jar(), r1 = await keep(cog).refresh(req(c1 ?? ""), j2.res).catch((e: HttpException) => e);
    const sent = fake.seen.slice(r0).find((x) => x.op === "AdminInitiateAuth")?.body;
    ok("R1.5 PF-4bp part 4 (M2) pass: the passkey session's cookie refreshes through the Passkey client (REFRESH_TOKEN_AUTH, SECRET_HASH of the pool username), never the App client",
      !!c1 && typeof (r1 as { token?: string }).token === "string" && sent?.ClientId === CLIENT && sent?.AuthFlow === "REFRESH_TOKEN_AUTH"
        && sent?.AuthParameters?.SECRET_HASH === createHmac("sha256", MADE_UP_KEY).update(`${u.sub}${CLIENT}`).digest("base64") && appRefreshes === 0 && !!cookieOf(j2.set), { r1: (r1 as Error).message ?? r1, appRefreshes });
    const j3 = jar(); await keep(cog).issue(answerOf({ staffId: C.id, refreshToken: `refresh.app.${randomBytes(40).toString("base64url")}` }), j3.res);
    const appRes = await keep(cog).refresh(req(cookieOf(j3.set) ?? ""), jar().res).catch((e: HttpException) => e);
    ok("R1.5 PF-4bp part 4 (M2) pass: a password sign-in's cookie (no client named) still refreshes through the public App client", typeof (appRes as { token?: string }).token === "string" && appRefreshes === 1, appRes);
    const off = new CognitoPasskeys({ userPoolId: POOL, passkeyClientId: CLIENT, passkeyClientSecret: null });
    const j4 = jar(), refused = await keep(off).refresh(req(c1 ?? ""), j4.res).then(() => "none", (e: HttpException) => ((e.getResponse() as { code?: string }).code));
    ok("R1.5 PF-4bp part 4 (M2) fail: on a server whose passkeys are not set up a passkey cookie is 401 SIGN_IN_AGAIN, the cookie cleared, the App client never asked",
      refused === "SIGN_IN_AGAIN" && j4.set.some((c) => c.startsWith("xr_staff_refresh=;") && /Max-Age=0/.test(c)) && appRefreshes === 1, { refused, set: j4.set });
    const j5 = jar(); await keep(cog).issue(answerOf({ staffId: C.id, refreshToken: k!.refreshToken, client: "passkey" }), j5.res);
    ok("R1.5 PF-4bp part 4 (M2) fail: a passkey session with no pool username gets no cookie", cookieOf(j5.set) === null, j5.set);
    fake.signOut(C.email);
    const after = await keep(cog).refresh(req(cookieOf(j2.set) ?? ""), jar().res).then(() => "none", (e: HttpException) => ((e.getResponse() as { code?: string }).code));
    ok("R1.5 PF-4bp part 4 (M2) fail: after the person's global sign-out the Passkey client refuses the refresh token: 401 SIGN_IN_AGAIN", after === "SIGN_IN_AGAIN", after);
    const toks = [...fake.users.values()].flatMap((x) => [...x.refresh]).concat(k!.refreshToken!);
    ok("R1.5 PF-4bp part 4: nothing printed holds a refresh token, a client secret or a credential id", !toks.some((t) => printed.includes(t)) && !printed.includes(MADE_UP_KEY) && !ids.some((i) => printed.includes(i)));
  }
} catch (e) {
  ok("the check ran to the end", false, String((e as Error)?.stack ?? e));
} finally {
  for (const a of apps) await a.close().catch(() => {});
  await db.$disconnect();
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for prune-test-dbs.sh */ }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
