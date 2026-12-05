// PF-8s part 2 (R1.15; SA-8-1, SA-8-3, SA-8-4, AG-16-18): the judge of the live secrets check. Pure functions over
// RECORDED readings of a running stage (bin/secrets-live-check.ts reads them on the founder's Mac; test/secrets-proof.test.ts
// feeds planted ones): no AWS call, no network, no file. Part 3 (5 Dec, the CloudShell run killed for memory): image layers
// and log pages are scanned as they stream in (scanLayer, LogScan, below) and only their verdicts reach the rules. Each rule returns PASS or FAIL lines naming settings, secret
// names, layer digests and log stream names only; judge() then checks its own output against every secret value (and its
// base64, URL-encoded and embedded forms) and withholds the whole output on a hit, so a finding never repeats a value.
import { createHash } from "node:crypto";
import { once } from "node:events";
import { finished } from "node:stream/promises";
import { createGunzip } from "node:zlib";
import { CREDENTIAL, loaderSettings } from "./service-checks.ts";
import { sealedStoreVerdict, type StoreCount } from "../../../api/src/platform/secret-box/stores.ts";

export type Stage = "staging" | "production";
/** A secret value held in memory only, as PF-24's `Secret`: printing it shows the name. */
export type SecretValue = { name: string; reveal(): string };
export type LogEvent = { logStreamName: string; message: string };
export type Statement = { Effect?: string; Action?: unknown; NotAction?: unknown; Resource?: unknown; NotResource?: unknown };
type Container = { name: string; image?: string; environment?: { name: string; value: string }[]; secrets?: { name: string; valueFrom: string }[] };
/** One-off task on the migration task definition: its id, its container's exit code, its own log stream's events. */
export type OneOff = { taskId: string; exitCode: number | null; events: LogEvent[] };
export type Readings = {
  stage: Stage; account: string;
  loader: string; // api/src/platform/config/settings.ts as text (loaderSettings reads it)
  service: { taskDefinition: string; deployments: { status: string; taskDefinition: string; rolloutState?: string }[];
    deploymentConfiguration?: { minimumHealthyPercent?: number; maximumPercent?: number; deploymentCircuitBreaker?: { enable?: boolean; rollback?: boolean } } };
  taskDefinition: { taskDefinitionArn: string; containerDefinitions: Container[] };
  secrets: { ARN: string; Name: string; KmsKeyId?: string; RotationEnabled?: boolean; RotationLambdaARN?: string; ResourcePolicy?: string }[]; // describe-secret and get-resource-policy, each referenced
  key: { Arn: string; KeyId: string; KeyManager: string; rotation: boolean }; // describe-key alias/xr-<stage>-data, get-key-rotation-status
  roles: { execution: Statement[]; task: Statement[] }; // every statement of each role's inline and attached (default version) policies
  image: { digest: string; config: { config?: { Env?: string[] }; history?: { created_by?: string }[] }; layers: LayerVerdict[] };
  logs: LogVerdict;
  refusal: OneOff; sealed: OneOff;
  secretNames: string[]; stackSecrets: string[]; // list-secrets names; the stack's own (its resources plus STAGE_SECRETS)
};

/** One layer, scanned while it streamed in: its digest, compressed size and the settings whose value it holds (names only). */
export type LayerVerdict = { digest: string; size: number; hits: string[] };
/** The log group, scanned page by page: counts, the cap, and only the streams that hold a value (stream and setting names). */
export type LogVerdict = { events: number; bytes: number; capped: boolean; days: number; capBytes: number; streams: { stream: string; hits: string[] }[] };

export const WITHHELD = "output withheld: it would have shown a secret";
/** service.ts: the service's DATABASE_URL is the owner's address, secret xr/<stage>/DATABASE_OWNER_URL. */
const SECRET_OF: Record<string, string> = { DATABASE_URL: "DATABASE_OWNER_URL" };
const MIN = 8; // a value shorter than this cannot be searched for without false hits
const arr = (v: unknown): unknown[] => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
const pass = (rule: string, text: string, fails: string[]) => (fails.length ? fails.map((f) => `FAIL ${rule}: ${f}`) : [`PASS ${rule}: ${text}`]);

/** Every form a value could take in text: itself, base64 (three alignments, so also inside a longer base64 run),
 *  base64url, URL-encoded, a URL's password, each key of a key ring, each string field of a JSON value. */
export function needles(values: SecretValue[]): { name: string; text: string }[] {
  const out: { name: string; text: string }[] = [];
  const add = (name: string, s: string) => {
    if (s.length < MIN) return;
    const forms = new Set([s, encodeURIComponent(s)]);
    for (let i = 0; i < 3; i++) {
      const b = Buffer.from("\0".repeat(i) + s).toString("base64").replace(/=+$/, ""), trim = [0, 2, 3][i]!;
      const core = b.slice(trim, b.length - 2);
      if (core.length >= MIN) { forms.add(core); forms.add(core.replace(/\+/g, "-").replace(/\//g, "_")); }
    }
    for (const f of forms) out.push({ name, text: f });
  };
  for (const v of values) {
    const s = v.reveal();
    add(v.name, s);
    try { const u = new URL(s); if (u.password) add(v.name, decodeURIComponent(u.password)); } catch { /* not a URL */ }
    for (const part of s.split(",")) { const at = part.indexOf(":"); if (/^\s*[0-9]+$/.test(part.slice(0, at))) add(v.name, part.slice(at + 1).trim()); }
    try { const j = JSON.parse(s) as Record<string, unknown>; if (j && typeof j === "object") for (const [k, x] of Object.entries(j)) if (k !== "placeholder" && typeof x === "string") add(v.name, x); } catch { /* not JSON */ }
  }
  return out;
}
/** The settings whose value is in the text, also with every line break removed (base64 wrapped at 76 columns, as the
 *  `base64` command, MIME and PEM print it; a value split across two log events). */
const hits = (text: string, ns: { name: string; text: string }[]) => { const flat = text.replace(/[\r\n]/g, ""); return [...new Set(ns.filter((n) => text.includes(n.text) || flat.includes(n.text)).map((n) => n.name))]; };
export type Needle = { name: string; text: string };
/** The layer media types this check can read: plain tar, or gzip (Docker's and OCI's, distributable or not). Any other
 *  (zstd, or one not named) would be scanned still compressed and pass unread, so the check refuses it (PF-8s part 3). */
const READABLE: Readonly<Record<string, "tar" | "gzip">> = Object.freeze({
  "application/vnd.oci.image.layer.v1.tar": "tar", "application/vnd.docker.image.rootfs.diff.tar": "tar",
  "application/vnd.oci.image.layer.v1.tar+gzip": "gzip", "application/vnd.docker.image.rootfs.diff.tar.gzip": "gzip",
  "application/vnd.oci.image.layer.nondistributable.v1.tar+gzip": "gzip", "application/vnd.docker.image.rootfs.foreign.diff.tar.gzip": "gzip",
});
/** A layer's media type → how it is read, or undefined: an own key only (never "constructor" or "__proto__", review 3b nit 2). */
export const readableLayer = (mediaType: unknown): "tar" | "gzip" | undefined => (typeof mediaType === "string" && Object.hasOwn(READABLE, mediaType) ? READABLE[mediaType] : undefined);
const LF = 10, CR = 13;
const strip = (b: Buffer) => { const f = Buffer.allocUnsafe(b.length); let n = 0; for (let i = 0; i < b.length; i++) { const c = b[i]!; if (c !== LF && c !== CR) f[n++] = c; } return f.subarray(0, n); };
/** The same search over a stream of bytes (a layer can pass V8's string limit, and is never held whole): each chunk is
 *  searched together with a copied tail of what came before (the longest form less one byte), as it is and with every
 *  line break removed, so a value split across two chunks, two log events or two pages is still found. */
export class Scanner {
  private readonly ns: { name: string; b: Buffer }[]; private readonly keep: number;
  private raw = Buffer.alloc(0); private flat = Buffer.alloc(0); private readonly found = new Set<string>();
  constructor(ns: Needle[]) { this.ns = ns.map((n) => ({ name: n.name, b: Buffer.from(n.text) })); this.keep = Math.max(1, ...this.ns.map((n) => n.b.length)) - 1; }
  push(chunk: Uint8Array): void {
    const c = Buffer.from(chunk.buffer, chunk.byteOffset, chunk.byteLength), raw = Buffer.concat([this.raw, c]), flat = Buffer.concat([this.flat, strip(c)]);
    for (const n of this.ns) if (!this.found.has(n.name) && (raw.includes(n.b) || flat.includes(n.b))) this.found.add(n.name);
    this.raw = Buffer.from(raw.subarray(Math.max(0, raw.length - this.keep))); this.flat = Buffer.from(flat.subarray(Math.max(0, flat.length - this.keep))); // copies: the chunk is dropped
  }
  get hits(): string[] { return [...this.found]; }
}
/** One layer from its download, chunk by chunk: hashed (the caller compares the sha256 with the digest first), gunzipped when
 *  its first two bytes are gzip's magic (held back until two have arrived, however the download is chunked), searched;
 *  nothing of it is kept but the verdict. A gzip stream that breaks is not thrown mid-download: the rest is still hashed
 *  and `unzipFailed` says so, so the caller names a digest mismatch first, then "could not be unzipped" (review round 1). */
export async function scanLayer(digest: string, chunks: AsyncIterable<Uint8Array>, ns: Needle[]): Promise<LayerVerdict & { sha256: string; unzipFailed: boolean; gzip: boolean; zstd: boolean }> {
  const hash = createHash("sha256"), scan = new Scanner(ns);
  let size = 0, head = Buffer.alloc(0), mode: "unknown" | "plain" | "gzip" = "unknown", gz: ReturnType<typeof createGunzip> | undefined, broken = false;
  const feed = async (c: Buffer) => {
    if (mode === "plain") return scan.push(c);
    if (broken || !gz) return;
    try { if (!gz.write(c)) await once(gz, "drain"); } catch { broken = true; } // once() rejects on the stream's error
  };
  let zstd = false; // zstd's frame magic (28 B5 2F FD) at the start: compressed bytes this check cannot read, whatever the type says
  const start = () => {
    mode = head[0] === 0x1f && head[1] === 0x8b ? "gzip" : "plain"; zstd = head[0] === 0x28 && head[1] === 0xb5 && head[2] === 0x2f && head[3] === 0xfd;
    if (mode === "gzip") { gz = createGunzip(); gz.on("data", (d: Buffer) => scan.push(d)); gz.on("error", () => { broken = true; }); } // listened from the start: never an uncaught error
    const c = head; head = Buffer.alloc(0); return c;
  };
  for await (const chunk of chunks) {
    if (!chunk.byteLength) continue;
    hash.update(chunk); size += chunk.byteLength;
    const c = Buffer.from(chunk.buffer, chunk.byteOffset, chunk.byteLength);
    if (mode === "unknown") { head = Buffer.concat([head, c]); if (head.length < 4) continue; await feed(start()); } else await feed(c); // 4 bytes: gzip's and zstd's magic
  }
  if (mode === "unknown" && head.length) await feed(start()); // a one-byte layer
  if (gz && !broken) { gz.end(); try { await finished(gz); } catch { broken = true; } }
  return { digest, size, hits: scan.hits, sha256: `sha256:${hash.digest("hex")}`, unzipFailed: broken, gzip: mode === "gzip", zstd: zstd };
}
/** The log group page by page: per stream, a scanner over its events joined (a value split across two events or two pages
 *  of one stream is found); the events themselves are dropped once scanned. */
export class LogScan {
  private events = 0; private bytes = 0; private readonly streams = new Map<string, Scanner>(); private readonly ns: Needle[];
  constructor(ns: Needle[]) { this.ns = ns; }
  page(events: LogEvent[]): void {
    const joined = new Map<string, string[]>();
    for (const e of events) { this.events++; this.bytes += Buffer.byteLength(e.message); const m = joined.get(e.logStreamName); if (m) m.push(e.message); else joined.set(e.logStreamName, [e.message]); }
    for (const [stream, ms] of joined) { let s = this.streams.get(stream); if (!s) this.streams.set(stream, (s = new Scanner(this.ns))); s.push(Buffer.from(ms.join(""))); }
  }
  get read(): { events: number; bytes: number } { return { events: this.events, bytes: this.bytes }; }
  verdict(capped: boolean, days: number, capBytes: number): LogVerdict {
    return { events: this.events, bytes: this.bytes, capped, days, capBytes, streams: [...this.streams].filter(([, s]) => s.hits.length).map(([stream, s]) => ({ stream, hits: s.hits })) };
  }
}
/** Recorded pages of log events to their verdict (the tests' and any replay's way in). */
export const logVerdict = (pages: LogEvent[][], values: SecretValue[], o: { capped?: boolean; days?: number; capBytes?: number } = {}): LogVerdict => {
  const s = new LogScan(needles(values)); for (const p of pages) s.page(p); return s.verdict(o.capped ?? false, o.days ?? 14, o.capBytes ?? 200 * 1048576);
};

/** The service container, and the task definition read being the one the service runs, with no deployment in flight. */
function running(r: Readings): { c?: Container; fails: string[] } {
  const fails: string[] = [], td = r.taskDefinition.taskDefinitionArn;
  if (td !== r.service.taskDefinition) fails.push(`the task definition read (${td}) is not the one the service runs (${r.service.taskDefinition})`);
  if (r.service.deployments.length !== 1 || r.service.deployments[0]?.taskDefinition !== td || (r.service.deployments[0]?.rolloutState ?? "COMPLETED") !== "COMPLETED")
    fails.push(`${r.service.deployments.length} deployment(s), not one completed deployment of the revision read: run again when the deploy has finished`);
  return { c: r.taskDefinition.containerDefinitions.find((x) => x.name === "studio"), fails };
}
/** The secret name of an ARN of this account and stage: full (`-XXXXXX`), partial (no suffix: CDK's imported secrets,
 *  R1.43 part 0) or, with `grant`, IAM's `-??????` form. */
const valueFromName = (r: Readings, v: string, grant = false) => new RegExp(`^arn:aws:secretsmanager:ca-central-1:${r.account}:secret:(xr/${r.stage}/[A-Z0-9_]+)(-[A-Za-z0-9]{6}${grant ? "|-\\?{6}" : ""})?$`).exec(v)?.[1];

/** S1: every secret setting the loader requires (and APP_DATABASE_URL) is in the service container's `secrets`, each from
 *  xr/<stage>/<NAME>; no secret setting in `environment`; no `environment` value credential-shaped or holding a value;
 *  no `secrets` entry the loader does not read (an AI provider key or any stray setting). */
export function s1(r: Readings, values: SecretValue[]): string[] {
  const settings = loaderSettings(r.loader), { c, fails } = running(r), ns = needles(values);
  if (!c) return pass("S1", "", [...fails, "no container named studio in the running task definition"]);
  const secretSet = new Set([...settings.filter((s) => s.secret).map((s) => s.name), "APP_DATABASE_URL"]), known = new Set([...settings.map((s) => s.name), "APP_DATABASE_URL"]);
  const got = new Map((c.secrets ?? []).map((s) => [s.name, s.valueFrom]));
  for (const n of [...settings.filter((s) => s.secret && s.required).map((s) => s.name), "APP_DATABASE_URL"]) if (!got.has(n)) fails.push(`${n} is not in the container's secrets`);
  for (const k of r.taskDefinition.containerDefinitions) if (k !== c) for (const x of k.secrets ?? []) if (!known.has(x.name)) fails.push(`${k.name}: ${x.name} is in the container's secrets but the loader does not read it (a stray setting)`);
  for (const [n, v] of got) {
    if (!known.has(n)) fails.push(`${n} is in the container's secrets but the loader does not read it (a stray setting)`);
    else if (valueFromName(r, v) !== `xr/${r.stage}/${SECRET_OF[n] ?? n}`) fails.push(`${n} is not taken from xr/${r.stage}/${SECRET_OF[n] ?? n} of account ${r.account}`);
  }
  for (const k of r.taskDefinition.containerDefinitions) for (const e of k.environment ?? []) {
    if (secretSet.has(e.name)) fails.push(`${k.name}: ${e.name} is a secret given as a plain environment value`);
    if (CREDENTIAL.test(e.value)) fails.push(`${k.name}: ${e.name} holds what looks like a credential`);
    for (const h of hits(e.value, ns)) fails.push(`${k.name}: ${e.name} holds the value of ${h}`);
  }
  return pass("S1", `${got.size} secrets in the service container, each from xr/${r.stage}/*; none in its environment`, fails);
}

/** S2: every referenced secret is encrypted with the stage's own customer key, whose rotation is on; no Secrets Manager
 *  rotation is attached (SA-8-4: rotation is the runbook); the deploy is the stated restart path (100%, 200%, rollback). */
export function s2(r: Readings): string[] {
  const fails: string[] = [], c = running(r).c;
  if (r.key.KeyManager !== "CUSTOMER") fails.push(`the stage key ${r.key.KeyId} is not a customer managed key`);
  if (!r.key.rotation) fails.push(`the stage key ${r.key.KeyId} has rotation off`);
  for (const s of c?.secrets ?? []) {
    const d = r.secrets.find((x) => x.Name === valueFromName(r, s.valueFrom));
    if (!d) { fails.push(`${s.name}: its secret was not described`); continue; }
    const alias = `alias/xr-${r.stage}-data`; // describe-secret keeps the form the secret was made with (RUNBOOK-secrets.md §1)
    if (![r.key.Arn, r.key.KeyId, alias, `arn:aws:kms:ca-central-1:${r.account}:${alias}`].includes(d.KmsKeyId ?? "")) fails.push(`${d.Name} is encrypted with ${d.KmsKeyId ?? "the AWS managed key"}, not the stage key ${r.key.KeyId}`);
    if (d.RotationEnabled || d.RotationLambdaARN) fails.push(`${d.Name} has Secrets Manager rotation attached (SA-8-4: rotation is the runbook)`);
  }
  const dc = r.service.deploymentConfiguration ?? {};
  if (dc.minimumHealthyPercent !== 100 || dc.maximumPercent !== 200) fails.push(`the deploy runs at minimum ${dc.minimumHealthyPercent}%, maximum ${dc.maximumPercent}%, not 100% and 200%`);
  if (!dc.deploymentCircuitBreaker?.enable || !dc.deploymentCircuitBreaker.rollback) fails.push("the deploy has no circuit breaker with rollback");
  return pass("S2", `${c?.secrets?.length ?? 0} secrets on the stage key ${r.key.KeyId} (rotation on), no rotation Lambda; deploy 100%/200% with rollback`, fails);
}

const glob = (pattern: string, s: string) => new RegExp(`^${pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".")}$`, "i").test(s);
const readsSecrets = (st: Statement) => st.Effect === "Allow" && (st.NotAction !== undefined || arr(st.Action).some((a) => typeof a === "string" && ["secretsmanager:GetSecretValue", "secretsmanager:BatchGetSecretValue"].some((w) => glob(a, w))));
/** S3: the execution role may read exactly the secrets the task references (by ARN, or the ARN's `-??????` form), and
 *  the task role none; NotAction, NotResource or a wildcard beyond the six-character suffix counts as too wide. */
export function s3(r: Readings): string[] {
  const fails: string[] = [], refs = new Set((running(r).c?.secrets ?? []).map((s) => valueFromName(r, s.valueFrom) ?? s.valueFrom)), readable = new Set<string>();
  for (const st of r.roles.task) if (readsSecrets(st)) fails.push("the task role may read secrets (it must read none)");
  for (const st of r.roles.execution) if (readsSecrets(st)) {
    if (st.NotResource !== undefined || st.NotAction !== undefined) { fails.push("the execution role has a NotAction or NotResource grant over secrets"); continue; }
    for (const res of arr(st.Resource).map(String)) {
      const name = valueFromName(r, res, true);
      if (!name || !refs.has(name)) fails.push(`the execution role may read ${res.replace(/^arn:aws:secretsmanager:[^:]*:[0-9]*:secret:/, "")}, which the task does not reference`);
      else readable.add(name);
    }
  }
  for (const s of r.secrets) if (s.ResourcePolicy) fails.push(`${s.Name} has a resource policy (the stack sets none; it could let another principal read it)`);
  for (const a of refs) if (!readable.has(a)) fails.push(`the execution role may not read ${a}, which the task references`);
  return pass("S3", `the execution role reads exactly the ${refs.size} referenced secrets; the task role none`, fails);
}

/** S4: the running image (by its digest) holds no secret value in its config Env, its history or any layer's
 *  decompressed bytes, and nothing credential-shaped in Env or history (layers hold CA bundles and libraries' examples). */
export function s4(r: Readings, values: SecretValue[]): string[] {
  const fails: string[] = [], ns = needles(values), image = running(r).c?.image ?? "";
  if (!image.endsWith(`@${r.image.digest}`)) fails.push(`the image read (${r.image.digest}) is not the one the service runs`);
  for (const e of r.image.config.config?.Env ?? []) {
    const at = e.indexOf("="), name = at > 0 && /^[A-Za-z_][A-Za-z0-9_]*$/.test(e.slice(0, at)) ? e.slice(0, at) : "(an entry that is not NAME=value)", v = e.slice(at + 1);
    if (CREDENTIAL.test(v)) fails.push(`the image's Env ${name} holds what looks like a credential`);
    for (const h of hits(v, ns)) fails.push(`the image's Env ${name} holds the value of ${h}`);
  }
  for (const [i, h] of (r.image.config.history ?? []).entries()) {
    if (CREDENTIAL.test(h.created_by ?? "")) fails.push(`the image's history step ${i + 1} holds what looks like a credential`);
    for (const x of hits(h.created_by ?? "", ns)) fails.push(`the image's history step ${i + 1} holds the value of ${x}`);
  }
  for (const l of r.image.layers) for (const h of l.hits) fails.push(`layer ${l.digest} holds the value of ${h}`); // scanned as it streamed (scanLayer)
  return pass("S4", `image ${r.image.digest}: ${r.image.layers.length} layers, its Env and history hold no secret value`, fails);
}

/** S5: no secret value in the app's log group over the days read; the cap reached is a FAIL, never a pass of the rest. */
export function s5(r: Readings, _values: SecretValue[]): string[] {
  const fails: string[] = [], mb = (n: number) => `${(n / 1048576).toFixed(1)} MB`;
  for (const { stream, hits: hs } of r.logs.streams) for (const h of hs) fails.push(`log stream ${stream} holds the value of ${h}`); // scanned page by page (LogScan)
  if (r.logs.capped) fails.push(`the ${mb(r.logs.capBytes)} cap was reached after ${r.logs.events} events: the rest of the ${r.logs.days} days is unread, not proven`);
  return pass("S5", `/xr/${r.stage}/app, ${r.logs.days} days: ${r.logs.events} events (${mb(r.logs.bytes)}, cap ${mb(r.logs.capBytes)}), no secret value`, fails);
}

const own = (o: OneOff, rule: string, fails: string[]) => {
  if (!o.events.length) fails.push(`the one-off task ${o.taskId} wrote no log`);
  for (const e of o.events) if (!e.logStreamName.endsWith(`/${o.taskId}`)) fails.push(`a log event from ${e.logStreamName}, not task ${o.taskId}'s stream (${rule})`);
  return o.events.map((e) => e.message).join("\n");
};
/** S6: the one-off start without the service's secrets stops non-zero, its log naming at least one loader secret
 *  setting as missing (PF-24's refusal for this stage's PLATFORM_ENVIRONMENT), and holds no secret value. */
export function s6(r: Readings, values: SecretValue[]): string[] {
  const fails: string[] = [], o = r.refusal, text = own(o, "S6", fails), env = r.stage === "production" ? "production" : "test";
  if (o.exitCode === null || o.exitCode === 0) fails.push(`the start without its secrets exited ${o.exitCode ?? "without a code"}, not with a refusal`);
  const missing = new RegExp(`The app cannot start \\(PLATFORM_ENVIRONMENT=${env}\\)\\.\\s*Missing required settings?: ([A-Z0-9_, ]+)`).exec(text)?.[1]?.split(/,\s*/) ?? [];
  const secret = loaderSettings(r.loader).filter((s) => s.secret).map((s) => s.name);
  if (!missing.some((m) => secret.includes(m))) fails.push(`the log has no "The app cannot start (PLATFORM_ENVIRONMENT=${env}). Missing required settings:" line naming a secret setting`);
  for (const h of hits(text, needles(values))) fails.push(`the refusal's log holds the value of ${h}`);
  return pass("S6", `task ${o.taskId} exited ${o.exitCode}, naming ${missing.filter((m) => secret.includes(m)).join(", ")} as missing`, fails);
}

/** S7: the sealed-store report (one-off task) read and judged by part 1's sealedStoreVerdict: fake1 0, other 0, every
 *  sb1 version in the key ring (versions parsed from PLATFORM_SECRET_BOX_KEYS in memory). */
export function s7(r: Readings, values: SecretValue[]): string[] {
  const fails: string[] = [], o = r.sealed, text = own(o, "S7", fails);
  if (o.exitCode !== 0) fails.push(`the sealed-store report task ${o.taskId} exited ${o.exitCode ?? "without a code"}`);
  let report: { report?: string; stores?: StoreCount[]; error?: string } | undefined;
  for (const line of text.split("\n")) try { const j = JSON.parse(line); if (j?.report === "sealed-store") report = j; } catch { /* not the report */ }
  if (!report?.stores) fails.push(report?.error ? `the report failed (${/\(([A-Za-z0-9_]+)\)/.exec(String(report.error))?.[1] ?? "no error code"})` : "no sealed-store report line in the task's log"); // log text is untrusted: its code only
  for (const h of hits(text, needles(values))) fails.push(`the sealed-store report's log holds the value of ${h}`);
  const ring = (values.find((v) => v.name === "PLATFORM_SECRET_BOX_KEYS")?.reveal() ?? "").split(",").map((p) => Number(p.slice(0, p.indexOf(":")))).filter((n) => n > 0);
  if (!ring.length) fails.push("no key version could be read from PLATFORM_SECRET_BOX_KEYS");
  if (fails.length) return pass("S7", "", fails);
  return sealedStoreVerdict({ stores: report!.stores! }, { production: true, ring }).map((l) => l.replace(/^(PASS|FAIL): /, "$1 S7: "));
}

/** S8: no secret named xr/<stage>/* or expatready/<stage>/* outside the stack's own set (leftovers: the founder deletes
 *  them, or the tech lead writes an exception). */
export function s8(r: Readings): string[] {
  const own = new Set(r.stackSecrets), stray = r.secretNames.filter((n) => new RegExp(`^(xr|expatready)/${r.stage}/`).test(n) && !own.has(n));
  return pass("S8", `${own.size} secrets of the stack, no other under xr/${r.stage}/ or expatready/${r.stage}/`, stray.map((n) => `${n} is not one of the stack's secrets: delete it (the founder) or record an exception (the tech lead)`));
}

export type Rule = (r: Readings, values: SecretValue[]) => string[];
export const RULES: Rule[] = [s1, s2, s3, s4, s5, s6, s7, s8];
/** Every rule's lines, then the no-value check over them all: a hit withholds the whole output. ok when every line passes. */
export function judge(r: Readings, values: SecretValue[], rules: Rule[] = RULES): { ok: boolean; lines: string[] } {
  const lines = rules.flatMap((rule) => rule(r, values));
  for (const v of values) if (v.reveal().length < MIN) lines.push(`FAIL values: ${v.name}'s value is under ${MIN} characters, too short to search for`);
  return withhold(lines, values);
}
/** The no-value check, also run on the evidence file before it is written. */
export function withhold(lines: string[], values: SecretValue[]): { ok: boolean; lines: string[] } {
  if (hits(lines.join("\n"), needles(values)).length) return { ok: false, lines: [WITHHELD] };
  return { ok: lines.every((l) => l.startsWith("PASS")), lines };
}
