// QA-1060 (R1.5 passkeys, BR-5; concept product/screens/PF-4bp/concept.md r2.1 §3 BR-5; qa/reports/2026-12-09-capability-
// R1.5-c3-staging.md): on a fresh server task, before any real passkey start, an unknown email's request options have the
// same keys, in the same order, and the same `rpId` and `timeout` as a staff member's real start, on both adapters (the
// door on CognitoPasskeys and the recorded fake Cognito, tests/fixtures/pf4bp-passkey; the door on LocalPasskeys). Fails
// on the main before the fix (the decoy had no rpId and timeout 300000 against Cognito's 180000). Also: after a real
// start the decoy's shape is unchanged (still the real one). The door alone, in process: the sign-in box and a stand-in
// for the sign-in door's person lookup; no database, no network, no model call, US$0.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_qa1060_passkey_decoy_shape.ts
import "reflect-metadata";
import { randomBytes, randomUUID } from "node:crypto";
import { softAuthenticator } from "./fixtures/pf4bp-passkey/authenticator.ts";
import { fakeCognitoPasskey } from "./fixtures/pf4bp-passkey/fake-cognito-passkey.ts";

for (const k of ["PLATFORM_IDENTITY", "PLATFORM_ENVIRONMENT", "PLATFORM_SAMPLE_SEED", "PLATFORM_LOCAL_SECRET"]) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";
const PD = await import("../api/src/platform/identity/session/passkey-door.ts");
const { LocalPasskeys } = await import("../api/src/platform/identity/session/passkey.ts");
const { CognitoPasskeys } = await import("../api/src/platform/identity/session/cognito-passkey.ts");
const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
const { Secret } = await import("../api/src/platform/config/secret.ts");
const { aesGcmSecretBox } = await import("../api/src/platform/secret-box/aes-gcm.ts");

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };

const POOL = "ca-central-1_Qa1060Example", CLIENT = "qa1060passkeyclient000000", MADE_UP_KEY = "qa1060-made-up-client-key-0000000000000000000000000";
const RP = "staging.lab.expatready.com", ORIGIN = "https://app.staging.lab.expatready.com", LOCAL = "http://localhost:4472";
const KEYS = { accessKeyId: "AKIDEXAMPLEQA1060", secretAccessKey: "made-up-secret-key-for-recorded-answers" };
const box = aesGcmSecretBox({ current: 1, keys: new Map([[1, new Secret("test ring", randomBytes(32).toString("base64"))]]) });
const clock = new (class extends PlatformClock { override now() { return Date.now(); } })();
type Options = Record<string, unknown>;
type Port = ConstructorParameters<typeof PD.PasskeyDoor>[0];

/** A fresh door (a new server task: no real start yet) whose sign-in lookup knows only `staff`. */
const freshDoor = (port: Port, staff: Map<string, unknown>) =>
  new PD.PasskeyDoor(port, box, null as never, clock, null as never, { person: async (email: string) => staff.get(email) ?? null } as never, randomBytes(32));
let hop = 0;
const start = async (d: InstanceType<typeof PD.PasskeyDoor>, email: string) => (await d.start({ email }, `203.0.113.${++hop}`)) as { attempt: string; options: Options };
const shapeOf = (o: Options) => ({ keys: Object.keys(o), rpId: o.rpId, timeout: o.timeout, userVerification: o.userVerification });
const same = (a: Options, b: Options) => JSON.stringify(shapeOf(a)) === JSON.stringify(shapeOf(b));

async function adapter(name: string, port: Port, staffMember: () => Promise<{ email: string; person: unknown }>, rpId: string) {
  const { email, person } = await staffMember(), staff = new Map([[email, person]]);
  const unknown = `nobody-${randomUUID().slice(0, 8)}@example.test`;
  // Two fresh tasks: on one the first call is an unknown email, on the other a real start.
  const decoyFirst = await start(freshDoor(port, staff), unknown);
  const real = await start(freshDoor(port, staff), email);
  const allowed = (o: Options) => Array.isArray(o.allowCredentials) && o.allowCredentials.length > 0;
  ok(`QA-1060 (${name}): a real start answers with rpId ${rpId} and its credentials (the comparison's own ground)`, real.options.rpId === rpId && allowed(real.options), shapeOf(real.options));
  ok(`QA-1060 BR-5 fail→pass (${name}): on a fresh server with no real start, an unknown email's options have the same keys, in the same order, and the same rpId and timeout as a staff member's`,
    same(decoyFirst.options, real.options) && allowed(decoyFirst.options), { decoy: shapeOf(decoyFirst.options), real: shapeOf(real.options) });
  ok(`QA-1060 BR-5 (${name}): the decoy's challenge is fresh and as long as a real one; the sealed attempts are the same length`,
    typeof decoyFirst.options.challenge === "string" && (decoyFirst.options.challenge as string).length === (real.options.challenge as string).length
    && decoyFirst.options.challenge !== real.options.challenge && decoyFirst.attempt.length === real.attempt.length,
    { decoy: (decoyFirst.options.challenge as string)?.length, real: (real.options.challenge as string)?.length });
  // After a real start on the same task, the decoy still has the real shape (unchanged behaviour), and the same ids.
  const d = freshDoor(port, staff), before = await start(d, unknown);
  await start(d, email);
  const after = await start(d, unknown);
  ok(`QA-1060 (${name}): after a real start on the same task the decoy's shape is unchanged (the real one) and its credential ids are the same`,
    same(after.options, real.options) && same(before.options, after.options) && JSON.stringify(before.options.allowCredentials) === JSON.stringify(after.options.allowCredentials),
    { before: shapeOf(before.options), after: shapeOf(after.options) });
}

async function main() {
  // ------------------------------------------------------------------ Cognito (the recorded fake)
  const fake = fakeCognitoPasskey(POOL, CLIENT, MADE_UP_KEY, RP);
  const cognito = new CognitoPasskeys({ userPoolId: POOL, passkeyClientId: CLIENT, passkeyClientSecret: new Secret("PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET", MADE_UP_KEY), relyingPartyId: RP },
    { requestHandler: fake.requestHandler as never, credentials: KEYS });
  await adapter("Cognito", cognito, async () => {
    const staffId = randomUUID(), email = `${staffId.slice(0, 8)}@example.test`, u = fake.add(email), owner = { staffId, token: u.token };
    const { options } = await cognito.registerStart(owner);
    await cognito.registerFinish(owner, softAuthenticator(ORIGIN).create(options));
    await cognito.mfa(owner, true);
    return { email, person: { staffId, firmId: randomUUID(), firmKey: "sample-firm", active: true, locked: false } };
  }, RP);
  // PF-4bp-stg2 break M1: with no USERNAME in Cognito's challenge (staging's shape, the fake's default) the email is sealed
  // in the attempt; a non-ASCII or a long email must not make a real attempt longer than a decoy (BR-5).
  for (const email of ["josé.garcía.müller@example.test", "顧客サービス担当者さん@例え.テスト", `${"a".repeat(64)}@${("b".repeat(60) + ".").repeat(3)}test`]) {
    const staffId = randomUUID(), u = fake.add(email), owner = { staffId, token: u.token };
    const { options } = await cognito.registerStart(owner);
    await cognito.registerFinish(owner, softAuthenticator(ORIGIN).create(options));
    await cognito.mfa(owner, true);
    const d = freshDoor(cognito, new Map([[email, { staffId, firmId: randomUUID(), firmKey: "sample-firm", active: true, locked: false }]]));
    const real = await start(d, email), decoy = await start(d, `nobody-${randomUUID().slice(0, 8)}@example.test`);
    ok(`PF-4bp-stg2 break M1 fail→pass: a staff email of ${Buffer.byteLength(email)} bytes (${email.length} characters) seals an attempt as long as a decoy's`,
      Array.isArray(real.options.allowCredentials) && (real.options.allowCredentials as unknown[]).length > 0 && real.attempt.length === decoy.attempt.length, { real: real.attempt.length, decoy: decoy.attempt.length });
  }
  const bare = new CognitoPasskeys({ userPoolId: POOL, passkeyClientId: CLIENT, passkeyClientSecret: new Secret("X", MADE_UP_KEY) }, { requestHandler: fake.requestHandler as never, credentials: KEYS });
  ok("QA-1060 (Cognito): with no relying party configured the decoy has no rpId (never a guessed one)", !("rpId" in bare.decoyOptions()), bare.decoyOptions());
  ok("QA-1060 (Cognito): decoyOptions asks Cognito nothing", (() => { const n = fake.seen.length; cognito.decoyOptions(); return fake.seen.length === n; })());

  // ------------------------------------------------------------------ the local stand-in
  const local = new LocalPasskeys(LOCAL, () => Date.now());
  await adapter("LocalPasskeys", local, async () => {
    const staffId = randomUUID(), email = `${staffId.slice(0, 8)}@example.test`, owner = { staffId, token: "local-token" };
    const { options } = await local.registerStart(owner);
    await local.registerFinish(owner, softAuthenticator(LOCAL).create(options));
    await local.mfa(owner, true);
    return { email, person: { staffId, firmId: randomUUID(), firmKey: "sample-firm", active: true, locked: false } };
  }, "localhost");

  // ------------------------------------------------------------------ PF-4bp-stg2 (step 0): the door's own 502
  // A provider Session too long to seal is the door's 502 with the port's words; it now logs the lengths (never a value),
  // so a staging 502 tells this path from the port's.
  {
    const longSession = "S".repeat(4500), uname = `pool-user-${randomUUID()}`;
    const stub = { via: "cognito", ready: true, decoyOptions: () => ({ challenge: "" }), start: async () => ({ ok: true, session: longSession, username: uname, options: { challenge: "c2FtcGxl" } }) } as unknown as Port;
    const person = { staffId: randomUUID(), firmId: randomUUID(), firmKey: "sample-firm", active: true, locked: false };
    const warned: string[] = [], warn = console.warn; console.warn = (...a: unknown[]) => { warned.push(a.join(" ")); };
    let st = 0;
    try { await start(freshDoor(stub, new Map([["long@example.test", person]])), "long@example.test"); } catch (e) { st = (e as { getStatus?: () => number }).getStatus?.() ?? -1; } finally { console.warn = warn; }
    const said = warned.join("\n");
    ok("PF-4bp-stg2 (step 0): a Session too long to seal is a 502 whose log line names the lengths (Session 4500 chars), never the session or username",
      st === 502 && /passkeys: the sealed attempt is too long \(\d+ > 4600; real, Session 4500 chars, username \d+\)/.test(said) && !said.includes(longSession) && !said.includes(uname), { st, said });
  }

  // ------------------------------------------------------------------ the server's own wiring (review r1 I1)
  // A server configured as a domain stack's is (Cognito, the Passkey client, PLATFORM_ADDRESS_SUFFIX = the stack's domain,
  // which is the pool's relying party: deploy/cdk/lib/service.ts) builds a Cognito port whose decoy names that rpId.
  Object.assign(process.env, { PLATFORM_IDENTITY: "cognito", PLATFORM_COGNITO_USER_POOL_ID: POOL, PLATFORM_COGNITO_CLIENT_ID: "qa1060appclient0000000000",
    PLATFORM_COGNITO_PASSKEY_CLIENT_ID: CLIENT, PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET: MADE_UP_KEY, PLATFORM_ADDRESS_SUFFIX: RP });
  const { passkeysFrom } = await import("../api/src/features/platform-staff-read.ts");
  const wired = passkeysFrom(clock);
  ok("QA-1060 (server wiring): with PLATFORM_ADDRESS_SUFFIX set, the server's Cognito port's decoy names it as rpId, with Cognito's timeout",
    wired.via === "cognito" && wired.decoyOptions().rpId === RP && wired.decoyOptions().timeout === 180_000, wired.decoyOptions());

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
