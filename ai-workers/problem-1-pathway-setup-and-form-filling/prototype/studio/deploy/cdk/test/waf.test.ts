// AWS-WAF (vendor audit item 2): AWS WAF in front of edge mode's CloudFront distribution. The row's Done when, synth side:
// "`cdk synth` holds one web ACL on the distribution with the three managed groups and the two rate rules, and a
// `checks.ts` test fails if any is removed". Each rule with a pass on the real templates and a fail on a planted broken
// copy, so no check is blind. Synth only: no AWS account, key or network. Run: npm test.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { allStacks, buildApp } from "../lib/app.ts";
import { REGION_ALLOW, WAF_BAR, WAF_REQUIRED_GROUPS, bucketFindings, regionFindings, resourcePolicyFindings, typeFindings, wafAppFindings, wafFindings, type SynthStack, type Template } from "../lib/checks.ts";
import { DISTRIBUTION_ID } from "../lib/edge.ts";
import { edgeFindings } from "../lib/service-checks.ts";
import { COUNTED_CORE_RULES, HOOKS_LIMIT, HOOKS_PATH, MANAGED_GROUPS, REDACTED_HEADERS, SIGN_IN_LIMIT, SIGN_IN_PATHS, WAF_LOG_PREFIX, WAF_REGION, WINDOW_SECONDS } from "../lib/waf.ts";
import { WEB_ACL_CONTEXT, sampleWebAclArn } from "./fixtures/web-acl.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const API = join(HERE, "..", "..", "..", "api", "src");
const PL = "pl-38a64351";
const EDGE = { "xr:domain": "none", "xr:sesSender": "verified@sample.example", "xr:edge": "cloudfront", "xr:cfPrefixList": PL };
const build = (extra: Record<string, unknown> = {}) => allStacks(buildApp({ context: { ...EDGE, ...WEB_ACL_CONTEXT, ...extra } }).app);
const stacks = build();
const blockStacks = build({ "xr:wafMode:staging": "block", "xr:wafMode:production": "block" });
const tpl = (name: string, from = stacks) => from.find((s) => s.name === name)!.template;
const clone = (t: Template): Template => JSON.parse(JSON.stringify(t));
const json = (v: unknown) => JSON.stringify(v ?? null);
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
  caught("staging", "rule overrides", (t) => { rule(t, "AWSManagedRulesCommonRuleSet").Statement.ManagedRuleGroupStatement.RuleActionOverrides[0].Name = "CrossSiteScripting_BODY"; });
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
  caught("staging", "xr-hooks-rate's limit", (t) => { rule(t, "xr-hooks-rate").Statement.RateBasedStatement.Limit = 301; });
  caught("staging", "per viewer address", (t) => { rule(t, "xr-sign-in-rate").Statement.RateBasedStatement.AggregateKeyType = "CONSTANT"; });
  caught("staging", "window", (t) => { rule(t, "xr-sign-in-rate").Statement.RateBasedStatement.EvaluationWindowSec = 600; });
  caught("staging", "xr-sign-in-rate is not scoped", (t) => { rule(t, "xr-sign-in-rate").Statement.RateBasedStatement.ScopeDownStatement.OrStatement.Statements.pop(); });
  caught("staging", "xr-hooks-rate is not scoped", (t) => { delete rule(t, "xr-hooks-rate").Statement.RateBasedStatement.ScopeDownStatement; });
  caught("staging", "xr-hooks-rate's action is {\"Block\":{}}", (t) => { rule(t, "xr-hooks-rate").Action = { Block: {} }; }, "block");
  caught("staging", "xr-sign-in-rate's action", (t) => { rule(t, "xr-sign-in-rate").Action = { Count: {} }; }, "block");
  caught("staging", "allows: an allow rule skips", (t) => { (acl(t).Rules as J[]).push({ Name: "open", Priority: 9, Action: { Allow: {} }, Statement: {}, VisibilityConfig: { CloudWatchMetricsEnabled: true, SampledRequestsEnabled: true } }); });
  caught("staging", "rule priorities repeat", (t) => { rule(t, "xr-hooks-rate").Priority = 0; });
  caught("staging", "runs before a rate rule", (t) => { rule(t, "xr-sign-in-rate").Priority = 9; });
});

test("AWS-WAF fail: the web ACL's scope, default, name, and its log (destination, redaction, filter)", () => {
  caught("staging", "not CLOUDFRONT", (t) => { acl(t).Scope = "REGIONAL"; });
  caught("staging", "not allow", (t) => { acl(t).DefaultAction = { Block: {} }; });
  caught("production", "not xr-production-edge", (t) => { acl(t).Name = "xr-staging-edge"; });
  caught("staging", "0 web ACLs", (t) => { delete t.Resources!.WebAcl; });
  caught("staging", "0 logging configurations", (t) => { delete t.Resources!.WebAclLogging; });
  caught("staging", "not this stage's ca-central-1 WAF log bucket", (t) => { (t.Resources!.WebAclLogging.Properties as J).LogDestinationConfigs = ["arn:aws:s3:::aws-waf-logs-elsewhere"]; });
  caught("staging", "keeps the cookie header", (t) => { (t.Resources!.WebAclLogging.Properties as J).RedactedFields = [{ SingleHeader: { Name: "authorization" } }]; });
  caught("staging", "keeps the x-staff-session header", (t) => { const p = t.Resources!.WebAclLogging.Properties as J; p.RedactedFields = (p.RedactedFields as J[]).filter((f) => f.SingleHeader.Name !== "x-staff-session"); });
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
  // first step: the stage's WAF stacks alone (its mode named), no distribution without its web ACL; nothing at all without the mode
  const first = names({ "xr:wafMode:staging": "count" });
  assert.deepEqual(first.filter((n) => /^xr-(staging|production)(-waf.*)?$/.test(n)), ["xr-staging-waf-logs", "xr-staging-waf"]);
  assert.deepEqual(names({}).filter((n) => /^xr-(staging|production)(-waf.*)?$/.test(n)), []);
  assert.deepEqual(names({ "xr:wafMode:staging": "count", "xr:webAclArn:staging": sampleWebAclArn("staging") }).filter((n) => /^xr-(staging|production)$/.test(n)), ["xr-staging"]);
  for (const bad of ["", "473e64fd-f30b-4765-81a0-62ad96dd167a", sampleWebAclArn("production"), sampleWebAclArn("staging").replace("us-east-1", "ca-central-1"), `${sampleWebAclArn("staging")}x`])
    assert.throws(() => buildApp({ context: { ...EDGE, "xr:wafMode:staging": "count", "xr:webAclArn:staging": bad } }), /xr:edge=cloudfront needs -c xr:webAclArn:staging=/, bad);
  assert.throws(() => buildApp({ context: { "xr:domain": "none", "xr:sesSender": "verified@sample.example", "xr:certArn": "arn:aws:acm:ca-central-1:123456789012:certificate/0f1e2d3c-4b5a-6978-8a9b-0c1d2e3f4a5b", ...WEB_ACL_CONTEXT } }), /xr:webAclArn:staging is for xr:edge=cloudfront only/);
  assert.throws(() => buildApp({ context: { ...EDGE, "xr:wafMode:staging": "off" } }), /xr:wafMode:staging must be one of count, block/);
  // not in edge mode: no WAF stack at all (the domain and F3 stacks are unchanged)
  assert.ok(!allStacks(buildApp().app).some((s) => s.name.includes("-waf")));
});

test("AWS-WAF: lib/waf.ts's values meet the check's own bar (review R1-2: the check does not read them)", () => {
  assert.deepEqual(MANAGED_GROUPS, WAF_REQUIRED_GROUPS);
  assert.deepEqual([WINDOW_SECONDS, HOOKS_PATH, WAF_LOG_PREFIX], [WAF_BAR.window, WAF_BAR.hooksPath, WAF_BAR.logPrefix]);
  assert.ok(SIGN_IN_LIMIT <= WAF_BAR.signInLimit && HOOKS_LIMIT <= WAF_BAR.hooksLimit);
  assert.deepEqual([...SIGN_IN_PATHS].sort(), [...WAF_BAR.signInPaths].sort());
  assert.deepEqual(COUNTED_CORE_RULES, WAF_BAR.countedCoreRules);
  assert.deepEqual([...REDACTED_HEADERS].sort(), [...WAF_BAR.redactedHeaders].sort());
});

/** Every file under a folder (the API's source), recursively. */
const files = (dir: string): string[] => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(n) ? [p] : []; });

test("AWS-WAF: every sign-in door in the API (@StaffSignIn, @PortalSignIn, @SystemSignIn) sits under a rate-limited prefix; the webhooks under /api/hooks/", () => {
  // review R2-2: a method's whole decorator block (one line or several) and a class-level mark both count; @Controller
  // in either quote style
  const doors: string[] = [];
  const SIGN_IN = /@(StaffSignIn|PortalSignIn|SystemSignIn)\(/, ROUTE = /@(?:Get|Post|Put|Patch|Delete|All)\(\s*(?:["'`]([^"'`]*)["'`])?\s*\)/;
  for (const f of files(API)) {
    let controller = "", classMark = false, block = "";
    for (const raw of readFileSync(f, "utf8").split("\n")) {
      const line = raw.trim();
      const c = /^@Controller\(\s*(?:["'`]([^"'`]*)["'`])?/.exec(line);
      if (c) { controller = c[1] ?? ""; block = line; continue; }
      if (/^(export\s+)?(abstract\s+)?class\s/.test(line)) { classMark = SIGN_IN.test(block); block = ""; continue; }
      if (!line.startsWith("@") && block === "") continue;
      block += " " + line;
      if (!/\{/.test(line.replace(/@\w+\([^)]*\)/g, ""))) continue; // the method's signature (its opening brace) ends the block
      const route = ROUTE.exec(block);
      if (route && (classMark || SIGN_IN.test(block))) doors.push(`/${controller}/${route[1] ?? ""}`.replace(/\/+/g, "/").replace(/\/$/, "").toLowerCase());
      block = "";
    }
  }
  assert.ok(doors.length >= 15, `found only ${doors.length} doors: the scan is broken\n${doors.join("\n")}`);
  for (const d of ["/api/platform/session/sign-in", "/api/platform/session/callback", "/api/portal/session/sign-in", "/api/portal/password/forgot", "/api/portal/password/reset/:firmkey/:token"]) assert.ok(doors.includes(d), d);
  // the staff invitation link is an open read, not a marked door: covered by name (review R2-3)
  assert.ok(SIGN_IN_PATHS.some((p) => "/api/public/invitations/x/accept".startsWith(p)));
  const outside = doors.filter((d) => !SIGN_IN_PATHS.some((p) => d.startsWith(p)));
  assert.deepEqual(outside, [], "a sign-in door outside SIGN_IN_PATHS");
  for (const f of ["platform/billing/routes.ts", "client-money/card/routes.ts"]) assert.ok(readFileSync(join(API, f), "utf8").includes(`@Controller("${HOOKS_PATH.slice(1, -1)}")`), f);
});

test("AWS-WAF: every credential header the web app or the API reads is redacted from the WAF log", () => {
  const web = join(API, "..", "..", "web", "src");
  const src = [...files(API), ...files(web)].map((f) => readFileSync(f, "utf8")).join("\n");
  const sessionish = [...new Set([...src.matchAll(/["'`](x-[a-z0-9-]*(?:session|token|auth|key)[a-z0-9-]*)["'`]/gi)].map((m) => m[1].toLowerCase()))];
  assert.ok(sessionish.includes("x-staff-session") && sessionish.includes("x-support-session"), sessionish.join(", "));
  for (const h of sessionish) assert.ok(REDACTED_HEADERS.includes(h), `${h} is not redacted from the WAF log`);
});

// --- round 1 breaker (qa/reviews/claude-runtime-aws-waf.break-report.md): each break that got through, now caught
const swap = (from: SynthStack[], name: string, f: (t: Template) => void): SynthStack[] => from.map((s) => { if (s.name !== name) return s; const t = clone(s.template); f(t); return { ...s, template: t }; });

test("AWS-WAF break A2: only the distribution's own web ACL ARN may name us-east-1; any other us-east-1 setting on a distribution is caught", () => {
  assert.deepEqual(regionFindings(stacks, REGION_ALLOW), []);
  const plant = swap(stacks, "xr-staging", (t) => { const c = t.Resources![DISTRIBUTION_ID].Properties!.DistributionConfig as J; c.Origins[0].DomainName = "origin.s3.us-east-1.amazonaws.com"; });
  assert.ok(regionFindings(plant, REGION_ALLOW).some((l) => l.includes("xr-staging/EdgeDistribution") && l.includes("us-east-1")));
  const lambda = swap(stacks, "xr-staging", (t) => { const c = t.Resources![DISTRIBUTION_ID].Properties!.DistributionConfig as J; c.DefaultCacheBehavior.LambdaFunctionAssociations = [{ EventType: "viewer-request", LambdaFunctionARN: "arn:aws:lambda:us-east-1:123456789012:function:x:1" }]; });
  assert.ok(regionFindings(lambda, REGION_ALLOW).some((l) => l.includes("names region us-east-1")));
  // a web ACL ARN that is not a stage's own (another name) is scanned, so its region is a finding
  const other = swap(stacks, "xr-staging", (t) => { (t.Resources![DISTRIBUTION_ID].Properties!.DistributionConfig as J).WebACLId = "arn:aws:wafv2:us-east-1:123456789012:global/webacl/other/473e64fd-f30b-4765-81a0-62ad96dd167a"; });
  assert.ok(regionFindings(other, REGION_ALLOW).some((l) => l.includes("names region us-east-1")));
});

test("AWS-WAF break A1, W1, B1: the whole app's WAF logs go only to the Canadian bucket; a stray ACL, a condition, a removed log stack are caught", () => {
  assert.deepEqual(wafAppFindings(stacks, "count"), []);
  assert.deepEqual(wafAppFindings(blockStacks, "block"), []);
  // A1: another us-east-1 stack with an ACL logging to a us-east-1 log group
  const stray: SynthStack = { name: "xr-extra", region: "us-east-1", template: { Resources: {
    Acl: clone(tpl("xr-staging-waf")).Resources!.WebAcl,
    Log: { Type: "AWS::WAFv2::LoggingConfiguration", Properties: { ResourceArn: { "Fn::GetAtt": ["Acl", "Arn"] }, LogDestinationConfigs: ["arn:aws:logs:us-east-1:123456789012:log-group:aws-waf-logs-x"] } } } } };
  assert.ok(wafAppFindings([...stacks, stray], "count").some((l) => l.startsWith("xr-extra: AWS WAF resources outside")));
  // A1 inside the real stack: a destination built from the stack's own region
  assert.ok(wafAppFindings(swap(stacks, "xr-staging-waf", (t) => { (t.Resources!.WebAclLogging.Properties as J).LogDestinationConfigs = [{ "Fn::Join": ["", ["arn:aws:firehose:", { Ref: "AWS::Region" }, ":123456789012:deliverystream/aws-waf-logs-x"]] }]; }), "count").some((l) => l.includes("not this stage's ca-central-1 WAF log bucket")));
  // W1: a condition on the logging, or on the bucket
  assert.ok(wafAppFindings(swap(stacks, "xr-staging-waf", (t) => { (t.Resources!.WebAclLogging as J).Condition = "Never"; (t as J).Conditions = { Never: { "Fn::Equals": ["a", "b"] } }; }), "count").some((l) => l.includes("has a Condition")));
  assert.ok(wafAppFindings(swap(stacks, "xr-production-waf-logs", (t) => { const [id] = Object.keys(t.Resources!).filter((k) => t.Resources![k].Type === "AWS::S3::Bucket"); (t.Resources![id] as J).Condition = "Never"; }), "count").some((l) => l.includes("a condition")));
  // break R2-N2: the WAF stack removed or emptied while the distribution still names its ACL
  assert.ok(wafAppFindings(stacks.filter((s) => s.name !== "xr-staging-waf"), "count").some((l) => l.includes("no xr-staging-waf stack holds one")));
  assert.ok(wafAppFindings(swap(stacks, "xr-staging-waf", (t) => { t.Resources = {}; }), "count").some((l) => l.includes("no xr-staging-waf stack holds one")));
  // break R2-N3: a redaction list behind Fn::If is a finding, not a crash
  caught("staging", "keeps the cookie header", (t) => { const p = t.Resources!.WebAclLogging.Properties as J; p.RedactedFields = { "Fn::If": ["C", p.RedactedFields, []] }; });
  // the log stack removed, or holding something else
  assert.ok(wafAppFindings(stacks.filter((s) => s.name !== "xr-staging-waf-logs"), "count").some((l) => l.includes("no xr-staging-waf-logs stack")));
  assert.ok(wafAppFindings(swap(stacks, "xr-staging-waf-logs", (t) => { t.Resources!.Extra = { Type: "AWS::SNS::Topic", Properties: {} }; }), "count").some((l) => l.includes("not exactly this stage's WAF log bucket")));
  // B1: a data bucket in the home stack given the WAF log bucket's name keeps every data-bucket rule
  const home = clone(tpl("xr-staging"));
  const [data] = Object.entries(home.Resources!).find(([, r]) => r.Type === "AWS::S3::Bucket" && json(r.Properties?.BucketEncryption).includes("aws:kms"))!;
  (home.Resources![data].Properties as J).BucketName = { "Fn::Join": ["", ["aws-waf-logs-xr-staging-", { Ref: "AWS::AccountId" }]] };
  delete (home.Resources![data].Properties as J).VersioningConfiguration;
  assert.ok(bucketFindings(home).some((l) => l.includes(`${data}: versioning not enabled`)));
  // metrics off as a string, and the ACL's own metrics
  caught("staging", "metrics off", (t) => { rule(t, "xr-sign-in-rate").VisibilityConfig.CloudWatchMetricsEnabled = "false"; });
  caught("staging", "the web ACL's metrics are off", (t) => { acl(t).VisibilityConfig.CloudWatchMetricsEnabled = false; });
  // review F-1: sampled requests on (whole requests, unredacted, kept in us-east-1), on the ACL or on one rule
  caught("staging", "the web ACL keeps sampled requests", (t) => { acl(t).VisibilityConfig.SampledRequestsEnabled = true; });
  caught("production", "xr-hooks-rate keeps sampled requests", (t) => { rule(t, "xr-hooks-rate").VisibilityConfig.SampledRequestsEnabled = true; });
  caught("staging", "AWSManagedRulesCommonRuleSet keeps sampled requests", (t) => { delete rule(t, "AWSManagedRulesCommonRuleSet").VisibilityConfig.SampledRequestsEnabled; }, "block");
});

test("AWS-WAF review R2-1: in every mode, a us-east-1 stack other than a stage's own WAF stack is refused, whatever it holds", () => {
  for (const ctx of [{}, { "xr:domain": "none", "xr:sesSender": "verified@sample.example", "xr:certArn": "arn:aws:acm:ca-central-1:123456789012:certificate/0f1e2d3c-4b5a-6978-8a9b-0c1d2e3f4a5b" }, { ...EDGE, ...WEB_ACL_CONTEXT }]) {
    const app = allStacks(buildApp({ context: ctx }).app);
    const stray: SynthStack = { name: "xr-extra", region: "us-east-1", template: { Resources: {
      Acl: clone(tpl("xr-staging-waf")).Resources!.WebAcl,
      Log: { Type: "AWS::WAFv2::LoggingConfiguration", Properties: { ResourceArn: { "Fn::GetAtt": ["Acl", "Arn"] }, LogDestinationConfigs: ["arn:aws:logs:us-east-1:123456789012:log-group:aws-waf-logs-x"] } } } } };
    const f = regionFindings([...app, stray], REGION_ALLOW);
    assert.ok(f.some((l) => l.startsWith("xr-extra: stack region us-east-1")), `${JSON.stringify(ctx)}\n${f.join("\n")}`);
    assert.ok(wafAppFindings([...app, stray], "count").some((l) => l.startsWith("xr-extra: AWS WAF resources outside")));
  }
});

test("AWS-WAF: xr:wafMode:<stage> outside edge mode, and an unscoped xr:wafMode anywhere, are refused in words", () => {
  assert.throws(() => buildApp({ context: { "xr:wafMode:staging": "block" } }), /xr:wafMode:staging is for xr:edge=cloudfront only/);
  assert.throws(() => buildApp({ context: { ...EDGE, ...WEB_ACL_CONTEXT, "xr:wafMode": "block" } }), /xr:wafMode is per stage/);
});

test("AWS-WAF review F-2: a deploy that forgets the stage's mode builds neither its WAF stack nor its home stack (it stops; block never falls back to count)", () => {
  const noStagingMode: Record<string, string> = { ...WEB_ACL_CONTEXT };
  delete noStagingMode["xr:wafMode:staging"];
  const names = allStacks(buildApp({ context: { ...EDGE, ...noStagingMode } }).app).map((s) => s.name);
  for (const n of ["xr-staging", "xr-staging-waf", "xr-staging-waf-logs"]) assert.ok(!names.includes(n), n);
  for (const n of ["xr-production", "xr-production-waf"]) assert.ok(names.includes(n), n);
  // the mode is the stage's own: staging in block leaves production in count
  const mixed = build({ "xr:wafMode:staging": "block" });
  assert.deepEqual(wafFindings(tpl("xr-staging-waf", mixed), "staging", "block"), []);
  assert.deepEqual(wafFindings(tpl("xr-production-waf", mixed), "production", "count"), []);
});
