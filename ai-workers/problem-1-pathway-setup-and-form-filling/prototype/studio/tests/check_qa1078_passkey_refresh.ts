// QA-1078 (R1.5; qa capability R1.5 on #6509, Lead 4): on staging a passkey sign-in's session is lost on a full page load.
// A full load keeps no token in the page (AG1-D20 (6)) and asks POST /api/platform/session/refresh, which for a passkey
// session refreshes through the Passkey client (cognito-passkey.ts refresh). This check walks that path on the adapter,
// against the recorded fake (tests/fixtures/pf4bp-passkey) told to answer as staging's pool did:
//   a Cognito passkey sign-in (start, the passkey, finish), then the refresh a page load makes, with what the sign-in
//   handed the refresh cookie (finish's `username` and refresh token): a fresh access token for the same person.
// --cognito <answer> picks how the fake answers (each answer from AWS's own words, never assumed):
//   fake        today's fake: the pool username is the sub.
//   username    the person's pool username is not their sub; a refresh's SECRET_HASH takes the sub (AWS, "Computing secret
//               hash values", https://docs.aws.amazon.com/cognito/latest/developerguide/signing-up-users-in-your-app.html,
//               read 12 Dec 2026: "When your user pool doesn't have username as a sign-in attribute, set the secret hash
//               username value from the user's sub claim"; the staff pool signs in by email only, deploy/cdk/lib/service.ts).
// CloudTrail on #6520 (8 of 8 REFRESH_TOKEN_AUTH ok) ruled this cause out on staging: `--cognito username` is expected to
// fail (it shows the AWS rule, not a staging fault); `--cognito fake` must pass. No network, no database,
// no model call, US$0.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_qa1078_passkey_refresh.ts [--cognito fake|username]
import "reflect-metadata";
import { randomBytes } from "node:crypto";
import { softAuthenticator } from "./fixtures/pf4bp-passkey/authenticator.ts";
import { fakeCognitoPasskey } from "./fixtures/pf4bp-passkey/fake-cognito-passkey.ts";

const i = process.argv.indexOf("--cognito"), ANSWER = i > 0 ? process.argv[i + 1] : "fake";
if (!["fake", "username"].includes(String(ANSWER))) { console.error("usage: check_qa1078_passkey_refresh.ts [--cognito fake|username]"); process.exit(2); }
const { CognitoPasskeys } = await import("../api/src/platform/identity/session/cognito-passkey.ts");
const { Secret } = await import("../api/src/platform/config/secret.ts");

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 300)}` : ""}`); };

const POOL = "ca-central-1_Qa1078Example", CLIENT = "qa1078passkeyclient000000", KEY = "qa1078-made-up-client-key-00000000000000000000000";
const RP = "staging.lab.expatready.com", ORIGIN = "https://app.staging.lab.expatready.com";
const fake = fakeCognitoPasskey(POOL, CLIENT, KEY, RP);
const cog = new CognitoPasskeys({ userPoolId: POOL, passkeyClientId: CLIENT, passkeyClientSecret: new Secret("PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET", KEY), relyingPartyId: RP },
  { requestHandler: fake.requestHandler as never, credentials: { accessKeyId: "AKIDEXAMPLEQA1078", secretAccessKey: "made-up-secret-key-for-recorded-answers" } });

const email = `qa1078.${randomBytes(3).toString("hex")}@example.com`, u = fake.add(email), a = softAuthenticator(ORIGIN);
if (ANSWER === "username") fake.poolUsername(email, `pool-user-${randomBytes(4).toString("hex")}`);
// the person adds a passkey with their own access token, then signs out and signs in with it
const { options } = await cog.registerStart({ token: u.token } as never);
const added = await cog.registerFinish({ token: u.token } as never, a.create(options));
await cog.mfa({ token: u.token } as never, true);   // passkey MFA on, as the door's settle does (else the pool asks for the app code)
const person = { staffId: "00000000-0000-4000-8000-000000001078", firmId: "f", firmKey: "sample-firm", active: true, locked: false } as never;
const s = await cog.start(email, person);
const f = s.ok ? await cog.finish({ session: s.session, username: s.username }, a.get(s.options)) : { ok: false as const };
ok(`QA-1078 (${ANSWER}): a Cognito passkey sign-in gives an access token and a refresh token for the cookie`, added.ok && f.ok && !!f.token && !!f.refreshToken, { added, f: f.ok ? { ...f, token: "…", refreshToken: f.refreshToken ? "…" : null } : f });

// the page load: the refresh the cookie holds, through the Passkey client, with what finish handed the cookie
const seen = fake.seen.length;
const r = f.ok && f.refreshToken ? await cog.refresh(f.username, f.refreshToken) : { ok: false as const };
const asked = fake.seen.slice(seen).find((x) => x.op === "AdminInitiateAuth")?.body;
ok(`QA-1078 (${ANSWER}): the page load's refresh answers a fresh access token (REFRESH_TOKEN_AUTH on the Passkey client), so the page stays signed in`,
  r.ok && typeof r.token === "string" && asked?.AuthFlow === "REFRESH_TOKEN_AUTH" && asked?.ClientId === CLIENT, { r: r.ok ? "ok" : r, flow: asked?.AuthFlow });
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
