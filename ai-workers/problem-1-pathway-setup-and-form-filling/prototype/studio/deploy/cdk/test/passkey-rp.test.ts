// PF-4bp part 1 (R1.5 passkeys; concept product/screens/PF-4bp/concept.md §4): no-domain staging, the mode staging runs in
// (served at https://app.staging.lab.expatready.com), takes `-c xr:passkeyRp=<host>`, and its two staff pools then accept a
// passkey with user verification as both steps, the relying party that host; without it nothing changes (password plus
// app only). Refused: a near-miss host, the value with a domain, in edge mode, on production. The clients' pool, the app
// clients' flows (the admin password flow and refresh only, PF-4bs) and production stay as they are. Synth only: no AWS
// account, key or network. Run: npm test.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Stack } from "aws-cdk-lib";
import { allStacks, buildApp } from "../lib/app.ts";
import { REGION_ALLOW, bypassFindings, regionFindings, resourcePolicyFindings, typeFindings, type SynthStack, type Template } from "../lib/checks.ts";
import { AppService, NO_DOMAIN } from "../lib/service.ts";
import { exposureFindings, imageFindings, listenerFindings, loaderSettings, logFindings, noDomainFindings, poolFindings, roleFindings, secretReadFindings, spreadFindings, taskSettingFindings } from "../lib/service-checks.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const SETTINGS = loaderSettings(readFileSync(join(HERE, "..", "..", "..", "api", "src", "platform", "config", "settings.ts"), "utf8"));
const ARN = "arn:aws:acm:ca-central-1:123456789012:certificate/0f1e2d3c-4b5a-6978-8a9b-0c1d2e3f4a5b";
const RP = "app.staging.lab.expatready.com";
const PL = "pl-38a64351";
const build = (extra: Record<string, unknown> = {}) => allStacks(buildApp({ context: { "xr:domain": NO_DOMAIN, "xr:certArn": ARN, ...extra } }).app);
const home = (all: SynthStack[], name: string) => all.find((s) => s.name === name)!.template;
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));
type Props = { [k: string]: unknown; UserPoolName?: string; UserPoolId?: { Ref?: string }; ExplicitAuthFlows?: string[]; Policies?: { SignInPolicy?: { AllowedFirstAuthFactors?: string[] } } };
type R = { Type: string; Properties?: Props };
const of = (t: Template, type: string) => Object.entries(t.Resources ?? {}).filter(([, r]) => r.Type === type) as [string, R][];
const poolOf = (t: Template, name: string) => of(t, "AWS::Cognito::UserPool").find(([, p]) => p.Properties!.UserPoolName === name)!;

const withRp = build({ "xr:passkeyRp": RP }), without = build();
const staging = home(withRp, "xr-staging");

test("PF-4bp part 1 pass: with xr:passkeyRp both no-domain staff pools take a passkey with user verification as both steps, relying party that host", () => {
  for (const name of ["xr-staging-staff", "xr-staging-own-staff"]) {
    const P = poolOf(staging, name)[1].Properties!;
    assert.deepEqual(P.Policies?.SignInPolicy?.AllowedFirstAuthFactors, ["PASSWORD", "WEB_AUTHN"], name);
    assert.equal(P.WebAuthnRelyingPartyID, RP, name);
    assert.equal(P.WebAuthnUserVerification, "required", name);
    assert.equal(P.WebAuthnFactorConfiguration, "MULTI_FACTOR_WITH_USER_VERIFICATION", name);
    assert.equal(P.UserPoolTier, "ESSENTIALS", name);
  }
  assert.deepEqual(poolFindings(staging, "staging", RP), []);
  // the clients' pool is PF-4p's: no factors, no passkey setting
  const C = poolOf(staging, "xr-staging-clients")[1].Properties!;
  assert.equal(C.Policies?.SignInPolicy, undefined);
  assert.deepEqual(Object.keys(C).filter((k) => k.startsWith("WebAuthn")), []);
});

test("PF-4bp part 1 pass: the app clients do not move (PF-4bs: the admin password flow and refresh only; USER_AUTH waits for part 2's decision)", () => {
  for (const name of ["xr-staging-staff", "xr-staging-own-staff"]) {
    const [id] = poolOf(staging, name);
    const c = of(staging, "AWS::Cognito::UserPoolClient").find(([, x]) => x.Properties!.UserPoolId?.Ref === id)![1].Properties!;
    assert.deepEqual([...(c.ExplicitAuthFlows ?? [])].sort(), ["ALLOW_ADMIN_USER_PASSWORD_AUTH", "ALLOW_REFRESH_TOKEN_AUTH"], name);
  }
});

test("PF-4bp part 1 pass: only the staff pools change: without xr:passkeyRp, and in production, every template is as before", () => {
  // the no-domain stack with the value differs from the one without it only in the two staff pools' properties
  const a = clone(home(without, "xr-staging")), b = clone(staging);
  for (const name of ["xr-staging-staff", "xr-staging-own-staff"]) { delete a.Resources![poolOf(a, name)[0]]; delete b.Resources![poolOf(b, name)[0]]; }
  assert.deepEqual(b, a);
  assert.deepEqual(home(withRp, "xr-production"), home(without, "xr-production"));
  assert.deepEqual(poolFindings(home(without, "xr-staging"), "staging", NO_DOMAIN), []); // no value: passkeys stay off
});

test("PF-4bp part 1 pass: every estate guard still passes on no-domain staging with passkeys on", () => {
  assert.deepEqual([...regionFindings(withRp, REGION_ALLOW), ...bypassFindings(withRp), ...resourcePolicyFindings(withRp), ...typeFindings(withRp)], []);
  assert.deepEqual([...taskSettingFindings(staging, SETTINGS, "staging"), ...secretReadFindings(staging), ...spreadFindings(staging), ...exposureFindings(staging), ...listenerFindings(staging),
    ...roleFindings(staging, "staging"), ...noDomainFindings(staging), ...imageFindings(staging), ...logFindings(staging, "staging")], []);
});

test("PF-4bp part 1 fail: another relying party, passkeys off, verification preferred, or a passkey as one step only, on the no-domain staff pool, each caught", () => {
  const cases: [string, (P: Props) => void][] = [
    [`passkey relying party "app.staging.other.example", not ${RP}`, (P) => { P.WebAuthnRelyingPartyID = "app.staging.other.example"; }],
    [`passkey relying party "staging.lab.expatready.com", not ${RP}`, (P) => { P.WebAuthnRelyingPartyID = "staging.lab.expatready.com"; }],
    ["not exactly a password and a passkey", (P) => { delete P.Policies!.SignInPolicy; }],
    ["not required", (P) => { P.WebAuthnUserVerification = "preferred"; }],
    ["not both steps with user verification", (P) => { P.WebAuthnFactorConfiguration = "SINGLE_FACTOR"; }],
  ];
  for (const [want, breakIt] of cases) for (const name of ["xr-staging-staff", "xr-staging-own-staff"]) {
    const t = clone(staging);
    breakIt(poolOf(t, name)[1].Properties!);
    const f = poolFindings(t, "staging", RP).join("\n");
    assert.ok(f.includes(want), `${name}: missing "${want}" in:\n${f}`);
  }
  // checked as no-domain staging without a relying party, the passkey pool is refused (the value cannot be dropped silently)
  assert.ok(poolFindings(staging, "staging", NO_DOMAIN).join("\n").includes("passkeys on with no domain"));
});

test("PF-4bp part 1 fail: the value is refused in words with a domain, in edge mode, on production, and as a near-miss host", () => {
  assert.throws(() => buildApp({ context: { "xr:passkeyRp": RP } }), /xr:passkeyRp is for xr:domain=none only/);
  assert.throws(() => buildApp({ context: { "xr:domain": "example.org", "xr:passkeyRp": RP } }), /xr:passkeyRp is for xr:domain=none only/);
  assert.throws(() => buildApp({ context: { "xr:domain": NO_DOMAIN, "xr:edge": "cloudfront", "xr:cfPrefixList": PL, "xr:passkeyRp": RP } }), /xr:passkeyRp is not used with xr:edge=cloudfront/);
  for (const bad of ["App.staging.lab.expatready.com", "app.staging.lab.expatready.com.", "https://app.staging.lab.expatready.com", "localhost", "", " app.staging.lab.expatready.com", "*.staging.lab.expatready.com", 42])
    assert.throws(() => build({ "xr:passkeyRp": bad }), /xr:passkeyRp must be a lower-case host/, String(bad));
  // production never takes it: the app passes it to staging only, and the construct refuses it there too
  assert.throws(() => new AppService(new Stack(), "X", { stage: "production", domain: NO_DOMAIN, edge: "cloudfront", cfPrefixList: PL, passkeyRp: RP } as never), /xr:passkeyRp is not used with xr:edge=cloudfront/);
  assert.throws(() => new AppService(new Stack(), "X", { stage: "production", passkeyRp: RP } as never), /xr:passkeyRp is for xr:domain=none only/);
});
