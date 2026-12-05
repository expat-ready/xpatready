// AUD-2 part 2 (map rows 97 and 105; R1.105; SA-11-5, SA-11-14, NFR5-08; P-571 (3)): the write-once archive
// (AuditArchivePort, ports/audit-archive.ts) on Amazon S3 in Canada with Object Lock in COMPLIANCE mode, through
// @aws-sdk/client-s3 (already through STANDARDS §1: product/design/tech-gate-files-s3-2026-11-22.md). The bucket itself
// (Object Lock on at creation, versioning, the default KMS key, the deny on changing its lock settings) is AUD-2c's.
// How each rule of the port is kept:
//  1. write once: every put is a conditional put (If-None-Match: *), so a key already written answers 412 and the
//     adapter throws ArchiveKeyExists; it never reads back and never replaces. A keep-until date not after now is refused
//     before any request (RangeError).
//  2. no deletion inside the keep period: every put carries x-amz-object-lock-mode COMPLIANCE and the keep-until date,
//     so S3 itself refuses a delete of that version until then, for every caller, the account's root included, and the
//     date can never be shortened. remove() reads the version's keep-until date first and refuses with ArchiveRetained
//     without asking S3; a delete S3 still refuses (403, clocks apart) is ArchiveRetained too. After the date, remove()
//     deletes that exact version (never a delete marker, which would leave the bytes in place).
//  3. get returns the bytes with their sha256 (kept as object metadata at put and checked against the bytes read: an
//     object whose bytes no longer match is never served), the keep-until date S3 holds for it and when it was written.
//  4. list(prefix, startAfter?) pages through ListObjectsV2 (StartAfter on its first page) and returns the keys sorted.
// A bucket without Object Lock refuses a put that carries lock headers (400), so a wrongly made bucket fails closed: the
// put throws, and PF-11c's close stops with firm_closure_blocked. An S3 error is rethrown with its name and status only
// (the SDK's own text can quote a request, PF-23). Tests use the recorded fake S3 (tests/fixtures/pff1-s3/, objectLock on)
// through the SDK's requestHandler, never the network: tests/check_aud2_s3_archive.ts runs the same contract on this
// adapter and on the in-memory fake.
import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client, type S3ClientConfig } from "@aws-sdk/client-s3";
import { ArchiveKey, ArchiveKeyExists, ArchiveRetained, RetainUntil, type ArchivedObject, type AuditArchivePort } from "../../../../../ports/audit-archive.ts";
import { BUCKET_NAME, CANADA_REGIONS, DEFAULT_FILES_REGION, S3_TIMEOUT_MS } from "../../files/s3-files.ts";
import { sha256Of } from "./sha256.ts";

/** The settings the binding reads (unset bucket: no archive is wired; PF-11c then closes no firm and raises its alert). */
export const ARCHIVE_SETTINGS = ["PLATFORM_AUDIT_ARCHIVE_BUCKET", "PLATFORM_AUDIT_ARCHIVE_REGION"] as const;

export type S3AuditArchiveOptions = {
  bucket: string;
  region?: string;
  /** The archive's clock (remove() compares it with a version's keep-until date). Unset: the machine's. */
  now?: () => Date;
  /** Unset: the task's role (the SDK's default provider chain); no key lives in a setting (PF-24). */
  credentials?: S3ClientConfig["credentials"];
  /** Recorded answers (tests, lanes): the SDK's request handler. */
  requestHandler?: S3ClientConfig["requestHandler"];
};

const statusOf = (e: unknown): number | null => (e as { $metadata?: { httpStatusCode?: number } } | null)?.$metadata?.httpStatusCode ?? null;
const nameOf = (e: unknown): string => (e instanceof Error && /^[A-Za-z0-9]{1,60}$/.test(e.name) ? e.name : "error");
/** The error callers see: the operation, S3's error name and status; never the SDK's own message. */
export class S3ArchiveError extends Error {
  constructor(op: string, e: unknown) {
    super(`archive: S3 ${op} failed (${nameOf(e)}${statusOf(e) ? ` ${statusOf(e)}` : ""})`);
    this.name = "S3ArchiveError";
  }
}
const named = (name: string) => Object.assign(new Error(name), { name });
const SHA256_HEX = /^[0-9a-f]{64}$/;

export class S3AuditArchive implements AuditArchivePort {
  readonly bucket: string;
  readonly region: string;
  private readonly client: S3Client;
  private readonly now: () => Date;

  constructor(o: S3AuditArchiveOptions) {
    if (!BUCKET_NAME.test(o.bucket ?? "")) throw new Error("archive: S3 needs a bucket name");
    this.region = o.region ?? DEFAULT_FILES_REGION;
    if (!CANADA_REGIONS.includes(this.region)) throw new Error("archive: S3 stays in Canada (P-559): ca-central-1 or ca-west-1");
    this.bucket = o.bucket;
    this.now = o.now ?? (() => new Date());
    this.client = new S3Client({
      region: this.region,
      ...(o.credentials ? { credentials: o.credentials } : {}),
      requestHandler: o.requestHandler ?? { requestTimeout: S3_TIMEOUT_MS, connectionTimeout: 5_000 },
    });
  }

  async put(key: string, bytes: Buffer, retainUntil: Date): Promise<{ sha256: string }> {
    const k = ArchiveKey.parse(key), until = RetainUntil.parse(retainUntil);
    if (!Buffer.isBuffer(bytes)) throw new TypeError("archive: bytes must be a Buffer");
    if (until.getTime() <= this.now().getTime()) throw new RangeError("archive: a keep-until date in the past or now is refused");
    const body = Buffer.from(bytes), sha256 = sha256Of(body);
    try {
      await this.client.send(new PutObjectCommand({
        Bucket: this.bucket, Key: k, Body: body, ContentLength: body.byteLength, ContentType: "application/octet-stream",
        Metadata: { sha256 }, IfNoneMatch: "*",
        ObjectLockMode: "COMPLIANCE", ObjectLockRetainUntilDate: new Date(until.getTime()),
        // Object Lock puts must carry an integrity checksum; S3 refuses bytes that do not match it.
        ChecksumSHA256: Buffer.from(sha256, "hex").toString("base64"),
      }));
    } catch (e) {
      if (statusOf(e) === 412) throw new ArchiveKeyExists(k);
      throw new S3ArchiveError("put", e);
    }
    return { sha256 };
  }

  async get(key: string): Promise<ArchivedObject | null> {
    const k = ArchiveKey.parse(key);
    let r;
    try { r = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: k })); }
    catch (e) { if (statusOf(e) === 404 && nameOf(e) === "NoSuchKey") return null; throw new S3ArchiveError("get", e); }   // a missing bucket is an error, never "absent"
    const bytes = Buffer.from(r.Body ? await r.Body.transformToByteArray() : new Uint8Array());
    const sha256 = r.Metadata?.sha256, until = r.ObjectLockRetainUntilDate, writtenAt = r.LastModified;
    // An object without our sha256, whose bytes no longer match it, or that is not under a compliance lock was not
    // written by this adapter: never served as archived.
    if (!sha256 || !SHA256_HEX.test(sha256) || sha256 !== sha256Of(bytes)) throw new S3ArchiveError("get", named("IntegrityMismatch"));
    if (r.ObjectLockMode !== "COMPLIANCE" || !(until instanceof Date) || Number.isNaN(until.getTime())) throw new S3ArchiveError("get", named("NotLocked"));
    return { key: k, bytes, sha256, retainUntil: new Date(until.getTime()), writtenAt: writtenAt instanceof Date ? new Date(writtenAt.getTime()) : new Date(0) };
  }

  async list(prefix: string, startAfter?: string): Promise<string[]> {
    const keys: string[] = [];
    let next: string | undefined;
    do {
      let page;
      try { page = await this.client.send(new ListObjectsV2Command({ Bucket: this.bucket, Prefix: prefix, ContinuationToken: next, ...(next || startAfter === undefined ? {} : { StartAfter: startAfter }) })); }
      catch (e) { throw new S3ArchiveError("list", e); }
      for (const o of page.Contents ?? []) if (o.Key?.startsWith(prefix) && (startAfter === undefined || o.Key > startAfter)) keys.push(o.Key);
      next = page.IsTruncated ? page.NextContinuationToken : undefined;
      if (page.IsTruncated && !next) throw new S3ArchiveError("list", named("ListWithoutToken"));
    } while (next);
    return keys.sort();
  }

  async remove(key: string): Promise<void> {
    const k = ArchiveKey.parse(key);
    let h;
    try { h = await this.client.send(new HeadObjectCommand({ Bucket: this.bucket, Key: k })); }
    catch (e) { if (statusOf(e) === 404) return; throw new S3ArchiveError("remove", e); }
    const until = h.ObjectLockRetainUntilDate;
    // No keep-until date we can read: refuse (fail closed), never delete on a guess.
    if (!(until instanceof Date) || Number.isNaN(until.getTime())) throw new S3ArchiveError("remove", named("NoRetention"));
    if (this.now().getTime() < until.getTime()) throw new ArchiveRetained(k, new Date(until.getTime()));
    if (!h.VersionId) throw new S3ArchiveError("remove", named("NoVersion"));   // a bucket without versioning has no Object Lock
    try { await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: k, VersionId: h.VersionId })); }
    catch (e) { if (statusOf(e) === 403) throw new ArchiveRetained(k, new Date(until.getTime())); throw new S3ArchiveError("remove", e); }
  }
}

export type ArchiveEnv = Readonly<Record<string, string | undefined>>;
const set = (env: ArchiveEnv, name: string): string | null => { const v = env[name]?.trim(); return v ? v : null; };

/** The archive PLATFORM_AUDIT_ARCHIVE_BUCKET names, or null when it is unset (no archive: PF-11c closes no firm). A
 *  malformed bucket or a region outside Canada stops the start-up by the setting's name, never its value. */
export function auditArchiveOf(env: ArchiveEnv = process.env, s3: Pick<S3AuditArchiveOptions, "requestHandler" | "credentials" | "now"> = {}): S3AuditArchive | null {
  const bucket = set(env, "PLATFORM_AUDIT_ARCHIVE_BUCKET");
  if (bucket === null) return null;
  if (!BUCKET_NAME.test(bucket)) throw new Error("configuration: PLATFORM_AUDIT_ARCHIVE_BUCKET must be a bucket name (3 to 63 lower-case letters, digits or hyphens; no dots)");
  const region = set(env, "PLATFORM_AUDIT_ARCHIVE_REGION") ?? DEFAULT_FILES_REGION;
  if (!CANADA_REGIONS.includes(region)) throw new Error("configuration: PLATFORM_AUDIT_ARCHIVE_REGION must be a region in Canada, ca-central-1 or ca-west-1 (P-559)");
  return new S3AuditArchive({ bucket, region, ...s3 });
}
