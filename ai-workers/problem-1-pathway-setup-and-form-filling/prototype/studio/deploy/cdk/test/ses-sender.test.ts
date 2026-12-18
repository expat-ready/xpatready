// SES-SENDER (R1.1, Lead 46): the service's task sets PLATFORM_SES_SENDER, the address SES sends every email from (PF-24's
// loader refuses test or production without it, so staging's sign-up verify email never left). A domain stack sends as
// no-reply@<its domain> (the SES identity it verifies); with no domain (F3, edge) the deploy names the address verified by
// hand in SES ca-central-1 (PF-4bv) as `-c xr:sesSender=<address>` (never written in the repository: it is the founder's
// own), and the task may send only as that identity. Each rule: a pass on the real stacks and a fail on a broken copy.
// Synth only: no AWS account, key or network. Sample addresses only. Run: npm test.
import { WEB_ACL_CONTEXT } from "./fixtures/web-acl.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { allStacks, buildApp } from "../lib/app.ts";
import { bypassFindings, type SynthStack, type Template } from "../lib/checks.ts";
import { loaderSettings, noDomainFindings, senderFindings, taskDefinitions, taskSettingFindings } from "../lib/service-checks.ts";
import { DEFAULT_DOMAIN, NO_DOMAIN, SES_SENDER_PATTERN } from "../lib/service.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const SETTINGS = loaderSettings(readFileSync(join(HERE, "..", "..", "..", "api", "src", "platform", "config", "settings.ts"), "utf8"));
const ARN = "arn:aws:acm:ca-central-1:123456789012:certificate/0f1e2d3c-4b5a-6978-8a9b-0c1d2e3f4a5b";
const PL = "pl-38a64351";
const SENDER = "verified@sample.example";
const F3 = { "xr:domain": NO_DOMAIN, "xr:sesSender": SENDER, "xr:certArn": ARN };
const EDGE = { "xr:domain": NO_DOMAIN, "xr:sesSender": SENDER, "xr:edge": "cloudfront", "xr:cfPrefixList": PL, ...WEB_ACL_CONTEXT };
const tpl = (all: SynthStack[], name: string) => all.find((s) => s.name === name)!.template;
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));
type R = { Type: string; Properties?: { PolicyDocument: { Statement: Record<string, unknown>[] }; [k: string]: unknown } };
const of = (t: Template, type: string) => Object.entries(t.Resources ?? {}).filter(([, r]) => r.Type === type) as [string, R][];
const svcEnv = (t: Template) => (taskDefinitions(t).service![1].Properties!.ContainerDefinitions as { Environment: { Name: string; Value: unknown }[] }[])[0].Environment;
const senderOf = (t: Template) => svcEnv(t).find((e) => e.Name === "PLATFORM_SES_SENDER")?.Value;
const sesStatements = (t: Template) => of(t, "AWS::IAM::Policy").flatMap(([, p]) => p.Properties!.PolicyDocument.Statement).filter((st) => JSON.stringify(st.Action).includes('"ses:'));
const identity = (addr: string) => ({ "Fn::Join": ["", ["arn:", { Ref: "AWS::Partition" }, ":ses:ca-central-1:", { Ref: "AWS::AccountId" }, `:identity/${addr}`]] });

const domain = allStacks(buildApp().app), f3 = allStacks(buildApp({ context: F3 }).app), edge = allStacks(buildApp({ context: EDGE }).app);

test("SES-SENDER pass (no domain, F3): synth names the sender: staging's task sets PLATFORM_SES_SENDER to xr:sesSender and may send only as that identity", () => {
  const t = tpl(f3, "xr-staging");
  assert.equal(senderOf(t), SENDER);
  assert.deepEqual(sesStatements(t).map((st) => ({ a: st.Action, r: st.Resource })), [{ a: ["ses:SendEmail", "ses:SendRawEmail"], r: identity(SENDER) }]);
  assert.deepEqual([...senderFindings(t, NO_DOMAIN), ...noDomainFindings(t), ...taskSettingFindings(t, SETTINGS, "staging"), ...bypassFindings(f3)], []);
  // F3 is staging-only: production keeps its domain and its own sender, never the hand-verified address
  assert.equal(senderOf(tpl(f3, "xr-production")), `no-reply@${DEFAULT_DOMAIN}`);
});

test("SES-SENDER pass (edge): both stages have no domain, so both take xr:sesSender, each with its one send grant", () => {
  for (const name of ["xr-staging", "xr-production"]) {
    const t = tpl(edge, name);
    assert.equal(senderOf(t), SENDER, name);
    assert.deepEqual([...senderFindings(t, NO_DOMAIN), ...taskSettingFindings(t, SETTINGS, name === "xr-production" ? "production" : "staging")], [], name);
  }
  assert.deepEqual(bypassFindings(edge), []);
});

test("SES-SENDER pass (domain): each stage sends as no-reply@<its domain>, on the domain identity's grant (no address grant)", () => {
  for (const [name, d] of [["xr-staging", `staging.${DEFAULT_DOMAIN}`], ["xr-production", DEFAULT_DOMAIN]] as const) {
    const t = tpl(domain, name);
    assert.equal(senderOf(t), `no-reply@${d}`, name);
    assert.deepEqual(senderFindings(t, d), [], name);
    assert.ok(!JSON.stringify(sesStatements(t)).includes(":identity/no-reply@"), name);
  }
  const lab = allStacks(buildApp({ context: { "xr:domain": "lab.example.com", "xr:sesSender": "hello@staging.lab.example.com" } }).app);
  assert.equal(senderOf(tpl(lab, "xr-staging")), "hello@staging.lab.example.com");
  assert.equal(senderOf(tpl(lab, "xr-production")), "no-reply@lab.example.com");
});

test("SES-SENDER fail: no domain without xr:sesSender, a sender that is not one bare address, or one off the stack's domain stops synth in words", () => {
  assert.throws(() => buildApp({ context: { "xr:domain": NO_DOMAIN, "xr:certArn": ARN } }), /xr:domain=none needs -c xr:sesSender=<the email address verified in Amazon SES in ca-central-1>/);
  assert.throws(() => buildApp({ context: { "xr:domain": NO_DOMAIN, "xr:edge": "cloudfront", "xr:cfPrefixList": PL, ...WEB_ACL_CONTEXT } }), /xr:domain=none needs -c xr:sesSender/);
  for (const bad of ["Expat Ready <verified@sample.example>", "verified @sample.example", "verified@", "a@b@sample.example", 7])
    assert.throws(() => buildApp({ context: { ...F3, "xr:sesSender": bad } }), /xr:sesSender must be one bare email address/, String(bad));
  assert.throws(() => buildApp({ context: { "xr:sesSender": "someone@elsewhere.example" } }), /xr:sesSender must be an address @staging\.expatready\.com/);
});

test("SES-SENDER fail: the service checks catch a missing or twice-set sender, an off-domain one, and a widened, moved or mismatched send grant", () => {
  const nd = tpl(f3, "xr-staging"), dm = tpl(domain, "xr-staging"), d = `staging.${DEFAULT_DOMAIN}`;
  const gone = clone(nd); const e = svcEnv(gone); e.splice(e.findIndex((x) => x.Name === "PLATFORM_SES_SENDER"), 1);
  assert.ok(taskSettingFindings(gone, SETTINGS, "staging").includes("PLATFORM_SES_SENDER: required by PF-24's loader, not supplied"));
  assert.ok(senderFindings(gone, NO_DOMAIN).some((l) => l.startsWith("PLATFORM_SES_SENDER is set 0 times")));
  const twice = clone(dm); svcEnv(twice).push({ Name: "PLATFORM_SES_SENDER", Value: `other@${d}` });
  assert.ok(senderFindings(twice, d).some((l) => l.startsWith("PLATFORM_SES_SENDER is set 2 times")));
  const off = clone(dm); svcEnv(off).find((x) => x.Name === "PLATFORM_SES_SENDER")!.Value = "someone@elsewhere.example";
  assert.ok(senderFindings(off, d).some((l) => l.includes("is not an address @staging.expatready.com")));
  const named = clone(dm); svcEnv(named).find((x) => x.Name === "PLATFORM_SES_SENDER")!.Value = `Expat Ready <no-reply@${d}>`;
  assert.ok(senderFindings(named, d).some((l) => l.includes("not one bare email address")));
  const wide = clone(nd); sesStatements(wide)[0].Resource = "*";
  assert.ok(senderFindings(wide, NO_DOMAIN).some((l) => l.includes("not only the sender's identity")));
  assert.ok(bypassFindings([{ name: "xr-staging", region: "ca-central-1", template: wide }]).some((l) => l.includes("not a resource this stack defines")));
  const more = clone(nd); sesStatements(more)[0].Action = ["ses:SendEmail", "ses:SendRawEmail", "ses:DeleteEmailIdentity"];
  assert.ok(senderFindings(more, NO_DOMAIN).some((l) => l.includes("not exactly ses:SendEmail and ses:SendRawEmail")));
  const moved = clone(nd); svcEnv(moved).find((x) => x.Name === "PLATFORM_SES_SENDER")!.Value = "other@sample.example";
  assert.ok(senderFindings(moved, NO_DOMAIN).some((l) => l.includes("not only the sender's identity")), "the grant names another address than the task sends from");
  assert.ok(bypassFindings([{ name: "xr-staging", region: "ca-central-1", template: moved }]).some((l) => l.includes(":identity/verified@sample.example") && l.includes("not a resource this stack defines")));
  const second = clone(nd); of(second, "AWS::IAM::Policy")[0][1].Properties!.PolicyDocument.Statement.push({ Effect: "Allow", Action: "ses:SendEmail", Resource: identity(SENDER) });
  assert.ok(senderFindings(second, NO_DOMAIN).some((l) => l.startsWith("2 SES statements in no-domain mode")));
  const otherRole = clone(nd); const [pid, pol] = of(otherRole, "AWS::IAM::Policy").find(([, p]) => JSON.stringify(p.Properties!.PolicyDocument).includes('"ses:'))!;
  pol.Properties!.Roles = [{ Ref: "SomeOtherRole" }];
  assert.ok(senderFindings(otherRole, NO_DOMAIN).some((l) => l.startsWith(`${pid}: the SES grant is on ["SomeOtherRole"]`)));
});

// SIGNUP-NO-EMAIL (Lead 13, #7667): no-domain staging sent as the founder's own hand-verified address, so the sign-up
// email reached his own mailbox From himself through SES and never showed. xr:sesIdentity names the domain identity
// verified outside the stack, the sender is an address of it, and the grant covers that address and its own domain only.
const DOMAIN_ID = "staging.lab.sample.example", ALIGNED = `no-reply@${DOMAIN_ID}`;
const F3D = { ...F3, "xr:sesSender": ALIGNED, "xr:sesIdentity": DOMAIN_ID };
const f3d = allStacks(buildApp({ context: F3D }).app);

test("SIGNUP-NO-EMAIL pass (no domain, xr:sesIdentity): staging sends as an address of the verified domain identity, granted on that address and that domain only", () => {
  const t = tpl(f3d, "xr-staging");
  assert.equal(senderOf(t), ALIGNED);
  assert.deepEqual(sesStatements(t).map((st) => ({ a: st.Action, r: st.Resource })), [{ a: ["ses:SendEmail", "ses:SendRawEmail"], r: [identity(ALIGNED), identity(DOMAIN_ID)] }]);
  assert.deepEqual([...senderFindings(t, NO_DOMAIN), ...noDomainFindings(t), ...taskSettingFindings(t, SETTINGS, "staging"), ...bypassFindings(f3d)], []);
  assert.equal(senderOf(tpl(f3d, "xr-production")), `no-reply@${DEFAULT_DOMAIN}`, "production on its domain is untouched");
  // edge mode takes it the same way
  const e = allStacks(buildApp({ context: { ...EDGE, "xr:sesSender": ALIGNED, "xr:sesIdentity": DOMAIN_ID } }).app);
  for (const name of ["xr-staging", "xr-production"]) assert.deepEqual(senderFindings(tpl(e, name), NO_DOMAIN), [], name);
  assert.deepEqual(bypassFindings(e), []);
});

test("SIGNUP-NO-EMAIL fail: xr:sesIdentity with a domain, off-shape, or not the sender's domain stops synth in words; the checks catch a grant on another domain", () => {
  assert.throws(() => buildApp({ context: { "xr:sesIdentity": `staging.${DEFAULT_DOMAIN}` } }), /xr:sesIdentity is only for xr:domain=none/);
  for (const bad of ["Staging.Sample.Example", "*.sample.example", "sample", 7])
    assert.throws(() => buildApp({ context: { ...F3D, "xr:sesIdentity": bad } }), /xr:sesIdentity must be one lower-case domain name/, String(bad));
  assert.throws(() => buildApp({ context: { ...F3, "xr:sesIdentity": DOMAIN_ID } }), /xr:sesSender must be an address @staging\.lab\.sample\.example when xr:sesIdentity/);
  const nd = tpl(f3d, "xr-staging");
  const other = clone(nd); sesStatements(other)[0].Resource = [identity(ALIGNED), identity("elsewhere.example")];
  assert.ok(senderFindings(other, NO_DOMAIN).some((l) => l.includes("not only the sender's identity")));
  assert.ok(bypassFindings([{ name: "xr-staging", region: "ca-central-1", template: other }]).some((l) => l.includes("not a resource this stack defines")));
  const parent = clone(nd); sesStatements(parent)[0].Resource = [identity(ALIGNED), identity("sample.example")];
  assert.ok(senderFindings(parent, NO_DOMAIN).some((l) => l.includes("not only the sender's identity")), "a parent domain is another identity");
});

test("SES-SENDER: synth's sender rule is the app loader's (review n2: the two copies of the pattern never drift)", () => {
  const src = readFileSync(join(HERE, "..", "..", "..", "api", "src", "platform", "config", "settings.ts"), "utf8");
  const m = /export const SES_SENDER_PATTERN = (\/.*\/);\n/.exec(src);
  assert.ok(m, "settings.ts exports SES_SENDER_PATTERN on one line");
  assert.equal(m![1], String(SES_SENDER_PATTERN));
});
