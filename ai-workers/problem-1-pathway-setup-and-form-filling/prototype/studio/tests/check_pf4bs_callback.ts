// PF-4bs part 4 (R1.5; concept r3 §3 and §5, approved by the tech lead 24 Nov on #3214): the set-password callback, the
// new set-password link and staging's first Owner, on the Cognito adapters over the recorded fake Cognito
// (tests/fixtures/pf4bs-cognito/fake-sign-in.ts, which answers the admin calls and the sign-in calls on the same people),
// our guard verifying its tokens. Every "Done when" line of the row's part 4, each with a pass and a fail:
//   DW1 a fresh code plus a password sets the password and leads to set-up; a replayed code is 401; two posts of one code at
//       once give one set-up and one 401; a password the rule refuses is 422 and the code stays usable;
//   DW2 an expired code, then "Send a new set-password link", then sign-in works; the link is refused (409) when Cognito's
//       address differs from the staff row's;
//   DW3 tools/first-owner.ts writes one Owner invitation and mails an absolute link; refused in production, after any staff
//       sign-in in the firm, and by the seat check (the accept checks the same rules).
// A scratch database, a Nest app of PF-4's and PF-4b's classes, a test clock and a random sealing key. No network, no AWS
// account, no model call, US$0.
//   tsx studio/tests/check_pf4bs_callback.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, NestFactory } from "@nestjs/core";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { fakeMail } from "../ports/mail.ts";
import { fakeSignIn, fromBase32, totpAt } from "./fixtures/pf4bs-cognito/fake-sign-in.ts";
import { freeSampleSeat } from "./lib/sample-seat.ts";   // SE-2: the Sample firm's fifth seat

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_pf4bs_cb_scratch_${process.pid}`;
const urlOf = (db: string) => `postgresql://xr_studio@127.0.0.1:54329/${db}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };
let printed = "";   // everything this process prints, scanned for the passwords and the codes
for (const s of [process.stdout, process.stderr]) { const w = s.write.bind(s); s.write = ((chunk: unknown, ...a: unknown[]) => { printed += String(chunk); return (w as (...x: unknown[]) => boolean)(chunk, ...a); }) as typeof s.write; }

type Res = { status: number; body: any };   // an answer body of any shape, as check_pf4bs_sign_in.ts reads it
execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [urlOf(DB), "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = urlOf(DB);
for (const k of ["PLATFORM_IDENTITY", "PLATFORM_ENVIRONMENT", "PLATFORM_SAMPLE_SEED", "PLATFORM_LOCAL_SECRET"]) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";
const PUBLIC = "https://studio.example.test";
process.env.STUDIO_PUBLIC_URL = PUBLIC;

const { ConfigReadGuard, Db } = await import("../api/src/core.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
const { IDENTITY_PORT, PlatformIdentity } = await import("../api/src/platform/identity/service.ts");
const { PlatformGuard } = await import("../api/src/platform/identity/guard.ts");
const { PlatformIdentityController } = await import("../api/src/platform/identity/routes.ts");
const { CognitoIdentityAdmin, IDENTITY_ADMIN_PORT, LocalIdentityAdmin, PASSWORD_RULE_WORDS, SET_PASSWORD_CODE_MS } = await import("../api/src/platform/identity/session/provider.ts");
const { MAIL_PORT } = await import("../api/src/platform/identity/session/mail.ts");
const { PlatformSession } = await import("../api/src/platform/identity/session/service.ts");
const { PlatformSessionController, PlatformSignInController, PublicInvitationController } = await import("../api/src/platform/identity/session/routes.ts");
const SI = await import("../api/src/platform/identity/session/sign-in.ts");
const { Secret } = await import("../api/src/platform/config/secret.ts");
const { aesGcmSecretBox } = await import("../api/src/platform/secret-box/aes-gcm.ts");
const { CognitoSignIn } = await import("../api/src/platform/identity/session/cognito-sign-in.ts");
const { CognitoIdentity } = await import("../api/src/platform/identity/cognito.ts");
const FO = await import("../api/src/platform/identity/session/first-owner.ts");
const { argsOf } = await import("../tools/first-owner.ts");
const { publicLink } = await import("../api/src/platform/identity/session/links.ts");

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
const clock = new (class extends PlatformClock { t = Date.now(); override now() { return this.t; } })();
const box = aesGcmSecretBox({ current: 1, keys: new Map([[1, new Secret("test ring", randomBytes(32).toString("base64"))]]) });
const POOL = "ca-central-1_PF4bsCallback", CLIENT = "pf4bscallback0123456789", KEYS = { accessKeyId: "AKIDPF4BSCBTESTONLY", secretAccessKey: "pf4bs-callback-made-up-secret" };
const cfg = { userPoolId: POOL, clientId: CLIENT, mfaRequired: true };
const fake = fakeSignIn(POOL, CLIENT, () => clock.now());
const cogId = new CognitoIdentity(cfg); cogId.cacheJwks(fake.jwks as never);
const admin = new CognitoIdentityAdmin(cfg, { requestHandler: fake.requestHandler as never, credentials: KEYS, box, now: () => clock.now() });
const signInPort = new CognitoSignIn(cfg, { requestHandler: fake.requestHandler as never, credentials: KEYS, serverName: "studio.example.test" });
const mail = fakeMail();

const providers = [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: cogId }, PlatformIdentity, PlatformGuard, { provide: APP_GUARD, useExisting: PlatformGuard },
  { provide: IDENTITY_ADMIN_PORT, useValue: admin }, { provide: MAIL_PORT, useValue: mail }, PlatformSession,
  { provide: SI.SIGN_IN_PORT, useValue: signInPort }, { provide: SI.SIGN_IN_BOX, useValue: box }, SI.SignInDoor];
@Module({ controllers: [PlatformIdentityController, PlatformSessionController, PlatformSignInController, PublicInvitationController] as never[], providers: providers as never[] }) class TestApp {}

let n = 0; const addr = () => `203.0.113.${(n++ % 250) + 1}`;
const secrets: string[] = [];   // every password and code used here, scanned for in the output and the audit trail
let nest: Awaited<ReturnType<typeof NestFactory.create>> | null = null;
try {
  nest = await NestFactory.create(TestApp, { logger: false }); await nest.listen(0, "127.0.0.1");
  const base = `http://127.0.0.1:${(nest.getHttpServer().address() as { port: number }).port}`;
  const call = async (method: string, path: string, o: { token?: string; body?: unknown } = {}): Promise<Res> => {
    const headers: Record<string, string> = { "content-type": "application/json", "x-forwarded-for": addr() };
    if (o.token) headers.authorization = `Bearer ${o.token}`;
    const r = await fetch(`${base}${path}`, { method, headers, body: o.body === undefined ? undefined : JSON.stringify(o.body) });
    const text = await r.text(); let body: any = text; try { body = JSON.parse(text); } catch { /* text */ }
    return { status: r.status, body };
  };
  await seedSampleFirms(db);
  freeSampleSeat(sql);   // SE-2 (Lead 7 on #6896): the front office person's seat is freed, so this suite's seat and Admin counts stand
  const appDb = nest.get(Db);
  const firmA = await db.platformFirm.findFirstOrThrow({ where: { key: "sample-firm" }, select: { id: true } });
  const solo = await db.platformFirm.findFirstOrThrow({ where: { key: "sample-solo" }, select: { id: true } });
  const audits = (action: string, where = "") => Number(sql(`select count(*) from audit_event where action = '${action}'${where}`));
  const invitations = (firmId: string, extra = "") => Number(sql(`select count(*) from platform_invitation where firm_id = '${firmId}' and invited_by = 'system:first-owner'${extra}`));
  const deps = (environment = "test") => ({ db: appDb, mail, admin, environment, now: () => clock.now(), env: { STUDIO_PUBLIC_URL: PUBLIC } as NodeJS.ProcessEnv });
  const tokenIn = (to: string) => /\/invitation#t=([A-Za-z0-9_-]{43})/.exec(mail.inbox(to).at(-1)?.text ?? "")?.[1] ?? "";   // the latest email's
  const codeOf = (url: string) => decodeURIComponent(/#code=(.+)$/.exec(url)?.[1] ?? "");
  const good = () => { const p = `Set-Pass-${randomBytes(6).toString("hex")}A1`; secrets.push(p); return p; };
  /** A person's invitation accepted at the public door; answers the hand-off's code. */
  const accept = async (token: string) => { const r = await call("POST", `/api/public/invitations/${token}/accept`); return { r, code: codeOf(String(r.body?.handOff?.url ?? "")) }; };
  /** The set-up step's answer finished with the key's current code → the session's token. */
  const finish = async (setUp: Res) => {
    const c = totpAt(fromBase32(setUp.body.key), Math.floor(clock.now() / 30_000)); secrets.push(c);
    return call("POST", "/api/platform/session/sign-in/code", { body: { attempt: setUp.body.attempt, code: c } });
  };

  // ---------------------------------------------------------------- DW3: staging's first Owner (before any sign-in)
  const OWNER1 = "first.owner@example.com", OWNER2 = "second.owner@example.com";
  ok("PF-4bs part 4 DW3 pass: the tool reads --firm, --email, --name and --resend, and refuses an unknown flag or a missing one",
    JSON.stringify(argsOf(["--firm", "sample-firm", "--email", OWNER1, "--resend"])) === JSON.stringify({ firm: "sample-firm", email: OWNER1, name: null, resend: true })
      && typeof argsOf(["--firm", "sample-firm"]) === "string" && typeof argsOf(["--firm", "f", "--email", "a@b.example", "--force"]) === "string");
  const prod = await FO.firstOwner(deps("production"), { firm: "sample-firm", email: OWNER1 });
  ok("PF-4bs part 4 DW3 fail: refused in production, and nothing is written or mailed", !prod.ok && prod.refused === "production" && invitations(firmA.id) === 0 && mail.inbox(OWNER1).length === 0, prod);
  let prodLink: unknown = null; try { publicLink("/invitation#t=x", {}, "production"); } catch (e) { prodLink = (e as { getResponse?: () => { code?: string } }).getResponse?.().code; }
  const linkCode = (env: NodeJS.ProcessEnv, environment: string) => { try { return publicLink("/invitation#t=x", env, environment); } catch (e) { return (e as { getResponse?: () => { code?: string } }).getResponse?.().code; } };
  const staging = [linkCode({}, "test"), linkCode({ STUDIO_PUBLIC_URL: "http://studio.example.test" }, "test"), linkCode({ STUDIO_PUBLIC_URL: PUBLIC }, "test"), linkCode({}, "local")];
  ok("PF-4bs part 4 DW3 pass/fail: on staging (PLATFORM_ENVIRONMENT=test) a link needs an https STUDIO_PUBLIC_URL (unset or http → 503 LINK_HOST_NOT_SET, never localhost); only a local copy falls back to localhost",
    JSON.stringify(staging) === JSON.stringify(["LINK_HOST_NOT_SET", "LINK_HOST_NOT_SET", `${PUBLIC}/invitation#t=x`, "http://localhost:4400/invitation#t=x"]), staging);
  const stagingNoHost = await FO.firstOwner({ ...deps(), env: {} as NodeJS.ProcessEnv }, { firm: "sample-firm", email: OWNER1 }).catch((e) => (e as { getResponse?: () => { code?: string } }).getResponse?.().code);
  ok("PF-4bs part 4 DW3 fail: the tool on staging without STUDIO_PUBLIC_URL is refused (503 LINK_HOST_NOT_SET) and writes nothing",
    stagingNoHost === "LINK_HOST_NOT_SET" && invitations(firmA.id) === 0, stagingNoHost);
  ok("PF-4bs part 4 DW3 fail: in production with no STUDIO_PUBLIC_URL a link is refused (503 LINK_HOST_NOT_SET), never relative",
    prodLink === "LINK_HOST_NOT_SET" && publicLink("/invitation#t=x", { STUDIO_PUBLIC_URL: PUBLIC }, "production") === `${PUBLIC}/invitation#t=x`, prodLink);
  const seatsBefore = Number(sql(`select count(*) from platform_invitation where firm_id = '${solo.id}'`));
  const noSeat = await FO.firstOwner(deps(), { firm: "sample-solo", email: OWNER1 });
  ok("PF-4bs part 4 DW3 fail: refused by the seat check (the Solo plan's one seat is taken), and nothing is written",
    !noSeat.ok && noSeat.refused === "no_seat" && Number(sql(`select count(*) from platform_invitation where firm_id = '${solo.id}'`)) === seatsBefore, noSeat);
  const first = await FO.firstOwner(deps(), { firm: "sample-firm", email: OWNER1, name: "First Owner" });
  const t1 = tokenIn(OWNER1), body1 = mail.inbox(OWNER1).map((m) => m.text).join("\n");
  ok("PF-4bs part 4 DW3 pass: the tool writes one Owner invitation (invited_by system:first-owner, 72 hours) with one audit line, and mails an absolute link",
    first.ok && first.sent === "invitation" && invitations(firmA.id) === 1 && sql(`select roles::text from platform_invitation where invited_by = 'system:first-owner'`) === "{OWNER}"
      && body1.includes(`${PUBLIC}/invitation#t=${t1}`) && t1.length === 43 && audits("platform.invitation.created", ` and actor = 'system:first-owner' and detail->>'reason' = '${FO.FIRST_OWNER_WORDS}'`) === 1, { first, body1 });
  const again = await FO.firstOwner(deps(), { firm: "sample-firm", email: OWNER1 });
  const resent = await FO.firstOwner(deps(), { firm: "sample-firm", email: OWNER1, resend: true }), t1b = tokenIn(OWNER1);
  const states = sql(`select string_agg(case when revoked_at is null then 'open' else 'revoked' end, ',' order by created_at) from platform_invitation where invited_by = 'system:first-owner'`);
  ok("PF-4bs part 4 DW3 pass: a second run is refused (use --resend), and --resend mails a new link and revokes the old one",
    !again.ok && again.refused === "already_invited" && resent.ok && states === "revoked,open" && mail.inbox(OWNER1).length === 2 && (await call("GET", `/api/public/invitations/${t1}`)).body.state === "NOT_VALID", { again, resent, states });
  const badName = await FO.firstOwner(deps(), { firm: "sample-firm", email: "named.person@example.com", name: "Line\nBreak" });
  ok("PF-4bs part 4 DW3 fail: a --name with a line break is refused in words (bad_name), and nothing is written",
    !badName.ok && badName.refused === "bad_name" && invitations(firmA.id, " and email = 'named.person@example.com'") === 0, badName);
  const second = await FO.firstOwner(deps(), { firm: "sample-firm", email: OWNER2 }), t2 = tokenIn(OWNER2);
  ok("setup: a second first-Owner invitation stays open (for the accept check after a sign-in)", second.ok && t2.length === 43, second);

  // ------------------------------------------- DW1: the first Owner accepts, sets a password, sets up and signs in
  const acc1 = await accept(t1b);
  const owner1 = await db.platformStaff.findFirstOrThrow({ where: { email: OWNER1 }, select: { id: true, identitySubject: true, lastSignInAt: true } });
  ok("PF-4bs part 4 DW3 pass: the accept allows the first-Owner invitation (nobody has signed in, a seat is held): one Owner, a Cognito user in FORCE_CHANGE_PASSWORD, the hand-off's sealed code",
    acc1.r.status === 200 && JSON.stringify(acc1.r.body.roles) === '["OWNER"]' && fake.users.get(OWNER1)?.status === "FORCE_CHANGE_PASSWORD" && owner1.identitySubject === fake.users.get(OWNER1)?.sub
      && /^sb1\.v1\./.test(acc1.code) && audits("platform.invitation.accepted", ` and detail->>'why' = '${FO.FIRST_OWNER_WORDS}'`) === 1, acc1.r.body);
  secrets.push(acc1.code);
  const grantOf = `from platform_role_grant where staff_id = '${owner1.id}' and role = 'OWNER'`, linksTo1 = mail.inbox(OWNER1).length;
  const linkResent = await FO.firstOwner(deps(), { firm: "sample-firm", email: OWNER1, resend: true });
  ok("PF-4bs part 4 DW3 pass: --resend for the accepted Owner who has not set a password mails a new set-password link (absolute, 60 minutes)",
    linkResent.ok && linkResent.sent === "set-password-link" && mail.inbox(OWNER1).length === linksTo1 + 1 && mail.inbox(OWNER1).at(-1)!.text.includes(`${PUBLIC}/sign-in/callback#code=`), linkResent);
  secrets.push(String(/#code=(\S+)/.exec(mail.inbox(OWNER1).at(-1)!.text)?.[1]));
  sql(`update platform_role_grant set ended_at = now(), ended_by = 'test' where id = (select id ${grantOf})`);
  const notOwner = await FO.firstOwner(deps(), { firm: "sample-firm", email: OWNER1, resend: true });
  sql(`update platform_role_grant set ended_at = null, ended_by = null where id = (select id ${grantOf})`);
  ok("PF-4bs part 4 DW3 fail: --resend to a staff member who is not an active Owner is refused (not_owner), and no link is mailed",
    !notOwner.ok && notOwner.refused === "not_owner" && mail.inbox(OWNER1).length === linksTo1 + 1, notOwner);
  const peek = await call("POST", "/api/platform/session/callback", { body: { code: acc1.code } });
  ok("PF-4bs part 4 DW1 pass: on Cognito the code alone answers the set-password step with the email, and uses nothing up (no session)",
    peek.status === 200 && peek.body.step === "set-password" && peek.body.email === OWNER1 && !("token" in peek.body) && fake.users.get(OWNER1)?.status === "FORCE_CHANGE_PASSWORD", peek.body);
  const weak = await call("POST", "/api/platform/session/callback", { body: { code: acc1.code, password: "short1A" } });
  ok("PF-4bs part 4 DW1 fail: a password the rule refuses → 422 PASSWORD_RULE with the rule's words; Cognito is not asked to set it",
    weak.status === 422 && weak.body.code === "PASSWORD_RULE" && weak.body.detail === PASSWORD_RULE_WORDS && !fake.seen.some((x) => x.op === "AdminSetUserPassword"), weak.body);
  const spaced = await call("POST", "/api/platform/session/callback", { body: { code: acc1.code, password: ` ${good()} ` } });
  ok("PF-4bs part 4 DW1 fail: a password with a space at its start or end → 422 PASSWORD_RULE (never Cognito's 502)",
    spaced.status === 422 && spaced.body.code === "PASSWORD_RULE" && !fake.seen.some((x) => x.op === "AdminSetUserPassword"), spaced.body);
  fake.failAt("AdminSetUserPassword", { status: 400, type: "InvalidPasswordException", message: "Password does not conform to policy: Password must have symbol characters" });
  const pw1 = good(), refusedByPool = await call("POST", "/api/platform/session/callback", { body: { code: acc1.code, password: pw1 } });
  ok("PF-4bs part 4 DW1 fail: Cognito refusing the password (InvalidPasswordException) → 422 PASSWORD_RULE in our words (never Cognito's), no audit line kept",
    refusedByPool.status === 422 && refusedByPool.body.code === "PASSWORD_RULE" && !JSON.stringify(refusedByPool.body).includes("symbol") && audits("platform.staff.password_set") === 0 && fake.users.get(OWNER1)?.status === "FORCE_CHANGE_PASSWORD", refusedByPool.body);
  const lines0 = audits("platform.staff.password_set");
  const set1 = await call("POST", "/api/platform/session/callback", { body: { code: acc1.code, password: pw1 } });
  const asked = fake.seen.filter((x) => x.op === "AdminSetUserPassword").at(-1);
  ok("PF-4bs part 4 DW1 pass: after both refusals the same code still works: the password is set (AdminSetUserPassword Permanent, by the sub) and the answer is the set-up step (key as text, otpauth:// link)",
    set1.status === 200 && set1.body.step === "set-up" && /^[A-Z2-7]{32}$/.test(set1.body.key) && typeof set1.body.otpauth === "string" && asked?.body.Permanent === true && asked.body.Username === owner1.identitySubject
      && fake.users.get(OWNER1)?.status === "CONFIRMED" && audits("platform.staff.password_set") === lines0 + 1, set1.body);
  const replay = await call("POST", "/api/platform/session/callback", { body: { code: acc1.code, password: good() } });
  ok("PF-4bs part 4 DW1 fail: the same code again (a replay) → 401 SIGN_IN_CODE_REFUSED, and the password is not changed", replay.status === 401 && replay.body.code === "SIGN_IN_CODE_REFUSED" && fake.users.get(OWNER1)?.password === pw1, replay.body);
  const done1 = await finish(set1), tok1 = String(done1.body.token), me1 = await call("GET", "/api/platform/me", { token: tok1 });
  ok("PF-4bs part 4 DW1 pass: the set-up code finishes it: Cognito's token, which our guard accepts (/api/platform/me 200 as the first Owner)", done1.status === 200 && me1.status === 200 && me1.body.staffId === owner1.id, [done1.body, me1.body]);
  const peekAfter = await call("POST", "/api/platform/session/callback", { body: { code: acc1.code } });
  ok("PF-4bs part 4 DW1 fail: the code alone after the password is set still signs nobody in (no token)", !("token" in (peekAfter.body ?? {})), peekAfter.body);
  ok("PF-4bs3b fail: the code alone after the password is set is the used link (401 SIGN_IN_CODE_REFUSED), never the set-password step again",
    peekAfter.status === 401 && peekAfter.body.code === "SIGN_IN_CODE_REFUSED", peekAfter.body);

  // ---------------------------------------------------- DW3: refused after a sign-in, at the tool and at the accept
  const afterSignIn = await FO.firstOwner(deps(), { firm: "sample-firm", email: "third.owner@example.com" });
  ok("PF-4bs part 4 DW3 fail: once a staff member of the firm has signed in the tool is refused, and nothing is written",
    !afterSignIn.ok && afterSignIn.refused === "signed_in" && invitations(firmA.id, " and email = 'third.owner@example.com'") === 0, afterSignIn);
  const acc2 = await accept(t2);
  ok("PF-4bs part 4 DW3 fail: an open first-Owner invitation accepted after a sign-in → 410, revoked, one refused_inviter line, no staff member",
    acc2.r.status === 410 && sql(`select count(*) from platform_staff where email = '${OWNER2}'`) === "0" && audits("platform.invitation.refused_inviter") === 1 && invitations(firmA.id, " and email = '" + OWNER2 + "' and revoked_at is not null") === 1, acc2.r.body);

  // ---------------------------------------------------------- DW1: two posts of one code at once; DW2: a new link
  const inviteAs = async (email: string, role = "CASE_OFFICER") => {   // an invitation from the first Owner, by its token
    const token = randomBytes(32).toString("base64url");
    sql(`insert into platform_invitation (id, firm_id, email, roles, token_hash, invited_by, expires_at) values (gen_random_uuid(), '${firmA.id}', '${email}', '{${role}}', '${createHash("sha256").update(token).digest("hex")}', 'staff:${owner1.id}', now() + interval '72 hours')`);
    return accept(token);
  };
  const P1 = "parallel.person@example.com", par = await inviteAs(P1); secrets.push(par.code);
  const pwA = good(), pwB = good();
  fake.slow("AdminSetUserPassword", 400);   // a slow Cognito: without the lock both posts would read FORCE_CHANGE_PASSWORD first
  const both = await Promise.all([pwA, pwB].map((password) => call("POST", "/api/platform/session/callback", { body: { code: par.code, password } })));
  fake.slow("AdminSetUserPassword", 0);
  const won = both.filter((r) => r.status === 200 && r.body.step === "set-up"), lost = both.filter((r) => r.status === 401 && r.body.code === "SIGN_IN_CODE_REFUSED");
  ok("PF-4bs part 4 DW1 pass/fail: two posts of one code at once → one set-up and one 401 (the advisory lock on the sub; Cognito asked to set it once)",
    par.r.status === 200 && won.length === 1 && lost.length === 1 && fake.seen.filter((x) => x.op === "AdminSetUserPassword" && x.body.Username === fake.users.get(P1)?.sub).length === 1, both.map((r) => [r.status, r.body.code ?? r.body.step]));

  const E1 = "late.person@example.com", late = await inviteAs(E1); secrets.push(late.code);
  const lateStaff = await db.platformStaff.findFirstOrThrow({ where: { email: E1 }, select: { id: true } });
  clock.t += SET_PASSWORD_CODE_MS + 1_000;
  const expired = await call("POST", "/api/platform/session/callback", { body: { code: late.code, password: good() } });
  ok("PF-4bs part 4 DW2 fail: a code past its 60 minutes → 401 SIGN_IN_CODE_REFUSED, and nothing is set", expired.status === 401 && expired.body.code === "SIGN_IN_CODE_REFUSED" && fake.users.get(E1)?.status === "FORCE_CHANGE_PASSWORD", expired.body);
  const relog = await call("POST", "/api/platform/session/sign-in", { body: { email: OWNER1, password: pw1 } });   // the Owner's hour has passed: sign in again
  const ownerTok = String((await call("POST", "/api/platform/session/sign-in/code", { body: { attempt: relog.body.attempt, code: fake.code(OWNER1) } })).body.token);
  const linkLines = audits("platform.staff.set_password_link_sent"), sentBefore = mail.inbox(E1).length;
  const newLink = await call("POST", `/api/platform/staff/${lateStaff.id}/set-password-link`, { token: ownerTok });
  const linkMail = mail.inbox(E1).at(-1)?.text ?? "", newCode = decodeURIComponent(/\/sign-in\/callback#code=(\S+)/.exec(linkMail)?.[1] ?? ""); secrets.push(newCode);
  ok("PF-4bs part 4 DW2 pass: \"Send a new set-password link\" (agent/staff:manage) → 200, one audit line, one email through MailPort with an absolute link",
    newLink.status === 200 && newLink.body.linkSent === true && audits("platform.staff.set_password_link_sent") === linkLines + 1 && mail.inbox(E1).length === sentBefore + 1 && linkMail.includes(`${PUBLIC}/sign-in/callback#code=`) && newCode.length > 40, [newLink.body, linkMail.slice(0, 120)]);
  const pwE = good(), setE = await call("POST", "/api/platform/session/callback", { body: { code: newCode, password: pwE } }), doneE = await finish(setE);
  const meE = await call("GET", "/api/platform/me", { token: String(doneE.body.token) });
  ok("PF-4bs part 4 DW2 pass: the new link sets the password, then set-up and the code: sign-in works (/api/platform/me 200)", setE.status === 200 && setE.body.step === "set-up" && doneE.status === 200 && meE.status === 200 && meE.body.staffId === lateStaff.id, [setE.body, doneE.body]);
  const twice = await call("POST", `/api/platform/staff/${lateStaff.id}/set-password-link`, { token: ownerTok });
  ok("PF-4bs part 4 DW2 fail: no new link for a person who has set their password (409 PASSWORD_ALREADY_SET), and no email", twice.status === 409 && twice.body.code === "PASSWORD_ALREADY_SET" && mail.inbox(E1).length === sentBefore + 1, twice.body);
  const E2 = "moved.person@example.com", moved = await inviteAs(E2);
  const movedStaff = await db.platformStaff.findFirstOrThrow({ where: { email: E2 }, select: { id: true } });
  sql(`update platform_staff set email = 'changed.by.admin@example.com' where id = '${movedStaff.id}'`);   // an admin changed the staff row's address
  const differs = await call("POST", `/api/platform/staff/${movedStaff.id}/set-password-link`, { token: ownerTok });
  ok("PF-4bs part 4 DW2 fail: Cognito's address differs from the staff row's → 409 SIGN_IN_ADDRESS_DIFFERS; no email to either address, no audit line",
    moved.r.status === 200 && differs.status === 409 && differs.body.code === "SIGN_IN_ADDRESS_DIFFERS" && mail.inbox("changed.by.admin@example.com").length === 0 && mail.inbox(E2).length === 0 && audits("platform.staff.set_password_link_sent") === linkLines + 1, differs.body);
  const A1 = "admin.person@example.com", adm = await inviteAs(A1, "ADMIN"); secrets.push(adm.code);
  const admTok = String((await finish(await call("POST", "/api/platform/session/callback", { body: { code: adm.code, password: good() } }))).body.token);
  const lines2 = audits("platform.staff.set_password_link_sent"), toOwner = mail.inbox(OWNER1).length;
  const adminOnOwner = await call("POST", `/api/platform/staff/${owner1.id}/set-password-link`, { token: admTok });
  ok("PF-4bs part 4 DW2 fail: an Admin asking a new link for an Owner → 403 OWNER_ONLY; no email, no audit line",
    adminOnOwner.status === 403 && adminOnOwner.body.code === "OWNER_ONLY" && mail.inbox(OWNER1).length === toOwner && audits("platform.staff.set_password_link_sent") === lines2, adminOnOwner.body);
  const officer = await call("POST", `/api/platform/staff/${movedStaff.id}/set-password-link`, { token: String(doneE.body.token) });
  ok("PF-4bs part 4 DW2 fail: a case officer (no agent/staff:manage) → 403; no email, no audit line",
    officer.status === 403 && mail.inbox(E2).length === 0 && audits("platform.staff.set_password_link_sent") === lines2, officer.body);
  const noToken = await call("POST", `/api/platform/staff/${movedStaff.id}/set-password-link`);
  ok("PF-4bs part 4 DW2 fail: the new-link door without a session → 401", noToken.status === 401, noToken.body);

  // ----------------------------------------------------------------------- the stand-in's own set-password path
  const local = new LocalIdentityAdmin(() => clock.now()), { subject } = await local.createUser("local.person@example.com");
  const before = await local.passwordState({ staffId: "s", subject, email: "local.person@example.com" });
  await local.setFirstPassword({ staffId: "s", subject, email: "local.person@example.com" }, "Local-Pass-0001");
  let localAgain: unknown = null; try { await local.setFirstPassword({ staffId: "s", subject, email: "local.person@example.com" }, "Local-Pass-0002"); } catch (e) { localAgain = (e as { getResponse?: () => { code?: string } }).getResponse?.().code; }
  ok("PF-4bs part 4 pass/fail (the stand-in): a new person sets a password once (then the stand-in's sign-in takes it); a second time → SIGN_IN_CODE_REFUSED",
    before.pending && local.passwordOf("local.person@example.com") === "Local-Pass-0001" && localAgain === "SIGN_IN_CODE_REFUSED" && !(await local.passwordState({ staffId: "s", subject, email: "local.person@example.com" })).pending, { before, localAgain });

  // -------------------------------------------------------------------------- the passwords and codes in no output
  const inAudit = (v: string) => sql(`select count(*) from audit_event where detail::text like '%${v.slice(0, 64)}%' or summary like '%${v.slice(0, 64)}%'`) !== "0";   // detail holds the line's before and after too
  ok("PF-4bs part 4 pass: no password and no code appears in anything this process printed or in any audit line", secrets.length > 8 && !secrets.some((v) => printed.includes(v) || inAudit(v)), secrets.length);
} catch (e) {
  ok("the check ran to the end", false, String((e as Error)?.stack ?? e));
} finally {
  await nest?.close().catch(() => {});
  await db.$disconnect();
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for prune-test-dbs.sh */ }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
