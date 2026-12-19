// PF-5cog (R1.1; founder P-1051, 17 Dec; shaped on #7501): self-serve sign-up on a Cognito server (staging, production).
// The row's "Done when", each with a pass and a fail, on recorded Cognito answers (tests/fixtures/pf4bc-cognito: the
// SDK's own request handler, so the real client builds and signs every request and nothing reaches the network):
//   (0) the running app's sign-up ports open the door on cognito (on main they answer notReady: 503 SIGNUP_NOT_SET_UP);
//   (1) a sign-up queues one platform email (`platform.signup.verification`) and makes no pool user; the pending row
//       keeps the code's hash, never the code or the password;
//   (2) the right code makes exactly one pool user (AdminCreateUser SUPPRESS, email verified; AdminSetUserPassword
//       Permanent) and the firm with its Owner, whose identity subject is the pool user's `sub`;
//   (3) a wrong or expired code makes none; (4) a repeat, and a double submit, make no second user;
//   (5) breaker cases: an existing email gets "already have an account" (no code); the pool's password rule is answered on
//       the form before any email; another app copy (no password held) still makes the firm and hands the Owner the
//       set-password link; the password reaches no email, table, log line or answer.
// One scratch database with every migration; FakeClock; fakeMail; no AWS account, no network, no model call (US$0).
//   tsx studio/tests/check_pf5cog_signup.ts
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { fakeBilling } from "../ports/billing.ts";
import { FakeClock } from "../ports/clock.ts";
import { fakeMail } from "../ports/mail.ts";
import { fakeCognito } from "./fixtures/pf4bc-cognito/fake-cognito.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_pf5cog_${process.pid}`, URL = `postgresql://xr_studio@127.0.0.1:54329/${DB}`;
const PASSWORD = `Pf5cog-${randomBytes(9).toString("base64url")}-Aa9`;   // made by this run; meets the pool's rule (PF-4bs: upper, lower, digit, 12+)

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };
type Body = { code?: string; fields?: Record<string, string>; [k: string]: unknown };
type Attr = { Name?: string; Value?: string };
type Made = { status?: string; firmKey?: string; setPasswordUrl?: string; passwordNeeded?: boolean; passwordKept?: boolean; next?: string };
let printed = "";   // everything this process prints, scanned for the password
for (const s of [process.stdout, process.stderr]) { const w = s.write.bind(s); s.write = ((chunk: unknown, ...a: unknown[]) => { printed += String(chunk); return (w as (...x: unknown[]) => boolean)(chunk, ...a); }) as typeof s.write; }
const sql = (q: string) => execFileSync(join(BIN, "psql"), [URL, "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const problemOf = async (f: () => Promise<unknown>) => { try { await f(); return null; } catch (e) { const x = e as { getStatus?: () => number; getResponse?: () => unknown }; return x.getStatus ? { status: x.getStatus(), body: x.getResponse?.() as Body } : { status: 0, body: { error: String(e) } }; } };

const { runtimeSignUpPorts } = await import("../api/src/platform/firms/runtime-ports.ts");
const { CognitoIdentityAdmin } = await import("../api/src/platform/identity/session/provider.ts");
const { Secret } = await import("../api/src/platform/config/secret.ts");
const { aesGcmSecretBox } = await import("../api/src/platform/secret-box/aes-gcm.ts");
const { auditEvent } = await import("../api/src/platform/audit/audit-event.ts");
const { ACCEPTED, FirmSignUp, PASSWORD_KEPT, SIGN_UP_AGAIN } = await import("../api/src/platform/firms/signup.ts");
// On main this file does not exist: the import fails and the run exits 1 (the row's "fails on main").
const cognitoSignUp = await import("../api/src/platform/firms/cognito-signup.ts").catch(() => null);

const POOL = "ca-central-1_Pf5cogPool";
const KEY_ID = `AKIAPF5COG${randomBytes(8).toString("hex").toUpperCase().slice(0, 10)}`, SECRET = `pf5cog-secret-${randomBytes(24).toString("base64url")}`;
const box = aesGcmSecretBox({ current: 1, keys: new Map([[1, new Secret("pf5cog test ring", randomBytes(32).toString("base64"))]]) });
const cognitoConfig = { identity: "cognito" as const, environment: "test" as const, cognito: { userPoolId: POOL, clientId: "pf5cog-client", mfaRequired: true }, localSecret: null };
const stripe = { secretKey: new Secret("stripe (recorded only)", "sk_test_pf5cogRecordedOnly0000"), webhookSecret: null };

// ------------------------------------------------------------------------------------- (0) the ports open the door
{
  const fake = fakeCognito(POOL);
  const admin = new CognitoIdentityAdmin(cognitoConfig.cognito, { requestHandler: fake.requestHandler as never, credentials: { accessKeyId: KEY_ID, secretAccessKey: SECRET }, box });
  const ports = runtimeSignUpPorts({ environment: "test", stripe } as never, cognitoConfig as never, {}, fakeMail(), admin as never);
  ok("PF-5cog (0) pass: on a Cognito server with a pool, the sign-up ports open the door (notReady null) with the Cognito adapter (main: notReady, 503 SIGNUP_NOT_SET_UP)", ports.notReady === null && ports.identity.via === "cognito", { notReady: ports.notReady, via: ports.identity.via });
  const none = runtimeSignUpPorts({ environment: "test", stripe } as never, { ...cognitoConfig, cognito: { ...cognitoConfig.cognito, userPoolId: null } } as never, {}, fakeMail());
  ok("PF-5cog (0) fail: a Cognito server with no pool keeps the door shut and says why", typeof none.notReady === "string" && /Cognito pool/.test(none.notReady), none.notReady);
  const local = runtimeSignUpPorts({ environment: "local", stripe: { secretKey: null, webhookSecret: null } } as never, { identity: "local", environment: "local", cognito: { userPoolId: null, clientId: null, mfaRequired: true }, localSecret: null } as never, {}, fakeMail());
  ok("PF-5cog (0) pass: a local server keeps the local stand-in", local.notReady === null && local.identity.via === "local");
}
if (!cognitoSignUp) { ok("PF-5cog: the Cognito sign-up adapter exists (api/src/platform/firms/cognito-signup.ts)", false); console.log(`\n${pass} passed, ${fail} failed`); process.exit(1); }
const { CognitoSignUp } = cognitoSignUp;

// ----------------------------------------------------------------------------------------- the scratch database
execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [URL, "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: URL, options: "-c TimeZone=UTC" }) });
try {
  const clock = new FakeClock(new Date());
  const fake = fakeCognito(POOL);
  const admin = new CognitoIdentityAdmin(cognitoConfig.cognito, { now: () => clock.now().getTime(), requestHandler: fake.requestHandler as never, credentials: { accessKeyId: KEY_ID, secretAccessKey: SECRET }, box });
  const mail = fakeMail();
  const copyA = new CognitoSignUp(admin, () => clock.now(), mail);
  const portsOf = (identity: InstanceType<typeof CognitoSignUp>) => ({ audit: auditEvent, billing: fakeBilling(), identity, mail, clock, appUrl: "https://app.staging.example.test" });
  const door = new FirmSignUp(db, portsOf(copyA)), doorB = new FirmSignUp(db, portsOf(new CognitoSignUp(admin, () => clock.now(), mail)));   // copy B: another app copy, its own memory
  let ipN = 0;
  const ip = () => `10.5.0.${++ipN}`;
  const terms = (await door.plans()).terms.map((t) => t.id);
  const form = async (email: string, over: Record<string, unknown> = {}) => { const p = await door.plans(); await clock.advance({ seconds: 5 }); return { email, password: PASSWORD, firmName: "Maple Immigration (Sample)", countryCode: "CA", acceptedTerms: terms, formStamp: p.formStamp, ...over }; };
  const signUp = async (email: string, over: Record<string, unknown> = {}) => { const r = await door.signUp(await form(email, over), ip()); await door.settled(); return r; };
  const lastMailTo = (email: string) => mail.sent.filter((m) => m.to === email).at(-1);
  const linkOf = (email: string) => { const t = lastMailTo(email)?.text ?? ""; return { token: t.match(/token=([A-Za-z0-9_-]{43})/)?.[1] ?? "", code: t.match(/verification code is (\d{6})\./)?.[1] ?? "" }; };
  const ops = (op: string) => fake.seen.filter((s) => s.op === op).length;
  const firms = (email: string) => Number(sql(`select count(*) from platform_firm where owner_email = '${email}'`));
  const wrongOf = (code: string) => String((Number(code) + 1) % 1_000_000).padStart(6, "0");

  // ----------------------------------------------------------------------- (1) a sign-up queues one platform email
  const OWNER = "owner@maple-pf5cog.example.com";
  const sent = mail.sent.length, answer = await signUp(OWNER);
  const m = lastMailTo(OWNER) as (ReturnType<typeof lastMailTo> & { platformAccount?: true; templateKey?: string; firmId?: string }) | undefined;
  const { token, code } = linkOf(OWNER);
  ok("PF-5cog (1) pass: a sign-up answers \"check your email\" and queues exactly one platform account email, platform.signup.verification, transactional, no firm, with a 6-digit code and our page's link",
    answer.message === ACCEPTED && mail.sent.length === sent + 1 && m?.templateKey === "platform.signup.verification" && m.platformAccount === true && m.firmId === undefined && m.class === "TRANSACTIONAL" && /^\d{6}$/.test(code) && token.length === 43 && m.text.includes("https://app.staging.example.test/sign-up/verify#token="), m);
  ok("PF-5cog (1) fail: the sign-up makes no pool user (no Cognito call before the code)", fake.seen.length === 0 && fake.users.size === 0, fake.seen.map((s) => s.op));
  const subj = sql(`select identity_subject from platform_signup_pending where email = '${OWNER}' and used_at is null`);
  ok("PF-5cog (1) pass: the pending row keeps the code's salted hash and its end (any app copy can check it), never the code itself or the password",
    /^cognito-signup:v1:[0-9a-f]{32}:\d{13}:[0-9a-f]{32}:[0-9a-f]{64}$/.test(subj) && !subj.includes(code) && !sql(`select row_to_json(p)::text from platform_signup_pending p where email = '${OWNER}'`).includes(PASSWORD), subj);

  // ----------------------------------------------------------------------------------- (3) a wrong code makes none
  const wrong = await problemOf(() => door.verify({ token, code: wrongOf(code) }, ip()));
  ok("PF-5cog (3) fail: a wrong code answers 422 CODE_WRONG and makes no pool user and no firm", wrong?.status === 422 && wrong.body.code === "CODE_WRONG" && ops("AdminCreateUser") === 0 && firms(OWNER) === 0, wrong);

  // -------------------------------------------------------------- (2) the right code: one pool user, the firm, its Owner
  const made = await door.verify({ token, code }, ip()) as Made;
  const user = fake.users.get(OWNER);
  const staff = sql(`select s.identity_subject || '|' || g.role from platform_staff s join platform_role_grant g on g.staff_id = s.id where s.email = '${OWNER}'`);
  const create = fake.seen.find((s) => s.op === "AdminCreateUser"), setPw = fake.seen.find((s) => s.op === "AdminSetUserPassword");
  ok("PF-5cog (2) pass: the right code makes exactly one pool user (AdminCreateUser, MessageAction SUPPRESS, email verified) and the firm with its Owner",
    fake.users.size === 1 && !!user && ops("AdminCreateUser") === 1 && create?.body.MessageAction === "SUPPRESS" && create.body.UserAttributes?.some((a: Attr) => a.Name === "email_verified" && a.Value === "true")
    && firms(OWNER) === 1 && made.status === "PROVISIONING" && typeof made.firmKey === "string", { users: fake.users.size, made, create: create?.body });
  ok("PF-5cog (2) pass: the Owner's identity subject is the pool user's sub (sign-in finds them), role OWNER", staff === `${user?.sub}|OWNER`, staff);
  ok("PF-5cog (2) pass: the chosen password is set once, Permanent (the Owner signs in with it at once: CONFIRMED), and no set-password link is needed",
    ops("AdminSetUserPassword") === 1 && setPw?.body.Permanent === true && setPw.body.Password === PASSWORD && user?.confirmed === true && made.setPasswordUrl === undefined && !copyA.holds(subj), { setPw: setPw?.body.Permanent, made });

  // ---------------------------------------------------------------------------------- (4) a repeat: no second user
  const again = await problemOf(() => door.verify({ token, code }, ip()));
  ok("PF-5cog (4) fail: the same link again answers the one 404, with no second pool user and no Cognito call", again?.status === 404 && ops("AdminCreateUser") === 1 && fake.users.size === 1 && firms(OWNER) === 1, { again, creates: ops("AdminCreateUser") });

  // ------------------------------------------------------------------------- (3) an expired code makes none
  const LATE = "late@maple-pf5cog.example.com";
  await signUp(LATE);
  const late = linkOf(LATE), lateSubj = sql(`select identity_subject from platform_signup_pending where email = '${LATE}' and used_at is null`);
  await clock.advance({ hours: 24, seconds: 1 });
  ok("PF-5cog (3) fail: after 24 hours the provider refuses the right code (its end is in the stored subject)", (await copyA.confirm({ subject: lateSubj, code: late.code })) === false);
  // The pending row's own 24 hours run on the database's clock (the door's 404 before any provider call; PF-5's suite);
  // here only the FakeClock moved, so the door reaches the provider, which refuses the code past its end.
  const lateTry = await problemOf(() => door.verify({ token: late.token, code: late.code }, ip()));
  ok("PF-5cog (3) fail: through the door, a code past its 24 hours is refused and makes no pool user and no firm", lateTry !== null && lateTry.status >= 400 && !fake.users.has(LATE) && firms(LATE) === 0 && !fake.seen.some((x) => JSON.stringify(x.body).includes(LATE)), lateTry);

  // ------------------------------------------------------------------------ (4) a double submit: one user, one firm
  const TWICE = "twice@maple-pf5cog.example.com";
  await signUp(TWICE);
  const tw = linkOf(TWICE);
  const both = await Promise.allSettled([door.verify({ token: tw.token, code: tw.code }, ip()), door.verify({ token: tw.token, code: tw.code }, ip())]);
  const won = both.filter((r) => r.status === "fulfilled").length, lost = both.filter((r) => r.status === "rejected").map((r) => (r as PromiseRejectedResult).reason?.getStatus?.());
  ok("PF-5cog (4) fail: a double submit of the right code makes one pool user and one firm; the other answers the one 404",
    won === 1 && JSON.stringify(lost) === "[404]" && [...fake.users.keys()].filter((e) => e === TWICE).length === 1 && firms(TWICE) === 1, { won, lost });

  // -------------------------------------------------------------- (5) breaker: an existing email, the password rule
  const before = mail.sent.length;
  await signUp(OWNER);
  ok("PF-5cog (5) fail: a sign-up for an email that already has an account sends \"You already have an ExpatReady account\", never a code, and calls no Cognito",
    mail.sent.length === before + 1 && mail.sent.at(-1)?.subject === "You already have an ExpatReady account" && !/verification code/.test(mail.sent.at(-1)?.text ?? ""), mail.sent.at(-1));
  const WEAK = "weak@maple-pf5cog.example.com", weakBefore = mail.sent.length;
  const weak = await problemOf(async () => door.signUp(await form(WEAK, { password: "correct horse battery staple" }), ip()));
  ok("PF-5cog (5) fail: a password the pool would refuse (no capital, no digit) is answered on the form with the rule's words, before any email",
    weak?.status === 422 && weak.body.fields?.password?.includes("upper-case") && mail.sent.length === weakBefore, weak);

  // ------------------------------------------- (5) breaker: another app copy (no password held) still finishes
  const OTHER = "other-copy@maple-pf5cog.example.com";
  await signUp(OTHER);   // copy A took the sign-up; copy B (doorB) gets the code
  const oc = linkOf(OTHER);
  const viaB = await doorB.verify({ token: oc.token, code: oc.code }, ip()) as Made;
  const ou = fake.users.get(OTHER);
  ok("PF-5cog (5) pass: on the other app copy the right code still makes one pool user and the firm, and hands the Owner the set-password link (PF-4bs, sealed)",
    !!ou && ou.confirmed !== true && firms(OTHER) === 1 && typeof viaB.setPasswordUrl === "string" && viaB.setPasswordUrl.startsWith("/sign-in/callback#code="), viaB);
  const redeemed = await admin.redeem(String(viaB.setPasswordUrl).split("#code=")[1]);
  ok("PF-5cog (5) pass: that link opens for this firm's Owner (redeem: the firm key and the email)", redeemed.firmKey === viaB.firmKey && redeemed.email === OTHER, redeemed);
  // Review round 1, finding 1: the fallback never locks the Owner out.
  const linkMail = mail.sent.filter((x) => x.to === OTHER && (x as { templateKey?: string }).templateKey === "platform.signup.set_password");
  ok("PF-5cog (5) pass (round 1, finding 1): the set-password link is also emailed to the Owner (a closed tab never locks them out)",
    linkMail.length === 1 && linkMail[0].text.includes(`https://app.staging.example.test${viaB.setPasswordUrl}`) && (linkMail[0] as { platformAccount?: true }).platformAccount === true, linkMail);
  const beforeAgain = mail.sent.length;
  await signUp(OTHER);
  const fresh = mail.sent.slice(beforeAgain);
  ok("PF-5cog (5) fail (round 1, finding 1): signing up again while the account still waits for a password emails a fresh set-password link, not \"already have an account\"",
    fresh.length === 1 && (fresh[0] as { templateKey?: string }).templateKey === "platform.signup.set_password" && /\/sign-in\/callback#code=/.test(fresh[0].text) && firms(OTHER) === 1, fresh.map((x) => x.subject));
  await admin.setFirstPassword({ staffId: "", subject: ou!.sub, email: OTHER }, PASSWORD);
  const beforeSet = mail.sent.length;
  await signUp(OTHER);
  ok("PF-5cog (5) fail (round 1, finding 1): once the password is set, signing up again is \"already have an account\" (no link)", mail.sent.length === beforeSet + 1 && mail.sent.at(-1)?.subject === "You already have an ExpatReady account");
  // A copy whose link cannot be made (no secret box): never "Sign in", the words to sign up again.
  const noBox = new CognitoIdentityAdmin(cognitoConfig.cognito, { now: () => clock.now().getTime(), requestHandler: fake.requestHandler as never, credentials: { accessKeyId: KEY_ID, secretAccessKey: SECRET } });
  const doorC = new FirmSignUp(db, portsOf(new CognitoSignUp(noBox, () => clock.now(), mail)));
  const NOLINK = "no-link@maple-pf5cog.example.com";
  await signUp(NOLINK);
  const nl = linkOf(NOLINK), viaC = await doorC.verify({ token: nl.token, code: nl.code }, ip()) as Made;
  ok("PF-5cog (5) fail (round 1, finding 1): when no set-password link can be made, the answer says so and how to get one (never a bare \"Sign in\")",
    firms(NOLINK) === 1 && viaC.setPasswordUrl === undefined && viaC.passwordNeeded === true && viaC.next === SIGN_UP_AGAIN, viaC);

  // ------------------------------- break B2: a pool user that already had its own password (no staff row) keeps it
  const HAD = "had-password@maple-pf5cog.example.com";
  const hadUser = await admin.createUser(HAD); await admin.setFirstPassword({ staffId: "", subject: hadUser.subject, email: HAD }, `Earlier-${PASSWORD}`);
  await signUp(HAD);
  const hl = linkOf(HAD), setsBefore = ops("AdminSetUserPassword");
  const viaHad = await door.verify({ token: hl.token, code: hl.code }, ip()) as Made;
  ok("PF-5cog (5) fail (break B2): an email whose pool user already had a password makes the firm, keeps that password (no AdminSetUserPassword) and says so, never a silent \"Sign in\"",
    firms(HAD) === 1 && ops("AdminSetUserPassword") === setsBefore && viaHad.passwordKept === true && viaHad.next === PASSWORD_KEPT && viaHad.setPasswordUrl === undefined, viaHad);

  // ------------------------- break B2: a private link that expires between its form and the code makes no pool user
  const INV = "invited-late@maple-pf5cog.example.com", invToken = randomBytes(32).toString("base64url");
  sql(`insert into platform_signup_link (id, token_hash, email, country_code, plan_code, billing_period, created_by, created_at, expires_at) values (gen_random_uuid(), '${createHash("sha256").update(invToken).digest("hex")}', '${INV}', 'CA', 'team', 'MONTHLY', 'ourstaff:pf5cog-test', now() - interval '14 days' + interval '4 seconds', now() + interval '4 seconds')`);
  await door.signUpInvited(invToken, { password: PASSWORD, firmName: "Invited Firm (Sample)", acceptedTerms: terms }, ip());
  const inv = linkOf(INV);
  await new Promise((r) => setTimeout(r, 5_000));   // the link's own end, on the database's clock
  const createsBefore = ops("AdminCreateUser");
  const invTry = await problemOf(() => door.verify({ token: inv.token, code: inv.code }, ip()));
  ok("PF-5cog (5) fail (break B2): a private link expired since its form answers its 404 before Cognito is asked: no pool user, no firm",
    invTry?.status === 404 && ops("AdminCreateUser") === createsBefore && !fake.users.has(INV) && firms(INV) === 0, { invTry, creates: ops("AdminCreateUser") - createsBefore });

  // ------------------------------------------ CL-AD2 review I3d: "Send a new code" on Cognito (CognitoSignUp.reissue)
  {
    const RE = "owner@reissue-pf5cog.example.com";
    await signUp(RE);
    const before = linkOf(RE), oldSubj = sql(`select identity_subject from platform_signup_pending where email = '${RE}' and used_at is null`);
    const sentBefore = mail.sent.length;
    const { subject: newSubj } = await copyA.reissue({ subject: oldSubj, email: RE, firmName: "Maple Immigration (Sample)", link: (c) => `https://app.staging.example.test/sign-up/verify#token=${"T".repeat(43)}&code=${c}` });
    const newMail = mail.sent.at(-1), newCode = newMail?.text.match(/verification code is (\d{6})\./)?.[1] ?? "";
    const [o, n] = [oldSubj.split(":"), newSubj.split(":")];
    ok("CL-AD2 (review I3d) pass: Cognito's new code: one more platform email (platform.signup.verification) to the address, a new subject with the same registration id and the same end, and the new code confirms on it",
      mail.sent.length === sentBefore + 1 && newMail?.to === RE && (newMail as { templateKey?: string }).templateKey === "platform.signup.verification" && /^\d{6}$/.test(newCode) && newSubj !== oldSubj && n[2] === o[2] && n[3] === o[3] && await copyA.confirm({ subject: newSubj, code: newCode }), { oldSubj, newSubj });
    ok("CL-AD2 (review I3d) fail: the old code on the new subject is refused (unless the two codes happen to be equal), and the new code on the old subject is refused",
      (before.code === newCode || !(await copyA.confirm({ subject: newSubj, code: before.code }))) && (before.code === newCode || !(await copyA.confirm({ subject: oldSubj, code: newCode }))));
    ok("CL-AD2 (review I3d) pass: the chosen password is still held for the new subject (same registration id), so the Owner needs no set-password link", copyA.holds(newSubj) && !newMail?.text.includes(PASSWORD));
  }

  // ------------------------------------------------------------------- the password never leaves for Cognito only
  ok("PF-5cog (5) fail: the password is in no email, no answer, no printed line and no database row (only the AdminSetUserPassword request carries it)",
    !mail.sent.some((x) => x.text.includes(PASSWORD)) && !JSON.stringify(made).includes(PASSWORD) && !printed.includes(PASSWORD) && !printed.includes(SECRET)
    && sql(`select count(*) from platform_signup_pending p where row_to_json(p)::text like '%${PASSWORD}%'`) === "0"
    && fake.seen.filter((s) => s.raw.includes(PASSWORD)).every((s) => s.op === "AdminSetUserPassword"));
} finally {
  await db.$disconnect();
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]);
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
