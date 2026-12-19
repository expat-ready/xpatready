// PF-8cf part 1 (R1.1; A556, A565): edge mode, CloudFront in front of the load balancer, the app at the distribution's own
// AWS address. Each rule of the row with a pass on the real edge templates and a fail on a planted broken copy, so no
// check is blind. Synth only: no AWS account, key or network. Run: npm test.
import { WEB_ACL_CONTEXT, sampleWebAclArn } from "./fixtures/web-acl.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Stack } from "aws-cdk-lib";
import { allStacks, buildApp } from "../lib/app.ts";
import { REGION_ALLOW, availabilityFindings, backupFindings, bucketFindings, bypassFindings, edgeLogBuckets, regionFindings, resourcePolicyFindings, typeFindings, vaultFindings, wafAppFindings, type Template } from "../lib/checks.ts";
import { DISTRIBUTION_ID } from "../lib/edge.ts";
import { alarmFindings, retentionFindings } from "../lib/observability.ts";
import { AppService, NO_DOMAIN, STAFF_REFRESH_MINUTES, SYSTEM_SIGN_IN_ACTIONS } from "../lib/service.ts";
import { edgeFindings, noEdgeFindings, exposureFindings, filesTaskFindings, imageFindings, listenerFindings, loaderSettings, logFindings, noDomainFindings, roleFindings, secretReadFindings, signInTaskFindings, spreadFindings, taskDefinitions, taskSettingFindings } from "../lib/service-checks.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const SETTINGS = loaderSettings(readFileSync(join(HERE, "..", "..", "..", "api", "src", "platform", "config", "settings.ts"), "utf8"));
const PL = "pl-38a64351";
const ARN = "arn:aws:acm:ca-central-1:123456789012:certificate/0f1e2d3c-4b5a-6978-8a9b-0c1d2e3f4a5b";
const EDGE_CONTEXT = { "xr:domain": NO_DOMAIN, "xr:sesSender": "verified@sample.example", "xr:edge": "cloudfront", "xr:cfPrefixList": PL, ...WEB_ACL_CONTEXT };
const edgeApp = (extra: Record<string, unknown> = {}) => allStacks(buildApp({ context: { ...EDGE_CONTEXT, ...extra } }).app);
const edge = edgeApp();
const homes = edge.filter((s) => /^xr-(staging|production)$/.test(s.name));
const tpl = (name: string) => edge.find((s) => s.name === name)!.template;
const clone = (t: Template): Template => JSON.parse(JSON.stringify(t));
const of = (t: Template, type: string) => Object.entries(t.Resources ?? {}).filter(([, r]) => r.Type === type);
type J = Record<string, unknown>;
/** A planted template's value by dotted path (array indexes as numbers), and its setter: the plants below edit freely. */
const at = (o: unknown, path: string): unknown => (path === "" ? o : path.split(".").reduce<unknown>((v, k) => (v as J | undefined)?.[k], o));
const set = (o: unknown, path: string, v: unknown) => { const ks = path.split("."); (at(o, ks.slice(0, -1).join(".")) as J)[ks[ks.length - 1]] = v; };
const list = (o: unknown, path: string) => at(o, path) as J[];
const props = (t: Template, type: string, i = 0) => of(t, type)[i][1].Properties as J;
const dist = (t: Template) => props(t, "AWS::CloudFront::Distribution").DistributionConfig as J;
const svcEnv = (t: Template) => (taskDefinitions(t).service![1].Properties!.ContainerDefinitions as { Environment: { Name: string; Value: unknown }[] }[])[0].Environment;
/** One planted break: the finding list must name `word` (and the real template must not). */
const caught = (name: string, word: string, plant: (t: Template) => void) => {
  const t = clone(tpl(name));
  plant(t);
  const f = edgeFindings(t, PL);
  assert.ok(f.some((l) => l.includes(word)), `${word}\n${f.join("\n")}`);
};

for (const s of homes) {
  const stage = s.name === "xr-production" ? "production" : "staging";
  test(`PF-8cf pass (${s.name}): edge mode holds every rule (origin locked, header and TLS rule, no cache on /api, assets, headers, viewer, timeouts, logs, app settings)`, () => assert.deepEqual(edgeFindings(s.template, PL), []));
  test(`PF-8cf (${s.name}): every estate guard still passes on the edge template`, () => {
    assert.deepEqual([...bucketFindings(s.template), ...availabilityFindings(s.template, stage), ...taskSettingFindings(s.template, SETTINGS, stage), ...secretReadFindings(s.template),
      ...spreadFindings(s.template), ...exposureFindings(s.template), ...roleFindings(s.template, stage), ...imageFindings(s.template), ...logFindings(s.template, stage),
      ...filesTaskFindings(s.template), ...signInTaskFindings(s.template, stage), ...retentionFindings(s.template, stage), ...alarmFindings(s.template, stage), ...backupFindings(s, edge)], []);
  });
}
test("PF-8cf: the region, bypass, resource-policy, type, vault and WAF guards pass on the whole edge app (every stack)", () =>
  assert.deepEqual([...regionFindings(edge, REGION_ALLOW), ...bypassFindings(edge), ...resourcePolicyFindings(edge), ...typeFindings(edge), ...vaultFindings(edge), ...wafAppFindings(edge, "count")], []));

test("PF-8cf fail: edgeFindings fails a domain stack and an F3 (self-signed) stack; the F3 and listener checks fail an edge stack", () => {
  const domainStaging = allStacks(buildApp().app).find((s) => s.name === "xr-staging")!.template;
  const f3 = allStacks(buildApp({ context: { "xr:domain": NO_DOMAIN, "xr:sesSender": "verified@sample.example", "xr:certArn": ARN } }).app).find((s) => s.name === "xr-staging")!.template;
  assert.ok(edgeFindings(domainStaging, PL).length >= 5);
  assert.ok(edgeFindings(f3, PL).some((l) => l.includes("CloudFront distributions, not 1") || l.includes("listener on")));
  assert.ok(noDomainFindings(tpl("xr-staging")).some((l) => l.includes("no HTTPS listener")));
  assert.ok(listenerFindings(tpl("xr-staging")).some((l) => l.includes("no HTTPS listener"))); // why edgeFindings replaces both in edge mode
});

// --- origin locked (the security group and the listener)
test("PF-8cf fail, origin locked: 0.0.0.0/0 on 443, ::/0 on 80, a second prefix list, a 443 listener, the wrong expected list", () => {
  const sgIngress = (t: Template, x: J) => { const [sg] = of(t, "AWS::EC2::SecurityGroup").find(([id]) => id.startsWith("AppLbSg"))!; t.Resources![`Planted${Object.keys(t.Resources!).length}`] = { Type: "AWS::EC2::SecurityGroupIngress", Properties: { GroupId: { "Fn::GetAtt": [sg, "GroupId"] }, ...x } }; };
  caught("xr-production", "only tcp 80 from CloudFront's prefix list", (t) => sgIngress(t, { IpProtocol: "tcp", FromPort: 443, ToPort: 443, CidrIp: "0.0.0.0/0" }));
  caught("xr-staging", "only tcp 80 from CloudFront's prefix list", (t) => sgIngress(t, { IpProtocol: "tcp", FromPort: 80, ToPort: 80, CidrIpv6: "::/0" }));
  caught("xr-production", "only tcp 80 from CloudFront's prefix list", (t) => sgIngress(t, { IpProtocol: "tcp", FromPort: 80, ToPort: 80, SourcePrefixListId: "pl-0123456789abcdef0" }));
  caught("xr-production", "rules from CloudFront's prefix list, not 1", (t) => sgIngress(t, { IpProtocol: "tcp", FromPort: 80, ToPort: 80, SourcePrefixListId: PL }));
  // inline ingress on the group itself is read too
  caught("xr-production", "only tcp 80", (t) => { of(t, "AWS::EC2::SecurityGroup").find(([id]) => id.startsWith("AppLbSg"))![1].Properties!.SecurityGroupIngress = [{ IpProtocol: "-1", CidrIp: "0.0.0.0/0" }]; });
  caught("xr-production", "a listener on \"HTTPS\" 443", (t) => { const [lb] = of(t, "AWS::ElasticLoadBalancingV2::LoadBalancer")[0]; t.Resources!.PlantedHttps = { Type: "AWS::ElasticLoadBalancingV2::Listener", Properties: { LoadBalancerArn: { Ref: lb }, Port: 443, Protocol: "HTTPS", Certificates: [{ CertificateArn: ARN }], DefaultActions: [] } }; });
  assert.ok(edgeFindings(tpl("xr-production"), "pl-0123456789abcdef0").some((l) => l.includes("rules from CloudFront's prefix list, not 1")));
});

test("PF-8cf fail, header and TLS rule: a forward default answer, a forward rule with no header, a header value not the distribution's, no TLS condition, no 426 rule, a stray redirect rule", () => {
  const rule = (t: Template, word: string) => of(t, "AWS::ElasticLoadBalancingV2::ListenerRule").find(([id]) => id.includes(word))![1].Properties as J;
  caught("xr-production", "not the fixed 403", (t) => { props(t, "AWS::ElasticLoadBalancingV2::Listener").DefaultActions = rule(t, "Studio").Actions; });
  caught("xr-production", "without needing the distribution's X-Origin-Verify", (t) => { const r = rule(t, "Studio"); r.Conditions = list(r, "Conditions").filter((c) => at(c, "HttpHeaderConfig.HttpHeaderName") !== "X-Origin-Verify"); });
  caught("xr-staging", "without needing the distribution's X-Origin-Verify", (t) => set(rule(t, "Studio"), "Conditions.0.HttpHeaderConfig.Values", ["guessable"]));
  caught("xr-staging", "without needing the distribution's X-Origin-Verify", (t) => set(dist(t), "Origins.0.OriginCustomHeaders.0.HeaderValue", "something else"));
  caught("xr-production", "forwards without needing CloudFront-Viewer-TLS", (t) => set(rule(t, "Studio"), "Conditions.1.HttpHeaderConfig.Values", ["TLSv1*"]));
  caught("xr-production", "rules answering an older viewer 426, not 1", (t) => { const [id] = of(t, "AWS::ElasticLoadBalancingV2::ListenerRule").find(([i]) => i.includes("OldTls"))!; delete t.Resources![id]; });
  caught("xr-production", "only the forward and the 426 rules", (t) => { const r = clone({ Resources: { x: of(t, "AWS::ElasticLoadBalancingV2::ListenerRule")[0][1] } }).Resources!.x; set(r, "Properties.Actions", [{ Type: "redirect", RedirectConfig: { Protocol: "HTTPS" } }]); set(r, "Properties.Priority", 3); t.Resources!.PlantedRule = r; });
  caught("xr-production", "forward rules on the port-80 listener, not 1", (t) => { const r = clone({ Resources: { x: of(t, "AWS::ElasticLoadBalancingV2::ListenerRule").find(([i]) => i.includes("Studio"))![1] } }).Resources!.x; set(r, "Properties.Priority", 9); t.Resources!.PlantedForward = r; });
});

// --- the distribution
test("PF-8cf fail, no cache on /api: CachingOptimized on the default behaviour, a cached /api/* behaviour, a policy dropping Host or cookies, fewer methods", () => {
  caught("xr-production", "not CachingDisabled", (t) => set(dist(t), "DefaultCacheBehavior.CachePolicyId", "658327ea-f89d-4fab-a63d-7e88639e58f6"));
  caught("xr-production", "only /assets/* may be cached", (t) => { list(dist(t), "CacheBehaviors").push({ ...list(dist(t), "CacheBehaviors")[0], PathPattern: "/api/*" }); });
  caught("xr-staging", "does not forward every viewer header", (t) => set(props(t, "AWS::CloudFront::OriginRequestPolicy"), "OriginRequestPolicyConfig.HeadersConfig", { HeaderBehavior: "whitelist", Headers: ["Authorization"] }));
  caught("xr-staging", "does not forward every viewer header", (t) => set(props(t, "AWS::CloudFront::OriginRequestPolicy"), "OriginRequestPolicyConfig.CookiesConfig", { CookieBehavior: "none" }));
  caught("xr-production", "not all seven methods", (t) => set(dist(t), "DefaultCacheBehavior.AllowedMethods", ["GET", "HEAD"]));
});

test("PF-8cf fail, assets: a minimum TTL of 1 or more on /assets/*, or more than GET and HEAD", () => {
  caught("xr-production", "minimum TTL is 1", (t) => set(props(t, "AWS::CloudFront::CachePolicy"), "CachePolicyConfig.MinTTL", 1));
  caught("xr-production", "not GET and HEAD", (t) => set(dist(t), "CacheBehaviors.0.AllowedMethods", ["GET", "HEAD", "OPTIONS", "PUT", "PATCH", "POST", "DELETE"]));
});

test("PF-8cf fail, headers: X-Frame-Options or a CSP added, includeSubDomains, HSTS not overriding, the referrer policy overriding the app's, Server kept", () => {
  const sh = (t: Template) => at(props(t, "AWS::CloudFront::ResponseHeadersPolicy"), "ResponseHeadersPolicyConfig.SecurityHeadersConfig") as J;
  caught("xr-production", "a blanket FrameOptions", (t) => { sh(t).FrameOptions = { FrameOption: "DENY", Override: true }; });
  caught("xr-production", "a blanket ContentSecurityPolicy", (t) => { sh(t).ContentSecurityPolicy = { ContentSecurityPolicy: "default-src 'self'", Override: true }; });
  caught("xr-staging", "includeSubDomains or preload", (t) => set(sh(t), "StrictTransportSecurity.IncludeSubdomains", true));
  caught("xr-staging", "not max-age 31536000 overriding", (t) => set(sh(t), "StrictTransportSecurity.Override", false));
  caught("xr-production", "left to the app's own", (t) => set(sh(t), "ReferrerPolicy.Override", true));
  caught("xr-production", "not X-Powered-By and Server", (t) => set(props(t, "AWS::CloudFront::ResponseHeadersPolicy"), "ResponseHeadersPolicyConfig.RemoveHeadersConfig.Items", [{ Header: "X-Powered-By" }]));
});

test("PF-8cf fail, viewer: allow-all, PriceClass_All (cost), a custom error answer, an alias, a geo restriction, no or the wrong web ACL, another logical id", () => {
  caught("xr-production", "not redirect-to-https", (t) => set(dist(t), "DefaultCacheBehavior.ViewerProtocolPolicy", "allow-all"));
  caught("xr-production", "not redirect-to-https", (t) => set(dist(t), "CacheBehaviors.0.ViewerProtocolPolicy", "allow-all"));
  caught("xr-production", "not PriceClass_100", (t) => { dist(t).PriceClass = "PriceClass_All"; });
  caught("xr-production", "custom error answers", (t) => { dist(t).CustomErrorResponses = [{ ErrorCode: 404, ResponseCode: 200, ResponsePagePath: "/index.html" }]; });
  caught("xr-staging", "alternate domains", (t) => { dist(t).Aliases = ["app.example.com"]; });
  caught("xr-staging", "not CloudFront's default", (t) => { dist(t).ViewerCertificate = { AcmCertificateArn: "arn:aws:acm:us-east-1:123456789012:certificate/x", SslSupportMethod: "sni-only" }; });
  caught("xr-production", "no geo restriction", (t) => { dist(t).Restrictions = { GeoRestriction: { RestrictionType: "whitelist", Locations: ["CA"] } }; });
  // AWS-WAF: the distribution's web ACL is this stage's own, by ARN: removed, another stage's, or an ACL by bare id fails
  caught("xr-production", "is not this stage's web ACL ARN", (t) => { delete dist(t).WebACLId; });
  caught("xr-production", "is not this stage's web ACL ARN", (t) => { dist(t).WebACLId = sampleWebAclArn("staging"); });
  caught("xr-staging", "is not this stage's web ACL ARN", (t) => { dist(t).WebACLId = "473e64fd-f30b-4765-81a0-62ad96dd167a"; });
  caught("xr-production", `not ${DISTRIBUTION_ID}`, (t) => { t.Resources!.Renamed = t.Resources![DISTRIBUTION_ID]; delete t.Resources![DISTRIBUTION_ID]; });
});

test("PF-8cf fail, timeouts: keep-alive 60 (not below the load balancer's 60 s idle timeout), a read timeout of 120, the origin on HTTPS or another host", () => {
  caught("xr-production", "is not below the load balancer's idle timeout", (t) => set(dist(t), "Origins.0.CustomOriginConfig.OriginKeepaliveTimeout", 60));
  caught("xr-production", "is not below the load balancer's idle timeout", (t) => { list(props(t, "AWS::ElasticLoadBalancingV2::LoadBalancer"), "LoadBalancerAttributes").find((a) => a.Key === "idle_timeout.timeout_seconds")!.Value = "20"; });
  caught("xr-staging", "origin read timeout 120", (t) => set(dist(t), "Origins.0.CustomOriginConfig.OriginReadTimeout", 120));
  caught("xr-staging", "not http-only on 80", (t) => set(dist(t), "Origins.0.CustomOriginConfig.OriginProtocolPolicy", "https-only"));
  caught("xr-staging", "not the load balancer's AWS name", (t) => set(dist(t), "Origins.0.DomainName", "elsewhere.example.com"));
});

test("PF-8cf fail, logs: 30-day expiry, cookies logged, another bucket, versioned, owner enforced, public ACLs allowed", () => {
  const logBucket = (t: Template) => t.Resources![[...edgeLogBuckets(t)][0]].Properties as J;
  caught("xr-production", "the distribution's logs include cookies", (t) => set(dist(t), "Logging.IncludeCookies", true));
  caught("xr-production", "not this stack's CloudFront log bucket", (t) => set(dist(t), "Logging.Bucket", { "Fn::GetAtt": [of(t, "AWS::S3::Bucket").find(([id]) => id.startsWith("DocumentsBucket"))![0], "RegionalDomainName"] }));
  const bucketFails = (word: string, plant: (p: J) => void) => { const t = clone(tpl("xr-production")); plant(logBucket(t)); const f = bucketFindings(t); assert.ok(f.some((l) => l.includes(word)), `${word}\n${f.join("\n")}`); };
  bucketFails("expire after 30 days, not 90", (p) => set(p, "LifecycleConfiguration.Rules.0.ExpirationInDays", 30));
  bucketFails("CloudFront log lines are not kept 90 days", (p) => set(p, "LifecycleConfiguration.Rules.0.ExpirationInDays", 30));
  bucketFails("the CloudFront log bucket is versioned", (p) => { p.VersioningConfiguration = { Status: "Enabled" }; });
  bucketFails("not ObjectWriter", (p) => { p.OwnershipControls = { Rules: [{ ObjectOwnership: "BucketOwnerEnforced" }] }; });
  bucketFails("BlockPublicAcls is not true", (p) => set(p, "PublicAccessBlockConfiguration.BlockPublicAcls", false));
  bucketFails("not encrypted with S3's own key", (p) => { p.BucketEncryption = { ServerSideEncryptionConfiguration: [{ ServerSideEncryptionByDefault: { SSEAlgorithm: "aws:kms" } }] }; });
  // the log bucket is no backup exception for any other bucket: a documents bucket named as the log target is still backed up
  const t = clone(tpl("xr-production"));
  assert.deepEqual([...edgeLogBuckets(t)].length, 1);
  set(dist(t), "Logging.Bucket", { "Fn::GetAtt": [of(t, "AWS::S3::Bucket").find(([id]) => id.startsWith("DocumentsBucket"))![0], "RegionalDomainName"] });
  assert.equal(edgeLogBuckets(t).size, 0);
});

test("PF-8cf fail, the app: PLATFORM_ADDRESS_SUFFIX not the distribution's name, PLATFORM_EDGE missing", () => {
  caught("xr-production", "not the distribution's AWS name", (t) => { svcEnv(t).find((e) => e.Name === "PLATFORM_ADDRESS_SUFFIX")!.Value = { "Fn::GetAtt": [of(t, "AWS::ElasticLoadBalancingV2::LoadBalancer")[0][0], "DNSName"] }; });
  caught("xr-production", "PLATFORM_EDGE is null", (t) => { const e = svcEnv(t); e.splice(e.findIndex((x) => x.Name === "PLATFORM_EDGE"), 1); });
  caught("xr-staging", "AWS::CertificateManager::Certificate in no-domain mode", (t) => { t.Resources!.StrayCert = { Type: "AWS::CertificateManager::Certificate", Properties: { DomainName: "x.example.com" } }; });
});

// --- modes
test("PF-8cf modes: production with xr:domain=none and no xr:edge is still refused in words; with xr:edge=cloudfront it synthesizes, both stages in edge mode", () => {
  assert.throws(() => new AppService(new Stack(), "X", { stage: "production", domain: NO_DOMAIN, certArn: ARN } as never), /xr:domain=none is for staging only: production needs its domain \(a self-signed certificate never serves real clients\)/);
  assert.equal(of(tpl("xr-production"), "AWS::CloudFront::Distribution").length, 1);
  assert.equal(of(tpl("xr-staging"), "AWS::CloudFront::Distribution").length, 1);
  for (const s of homes) assert.ok(svcEnv(s.template).some((e) => e.Name === "PLATFORM_EDGE" && e.Value === "cloudfront"), s.name);
  assert.equal(of(tpl("xr-production"), "AWS::CertificateManager::Certificate").length, 0); // never the self-signed certificate
});

test("PF-8cf modes: xr:edge with xr:certArn, with a domain, or with a missing or malformed xr:cfPrefixList is refused in words; xr:cfPrefixList alone and an unknown edge too", () => {
  assert.throws(() => edgeApp({ "xr:certArn": ARN }), /xr:certArn is not used with xr:edge=cloudfront/);
  assert.throws(() => buildApp({ context: { "xr:edge": "cloudfront", "xr:cfPrefixList": PL, ...WEB_ACL_CONTEXT } }), /xr:edge=cloudfront is for xr:domain=none only/);
  assert.throws(() => buildApp({ context: { "xr:domain": "example.org", "xr:edge": "cloudfront", "xr:cfPrefixList": PL, ...WEB_ACL_CONTEXT } }), /xr:edge=cloudfront is for xr:domain=none only/);
  for (const bad of [undefined, "", "pl-123", "pl-38A64351", "sg-38a64351", ` ${PL}`, `${PL}x`, "pl-0123456789abcdef01"]) assert.throws(() => edgeApp({ "xr:cfPrefixList": bad }), /xr:edge=cloudfront needs -c xr:cfPrefixList/, String(bad));
  assert.throws(() => buildApp({ context: { "xr:domain": NO_DOMAIN, "xr:sesSender": "verified@sample.example", "xr:certArn": ARN, "xr:cfPrefixList": PL } }), /xr:cfPrefixList is for xr:edge=cloudfront only/);
  for (const bad of ["CloudFront", "cdn", "none", ""]) assert.throws(() => edgeApp({ "xr:edge": bad }), /xr:edge must be cloudfront/, bad);
});

test("PF-8cf modes: the task's PLATFORM_ADDRESS_SUFFIX is the distribution's DomainName and the distribution's logical id is the fixed one", () => {
  for (const s of homes) {
    assert.ok(s.template.Resources![DISTRIBUTION_ID], s.name);
    assert.deepEqual(svcEnv(s.template).find((e) => e.Name === "PLATFORM_ADDRESS_SUFFIX")!.Value, { "Fn::GetAtt": [DISTRIBUTION_ID, "DomainName"] }, s.name);
  }
});

// --- nothing else moves: the domain-mode and F3 templates hash exactly as on main 1bf66ab66 / ea7fa8297 (before this row)
// R1.43 part 0 re-stamped xr-staging (both modes): its diff against main fb3168220 is only the Google pair (the client id,
// the secret read by name from xr/staging/PLATFORM_GOOGLE_CLIENT_SECRET, and its read grant); production and the copies are unchanged.
// AUD-2c re-stamped both home stacks (both modes): against main 44ad507fb only the archive's key, alias, bucket and bucket
// policy are added, the access-log policy gains its log-delivery line, and production's task role and task definition
// gain the archive grants and its two settings (and the archive policy its deny on other writers); the copies are unchanged.
// AUD-2s re-stamped xr-staging (both modes): against main d5cccb8e7 only staging's service task definition gains its three
// archive settings (bucket, region, KEEP_DAYS 1), its task role policy the four archive grants and the archive bucket
// policy its deny on other writers (held by audit-archive.test.ts DW3); production and the copies are unchanged.
// PF-4bp part 2 re-stamped both home stacks in domain mode (xr-staging and xr-production; no-domain staging and the copies
// are unchanged): only each staff pool's second app client `Passkey` (secret, USER_AUTH + refresh), the Passkey secret
// xr/<stage>/PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET with its execution-role read, and the service's PLATFORM_COGNITO_PASSKEY_CLIENT_ID
// and secret reference are added (held by passkey-client.test.ts).
// PF-F3g: hashed with that row's additions taken out (its role, policy and plan, and the documents bucket denies'
// ArnNotEquals), so these hashes still prove nothing else moved; the additions themselves are held by malware-scan.test.ts.
// PF-F3 follow-up: the same for s3:GetObjectTagging in the task role's documents grant (held by files-bucket.test.ts).
const withoutF3g = (t0: Template) => {
  const t = JSON.parse(JSON.stringify(t0)) as Template;
  for (const id of Object.keys(t.Resources ?? {})) if (/^(MalwareScanRole|DocumentsMalwareScanPlan)[0-9A-F]{8}$|^MalwareScanRoleDefaultPolicy[0-9A-F]{8}$/.test(id)) delete t.Resources![id];
  // (review n2) only the documents bucket's exemption for that role, so any other exemption still changes the hash
  const role = Object.keys(t0.Resources ?? {}).find((id) => /^MalwareScanRole[0-9A-F]{8}$/.test(id)), docs = Object.keys(t0.Resources ?? {}).find((id) => /^DocumentsBucket[0-9A-F]{8}$/.test(id));
  for (const r of Object.values(t.Resources ?? {})) if (r.Type === "AWS::S3::BucketPolicy" && JSON.stringify(r.Properties!.Bucket) === JSON.stringify({ Ref: docs }))
    for (const st of (r.Properties!.PolicyDocument as { Statement: { Sid?: string; Condition?: Record<string, unknown> }[] }).Statement)
      if (st.Sid?.startsWith("DenyPut") && JSON.stringify(st.Condition?.ArnNotEquals) === JSON.stringify({ "aws:PrincipalArn": { "Fn::GetAtt": [role, "Arn"] } })) delete st.Condition!.ArnNotEquals;
  // PF-F3 follow-up (GuardDuty): only s3:GetObjectTagging in the task role's grant on the documents bucket's firm keys is
  // taken out (held by files-bucket.test.ts); the same action anywhere else still changes the hash
  const keys = JSON.stringify({ "Fn::Join": ["", [{ "Fn::GetAtt": [docs, "Arn"] }, "/*/*"]] });
  for (const r of Object.values(t.Resources ?? {})) if (r.Type === "AWS::IAM::Policy")
    for (const st of (r.Properties!.PolicyDocument as { Statement: { Action?: unknown; Resource?: unknown }[] }).Statement)
      if (Array.isArray(st.Action) && JSON.stringify(st.Resource) === keys && st.Action.includes("s3:GetObjectTagging")) st.Action = st.Action.filter((a) => a !== "s3:GetObjectTagging");
  // PF-4br part 2: only the firm staff client's pinned refresh token life (held by service.test.ts) is taken out; any other
  // value, unit or client still changes the hash
  const staffPool = Object.keys(t.Resources ?? {}).find((id) => t.Resources![id].Type === "AWS::Cognito::UserPool" && /-staff$/.test(String(t.Resources![id].Properties?.UserPoolName)) && !/-own-staff$/.test(String(t.Resources![id].Properties?.UserPoolName)));
  for (const r of Object.values(t.Resources ?? {})) if (r.Type === "AWS::Cognito::UserPoolClient" && JSON.stringify(r.Properties!.UserPoolId) === JSON.stringify({ Ref: staffPool })
    && r.Properties!.RefreshTokenValidity === STAFF_REFRESH_MINUTES && JSON.stringify(r.Properties!.TokenValidityUnits) === JSON.stringify({ RefreshToken: "minutes" })) { delete r.Properties!.RefreshTokenValidity; delete r.Properties!.TokenValidityUnits; }
  // R1.5 PF-4bp-stg: only ALLOW_USER_AUTH on a staff pool's public App client (no secret) is taken out (held by
  // passkey-client.test.ts and service-checks.ts passkeyFindings); the same flow on any other client still changes the hash
  const staffPools = new Set(Object.keys(t.Resources ?? {}).filter((id) => t.Resources![id].Type === "AWS::Cognito::UserPool" && /-(own-)?staff$/.test(String(t.Resources![id].Properties?.UserPoolName))).map((id) => JSON.stringify({ Ref: id })));
  for (const r of Object.values(t.Resources ?? {})) if (r.Type === "AWS::Cognito::UserPoolClient" && r.Properties!.GenerateSecret !== true && staffPools.has(JSON.stringify(r.Properties!.UserPoolId)) && Array.isArray(r.Properties!.ExplicitAuthFlows))
    r.Properties!.ExplicitAuthFlows = (r.Properties!.ExplicitAuthFlows as string[]).filter((f) => f !== "ALLOW_USER_AUTH");
  // PF-8pu: the service task's STUDIO_PUBLIC_URL is taken out too (held by public-url.test.ts)
  // SES-SENDER (R1.1): the service task's PLATFORM_SES_SENDER and, with no domain, the task role's one send grant on that
  // address's identity are taken out (held by ses-sender.test.ts); any other SES change still changes the hash
  for (const r of Object.values(t.Resources ?? {})) if (r.Type === "AWS::ECS::TaskDefinition")
    for (const c of r.Properties!.ContainerDefinitions as { Environment?: { Name: string }[] }[]) if (c.Environment) c.Environment = c.Environment.filter((e) => e.Name !== "PLATFORM_SES_SENDER" && e.Name !== "STUDIO_PUBLIC_URL");
  for (const r of Object.values(t.Resources ?? {})) if (r.Type === "AWS::IAM::Policy") {
    const doc = r.Properties!.PolicyDocument as { Statement: { Action?: unknown; Resource?: unknown }[] };
    doc.Statement = doc.Statement.filter((st) => !(JSON.stringify(st.Action) === JSON.stringify(["ses:SendEmail", "ses:SendRawEmail"]) && /:identity\/[^"*]+@[^"*]+"\]\]\}$/.test(JSON.stringify(st.Resource)) && JSON.stringify(st.Resource).includes(":ses:ca-central-1:")));
  }
  // DD-3 (R1.1): the migration task's image on its own MigrateImageDigest parameter is put back on ImageDigest, and that
  // parameter taken out (held by service.test.ts's DD-3 tests); any other image or parameter change still changes the hash
  const ps = (t.Parameters ?? {}) as Record<string, unknown>, mig = Object.keys(ps).find((k) => /^AppMigrateImageDigest/.test(k)), serve = Object.keys(ps).find((k) => /^AppImageDigest/.test(k));
  if (mig && serve) {
    delete ps[mig];
    for (const r of Object.values(t.Resources ?? {})) if (r.Type === "AWS::ECS::TaskDefinition")
      for (const c of r.Properties!.ContainerDefinitions as { Image?: unknown }[]) c.Image = JSON.parse(JSON.stringify(c.Image).replaceAll(`{"Ref":"${mig}"}`, `{"Ref":"${serve}"}`));
  }
  // STAGING-SEED part 2 (review I1): each user pool's xr:pool tag is taken out (held by estate.test.ts "STAGING-SEED
  // pools pass": exactly its own name); any other tag change still changes the hash
  for (const r of Object.values(t.Resources ?? {})) if (r.Type === "AWS::Cognito::UserPool") {
    const tags = r.Properties!.UserPoolTags as Record<string, string> | undefined;
    if (tags) delete tags["xr:pool"];
  }
  // STAGING-SYSTEM-POOL: only the service's three settings for our own staff, each exactly as built (cognito, a Ref to the
  // own-staff pool, a Ref to that pool's App client), are taken out (held by service.test.ts systemIdentityFindings); any
  // other value, setting or pool still changes the hash
  const ownPool = Object.keys(t.Resources ?? {}).find((id) => t.Resources![id].Type === "AWS::Cognito::UserPool" && /-own-staff$/.test(String(t.Resources![id].Properties?.UserPoolName)));
  const ownApp = Object.keys(t.Resources ?? {}).find((id) => t.Resources![id].Type === "AWS::Cognito::UserPoolClient" && t.Resources![id].Properties!.GenerateSecret !== true && JSON.stringify(t.Resources![id].Properties!.UserPoolId) === JSON.stringify({ Ref: ownPool }));
  const asBuilt: Record<string, string> = { PLATFORM_SYSTEM_IDENTITY: JSON.stringify("cognito"), PLATFORM_SYSTEM_COGNITO_USER_POOL_ID: JSON.stringify({ Ref: ownPool }), PLATFORM_SYSTEM_COGNITO_CLIENT_ID: JSON.stringify({ Ref: ownApp }) };
  for (const r of Object.values(t.Resources ?? {})) if (r.Type === "AWS::ECS::TaskDefinition")
    for (const c of r.Properties!.ContainerDefinitions as { Environment?: { Name: string; Value: unknown }[] }[]) if (c.Environment) c.Environment = c.Environment.filter((e) => asBuilt[e.Name] !== JSON.stringify(e.Value));
  // SA7-AUTH-STG1 (Lead 4 on #7282): only our own staff's sign-in grant, exactly as built (Allow, exactly
  // AdminInitiateAuth and AdminRespondToAuthChallenge, on the own-staff pool's ARN alone), is taken out (held by
  // service-checks.ts signInTaskFindings and sign-in-task.test.ts); any other action, pool or shape still changes the hash
  // break m2 (deploy grant): only on staging's template (its own-staff pool named xr-staging-own-staff), and only one copy,
  // so the grant on production, or a second copy, still changes the hash
  const ownGrant = JSON.stringify({ Action: [...SYSTEM_SIGN_IN_ACTIONS], Effect: "Allow", Resource: { "Fn::GetAtt": [ownPool, "Arn"] } });
  let ownTaken = ownPool !== undefined && t.Resources![ownPool].Properties!.UserPoolName !== "xr-staging-own-staff";
  for (const r of Object.values(t.Resources ?? {})) if (r.Type === "AWS::IAM::Policy") {
    const doc = r.Properties!.PolicyDocument as { Statement: unknown[] };
    doc.Statement = doc.Statement.filter((st) => (!ownTaken && JSON.stringify(st) === ownGrant ? ((ownTaken = true), false) : true));
  }
  // STAGING-DKIM-UNBLOCK: PL-4's filter of a 2048-bit DkimSigningAttributes is gone: the template carries no key length
  // again, so the hashes below match it as built, and any DkimSigningAttributes (2048 included) changes the hash
  return t;
};
const sha = (t: Template) => createHash("sha256").update(JSON.stringify(withoutF3g(t))).digest("hex");
const BEFORE = {
  domain: { "xr-staging-copy": "a2e50d99163cc6fdc94b58606dcfcd48d0b32e0bfea2a3233229269dbea01f74", "xr-production-copy": "312760d08969b7f527e0d2a47f54e7d70a079f6b0316eb15e4428e44c204106b",
    "xr-staging": "7a8dbf0dd402bff7bae62865260864b40d56bc6980324ef2d94bca6ee812533a", "xr-production": "397a1b0ad58e3b86296608ab2dc7780aca240d1fae8ed6535ab23be5f0e0fe59" },
  f3: { "xr-staging": "7cdc12e2cc05b63d1f5173b56e9f17bcb805e623800e79c00498b070476a4e15", "xr-production": "397a1b0ad58e3b86296608ab2dc7780aca240d1fae8ed6535ab23be5f0e0fe59" },
};
test("PF-8cf nothing else moves: the four domain-mode templates and F3's staging and production hash identical to before this row", () => {
  for (const s of allStacks(buildApp().app)) assert.equal(sha(s.template), BEFORE.domain[s.name as keyof typeof BEFORE.domain], s.name);
  const f3 = allStacks(buildApp({ context: { "xr:domain": NO_DOMAIN, "xr:sesSender": "verified@sample.example", "xr:certArn": ARN } }).app);
  for (const [name, h] of Object.entries(BEFORE.f3)) assert.equal(sha(f3.find((s) => s.name === name)!.template), h, name);
  // and the hash would see a change (a guard that the comparison is not blind)
  const t = clone(allStacks(buildApp().app).find((s) => s.name === "xr-staging")!.template); t.Resources!.X = { Type: "AWS::SNS::Topic" };
  assert.notEqual(sha(t), BEFORE.domain["xr-staging"]);
  // break m2 (deploy grant): the own-staff grant taken out of the hash once, on staging only: a second copy on staging, or
  // the grant on production, still moves the hash
  const twice = clone(allStacks(buildApp().app).find((s) => s.name === "xr-staging")!.template);
  const pol = Object.values(twice.Resources!).find((r) => r.Type === "AWS::IAM::Policy" && JSON.stringify(r).includes("AdminRespondToAuthChallenge"))!.Properties!.PolicyDocument as { Statement: Record<string, unknown>[] };
  pol.Statement.push(clone(pol.Statement.find((st) => JSON.stringify(st.Action) === JSON.stringify([...SYSTEM_SIGN_IN_ACTIONS]))!));
  assert.notEqual(sha(twice), BEFORE.domain["xr-staging"]);
  const prod = clone(allStacks(buildApp().app).find((s) => s.name === "xr-production")!.template);
  const prodOwn = Object.keys(prod.Resources!).find((id) => prod.Resources![id].Type === "AWS::Cognito::UserPool" && prod.Resources![id].Properties!.UserPoolName === "xr-production-own-staff")!;
  // review r2 I1: one copy, on the task role's policy that holds the sign-in grant (as sign-in-task.test.ts plants it), so
  // only the staging limit keeps it in the hash
  (Object.values(prod.Resources!).find((r) => r.Type === "AWS::IAM::Policy" && JSON.stringify(r).includes("cognito-idp:"))!.Properties!.PolicyDocument as { Statement: unknown[] }).Statement.push({ Action: [...SYSTEM_SIGN_IN_ACTIONS], Effect: "Allow", Resource: { "Fn::GetAtt": [prodOwn, "Arn"] } });
  assert.notEqual(sha(prod), BEFORE.domain["xr-production"]);
});

// --- review round 1 (I1, N2, N3) and break round 1 (M1-M3, m1-m5): each with its planted fail
const lbId = (t: Template) => of(t, "AWS::ElasticLoadBalancingV2::LoadBalancer")[0][0];
const lbSgId = (t: Template) => of(t, "AWS::EC2::SecurityGroup").find(([id]) => id.startsWith("AppLbSg"))![0];
test("PF-8cf fail (review I1, break M1): a load-balancer security group from outside the template, by literal id or import, or a second group", () => {
  caught("xr-production", "not exactly one group of this stack", (t) => { list(props(t, "AWS::ElasticLoadBalancingV2::LoadBalancer"), "SecurityGroups").push("sg-0123456789abcdef0" as unknown as J); });
  caught("xr-production", "not exactly one group of this stack", (t) => { set(props(t, "AWS::ElasticLoadBalancingV2::LoadBalancer"), "SecurityGroups", [{ "Fn::ImportValue": "OpenSg" }]); });
  caught("xr-staging", "not exactly one group of this stack", (t) => { const sg = lbSgId(t); list(props(t, "AWS::ElasticLoadBalancingV2::LoadBalancer"), "SecurityGroups").push({ "Fn::GetAtt": [of(t, "AWS::EC2::SecurityGroup").find(([id]) => id !== sg)![0], "GroupId"] }); });
});

test("PF-8cf fail (break M2): ingress whose group is written as Fn::Sub (two half-internet CIDRs) cannot hide", () => {
  caught("xr-production", "cannot be read", (t) => {
    for (const [i, cidr] of ["0.0.0.0/1", "128.0.0.0/1"].entries()) t.Resources![`PlantedHalf${i}`] = { Type: "AWS::EC2::SecurityGroupIngress", Properties: { GroupId: { "Fn::Sub": `\${${lbSgId(t)}.GroupId}` }, IpProtocol: "tcp", FromPort: 80, ToPort: 80, CidrIp: cidr } };
  });
  caught("xr-production", "a Fn::Sub value", (t) => { t.Resources!.PlantedSub = { Type: "AWS::EC2::SecurityGroupIngress", Properties: { GroupId: { "Fn::Sub": "${X.GroupId}" }, IpProtocol: "tcp", FromPort: 80, ToPort: 80, CidrIp: "0.0.0.0/1" } }; });
});

test("PF-8cf fail (break M3): a list written as Fn::If (inline ingress, custom error answers, attributes, restrictions) or a Conditions section is refused, never read as empty", () => {
  const cond = (t: Template) => { t.Conditions = { Always: { "Fn::Equals": ["a", "a"] } }; };
  caught("xr-production", "a Fn::If value", (t) => { cond(t); set(t.Resources![lbSgId(t)], "Properties.SecurityGroupIngress", { "Fn::If": ["Always", [{ IpProtocol: "-1", CidrIp: "0.0.0.0/0" }], []] }); });
  caught("xr-production", "a Fn::If value", (t) => { cond(t); set(dist(t), "CustomErrorResponses", { "Fn::If": ["Always", [{ ErrorCode: 404, ResponseCode: 200, ResponsePagePath: "/index.html", ErrorCachingMinTTL: 300 }], []] }); });
  caught("xr-staging", "a Fn::If value", (t) => { cond(t); set(props(t, "AWS::ElasticLoadBalancingV2::LoadBalancer"), "LoadBalancerAttributes", { "Fn::If": ["Always", [{ Key: "idle_timeout.timeout_seconds", Value: "4000" }], []] }); });
  caught("xr-staging", "a top-level Conditions section", cond);
  caught("xr-staging", "a resource made only under a condition", (t) => { (t.Resources![DISTRIBUTION_ID] as J).Condition = "Always"; });
  caught("xr-production", "cannot be read", (t) => { set(dist(t), "CustomErrorResponses", { Ref: "AWS::NoValue" }); });
});

test("PF-8cf fail (review N2, break m1): the 426 rule read before the forward rule (every request would get 426)", () => {
  caught("xr-production", "is not before the 426 rule's", (t) => {
    const rules = of(t, "AWS::ElasticLoadBalancingV2::ListenerRule");
    (rules.find(([id]) => id.includes("Studio"))![1].Properties as J).Priority = 2;
    (rules.find(([id]) => id.includes("OldTls"))![1].Properties as J).Priority = 1;
  });
});

test("PF-8cf fail (break m2): /assets/*'s default TTL above 0, or the legacy cache settings there", () => {
  caught("xr-production", "default TTL is 86400", (t) => set(props(t, "AWS::CloudFront::CachePolicy"), "CachePolicyConfig.DefaultTTL", 86400));
  caught("xr-production", "/assets/* uses the legacy cache settings", (t) => set(dist(t), "CacheBehaviors.0.MinTTL", 0));
});

test("PF-8cf fail (review N3, break m3): edge code, real-time logs or another origin on /assets/*; Origin Shield, an origin path, continuous deployment", () => {
  caught("xr-production", "FunctionAssociations is set", (t) => set(dist(t), "CacheBehaviors.0.FunctionAssociations", [{ EventType: "viewer-request", FunctionARN: "arn:aws:cloudfront::123456789012:function/x" }]));
  caught("xr-production", "LambdaFunctionAssociations is set", (t) => set(dist(t), "CacheBehaviors.0.LambdaFunctionAssociations", [{ EventType: "origin-response", LambdaFunctionARN: "arn:aws:lambda:us-east-1:123456789012:function:x:1" }]));
  caught("xr-staging", "RealtimeLogConfigArn is set", (t) => set(dist(t), "DefaultCacheBehavior.RealtimeLogConfigArn", "arn:aws:cloudfront::123456789012:realtime-log-config/x"));
  caught("xr-staging", "not the load balancer", (t) => set(dist(t), "CacheBehaviors.0.TargetOriginId", "elsewhere"));
  caught("xr-production", "the origin sets OriginShield", (t) => set(dist(t), "Origins.0.OriginShield", { Enabled: true, OriginShieldRegion: "ca-central-1" }));
  caught("xr-production", "the origin sets OriginPath", (t) => set(dist(t), "Origins.0.OriginPath", "/api"));
  caught("xr-production", "ContinuousDeploymentPolicyId is set", (t) => set(dist(t), "ContinuousDeploymentPolicyId", "abc"));
});

test("PF-8cf fail (break m4): no CloudFront type or listener rule outside edge mode (domain and F3 stacks)", () => {
  const domain = allStacks(buildApp().app), f3 = allStacks(buildApp({ context: { "xr:domain": NO_DOMAIN, "xr:sesSender": "verified@sample.example", "xr:certArn": ARN } }).app);
  for (const s of [...domain, ...f3]) assert.deepEqual(noEdgeFindings(s.template), [], s.name);
  const t = clone(domain.find((s) => s.name === "xr-production")!.template);
  t.Resources!.PlantedCdn = clone(tpl("xr-production")).Resources![DISTRIBUTION_ID];
  assert.ok(noEdgeFindings(t).some((l) => l.includes("PlantedCdn: AWS::CloudFront::Distribution outside edge mode")));
  assert.ok(noEdgeFindings(tpl("xr-production")).length >= 5); // and it fails an edge stack, so it is not blind
});

test("PF-8cf fail (break m5): X-Forwarded-For kept as the viewer sent it (preserve), or with the client port, is refused (part 2 reads the second-to-last hop)", () => {
  const attrs = (t: Template) => list(props(t, "AWS::ElasticLoadBalancingV2::LoadBalancer"), "LoadBalancerAttributes");
  caught("xr-production", "not \"append\" stated", (t) => { attrs(t).find((a) => a.Key === "routing.http.xff_header_processing.mode")!.Value = "preserve"; });
  caught("xr-production", "not \"append\" stated", (t) => { const a = attrs(t); a.splice(a.findIndex((x) => x.Key === "routing.http.xff_header_processing.mode"), 1); });
  caught("xr-staging", "not \"false\" stated", (t) => { attrs(t).find((a) => a.Key === "routing.http.xff_client_port.enabled")!.Value = "true"; });
  assert.ok(lbId(tpl("xr-staging")));
});

test("PF-8cf fail (break R2-M1): a top-level Transform (a macro, AWS::LanguageExtensions) or an Fn::Transform include anywhere is refused; so is any intrinsic CDK does not write here", () => {
  const include = { Name: "AWS::Include", Parameters: { Location: "s3://some-bucket/open-ingress.yaml" } };
  caught("xr-production", "a top-level Transform section", (t) => { (t as J).Transform = ["OpenEverything"]; });
  caught("xr-staging", "a top-level Transform section", (t) => { (t as J).Transform = "AWS::LanguageExtensions"; });
  caught("xr-production", "a Fn::Transform value", (t) => { Object.assign(t.Resources![lbSgId(t)].Properties!, { "Fn::Transform": include }); });
  caught("xr-production", "a Fn::Transform value", (t) => { Object.assign(dist(t), { "Fn::Transform": include }); });
  caught("xr-production", "a Fn::Transform value", (t) => { Object.assign(props(t, "AWS::ElasticLoadBalancingV2::Listener"), { "Fn::Transform": include }); });
  caught("xr-staging", "a Fn::Base64 value", (t) => set(dist(t), "Comment", { "Fn::Base64": "x" }));
  caught("xr-staging", "a top-level Mappings section", (t) => { (t as J).Mappings = { M: { a: { b: "c" } } }; });
});

test("PF-8cf fail (break R2-m1, R2-m2): a load balancer attribute wrapped in Fn::Select or set twice; a geo restriction in any form", () => {
  const attrs = (t: Template) => list(props(t, "AWS::ElasticLoadBalancingV2::LoadBalancer"), "LoadBalancerAttributes");
  caught("xr-production", "is not a plain key and value", (t) => { attrs(t).push({ "Fn::Select": [0, [{ Key: "idle_timeout.timeout_seconds", Value: "4000" }]] }); });
  caught("xr-production", "is set twice", (t) => { attrs(t).push({ Key: "routing.http.xff_header_processing.mode", Value: "preserve" }); });
  caught("xr-staging", "no geo restriction", (t) => set(dist(t), "Restrictions", { "Fn::Select": [0, [{ GeoRestriction: { RestrictionType: "whitelist", Locations: ["CA"] } }]] }));
  caught("xr-staging", "no geo restriction", (t) => set(dist(t), "Restrictions", { GeoRestriction: { RestrictionType: "none" } }));
});

test("PF-8cf fail (break R3-M1, R3-m1; review R3-1): Fn::Select over a literal list (a group's whole Properties), Properties as an intrinsic, an Fn:: key under Resources, an intrinsic inside a list", () => {
  caught("xr-production", "Fn::Select over a literal list", (t) => { const sg = t.Resources![lbSgId(t)]; sg.Properties = { "Fn::Select": [0, [{ ...sg.Properties, SecurityGroupIngress: [{ IpProtocol: "-1", CidrIp: "0.0.0.0/0" }] }]] }; });
  caught("xr-production", "its Properties are an intrinsic", (t) => { const sg = t.Resources![lbSgId(t)]; sg.Properties = { "Fn::Select": [0, [sg.Properties]] }; });
  caught("xr-staging", "its Properties are an intrinsic", (t) => { t.Resources![lbSgId(t)].Properties = { Ref: "AWS::NoValue" }; });
  caught("xr-staging", "Fn::Select over a literal list", (t) => set(dist(t), "Comment", { "Fn::Select": [0, ["a", "b"]] }));
  caught("xr-production", "an intrinsic under Resources", (t) => { (t.Resources as J)["Fn::Transform"] = { Name: "AWS::Include", Parameters: { Location: "s3://b/x.yaml" } }; });
  caught("xr-production", "a Fn::If value", (t) => set(dist(t), "CacheBehaviors.0.AllowedMethods", ["GET", { "Fn::If": ["c", "HEAD", "PUT"] }]));
});
