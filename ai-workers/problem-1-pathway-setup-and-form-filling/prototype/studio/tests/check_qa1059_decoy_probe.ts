// QA-1059 (R1.5 passkeys, BR-5 on the real pool; PF-4bp part 4's staging proof): the staging walk's decoy probe
// (tests/lib/passkey-decoy-probe.ts) tested before it runs against staging. (1) In process, the door on the recorded fake
// Cognito (tests/fixtures/pf4bp-passkey) answers one real start and 4 unknown emails: the probe passes every line.
// The walk's order: 2 decoys before the first real start (they show the port's own decoyOptions), then real, 2 decoys,
// real, real. (2) Mutations, each one line FAIL (12): the port's decoyOptions with timeout 300000; a decoy without rpId,
// with the stand-in's timeout, with keys in another order, with allowCredentials items missing a key a real start has
// (Cognito's transports), empty, a challenge of another length, a repeated challenge, a decoy 400 ms slower, fewer than 4
// decoys, a decoy answered 429, no real start. (3) The record line never holds the challenge or a credential id.
// No database, no network, no model call, US$0.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_qa1059_decoy_probe.ts
import "reflect-metadata";
import { randomBytes, randomUUID } from "node:crypto";
import { softAuthenticator } from "./fixtures/pf4bp-passkey/authenticator.ts";
import { fakeCognitoPasskey } from "./fixtures/pf4bp-passkey/fake-cognito-passkey.ts";
import { compareDecoys, realShape, type Start } from "./lib/passkey-decoy-probe.ts";

for (const k of ["PLATFORM_IDENTITY", "PLATFORM_ENVIRONMENT", "PLATFORM_SAMPLE_SEED", "PLATFORM_LOCAL_SECRET"]) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";
const PD = await import("../api/src/platform/identity/session/passkey-door.ts");
const { CognitoPasskeys } = await import("../api/src/platform/identity/session/cognito-passkey.ts");
const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
const { Secret } = await import("../api/src/platform/config/secret.ts");
const { aesGcmSecretBox } = await import("../api/src/platform/secret-box/aes-gcm.ts");

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };

const POOL = "ca-central-1_Qa1059Example", CLIENT = "qa1059passkeyclient000000", MADE_UP_KEY = "qa1059-made-up-client-key-0000000000000000000000000";
const RP = "staging.lab.expatready.com", ORIGIN = "https://app.staging.lab.expatready.com";
const KEYS = { accessKeyId: "AKIDEXAMPLEQA1059", secretAccessKey: "made-up-secret-key-for-recorded-answers" };
const box = aesGcmSecretBox({ current: 1, keys: new Map([[1, new Secret("test ring", randomBytes(32).toString("base64"))]]) });
const clock = new (class extends PlatformClock { override now() { return Date.now(); } })();
type Options = Record<string, unknown>;

async function main() {
  // ------------------------------------------------------------------ (1) the door on the recorded fake Cognito
  const fake = fakeCognitoPasskey(POOL, CLIENT, MADE_UP_KEY, RP);
  const cognito = new CognitoPasskeys({ userPoolId: POOL, passkeyClientId: CLIENT, passkeyClientSecret: new Secret("PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET", MADE_UP_KEY), relyingPartyId: RP },
    { requestHandler: fake.requestHandler as never, credentials: KEYS });
  const staffId = randomUUID(), email = `${staffId.slice(0, 8)}@example.test`, u = fake.add(email), owner = { staffId, token: u.token };
  const { options } = await cognito.registerStart(owner);
  await cognito.registerFinish(owner, softAuthenticator(ORIGIN).create(options));
  await cognito.mfa(owner, true);
  const person = { staffId, firmId: randomUUID(), firmKey: "sample-firm", active: true, locked: false };
  // The walk's order (review r1 I1): 2 decoys before the first real start, then real, 2 decoys, real, real; on a fresh door
  // (a new server task), so the first two show the port's own decoyOptions, the rest a real start's copied shape.
  const walkOrder = async (port: typeof cognito) => {
    const door = new PD.PasskeyDoor(port, box, null as never, clock, null as never, { person: async (e: string) => (e === email ? person : null) } as never, randomBytes(32));
    let hop = 0;
    const ask = async (e: string): Promise<Start> => { const t = performance.now(); const a = (await door.start({ email: e }, `198.51.100.${++hop}`)) as { options: Options }; return { status: 200, ms: performance.now() - t, options: a.options }; };
    const real: Start[] = [], decoys: Start[] = [];
    for (const kind of ["decoy", "decoy", "real", "decoy", "decoy", "real", "real"]) if (kind === "real") real.push(await ask(email)); else decoys.push(await ask(`qa1059-decoy-${randomUUID().slice(0, 8)}@example.test`));
    return { real, decoys, all: compareDecoys(real, decoys), cold: compareDecoys(real, decoys.slice(0, 2), 2).filter((f) => !f.line.startsWith("answer time")) };
  };
  const { real, all, cold } = await walkOrder(cognito);
  ok("QA-1059 (door on the recorded fake Cognito, the walk's order): 4 unknown emails and 3 real starts, every probe line passes", all.length === 4 && all.every((f) => f.ok), all);
  ok("QA-1059 (the walk's order): the 2 decoys asked before any real start pass their own lines", cold.length === 3 && cold.every((f) => f.ok), cold);
  // Review r1 I1's mutation: the port's own decoyOptions with the stand-in's timeout (QA-1060's bug): the walk's order sees it.
  const wrong = Object.assign(Object.create(Object.getPrototypeOf(cognito)), cognito, { decoyOptions: () => ({ ...cognito.decoyOptions(), timeout: 300000 }) }) as typeof cognito;
  const m = await walkOrder(wrong);
  ok("QA-1059 mutation: the port's decoyOptions with timeout 300000 (before any real start) → a failing line in the walk's order", [...m.all, ...m.cold].some((f) => !f.ok && /timeout 300000/.test(f.line)), [...m.all, ...m.cold]);
  const rec = realShape(real[0].options);
  ok("QA-1059: the record line names keys, rpId and timeout (180000) and holds no challenge and no credential id",
    rec.includes(`rpId "${RP}"`) && rec.includes("timeout 180000") && !rec.includes(String((real[0].options as Options).challenge))
    && !((real[0].options as Options).allowCredentials as { id: string }[]).some((c) => rec.includes(c.id)), rec);

  // ------------------------------------------------------------------ (2) mutations: each must fail one line
  const R: Options = { challenge: "a".repeat(43), rpId: RP, timeout: 180000, userVerification: "required", allowCredentials: [{ type: "public-key", id: "b".repeat(22), transports: ["internal"] }] };
  const D = (o: Partial<Options> = {}, drop: string[] = []): Options => { const x: Options = { challenge: randomBytes(32).toString("base64url"), rpId: RP, timeout: 180000, userVerification: "required", allowCredentials: [{ type: "public-key", id: "c".repeat(22), transports: ["internal"] }], ...o }; for (const k of drop) delete x[k]; return x; };
  const st = (o: Options, ms = 300): Start => ({ status: 200, ms, options: o });
  const four = (f: () => Options, ms = 300) => [st(f(), ms), st(f(), ms), st(f(), ms), st(f(), ms)];
  const failsOn = (name: string, real: Start[], decoys: Start[], want: RegExp) => {
    const r = compareDecoys(real, decoys), bad = r.filter((x) => !x.ok);
    ok(`QA-1059 mutation: ${name} → a failing line`, bad.length >= 1 && bad.some((x) => want.test(x.line)), r);
  };
  ok("QA-1059 control: 4 decoys shaped as the real start pass every line", compareDecoys([st(R)], four(() => D())).every((x) => x.ok), compareDecoys([st(R)], four(() => D())));
  failsOn("a decoy without rpId (QA-1060 before #6213)", [st(R)], four(() => D({}, ["rpId"])), /keys \[|rpId/);
  failsOn("the stand-in's timeout 300000", [st(R)], four(() => D({ timeout: 300000 })), /timeout 300000/);
  failsOn("keys in another order", [st(R)], four(() => { const d = D(); return { rpId: d.rpId, challenge: d.challenge, timeout: d.timeout, userVerification: d.userVerification, allowCredentials: d.allowCredentials }; }), /keys \[/);
  failsOn("allowCredentials items without the real start's transports", [st(R)], four(() => D({ allowCredentials: [{ type: "public-key", id: "d".repeat(22) }] })), /items with keys/);
  failsOn("an empty allowCredentials", [st(R)], four(() => D({ allowCredentials: [] })), /allowCredentials empty/);
  failsOn("a challenge of another length", [st(R)], four(() => D({ challenge: "e".repeat(20) })), /challenge not base64url/);
  { const same = D(); failsOn("one challenge repeated", [st(R)], four(() => ({ ...D(), challenge: same.challenge })), /fresh/); }
  failsOn("decoys 400 ms slower", [st(R, 300)], four(() => D(), 700), /answer time/);
  failsOn("3 decoys only", [st(R)], four(() => D()).slice(0, 3), /unknown email/);
  failsOn("a decoy answered 429", [st(R)], [...four(() => D()).slice(0, 3), { status: 429, ms: 300, options: {} }], /answered 429/);
  failsOn("no real start answered 200", [{ status: 503, ms: 10, options: {} }], four(() => D()), /no real start/);

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
