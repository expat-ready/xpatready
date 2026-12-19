// PF-8b's assertion tests (map row 1; rows 15 and 24's cloud halves): each Done-when line, a pass on the real stacks and
// a fail on a broken copy, so no check is blind. Synth only: no AWS account, key or network. Run: npm test.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Stack, aws_route53 as route53 } from "aws-cdk-lib";
import { allStacks, buildApp } from "../lib/app.ts";
import { REGION_ALLOW, bypassFindings, regionFindings, resourcePolicyFindings, typeFindings, type Template, wafAppFindings } from "../lib/checks.ts";
import { AppService, DEFAULT_DOMAIN, MIN_TASKS, NO_DOMAIN, STAFF_REFRESH_DAYS, STAFF_REFRESH_MINUTES } from "../lib/service.ts";
import { addressSuffixFindings, systemIdentityFindings, exposureFindings, noDomainFindings, imageFindings, listenerFindings, loaderSettings, logFindings, mailFindings, poolFindings, roleFindings, secretReadFindings, spreadFindings, taskDefinitions, taskSettingFindings, wildcardFindings } from "../lib/service-checks.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const SETTINGS = loaderSettings(readFileSync(join(HERE, "..", "..", "..", "api", "src", "platform", "config", "settings.ts"), "utf8"));
const { app } = buildApp();
const real = allStacks(app).filter((s) => /^xr-(staging|production)$/.test(s.name)); // PF-8rc adds its ca-west-1 copy stacks
const stageOf = (name: string) => (name === "xr-production" ? "production" : "staging");
const domainOf = (name: string) => (stageOf(name) === "production" ? DEFAULT_DOMAIN : `staging.${DEFAULT_DOMAIN}`);
const clone = (t: Template): Template => JSON.parse(JSON.stringify(t));
type C = { Name: string; Environment: { Name: string; Value: unknown }[]; Secrets: { Name: string; ValueFrom: unknown }[]; Command?: string[] };
const svcContainer = (t: Template) => (taskDefinitions(t).service![1].Properties!.ContainerDefinitions as C[])[0];
const of = (t: Template, type: string) => Object.entries(t.Resources ?? {}).filter(([, r]) => r.Type === type);

test("PF-8b the loader is read: its secret and required settings are found (a guard that the text scan still works)", () => {
  for (const n of ["DATABASE_URL", "PLATFORM_STRIPE_SECRET_KEY", "PLATFORM_SECRET_BOX_KEYS", "PLATFORM_COGNITO_USER_POOL_ID", "PLATFORM_IDENTITY"]) assert.ok(SETTINGS.some((x) => x.name === n), n);
  assert.ok(SETTINGS.filter((x) => x.secret).length >= 7 && SETTINGS.filter((x) => x.required).length >= 12); });

for (const s of real) {
  const stage = stageOf(s.name), domain = domainOf(s.name);
  test(`PF-8b pass (${s.name}): the task holds no secret value, only Secrets Manager references, and sets the two settings`, () => {
    assert.deepEqual(taskSettingFindings(s.template, SETTINGS, stage), []);
    assert.deepEqual(secretReadFindings(s.template), []);
  });
  test(`PF-8b pass (${s.name}): at least two Fargate tasks over two zones, nothing public but the load balancer`, () => assert.deepEqual([...spreadFindings(s.template), ...exposureFindings(s.template)], []));
  test(`PF-8b pass (${s.name}): HTTPS only (TLS 1.2+), port 80 redirects and does nothing else`, () => assert.deepEqual(listenerFindings(s.template), []));
  test(`PF-8b pass (${s.name}): the wildcard certificate covers *.${domain} and *.${domain} reaches the load balancer`, () => assert.deepEqual(wildcardFindings(s.template, domain), []));
  test(`PF-8b pass (${s.name}): the migration task uses the owner's address, the service the app role's`, () => assert.deepEqual(roleFindings(s.template, stage), []));
  test(`PF-8b pass (${s.name}): SES signs with DKIM (2048-bit), SPF on the MAIL FROM domain, DMARC published`, () => assert.deepEqual(mailFindings(s.template, domain), []));
  test(`PF-8b pass (${s.name}): three separate Cognito pools, staff pools with required two-step and passkeys (QA-643)`, () => assert.deepEqual(poolFindings(s.template, stage, domain), []));
  test(`PF-8b pass (${s.name}): every container runs this stack's repository by digest, never a tag; two task definitions`, () => assert.deepEqual(imageFindings(s.template), []));
  test(`PF-8b F2b pass (${s.name}): the task's PLATFORM_ADDRESS_SUFFIX is ${domain}, the zone's and the certificate's domain`, () => assert.deepEqual(addressSuffixFindings(s.template, domain), []));
  test(`PF-8b F1 pass (${s.name}): the service's and the migration's containers log with awslogs to /xr/${stage}/app`, () => assert.deepEqual(logFindings(s.template, stage), []));
}

const t0 = real.find((s) => s.name === "xr-production")!.template;

test("PF-8b fail: a task definition missing PLATFORM_ENVIRONMENT, or set to local, or PLATFORM_IDENTITY=local, is caught", () => {
  const t = clone(t0); const c = svcContainer(t);
  c.Environment = c.Environment.filter((e) => e.Name !== "PLATFORM_ENVIRONMENT");
  assert.ok(taskSettingFindings(t, SETTINGS).some((l) => l.startsWith("PLATFORM_ENVIRONMENT is null")));
  const t2 = clone(t0); const c2 = svcContainer(t2);
  for (const e of c2.Environment) if (e.Name === "PLATFORM_ENVIRONMENT" || e.Name === "PLATFORM_IDENTITY") e.Value = "local";
  assert.equal(taskSettingFindings(t2, SETTINGS).filter((l) => / is "local", not /.test(l)).length, 2);
});

test("PF-8b fail: a secret as a plain value, a secret missing, a reference outside the stack, a credential in any task are caught", () => {
  const t = clone(t0); const c = svcContainer(t);
  const stripe = c.Secrets.find((x) => x.Name === "PLATFORM_STRIPE_SECRET_KEY")!;
  c.Secrets = c.Secrets.filter((x) => x !== stripe && x.Name !== "PLATFORM_BOLDSIGN_API_KEY");
  c.Environment.push({ Name: "PLATFORM_STRIPE_SECRET_KEY", Value: "sk_live_abcdefgh12345678" });
  c.Secrets.find((x) => x.Name === "PLATFORM_ZOOM_CLIENT_SECRET")!.ValueFrom = "arn:aws:secretsmanager:ca-central-1:1:secret:elsewhere";
  const mig = (taskDefinitions(t).migration![1].Properties!.ContainerDefinitions as C[])[0];
  mig.Environment.push({ Name: "NOTE", Value: "postgresql://xr_admin:hunter2@db:5432/x" });
  const f = taskSettingFindings(t, SETTINGS).join("\n");
  for (const w of ["PLATFORM_STRIPE_SECRET_KEY: a secret given as a plain environment value", "PLATFORM_BOLDSIGN_API_KEY: required by PF-24's loader, not supplied", "PLATFORM_ZOOM_CLIENT_SECRET: not a Secrets Manager secret", "STRIPE_SECRET_KEY holds what looks like a credential", "NOTE holds what looks like a credential"]) assert.ok(f.includes(w), `missing "${w}" in:\n${f}`);
});

test("PF-8b fail: the task role reading secrets, or the execution role reading another task's secret, is caught", () => {
  const t = clone(t0);
  const { service, migration } = taskDefinitions(t);
  const role = (td: unknown, k: string) => ((td as { Properties: Record<string, { "Fn::GetAtt": [string] }> }).Properties[k])["Fn::GetAtt"][0];
  const ownerRef = (migration![1].Properties!.ContainerDefinitions as C[])[0].Secrets[0].ValueFrom;
  t.Resources!.Wide = { Type: "AWS::IAM::Policy", Properties: { Roles: [{ Ref: role(service![1], "TaskRoleArn") }], PolicyDocument: { Statement: [{ Action: "secretsmanager:GetSecretValue", Resource: ownerRef }] } } };
  const stripeRef = svcContainer(t).Secrets.find((x) => x.Name === "PLATFORM_STRIPE_SECRET_KEY")!.ValueFrom;
  t.Resources!.Cross = { Type: "AWS::IAM::Policy", Properties: { Roles: [{ Ref: role(migration![1], "ExecutionRoleArn") }], PolicyDocument: { Statement: [{ Action: ["secretsmanager:GetSecretValue"], Resource: [stripeRef] }] } } };
  const f = secretReadFindings(t).join("\n");
  assert.ok(f.includes("only an execution role may") && f.includes("which its task does not use"), f);
});

test("PF-8b fail (break M-2): a managed or inline policy, a wildcard action, a resource policy, a key grant without ViaService are caught", () => {
  const t = clone(t0);
  const td = taskDefinitions(t).service![1].Properties as Record<string, { "Fn::GetAtt": [string] }>;
  const taskRole = td.TaskRoleArn["Fn::GetAtt"][0];
  const r = t.Resources![taskRole].Properties!;
  r.ManagedPolicyArns = ["arn:aws:iam::aws:policy/SecretsManagerReadWrite"];
  r.Policies = [{ PolicyName: "x", PolicyDocument: { Statement: [{ Effect: "Allow", Action: "secretsmanager:Get*", Resource: "*" }] } }];
  t.Resources!.RP = { Type: "AWS::SecretsManager::ResourcePolicy", Properties: {} };
  const key = of(t, "AWS::KMS::Key")[0][1].Properties!.KeyPolicy as { Statement: unknown[] };
  key.Statement.push({ Effect: "Allow", Principal: { AWS: { "Fn::GetAtt": [taskRole, "Arn"] } }, Action: "kms:Decrypt", Resource: "*" });
  key.Statement.push({ Effect: "Allow", Principal: { AWS: "arn:aws:iam::999999999999:root" }, Action: "kms:Dec*", Resource: "*" }); // re-review n3
  const secretRef = svcContainer(t).Secrets[0].ValueFrom;
  t.Resources!.ToUser = { Type: "AWS::IAM::Policy", Properties: { Users: ["someone"], PolicyDocument: { Statement: [{ Effect: "Allow", Action: "secretsmanager:*SecretValue", Resource: secretRef }] } } }; // re-break RM-2, n2
  t.Resources!.RolePol = { Type: "AWS::IAM::RolePolicy", Properties: { RoleName: { Ref: taskRole }, PolicyDocument: { Statement: [{ Effect: "Allow", Action: "secretsmanager:GetSecretValue", Resource: "*" }] } } };
  t.Resources!.Not = { Type: "AWS::IAM::Policy", Properties: { Roles: [{ Ref: taskRole }], PolicyDocument: { Statement: [{ Effect: "Allow", NotAction: "iam:*", Resource: "*" }] } } };
  const exec = td.ExecutionRoleArn["Fn::GetAtt"][0];
  (t.Resources![exec].Properties!.AssumeRolePolicyDocument as { Statement: { Principal: unknown }[] }).Statement[0].Principal = { AWS: "*" };
  const f = secretReadFindings(t).join("\n");
  for (const w of ["managed policy not on the allow list", `${taskRole} inline`, "resource policy, user or group", "decrypt outside a service", "999999999999", 'ToUser: ', "RolePol:", "NotAction", "assumed by more than ECS tasks"]) assert.ok(f.includes(w), `missing "${w}" in:\n${f}`);
});

test("PF-8b fail (break M-1, review M1): a dynamic reference, a literal SecretString, an environment file, a sidecar's plain secret are caught", () => {
  const t = clone(t0); const c = svcContainer(t);
  c.Environment.push({ Name: "X", Value: "{{resolve:secretsmanager:xr/production/DATABASE_OWNER_URL}}" });
  (taskDefinitions(t).service![1].Properties!.ContainerDefinitions as unknown[]).push({ Name: "side", Environment: [{ Name: "PLATFORM_SECRET_BOX_KEYS", Value: "1:abc" }], EnvironmentFiles: [{ Type: "s3", Value: "arn:aws:s3:::b/x.env" }] });
  of(t, "AWS::SecretsManager::Secret")[0][1].Properties!.SecretString = "sk_live_x";
  const mig = taskDefinitions(t).migration!; (mig[1].Properties!.ContainerDefinitions as C[])[0].Command = ["sh", "-c", "DATABASE_URL=postgresql://o:pw@db/x prisma migrate deploy"]; // re-break RM-1
  const f = taskSettingFindings(t, SETTINGS).join("\n");
  for (const w of ["X holds what looks like a credential", "side: PLATFORM_SECRET_BOX_KEYS: a secret given", "an environment file", "a secret value written into the template", `${mig[0]}: a credential outside the environment`]) assert.ok(f.includes(w), `missing "${w}" in:\n${f}`);
});

test("PF-8b fail (re-break RC-1): another registry on the migration task, a sidecar image, a tag, a third task definition", () => {
  const t = clone(t0), { service, migration } = taskDefinitions(t), cs = service![1].Properties!.ContainerDefinitions as Record<string, unknown>[];
  (migration![1].Properties!.ContainerDefinitions as Record<string, unknown>[])[0].Image = "docker.io/someone/studio@sha256:" + "0".repeat(64);
  cs.push({ ...cs[0], Name: "side", Image: { "Fn::Join": ["", ["docker.io/x/", { Ref: "AppImages" }, ":latest"]] } }); t.Resources!.Third = clone(migration![1] as Template) as never;
  assert.equal(imageFindings(t).length, 4, imageFindings(t).join("\n")); // the count line, the migration (twice: its own and Third's) and the sidecar
});

test("DD-3 pass: the migration task runs the migrate image (its own digest parameter) with `prisma migrate deploy`; the service the serving digest", () => {
  const { service, migration } = taskDefinitions(t0);
  const ref = (td: unknown) => { const img = JSON.stringify((td as { Properties: { ContainerDefinitions: { Image: unknown }[] } }).Properties.ContainerDefinitions[0].Image); return /"Ref":"(App(?:Migrate)?ImageDigest[0-9A-F]*)"/.exec(img)?.[1]; };
  assert.match(ref(migration![1]) ?? "", /^AppMigrateImageDigest[0-9A-F]{8}$/);
  assert.match(ref(service![1]) ?? "", /^AppImageDigest[0-9A-F]{8}$/);
  assert.deepEqual((migration![1].Properties!.ContainerDefinitions as { Command: string[] }[])[0].Command, ["./node_modules/.bin/prisma", "migrate", "deploy"]);
});

test("DD-3 fail: the migration on the serving digest (no prisma CLI there), the service on the migrate digest, or a third digest parameter is caught", () => {
  const swapRef = (td: unknown, from: RegExp, to: string) => { const c = (td as { Properties: { ContainerDefinitions: { Image: unknown }[] } }).Properties.ContainerDefinitions[0]; c.Image = JSON.parse(JSON.stringify(c.Image).replace(from, to)); };
  const keys = Object.keys(t0.Parameters ?? {}), serve = keys.find((k) => /^AppImageDigest/.test(k))!, mig = keys.find((k) => /^AppMigrateImageDigest/.test(k))!;
  { const t = clone(t0); swapRef(taskDefinitions(t).migration![1], new RegExp(mig), serve); assert.ok(imageFindings(t).some((l) => l.includes("at the migrate digest")), imageFindings(t).join("\n")); }
  { const t = clone(t0); swapRef(taskDefinitions(t).service![1], new RegExp(serve), mig); assert.ok(imageFindings(t).some((l) => l.includes("at the serving digest")), imageFindings(t).join("\n")); }
  { const t = clone(t0); (t.Parameters as Record<string, unknown>).OtherImageDigest = { Type: "String", AllowedPattern: "^sha256:[a-f0-9]{64}$" }; assert.ok(imageFindings(t).some((l) => l.includes("not exactly ImageDigest and MigrateImageDigest")), imageFindings(t).join("\n")); }
});

test("PF-8b fail: one task, or both tasks in one zone, is caught", () => {
  const t = clone(t0); const svc = of(t, "AWS::ECS::Service")[0][1].Properties!;
  svc.DesiredCount = 1;
  const net = svc.NetworkConfiguration as { AwsvpcConfiguration: { Subnets: unknown[] } };
  net.AwsvpcConfiguration.Subnets = [net.AwsvpcConfiguration.Subnets[0], net.AwsvpcConfiguration.Subnets[0]];
  const f = spreadFindings(t).join("\n");
  assert.ok(f.includes("1 tasks, fewer than 2") && f.includes("span 1 zone(s)"), f);
});

test("PF-8b fail (break m1): public task addresses, a task or database group open to the internet are caught", () => {
  const t = clone(t0);
  const net = of(t, "AWS::ECS::Service")[0][1].Properties!.NetworkConfiguration as { AwsvpcConfiguration: Record<string, unknown> };
  net.AwsvpcConfiguration.AssignPublicIp = "ENABLED";
  const [sg] = of(t, "AWS::EC2::SecurityGroup").find(([id]) => id.startsWith("AppServiceSg"))!;
  t.Resources!.Open = { Type: "AWS::EC2::SecurityGroupIngress", Properties: { GroupId: { "Fn::GetAtt": [sg, "GroupId"] }, IpProtocol: "tcp", FromPort: 5432, ToPort: 5432, CidrIp: "0.0.0.0/0" } };
  const f = exposureFindings(t).join("\n");
  assert.ok(f.includes("public address") && f.includes("Open: open to the internet on 5432"), f);
});

test("PF-8b fail (break m2, m3, m7, m8): self sign-up, OAuth on, the service on the clients' pool, SPF +all, a redirect to another host", () => {
  const t = clone(t0);
  const pools = of(t, "AWS::Cognito::UserPool");
  pools[0][1].Properties!.AdminCreateUserConfig = { AllowAdminCreateUserOnly: false };
  of(t, "AWS::Cognito::UserPoolClient")[0][1].Properties!.AllowedOAuthFlowsUserPoolClient = true;
  const clients = pools.find(([, p]) => String(p.Properties!.UserPoolName).endsWith("-clients"))![0];
  svcContainer(t).Environment.find((e) => e.Name === "PLATFORM_COGNITO_USER_POOL_ID")!.Value = { Ref: clients };
  const f = poolFindings(t, "production", DEFAULT_DOMAIN).join("\n");
  for (const w of ["anyone may sign up", "OAuth flows on", "not the staff pool"]) assert.ok(f.includes(w), `missing "${w}" in:\n${f}`);
  for (const [, r] of of(t, "AWS::Route53::RecordSet")) if (JSON.stringify(r.Properties!.ResourceRecords ?? "").includes("v=spf1")) r.Properties!.ResourceRecords = ['"v=spf1 include:amazonses.com +all"'];
  assert.ok(mailFindings(t, DEFAULT_DOMAIN).some((l) => l.includes("no SPF record ending")));
  for (const [, l] of of(t, "AWS::ElasticLoadBalancingV2::Listener")) if (l.Properties!.Protocol === "HTTP") (l.Properties!.DefaultActions as { RedirectConfig: Record<string, string> }[])[0].RedirectConfig.Host = "evil.example.com";
  assert.equal(listenerFindings(t).length, 1);
});

test("STAGING-DKIM-UNBLOCK: the SES identity carries no DKIM key length (no DkimSigningAttributes) on every stage", () => {
  for (const s of allStacks(app)) for (const [, r] of of(s.template, "AWS::SES::EmailIdentity")) assert.equal(r.Properties!.DkimSigningAttributes, undefined, s.name);
});

test("PL-4 fail: a DKIM key length other than 2048 bits is caught; none, or 2048 bits, passes", () => {
  for (const k of ["RSA_1024_BIT", "RSA_4096_BIT"]) {
    const t = clone(t0);
    for (const [, r] of of(t, "AWS::SES::EmailIdentity")) r.Properties!.DkimSigningAttributes = { NextSigningKeyLength: k };
    assert.ok(mailFindings(t, DEFAULT_DOMAIN).some((l) => l.includes(`DKIM key length "${k}", not RSA_2048_BIT`)), k);
  }
  for (const k of [undefined, "RSA_2048_BIT"]) {
    const t = clone(t0);
    for (const [, r] of of(t, "AWS::SES::EmailIdentity")) r.Properties!.DkimSigningAttributes = k ? { NextSigningKeyLength: k } : undefined;
    assert.deepEqual(mailFindings(t, DEFAULT_DOMAIN), [], String(k));
  }
});

test("PF-8b fail: port 80 forwarding to the app, a TLS 1.0 policy or an HTTPS listener with no certificate is caught", () => {
  const t = clone(t0);
  for (const [, l] of of(t, "AWS::ElasticLoadBalancingV2::Listener")) {
    const p = l.Properties!;
    if (p.Protocol === "HTTP") p.DefaultActions = [{ Type: "forward", TargetGroupArn: { Ref: "X" } }];
    else { p.SslPolicy = "ELBSecurityPolicy-2016-08"; p.Certificates = []; }
  }
  const f = listenerFindings(t).join("\n");
  for (const w of ["more than a redirect to HTTPS", "allows below TLS 1.2", "no certificate"]) assert.ok(f.includes(w), `missing "${w}" in:\n${f}`);
  const t2 = clone(t0); // a listener rule forwarding on port 80 also counts
  const http = of(t2, "AWS::ElasticLoadBalancingV2::Listener").find(([, l]) => l.Properties!.Protocol === "HTTP")![0];
  t2.Resources!.Sneak = { Type: "AWS::ElasticLoadBalancingV2::ListenerRule", Properties: { ListenerArn: { Ref: http }, Actions: [{ Type: "forward" }] } };
  assert.equal(listenerFindings(t2).length, 1);
});

test("PF-8b fail: a certificate for the apex only, or a wildcard record pointing elsewhere, is caught", () => {
  const t = clone(t0);
  for (const [, c] of of(t, "AWS::CertificateManager::Certificate")) c.Properties!.DomainName = DEFAULT_DOMAIN;
  assert.deepEqual(wildcardFindings(t, DEFAULT_DOMAIN), [`no certificate for *.${DEFAULT_DOMAIN}`]);
  const t2 = clone(t0);
  for (const [, r] of of(t2, "AWS::Route53::RecordSet")) if (r.Properties!.Name === `*.${DEFAULT_DOMAIN}.`) r.Properties!.AliasTarget = { DNSName: "elsewhere.example.com", HostedZoneId: "Z1" };
  assert.ok(wildcardFindings(t2, DEFAULT_DOMAIN).some((l) => l.includes("does not point at the load balancer")));
});

test("PF-8b fail: the service holding the owner's address, or the migration task holding the app's, is caught", () => {
  const t = clone(t0);
  const { service, migration } = taskDefinitions(t);
  const m = (migration![1].Properties!.ContainerDefinitions as C[])[0], s = svcContainer(t);
  const [ownerRef, appRef] = [m.Secrets[0].ValueFrom, s.Secrets.find((x) => x.Name === "APP_DATABASE_URL")!.ValueFrom];
  m.Secrets[0].ValueFrom = appRef; s.Secrets.find((x) => x.Name === "APP_DATABASE_URL")!.ValueFrom = ownerRef;
  const f = roleFindings(t, "production").join("\n");
  assert.ok(f.includes("migration task's DATABASE_URL") && f.includes("service's APP_DATABASE_URL is") && f.includes("holds the owner's address"), f);
  const t3 = clone(t0); svcContainer(t3).Secrets.find((x) => x.Name === "DATABASE_URL")!.ValueFrom = appRef; // re-review n1: the app role cannot start pg-boss
  assert.ok(roleFindings(t3, "production").some((l) => l.includes("the job runner needs the owner's address")));
  void service;
  const t2 = clone(t0); // no migration task at all
  for (const [id] of of(t2, "AWS::ECS::TaskDefinition")) if (id !== taskDefinitions(t2).service![0]) delete t2.Resources![id];
  assert.deepEqual(roleFindings(t2, "production"), ["no migration task (a task definition running prisma migrate deploy)"]);
});

test("PF-8b fail: SES without DKIM, its records missing, no SPF or no DMARC is caught", () => {
  const t = clone(t0);
  for (const [, r] of of(t, "AWS::SES::EmailIdentity")) r.Properties!.DkimAttributes = { SigningEnabled: false };
  for (const [id, r] of of(t, "AWS::Route53::RecordSet")) if (r.Properties!.Type === "CNAME" || r.Properties!.Type === "TXT") delete t.Resources![id];
  const f = mailFindings(t, DEFAULT_DOMAIN).join("\n");
  for (const w of ["DKIM signing off", "three DKIM records", "no SPF", "no DMARC"]) assert.ok(f.includes(w), `missing "${w}" in:\n${f}`);
});

test("PF-8b fail: two kinds of user on one pool, a pool with no client, a staff pool without two-step are caught", () => {
  const t = clone(t0);
  const pools = of(t, "AWS::Cognito::UserPool");
  const [own] = pools.find(([, p]) => String(p.Properties!.UserPoolName).endsWith("-own-staff"))!;
  const [staff] = pools.find(([, p]) => String(p.Properties!.UserPoolName).endsWith("-staff") && !String(p.Properties!.UserPoolName).endsWith("own-staff"))!;
  for (const [, c] of of(t, "AWS::Cognito::UserPoolClient")) if ((c.Properties!.UserPoolId as { Ref: string }).Ref === own) c.Properties!.UserPoolId = { Ref: staff };
  delete t.Resources![own];
  t.Resources![staff].Properties!.MfaConfiguration = "OPTIONAL";
  const f = poolFindings(t, "production", DEFAULT_DOMAIN).join("\n");
  for (const w of ["not the three separate", "2 app clients", "without required two-step"]) assert.ok(f.includes(w), `missing "${w}" in:\n${f}`);
});

test("PF-8b synth still needs no keys: no account lookup, no missing context, every stack's account left unresolved", () => {
  const saved = { ...process.env };
  for (const k of Object.keys(process.env)) if (k.startsWith("AWS_") || k.startsWith("CDK_DEFAULT_")) delete process.env[k];
  try {
    const asm = buildApp().app.synth();
    assert.deepEqual(asm.manifest.missing ?? [], []); // a HostedZone.fromLookup or Vpc.fromLookup would be listed here
    for (const st of asm.stacks) assert.equal(st.environment.account, "unknown-account", st.stackName);
    const { app: looked } = buildApp(); // and a lookup is seen (review m3): it needs an account at synth
    route53.HostedZone.fromLookup(new Stack(looked, "lookup", { env: { account: "111111111111", region: "ca-central-1" } }), "Looked", { domainName: "example.org" });
    let missing: unknown[]; try { missing = looked.synth().manifest.missing ?? []; } catch (e) { missing = [String(e)]; } // listed, or refused at synth
    assert.ok(missing.length > 0);
  } finally { Object.assign(process.env, saved); }
});

test("PF-8b the domain is a parameter (review t1): -c xr:domain moves production's zone, certificate and SES identity", () => { const p = allStacks(buildApp({ context: { "xr:domain": "example.org" } }).app).find((x) => x.name === "xr-production")!;
  assert.deepEqual([...wildcardFindings(p.template, "example.org"), ...mailFindings(p.template, "example.org")], []); assert.ok(wildcardFindings(t0, "example.org").length > 0); }); // and the default domain does not pass for it
test("PF-8b staging never accepts a live Stripe key (Lead 13 ruling 3): staging runs as test, production as production, no Sample seed", () => {
  const src = readFileSync(join(HERE, "..", "..", "..", "api", "src", "platform", "config", "settings.ts"), "utf8");
  assert.match(src, /\/\^\(sk\|rk\)_live_\/\.test\(stripeKey\) && environment !== "production"/); // the loader's rule this relies on
  const staging = real.find((x) => x.name === "xr-staging")!.template;
  assert.equal(svcContainer(staging).Environment.find((e) => e.Name === "PLATFORM_ENVIRONMENT")!.Value, "test");
  const t = clone(staging); // staging set to production would accept a live key: caught
  svcContainer(t).Environment.find((e) => e.Name === "PLATFORM_ENVIRONMENT")!.Value = "production";
  svcContainer(t).Environment.push({ Name: "PLATFORM_SAMPLE_SEED", Value: "on" });
  const f = taskSettingFindings(t, SETTINGS, "staging").join("\n");
  assert.ok(f.includes('is "production", not "test"') && f.includes("PLATFORM_SAMPLE_SEED is set"), f);
});

test("PF-8b's widening of PF-8rc's guards stays narrow: actions per service, \"*\" for the token only, the digest parameter only, key grants via Secrets Manager only", () => {
  const home = real.find((x) => x.name === "xr-production")!;
  const swap = (fn: (t: Template) => void) => { const t = clone(home.template); fn(t); return [{ ...home, template: t }]; };
  const roleOf = (t: Template, svc: string) => of(t, "AWS::IAM::Role").find(([, r]) => JSON.stringify(r.Properties!.AssumeRolePolicyDocument).includes(svc))![0];
  const pol = (t: Template, role: string, Action: unknown, Resource: unknown) => { t.Resources![`X${Object.keys(t.Resources!).length}`] = { Type: "AWS::IAM::Policy", Properties: { Roles: [{ Ref: role }], PolicyDocument: { Statement: [{ Effect: "Allow", Action, Resource }], Version: "2012-10-17" } } }; };
  const b = bypassFindings(swap((t) => {
    const ecs = roleOf(t, "ecs-tasks"), bak = roleOf(t, "backup.amazonaws.com");
    pol(t, ecs, "iam:PassRole", { "Fn::GetAtt": [ecs, "Arn"] });     // an ECS role may not pass roles
    pol(t, bak, "ses:SendEmail", { "Fn::GetAtt": [bak, "Arn"] });     // the Backup role does not get ECS's actions
    pol(t, ecs, "secretsmanager:GetSecretValue", "*");                // "*" for a secret read
    pol(t, bak, "ecr:GetAuthorizationToken", "*");                    // "*" only for an ECS role's token
  })).join("\n");
  for (const w of ["allows iam:PassRole", "allows ses:SendEmail", 'allows on "*"']) assert.ok(b.includes(w), `missing "${w}" in:\n${b}`);
  const b2 = bypassFindings(swap((t) => { // re-break RB-1, RB-2, review r1, r2, a second trust statement
    const { service } = taskDefinitions(t); const td = service![1].Properties as Record<string, { "Fn::GetAtt": [string] }>;
    const exec = td.ExecutionRoleArn["Fn::GetAtt"][0];
    pol(t, exec, "ses:SendEmail", { "Fn::GetAtt": [exec, "Arn"] });
    pol(t, exec, "secretsmanager:GetSecretValue", { "Fn::Join": ["", ["arn:aws:secretsmanager:ca-central-1:999999999999:secret:", { Ref: exec }]] });
    service![1].Properties!.TaskRoleArn = "arn:aws:iam::111111111111:role/Admin";
    of(t, "AWS::ECR::Repository")[0][1].Properties!.RepositoryPolicyText = { Statement: [{ Effect: "Allow", Principal: "*", Action: "ecr:*" }] }; of(t, "AWS::Cognito::UserPool")[0][1].Properties!.LambdaConfig = { PreSignUp: "arn:aws:lambda:ca-central-1:1:function:x" }; // review s1
    (t.Resources![roleOf(t, "backup.amazonaws.com")].Properties!.AssumeRolePolicyDocument as { Statement: unknown[] }).Statement.push({ Effect: "Allow", Action: "sts:AssumeRole", Principal: { Service: "ecs-tasks.amazonaws.com" } });
  })).join("\n");
  for (const w of ["allows ses:SendEmail, not on the allow list (ecr:", "999999999999", "TaskRoleArn names", "Cognito::UserPool): a Lambda trigger", "ECR::Repository): a Lambda trigger or repository policy", "allows kms:Decrypt, not on the allow list ()"]) assert.ok(b2.includes(w), `missing "${w}" in:\n${b2}`);
  assert.equal(b.split("\n").filter((l) => l.includes('allows on "*"')).length, 2);
  const r = regionFindings(swap((t) => { for (const p of Object.values(t.Parameters as Record<string, Record<string, unknown>>)) delete p.AllowedPattern; }), REGION_ALLOW);
  assert.ok(r.some((l) => l.includes("a parameter set at deploy time (AppImageDigest")), r.join("\n")); // a free-text parameter is still refused
  const k = resourcePolicyFindings(swap((t) => {
    const st = (of(t, "AWS::KMS::Key")[0][1].Properties!.KeyPolicy as { Statement: Record<string, unknown>[] }).Statement;
    const grant = st.find((x) => JSON.stringify(x.Principal).includes("ExecutionRole"))!;
    st.push({ ...grant, Condition: undefined });                                                       // no ViaService
    st.push({ ...grant, Principal: { AWS: { "Fn::GetAtt": [roleOf(t, "backup.amazonaws.com"), "Arn"] } } }); // not an ECS role
    const task = (taskDefinitions(t).service![1].Properties!.TaskRoleArn as { "Fn::GetAtt": [string] })["Fn::GetAtt"][0];
    st.push({ ...grant, Principal: { AWS: { "Fn::GetAtt": [task, "Arn"] } } });                     // a task role (review r3)
    st.push({ ...grant, Principal: { ...(grant.Principal as object), Service: "s3.amazonaws.com" } }); // an extra principal key
  }));
  assert.equal(k.length, 4, k.join("\n"));
});

test("PF-8b F1 fail: a container with no log driver, another driver, another group or another region is caught", () => {
  const t = clone(t0); const { service, migration } = taskDefinitions(t);
  type L = { LogConfiguration?: { LogDriver: string; Options: Record<string, unknown> } };
  const svc = (service![1].Properties!.ContainerDefinitions as L[])[0], mig = (migration![1].Properties!.ContainerDefinitions as L[])[0];
  delete svc.LogConfiguration;                                           // main b04f84f1e: logs nowhere
  mig.LogConfiguration!.Options["awslogs-group"] = "/some/other/group";
  assert.deepEqual(logFindings(t, "production"), ["service/studio: log driver null, not awslogs", 'migration/migrate: logs to "/some/other/group", not /xr/production/app']);
  const t2 = clone(t0); const { service: s2, migration: m2 } = taskDefinitions(t2);
  (s2![1].Properties!.ContainerDefinitions as L[])[0].LogConfiguration!.LogDriver = "json-file";
  (m2![1].Properties!.ContainerDefinitions as L[])[0].LogConfiguration!.Options["awslogs-region"] = "us-east-1";
  assert.deepEqual(logFindings(t2, "production"), ['service/studio: log driver "json-file", not awslogs', 'migration/migrate: logs in "us-east-1", not ca-central-1']);
  const t3 = clone(t0);                                                  // review m1: a log grant on another resource
  const pols = of(t3, "AWS::IAM::Policy").map(([, r]) => r.Properties!.PolicyDocument as { Statement: { Action: unknown; Resource: unknown }[] });
  const logSt = pols.flatMap((d) => d.Statement).filter((x) => JSON.stringify(x.Action).includes("logs:"));
  assert.equal(logSt.length, 2); logSt[0].Resource = "*"; logSt[1].Resource = { "Fn::GetAtt": [of(t3, "AWS::S3::Bucket")[0][0], "Arn"] };
  const m1 = logFindings(t3, "production");
  assert.equal(m1.length, 2, m1.join("\n")); assert.ok(m1.every((l) => / allows logs:CreateLogStream, logs:PutLogEvents on .*, not the \/xr\/production\/app group's ARN alone$/.test(l)), m1.join("\n"));
  const wrong = logFindings(t0, "staging");                              // the production group is not staging's (2 containers, 2 grants)
  assert.equal(wrong[0], "0 log groups named /xr/staging/app, not one"); assert.equal(wrong.length, 5, wrong.join("\n"));
});

test("PF-8b F2b the suffix follows -c xr:domain: a new staging domain gives staging.<it> in the task, zone and certificate", () => {
  const stacks = allStacks(buildApp({ context: { "xr:domain": "example-test.com" } }).app);
  const st = stacks.find((x) => x.name === "xr-staging")!.template, pr = stacks.find((x) => x.name === "xr-production")!.template;
  assert.equal(svcContainer(st).Environment.find((e) => e.Name === "PLATFORM_ADDRESS_SUFFIX")!.Value, "staging.example-test.com");
  assert.deepEqual([...addressSuffixFindings(st, "staging.example-test.com"), ...addressSuffixFindings(pr, "example-test.com")], []);
  assert.deepEqual(addressSuffixFindings(st, "staging.expatready.com"), [`PLATFORM_ADDRESS_SUFFIX is "staging.example-test.com", not this stack's domain "staging.expatready.com"`]); // the old domain does not pass for it
});

test("PF-8b F2b fail: the suffix missing, the production domain on staging, or a domain with no zone is caught", () => {
  const st = real.find((x) => x.name === "xr-staging")!.template, d = "staging.expatready.com";
  const t = clone(st); const c = svcContainer(t); c.Environment = c.Environment.filter((e) => e.Name !== "PLATFORM_ADDRESS_SUFFIX");
  assert.deepEqual(addressSuffixFindings(t, d), ['PLATFORM_ADDRESS_SUFFIX is null, not this stack\'s domain "staging.expatready.com"', "PLATFORM_ADDRESS_SUFFIX null is no hosted zone of this stack", "PLATFORM_ADDRESS_SUFFIX null has no wildcard certificate in this stack"]);
  const t2 = clone(st); svcContainer(t2).Environment.find((e) => e.Name === "PLATFORM_ADDRESS_SUFFIX")!.Value = "expatready.com";
  assert.equal(addressSuffixFindings(t2, d).length, 3);
  const t3 = clone(st); for (const [, z] of of(t3, "AWS::Route53::HostedZone")) z.Properties!.Name = "other.example.";
  assert.deepEqual(addressSuffixFindings(t3, d), ['PLATFORM_ADDRESS_SUFFIX "staging.expatready.com" is no hosted zone of this stack']);
});

// --- PF-8b F3: no-domain mode (-c xr:domain=none -c xr:certArn=<arn>): staging with no zone, DNS certificate or SES;
// production unchanged. The ARN is context written into the template, never a deploy parameter.
const ARN = "arn:aws:acm:ca-central-1:123456789012:certificate/0f1e2d3c-4b5a-6978-8a9b-0c1d2e3f4a5b";
const ndApp = (extra: Record<string, unknown> = {}) => allStacks(buildApp({ context: { "xr:domain": NO_DOMAIN, "xr:sesSender": "verified@sample.example", "xr:certArn": ARN, ...extra } }).app);
const nd = ndApp();
const ndStaging = nd.find((x) => x.name === "xr-staging")!.template, ndProduction = nd.find((x) => x.name === "xr-production")!.template;
const count = (t: Template, type: string) => of(t, type).length;
const desired = (t: Template) => of(t, "AWS::ECS::Service")[0][1].Properties!.DesiredCount;
const params = (t: Template) => Object.keys(t.Parameters ?? {}).filter((k) => k !== "BootstrapVersion").map((k) => k.replace(/[0-9A-F]{8}$/, "")).sort();

test("PF-8b F3 domain set (as today): a hosted zone, a DNS-validated wildcard certificate and the SES identity; the same three deploy parameters (DD-3 added the migrate digest)", () => {
  for (const s of real) {
    assert.ok(count(s.template, "AWS::Route53::HostedZone") === 1 && count(s.template, "AWS::SES::EmailIdentity") === 1, s.name);
    assert.ok(of(s.template, "AWS::CertificateManager::Certificate").some(([, c]) => c.Properties?.ValidationMethod === "DNS"), s.name);
    assert.deepEqual(params(s.template), ["AppImageDigest", "AppMigrateImageDigest", "OnCallEmail"], s.name);
    assert.equal(of(s.template, "AWS::ElasticLoadBalancingV2::LoadBalancer")[0][1].Properties!.Name, undefined, s.name); // CDK's generated name, as before (a fixed name would replace it)
    assert.ok(noDomainFindings(s.template).length >= 4, s.name); // the no-domain check fails a domain stack
  }
});

test("PF-8b F3 no domain: staging has no zone, DNS record, issued certificate or SES; HTTPS serves the imported certificate; no new parameter; the app's host is the load balancer's", () => {
  assert.deepEqual(noDomainFindings(ndStaging), []);
  for (const type of ["AWS::Route53::HostedZone", "AWS::Route53::RecordSet", "AWS::CertificateManager::Certificate", "AWS::SES::EmailIdentity"]) assert.equal(count(ndStaging, type), 0, type);
  assert.deepEqual(params(ndStaging), ["AppImageDigest", "AppMigrateImageDigest", "OnCallEmail"]);
  assert.ok(JSON.stringify(ndStaging).includes(`"CertificateArn":"${ARN}"`));
});

test("PF-8b F3 no domain: production keeps its domain byte for byte, and the service refuses no-domain mode for production", () => {
  assert.equal(JSON.stringify(ndProduction), JSON.stringify(t0));
  assert.throws(() => new AppService(new Stack(), "X", { stage: "production", domain: NO_DOMAIN, certArn: ARN } as never), /xr:domain=none is for staging only/);
});

test("PF-8b F3 xr:certArn: required in no-domain mode, an ACM ARN in ca-central-1 only, refused with a domain", () => {
  for (const bad of [undefined, "", "arn:aws:acm:us-east-1:123456789012:certificate/0f1e2d3c-4b5a-6978-8a9b-0c1d2e3f4a5b", "arn:aws:iam::123456789012:server-certificate/x", `${ARN} `, "*"])
    assert.throws(() => ndApp({ "xr:certArn": bad }), /xr:domain=none needs -c xr:certArn/, String(bad));
  assert.throws(() => buildApp({ context: { "xr:certArn": ARN } }), /xr:certArn is for xr:domain=none only/);
});

test("PF-8b F3 no domain: every estate guard still passes (region, bypass, resource policies, types, and the service's own checks)", () => {
  assert.deepEqual([...regionFindings(nd, REGION_ALLOW), ...bypassFindings(nd), ...resourcePolicyFindings(nd), ...typeFindings(nd), ...wafAppFindings(nd, "count")], []);
  assert.deepEqual([...taskSettingFindings(ndStaging, SETTINGS, "staging"), ...secretReadFindings(ndStaging), ...spreadFindings(ndStaging), ...exposureFindings(ndStaging), ...listenerFindings(ndStaging),
    ...roleFindings(ndStaging, "staging"), ...poolFindings(ndStaging, "staging", NO_DOMAIN), ...imageFindings(ndStaging), ...logFindings(ndStaging, "staging")], []);
});

test("PF-8b F3 fail: a zone left in, a listener on another or a non-ACM certificate, the suffix not the load balancer's, a capitalised name, an SES grant, are caught", () => {
  const t = clone(ndStaging);
  t.Resources!.StrayZone = { Type: "AWS::Route53::HostedZone", Properties: { Name: "x.example." } };
  const [, https] = of(t, "AWS::ElasticLoadBalancingV2::Listener").find(([, l]) => l.Properties?.Protocol === "HTTPS")!;
  https.Properties!.Certificates = [{ CertificateArn: "arn:aws:iam::123456789012:server-certificate/x" }];
  svcContainer(t).Environment.find((e) => e.Name === "PLATFORM_ADDRESS_SUFFIX")!.Value = "staging.expatready.com";
  of(t, "AWS::ElasticLoadBalancingV2::LoadBalancer")[0][1].Properties!.Name = "XR-Staging-App";
  t.Resources!.StrayGrant = { Type: "AWS::IAM::Policy", Properties: { PolicyDocument: { Statement: [{ Effect: "Allow", Action: "ses:SendEmail", Resource: "*" }] } } };
  for (const [id, l] of of(t, "AWS::ElasticLoadBalancingV2::Listener")) if (l.Properties?.Port === 80) delete t.Resources![id];
  const f = noDomainFindings(t);
  // SES-SENDER: the stray SES grant is now named four ways (a second SES statement, its action, its resource, no task role)
  assert.equal(f.length, 9, f.join("\n"));
  for (const w of ["StrayZone: AWS::Route53::HostedZone", "not one imported ACM certificate", "not the load balancer's AWS name", "is not fixed lower case", "StrayGrant: an SES grant on \"*\"", "2 SES statements in no-domain mode", "port 80 does not redirect"]) assert.ok(f.some((l) => l.includes(w)), w);
  const t3 = clone(ndStaging); // an ARN with something before it (break 6: the pattern is anchored)
  of(t3, "AWS::ElasticLoadBalancingV2::Listener").find(([, l]) => l.Properties?.Protocol === "HTTPS")![1].Properties!.Certificates = [{ CertificateArn: `x${ARN}` }];
  assert.deepEqual(noDomainFindings(t3).filter((l) => l.includes("not one imported ACM certificate")).length, 1);
});

test("PF-8b F3 xr:serviceTasks: default 2; 0 for staging's first deploy (either mode), production always 2; anything else refused", () => {
  assert.equal(desired(t0), MIN_TASKS); assert.equal(desired(ndStaging), MIN_TASKS);
  for (const zero of ["0", 0]) {
    const st = ndApp({ "xr:serviceTasks": zero }).find((x) => x.name === "xr-staging")!.template;
    assert.equal(desired(st), 0, String(zero));
    assert.ok(spreadFindings(st).length > 0); // the two-task rule says so: 0 is a deliberate first-deploy setting, never the default
  }
  assert.equal(desired(allStacks(buildApp({ context: { "xr:serviceTasks": "2" } }).app).find((x) => x.name === "xr-production")!.template), 2);
  const zeroApp = allStacks(buildApp({ context: { "xr:serviceTasks": "0" } }).app);
  assert.equal(desired(zeroApp.find((x) => x.name === "xr-production")!.template), 2); // break 2: never 0 on production
  assert.equal(desired(zeroApp.find((x) => x.name === "xr-staging")!.template), 0);
  assert.throws(() => new AppService(new Stack(), "X", { stage: "production", serviceTasks: 0 } as never), /xr:serviceTasks=0 is for staging only/);
  for (const bad of ["3", "-1", "two", "", " 0", " 1", "1.0", "01", "2.0", "02", [0], [1], [2], true]) assert.throws(() => buildApp({ context: { "xr:serviceTasks": bad } }), /xr:serviceTasks must be 0 or 1 or 2 \(default 2\)/, JSON.stringify(bad));
});

test("R1.1 staging may run one app copy: xr:serviceTasks=1 is accepted for staging (either mode) and refused for production", () => {
  for (const one of ["1", 1]) {
    const domainApp = allStacks(buildApp({ context: { "xr:serviceTasks": one } }).app);
    assert.equal(desired(domainApp.find((x) => x.name === "xr-staging")!.template), 1, String(one));
    assert.equal(desired(domainApp.find((x) => x.name === "xr-production")!.template), 2, String(one)); // production ignores staging's context
    assert.equal(desired(ndApp({ "xr:serviceTasks": one }).find((x) => x.name === "xr-staging")!.template), 1, String(one));
  }
  assert.ok(spreadFindings(allStacks(buildApp({ context: { "xr:serviceTasks": "1" } }).app).find((x) => x.name === "xr-staging")!.template).length > 0);
  // Copilot on #4774: a one-task rollout never drops to zero: the new copy starts beside the old one, and a failed one rolls back
  for (const t of [allStacks(buildApp({ context: { "xr:serviceTasks": "1" } }).app).find((x) => x.name === "xr-staging")!.template, ndApp({ "xr:serviceTasks": "1" }).find((x) => x.name === "xr-staging")!.template]) {
    const dc = of(t, "AWS::ECS::Service")[0][1].Properties!.DeploymentConfiguration as Record<string, unknown>;
    assert.equal(dc?.MinimumHealthyPercent, 100); assert.equal(dc?.MaximumPercent, 200);
    assert.deepEqual(dc?.DeploymentCircuitBreaker, { Enable: true, Rollback: true });
  } // the two-task rule still names it: one copy is a deliberate staging setting
  for (const one of [1, "1"]) assert.throws(() => new AppService(new Stack(), "X", { stage: "production", serviceTasks: one } as never), /xr:serviceTasks=1 is for staging only: production always runs 2 tasks/, String(one));
});

test("PF-8b F3 xr:domain: a lower-case domain or exactly none; a near miss is refused, never built as a zone that cannot validate", () => {
  for (const bad of ["None", "NONE", "none.", " none", "", "example", "Example.org", "example.org."]) assert.throws(() => buildApp({ context: { "xr:domain": bad } }), /xr:domain must be a lower-case domain/, bad);
  assert.doesNotThrow(() => buildApp({ context: { "xr:domain": "example-test.com" } }));
});

test("QA-643 pass: each staff pool takes a passkey with user verification as both steps, relying party the stack's domain; the clients' pool does not", () => {
  for (const s of real) {
    const pools = of(s.template, "AWS::Cognito::UserPool"), clients = of(s.template, "AWS::Cognito::UserPoolClient");
    for (const [id, p] of pools) {
      const staff = /-(own-)?staff$/.test(String(p.Properties!.UserPoolName)), P = p.Properties as Record<string, any>;
      const flows = clients.find(([, c]) => (c.Properties!.UserPoolId as { Ref: string }).Ref === id)![1].Properties!.ExplicitAuthFlows as string[];
      assert.equal(P.MfaConfiguration, staff ? "ON" : "OPTIONAL", id);
      assert.deepEqual(P.Policies?.SignInPolicy?.AllowedFirstAuthFactors, staff ? ["PASSWORD", "WEB_AUTHN"] : undefined, id);
      assert.equal(P.WebAuthnFactorConfiguration, staff ? "MULTI_FACTOR_WITH_USER_VERIFICATION" : undefined, id);
      assert.equal(P.WebAuthnUserVerification, staff ? "required" : undefined, id);
      assert.equal(P.WebAuthnRelyingPartyID, staff ? domainOf(s.name) : undefined, id);
      assert.equal(P.UserPoolTier, "ESSENTIALS", id);
      // PF-4bs (Lead 23, 24 Nov): a staff client signs in through our API's admin password flow; with passkeys (a domain) it
      // also allows USER_AUTH, which Cognito's passkey calls need on the token's own client (R1.5 PF-4bp-stg)
      assert.deepEqual([...flows].sort(), staff ? ["ALLOW_ADMIN_USER_PASSWORD_AUTH", "ALLOW_REFRESH_TOKEN_AUTH", "ALLOW_USER_AUTH"] : ["ALLOW_REFRESH_TOKEN_AUTH", "ALLOW_USER_SRP_AUTH"], id);
    }
  }
});

test("QA-643 fail: a passkey off, an extra first factor, an email or SMS second step, a remembered device, one without user verification, a passkey as one factor only, another relying party, the Lite tier, a staff client with any flow but the admin password flow and refresh (PF-4bs), and with a domain USER_AUTH (R1.5 PF-4bp-stg), are caught", () => {
  const cases: [string, (P: Record<string, any>, c: Record<string, any>) => void][] = [
    ["not exactly a password and a passkey", (P) => { P.Policies.SignInPolicy.AllowedFirstAuthFactors = ["PASSWORD"]; }],
    ["not exactly a password and a passkey", (P) => { delete P.Policies.SignInPolicy; }],
    ["not exactly a password and a passkey", (P) => { P.Policies.SignInPolicy.AllowedFirstAuthFactors = ["PASSWORD", "WEB_AUTHN", "EMAIL_OTP"]; }],
    ["not the authenticator app only", (P) => { P.EnabledMfas = ["EMAIL_OTP"]; }],
    ["not the authenticator app only", (P) => { P.EnabledMfas = ["SOFTWARE_TOKEN_MFA", "SMS_MFA"]; }],
    ["could skip the second step", (P) => { P.DeviceConfiguration = { ChallengeRequiredOnNewDevice: false, DeviceOnlyRememberedOnUserPrompt: false }; }],
    ["not the admin password flow, refresh and USER_AUTH only", (_P, c) => { c.ExplicitAuthFlows = [...c.ExplicitAuthFlows, "ALLOW_USER_PASSWORD_AUTH"]; }],
    ["not the admin password flow, refresh and USER_AUTH only", (_P, c) => { c.ExplicitAuthFlows = [...c.ExplicitAuthFlows, "ALLOW_CUSTOM_AUTH"]; }],
    ["user verification \"preferred\", not required", (P) => { P.WebAuthnUserVerification = "preferred"; }],
    ["a passkey is \"SINGLE_FACTOR\"", (P) => { P.WebAuthnFactorConfiguration = "SINGLE_FACTOR"; }],
    ["a passkey is null", (P) => { delete P.WebAuthnFactorConfiguration; }],
    ["relying party \"evil.example\", not expatready.com", (P) => { P.WebAuthnRelyingPartyID = "evil.example"; }],
    ["tier \"LITE\" has no passkey sign-in", (P) => { P.UserPoolTier = "LITE"; }],
    ["not the admin password flow, refresh and USER_AUTH only", (_P, c) => { c.ExplicitAuthFlows = ["ALLOW_USER_SRP_AUTH", "ALLOW_REFRESH_TOKEN_AUTH"]; }],
    ["not the admin password flow, refresh and USER_AUTH only", (_P, c) => { c.ExplicitAuthFlows = c.ExplicitAuthFlows.filter((f: string) => f !== "ALLOW_USER_AUTH"); }],
  ];
  for (const name of ["-staff", "-own-staff"]) for (const [want, breakIt] of cases) {
    const t = clone(t0);
    const [id, p] = of(t, "AWS::Cognito::UserPool").find(([, x]) => String(x.Properties!.UserPoolName) === `xr-production${name}`)!;
    const c = of(t, "AWS::Cognito::UserPoolClient").find(([, x]) => (x.Properties!.UserPoolId as { Ref: string }).Ref === id)![1];
    breakIt(p.Properties as Record<string, any>, c.Properties as Record<string, any>);
    const f = poolFindings(t, "production", DEFAULT_DOMAIN).join("\n");
    assert.ok(f.includes(`${id}: `) && f.includes(want), `${name}: missing "${want}" in:\n${f}`);
  }
  // no domain: each passkey setting on its own, another first factor, a wider client, an email second step are caught
  const nd: [string, (P: Record<string, any>, c: Record<string, any>) => void][] = [
    ["not a password only (no domain)", (P) => { P.Policies.SignInPolicy = { AllowedFirstAuthFactors: ["PASSWORD", "WEB_AUTHN"] }; }],
    ["not a password only (no domain)", (P) => { P.Policies.SignInPolicy = { AllowedFirstAuthFactors: ["PASSWORD", "EMAIL_OTP"] }; }],
    ["passkeys on with no domain", (P) => { P.WebAuthnRelyingPartyID = "example.com"; }],
    ["passkeys on with no domain", (P) => { P.WebAuthnFactorConfiguration = "MULTI_FACTOR_WITH_USER_VERIFICATION"; }],
    ["passkeys on with no domain", (P) => { P.WebAuthnUserVerification = "required"; }],
    ["not the admin password flow and refresh only", (_P, c) => { c.ExplicitAuthFlows = [...c.ExplicitAuthFlows, "ALLOW_USER_AUTH"]; }],
    ["not the admin password flow and refresh only", (_P, c) => { c.ExplicitAuthFlows = ["ALLOW_USER_SRP_AUTH", "ALLOW_REFRESH_TOKEN_AUTH"]; }],
    ["not the authenticator app only", (P) => { P.EnabledMfas = ["EMAIL_OTP"]; }],
  ];
  for (const [want, breakIt] of nd) {
    const t = clone(ndStaging);
    const [id, p] = of(t, "AWS::Cognito::UserPool").find(([, x]) => String(x.Properties!.UserPoolName) === "xr-staging-staff")!;
    const c = of(t, "AWS::Cognito::UserPoolClient").find(([, x]) => (x.Properties!.UserPoolId as { Ref: string }).Ref === id)![1];
    breakIt(p.Properties as Record<string, any>, c.Properties as Record<string, any>);
    const f = poolFindings(t, "staging", NO_DOMAIN).join("\n");
    assert.ok(f.includes(want), `no domain: missing "${want}" in:\n${f}`);
  }
  // the clients' pool: passkeys or sign-in factors there are PF-4p's decision, caught until then
  for (const breakIt of [(P: Record<string, any>) => { P.WebAuthnRelyingPartyID = "evil.example"; }, (P: Record<string, any>) => { P.Policies.SignInPolicy = { AllowedFirstAuthFactors: ["PASSWORD", "EMAIL_OTP"] }; }]) {
    const t = clone(t0);
    breakIt(of(t, "AWS::Cognito::UserPool").find(([, x]) => String(x.Properties!.UserPoolName) === "xr-production-clients")![1].Properties as Record<string, any>);
    assert.ok(poolFindings(t, "production", DEFAULT_DOMAIN).join("\n").includes("PF-4p has not decided"));
  }
});

test("PF-4br part 2 pass: the firm staff client's refresh token lasts 28 days (AG1-D20 (2), the tech lead on #5530); the other clients keep Cognito's default", () => {
  assert.equal(STAFF_REFRESH_MINUTES, 28 * 24 * 60);
  for (const s of [...real, { name: "xr-staging", template: ndStaging }]) {
    const pools = of(s.template, "AWS::Cognito::UserPool"), clients = of(s.template, "AWS::Cognito::UserPoolClient");
    for (const [id, p] of pools) {
      const firmStaff = /-staff$/.test(String(p.Properties!.UserPoolName)) && !/-own-staff$/.test(String(p.Properties!.UserPoolName));
      const c = clients.find(([, x]) => (x.Properties!.UserPoolId as { Ref: string }).Ref === id)![1].Properties as Record<string, any>;
      assert.equal(c.RefreshTokenValidity, firmStaff ? STAFF_REFRESH_MINUTES : undefined, `${s.name} ${id}`);
      assert.equal(c.TokenValidityUnits?.RefreshToken, firmStaff ? "minutes" : undefined, `${s.name} ${id}`);
    }
    assert.deepEqual(poolFindings(s.template, stageOf(s.name), s.template === ndStaging ? NO_DOMAIN : domainOf(s.name)), [], s.name);
  }
});

test("PF-4br part 2 pass (Lead 45 on #5530): the firm staff pool's Passkey client keeps the same 28-day refresh life; the own staff pool's Passkey client keeps Cognito's default", () => {
  const t = t0, pools = of(t, "AWS::Cognito::UserPool");
  for (const [id, p] of pools) {
    const name = String(p.Properties!.UserPoolName);
    if (!/-(own-)?staff$/.test(name)) continue;
    const pk = of(t, "AWS::Cognito::UserPoolClient").filter(([, x]) => (x.Properties!.UserPoolId as { Ref: string }).Ref === id && x.Properties!.GenerateSecret === true);
    assert.equal(pk.length, 1, name);
    const c = pk[0][1].Properties as Record<string, any>, firm = !/-own-staff$/.test(name);
    assert.equal(c.RefreshTokenValidity, firm ? STAFF_REFRESH_MINUTES : undefined, name);
    assert.equal(c.TokenValidityUnits?.RefreshToken, firm ? "minutes" : undefined, name);
  }
});

test("PF-4br part 2 fail (Lead 45 on #5530): the firm staff pool's Passkey client with Cognito's 30-day default, 10 years, no refresh life, or the wrong unit is caught", () => {
  const cases: [string, (c: Record<string, any>) => void][] = [
    ["lasts 43200 \"minutes\"", (c) => { c.RefreshTokenValidity = 30 * 24 * 60; }],
    ["lasts 5256000 \"minutes\"", (c) => { c.RefreshTokenValidity = 10 * 365 * 24 * 60; }],
    ["lasts null \"days\"", (c) => { delete c.RefreshTokenValidity; delete c.TokenValidityUnits; }],
    [`lasts ${STAFF_REFRESH_MINUTES} "hours"`, (c) => { c.TokenValidityUnits = { ...c.TokenValidityUnits, RefreshToken: "hours" }; }],
    [`lasts ${STAFF_REFRESH_DAYS} "days"`, (c) => { c.RefreshTokenValidity = STAFF_REFRESH_DAYS; c.TokenValidityUnits = { ...c.TokenValidityUnits, RefreshToken: "days" }; }],
  ];
  for (const [want, breakIt] of cases) {
    const t = clone(t0);
    const [id] = of(t, "AWS::Cognito::UserPool").find(([, x]) => String(x.Properties!.UserPoolName) === "xr-production-staff")!;
    const [cid, pk] = of(t, "AWS::Cognito::UserPoolClient").find(([, x]) => (x.Properties!.UserPoolId as { Ref: string }).Ref === id && x.Properties!.GenerateSecret === true)!;
    breakIt(pk.Properties as Record<string, any>);
    const f = poolFindings(t, "production", DEFAULT_DOMAIN).join("\n");
    assert.ok(f.includes(`${cid}: the Passkey client's refresh token ${want}`) && f.includes("28 days, AG1-D20 (2)"), `missing "${want}" in:\n${f}`);
  }
});

test("PF-4br part 2 fail: another refresh life (10 years, Cognito's 30-day default, one day short), another unit or none at all on the firm staff client is caught", () => {
  const cases: [string, (c: Record<string, any>) => void][] = [
    ["lasts 5256000 \"minutes\"", (c) => { c.RefreshTokenValidity = 10 * 365 * 24 * 60; }],
    ["lasts 43200 \"minutes\"", (c) => { c.RefreshTokenValidity = 30 * 24 * 60; }],
    ["lasts null \"days\"", (c) => { delete c.RefreshTokenValidity; delete c.TokenValidityUnits; }],
    [`lasts ${STAFF_REFRESH_MINUTES - 1440} \"minutes\"`, (c) => { c.RefreshTokenValidity = STAFF_REFRESH_MINUTES - 1440; }],
    [`lasts ${STAFF_REFRESH_DAYS} \"days\"`, (c) => { c.RefreshTokenValidity = STAFF_REFRESH_DAYS; c.TokenValidityUnits = { RefreshToken: "days" }; }],
  ];
  for (const [base, stage, domain] of [[t0, "production", DEFAULT_DOMAIN], [ndStaging, "staging", NO_DOMAIN]] as const) for (const [want, breakIt] of cases) {
    const t = clone(base);
    const [id] = of(t, "AWS::Cognito::UserPool").find(([, x]) => String(x.Properties!.UserPoolName) === `xr-${stage}-staff`)!;
    breakIt(of(t, "AWS::Cognito::UserPoolClient").find(([, x]) => (x.Properties!.UserPoolId as { Ref: string }).Ref === id)![1].Properties as Record<string, any>);
    const f = poolFindings(t, stage, domain).join("\n");
    assert.ok(f.includes(`${id}: its app client's refresh token ${want}`) && f.includes("28 days, AG1-D20 (2)"), `${stage} missing "${want}" in:\n${f}`);
  }
});

// STAGING-SYSTEM-POOL (Lead 2's ruling on #6529, option A): our own staff sign in on staging's own-staff pool
const tStaging = real.find((s) => s.name === "xr-staging")!.template;
const sysEnv = (t: Template) => svcContainer(t).Environment.filter((e) => e.Name.startsWith("PLATFORM_SYSTEM_"));
test("STAGING-SYSTEM-POOL pass: staging's service sets PLATFORM_SYSTEM_IDENTITY=cognito, the own-staff pool and its App client; production sets none", () => {
  assert.deepEqual(systemIdentityFindings(tStaging, "staging"), []);
  assert.deepEqual(systemIdentityFindings(t0, "production"), []);
  assert.deepEqual(sysEnv(tStaging).map((e) => e.Name).sort(), ["PLATFORM_SYSTEM_COGNITO_CLIENT_ID", "PLATFORM_SYSTEM_COGNITO_USER_POOL_ID", "PLATFORM_SYSTEM_IDENTITY"]);
  const pool = (sysEnv(tStaging).find((e) => e.Name === "PLATFORM_SYSTEM_COGNITO_USER_POOL_ID")!.Value as { Ref: string }).Ref;
  assert.equal(tStaging.Resources![pool].Properties!.UserPoolName, "xr-staging-own-staff");
  assert.equal(tStaging.Resources![pool].Properties!.MfaConfiguration, "ON");
  assert.deepEqual(sysEnv(t0), []);
  // the staging reset runs the service's own task definition (tools/staging-reset-task.sh), so it carries them too
  assert.equal(taskDefinitions(tStaging).service![1].Properties!.Family, "xrstagingAppTask7031B6E4");
});

test("STAGING-SYSTEM-POOL fail: the firm staff's pool, a missing or doubled setting, the stand-in, or production's settings are caught", () => {
  const firmPool = (t: Template) => svcContainer(t).Environment.find((e) => e.Name === "PLATFORM_COGNITO_USER_POOL_ID")!.Value;
  const firmClient = (t: Template) => svcContainer(t).Environment.find((e) => e.Name === "PLATFORM_COGNITO_CLIENT_ID")!.Value;
  const set = (t: Template, n: string, v: unknown) => { svcContainer(t).Environment.find((e) => e.Name === n)!.Value = v; };
  const cases: [string, "staging" | "production", (t: Template) => void, RegExp][] = [
    ["the firm staff's pool", "staging", (t) => set(t, "PLATFORM_SYSTEM_COGNITO_USER_POOL_ID", firmPool(t)), /not a plain Ref to xr-staging-own-staff|share one pool/],
    ["the firm staff's App client", "staging", (t) => set(t, "PLATFORM_SYSTEM_COGNITO_CLIENT_ID", firmClient(t)), /PLATFORM_SYSTEM_COGNITO_CLIENT_ID is .* not a plain Ref/],
    ["a typed pool id", "staging", (t) => set(t, "PLATFORM_SYSTEM_COGNITO_USER_POOL_ID", "ca-central-1_Other"), /not a plain Ref to xr-staging-own-staff/],
    ["the stand-in", "staging", (t) => set(t, "PLATFORM_SYSTEM_IDENTITY", "local"), /local stand-in/],
    ["the stand-in's key", "staging", (t) => svcContainer(t).Environment.push({ Name: "PLATFORM_SYSTEM_LOCAL_SECRET", Value: "x".repeat(40) }), /local stand-in/],
    ["the client missing", "staging", (t) => { const c = svcContainer(t); c.Environment = c.Environment.filter((e) => e.Name !== "PLATFORM_SYSTEM_COGNITO_CLIENT_ID"); }, /not exactly/],
    ["a setting named twice", "staging", (t) => svcContainer(t).Environment.push({ ...sysEnv(t)[0] }), /not exactly/],
    ["two-step off on the own-staff pool", "staging", (t) => { for (const [, r] of of(t, "AWS::Cognito::UserPool")) if (r.Properties!.UserPoolName === "xr-staging-own-staff") r.Properties!.MfaConfiguration = "OPTIONAL"; }, /two-step/],
    ["production signs our staff in", "production", (t) => svcContainer(t).Environment.push({ Name: "PLATFORM_SYSTEM_IDENTITY", Value: "cognito" }), /signs no ExpatReady staff in yet/],
    // break m4: the three settings, exactly as built, copied onto a task definition the service does not run (the migration task)
    ...(["staging", "production"] as const).map((stage) => [`the settings on the migration task (${stage})`, stage, (t: Template) => {
      const { service } = taskDefinitions(t), other = of(t, "AWS::ECS::TaskDefinition").find(([id]) => id !== service![0])!;
      (other[1].Properties!.ContainerDefinitions as { Environment?: unknown[] }[])[0].Environment = [...((other[1].Properties!.ContainerDefinitions as { Environment?: unknown[] }[])[0].Environment ?? []), ...sysEnv(tStaging)];
    }, /a task definition the service does not run/] as [string, "staging" | "production", (t: Template) => void, RegExp]),
  ];
  for (const [name, stage, plant, words] of cases) {
    const t = clone(stage === "staging" ? tStaging : t0); plant(t);
    const f = systemIdentityFindings(t, stage);
    assert.ok(f.some((l) => words.test(l)), `${name}: ${f.join("; ") || "no finding"}`);
  }
});
