// PF-4bp part 2 (R1.5 passkeys; concept product/screens/PF-4bp/concept.md r2.1 §5 question 1, P-934 and Lead 39's answer on
// #5293): each staff pool gets a second app client, `Passkey`, for Cognito's choice-based sign-in (USER_AUTH with
// PREFERRED_CHALLENGE WEB_AUTHN). It has a client secret, so only our server (holding the secret) can compute SECRET_HASH
// and sign anyone in with it. The public App client keeps our admin password flow and refresh, plus USER_AUTH (R1.5
// PF-4bp-stg: Cognito's passkey calls need it on the token's own client), which still asks for the password plus the app
// code or a verifying passkey. The pool's own passkey half (QA-643: MULTI_FACTOR_WITH_USER_VERIFICATION, user verification required,
// relying party the stack's domain) is part 1's pin (passkey-rp.test.ts), re-checked here on the same templates. Each rule
// has a pass on the real templates and a fail on a broken copy (poolFindings). Synth only: no AWS account, key or network;
// nothing is deployed (the real-pool proof is the founder's deploy step). Run: npm test.
import { test } from "node:test";
import assert from "node:assert/strict";
import { allStacks, buildApp } from "../lib/app.ts";
import type { Template } from "../lib/checks.ts";
import { DEFAULT_DOMAIN, NO_DOMAIN } from "../lib/service.ts";
import { poolFindings, taskDefinitions } from "../lib/service-checks.ts";

/** The context staging's deploys pass (passkey-rp.test.ts; qa/evidence/2026-12-05-R1.66-guardduty-live-proof.md, step 3). */
const STAGING_CONTEXT = { "xr:domain": "lab.expatready.com", "xr:serviceTasks": "1" };
const RP = "staging.lab.expatready.com";
const ARN = "arn:aws:acm:ca-central-1:111111111111:certificate/00000000-0000-0000-0000-000000000000";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- a synthesized template is loose JSON that the tests plant into by hand (as deploy-access.test.ts)
type P = Record<string, any>;
type R = { Type: string; Properties?: P };
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));
const of = (t: Template, type: string) => Object.entries(t.Resources ?? {}).filter(([, r]) => r.Type === type) as [string, R][];
const poolId = (t: Template, name: string) => of(t, "AWS::Cognito::UserPool").find(([, p]) => String(p.Properties!.UserPoolName).endsWith(`-${name}`) && !(name === "staff" && String(p.Properties!.UserPoolName).endsWith("own-staff")))![0];
const clientsOf = (t: Template, pool: string) => of(t, "AWS::Cognito::UserPoolClient").filter(([, c]) => c.Properties!.UserPoolId?.Ref === pool);
const passkeyOf = (t: Template, pool: string) => clientsOf(t, pool).find(([, c]) => c.Properties!.GenerateSecret === true);
const appOf = (t: Template, pool: string) => clientsOf(t, pool).find(([, c]) => c.Properties!.GenerateSecret !== true)!;
const svc = (t: Template) => (taskDefinitions(t).service![1].Properties!.ContainerDefinitions as P[])[0];
const envOf = (t: Template, n: string) => (svc(t).Environment as { Name: string; Value: unknown }[]).find((e) => e.Name === n)?.Value;
const secretOf = (t: Template, n: string) => (svc(t).Secrets as { Name: string; ValueFrom: { Ref?: string } }[]).find((e) => e.Name === n);

const stagingDomain = allStacks(buildApp({ context: STAGING_CONTEXT }).app).find((s) => s.name === "xr-staging")!.template;
const homes = allStacks(buildApp().app).filter((s) => /^xr-(staging|production)$/.test(s.name));
const domainOf = (name: string) => (name === "xr-production" ? DEFAULT_DOMAIN : `staging.${DEFAULT_DOMAIN}`);
const noDomain = allStacks(buildApp({ context: { "xr:domain": NO_DOMAIN, "xr:sesSender": "verified@sample.example", "xr:certArn": ARN } }).app).find((s) => s.name === "xr-staging")!.template;

test("PF-4bp part 2 pass: on staging's deploy context each staff pool has one Passkey client: a secret, USER_AUTH and refresh only, 15 minutes, no existence errors, no OAuth; the pool still requires user verification (QA-643)", () => {
  for (const name of ["staff", "own-staff"]) {
    const id = poolId(stagingDomain, name), pool = stagingDomain.Resources![id].Properties!;
    assert.equal(pool.WebAuthnFactorConfiguration, "MULTI_FACTOR_WITH_USER_VERIFICATION", name);
    assert.equal(pool.WebAuthnRelyingPartyID, RP, name);
    const pk = passkeyOf(stagingDomain, id)![1].Properties!;
    assert.equal(clientsOf(stagingDomain, id).length, 2, name);
    assert.equal(pk.GenerateSecret, true, name);
    assert.equal(pk.ClientName, `xr-staging-${name}-passkey`, name);
    assert.deepEqual([...pk.ExplicitAuthFlows].sort(), ["ALLOW_REFRESH_TOKEN_AUTH", "ALLOW_USER_AUTH"], name);
    assert.equal(pk.AuthSessionValidity, 15, name);
    assert.equal(pk.PreventUserExistenceErrors, "ENABLED", name);
    assert.notEqual(pk.AllowedOAuthFlowsUserPoolClient, true, name);
    // the public App client: no secret, the admin password flow, refresh and (R1.5 PF-4bp-stg) USER_AUTH, which Cognito's
    // passkey calls need on the token's own client
    const app = appOf(stagingDomain, id)[1].Properties!;
    assert.deepEqual([...app.ExplicitAuthFlows].sort(), ["ALLOW_ADMIN_USER_PASSWORD_AUTH", "ALLOW_REFRESH_TOKEN_AUTH", "ALLOW_USER_AUTH"], name);
    assert.notEqual(app.GenerateSecret, true, name);
  }
  assert.deepEqual(poolFindings(stagingDomain, "staging", RP), []);
});

test("PF-4bp part 2 pass: the service names the staff pool's Passkey client (plain id) and reads its secret only from xr/<stage>/PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET, on both home stacks", () => {
  for (const s of [{ name: "xr-staging", template: stagingDomain }, ...homes]) {
    const t = s.template, stage = s.name === "xr-production" ? "production" : "staging";
    assert.deepEqual(envOf(t, "PLATFORM_COGNITO_PASSKEY_CLIENT_ID"), { Ref: passkeyOf(t, poolId(t, "staff"))![0] }, s.name);
    const ref = secretOf(t, "PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET")!.ValueFrom.Ref!;
    assert.equal(t.Resources![ref].Properties!.Name, `xr/${stage}/PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET`, s.name);
    assert.equal(envOf(t, "PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET"), undefined, `${s.name}: never a plain value`);
    assert.deepEqual(poolFindings(t, stage, s.template === stagingDomain ? RP : domainOf(s.name)), [], s.name);
  }
});

test("PF-4bp part 2 pass: with no domain there is no relying party, so no Passkey client, no passkey setting and no secret", () => {
  for (const name of ["staff", "own-staff", "clients"]) assert.equal(passkeyOf(noDomain, poolId(noDomain, name)), undefined, name);
  assert.equal(envOf(noDomain, "PLATFORM_COGNITO_PASSKEY_CLIENT_ID"), undefined);
  assert.equal(secretOf(noDomain, "PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET"), undefined);
  assert.deepEqual(poolFindings(noDomain, "staging", NO_DOMAIN), []);
});

const broken = (edit: (t: Template, staff: string, own: string) => void) => { const t = clone(stagingDomain); edit(t, poolId(t, "staff"), poolId(t, "own-staff")); return poolFindings(t, "staging", RP).join("\n"); };

// R1.5 PF-4bp-stg (staging 10 Dec, correlationId 5574b746-5e75-4780-9d39-d918f90fa120): StartWebAuthnRegistration on the
// App client's access token answered WebAuthnNotEnabledException while that client had no USER_AUTH. Mutation line: take
// `...(passkeys(staff) ? { user: true } : {})` out of the App client in lib/service.ts and this test and the pass above fail.
test("R1.5 PF-4bp-stg fail: a staff App client without USER_AUTH on a stack with passkeys (Add a passkey refused by Cognito) is caught; the synth has it on both staff pools", () => {
  for (const name of ["staff", "own-staff"]) assert.ok(appOf(stagingDomain, poolId(stagingDomain, name))[1].Properties!.ExplicitAuthFlows.includes("ALLOW_USER_AUTH"), name);
  const f = broken((t, staff, own) => {
    for (const id of [staff, own]) { const c = appOf(t, id)[1].Properties!; c.ExplicitAuthFlows = c.ExplicitAuthFlows.filter((x: string) => x !== "ALLOW_USER_AUTH"); }
  });
  for (const id of [poolId(stagingDomain, "staff"), poolId(stagingDomain, "own-staff")]) assert.ok(f.includes(`${id}: its app client allows ["ALLOW_ADMIN_USER_PASSWORD_AUTH","ALLOW_REFRESH_TOKEN_AUTH"], not the admin password flow, refresh and USER_AUTH only`), f);
});

test("PF-4bp part 2 fail: SRP, a plain password flow or custom auth on the public App client (around our door) is still caught with USER_AUTH on", () => {
  for (const extra of ["ALLOW_USER_SRP_AUTH", "ALLOW_USER_PASSWORD_AUTH", "ALLOW_CUSTOM_AUTH"]) {
    const f = broken((t, staff) => { appOf(t, staff)[1].Properties!.ExplicitAuthFlows.push(extra); });
    assert.ok(f.includes("not the admin password flow, refresh and USER_AUTH only"), `${extra}: ${f}`);
  }
});

test("PF-4bp part 2 fail: a Passkey client that also takes a password or SRP flow, keeps a longer challenge or tells who exists is caught", () => {
  const f = broken((t, staff, own) => {
    passkeyOf(t, staff)![1].Properties!.ExplicitAuthFlows.push("ALLOW_USER_PASSWORD_AUTH");
    passkeyOf(t, own)![1].Properties!.AuthSessionValidity = 3;
    passkeyOf(t, own)![1].Properties!.PreventUserExistenceErrors = "LEGACY";
  });
  for (const w of ["not USER_AUTH and refresh only", "lasts 3 minutes, not 15", "tells whether a person exists"]) assert.ok(f.includes(w), `missing "${w}" in:\n${f}`);
});

test("PF-4bp part 2 fail: a Passkey client without a secret (anyone holding the id could compute nothing and sign in) is caught; so is a missing one", () => {
  const f = broken((t, staff, own) => { passkeyOf(t, staff)![1].Properties!.GenerateSecret = false; delete t.Resources![passkeyOf(t, own)![0]]; });
  assert.ok(f.includes("2 app clients, not its own one"), f);
  assert.ok(f.includes("0 Passkey clients, not one"), f);
});

test("PF-4bp part 2 fail: the service pointed at our own staff's Passkey client, or its secret at another secret or missing, is caught", () => {
  const f = broken((t, _staff, own) => { svc(t).Environment.find((e: P) => e.Name === "PLATFORM_COGNITO_PASSKEY_CLIENT_ID").Value = { Ref: passkeyOf(t, own)![0] }; });
  assert.ok(f.includes("not the staff pool's own Passkey client"), f);
  const g = broken((t) => { const s = secretOf(t, "PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET")!; s.ValueFrom = (svc(t).Secrets as P[]).find((x) => x.Name === "PLATFORM_STRIPE_SECRET_KEY")!.ValueFrom; });
  assert.ok(g.includes("PLATFORM_STRIPE_SECRET_KEY") && g.includes("(PF-4bp)"), g);
  const h = broken((t) => { svc(t).Secrets = (svc(t).Secrets as P[]).filter((x) => x.Name !== "PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET"); });
  assert.ok(h.includes("passkey client secret comes from []"), h);
});

test("PF-4bp part 2 fail: a Passkey client on the clients' pool, or on a no-domain stack, is caught", () => {
  const f = broken((t) => { const [id, c] = passkeyOf(t, poolId(t, "staff"))!; t.Resources![`${id}Copy`] = { ...clone(c), Properties: { ...clone(c.Properties!), UserPoolId: { Ref: poolId(t, "clients") } } }; });
  assert.ok(f.includes("a Passkey client on the clients' pool"), f);
  const t = clone(noDomain), staff = poolId(t, "staff"), [aid, app] = appOf(t, staff);
  t.Resources![`${aid}Passkey`] = { ...clone(app), Properties: { ...clone(app.Properties!), GenerateSecret: true, ExplicitAuthFlows: ["ALLOW_USER_AUTH", "ALLOW_REFRESH_TOKEN_AUTH"] } };
  assert.ok(poolFindings(t, "staging", NO_DOMAIN).join("\n").includes("Passkey client(s) with no domain"));
});

const idOf = (sec: unknown) => ((sec as { "Fn::GetAtt": string[] })["Fn::GetAtt"])[0];

test("PF-4bp part 2 fail (break M1): a client's secret read into plain template text (a setting, another name, an output) is caught", () => {
  for (const put of [
    (t: Template, sec: unknown) => { svc(t).Environment.find((e: P) => e.Name === "PLATFORM_COGNITO_PASSKEY_CLIENT_ID").Value = sec; },
    (t: Template, sec: unknown) => { svc(t).Environment.push({ Name: "XR_PK", Value: sec }); },
    (t: Template, sec: unknown) => { (t as { Outputs?: Record<string, unknown> }).Outputs = { ...((t as { Outputs?: Record<string, unknown> }).Outputs ?? {}), Leak: { Value: sec } }; },
    (t: Template, sec: unknown) => { svc(t).Environment.push({ Name: "XR_PK2", Value: { "Fn::Join": ["", [{ "Fn::GetAtt": (sec as { "Fn::GetAtt": unknown })["Fn::GetAtt"] }]] } }); },
    // re-check M1: the same read spelled through Fn::Sub, as a string and in the array form, in a setting and an Output
    (t: Template, sec: unknown) => { svc(t).Environment.push({ Name: "XR_PK3", Value: { "Fn::Sub": `\${${idOf(sec)}.ClientSecret}` } }); },
    (t: Template, sec: unknown) => { (t as { Outputs?: Record<string, unknown> }).Outputs = { LeakSub: { Value: { "Fn::Sub": [`x-\${${idOf(sec)}.ClientSecret}`, {}] } } }; },
  ]) {
    const f = broken((t, staff) => put(t, { "Fn::GetAtt": [passkeyOf(t, staff)![0], "ClientSecret"] }));
    assert.ok(f.includes("ClientSecret") && f.includes("break M1"), f);
  }
  for (const sub of ["${Other.ClientSecret}", "${AWS::Region}", "plain text"]) {   // a Sub that reads no client's secret is no finding
    const f = broken((t) => { svc(t).Environment.push({ Name: "XR_OK", Value: { "Fn::Sub": sub } }); });
    assert.ok(!f.includes("break M1"), f);
  }
  assert.ok(!poolFindings(stagingDomain, "staging", RP).some((l) => l.includes("break M1")), "the real template reads only client ids");
});

test("PF-4bp part 2 fail (break m4): the service's public client id pointed at the Passkey client is caught", () => {
  const f = broken((t, staff) => { svc(t).Environment.find((e: P) => e.Name === "PLATFORM_COGNITO_CLIENT_ID").Value = { Ref: passkeyOf(t, staff)![0] }; });
  assert.ok(f.includes("not the staff pool's App client"), f);
});
