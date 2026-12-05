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
import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";
import { WITHHELD, judge, logVerdict, needles, s1, s2, s3, s4, s5, s6, s7, s8, scanLayer, type LayerVerdict, type LogEvent, type Readings, type SecretValue } from "../lib/secrets-proof.ts";
import { MAX_BUFFER, liveCheck, outputValue, type Deps } from "../bin/secrets-live-check.ts";

const HERE = import.meta.dirname, STUDIO = join(HERE, "..", "..", "..");
const LOADER = readFileSync(join(STUDIO, "api", "src", "platform", "config", "settings.ts"), "utf8");
const FIX = JSON.parse(readFileSync(join(HERE, "fixtures", "secrets-proof", "staging-running.json"), "utf8"));
const rnd = (n = 24) => randomBytes(n).toString("base64url");
const ARN = (name: string) => `arn:aws:secretsmanager:ca-central-1:111122223333:secret:xr/staging/${name}-Ab12Cd`;
const KEY = "arn:aws:kms:ca-central-1:111122223333:key/0b1c2d3e-0000-4000-8000-000000000001";
/** A layer as the live check sees it: its bytes streamed (in 7-byte chunks, so values split across chunks) to a verdict. */
const verdict = async (digest: string, bytes: Buffer, values: SecretValue[]): Promise<LayerVerdict> => {
  const { sha256: _, ...v } = await scanLayer(digest, (async function* () { for (let i = 0; i < bytes.length; i += 7) yield bytes.subarray(i, i + 7); })(), needles(values)); return v;
};
const logs = (o: { taskId: string }, ...m: string[]) => m.map((message) => ({ logStreamName: `migrate/migrate/${o.taskId}`, message }));

/** A passing staging reading and its secret values, made fresh. */
async function world(): Promise<{ r: Readings; values: SecretValue[]; image: Buffer; config: Buffer; events: LogEvent[] }> {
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
    image: { digest, config: JSON.parse(config.toString()), layers: [await verdict(digest, image, values)] },
    logs: logVerdict([[]], values), refusal, sealed, secretNames: [...stackSecrets], stackSecrets };
  const events = [{ logStreamName: "studio/studio/cccc", message: "GET /health 200" }];
  r.logs = logVerdict([events], values);
  return { r, values, image, config, events };
}
const v = (values: SecretValue[], n: string) => values.find((x) => x.name === n)!.reveal();
const svc = (r: Readings) => r.taskDefinition.containerDefinitions[0]!;
/** Every line is a FAIL of `rule` naming `word`, and no line holds any value or any form of one. */
function fails(lines: string[], rule: string, word: string, values: SecretValue[]) {
  assert.ok(lines.some((l) => l.startsWith(`FAIL ${rule}`) && l.includes(word)), `expected a FAIL ${rule} naming ${word}: ${lines.join(" | ")}`);
  for (const n of needles(values)) assert.ok(!lines.join("\n").includes(n.text), `a line repeats the value of ${n.name}`);
}
const passes = (lines: string[]) => assert.ok(lines.length > 0 && lines.every((l) => l.startsWith("PASS")), lines.join(" | "));

test("PF-8s pass: the recorded staging service passes every rule (S1-S8)", async () => { const { r, values } = await world(); const j = judge(r, values); assert.ok(j.ok, j.lines.join("\n")); assert.equal(j.lines.length, 8); });

test("S1 fail: a secret in environment, missing, under another prefix, a value or a credential in environment, a stray secret, a stale revision", async () => {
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
  for (const [word, plant] of cases) { const { r, values } = await world(); passes(s1(r, values)); plant(r, values); fails(s1(r, values), "S1", word, values); }
});

test("S2 fail (and the alias form passes): another key, key rotation off, a rotation Lambda, minimum 50%, no rollback", async () => {
  const cases: [string, (r: Readings) => void][] = [
    ["not the stage key", (r) => { r.secrets[0]!.KmsKeyId = "alias/aws/secretsmanager"; }], ["rotation off", (r) => { r.key.rotation = false; }],
    ["rotation attached", (r) => { r.secrets[2]!.RotationLambdaARN = "arn:aws:lambda:ca-central-1:111122223333:function:rot"; }],
    ["minimum 50%", (r) => { r.service.deploymentConfiguration!.minimumHealthyPercent = 50; }], ["rollback", (r) => { r.service.deploymentConfiguration!.deploymentCircuitBreaker!.rollback = false; }],
  ];
  for (const [word, plant] of cases) { const { r, values } = await world(); passes(s2(r)); plant(r); fails(s2(r), "S2", word, values); }
  const { r } = await world(); r.secrets[0]!.KmsKeyId = "alias/xr-staging-data"; r.secrets[1]!.KmsKeyId = "arn:aws:kms:ca-central-1:111122223333:alias/xr-staging-data"; passes(s2(r)); // the alias form describe-secret may keep
  r.secrets[2]!.KmsKeyId = "alias/xr-production-data"; assert.match(s2(r).join(), /FAIL S2: xr\/staging\/\S+ is encrypted with alias\/xr-production-data/);
});

test("S3 fail: secretsmanager:* on *, an extra ARN, a missing ARN, NotResource, any secret grant on the task role", async () => {
  const cases: [string, (r: Readings) => void][] = [
    ["may read *", (r) => r.roles.execution.push({ Effect: "Allow", Action: "secretsmanager:*", Resource: "*" })],
    ["xr/staging/OTHER", (r) => r.roles.execution.push({ Effect: "Allow", Action: "secretsmanager:GetSecretValue", Resource: ARN("OTHER") })],
    ["may not read xr/staging/PLATFORM_FILES_LINK_KEY", (r) => { const st = r.roles.execution[0]!; st.Resource = (st.Resource as string[]).filter((a) => !a.includes("FILES_LINK")); }],
    ["NotResource", (r) => r.roles.execution.push({ Effect: "Allow", Action: "secretsmanager:Get*", NotResource: ARN("x") })],
    ["task role", (r) => r.roles.task.push({ Effect: "Allow", Action: "*", Resource: ARN("PLATFORM_STRIPE_SECRET_KEY") })],
    ["task role", (r) => r.roles.task.push({ Effect: "Allow", Action: "secretsmanager:BatchGetSecretValue", Resource: "*" })],
    ["has a resource policy", (r) => { r.secrets[3]!.ResourcePolicy = JSON.stringify({ Statement: [{ Effect: "Allow", Principal: "*", Action: "secretsmanager:GetSecretValue" }] }); }],
  ];
  for (const [word, plant] of cases) { const { r, values } = await world(); passes(s3(r)); plant(r); fails(s3(r), "S3", word, values); }
  const { r } = await world(); r.roles.execution[0]!.Resource = (r.roles.execution[0]!.Resource as string[]).map((a) => a.replace(/-Ab12Cd$/, "-??????")); passes(s3(r)); // CDK's imported form
});

test("S4 fail: a value in a layer (plain, base64 inside a longer run, a URL password), in Env, in history; a credential in Env; another image", async () => {
  const layer = (s: string) => gzipSync(Buffer.from(`app/.env\0${s}\n`));
  const cases: [string, (r: Readings, values: SecretValue[]) => void | Promise<unknown>][] = [
    ["holds the value of PLATFORM_ZOOM_CLIENT_SECRET", async (r, x) => r.image.layers.push(await verdict("sha256:l2", layer(`TOKEN=${v(x, "PLATFORM_ZOOM_CLIENT_SECRET")}`), x))],
    ["layer sha256:l3", async (r, x) => r.image.layers.push(await verdict("sha256:l3", layer(Buffer.from(`x:${v(x, "PLATFORM_FILES_LINK_KEY")}:z`).toString("base64")), x))],
    ["layer sha256:l5 holds the value of DATABASE_URL", async (r, x) => r.image.layers.push(await verdict("sha256:l5", layer((Buffer.from(`export DATABASE_URL=${v(x, "DATABASE_URL")}\n`).toString("base64").match(/.{1,76}/g) ?? []).join("\n")), x))],
    ["DATABASE_URL", async (r, x) => r.image.layers.push(await verdict("sha256:l4", layer(`pw=${new URL(v(x, "DATABASE_URL")).password}`), x))],
    ["layer sha256:l6 holds the value of PLATFORM_STRIPE_SECRET_KEY", async (r, x) => r.image.layers.push(await verdict("sha256:l6", Buffer.from(`plain tar ${v(x, "PLATFORM_STRIPE_SECRET_KEY")}`), x))], // not gzip
    ["(an entry that is not NAME=value)", (r, x) => r.image.config.config!.Env!.push(`${v(x, "PLATFORM_BOLDSIGN_API_KEY")}x`)],
    ["Env LEAK", (r, x) => r.image.config.config!.Env!.push(`LEAK=${v(x, "PLATFORM_BOLDSIGN_API_KEY")}`)],
    ["history step 2", (r, x) => r.image.config.history!.push({ created_by: `RUN echo ${v(x, "PLATFORM_SECRET_BOX_KEYS").split(",")[1]!.slice(2)}` })],
    ["looks like a credential", (r) => r.image.config.config!.Env!.push("KEY=whsec_" + rnd())],
    ["not the one the service runs", (r) => { r.image.digest = "sha256:" + "0".repeat(64); }],
  ];
  for (const [word, plant] of cases) { const { r, values } = await world(); passes(s4(r, values)); await plant(r, values); fails(s4(r, values), "S4", word, values); }
});

test("S5 fail: a value in a log event (whole, split across two events of a stream, or across two pages); the 200 MB cap reached is not a pass", async () => {
  const e = (stream: string, message: string) => ({ logStreamName: stream, message });
  const cases: [string, (x: SecretValue[]) => LogEvent[][]][] = [
    ["studio/studio/dddd holds the value of PLATFORM_STRIPE_SECRET_KEY", (x) => [[e("studio/studio/dddd", `error: bad key ${v(x, "PLATFORM_STRIPE_SECRET_KEY")}`)]]],
    ["studio/studio/eeee", (x) => { const s = v(x, "APP_DATABASE_URL"); return [[e("studio/studio/eeee", s.slice(0, 20)), e("studio/studio/eeee", s.slice(20))]]; }],
    ["studio/studio/gggg holds the value of APP_DATABASE_URL", (x) => { const s = v(x, "APP_DATABASE_URL"); return [[e("studio/studio/gggg", s.slice(0, 30)), e("other", "x")], [e("other", "y"), e("studio/studio/gggg", s.slice(30))]]; }],
    ["studio/studio/ffff holds the value of PLATFORM_SECRET_BOX_KEYS", (x) => [(Buffer.from(v(x, "PLATFORM_SECRET_BOX_KEYS")).toString("base64").match(/.{1,76}/g) ?? []).map((m) => e("studio/studio/ffff", m))]],
  ];
  for (const [word, pages] of cases) { const { r, values, events } = await world(); passes(s5(r, values)); r.logs = logVerdict([events, ...pages(values)], values); fails(s5(r, values), "S5", word, values); }
  const { r, values, events } = await world(); r.logs = logVerdict([events], values, { capped: true }); fails(s5(r, values), "S5", "cap was reached after 1 events", values);
  // two streams each holding half a value is not a hit (nothing joins across streams)
  const half = v(values, "APP_DATABASE_URL"); r.logs = logVerdict([[e("a", half.slice(0, 30)), e("b", half.slice(30))]], values); passes(s5(r, values));
});

test("S6 fail: exit 0, a line naming no secret setting, another crash, a value in the refusal, a refusal from an earlier task's stream", async () => {
  const cases: [string, (r: Readings, values: SecretValue[]) => void][] = [
    ["exited 0", (r) => { r.refusal.exitCode = 0; }],
    ["naming a secret setting", (r) => { r.refusal.events = logs(r.refusal, "The app cannot start (PLATFORM_ENVIRONMENT=test).", "Missing required setting: PLATFORM_SES_REGION."); }],
    ["naming a secret setting", (r) => { r.refusal.events = logs(r.refusal, "TypeError: cannot read properties of undefined"); }],
    ["holds the value of PLATFORM_SECRET_BOX_KEYS", (r, x) => r.refusal.events.push(...logs(r.refusal, `keys=${v(x, "PLATFORM_SECRET_BOX_KEYS")}`))],
    ["not task aaaa1111", (r) => { r.refusal.events = r.refusal.events.map((e) => ({ ...e, logStreamName: "migrate/migrate/older0" })); }],
  ];
  for (const [word, plant] of cases) { const { r, values } = await world(); passes(s6(r, values)); plant(r, values); fails(s6(r, values), "S6", word, values); }
});

test("S7: fake1 1, a version not in the ring, an unsealed value, a failed report fail; zero rows says so, never a bare PASS", async () => {
  const report = (r: Readings, s: object) => { r.sealed.events = logs(r.sealed, JSON.stringify({ report: "sealed-store", stores: [{ store: "msg_mailbox.credential", rows: 1, sb1: {}, fake1: 0, other: 0, empty: 0, otherRows: [], ...s }] })); };
  const cases: [string, (r: Readings, values: SecretValue[]) => void][] = [
    ["fake1", (r) => report(r, { fake1: 1 })], ["key version 3", (r) => report(r, { sb1: { "3": 1 } })], ["not sealed (rows 42)", (r) => report(r, { other: 1, otherRows: ["42"] })],
    ["the report failed (28P01)", (r) => { r.sealed.events = logs(r.sealed, JSON.stringify({ report: "sealed-store", error: "the read failed (28P01)" })); r.sealed.exitCode = 2; }],
    ["report's log holds the value of APP_DATABASE_URL", (r, x) => r.sealed.events.push(...logs(r.sealed, `connecting to ${v(x, "APP_DATABASE_URL")}`))],
  ];
  for (const [word, plant] of cases) { const { r, values } = await world(); passes(s7(r, values)); plant(r, values); fails(s7(r, values), "S7", word, values); }
  const { r, values } = await world(); report(r, { rows: 0 });
  assert.deepEqual(s7(r, values), ["PASS S7: no sealed value stored yet (0 rows in 1 stores)"]);
});

test("S8 fail: a leftover expatready/staging/* secret outside the stack's set", async () => {
  const { r, values } = await world(); passes(s8(r)); r.secretNames.push("expatready/staging/PLATFORM_STRIPE_SECRET_KEY", "xr/production/OTHER_STAGE");
  fails(s8(r), "S8", "expatready/staging/PLATFORM_STRIPE_SECRET_KEY", values); assert.equal(s8(r).length, 1);
});

test("no value out: a judge rule that echoes a value gives only 'output withheld'; a value under 8 characters fails", async () => {
  const { r, values } = await world();
  const echo = (_r: Readings, x: SecretValue[]) => [`FAIL bug: ${Buffer.from(v(x, "PLATFORM_ZOOM_CLIENT_SECRET")).toString("base64")}`];
  assert.deepEqual(judge(r, values, [echo]), { ok: false, lines: [WITHHELD] });
  fails(judge(r, [...values, { name: "PLATFORM_SHORT", reveal: () => "abc" }]).lines, "values", "PLATFORM_SHORT", values);
});

type Big = { digest: string; chunks: () => AsyncIterable<Uint8Array>; mediaType?: string }; // mediaType: gzip unless said
/** The live check on a fake `aws`: answers from the passing world, every call's arguments kept. Downloads are streamed in
 *  64 KB chunks; the fake counts the downloads open at once (`open.peak`), and `onOpen` runs as each one starts. */
async function fakeAws(over: (args: string[]) => unknown = () => undefined, o: { layers?: (values: SecretValue[]) => Promise<Big[]>; outputs?: unknown[]; pages?: (values: SecretValue[]) => LogEvent[][]; onOpen?: () => void; onChunk?: () => void } = {}) {
  const { r, values, image, config, events } = await world(), calls: string[][] = [], written: [string, string][] = [], stages: string[] = [], open = { now: 0, peak: 0, count: 0 };
  const cfg = `sha256:${createHash("sha256").update(config).digest("hex")}`, small = (b: Buffer) => async function* () { for (let i = 0; i < b.length; i += 65536) yield b.subarray(i, i + 65536); };
  const layers: Big[] = o.layers ? await o.layers(values) : [{ digest: r.image.digest, chunks: small(image) }], blobs = new Map([[`u/${cfg}`, small(config)], ...layers.map((l) => [`u/${l.digest}`, l.chunks] as const)]);
  const pages = o.pages ? o.pages(values) : [events];
  const td = r.taskDefinition, mig = "arn:aws:ecs:ca-central-1:111122223333:task-definition/xrstagingMigrate:4";
  const answer = (a: string[]): unknown => {
    const k = `${a[0]} ${a[1]}`, at = (f: string) => a[a.indexOf(f) + 1]!;
    if (k === "sts get-caller-identity") return { Account: r.account };
    if (k === "cloudformation list-stack-resources") return { StackResourceSummaries: [...Array.from({ length: 110 }, (_, i) => ({ LogicalResourceId: `Other${i}`, ResourceType: "AWS::EC2::Route", PhysicalResourceId: `r-${i}` })),
      { LogicalResourceId: "AppCluster68CC0559", ResourceType: "AWS::ECS::Cluster", PhysicalResourceId: "xr-staging-Cluster" }, { LogicalResourceId: "AppService606B9134", ResourceType: "AWS::ECS::Service", PhysicalResourceId: "svc" },
      { LogicalResourceId: "AppMigrateF2FDD66B", ResourceType: "AWS::ECS::TaskDefinition", PhysicalResourceId: mig }, { LogicalResourceId: "AppTask786C7957", ResourceType: "AWS::ECS::TaskDefinition", PhysicalResourceId: td.taskDefinitionArn },
      ...r.secrets.filter((s) => !s.Name.endsWith("GOOGLE_CLIENT_SECRET")).map((s, i) => ({ LogicalResourceId: `Secret${i}`, ResourceType: "AWS::SecretsManager::Secret", PhysicalResourceId: s.ARN }))] }; // the stack has 130: more than describe-stack-resources' 100
    if (k === "cloudformation describe-stacks") return { Stacks: [{ Outputs: o.outputs ?? [{ OutputKey: "AppAppSubnetsCDE9A69C", OutputValue: "subnet-1,subnet-2" }, { OutputKey: "AppMigrateSecurityGroup965209CA", OutputValue: "sg-1" }] }] };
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
    if (k === "ecr batch-get-image") return { images: [{ imageManifest: JSON.stringify({ config: { digest: cfg }, layers: layers.map((l) => ({ mediaType: l.mediaType ?? "application/vnd.oci.image.layer.v1.tar+gzip", digest: l.digest })) }) }] };
    if (k === "ecr get-download-url-for-layer") return { downloadUrl: `u/${at("--layer-digest")}` };
    if (k === "logs filter-log-events") { assert.ok(a.includes("--no-paginate")); const i = a.includes("--next-token") ? Number(at("--next-token")) : 0; return { events: pages[i], ...(i + 1 < pages.length ? { nextToken: String(i + 1) } : {}) }; }
    if (k === "ecs stop-task") return { task: {} };
    if (k === "ecs run-task") return { tasks: [{ taskArn: `arn:aws:ecs:ca-central-1:111122223333:task/c/${a.join(" ").includes("sealed-store") ? "bbbb2222" : "aaaa1111"}` }] };
    if (k === "ecs describe-tasks") { const id = at("--tasks").split("/").pop(); return { tasks: [{ lastStatus: "STOPPED", containers: [{ exitCode: (id === "aaaa1111" ? r.refusal : r.sealed).exitCode }] }] }; }
    if (k === "logs get-log-events") return { events: (at("--log-stream-name").endsWith("aaaa1111") ? r.refusal : r.sealed).events };
    throw new Error(`unrecorded call ${k}`);
  };
  let clock = Date.parse("2026-12-05T09:00:00Z");
  const fetch = async (u: string) => { const make = blobs.get(u)!; return (async function* () {
    o.onOpen?.(); open.count++; open.peak = Math.max(open.peak, ++open.now);
    try { for await (const c of make()) { yield c; o.onChunk?.(); } } finally { open.now--; }
  })(); };
  const deps: Deps = { aws: async (a) => { calls.push(a); return over(a) ?? answer(a); }, fetch, stage: (l) => stages.push(l), sleep: async (ms) => { clock += ms; }, env: {}, now: () => new Date(clock), commit: "abc123", write: (p, t) => written.push([p, t]) };
  return { deps, calls, written, values, r, stages, open, layers };
}

test("live check on the fake: exit 0 and an evidence file on the passing recordings; no aws argument holds a value", async () => {
  const { deps, calls, written, values } = await fakeAws();
  assert.equal(await liveCheck("staging", deps), 0);
  assert.equal(written.length, 1); assert.match(written[0]![0], /deploy\/evidence\/secrets-live-check-staging-2026-12-05T0900Z\.md$/);
  assert.match(written[0]![1], /exit 0/); assert.equal((written[0]![1].match(/^- PASS/gm) ?? []).length, 8);
  fails([`FAIL x: x ${written[0]![1]}`, ...calls.map((c) => `FAIL x: x ${c.join(" ")}`)], "x", "x", values);
});

test("live check on the fake: one stderr line per reading, names and counts only, so a kill names the stage", async () => {
  const { deps, stages, values } = await fakeAws();
  assert.equal(await liveCheck("staging", deps), 0);
  for (const w of ["stack xr-staging: 125 resources, 2 outputs", "service and task definition", "secrets described", "stage key", "layer 1 of 1 scanned", "/xr/staging/app: 1 pages, 1 events", "one-off start task aaaa1111", "one-off sealed-store task bbbb2222", "judging"])
    assert.ok(stages.some((l) => l.startsWith("secrets-live-check: ") && l.includes(w)), `no stage line with ${w}: ${stages.join(" | ")}`);
  fails([`FAIL x: x ${stages.join("\n")}`], "x", "x", values);
});

test("live check on the fake: the real key shapes (AppAppSubnetsCDE9A69C) and the bare form pass; 0, 2 or an empty match stops at once (exit 2), before any layer or log", async () => {
  const shapes = [[{ OutputKey: "AppAppSubnetsCDE9A69C", OutputValue: "subnet-1,subnet-2" }, { OutputKey: "AppMigrateSecurityGroup965209CA", OutputValue: "sg-1" }],
    [{ OutputKey: "AppSubnets", OutputValue: "subnet-1" }, { OutputKey: "MigrateSecurityGroup", OutputValue: "sg-1" }]]; // the bare form is kept: a CfnOutput with an override id
  for (const outputs of shapes) { const ok = await fakeAws(undefined, { outputs }); assert.equal(await liveCheck("staging", ok.deps), 0);
    assert.deepEqual(JSON.parse(ok.calls.find((c) => c[1] === "run-task")![ok.calls.find((c) => c[1] === "run-task")!.indexOf("--network-configuration") + 1]!).awsvpcConfiguration.subnets, outputs[0]!.OutputValue.split(",")); }
  const cases: [string, unknown[]][] = [
    ["AppSubnets was not found once with a value (0 matched)", [{ OutputKey: "AppMigrateSecurityGroup965209CA", OutputValue: "sg-1" }]],
    ["AppSubnets was not found once with a value (2 matched)", [{ OutputKey: "AppAppSubnetsCDE9A69C", OutputValue: "a" }, { OutputKey: "AppAppSubnets0A1B2C3D", OutputValue: "b" }, { OutputKey: "AppMigrateSecurityGroup965209CA", OutputValue: "sg-1" }]],
    ["MigrateSecurityGroup was not found once with a value (1 matched)", [{ OutputKey: "AppAppSubnetsCDE9A69C", OutputValue: "a" }, { OutputKey: "AppMigrateSecurityGroup965209CA", OutputValue: "" }]],
    ["AppSubnets was not found once with a value (0 matched)", [{ OutputKey: "AppAppSubnetsCDE9A69Cx", OutputValue: "a" }, { OutputKey: "XAppSubnets", OutputValue: "a" }]], // near misses are not matches
  ];
  for (const [word, outputs] of cases) {
    const f = await fakeAws(undefined, { outputs }), seen: string[] = [], log = console.log; console.log = (s: string) => seen.push(s);
    try { assert.equal(await liveCheck("staging", f.deps), 2); } finally { console.log = log; }
    assert.ok(seen.join("\n").includes(word), seen.join("\n")); assert.equal(f.written.length, 0);
    assert.ok(!f.calls.some((c) => ["ecr", "logs", "secretsmanager", "ecs"].includes(c[0]!)), "a reading ran after the outputs failed");
  }
  assert.throws(() => outputValue([], "AppSubnets"), /\(0 matched\)/);
});

test("live check on the fake: 20 large layers are read one at a time and peak memory stays bounded; a value split across two chunks of the last one is found", async () => {
  setFlagsFromString("--expose-gc"); const gc = runInNewContext("gc") as () => void;
  const MB = 1048576, N = 20, CHUNKS = 16, mem = () => { gc(); return process.memoryUsage().arrayBuffers; }; // layer bytes are Buffers: the heap's own growth (compiled code) is not layer data
  /** Layer i, chunk j: 1 MB of plain bytes (even layers sent so, odd ones gzipped), made afresh on each read and never kept by the fake; with `secret`,
   *  the last layer's middle chunk ends with the value's first 10 bytes and the next chunk starts with the rest. */
  const chunk = (i: number, j: number, secret?: string) => { // the last layer (19) is gzip: the value is found in the unzipped stream
    const b = Buffer.alloc(MB, 0x41 + ((i * 7 + j) % 26));
    if (secret && i === N - 1 && j === CHUNKS / 2) b.write(secret.slice(0, 10), MB - 10);
    if (secret && i === N - 1 && j === CHUNKS / 2 + 1) b.write(secret.slice(10), 0);
    return b;
  };
  /** Odd layers are gzip (16 MB unzipped each, read in 4 KB compressed chunks), so the unzipped output is bounded too. */
  const big = (secret?: string) => async (): Promise<Big[]> => Array.from({ length: N }, (_, i) => {
    if (i % 2) {
      const gz = gzipSync(Buffer.concat(Array.from({ length: CHUNKS }, (_, j) => chunk(i, j, secret))));
      return { digest: `sha256:${createHash("sha256").update(gz).digest("hex")}`, chunks: async function* () { for (let k = 0; k < gz.length; k += 4096) yield gz.subarray(k, k + 4096); } };
    }
    const h = createHash("sha256"); for (let j = 0; j < CHUNKS; j++) h.update(chunk(i, j, secret));
    return { digest: `sha256:${h.digest("hex")}`, mediaType: "application/vnd.oci.image.layer.v1.tar", chunks: async function* () { for (let j = 0; j < CHUNKS; j++) yield chunk(i, j, secret); } };
  });
  for (const planted of [false, true]) {
    const samples: number[] = []; let n = 0; // sampled at each download's start and every 8th chunk, after a forced GC
    const f = await fakeAws(undefined, { layers: (x) => big(planted ? v(x, "PLATFORM_ZOOM_CLIENT_SECRET") : undefined)(), onOpen: () => samples.push(mem()), onChunk: () => { if (++n % 8 === 0) samples.push(mem()); } });
    const base = mem(), code = await liveCheck("staging", f.deps), peak = Math.max(...samples) - base;
    assert.equal(f.open.peak, 1, "two downloads were open at once"); assert.equal(f.open.count, N + 1); // the config, then 20 layers
    assert.ok(peak < 48 * MB, `held ${(peak / MB).toFixed(0)} MB while reading ${N} layers of ${CHUNKS} MB`);
    if (!planted) { assert.equal(code, 0); assert.match(f.written[0]![1], new RegExp(`PASS S4: image \\S+: ${N} layers`)); continue; }
    assert.equal(code, 1); assert.match(f.written[0]![1], new RegExp(`FAIL S4: layer ${f.layers[N - 1]!.digest} holds the value of PLATFORM_ZOOM_CLIENT_SECRET`));
    assert.equal((f.written[0]![1].match(/holds the value/g) ?? []).length, 1);
    fails([`FAIL x: x ${f.written[0]![1]}`], "x", "x", f.values);
  }
});

test("scanLayer: gzip is known from its first two bytes however the download is chunked (a 1-byte first chunk); a broken gzip is reported, never thrown", async () => {
  const { values } = await world(), secret = v(values, "PLATFORM_STRIPE_SECRET_KEY"), ns = needles(values);
  const gz = gzipSync(Buffer.concat([Buffer.alloc(300_000, "app/node_modules/"), Buffer.from(`k=${secret}\n`), Buffer.alloc(300_000, "app/node_modules/")])); // compressible: the value is coded, never raw in the gzip bytes
  assert.ok(!gz.includes(secret));
  const split = (b: Buffer, sizes: number[]) => async function* () { let at = 0; for (const n of sizes) { yield b.subarray(at, at + n); at += n; } while (at < b.length) { yield b.subarray(at, at + 4096); at += 4096; } };
  for (const sizes of [[1], [1, 1], [1, 1, 1], [4096], [0, 1, 3]]) assert.deepEqual((await scanLayer("d", split(gz, sizes)(), ns)).hits, ["PLATFORM_STRIPE_SECRET_KEY"], `chunks ${sizes}`);
  assert.deepEqual((await scanLayer("d", split(Buffer.from([0x1f]), [1])(), ns)), { digest: "d", size: 1, hits: [], sha256: `sha256:${createHash("sha256").update(Buffer.from([0x1f])).digest("hex")}`, unzipFailed: false, gzip: false, zstd: false }); // a one-byte layer
  const bad = Buffer.from(gz), mid = gz.length >> 1; for (let i = mid; i < mid + 40; i++) bad[i] = bad[i]! ^ 0x5a;
  const r = await scanLayer("d", split(bad, [])(), ns);
  assert.equal(r.unzipFailed, true); assert.equal(r.size, bad.length); assert.equal(r.sha256, `sha256:${createHash("sha256").update(bad).digest("hex")}`); // hashed to the end
  const tail = Buffer.from(gz); tail[tail.length - 6] = tail[tail.length - 6]! ^ 0xff; // damage only the gzip checksum
  assert.equal((await scanLayer("d", split(tail, [])(), ns)).unzipFailed, true);
});

test("live check on the fake: a layer damaged in transit exits 2 naming its digest; a layer whose bytes match but do not unzip exits 2 saying so", async () => {
  const gz = gzipSync(randomBytes(400_000)), bad = Buffer.from(gz); for (let i = 5_000; i < 5_200; i++) bad[i] = bad[i]! ^ 0x5a;
  const dg = (b: Buffer) => `sha256:${createHash("sha256").update(b).digest("hex")}`, stream = (b: Buffer) => async function* () { for (let k = 0; k < b.length; k += 4096) yield b.subarray(k, k + 4096); };
  for (const [word, layer] of [[`ecr layer ${dg(gz)} did not match its digest`, { digest: dg(gz), chunks: stream(bad) }], [`ecr layer ${dg(bad)} could not be unzipped`, { digest: dg(bad), chunks: stream(bad) }]] as const) {
    const f = await fakeAws(undefined, { layers: async () => [layer] }), seen: string[] = [], log = console.log; console.log = (s: string) => seen.push(s);
    try { assert.equal(await liveCheck("staging", f.deps), 2); } finally { console.log = log; }
    assert.ok(seen.join("\n").includes(word), seen.join("\n")); assert.equal(f.written.length, 0);
  }
});

test("live check on the fake: a layer it cannot decompress (zstd, an unknown or no media type, gzip-typed bytes that are not gzip) exits 2 naming it, before any layer is downloaded", async () => {
  const gz = gzipSync(Buffer.from("app/x\0")), plain = Buffer.from("app/y\0 plain tar"), zst = Buffer.from([0x28, 0xb5, 0x2f, 0xfd, 0x24, 0x10, 0x01, 0x00]), dg = (b: Buffer) => `sha256:${createHash("sha256").update(b).digest("hex")}`;
  const one = (b: Buffer, mediaType?: string) => ({ digest: dg(b), mediaType, chunks: async function* () { yield b; } });
  const cases: [string, Big[], boolean][] = [
    ["is application/vnd.oci.image.layer.v1.tar+zstd, which this check cannot decompress", [one(gz), one(plain, "application/vnd.oci.image.layer.v1.tar+zstd")], false],
    ["is application/x-made-up, which this check cannot decompress", [one(plain, "application/x-made-up")], false],
    ["is of no media type, which this check cannot decompress", [one(plain, "")], false],
    ["is constructor, which this check cannot decompress", [one(plain, "constructor")], false], // review 3b nit 2: an inherited key is no type
    ["is __proto__, which this check cannot decompress", [one(plain, "__proto__")], false],
    [`ecr layer ${dg(zst)} is zstd-compressed, whatever its type says`, [one(zst, "application/vnd.oci.image.layer.v1.tar")], true],
    [`ecr layer ${dg(plain)} is typed gzip but is not gzip`, [one(plain, "application/vnd.docker.image.rootfs.diff.tar.gzip")], true],
  ];
  for (const [word, layers, downloads] of cases) {
    const f = await fakeAws(undefined, { layers: async () => layers }), seen: string[] = [], log = console.log; console.log = (s: string) => seen.push(s);
    try { assert.equal(await liveCheck("staging", f.deps), 2); } finally { console.log = log; }
    assert.ok(seen.join("\n").includes(word), seen.join("\n")); assert.equal(f.written.length, 0);
    assert.equal(f.calls.some((c) => c[1] === "get-download-url-for-layer" && c.includes(layers.at(-1)!.digest)), downloads, "a refused type was downloaded");
  }
  const ok = await fakeAws(undefined, { layers: async () => [one(gz), one(plain, "application/vnd.oci.image.layer.v1.tar")] }); assert.equal(await liveCheck("staging", ok.deps), 0); // plain tar and gzip are read
});

test("live check on the fake: log pages are read one API page a call and scanned as they arrive; a value split across two pages is found", async () => {
  const line = (message: string) => ({ logStreamName: "studio/studio/a1", message });
  const f = await fakeAws(undefined, { pages: () => [[line("GET / 200")], [line("GET / 200")]] });
  assert.equal(await liveCheck("staging", f.deps), 0); assert.match(f.written[0]![1], /PASS S5: \/xr\/staging\/app, 14 days: 2 events/);
  assert.deepEqual(f.calls.filter((c) => c[1] === "filter-log-events").map((c) => (c.includes("--next-token") ? c[c.indexOf("--next-token") + 1] : "first")), ["first", "1"]);
  const g = await fakeAws(undefined, { pages: (x) => { const s = v(x, "APP_DATABASE_URL"); return [[line("GET / 200"), line(s.slice(0, 25))], [line(s.slice(25))]]; } });
  assert.equal(await liveCheck("staging", g.deps), 1); assert.match(g.written[0]![1], /FAIL S5: log stream studio\/studio\/a1 holds the value of APP_DATABASE_URL/);
  fails([`FAIL x: x ${g.written[0]![1]}`], "x", "x", g.values);
  assert.ok(MAX_BUFFER <= 32 * 1048576, "the aws CLI's output buffer is back above one call's need");
});

test("live check on the fake: 1 on a failing recording, 2 under CI before any call, 2 naming the call on ExpiredToken", async () => {
  const bad = await fakeAws((a) => (a[1] === "describe-tasks" ? { tasks: [{ lastStatus: "STOPPED", containers: [{ exitCode: 0 }] }] } : undefined));
  assert.equal(await liveCheck("staging", bad.deps), 1); assert.match(bad.written[0]![1], /FAIL S6/);
  const ci = await fakeAws(); ci.deps.env = { CI: "true" };
  assert.equal(await liveCheck("staging", ci.deps), 2); assert.equal(ci.calls.length, 0);
  const { ReadingFailed } = await import("../bin/secrets-live-check.ts");
  const exp = await fakeAws((a) => { if (a[0] === "kms") throw new ReadingFailed("aws kms describe-key failed (ExpiredToken)"); return undefined; });
  const seen: string[] = [], log = console.log; console.log = (s: string) => seen.push(s);
  try { assert.equal(await liveCheck("staging", exp.deps), 2); } finally { console.log = log; }
  assert.match(seen.join("\n"), /aws kms describe-key failed \(ExpiredToken\)/); assert.equal(exp.written.length, 0);
});

test("live check on the fake: a one-off task that never stops is stopped after 5 minutes and its rule FAILs (exit 1)", async () => {
  const hung = await fakeAws((a) => (a[1] === "describe-tasks" && a.join(" ").includes("aaaa1111") ? { tasks: [{ lastStatus: "RUNNING" }] } : undefined));
  assert.equal(await liveCheck("staging", hung.deps), 1);
  assert.ok(hung.calls.some((c) => c[1] === "stop-task" && c.includes("arn:aws:ecs:ca-central-1:111122223333:task/c/aaaa1111")));
  assert.match(hung.written[0]![1], /FAIL S6: the start without its secrets exited without a code/);
});

test("the aws CLI's error code is read from its stderr, never its message", async () => {
  const { awsErrorCode } = await import("../bin/secrets-live-check.ts");
  assert.equal(awsErrorCode("\nAn error occurred (ExpiredTokenException) when calling the DescribeKey operation: The security token included in the request is expired\n"), "ExpiredTokenException");
  assert.equal(awsErrorCode("Unable to locate credentials. You can configure credentials by running \"aws configure\"."), "no AWS error code");
});
