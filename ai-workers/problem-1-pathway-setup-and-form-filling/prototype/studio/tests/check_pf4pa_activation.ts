// PF-4pa part 1 (R1.62; BACKLOG PF-4pa; AG-15-3, -1, -2, -38): a client opens the invitation link, sets a password and is signed in.
// Each rule with a pass and a fail, on a fake clock: a live link → 200 and a session, the account ACTIVE, one audit line, one SIGN_IN
// event; a used, expired, resent-away, voided, merged-away, other-firm or malformed link → the one 404 in the words; the password rules
// (12 to 256, not only spaces, not the email) → 422 naming `password`, the link still live; two at once → one 200; no password, email or
// token on any line, log or answer; the credential is a hash; with sign-in not local the link stays live; the migration and its rollback.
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
type Res = { status: number; body: Body; text: string };
const call = async (base: string, method: string, path: string, o: { token?: string; body?: unknown } = {}): Promise<Res> => {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (o.token) headers.authorization = `Bearer ${o.token}`;
  const r = await fetch(`${base}${path}`, { method, headers, body: o.body === undefined ? undefined : JSON.stringify(o.body) });
  const text = await r.text();
  let body: Body = {}; try { body = JSON.parse(text) as Body; } catch { /* not JSON: text only */ }
  return { status: r.status, body, text };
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
const { PortalActivationController, PortalController } = await import("../api/src/platform/client-identity/routes.ts");
const { ClientActivation, LINK_DEAD } = await import("../api/src/platform/client-identity/activation.ts");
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
    { provide: CLIENT_IDENTITY_PORT, useValue: o.clientPort ?? clientLocal }, ClientIdentity, { provide: CLIENT_CREDENTIAL_PORT, useValue: o.credential ?? new LocalClientCredential(FAST) }, ClientActivation,
    ClientGuard, { provide: APP_GUARD, useExisting: ClientGuard }, { provide: APP_INTERCEPTOR, useClass: FirmWallsInterceptor }];
  @Module({ controllers: [PortalController, PortalActivationController] as never[], providers: providers as never[] }) class TestApp {}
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
  try {
    const tRv = link(11);
    await holder.query("begin"); await holder.query(`update platform_client_account set status = 'REVOKED' where id = $1`, [U[11]]);
    const pend = activate("sample-firm", tRv, pw("twelve-chars-revrace"));
    await new Promise((r) => setTimeout(r, 1000)); await holder.query("commit");
    const rv = await pend;
    ok("PF-4pa fail (breaker m1): a revoke committed while the activation waits on the account row → 404; the account stays REVOKED, no line", rv.status === 404 && status(11) === "REVOKED" && lines(11) === 0, { s: rv.status, a: status(11) });
    sql(`update platform_client_account set status = 'PENDING_ACTIVATION' where id = '${U[11]}'`);
    const tMg = link(11);
    await holder.query("begin"); await holder.query("set session_replication_role = replica"); await holder.query(`update fo_person set merged_into_id = $1, merged_at = now() where id = $2`, [PM, P[11]]);
    const pendM = activate("sample-firm", tMg, pw("twelve-chars-mergerace"));
    await new Promise((r) => setTimeout(r, 1000)); await holder.query("commit");
    const mg = await pendM;
    ok("PF-4pa fail (breaker m2): a merge committed while the activation waits on the person row → 404; the account stays PENDING_ACTIVATION", mg.status === 404 && status(11) === "PENDING_ACTIVATION" && lines(11) === 0, { s: mg.status, a: status(11) });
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
