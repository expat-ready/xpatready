// PF-8pu (R1.1, R1.5): the stack sets STUDIO_PUBLIC_URL on the studio container, so staging and production can send staff
// invitation and set-password links (api/src/platform/identity/session/links.ts refuses them without an https one outside a
// local copy). Domain mode: https://app.<the stack's domain>; edge mode: https://<the distribution's name>; no-domain F3:
// https://<the load balancer's name>. Each a pass on the real synth and a fail on a planted http:// or missing value.
// Synth only: no AWS account, key or network. Run: npm test.
import { WEB_ACL_CONTEXT, sampleWebAclArn } from "./fixtures/web-acl.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { allStacks, buildApp } from "../lib/app.ts";
import { DISTRIBUTION_ID } from "../lib/edge.ts";
import { DEFAULT_DOMAIN, NO_DOMAIN } from "../lib/service.ts";
import { taskDefinitions, type Template } from "../lib/service-checks.ts";

const PL = "pl-38a64351";
const ARN = "arn:aws:acm:ca-central-1:123456789012:certificate/0f1e2d3c-4b5a-6978-8a9b-0c1d2e3f4a5b";
const SENDER = "verified@sample.example";
type C = { Name: string; Environment?: { Name: string; Value: unknown }[] };
const clone = (t: Template): Template => JSON.parse(JSON.stringify(t));
const svc = (t: Template) => (taskDefinitions(t).service![1].Properties!.ContainerDefinitions as C[])[0];
const stack = (ctx: Record<string, unknown>, name: string) => allStacks(buildApp({ context: ctx }).app).find((s) => s.name === name)!.template;
const idOf = (t: Template, type: string) => { const ids = Object.entries(t.Resources ?? {}).filter(([, r]) => r.Type === type).map(([id]) => id); assert.equal(ids.length, 1, type); return ids[0]; };

/** What is wrong with the service container's STUDIO_PUBLIC_URL, against the value it must hold (a string or a CloudFormation expression). */
function publicUrlFindings(t: Template, want: unknown): string[] {
  const env = svc(t).Environment ?? [], hits = env.filter((e) => e.Name === "STUDIO_PUBLIC_URL");
  if (hits.length !== 1) return [`STUDIO_PUBLIC_URL is set ${hits.length} times in the studio container, not once`];
  const v = hits[0].Value, out: string[] = [];
  const text = JSON.stringify(v);
  if (!/^"https:\/\/|^\{"Fn::Join":\["",\["https:\/\/",/.test(text)) out.push(`STUDIO_PUBLIC_URL ${text} does not start with https://`);
  if (text !== JSON.stringify(want)) out.push(`STUDIO_PUBLIC_URL is ${text}, not ${JSON.stringify(want)}`);
  return out;
}
const join = (ref: unknown) => ({ "Fn::Join": ["", ["https://", ref]] });

const cases: { mode: string; t: Template; want: (t: Template) => unknown }[] = [
  { mode: "domain, staging (xr:domain=lab.expatready.com)", t: stack({ "xr:domain": "lab.expatready.com" }, "xr-staging"), want: () => "https://app.staging.lab.expatready.com" },
  { mode: "domain, production (default)", t: stack({}, "xr-production"), want: () => `https://app.${DEFAULT_DOMAIN}` },
  { mode: "domain, staging (default)", t: stack({}, "xr-staging"), want: () => `https://app.staging.${DEFAULT_DOMAIN}` },
  { mode: "edge, staging", t: stack({ "xr:domain": NO_DOMAIN, "xr:sesSender": SENDER, "xr:edge": "cloudfront", "xr:cfPrefixList": PL, ...WEB_ACL_CONTEXT }, "xr-staging"), want: () => join({ "Fn::GetAtt": [DISTRIBUTION_ID, "DomainName"] }) },
  { mode: "edge, production", t: stack({ "xr:domain": NO_DOMAIN, "xr:sesSender": SENDER, "xr:edge": "cloudfront", "xr:cfPrefixList": PL, ...WEB_ACL_CONTEXT }, "xr-production"), want: () => join({ "Fn::GetAtt": [DISTRIBUTION_ID, "DomainName"] }) },
  { mode: "no-domain F3, staging", t: stack({ "xr:domain": NO_DOMAIN, "xr:sesSender": SENDER, "xr:certArn": ARN }, "xr-staging"), want: (t) => join({ "Fn::GetAtt": [idOf(t, "AWS::ElasticLoadBalancingV2::LoadBalancer"), "DNSName"] }) },
];

for (const c of cases) {
  test(`PF-8pu pass (${c.mode}): the studio container's STUDIO_PUBLIC_URL is the https address that serves it`, () => assert.deepEqual(publicUrlFindings(c.t, c.want(c.t)), []));
  test(`PF-8pu fail (${c.mode}): a planted http:// value, a missing one or a second one is caught`, () => {
    const http = clone(c.t); for (const e of svc(http).Environment!) if (e.Name === "STUDIO_PUBLIC_URL") e.Value = JSON.parse(JSON.stringify(e.Value).replace("https://", "http://"));
    assert.ok(publicUrlFindings(http, c.want(c.t)).some((l) => l.includes("does not start with https://")));
    const gone = clone(c.t); svc(gone).Environment = svc(gone).Environment!.filter((e) => e.Name !== "STUDIO_PUBLIC_URL");
    assert.deepEqual(publicUrlFindings(gone, c.want(c.t)), ["STUDIO_PUBLIC_URL is set 0 times in the studio container, not once"]);
    const twice = clone(c.t); svc(twice).Environment!.push({ Name: "STUDIO_PUBLIC_URL", Value: "https://elsewhere.example" });
    assert.ok(publicUrlFindings(twice, c.want(c.t))[0].includes("2 times"));
  });
}

test("PF-8pu: the migration task is not given STUDIO_PUBLIC_URL (only the service task sends links; tools/first-owner.ts runs on it)", () => {
  for (const c of cases) for (const [id, r] of Object.entries(c.t.Resources ?? {})) if (r.Type === "AWS::ECS::TaskDefinition" && id !== taskDefinitions(c.t).service![0])
    for (const k of r.Properties!.ContainerDefinitions as C[]) assert.ok(!(k.Environment ?? []).some((e) => e.Name === "STUDIO_PUBLIC_URL"), `${c.mode} ${id}`);
});
