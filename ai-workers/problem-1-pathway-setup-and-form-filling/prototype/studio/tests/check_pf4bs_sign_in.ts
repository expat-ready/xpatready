// PF-4bs part 2a (R1.5; concept r3 §2, approved 24 Nov on #3214): the sign-in page's two doors on the local stand-in,
// every "Done when" line with a pass and a fail. Part 2b: SignInPort's contract on both adapters, and the doors on the
// Cognito adapter (cognito-sign-in.ts) over the recorded fake Cognito (tests/fixtures/pf4bs-cognito), with our guard
// verifying the fake's access tokens (DW8). A scratch database and a Nest app of PF-4's and PF-4b's classes with the
// local stand-ins, a test clock and a random sealing key. No network, no model call, US$0.
//   tsx studio/tests/check_pf4bs_sign_in.ts
import "reflect-metadata";
import { HttpException, Module } from "@nestjs/common";
import { APP_GUARD, NestFactory } from "@nestjs/core";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { fakeMail } from "../ports/mail.ts";
import { runContract } from "../ports/contracts/contract.ts";
import { signInPortContract, type SignInHarness } from "../ports/contracts/sign-in-port.contract.ts";
import { fakeSignIn, fromBase32, totpAt } from "./fixtures/pf4bs-cognito/fake-sign-in.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_pf4bs_scratch_${process.pid}`;
const urlOf = (db: string) => `postgresql://xr_studio@127.0.0.1:54329/${db}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };
let printed = "";   // everything this process prints, scanned for the password
for (const s of [process.stdout, process.stderr]) { const w = s.write.bind(s); s.write = ((chunk: unknown, ...a: unknown[]) => { printed += String(chunk); return (w as (...x: unknown[]) => boolean)(chunk, ...a); }) as typeof s.write; }

type Res = { status: number; body: any };
const callAt = async (base: string, method: string, path: string, o: { token?: string; body?: unknown; from?: string } = {}): Promise<Res> => {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (o.token) headers.authorization = `Bearer ${o.token}`;
  if (o.from) headers["x-forwarded-for"] = `198.18.0.1, ${o.from}`;   // the first hop is the caller's to say; the last is the load balancer's
  const r = await fetch(`${base}${path}`, { method, headers, body: o.body === undefined ? undefined : JSON.stringify(o.body) });
  const text = await r.text(); let body: any = text; try { body = JSON.parse(text); } catch { /* text */ }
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
const { IDENTITY_ADMIN_PORT, LocalIdentityAdmin } = await import("../api/src/platform/identity/session/provider.ts");
const { MAIL_PORT } = await import("../api/src/platform/identity/session/mail.ts");
const { PlatformSession } = await import("../api/src/platform/identity/session/service.ts");
const { PlatformSessionController, PlatformSignInController, PublicInvitationController } = await import("../api/src/platform/identity/session/routes.ts");
const SI = await import("../api/src/platform/identity/session/sign-in.ts");
const { Secret } = await import("../api/src/platform/config/secret.ts");
const { aesGcmSecretBox } = await import("../api/src/platform/secret-box/aes-gcm.ts");
const { CognitoSignIn } = await import("../api/src/platform/identity/session/cognito-sign-in.ts");
const { CognitoIdentity } = await import("../api/src/platform/identity/cognito.ts");
const feature = (await import("../api/src/features/platform-staff-read.ts")).default;

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
const clock = new (class extends PlatformClock { t = Date.now(); override now() { return this.t; } })();
const local = new LocalIdentity("pf4bs-check-signing-key-0123456789abcdef", () => clock.now());
const signInKey = randomBytes(32), port = new SI.LocalSignIn(signInKey, () => clock.now());
let asked = 0, codesAsked = 0, codeDelay = 0, pwDelay = 0;
const pw = port.password.bind(port); port.password = async (...a) => { asked++; if (pwDelay) await new Promise((r) => setTimeout(r, pwDelay)); return pw(...a); };
const pc = port.code.bind(port); port.code = async (...a) => { codesAsked++; if (codeDelay) await new Promise((r) => setTimeout(r, codeDelay)); return pc(...a); };
const box = aesGcmSecretBox({ current: 1, keys: new Map([[1, new Secret("test ring", randomBytes(32).toString("base64"))]]) });
const codeOf = (staffId: string, dt = 0) => SI.totp(port.secretOf(staffId), Math.floor((clock.now() + dt) / 30_000));
const SAMPLE_PW = SI.LOCAL_SAMPLE_PASSWORD;

const appOf = async (signIn: unknown, sealer: unknown, identity: unknown = local) => {
  const providers = [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: identity }, PlatformIdentity, PlatformGuard, { provide: APP_GUARD, useExisting: PlatformGuard },
    { provide: IDENTITY_ADMIN_PORT, useValue: new LocalIdentityAdmin(() => clock.now()) }, { provide: MAIL_PORT, useValue: fakeMail() }, PlatformSession,
    { provide: SI.SIGN_IN_PORT, useValue: signIn }, { provide: SI.SIGN_IN_BOX, useValue: sealer }, SI.SignInDoor];
  @Module({ controllers: [PlatformIdentityController, PlatformSessionController, PlatformSignInController, PublicInvitationController] as never[], providers: providers as never[] }) class TestApp {}
  const nest = await NestFactory.create(TestApp, { logger: false }); await nest.listen(0, "127.0.0.1");
  return { nest, base: `http://127.0.0.1:${(nest.getHttpServer().address() as { port: number }).port}` };
};

const apps: { close(): Promise<void> }[] = [];
const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
let n = 0; const addr = () => `203.0.113.${(n++ % 250) + 1}`;   // a fresh address per try, where a check is not about addresses
try {
  const { nest, base } = await appOf(port, box); apps.push(nest);
  const call = (method: string, path: string, o: { token?: string; body?: unknown; from?: string } = {}) => callAt(base, method, path, o);
  await seedSampleFirms(db);
  const staffOf = async (actorId: string) => db.platformStaff.findFirstOrThrow({ where: { actorId }, select: { id: true, email: true } });
  const R = await staffOf("user-R"), O = await staffOf("user-O"), T = await staffOf("user-T");
  const audits = (action: string, staffId?: string) => Number(sql(`select count(*) from audit_event where action = '${action}'${staffId ? ` and detail->>'staffId' = '${staffId}'` : ""}`));
  const signIn = (email: string, password = SAMPLE_PW, from: string = addr()) => call("POST", "/api/platform/session/sign-in", { body: { email, password }, from });
  const code = (attempt: string, c: string, from: string = addr()) => call("POST", "/api/platform/session/sign-in/code", { body: { attempt, code: c }, from });
  const wrongOf = (staffId: string) => String((Number(codeOf(staffId)) + 500_000) % 1_000_000).padStart(6, "0");
  const nextWindow = () => { clock.t += SI.WINDOW_MS + 1; };
  ok("setup: the feature registers the sign-in controller, door, its port and its sealing box", (feature.controllers as unknown[]).includes(PlatformSignInController) && (feature.providers as unknown[]).includes(SI.SignInDoor) && (feature.providers as any[]).some((p) => p?.provide === SI.SIGN_IN_PORT) && (feature.providers as any[]).some((p) => p?.provide === SI.SIGN_IN_BOX));

  // ------------------------------------------------------------------ DW1: password (AG-1-40; concept §2 door 1)
  const first = await signIn(R.email);
  ok("PF-4bs DW1 pass: a first sign-in with the right password → 200 step set-up, with the key as text and an otpauth:// link (no QR)",
    first.status === 200 && first.body.step === "set-up" && /^[A-Z2-7]{32}$/.test(first.body.key) && first.body.otpauth === `otpauth://totp/ExpatReady:${encodeURIComponent(R.email)}?secret=${first.body.key}&issuer=ExpatReady&algorithm=SHA1&digits=6&period=30` && typeof first.body.attempt === "string", first.body);
  const wrong = await signIn(R.email, "not-the-password"), unknown = await signIn("nobody.here@example.com");
  ok("PF-4bs DW1 fail: a wrong password and an unknown email get the same 401 SIGN_IN_REFUSED and the same words",
    wrong.status === 401 && unknown.status === 401 && wrong.body.code === "SIGN_IN_REFUSED" && unknown.body.code === "SIGN_IN_REFUSED" && wrong.body.detail === SI.SIGN_IN_WORDS.refused && JSON.stringify(unknown.body) === JSON.stringify(wrong.body), [wrong.body, unknown.body]);
  const noPw = await signIn(R.email, ""), extra = await call("POST", "/api/platform/session/sign-in", { body: { email: R.email, password: SAMPLE_PW, firmKey: "x" } });
  const missing = await call("POST", "/api/platform/session/sign-in", { body: { email: R.email } }), missingCode = await call("POST", "/api/platform/session/sign-in/code", { body: {} });
  ok("PF-4bs DW1 fail: an empty password → 401 SIGN_IN_REFUSED; an unknown field or a missing one → 422 (the one input rule, PF-28)", noPw.status === 401 && noPw.body.code === "SIGN_IN_REFUSED" && extra.status === 422 && missing.status === 422 && missingCode.status === 422, [noPw.body, extra.status, missing.status, missingCode.status]);
  // CodeQL js/insufficient-password-hash (alerts 154, 155; Lead 5 on #3815): the compare hashes nothing, and a prefix,
  // a longer value or one padded with zero bytes is still refused (the length check behind the padded compare).
  const st = (SI as { sameText?: (a: string, b: string) => boolean }).sameText;
  ok("PF-4bs DW1 pass (CodeQL 154/155): the password compare is constant-time over padded bytes and hashes nothing",
    typeof st === "function" && !/createHash|createHmac/.test(String(st)) && /timingSafeEqual/.test(String(st)) && st(SAMPLE_PW, SAMPLE_PW) && st("é", "é"), String(st));
  ok("PF-4bs DW1 fail (CodeQL 154/155): a prefix, a longer value, one padded with zero bytes, an empty one or another letter is refused",
    typeof st === "function" && ![SAMPLE_PW.slice(0, -1), `${SAMPLE_PW}1`, `${SAMPLE_PW}\0`, `${SAMPLE_PW}\0\0\0`, "", SAMPLE_PW.replace("S", "s")].some((x) => st(x, SAMPLE_PW) || st(SAMPLE_PW, x)) && !st("\0", ""));
  // Review M1, break M1: a known email with a wrong password (person read, refusal line) and an unknown one take the same time.
  const timeOf = async (email: string) => { const t = performance.now(); await signIn(email, "wrong-for-timing"); return performance.now() - t; };
  const known: number[] = [], unknownT: number[] = [];
  for (let i = 0; i < 8; i++) { known.push(await timeOf(T.email)); unknownT.push(await timeOf(`nobody.t${i}@example.com`)); }
  ok(`PF-4bs DW1 fail (review M1): a refusal takes at least ${SI.MIN_REFUSAL_MS} ms either way, and the medians for a known and an unknown email differ by under 40 ms`,
    Math.min(...known, ...unknownT) >= SI.MIN_REFUSAL_MS - 5 && Math.abs(median(known) - median(unknownT)) < 40, { known: median(known), unknown: median(unknownT) });
  nextWindow();

  // --------------------------------------------------------------- DW2: the code (AG-1-55; concept §2 doors 2, 3)
  const tOld = (await call("POST", "/api/platform/session/local", { body: { firmKey: "sample-firm", actorId: "user-O", secondStep: true } })).body.token as string;
  clock.t += 1000;
  const oSet = await signIn(O.email);
  const t1 = await code(oSet.body.attempt, codeOf(O.id)), old = await call("GET", "/api/platform/me", { token: tOld });
  ok("PF-4bs DW2 pass (AG-1-55): set-up finishes with the app's first code (a token), and the older session ends (its token → 401)", oSet.body.step === "set-up" && t1.status === 200 && !!t1.body.token && old.status === 401, [oSet.body.step, t1.body, old.status]);
  clock.t += 30_000;
  const oIn = await signIn(O.email);
  ok("PF-4bs DW2 pass: once set up, the next sign-in asks for the code only (no key)", oIn.status === 200 && oIn.body.step === "code" && !("key" in oIn.body), oIn.body);
  const whyLines = (staffId: string, why: string) => Number(sql(`select count(*) from audit_event where action = 'platform.staff.sign_in_refused' and detail->>'staffId' = '${staffId}' and detail->>'why' = '${why}'`));
  const wrongBefore = whyLines(O.id, "wrong_code"), wrongTyped = wrongOf(O.id);
  const bad = await code(oIn.body.attempt, wrongTyped);
  ok("QA-833 fail→line (Lead 6 on #4738): a wrong code writes one sign_in_refused line with reason wrong_code, and the code is in no audit line",
    whyLines(O.id, "wrong_code") === wrongBefore + 1 && Number(sql(`select count(*) from audit_event where detail->>'staffId' = '${O.id}' and (detail::text like '%${wrongTyped}%' or summary like '%${wrongTyped}%')`)) === 0, whyLines(O.id, "wrong_code") - wrongBefore);
  ok("PF-4bs DW2 fail: a wrong code → 401 CODE_REFUSED \"Code not accepted\", try again", bad.status === 401 && bad.body.code === "CODE_REFUSED" && bad.body.title === "Code not accepted" && bad.body.detail === SI.SIGN_IN_WORDS.code, bad.body);
  const far = await code(oIn.body.attempt, codeOf(O.id, 60_000));
  ok("PF-4bs DW2 fail (review m3): a code two steps (60 s) ahead is refused (the window is one step either way)", far.status === 401 && far.body.code === "CODE_REFUSED", far.body);
  const linesBefore = audits("platform.staff.sign_in", O.id);
  const good = await code(oIn.body.attempt, codeOf(O.id));
  const me = await call("GET", "/api/platform/me", { token: good.body.token }), prev = await call("GET", "/api/platform/me", { token: t1.body.token });
  ok("PF-4bs DW2 pass: the right code → a token; /api/platform/me answers 200 as that person; one sign-in line; the session before it ends",
    good.status === 200 && good.body.tokenType === "Bearer" && me.status === 200 && me.body.staffId === O.id && audits("platform.staff.sign_in", O.id) === linesBefore + 1 && prev.status === 401, [good.body, me.body, prev.status]);
  const again = await code(oIn.body.attempt, codeOf(O.id, 30_000));
  ok("PF-4bs DW2 fail (review m4): the same attempt after it signed in → 401 ATTEMPT_EXPIRED \"Start again\" (never the password's words)", again.status === 401 && again.body.code === "ATTEMPT_EXPIRED", again.body);
  const oldBefore = whyLines(O.id, "old_code"), wrongAt = whyLines(O.id, "wrong_code");
  const usedCode = codeOf(O.id);
  const o2 = await signIn(O.email), replay = await code(o2.body.attempt, usedCode);
  ok("PF-4bs DW2 fail: a code already used, on a new attempt → 401 CODE_REFUSED (a code works once)", replay.status === 401 && replay.body.code === "CODE_REFUSED", replay.body);
  ok("QA-833 fail→line (Lead 6 on #4738): a code already used writes one sign_in_refused line with reason old_code (not wrong_code); the answer is the same CODE_REFUSED",
    whyLines(O.id, "old_code") === oldBefore + 1 && whyLines(O.id, "wrong_code") === wrongAt && replay.body.detail === SI.SIGN_IN_WORDS.code, [whyLines(O.id, "old_code") - oldBefore, whyLines(O.id, "wrong_code") - wrongAt]);
  const tampered = o2.body.attempt.slice(0, -2) + (o2.body.attempt.endsWith("AA") ? "BB" : "AA");
  const ta = await code(tampered, codeOf(O.id, 30_000)), tb = await code("not-an-attempt", "123456");
  ok("PF-4bs DW2 fail: a changed or made-up attempt → 401 SIGN_IN_REFUSED", ta.status === 401 && ta.body.code === "SIGN_IN_REFUSED" && tb.status === 401 && tb.body.code === "SIGN_IN_REFUSED", [ta.body, tb.body]);
  const NIL = "00000000-0000-0000-0000-000000000000";
  const op = await code(box.seal({ firmId: NIL, purpose: "set-password-code" }, JSON.stringify({ s: "x", u: O.id, st: "code", x: clock.now() + 60_000, n: "n1" })), codeOf(O.id, 30_000));
  ok("PF-4bs DW2 fail (N2): a value sealed for another purpose (set-password-code) does not open as an attempt → 401", op.status === 401 && op.body.code === "SIGN_IN_REFUSED", op.body);
  const shapeless = await code(box.seal({ firmId: NIL, purpose: "sign-in-attempt" }, JSON.stringify({ u: O.id, st: "code", x: clock.now() + 60_000 })), codeOf(O.id, 30_000));
  ok("PF-4bs DW2 fail (review m3): a properly sealed attempt with the wrong shape → 401 SIGN_IN_REFUSED, the provider not asked", shapeless.status === 401 && shapeless.body.code === "SIGN_IN_REFUSED", shapeless.body);
  // PR #4754 Copilot: the accepted code replayed 12 steps (6 minutes) later, on a new attempt, is still old_code, not wrong_code.
  clock.t += 12 * 30_000;
  const oldLate = whyLines(O.id, "old_code"), wrongLate = whyLines(O.id, "wrong_code"), o3 = await signIn(O.email), replayLate = await code(o3.body.attempt, usedCode);
  ok("QA-833 fail→line (PR #4754 Copilot): the accepted code replayed 6 minutes later writes old_code, not wrong_code",
    replayLate.status === 401 && replayLate.body.code === "CODE_REFUSED" && whyLines(O.id, "old_code") === oldLate + 1 && whyLines(O.id, "wrong_code") === wrongLate, [replayLate.body, whyLines(O.id, "old_code") - oldLate, whyLines(O.id, "wrong_code") - wrongLate]);
  clock.t += SI.ATTEMPT_MS + 1;
  const late = await code(o2.body.attempt, codeOf(O.id));
  ok("PF-4bs DW2 fail: an attempt older than 15 minutes → 401 ATTEMPT_EXPIRED \"That took too long. Start again.\"", late.status === 401 && late.body.code === "ATTEMPT_EXPIRED" && late.body.detail === SI.SIGN_IN_WORDS.expired, late.body);
  ok("PF-4bs DW2 pass: the sealed attempt is under the doors' 2000-character cap and holds no id or session in clear", o2.body.attempt.length < 2000 && !o2.body.attempt.includes(O.id) && /^sb1\.v1\./.test(o2.body.attempt), o2.body.attempt.length);
  nextWindow();

  // ------------------------------------------------------------------------------- DW3: limits (concept §2, m3)
  // Per email and address: 5 wrong, then even the right password is the same 401 from that address, the provider not asked.
  const home = "198.51.100.10"; asked = 0;
  for (let i = 0; i < SI.LIMITS.emailAddress; i++) await signIn(T.email, `wrong-${i}`, home);
  const askedAfterWrong = asked, blocked = await signIn(T.email, SAMPLE_PW, home);
  ok(`PF-4bs DW3 fail: after ${SI.LIMITS.emailAddress} wrong passwords from one address even the right one gets the same 401 there, and the provider is not asked`, blocked.status === 401 && blocked.body.code === "SIGN_IN_REFUSED" && asked === askedAfterWrong, [blocked.body, asked - askedAfterWrong]);
  // QA-831 (Lead 6 on #4738): one neutral answer, never words that call a right password wrong (OWASP: generic responses).
  const NEUTRAL = "That didn't work. If you're sure of your password, wait 15 minutes and try again.";
  const wrongOne = await signIn(T.email, "wrong-qa831", "198.51.100.15"), unknownOne = await signIn("nobody-qa831@example.com", "wrong-qa831", "198.51.100.15");
  ok("QA-831 pass: after the 5-tries limit the right password gets the neutral words, the same body as a wrong password and an unknown email",
    blocked.body.detail === NEUTRAL && wrongOne.body.detail === NEUTRAL && JSON.stringify(unknownOne.body) === JSON.stringify(wrongOne.body) && JSON.stringify(blocked.body) === JSON.stringify(wrongOne.body), [blocked.body, wrongOne.body, unknownOne.body]);
  ok("QA-831 fail: no refusal ever says the email and password don't match", ![blocked, wrongOne, unknownOne].some((r) => /don't match/.test(String(r.body.detail))), blocked.body.detail);
  const elsewhere = await signIn(T.email, SAMPLE_PW, "198.51.100.11");
  ok("PF-4bs DW3 pass (break M4): the person signs in from another address meanwhile (a stranger at one address cannot keep them out)", elsewhere.status === 200, elsewhere.body);
  for (let i = 0; i < SI.LIMITS.email; i++) await signIn(T.email, `wrong-many-${i}`);
  const backstop = await signIn(T.email, SAMPLE_PW, "198.51.100.12");
  ok(`PF-4bs DW3 fail: after ${SI.LIMITS.email} wrong passwords from any addresses, the email is refused everywhere (the backstop)`, backstop.status === 401 && backstop.body.code === "SIGN_IN_REFUSED", backstop.body);
  const linesAtLimit = audits("platform.staff.sign_in_refused", T.id);
  await signIn(T.email, "wrong-over", "198.51.100.13"); await signIn(T.email, "wrong-over", "198.51.100.14");
  ok("PF-4bs DW3 pass (review m2, break m3): tries over the limit write no refusal line", audits("platform.staff.sign_in_refused", T.id) === linesAtLimit, audits("platform.staff.sign_in_refused", T.id) - linesAtLimit);
  nextWindow();
  ok("PF-4bs DW3 pass: 15 minutes later the right password works again from the first address", (await signIn(T.email, SAMPLE_PW, home)).status === 200);
  // Per address, by X-Forwarded-For's last hop (review M3, break M2).
  const noisy = "192.0.2.50";
  for (let i = 0; i < SI.LIMITS.address; i++) await signIn(`nobody${i}@example.com`, "x", noisy);
  const slow = await signIn(T.email, SAMPLE_PW, noisy), other = await signIn(T.email, SAMPLE_PW, "192.0.2.51");
  ok(`PF-4bs DW3 fail: ${SI.LIMITS.address} refused tries from one address → 429 TOO_MANY_TRIES there; another address (its own last X-Forwarded-For hop) signs in`, slow.status === 429 && slow.body.code === "TOO_MANY_TRIES" && slow.body.detail === SI.SIGN_IN_WORDS.slow && other.status === 200, [slow.body, other.status]);
  const { signInAddressOf } = await import("../api/src/platform/identity/session/routes.ts");
  ok("PF-4bs DW3 pass: the address is the last X-Forwarded-For hop, else the socket's", signInAddressOf({ headers: { "x-forwarded-for": "10.0.0.1, 192.0.2.9" }, ip: "10.1.1.1" }) === "192.0.2.9" && signInAddressOf({ headers: {}, ip: "10.1.1.1" }) === "10.1.1.1");
  nextWindow();
  const burst = await Promise.all(Array.from({ length: 60 }, (_, i) => signIn(`burst${i}@example.com`, "x", "192.0.2.60")));
  ok(`PF-4bs DW3 fail (break M2): 60 parallel tries from one address — at most ${SI.LIMITS.address} answered 401, the rest 429`, burst.filter((r) => r.status === 401).length <= SI.LIMITS.address && burst.filter((r) => r.status === 429).length >= 60 - SI.LIMITS.address, burst.map((r) => r.status).join());
  nextWindow();
  // QA-840: the right code typed as authenticator apps show it ("123 456"), or with a space after it, signs in.
  nextWindow();
  for (const [what, shape] of [["\"123 456\"", (c: string) => `${c.slice(0, 3)} ${c.slice(3)}`], ["a trailing space", (c: string) => `${c} `]] as const) {
    clock.t += 30_000;   // a new 30-second step: a code is used once
    const at = (await signIn(T.email)).body.attempt as string, r = await code(at, shape(codeOf(T.id)));
    ok(`QA-840 fail: the right code as ${what} signs in (200), never "That code didn't work"`, r.status === 200 && typeof r.body?.token === "string", r.body);
  }
  nextWindow();
  // Per attempt: 5 wrong codes end it. Per person: 10 wrong codes across attempts, then 429 (review M2 scenario B).
  const tAttempt = (await signIn(T.email)).body.attempt as string; let last: Res = { status: 0, body: null };
  for (let i = 0; i < SI.LIMITS.codesPerAttempt; i++) last = await code(tAttempt, wrongOf(T.id));
  const afterCodes = await code(tAttempt, codeOf(T.id));
  ok(`PF-4bs DW3 fail: the ${SI.LIMITS.codesPerAttempt}th wrong code ends the attempt (401 ATTEMPT_EXPIRED), and the right code after it is refused`, last.status === 401 && last.body.code === "ATTEMPT_EXPIRED" && afterCodes.status === 401 && afterCodes.body.code === "ATTEMPT_EXPIRED", [last.body, afterCodes.body]);
  // QA-832: the answer that ends the attempt names its cause (too many wrong codes), never the timeout's words.
  ok(`QA-832 fail: the ${SI.LIMITS.codesPerAttempt}th wrong code says "Too many wrong codes. Start again.", not "That took too long."`,
    last.body?.detail === "Too many wrong codes. Start again." && !/took too long/.test(String(last.body?.detail)), last.body);
  for (let i = SI.LIMITS.codesPerAttempt; i < SI.LIMITS.codesPerPerson; i++) await code((await signIn(T.email)).body.attempt, wrongOf(T.id));
  const fresh = await signIn(T.email), personSlow = await code(fresh.body.attempt, codeOf(T.id));
  ok(`PF-4bs DW3 fail (review M2): after ${SI.LIMITS.codesPerPerson} wrong codes for one person across new attempts, even the right code → 429 TOO_MANY_TRIES`, personSlow.status === 429 && personSlow.body.detail === SI.SIGN_IN_WORDS.codes, personSlow.body);
  nextWindow();
  const okAfter = await code((await signIn(T.email)).body.attempt, codeOf(T.id));
  ok("PF-4bs DW3 pass: 15 minutes later the person's right code signs in", okAfter.status === 200, okAfter.body);
  // Parallel guesses on one attempt with a slow provider (Cognito in 2b): each try is counted before the provider is asked.
  clock.t += 30_000; nextWindow();
  const pAttempt = (await signIn(T.email)).body.attempt as string; codeDelay = 50; codesAsked = 0;
  const par = await Promise.all(Array.from({ length: 20 }, () => code(pAttempt, wrongOf(T.id))));
  codeDelay = 0;
  ok(`PF-4bs DW3 fail (review M2 scenario C, break m2): 20 parallel wrong codes on one attempt with a 50 ms provider — at most ${SI.LIMITS.codesPerAttempt} reach it`, codesAsked <= SI.LIMITS.codesPerAttempt && par.every((r) => r.status === 401), { codesAsked, statuses: par.map((r) => r.status).join() });
  // Fresh review r4, Important 1: each limiter rule the header claims, with a check that goes red when it is removed.
  // (a) The email limits are counted before the provider is asked: parallel wrong passwords on one email from one address.
  nextWindow(); pwDelay = 50; asked = 0;
  const pairBurst = await Promise.all(Array.from({ length: 20 }, (_, i) => signIn(R.email, `wrong-burst-${i}`, "192.0.2.70")));
  pwDelay = 0;
  ok(`PF-4bs DW3 fail (fresh review r4 I1a): 20 parallel wrong passwords for one email from one address, with a 50 ms provider — at most ${SI.LIMITS.emailAddress} reach it, all the same 401`,
    asked <= SI.LIMITS.emailAddress && pairBurst.every((r) => r.status === 401 && r.body.code === "SIGN_IN_REFUSED"), { asked, statuses: pairBurst.map((r) => r.status).join() });
  // (b) The code door counts refused tries per address: wrong codes for three people from one address → 429 at the 26th.
  nextWindow();
  const codeHome = "192.0.2.71", people = [R, O, T]; let codeAddr: Res = { status: 0, body: null };
  for (let i = 0; i <= SI.LIMITS.address; i++) { const who = people[i % 3]; codeAddr = await code((await signIn(who.email)).body.attempt, wrongOf(who.id), codeHome); }
  ok(`PF-4bs DW3 fail (fresh review r4 I1b): ${SI.LIMITS.address} wrong codes from one address across three people → the next is 429 TOO_MANY_TRIES there (each person below their own limit)`,
    codeAddr.status === 429 && codeAddr.body.code === "TOO_MANY_TRIES" && codeAddr.body.detail === SI.SIGN_IN_WORDS.slow, codeAddr.body);
  // (c) A success gives its tries back on the password door: more right-password sign-ins from one address than any limit.
  nextWindow();
  const office = "192.0.2.72", rights: number[] = [];
  for (let i = 0; i <= SI.LIMITS.email; i++) rights.push((await signIn(T.email, SAMPLE_PW, office)).status);
  ok(`PF-4bs DW3 pass (fresh review r4 I1c): ${SI.LIMITS.email + 1} right-password sign-ins for one person from one office address all answer 200 (a success gives its tries back)`, rights.every((s) => s === 200), rights.join());
  // (d) A success gives its tries back on the code door: more signed-in code steps for one person, from one address, than any limit.
  nextWindow();
  const codeOffice = "192.0.2.73", signedIn: number[] = [];
  for (let i = 0; i <= SI.LIMITS.address; i++) { clock.t += 30_000; signedIn.push((await code((await signIn(T.email)).body.attempt, codeOf(T.id), codeOffice)).status); }
  ok(`PF-4bs DW3 pass (fresh review r4 I1d): ${SI.LIMITS.address + 1} signed-in code steps for one person from one address all answer 200 (more than the person's ${SI.LIMITS.codesPerPerson} and the address's ${SI.LIMITS.address})`, signedIn.every((s) => s === 200), signedIn.join());
  nextWindow();
  // The limiter's memory (review m1, break m5).
  const tries = new SI.Tries(2, 1000, 3);
  tries.take("victim", 0); tries.take("victim", 0); tries.take("a", 0); tries.take("b", 0);
  const refusedAgain = tries.take("victim", 1), newcomer = tries.take("c", 2);   // the victim, tried again, moves to the back; "a" is the oldest
  ok("PF-4bs DW3 pass (break R2-M1, review m1): at the cap the key tried longest ago goes, so a newcomer is counted (never refused because the map is full), and a blocked key still being tried stays blocked",
    !refusedAgain && newcomer && tries.over("victim", 3) && !tries.over("a", 3) && tries.size === 3, { refusedAgain, newcomer, size: tries.size });
  tries.take("d", 5000);
  ok("PF-4bs DW3 pass: keys whose window has passed are swept", tries.size === 1, tries.size);
  const big = new SI.Tries(5, SI.WINDOW_MS);
  for (let i = 0; i < 50_000; i++) big.take(`fill${i}`, 0);
  const t0 = performance.now(); let admitted = 0;
  for (let i = 0; i < 2000; i++) if (big.take(`staff${i}`, 1)) admitted++;
  const perCall = (performance.now() - t0) / 2000;
  ok("PF-4bs DW3 fail (break R2-M1): with the map full of live keys (50,000), new people are still counted and admitted, each call well under 1 ms (no scan of the map)", admitted === 2000 && perCall < 1 && big.size === 50_000, { admitted, perCall });
  nextWindow();

  // ----------------------------------------------------------------- DW4: not active; refusal lines (audit)
  sql(`update platform_staff set status = 'DEACTIVATED' where id = '${T.id}'`);
  const before = audits("platform.staff.sign_in_refused", T.id), inactive = await signIn(T.email);
  ok("PF-4bs DW4 fail: a deactivated person with the right password → 401 STAFF_NOT_ACTIVE, with one refusal line", inactive.status === 401 && inactive.body.code === "STAFF_NOT_ACTIVE" && audits("platform.staff.sign_in_refused", T.id) === before + 1, inactive.body);
  sql(`update platform_staff set status = 'ACTIVE' where id = '${T.id}'`);
  const refusedBefore = audits("platform.staff.sign_in_refused");
  await signIn(T.email, "wrong-again"); await signIn("still.nobody@example.com");
  ok("PF-4bs DW4 pass: a wrong password for a known person writes one refusal line on their firm; an unknown email writes none",
    audits("platform.staff.sign_in_refused") === refusedBefore + 1 && audits("platform.staff.sign_in_refused", T.id) === before + 2, audits("platform.staff.sign_in_refused"));
  // PF-27 on main (SA-2-34): a locked firm's staff do not sign in at this door either; "locked" only after the right
  // password (an unknown email cannot learn it), and a firm locked between the two steps issues no token.
  nextWindow();
  const tFirm = sql(`select firm_id from platform_staff where id = '${T.id}'`), tPrior = sql(`select status from platform_firm where id = '${tFirm}'`);
  const beforeLock = await signIn(T.email);
  sql(`update platform_firm set status = 'SECURITY_LOCK' where id = '${tFirm}'`);
  const lockedPw = await signIn(T.email), lockedWrong = await signIn(T.email, "wrong-while-locked");
  clock.t += 30_000;
  const lockedCode = await code(beforeLock.body.attempt, codeOf(T.id));
  sql(`update platform_firm set status = '${tPrior}' where id = '${tFirm}'`);
  ok("PF-4bs DW4 fail (PF-27 on main): a locked firm's staff member with the right password → 401 FIRM_LOCKED; a wrong password while locked is the usual SIGN_IN_REFUSED",
    lockedPw.status === 401 && lockedPw.body.code === "FIRM_LOCKED" && lockedWrong.status === 401 && lockedWrong.body.code === "SIGN_IN_REFUSED", [lockedPw.body, lockedWrong.body]);
  ok("PF-4bs DW4 fail (PF-27 on main): the firm locked between the password and the code → the right code gets 401 FIRM_LOCKED and no token",
    beforeLock.status === 200 && lockedCode.status === 401 && lockedCode.body.code === "FIRM_LOCKED" && !lockedCode.body.token, [beforeLock.status, lockedCode.body]);
  nextWindow();
  sql(`update platform_staff set status = 'DEACTIVATED' where id = '${T.id}'`);
  // Break r4 m1: a deactivated person's tries count like any refusal; over the limit, the same 401 and no line.
  nextWindow();
  const gone = "192.0.2.74", linesGone = audits("platform.staff.sign_in_refused", T.id), goneAnswers: Res[] = [];
  for (let i = 0; i <= SI.LIMITS.emailAddress; i++) goneAnswers.push(await signIn(T.email, SAMPLE_PW, gone));
  ok(`PF-4bs DW4 fail (break r4 m1): ${SI.LIMITS.emailAddress} right-password tries for a deactivated person from one address write ${SI.LIMITS.emailAddress} lines; the next is 401 SIGN_IN_REFUSED and writes none`,
    goneAnswers.slice(0, -1).every((r) => r.body.code === "STAFF_NOT_ACTIVE") && goneAnswers.at(-1)!.status === 401 && goneAnswers.at(-1)!.body.code === "SIGN_IN_REFUSED" && audits("platform.staff.sign_in_refused", T.id) === linesGone + SI.LIMITS.emailAddress,
    { codes: goneAnswers.map((r) => r.body.code).join(), lines: audits("platform.staff.sign_in_refused", T.id) - linesGone });
  nextWindow();
  sql(`update platform_staff set status = 'ACTIVE' where id = '${T.id}'`);

  // -------------------------------------------------------------- DW5: the lookup (migration 20261130215300)
  const fn = sql(`select pg_get_userbyid(p.proowner) || '|' || p.prosecdef || '|' || array_to_string(p.proconfig, ',') || '|' || pg_get_function_result(p.oid) || '|' || has_function_privilege('public', p.oid, 'execute') from pg_proc p where p.proname = 'platform_staff_of_email'`);
  const grantees = sql(`select string_agg(distinct split_part(a::text, '=', 1), ',' order by split_part(a::text, '=', 1)) from pg_proc p, unnest(p.proacl) a where p.proname = 'platform_staff_of_email'`);
  ok("PF-4bs DW5 pass: platform_staff_of_email is owned by xr_wall_reader, SECURITY DEFINER, search_path pinned (pg_temp last), returns a uuid only, not PUBLIC; EXECUTE for exactly xr_app and xr_staff_bypass (and its owner)",
    fn === "xr_wall_reader|true|search_path=pg_catalog, public, pg_temp|uuid|false" && grantees === "xr_app,xr_staff_bypass,xr_wall_reader", { fn, grantees });
  sql(`update platform_staff set email = '${R.email}' where actor_id = 'user-S'`);
  const dup = sql(`select coalesce(platform_staff_of_email('${R.email}')::text, 'null')`), dupIn = await signIn(R.email);
  ok("PF-4bs DW5 fail: an email two staff rows share answers null (never a guess), so the door refuses it", dup === "null" && dupIn.status === 401 && dupIn.body.code === "SIGN_IN_REFUSED", [dup, dupIn.body]);

  // --------------------------------------------------------------------------------- DW6: not set up → 503
  const off1 = await appOf(new SI.NotSetUpSignIn(), box); apps.push(off1.nest);
  const off2 = await appOf(port, null); apps.push(off2.nest);
  const n1 = await callAt(off1.base, "POST", "/api/platform/session/sign-in", { body: { email: O.email, password: SAMPLE_PW } });
  const n2 = await callAt(off2.base, "POST", "/api/platform/session/sign-in", { body: { email: O.email, password: SAMPLE_PW } });
  ok("PF-4bs DW6 fail: on a server not on the stand-in (until part 2b), or with no sealing key, sign-in → 503 SIGN_IN_NOT_SET_UP", n1.status === 503 && n1.body.code === "SIGN_IN_NOT_SET_UP" && n2.status === 503 && n2.body.code === "SIGN_IN_NOT_SET_UP", [n1.body, n2.body]);
  const e1 = await callAt(off1.base, "POST", "/api/platform/session/sign-in", { body: {} }), e2 = await callAt(off1.base, "POST", "/api/platform/session/sign-in/code", { body: {} });
  ok("PF-4bs DW6 fail: not on the stand-in, the gate answers first, whatever the body: an empty body on either door → 503 SIGN_IN_NOT_SET_UP (never 422)", e1.status === 503 && e1.body.code === "SIGN_IN_NOT_SET_UP" && e2.status === 503 && e2.body.code === "SIGN_IN_NOT_SET_UP", [e1.status, e2.status]);
  ok("PF-4bs DW6 pass: RFC 6238's test vector (SHA-1, T = 59 s) gives 287082", SI.totp(Buffer.from("12345678901234567890"), Math.floor(59 / 30)) === "287082");

  // ------------------------------------------- DW8: SignInPort's contract on both adapters (part 2b, P-606 (8))
  const POOL = "ca-central-1_PF4bsTest", CLIENT = "pf4bsclient0123456789", KEYS = { accessKeyId: "AKIDPF4BSTESTONLY", secretAccessKey: "pf4bs-made-up-secret-not-a-key" };
  const personOf = (staffId: string) => ({ staffId, firmId: "00000000-0000-4000-8000-000000000001", firmKey: "contract-firm", active: true, locked: false });
  let who = 0;
  const localHarness = (): SignInHarness => {
    const p = new SI.LocalSignIn(randomBytes(32), () => clock.now());
    return { port: p, advance: (ms) => { clock.t += ms; },
      fresh: async () => ({ email: `contract.local${++who}@example.com`, password: SAMPLE_PW, person: personOf(`00000000-0000-4000-8000-${String(++who).padStart(12, "0")}`) }),
      code: (w) => SI.totp(p.secretOf(w.person.staffId), Math.floor(clock.now() / 30_000)) };
  };
  const cognitoHarness = (): SignInHarness => {
    const f = fakeSignIn(POOL, CLIENT, () => clock.now()), p = new CognitoSignIn({ userPoolId: POOL, clientId: CLIENT, mfaRequired: true }, { requestHandler: f.requestHandler as never, credentials: KEYS });
    return { port: p, advance: (ms) => { clock.t += ms; },
      fresh: async () => { const email = `contract.cognito${++who}@example.com`, password = `Contract-${randomBytes(6).toString("hex")}`; f.add(email, password); return { email, password, person: personOf(`00000000-0000-4000-8000-${String(who).padStart(12, "0")}`) }; },
      code: (w, key) => key ? totpAt(fromBase32(key), Math.floor(clock.now() / 30_000)) : f.code(w.email) };
  };
  await runContract(signInPortContract, "LocalSignIn", localHarness, ok);
  await runContract(signInPortContract, "CognitoSignIn", cognitoHarness, ok);
  nextWindow();

  // ------------------------------------- DW8: the doors on the Cognito adapter (recorded fake Cognito, our guard)
  const fake = fakeSignIn(POOL, CLIENT, () => clock.now());
  const cogId = new CognitoIdentity({ userPoolId: POOL, clientId: CLIENT, mfaRequired: true }); cogId.cacheJwks(fake.jwks as never);
  const cogPort = new CognitoSignIn({ userPoolId: POOL, clientId: CLIENT, mfaRequired: true }, { requestHandler: fake.requestHandler as never, credentials: KEYS, serverName: "studio.example.test" });
  const cog = await appOf(cogPort, box, cogId); apps.push(cog.nest);
  const cCall = (method: string, path: string, o: { token?: string; body?: unknown; from?: string } = {}) => callAt(cog.base, method, path, o);
  const cSignIn = (email: string, password: string, from: string = addr()) => cCall("POST", "/api/platform/session/sign-in", { body: { email, password }, from });
  const cCode = (attempt: string, c: string, from: string = addr()) => cCall("POST", "/api/platform/session/sign-in/code", { body: { attempt, code: c }, from });
  const C = { id: O.id, email: O.email }, C_PW = `Cognito-${randomBytes(9).toString("base64url")}`;
  const cUser = fake.add(C.email, C_PW);
  sql(`update platform_staff set identity_subject = '${cUser.sub}' where id = '${C.id}'`);
  const answers: string[] = [];   // every door answer body, scanned for Cognito's Session and the password
  const keep = (r: Res) => { answers.push(JSON.stringify(r.body)); return r; };
  clock.t += 2_000;
  const cLines = audits("platform.staff.sign_in", C.id), from1 = "203.0.113.201";
  const cFirst = keep(await cSignIn(C.email, C_PW, from1));
  const init = fake.seen.find((x) => x.op === "AdminInitiateAuth");
  ok("PF-4bs DW8 pass (part 2b): AdminInitiateAuth is asked with ADMIN_USER_PASSWORD_AUTH, the email as USERNAME and ContextData naming the caller's address (the load balancer's hop)",
    init?.body.AuthFlow === "ADMIN_USER_PASSWORD_AUTH" && init.body.AuthParameters?.USERNAME === C.email && init.body.ContextData?.IpAddress === from1 && /Credential=AKIDPF4BSTESTONLY\//.test(String(init.headers.authorization)), init?.body.ContextData);
  ok("PF-4bs DW8 pass: a first Cognito sign-in → 200 step set-up, Cognito's key (AssociateSoftwareToken) as text and the otpauth:// link",
    cFirst.status === 200 && cFirst.body.step === "set-up" && /^[A-Z2-7]{32}$/.test(cFirst.body.key) && cFirst.body.otpauth?.includes(`secret=${cFirst.body.key}`) && fake.seen.some((x) => x.op === "AssociateSoftwareToken"), cFirst.body);
  ok("PF-4bs DW8 pass (review r1 #2): the sealed attempt, holding Cognito's 2,048-character Session (the documented maximum), is under the doors' 3,400-character cap",
    typeof cFirst.body.attempt === "string" && cFirst.body.attempt.length < 3400 && fake.seen.some((x) => typeof x.body.Session === "string" && x.body.Session.length === 2048), cFirst.body.attempt?.length);
  const keyCode = (steps = 0) => totpAt(fromBase32(cFirst.body.key), Math.floor(clock.now() / 30_000) + steps);
  const cBad = keep(await cCode(cFirst.body.attempt, String((Number(keyCode()) + 500_000) % 1_000_000).padStart(6, "0")));
  ok("PF-4bs DW8 fail: a wrong code on set-up → 401 CODE_REFUSED, and the attempt still works", cBad.status === 401 && cBad.body.code === "CODE_REFUSED", cBad.body);
  const cDone = keep(await cCode(cFirst.body.attempt, keyCode()));
  const answered = fake.seen.filter((x) => x.op === "AdminRespondToAuthChallenge");
  ok("PF-4bs DW8 pass (review r1 #1): the challenge answers name the pool's username (USER_ID_FOR_SRP), never the email alias",
    answered.length > 0 && answered.every((x) => x.body.ChallengeResponses?.USERNAME === cUser.sub), answered.map((x) => x.body.ChallengeResponses?.USERNAME));
  const cTok = String(cDone.body.token), cMe = await cCall("GET", "/api/platform/me", { token: cTok });
  ok("PF-4bs DW8 pass: the right code finishes set-up (VerifySoftwareToken, then MFA_SETUP) → Cognito's access token, which our guard accepts (/api/platform/me 200 as that person), and the sign-in is recorded with one audit line",
    cDone.status === 200 && typeof cDone.body.token === "string" && cDone.body.expiresIn === 3600 && cMe.status === 200 && cMe.body.staffId === C.id && audits("platform.staff.sign_in", C.id) === cLines + 1
      && ["VerifySoftwareToken", "AdminRespondToAuthChallenge"].every((op) => fake.seen.some((x) => x.op === op)), [cDone.status, cMe.status, cMe.body?.staffId, audits("platform.staff.sign_in", C.id) - cLines]);
  const pref = fake.seen.filter((x) => x.op === "SetUserMFAPreference");
  ok("PF-4bp-stg2 (e) pass: a finished set-up turns the person's TOTP MFA preference on (SetUserMFAPreference SoftwareTokenMfaSettings {Enabled: true}, the new access token), so passkey MFA can follow",
    pref.length === 1 && pref[0].body.AccessToken === cTok && JSON.stringify((pref[0].body as { SoftwareTokenMfaSettings?: unknown }).SoftwareTokenMfaSettings) === '{"Enabled":true}' && fake.users.get(C.email.toLowerCase())?.totp === true,
    pref.map((x) => Object.keys(x.body)));
  ok("PF-4bs DW8 pass: neither the refresh token nor the ID token leaves the door", !("refreshToken" in cDone.body) && !JSON.stringify(cDone.body).includes("refresh.") && !JSON.stringify(cDone.body).includes("id."), Object.keys(cDone.body));
  clock.t += 31_000;
  const cAgain = keep(await cSignIn(C.email, C_PW));
  ok("PF-4bs DW8 pass: once set up, the next Cognito sign-in asks for the code only (SOFTWARE_TOKEN_MFA, no key)", cAgain.status === 200 && cAgain.body.step === "code" && !("key" in cAgain.body), cAgain.body);
  const cWrongLines = whyLines(C.id, "wrong_code");
  const cWrong = keep(await cCode(cAgain.body.attempt, String((Number(fake.code(C.email)) + 500_000) % 1_000_000).padStart(6, "0")));
  ok("PF-4bs DW8 fail: a wrong code (CodeMismatchException) → 401 CODE_REFUSED", cWrong.status === 401 && cWrong.body.code === "CODE_REFUSED", cWrong.body);
  ok("QA-833 fail→line on Cognito: a wrong code writes one sign_in_refused line with reason wrong_code", whyLines(C.id, "wrong_code") === cWrongLines + 1, whyLines(C.id, "wrong_code") - cWrongLines);
  // Review r1 I1: Cognito's ExpiredCodeException (a code already used) is "old": the same CODE_REFUSED answer, an old_code line.
  const cOldLines = whyLines(C.id, "old_code"), cWrongAt = whyLines(C.id, "wrong_code");
  fake.failAt("AdminRespondToAuthChallenge", { status: 400, type: "ExpiredCodeException", message: "Your software token has already been used once." });
  const cOld = keep(await cCode(cAgain.body.attempt, String((Number(fake.code(C.email)) + 250_000) % 1_000_000).padStart(6, "0")));
  ok("QA-833 fail→line on Cognito (review I1): ExpiredCodeException → 401 CODE_REFUSED and one sign_in_refused line with reason old_code (wrong_code unchanged)",
    cOld.status === 401 && cOld.body.code === "CODE_REFUSED" && whyLines(C.id, "old_code") === cOldLines + 1 && whyLines(C.id, "wrong_code") === cWrongAt, [cOld.body, whyLines(C.id, "old_code") - cOldLines, whyLines(C.id, "wrong_code") - cWrongAt]);
  const cOk = keep(await cCode(cAgain.body.attempt, fake.code(C.email))), firstOff = await cCall("GET", "/api/platform/me", { token: cTok });
  ok("PF-4bs DW8 pass (AG-1-55): the right code on the same attempt signs in, and the earlier Cognito session ends (its token → 401)", cOk.status === 200 && firstOff.status === 401, [cOk.status, firstOff.body]);
  // PF-4bp-su (R1.5; Desk 22's staging walk, 10 Dec): "Confirm it's you" on Cognito. The stand-in's door, which the dialog
  // called before, answers 403 LOCAL_SIGN_IN_OFF here (so that path can never step up); the sign-in page's password-then-code
  // doors, which the dialog now uses off the stand-in, give a token that passes the 5-minute rule (step-up.ts) for Add passkey.
  const { requireStepUp } = await import("../api/src/platform/identity/session/step-up.ts");
  const stepUpOf = async (tok: string) => { const v = await cogId.verify(tok); try { requireStepUp({ authTime: v.authTime }, clock.now(), "adding a passkey"); return "ok"; } catch (e) { return String(((e as HttpException).getResponse() as { code?: string }).code); } };
  const suLocal = await cCall("POST", "/api/platform/session/local", { body: { firmKey: "sample-firm", email: C.email, secondStep: true } });
  ok("R1.5 PF-4bp-su fail (the old path): on Cognito the stand-in's sign-in answers 403 LOCAL_SIGN_IN_OFF and gives no token", suLocal.status === 403 && suLocal.body.code === "LOCAL_SIGN_IN_OFF" && !("token" in suLocal.body), suLocal.body);
  clock.t += 6 * 60_000;
  const suOld = await stepUpOf(String(cOk.body.token));
  const suPw = keep(await cSignIn(C.email, C_PW));
  const suWrong = keep(await cCode(suPw.body.attempt, String((Number(fake.code(C.email)) + 500_000) % 1_000_000).padStart(6, "0")));
  ok("R1.5 PF-4bp-su fail: a Cognito session older than 5 minutes is refused step-up (STEP_UP_REQUIRED), and a wrong code at the sign-in again is refused in words (401 CODE_REFUSED, no token)",
    suOld === "STEP_UP_REQUIRED" && suPw.status === 200 && suPw.body.step === "code" && suWrong.status === 401 && suWrong.body.code === "CODE_REFUSED" && typeof suWrong.body.detail === "string" && suWrong.body.detail.length > 10 && !("token" in suWrong.body), [suOld, suPw.body, suWrong.body]);
  const suOk = keep(await cCode(suPw.body.attempt, fake.code(C.email)));
  ok("R1.5 PF-4bp-su pass: password then code on Cognito gives a new token that passes step-up (Add passkey unlocked) as the same person, with no other sign-in",
    suOk.status === 200 && typeof suOk.body.token === "string" && await stepUpOf(suOk.body.token) === "ok" && (await cCall("GET", "/api/platform/me", { token: suOk.body.token })).body.staffId === C.id, suOk.body);
  // R1.5 PF-4bp-lim (#6349's follow-up): a sign-in made at Cognito directly with the public App client (InitiateAuth USER_AUTH,
  // allowed since PF-4bp-stg) skips our doors' limits, refusal lines and same answers. Our limits and audit apply on its
  // token's first API call: refused there (and on every later call), one sign_in_refused line, nothing recorded, and the
  // person's own door session goes on. On main before this row the guard took it as a new sign-in (200, sign_in line).
  clock.t += 30_000;
  const dLinesIn = audits("platform.staff.sign_in", C.id), dRefIn = whyLines(C.id, "outside our sign-in page");
  const direct = fake.direct(C.email, C_PW, fake.code(C.email));
  const dMe = await cCall("GET", "/api/platform/me", { token: direct?.AccessToken }), dAgain = await cCall("GET", "/api/platform/me", { token: direct?.AccessToken });
  const ownStill = await cCall("GET", "/api/platform/me", { token: suOk.body.token });
  ok("R1.5 PF-4bp-lim fail: a sign-in made at Cognito directly (recorded fake: InitiateAuth USER_AUTH, password and app code right) → its token's first call is 401 SIGN_IN_REFUSED, one sign_in_refused line (outside our sign-in page), no sign_in line",
    !!direct && fake.seen.some((x) => x.op === "InitiateAuth") && dMe.status === 401 && dMe.body.code === "SIGN_IN_REFUSED" && whyLines(C.id, "outside our sign-in page") === dRefIn + 1 && audits("platform.staff.sign_in", C.id) === dLinesIn, [dMe.status, dMe.body, whyLines(C.id, "outside our sign-in page") - dRefIn, audits("platform.staff.sign_in", C.id) - dLinesIn]);
  ok("R1.5 PF-4bp-lim fail: its next call is refused the same way with no second line, and the person's own door session is not ended by it (200 as that person)",
    dAgain.status === 401 && dAgain.body.code === "SIGN_IN_REFUSED" && whyLines(C.id, "outside our sign-in page") === dRefIn + 1 && ownStill.status === 200 && ownStill.body.staffId === C.id, [dAgain.status, ownStill.status]);
  // Review r2 Important 1: parallel calls of one fresh door-less token write one line, not one each.
  clock.t += 30_000;
  const dPar = fake.direct(C.email, C_PW, fake.code(C.email)), dParIn = whyLines(C.id, "outside our sign-in page");
  const dParAns = await Promise.all(Array.from({ length: 30 }, () => cCall("GET", "/api/platform/me", { token: dPar?.AccessToken })));
  ok("R1.5 PF-4bp-lim fail (review r2 I1): 30 parallel calls of one fresh direct token → all 401 SIGN_IN_REFUSED and exactly one sign_in_refused line",
    !!dPar && dParAns.every((r) => r.status === 401 && r.body.code === "SIGN_IN_REFUSED") && whyLines(C.id, "outside our sign-in page") === dParIn + 1, [dParAns.map((r) => r.status).join(), whyLines(C.id, "outside our sign-in page") - dParIn]);
  clock.t += 30_000;
  const dPw = keep(await cSignIn(C.email, C_PW)), dGo = keep(await cCode(dPw.body.attempt, fake.code(C.email)));
  const dSeen = await cCall("GET", "/api/platform/me", { token: dGo.body.token });
  ok("R1.5 PF-4bp-lim pass: a sign-in through our door afterwards is recorded as before (200, one sign_in line) and the door-less token stays refused",
    dGo.status === 200 && dSeen.status === 200 && dSeen.body.staffId === C.id && audits("platform.staff.sign_in", C.id) === dLinesIn + 1 && (await cCall("GET", "/api/platform/me", { token: direct?.AccessToken })).status === 401, [dGo.status, dSeen.status, audits("platform.staff.sign_in", C.id) - dLinesIn]);
  const cW = keep(await cSignIn(C.email, `${C_PW}x`)), cU = keep(await cSignIn("nobody.cognito@example.com", C_PW));
  ok("PF-4bs DW8 fail: a wrong password (NotAuthorizedException) and an unknown email get the same 401 SIGN_IN_REFUSED body",
    cW.status === 401 && cU.status === 401 && cW.body.code === "SIGN_IN_REFUSED" && JSON.stringify(cW.body) === JSON.stringify(cU.body), [cW.body, cU.body]);
  const stranger = `stranger.${process.pid}@example.com`; fake.add(stranger, C_PW);
  const seenBefore = fake.seen.length, cS = keep(await cSignIn(stranger, C_PW));
  ok("PF-4bs DW8 fail: a person Cognito knows who is not a staff member here → the same 401, after Cognito was asked (an unknown email costs the same round trip)",
    cS.status === 401 && cS.body.code === "SIGN_IN_REFUSED" && fake.seen.length === seenBefore + 1, [cS.body, fake.seen.length - seenBefore]);
  clock.t += 31_000;
  const cLate = keep(await cSignIn(C.email, C_PW)); clock.t += SI.ATTEMPT_MS + 1;
  const cLateCode = keep(await cCode(cLate.body.attempt, fake.code(C.email)));
  ok("PF-4bs DW8 fail: an attempt older than the client's AuthSessionValidity (15 minutes) → 401 ATTEMPT_EXPIRED", cLateCode.status === 401 && cLateCode.body.code === "ATTEMPT_EXPIRED", cLateCode.body);
  const cT = keep(await cSignIn(C.email, C_PW)), seenT = fake.seen.length;
  const cTampered = keep(await cCode(`${cT.body.attempt.slice(0, -4)}AAAA`, fake.code(C.email)));
  ok("PF-4bs DW8 fail: a tampered sealed attempt → 401 SIGN_IN_REFUSED, Cognito not asked", cTampered.status === 401 && cTampered.body.code === "SIGN_IN_REFUSED" && fake.seen.length === seenT, [cTampered.body, fake.seen.length - seenT]);
  fake.failNext({ status: 400, type: "NotAuthorizedException", message: "Invalid session for the user, session is expired." });
  const cEnded = keep(await cCode(cT.body.attempt, fake.code(C.email)));
  ok("PF-4bs DW8 fail: a Session Cognito has ended (NotAuthorizedException on the code) → 401 ATTEMPT_EXPIRED \"Start again\"", cEnded.status === 401 && cEnded.body.code === "ATTEMPT_EXPIRED", cEnded.body);
  nextWindow();
  fake.withoutMfa();
  const noMfa = keep(await cSignIn(C.email, C_PW)); fake.withoutMfa(false);
  ok("PF-4bs DW8 fail (P-567): a pool that gives tokens on the password alone → 503 TWO_STEP_REQUIRED, and no token leaves", noMfa.status === 503 && noMfa.body.code === "TWO_STEP_REQUIRED" && !("token" in noMfa.body), noMfa.body);
  fake.challengeNext("NEW_PASSWORD_REQUIRED");
  const temp = keep(await cSignIn(C.email, C_PW));
  const challengeLines = Number(sql(`select count(*) from audit_event where action = 'platform.staff.sign_in_refused' and detail->>'staffId' = '${C.id}' and detail->>'why' = 'challenge not supported'`));
  ok("PF-4bs DW8 fail: any other challenge (a temporary password, NEW_PASSWORD_REQUIRED) → 401 SIGN_IN_REFUSED, its line saying \"challenge not supported\", not a wrong password (break m4)",
    temp.status === 401 && temp.body.code === "SIGN_IN_REFUSED" && challengeLines === 1, [temp.body, challengeLines]);
  nextWindow();
  // break M1: Cognito failing is not a wrong password: 6 failures from one address, then the right password still signs in there.
  const outFrom = "203.0.113.251", outs: Res[] = [];
  for (let i = 0; i < 6; i++) { fake.failNext({ status: 400, type: "AccessDeniedException", message: "User is not authorized" }); outs.push(keep(await cSignIn(C.email, C_PW, outFrom))); }
  clock.t += 31_000;
  const afterOut = keep(await cSignIn(C.email, C_PW, outFrom));
  ok("PF-4bs DW8 fail (break M1, m3): six Cognito refusals of this server's access → each 503 SIGN_IN_NOT_SET_UP in sign-in words (never \"don't match\", never the admin API's), and the right password then still signs in from that address",
    outs.every((r) => r.status === 503 && r.body.code === "SIGN_IN_NOT_SET_UP" && !/manage sign-in accounts/.test(JSON.stringify(r.body))) && afterOut.status === 200 && afterOut.body.step === "code", [outs.map((r) => r.status), afterOut.status, outs[0]?.body]);
  const cSeen = fake.seen.length;
  // A throttle on the code (the SDK tries twice): Cognito checked nothing, so the try comes back (6 > the attempt's 5).
  for (let i = 0; i < 6; i++) { for (let j = 0; j < 2; j++) fake.failAt("AdminRespondToAuthChallenge", { status: 400, type: "TooManyRequestsException", message: "x" }); keep(await cCode(afterOut.body.attempt, fake.code(C.email), outFrom)); }
  const afterCodeOut = keep(await cCode(afterOut.body.attempt, fake.code(C.email), outFrom));
  ok("PF-4bs DW8 fail (break M1): Cognito failing on the code gives the tries back: after six failures the same attempt's right code signs in",
    afterCodeOut.status === 200 && typeof afterCodeOut.body.token === "string" && fake.seen.length > cSeen + 6, [afterCodeOut.status, afterCodeOut.body.code]);
  nextWindow();
  // review r2: the address's tries stay counted while Cognito is busy: 30 busy posts from one address reach Cognito at most 25 times.
  const busyFrom = "203.0.113.252", busySeen = fake.seen.filter((x) => x.op === "AdminInitiateAuth").length, busyAns: number[] = [];
  for (let i = 0; i < 30; i++) { for (let j = 0; j < 2; j++) fake.failAt("AdminInitiateAuth", { status: 400, type: "TooManyRequestsException", message: "x" }); busyAns.push((await cSignIn(`busy${i}.${process.pid}@example.com`, C_PW, busyFrom)).status); }
  const busyCalls = fake.seen.filter((x) => x.op === "AdminInitiateAuth").length - busySeen;
  fake.clearForced();
  ok("PF-4bs DW8 fail (review r2): 30 posts from one address while Cognito is busy reach Cognito at most 25 times (the address limit holds), the rest 429",
    busyCalls <= 50 && busyAns.filter((s) => s === 503).length <= 25 && busyAns.slice(-5).every((s) => s === 429), [busyCalls, busyAns.join(",")]);
  // break r2 n1: a code lost to a timeout stays counted: 5 hung code posts end the attempt.
  clock.t += 31_000;
  const hungPw = keep(await cSignIn(C.email, C_PW)), hungAns2: unknown[] = [];
  for (let i = 0; i < 5; i++) { fake.hangNext(1); hungAns2.push((await cCode(hungPw.body.attempt, fake.code(C.email))).body.code); }
  fake.clearForced();
  const afterHung = keep(await cCode(hungPw.body.attempt, fake.code(C.email)));
  ok("PF-4bs DW8 fail (break r2 n1): code posts cut off by the deadline stay counted, so after 5 the attempt is ended (ATTEMPT_EXPIRED), even with the right code",
    hungPw.status === 200 && afterHung.status === 401 && afterHung.body.code === "ATTEMPT_EXPIRED", [hungAns2, afterHung.body]);
  nextWindow();
  // break m3: an ended Session at AssociateSoftwareToken (set-up) is "start again", never "not set up".
  const savedSecret = cUser.secret; cUser.secret = null; clock.t += 31_000;
  fake.failAt("AssociateSoftwareToken", { status: 400, type: "NotAuthorizedException", message: "Invalid session for the user, session is expired." });
  const assocEnded = keep(await cSignIn(C.email, C_PW));
  ok("PF-4bs DW8 fail (break m3): an ended Session at set-up (AssociateSoftwareToken NotAuthorizedException) → 401 ATTEMPT_EXPIRED \"Start again\"", assocEnded.status === 401 && assocEnded.body.code === "ATTEMPT_EXPIRED", assocEnded.body);
  cUser.secret = savedSecret;
  // break m2: the token's person must be the one the email named. Another firm's staff member S holds Cognito's subject; O does not.
  const sPrev = sql(`select coalesce(identity_subject, '') from platform_staff where actor_id = 'user-S'`);
  sql(`update platform_staff set identity_subject = '${randomUUID()}' where id = '${C.id}'`);
  sql(`update platform_staff set identity_subject = '${cUser.sub}' where actor_id = 'user-S'`);
  clock.t += 31_000;
  const swapPw = keep(await cSignIn(C.email, C_PW)), swapLines = audits("platform.staff.sign_in");
  const swap = keep(await cCode(swapPw.body.attempt, fake.code(C.email)));
  const swapRefusals = Number(sql(`select count(*) from audit_event where action = 'platform.staff.sign_in_refused' and detail->>'staffId' = '${C.id}' and detail->>'why' = 'not the person the email named'`));
  ok("PF-4bs DW8 fail (break m2): when Cognito's subject belongs to someone other than the person the email named → 401 SIGN_IN_REFUSED, no token, no sign-in recorded for anyone, one refusal line (review r2 nit)",
    swapPw.status === 200 && swap.status === 401 && swap.body.code === "SIGN_IN_REFUSED" && !("token" in swap.body) && audits("platform.staff.sign_in") === swapLines && swapRefusals === 1, [swapPw.status, swap.body, swapRefusals]);
  sql(`update platform_staff set identity_subject = ${sPrev ? `'${sPrev}'` : "null"} where actor_id = 'user-S'`);
  sql(`update platform_staff set identity_subject = '${cUser.sub}' where id = '${C.id}'`);
  nextWindow();
  // The SDK tries a throttled call once more (maxAttempts 2), so Cognito stays busy for both tries.
  for (let i = 0; i < 2; i++) fake.failNext({ status: 400, type: "TooManyRequestsException", message: `Rate exceeded for ${C.email}` });
  const busy = keep(await cSignIn(C.email, C_PW));
  ok("PF-4bs DW8 fail: Cognito busy (TooManyRequestsException) → 503 SIGN_IN_PROVIDER_BUSY in our words, never Cognito's message", busy.status === 503 && busy.body.code === "SIGN_IN_PROVIDER_BUSY" && !JSON.stringify(busy.body).includes("Rate exceeded"), busy.body);
  const hung = new CognitoSignIn({ userPoolId: POOL, clientId: CLIENT, mfaRequired: true }, { requestHandler: fake.requestHandler as never, credentials: KEYS, deadlineMs: 300 });
  fake.hangNext(3); const hungFrom = performance.now();
  let hungAns: { status?: number; code?: string } = {};
  try { await hung.password(C.email, C_PW, null); } catch (e) { hungAns = { status: (e as { getStatus?: () => number }).getStatus?.(), code: (e as { getResponse?: () => { code?: string } }).getResponse?.().code }; }
  const hungMs = performance.now() - hungFrom;
  ok("PF-4bs DW8 fail (review r1 nit 5): a Cognito that never answers is cut off at the deadline → a 5xx in our words, not a hang", hungMs < 1_500 && (hungAns.status ?? 0) >= 500 && typeof hungAns.code === "string", [Math.round(hungMs), hungAns]);
  const offRegion = await appOf(new CognitoSignIn({ userPoolId: "us-east-1_Abc", clientId: CLIENT, mfaRequired: true }), box, cogId); apps.push(offRegion.nest);
  const offRegionAns = await Promise.all([["/api/platform/session/sign-in", {}], ["/api/platform/session/sign-in", { email: C.email, password: C_PW }], ["/api/platform/session/sign-in/code", {}]]
    .map(([p, b]) => callAt(offRegion.base, "POST", p as string, { body: b, from: addr() })));
  ok("PF-4bs DW8 fail (break m1): a pool outside ca-central-1 → the doors' gate answers 503 SIGN_IN_NOT_SET_UP first, whatever the body (never 422)",
    offRegionAns.every((r) => r.status === 503 && r.body.code === "SIGN_IN_NOT_SET_UP"), offRegionAns.map((r) => [r.status, r.body.code]));
  const notReady = new CognitoSignIn({ userPoolId: null, clientId: null, mfaRequired: true });
  let nr: unknown = null; try { await notReady.password(C.email, C_PW, null); } catch (e) { nr = (e as { getResponse?: () => { code?: string } }).getResponse?.().code; }
  ok("PF-4bs DW8 fail: with no pool or app client the adapter answers 503 SIGN_IN_NOT_SET_UP before any call", nr === "SIGN_IN_NOT_SET_UP" && notReady.ready === false, nr);
  const sessionsSeen = [...new Set(fake.seen.flatMap((x) => [x.body.Session]).filter((v): v is string => typeof v === "string"))];
  const inAudit = (v: string) => sql(`select count(*) from audit_event where detail::text like '%${v.slice(0, 64)}%' or summary like '%${v.slice(0, 64)}%'`) !== "0";
  ok("PF-4bs DW8 pass: the password and Cognito's Sessions appear in no answer, nothing this process printed, and no audit line",
    sessionsSeen.length > 3 && ![C_PW, ...sessionsSeen].some((v) => answers.some((a) => a.includes(v)) || printed.includes(v) || inAudit(v)), sessionsSeen.length);
  nextWindow();

  // ---------------------------------------------------------------------------- DW7: the password in no output
  ok("PF-4bs DW7 pass: the password appears in nothing this process printed, and in no audit line",
    !printed.includes(SAMPLE_PW) && sql(`select count(*) from audit_event where detail::text like '%${SAMPLE_PW}%' or summary like '%${SAMPLE_PW}%'`) === "0");
} catch (e) {
  ok("the check ran to the end", false, String((e as Error)?.stack ?? e));
} finally {
  for (const a of apps) await a.close().catch(() => {});
  await db.$disconnect();
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for prune-test-dbs.sh */ }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
