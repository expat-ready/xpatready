// PF-4bs-2s (R1.5; Desk 22's staging walk, 10 Dec 12:4x IST): My account › Profile said "Two-step sign-in: Not set up yet."
// for a staff member who signs in with an authenticator code on Cognito. The pool's state, read by CognitoIdentityAdmin
// (provider.ts twoStep) on the recorded fake Cognito (tests/fixtures/pf4bc-cognito), through GET me/account's own reader
// (StaffReads.myAccount: our row from a stub database, the two-step state from the pool) and the page's words
// (web/src/modules/platform/account/two-step-words.ts). A person who set the app up at their first sign-in (MFA_SETUP:
// verified, never activated by a preference call) is the staging case. Each rule with a pass and a fail.
// Mutation: read only UserMFASettingList (drop the ConfiguredUserAuthFactors SOFTWARE_TOKEN test) → the first pass fails.
// No AWS account, no network, no database, no model call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf4bs_2s_account_two_step.ts
import "reflect-metadata";
import { randomBytes } from "node:crypto";
import { fakeCognito } from "./fixtures/pf4bc-cognito/fake-cognito.ts";
import { twoStepWords } from "../web/src/modules/platform/account/two-step-words.ts";

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };

const { CognitoIdentityAdmin, LocalIdentityAdmin } = await import("../api/src/platform/identity/session/provider.ts");
const { StaffReads } = await import("../api/src/platform/staff-read/service.ts");
const { Secret } = await import("../api/src/platform/config/secret.ts");
const { aesGcmSecretBox } = await import("../api/src/platform/secret-box/aes-gcm.ts");
const box = aesGcmSecretBox({ current: 1, keys: new Map([[1, new Secret("pf4bs-2s test ring", randomBytes(32).toString("base64"))]]) });
const POOL = "ca-central-1_Pf4bs2sPool";
const fake = fakeCognito(POOL);
const admin = new CognitoIdentityAdmin({ userPoolId: POOL, clientId: "pf4bs-2s-client", mfaRequired: true },
  { now: () => Date.now(), requestHandler: fake.requestHandler as never, credentials: { accessKeyId: `AKIAPF4BS2S${randomBytes(5).toString("hex").toUpperCase()}`, secretAccessKey: `pf4bs-2s-${randomBytes(24).toString("base64url")}` }, box });

const FIRM = "11111111-1111-4111-8111-111111111111";
const people = new Map<string, { id: string; displayName: string; email: string; identitySubject: string | null; credential: null }>();
async function person(email: string, how: "sign-in set-up" | "activated" | "none" | "passkey") {
  const { subject } = await admin.createUser(email);
  if (how === "sign-in set-up") fake.enrolAtSignIn(email);
  else if (how === "activated") fake.enrol(email);
  else if (how === "passkey") fake.enrol(email, "passkey");
  const id = `00000000-0000-4000-8000-${String(people.size + 1).padStart(12, "0")}`;
  people.set(id, { id, displayName: email, email, identitySubject: subject, credential: null });
  return id;
}
// GET me/account's reader, with our staff row from a stub database (the firm filter checked) and the pool's two-step state.
const db = { platformStaff: { findFirst: async (q: { where: { firmId: string; id: string } }) => (q.where.firmId === FIRM ? people.get(q.where.id) ?? null : null) } };
const reads = new StaffReads(db as never, admin, {} as never);
const account = async (staffId: string) => (await reads.myAccount({ staffId, firmId: FIRM, firmKey: "sample-firm", roles: ["CASE_OFFICER"], keys: [], duties: [], authTime: 0, via: "cognito" } as never)) as { twoStep: { method: string | null } | null; twoStepRequired: boolean };

const signInSetUp = await person(`pf4bs2s-app-${process.pid}@example.com`, "sign-in set-up");
const activated = await person(`pf4bs2s-pref-${process.pid}@example.com`, "activated");
const nothing = await person(`pf4bs2s-none-${process.pid}@example.com`, "none");
const withPasskey = await person(`pf4bs2s-pk-${process.pid}@example.com`, "passkey");

const a = await account(signInSetUp);
const factors = fake.seen.filter((x) => x.op === "AdminGetUserAuthFactors").at(-1);
ok("R1.5 PF-4bs-2s pass: a user who set up the authenticator app at sign-in (the pool lists SOFTWARE_TOKEN; nothing activated) sees \"Two-step sign-in: On (authenticator app)\", read from the pool",
  a.twoStep?.method === "TOTP" && twoStepWords(a.twoStep) === "On (authenticator app)" && a.twoStepRequired && factors?.body.UserPoolId === POOL, { a, factors: factors?.body });
const b = await account(activated);
ok("R1.5 PF-4bs-2s pass: a user whose app is also activated (UserMFASettingList SOFTWARE_TOKEN_MFA) sees the same words", b.twoStep?.method === "TOTP" && twoStepWords(b.twoStep) === "On (authenticator app)", b);
const c = await account(nothing);
ok("R1.5 PF-4bs-2s fail: a user without an authenticator app in the pool sees \"Not set up yet.\"", c.twoStep?.method === null && twoStepWords(c.twoStep) === "Not set up yet.", c);
const d = await account(withPasskey);
ok("R1.5 PF-4bs-2s (kept): a user with the app and a passkey reads PASSKEY, \"On (Passkey)\" (the words as before)", d.twoStep?.method === "PASSKEY" && twoStepWords(d.twoStep) === "On (Passkey)", d);
await admin.resetTwoStep({ staffId: signInSetUp, subject: people.get(signInSetUp)!.identitySubject, email: people.get(signInSetUp)!.email });
const r = await account(signInSetUp);
ok("R1.5 PF-4bs-2s fail: after a two-step reset (AdminSetUserMFAPreference off) the same user reads \"Not set up yet.\" (the fake drops SOFTWARE_TOKEN; unverified on a live pool)", r.twoStep?.method === null && twoStepWords(r.twoStep) === "Not set up yet.", r);
fake.failNext({ status: 400, type: "TooManyRequestsException", message: "Rate exceeded" }); fake.failNext({ status: 400, type: "TooManyRequestsException", message: "Rate exceeded" });
const busy = await account(activated);
ok("R1.5 PF-4bs-2s fail: the pool not answering reads unknown, never \"Not set up yet.\"", busy.twoStep === null && twoStepWords(busy.twoStep) === "Could not be read from the sign-in provider. Try again later.", busy);
// The local stand-in is not this row's: its own answer is unchanged (set up unless reset).
const local = new LocalIdentityAdmin(() => Date.now());
ok("R1.5 PF-4bs-2s (kept): the local stand-in still reads its own record (TOTP)", (await local.twoStep({ staffId: "x", subject: null, email: "x@example.com" })).method === "TOTP");

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
