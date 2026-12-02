// PF-8cf part 1 (R1.1; A556, A565): edge mode, CloudFront in front of the load balancer, the app at the distribution's own
// AWS address. Each rule of the row with a pass on the real edge templates and a fail on a planted broken copy, so no
// check is blind. Synth only: no AWS account, key or network. Run: npm test.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Stack } from "aws-cdk-lib";
import { allStacks, buildApp } from "../lib/app.ts";
import { REGION_ALLOW, availabilityFindings, backupFindings, bucketFindings, bypassFindings, edgeLogBuckets, regionFindings, resourcePolicyFindings, typeFindings, vaultFindings, type Template } from "../lib/checks.ts";
import { DISTRIBUTION_ID } from "../lib/edge.ts";
import { alarmFindings, retentionFindings } from "../lib/observability.ts";
import { AppService, NO_DOMAIN } from "../lib/service.ts";
import { edgeFindings, exposureFindings, filesTaskFindings, imageFindings, listenerFindings, loaderSettings, logFindings, noDomainFindings, roleFindings, secretReadFindings, signInTaskFindings, spreadFindings, taskDefinitions, taskSettingFindings } from "../lib/service-checks.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const SETTINGS = loaderSettings(readFileSync(join(HERE, "..", "..", "..", "api", "src", "platform", "config", "settings.ts"), "utf8"));
const PL = "pl-38a64351";
const ARN = "arn:aws:acm:ca-central-1:123456789012:certificate/0f1e2d3c-4b5a-6978-8a9b-0c1d2e3f4a5b";
const EDGE_CONTEXT = { "xr:domain": NO_DOMAIN, "xr:edge": "cloudfront", "xr:cfPrefixList": PL };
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
test("PF-8cf: the region, bypass, resource-policy, type and vault guards pass on the whole edge app (every stack)", () =>
  assert.deepEqual([...regionFindings(edge, REGION_ALLOW), ...bypassFindings(edge), ...resourcePolicyFindings(edge), ...typeFindings(edge), ...vaultFindings(edge)], []));

test("PF-8cf fail: edgeFindings fails a domain stack and an F3 (self-signed) stack; the F3 and listener checks fail an edge stack", () => {
  const domainStaging = allStacks(buildApp().app).find((s) => s.name === "xr-staging")!.template;
  const f3 = allStacks(buildApp({ context: { "xr:domain": NO_DOMAIN, "xr:certArn": ARN } }).app).find((s) => s.name === "xr-staging")!.template;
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

test("PF-8cf fail, viewer: allow-all, PriceClass_All (cost), a custom error answer, an alias, a geo restriction, a WAF, another logical id", () => {
  caught("xr-production", "not redirect-to-https", (t) => set(dist(t), "DefaultCacheBehavior.ViewerProtocolPolicy", "allow-all"));
  caught("xr-production", "not redirect-to-https", (t) => set(dist(t), "CacheBehaviors.0.ViewerProtocolPolicy", "allow-all"));
  caught("xr-production", "not PriceClass_100", (t) => { dist(t).PriceClass = "PriceClass_All"; });
  caught("xr-production", "custom error answers", (t) => { dist(t).CustomErrorResponses = [{ ErrorCode: 404, ResponseCode: 200, ResponsePagePath: "/index.html" }]; });
  caught("xr-staging", "alternate domains", (t) => { dist(t).Aliases = ["app.example.com"]; });
  caught("xr-staging", "not CloudFront's default", (t) => { dist(t).ViewerCertificate = { AcmCertificateArn: "arn:aws:acm:us-east-1:123456789012:certificate/x", SslSupportMethod: "sni-only" }; });
  caught("xr-production", "a geo restriction", (t) => { dist(t).Restrictions = { GeoRestriction: { RestrictionType: "whitelist", Locations: ["CA"] } }; });
  caught("xr-production", "WebACLId is set", (t) => { dist(t).WebACLId = "arn:aws:wafv2:us-east-1:123456789012:global/webacl/x/y"; });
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
  assert.throws(() => buildApp({ context: { "xr:edge": "cloudfront", "xr:cfPrefixList": PL } }), /xr:edge=cloudfront is for xr:domain=none only/);
  assert.throws(() => buildApp({ context: { "xr:domain": "example.org", "xr:edge": "cloudfront", "xr:cfPrefixList": PL } }), /xr:edge=cloudfront is for xr:domain=none only/);
  for (const bad of [undefined, "", "pl-123", "pl-38A64351", "sg-38a64351", ` ${PL}`, `${PL}x`, "pl-0123456789abcdef01"]) assert.throws(() => edgeApp({ "xr:cfPrefixList": bad }), /xr:edge=cloudfront needs -c xr:cfPrefixList/, String(bad));
  assert.throws(() => buildApp({ context: { "xr:domain": NO_DOMAIN, "xr:certArn": ARN, "xr:cfPrefixList": PL } }), /xr:cfPrefixList is for xr:edge=cloudfront only/);
  for (const bad of ["CloudFront", "cdn", "none", ""]) assert.throws(() => edgeApp({ "xr:edge": bad }), /xr:edge must be cloudfront/, bad);
});

test("PF-8cf modes: the task's PLATFORM_ADDRESS_SUFFIX is the distribution's DomainName and the distribution's logical id is the fixed one", () => {
  for (const s of homes) {
    assert.ok(s.template.Resources![DISTRIBUTION_ID], s.name);
    assert.deepEqual(svcEnv(s.template).find((e) => e.Name === "PLATFORM_ADDRESS_SUFFIX")!.Value, { "Fn::GetAtt": [DISTRIBUTION_ID, "DomainName"] }, s.name);
  }
});

// --- nothing else moves: the domain-mode and F3 templates hash exactly as on main 1bf66ab66 / ea7fa8297 (before this row)
const sha = (t: Template) => createHash("sha256").update(JSON.stringify(t)).digest("hex");
const BEFORE = {
  domain: { "xr-staging-copy": "a2e50d99163cc6fdc94b58606dcfcd48d0b32e0bfea2a3233229269dbea01f74", "xr-production-copy": "312760d08969b7f527e0d2a47f54e7d70a079f6b0316eb15e4428e44c204106b",
    "xr-staging": "4032f4b1d3e716897214b826c5f614873a0396356a5deb8b196c6435eab70b03", "xr-production": "97b529c84b404de5ca51b291fdceae2b6ea683290fac6ee3ff868f0f50eb45f5" },
  f3: { "xr-staging": "0407bfa05173906efaed453619acc9089f3512f74233eb0774f8235d264da9bc", "xr-production": "97b529c84b404de5ca51b291fdceae2b6ea683290fac6ee3ff868f0f50eb45f5" },
};
test("PF-8cf nothing else moves: the four domain-mode templates and F3's staging and production hash identical to before this row", () => {
  for (const s of allStacks(buildApp().app)) assert.equal(sha(s.template), BEFORE.domain[s.name as keyof typeof BEFORE.domain], s.name);
  const f3 = allStacks(buildApp({ context: { "xr:domain": NO_DOMAIN, "xr:certArn": ARN } }).app);
  for (const [name, h] of Object.entries(BEFORE.f3)) assert.equal(sha(f3.find((s) => s.name === name)!.template), h, name);
  // and the hash would see a change (a guard that the comparison is not blind)
  const t = clone(allStacks(buildApp().app).find((s) => s.name === "xr-staging")!.template); t.Resources!.X = { Type: "AWS::SNS::Topic" };
  assert.notEqual(sha(t), BEFORE.domain["xr-staging"]);
});
