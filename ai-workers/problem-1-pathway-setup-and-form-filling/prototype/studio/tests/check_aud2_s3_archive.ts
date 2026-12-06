// AUD-2 part 2 (R1.105; map rows 97 and 105; SA-11-5, SA-11-14, NFR5-08; P-571 (3)): the write-once archive on S3 with
// Object Lock in compliance mode. The same contract (ports/contracts/audit-archive-port.contract.ts) on the in-memory fake
// and on S3AuditArchive, then a pass and a fail per S3 rule, the setting and the binding. The S3 client talks to the
// recorded fake bucket (tests/fixtures/pff1-s3/, objectLock on) through the SDK's requestHandler: no network, no AWS
// account, no database, no server (US$0).
//   tsx studio/tests/check_aud2_s3_archive.ts
import "reflect-metadata";
import { randomBytes } from "node:crypto";
import { ArchiveKeyExists, ArchiveRetained } from "../ports/audit-archive.ts";
import { runContract } from "../ports/contracts/contract.ts";
import { auditArchivePortContract, type ArchiveHarness } from "../ports/contracts/audit-archive-port.contract.ts";
import { fakeAuditArchive } from "../api/src/platform/audit/write-once/fake.ts";
import { sha256Of } from "../api/src/platform/audit/write-once/sha256.ts";
import { ARCHIVE_SETTINGS, S3ArchiveError, S3AuditArchive, auditArchiveOf } from "../api/src/platform/audit/write-once/s3.ts";
import { ARCHIVE_YEARS, addYears, archiveKeepUntil } from "../api/src/platform/firm-closure/closure.ts";
import { fakeS3 } from "./fixtures/pff1-s3/fake-s3.ts";

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 700)}` : ""}`); };
const errorOf = async (fn: () => Promise<unknown>): Promise<unknown> => { try { await fn(); return null; } catch (e) { return e; } };

const BUCKET = "aud2-recorded-archive", REGION = "ca-central-1", T0 = Date.parse("2026-12-02T03:00:00Z"), DAY = 86_400_000;
// Made-up credentials, so the SDK never reaches for the machine's own.
const CREDENTIALS = { accessKeyId: `AKIA${randomBytes(8).toString("hex").toUpperCase()}`, secretAccessKey: randomBytes(30).toString("base64") };

/** An empty S3 archive on its own fake bucket; the adapter and the bucket share one clock (`skewMs`: the bucket's runs
 *  that far behind the adapter's). */
function s3Harness(o: { objectLock?: boolean; pageSize?: number; skewMs?: number; keepDays?: number } = {}) {
  let t = T0;
  const bucket = fakeS3({ bucket: BUCKET, region: REGION, requireKmsKeyId: null, now: () => t - (o.skewMs ?? 0), pageSize: o.pageSize ?? 2, objectLock: o.objectLock ?? true });
  const archive = new S3AuditArchive({ bucket: BUCKET, region: REGION, now: () => new Date(t), credentials: CREDENTIALS, requestHandler: bucket.handler as never, keepDays: o.keepDays });
  return { archive, bucket, now: () => new Date(t), set: (d: Date) => { t = d.getTime(); } };
}

// ------------------------------------------------------------------------------------------------ the shared contract
await runContract(auditArchivePortContract, "fakeAuditArchive", (): ArchiveHarness => {
  let t = T0;
  return { archive: fakeAuditArchive(() => new Date(t)), now: () => new Date(t), set: (d) => { t = d.getTime(); } };
}, ok);
await runContract(auditArchivePortContract, "S3AuditArchive", () => s3Harness(), ok);

// -------------------------------------------------------------------------------------------------------- the S3 rules
{
  const h = s3Harness(), bytes = Buffer.from('{"seq":1}\n'), until = new Date(T0 + 7 * 365 * DAY);
  await h.archive.put("firms/f1/closure-1.jsonl", bytes, until);
  const put = h.bucket.seen.filter((r) => r.method === "PUT").at(-1)!.headers;
  ok("lock pass: every put asks S3 for a COMPLIANCE lock until the keep-until date, a write-once condition and the bytes' sha256 checksum",
    put["x-amz-object-lock-mode"] === "COMPLIANCE" && Date.parse(put["x-amz-object-lock-retain-until-date"] ?? "") === until.getTime() && put["if-none-match"] === "*" && put["x-amz-checksum-sha256"] === Buffer.from(sha256Of(bytes), "hex").toString("base64") && put["x-amz-meta-sha256"] === sha256Of(bytes), put);
  const stored = h.bucket.object("firms/f1/closure-1.jsonl");
  ok("lock pass: the bucket holds the object under a compliance lock with a version", stored?.lockMode === "COMPLIANCE" && !!stored.versionId, stored && { lockMode: stored.lockMode, versionId: stored.versionId });

  const raw = await h.bucket.rawPut("firms/f1/closure-1.jsonl", Buffer.from("again"), { "if-none-match": "*" });
  const again = await errorOf(() => h.archive.put("firms/f1/closure-1.jsonl", Buffer.from("again"), until));
  ok("write-once fail: a second put of a key is S3's 412, read as ArchiveKeyExists, and no read-back or overwrite follows", raw === 412 && again instanceof ArchiveKeyExists && h.bucket.seen.filter((r) => r.method === "PUT" && r.key === "firms/f1/closure-1.jsonl").length === 3 && h.bucket.object("firms/f1/closure-1.jsonl")?.bytes.byteLength === bytes.byteLength, { raw, again: String(again) });
}
{
  const h = s3Harness({ objectLock: false });
  const e = await errorOf(() => h.archive.put("audit/c/one.jsonl", Buffer.from("x"), new Date(T0 + DAY)));
  ok("bucket fail: a bucket without Object Lock refuses the locked put (400): the put throws, nothing is stored (fails closed)", e instanceof S3ArchiveError && /InvalidRequest 400/.test((e as Error).message) && h.bucket.keys().length === 0, String(e));
}
{
  // S3 itself keeps the lock: the adapter's clock runs ahead of the bucket's, so its own check passes and S3 answers 403.
  const h = s3Harness({ skewMs: 60_000 }), until = new Date(T0 + DAY);
  await h.archive.put("audit/c/kept.jsonl", Buffer.from("kept"), until);
  h.set(new Date(until.getTime() + 1000));
  const e = await errorOf(() => h.archive.remove("audit/c/kept.jsonl"));
  const del = h.bucket.seen.filter((r) => r.method === "DELETE");
  ok("lock fail: a delete S3 still refuses under its compliance lock (403, clocks apart) is ArchiveRetained and the object stays", e instanceof ArchiveRetained && del.length === 1 && h.bucket.object("audit/c/kept.jsonl") !== null, { e: String(e), del: del.length });
  h.set(new Date(until.getTime() + 120_000));
  await h.archive.remove("audit/c/kept.jsonl");
  const last = h.bucket.seen.filter((r) => r.method === "DELETE").at(-1)!;
  ok("remove pass: after the keep period the exact version is deleted (never a delete marker)", h.bucket.object("audit/c/kept.jsonl") === null && !!last.query.versionId, last.query);
}
{
  const h = s3Harness(), until = new Date(T0 + DAY);
  await h.archive.put("audit/c/early.jsonl", Buffer.from("x"), until);
  const before = h.bucket.seen.length, e = await errorOf(() => h.archive.remove("audit/c/early.jsonl"));
  ok("remove fail: inside the keep period the adapter refuses (ArchiveRetained, with the date) without sending a delete", e instanceof ArchiveRetained && (e as ArchiveRetained).retainUntil.getTime() === until.getTime() && h.bucket.seen.slice(before).every((r) => r.method !== "DELETE"), String(e));
}
{
  const h = s3Harness();
  await h.bucket.rawPut("audit/c/tampered.jsonl", Buffer.from("changed"), { "x-amz-meta-sha256": sha256Of(Buffer.from("original")), "x-amz-object-lock-mode": "COMPLIANCE", "x-amz-object-lock-retain-until-date": new Date(T0 + DAY).toISOString(), "x-amz-checksum-sha256": Buffer.from(sha256Of(Buffer.from("changed")), "hex").toString("base64") });
  const tampered = await errorOf(() => h.archive.get("audit/c/tampered.jsonl"));
  await h.bucket.rawPut("audit/c/unlocked.jsonl", Buffer.from("plain"), { "x-amz-meta-sha256": sha256Of(Buffer.from("plain")) });
  const unlocked = await errorOf(() => h.archive.get("audit/c/unlocked.jsonl"));
  const unlockedRemove = await errorOf(() => h.archive.remove("audit/c/unlocked.jsonl"));
  await h.bucket.rawPut("audit/c/governance.jsonl", Buffer.from("soft"), { "x-amz-meta-sha256": sha256Of(Buffer.from("soft")), "x-amz-object-lock-mode": "GOVERNANCE", "x-amz-object-lock-retain-until-date": new Date(T0 + DAY).toISOString(), "x-amz-checksum-sha256": Buffer.from(sha256Of(Buffer.from("soft")), "hex").toString("base64") });
  const governance = await errorOf(() => h.archive.get("audit/c/governance.jsonl"));
  ok("get fail: bytes that no longer match their sha256 are never served (IntegrityMismatch)", tampered instanceof S3ArchiveError && /IntegrityMismatch/.test((tampered as Error).message), String(tampered));
  ok("get fail: an object with no compliance lock is never served as archived (NotLocked), and remove() refuses it (NoRetention) rather than guess", unlocked instanceof S3ArchiveError && /NotLocked/.test((unlocked as Error).message) && unlockedRemove instanceof S3ArchiveError && /NoRetention/.test((unlockedRemove as Error).message) && h.bucket.object("audit/c/unlocked.jsonl") !== null, { unlocked: String(unlocked), unlockedRemove: String(unlockedRemove) });
  h.bucket.failNext("GET", "NoSuchBucket");
  const missing = await errorOf(() => h.archive.get("audit/c/any.jsonl"));
  ok("get fail: an object under a GOVERNANCE lock (one a privileged caller can lift or shorten) is not served as archived (NotLocked)", governance instanceof S3ArchiveError && /NotLocked/.test((governance as Error).message), String(governance));
  ok("get fail: a missing bucket is an error, never \"absent\"", missing instanceof S3ArchiveError && /NoSuchBucket 404/.test((missing as Error).message), String(missing));
  h.bucket.failNext("PUT", "AccessDenied");
  const denied = await errorOf(() => h.archive.put("audit/c/denied.jsonl", Buffer.from("x"), new Date(T0 + DAY)));
  ok("errors pass: an S3 refusal names the operation, S3's error name and status only, never S3's own message", denied instanceof S3ArchiveError && (denied as Error).message === "archive: S3 put failed (AccessDenied 403)", String(denied));
}
{
  const h = s3Harness({ pageSize: 2 });
  for (let i = 5; i >= 1; i--) await h.archive.put(`audit/p/${i}.jsonl`, Buffer.from(String(i)), new Date(T0 + DAY));
  const keys = await h.archive.list("audit/p/"), pages = h.bucket.seen.filter((r) => r.query["list-type"] === "2").length;
  ok("list pass: every key is read across pages (5 keys, pages of 2), sorted", keys.join() === "audit/p/1.jsonl,audit/p/2.jsonl,audit/p/3.jsonl,audit/p/4.jsonl,audit/p/5.jsonl" && pages === 3, { keys, pages });
}

// ------------------------------------------------------- AUD-2s (R1.97): staging's keep cap, PLATFORM_AUDIT_ARCHIVE_KEEP_DAYS
{
  const h = s3Harness({ keepDays: 1 }), now = h.now();
  const asked = archiveKeepUntil(h.archive, now);
  await h.archive.put("audit-chain/c/head-1.json", Buffer.from("{}"), asked);
  const held = await h.archive.get("audit-chain/c/head-1.json");
  ok("AUD-2s cap pass: with KEEP_DAYS=1 every archive put (the anchor's, the closure copy's) asks retain-until now + 1 day, and S3 holds exactly that",
    asked.getTime() === T0 + DAY && held?.retainUntil.getTime() === T0 + DAY && h.archive.keepDays === 1, { asked, held: held?.retainUntil });
  const prod = s3Harness();
  ok("AUD-2s cap pass: unset (production), the put asks ARCHIVE_YEARS (7) from now, as today, and a 7-year put is accepted",
    prod.archive.keepDays === null && archiveKeepUntil(prod.archive, now).getTime() === addYears(now, ARCHIVE_YEARS).getTime() && ARCHIVE_YEARS === 7
    && (await prod.archive.put("audit-chain/c/head-7.json", Buffer.from("{}"), addYears(now, 7))).sha256.length === 64);
  const puts = () => h.bucket.seen.filter((r) => r.method === "PUT").length, before = puts();
  const past = await errorOf(() => h.archive.put("audit-chain/c/head-2.json", Buffer.from("{}"), new Date(T0 + DAY + 1)));
  const seven = await errorOf(() => h.archive.put("audit-chain/c/head-3.json", Buffer.from("{}"), addYears(now, ARCHIVE_YEARS)));
  ok("AUD-2s cap fail: a keep-until past the cap (1 day + 1 ms, or 7 years) is refused (RangeError naming the setting) before S3 is called",
    past instanceof RangeError && seven instanceof RangeError && /PLATFORM_AUDIT_ARCHIVE_KEEP_DAYS/.test(String(past)) && puts() === before, { past: String(past), seven: String(seven), puts: puts() - before });
  const bad = await Promise.all([0, 1.5, -1, 367].map((d) => errorOf(async () => new S3AuditArchive({ bucket: BUCKET, region: REGION, credentials: CREDENTIALS, keepDays: d }))));
  ok("AUD-2s cap fail: the adapter refuses a cap of 0, 1.5, -1 or 367 days", bad.every((e) => e instanceof Error && /keepDays/.test((e as Error).message)), bad.map(String));
}

// ------------------------------------------------------------------------------------------- the setting and the binding
{
  ok("setting pass: the binding reads only its three settings", ARCHIVE_SETTINGS.join() === "PLATFORM_AUDIT_ARCHIVE_BUCKET,PLATFORM_AUDIT_ARCHIVE_REGION,PLATFORM_AUDIT_ARCHIVE_KEEP_DAYS");
  const capped = auditArchiveOf({ PLATFORM_AUDIT_ARCHIVE_BUCKET: "xr-staging-archive", PLATFORM_AUDIT_ARCHIVE_KEEP_DAYS: "1" }, { credentials: CREDENTIALS });
  const uncapped = auditArchiveOf({ PLATFORM_AUDIT_ARCHIVE_BUCKET: "xr-production-archive", PLATFORM_AUDIT_ARCHIVE_KEEP_DAYS: " " }, { credentials: CREDENTIALS });
  ok("AUD-2s setting pass: PLATFORM_AUDIT_ARCHIVE_KEEP_DAYS=1 (staging) caps the archive at 1 day; unset or blank (production) leaves no cap", capped?.keepDays === 1 && uncapped?.keepDays === null);
  const B = { PLATFORM_AUDIT_ARCHIVE_BUCKET: "xr-staging-archive" };
  const stagingOk = auditArchiveOf({ ...B, PLATFORM_ENVIRONMENT: "test", PLATFORM_AUDIT_ARCHIVE_KEEP_DAYS: "1" }, { credentials: CREDENTIALS });
  const prodOk = auditArchiveOf({ ...B, PLATFORM_ENVIRONMENT: "production" }, { credentials: CREDENTIALS });
  ok("AUD-2s environment pass (breaker m1): PLATFORM_ENVIRONMENT=test with the cap, and production without one, start", stagingOk?.keepDays === 1 && prodOk?.keepDays === null);
  const stagingUncapped = await errorOf(async () => auditArchiveOf({ ...B, PLATFORM_ENVIRONMENT: "test" }, { credentials: CREDENTIALS }));
  const prodCapped = await errorOf(async () => auditArchiveOf({ ...B, PLATFORM_ENVIRONMENT: "production", PLATFORM_AUDIT_ARCHIVE_KEEP_DAYS: "1" }, { credentials: CREDENTIALS }));
  ok("AUD-2s environment fail (breaker m1): test without the cap (a 7-year lock on test lines), or production with one, stops the start-up by the setting's name",
    /KEEP_DAYS is required when PLATFORM_ENVIRONMENT=test/.test(String(stagingUncapped)) && /KEEP_DAYS must be unset when PLATFORM_ENVIRONMENT=production/.test(String(prodCapped)), { stagingUncapped: String(stagingUncapped), prodCapped: String(prodCapped) });
  const badKeep = await Promise.all(["0", "1.5", "abc", "367", "-1"].map((v) => errorOf(async () => auditArchiveOf({ PLATFORM_AUDIT_ARCHIVE_BUCKET: "xr-staging-archive", PLATFORM_AUDIT_ARCHIVE_KEEP_DAYS: v }, { credentials: CREDENTIALS }))));
  ok("AUD-2s setting fail: a cap of 0, 1.5, abc, 367 or -1 stops the start-up by the setting's name, never its value", badKeep.every((e) => /PLATFORM_AUDIT_ARCHIVE_KEEP_DAYS/.test(String(e)) && !/abc|367|1\.5/.test(String(e).replace(/1 to 366/, ""))), badKeep.map(String));
  ok("setting pass: no bucket set → no archive (null): PF-11c then closes no firm and raises firm_closure_blocked", auditArchiveOf({}) === null && auditArchiveOf({ PLATFORM_AUDIT_ARCHIVE_BUCKET: "  " }) === null);
  const good = auditArchiveOf({ PLATFORM_AUDIT_ARCHIVE_BUCKET: "xr-staging-archive" }, { credentials: CREDENTIALS });
  const west = auditArchiveOf({ PLATFORM_AUDIT_ARCHIVE_BUCKET: "xr-staging-archive", PLATFORM_AUDIT_ARCHIVE_REGION: "ca-west-1" }, { credentials: CREDENTIALS });
  ok("setting pass: a bucket set → S3AuditArchive in ca-central-1 unless a Canadian region is named", good instanceof S3AuditArchive && good.region === "ca-central-1" && good.bucket === "xr-staging-archive" && west?.region === "ca-west-1");
  const badBucket = await errorOf(async () => auditArchiveOf({ PLATFORM_AUDIT_ARCHIVE_BUCKET: "Bad.Bucket.Name" }));
  const badRegion = await errorOf(async () => auditArchiveOf({ PLATFORM_AUDIT_ARCHIVE_BUCKET: "xr-staging-archive", PLATFORM_AUDIT_ARCHIVE_REGION: "us-east-1" }));
  ok("setting fail: a malformed bucket, or a region outside Canada (P-559), stops the start-up by the setting's name, never its value", /PLATFORM_AUDIT_ARCHIVE_BUCKET/.test(String(badBucket)) && !/Bad\.Bucket/.test(String(badBucket)) && /PLATFORM_AUDIT_ARCHIVE_REGION/.test(String(badRegion)) && !/us-east-1/.test(String(badRegion)), { badBucket: String(badBucket), badRegion: String(badRegion) });
  const ctor = await errorOf(async () => new S3AuditArchive({ bucket: "xr-staging-archive", region: "eu-west-1", credentials: CREDENTIALS }));
  ok("setting fail: the adapter itself refuses a region outside Canada", ctor instanceof Error && /Canada/.test((ctor as Error).message), String(ctor));

  const saved = Object.fromEntries(ARCHIVE_SETTINGS.map((n) => [n, process.env[n]]));
  for (const n of ARCHIVE_SETTINGS) delete process.env[n];
  const { CLOSURE_ARCHIVE } = await import("../api/src/features/platform-firm-closure.ts");
  const feature = (await import("../api/src/features/platform-audit-archive.ts")).default;
  const p = (feature.providers ?? []) as { provide?: unknown; useFactory?: () => unknown }[];
  const unset = p[0]?.useFactory?.();
  process.env.PLATFORM_AUDIT_ARCHIVE_BUCKET = "xr-staging-archive";
  const wired = p[0]?.useFactory?.();
  for (const [n, v] of Object.entries(saved)) if (v === undefined) delete process.env[n]; else process.env[n] = v;
  ok("binding pass: platform-audit-archive.ts provides PF-11c's CLOSURE_ARCHIVE: the S3 archive when the bucket is set", p.length === 1 && p[0]!.provide === CLOSURE_ARCHIVE && wired instanceof S3AuditArchive && !("controllers" in feature));
  ok("binding fail: unset, it provides null (no archive), never a fake or a folder", unset === null, unset);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
