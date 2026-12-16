// PF-8c's assertion tests for the deploy roles (lib/deploy-access.ts): staging's role admits only this repository's main,
// production's only its production environment, and each planted wider subject fails the check;
// each role's grants are exactly its stage's. Synth only: no AWS account, key or network. Run: npm test, in deploy/cdk.
import { test } from "node:test";
import assert from "node:assert/strict";
import { App } from "aws-cdk-lib";
import { Template as Assert } from "aws-cdk-lib/assertions";
import { allStacks, buildApp } from "../lib/app.ts";
import { regionFindings } from "../lib/checks.ts";
import { DEPLOY_SUBJECTS, DeployAccessStack, STAGING_SERVICE_FAMILY, permissionFindings, trustFindings } from "../lib/deploy-access.ts";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- a synthesized template is loose JSON that the tests plant into by hand
type Json = any;
type Tpl = { Resources: Record<string, { Type: string; Properties: Record<string, Json> }> };
const build = (props = {}) => { const app = new App({ analyticsReporting: false }); const s = new DeployAccessStack(app, "xr-deploy-access", props); return { app, t: Assert.fromStack(s).toJSON() as Tpl }; };
const { app, t } = build();
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));
const role = (x: Tpl, stage: "staging" | "production") => Object.values(x.Resources).find((r) => r.Type === "AWS::IAM::Role" && r.Properties.RoleName === `xr-github-deploy-${stage}`)!;
const trust = (x: Tpl, stage: "staging" | "production") => role(x, stage).Properties.AssumeRolePolicyDocument.Statement[0];
const policy = (x: Tpl, stage: "staging" | "production") => {
  const id = Object.entries(x.Resources).find(([, r]) => r === role(x, stage))![0];
  return Object.values(x.Resources).find((r) => r.Type === "AWS::IAM::Policy" && r.Properties.Roles[0].Ref === id)!;
};
const stmts = (x: Tpl, stage: "staging" | "production") => policy(x, stage).Properties.PolicyDocument.Statement as Record<string, Json>[];
const sid = (x: Tpl, stage: "staging" | "production", name: string) => stmts(x, stage).find((s) => s.Sid === name)!;
const SUB = "token.actions.githubusercontent.com:sub", AUD = "token.actions.githubusercontent.com:aud";
const R = "repo:expat-ready@357687357/xpatready@1430948535"; // GitHub's immutable subject prefix for this repository

test("PF-8c trust pass: staging trusts only main; production trusts only its environment", () => {
  assert.deepEqual(trustFindings(t), []);
  assert.deepEqual(trust(t, "staging").Condition.StringLike[SUB], [`${R}:ref:refs/heads/main`]);
  assert.deepEqual(trust(t, "production").Condition.StringLike[SUB], [`${R}:environment:production`]);
  for (const s of ["staging", "production"] as const) assert.deepEqual(trust(t, s).Condition.StringEquals, { [AUD]: "sts.amazonaws.com" });
  assert.deepEqual(Object.values(t.Resources).map((r) => r.Type).sort(), ["AWS::IAM::OIDCProvider", "AWS::IAM::Policy", "AWS::IAM::Policy", "AWS::IAM::Role", "AWS::IAM::Role"]);
});

test("PF-8c trust fail: each planted wider subject is caught, on either role", () => {
  const wide = [
    `${R}:*`, // any ref, pull request or environment
    "repo:expat-ready/*", // every repository of the organisation
    "repo:expat-ready/xpatready:ref:refs/heads/main", // the name-only form: a re-created namesake would match
    "repo:expat-ready/xpatready:*", // the name-only form with any ref, pull request or environment
    "repo:expat-ready@357687357/*", // every repository of the organisation, by id
    `${R}:ref:refs/heads/*`, // any branch
    `${R}:ref:refs/heads/main*`, // main-something
    `${R}:ref:refs/tags/*`, // any tag (a tag can point at an unmerged commit)
    `${R}:ref:refs/tags/v????.??.??`, // even a release tag: deploy by tag is a later row
    `${R}:pull_request`,
    `${R}:environment:staging`,
    "repo:someone/xpatready:ref:refs/heads/main", // a fork's main
    "*",
  ];
  for (const stage of ["staging", "production"] as const) for (const w of wide) {
    const x = clone(t);
    trust(x, stage).Condition.StringLike[SUB] = [...DEPLOY_SUBJECTS[stage], w];
    const f = trustFindings(x);
    assert.ok(f.some((l) => l.includes(`trusts subject "${w}"`)), `${stage} ${w}: ${f.join("; ")}`);
  }
  // main on the production role is a break too: approval would no longer be needed (break B1)
  const x = clone(t); trust(x, "production").Condition.StringLike[SUB] = [`${R}:environment:production`, `${R}:ref:refs/heads/main`];
  assert.ok(trustFindings(x).some((l) => l.includes(`trusts subject "${R}:ref:refs/heads/main"`)));
});

test("PF-8c trust fail: a weakened audience, operator, principal, action, session or extra IAM resource is caught", () => {
  const cases: [string, (x: Tpl) => void, string][] = [
    ["aud by StringLike *", (x) => { const c = trust(x, "production").Condition; delete c.StringEquals; c.StringLike[AUD] = "*"; }, "operators"],
    ["no aud", (x) => { delete trust(x, "staging").Condition.StringEquals; }, "operators"],
    ["IfExists", (x) => { const c = trust(x, "staging").Condition; c.StringLikeIfExists = c.StringLike; delete c.StringLike; }, "operators"],
    ["ForAnyValue sub", (x) => { const c = trust(x, "production").Condition; c["ForAnyValue:StringLike"] = c.StringLike; delete c.StringLike; }, "operators"],
    ["sub by StringEquals too", (x) => { trust(x, "production").Condition.StringEquals[SUB] = `${R}:pull_request`; }, "aud condition"],
    ["another principal", (x) => { trust(x, "staging").Principal = { Federated: { "Fn::GetAtt": ["GitHub", "Arn"] }, AWS: "*" }; }, "trusted principal"],
    ["a plain AWS principal", (x) => { trust(x, "production").Principal = { AWS: "arn:aws:iam::111122223333:root" }; }, "trusted principal"],
    ["another account's provider", (x) => { trust(x, "production").Principal = { Federated: "arn:aws:iam::999999999999:oidc-provider/token.actions.githubusercontent.com" }; }, "trusted principal"],
    ["sts:AssumeRole as well", (x) => { trust(x, "staging").Action = ["sts:AssumeRoleWithWebIdentity", "sts:AssumeRole"]; }, "trust actions"],
    ["a second statement", (x) => { role(x, "staging").Properties.AssumeRolePolicyDocument.Statement.push({ Effect: "Allow", Action: "sts:AssumeRole", Principal: { Service: "ecs-tasks.amazonaws.com" } }); }, "trust statements"],
    ["main missing", (x) => { trust(x, "staging").Condition.StringLike[SUB] = [`${R}:ref:refs/heads/develop`]; }, "does not name subject"],
    ["12-hour sessions", (x) => { role(x, "production").Properties.MaxSessionDuration = 43200; }, "sessions last"],
    ["provider audience widened", (x) => { x.Resources.GitHub.Properties.ClientIdList.push("sigstore"); }, "provider audiences"],
    ["a third role", (x) => { x.Resources.Other = clone(role(x, "staging")); x.Resources.Other.Properties.RoleName = "xr-other"; }, "roles"],
    ["an admin RolePolicy", (x) => { x.Resources.Admin = { Type: "AWS::IAM::RolePolicy", Properties: { RoleName: "xr-github-deploy-staging", PolicyName: "a", PolicyDocument: { Statement: [{ Effect: "Allow", Action: "*", Resource: "*" }] } } }; }, "AWS::IAM::RolePolicy in the stack"],
    ["a nested stack", (x) => { x.Resources.Nested = { Type: "AWS::CloudFormation::Stack", Properties: { TemplateURL: "https://example.com/t.json" } }; }, "AWS::CloudFormation::Stack in the stack"],
    ["a custom resource", (x) => { x.Resources.Any = { Type: "Custom::Anything", Properties: {} }; }, "Custom::Anything in the stack"],
    ["a repository policy", (x) => { x.Resources.Repo = { Type: "AWS::ECR::RepositoryPolicy", Properties: {} }; }, "AWS::ECR::RepositoryPolicy in the stack"],
    ["a managed policy", (x) => { role(x, "staging").Properties.ManagedPolicyArns = ["arn:aws:iam::aws:policy/AdministratorAccess"]; }, "ManagedPolicyArns"],
  ];
  for (const [name, plant, words] of cases) {
    const x = clone(t); plant(x);
    const f = trustFindings(x);
    assert.ok(f.some((l) => l.includes(words)), `${name}: ${f.join("; ")}`);
  }
});

test("PF-8c trust: an existing provider passed by context is trusted by ARN; a malformed one is refused", () => {
  const arn = "arn:aws:iam::123456789012:oidc-provider/token.actions.githubusercontent.com";
  const { t: x } = build({ oidcProviderArn: arn });
  assert.deepEqual(trustFindings(x), []);
  assert.deepEqual(permissionFindings(x), []);
  assert.equal(trust(x, "production").Principal.Federated, arn);
  assert.ok(!Object.values(x.Resources).some((r) => r.Type === "AWS::IAM::OIDCProvider"));
  assert.throws(() => build({ oidcProviderArn: "arn:aws:iam::123456789012:oidc-provider/example.com" }), /xr:oidcProviderArn/);
});

test("PF-8c permissions pass: each role holds exactly its stage's grants; production's touch production only", () => {
  assert.deepEqual(permissionFindings(t), []);
  assert.deepEqual(stmts(t, "staging").map((s) => s.Sid), ["EcrLogin", "EcrPush", "StackRead", "StackUpdate", "StackRole", "BootstrapVersion", "TaskDefinitionRead", "TaskDefinitionRegister", "TaskDefinitionDeregister", "MigrationRun", "MigrationRoles", "SmokeStaffRead", "WallOwnerRun", "WallUserPassword", "SmokeStaffWrite", "ResetRun", "ResetLogRead", "ContentStaffPool", "ContentStaffSecret"]);
  assert.deepEqual(stmts(t, "production").map((s) => s.Sid), ["EcrRead", "StackRead", "StackUpdate", "StackRole", "BootstrapVersion", "TaskDefinitionRead", "TaskDefinitionRegister", "TaskDefinitionDeregister", "MigrationRun", "MigrationRoles"]);
  const text = (s: string) => JSON.stringify(stmts(t, s as "staging"));
  for (const sidName of ["StackUpdate", "TaskDefinitionDeregister", "MigrationRun", "MigrationRoles"]) {
    assert.ok(!JSON.stringify(sid(t, "staging", sidName)).includes("production"), `staging ${sidName} names production`);
    assert.ok(!JSON.stringify(sid(t, "production", sidName)).includes("staging"), `production ${sidName} names staging`);
  }
  assert.ok(!text("production").includes("ecr:PutImage"));
});

test("PF-8c permissions fail: a wider action, resource, condition or attachment is caught", () => {
  const join = (tail: string) => ({ "Fn::Join": ["", ["arn:", { Ref: "AWS::Partition" }, tail]] });
  const cases: [string, "staging" | "production", (x: Tpl) => void, string][] = [
    ["ecr:*", "staging", (x) => { sid(x, "staging", "EcrPush").Action.push("ecr:*"); }, "actions"],
    ["every stack", "staging", (x) => { sid(x, "staging", "StackUpdate").Resource = join(":cloudformation:ca-central-1:*:stack/*"); }, "resources"],
    ["staging updates production", "staging", (x) => { sid(x, "staging", "StackUpdate").Resource = [sid(x, "staging", "StackUpdate").Resource, sid(x, "production", "StackUpdate").Resource]; }, "resources"],
    ["another region", "staging", (x) => { sid(x, "staging", "EcrPush").Resource[0] = join(":ecr:us-east-1:x:repository/xr-staging-studio"); }, "resources"],
    ["update any stack", "production", (x) => { sid(x, "production", "StackUpdate").Resource = "*"; }, "resources"],
    ["PassRole to anything", "production", (x) => { delete sid(x, "production", "MigrationRoles").Condition; }, "conditions"],
    ["PassRole any role", "staging", (x) => { sid(x, "staging", "MigrationRoles").Resource = "*"; }, "resources"],
    ["RunTask any cluster", "staging", (x) => { delete sid(x, "staging", "MigrationRun").Condition; }, "conditions"],
    ["RunTask cluster in any region", "production", (x) => { sid(x, "production", "MigrationRun").Condition.ArnLike["ecs:cluster"] = "arn:aws:ecs:*:*:cluster/xr-*"; }, "conditions"],
    ["RunTask cluster list with *", "production", (x) => { const c = sid(x, "production", "MigrationRun").Condition.ArnLike; c["ecs:cluster"] = [c["ecs:cluster"], "*"]; }, "conditions"],
    ["PF-8cs: every staging secret", "staging", (x) => { sid(x, "staging", "SmokeStaffRead").Resource = join(":secretsmanager:ca-central-1:x:secret:xr/staging/*"); }, "resources"],
    ["PF-8cs: the smoke secret with ListSecrets too", "staging", (x) => { sid(x, "staging", "SmokeStaffRead").Action = ["secretsmanager:GetSecretValue", "secretsmanager:ListSecrets"]; }, "actions"],
    ["PF-8cs: production reads the smoke secret", "production", (x) => { stmts(x, "production").push(clone(sid(x, "staging", "SmokeStaffRead"))); }, "not one of production's statements"],
    ["STAGING-SEED: the wall job runs any family", "staging", (x) => { sid(x, "staging", "WallOwnerRun").Resource = join(":ecs:ca-central-1:x:task-definition/*"); }, "resources"],
    ["STAGING-SEED: the wall job runs in any cluster", "staging", (x) => { delete sid(x, "staging", "WallOwnerRun").Condition; }, "conditions"],
    ["STAGING-SEED: Cognito admin on every pool (no stage tag)", "staging", (x) => { delete sid(x, "staging", "WallUserPassword").Condition; }, "conditions"],
    ["STAGING-SEED: Cognito admin on production's pools", "staging", (x) => { sid(x, "staging", "WallUserPassword").Condition.StringEquals["aws:ResourceTag/xr:stage"] = "production"; }, "conditions"],
    ["STAGING-SEED: AdminCreateUser too", "staging", (x) => { sid(x, "staging", "WallUserPassword").Action = ["cognito-idp:AdminCreateUser", "cognito-idp:AdminSetUserPassword"]; }, "actions"],
    ["STAGING-SEED: Cognito admin on every staging pool (no pool tag; review I1)", "staging", (x) => { delete sid(x, "staging", "WallUserPassword").Condition.StringEquals["aws:ResourceTag/xr:pool"]; }, "conditions"],
    ["STAGING-SEED: Cognito admin on the clients' pool", "staging", (x) => { sid(x, "staging", "WallUserPassword").Condition.StringEquals["aws:ResourceTag/xr:pool"] = "clients"; }, "conditions"],
    ["STAGING-SEED: the wall copy deregisters anything (review I2)", "staging", (x) => { stmts(x, "staging").push({ Sid: "WallOwnerDeregister", Effect: "Allow", Action: "ecs:DeregisterTaskDefinition", Resource: "*" }); }, "not one of staging's statements"],
    ["STAGING-SEED: writes every staging secret", "staging", (x) => { sid(x, "staging", "SmokeStaffWrite").Resource = join(":secretsmanager:ca-central-1:x:secret:xr/staging/*"); }, "resources"],
    ["STAGING-SEED: production holds the wall grants", "production", (x) => { stmts(x, "production").push(clone(sid(x, "staging", "WallUserPassword"))); }, "not one of production's statements"],
    ["L-PIPE11 A2: the reset runs any family", "staging", (x) => { sid(x, "staging", "ResetRun").Resource = join(":ecs:ca-central-1:x:task-definition/*"); }, "resources"],
    ["L-PIPE11 A2: the reset runs the migration family too", "staging", (x) => { const r = sid(x, "staging", "ResetRun"); r.Resource = [r.Resource, sid(x, "staging", "MigrationRun").Resource[0]]; }, "resources"],
    ["L-PIPE11 A2: the reset runs in any cluster", "staging", (x) => { delete sid(x, "staging", "ResetRun").Condition; }, "conditions"],
    ["L-PIPE11 A2: the reset also stops tasks", "staging", (x) => { sid(x, "staging", "ResetRun").Action = ["ecs:RunTask", "ecs:StopTask"]; }, "actions"],
    ["L-PIPE11 A2: reads every log group", "staging", (x) => { sid(x, "staging", "ResetLogRead").Resource = join(":logs:ca-central-1:x:log-group:*"); }, "resources"],
    ["L-PIPE11 A2: FilterLogEvents too", "staging", (x) => { sid(x, "staging", "ResetLogRead").Action = ["logs:FilterLogEvents", "logs:GetLogEvents"]; }, "actions"],
    ["L-PIPE11 A2: a second PassRole for the reset", "staging", (x) => { stmts(x, "staging").push({ Sid: "ResetRoles", Effect: "Allow", Action: "iam:PassRole", Resource: "*" }); }, "not one of staging's statements"],
    ["L-PIPE11 A2: production may run the reset", "production", (x) => { stmts(x, "production").push(clone(sid(x, "staging", "ResetRun"))); }, "not one of production's statements"],
    ["STAGING-SYSTEM-POOL: Cognito admin on every staging pool (no pool tag)", "staging", (x) => { delete sid(x, "staging", "ContentStaffPool").Condition.StringEquals["aws:ResourceTag/xr:pool"]; }, "conditions"],
    ["STAGING-SYSTEM-POOL: Cognito admin on the firm staff's pool", "staging", (x) => { sid(x, "staging", "ContentStaffPool").Condition.StringEquals["aws:ResourceTag/xr:pool"] = "staff"; }, "conditions"],
    ["STAGING-SYSTEM-POOL: Cognito admin on production's own-staff pool", "staging", (x) => { sid(x, "staging", "ContentStaffPool").Condition.StringEquals["aws:ResourceTag/xr:stage"] = "production"; }, "conditions"],
    ["STAGING-SYSTEM-POOL: Cognito admin on any pool (no condition)", "staging", (x) => { delete sid(x, "staging", "ContentStaffPool").Condition; }, "conditions"],
    ["STAGING-SYSTEM-POOL: AdminDeleteUser too", "staging", (x) => { sid(x, "staging", "ContentStaffPool").Action.push("cognito-idp:AdminDeleteUser"); }, "actions"],
    ["STAGING-SYSTEM-POOL: cognito-idp:* on the own-staff pool", "staging", (x) => { sid(x, "staging", "ContentStaffPool").Action = "cognito-idp:*"; }, "actions"],
    ["STAGING-SYSTEM-POOL: reads and writes every staging secret", "staging", (x) => { sid(x, "staging", "ContentStaffSecret").Resource = join(":secretsmanager:ca-central-1:x:secret:xr/staging/*"); }, "resources"],
    ["STAGING-SYSTEM-POOL: deletes the secret too", "staging", (x) => { sid(x, "staging", "ContentStaffSecret").Action.push("secretsmanager:DeleteSecret"); }, "actions"],
    ["STAGING-SYSTEM-POOL: production holds the content-staff grants", "production", (x) => { stmts(x, "production").push(clone(sid(x, "staging", "ContentStaffPool"))); }, "not one of production's statements"],
    ["deregister anything", "staging", (x) => { sid(x, "staging", "TaskDefinitionDeregister").Resource = "*"; }, "resources"],
    ["iam:CreateRole", "staging", (x) => { stmts(x, "staging").push({ Sid: "Extra", Effect: "Allow", Action: "iam:CreateRole", Resource: "*" }); }, "not one of staging's statements"],
    ["a duplicate Sid with *", "production", (x) => { stmts(x, "production").push({ ...clone(sid(x, "production", "StackUpdate")), Resource: "*" }); }, "named twice"],
    ["NotAction", "staging", (x) => { sid(x, "staging", "EcrLogin").NotAction = "iam:*"; }, "NotAction"],
    ["ECR login on production", "production", (x) => { stmts(x, "production").push(clone(sid(x, "staging", "EcrLogin"))); }, "not one of production's statements"],
    ["a statement removed", "production", (x) => { stmts(x, "production").splice(9, 1); }, "MigrationRoles is missing"],
    ["policy on another role", "staging", (x) => { policy(x, "staging").Properties.Roles = [{ Ref: "Other" }]; }, "not exactly one deploy role"],
    ["policy on a user too", "production", (x) => { policy(x, "production").Properties.Users = ["someone"]; }, "not exactly one deploy role"],
  ];
  for (const [name, , plant, words] of cases) {
    const x = clone(t); plant(x);
    const f = permissionFindings(x);
    assert.ok(f.some((l) => l.includes(words)), `${name}: ${f.join("; ")}`);
  }
});

test("L-PIPE11 A2: the reset's family is staging's service task definition family, as the estate synthesises it", () => {
  const est = allStacks(buildApp().app).find((s) => s.name === "xr-staging")!;
  const tds = Object.entries((est.template as unknown as Tpl).Resources).filter(([id, r]) => r.Type === "AWS::ECS::TaskDefinition" && /^AppTask[0-9A-F]{8}$/.test(id));
  assert.equal(tds.length, 1);
  assert.equal(tds[0][1].Properties.Family, STAGING_SERVICE_FAMILY);
  const c = tds[0][1].Properties.ContainerDefinitions;
  assert.deepEqual([c.length, c[0].Name, c[0].LogConfiguration.Options["awslogs-stream-prefix"]], [1, "studio", "studio"]);
  // the roles the task passes are xr-staging-AppTask… (CloudFormation names them stack-logicalId-suffix), so MigrationRoles covers them
  for (const k of ["TaskRoleArn", "ExecutionRoleArn"]) assert.match(tds[0][1].Properties[k]["Fn::GetAtt"][0], /^AppTask(TaskRole|ExecutionRole)[0-9A-F]{8}$/);
});

test("PF-8c region: the deploy-access stack is in ca-central-1 and names no other region; the estate's app is unchanged", () => {
  assert.deepEqual(regionFindings(allStacks(app)), []);
  assert.equal(allStacks(app)[0].region, "ca-central-1");
  assert.ok(!allStacks(buildApp().app).some((s) => s.name === "xr-deploy-access"));
});
