// QA-1420 (Major, BASICS-AUDIT; OWASP ASVS 4.0.3 2.1.5; AG-1-67): a staff member changes their own password,
// POST /api/platform/me/password (api/src/platform/identity/session/change-password.ts). Each rule with a pass and a fail:
//   * Local, over HTTP (a Nest app of PF-4's and PF-4b's classes and this row's on a scratch database, the stand-in's
//     sign-in port, a fake clock): no session; each field refusal in plain words (missing, the sign-up rule, the same as now,
//     the email address); a wrong current password (one refused line, nothing ended); the right one (one changed line, an
//     older session ended, this one going on, the new password signing in and the old one not); 5 wrong tries, then 429.
//   * Cognito, in process (the service on CognitoPasswordChange and the recorded fake tests/fixtures/qa1420-cognito): only
//     ChangePassword, with the session's own access token, never an Admin call; each provider refusal mapped to our words,
//     and the line and the session ending rolled back with it.
// No network, no model call, US$0.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_qa1420_change_password.ts
import "reflect-metadata";
import { HttpException, Module } from "@nestjs/common";
import { APP_GUARD, NestFactory } from "@nestjs/core";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { fakeMail } from "../ports/mail.ts";
import { fakeCognitoChangePassword } from "./fixtures/qa1420-cognito/fake-change-password.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_qa1420_scratch_${process.pid}`;
const urlOf = (db: string) => `postgresql://xr_studio@127.0.0.1:54329/${db}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };
let printed = "";   // everything this process prints, scanned for passwords and tokens
for (const s of [process.stdout, process.stderr]) { const w = s.write.bind(s); s.write = ((chunk: unknown, ...a: unknown[]) => { printed += String(chunk); return (w as (...x: unknown[]) => boolean)(chunk, ...a); }) as typeof s.write; }

type Body = { [k: string]: unknown; token?: string; code?: string; detail?: string; step?: string; fields?: Record<string, string> };
type Res = { status: number; body: Body };
let hop = 0;
const callAt = async (base: string, method: string, path: string, o: { token?: string; body?: unknown } = {}): Promise<Res> => {
  const headers: Record<string, string> = { "content-type": "application/json", "x-forwarded-for": `198.51.100.${(hop++ % 250) + 1}` };
  if (o.token) headers.authorization = `Bearer ${o.token}`;
  const r = await fetch(`${base}${path}`, { method, headers, body: o.body === undefined ? undefined : JSON.stringify(o.body) });
  const text = await r.text(); let body: Body = { text }; try { body = text ? JSON.parse(text) as Body : {}; } catch { /* text */ }
  return { status: r.status, body };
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
const { IDENTITY_ADMIN_PORT, LocalIdentityAdmin, PASSWORD_RULE_WORDS } = await import("../api/src/platform/identity/session/provider.ts");
const { MAIL_PORT } = await import("../api/src/platform/identity/session/mail.ts");
const { PlatformSession } = await import("../api/src/platform/identity/session/service.ts");
const { PlatformSessionController, PlatformSignInController } = await import("../api/src/platform/identity/session/routes.ts");
const SI = await import("../api/src/platform/identity/session/sign-in.ts");
const CP = await import("../api/src/platform/identity/session/change-password.ts");
const { withFirm } = await import("../api/src/platform/firm-scope.ts");
const { Secret } = await import("../api/src/platform/config/secret.ts");
const { aesGcmSecretBox } = await import("../api/src/platform/secret-box/aes-gcm.ts");

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
const clock = new (class extends PlatformClock { t = Date.now(); override now() { return this.t; } })();
const box = aesGcmSecretBox({ current: 1, keys: new Map([[1, new Secret("test ring", randomBytes(32).toString("base64"))]]) });
const KEYS = { accessKeyId: "AKIDEXAMPLEQA1420", secretAccessKey: "made-up-secret-key-for-recorded-answers" };
const SAMPLE = SI.LOCAL_SAMPLE_PASSWORD;
const WRONG_PW = "Not-my-password-1", GUESS_A = "Wrong-guess-01A", GUESS_B = "Wrong-guess-02A";
const N1 = "Harbour-light-2026", N2 = "Maple-ridge-walk-77", N3 = "Northern-lake-0042";

const apps: { close(): Promise<void> }[] = [];
try {
  await seedSampleFirms(db);
  const firm = sql(`select id from platform_firm where key = 'sample-firm'`);
  const person = (tag: string) => {
    const email = `qa1420.${tag.toLowerCase()}.${randomBytes(3).toString("hex")}@example.com`;
    const id = sql(`insert into platform_staff (id, firm_id, email, display_name, updated_at) values (gen_random_uuid(), '${firm}', '${email}', 'Password ${tag}', now()) returning id`).split("\n")[0];
    sql(`insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), '${firm}', '${id}', 'CASE_OFFICER', 'seed')`);
    return { id, email };
  };
  const lines = (action: string, id: string) => Number(sql(`select count(*) from audit_event where action = '${action}' and detail->>'staffId' = '${id}'`));
  const lineText = (action: string, id: string) => sql(`select coalesce(summary,'') || ' ' || coalesce(detail::text,'') from audit_event where action = '${action}' and detail->>'staffId' = '${id}'`);
  const ended = (id: string, reason = "password-changed") => Number(sql(`select count(*) from platform_session_revocation where staff_id = '${id}' and reason = '${reason}'`));

  // =================================================================================== local, over HTTP
  const localId = new LocalIdentity("qa1420-check-signing-key-0123456789abcdef", () => clock.now());
  const localAdmin = new LocalIdentityAdmin(() => clock.now());
  const localSignIn = new SI.LocalSignIn(randomBytes(32), () => clock.now(), (email) => localAdmin.passwordOf(email));
  const providers = [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: localId }, PlatformIdentity, PlatformGuard, { provide: APP_GUARD, useExisting: PlatformGuard },
    { provide: IDENTITY_ADMIN_PORT, useValue: localAdmin }, { provide: MAIL_PORT, useValue: fakeMail() }, PlatformSession,
    { provide: SI.SIGN_IN_PORT, useValue: localSignIn }, { provide: SI.SIGN_IN_BOX, useValue: box }, SI.SignInDoor,
    { provide: CP.PASSWORD_CHANGE_PORT, useValue: new CP.LocalPasswordChange(localSignIn, localAdmin) }, CP.StaffPasswordChange];
  @Module({ controllers: [PlatformIdentityController, PlatformSessionController, PlatformSignInController, CP.PlatformPasswordController] as never[], providers: providers as never[] }) class TestApp {}
  const nest = await NestFactory.create(TestApp, { logger: false }); await nest.listen(0, "127.0.0.1"); apps.push(nest);
  const base = `http://127.0.0.1:${(nest.getHttpServer().address() as { port: number }).port}`;
  const call = (method: string, path: string, o: { token?: string; body?: unknown } = {}) => callAt(base, method, path, o);
  const signIn = async (email: string) => { clock.t += 1000; const r = await call("POST", "/api/platform/session/local", { body: { firmKey: "sample-firm", email, secondStep: true } }); if (!r.body.token) throw new Error(`setup: local sign-in refused: ${r.body.detail}`); return r.body.token; };
  const change = (token: string | undefined, body: unknown) => call("POST", "/api/platform/me/password", { token, body });
  const passwordStep = (email: string, password: string) => call("POST", "/api/platform/session/sign-in", { body: { email, password } });

  // ---------------------------------------------------- no session; field refusals (each: 422 on its field, nothing written)
  const A = person("fields"), ta = await signIn(A.email);
  const none = await change(undefined, { currentPassword: SAMPLE, newPassword: N1 });
  ok("QA-1420 fail: POST me/password with no session is refused (401), nothing changed", none.status === 401 && lines("platform.staff.password_changed", A.id) === 0, none);
  const noCurrent = await change(ta, { newPassword: N1 }), noNew = await change(ta, { currentPassword: SAMPLE });
  ok("QA-1420 fail: no current password → 422 on currentPassword in plain words", noCurrent.status === 422 && noCurrent.body.fields?.currentPassword === CP.CHANGE_WORDS.currentNeeded, noCurrent.body);
  ok("QA-1420 fail: no new password → 422 on newPassword in plain words", noNew.status === 422 && noNew.body.fields?.newPassword === CP.CHANGE_WORDS.newNeeded, noNew.body);
  const bad = await Promise.all(["Short-1a", "alllowercase-123", "ALLUPPERCASE-123", "No-digits-at-all", ` ${N1}`, "x".repeat(250) + "Aa1".repeat(3)].map((p) => change(ta, { currentPassword: SAMPLE, newPassword: p })));
  ok("QA-1420 fail: a new password breaking the sign-up rule (short, no upper, no lower, no digit, a leading space, over 256) → 422 PASSWORD_RULE with the rule's words, on newPassword",
    bad.every((r) => r.status === 422 && r.body.code === "PASSWORD_RULE" && r.body.fields?.newPassword === PASSWORD_RULE_WORDS), bad.map((r) => r.body.code));
  const same = await change(ta, { currentPassword: SAMPLE, newPassword: SAMPLE });
  ok("QA-1420 fail: the new password the same as the current one → 422 on newPassword", same.status === 422 && same.body.fields?.newPassword === CP.CHANGE_WORDS.same, same.body);
  const E = person("email"), te = await signIn(E.email), asEmail = E.email.replace(/^q/, "Q").replace("@", "1@");
  const emailLike = await change(te, { currentPassword: SAMPLE, newPassword: E.email.charAt(0).toUpperCase() + E.email.slice(1) });
  ok("QA-1420 fail: the email address as the new password (any case) → 422 on newPassword, nothing ended", emailLike.status === 422 && emailLike.body.fields?.newPassword === CP.CHANGE_WORDS.email && ended(E.id) === 0, emailLike.body);
  ok("QA-1420 pass: a password near the email but not it is taken by the rule check (control for the above)", (await change(te, { currentPassword: SAMPLE, newPassword: asEmail })).status === 200);
  const extra = await change(ta, { currentPassword: SAMPLE, newPassword: N1, roles: ["OWNER"] });
  ok("QA-1420 fail: an unknown field is refused (422), nothing changed", extra.status === 422 && lines("platform.staff.password_changed", A.id) === 0, extra.body);
  ok("QA-1420: none of those refusals wrote a line or ended a session", lines("platform.staff.password_changed", A.id) === 0 && lines("platform.staff.password_change_refused", A.id) === 0 && ended(A.id) === 0);

  // ---------------------------------------------------- wrong current password (fail), the right one (pass)
  const wrong = await change(ta, { currentPassword: WRONG_PW, newPassword: N1 });
  ok("QA-1420 fail: a wrong current password → 422 CURRENT_PASSWORD_WRONG on currentPassword, one refused line, nothing ended, the password unchanged",
    wrong.status === 422 && wrong.body.code === "CURRENT_PASSWORD_WRONG" && wrong.body.fields?.currentPassword === CP.CHANGE_WORDS.currentWrong
      && lines("platform.staff.password_change_refused", A.id) === 1 && lines("platform.staff.password_changed", A.id) === 0 && ended(A.id) === 0 && localAdmin.passwordOf(A.email) === undefined, wrong.body);

  // An older session still alive (as if from before the one-session rule, or never recorded): its token, and its revocation rows cleared.
  const older = localId.issue(A.id, { authTimeMs: clock.now() - 5_000, secondStep: true });
  sql(`delete from platform_session_revocation where staff_id = '${A.id}'`);
  ok("QA-1420 setup: the older session answers GET me before the change", (await call("GET", "/api/platform/me", { token: older })).status === 200);
  const right = await change(ta, { currentPassword: SAMPLE, newPassword: N1 });
  ok("QA-1420 pass: the right current password and a new one meeting the rule → 200 {changed, otherSessionsEnded}; one changed line by the person",
    right.status === 200 && right.body.changed === true && right.body.otherSessionsEnded === true && lines("platform.staff.password_changed", A.id) === 1
      && sql(`select actor from audit_event where action = 'platform.staff.password_changed' and detail->>'staffId' = '${A.id}'`).includes(A.id), right.body);
  const olderAfter = await call("GET", "/api/platform/me", { token: older }), thisAfter = await call("GET", "/api/platform/me", { token: ta });
  ok("QA-1420 pass (AG-1-67): the person's older session is ended (401), this session goes on (200)", olderAfter.status === 401 && thisAfter.status === 200 && ended(A.id) === 1, { older: olderAfter.status, now: thisAfter.status });
  ok("QA-1420: the lines hold no password, no email and no token", ![SAMPLE, N1, WRONG_PW, A.email, ta].some((x) => `${lineText("platform.staff.password_changed", A.id)} ${lineText("platform.staff.password_change_refused", A.id)}`.includes(x)));
  const withNew = await passwordStep(A.email, N1);
  ok("QA-1420 pass: the new password signs in (the password step answers the next step)", withNew.status === 200 && typeof withNew.body.attempt === "string", withNew.body);
  const tb = await signIn(A.email), again = await change(tb, { currentPassword: N1, newPassword: N2 });
  ok("QA-1420 pass: a second change takes the changed password as the current one", again.status === 200 && lines("platform.staff.password_changed", A.id) === 2, again.body);
  const oldOwn = await passwordStep(A.email, N1), newOwn = await passwordStep(A.email, N2);
  ok("QA-1420 fail: the old password no longer signs in (401); the new one does", oldOwn.status === 401 && newOwn.status === 200, { old: oldOwn.status, new: newOwn.status });
  const stale = await change(tb, { currentPassword: N1, newPassword: N3 });
  ok("QA-1420 fail: the old password is no longer the current one (422 CURRENT_PASSWORD_WRONG)", stale.status === 422 && stale.body.code === "CURRENT_PASSWORD_WRONG", stale.body);

  // ---------------------------------------------------- breaker B1 (Must): a sign-in elsewhere commits while the change waits
  {
    const B = person("race"), tA = await signIn(B.email), later = new Date(clock.now() + 5_000).toISOString();
    // Sign-in B as the real one does it (service.ts recordSignIn): the person's row locked, the sign-in and an another-device revocation, then commit.
    const signInB = spawn(join(BIN, "psql"), [urlOf(DB), "-v", "ON_ERROR_STOP=1", "-q", "-c", `begin; select id from platform_staff where id = '${B.id}' for update; select pg_sleep(1.2); update platform_staff set last_sign_in_at = '${later}' where id = '${B.id}'; insert into platform_session_revocation (id, firm_id, staff_id, revoked_at, reason) values (gen_random_uuid(), '${firm}', '${B.id}', timestamptz '${later}' - interval '1 millisecond', 'another-device'); commit;`], { stdio: "ignore" });
    const doneB = new Promise((r) => signInB.on("exit", r));
    await new Promise((r) => setTimeout(r, 400));   // B holds the row now
    const raced = await change(tA, { currentPassword: SAMPLE, newPassword: N1 });
    await doneB;
    ok("QA-1420 fail (breaker B1): a sign-in elsewhere that ends this session while the change waits → 401 SESSION_REVOKED; the password unchanged, no line, nothing more ended",
      raced.status === 401 && raced.body.code === "SESSION_REVOKED" && localAdmin.passwordOf(B.email) === undefined && lines("platform.staff.password_changed", B.id) === 0 && ended(B.id) === 0, raced.body);
  }

  // ---------------------------------------------------- too many tries
  const T = person("tries"), tt = await signIn(T.email), tries = [];
  for (let i = 0; i < CP.CHANGE_TRIES; i++) tries.push(await change(tt, { currentPassword: `Wrong-guess-${i}0A`, newPassword: N1 }));
  const sixth = await change(tt, { currentPassword: SAMPLE, newPassword: N1 });
  ok(`QA-1420 fail: after ${CP.CHANGE_TRIES} wrong current passwords in 15 minutes the next try, even a right one, is 429 TOO_MANY_TRIES in plain words; nothing changed`,
    tries.every((r) => r.body.code === "CURRENT_PASSWORD_WRONG") && sixth.status === 429 && sixth.body.code === "TOO_MANY_TRIES" && sixth.body.detail === CP.CHANGE_WORDS.tooMany && lines("platform.staff.password_changed", T.id) === 0, sixth.body);
  clock.t += 16 * 60_000;
  const later = await change(tt, { currentPassword: SAMPLE, newPassword: N1 });
  ok("QA-1420 pass: 15 minutes later the right current password changes it", later.status === 200, later.body);
  const R = person("refused-tries"), tr = await signIn(R.email);
  for (let i = 0; i < CP.CHANGE_TRIES + 2; i++) await change(tr, { currentPassword: SAMPLE, newPassword: "short" });
  ok("QA-1420 pass: rule refusals are not counted as tries (the right change still goes through)", (await change(tr, { currentPassword: SAMPLE, newPassword: N1 })).status === 200);

  // =================================================================================== Cognito, in process
  const fake = fakeCognitoChangePassword({ limit: 2, history: 3 });
  const cogPort = new CP.CognitoPasswordChange({ userPoolId: "ca-central-1_Qa1420Example", clientId: "qa1420client", mfaRequired: true } as never, { requestHandler: fake.requestHandler as never, credentials: KEYS });
  const session = nest.get(PlatformSession);
  const svc = new CP.StaffPasswordChange(db as never, cogPort, session, clock);
  const actorOf = (id: string) => ({ staffId: id, firmId: firm, firmKey: "sample-firm", roles: ["CASE_OFFICER"], keys: [], duties: [], authTime: clock.now() / 1000, via: "cognito" }) as never;
  const run = async (id: string, token: string, body: unknown) => { try { return { status: 200, body: await withFirm(firm, () => svc.change(actorOf(id), token, body)) as Body }; } catch (e) { return e instanceof HttpException ? { status: e.getStatus(), body: e.getResponse() as Body } : { status: 0, body: { error: String(e) } }; } };
  {
    const C = person("cog"), u = fake.add(C.email, N1), s0 = fake.seen.length;
    clock.t += 1000;
    const r = await run(C.id, u.token, { currentPassword: N1, newPassword: N2 });
    const sent = fake.seen.slice(s0);
    ok("QA-1420 pass (Cognito): the change is one ChangePassword with the session's own access token and the two passwords; no Admin call",
      r.status === 200 && sent.length === 1 && sent[0].target === "AWSCognitoIdentityProviderService.ChangePassword" && sent[0].body.AccessToken === u.token
        && sent[0].body.PreviousPassword === N1 && sent[0].body.ProposedPassword === N2 && fake.passwordOf(C.email) === N2 && !fake.seen.some((x) => x.op.startsWith("Admin")), { r, sent: sent.map((x) => x.op) });
    ok("QA-1420 pass (Cognito): one changed line (via cognito) and the other sessions ended", lines("platform.staff.password_changed", C.id) === 1 && lineText("platform.staff.password_changed", C.id).includes("cognito") && ended(C.id) === 1);
    clock.t += 1000;
    const w = await run(C.id, u.token, { currentPassword: N1, newPassword: N3 });
    ok("QA-1420 fail (Cognito): NotAuthorizedException (a wrong current password) → 422 CURRENT_PASSWORD_WRONG on currentPassword; one refused line; the line and session ending rolled back",
      w.status === 422 && w.body.code === "CURRENT_PASSWORD_WRONG" && w.body.fields?.currentPassword === CP.CHANGE_WORDS.currentWrong
        && lines("platform.staff.password_change_refused", C.id) === 1 && lines("platform.staff.password_changed", C.id) === 1 && ended(C.id) === 1 && fake.passwordOf(C.email) === N2, w.body);
    fake.failOnce("InvalidPasswordException");
    const pol = await run(C.id, u.token, { currentPassword: N2, newPassword: N3 });
    ok("QA-1420 fail (Cognito): InvalidPasswordException → 422 PASSWORD_RULE with our rule's words; nothing written", pol.status === 422 && pol.body.code === "PASSWORD_RULE" && pol.body.fields?.newPassword === PASSWORD_RULE_WORDS && lines("platform.staff.password_changed", C.id) === 1, pol.body);
    const hist = await run(C.id, u.token, { currentPassword: N2, newPassword: N1 });
    ok("QA-1420 fail (Cognito): PasswordHistoryPolicyViolationException → 422 PASSWORD_USED_BEFORE on newPassword in plain words", hist.status === 422 && hist.body.code === "PASSWORD_USED_BEFORE" && hist.body.fields?.newPassword === CP.CHANGE_WORDS.used, hist.body);
    fake.failOnce("ForbiddenException");
    const down = await run(C.id, u.token, { currentPassword: N2, newPassword: N3 });
    ok("QA-1420 fail (Cognito): a 4xx Cognito refusal before any change (WAF ForbiddenException) → 502 SIGN_IN_PROVIDER_ERROR in our words (Cognito's never passed on); nothing written",
      down.status === 502 && down.body.code === "SIGN_IN_PROVIDER_ERROR" && !JSON.stringify(down.body).includes("Refused.") && lines("platform.staff.password_changed", C.id) === 1 && ended(C.id) === 1, down.body);
    // Review r1 Important 1: an unknown outcome (Cognito changed the password, then a 5xx or a timeout) still ends the other sessions.
    const U = person("cog-unknown"), uu = fake.add(U.email, N1);
    clock.t += 1000;
    fake.applyThenFail("InternalErrorException");
    const unk = await run(U.id, uu.token, { currentPassword: N1, newPassword: N2 });
    ok("QA-1420 fail→safe (Cognito, review r1 I1): changed at Cognito, then a 500 → 503 PASSWORD_CHANGE_UNCONFIRMED in plain words; every session is ended anyway (this one too) and one line says the outcome is unknown",
      unk.status === 503 && unk.body.code === "PASSWORD_CHANGE_UNCONFIRMED" && unk.body.detail === CP.CHANGE_WORDS.unconfirmed && fake.passwordOf(U.email) === N2
        && ended(U.id, "password-unconfirmed") === 1 && lines("platform.staff.password_change_unconfirmed", U.id) === 1 && lines("platform.staff.password_changed", U.id) === 0, unk.body);
    const slowPort = new CP.CognitoPasswordChange({ userPoolId: "ca-central-1_Qa1420Example", clientId: "qa1420client", mfaRequired: true } as never, { requestHandler: fake.requestHandler as never, credentials: KEYS, deadlineMs: 300 });
    const slowSvc = new CP.StaffPasswordChange(db as never, slowPort, session, clock);
    const H = person("cog-hang"), hu = fake.add(H.email, N1);
    clock.t += 1000;
    fake.applyThenHang(1_500);
    let hang: { status: number; body: Body };
    try { hang = { status: 200, body: await withFirm(firm, () => slowSvc.change(actorOf(H.id), hu.token, { currentPassword: N1, newPassword: N2 })) as Body }; }
    catch (e) { hang = e instanceof HttpException ? { status: e.getStatus(), body: e.getResponse() as Body } : { status: 0, body: { error: String(e) } }; }
    ok("QA-1420 fail→safe (Cognito, review r1 I1): changed at Cognito, then past the deadline (aborted) → 503 PASSWORD_CHANGE_UNCONFIRMED; the other sessions ended; one unknown-outcome line",
      hang.status === 503 && hang.body.code === "PASSWORD_CHANGE_UNCONFIRMED" && fake.passwordOf(H.email) === N2 && ended(H.id, "password-unconfirmed") === 1 && lines("platform.staff.password_change_unconfirmed", H.id) === 1, hang.body);
    const hangSelf = await run(H.id, hu.token, { currentPassword: N2, newPassword: N3 });
    ok("QA-1420 fail→safe (Cognito, review r1 I1): after an unknown outcome this session is ended too → 401 SESSION_REVOKED; nothing more written", hangSelf.status === 401 && hangSelf.body.code === "SESSION_REVOKED" && fake.passwordOf(H.email) === N2 && ended(H.id) === 0, hangSelf.body);
    const G = person("cog-garbled"), gu = fake.add(G.email, N1);
    clock.t += 1000;
    fake.applyThenBadBody();
    const garbled = await run(G.id, gu.token, { currentPassword: N1, newPassword: N2 });
    ok("QA-1420 fail→safe (review r2 Nit 6): changed at Cognito, then a 200 the SDK cannot read → 503 PASSWORD_CHANGE_UNCONFIRMED; every session ended",
      garbled.status === 503 && garbled.body.code === "PASSWORD_CHANGE_UNCONFIRMED" && fake.passwordOf(G.email) === N2 && ended(G.id, "password-unconfirmed") === 1 && lines("platform.staff.password_change_unconfirmed", G.id) === 1, garbled.body);
    const S = person("cog-held"), su = fake.add(S.email, N1);
    clock.t += 1000;
    let held: Promise<unknown> = Promise.resolve();
    fake.applyThenFail("InternalErrorException", async () => {   // a sign-in elsewhere queues for the row now and holds it 7 s, past Prisma's 5 s default
      const p = spawn(join(BIN, "psql"), [urlOf(DB), "-v", "ON_ERROR_STOP=1", "-q", "-c", `begin; select id from platform_staff where id = '${S.id}' for update; select pg_sleep(7); commit;`], { stdio: "ignore" });
      held = new Promise((r) => p.on("exit", r));
      await new Promise((r) => setTimeout(r, 300));
    });
    const heldR = await run(S.id, su.token, { currentPassword: N1, newPassword: N2 });
    await held;
    ok("QA-1420 fail→safe (breaker r2 N2): the fail-safe waits out a sign-in holding the row for 7 s → 503 PASSWORD_CHANGE_UNCONFIRMED; every session ended; one line",
      heldR.status === 503 && heldR.body.code === "PASSWORD_CHANGE_UNCONFIRMED" && ended(S.id, "password-unconfirmed") === 1 && lines("platform.staff.password_change_unconfirmed", S.id) === 1, heldR.body);
    const T = person("cog-busy"), tu = fake.add(T.email, N1);
    clock.t += 1000;
    fake.failOnce("TooManyRequestsException");
    const busyR = await run(T.id, tu.token, { currentPassword: N1, newPassword: N3 });
    ok("QA-1420 fail (Cognito): a refusal Cognito gave before changing anything (a throttle) → 429; ends nothing and writes no unknown-outcome line", busyR.status === 429 && fake.passwordOf(T.email) === N1 && ended(T.id) === 0 && ended(T.id, "password-unconfirmed") === 0 && lines("platform.staff.password_change_unconfirmed", T.id) === 0, busyR.body);
    // PASSWORD-CHANGE-COMMIT-FAIL (Lead 21's diff read of #7741): Cognito takes the new password, then our own commit fails.
    // A deferred constraint trigger on this scratch database refuses the changed line at COMMIT, so the failure comes after
    // ChangePassword has returned; it still ends every session (this one too) with one line, as an unknown outcome does.
    {
      const K = person("cog-commit"), ku = fake.add(K.email, N1);
      sql(`create function qa1420_refuse_commit() returns trigger language plpgsql as $$ begin raise exception 'commit refused for the check'; end $$;
        create constraint trigger qa1420_refuse_commit after insert on audit_event deferrable initially deferred for each row
          when (new.action = 'platform.staff.password_changed' and new.detail->>'staffId' = '${K.id}') execute function qa1420_refuse_commit();`);
      clock.t += 1000;
      const k0 = fake.seen.length, commit = await run(K.id, ku.token, { currentPassword: N1, newPassword: N2 });
      ok("PASSWORD-CHANGE-COMMIT-FAIL fail→safe: Cognito changed it (one ChangePassword), then our commit failed → 503 PASSWORD_CHANGE_UNCONFIRMED in plain words, never a raw 500",
        commit.status === 503 && commit.body.code === "PASSWORD_CHANGE_UNCONFIRMED" && commit.body.detail === CP.CHANGE_WORDS.unconfirmed && fake.passwordOf(K.email) === N2 && fake.seen.length === k0 + 1, commit.body);
      ok("PASSWORD-CHANGE-COMMIT-FAIL fail→safe: every session is ended (one password-unconfirmed revocation) and one line says why (our record failed after the change); the rolled-back changed line and revocation are not there",
        ended(K.id, "password-unconfirmed") === 1 && lines("platform.staff.password_change_unconfirmed", K.id) === 1 && lineText("platform.staff.password_change_unconfirmed", K.id).includes("commit-failed")
          && lines("platform.staff.password_changed", K.id) === 0 && ended(K.id) === 0, { unconfirmed: ended(K.id, "password-unconfirmed"), line: lineText("platform.staff.password_change_unconfirmed", K.id) });
      const kSelf = await run(K.id, ku.token, { currentPassword: N2, newPassword: N3 });
      ok("PASSWORD-CHANGE-COMMIT-FAIL fail→safe: this session is ended too → 401 SESSION_REVOKED; Cognito not asked again", kSelf.status === 401 && kSelf.body.code === "SESSION_REVOKED" && fake.passwordOf(K.email) === N2 && fake.seen.length === k0 + 1, kSelf.body);
      sql(`drop trigger qa1420_refuse_commit on audit_event; drop function qa1420_refuse_commit();`);
    }
    const W = person("cog-shape"), wu = fake.add(W.email, N1), w0 = fake.seen.length;
    const longCur = await run(W.id, wu.token, { currentPassword: "A1a".repeat(90), newPassword: N2 }), spaced = await run(W.id, wu.token, { currentPassword: ` ${N1}`, newPassword: N2 });
    ok("QA-1420 fail (breaker B3): a current password no password can be (over 256, a space at an end) → 422 CURRENT_PASSWORD_WRONG on currentPassword, Cognito never asked",
      [longCur, spaced].every((r) => r.status === 422 && r.body.code === "CURRENT_PASSWORD_WRONG") && fake.seen.length === w0 && lines("platform.staff.password_change_refused", W.id) === 2, [longCur.body.code, spaced.body.code]);
    const L = person("cog-limit"), v = fake.add(L.email, N1);
    await run(L.id, v.token, { currentPassword: GUESS_A, newPassword: N2 }); await run(L.id, v.token, { currentPassword: GUESS_B, newPassword: N2 });
    const lim = await run(L.id, v.token, { currentPassword: N1, newPassword: N2 });
    ok("QA-1420 fail (Cognito): LimitExceededException (the pool's attempt limit) → 429 TOO_MANY_TRIES in our words; nothing changed",
      lim.status === 429 && lim.body.code === "TOO_MANY_TRIES" && lim.body.detail === CP.CHANGE_WORDS.tooMany && fake.passwordOf(L.email) === N1 && lines("platform.staff.password_changed", L.id) === 0, lim.body);
    const forged = await run(L.id, "access.not-issued", { currentPassword: N1, newPassword: N2 });
    ok("QA-1420 fail (Cognito): a token Cognito refuses changes nothing (422, the current password not taken)", forged.status === 422 && fake.passwordOf(L.email) === N1, forged.body);
  }
  ok("QA-1420: nothing printed holds a password or an access token", ![SAMPLE, N1, N2, N3, ...[...fake.users.values()].map((u) => u.token)].some((x) => printed.includes(x)));
} catch (e) {
  ok("the check ran to the end", false, String((e as Error)?.stack ?? e));
} finally {
  for (const a of apps) await a.close().catch(() => {});
  await db.$disconnect();
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for prune-test-dbs.sh */ }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
