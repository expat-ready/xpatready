// PF-8s part 2 (R1.15): the secrets judge (lib/secrets-proof.ts) and the live check (bin/secrets-live-check.ts), each
// rule with a pass and a fail on recorded readings (test/fixtures/secrets-proof/, names only) and secret values made per
// run; every FAIL text is checked to hold none of them. No network, no AWS key, no account: the `aws` runner and the
// layer download are fakes. Run: npm test.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { WITHHELD, judge, needles, s1, s2, s3, s4, s5, s6, s7, s8, type Readings, type SecretValue } from "../lib/secrets-proof.ts";
import { liveCheck, type Deps } from "../bin/secrets-live-check.ts";

const HERE = import.meta.dirname, STUDIO = join(HERE, "..", "..", "..");
const LOADER = readFileSync(join(STUDIO, "api", "src", "platform", "config", "settings.ts"), "utf8");
const FIX = JSON.parse(readFileSync(join(HERE, "fixtures", "secrets-proof", "staging-running.json"), "utf8"));
const rnd = (n = 24) => randomBytes(n).toString("base64url");
const ARN = (name: string) => `arn:aws:secretsmanager:ca-central-1:111122223333:secret:xr/staging/${name}-Ab12Cd`;
const KEY = "arn:aws:kms:ca-central-1:111122223333:key/0b1c2d3e-0000-4000-8000-000000000001";
const logs = (o: { taskId: string }, ...m: string[]) => m.map((message) => ({ logStreamName: `migrate/migrate/${o.taskId}`, message }));

/** A passing staging reading and its secret values, made fresh. */
function world(): { r: Readings; values: SecretValue[]; image: Buffer; config: Buffer } {
  const fix = structuredClone(FIX), c = fix.taskDefinition.containerDefinitions[0];
  const imported = new Set(c.secrets.filter((s: { imported?: boolean }) => s.imported).map((s: { name: string }) => s.name));
  c.secrets = c.secrets.map((s: { name: string; secret?: string }) => ({ name: s.name, valueFrom: imported.has(s.name) ? ARN(s.name).slice(0, -7) : ARN(s.secret ?? s.name) }));
  const plain = new Map<string, string>([["DATABASE_URL", `postgresql://owner:${rnd()}@db.internal:5432/xr`], ["APP_DATABASE_URL", `postgresql://app:${rnd()}@db.internal:5432/xr`],
    ["PLATFORM_SECRET_BOX_KEYS", `1:${randomBytes(32).toString("base64")},2:${randomBytes(32).toString("base64")}`]]);
  for (const n of ["PLATFORM_STRIPE_SECRET_KEY", "PLATFORM_STRIPE_WEBHOOK_SECRET", "PLATFORM_BOLDSIGN_API_KEY", "PLATFORM_ZOOM_CLIENT_SECRET", "PLATFORM_ZOOM_WEBHOOK_SECRET_TOKEN", "PLATFORM_GOOGLE_CLIENT_SECRET", "PLATFORM_FILES_LINK_KEY"]) plain.set(n, rnd());
  const values = [...plain].map(([name, v]) => ({ name, reveal: () => v }));
  const image = gzipSync(Buffer.from("app/node_modules/x/index.js\0module.exports = 1;\n")), config = Buffer.from(JSON.stringify({ config: { Env: ["NODE_ENV=production"], Cmd: ["node", "start.mjs"] }, history: [{ created_by: "RUN npm ci" }] }));
  const digest = `sha256:${createHash("sha256").update(image).digest("hex")}`;
  c.image = c.image.replace("sha256:IMAGE", digest);
  const refusal = { taskId: "aaaa1111", exitCode: 1, events: [] as Readings["refusal"]["events"] }, sealed = { taskId: "bbbb2222", exitCode: 0, events: [] as Readings["refusal"]["events"] };
  refusal.events = logs(refusal, "The app cannot start (PLATFORM_ENVIRONMENT=test).", "Missing required settings: PLATFORM_STRIPE_SECRET_KEY, PLATFORM_BOLDSIGN_API_KEY.");
  sealed.events = logs(sealed, JSON.stringify({ report: "sealed-store", stores: [{ store: "msg_mailbox.credential", rows: 2, sb1: { "2": 2 }, fake1: 0, other: 0, empty: 0, otherRows: [] }] }));
  const nameOf = (a: string) => /secret:(xr\/staging\/[A-Z0-9_]+)/.exec(a)![1]!, full = (a: string) => (a.endsWith("-Ab12Cd") ? a : `${a}-Ab12Cd`);
  const stackSecrets = c.secrets.map((s: { valueFrom: string }) => nameOf(s.valueFrom));
  const r: Readings = { stage: "staging", account: fix.account, loader: LOADER, service: fix.service, taskDefinition: fix.taskDefinition,
    secrets: c.secrets.map((s: { valueFrom: string }) => ({ ARN: full(s.valueFrom), Name: nameOf(s.valueFrom), KmsKeyId: KEY })),
    key: { Arn: KEY, KeyId: KEY.split("/")[1]!, KeyManager: "CUSTOMER", rotation: true },
    roles: { execution: [{ Effect: "Allow", Action: ["secretsmanager:GetSecretValue", "secretsmanager:DescribeSecret"], Resource: c.secrets.map((s: { valueFrom: string }) => (s.valueFrom.endsWith("-Ab12Cd") ? s.valueFrom : `${s.valueFrom}-??????`)) }, { Effect: "Allow", Action: "ecr:BatchGetImage", Resource: "*" }],
      task: [{ Effect: "Allow", Action: ["s3:GetObject"], Resource: "arn:aws:s3:::files/*/*" }] },
    image: { digest, config: JSON.parse(config.toString()), layers: [{ digest, bytes: image }] },
    logs: { events: [{ logStreamName: "studio/studio/cccc", message: "GET /health 200" }], bytes: 15, capped: false, days: 14, capBytes: 200 * 1048576 },
    refusal, sealed, secretNames: [...stackSecrets], stackSecrets };
  return { r, values, image, config };
}
const v = (values: SecretValue[], n: string) => values.find((x) => x.name === n)!.reveal();
const svc = (r: Readings) => r.taskDefinition.containerDefinitions[0]!;
/** Every line is a FAIL of `rule` naming `word`, and no line holds any value or any form of one. */
function fails(lines: string[], rule: string, word: string, values: SecretValue[]) {
  assert.ok(lines.some((l) => l.startsWith(`FAIL ${rule}`) && l.includes(word)), `expected a FAIL ${rule} naming ${word}: ${lines.join(" | ")}`);
  for (const n of needles(values)) assert.ok(!lines.join("\n").includes(n.text), `a line repeats the value of ${n.name}`);
}
const passes = (lines: string[]) => assert.ok(lines.length > 0 && lines.every((l) => l.startsWith("PASS")), lines.join(" | "));

test("PF-8s pass: the recorded staging service passes every rule (S1-S8)", () => { const { r, values } = world(); const j = judge(r, values); assert.ok(j.ok, j.lines.join("\n")); assert.equal(j.lines.length, 8); });

test("S1 fail: a secret in environment, missing, under another prefix, a value or a credential in environment, a stray secret, a stale revision", () => {
  const cases: [string, (r: Readings, values: SecretValue[]) => void][] = [
    ["PLATFORM_ZOOM_CLIENT_SECRET", (r) => svc(r).environment!.push({ name: "PLATFORM_ZOOM_CLIENT_SECRET", value: "x" })],
    ["PLATFORM_BOLDSIGN_API_KEY", (r) => { svc(r).secrets = svc(r).secrets!.filter((s) => s.name !== "PLATFORM_BOLDSIGN_API_KEY"); }],
    ["PLATFORM_STRIPE_SECRET_KEY", (r) => { svc(r).secrets!.find((s) => s.name === "PLATFORM_STRIPE_SECRET_KEY")!.valueFrom = ARN("x").replace("xr/staging/x", "expatready/staging/PLATFORM_STRIPE_SECRET_KEY"); }],
    ["PLATFORM_EXTRA", (r, values) => svc(r).environment!.push({ name: "PLATFORM_EXTRA", value: v(values, "PLATFORM_STRIPE_WEBHOOK_SECRET") })],
    ["PLATFORM_EXTRA", (r) => svc(r).environment!.push({ name: "PLATFORM_EXTRA", value: "sk_" + "test_" + rnd() })],
    ["ANTHROPIC_API_KEY", (r) => svc(r).secrets!.push({ name: "ANTHROPIC_API_KEY", valueFrom: ARN("ANTHROPIC_API_KEY") })],
    ["sidecar: ANTHROPIC_API_KEY", (r) => r.taskDefinition.containerDefinitions.push({ name: "sidecar", secrets: [{ name: "ANTHROPIC_API_KEY", valueFrom: ARN("ANTHROPIC_API_KEY") }] })],
    ["not the one the service runs", (r) => { r.service.taskDefinition = r.service.taskDefinition.replace(":7", ":8"); }],
    ["deployment", (r) => r.service.deployments.push({ status: "ACTIVE", taskDefinition: "old" })],
  ];
  for (const [word, plant] of cases) { const { r, values } = world(); passes(s1(r, values)); plant(r, values); fails(s1(r, values), "S1", word, values); }
});

test("S2 fail (and the alias form passes): another key, key rotation off, a rotation Lambda, minimum 50%, no rollback", () => {
  const cases: [string, (r: Readings) => void][] = [
    ["not the stage key", (r) => { r.secrets[0]!.KmsKeyId = "alias/aws/secretsmanager"; }], ["rotation off", (r) => { r.key.rotation = false; }],
    ["rotation attached", (r) => { r.secrets[2]!.RotationLambdaARN = "arn:aws:lambda:ca-central-1:111122223333:function:rot"; }],
    ["minimum 50%", (r) => { r.service.deploymentConfiguration!.minimumHealthyPercent = 50; }], ["rollback", (r) => { r.service.deploymentConfiguration!.deploymentCircuitBreaker!.rollback = false; }],
  ];
  for (const [word, plant] of cases) { const { r, values } = world(); passes(s2(r)); plant(r); fails(s2(r), "S2", word, values); }
  const { r } = world(); r.secrets[0]!.KmsKeyId = "alias/xr-staging-data"; r.secrets[1]!.KmsKeyId = "arn:aws:kms:ca-central-1:111122223333:alias/xr-staging-data"; passes(s2(r)); // the alias form describe-secret may keep
  r.secrets[2]!.KmsKeyId = "alias/xr-production-data"; assert.match(s2(r).join(), /FAIL S2: xr\/staging\/\S+ is encrypted with alias\/xr-production-data/);
});

test("S3 fail: secretsmanager:* on *, an extra ARN, a missing ARN, NotResource, any secret grant on the task role", () => {
  const cases: [string, (r: Readings) => void][] = [
    ["may read *", (r) => r.roles.execution.push({ Effect: "Allow", Action: "secretsmanager:*", Resource: "*" })],
    ["xr/staging/OTHER", (r) => r.roles.execution.push({ Effect: "Allow", Action: "secretsmanager:GetSecretValue", Resource: ARN("OTHER") })],
    ["may not read xr/staging/PLATFORM_FILES_LINK_KEY", (r) => { const st = r.roles.execution[0]!; st.Resource = (st.Resource as string[]).filter((a) => !a.includes("FILES_LINK")); }],
    ["NotResource", (r) => r.roles.execution.push({ Effect: "Allow", Action: "secretsmanager:Get*", NotResource: ARN("x") })],
    ["task role", (r) => r.roles.task.push({ Effect: "Allow", Action: "*", Resource: ARN("PLATFORM_STRIPE_SECRET_KEY") })],
    ["task role", (r) => r.roles.task.push({ Effect: "Allow", Action: "secretsmanager:BatchGetSecretValue", Resource: "*" })],
    ["has a resource policy", (r) => { r.secrets[3]!.ResourcePolicy = JSON.stringify({ Statement: [{ Effect: "Allow", Principal: "*", Action: "secretsmanager:GetSecretValue" }] }); }],
  ];
  for (const [word, plant] of cases) { const { r, values } = world(); passes(s3(r)); plant(r); fails(s3(r), "S3", word, values); }
  const { r } = world(); r.roles.execution[0]!.Resource = (r.roles.execution[0]!.Resource as string[]).map((a) => a.replace(/-Ab12Cd$/, "-??????")); passes(s3(r)); // CDK's imported form
});

test("S4 fail: a value in a layer (plain, base64 inside a longer run, a URL password), in Env, in history; a credential in Env; another image", () => {
  const layer = (s: string) => gzipSync(Buffer.from(`app/.env\0${s}\n`));
  const cases: [string, (r: Readings, values: SecretValue[]) => void][] = [
    ["holds the value of PLATFORM_ZOOM_CLIENT_SECRET", (r, x) => r.image.layers.push({ digest: "sha256:l2", bytes: layer(`TOKEN=${v(x, "PLATFORM_ZOOM_CLIENT_SECRET")}`) })],
    ["layer sha256:l3", (r, x) => r.image.layers.push({ digest: "sha256:l3", bytes: layer(Buffer.from(`x:${v(x, "PLATFORM_FILES_LINK_KEY")}:z`).toString("base64")) })],
    ["layer sha256:l5 holds the value of DATABASE_URL", (r, x) => r.image.layers.push({ digest: "sha256:l5", bytes: layer((Buffer.from(`export DATABASE_URL=${v(x, "DATABASE_URL")}\n`).toString("base64").match(/.{1,76}/g) ?? []).join("\n")) })],
    ["DATABASE_URL", (r, x) => r.image.layers.push({ digest: "sha256:l4", bytes: layer(`pw=${new URL(v(x, "DATABASE_URL")).password}`) })],
    ["(an entry that is not NAME=value)", (r, x) => r.image.config.config!.Env!.push(`${v(x, "PLATFORM_BOLDSIGN_API_KEY")}x`)],
    ["Env LEAK", (r, x) => r.image.config.config!.Env!.push(`LEAK=${v(x, "PLATFORM_BOLDSIGN_API_KEY")}`)],
    ["history step 2", (r, x) => r.image.config.history!.push({ created_by: `RUN echo ${v(x, "PLATFORM_SECRET_BOX_KEYS").split(",")[1]!.slice(2)}` })],
    ["looks like a credential", (r) => r.image.config.config!.Env!.push("KEY=whsec_" + rnd())],
    ["not the one the service runs", (r) => { r.image.digest = "sha256:" + "0".repeat(64); }],
  ];
  for (const [word, plant] of cases) { const { r, values } = world(); passes(s4(r, values)); plant(r, values); fails(s4(r, values), "S4", word, values); }
});

test("S5 fail: a value in a log event (whole, or split across two events of a stream); the 200 MB cap reached is not a pass", () => {
  const cases: [string, (r: Readings, values: SecretValue[]) => void][] = [
    ["studio/studio/dddd holds the value of PLATFORM_STRIPE_SECRET_KEY", (r, x) => r.logs.events.push({ logStreamName: "studio/studio/dddd", message: `error: bad key ${v(x, "PLATFORM_STRIPE_SECRET_KEY")}` })],
    ["studio/studio/eeee", (r, x) => { const s = v(x, "APP_DATABASE_URL"); r.logs.events.push({ logStreamName: "studio/studio/eeee", message: s.slice(0, 20) }, { logStreamName: "studio/studio/eeee", message: s.slice(20) }); }],
    ["cap was reached", (r) => { r.logs.capped = true; }],
    ["studio/studio/ffff holds the value of PLATFORM_SECRET_BOX_KEYS", (r, x) => r.logs.events.push(...(Buffer.from(v(x, "PLATFORM_SECRET_BOX_KEYS")).toString("base64").match(/.{1,76}/g) ?? []).map((m) => ({ logStreamName: "studio/studio/ffff", message: m })))],
  ];
  for (const [word, plant] of cases) { const { r, values } = world(); passes(s5(r, values)); plant(r, values); fails(s5(r, values), "S5", word, values); }
});

test("S6 fail: exit 0, a line naming no secret setting, another crash, a value in the refusal, a refusal from an earlier task's stream", () => {
  const cases: [string, (r: Readings, values: SecretValue[]) => void][] = [
    ["exited 0", (r) => { r.refusal.exitCode = 0; }],
    ["naming a secret setting", (r) => { r.refusal.events = logs(r.refusal, "The app cannot start (PLATFORM_ENVIRONMENT=test).", "Missing required setting: PLATFORM_SES_REGION."); }],
    ["naming a secret setting", (r) => { r.refusal.events = logs(r.refusal, "TypeError: cannot read properties of undefined"); }],
    ["holds the value of PLATFORM_SECRET_BOX_KEYS", (r, x) => r.refusal.events.push(...logs(r.refusal, `keys=${v(x, "PLATFORM_SECRET_BOX_KEYS")}`))],
    ["not task aaaa1111", (r) => { r.refusal.events = r.refusal.events.map((e) => ({ ...e, logStreamName: "migrate/migrate/older0" })); }],
  ];
  for (const [word, plant] of cases) { const { r, values } = world(); passes(s6(r, values)); plant(r, values); fails(s6(r, values), "S6", word, values); }
});

test("S7: fake1 1, a version not in the ring, an unsealed value, a failed report fail; zero rows says so, never a bare PASS", () => {
  const report = (r: Readings, s: object) => { r.sealed.events = logs(r.sealed, JSON.stringify({ report: "sealed-store", stores: [{ store: "msg_mailbox.credential", rows: 1, sb1: {}, fake1: 0, other: 0, empty: 0, otherRows: [], ...s }] })); };
  const cases: [string, (r: Readings, values: SecretValue[]) => void][] = [
    ["fake1", (r) => report(r, { fake1: 1 })], ["key version 3", (r) => report(r, { sb1: { "3": 1 } })], ["not sealed (rows 42)", (r) => report(r, { other: 1, otherRows: ["42"] })],
    ["the report failed (28P01)", (r) => { r.sealed.events = logs(r.sealed, JSON.stringify({ report: "sealed-store", error: "the read failed (28P01)" })); r.sealed.exitCode = 2; }],
    ["report's log holds the value of APP_DATABASE_URL", (r, x) => r.sealed.events.push(...logs(r.sealed, `connecting to ${v(x, "APP_DATABASE_URL")}`))],
  ];
  for (const [word, plant] of cases) { const { r, values } = world(); passes(s7(r, values)); plant(r, values); fails(s7(r, values), "S7", word, values); }
  const { r, values } = world(); report(r, { rows: 0 });
  assert.deepEqual(s7(r, values), ["PASS S7: no sealed value stored yet (0 rows in 1 stores)"]);
});

test("S8 fail: a leftover expatready/staging/* secret outside the stack's set", () => {
  const { r, values } = world(); passes(s8(r)); r.secretNames.push("expatready/staging/PLATFORM_STRIPE_SECRET_KEY", "xr/production/OTHER_STAGE");
  fails(s8(r), "S8", "expatready/staging/PLATFORM_STRIPE_SECRET_KEY", values); assert.equal(s8(r).length, 1);
});

test("no value out: a judge rule that echoes a value gives only 'output withheld'; a value under 8 characters fails", () => {
  const { r, values } = world();
  const echo = (_r: Readings, x: SecretValue[]) => [`FAIL bug: ${Buffer.from(v(x, "PLATFORM_ZOOM_CLIENT_SECRET")).toString("base64")}`];
  assert.deepEqual(judge(r, values, [echo]), { ok: false, lines: [WITHHELD] });
  fails(judge(r, [...values, { name: "PLATFORM_SHORT", reveal: () => "abc" }]).lines, "values", "PLATFORM_SHORT", values);
});

/** The live check on a fake `aws`: answers from the passing world, every call's arguments kept. */
function fakeAws(over: (args: string[]) => unknown = () => undefined) {
  const { r, values, image, config } = world(), calls: string[][] = [], written: [string, string][] = [];
  const cfg = `sha256:${createHash("sha256").update(config).digest("hex")}`, blobs = new Map([[`u/${cfg}`, config], [`u/${r.image.digest}`, image]]);
  const td = r.taskDefinition, mig = "arn:aws:ecs:ca-central-1:111122223333:task-definition/xrstagingMigrate:4";
  const answer = (a: string[]): unknown => {
    const k = `${a[0]} ${a[1]}`, at = (f: string) => a[a.indexOf(f) + 1]!;
    if (k === "sts get-caller-identity") return { Account: r.account };
    if (k === "cloudformation list-stack-resources") return { StackResourceSummaries: [...Array.from({ length: 110 }, (_, i) => ({ LogicalResourceId: `Other${i}`, ResourceType: "AWS::EC2::Route", PhysicalResourceId: `r-${i}` })),
      { LogicalResourceId: "AppCluster68CC0559", ResourceType: "AWS::ECS::Cluster", PhysicalResourceId: "xr-staging-Cluster" }, { LogicalResourceId: "AppService606B9134", ResourceType: "AWS::ECS::Service", PhysicalResourceId: "svc" },
      { LogicalResourceId: "AppMigrateF2FDD66B", ResourceType: "AWS::ECS::TaskDefinition", PhysicalResourceId: mig }, { LogicalResourceId: "AppTask786C7957", ResourceType: "AWS::ECS::TaskDefinition", PhysicalResourceId: td.taskDefinitionArn },
      ...r.secrets.filter((s) => !s.Name.endsWith("GOOGLE_CLIENT_SECRET")).map((s, i) => ({ LogicalResourceId: `Secret${i}`, ResourceType: "AWS::SecretsManager::Secret", PhysicalResourceId: s.ARN }))] }; // the stack has 130: more than describe-stack-resources' 100
    if (k === "cloudformation describe-stacks") return { Stacks: [{ Outputs: [{ OutputKey: "AppAppSubnetsCDE9A69C", OutputValue: "subnet-1,subnet-2" }, { OutputKey: "AppMigrateSecurityGroup965209CA", OutputValue: "sg-1" }] }] };
    if (k === "ecs describe-services") return { services: [r.service] };
    if (k === "ecs describe-task-definition") return { taskDefinition: td };
    if (k === "secretsmanager describe-secret") return r.secrets.find((s) => s.ARN.startsWith(at("--secret-id")));
    if (k === "secretsmanager get-resource-policy") return { Name: "x" };
    if (k === "secretsmanager list-secrets") return { SecretList: r.secretNames.map((Name) => ({ Name })) };
    if (k === "secretsmanager get-secret-value") { const n = svc(r).secrets!.find((s) => s.valueFrom === at("--secret-id"))!.name; return { SecretString: v(values, n) }; }
    if (k === "kms describe-key") return { KeyMetadata: { Arn: r.key.Arn, KeyId: r.key.KeyId, KeyManager: "CUSTOMER" } };
    if (k === "kms get-key-rotation-status") return { KeyRotationEnabled: true };
    if (k === "iam list-role-policies") return { PolicyNames: ["p"] };
    if (k === "iam get-role-policy") return { PolicyDocument: { Statement: at("--role-name").endsWith("TaskExecutionRole") ? r.roles.execution : r.roles.task } };
    if (k === "iam list-attached-role-policies") return { AttachedPolicies: [] };
    if (k === "ecr batch-get-image") return { images: [{ imageManifest: JSON.stringify({ config: { digest: cfg }, layers: [{ digest: r.image.digest }] }) }] };
    if (k === "ecr get-download-url-for-layer") return { downloadUrl: `u/${at("--layer-digest")}` };
    if (k === "logs filter-log-events") return { events: r.logs.events };
    if (k === "ecs stop-task") return { task: {} };
    if (k === "ecs run-task") return { tasks: [{ taskArn: `arn:aws:ecs:ca-central-1:111122223333:task/c/${a.join(" ").includes("sealed-store") ? "bbbb2222" : "aaaa1111"}` }] };
    if (k === "ecs describe-tasks") { const id = at("--tasks").split("/").pop(); return { tasks: [{ lastStatus: "STOPPED", containers: [{ exitCode: (id === "aaaa1111" ? r.refusal : r.sealed).exitCode }] }] }; }
    if (k === "logs get-log-events") return { events: (at("--log-stream-name").endsWith("aaaa1111") ? r.refusal : r.sealed).events };
    throw new Error(`unrecorded call ${k}`);
  };
  let clock = Date.parse("2026-12-05T09:00:00Z");
  const deps: Deps = { aws: async (a) => { calls.push(a); return over(a) ?? answer(a); }, fetch: async (u) => blobs.get(u)!, sleep: async (ms) => { clock += ms; }, env: {}, now: () => new Date(clock), commit: "abc123", write: (p, t) => written.push([p, t]) };
  return { deps, calls, written, values, r };
}

test("live check on the fake: exit 0 and an evidence file on the passing recordings; no aws argument holds a value", async () => {
  const { deps, calls, written, values } = fakeAws();
  assert.equal(await liveCheck("staging", deps), 0);
  assert.equal(written.length, 1); assert.match(written[0]![0], /deploy\/evidence\/secrets-live-check-staging-2026-12-05T0900Z\.md$/);
  assert.match(written[0]![1], /exit 0/); assert.equal((written[0]![1].match(/^- PASS/gm) ?? []).length, 8);
  fails([`FAIL x: x ${written[0]![1]}`, ...calls.map((c) => `FAIL x: x ${c.join(" ")}`)], "x", "x", values);
});

test("live check on the fake: 1 on a failing recording, 2 under CI before any call, 2 naming the call on ExpiredToken", async () => {
  const bad = fakeAws((a) => (a[1] === "describe-tasks" ? { tasks: [{ lastStatus: "STOPPED", containers: [{ exitCode: 0 }] }] } : undefined));
  assert.equal(await liveCheck("staging", bad.deps), 1); assert.match(bad.written[0]![1], /FAIL S6/);
  const ci = fakeAws(); ci.deps.env = { CI: "true" };
  assert.equal(await liveCheck("staging", ci.deps), 2); assert.equal(ci.calls.length, 0);
  const { ReadingFailed } = await import("../bin/secrets-live-check.ts");
  const exp = fakeAws((a) => { if (a[0] === "kms") throw new ReadingFailed("aws kms describe-key failed (ExpiredToken)"); return undefined; });
  const seen: string[] = [], log = console.log; console.log = (s: string) => seen.push(s);
  try { assert.equal(await liveCheck("staging", exp.deps), 2); } finally { console.log = log; }
  assert.match(seen.join("\n"), /aws kms describe-key failed \(ExpiredToken\)/); assert.equal(exp.written.length, 0);
});

test("live check on the fake: a one-off task that never stops is stopped after 5 minutes and its rule FAILs (exit 1)", async () => {
  const hung = fakeAws((a) => (a[1] === "describe-tasks" && a.join(" ").includes("aaaa1111") ? { tasks: [{ lastStatus: "RUNNING" }] } : undefined));
  assert.equal(await liveCheck("staging", hung.deps), 1);
  assert.ok(hung.calls.some((c) => c[1] === "stop-task" && c.includes("arn:aws:ecs:ca-central-1:111122223333:task/c/aaaa1111")));
  assert.match(hung.written[0]![1], /FAIL S6: the start without its secrets exited without a code/);
});

test("the aws CLI's error code is read from its stderr, never its message", async () => {
  const { awsErrorCode } = await import("../bin/secrets-live-check.ts");
  assert.equal(awsErrorCode("\nAn error occurred (ExpiredTokenException) when calling the DescribeKey operation: The security token included in the request is expired\n"), "ExpiredTokenException");
  assert.equal(awsErrorCode("Unable to locate credentials. You can configure credentials by running \"aws configure\"."), "no AWS error code");
});
