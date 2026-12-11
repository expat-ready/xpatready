// PF-5v part 1 (QA-484; R1.19, R1.100's sign-up door): an empty sign-up answers in plain words on each field, and no
// validator text reaches an answer. DW2 needs no database (the fields are checked before any read).
// Part 2 (QA-481, DW1, DW3; after PF-19p): the local stand-in's verification email goes through the MailPort it is given
// as one platform account email (no firm), keyed by its registration; the running app's sign-up ports pass the app's
// MailPort to both the stand-in and the door. On a running copy: tests/journeys/j_100.ts W2.
// SES-SENDER (R1.1, Lead 46): the verify email leaves through SES from PLATFORM_SES_SENDER; a test or production config
// without it stops the start-up (never a silent outbox failure). Recorded SES answers only: nothing leaves the machine.
//   tsx studio/tests/check_pf5v_signup_mail.ts
import type { PrismaClient } from "@prisma/client";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { Readable } from "node:stream";
import { ConfigRefused, loadPlatformConfig } from "../api/src/platform/config/settings.ts";
import { Secret } from "../api/src/platform/config/secret.ts";
import { SES_PROVIDER } from "../api/src/platform/messages/channels/email/ses.ts";
import { UnsubscribeTokens } from "../api/src/platform/messages/channels/email/unsubscribe.ts";
import { emailAdapter } from "../api/src/platform/messages/send/channels.ts";
import { fakeBilling } from "../ports/billing.ts";
import { FakeClock } from "../ports/clock.ts";
import { fakeMail } from "../ports/mail.ts";
import { auditEvent } from "../api/src/platform/audit/audit-event.ts";
import { runtimeSignUpPorts } from "../api/src/platform/firms/runtime-ports.ts";
import { LocalSignUp } from "../api/src/platform/firms/signup-identity.ts";
import { EMPTY, FirmSignUp } from "../api/src/platform/firms/signup.ts";

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 400)}` : ""}`); };
const errorsOf = async (f: () => Promise<unknown>) => { try { await f(); return null; } catch (e) { const r = (e as { getResponse?: () => { errors?: string[] } }).getResponse?.(); return r?.errors ?? null; } };

const clock = new FakeClock();
const door = new FirmSignUp(null as unknown as PrismaClient, { audit: auditEvent, billing: fakeBilling(), identity: new LocalSignUp(() => clock.now()), mail: fakeMail(), clock, appUrl: "http://localhost:4400" });
const VALIDATOR = /Invalid input|expected|received|Unrecognized|Too small|Too big/i;

// DW2 pass: {} names all three fields in plain words; blank answers count as empty.
const empty = await errorsOf(() => door.signUp({}, "10.0.0.1"));
ok("PF-5v DW2 pass: {} names the work email, the password and the firm's name in plain words", !!empty && [EMPTY.email, EMPTY.password, EMPTY.firmName].every((w) => empty.includes(w)) && !empty.some((e) => VALIDATOR.test(e)), empty);
const blank = await errorsOf(() => door.signUp({ email: "  ", password: "", firmName: "   ", countryCode: "CA" }, "10.0.0.2"));
ok("PF-5v DW2 pass: blank answers get the same words, one per field", JSON.stringify(blank) === JSON.stringify([EMPTY.email, EMPTY.password, EMPTY.firmName]), blank);
const typed = await errorsOf(() => door.signUp({ email: 5, password: true, firmName: [], countryCode: "CA", extra: 1, period: "WEEKLY" }, "10.0.0.3"));
ok("PF-5v DW2 pass: a wrong type or an unknown key never answers in the validator's words", !!typed && typed.length > 0 && !typed.some((e) => VALIDATOR.test(e)), typed);
ok("PF-5v DW2 pass: an unknown key is named as not a field of this form; a wrong type of email, password or firm name answers as empty",
  !!typed && typed.includes("extra: not a field of this form") && [EMPTY.email, EMPTY.password, EMPTY.firmName].every((w) => typed.includes(w)) && typed.includes("period: check this answer"), typed);
// DW2 fail: a bad email and other refusals keep the door's existing words (never the empty words).
const bad = await errorsOf(() => door.signUp({ email: "not-an-email", password: "short", firmName: "A", countryCode: "US" }, "10.0.0.4"));
// SA1-COUNTRY: whether a country is open is its record's (a database read, after the fields: check_sa1_country.ts C5), so
// here a well-formed code that is not Canada's is not a field error; a code that is not two capital letters still is.
ok("PF-5v DW2 fail: a short password and a 1-letter firm keep their words (never the empty words); a country is the record's, read after the fields",
  !!bad && bad.includes("password: at least 12 characters") && bad.includes("firmName: 2 to 120 characters") && !bad.some((e) => e.startsWith("countryCode:")) && !bad.some((e) => Object.values(EMPTY).includes(e as never)), bad);
const badCode = await errorsOf(() => door.signUp({ email: "a@maple.example.com", password: "correct horse battery staple 77", firmName: "Maple Law", countryCode: "canada" }, "10.0.0.7"));
ok("PF-5v DW2 fail: a country code that is not an ISO code keeps the door's words on its field", JSON.stringify(badCode) === JSON.stringify(["countryCode: This country is not open for sign-up."]), badCode);
const badEmail = await errorsOf(() => door.signUp({ email: "not-an-email", password: "correct horse battery staple 77", firmName: "Maple Law", countryCode: "CA" }, "10.0.0.5"));
ok("PF-5v DW2 fail: a bad email answers \"give your work email\", not the empty words", JSON.stringify(badEmail) === JSON.stringify(["email: give your work email (name@example.com)"]), badEmail);
const spaces = await errorsOf(() => door.signUp({ email: "a@maple.example.com", password: " ".repeat(14), firmName: "Maple Law", countryCode: "CA" }, "10.0.0.6"));
ok("PF-5v DW2 fail: a password of spaces keeps \"not only spaces\"", JSON.stringify(spaces) === JSON.stringify(["password: not only spaces"]), spaces);

// Part 2, DW1 pass: given a MailPort, the stand-in sends its verification email through it, once, as a platform account email.
{
  const mail = fakeMail(), id = new LocalSignUp(() => clock.now(), mail);
  const { subject } = await id.register({ email: "owner@maple.example.com", password: "correct horse battery staple 77", firmName: "Maple Law", link: (c) => `http://localhost:4400/sign-up/verify#token=t&code=${c}` });
  const m = mail.sent[0] as (typeof mail.sent)[number] & { platformAccount?: true; firmId?: string };
  const code = m?.text.match(/verification code is (\d{6})\./)?.[1];
  ok("PF-5v part 2 DW1 pass (QA-481): the verification email goes through MailPort once, to the person, transactional, with no firm (a platform account email)", mail.sent.length === 1 && m.to === "owner@maple.example.com" && m.class === "TRANSACTIONAL" && m.platformAccount === true && m.firmId === undefined && m.idempotencyKey === `signup:${subject}`, mail.sent);
  ok("PF-5v part 2 DW1 pass: the code it carries is the one the provider confirms; the password never appears in it", !!code && (await id.confirm({ subject, code })) && !m.text.includes("correct horse"), m?.text);
  // DW1 fail: without a MailPort (a unit test's stand-in) nothing is sent; the email is kept in memory only, as before.
  const quiet = new LocalSignUp(() => clock.now());
  await quiet.register({ email: "x@maple.example.com", password: "correct horse battery staple 77", firmName: "Maple Law", link: () => "l" });
  ok("PF-5v part 2 DW1 fail: a stand-in with no MailPort keeps the email in memory only", quiet.sent.length === 1);
}
// Part 2, DW3: the running app's sign-up ports give the app's MailPort to the door and to the stand-in (never fakeMail).
{
  const mail = fakeMail();
  const ports = runtimeSignUpPorts({ environment: "local", stripe: { secretKey: null, webhookSecret: null } }, { identity: "local", environment: "local", cognito: { userPoolId: null, clientId: null, mfaRequired: true }, localSecret: null }, {}, mail);
  await ports.identity.register({ email: "p@maple.example.com", password: "correct horse battery staple 77", firmName: "Maple Law", link: () => "l" });
  ok("PF-5v part 2 DW3 pass: runtimeSignUpPorts passes the given MailPort to the door and the stand-in", ports.mail === mail && mail.sent.length === 1);
  const other = fakeMail(), defaults = runtimeSignUpPorts({ environment: "local", stripe: { secretKey: null, webhookSecret: null } }, { identity: "local", environment: "local", cognito: { userPoolId: null, clientId: null, mfaRequired: true }, localSecret: null }, {});
  await defaults.identity.register({ email: "q@maple.example.com", password: "correct horse battery staple 77", firmName: "Maple Law", link: () => "l" });
  ok("PF-5v part 2 DW3 fail: with no MailPort given, the ports fall back to their own fakeMail, which is not the app's (so the feature must pass MESSAGES_MAIL, checked below)", other.sent.length === 0 && defaults.mail !== mail && (defaults.mail as ReturnType<typeof fakeMail>).sent.length === 1 && mail.sent.length === 1);
}
ok("PF-5v part 2 DW3 pass: the app's feature binds the sign-up ports to MESSAGES_MAIL (MailPort over MessagePort)", /inject:\s*\[MESSAGES_MAIL\]/.test(readFileSync(new URL("../api/src/features/platform-firms.ts", import.meta.url), "utf8")));

// SES-SENDER (R1.1): the SES-verified sender is a required setting outside local, and the SES adapter sends from it.
{
  const rand = (n: number) => randomBytes(n).toString("hex").slice(0, n), key32 = () => randomBytes(32).toString("base64");
  const SENDER = "no-reply@sample.example";
  /** A complete test/production configuration, every value made by this run (as check_pf24w_environment.ts). */
  const full = (environment: string, o: Record<string, string | undefined> = {}) => ({
    PLATFORM_ENVIRONMENT: environment, DATABASE_URL: `postgresql://sesuser:${rand(24)}@127.0.0.1:54329/sesdb`,
    PLATFORM_COGNITO_USER_POOL_ID: `ca-central-1_${rand(9)}`, PLATFORM_COGNITO_CLIENT_ID: rand(26),
    PLATFORM_STRIPE_SECRET_KEY: ["sk", "test", rand(32)].join("_"), PLATFORM_STRIPE_WEBHOOK_SECRET: ["whsec", rand(32)].join("_"),
    PLATFORM_SES_REGION: "ca-central-1", PLATFORM_SES_SENDER: SENDER, PLATFORM_BOLDSIGN_API_KEY: rand(40),
    PLATFORM_ZOOM_CLIENT_ID: rand(22), PLATFORM_ZOOM_CLIENT_SECRET: rand(32), PLATFORM_ZOOM_WEBHOOK_SECRET_TOKEN: rand(22),
    PLATFORM_SECRET_BOX_KEYS: `2:${key32()},1:${key32()}`, PLATFORM_SECRET_BOX_KEY_VERSION: "2", ...o });
  const refusal = (env: Record<string, string | undefined>) => { try { loadPlatformConfig(env); return null; } catch (e) { return e instanceof ConfigRefused ? e : null; } };
  for (const environment of ["test", "production"]) {
    const r = refusal(full(environment, { PLATFORM_SES_SENDER: undefined }));
    ok(`SES-SENDER S1 fail: PLATFORM_ENVIRONMENT=${environment} without PLATFORM_SES_SENDER stops the start-up, naming it`, !!r && r.missing.includes("PLATFORM_SES_SENDER") && r.message.includes("Missing required setting: PLATFORM_SES_SENDER."), r?.message);
    const blank = refusal(full(environment, { PLATFORM_SES_SENDER: "   " }));
    ok(`SES-SENDER S1 fail: PLATFORM_ENVIRONMENT=${environment} with a blank sender stops the start-up too`, !!blank && blank.missing.includes("PLATFORM_SES_SENDER"), blank?.message);
    ok(`SES-SENDER S1 pass: PLATFORM_ENVIRONMENT=${environment} with the sender loads it as config.ses.sender`, (() => { try { return loadPlatformConfig(full(environment)).ses.sender === SENDER; } catch { return false; } })());
  }
  for (const v of ["Expat Ready <no-reply@sample.example>", "no reply@sample.example", "nobody@", "nobody@sample", "a@b@sample.example"]) {
    const r = refusal(full("test", { PLATFORM_SES_SENDER: v }));
    ok(`SES-SENDER S2 fail: a sender that is not one bare address (${JSON.stringify(v)}) is refused by name, its value never repeated`, !!r && r.invalid.some((i) => i.name === "PLATFORM_SES_SENDER") && !r.message.includes(v), r?.message);
  }
  ok("SES-SENDER S2 pass: a local server starts without a sender (SES is never chosen there)", (() => { try { return loadPlatformConfig({ PLATFORM_ENVIRONMENT: "local" }).ses.sender === null; } catch { return false; } })());

  // The adapter the app builds from that config (platform-messages.ts → emailAdapter) sends the verify email from the sender.
  const seen: { host: string; raw: string }[] = [];
  const recorded = {
    metadata: { handlerProtocol: "http/1.1" },
    async handle(req: { hostname: string; body: string | Uint8Array }) {
      const body = JSON.parse(typeof req.body === "string" ? req.body : new TextDecoder().decode(req.body));
      seen.push({ host: req.hostname, raw: Buffer.from(body.Content.Raw.Data, "base64").toString("utf8").replace(/\r\n[ \t]+/g, " ") });
      return { response: { statusCode: 200, headers: { "content-type": "application/json" }, body: Readable.from([Buffer.from(JSON.stringify({ MessageId: `0101019a-rec-${rand(12)}-000000` }))]) } };
    },
    updateHttpClientConfig() {}, httpHandlerConfigs() { return {}; }, destroy() {},
  };
  process.env.AWS_ACCESS_KEY_ID = `AKIA${rand(16).toUpperCase()}`; process.env.AWS_SECRET_ACCESS_KEY = randomBytes(30).toString("base64");   // made by this run; the recorded handler answers
  const tokens = new UnsubscribeTokens({ current: 1, keys: new Map([[1, new Secret("PLATFORM_SECRET_BOX_KEYS v1", key32())]]) });
  const verifyMail = { outboxId: crypto.randomUUID(), firmId: null, channel: "EMAIL", class: "TRANSACTIONAL", to: "owner@maple.example.com", from: { name: "Expat Ready", address: "sample-from@expatready.example" }, replyTo: "support@expatready.example", subject: "Verify your email", text: "Your verification code is 123456.", html: "<p>Your verification code is 123456.</p>", attachments: [] };
  const config = loadPlatformConfig(full("test"));
  const ses = emailAdapter(config, { files: {} as never, tokens, publicBase: "https://app.expatready.example", requestHandler: recorded as never });
  const sent = await ses.deliver(undefined as never, verifyMail as never).then((r) => r.providerId ?? "(no provider id)", (e: Error) => e.message);
  const from = /^From: (.*)$/m.exec(seen[0]?.raw ?? "")?.[1] ?? "";
  ok("SES-SENDER S3 pass: in test, the verify email goes to SES in ca-central-1 from PLATFORM_SES_SENDER, the display name kept", ses.provider === SES_PROVIDER && sent.startsWith("ses:0101019a-rec-") && seen.length === 1 && seen[0].host === "email.ca-central-1.amazonaws.com" && from.includes(`<${SENDER}>`) && from.includes("Expat Ready"), { sent, from });
  const noSender = emailAdapter({ environment: "test", ses: { region: "ca-central-1", sender: null } }, { files: {} as never, tokens, publicBase: "x", requestHandler: recorded as never });
  const ns = await noSender.deliver(undefined as never, verifyMail as never).then(() => "sent", (e: Error) => e.message);
  ok("SES-SENDER S3 fail: an adapter built with no sender (no loader) sends nothing and says why", /no verified sender is set/.test(ns) && seen.length === 1, ns);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
