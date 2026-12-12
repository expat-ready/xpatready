// CP1-PASSWORD (GJ10; CR-644; ids CP-1-9, CP-1-14, CP-1-76, CP-1-96): a client's forgotten password, a change of password and
// sign-out of all devices, each rule with a pass and a fail, on a fake clock:
//   forgot: a known email and an unknown one (and an unknown firm, a paused account) get the same 202 body; only the known ACTIVE
//     account gets a link (one email, one line, the hash only); a second request keeps the first link live (a use voids every other); over the limit nothing is sent;
//   reset: a live link sets the password (the old one refused at sign-in, the new one signs in), every older session 401, the link
//     used, one line; the same link again, an expired link (30 minutes and 1 second), a voided link, another firm's key, a malformed
//     token and a paused account's link → the one 404; the password rules → 422 naming password, the link still live;
//   change: a wrong current password → 422 on currentPassword, one refused line, nothing changes; the right one → the new password,
//     the older session 401, this device's fresh session 200, one line; the 6th wrong try → 429;
//   sign out of all devices: PF-4p's session/end ends two sessions at once;
//   no password, token or email on any line, log or answer; the migration and its rollback.
// One process: a scratch database (every migration, PF-3's Sample seed) and a small Nest app; MessagePort is a stub that keeps what
// it was given. US$0.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_cp1_password.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR, NestFactory } from "@nestjs/core";
import { execFileSync, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_cp1pw_scratch_${process.pid}`;
const urlOf = (db: string) => `postgresql://xr_studio@127.0.0.1:54329/${db}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const psqlFile = (f: string) => { try { execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-1", "-f", f], { stdio: ["ignore", "ignore", "pipe"] }); return true; } catch { return false; } };

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };
const logged: string[] = [];
for (const s of [process.stdout, process.stderr]) { const w = s.write.bind(s); s.write = ((c: unknown, ...a: unknown[]) => { logged.push(String(c)); return (w as (...x: unknown[]) => boolean)(c, ...a); }) as typeof s.write; }

type Body = Record<string, any>;   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
type Res = { status: number; body: Body; text: string; cache: string | null };
const call = async (base: string, method: string, path: string, o: { token?: string; body?: unknown; from?: string } = {}): Promise<Res> => {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (o.from) headers["x-forwarded-for"] = o.from;
  if (o.token) headers.authorization = `Bearer ${o.token}`;
  const r = await fetch(`${base}${path}`, { method, headers, body: o.body === undefined ? undefined : JSON.stringify(o.body) });
  const text = await r.text();
  let body: Body = {}; try { body = JSON.parse(text) as Body; } catch { /* text only */ }
  return { status: r.status, body, text, cache: r.headers.get("cache-control") };
};

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = urlOf(DB);
for (const k of Object.keys(process.env)) if (/^PLATFORM_/.test(k)) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";
process.env.STUDIO_PUBLIC_URL = "http://portal.example.test";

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
const { PortalController, PortalSignInController } = await import("../api/src/platform/client-identity/routes.ts");
const { ClientPasswordSignIn } = await import("../api/src/platform/client-identity/sign-in.ts");
const { CLIENT_CREDENTIAL_PORT, CognitoClientCredentialNotSetUp, LocalClientCredential } = await import("../api/src/platform/client-identity/credential.ts");
const { CHANGE_LIMIT, CURRENT_WRONG, FORGOT_ACTOR, FORGOT_EMAIL_LIMIT, FORGOT_LIMIT, SAME_AS_CURRENT, FORGOT_SENT, PORTAL_PASSWORD_MESSAGES, RESET_DEAD, RESET_MINUTES, ClientPassword, PortalPasswordController, resetHashOf } = await import("../api/src/platform/client-identity/password.ts");
const feature = (await import("../api/src/features/platform-client-password.ts")).default;

const clock = new (class extends PlatformClock { t = Date.now(); override now() { return this.t; } })();
const SIGNING = "cp1pw-shared-local-secret-0123456789abcdef";
const firmLocal = new LocalIdentity(SIGNING, () => clock.now());
const clientLocal = new ClientLocalIdentity(SIGNING, () => clock.now());
const FAST = { N: 2 ** 10, r: 8, p: 1, keyLen: 64, saltLen: 16 };
const fastCredential = new LocalClientCredential(FAST);
/** MessagePort stub: keeps every message it was given; `refuse` answers SUPPRESSED as a suppressed address would. */
const mail = { sent: [] as { address: string; subject: string; text: string; person: unknown }[], refuse: false, throws: false, dispatched: 0 };
const messages = {
  async send(_tx: unknown, m: { address: string; person?: unknown; content: { subject: string; text: string } }) {
    if (mail.throws) throw new Error("message port down");
    if (mail.refuse) return { outboxId: randomUUID(), state: "SUPPRESSED" as const, reason: "SUPPRESSED_BOUNCE", repeated: false };
    mail.sent.push({ address: m.address, subject: m.content.subject, text: m.content.text, person: m.person });
    return { outboxId: randomUUID(), state: "QUEUED" as const, reason: null, repeated: false };
  },
  async dispatch() { mail.dispatched++; },
};

async function makeApp(o: { credential?: unknown } = {}) {
  const providers = [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: firmLocal }, PlatformIdentity, PlatformGuard, { provide: APP_GUARD, useExisting: PlatformGuard },
    { provide: CLIENT_IDENTITY_PORT, useValue: clientLocal }, ClientIdentity, { provide: CLIENT_CREDENTIAL_PORT, useValue: o.credential ?? fastCredential }, ClientPasswordSignIn,
    { provide: PORTAL_PASSWORD_MESSAGES, useValue: messages }, ClientPassword,
    ClientGuard, { provide: APP_GUARD, useExisting: ClientGuard }, { provide: APP_INTERCEPTOR, useClass: FirmWallsInterceptor }];
  @Module({ controllers: [PortalController, PortalSignInController, PortalPasswordController] as never[], providers: providers as never[] }) class TestApp {}
  const app = await NestFactory.create(TestApp, { logger: false });
  await app.listen(0, "127.0.0.1");
  return { app, base: `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}` };
}

const apps: { close(): Promise<void> }[] = [];
const secrets: string[] = [];
try {
  const { PrismaPg } = await import("@prisma/adapter-pg");
  const { PrismaClient } = await import("@prisma/client");
  const owner = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
  await seedSampleFirms(owner);
  await owner.$disconnect();
  const FA = sql(`select id from platform_firm where key = 'sample-firm'`), FB = sql(`select id from platform_firm where key = 'sample-solo'`);
  // Accounts 0-7 in firm A, 8 in firm B; 6 is SUSPENDED; each ACTIVE one has a password (its hash only, written as the local adapter writes it).
  const N = 9, P = Array.from({ length: N }, () => randomUUID()), U = Array.from({ length: N }, () => randomUUID());
  const emailOf = (i: number) => `pw.client.${i}@example.test`, firmOf = (i: number) => (i === 8 ? FB : FA);
  const pwOf = Array.from({ length: N }, (_, i) => `first-password-${i}-sample`);
  secrets.push(...pwOf, ...Array.from({ length: N }, (_, i) => emailOf(i)));
  sql(`set session_replication_role = replica;
    insert into fo_sales_setup (firm_id) values ('${FA}'), ('${FB}');
    insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values ${P.map((p, i) => `('${p}', '${firmOf(i)}', 'Client', '${i}', '${emailOf(i)}', 'seed:cp1pw', now())`).join(", ")};
    insert into platform_client_account (id, firm_id, person_id, email, status, last_sign_in_at) values ${U.map((u, i) => `('${u}', '${firmOf(i)}', '${P[i]}', '${emailOf(i)}', '${i === 6 ? "SUSPENDED" : "ACTIVE"}', now() - interval '1 day')`).join(", ")};`);
  for (let i = 0; i < N; i++) {
    const h = await fastCredential.prepare(pwOf[i]);
    sql(`set session_replication_role = replica; insert into platform_client_credential (account_id, firm_id, hash, salt, params) values ('${U[i]}', '${firmOf(i)}', '${h.hash}', '${h.salt}', '${h.params}')`);
  }
  const lines = (i: number, action: string) => Number(sql(`select count(*) from audit_event where entity = 'platform_client_account' and entity_key = '${U[i]}' and action = '${action}'`));
  const allLines = () => Number(sql(`select count(*) from audit_event`));
  const resets = (i: number) => sql(`select count(*) || '/' || count(*) filter (where used_at is null and voided_at is null) from platform_client_password_reset where account_id = '${U[i]}'`);
  const tokenOfMail = (i: number) => { const m = [...mail.sent].reverse().find((x) => x.address === emailOf(i)); const t = /\/portal\/[a-z0-9-]+\/reset\/([A-Za-z0-9_-]{43})$/m.exec(m?.text ?? "")?.[1] ?? ""; if (t) secrets.push(t); return t; };

  ok("CP1-PASSWORD pass: the feature registers the password controller, ClientPassword and its MessagePort binding", feature.controllers.includes(PortalPasswordController) && (feature.providers as unknown[]).includes(ClientPassword) && (feature.providers as unknown[]).some((p) => (p as { provide?: unknown }).provide === PORTAL_PASSWORD_MESSAGES));
  const A = await makeApp(); apps.push(A.app);
  const signIn = (firmKey: string, email: string, password: string, from = "10.0.0.1") => call(A.base, "POST", "/api/portal/session/sign-in", { body: { firmKey, email, password }, from });
  const forgot = (firmKey: string, email: string, from = "10.0.0.2") => call(A.base, "POST", "/api/portal/password/forgot", { body: { firmKey, email }, from });
  const reset = (firmKey: string, token: string, password: unknown) => call(A.base, "POST", `/api/portal/password/reset/${encodeURIComponent(firmKey)}/${encodeURIComponent(token)}`, { body: { password } });

  // ---------------------------------------------------------------- forgot: the same answer whether or not an account exists
  const before = allLines(), sentBefore = mail.sent.length;
  const known = await forgot("sample-firm", emailOf(0));
  const unknown = await forgot("sample-firm", "nobody.here@example.test");
  const noFirm = await forgot("no-such-firm", emailOf(0));
  const paused = await forgot("sample-firm", emailOf(6));
  const otherFirm = await forgot("sample-firm", emailOf(8));   // firm B's client at firm A's key
  ok("CP1-PASSWORD pass: a known email → 202 with the one sentence, never cached", known.status === 202 && known.body.message === FORGOT_SENT && /no-store/.test(known.cache ?? ""), known.body);
  ok("CP1-PASSWORD fail: an unknown email, an unknown firm, a paused account and another firm's client → the same 202 body, byte for byte",
    [unknown, noFirm, paused, otherFirm].every((r) => r.status === 202 && r.text === known.text), [unknown, noFirm, paused, otherFirm].map((r) => [r.status, r.text]));
  ok("CP1-PASSWORD pass: only the known ACTIVE account got an email (to its own address and person), with a /reset/ link of 43 characters", mail.sent.length === sentBefore + 1 && mail.sent.at(-1)!.address === emailOf(0)
    && JSON.stringify(mail.sent.at(-1)!.person) === JSON.stringify({ kind: "FO_PERSON", id: P[0] }) && !!tokenOfMail(0) && mail.sent.at(-1)!.text.includes(`${RESET_MINUTES} minutes`), mail.sent.at(-1));
  ok("CP1-PASSWORD pass: one password_reset_requested line for the known account; none for the others (no account named)", lines(0, "platform.client.password_reset_requested") === 1 && allLines() === before + 1 && lines(6, "platform.client.password_reset_requested") === 0 && lines(8, "platform.client.password_reset_requested") === 0);
  ok("CP1-PASSWORD pass (breaker B6): the request's line names no client as its actor: anyone may ask (system:portal-forgot-password, SYSTEM)",
    sql(`select actor_type::text || ' ' || actor from audit_event where entity_key = '${U[0]}' and action = 'platform.client.password_reset_requested'`) === `SYSTEM ${FORGOT_ACTOR}`);
  const t0a = tokenOfMail(0);
  ok("CP1-PASSWORD pass: only the link's SHA-256 is stored, 30 minutes from now", sql(`select count(*) from platform_client_password_reset where token_hash = '${resetHashOf(t0a)}' and expires_at = created_at + interval '${RESET_MINUTES} minutes'`) === "1"
    && sql(`select count(*) from platform_client_password_reset where token_hash = '${t0a}'`) === "0");
  // A second request keeps the first link live (breaker B5: emails can land out of order); a use voids every other (below).
  await forgot("sample-firm", emailOf(0), "10.0.0.3");
  const t0b = tokenOfMail(0);
  ok("CP1-PASSWORD pass (breaker B5): a second request sends a new link and the first stays live (2 links, 2 live)", t0b !== t0a && resets(0) === "2/2" && (await call(A.base, "GET", `/api/portal/password/reset/sample-firm/${t0a}`)).status === 200);
  // Over the limit: the same answer, nothing sent, no line.
  const sentL = mail.sent.length, linesL = allLines();
  const burst = [];
  for (let k = 0; k < FORGOT_LIMIT + 1; k++) burst.push(await forgot("sample-firm", emailOf(1), "10.9.9.9"));
  ok(`CP1-PASSWORD fail: the ${FORGOT_LIMIT + 1}th request in 15 minutes from one address → the same 202 body, nothing sent, no line`, burst.every((r) => r.text === known.text) && mail.sent.length === sentL + FORGOT_LIMIT && allLines() === linesL + FORGOT_LIMIT, { sent: mail.sent.length - sentL });
  // Breaker B4: the per-email limit holds whatever address asks.
  const sentE = mail.sent.length;
  for (let k = 0; k < FORGOT_EMAIL_LIMIT + 2; k++) await forgot("sample-firm", emailOf(7), `10.8.0.${k + 1}`);
  ok(`CP1-PASSWORD fail (breaker B4): ${FORGOT_EMAIL_LIMIT + 2} requests for one email from ${FORGOT_EMAIL_LIMIT + 2} addresses → only ${FORGOT_EMAIL_LIMIT} emails`, mail.sent.length === sentE + FORGOT_EMAIL_LIMIT, mail.sent.length - sentE);
  // Breaker R2-1: requests naming another firm, or no firm, never use up a client's tries at their own firm.
  for (let k = 0; k < FORGOT_EMAIL_LIMIT + 1; k++) await forgot(k % 2 ? "sample-solo" : "no-such-firm", ` ${emailOf(3).toUpperCase()} `, `10.7.0.${k + 1}`);
  const sentR = mail.sent.length;
  await forgot("sample-firm", emailOf(3), "10.7.1.1");
  ok(`CP1-PASSWORD pass (breaker R2-1): after ${FORGOT_EMAIL_LIMIT + 1} requests for the email at other or unknown firm keys, the client's own request still sends a link`, mail.sent.length === sentR + 1 && mail.sent.at(-1)!.address === emailOf(3));
  // A refused send (a suppressed address): the same answer, no live link, a not_sent line.
  mail.refuse = true;
  const sup = await forgot("sample-firm", emailOf(2), "10.0.0.4");
  mail.refuse = false;
  ok("CP1-PASSWORD fail: a send the gate refuses → the same 202 body, no link kept, one password_reset_not_sent line", sup.text === known.text && resets(2) === "0/0" && lines(2, "platform.client.password_reset_not_sent") === 1);
  // A send that throws (fresh reviewer Nit 2): still the same 202 body, no link kept, the error's class logged without the email.
  mail.throws = true;
  const logsT = logged.length;
  const thrown = await forgot("sample-solo", emailOf(8), "10.0.0.5");
  mail.throws = false;
  const failLog = logged.slice(logsT).join("");
  ok("CP1-PASSWORD fail: a send that throws → the same 202 body as an unknown email, no link kept, logged without the email", thrown.status === 202 && thrown.text === known.text && resets(8) === "0/0"
    && failLog.includes("client_password_forgot_failed") && !failLog.includes(emailOf(8)), [thrown.status, thrown.text]);
  const empty = await forgot("sample-firm", "   ");
  ok("CP1-PASSWORD fail: an empty email → 422 naming email (the form's own words), nothing sent", empty.status === 422 && Object.keys(empty.body.fields ?? {}).includes("email"), empty.body);

  // ---------------------------------------------------------------- reset
  const s0 = await signIn("sample-firm", emailOf(0), pwOf[0]);
  ok("CP1-PASSWORD setup: client 0 signs in with the first password (the older session)", s0.status === 200 && typeof s0.body.token === "string", s0.body);
  const check = await call(A.base, "GET", `/api/portal/password/reset/sample-firm/${t0b}`);
  ok("CP1-PASSWORD pass: the link check of a live link → its firm and expiry", check.status === 200 && check.body.firmKey === "sample-firm" && typeof check.body.expiresAt === "string", check.body);
  // The password rules first: each a 422 naming password; the link stays live.
  for (const [what, value] of [["11 characters", "elevenchars"], ["the account's email", emailOf(0)], ["only spaces", " ".repeat(14)], ["missing", undefined]] as const) {
    const r = await reset("sample-firm", t0b, value);
    ok(`CP1-PASSWORD fail: a new password that is ${what} → 422 naming password; the link still live`, r.status === 422 && Object.keys(r.body.fields ?? {}).includes("password") && resets(0) === "2/2", r.body);
  }
  ok("CP1-PASSWORD fail: firm B's key with firm A's link → the one 404 (another firm's link is not found)", (await reset("sample-solo", t0b, "chosen-password-0b")).status === 404 && resets(0) === "2/2");
  clock.t += 1;
  const newPw0 = "chosen-password-0b"; secrets.push(newPw0);
  const r0 = await reset("sample-firm", t0b, newPw0);
  ok("CP1-PASSWORD pass: a live link and a good password → 200 (no session handed out), never cached", r0.status === 200 && r0.body.reset === true && r0.body.token === undefined && /no-store/.test(r0.cache ?? ""), r0.body);
  const old0 = await call(A.base, "GET", "/api/portal/me", { token: s0.body.token });
  ok("CP1-PASSWORD fail: the older session after a reset → 401 SESSION_ENDED", old0.status === 401 && old0.body.code === "SESSION_ENDED", old0.body);
  ok("CP1-PASSWORD fail: the old password after a reset → 401 at sign-in", (await signIn("sample-firm", emailOf(0), pwOf[0], "10.0.1.1")).status === 401);
  clock.t += 1;
  const s0n = await signIn("sample-firm", emailOf(0), newPw0, "10.0.1.2");
  ok("CP1-PASSWORD pass: the new password signs in, and that session reads /me", s0n.status === 200 && (await call(A.base, "GET", "/api/portal/me", { token: s0n.body.token })).status === 200, s0n.body);
  ok("CP1-PASSWORD pass: one password_reset line as the client (person:<id>, CLIENT), sessions_ended_at before and after", lines(0, "platform.client.password_reset") === 1
    && sql(`select actor_type::text || ' ' || actor from audit_event where entity_key = '${U[0]}' and action = 'platform.client.password_reset'`) === `CLIENT person:${P[0]}`);
  ok("CP1-PASSWORD fail: the other live link after a reset → the one 404 (a use voids every other)", (await reset("sample-firm", t0a, "chosen-password-0a")).status === 404 && resets(0) === "2/0");
  const used = await reset("sample-firm", t0b, "chosen-password-0c");
  ok("CP1-PASSWORD fail: the same link again → the one 404 in the words, no second line", used.status === 404 && used.body.detail === RESET_DEAD && used.body.code === "RESET_LINK_DEAD" && lines(0, "platform.client.password_reset") === 1, used.body);
  // Expiry on the fake clock: 30 minutes and 1 second → 404; 29 minutes → passes.
  await forgot("sample-firm", emailOf(3), "10.0.0.5");
  const t3 = tokenOfMail(3);
  clock.t += RESET_MINUTES * 60_000 + 1000;
  ok("CP1-PASSWORD fail: a link 30 minutes and 1 second old → the one 404; the password unchanged", (await reset("sample-firm", t3, "chosen-password-3a")).status === 404 && (await signIn("sample-firm", emailOf(3), pwOf[3], "10.0.1.3")).status === 200);
  await forgot("sample-firm", emailOf(3), "10.0.0.6");
  const t3b = tokenOfMail(3);
  clock.t += 29 * 60_000;
  const p3 = "chosen-password-3b"; secrets.push(p3);
  ok("CP1-PASSWORD pass: a link 29 minutes old resets", (await reset("sample-firm", t3b, p3)).status === 200);
  // A paused account's live link, a malformed token, an unknown token.
  await forgot("sample-firm", emailOf(4), "10.0.0.7");
  const t4 = tokenOfMail(4);
  sql(`update platform_client_account set status = 'SUSPENDED' where id = '${U[4]}'`);
  ok("CP1-PASSWORD fail: a live link of an account paused since → the one 404", (await reset("sample-firm", t4, "chosen-password-4a")).status === 404);
  sql(`update platform_client_account set status = 'ACTIVE' where id = '${U[4]}'`);
  const linesM = allLines();
  ok("CP1-PASSWORD fail: a malformed token and an unknown one → the one 404, no line", (await reset("sample-firm", "not-a-token", "chosen-password-x")).status === 404
    && (await reset("sample-firm", "A".repeat(43), "chosen-password-x")).status === 404 && allLines() === linesM);
  // Two resets of one link at once: one 200, one 404, one line.
  const both = await Promise.all([reset("sample-firm", t4, "chosen-password-4b"), reset("sample-firm", t4, "chosen-password-4c")]);
  secrets.push("chosen-password-4b", "chosen-password-4c");
  ok("CP1-PASSWORD fail: two resets of one link at once → one 200, one 404, one line", both.map((r) => r.status).sort().join(",") === "200,404" && lines(4, "platform.client.password_reset") === 1, both.map((r) => r.status));

  // ---------------------------------------------------------------- change
  clock.t += 1;
  const s5a = await signIn("sample-firm", emailOf(5), pwOf[5], "10.0.2.1");
  clock.t += 1;
  const s5b = await signIn("sample-firm", emailOf(5), pwOf[5], "10.0.2.2");
  const change = (token: string, currentPassword: unknown, newPassword: unknown) => call(A.base, "POST", "/api/portal/password/change", { token, body: { currentPassword, newPassword } });
  const wrong = await change(s5b.body.token, "not-my-password-at-all", "brand-new-password-5");
  ok("CP1-PASSWORD fail: a wrong current password → 422 on currentPassword, in the words; one refused line; both sessions still work",
    wrong.status === 422 && wrong.body.code === "CURRENT_PASSWORD_WRONG" && wrong.body.fields?.currentPassword === CURRENT_WRONG && lines(5, "platform.client.password_change_refused") === 1
    && (await call(A.base, "GET", "/api/portal/me", { token: s5a.body.token })).status === 200, wrong.body);
  ok("CP1-PASSWORD fail: without a session → 401 (the client guard)", (await change("", pwOf[5], "brand-new-password-5")).status === 401);
  const short = await change(s5b.body.token, pwOf[5], "short");
  ok("CP1-PASSWORD fail: a new password of 5 characters → 422 naming newPassword; the old password still works", short.status === 422 && Object.keys(short.body.fields ?? {}).includes("newPassword"), short.body);
  const same = await change(s5b.body.token, pwOf[5], pwOf[5]);
  ok("CP1-PASSWORD fail (breaker N1): the current password as the new one → 422 on newPassword", same.status === 422 && same.body.fields?.newPassword === SAME_AS_CURRENT, same.body);
  await forgot("sample-firm", emailOf(5), "10.0.2.9");
  const t5 = tokenOfMail(5);
  clock.t += 1;
  const np5 = "brand-new-password-5"; secrets.push(np5);
  const changed = await change(s5b.body.token, pwOf[5], np5);
  ok("CP1-PASSWORD pass: the right current password → 200 with a fresh session for this device", changed.status === 200 && changed.body.changed === true && typeof changed.body.token === "string", changed.body);
  if (typeof changed.body.token === "string") secrets.push(changed.body.token);
  const otherDevice = await call(A.base, "GET", "/api/portal/me", { token: s5a.body.token });
  const thisOld = await call(A.base, "GET", "/api/portal/me", { token: s5b.body.token });
  ok("CP1-PASSWORD fail: the other device's older session after a change → 401 SESSION_ENDED (and this device's old token too)", otherDevice.status === 401 && otherDevice.body.code === "SESSION_ENDED" && thisOld.status === 401, [otherDevice.body, thisOld.body]);
  const fresh = String(changed.body.token);
  ok("CP1-PASSWORD fail (breaker B2): a link asked for before a change → the one 404 after it", !!t5 && (await reset("sample-firm", t5, "link-password-5x")).status === 404);
  ok("CP1-PASSWORD pass: this device's fresh session reads /me", (await call(A.base, "GET", "/api/portal/me", { token: fresh })).status === 200);
  ok("CP1-PASSWORD pass: one password_changed line; the new password signs in, the old one is refused", lines(5, "platform.client.password_changed") === 1
    && (await signIn("sample-firm", emailOf(5), np5, "10.0.2.3")).status === 200 && (await signIn("sample-firm", emailOf(5), pwOf[5], "10.0.2.4")).status === 401);
  // The limit on wrong current passwords.
  clock.t += 1;
  const s7 = await signIn("sample-firm", emailOf(7), pwOf[7], "10.0.3.1");
  const tries: number[] = [];
  for (let k = 0; k < CHANGE_LIMIT + 1; k++) tries.push((await change(s7.body.token, `wrong-current-${k}`, "brand-new-password-7")).status);
  ok(`CP1-PASSWORD fail: the ${CHANGE_LIMIT + 1}th wrong current password in 15 minutes → 429 TOO_MANY_TRIES`, tries.slice(0, CHANGE_LIMIT).every((s) => s === 422) && tries[CHANGE_LIMIT] === 429, tries);

  // ---------------------------------------------------------------- sign out of all devices (PF-4p's session/end)
  clock.t += 1;
  const d1 = await signIn("sample-firm", emailOf(1), pwOf[1], "10.0.4.1");
  clock.t += 1;
  const d2 = await signIn("sample-firm", emailOf(1), pwOf[1], "10.0.4.2");
  await forgot("sample-firm", emailOf(1), "10.0.4.9");
  const t1 = tokenOfMail(1);
  clock.t += 1;
  const end = await call(A.base, "POST", "/api/portal/session/end", { token: d2.body.token });
  ok("CP1-PASSWORD fail (breaker B2): a link asked for before Sign out of all devices → the one 404 after it", !!t1 && (await call(A.base, "GET", `/api/portal/password/reset/sample-firm/${t1}`)).status === 404);
  // Breaker B3 and B1: as the firm's suspend and revoke write it (status and sessions_ended_at, staff/service.ts move), then back.
  await forgot("sample-firm", emailOf(3), "10.0.4.8");
  const t3c = tokenOfMail(3);
  clock.t += 1;
  sql(`update platform_client_account set status = 'SUSPENDED', sessions_ended_at = to_timestamp(${clock.now() / 1000}) where id = '${U[3]}'`);
  sql(`update platform_client_account set status = 'ACTIVE' where id = '${U[3]}'`);
  ok("CP1-PASSWORD fail (breaker B3): a link asked for before a suspend → still the one 404 after unsuspend", !!t3c && (await reset("sample-firm", t3c, "link-password-3x")).status === 404);
  await forgot("sample-firm", emailOf(2), "10.0.4.7");
  const t2r = tokenOfMail(2);
  clock.t += 1;
  sql(`update platform_client_account set status = 'REVOKED', sessions_ended_at = to_timestamp(${clock.now() / 1000}) where id = '${U[2]}'`);
  clock.t += 1;
  sql(`update platform_client_account set status = 'ACTIVE', email = 'pw.client.2.new@example.test' where id = '${U[2]}'; update platform_client_credential set set_at = to_timestamp(${clock.now() / 1000}) where account_id = '${U[2]}'`);
  ok("CP1-PASSWORD fail (breaker B1): a link asked for before a revoke → still the one 404 after a re-invitation at a new address is activated", !!t2r && (await reset("sample-firm", t2r, "link-password-2x")).status === 404);
  ok("CP1-PASSWORD pass: Sign out of all devices from one device → 200 and both devices' sessions 401", end.status === 200
    && (await call(A.base, "GET", "/api/portal/me", { token: d1.body.token })).status === 401 && (await call(A.base, "GET", "/api/portal/me", { token: d2.body.token })).status === 401);

  // ---------------------------------------------------------------- review I1: a sign-in checking the old password while a reset lands
  // A credential port whose check of the old password waits on a gate: the reset runs inside that wait, then the gate opens.
  let gateOpen: () => void = () => undefined, reached: () => void = () => undefined;
  const gate = new Promise<void>((r) => { gateOpen = r; }), atGate = new Promise<void>((r) => { reached = r; });
  const slow = Object.assign(Object.create(fastCredential), { async verify(tx: never, who: never, password: string) { const ok2 = await fastCredential.verify(tx, who, password); if (password === pwOf[4]) { reached(); await gate; } return ok2; } });
  const R = await makeApp({ credential: slow }); apps.push(R.app);
  // Client 4's password is back to the first one for this race (its earlier reset set another).
  const h4 = await fastCredential.prepare(pwOf[4]);
  clock.t += 1;
  sql(`update platform_client_credential set hash = '${h4.hash}', salt = '${h4.salt}', params = '${h4.params}', set_at = to_timestamp(${clock.now() / 1000}) where account_id = '${U[4]}'`);
  await forgot("sample-firm", emailOf(4), "10.0.6.2");
  const t4s = tokenOfMail(4);
  const refusedBefore = lines(4, "platform.client.sign_in_refused");
  const racing = call(R.base, "POST", "/api/portal/session/sign-in", { body: { firmKey: "sample-firm", email: emailOf(4), password: pwOf[4] }, from: "10.0.6.3" });
  await atGate;
  clock.t += 1;
  const racePw = "race-new-password-4";
  const rr = await call(R.base, "POST", `/api/portal/password/reset/sample-firm/${encodeURIComponent(t4s)}`, { body: { password: racePw } });
  secrets.push(racePw);
  gateOpen();
  const raced = await racing;
  const racedTok = raced.body.token as string | undefined;
  const racedMe = racedTok ? await call(R.base, "GET", "/api/portal/me", { token: racedTok }) : { status: 401 };
  ok("CP1-PASSWORD fail (review I1): a sign-in whose old password was checked while a reset landed → 401, no session that outlives the reset", rr.status === 200 && raced.status === 401 && racedMe.status === 401, [rr.status, raced.status, racedMe.status]);
  ok("CP1-PASSWORD fail (Copilot on #6567): that refused sign-in writes its one sign_in_refused line (the password changed while it was checked)", lines(4, "platform.client.sign_in_refused") === refusedBefore + 1
    && Number(sql(`select count(*) from audit_event where entity_key = '${U[4]}' and action = 'platform.client.sign_in_refused' and detail->>'why' = 'password changed'`)) === 1);

  // ---------------------------------------------------------------- Copilot on #6567: races held open by a second connection
  // A psql session holds a lock, the request starts and waits on it, the session changes the account and commits.
  const holding = async (first: string) => {
    const p = spawn(join(BIN, "psql"), [urlOf(DB), "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"], { stdio: ["pipe", "pipe", "pipe"] });
    let out = "";
    p.stdout.on("data", (b) => { out += String(b); });
    p.stdin.write(`begin;\n${first};\n\\echo held\n`);
    for (let k = 0; k < 100 && !out.includes("held"); k++) await new Promise((r) => setTimeout(r, 50));
    return { held: out.includes("held"), finish: (last: string) => new Promise<void>((r) => { p.on("close", () => r()); p.stdin.end(`${last};\ncommit;\n`); }) };
  };
  const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
  sql(`update platform_client_account set status = 'ACTIVE' where id = '${U[6]}'`);
  // (1) a sign-out of all devices that locked the account before a reset reached it: the reset is refused, the link unused.
  clock.t += 1;
  await forgot("sample-firm", emailOf(6), "10.0.7.1");
  const t6 = tokenOfMail(6);
  const h1 = await holding(`select 1 from platform_client_account where id = '${U[6]}' for update`);
  clock.t += 1;
  const resetting = reset("sample-firm", t6, "raced-password-6");
  secrets.push("raced-password-6");
  await pause(600);
  await h1.finish(`update platform_client_account set sessions_ended_at = to_timestamp(${clock.now() / 1000}) where id = '${U[6]}'`);
  const r6 = await resetting;
  ok("CP1-PASSWORD fail (Copilot on #6567): a reset that waited on a sign-out of all devices → the one 404, the link unused, no reset line", h1.held && !!t6 && r6.status === 404
    && sql(`select count(*) from platform_client_password_reset where account_id = '${U[6]}' and used_at is not null`) === "0" && lines(6, "platform.client.password_reset") === 0, [h1.held, r6.status]);
  // (2) a revoke and re-invite at another address while a forgot request waited on the person's lock: nothing goes to the old address.
  clock.t += 1;
  const sent6 = mail.sent.filter((m) => m.address === emailOf(6)).length, resets6 = sql(`select count(*) from platform_client_password_reset where account_id = '${U[6]}'`);
  const h2 = await holding(`select pg_advisory_xact_lock(hashtext('portal-access:${FA}:${P[6]}'))`);
  const asking = forgot("sample-firm", emailOf(6), "10.0.7.2");
  await pause(600);
  await h2.finish(`update platform_client_account set email = 'pw.client.6.new@example.test' where id = '${U[6]}'`);
  const f6 = await asking;
  ok("CP1-PASSWORD fail (Copilot on #6567): a forgot request that waited while the account moved to another address → the same 202, no link to the old address, no reset row", h2.held && f6.text === known.text
    && mail.sent.filter((m) => m.address === emailOf(6)).length === sent6 && sql(`select count(*) from platform_client_password_reset where account_id = '${U[6]}'`) === resets6, [h2.held, f6.status]);

  // ---------------------------------------------------------------- not local: nothing is written
  const C = await makeApp({ credential: new CognitoClientCredentialNotSetUp() }); apps.push(C.app);
  const sentC = mail.sent.length, linesC = allLines(), pwC = "chosen-password-c";
  const fC = await call(C.base, "POST", "/api/portal/password/forgot", { body: { firmKey: "sample-firm", email: emailOf(1) }, from: "10.0.5.1" });
  const rC = await call(C.base, "POST", `/api/portal/password/reset/sample-firm/${"B".repeat(43)}`, { body: { password: pwC } });
  ok("CP1-PASSWORD fail: with sign-in not local the forgot door still answers the same 202 and sends nothing; reset → 401 SIGN_IN_NOT_SET_UP", fC.text === known.text && rC.status === 401 && rC.body.code === "SIGN_IN_NOT_SET_UP" && mail.sent.length === sentC && allLines() === linesC, [fC.text, rC.body]);

  // ---------------------------------------------------------------- no secret anywhere
  const trail = sql(`select coalesce(string_agg(coalesce(summary,'') || ' ' || coalesce(detail::text,''), ' '), '') from audit_event where entity = 'platform_client_account'`);
  const leaks = secrets.filter((s) => s && s.length >= 8 && (trail.includes(s) || logged.some((l) => l.includes(s) && !/^(PASS|FAIL) /.test(l))));
  ok("CP1-PASSWORD pass: no password, token or email on any audit line or log line", leaks.length === 0, leaks.map((s) => s.slice(0, 6)));

  // ---------------------------------------------------------------- the migration and its rollback
  const dir = readdirSync(MIG).find((d) => d.endsWith("_platform-client-identity__cp1_password_reset"))!;
  ok("CP1-PASSWORD pass: the table is walled (forced row security)", sql(`select relforcerowsecurity from pg_class where relname = 'platform_client_password_reset'`) === "t");
  for (const a of apps.splice(0)) await a.close();
  sql(`create table if not exists "_prisma_migrations" (migration_name text); insert into "_prisma_migrations" (migration_name) values ('${dir}')`);
  ok("CP1-PASSWORD pass: rollback.sql drops the table in one transaction, and the migration applies again", psqlFile(join(MIG, dir, "rollback.sql"))
    && sql(`select count(*) from pg_class where relname = 'platform_client_password_reset'`) === "0" && psqlFile(join(MIG, dir, "migration.sql")));
} catch (e) {
  fail++; console.log(`FAIL  unexpected: ${(e as Error).stack ?? e}`);
} finally {
  for (const a of apps) await a.close().catch(() => undefined);
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for the sweep */ }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
