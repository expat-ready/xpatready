// AG1-RECOVER (R1.5; AG-1-11, AG-1-77, AG-1-78; P-567 (1)): a staff member who forgot their password resets it themselves,
// and the Owner or Admin's two-step reset is proved on the sign-in path. The doors (session/recover.ts) over the recorded
// fake Cognito (tests/fixtures/pf4bs-cognito), with our guard verifying the fake's tokens, the Cognito admin adapter for the
// two-step reset and sign-out everywhere, and the custom email sender (session/email-sender.ts) mailing the code into a fake
// MailPort as Cognito hands it over. Each "Done when" line with a pass and a fail:
//   (1) forgot for a staff email and for an unknown email give the same status, body and timing class (the provider slowed
//       down, so its time could only leak through the answer);
//   (2) the right code and a policy-meeting password → the new password signs in (the old one no longer does); a wrong code
//       or a weak password is refused, the weak one with the policy words;
//   (3) the person's other session is refused after the reset (our guard), and the provider's refresh tokens are gone;
//   (4) after an Owner or Admin's two-step reset the next sign-in asks to set up two-step (a password reset does not);
//   (5) a scan of the identity routes finds no handler that sets a password for another person.
// Plus the stand-in (PLATFORM_IDENTITY=local): forgot mails the code with the same words, and reset with it works.
// A scratch database, made-up keys, no network beyond 127.0.0.1, no AWS account, no model call, US$0.
//   tsx studio/tests/check_ag1_recover.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, NestFactory } from "@nestjs/core";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import type { AddressInfo } from "node:net";
import { fakeMail } from "../ports/mail.ts";
import { fakeSignIn, fromBase32, totpAt } from "./fixtures/pf4bs-cognito/fake-sign-in.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations"), API = join(STUDIO, "api", "src");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_ag1rec_scratch_${process.pid}`;
const urlOf = (db: string) => `postgresql://xr_studio@127.0.0.1:54329/${db}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };
let printed = "";   // everything this process prints, scanned for passwords and codes
for (const s of [process.stdout, process.stderr]) { const w = s.write.bind(s); s.write = ((chunk: unknown, ...a: unknown[]) => { printed += String(chunk); return (w as (...x: unknown[]) => boolean)(chunk, ...a); }) as typeof s.write; }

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
const { CognitoIdentityAdmin, IDENTITY_ADMIN_PORT, LocalIdentityAdmin, PASSWORD_RULE_WORDS } = await import("../api/src/platform/identity/session/provider.ts");
const { MAIL_PORT } = await import("../api/src/platform/identity/session/mail.ts");
const { PlatformSession } = await import("../api/src/platform/identity/session/service.ts");
const { PlatformSessionController, PlatformSignInController } = await import("../api/src/platform/identity/session/routes.ts");
const SI = await import("../api/src/platform/identity/session/sign-in.ts");
const RC = await import("../api/src/platform/identity/session/recover.ts");
const { handleCustomEmail } = await import("../api/src/platform/identity/session/email-sender.ts");
const { Secret } = await import("../api/src/platform/config/secret.ts");
const { aesGcmSecretBox } = await import("../api/src/platform/secret-box/aes-gcm.ts");
const { CognitoSignIn } = await import("../api/src/platform/identity/session/cognito-sign-in.ts");
const { CognitoIdentity } = await import("../api/src/platform/identity/cognito.ts");
const feature = (await import("../api/src/features/platform-staff-read.ts")).default;

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
const clock = new (class extends PlatformClock { skew = 0; override now() { return Date.now() + this.skew; } })();   // real time (TOTP), moved on for the expiry checks
const box = aesGcmSecretBox({ current: 1, keys: new Map([[1, new Secret("test ring", randomBytes(32).toString("base64"))]]) });
const POOL = "ca-central-1_AG1Recover", CLIENT = "ag1recover0123456789abcd", KEYS = { accessKeyId: "AKIDAG1RECOVERTEST", secretAccessKey: "ag1-recover-made-up-secret" };
const cfg = { userPoolId: POOL, clientId: CLIENT, mfaRequired: true };
const fake = fakeSignIn(POOL, CLIENT, () => clock.now());
const cogId = new CognitoIdentity(cfg); cogId.cacheJwks(fake.jwks as never);
const admin = new CognitoIdentityAdmin(cfg, { requestHandler: fake.requestHandler as never, credentials: KEYS, box, now: () => clock.now() });
const cogPort = new CognitoSignIn(cfg, { requestHandler: fake.requestHandler as never, credentials: KEYS, serverName: "studio.example.test" });
const mail = fakeMail();
// The real MailPort (MessagesMail) writes the outbox row as the caller's firm under the walls (PF-12): with no firm it finds no
// firm and refuses. The fake records the firm each send ran as, so a send outside the person's firm is caught here too.
const { currentFirm } = await import("../api/src/platform/firm-scope.ts");
const sentAs: { to: string; firm: string | undefined }[] = [];
{ const send = mail.send.bind(mail); mail.send = async (m) => { sentAs.push({ to: String(m.to), firm: currentFirm() }); return send(m); }; }

/** The doors' JSON answers, as these checks read them (a text answer lands in detail). */
type Body = { code?: string; step?: string; key?: string; detail?: string; words?: string; attempt?: string; token?: string; twoStep?: { method?: string | null };
  staffId?: string; sent?: boolean; reset?: boolean };
type Res = { status: number; body: Body; ms: number };
const appOf = async (o: { identity: unknown; admin: unknown; signIn: unknown }) => {
  const providers = [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: o.identity }, PlatformIdentity, PlatformGuard, { provide: APP_GUARD, useExisting: PlatformGuard },
    { provide: IDENTITY_ADMIN_PORT, useValue: o.admin }, { provide: MAIL_PORT, useValue: mail }, PlatformSession,
    { provide: SI.SIGN_IN_PORT, useValue: o.signIn }, { provide: SI.SIGN_IN_BOX, useValue: box }, SI.SignInDoor, RC.RecoverDoor];
  @Module({ controllers: [PlatformIdentityController, PlatformSessionController, PlatformSignInController, RC.PlatformRecoverController] as never[], providers: providers as never[] }) class TestApp {}
  const nest = await NestFactory.create(TestApp, { logger: false }); await nest.listen(0, "127.0.0.1");
  const base = `http://127.0.0.1:${(nest.getHttpServer().address() as AddressInfo).port}`;
  const call = async (method: string, path: string, o2: { token?: string; body?: unknown; from?: string } = {}): Promise<Res> => {
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (o2.token) headers.authorization = `Bearer ${o2.token}`;
    headers["x-forwarded-for"] = o2.from ?? `203.0.113.${1 + Math.floor(Math.random() * 250)}`;
    const t = performance.now(), r = await fetch(`${base}${path}`, { method, headers, body: o2.body === undefined ? undefined : JSON.stringify(o2.body) });
    const text = await r.text(), ms = performance.now() - t; let body: Body = { detail: text }; try { body = JSON.parse(text) as Body; } catch { /* text */ }
    return { status: r.status, body, ms };
  };
  return { nest, call, door: nest.get(RC.RecoverDoor) };
};
const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const secrets: string[] = [];
const strong = () => { const p = `Reset-Pass-${randomBytes(6).toString("hex")}A1`; secrets.push(p); return p; };
const apps: { close(): Promise<void> }[] = [];

try {
  await seedSampleFirms(db);
  const staff = (q: string) => { const [id, email] = sql(q).split("|"); return { id, email }; };
  const owner = staff(`select s.id, s.email from platform_staff s join platform_firm f on f.id = s.firm_id where f.key = 'sample-firm' and s.status = 'ACTIVE' and exists (select 1 from platform_role_grant g where g.staff_id = s.id and g.ended_at is null and g.role = 'OWNER') order by s.email limit 1`);
  const P = staff(`select s.id, s.email from platform_staff s join platform_firm f on f.id = s.firm_id where f.key = 'sample-firm' and s.status = 'ACTIVE' and not exists (select 1 from platform_role_grant g where g.staff_id = s.id and g.ended_at is null and g.role in ('OWNER', 'ADMIN')) order by s.email limit 1`);
  ok("setup: the Sample firm has an Owner and a person who is neither Owner nor Admin", !!owner.id && !!P.id && owner.id !== P.id, [owner, P]);
  ok("setup: the feature registers the recover controller and door", (feature.controllers as unknown[]).includes(RC.PlatformRecoverController) && (feature.providers as unknown[]).includes(RC.RecoverDoor));
  const firmOf = async (who: { email: string }) => sql(`select firm_id from platform_staff where email = '${who.email.replace(/'/g, "''")}' and status = 'ACTIVE' limit 1`) || null;
  fake.onCustomEmail((e) => handleCustomEmail(e, { decrypt: async (c) => Buffer.from(c, "base64").toString("utf8"), mail, firmOf }));
  const OWNER_PW = strong(), P_PW = strong();
  for (const [who, pw] of [[owner, OWNER_PW], [P, P_PW]] as const) { const u = fake.add(who.email, pw); sql(`update platform_staff set identity_subject = '${u.sub}' where id = '${who.id}'`); }

  const C = await appOf({ identity: cogId, admin, signIn: cogPort }); apps.push(C.nest);
  const keys = new Map<string, string>();
  /** Password then code through the doors: {token} on success; the password step's answer when it did not reach a token. */
  const signIn = async (who: { email: string }, pw: string) => {
    const a = await C.call("POST", "/api/platform/session/sign-in", { body: { email: who.email, password: pw } });
    if (a.status !== 200) return { step: null, first: a, token: null as string | null };
    if (a.body.key) keys.set(who.email, a.body.key);
    // A code not used yet: the fake refuses a 30-second step already used, and accepts one step ahead at most.
    let step = Math.max(Math.floor(clock.now() / 30_000), (fake.users.get(who.email)?.lastStep ?? -1) + 1);
    if (step > Math.floor(clock.now() / 30_000) + 1) { await new Promise((r) => setTimeout(r, 30_000 - (clock.now() % 30_000) + 50)); step = Math.max(Math.floor(clock.now() / 30_000), (fake.users.get(who.email)?.lastStep ?? -1) + 1); }
    const s2 = step;
    const code = a.body.step === "set-up" ? totpAt(fromBase32(String(a.body.key)), s2) : totpAt(fromBase32(keys.get(who.email)!), s2);
    const b = await C.call("POST", "/api/platform/session/sign-in/code", { body: { attempt: a.body.attempt, code } });
    return { step: a.body.step as string, first: a, token: b.status === 200 ? String(b.body.token) : null, codeAnswer: b };
  };
  const forgot = (email: string, from?: string) => C.call("POST", "/api/platform/session/forgot", { body: { email }, from });
  const reset = (email: string, code: string, password: string, from?: string) => C.call("POST", "/api/platform/session/reset", { body: { email, code, password }, from });
  const codeIn = (email: string) => { const m = mail.inbox(email).filter((x) => x.subject === "Reset your password").at(-1); const c = /is (\d{6})\./.exec(m?.text ?? "")?.[1] ?? ""; if (c) secrets.push(c); return c; };

  // Both people set up their authenticator once (MFA_SETUP), so the later sign-ins ask for the code only.
  const pFirst = await signIn(P, P_PW), oFirst = await signIn(owner, OWNER_PW);
  ok("setup: both people's first sign-in sets up the authenticator and signs in", pFirst.step === "set-up" && !!pFirst.token && oFirst.step === "set-up" && !!oFirst.token, [pFirst.first.body, oFirst.first.body]);

  // ------------------------------------------------------------------ (1) no enumeration (R1.5 BR-5)
  fake.slow("ForgotPassword", 700);   // a provider slower than the floor: its time must never show in the answer
  const known = await forgot(P.email), unknown = await forgot(`nobody.${randomBytes(3).toString("hex")}@example.com`);
  ok("AG1-RECOVER (1) pass: forgot for a staff email → 200 with the same words as any email", known.status === 200 && known.body.sent === true && known.body.words === RC.RECOVER_WORDS.sent, known.body);
  ok("AG1-RECOVER (1) fail: forgot for an unknown email gets the very same status and body as for a staff email",
    unknown.status === known.status && JSON.stringify(unknown.body) === JSON.stringify(known.body), [known, unknown]);
  const deactivated = staff(`select s.id, s.email from platform_staff s where s.status = 'ACTIVE' and s.id not in ('${owner.id}', '${P.id}') order by s.email limit 1`);
  sql(`update platform_staff set status = 'DEACTIVATED' where id = '${deactivated.id}'`);
  const dAnswer = await forgot(deactivated.email), badEmail = await forgot("not an email");
  ok("AG1-RECOVER (1) fail: a deactivated staff member's email and text that is not an email get the same 200 and body (never a 422 that tells them apart)",
    dAnswer.status === 200 && badEmail.status === 200 && JSON.stringify(dAnswer.body) === JSON.stringify(known.body) && JSON.stringify(badEmail.body) === JSON.stringify(known.body), [dAnswer, badEmail]);
  const tKnown: number[] = [], tUnknown: number[] = [];
  for (let i = 0; i < 6; i++) {
    const k = await forgot(i % 2 ? owner.email : P.email, `198.51.100.${60 + i}`); tKnown.push(k.ms);
    const u = await forgot(`nobody.t${i}.${randomBytes(2).toString("hex")}@example.com`, `198.51.100.${80 + i}`); tUnknown.push(u.ms);
  }
  ok(`AG1-RECOVER (1) pass: every forgot answer takes at least ${RC.MIN_FORGOT_MS} ms, staff or not`, Math.min(...tKnown, ...tUnknown, known.ms, unknown.ms) >= RC.MIN_FORGOT_MS - 5, { tKnown, tUnknown });
  ok("AG1-RECOVER (1) fail: with the provider 700 ms slow (over the floor), a staff email's answer is not slower than an unknown one's (medians within 60 ms: one timing class)",
    Math.abs(median(tKnown) - median(tUnknown)) < 60 && median(tKnown) < RC.MIN_FORGOT_MS + 250, { known: median(tKnown), unknown: median(tUnknown) });
  fake.slow("ForgotPassword", 0);
  await C.door.idle();
  const fp = fake.seen.filter((x) => x.op === "ForgotPassword");
  ok("AG1-RECOVER (1) pass: only active staff emails reach Cognito's ForgotPassword (on the public App client, the email as Username, the caller's address in UserContextData)",
    fp.length > 0 && fp.every((x) => x.body.ClientId === CLIENT && [P.email, owner.email].includes(String(x.body.Username)) && typeof (x.body.UserContextData as { IpAddress?: string })?.IpAddress === "string"), fp.map((x) => x.body.Username));
  const sentMail = mail.inbox(P.email).filter((m) => m.subject === "Reset your password").at(-1);
  ok("AG1-RECOVER (1) pass: the code reaches the person through our custom sender: \"Reset your password\", transactional, from the firm, Reply-To the system address",
    !!sentMail && /^Your code to reset your password is \d{6}\. If you did not ask for it, ignore this email: your password stays as it is\.$/.test(sentMail.text ?? "") && sentMail.class === "TRANSACTIONAL" && sentMail.templateKey === "identity.forgotpassword" && (sentMail as { firmId?: string }).firmId === await firmOf(P), sentMail);
  ok("AG1-RECOVER (1) fail: nobody else got mail: no email to the unknown or the deactivated address",
    mail.inbox(deactivated.email).length === 0 && !mail.sent.some((m) => m.to.startsWith("nobody.")), mail.sent.map((m) => m.to));
  // over the per-email limit: still the same answer, nothing more sent
  const before = fp.length;
  for (let i = 0; i < 3; i++) await forgot(P.email, `198.51.100.${120 + i}`);
  await C.door.idle();
  ok(`AG1-RECOVER (1) fail: over ${RC.RECOVER_LIMITS.forgotEmail} codes per email in 15 minutes the answer is the same and nothing more is sent`,
    fake.seen.filter((x) => x.op === "ForgotPassword").length === before, fake.seen.filter((x) => x.op === "ForgotPassword").length - before);
  // break B2: over the per-email reset limit the answer is 429 "wait", the same for every email, never "that code didn't work".
  const overEmail: Res[] = [];
  for (let i = 0; i <= RC.RECOVER_LIMITS.resetEmail; i++) overEmail.push(await reset("nobody.flood@example.com", "000000", strong(), `198.51.100.${170 + i}`));
  ok(`AG1-RECOVER (2) fail: over ${RC.RECOVER_LIMITS.resetEmail} reset tries for one email → 429 TOO_MANY_TRIES with the wait words (before: 401)`,
    overEmail.slice(0, -1).every((x) => x.status === 401) && overEmail.at(-1)?.status === 429 && overEmail.at(-1)?.body.code === "TOO_MANY_TRIES", overEmail.map((x) => x.status));
  let slowAnswer: Res | null = null;
  for (let i = 0; i <= RC.RECOVER_LIMITS.forgotAddress; i++) slowAnswer = await forgot(`n${i}@example.com`, "192.0.2.77");
  ok(`AG1-RECOVER (1) pass: more than ${RC.RECOVER_LIMITS.forgotAddress} forgot tries from one address → 429, whatever the email`, slowAnswer?.status === 429 && slowAnswer.body.code === "TOO_MANY_TRIES", slowAnswer?.body);

  // ------------------------------------------------------------------ (2) the code and a new password
  clock.skew += 16 * 60_000;   // past the forgot limits' window
  // P holds a session from before (pFirst.token); a second session on "another device" too.
  const other = await signIn(P, P_PW);
  ok("setup: P has another session (a second sign-in, code only)", other.step === "code" && !!other.token, other.first.body);
  const meBefore = await C.call("GET", "/api/platform/me", { token: other.token! });
  await forgot(P.email); await C.door.idle();
  const code = codeIn(P.email);
  ok("setup: the newest code came by email", /^\d{6}$/.test(code) && fake.resetCode(P.email) === code);
  const weak = await reset(P.email, code, "short1A");
  ok("AG1-RECOVER (2) fail: a weak password → 422 PASSWORD_RULE with the policy words, and the code still works", weak.status === 422 && weak.body.code === "PASSWORD_RULE" && weak.body.detail === PASSWORD_RULE_WORDS && fake.resetCode(P.email) === code, weak.body);
  fake.failAt("ConfirmForgotPassword", { status: 400, type: "InvalidPasswordException", message: "Password does not conform to policy: Password must have symbol characters" });
  const poolWeak = await reset(P.email, code, strong());
  ok("AG1-RECOVER (2) fail: a password the pool's own policy refuses → 422 with our policy words, never Cognito's", poolWeak.status === 422 && poolWeak.body.detail === PASSWORD_RULE_WORDS && !JSON.stringify(poolWeak.body).includes("symbol"), poolWeak.body);
  const wrongCode = String((Number(code) + 1) % 1_000_000).padStart(6, "0");
  const refusedLines = Number(sql(`select count(*) from audit_event where action = 'platform.staff.sign_in_refused' and detail->>'staffId' = '${P.id}'`));
  const wrong = await reset(P.email, wrongCode, strong());
  ok("AG1-RECOVER (2) fail: a wrong code → 401 RESET_CODE_REFUSED, one refusal line (never the code), and the old password still signs in",
    wrong.status === 401 && wrong.body.code === "RESET_CODE_REFUSED" && wrong.body.detail === RC.RECOVER_WORDS.code && fake.users.get(P.email)?.password === P_PW
      && Number(sql(`select count(*) from audit_event where action = 'platform.staff.sign_in_refused' and detail->>'staffId' = '${P.id}'`)) === refusedLines + 1
      && Number(sql(`select count(*) from audit_event where detail::text like '%${wrongCode}%'`)) === 0, wrong.body);
  const nobody = await reset("nobody.reset@example.com", code, strong());
  ok("AG1-RECOVER (2) fail: an unknown email with a code gets the same 401 and words as a wrong code", nobody.status === 401 && JSON.stringify(nobody.body) === JSON.stringify(wrong.body), nobody.body);
  // break B1: the reset door asks the provider for every email alike; time, Cognito's attempt limit and a busy Cognito tell
  // no active staff email from an unknown or deactivated one (with any 6-digit code, no code asked first).
  fake.slow("ConfirmForgotPassword", 700);
  const tStaff = await reset(P.email, wrongCode, strong(), "198.51.100.140"), tNobody = await reset("nobody.slow@example.com", wrongCode, strong(), "198.51.100.141"),
    tGone = await reset(deactivated.email, wrongCode, strong(), "198.51.100.142");
  fake.slow("ConfirmForgotPassword", 0);
  ok("AG1-RECOVER (2) fail: with the provider 700 ms slow, a wrong code for a staff email, an unknown one and a deactivated one take the same time class (within 200 ms) and get the same 401",
    Math.max(tStaff.ms, tNobody.ms, tGone.ms) - Math.min(tStaff.ms, tNobody.ms, tGone.ms) < 200 && [tStaff, tNobody, tGone].every((x) => x.status === 401 && JSON.stringify(x.body) === JSON.stringify(wrong.body)),
    [tStaff, tNobody, tGone].map((x) => [x.status, Math.round(x.ms)]));
  const answers: Res[] = [];
  for (const [who, n] of [[P.email, 150], ["nobody.limit@example.com", 151]] as const) {
    // The SDK retries a throttling answer: every try of the call gets it.
    for (let i = 0; i < 5; i++) fake.failAt("ConfirmForgotPassword", { status: 400, type: "LimitExceededException", message: "Attempt limit exceeded, please try after some time." });
    answers.push(await reset(who, wrongCode, strong(), `198.51.100.${n}`)); fake.clearForced();
    for (let i = 0; i < 5; i++) fake.failAt("ConfirmForgotPassword", { status: 400, type: "TooManyRequestsException", message: "Too many requests" });
    answers.push(await reset(who, wrongCode, strong(), `198.51.100.${n + 10}`)); fake.clearForced();
  }
  ok("AG1-RECOVER (2) fail: Cognito's attempt limit and a busy Cognito give a staff email and an unknown one the same status and body",
    answers[0].status === 429 && answers[1].status === 503 && answers[2].status === answers[0].status && answers[3].status === answers[1].status
      && JSON.stringify(answers[2].body) === JSON.stringify(answers[0].body) && JSON.stringify(answers[3].body) === JSON.stringify(answers[1].body), answers.map((x) => [x.status, x.body?.code]));
  // break B3: a sign-in started with the old password before the reset is ended by it (its code step is refused).
  const openAttempt = await C.call("POST", "/api/platform/session/sign-in", { body: { email: P.email, password: P_PW } });
  ok("setup: P opens a sign-in with the old password (step code) before the reset", openAttempt.status === 200 && openAttempt.body.step === "code", openAttempt.body);
  const NEW_PW = strong();
  const done = await reset(P.email, ` ${code.slice(0, 3)} ${code.slice(3)} `, NEW_PW);
  ok("AG1-RECOVER (2) pass: the right code (spaces allowed) and a policy-meeting password → 200, the words say signed out everywhere and to sign in with the new password and the code",
    done.status === 200 && done.body.reset === true && done.body.words === RC.RECOVER_WORDS.done, done.body);
  const confirm = fake.seen.filter((x) => x.op === "ConfirmForgotPassword").at(-1);
  ok("AG1-RECOVER (2) pass: ConfirmForgotPassword is asked on the App client with the email, the code and the new password",
    confirm?.body.ClientId === CLIENT && confirm.body.Username === P.email && confirm.body.ConfirmationCode === code && confirm.body.Password === NEW_PW);
  const oldPw = await C.call("POST", "/api/platform/session/sign-in", { body: { email: P.email, password: P_PW } });
  ok("AG1-RECOVER (2) fail: the old password no longer signs in (the door's one refusal)", oldPw.status === 401 && oldPw.body.code === "SIGN_IN_REFUSED", oldPw.body);
  const reused = await reset(P.email, code, strong());
  ok("AG1-RECOVER (2) fail: the same code a second time is refused (used up)", reused.status === 401 && reused.body.code === "RESET_CODE_REFUSED", reused.body);

  // ------------------------------------------------------------------ (3) every session ends
  const meAfter = await C.call("GET", "/api/platform/me", { token: other.token! }), firstAfter = await C.call("GET", "/api/platform/me", { token: pFirst.token! });
  ok("AG1-RECOVER (3) fail: the person's other sessions are refused after the reset (both tokens → 401; one answered 200 before)",
    meBefore.status === 200 && meAfter.status === 401 && firstAfter.status === 401, [meBefore.status, meAfter.status, firstAfter.status]);
  ok("AG1-RECOVER (3) pass: one revocation row (password-reset) and one audit line; the provider signed them out everywhere (no refresh token left)",
    Number(sql(`select count(*) from platform_session_revocation where staff_id = '${P.id}' and reason = 'password-reset'`)) === 1
      && Number(sql(`select count(*) from audit_event where action = 'platform.staff.password_reset' and detail->>'staffId' = '${P.id}'`)) === 1
      && fake.seen.some((x) => x.op === "AdminUserGlobalSignOut") && ![...fake.refreshTokens.values()].some((k) => k.email === P.email));
  {
    const next = () => Math.max(Math.floor(clock.now() / 30_000), (fake.users.get(P.email)?.lastStep ?? -1) + 1);
    if (next() > Math.floor(clock.now() / 30_000) + 1) await new Promise((r) => setTimeout(r, 30_000 - (clock.now() % 30_000) + 50));   // a step not used yet (as signIn)
    const step = next();
    const late = await C.call("POST", "/api/platform/session/sign-in/code", { body: { attempt: openAttempt.body.attempt, code: totpAt(fromBase32(keys.get(P.email)!), step) } });
    ok("AG1-RECOVER (3) fail: the sign-in opened before the reset cannot be finished after it (its code step → 401 ATTEMPT_EXPIRED, start again; no token)", late.status === 401 && late.body?.code === "ATTEMPT_EXPIRED" && !late.body?.token, [late.status, late.body?.code]);
  }
  clock.skew += 2_000;
  const fresh = await signIn(P, NEW_PW);
  const meFresh = fresh.token ? await C.call("GET", "/api/platform/me", { token: fresh.token }) : null;
  ok("AG1-RECOVER (2)/(3) pass: they then sign in with the new password and their authenticator code (step code: the authenticator is not reset), and that session works",
    fresh.step === "code" && !!fresh.token && meFresh?.status === 200 && meFresh.body.staffId === P.id, [fresh.first.body, meFresh?.status]);

  // ------------------------------------------------------------------ (4) the Owner or Admin's two-step reset (on main)
  clock.skew += 2_000;
  const ownerIn = await signIn(owner, OWNER_PW);
  const byP = await C.call("POST", `/api/platform/staff/${owner.id}/reset-two-step`, { token: fresh.token! });
  ok("AG1-RECOVER (4) fail: someone who is neither Owner nor Admin cannot reset another person's two-step sign-in (403)", byP.status === 403, byP.body);
  clock.skew += 2_000;
  const stillCode = await C.call("POST", "/api/platform/session/sign-in", { body: { email: P.email, password: NEW_PW } });
  ok("AG1-RECOVER (4) fail: before any two-step reset (and after the password reset), the next sign-in asks for the code, not set-up", stillCode.status === 200 && stillCode.body.step === "code", stillCode.body);
  const r2 = await C.call("POST", `/api/platform/staff/${P.id}/reset-two-step`, { token: ownerIn.token! });
  ok("setup: the Owner resets P's two-step sign-in (200, notice mailed)", r2.status === 200 && r2.body.twoStep?.method === null && mail.inbox(P.email).some((m) => m.subject === "Your two-step sign-in was reset"), r2.body);
  clock.skew += 2_000;
  const next = await C.call("POST", "/api/platform/session/sign-in", { body: { email: P.email, password: NEW_PW } });
  ok("AG1-RECOVER (4) pass: after the Owner's two-step reset the next sign-in asks to set up two-step (step set-up, a new key)",
    next.status === 200 && next.body.step === "set-up" && /^[A-Z2-7]{16,}=*$/.test(String(next.body.key)) && next.body.key !== keys.get(P.email), next.body);

  // ------------------------------------------------------------------ fresh review Important 1: a locked firm or a deactivated person
  // holding a valid code: the provider is asked alike, but nothing is set, and the record says refused truly.
  let rId = "";
  {
    const R = staff(`select s.id, s.email from platform_staff s join platform_firm f on f.id = s.firm_id where f.key = 'sample-firm' and s.status = 'ACTIVE' and s.id not in ('${owner.id}', '${P.id}', '${deactivated.id}') order by s.email limit 1`);
    rId = R.id;
    const R_PW = strong(), u = fake.add(R.email, R_PW); sql(`update platform_staff set identity_subject = '${u.sub}' where id = '${R.id}'`);
    await forgot(R.email, "198.51.100.200"); await C.door.idle();
    const rCode = codeIn(R.email);
    const firmWas = sql(`select status from platform_firm where key = 'sample-firm'`);
    const asks = () => fake.seen.filter((x) => x.op === "ConfirmForgotPassword").length;
    const lines = () => Number(sql(`select count(*) from audit_event where action = 'platform.staff.password_reset' and detail->>'staffId' = '${R.id}'`)) + Number(sql(`select count(*) from platform_session_revocation where staff_id = '${R.id}' and reason = 'password-reset'`));
    for (const [what, lock, undo] of [
      ["a firm under security lock", `update platform_firm set status = 'SECURITY_LOCK' where key = 'sample-firm'`, `update platform_firm set status = '${firmWas}' where key = 'sample-firm'`],
      ["a deactivated person", `update platform_staff set status = 'DEACTIVATED' where id = '${R.id}'`, `update platform_staff set status = 'ACTIVE' where id = '${R.id}'`],
    ] as const) {
      sql(lock);
      const before = asks(), r = await reset(R.email, rCode, strong(), "198.51.100.201");
      sql(undo);
      ok(`AG1-RECOVER (2) fail: ${what} with the right code → the same 401 as a wrong code, the provider asked (alike in time) but the password unchanged, the code still unused, no reset line or revocation`,
        /^\d{6}$/.test(rCode) && r.status === 401 && JSON.stringify(r.body) === JSON.stringify(wrong.body) && asks() === before + 1 && fake.users.get(R.email)?.password === R_PW && fake.resetCode(R.email) === rCode && lines() === 0,
        [what, r.status, asks() - before, fake.users.get(R.email)?.password === R_PW, lines()]);
    }
    const rOk = await reset(R.email, rCode, strong(), "198.51.100.202");
    ok("AG1-RECOVER (2) pass: once active again, the same code resets the password (the refusals set nothing and used nothing)", rOk.status === 200 && fake.users.get(R.email)?.password !== R_PW && lines() === 2, rOk.body);
  }

  // ------------------------------------------------------------------ (5) no route sets another person's password (AG-1-11)
  const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((d) => d.isDirectory() ? files(join(dir, d.name)) : d.name.endsWith(".ts") ? [join(dir, d.name)] : []);
  /** Each route line (an HTTP method decorator) whose path or why names a password: a person's own door with no session
   *  (`@StaffSignIn`), or a key-guarded route that only sends the person their own link. */
  const scan = (src: string) => src.split("\n").map((l, i) => ({ l, i })).filter(({ l }) => /@(Post|Put|Patch|Get|Delete)\(/.test(l) && /password/i.test(l))
    .map(({ l, i }) => ({ line: i + 1, route: /@(?:Post|Put|Patch|Get|Delete)\("([^"]*)"/.exec(l)?.[1] ?? "?", door: /@StaffSignIn\(/.test(l), linkOnly: /set-password-link/.test(l) && /setPasswordLink\(/.test(src.split("\n")[i + 1] ?? "") }))
    .filter((x) => !x.door && !x.linkOnly);
  const all = files(API).map((f) => ({ f: relative(API, f), src: readFileSync(f, "utf8") }));
  // The staff identity routes (platform/identity/), and in every file a route on another person (":id") that names a password.
  // The client portal's own doors (platform/client-identity/) are another plane, each a person's own password by their link or session.
  const found = all.flatMap(({ f, src }) => scan(src).filter((x) => f.startsWith("platform/identity/") || x.route.includes(":id")).map((x) => `${f}:${x.line} ${x.route}`));
  ok("AG1-RECOVER (5) pass: the identity routes hold no handler that sets a password for another person (every password route is a no-session door or the own-link sender)",
    found.length === 0 && all.some(({ f, src }) => f === "platform/identity/session/recover.ts" && /@Post\("session\/reset"\)/.test(src)), found);
  const planted = scan(`@Put("staff/:id/password") @HttpCode(200) @PermissionKeys("agent/staff:manage")\n  setOther(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.s.setPasswordOf(staffOf(r), id, b); }`);
  ok("AG1-RECOVER (5) fail: a planted key-guarded route that sets a staff member's password is caught by the same scan", planted.length === 1, planted);
  const setters = all.filter(({ src }) => /new (AdminSetUserPasswordCommand|ConfirmForgotPasswordCommand|AdminResetUserPasswordCommand|ChangePasswordCommand)\(/.test(src)).map((x) => x.f).sort();
  const callers = all.filter(({ f, src }) => /\.(setFirstPassword|confirmForgot)\(/.test(src) && !/provider\.ts$|cognito-sign-in\.ts$|sign-in\.ts$/.test(f)).map((x) => x.f).sort();
  ok("AG1-RECOVER (5) pass: Cognito's password setters live only in the two adapters, called only from the set-password callback and the reset door (the emailed code is the proof) and self sign-up (the new Owner's own password, PF-5)",
    JSON.stringify(setters) === JSON.stringify(["platform/identity/session/cognito-sign-in.ts", "platform/identity/session/provider.ts"]) && JSON.stringify(callers) === JSON.stringify(["platform/firms/cognito-signup.ts", "platform/identity/session/recover.ts", "platform/identity/session/service.ts"]), { setters, callers });

  // ------------------------------------------------------------------ the stand-in (PLATFORM_IDENTITY=local)
  const local = new LocalIdentity("ag1-recover-check-signing-key-0123456789", () => clock.now());
  const localAdmin = new LocalIdentityAdmin(() => clock.now()), localPort = new SI.LocalSignIn(randomBytes(32), () => clock.now(), (e) => localAdmin.passwordOf(e));
  const L = await appOf({ identity: local, admin: localAdmin, signIn: localPort }); apps.push(L.nest);
  const Q = staff(`select s.id, s.email from platform_staff s join platform_firm f on f.id = s.firm_id where f.key in ('sample-firm', 'sample-solo') and f.status = 'ACTIVE' and s.status = 'ACTIVE' and s.id not in ('${owner.id}', '${P.id}', '${rId}') order by s.email limit 1`);
  const lk = await L.call("POST", "/api/platform/session/forgot", { body: { email: Q.email } }), lu = await L.call("POST", "/api/platform/session/forgot", { body: { email: "nobody.local@example.com" } });
  await L.door.idle();
  const lCode = codeIn(Q.email);
  ok("AG1-RECOVER stand-in pass: forgot mails the code with the same sender's words; an unknown email gets the same answer and no mail",
    lk.status === 200 && JSON.stringify(lk.body) === JSON.stringify(lu.body) && /^\d{6}$/.test(lCode) && mail.inbox("nobody.local@example.com").length === 0, [lk.body, lu.body]);
  ok("AG1-RECOVER stand-in pass: the code's mail is written as the person's firm (the real MailPort refuses a send with no firm under the walls)",
    sentAs.filter((x) => x.to === Q.email).length === 1 && sentAs.find((x) => x.to === Q.email)?.firm === await firmOf(Q), sentAs.filter((x) => x.to === Q.email).map((x) => !!x.firm));
  const lWrong = await L.call("POST", "/api/platform/session/reset", { body: { email: Q.email, code: String((Number(lCode) + 7) % 1_000_000).padStart(6, "0"), password: strong() } });
  const L_PW = strong(), lDone = await L.call("POST", "/api/platform/session/reset", { body: { email: Q.email, code: lCode, password: L_PW } });
  const lIn = await L.call("POST", "/api/platform/session/sign-in", { body: { email: Q.email, password: L_PW } });
  ok("AG1-RECOVER stand-in fail: a wrong code → 401 RESET_CODE_REFUSED", lWrong.status === 401 && lWrong.body.code === "RESET_CODE_REFUSED", lWrong.body);
  ok("AG1-RECOVER stand-in pass: the right code sets the new password, which then passes the password step", lDone.status === 200 && lIn.status === 200 && ["code", "set-up"].includes(lIn.body.step ?? ""), [lDone.body, lIn.body]);

  // the doors with no provider set up: 503 before the body (as every sign-in door, check_forms_qa53)
  const N = await appOf({ identity: cogId, admin, signIn: new SI.NotSetUpSignIn() }); apps.push(N.nest);
  const n1 = await N.call("POST", "/api/platform/session/forgot", { body: {} }), n2 = await N.call("POST", "/api/platform/session/reset", { body: {} });
  ok("AG1-RECOVER fail: on a server with no sign-in set up both doors answer 503 SIGN_IN_NOT_SET_UP, before the body", n1.status === 503 && n2.status === 503 && n1.body.code === "SIGN_IN_NOT_SET_UP", [n1.body, n2.body]);

  ok("AG1-RECOVER: no password or code in anything this process printed", secrets.length > 6 && !secrets.some((s) => printed.includes(s)), secrets.filter((s) => printed.includes(s)).length);
} catch (e) {
  ok("the check ran to the end", false, String((e as Error)?.stack ?? e));
} finally {
  for (const a of apps) await a.close().catch(() => {});
  await db.$disconnect();
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for prune-test-dbs.sh */ }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
