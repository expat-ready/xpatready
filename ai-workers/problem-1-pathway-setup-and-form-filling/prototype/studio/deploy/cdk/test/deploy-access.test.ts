// PF-8c's assertion tests for the deploy role (lib/deploy-access.ts): the trust policy admits only this repository's
// main, its v* tags and its production environment, and a planted wider subject fails the check; the role's grants
// are exactly the deploy's. Synth only: no AWS account, key or network. Run: npm test, in deploy/cdk.
import { test } from "node:test";
import assert from "node:assert/strict";
import { App } from "aws-cdk-lib";
import { Template as Assert } from "aws-cdk-lib/assertions";
import { allStacks, buildApp } from "../lib/app.ts";
import { regionFindings } from "../lib/checks.ts";
import { DEPLOY_SUBJECTS, DeployAccessStack, permissionFindings, trustFindings } from "../lib/deploy-access.ts";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- a synthesized template is loose JSON that the tests plant into by hand
type Json = any;
type Tpl = { Resources: Record<string, { Type: string; Properties: Record<string, Json> }> };
const build = (props = {}) => { const app = new App({ analyticsReporting: false }); const s = new DeployAccessStack(app, "xr-deploy-access", props); return { app, s, t: Assert.fromStack(s).toJSON() as Tpl }; };
const { app, t } = build();
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));
const roleOf = (x: Tpl) => Object.values(x.Resources).find((r) => r.Type === "AWS::IAM::Role")!;
const trustOf = (x: Tpl) => roleOf(x).Properties.AssumeRolePolicyDocument.Statement[0];
const policyOf = (x: Tpl) => Object.values(x.Resources).find((r) => r.Type === "AWS::IAM::Policy")!.Properties.PolicyDocument.Statement as Record<string, Json>[];
const SUB = "token.actions.githubusercontent.com:sub", AUD = "token.actions.githubusercontent.com:aud";

test("PF-8c trust pass: the role trusts GitHub's provider for main, v* tags and the production environment only", () => {
  assert.deepEqual(trustFindings(t), []);
  assert.deepEqual(trustOf(t).Condition.StringLike[SUB], [
    "repo:expat-ready/xpatready:ref:refs/heads/main",
    "repo:expat-ready/xpatready:ref:refs/tags/v*",
    "repo:expat-ready/xpatready:environment:production",
  ]);
  assert.deepEqual(trustOf(t).Condition.StringEquals, { [AUD]: "sts.amazonaws.com" });
  assert.deepEqual(Object.values(t.Resources).map((r) => r.Type).sort(), ["AWS::IAM::OIDCProvider", "AWS::IAM::Policy", "AWS::IAM::Role"]);
});

test("PF-8c trust fail: each planted wider subject is caught", () => {
  for (const wide of [
    "repo:expat-ready/xpatready:*", // any ref, pull request or environment
    "repo:expat-ready/*", // every repository of the organisation
    "repo:expat-ready/xpatready:ref:refs/heads/*", // any branch
    "repo:expat-ready/xpatready:ref:refs/tags/*", // any tag, not only v*
    "repo:expat-ready/xpatready:pull_request", // a pull request's run
    "repo:expat-ready/xpatready:environment:staging", // another environment
    "repo:someone/xpatready:ref:refs/heads/main", // a fork's main
    "*",
  ]) {
    const x = clone(t);
    trustOf(x).Condition.StringLike[SUB] = [...DEPLOY_SUBJECTS, wide];
    const f = trustFindings(x);
    assert.ok(f.some((l) => l.includes(`trusts subject "${wide}"`)), `${wide}: ${f.join("; ")}`);
    const y = clone(t);
    trustOf(y).Condition.StringLike[SUB] = wide; // replacing the list, as a single string
    assert.ok(trustFindings(y).length >= 1, `${wide} alone`);
  }
});

test("PF-8c trust fail: a weakened audience, operator, principal, action or second statement is caught", () => {
  const cases: [string, (x: Tpl) => void, string][] = [
    ["aud by StringLike *", (x) => { const c = trustOf(x).Condition; delete c.StringEquals; c.StringLike[AUD] = "*"; }, "operators"],
    ["no aud", (x) => { delete trustOf(x).Condition.StringEquals; }, "operators"],
    ["ForAnyValue sub", (x) => { const c = trustOf(x).Condition; c["ForAnyValue:StringLike"] = c.StringLike; delete c.StringLike; }, "operators"],
    ["sub by StringEquals too", (x) => { trustOf(x).Condition.StringEquals[SUB] = "repo:expat-ready/xpatready:pull_request"; }, "aud condition"],
    ["another principal", (x) => { trustOf(x).Principal = { Federated: { "Fn::GetAtt": ["GitHub", "Arn"] }, AWS: "*" }; }, "trusted principal"],
    ["a plain AWS principal", (x) => { trustOf(x).Principal = { AWS: "arn:aws:iam::111122223333:root" }; }, "trusted principal"],
    ["sts:AssumeRole as well", (x) => { trustOf(x).Action = ["sts:AssumeRoleWithWebIdentity", "sts:AssumeRole"]; }, "trust actions"],
    ["a second statement", (x) => { roleOf(x).Properties.AssumeRolePolicyDocument.Statement.push({ Effect: "Allow", Action: "sts:AssumeRole", Principal: { Service: "ecs-tasks.amazonaws.com" } }); }, "trust statements"],
    ["main missing", (x) => { trustOf(x).Condition.StringLike[SUB] = DEPLOY_SUBJECTS.slice(1); }, "does not name subject"],
    ["provider audience widened", (x) => { x.Resources.GitHub.Properties.ClientIdList.push("sigstore"); }, "provider audiences"],
    ["a second role", (x) => { x.Resources.Other = clone(roleOf(x)); }, "roles in the stack"],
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
  assert.equal(trustOf(x).Principal.Federated, arn);
  assert.ok(!Object.values(x.Resources).some((r) => r.Type === "AWS::IAM::OIDCProvider"));
  assert.throws(() => build({ oidcProviderArn: "arn:aws:iam::123456789012:oidc-provider/example.com" }), /xr:oidcProviderArn/);
});

test("PF-8c permissions pass: the role's grants are exactly the deploy's, in ca-central-1, on the stages' own names", () => {
  assert.deepEqual(permissionFindings(t), []);
  assert.deepEqual(policyOf(t).map((s) => s.Sid), ["EcrLogin", "EcrPush", "StackRead", "StackUpdate", "BootstrapVersion", "TaskDefinitionRead", "TaskDefinitionCopy", "MigrationRun", "MigrationRoles", "MigrationLogs"]);
});

test("PF-8c permissions fail: a wider action, resource or condition is caught", () => {
  const join = (tail: string) => ({ "Fn::Join": ["", ["arn:", { Ref: "AWS::Partition" }, tail]] });
  const cases: [string, (s: Record<string, Json>[]) => void, string][] = [
    ["ecr:*", (s) => { s[1].Action.push("ecr:*"); }, "actions"],
    ["every stack", (s) => { s[3].Resource = [join(":cloudformation:ca-central-1:*:stack/*")]; }, "not one the deploy needs"],
    ["another region", (s) => { s[1].Resource = [join(":ecr:us-east-1:x:repository/xr-staging-studio")]; }, "not one the deploy needs"],
    ["update any stack", (s) => { s[3].Resource = "*"; }, 'resource "*"'],
    ["PassRole to anything", (s) => { delete s[8].Condition; }, "PassRole not limited"],
    ["PassRole any role", (s) => { s[8].Resource = "*"; }, 'resource "*"'],
    ["RunTask any cluster", (s) => { delete s[7].Condition; }, "RunTask not limited"],
    ["iam:CreateRole", (s) => { s.push({ Sid: "Extra", Effect: "Allow", Action: "iam:CreateRole", Resource: "*" }); }, "not one of the deploy's statements"],
    ["NotAction", (s) => { s[0].NotAction = "iam:*"; }, "NotAction"],
    ["a statement removed", (s) => { s.splice(9, 1); }, "MigrationLogs is missing"],
  ];
  for (const [name, plant, words] of cases) {
    const x = clone(t); plant(policyOf(x));
    const f = permissionFindings(x);
    assert.ok(f.some((l) => l.includes(words)), `${name}: ${f.join("; ")}`);
  }
  const m = clone(t); roleOf(m).Properties.ManagedPolicyArns = ["arn:aws:iam::aws:policy/AdministratorAccess"];
  assert.ok(permissionFindings(m).some((l) => l.includes("managed policies")));
});

test("PF-8c region: the deploy-access stack is in ca-central-1 and names no other region; the estate's app is unchanged", () => {
  assert.deepEqual(regionFindings(allStacks(app)), []);
  assert.equal(allStacks(app)[0].region, "ca-central-1");
  assert.ok(!allStacks(buildApp().app).some((s) => s.name === "xr-deploy-access"));
});
