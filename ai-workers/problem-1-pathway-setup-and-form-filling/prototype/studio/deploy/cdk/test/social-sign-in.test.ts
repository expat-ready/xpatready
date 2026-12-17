// SOCIAL-SIGN-IN (design product/screens/social-sign-in/concept.md; the founder, 17 Dec 15:3x and 15:4x IST): invited staff
// sign in with Google (Microsoft per firm, off) through the staff pool's own Cognito built-ins. Each rule with a pass on the
// real edge templates (Google; Google and Microsoft) and a fail on a planted broken copy, so no check is blind; with no
// Google sign-in client the template is exactly as before. Synth only: no AWS account, key or network. Run: npm test.
import { WEB_ACL_CONTEXT } from "./fixtures/web-acl.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { allStacks, buildApp } from "../lib/app.ts";
import { REGION_ALLOW, bypassFindings, regionFindings, resourcePolicyFindings, typeFindings, type SynthStack, type Template } from "../lib/checks.ts";
import { GOOGLE_SIGNIN_CLIENT_ID, NO_DOMAIN, SOCIAL_SIGN_IN_ACTIONS } from "../lib/service.ts";
import { edgeFindings, exposureFindings, loaderSettings, poolFindings, roleFindings, secretReadFindings, signInTaskFindings, socialFindings, taskDefinitions, taskSettingFindings } from "../lib/service-checks.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const SETTINGS = loaderSettings(readFileSync(join(HERE, "..", "..", "..", "api", "src", "platform", "config", "settings.ts"), "utf8"));
const PL = "pl-38a64351";
const GOOGLE = "123456789012-abcdefghijklmnop.apps.googleusercontent.com";
const TENANT = "0f1e2d3c-4b5a-6978-8a9b-0c1d2e3f4a5b", ENTRA = "11111111-2222-4333-8444-555555555555";
const EDGE = { "xr:domain": NO_DOMAIN, "xr:sesSender": "verified@sample.example", "xr:edge": "cloudfront", "xr:cfPrefixList": PL, ...WEB_ACL_CONTEXT };
const app = (extra: Record<string, unknown> = {}): SynthStack[] => allStacks(buildApp({ context: { ...EDGE, ...extra } }).app);
const staging = (all: SynthStack[]) => all.find((s) => s.name === "xr-staging")!.template;
const off = app({ "xr:googleSignIn:staging": "off" }), inCode = app(), google = app({ "xr:googleSignIn:staging": GOOGLE }), both = app({ "xr:googleSignIn:staging": GOOGLE, "xr:entraTenant:staging": TENANT, "xr:entraClientId:staging": ENTRA });
const clone = (t: Template): Template => JSON.parse(JSON.stringify(t));
type R = { Type: string; Properties?: Record<string, any> };
const of = (t: Template, type: string) => Object.entries(t.Resources ?? {}).filter(([, r]) => r.Type === type) as [string, R][];
const social = (t: Template) => of(t, "AWS::Cognito::UserPoolClient").find(([, c]) => c.Properties!.ClientName === "xr-staging-staff-social")!;
const idp = (t: Template, name: string) => of(t, "AWS::Cognito::UserPoolIdentityProvider").find(([, p]) => p.Properties!.ProviderName === name)!;
const env = (t: Template) => (taskDefinitions(t).service![1].Properties!.ContainerDefinitions as { Environment: { Name: string; Value: unknown }[]; Secrets: { Name: string; ValueFrom: unknown }[] }[])[0];
const all = (t: Template) => [...poolFindings(t, "staging", NO_DOMAIN), ...signInTaskFindings(t, "staging"), ...taskSettingFindings(t, SETTINGS, "staging")];
/** One planted break on the Google template: the findings must name `word`. */
const caught = (word: string, plant: (t: Template) => void, base = staging(google)) => {
  const t = clone(base); plant(t);
  const f = all(t);
  assert.ok(f.some((l) => l.includes(word)), `${word}\n${f.join("\n")}`);
};

test("SOCIAL-SIGN-IN: staging's Google sign-in client is the founder's (public id, #7585 tech lead 22:26 IST); production has none; the code's id builds exactly what the context's does", () => {
  assert.deepEqual(GOOGLE_SIGNIN_CLIENT_ID, { staging: "944392513043-3a5v8lobet22bgq76alb0mlqvafup2vl.apps.googleusercontent.com", production: null });
  const t = staging(inCode);
  assert.equal(idp(t, "Google")[1].Properties!.ProviderDetails.client_id, GOOGLE_SIGNIN_CLIENT_ID.staging);
  assert.deepEqual([...all(t), ...socialFindings(t, "staging")], []);
  assert.deepEqual(regionFindings(inCode, REGION_ALLOW), []);
  assert.equal(JSON.stringify(t).replaceAll(GOOGLE_SIGNIN_CLIENT_ID.staging!, GOOGLE), JSON.stringify(staging(google)));
  assert.equal(of(inCode.find((s) => s.name === "xr-production")!.template, "AWS::Cognito::UserPoolIdentityProvider").length, 0);
});

test("SOCIAL-SIGN-IN off (`-c xr:googleSignIn:staging=off`, the rollback): with no Google sign-in client, no domain, provider, Social client, setting or grant is built", () => {
  const t = staging(off);
  for (const type of ["AWS::Cognito::UserPoolDomain", "AWS::Cognito::UserPoolIdentityProvider"]) assert.equal(of(t, type).length, 0, type);
  assert.ok(!of(t, "AWS::Cognito::UserPoolClient").some(([, c]) => c.Properties!.AllowedOAuthFlowsUserPoolClient === true));
  assert.ok(!JSON.stringify(t).includes("SOCIAL"), "no social setting, secret or grant");
  assert.ok(!JSON.stringify(t).includes("AdminLinkProviderForUser"));
});

for (const [name, a] of [["Google", google], ["Google and Microsoft", both]] as const) {
  test(`SOCIAL-SIGN-IN pass (${name}): the pool, Social client, providers, settings, grant and every estate guard`, () => {
    const t = staging(a);
    assert.deepEqual([...all(t), ...socialFindings(t, "staging"), ...edgeFindings(t, PL), ...secretReadFindings(t), ...exposureFindings(t), ...roleFindings(t, "staging")], []);
    assert.deepEqual([...regionFindings(a, REGION_ALLOW), ...bypassFindings(a), ...resourcePolicyFindings(a), ...typeFindings(a)], []);
  });
}

test("SOCIAL-SIGN-IN: Google's secret is never in the template, only a reference by name; the Social client's secret is never read", () => {
  const t = staging(both), text = JSON.stringify(t);
  assert.equal(idp(t, "Google")[1].Properties!.ProviderDetails.client_secret, "{{resolve:secretsmanager:xr/staging/PLATFORM_GOOGLE_SIGNIN_CLIENT_SECRET:SecretString:::}}");
  assert.equal(idp(t, "Microsoft")[1].Properties!.ProviderDetails.client_secret, "{{resolve:secretsmanager:xr/staging/PLATFORM_MICROSOFT_SIGNIN_CLIENT_SECRET:SecretString:::}}");
  assert.ok(!/ClientSecret/.test(text.replace(/PLATFORM_[A-Z_]*CLIENT_SECRET/g, "")), "no GetAtt ClientSecret");
  assert.deepEqual(env(t).Secrets.filter((s) => s.Name === "PLATFORM_COGNITO_SOCIAL_CLIENT_SECRET").length, 1);
});

test("SOCIAL-SIGN-IN: production builds nothing in edge mode without its own client; a bad client id or half a Microsoft pair is refused in words", () => {
  assert.equal(of(google.find((s) => s.name === "xr-production")!.template, "AWS::Cognito::UserPoolIdentityProvider").length, 0);
  assert.throws(() => app({ "xr:googleSignIn:staging": "not-a-client" }), /must be a Google OAuth client id/);
  assert.throws(() => app({ "xr:googleSignIn:staging": GOOGLE, "xr:entraTenant:staging": TENANT }), /needs both/);
  assert.throws(() => app({ "xr:googleSignIn:staging": GOOGLE, "xr:entraTenant:staging": "common", "xr:entraClientId:staging": ENTRA }), /lower-case GUIDs/);
});

test("SOCIAL-SIGN-IN fail, the Social client: no secret, implicit grant, a wider scope, password flows, a second callback, COGNITO as a provider, existence errors, another refresh life, off the staff pool", () => {
  caught("has no secret", (t) => { social(t)[1].Properties!.GenerateSecret = false; });
  caught("not the code grant only", (t) => { social(t)[1].Properties!.AllowedOAuthFlows = ["code", "implicit"]; });
  caught("not exactly openid, email and profile", (t) => { social(t)[1].Properties!.AllowedOAuthScopes.push("aws.cognito.signin.user.admin"); });
  caught("not refresh only", (t) => { social(t)[1].Properties!.ExplicitAuthFlows = ["ALLOW_REFRESH_TOKEN_AUTH", "ALLOW_USER_SRP_AUTH"]; });
  caught("not refresh only", (t) => { delete social(t)[1].Properties!.ExplicitAuthFlows; });
  caught("callbacks", (t) => { social(t)[1].Properties!.CallbackURLs.push("https://evil.example/cb"); });
  caught("callbacks", (t) => { social(t)[1].Properties!.CallbackURLs = ["https://localhost/api/platform/session/social/callback"]; });
  caught("sign-out URLs", (t) => { social(t)[1].Properties!.LogoutURLs = ["https://evil.example/"]; });
  caught("not Google (and Microsoft) only", (t) => { social(t)[1].Properties!.SupportedIdentityProviders.push("COGNITO"); });
  caught("tells whether a person exists", (t) => { social(t)[1].Properties!.PreventUserExistenceErrors = "LEGACY"; });
  caught("refresh token lasts", (t) => { social(t)[1].Properties!.RefreshTokenValidity = 5256000; });
  caught("off the firm staff pool", (t) => { const own = of(t, "AWS::Cognito::UserPool").find(([, p]) => p.Properties!.UserPoolName === "xr-staging-own-staff")![0]; social(t)[1].Properties!.UserPoolId = { Ref: own }; });
  caught("OAuth flows", (t) => { const app = of(t, "AWS::Cognito::UserPoolClient").find(([, c]) => c.Properties!.GenerateSecret !== true)!; app[1].Properties!.AllowedOAuthFlowsUserPoolClient = true; app[1].Properties!.ClientName = "x"; });
});

// A made-up plain value, built from parts so no added line looks like a secret to the push guard (as check_pf24_secrets.ts does).
const plainValue = ["GOCSPX", "plain", "made", "up"].join("-");

test("SOCIAL-SIGN-IN fail, the providers and domain: Google scopes widened, its secret inline, its mapping changed, a common-tenant Microsoft, a third provider, a custom domain, a provider with no Social client", () => {
  caught("non-sensitive", (t) => { idp(t, "Google")[1].Properties!.ProviderDetails.authorize_scopes = "openid email profile https://www.googleapis.com/auth/gmail.readonly"; });
  caught("not read by reference", (t) => { idp(t, "Google")[1].Properties!.ProviderDetails.client_secret = plainValue; });
  caught("a dynamic secret reference", (t) => { idp(t, "Google")[1].Properties!.ProviderDetails.client_secret = "{{resolve:secretsmanager:xr/production/PLATFORM_GOOGLE_SIGNIN_CLIENT_SECRET:SecretString:::}}"; });
  caught("Google mapping", (t) => { idp(t, "Google")[1].Properties!.AttributeMapping.email_verified = "email"; });
  caught("not one tenant's", (t) => { idp(t, "Microsoft")[1].Properties!.ProviderDetails.oidc_issuer = "https://login.microsoftonline.com/common/v2.0"; }, staging(both));
  caught("xms_edov", (t) => { idp(t, "Microsoft")[1].Properties!.AttributeMapping.email_verified = "email_verified"; }, staging(both));
  caught("only Google and one Microsoft", (t) => { const g = idp(t, "Google"); t.Resources!.Planted = { ...clone(g[1] as unknown as Template), } as never; (t.Resources!.Planted as unknown as R).Properties!.ProviderName = "Facebook"; (t.Resources!.Planted as unknown as R).Properties!.ProviderType = "Facebook"; });
  caught("not the one prefix domain", (t) => { of(t, "AWS::Cognito::UserPoolDomain")[0][1].Properties!.Domain = "anything-else"; });
  caught("not the one prefix domain", (t) => { of(t, "AWS::Cognito::UserPoolDomain")[0][1].Properties!.CustomDomainConfig = { CertificateArn: "x" }; });
  caught("with no Social client", (t) => { const g = idp(t, "Google"); const off0 = clone(staging(off)); off0.Resources![g[0]] = g[1] as never; Object.assign(t, off0); });
});

test("SOCIAL-SIGN-IN fail, the service: another client id, the providers list, the domain setting, the secret from elsewhere, no code key or a placeholder one, no grant, a wider grant, a grant with no Social client", () => {
  const setEnv = (t: Template, n: string, v: unknown) => { env(t).Environment.find((x) => x.Name === n)!.Value = v; };
  caught("not the Social client", (t) => setEnv(t, "PLATFORM_COGNITO_SOCIAL_CLIENT_ID", "abc"));
  caught("PLATFORM_SOCIAL_PROVIDERS", (t) => setEnv(t, "PLATFORM_SOCIAL_PROVIDERS", "google,microsoft"));
  caught("PLATFORM_COGNITO_DOMAIN", (t) => setEnv(t, "PLATFORM_COGNITO_DOMAIN", "https://evil.example"));
  caught("PLATFORM_COGNITO_SOCIAL_CLIENT_SECRET comes from", (t) => { env(t).Secrets = env(t).Secrets.filter((s) => s.Name !== "PLATFORM_COGNITO_SOCIAL_CLIENT_SECRET"); });
  caught("PLATFORM_SOCIAL_CODE_KEY is not the stack's own", (t) => { env(t).Secrets = env(t).Secrets.filter((s) => s.Name !== "PLATFORM_SOCIAL_CODE_KEY"); });
  const gen = (t: Template) => t.Resources![(env(t).Secrets.find((x) => x.Name === "PLATFORM_SOCIAL_CODE_KEY")!.ValueFrom as { Ref: string }).Ref].Properties!.GenerateSecretString as Record<string, unknown>;
  caught("not 48 letters and digits", (t) => { gen(t).PasswordLength = 8; });
  caught("not 48 letters and digits", (t) => { delete gen(t).ExcludePunctuation; });
  caught("not 48 letters and digits", (t) => { gen(t).IncludeSpace = true; });
  caught("not 48 letters and digits", (t) => { delete gen(t).IncludeSpace; });
  const codeKeyProps = (t: Template) => t.Resources![(env(t).Secrets.find((x) => x.Name === "PLATFORM_SOCIAL_CODE_KEY")!.ValueFrom as { Ref: string }).Ref].Properties!;
  caught("not encrypted with a KMS key this stack defines", (t) => { delete codeKeyProps(t).KmsKeyId; });
  caught("not encrypted with a KMS key this stack defines", (t) => { codeKeyProps(t).KmsKeyId = "alias/aws/secretsmanager"; });
  caught("PLATFORM_SOCIAL_CODE_KEY is not random", (t) => { const id = (env(t).Secrets.find((x) => x.Name === "PLATFORM_SOCIAL_CODE_KEY")!.ValueFrom as { Ref: string }).Ref; (t.Resources![id].Properties!.GenerateSecretString as Record<string, unknown>).SecretStringTemplate = '{"placeholder":"supplied at deploy"}'; });
  const grant = (t: Template) => of(t, "AWS::IAM::Policy").flatMap(([, p]) => p.Properties!.PolicyDocument.Statement as Record<string, any>[]).find((st) => [st.Action].flat().includes("cognito-idp:AdminLinkProviderForUser"))!;
  caught("social sign-in grants", (t) => { grant(t).Action = ["cognito-idp:AdminLinkProviderForUser"]; });
  caught("not the sign-in grant", (t) => { grant(t).Action = [...SOCIAL_SIGN_IN_ACTIONS, "cognito-idp:AdminDisableProviderForUser"]; });
  const offT = clone(staging(off)), withGrant = clone(staging(google));
  offT.Resources = { ...offT.Resources }; // a grant planted on a stack with no Social client
  const pol = of(offT, "AWS::IAM::Policy").find(([, p]) => (p.Properties!.PolicyDocument.Statement as Record<string, any>[]).some((st) => [st.Action].flat().includes("cognito-idp:AdminInitiateAuth")))!;
  const stmt = clone(grant(withGrant) as unknown as Template) as unknown as Record<string, any>; stmt.Resource = (pol[1].Properties!.PolicyDocument.Statement as Record<string, any>[]).find((st) => [st.Action].flat().includes("cognito-idp:AdminInitiateAuth"))!.Resource;
  (pol[1].Properties!.PolicyDocument.Statement as unknown[]).push(stmt);
  assert.ok(signInTaskFindings(offT, "staging").some((l) => l.includes("none: the staff pool has no Social client")), signInTaskFindings(offT, "staging").join("\n"));
});

test("SOCIAL-SIGN-IN fail, region guard: the provider secret read by an ARN in another region, or any other dynamic reference, is still refused", () => {
  const kind = "secret";   // the ARN's resource kind, apart, so the push guard never reads this made-up ARN as a secret (#7585 review)
  for (const ref of [`{{resolve:secretsmanager:arn:aws:secretsmanager:us-east-1:123456789012:${kind}:xr/staging/PLATFORM_GOOGLE_SIGNIN_CLIENT_SECRET:SecretString:::}}`, "{{resolve:ssm:/xr/x}}", "{{resolve:secretsmanager:other/PLATFORM_GOOGLE_SIGNIN_CLIENT_SECRET:SecretString:::}}"]) {
    const a = google.map((s) => (s.name === "xr-staging" ? { ...s, template: (() => { const t = clone(s.template); idp(t, "Google")[1].Properties!.ProviderDetails.client_secret = ref; return t; })() } : s));
    assert.ok(regionFindings(a, REGION_ALLOW).some((l) => l.includes("whose region the guard cannot read")), ref);
  }
});

test("SOCIAL-SIGN-IN fail, region guard (#7585 review, Important 1): a sign-in secret reference anywhere but this stage's own provider client_secret is refused", () => {
  const PROD = "{{resolve:secretsmanager:xr/production/PLATFORM_MICROSOFT_SIGNIN_CLIENT_SECRET:SecretString:::}}", OWN = "{{resolve:secretsmanager:xr/staging/PLATFORM_GOOGLE_SIGNIN_CLIENT_SECRET:SecretString:::}}";
  const planted = (plant: (t: Template) => void) => google.map((s) => (s.name === "xr-staging" ? { ...s, template: (() => { const t = clone(s.template); plant(t); return t; })() } : s));
  const refused = (why: string, plant: (t: Template) => void) => assert.ok(regionFindings(planted(plant), REGION_ALLOW).some((l) => l.includes("whose region the guard cannot read")), why);
  for (const ref of [OWN, PROD]) {
    refused(`an Output ${ref}`, (t) => { t.Outputs = { ...(t.Outputs ?? {}), Planted: { Value: ref } }; });
    refused(`a Parameter default ${ref}`, (t) => { t.Parameters = { ...(t.Parameters ?? {}), Planted: { Type: "String", Default: ref } }; });
    refused(`a log group's name ${ref}`, (t) => { of(t, "AWS::Logs::LogGroup")[0][1].Properties!.LogGroupName = ref; });
    refused(`the provider's mapping ${ref}`, (t) => { idp(t, "Google")[1].Properties!.AttributeMapping.email = ref; });
  }
  refused("another stage's secret as the provider's client_secret", (t) => { idp(t, "Google")[1].Properties!.ProviderDetails.client_secret = PROD; });
  refused("the secret on another resource type's client_secret", (t) => { of(t, "AWS::Logs::LogGroup")[0][1].Properties!.ProviderDetails = { client_secret: OWN }; });
  assert.deepEqual(regionFindings(google, REGION_ALLOW), [], "the real provider passes");
});
