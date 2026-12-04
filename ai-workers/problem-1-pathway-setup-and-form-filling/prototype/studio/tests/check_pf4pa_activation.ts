// PF-4pa part 1 (R1.62; BACKLOG PF-4pa; AG-15-3, -1, -2, -38): a client opens the invitation link, sets a password and is signed in.
// Each rule with a pass and a fail, on a fake clock: a live link → 200 and a session, the account ACTIVE, one audit line, one SIGN_IN
// event; a used, expired, resent-away, voided, merged-away, other-firm or malformed link → the one 404 in the words; the password rules
// (12 to 256, not only spaces, not the email) → 422 naming `password`, the link still live; two at once → one 200; no password, email or
// token on any line, log or answer; the credential is a hash; with sign-in not local the link stays live; the migration and its rollback.
// PF-4pa part 2 (sign-in with a password): the right password → a session, last sign-in moved, one line, one SIGN_IN event; a wrong
// password, an unknown email, an unknown firm and another firm's key → one 401 body, never sooner than the floor; a refused line on a
// known account only; paused, revoked and merged-away words after the right password; the 6th wrong try → 401 without the port.
// One process: a scratch database (every migration, PF-3's Sample seed) and a small Nest app. Invitations are written here as PF-4pw
// (#4572) writes them (SHA-256 of a 43-character base64url token, 7 days). US$0.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf4pa_activation.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR, NestFactory } from "@nestjs/core";
import { execFileSync } from "node:child_process";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_pf4pa_scratch_${process.pid}`;
const urlOf = (db: string, user = "xr_studio") => `postgresql://${user}@127.0.0.1:54329/${db}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const psqlFile = (f: string) => { try { execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-1", "-f", f], { stdio: ["ignore", "ignore", "pipe"] }); return true; } catch { return false; } };

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };

// Every log line this process writes, to prove no password, email or token reaches one (the test's own PASS lines name none).
const logged: string[] = [];
for (const s of [process.stdout, process.stderr]) { const w = s.write.bind(s); s.write = ((c: unknown, ...a: unknown[]) => { logged.push(String(c)); return (w as (...x: unknown[]) => boolean)(c, ...a); }) as typeof s.write; }

type Body = { token?: string; tokenType?: string; firmKey?: string; accountId?: string; detail?: string; code?: string; fields?: Record<string, string> };
type Res = { status: number; body: Body; text: string; cache: string | null };
const call = async (base: string, method: string, path: string, o: { token?: string; body?: unknown; from?: string } = {}): Promise<Res> => {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (o.from) headers["x-forwarded-for"] = o.from;
  if (o.token) headers.authorization = `Bearer ${o.token}`;
  const r = await fetch(`${base}${path}`, { method, headers, body: o.body === undefined ? undefined : JSON.stringify(o.body) });
  const text = await r.text();
  let body: Body = {}; try { body = JSON.parse(text) as Body; } catch { /* not JSON: text only */ }
  return { status: r.status, body, text, cache: r.headers.get("cache-control") };
};

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = urlOf(DB);
for (const k of Object.keys(process.env)) if (/^PLATFORM_/.test(k)) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";   // PF-24w: required, no default

const { ConfigReadGuard, Db } = await import("../api/src/core.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
const { LocalIdentity } = await import("../api/src/platform/identity/local.ts");
const { IDENTITY_PORT, PlatformIdentity } = await import("../api/src/platform/identity/service.ts");
const { PlatformGuard } = await import("../api/src/platform/identity/guard.ts");
const { FirmWallsInterceptor } = await import("../api/src/features/platform-firm-walls.ts");
const { ClientLocalIdentity } = await import("../api/src/platform/client-identity/local.ts");
const { CLIENT_IDENTITY_PORT, ClientIdentity } = await import("../api/src/platform/client-identity/service.ts");
const { ClientGuard } = await import("../api/src/platform/client-identity/guard.ts");
const { PortalActivationController, PortalController, PortalSignInController } = await import("../api/src/platform/client-identity/routes.ts");
const { ClientActivation, LINK_DEAD } = await import("../api/src/platform/client-identity/activation.ts");
const { CLIENT_SIGN_IN_LIMIT, CLIENT_SIGN_IN_REFUSED, ClientPasswordSignIn, MERGED } = await import("../api/src/platform/client-identity/sign-in.ts");
const { MIN_REFUSAL_MS } = await import("../api/src/platform/identity/session/sign-in.ts");
const { CLIENT_CREDENTIAL_PORT, CognitoClientCredentialNotSetUp, LocalClientCredential, SCRYPT, clientCredentialPortFromConfig } = await import("../api/src/platform/client-identity/credential.ts");
const feature = (await import("../api/src/features/platform-client-identity.ts")).default;

const clock = new (class extends PlatformClock { t = Date.now(); override now() { return this.t; } })();
const SIGNING = "pf4pa-shared-local-secret-0123456789abcdef";
const firmLocal = new LocalIdentity(SIGNING, () => clock.now());
const clientLocal = new ClientLocalIdentity(SIGNING, () => clock.now());
// The app's settings are OWASP's (SCRYPT); the suite derives with a small N so it runs in seconds. One check below runs SCRYPT itself.
const FAST = { N: 2 ** 10, r: 8, p: 1, keyLen: 64, saltLen: 16 };

async function makeApp(o: { credential?: unknown; clientPort?: unknown } = {}) {
  const providers = [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: firmLocal }, PlatformIdentity, PlatformGuard, { provide: APP_GUARD, useExisting: PlatformGuard },
    { provide: CLIENT_IDENTITY_PORT, useValue: o.clientPort ?? clientLocal }, ClientIdentity, { provide: CLIENT_CREDENTIAL_PORT, useValue: o.credential ?? new LocalClientCredential(FAST) }, ClientActivation, ClientPasswordSignIn,
    ClientGuard, { provide: APP_GUARD, useExisting: ClientGuard }, { provide: APP_INTERCEPTOR, useClass: FirmWallsInterceptor }];
  @Module({ controllers: [PortalController, PortalActivationController, PortalSignInController] as never[], providers: providers as never[] }) class TestApp {}
  const app = await NestFactory.create(TestApp, { logger: false });
  await app.listen(0, "127.0.0.1");
  return { app, base: `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}` };
}

const apps: { close(): Promise<void> }[] = [];
const secrets: string[] = [];   // every password and token used: none may appear on a line, a log or an answer
try {
  const { PrismaPg } = await import("@prisma/adapter-pg");
  const { PrismaClient } = await import("@prisma/client");
  const owner = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
  await seedSampleFirms(owner);
  await owner.$disconnect();
  const FA = sql(`select id from platform_firm where key = 'sample-firm'`), FB = sql(`select id from platform_firm where key = 'sample-solo'`);
  // People and accounts (firm A unless named); each account PENDING_ACTIVATION with links written below.
  const P = Array.from({ length: 12 }, () => randomUUID()), U = Array.from({ length: 12 }, () => randomUUID());
  const emailOf = (i: number) => `client.${i}@example.test`;
  const PM = randomUUID();   // the survivor a merged-away person (P[6]) was merged into
  sql(`set session_replication_role = replica;
    insert into fo_sales_setup (firm_id) values ('${FA}'), ('${FB}');
    insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at, merged_into_id) values
      ${P.map((p, i) => `('${p}', '${i === 9 ? FB : FA}', 'Client', '${i}', '${emailOf(i)}', 'seed:pf4pa', now(), null)`).join(", ")}, ('${PM}', '${FA}', 'Client', 'M', 'client.m@example.test', 'seed:pf4pa', now(), null);
    update fo_person set merged_into_id = '${PM}', merged_at = now() where id = '${P[6]}';
    insert into platform_client_account (id, firm_id, person_id, email, status) values
      ${U.map((u, i) => `('${u}', '${i === 9 ? FB : FA}', '${P[i]}', '${emailOf(i)}', '${i === 8 ? "ACTIVE" : "PENDING_ACTIVATION"}')`).join(", ")};`);
  const DAY = 86_400_000;
  /** A link as PF-4pw writes one: 32 random bytes in base64url, its SHA-256 stored, 7 days from `at`. */
  const link = (i: number, o: { at?: number; voided?: boolean } = {}) => {
    const token = randomBytes(32).toString("base64url"), at = o.at ?? clock.now(), firm = i === 9 ? FB : FA;
    secrets.push(token);
    sql(`insert into platform_client_invitation (id, firm_id, account_id, token_hash, expires_at, created_by, created_at, voided_at) values
      ('${randomUUID()}', '${firm}', '${U[i]}', '${createHash("sha256").update(token, "utf8").digest("hex")}', to_timestamp(${(at + 7 * DAY) / 1000}), 'staff:pf4pa-seed', to_timestamp(${at / 1000}), ${o.voided ? "now()" : "null"})`);
    return token;
  };
  const pw = (s: string) => { secrets.push(s); return s; };
  const status = (i: number) => sql(`select status from platform_client_account where id = '${U[i]}'`);
  const lines = (i: number, action = "platform.client.activated") => Number(sql(`select count(*) from audit_event where entity = 'platform_client_account' and entity_key = '${U[i]}' and action = '${action}'`));
  const events = (i: number) => Number(sql(`select count(*) from fo_portal_activity_event where person_id = '${P[i]}' and kind = 'SIGN_IN' and source = 'portal'`));
  const usedAt = (token: string) => sql(`select coalesce(used_at::text, '') from platform_client_invitation where token_hash = '${createHash("sha256").update(token, "utf8").digest("hex")}'`);

  ok("PF-4pa pass: the feature registers the activation controller, ClientActivation and the password port", feature.controllers.includes(PortalActivationController) && (feature.providers as unknown[]).includes(ClientActivation) && (feature.providers as unknown[]).some((p) => (p as { provide?: unknown }).provide === CLIENT_CREDENTIAL_PORT));
  ok("PF-4pa pass: with PLATFORM_IDENTITY=local the password port is the local scrypt adapter, else the refusing one",
    clientCredentialPortFromConfig().via === (process.env.PLATFORM_IDENTITY === "local" ? "local" : "cognito"));
  const A = await makeApp(); apps.push(A.app);
  const activate = (firmKey: string, token: string, password: unknown) => call(A.base, "POST", `/api/portal/invitations/${encodeURIComponent(firmKey)}/${encodeURIComponent(token)}/activate`, { body: { password } });

  // 1. A live link and a 12-character password → a session; the account ACTIVE, the link used, one line, one event.
  const t0 = link(0), p0 = pw("twelve-chars");
  const r0 = await activate("sample-firm", t0, p0);
  ok("PF-4pa pass: a live link and a 12-character password → 200 with a session (Bearer)", r0.status === 200 && typeof r0.body.token === "string" && r0.body.tokenType === "Bearer" && r0.body.firmKey === "sample-firm", r0.body);
  const me = await call(A.base, "GET", "/api/portal/me", { token: r0.body.token });
  ok("PF-4pa pass: the session reads /api/portal/me as that client", me.status === 200 && me.body.accountId === U[0], me.body);
  ok("PF-4pa pass: the account is ACTIVE, the link used, last sign-in set", status(0) === "ACTIVE" && usedAt(t0) !== "" && sql(`select last_sign_in_at is not null from platform_client_account where id = '${U[0]}'`) === "t");
  ok("PF-4pa pass: one platform.client.activated line as the client (person:<id>, CLIENT), status before and after", lines(0) === 1
    && sql(`select actor_type::text || ' ' || actor || ' ' || (detail->>'status_before') || '>' || (detail->>'status_after') from audit_event where entity_key = '${U[0]}' and action = 'platform.client.activated'`) === `CLIENT person:${P[0]} PENDING_ACTIVATION>ACTIVE`);
  ok("PF-4pa pass: one SIGN_IN event through FO-14's recordPortalActivity (source portal)", events(0) === 1);
  // 2. The same link again → the 404 in the words, nothing changes.
  const again = await activate("sample-firm", t0, pw("another-password-1"));
  ok("PF-4pa fail: the same link again → 404 in the words, no second line or event", again.status === 404 && again.body.detail === LINK_DEAD && lines(0) === 1 && events(0) === 1, again.body);
  // A used link stays dead even when its account is PENDING_ACTIVATION again (revoked, then re-invited: AG-15-8).
  sql(`update platform_client_account set status = 'REVOKED' where id = '${U[0]}'; update platform_client_account set status = 'PENDING_ACTIVATION' where id = '${U[0]}'`);
  const reinvited = await activate("sample-firm", t0, pw("another-password-2"));
  ok("PF-4pa fail: a used link of a re-invited account (PENDING_ACTIVATION again) → 404, no second line", reinvited.status === 404 && lines(0) === 1 && status(0) === "PENDING_ACTIVATION", reinvited.body);
  const tRe = link(0);
  ok("PF-4pa pass: the re-invitation's own link activates the account again", (await activate("sample-firm", tRe, pw("another-password-3"))).status === 200 && status(0) === "ACTIVE" && lines(0) === 2);
  // 3. Expiry on the fake clock: 7 days and 1 second → 404; 6 days 23 hours → passes.
  const tOld = link(1, { at: clock.now() - 7 * DAY - 1000 });
  const old = await activate("sample-firm", tOld, pw("twelve-chars-x"));
  ok("PF-4pa fail: a link 7 days and 1 second old → 404, the account still PENDING_ACTIVATION", old.status === 404 && old.body.detail === LINK_DEAD && status(1) === "PENDING_ACTIVATION", old.body);
  const tYoung = link(1, { at: clock.now() - 7 * DAY + 3600_000 });
  ok("PF-4pa pass: a link 6 days 23 hours old activates", (await activate("sample-firm", tYoung, pw("twelve-chars-y"))).status === 200 && status(1) === "ACTIVE");
  // 4. After a Resend (the earlier link voided, a fresh one issued), the first → 404 and the second activates.
  const tFirst = link(2, { voided: true }), tSecond = link(2);
  ok("PF-4pa fail: after a Resend the first link → 404", (await activate("sample-firm", tFirst, pw("twelve-chars-z"))).status === 404 && status(2) === "PENDING_ACTIVATION");
  ok("PF-4pa pass: after a Resend the second link activates", (await activate("sample-firm", tSecond, pw("twelve-chars-z"))).status === 200 && status(2) === "ACTIVE");
  // Every other live link of the account is voided on success.
  const tA = link(3), tB = link(3);
  ok("PF-4pa pass: activating one of two live links voids the other (one line names how many)", (await activate("sample-firm", tA, pw("twelve-chars-a"))).status === 200
    && sql(`select count(*) from platform_client_invitation where account_id = '${U[3]}' and voided_at is not null and used_at is null`) === "1"
    && sql(`select detail->>'otherLinksVoided' from audit_event where entity_key = '${U[3]}' and action = 'platform.client.activated'`) === "1");
  ok("PF-4pa fail: the voided other link → 404", (await activate("sample-firm", tB, pw("twelve-chars-b"))).status === 404);
  // 5. A link voided by a revoke, and a merged-away person's link → 404.
  const tRev = link(4); sql(`update platform_client_invitation set voided_at = now() where account_id = '${U[4]}'; update platform_client_account set status = 'REVOKED' where id = '${U[4]}'`);
  ok("PF-4pa fail: a link voided by a revoke → 404, the account still REVOKED", (await activate("sample-firm", tRev, pw("twelve-chars-r"))).status === 404 && status(4) === "REVOKED");
  const tMerged = link(6);
  const merged = await activate("sample-firm", tMerged, pw("twelve-chars-m"));
  ok("PF-4pa fail: a merged-away person's link → 404 in the words", merged.status === 404 && merged.body.detail === LINK_DEAD && status(6) === "PENDING_ACTIVATION", merged.body);
  // 6. Another firm's key, a malformed token, an unknown token → 404, and no line.
  const tB9 = link(9), before = Number(sql(`select count(*) from audit_event`));
  ok("PF-4pa fail: firm A's key with firm B's token → 404", (await activate("sample-firm", tB9, pw("twelve-chars-f"))).status === 404 && status(9) === "PENDING_ACTIVATION");
  ok("PF-4pa fail: an unknown firm key → 404", (await activate("no-such-firm", tB9, pw("twelve-chars-f"))).status === 404);
  const bad = await activate("sample-firm", "not-a-token", pw("twelve-chars-g"));
  ok("PF-4pa fail: a malformed token → 404 in the words and no line", bad.status === 404 && bad.body.detail === LINK_DEAD && Number(sql(`select count(*) from audit_event`)) === before, bad.body);
  ok("PF-4pa fail: an unknown (well-formed) token → 404", (await activate("sample-firm", randomBytes(32).toString("base64url"), pw("twelve-chars-h"))).status === 404);
  ok("PF-4pa pass: firm B's own key with its token activates", (await activate("sample-solo", tB9, pw("twelve-chars-f"))).status === 200 && status(9) === "ACTIVE");
  // An account that is not PENDING_ACTIVATION (already ACTIVE) → 404 even with a live link.
  const tActive = link(8);
  ok("PF-4pa fail: a live link of an account that is not PENDING_ACTIVATION → 404", (await activate("sample-firm", tActive, pw("twelve-chars-i"))).status === 404 && usedAt(tActive) === "");
  // 7. The password rules: each refusal 422 naming `password`; the link still live and the account still PENDING_ACTIVATION.
  const t5 = link(5);
  const rules: [string, unknown, boolean][] = [["11 characters", "elevenchars", false], ["257 characters", "x".repeat(257), false], ["only spaces", " ".repeat(20), false], ["the account's email", emailOf(5), false], ["the email in capitals with spaces", `  ${emailOf(5).toUpperCase()} `, false], ["the email with an invisible space after it (U+200B)", `${emailOf(5)}\u200b`, false], ["twelve invisible spaces (U+200B)", "\u200b".repeat(12), false], ["twelve lone surrogates", "\ud800".repeat(12), false], ["a number, not text", 123456789012, false], ["missing", undefined, false]];
  for (const [what, value] of rules) {
    if (typeof value === "string") secrets.push(value);
    const r = await activate("sample-firm", t5, value);
    ok(`PF-4pa fail: a password that is ${what} → 422 naming password; the link still live`, r.status === 422 && r.body.fields && Object.keys(r.body.fields).includes("password") && usedAt(t5) === "" && status(5) === "PENDING_ACTIVATION", r.body);
  }
  const extra = await activate("sample-firm", t5, undefined).then(() => call(A.base, "POST", `/api/portal/invitations/sample-firm/${t5}/activate`, { body: { password: "twelve-chars-k", email: "x@y.z" } }));
  ok("PF-4pa fail: an unknown field beside the password → 422, nothing changes", extra.status === 422 && status(5) === "PENDING_ACTIVATION", extra.body);
  ok("PF-4pa pass: exactly 256 characters activates", (await activate("sample-firm", t5, pw("y".repeat(256)))).status === 200 && status(5) === "ACTIVE");
  // 8. Two activations of one link at once: one 200, one 404, one line.
  const t7 = link(7);
  const both = await Promise.all([activate("sample-firm", t7, pw("twelve-chars-c1")), activate("sample-firm", t7, pw("twelve-chars-c2"))]);
  ok("PF-4pa fail: two activations of one link at once → one 200, one 404, one line, one event", both.map((r) => r.status).sort().join(",") === "200,404" && lines(7) === 1 && events(7) === 1, both.map((r) => r.status));
  ok("PF-4pa pass (review nit): the credential's set_at is the app's clock, the same moment as the link's used_at",
    sql(`select c.set_at = i.used_at from platform_client_credential c join platform_client_invitation i on i.account_id = c.account_id and i.used_at is not null where c.account_id = '${U[5]}'`) === "t");
  // 8b. Races with writers that take no portal-access lock (breaker m1, m2): another connection holds an uncommitted change.
  const { Client } = await import("pg");
  const holder = new Client({ connectionString: urlOf(DB) }); await holder.connect();
  /** Until the activation waits on a lock the holder keeps (review nit: polled in pg_locks, not a fixed sleep). */
  const waiting = async () => { for (let i = 0; i < 200; i++) { if (Number(sql(`select count(*) from pg_locks where not granted and pid <> ${holderPid}`)) > 0) return true; await new Promise((r) => setTimeout(r, 25)); } return false; };
  const holderPid = Number((await holder.query("select pg_backend_pid() as p")).rows[0].p);
  try {
    const tRv = link(11);
    await holder.query("begin"); await holder.query(`update platform_client_account set status = 'REVOKED' where id = $1`, [U[11]]);
    const pend = activate("sample-firm", tRv, pw("twelve-chars-revrace"));
    const rvWaited = await waiting(); await holder.query("commit");
    const rv = await pend;
    ok("PF-4pa fail (breaker m1): a revoke committed while the activation waits on the account row → 404; the account stays REVOKED, no line", rvWaited && rv.status === 404 && status(11) === "REVOKED" && lines(11) === 0, { rvWaited, s: rv.status, a: status(11) });
    sql(`update platform_client_account set status = 'PENDING_ACTIVATION' where id = '${U[11]}'`);
    const tMg = link(11);
    await holder.query("begin"); await holder.query("set session_replication_role = replica"); await holder.query(`update fo_person set merged_into_id = $1, merged_at = now() where id = $2`, [PM, P[11]]);
    const pendM = activate("sample-firm", tMg, pw("twelve-chars-mergerace"));
    const mgWaited = await waiting(); await holder.query("commit");
    const mg = await pendM;
    ok("PF-4pa fail (breaker m2): a merge committed while the activation waits on the person row → 404; the account stays PENDING_ACTIVATION", mgWaited && mg.status === 404 && status(11) === "PENDING_ACTIVATION" && lines(11) === 0, { mgWaited, s: mg.status, a: status(11) });
    sql(`set session_replication_role = replica; update fo_person set merged_into_id = null, merged_at = null where id = '${P[11]}'`);
  } finally { await holder.end(); }
  // 9. The credential: a hash, a salt and its settings; never the password. verify agrees.
  const cred = sql(`select hash || '|' || salt || '|' || params from platform_client_credential where account_id = '${U[0]}'`);
  ok("PF-4pa pass: the credential table holds a scrypt hash, salt and settings, not the password", /^[A-Za-z0-9+/]{86}==\|[A-Za-z0-9+/]{22}==\|scrypt:N=1024,r=8,p=1,len=64$/.test(cred) && !cred.includes("another-password-3"), cred);
  const { PrismaPg: PP } = await import("@prisma/adapter-pg");
  const reader = new PrismaClient({ adapter: new PP({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
  const fast = new LocalClientCredential(FAST);
  const okPw = await fast.verify(reader as never, { firmId: FA, accountId: U[0] }, "another-password-3"), badPw = await fast.verify(reader as never, { firmId: FA, accountId: U[0] }, "twelve-chars!");
  ok("PF-4pa pass/fail: the stored password verifies; a wrong one does not", okPw === true && badPw === false, { okPw, badPw });
  await reader.$disconnect();
  ok("PF-4pa fail: the database refuses a credential row whose hash is not base64 (a password stored by mistake)",
    (() => { try { sql(`insert into platform_client_credential (account_id, firm_id, hash, salt, params) values ('${U[10]}', '${FA}', 'my password is here', 'AAAAAAAAAAAAAAAAAAAAAA==', 'scrypt:N=1,r=1,p=1,len=1')`); return false; } catch (e) { return /platform_client_credential_hash_ok/.test(String((e as { stderr?: unknown }).stderr ?? e)); } })());
  // The app's own settings are OWASP's line (N=2^17, r=8, p=1); one derivation with them runs (128 MiB, within maxmem).
  const real = await new LocalClientCredential().prepare(pw("owasp-settings-check"));
  ok("PF-4pa pass: the app's settings are N=2^17, r=8, p=1 (Sample: OWASP's scrypt line), and a derivation with them runs", SCRYPT.N === 131072 && SCRYPT.r === 8 && SCRYPT.p === 1 && real.params === "scrypt:N=131072,r=8,p=1,len=64" && real.hash.length === 88, real.params);
  // 10. With sign-in not local: activation answers the refusal, and the link stays live.
  const off = await makeApp({ credential: new CognitoClientCredentialNotSetUp(), clientPort: { via: "cognito", verify: async () => { throw new Error("no"); } } }); apps.push(off.app);
  const t10 = link(10);
  const offR = await call(off.base, "POST", `/api/portal/invitations/sample-firm/${t10}/activate`, { body: { password: pw("twelve-chars-o") } });
  ok("PF-4pa fail: with PLATFORM_IDENTITY not local → 401 SIGN_IN_NOT_SET_UP; the link stays live, no credential, no line", offR.status === 401 && offR.body.code === "SIGN_IN_NOT_SET_UP" && usedAt(t10) === "" && status(10) === "PENDING_ACTIVATION" && lines(10) === 0
    && sql(`select count(*) from platform_client_credential where account_id = '${U[10]}'`) === "0", offR.body);
  ok("PF-4pa pass: the same link then activates on a local server", (await activate("sample-firm", t10, pw("twelve-chars-o"))).status === 200);
  // 11. A closed firm → PF-4p's 401 FIRM_CLOSED.
  const t11 = link(11); sql(`update platform_firm set status = 'DELETED' where id = '${FA}'`);
  const closed = await activate("sample-firm", t11, pw("twelve-chars-d"));
  sql(`update platform_firm set status = 'ACTIVE' where id = '${FA}'`);
  ok("PF-4pa fail: a closed firm's link → 401 FIRM_CLOSED, the link still live", closed.status === 401 && closed.body.code === "FIRM_CLOSED" && usedAt(t11) === "", closed.body);

  // ------------------------------------------------------------------ PF-4pa part 2: sign-in with a password (BACKLOG PF-4pa, "Part 2")
  /** The password port, counting its asks (the limit is proved by the port not being asked). */
  class Counting extends LocalClientCredential { asked = 0; override async verify(...a: Parameters<InstanceType<typeof LocalClientCredential>["verify"]>) { this.asked++; return super.verify(...a); } }
  const counting = new Counting(FAST);
  const S = await makeApp({ credential: counting }); apps.push(S.app);
  const signIn = (firmKey: string, email: string, password: string, from?: string) => { const t = performance.now(); return call(S.base, "POST", "/api/portal/session/sign-in", { body: { firmKey, email, password }, from }).then((r) => ({ ...r, ms: performance.now() - t })); };
  const refusedLines = (i: number) => lines(i, "platform.client.sign_in_refused");
  const allRefused = () => Number(sql(`select count(*) from audit_event where action = 'platform.client.sign_in_refused'`));
  const shape = (r: Res) => JSON.stringify({ s: r.status, c: r.body.code, d: r.body.detail });
  const REFUSED = JSON.stringify({ s: 401, c: "SIGN_IN_REFUSED", d: CLIENT_SIGN_IN_REFUSED });
  ok("PF-4pa part 2 pass: the feature registers the sign-in controller and ClientPasswordSignIn", feature.controllers.includes(PortalSignInController) && (feature.providers as unknown[]).includes(ClientPasswordSignIn));
  // 14. The right email and password → a session; last_sign_in_at moves; one sign_in line and one SIGN_IN event.
  const last1 = sql(`select last_sign_in_at::text from platform_client_account where id = '${U[1]}'`), ev1 = events(1), in1 = lines(1, "platform.client.sign_in");
  clock.t += 60_000;
  const good = await signIn("sample-firm", `  ${emailOf(1).toUpperCase()} `, "twelve-chars-y");
  ok("PF-4pa part 2 pass: the right email (any case, spaces at the ends) and password → 200 with a session", good.status === 200 && typeof good.body.token === "string" && good.body.tokenType === "Bearer" && good.body.firmKey === "sample-firm", good.body);
  const me1 = await call(S.base, "GET", "/api/portal/me", { token: good.body.token });
  ok("PF-4pa part 2 pass: the session reads /api/portal/me as that client", me1.status === 200 && me1.body.accountId === U[1], me1.body);
  ok("PF-4pa part 2 pass: a sign-in moves last_sign_in_at and writes one platform.client.sign_in line (as the client) and one SIGN_IN event",
    sql(`select last_sign_in_at::text from platform_client_account where id = '${U[1]}'`) !== last1 && events(1) === ev1 + 1 && lines(1, "platform.client.sign_in") === in1 + 1
    && sql(`select actor_type::text || ' ' || actor from audit_event where entity_key = '${U[1]}' and action = 'platform.client.sign_in' order by at desc limit 1`) === `CLIENT person:${P[1]}`);
  // 15. A wrong password, an unknown email, an unknown firm, another firm's key: one 401 body, each no sooner than the floor.
  const refBefore = refusedLines(2), allBefore = allRefused(), evBefore = events(2);
  const wrong = await signIn("sample-firm", emailOf(2), pw("not-the-password-2"));
  const unknown = await signIn("sample-firm", "nobody.here@example.test", pw("not-the-password-u"));
  const noFirm = await signIn("no-such-firm", emailOf(1), "twelve-chars-y");
  const otherFirm = await signIn("sample-solo", emailOf(1), "twelve-chars-y");
  for (const [what, r] of [["a wrong password", wrong], ["an unknown email", unknown], ["an unknown firm", noFirm], ["another firm's key with this email and its right password", otherFirm]] as const)
    ok(`PF-4pa part 2 fail: ${what} → 401 SIGN_IN_REFUSED in the one set of words, no sooner than the floor (${MIN_REFUSAL_MS} ms)`, shape(r) === REFUSED && r.ms >= MIN_REFUSAL_MS - 2 && !r.body.token, { shape: shape(r), ms: Math.round(r.ms) });
  ok("PF-4pa part 2 fail: a wrong password writes one sign_in_refused line on the known account (no SIGN_IN event); the unknown email, firm and key write none",
    refusedLines(2) === refBefore + 1 && allRefused() === allBefore + 1 && events(2) === evBefore);
  ok("PF-4pa part 2 pass: the refused line names no email and no password", !sql(`select summary || detail::text from audit_event where entity_key = '${U[2]}' and action = 'platform.client.sign_in_refused' order by at desc limit 1`).includes("@"));
  ok("PF-4pa part 2 pass: firm B's own key with its client's email and password signs in", (await signIn("sample-solo", emailOf(9), "twelve-chars-f")).status === 200);
  // 16. The right password on a suspended, revoked, not-yet-active or merged-away account: its own words; a wrong one stays the 401.
  sql(`update platform_client_account set status = 'SUSPENDED' where id = '${U[3]}'; update platform_client_account set status = 'REVOKED' where id = '${U[5]}'`);
  const paused = await signIn("sample-firm", emailOf(3), "twelve-chars-a"), pausedWrong = await signIn("sample-firm", emailOf(3), pw("twelve-chars-wrong3"));
  ok("PF-4pa part 2 fail: a suspended account with the right password → 401 CLIENT_PAUSED, one refused line, no session", paused.status === 401 && paused.body.code === "CLIENT_PAUSED" && !paused.body.token && refusedLines(3) === 2, { b: paused.body, n: refusedLines(3) });
  ok("PF-4pa part 2 pass: a suspended account with a wrong password → the one 401 SIGN_IN_REFUSED (its state is said only after the right password)", shape(pausedWrong) === REFUSED);
  const revoked = await signIn("sample-firm", emailOf(5), "y".repeat(256));
  ok("PF-4pa part 2 fail: a revoked account with the right password → 401 CLIENT_REVOKED, no session", revoked.status === 401 && revoked.body.code === "CLIENT_REVOKED" && !revoked.body.token, revoked.body);
  sql(`update platform_client_account set status = 'ACTIVE' where id = '${U[3]}'`);
  ok("PF-4pa part 2 pass: the same account active again signs in with that password", (await signIn("sample-firm", emailOf(3), "twelve-chars-a")).status === 200);
  sql(`set session_replication_role = replica; update fo_person set merged_into_id = '${PM}', merged_at = now() where id = '${P[10]}'`);
  const mergedAway = await signIn("sample-firm", emailOf(10), "twelve-chars-o");
  sql(`set session_replication_role = replica; update fo_person set merged_into_id = null, merged_at = null where id = '${P[10]}'`);
  ok("PF-4pa part 2 fail: a merged-away record's account with the right password → 401 CLIENT_MERGED in #4572's words, no session", mergedAway.status === 401 && mergedAway.body.code === "CLIENT_MERGED" && mergedAway.body.detail === MERGED && !mergedAway.body.token, mergedAway.body);
  ok("PF-4pa part 2 pass: the record unmerged, the same account signs in", (await signIn("sample-firm", emailOf(10), "twelve-chars-o")).status === 200);
  // 17. The limit: 5 wrong passwords per email and address in 15 minutes; the 6th try → the 401 without asking the port.
  const X = "203.0.113.7", Y = "198.51.100.9";
  const five = []; for (let i = 0; i < CLIENT_SIGN_IN_LIMIT; i++) five.push(await signIn("sample-firm", emailOf(2), pw(`wrong-password-${i}x`), X));
  ok("PF-4pa part 2 pass: 5 wrong passwords from one address are each the one 401 and each asks the port", five.every((r) => shape(r) === REFUSED));
  const askedBefore = counting.asked, linesBefore = refusedLines(2);
  const sixth = await signIn("sample-firm", emailOf(2), "twelve-chars-z", X);
  ok("PF-4pa part 2 fail: the 6th try in 15 minutes from that address, with the right password → the same 401, the port not asked, no line, no sooner than the floor",
    shape(sixth) === REFUSED && counting.asked === askedBefore && refusedLines(2) === linesBefore && sixth.ms >= MIN_REFUSAL_MS - 2, { shape: shape(sixth), asked: counting.asked - askedBefore, ms: Math.round(sixth.ms) });
  // Lead 6's ruling (QA-831 on #4738): one neutral message for every refusal, the limited try included; never "don't match".
  const neutral = [wrong, unknown, noFirm, otherFirm, sixth];
  ok("PF-4pa part 2 pass (QA-831): a wrong password, an unknown email, an unknown firm, another firm's key and a limited try all answer the one neutral message",
    CLIENT_SIGN_IN_REFUSED === "That didn't work. If you're sure of your password, wait 15 minutes and try again." && neutral.every((r) => r.status === 401 && r.body.code === "SIGN_IN_REFUSED" && r.body.detail === CLIENT_SIGN_IN_REFUSED), neutral.map((r) => r.body.detail));
  ok("PF-4pa part 2 fail (QA-831): no refusal says the email and password don't match (the limited try had the right password)",
    neutral.every((r) => !/don.t match/i.test(r.text)), neutral.map((r) => r.body.detail));   // the old words themselves, not the staff door's constant: main's #4754 gave the staff door these same neutral words
  ok("PF-4pa part 2 pass: the same email from another address still signs in", (await signIn("sample-firm", emailOf(2), "twelve-chars-z", Y)).status === 200);
  clock.t += 15 * 60_000 + 1000;
  ok("PF-4pa part 2 pass: after 15 minutes the right password from the first address signs in", (await signIn("sample-firm", emailOf(2), "twelve-chars-z", X)).status === 200);
  // 17b. Copilot on #4759: a session is never cached (no-store, as the staff sign-in doors), on sign-in and on activation.
  ok("PF-4pa part 2 pass (Copilot #4759): a sign-in's answer with a session is Cache-Control: no-store, and so is activation's", good.cache === "no-store" && r0.cache === "no-store", { signIn: good.cache, activate: r0.cache });
  ok("PF-4pa part 2 fail (Copilot #4759): a refused sign-in is no-store too (nothing of a sign-in is kept by a cache)", wrong.cache === "no-store" && sixth.cache === "no-store", { wrong: wrong.cache, sixth: sixth.cache });
  // 17c. Copilot on #4759: a firm closed while the password is checked → FIRM_CLOSED, no token, nothing written.
  {
    const { Client: C2 } = await import("pg");
    const closer = new C2({ connectionString: urlOf(DB) }); await closer.connect();
    try {
      const closerPid = Number((await closer.query("select pg_backend_pid() as p")).rows[0].p);
      const last = sql(`select last_sign_in_at::text from platform_client_account where id = '${U[1]}'`), inN = lines(1, "platform.client.sign_in"), evN = events(1);
      await closer.query("begin"); await closer.query(`update platform_firm set status = 'DELETED' where id = $1`, [FA]);
      const pend = signIn("sample-firm", emailOf(1), "twelve-chars-y", "192.0.2.50");
      let waited = false;
      for (let i = 0; i < 400 && !waited; i++) { waited = Number(sql(`select count(*) from pg_locks where not granted and pid <> ${closerPid}`)) > 0; if (!waited) await new Promise((r) => setTimeout(r, 25)); }
      await closer.query("commit");
      const raced = await pend;
      ok("PF-4pa part 2 fail (Copilot #4759): a firm closed while the sign-in waits on the firm row → 401 FIRM_CLOSED, no token, last sign-in unmoved, no line, no event",
        waited && raced.status === 401 && raced.body.code === "FIRM_CLOSED" && !raced.body.token && sql(`select last_sign_in_at::text from platform_client_account where id = '${U[1]}'`) === last && lines(1, "platform.client.sign_in") === inN && events(1) === evN,
        { waited, s: raced.status, b: raced.body });
    } finally { await closer.end(); sql(`update platform_firm set status = 'ACTIVE' where id = '${FA}'`); }
    ok("PF-4pa part 2 pass (Copilot #4759): the firm open again, the same client signs in", (await signIn("sample-firm", emailOf(1), "twelve-chars-y", "192.0.2.50")).status === 200);
  }
  // 18. A missing field is 422 naming it (PF-28); with sign-in not local the door answers the not-set-up 401 and writes nothing.
  const noPw = await call(S.base, "POST", "/api/portal/session/sign-in", { body: { firmKey: "sample-firm", email: emailOf(1) } });
  ok("PF-4pa part 2 fail: no password field → 422 naming password", noPw.status === 422 && !!noPw.body.fields && Object.keys(noPw.body.fields).includes("password"), noPw.body);
  const offIn = await call(off.base, "POST", "/api/portal/session/sign-in", { body: { firmKey: "sample-firm", email: emailOf(1), password: "twelve-chars-y" } });
  ok("PF-4pa part 2 fail: with PLATFORM_IDENTITY not local → 401 SIGN_IN_NOT_SET_UP, no session", offIn.status === 401 && offIn.body.code === "SIGN_IN_NOT_SET_UP" && !offIn.body.token, offIn.body);
  ok("PF-4pa part 2 pass: no sign-in answer echoes the password", ![good, wrong, unknown, paused, sixth].some((r) => r.text.includes("twelve-chars") || r.text.includes("not-the-password")));
  // 12. No password, email or token on any audit line, log line or answer.
  const trail = sql(`select coalesce(string_agg(summary || ' ' || coalesce(detail::text, ''), ' | '), '') from audit_event where entity = 'platform_client_account'`);
  const leakedTrail = secrets.filter((s) => s.trim().length >= 11 && trail.includes(s));
  ok("PF-4pa pass: no password or token on any audit line, and no email (no @)", leakedTrail.length === 0 && !trail.includes("@"), leakedTrail.map((s) => s.slice(0, 4)));
  const logText = logged.join("");
  const leakedLog = secrets.filter((s) => s.trim().length >= 11 && logText.includes(s));
  ok("PF-4pa pass: no password or token on any log line this process wrote", leakedLog.length === 0, leakedLog.map((s) => s.slice(0, 4)));
  ok("PF-4pa pass: no answer echoes the password or the token", !r0.text.includes(p0) && !r0.text.includes(t0) && !again.text.includes(t0));
  // 13. The rollback (P-601): run on this scratch database, then the migration again.
  const FOLDER = readdirSync(MIG).find((x) => /^\d{14}_platform-client-identity__pf4pa_client_credential$/.test(x)) ?? "", RB = join(MIG, FOLDER, "rollback.sql");
  sql(`create table if not exists "_prisma_migrations" (migration_name text); insert into "_prisma_migrations" (migration_name) values ('${FOLDER}')`);
  const rolled = !!FOLDER && psqlFile(RB);
  ok("PF-4pa pass (P-601): the rollback runs in one transaction, drops the table and clears its own _prisma_migrations row",
    rolled && sql(`select count(*) from pg_class where relname = 'platform_client_credential'`) === "0" && sql(`select count(*) from "_prisma_migrations" where migration_name = '${FOLDER}'`) === "0", { FOLDER, rolled });
  ok("PF-4pa fail (P-601): after the rollback the migration applies again, with PF-12's wall", psqlFile(join(MIG, FOLDER, "migration.sql"))
    && sql(`select relrowsecurity and relforcerowsecurity from pg_class where relname = 'platform_client_credential'`) === "t" && sql(`select count(*) from pg_policy where polname = 'pf12_firm' and polrelid = 'platform_client_credential'::regclass`) === "1");
} finally {
  for (const a of apps) await a.close().catch(() => undefined);
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for the next run's drop */ }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
