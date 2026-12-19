// TEAM-RESET-TWO-STEP (R1.5), BACKLOG PF-4bs-rst (still open): what the recorded Cognito fake shows for a two-step reset.
// Prints, counts nothing: the person's factors and the adapter's twoStep before and after resetTwoStep, for a person whose
// authenticator was verified at a first sign-in's MFA_SETUP and never activated by a preference call (enrolAtSignIn, the
// state a real staff member is in) and for one activated by a preference call (enrol). The fake drops SOFTWARE_TOKEN from
// ConfiguredUserAuthFactors when SoftwareTokenMfaSettings.Enabled is false; that is the fake's assumption, not a captured
// pool answer: the live pool may keep it (PF-4bs-2s, #6351), and then /account would read "On" after a reset.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/probe_pf4bs_rst_fake.ts
import { randomBytes } from "node:crypto";
import { fakeCognito } from "./fixtures/pf4bc-cognito/fake-cognito.ts";
const { CognitoIdentityAdmin } = await import("../api/src/platform/identity/session/provider.ts");
const { Secret } = await import("../api/src/platform/config/secret.ts");
const { aesGcmSecretBox } = await import("../api/src/platform/secret-box/aes-gcm.ts");
const box = aesGcmSecretBox({ current: 1, keys: new Map([[1, new Secret("probe ring", randomBytes(32).toString("base64"))]]) });
const POOL = "ca-central-1_ProbePool";
const fake = fakeCognito(POOL);
const admin = new CognitoIdentityAdmin({ userPoolId: POOL, clientId: "probe-client", mfaRequired: true }, { requestHandler: fake.requestHandler as never, credentials: { accessKeyId: `AKIAPROBE${randomBytes(6).toString("hex").toUpperCase()}`, secretAccessKey: randomBytes(24).toString("base64url") }, box });
for (const [how, enrol] of [["verified at first sign-in (enrolAtSignIn)", (e: string) => fake.enrolAtSignIn(e)], ["activated by a preference call (enrol)", (e: string) => fake.enrol(e)]] as const) {
  const email = `probe-${randomBytes(3).toString("hex")}@example.com`;
  const u = { staffId: email, email, subject: (await admin.createUser(email)).subject };
  enrol(email);
  const factors = async () => { const mark = fake.seen.length; await admin.twoStep(u); return fake.seen.slice(mark).map((s) => s.op).join(","); };
  const before = await admin.twoStep(u), opsBefore = await factors();
  await admin.resetTwoStep(u);
  const after = await admin.twoStep(u);
  const sent = fake.seen.filter((s) => s.op === "AdminSetUserMFAPreference").at(-1)?.body;
  console.log(`${how}: twoStep before ${before.method}, after reset ${after.method}; reset sent ${JSON.stringify(sent)}; reads ${opsBefore}`);
}
