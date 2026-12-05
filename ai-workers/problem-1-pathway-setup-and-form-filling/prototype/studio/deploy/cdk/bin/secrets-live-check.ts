// PF-8s part 2 (R1.15): the live secrets check, run by the founder on the Mac under the founder's own AWS session, never
// in CI or a cloud lane (it refuses when CI is set). Reads a running stage with the installed `aws` CLI (execFile, JSON,
// ca-central-1; no new dependency), runs two one-off Fargate tasks on the migration task definition (S6: the image's
// start command, which the loader stops; S7: tools/sealed-store-report.ts), feeds lib/secrets-proof.ts's judge and
// writes deploy/evidence/secrets-live-check-<stage>-<UTC date>.md. Secret values are read once into memory to compare,
// never written, logged or put on a command line. Exit 0 every rule passes, 1 a rule fails, 2 a reading failed (the
// call and AWS's error code only).   node bin/secrets-live-check.ts --stage staging
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { STAGE_SECRETS } from "../lib/service.ts";
import { loaderSettings } from "../lib/service-checks.ts";
import { judge, withhold, type LogEvent, type OneOff, type Readings, type SecretValue, type Stage, type Statement } from "../lib/secrets-proof.ts";

const STUDIO = join(import.meta.dirname, "..", "..", "..");
export type Aws = (args: string[]) => Promise<unknown>;
export class ReadingFailed extends Error {}
/** The founder's `aws` CLI: JSON out, the region fixed; a failure names the call and AWS's error code, never the message. */
/** AWS's error code from the CLI's stderr ("An error occurred (ExpiredTokenException) when calling …"), never the message. */
export const awsErrorCode = (stderr: string) => /An error occurred \(([A-Za-z0-9.]+)\)/.exec(stderr)?.[1] ?? "no AWS error code";
export const awsCli: Aws = (args) => new Promise((ok, no) => execFile("aws", [...args, "--output", "json", "--region", "ca-central-1"], { maxBuffer: 1 << 30 }, (e, out, err) => {
  if (e) return no(new ReadingFailed(`aws ${args.slice(0, 2).join(" ")} failed (${awsErrorCode(String(err))})`));
  try { ok(out.trim() ? JSON.parse(out) : {}); } catch { no(new ReadingFailed(`aws ${args.slice(0, 2).join(" ")} gave no JSON`)); }
}));
export type Deps = { aws: Aws; fetch: (url: string) => Promise<Uint8Array>; sleep: (ms: number) => Promise<void>; env: Record<string, string | undefined>; now: () => Date; commit: string; write: (path: string, text: string) => void };
type J = Record<string, any>; // AWS's JSON answers, read by known paths
const LOG_CAP = 200 * 1048576, DAYS = 14, WAIT_MS = 5 * 60_000; // Sample (BACKLOG PF-8s)

async function oneOff(d: Deps, cluster: string, td: string, container: string, net: J, logGroup: string, command: string[]): Promise<OneOff> {
  const t = ((await d.aws(["ecs", "run-task", "--cluster", cluster, "--task-definition", td, "--launch-type", "FARGATE", "--count", "1",
    "--network-configuration", JSON.stringify(net), "--overrides", JSON.stringify({ containerOverrides: [{ name: container, command }] })])) as J).tasks?.[0];
  if (!t?.taskArn) throw new ReadingFailed("aws ecs run-task started no task");
  const taskId = String(t.taskArn).split("/").pop()!;
  let done: J | undefined;
  for (const end = d.now().getTime() + WAIT_MS; !done; await d.sleep(10_000)) {
    const x = ((await d.aws(["ecs", "describe-tasks", "--cluster", cluster, "--tasks", t.taskArn])) as J).tasks?.[0];
    if (x?.lastStatus === "STOPPED") done = x;
    else if (d.now().getTime() > end) { // never left running (it could be the whole app): stopped, and its rule FAILs on the null exit
      await d.aws(["ecs", "stop-task", "--cluster", cluster, "--task", t.taskArn, "--reason", "secrets-live-check: no stop within 5 minutes"]);
      done = { containers: [{ exitCode: null }] };
    }
  }
  const stream = `migrate/${container}/${taskId}`;
  let events: J[] = [];
  for (let i = 0; i < 3 && !events.length; i++) { // logs can arrive a little after STOPPED
    if (i) await d.sleep(10_000);
    try { events = ((await d.aws(["logs", "get-log-events", "--log-group-name", logGroup, "--log-stream-name", stream, "--start-from-head"])) as J).events ?? []; } catch (e) { if (i === 2) throw e; }
  }
  return { taskId, exitCode: done.containers?.[0]?.exitCode ?? null, events: events.map((e: J) => ({ logStreamName: stream, message: String(e.message) })) };
}

/** Every reading, then the judge; returns the exit code. */
export async function liveCheck(stage: Stage, d: Deps): Promise<number> {
  if (d.env.CI) { console.log("secrets-live-check: refused: CI is set. It runs only on the founder's Mac under the founder's AWS session."); return 2; }
  const started = d.now(), values: SecretValue[] = [];
  try {
    const account = String(((await d.aws(["sts", "get-caller-identity"])) as J).Account);
    const stack = `xr-${stage}`, res: J[] = ((await d.aws(["cloudformation", "list-stack-resources", "--stack-name", stack])) as J).StackResourceSummaries ?? []; // paged by the CLI (describe-stack-resources stops at 100)
    const outs: J[] = ((await d.aws(["cloudformation", "describe-stacks", "--stack-name", stack])) as J).Stacks?.[0]?.Outputs ?? [];
    // CDK names an output by its construct path plus a hash (xr-staging: AppAppSubnetsCDE9A69C, AppMigrateSecurityGroup965209CA),
    // so match the bare name, or "App" + name, with an optional 8-hex hash; exactly one must match, with a value (5 Dec live run).
    const out = (k: string) => {
      const re = new RegExp(`^(App)?${k}([0-9A-F]{8})?$`), hits = outs.filter((o) => re.test(String(o.OutputKey)));
      const v = hits.length === 1 ? String(hits[0]!.OutputValue ?? "") : "";
      if (!v) throw new ReadingFailed(`the stack output ${k} was not found once with a value (${hits.length} matched)`);
      return v;
    };
    const phys = (type: string) => res.filter((x) => x.ResourceType === type).map((x) => String(x.PhysicalResourceId));
    const cluster = phys("AWS::ECS::Cluster")[0], serviceArn = phys("AWS::ECS::Service")[0];
    const migration = String(res.find((x) => x.ResourceType === "AWS::ECS::TaskDefinition" && /Migrate/.test(x.LogicalResourceId))?.PhysicalResourceId ?? "");
    if (!cluster || !serviceArn || !migration) throw new ReadingFailed(`the stack ${stack} shows no cluster, service or migration task definition`);
    const service = ((await d.aws(["ecs", "describe-services", "--cluster", cluster, "--services", serviceArn])) as J).services[0];
    const taskDefinition = ((await d.aws(["ecs", "describe-task-definition", "--task-definition", service.taskDefinition])) as J).taskDefinition;
    const studio = taskDefinition.containerDefinitions.find((c: J) => c.name === "studio") ?? {};
    const refs: { name: string; valueFrom: string }[] = studio.secrets ?? [];
    const secrets = await Promise.all(refs.map(async (s): Promise<J> => ({ ...((await d.aws(["secretsmanager", "describe-secret", "--secret-id", s.valueFrom])) as J),
      ResourcePolicy: ((await d.aws(["secretsmanager", "get-resource-policy", "--secret-id", s.valueFrom])) as J).ResourcePolicy })));
    const secretNames = (((await d.aws(["secretsmanager", "list-secrets"])) as J).SecretList ?? []).map((s: J) => String(s.Name));
    const stackSecrets = [...phys("AWS::SecretsManager::Secret").map((a) => a.replace(/^arn:aws:secretsmanager:[^:]*:[0-9]*:secret:/, "").replace(/-[A-Za-z0-9]{6}$/, "")), ...STAGE_SECRETS[stage].map((n) => `xr/${stage}/${n}`)];
    const settings = readFileSync(join(STUDIO, "api", "src", "platform", "config", "settings.ts"), "utf8");
    const secretSettings = new Set([...loaderSettings(settings).filter((x) => x.secret).map((x) => x.name), "APP_DATABASE_URL"]);
    for (const s of refs) if (secretSettings.has(s.name)) { // read once, kept in memory only (stdout of the CLI, never an argument)
      const v = String(((await d.aws(["secretsmanager", "get-secret-value", "--secret-id", s.valueFrom, "--query", "{SecretString: SecretString}"])) as J).SecretString ?? "");
      values.push({ name: s.name, reveal: () => v, toString: () => `[secret ${s.name}]` } as SecretValue);
    }
    const km = ((await d.aws(["kms", "describe-key", "--key-id", `alias/xr-${stage}-data`])) as J).KeyMetadata;
    const rotation = Boolean(((await d.aws(["kms", "get-key-rotation-status", "--key-id", km.KeyId])) as J).KeyRotationEnabled);
    const statements = async (roleArn: string): Promise<Statement[]> => {
      const role = roleArn.split("/").pop()!, out: Statement[] = [], st = (doc: J) => out.push(...[doc?.Statement ?? []].flat());
      for (const n of ((await d.aws(["iam", "list-role-policies", "--role-name", role])) as J).PolicyNames ?? []) st(((await d.aws(["iam", "get-role-policy", "--role-name", role, "--policy-name", n])) as J).PolicyDocument);
      for (const p of ((await d.aws(["iam", "list-attached-role-policies", "--role-name", role])) as J).AttachedPolicies ?? []) {
        const v = ((await d.aws(["iam", "get-policy", "--policy-arn", p.PolicyArn])) as J).Policy.DefaultVersionId;
        st(((await d.aws(["iam", "get-policy-version", "--policy-arn", p.PolicyArn, "--version-id", v])) as J).PolicyVersion.Document);
      }
      return out;
    };
    const [repoUri, digest] = String(studio.image).split("@"), repo = repoUri!.split("/").slice(1).join("/");
    const manifest = JSON.parse(((await d.aws(["ecr", "batch-get-image", "--repository-name", repo, "--image-ids", `imageDigest=${digest}`,
      "--accepted-media-types", "application/vnd.docker.distribution.manifest.v2+json", "application/vnd.oci.image.manifest.v1+json"])) as J).images[0].imageManifest);
    const blob = async (dg: string) => { // fetched by ECR's download link, checked against its digest
      const url = ((await d.aws(["ecr", "get-download-url-for-layer", "--repository-name", repo, "--layer-digest", dg])) as J).downloadUrl, b = await d.fetch(url);
      if (`sha256:${createHash("sha256").update(b).digest("hex")}` !== dg) throw new ReadingFailed(`ecr layer ${dg} did not match its digest`);
      return b;
    };
    const config = JSON.parse(Buffer.from(await blob(manifest.config.digest)).toString("utf8"));
    const layers = []; for (const l of manifest.layers ?? []) layers.push({ digest: String(l.digest), bytes: await blob(l.digest) });
    const group = `/xr/${stage}/app`, events: LogEvent[] = [];
    let bytes = 0, capped = false, token: string | undefined;
    do {
      const page = (await d.aws(["logs", "filter-log-events", "--log-group-name", group, "--start-time", String(started.getTime() - DAYS * 86_400_000), "--max-items", "10000", ...(token ? ["--starting-token", token] : [])])) as J;
      for (const e of page.events ?? []) { events.push({ logStreamName: String(e.logStreamName), message: String(e.message) }); bytes += Buffer.byteLength(String(e.message)); }
      token = page.NextToken; capped = bytes >= LOG_CAP && Boolean(token);
    } while (token && !capped);
    const net = { awsvpcConfiguration: { subnets: out("AppSubnets").split(","), securityGroups: [out("MigrateSecurityGroup")], assignPublicIp: "DISABLED" } };
    const run = (command: string[]) => oneOff(d, cluster, migration, "migrate", net, group, command);
    const refusal = await run(config.config?.Cmd ?? []);
    const sealed = await run(["./node_modules/.bin/tsx", "--tsconfig", "api/tsconfig.json", "tools/sealed-store-report.ts"]);
    const r: Readings = { stage, account, loader: settings, service, taskDefinition, secrets: secrets.map((s) => ({ ARN: s.ARN, Name: s.Name, KmsKeyId: s.KmsKeyId, RotationEnabled: s.RotationEnabled, RotationLambdaARN: s.RotationLambdaARN, ResourcePolicy: s.ResourcePolicy })),
      key: { Arn: km.Arn, KeyId: km.KeyId, KeyManager: km.KeyManager, rotation }, roles: { execution: await statements(taskDefinition.executionRoleArn ?? ""), task: await statements(taskDefinition.taskRoleArn ?? "") },
      image: { digest: digest!, config, layers }, logs: { events, bytes, capped, days: DAYS, capBytes: LOG_CAP }, refusal, sealed, secretNames, stackSecrets };
    const verdict = judge(r, values), code = verdict.ok ? 0 : 1, date = started.toISOString().slice(0, 16).replace(":", "").concat("Z"); // a second run the same day never overwrites the first
    const doc = withhold([`# Secrets live check: ${stage}, ${started.toISOString()}`, "", `Commit ${d.commit} · image ${digest} · task definition ${taskDefinition.taskDefinitionArn.split("/").pop()} · ${Math.round((d.now().getTime() - started.getTime()) / 1000)} s · exit ${code}`, "", ...verdict.lines.map((l) => `- ${l}`), ""], values);
    const text = doc.lines.length === 1 && !doc.ok ? `# Secrets live check: ${stage}\n\n${doc.lines[0]}\n` : doc.lines.join("\n");
    d.write(join(STUDIO, "deploy", "evidence", `secrets-live-check-${stage}-${date}.md`), text);
    console.log(text);
    return text.includes("output withheld") ? 1 : code;
  } catch (e) {
    const msg = e instanceof ReadingFailed ? e.message : `a reading failed (${(e as Error).name})`;
    console.log(`secrets-live-check: ${withhold([msg], values).lines[0]}`);
    return 2;
  }
}

if (process.argv[1] === import.meta.filename) {
  const i = process.argv.indexOf("--stage"), stage = process.argv[i + 1];
  if (i < 0 || (stage !== "staging" && stage !== "production")) { console.log("usage: node bin/secrets-live-check.ts --stage staging|production"); process.exit(2); }
  const commit = await new Promise<string>((ok) => execFile("git", ["rev-parse", "HEAD"], (e, o) => ok(e ? "unknown" : o.trim())));
  process.exit(await liveCheck(stage, { aws: awsCli, fetch: async (u) => new Uint8Array(await (await fetch(u)).arrayBuffer()), sleep: (ms) => new Promise((ok) => setTimeout(ok, ms)),
    env: process.env, now: () => new Date(), commit, write: (p, t) => { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, t); } }));
}
