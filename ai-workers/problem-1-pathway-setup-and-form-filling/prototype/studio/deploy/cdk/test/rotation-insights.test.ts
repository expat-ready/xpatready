// RDS-ROTATION-INSIGHTS: the database's admin password is managed and rotated by RDS (in a secret on the stage key),
// Performance Insights is on (stage key, the free 7 days), and one monthly AWS Budgets budget emails the on-call
// address at 80 % and 100 % of actual spend. Each guard passes on the real stacks and names each broken copy.
import { test } from "node:test";
import assert from "node:assert/strict";
import { allStacks, buildApp } from "../lib/app.ts";
import { BUDGET_ALERT_PCTS, HOME, PI_DAYS, budgetFindings, databaseFindings, type Template } from "../lib/checks.ts";
import { NO_DOMAIN } from "../lib/service.ts";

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
    ["admin password's secret is not on a key this stack defines", (p) => { p.MasterUserSecret = { KmsKeyId: "alias/aws/secretsmanager" }; }],
    ["admin password's secret is not on a key this stack defines", (p) => { delete p.MasterUserSecret; }],
    ["Performance Insights is off", (p) => { p.EnablePerformanceInsights = false; }],
    ["Performance Insights is not on a key this stack defines", (p) => { delete p.PerformanceInsightsKMSKeyId; }],
    ["Performance Insights kept 731 days", (p) => { p.PerformanceInsightsRetentionPeriod = 731; }],
  ];
  for (const [words, mutate] of cases) {
    const t = clone(t0); mutate(db(t));
    const f = databaseFindings(t);
    assert.ok(f.some((l) => l.includes(words)), `"${words}" not in: ${f.join("; ")}`);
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
    ["does not email exactly the on-call address", (t) => { t.Resources[budgetId].Properties.NotificationsWithSubscribers[1].Subscribers.push({ SubscriptionType: "EMAIL", Address: "x@example.com" }); }],
  ];
  for (const [words, mutate] of cases) {
    const t = clone(t0) as unknown as Raw; mutate(t);
    const f = budgetFindings(t as unknown as Template);
    assert.ok(f.some((l) => l.includes(words)), `"${words}" not in: ${f.join("; ")}`);
  }
});
