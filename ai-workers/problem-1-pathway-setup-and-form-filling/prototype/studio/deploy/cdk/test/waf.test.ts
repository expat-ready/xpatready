// AWS-WAF (vendor audit item 2): AWS WAF in front of edge mode's CloudFront distribution. The row's Done when, synth side:
// "`cdk synth` holds one web ACL on the distribution with the three managed groups and the two rate rules, and a
// `checks.ts` test fails if any is removed". Each rule with a pass on the real templates and a fail on a planted broken
// copy, so no check is blind. Synth only: no AWS account, key or network. Run: npm test.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { allStacks, buildApp } from "../lib/app.ts";
import { REGION_ALLOW, WAF_REQUIRED_GROUPS, bucketFindings, regionFindings, resourcePolicyFindings, typeFindings, wafFindings, type Template } from "../lib/checks.ts";
import { DISTRIBUTION_ID } from "../lib/edge.ts";
import { edgeFindings } from "../lib/service-checks.ts";
import { HOOKS_PATH, MANAGED_GROUPS, SIGN_IN_PATHS, WAF_REGION } from "../lib/waf.ts";
import { WEB_ACL_CONTEXT, sampleWebAclArn } from "./fixtures/web-acl.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const API = join(HERE, "..", "..", "..", "api", "src");
const PL = "pl-38a64351";
const EDGE = { "xr:domain": "none", "xr:sesSender": "verified@sample.example", "xr:edge": "cloudfront", "xr:cfPrefixList": PL };
const build = (extra: Record<string, unknown> = {}) => allStacks(buildApp({ context: { ...EDGE, ...WEB_ACL_CONTEXT, ...extra } }).app);
const stacks = build();
const blockStacks = build({ "xr:wafMode": "block" });
const tpl = (name: string, from = stacks) => from.find((s) => s.name === name)!.template;
const clone = (t: Template): Template => JSON.parse(JSON.stringify(t));
type J = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- planted templates are edited freely
const acl = (t: Template) => t.Resources!.WebAcl.Properties as J;
const rule = (t: Template, name: string) => (acl(t).Rules as J[]).find((r) => r.Name === name || r.Statement?.ManagedRuleGroupStatement?.Name === name)!;
const STAGES = ["staging", "production"] as const;
/** One planted break in a WAF stack: wafFindings must name `word`. */
const caught = (stage: (typeof STAGES)[number], word: string, plant: (t: Template) => void, mode: "count" | "block" = "count") => {
  const t = clone(tpl(`xr-${stage}-waf`, mode === "block" ? blockStacks : stacks));
  plant(t);
  const f = wafFindings(t, stage, mode);
  assert.ok(f.some((l) => l.includes(word)), `${word}\n${f.join("\n")}`);
};

for (const stage of STAGES) {
  test(`AWS-WAF pass (${stage}, count and block): one web ACL, three managed groups, two rate rules, logging to the ca-central-1 bucket`, () => {
    assert.deepEqual(wafFindings(tpl(`xr-${stage}-waf`), stage, "count"), []);
    assert.deepEqual(wafFindings(tpl(`xr-${stage}-waf`, blockStacks), stage, "block"), []);
    // the mode is read: a count template is not a block one
    assert.ok(wafFindings(tpl(`xr-${stage}-waf`), stage, "block").some((l) => l.includes("xr-sign-in-rate's action")));
  });
  test(`AWS-WAF (${stage}): the distribution carries this stage's web ACL, and the stacks sit where they should`, () => {
    const dist = tpl(`xr-${stage}`).Resources![DISTRIBUTION_ID].Properties!.DistributionConfig as J;
    assert.equal(dist.WebACLId, sampleWebAclArn(stage));
    assert.deepEqual(edgeFindings(tpl(`xr-${stage}`), PL), []);
    assert.equal(stacks.find((s) => s.name === `xr-${stage}-waf`)!.region, WAF_REGION);
    assert.equal(stacks.find((s) => s.name === `xr-${stage}-waf-logs`)!.region, "ca-central-1");
    assert.deepEqual(bucketFindings(tpl(`xr-${stage}-waf-logs`)), []);
  });
}

test("AWS-WAF: the region, type and resource-policy guards pass on the whole edge app; a stray type in the WAF stack fails", () => {
  assert.deepEqual([...regionFindings(stacks, REGION_ALLOW), ...typeFindings(stacks), ...resourcePolicyFindings(stacks)], []);
  const stray = stacks.map((s) => (s.name === "xr-staging-waf" ? { ...s, template: { ...clone(s.template), Resources: { ...s.template.Resources, Stray: { Type: "AWS::S3::Bucket", Properties: {} } } } } : s));
  assert.ok(regionFindings(stray, REGION_ALLOW).some((l) => l.includes("AWS::S3::Bucket in region us-east-1")));
  caught("staging", "Stray: AWS::S3::Bucket in the WAF stack", (t) => { t.Resources!.Stray = { Type: "AWS::S3::Bucket", Properties: {} }; });
});

test("AWS-WAF fail: any managed group removed, pinned, overridden wrongly, or meeting /api/hooks/*", () => {
  assert.deepEqual(MANAGED_GROUPS, WAF_REQUIRED_GROUPS);
  for (const g of WAF_REQUIRED_GROUPS) caught("staging", `0 rules use the managed group ${g}`, (t) => { acl(t).Rules = (acl(t).Rules as J[]).filter((r) => r.Statement?.ManagedRuleGroupStatement?.Name !== g); });
  caught("production", "is pinned to version", (t) => { rule(t, "AWSManagedRulesKnownBadInputsRuleSet").Statement.ManagedRuleGroupStatement.Version = "Version_1.0"; });
  caught("staging", "is not scoped off /api/hooks/", (t) => { delete rule(t, "AWSManagedRulesCommonRuleSet").Statement.ManagedRuleGroupStatement.ScopeDownStatement; });
  caught("staging", "rule overrides", (t) => { rule(t, "AWSManagedRulesCommonRuleSet").Statement.ManagedRuleGroupStatement.RuleActionOverrides.push({ Name: "CrossSiteScripting_BODY", ActionToUse: { Count: {} } }); });
  caught("staging", "rule overrides", (t) => { rule(t, "AWSManagedRulesAmazonIpReputationList").Statement.ManagedRuleGroupStatement.RuleActionOverrides = [{ Name: "AWSManagedIPReputationList", ActionToUse: { Count: {} } }]; });
  caught("staging", "excludes rules", (t) => { rule(t, "AWSManagedRulesCommonRuleSet").Statement.ManagedRuleGroupStatement.ExcludedRules = [{ Name: "NoUserAgent_HEADER" }]; });
  caught("staging", "is not none", (t) => { rule(t, "AWSManagedRulesCommonRuleSet").OverrideAction = { Count: {} }; }, "block");
  caught("staging", "is not count", (t) => { rule(t, "AWSManagedRulesCommonRuleSet").OverrideAction = { None: {} }; });
});

test("AWS-WAF fail: either rate rule removed, widened, unscoped, or blocking where it must count (Stripe's webhooks never blocked)", () => {
  caught("staging", "0 rules named xr-sign-in-rate", (t) => { acl(t).Rules = (acl(t).Rules as J[]).filter((r) => r.Name !== "xr-sign-in-rate"); });
  caught("production", "0 rules named xr-hooks-rate", (t) => { acl(t).Rules = (acl(t).Rules as J[]).filter((r) => r.Name !== "xr-hooks-rate"); });
  caught("staging", "xr-sign-in-rate's limit", (t) => { rule(t, "xr-sign-in-rate").Statement.RateBasedStatement.Limit = 100000; });
  caught("staging", "per viewer address", (t) => { rule(t, "xr-sign-in-rate").Statement.RateBasedStatement.AggregateKeyType = "CONSTANT"; });
  caught("staging", "window", (t) => { rule(t, "xr-sign-in-rate").Statement.RateBasedStatement.EvaluationWindowSec = 600; });
  caught("staging", "xr-sign-in-rate is not scoped", (t) => { rule(t, "xr-sign-in-rate").Statement.RateBasedStatement.ScopeDownStatement.OrStatement.Statements.pop(); });
  caught("staging", "xr-hooks-rate is not scoped", (t) => { delete rule(t, "xr-hooks-rate").Statement.RateBasedStatement.ScopeDownStatement; });
  caught("staging", "xr-hooks-rate's action is {\"Block\":{}}", (t) => { rule(t, "xr-hooks-rate").Action = { Block: {} }; }, "block");
  caught("staging", "xr-sign-in-rate's action", (t) => { rule(t, "xr-sign-in-rate").Action = { Count: {} }; }, "block");
  caught("staging", "allows: an allow rule skips", (t) => { (acl(t).Rules as J[]).push({ Name: "open", Priority: 9, Action: { Allow: {} }, Statement: {}, VisibilityConfig: { CloudWatchMetricsEnabled: true, SampledRequestsEnabled: true } }); });
  caught("staging", "rule priorities repeat", (t) => { rule(t, "xr-hooks-rate").Priority = 0; });
});

test("AWS-WAF fail: the web ACL's scope, default, name, and its log (destination, redaction, filter)", () => {
  caught("staging", "not CLOUDFRONT", (t) => { acl(t).Scope = "REGIONAL"; });
  caught("staging", "not allow", (t) => { acl(t).DefaultAction = { Block: {} }; });
  caught("production", "not xr-production-edge", (t) => { acl(t).Name = "xr-staging-edge"; });
  caught("staging", "0 web ACLs", (t) => { delete t.Resources!.WebAcl; });
  caught("staging", "0 logging configurations", (t) => { delete t.Resources!.WebAclLogging; });
  caught("staging", "not this stage's ca-central-1 WAF log bucket", (t) => { (t.Resources!.WebAclLogging.Properties as J).LogDestinationConfigs = ["arn:aws:s3:::aws-waf-logs-elsewhere"]; });
  caught("staging", "keeps the cookie header", (t) => { (t.Resources!.WebAclLogging.Properties as J).RedactedFields = [{ SingleHeader: { Name: "authorization" } }]; });
  caught("staging", "a logging filter", (t) => { (t.Resources!.WebAclLogging.Properties as J).LoggingFilter = { DefaultBehavior: "DROP", Filters: [] }; });
});

test("AWS-WAF fail: the WAF log bucket's settings, and a bucket policy grant beyond WAF's log delivery", () => {
  const plant = (f: (b: J, t: Template) => void) => { const t = clone(tpl("xr-staging-waf-logs")); const [id] = Object.entries(t.Resources!).find(([, r]) => r.Type === "AWS::S3::Bucket")!; f(t.Resources![id].Properties as J, t); return t; };
  assert.ok(bucketFindings(plant((b) => { b.LifecycleConfiguration.Rules[0].ExpirationInDays = 3650; })).some((l) => l.includes("not kept exactly 90 days")));
  assert.ok(bucketFindings(plant((b) => { b.OwnershipControls = { Rules: [{ ObjectOwnership: "ObjectWriter" }] }; })).some((l) => l.includes("does not enforce the bucket owner")));
  assert.ok(bucketFindings(plant((b) => { b.VersioningConfiguration = { Status: "Enabled" }; })).some((l) => l.includes("WAF log bucket is versioned")));
  const wide = plant((_b, t) => { const p = Object.values(t.Resources!).find((r) => r.Type === "AWS::S3::BucketPolicy")!.Properties as J; p.PolicyDocument.Statement[1].Resource = { "Fn::Join": ["", [p.PolicyDocument.Statement[1].Resource["Fn::Join"][1][0], "/*"]] }; });
  assert.ok(resourcePolicyFindings([{ name: "xr-staging-waf-logs", region: "ca-central-1", template: wide }]).some((l) => l.includes("may only deny")));
});

test("AWS-WAF: edge mode builds a stage's home stack only with its own web ACL ARN; a malformed or other stage's ARN is refused in words", () => {
  const names = (ctx: Record<string, unknown>) => allStacks(buildApp({ context: { ...EDGE, ...ctx } }).app).map((s) => s.name);
  // first step: the WAF stacks alone, no distribution without its web ACL
  assert.deepEqual(names({}).filter((n) => /^xr-(staging|production)$/.test(n)), []);
  assert.ok(names({}).includes("xr-staging-waf") && names({}).includes("xr-staging-waf-logs"));
  assert.deepEqual(names({ "xr:webAclArn:staging": sampleWebAclArn("staging") }).filter((n) => /^xr-(staging|production)$/.test(n)), ["xr-staging"]);
  for (const bad of ["", "473e64fd-f30b-4765-81a0-62ad96dd167a", sampleWebAclArn("production"), sampleWebAclArn("staging").replace("us-east-1", "ca-central-1"), `${sampleWebAclArn("staging")}x`])
    assert.throws(() => buildApp({ context: { ...EDGE, "xr:webAclArn:staging": bad } }), /xr:edge=cloudfront needs -c xr:webAclArn:staging=/, bad);
  assert.throws(() => buildApp({ context: { "xr:domain": "none", "xr:sesSender": "verified@sample.example", "xr:certArn": "arn:aws:acm:ca-central-1:123456789012:certificate/0f1e2d3c-4b5a-6978-8a9b-0c1d2e3f4a5b", ...WEB_ACL_CONTEXT } }), /xr:webAclArn:staging is for xr:edge=cloudfront only/);
  assert.throws(() => buildApp({ context: { ...EDGE, "xr:wafMode": "off" } }), /xr:wafMode must be one of count, block/);
  // not in edge mode: no WAF stack at all (the domain and F3 stacks are unchanged)
  assert.ok(!allStacks(buildApp().app).some((s) => s.name.includes("-waf")));
});

test("AWS-WAF: each sign-in door the rule covers is still a route in the API, and the webhooks are under /api/hooks/", () => {
  const routes = [
    { file: "platform/identity/session/routes.ts", controller: "api/platform", posts: ["session/sign-in", "session/passkey"] },
    { file: "platform/client-identity/routes.ts", controller: "api/portal/session", posts: ["sign-in"] },
  ];
  const found = routes.flatMap(({ file, controller, posts }) => {
    const src = readFileSync(join(API, file), "utf8");
    assert.ok(src.includes(`@Controller("${controller}")`), `${file}: @Controller("${controller}")`);
    return posts.map((p) => { assert.ok(src.includes(`@Post("${p}")`), `${file}: @Post("${p}")`); return `/${controller}/${p}`; });
  });
  assert.deepEqual(found.sort(), [...SIGN_IN_PATHS].sort());
  for (const f of ["platform/billing/routes.ts", "client-money/card/routes.ts"]) assert.ok(readFileSync(join(API, f), "utf8").includes(`@Controller("${HOOKS_PATH.slice(1, -1)}")`), f);
});
