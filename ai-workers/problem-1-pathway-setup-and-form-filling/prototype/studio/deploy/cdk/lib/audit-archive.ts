// AUD-2c (map row 97; R1.97, R1.105, R1.22; SA-11-5, SA-11-14, NFR5-08; P-571 (3)): the audit archive bucket, written
// once and locked by S3 Object Lock in COMPLIANCE mode, in ca-central-1 (the stack's pinned region). Synth only here:
// nothing is deployed by a lane; the one live proof is proof/audit-archive-proof.ts, run by the founder on the Mac.
//  * the bucket is created with Object Lock on (it cannot be turned on later), versioned, encrypted with its own KMS key,
//    public access blocked, plain HTTP refused, retained on stack deletion, its requests logged (PF-F1c);
//  * default retention COMPLIANCE: production keeps config/audit-archive.json's productionRetentionYears (7, the
//    activity log's keep period, AUD-5; tests/check_aud2c_retention_parity.ts holds the two equal); staging keeps
//    stagingRetentionDays (1, Lead 61's ruling on #1875: staging never locks test lines for 7 years);
//  * the bucket policy denies s3:PutBucketObjectLockConfiguration to every principal: compliance mode already refuses a
//    shorter lock on a stored version; the deny stops a later stack change from weakening the default for new objects.
//    An account principal allowed s3:PutBucketPolicy (an administrator, the root) can still replace the bucket policy,
//    so the deny is defence in depth, not the lock (break F8);
//  * the lifecycle rule removes a version only after its lock can have ended (a year counted as 366 days, plus one day),
//    so it never shortens anything; S3 refuses an earlier removal of a locked version in any case;
//  * the key: rotation on, retained, and its policy denies kms:ScheduleKeyDeletion and kms:DisableKey to every principal
//    but the account root (break-glass, used only by proof/cleanup-proof.sh): a deleted key would make every archived
//    object unreadable, a way round the lock. PF-23c's alarm on that call is named for the Lead, not built here;
//  * grantArchiveWrite(role): put, put-retention, get, get-retention and list on this bucket only, the key's data-key actions through
//    S3 only, and an explicit deny of every delete, governance bypass, legal hold and lock-configuration change.
import { readFileSync } from "node:fs";
import { Duration, RemovalPolicy, Stack, aws_iam as iam, aws_kms as kms, aws_s3 as s3 } from "aws-cdk-lib";
import { Construct } from "constructs";
import { ABORT_UPLOAD_DAYS, type Template } from "./checks.ts";

export type ArchiveConfig = { productionRetentionYears: number; stagingRetentionDays: number; proofRetentionDays: number };
/** The shared numbers (AUD-5's keep period for production; Lead 61's 1 day for staging and the proof). */
export const ARCHIVE_CONFIG: ArchiveConfig = JSON.parse(readFileSync(new URL("../config/audit-archive.json", import.meta.url), "utf8"));
export type ArchiveRetention = { years: number } | { days: number };
export type ArchiveStage = "staging" | "production" | "proof";
export const retentionFor = (stage: ArchiveStage, c: ArchiveConfig = ARCHIVE_CONFIG): ArchiveRetention =>
  stage === "production" ? { years: c.productionRetentionYears } : { days: stage === "staging" ? c.stagingRetentionDays : c.proofRetentionDays };
/** The longest a lock of this retention can last, in days (a year counted as 366 days). */
export const lockDaysMax = (r: ArchiveRetention) => ("years" in r ? r.years * 366 : r.days);
/** A version may be removed by the lifecycle rule only the day after its lock can have ended. */
export const expiryDays = (r: ArchiveRetention) => lockDaysMax(r) + 1;

/** What the task role may do on the archive and its key, and what it is explicitly denied. */
// s3:GetObjectRetention: without it S3 leaves the lock mode and keep-until date out of GET and HEAD, and AUD-2's get()
// refuses the object as NotLocked (@aws-sdk/client-s3 HeadObjectOutput/GetObjectOutput.ObjectLockMode: "only if the
// requester has the s3:GetObjectRetention permission"; review round 1, Important 1)
export const ARCHIVE_ALLOW_OBJECTS = ["s3:GetObject", "s3:GetObjectRetention", "s3:PutObject", "s3:PutObjectRetention"];
export const ARCHIVE_ALLOW_BUCKET = ["s3:ListBucket"];
export const ARCHIVE_ALLOW_KEY = ["kms:Decrypt", "kms:Encrypt", "kms:GenerateDataKey"];
export const ARCHIVE_DENY = ["s3:BypassGovernanceRetention", "s3:DeleteObject", "s3:DeleteObjectTagging", "s3:DeleteObjectVersion", "s3:DeleteObjectVersionTagging", "s3:PutBucketObjectLockConfiguration", "s3:PutObjectLegalHold"]; // every s3:DeleteObject* (break F9)
/** Writes the bucket policy refuses to every principal but the granted task role. */
export const ARCHIVE_WRITE_ONLY_ROLE = ["s3:PutObject", "s3:PutObjectRetention"];
export const KEY_BREAK_GLASS_ONLY = ["kms:DisableKey", "kms:ScheduleKeyDeletion"];

export interface AuditArchiveProps { stage: ArchiveStage; accessLogs?: s3.IBucket; retention?: ArchiveRetention }

export class AuditArchive extends Construct {
  readonly bucket: s3.Bucket;
  readonly key: kms.Key;
  readonly retention: ArchiveRetention;

  constructor(scope: Construct, id: string, props: AuditArchiveProps) {
    super(scope, id);
    this.retention = props.retention ?? retentionFor(props.stage);
    this.key = new kms.Key(this, "Key", {
      alias: `alias/xr-${props.stage}-audit-archive`,
      description: `Expat Ready ${props.stage}: the audit archive (Object Lock, compliance mode)`,
      enableKeyRotation: true,
      removalPolicy: RemovalPolicy.RETAIN,
    });
    const root = new iam.ArnPrincipal(Stack.of(this).formatArn({ service: "iam", region: "", resource: "root" }));
    this.key.addToResourcePolicy(new iam.PolicyStatement({
      sid: "NoKeyDestructionButRoot", effect: iam.Effect.DENY, principals: [new iam.AnyPrincipal()], actions: KEY_BREAK_GLASS_ONLY, resources: ["*"],
      conditions: { ArnNotEquals: { "aws:PrincipalArn": root.arn } },
    }));
    const expire = Duration.days(expiryDays(this.retention));
    this.bucket = new s3.Bucket(this, "Bucket", {
      objectLockEnabled: true,
      versioned: true,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.KMS,
      encryptionKey: this.key,
      bucketKeyEnabled: true,
      enforceSSL: true,
      objectOwnership: s3.ObjectOwnership.BUCKET_OWNER_ENFORCED,
      removalPolicy: RemovalPolicy.RETAIN,
      ...(props.accessLogs ? { serverAccessLogsBucket: props.accessLogs, serverAccessLogsPrefix: "archive/" } : {}),
      lifecycleRules: [
        { id: "after-the-lock", expiration: expire, noncurrentVersionExpiration: expire },
        { id: "unfinished-uploads", abortIncompleteMultipartUploadAfter: Duration.days(ABORT_UPLOAD_DAYS) },
      ],
    });
    // aws-cdk-lib 2.275.0 renders a default retention in Days only; production's is written in Years (S3 counts calendar
    // years, so 7 years is exactly AUD-5's period, never 2555 days that fall short over leap days).
    (this.bucket.node.defaultChild as s3.CfnBucket).objectLockConfiguration = {
      objectLockEnabled: "Enabled",
      rule: { defaultRetention: { mode: "COMPLIANCE", ...("years" in this.retention ? { years: this.retention.years } : { days: this.retention.days }) } },
    };
    this.bucket.addToResourcePolicy(new iam.PolicyStatement({
      sid: "NoLockChange", effect: iam.Effect.DENY, principals: [new iam.AnyPrincipal()], actions: ["s3:PutBucketObjectLockConfiguration"], resources: [this.bucket.bucketArn],
    }));
  }

  /** The app's task role: write, set retention, read and list this archive only; never delete or loosen it. */
  grantArchiveWrite(role: iam.IRole): void {
    const region = Stack.of(this).region;
    role.addToPrincipalPolicy(new iam.PolicyStatement({ actions: ARCHIVE_ALLOW_OBJECTS, resources: [this.bucket.arnForObjects("*")] }));
    role.addToPrincipalPolicy(new iam.PolicyStatement({ actions: ARCHIVE_ALLOW_BUCKET, resources: [this.bucket.bucketArn] }));
    role.addToPrincipalPolicy(new iam.PolicyStatement({ actions: ARCHIVE_ALLOW_KEY, resources: [this.key.keyArn], conditions: { StringEquals: { "kms:ViaService": `s3.${region}.amazonaws.com` } } }));
    role.addToPrincipalPolicy(new iam.PolicyStatement({ effect: iam.Effect.DENY, actions: ARCHIVE_DENY, resources: [this.bucket.bucketArn, this.bucket.arnForObjects("*")] }));
    // the row: only the app's task role may write; the bucket itself refuses a put or a retention change by anyone else
    this.bucket.addToResourcePolicy(new iam.PolicyStatement({
      sid: "OnlyTheTaskRoleWrites", effect: iam.Effect.DENY, principals: [new iam.AnyPrincipal()], actions: ARCHIVE_WRITE_ONLY_ROLE, resources: [this.bucket.arnForObjects("*")],
      conditions: { ArnNotEquals: { "aws:PrincipalArn": role.roleArn } },
    }));
  }
}

// ---- the checks on a synthesized template (test/audit-archive.test.ts runs each on the real stacks and on broken copies)
type R = { Type: string; Properties?: Record<string, unknown> };
const json = (v: unknown) => JSON.stringify(v ?? null);
const arr = (v: unknown): unknown[] => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
const of = (t: Template, type: string) => Object.entries(t.Resources ?? {}).filter(([, r]) => r.Type === type) as [string, R][];
const getAtt = (v: unknown) => (v as { "Fn::GetAtt"?: [string, string] } | undefined)?.["Fn::GetAtt"];
const objectsOf = (id: string) => json({ "Fn::Join": ["", [{ "Fn::GetAtt": [id, "Arn"] }, "/*"]] });
const sorted = (v: unknown) => json(arr(v).map(String).sort());
/** The archive buckets of a template: every bucket with Object Lock on. */
export const archiveIds = (t: Template) => of(t, "AWS::S3::Bucket").filter(([, r]) => r.Properties?.ObjectLockEnabled === true).map(([id]) => id);
const keyOf = (b: R) => getAtt((b.Properties?.BucketEncryption as { ServerSideEncryptionConfiguration?: { ServerSideEncryptionByDefault?: { KMSMasterKeyID?: unknown } }[] })?.ServerSideEncryptionConfiguration?.[0]?.ServerSideEncryptionByDefault?.KMSMasterKeyID)?.[0];

/** DW1, DW4, DW5: exactly one archive bucket, locked in compliance mode for `want`, its key and policy as above. */
export function archiveFindings(t: Template, want: ArchiveRetention): string[] {
  const out: string[] = [], ids = archiveIds(t);
  if (ids.length !== 1) return [`${ids.length} archive buckets (Object Lock on), not 1`];
  const id = ids[0], b = t.Resources![id] as R, p = b.Properties ?? {};
  const rule = (p.ObjectLockConfiguration as { ObjectLockEnabled?: string; Rule?: { DefaultRetention?: Record<string, unknown> } } | undefined);
  if (rule?.ObjectLockEnabled !== "Enabled") out.push(`${id}: ObjectLockConfiguration is not Enabled`);
  const dr = rule?.Rule?.DefaultRetention;
  const wantRetention = { Mode: "COMPLIANCE", ...("years" in want ? { Years: want.years } : { Days: want.days }) };
  const keyed = (v: unknown) => json(v && typeof v === "object" ? Object.fromEntries(Object.entries(v).sort(([x], [y]) => x.localeCompare(y))) : v);
  if (keyed(dr) !== keyed(wantRetention)) out.push(`${id}: default retention is ${json(dr)}, not ${json(wantRetention)}`);
  if ((p.VersioningConfiguration as { Status?: string } | undefined)?.Status !== "Enabled") out.push(`${id}: versioning not enabled`);
  const block = (p.PublicAccessBlockConfiguration ?? {}) as Record<string, unknown>;
  for (const k of ["BlockPublicAcls", "BlockPublicPolicy", "IgnorePublicAcls", "RestrictPublicBuckets"]) if (block[k] !== true) out.push(`${id}: ${k} is not true`);
  // retained on stack deletion and on replacement (break F5: a replacing update would delete the old bucket)
  for (const k of ["DeletionPolicy", "UpdateReplacePolicy"] as const) if ((t.Resources![id] as Record<string, unknown>)[k] !== "Retain") out.push(`${id}: not retained (${k} ${json((t.Resources![id] as Record<string, unknown>)[k])})`);
  if (json(p.ReplicationConfiguration) !== "null") out.push(`${id}: replicated elsewhere`);
  if (p.IntelligentTieringConfigurations !== undefined || p.InventoryConfigurations !== undefined) out.push(`${id}: tiering or inventory configured (objects moved or listed elsewhere; break F4)`);
  // DW5: no lifecycle action removes a version before the lock can have ended
  const min = expiryDays(want);
  for (const r of ((p.LifecycleConfiguration as { Rules?: Record<string, unknown>[] } | undefined)?.Rules ?? [])) {
    const days = [r.ExpirationInDays, (r.NoncurrentVersionExpiration as { NoncurrentDays?: number } | undefined)?.NoncurrentDays, (r.NoncurrentVersionExpirationInDays as number | undefined)];
    for (const d of days) if (d !== undefined && !(typeof d === "number" && d >= min)) out.push(`${id}: lifecycle rule ${json(r.Id)} removes a version after ${json(d)} days, inside the lock (at least ${min})`);
    if (r.ExpirationDate !== undefined || r.Transitions !== undefined || r.Transition !== undefined || r.NoncurrentVersionTransitions !== undefined || r.NoncurrentVersionTransition !== undefined) out.push(`${id}: lifecycle rule ${json(r.Id)} has a date or a transition`);
  }
  // DW4: the bucket policy refuses plain HTTP and denies every principal the lock-configuration call
  // exactly one policy on the bucket: S3 keeps one, so a second would replace the construct's on deploy (break F1)
  const policies = of(t, "AWS::S3::BucketPolicy").filter(([, x]) => json(x.Properties?.Bucket).includes(`"${id}"`));
  if (policies.length !== 1) out.push(`${id}: ${policies.length} bucket policies, not 1`);
  const st = of(t, "AWS::S3::BucketPolicy").filter(([, x]) => json(x.Properties?.Bucket) === json({ Ref: id })).flatMap(([, x]) => arr((x.Properties?.PolicyDocument as { Statement?: unknown })?.Statement) as Record<string, unknown>[]);
  const anyone = (x: unknown) => x === "*" || json(x) === '{"AWS":"*"}';
  if (!st.some((s) => s.Effect === "Deny" && anyone(s.Principal) && json(s.Condition) === json({ Bool: { "aws:SecureTransport": "false" } }) && sorted(s.Action) === sorted("s3:*") && json(s.Resource).includes(objectsOf(id)))) out.push(`${id}: no policy refusing plain HTTP`);
  if (!st.some((s) => s.Effect === "Deny" && anyone(s.Principal) && s.Condition === undefined && arr(s.Action).some((a) => a === "s3:PutBucketObjectLockConfiguration" || a === "s3:*") && json(s.Resource) === json({ "Fn::GetAtt": [id, "Arn"] }))) out.push(`${id}: no deny on s3:PutBucketObjectLockConfiguration for every principal`);
  // DW4: its own key, retained, rotating, its deletion and disabling denied to all but the account root
  const keyId = keyOf(b), k = keyId ? (t.Resources![keyId] as R & { DeletionPolicy?: string }) : undefined;
  if (!k || k.Type !== "AWS::KMS::Key") { out.push(`${id}: not encrypted with a KMS key of this stack`); return out; }
  if (k.DeletionPolicy !== "Retain" || (k as Record<string, unknown>).UpdateReplacePolicy !== "Retain") out.push(`${keyId}: the archive key is not retained on stack deletion or replacement`);
  if (k.Properties?.Enabled === false) out.push(`${keyId}: the archive key is disabled`);
  if (k.Properties?.EnableKeyRotation !== true) out.push(`${keyId}: the archive key does not rotate`);
  if (k.Properties?.MultiRegion === true) out.push(`${keyId}: the archive key is multi-region`);
  const ks = arr((k.Properties?.KeyPolicy as { Statement?: unknown })?.Statement) as Record<string, unknown>[];
  const rootArn = { "Fn::Join": ["", ["arn:", { Ref: "AWS::Partition" }, ":iam::", { Ref: "AWS::AccountId" }, ":root"]] };
  if (!ks.some((s) => s.Effect === "Deny" && anyone(s.Principal) && json(s.Resource) === '"*"' && sorted(s.Action) === sorted(KEY_BREAK_GLASS_ONLY) && json(s.Condition) === json({ ArnNotEquals: { "aws:PrincipalArn": rootArn } }))) out.push(`${keyId}: the key policy does not deny ${KEY_BREAK_GLASS_ONLY.join(" and ")} to all but the account root`);
  if (of(t, "AWS::S3::Bucket").some(([other, r]) => other !== id && keyOf(r) === keyId)) out.push(`${keyId}: the archive key also encrypts another bucket`);
  return out;
}

/** DW3: every statement reaching an IAM role that names the archive bucket or its key is exactly one of the four
 *  grantArchiveWrite statements, on `role` only, and all four are there. Actions are compared as sets. */
export function archiveTaskFindings(t: Template, role: string | undefined, region = "ca-central-1"): string[] {
  const ids = archiveIds(t);
  if (ids.length !== 1) return [`${ids.length} archive buckets, not 1`];
  const id = ids[0], keyId = keyOf(t.Resources![id] as R) ?? "";
  const norm = (s: Record<string, unknown>) => json({ ...s, Action: arr(s.Action).map(String).sort() });
  const want = [
    { Action: ARCHIVE_ALLOW_OBJECTS, Effect: "Allow", Resource: JSON.parse(objectsOf(id)) },
    { Action: ARCHIVE_ALLOW_BUCKET, Effect: "Allow", Resource: { "Fn::GetAtt": [id, "Arn"] } },
    { Action: ARCHIVE_ALLOW_KEY, Condition: { StringEquals: { "kms:ViaService": `s3.${region}.amazonaws.com` } }, Effect: "Allow", Resource: { "Fn::GetAtt": [keyId, "Arn"] } },
    { Action: ARCHIVE_DENY, Effect: "Deny", Resource: [{ "Fn::GetAtt": [id, "Arn"] }, JSON.parse(objectsOf(id))] },
  ].map(norm);
  const out: string[] = [], got: string[] = [];
  const docs: [string, string, unknown][] = [];
  for (const [pid, p] of [...of(t, "AWS::IAM::Policy"), ...of(t, "AWS::IAM::ManagedPolicy")]) for (const r of arr(p.Properties?.Roles)) docs.push([pid, (r as { Ref?: string })?.Ref ?? json(r), p.Properties?.PolicyDocument]);
  for (const [rid, r] of of(t, "AWS::IAM::Role")) for (const ip of arr(r.Properties?.Policies)) docs.push([`${rid} inline`, rid, (ip as { PolicyDocument?: unknown }).PolicyDocument]);
  for (const [where, rid, doc] of docs) for (const s of arr((doc as { Statement?: unknown })?.Statement) as Record<string, unknown>[]) {
    const names = json(s.Resource).includes(`"${id}"`) || (!!keyId && json(s.Resource).includes(`"${keyId}"`));
    const wide = s.Effect === "Allow" && arr(s.Resource).includes("*") && arr(s.Action).some((a) => /^(s3|kms):|^\*$/i.test(String(a)));
    if (!names && !wide) continue;
    if (rid !== role) { out.push(`${where}: role ${rid} reaches the archive (${json(s.Action)}): only the service's task role may`); continue; }
    got.push(norm(s));
    if (!want.includes(norm(s))) out.push(`${where}: the grant ${json(s).slice(0, 200)} is not one of the archive grants`);
  }
  for (const w of want) if (!got.includes(w)) out.push(`the task role lacks ${w.slice(0, 160)}`);
  // the bucket refuses a write by anyone but that role
  const bp = of(t, "AWS::S3::BucketPolicy").filter(([, x]) => json(x.Properties?.Bucket) === json({ Ref: id })).flatMap(([, x]) => arr((x.Properties?.PolicyDocument as { Statement?: unknown })?.Statement) as Record<string, unknown>[]);
  const only = { Action: ARCHIVE_WRITE_ONLY_ROLE, Condition: { ArnNotEquals: { "aws:PrincipalArn": { "Fn::GetAtt": [role, "Arn"] } } }, Effect: "Deny", Principal: { AWS: "*" }, Resource: JSON.parse(objectsOf(id)) };
  if (!bp.some((s) => norm({ ...s, Sid: undefined }) === norm(only))) out.push(`${id}: the bucket policy does not refuse ${ARCHIVE_WRITE_ONLY_ROLE.join(" and ")} to every principal but the task role`);
  return out;
}
