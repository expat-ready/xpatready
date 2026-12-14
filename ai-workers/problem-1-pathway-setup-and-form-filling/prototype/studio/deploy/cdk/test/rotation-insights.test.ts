// RDS-ROTATION-INSIGHTS: the database's admin password is managed and rotated by RDS (in a secret on the stage key),
// Performance Insights is on (stage key, the free 7 days), and one monthly AWS Budgets budget emails the on-call
// address at 80 % and 100 % of actual spend. Each guard passes on the real stacks and names each broken copy.
import { test } from "node:test";
import assert from "node:assert/strict";
import { allStacks, buildApp } from "../lib/app.ts";
import { BUDGET_ALERT_PCTS, HOME, PI_DAYS, budgetFindings, databaseFindings, type Template } from "../lib/checks.ts";
import { NO_DOMAIN } from "../lib/service.ts";
import { adminSecretUseFindings, roleFindings, taskDefinitions } from "../lib/service-checks.ts";

const ARN = "arn:aws:acm:ca-central-1:111111111111:certificate/00000000-0000-0000-0000-000000000000";
const domain = allStacks(buildApp().app).filter((s) => s.region === HOME);
const noDomain = allStacks(buildApp({ context: { "xr:domain": NO_DOMAIN, "xr:sesSender": "verified@sample.example", "xr:certArn": ARN } }).app).filter((s) => s.region === HOME);
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));
const db = (t: Template) => Object.values(t.Resources ?? {}).find((r) => r.Type === "AWS::RDS::DBInstance")!.Properties!;
type Note = { Notification: { Threshold: number; NotificationType: string }; Subscribers: { SubscriptionType: string; Address: unknown }[] };
type BudgetProps = { Budget: { TimeUnit: string; BudgetLimit: { Amount: number } }; NotificationsWithSubscribers: Note[] };
type Raw = { Resources: Record<string, { Type: string; Properties: BudgetProps }> };
const budget = (t: Template) => Object.values(t.Resources ?? {}).find((r) => r.Type === "AWS::Budgets::Budget")!.Properties! as unknown as BudgetProps;
const keyOf = (t: Template) => Object.keys(t.Resources ?? {}).find((k) => t.Resources![k].Type === "AWS::KMS::Key" && JSON.stringify(t.Resources![k].Properties?.Description ?? "").includes("database"))!;

for (const s of [...domain, ...noDomain]) {
  test(`RDS-ROTATION-INSIGHTS pass (${s.name}): admin password RDS-managed on the stage key, Performance Insights on (stage key, ${PI_DAYS} days), one budget with two alerts`, () => {
    assert.deepEqual(databaseFindings(s.template), []);
    assert.deepEqual(budgetFindings(s.template), []);
    const p = db(s.template), key = keyOf(s.template);
    assert.equal(p.ManageMasterUserPassword, true);
    assert.equal(p.MasterUsername, "xr_admin");
    assert.equal(p.MasterUserPassword, undefined);
    assert.deepEqual(p.MasterUserSecret, { KmsKeyId: { "Fn::GetAtt": [key, "Arn"] } });
    assert.equal(p.EnablePerformanceInsights, true);
    assert.deepEqual(p.PerformanceInsightsKMSKeyId, { "Fn::GetAtt": [key, "Arn"] });
    assert.equal(p.PerformanceInsightsRetentionPeriod, 7);
    // the old CDK-made admin secret and its attachment are gone: RDS holds the only copy
    assert.equal(Object.values(s.template.Resources ?? {}).filter((r) => r.Type === "AWS::SecretsManager::SecretTargetAttachment").length, 0);
    const b = budget(s.template);
    assert.deepEqual(b.NotificationsWithSubscribers.map((n) => n.Notification.Threshold), [...BUDGET_ALERT_PCTS]);
    assert.ok(b.NotificationsWithSubscribers.every((n) => n.Notification.NotificationType === "ACTUAL"));
  });
}

test("RDS-ROTATION-INSIGHTS fail: rotation, Performance Insights and its key or days, each removed or changed, is named", () => {
  const t0 = domain.find((s) => s.name === "xr-staging")!.template;
  const cases: [string, (p: Record<string, unknown>) => void][] = [
    ["not managed (and rotated) by RDS", (p) => { delete p.ManageMasterUserPassword; }],
    ["the template sets the admin password", (p) => { p.MasterUserPassword = "{{resolve:secretsmanager:x}}"; }],
    ["admin password's secret is not on the stage's data key", (p) => { p.MasterUserSecret = { KmsKeyId: "alias/aws/secretsmanager" }; }],
    ["admin password's secret is not on the stage's data key", (p) => { delete p.MasterUserSecret; }],
    ["Performance Insights is off", (p) => { p.EnablePerformanceInsights = false; }],
    ["Performance Insights is not on the stage's data key", (p) => { delete p.PerformanceInsightsKMSKeyId; }],
    ["Performance Insights kept 731 days", (p) => { p.PerformanceInsightsRetentionPeriod = 731; }],
  ];
  for (const [words, mutate] of cases) {
    const t = clone(t0); mutate(db(t));
    const f = databaseFindings(t);
    assert.ok(f.some((l) => l.includes(words)), `"${words}" not in: ${f.join("; ")}`);
  }
  // review Nit 5: another key of this stack (the audit archive's) is not the stage's data key
  const other = Object.keys(t0.Resources!).find((k) => t0.Resources![k].Type === "AWS::KMS::Key" && k !== keyOf(t0))!;
  for (const prop of ["MasterUserSecret", "PerformanceInsightsKMSKeyId"] as const) {
    const t = clone(t0), p = db(t), ref = { "Fn::GetAtt": [other, "Arn"] };
    if (prop === "MasterUserSecret") p.MasterUserSecret = { KmsKeyId: ref }; else p.PerformanceInsightsKMSKeyId = ref;
    assert.ok(databaseFindings(t).some((l) => l.includes("not on the stage's data key")), prop);
  }
});

test("RDS-ROTATION-INSIGHTS fail: no budget, two, a yearly one, a missing or forecast alert, another address, is named", () => {
  const t0 = domain.find((s) => s.name === "xr-production")!.template;
  const budgetId = Object.keys(t0.Resources!).find((k) => t0.Resources![k].Type === "AWS::Budgets::Budget")!;
  const cases: [string, (t: Raw) => void][] = [
    ["0 budgets, not 1", (t) => { delete t.Resources[budgetId]; }],
    ["2 budgets, not 1", (t) => { t.Resources.Second = clone(t.Resources[budgetId]); }],
    ["not a monthly cost budget", (t) => { t.Resources[budgetId].Properties.Budget.TimeUnit = "ANNUALLY"; }],
    ["no positive US$ amount", (t) => { t.Resources[budgetId].Properties.Budget.BudgetLimit.Amount = 0; }],
    ["no alert on actual spend over 80 %", (t) => { t.Resources[budgetId].Properties.NotificationsWithSubscribers.shift(); }],
    ["no alert on actual spend over 100 %", (t) => { t.Resources[budgetId].Properties.NotificationsWithSubscribers[1].Notification.NotificationType = "FORECASTED"; }],
    ["does not email exactly the on-call address", (t) => { t.Resources[budgetId].Properties.NotificationsWithSubscribers[0].Subscribers[0].Address = "someone@example.com"; }],
    ["narrowed by CostFilters", (t) => { (t.Resources[budgetId].Properties.Budget as Record<string, unknown>).CostFilters = { Service: ["Amazon Simple Email Service"] }; }],
    ["narrowed by FilterExpression", (t) => { (t.Resources[budgetId].Properties.Budget as Record<string, unknown>).FilterExpression = { Tags: { Key: "x", Values: ["y"] } }; }],
    ["does not email exactly the on-call address", (t) => { t.Resources[budgetId].Properties.NotificationsWithSubscribers[1].Subscribers.push({ SubscriptionType: "EMAIL", Address: "x@example.com" }); }],
  ];
  for (const [words, mutate] of cases) {
    const t = clone(t0) as unknown as Raw; mutate(t);
    const f = budgetFindings(t as unknown as Template);
    assert.ok(f.some((l) => l.includes(words)), `"${words}" not in: ${f.join("; ")}`);
  }
});

test("RDS-ROTATION-INSIGHTS (review I2): nothing in the real stacks reads the RDS-managed admin secret; a task or a policy that does is named", () => {
  for (const s of [...domain, ...noDomain]) {
    assert.deepEqual(adminSecretUseFindings(s.template), [], s.name);
    assert.ok(!roleFindings(s.template, s.name.replace("xr-", "")).some((l) => l.includes("admin's secret")), s.name);
  }
  const t0 = domain.find((s) => s.name === "xr-staging")!.template;
  const dbId = Object.keys(t0.Resources!).find((k) => t0.Resources![k].Type === "AWS::RDS::DBInstance")!;
  const arn = { "Fn::GetAtt": [dbId, "MasterUserSecret.SecretArn"] };
  const svc = taskDefinitions(t0).service!;
  // the service's container given the admin secret
  const t1 = clone(t0);
  (t1.Resources![svc[0]].Properties!.ContainerDefinitions as { Secrets: unknown[] }[])[0].Secrets.push({ Name: "ADMIN", ValueFrom: arn });
  assert.ok(roleFindings(t1, "staging").some((l) => l.includes(`${svc[0]} reads the database admin's secret`)), roleFindings(t1, "staging").join("; "));
  // a policy that lets a role read it (the dotted string form too)
  const t2 = clone(t0);
  t2.Resources!.Reader = { Type: "AWS::IAM::Policy", Properties: { PolicyDocument: { Statement: [{ Effect: "Allow", Action: "secretsmanager:GetSecretValue", Resource: { "Fn::GetAtt": `${dbId}.MasterUserSecret.SecretArn` } }] } } };
  assert.deepEqual(adminSecretUseFindings(t2), [`Reader reads the database admin's secret (${dbId}.MasterUserSecret.SecretArn)`]);
  // an output naming it
  const t3 = clone(t0) as Template & { Outputs?: Record<string, unknown> };
  t3.Outputs = { ...(t3.Outputs ?? {}), Admin: { Value: arn } };
  assert.equal(adminSecretUseFindings(t3).length, 1);
});
