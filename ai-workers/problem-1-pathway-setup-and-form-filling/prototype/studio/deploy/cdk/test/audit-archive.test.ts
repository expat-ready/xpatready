// AUD-2c's assertion tests (map row 97; R1.97, R1.105, R1.22; SA-11-5, SA-11-14, NFR5-08; P-571 (3)): the audit archive
// bucket, Object Lock in compliance mode, each check a pass on the real stacks and a fail on a broken copy (DW1-DW5 of
// design/briefs/AUD-2c.md), plus the proof stack and its scripts' refusal outside the founder's Mac. Synth only: no AWS
// account, key or network. Run: npm test (node --test test/), in deploy/cdk.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { App, Stack } from "aws-cdk-lib";
import { allStacks, buildApp } from "../lib/app.ts";
import { ARCHIVE_CONFIG, ARCHIVE_DENY, AuditArchive, archiveFindings, archiveIds, archiveTaskFindings, expiryDays, retentionFor } from "../lib/audit-archive.ts";
import { backupFindings, bucketFindings, bypassFindings, regionFindings, REGION_ALLOW, resourcePolicyFindings, typeFindings, type SynthStack, type Template } from "../lib/checks.ts";
import { archiveCapFindings, filesTaskFindings, malwareScanFindings, taskDefinitions } from "../lib/service-checks.ts";
import { buildProofApp, PROOF_STACK } from "../proof/audit-archive-proof.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const all: SynthStack[] = allStacks(buildApp().app);
const home = (stage: "staging" | "production") => all.find((s) => s.name === `xr-${stage}`)!;
const prod = home("production").template, staging = home("staging").template;
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));
type R = { Type: string; Properties?: Record<string, unknown>; DeletionPolicy?: string };
const res = (t: Template) => t.Resources as Record<string, R>;
const bucketOf = (t: Template) => res(t)[archiveIds(t)[0]];
const keyIdOf = (t: Template) => Object.entries(res(t)).find(([id, r]) => r.Type === "AWS::KMS::Key" && id.startsWith("AuditArchiveKey"))![0];
const policyOf = (t: Template) => Object.values(res(t)).find((r) => r.Type === "AWS::S3::BucketPolicy" && JSON.stringify(r.Properties!.Bucket) === JSON.stringify({ Ref: archiveIds(t)[0] }))!;
const statementsOf = (r: R, k = "PolicyDocument") => (r.Properties![k] as { Statement: Record<string, unknown>[] }).Statement;
const taskRole = (t: Template) => (taskDefinitions(t).service![1].Properties!.TaskRoleArn as { "Fn::GetAtt": [string] })["Fn::GetAtt"][0];
const taskPolicy = (t: Template) => Object.entries(res(t)).find(([id, r]) => r.Type === "AWS::IAM::Policy" && id.startsWith("AppTaskTaskRoleDefaultPolicy"))![1];
const env = (t: Template) => new Map(((taskDefinitions(t).service![1].Properties!.ContainerDefinitions as { Environment: { Name: string; Value: unknown }[] }[])[0].Environment).map((e) => [e.Name, e.Value]));
const has = (f: string[], want: string) => assert.ok(f.some((l) => l.includes(want)), `missing "${want}" in:\n${f.join("\n")}`);
const PROD = retentionFor("production"), STAGING = retentionFor("staging");

// ---- DW1: Object Lock on, compliance mode, the retention equal to the shared config (AUD-5's 7 years; Lead 61's 1 day)
test("AUD-2c DW1 pass: each home stack has one archive bucket, Object Lock on, COMPLIANCE, production 7 years and staging 1 day as config/audit-archive.json says", () => {
  assert.deepEqual(ARCHIVE_CONFIG, JSON.parse(readFileSync(join(HERE, "..", "config", "audit-archive.json"), "utf8")));
  assert.deepEqual(PROD, { years: ARCHIVE_CONFIG.productionRetentionYears });
  assert.equal(ARCHIVE_CONFIG.productionRetentionYears, 7);
  assert.deepEqual(STAGING, { days: 1 });
  assert.deepEqual(archiveFindings(prod, PROD), []);
  assert.deepEqual(archiveFindings(staging, STAGING), []);
  assert.deepEqual((bucketOf(prod).Properties!.ObjectLockConfiguration as Record<string, unknown>), { ObjectLockEnabled: "Enabled", Rule: { DefaultRetention: { Mode: "COMPLIANCE", Years: 7 } } });
});
test("AUD-2c DW1 fail: governance mode, no default retention, 6 years, 2555 days, Object Lock off, a second locked bucket, or a stage's number swapped, is caught", () => {
  const edit = (f: (lock: { Rule?: { DefaultRetention?: Record<string, unknown> } } & Record<string, unknown>, b: R) => void) => { const t = clone(prod); f(bucketOf(t).Properties!.ObjectLockConfiguration as never, bucketOf(t)); return archiveFindings(t, PROD); };
  has(edit((l) => { l.Rule!.DefaultRetention!.Mode = "GOVERNANCE"; }), "default retention");
  has(edit((l) => { delete l.Rule; }), "default retention");
  has(edit((l) => { l.Rule!.DefaultRetention!.Years = 6; }), "default retention");
  has(edit((l) => { l.Rule!.DefaultRetention = { Mode: "COMPLIANCE", Days: 2555 }; }), "default retention");
  has(edit((l) => { l.ObjectLockEnabled = "Disabled"; }), "not Enabled");
  const off = clone(prod); bucketOf(off).Properties!.ObjectLockEnabled = false;
  has(archiveFindings(off, PROD), "0 archive buckets");
  const two = clone(prod); res(two).Second = clone(bucketOf(prod));
  has(archiveFindings(two, PROD), "2 archive buckets");
  has(archiveFindings(staging, PROD), "default retention");
  has(archiveFindings(prod, { years: 8 }), "default retention");
});

// ---- DW2: in ca-central-1 (PF-8a's region guard, unchanged), and a copy in us-east-1 fails it
test("AUD-2c DW2 pass: the archive's stacks and the proof stack are in ca-central-1 and the region guard passes on every stack", () => {
  assert.deepEqual(regionFindings(all, REGION_ALLOW), []);
  for (const s of [home("staging"), home("production")]) assert.equal(s.region, "ca-central-1");
  const proof = allStacks(buildProofApp().app);
  assert.equal(proof.length, 1); assert.equal(proof[0].region, "ca-central-1");
  assert.deepEqual(regionFindings(proof), []);
});
test("AUD-2c DW2 fail: the same construct in a us-east-1 stack is refused by the region guard", () => {
  const app = new App({ analyticsReporting: false });
  new AuditArchive(new Stack(app, "away", { env: { region: "us-east-1" } }), "AuditArchive", { stage: "production" });
  has(regionFindings(allStacks(app)), "us-east-1");
});

// ---- DW3: the task role: put, put-retention, get, list on this bucket; the data-key actions on its key; every delete denied
test("AUD-2c DW3 pass: in each stage only the service's task role reaches the archive, with exactly the four statements, the bucket refuses any other writer, and the setting names the bucket; AUD-2s: staging is wired with the cap", () => {
  for (const t of [prod, staging]) {
    assert.deepEqual(archiveTaskFindings(t, taskRole(t)), []);
    assert.deepEqual(env(t).get("PLATFORM_AUDIT_ARCHIVE_BUCKET"), { Ref: archiveIds(t)[0] });
    assert.equal(env(t).get("PLATFORM_AUDIT_ARCHIVE_REGION"), "ca-central-1");
    assert.deepEqual(archiveCapFindings(t), []);
  }
  // AUD-2s (R1.97): staging caps every keep-until date at stagingRetentionDays (1 day); production has no cap (ARCHIVE_YEARS)
  assert.equal(env(staging).get("PLATFORM_AUDIT_ARCHIVE_KEEP_DAYS"), String(ARCHIVE_CONFIG.stagingRetentionDays));
  assert.equal(env(prod).has("PLATFORM_AUDIT_ARCHIVE_KEEP_DAYS"), false);
  for (const s of [home("staging"), home("production")]) { assert.deepEqual(filesTaskFindings(s.template), []); assert.deepEqual(bucketFindings(s.template), []); assert.deepEqual(backupFindings(s, all), []); }
  assert.deepEqual(bypassFindings(all), []); assert.deepEqual(resourcePolicyFindings(all), []); assert.deepEqual(typeFindings(all), []);
  // the literal list, not the constant: AUD-2's adapter reads the lock back (get/head need s3:GetObjectRetention, review round 1)
  assert.deepEqual([...(statementsOf(taskPolicy(prod)).find((s) => JSON.stringify(s.Action).includes("s3:PutObjectRetention"))!.Action as string[])].sort(), ["s3:GetObject", "s3:GetObjectRetention", "s3:PutObject", "s3:PutObjectRetention"]);
  const deny = statementsOf(taskPolicy(prod)).find((s) => s.Effect === "Deny")!;
  assert.deepEqual([...(deny.Action as string[])].sort(), [...ARCHIVE_DENY].sort());
});
test("AUD-2c DW3 fail: s3:DeleteObject allowed, kms:GenerateDataKey missing, the deny dropped or narrowed, s3:* on the bucket, a wildcard grant, a second role, or the bucket's deny on other writers gone or moved, is caught", () => {
  const role = taskRole(prod);
  const edit = (f: (st: Record<string, unknown>[], t: Template) => void) => { const t = clone(prod); f(statementsOf(taskPolicy(t)), t); return archiveTaskFindings(t, role); };
  const objects = (st: Record<string, unknown>[]) => st.find((s) => (s.Action as string[]).includes?.("s3:PutObjectRetention"))!;
  has(edit((st) => { (objects(st).Action as string[]).push("s3:DeleteObject"); }), "is not one of the archive grants");
  // review round 1, Important 1: without s3:GetObjectRetention, S3 hides the lock from get() and no firm can be closed
  has(edit((st) => { objects(st).Action = (objects(st).Action as string[]).filter((a) => a !== "s3:GetObjectRetention"); }), "is not one of the archive grants");
  has(edit((st) => { const k = st.find((s) => (s.Action as string[]).includes?.("kms:Encrypt"))!; k.Action = (k.Action as string[]).filter((a) => a !== "kms:GenerateDataKey"); }), "kms:GenerateDataKey");
  has(edit((st) => { st.splice(st.findIndex((s) => s.Effect === "Deny"), 1); }), "lacks");
  has(edit((st) => { const d = st.find((s) => s.Effect === "Deny")!; d.Action = (d.Action as string[]).filter((a) => a !== "s3:DeleteObjectVersion"); }), "is not one of the archive grants");
  has(edit((st) => { objects(st).Action = "s3:*"; }), "is not one of the archive grants");
  has(edit((st) => { st.push({ Action: "s3:*", Effect: "Allow", Resource: "*" }); }), "is not one of the archive grants");
  has(edit((_st, t) => { const p = clone(taskPolicy(t)); p.Properties!.Roles = [{ Ref: "SomeOtherRole" }]; res(t).Other = p; }), "only the service's task role may");
  // the bucket's own deny on any other writer: removed, or naming another role
  const bp = (t: Template) => statementsOf(policyOf(t));
  for (const f of [(t: Template) => { bp(t).splice(bp(t).findIndex((s) => s.Sid === "OnlyTheTaskRoleWrites"), 1); }, (t: Template) => { bp(t).find((s) => s.Sid === "OnlyTheTaskRoleWrites")!.Condition = { ArnNotEquals: { "aws:PrincipalArn": "arn:aws:iam::1:role/other" } }; }]) {
    const t = clone(prod); f(t); has(archiveTaskFindings(t, role), "but the task role");
  }
  // and the estate's own allow list refuses an action outside it on the task role
  const t = clone(prod); objects(statementsOf(taskPolicy(t))).Action = ["s3:GetObject", "s3:GetObjectRetention", "s3:PutObject", "s3:PutObjectRetention", "s3:DeleteObject"];
  has(bypassFindings(all.map((s) => (s.name === "xr-production" ? { ...s, template: t } : s))), "allows s3:DeleteObject");
});

test("AUD-2s DW3 cap fail: staging wired without the cap (a 7-year lock on test lines), with another cap, production given a cap, or a stage's bucket or region unnamed, is caught", () => {
  const editEnv = (base: Template, f: (e: { Name: string; Value: unknown }[]) => void) => {
    const t = clone(base); f((taskDefinitions(t).service![1].Properties!.ContainerDefinitions as { Environment: { Name: string; Value: unknown }[] }[])[0].Environment); return archiveCapFindings(t);
  };
  const drop = (n: string) => (e: { Name: string }[]) => { e.splice(e.findIndex((x) => x.Name === n), 1); };
  has(editEnv(staging, drop("PLATFORM_AUDIT_ARCHIVE_KEEP_DAYS")), "would lock test lines for years");
  has(editEnv(staging, (e) => { e.find((x) => x.Name === "PLATFORM_AUDIT_ARCHIVE_KEEP_DAYS")!.Value = "2555"; }), "would lock test lines for years");
  has(editEnv(prod, (e) => { e.push({ Name: "PLATFORM_AUDIT_ARCHIVE_KEEP_DAYS", Value: "1" }); }), "production keeps ARCHIVE_YEARS");
  has(editEnv(staging, drop("PLATFORM_AUDIT_ARCHIVE_BUCKET")), "PLATFORM_AUDIT_ARCHIVE_BUCKET is null");
  has(editEnv(prod, (e) => { e.find((x) => x.Name === "PLATFORM_AUDIT_ARCHIVE_REGION")!.Value = "us-east-1"; }), "PLATFORM_AUDIT_ARCHIVE_REGION");
  has(editEnv(staging, (e) => { e.push({ Name: "PLATFORM_AUDIT_ARCHIVE_KEEP_DAYS", Value: "2555" }); }), "named twice");
  // review round 1, I2: a second container sharing the task role (with the bucket, without the cap), first or second
  for (const first of [false, true]) {
    const t = clone(staging), defs = taskDefinitions(t).service![1].Properties!.ContainerDefinitions as { Name: string; Environment: { Name: string; Value: unknown }[] }[];
    const side = { ...clone(defs[0]), Name: "side", Environment: defs[0].Environment.filter((x) => x.Name !== "PLATFORM_AUDIT_ARCHIVE_KEEP_DAYS") };
    if (first) defs.unshift(side); else defs.push(side);
    const f = archiveCapFindings(t); has(f, "containers, not 1"); has(f, "side: the archive is kept 1 days but PLATFORM_AUDIT_ARCHIVE_KEEP_DAYS is null");
  }
  { const t = clone(staging); (taskDefinitions(t).service![1].Properties!.ContainerDefinitions as { Secrets?: { Name: string; ValueFrom: unknown }[] }[])[0].Secrets!.push({ Name: "PLATFORM_AUDIT_ARCHIVE_KEEP_DAYS", ValueFrom: "x" }); has(archiveCapFindings(t), "given as a secret"); }
  { const t = clone(staging); (taskDefinitions(t).migration![1].Properties!.ContainerDefinitions as { Environment: { Name: string; Value: unknown }[] }[])[0].Environment.push({ Name: "PLATFORM_AUDIT_ARCHIVE_BUCKET", Value: "x" }); has(archiveCapFindings(t), "only the service's container may"); }
});

// ---- DW4: public access blocked, plain HTTP refused, versioning on, bucket and key retained, the key's destruction denied
// ---- with PF-F3g: the malware guard lets the archive's one exempt deny through only exactly as audit-archive.ts writes it
test("AUD-2c with PF-F3g pass: the malware guard accepts production's archive deny that exempts the service's task role alone", () => {
  assert.deepEqual(malwareScanFindings(prod), []);
});
test("AUD-2c with PF-F3g fail: that deny exempting another role, under another Sid, on another action, or on a bucket without the lock, is caught by the malware guard", () => {
  const edit = (f: (st: Record<string, unknown>, t: Template) => void) => { const t = clone(prod); f(statementsOf(policyOf(t)).find((s) => s.Sid === "OnlyTheTaskRoleWrites")!, t); return malwareScanFindings(t); };
  has(edit((st) => { st.Condition = { ArnNotEquals: { "aws:PrincipalArn": { "Fn::GetAtt": ["SomeOtherRole12345678", "Arn"] } } }; }), "names a principal condition");
  has(edit((st) => { st.Sid = "OnlyTheTaskRoleWritesToo"; }), "names a principal condition");
  has(edit((st) => { st.Action = ["s3:PutObject", "s3:DeleteObject"]; }), "names a principal condition");
  has(edit((_st, t) => { delete (bucketOf(t).Properties as Record<string, unknown>).ObjectLockConfiguration; delete (bucketOf(t).Properties as Record<string, unknown>).ObjectLockEnabled; }), "names a principal condition");
});

test("AUD-2c DW4 pass: blocked, TLS only, versioned, retained, the lock-configuration deny, and a retained rotating key whose deletion and disabling only the root may ask", () => {
  for (const t of [prod, staging]) {
    assert.deepEqual(archiveFindings(t, t === prod ? PROD : STAGING), []);
    assert.equal(bucketOf(t).DeletionPolicy, "Retain");
    assert.equal(res(t)[keyIdOf(t)].DeletionPolicy, "Retain");
  }
});
test("AUD-2c DW4 fail: public access open, the TLS or lock deny gone, versioning off, bucket or key not retained, key rotation off, the key deny gone or narrowed to everyone, or a replication rule, is caught", () => {
  const edit = (f: (t: Template) => void) => { const t = clone(prod); f(t); return archiveFindings(t, PROD); };
  has(edit((t) => { (bucketOf(t).Properties!.PublicAccessBlockConfiguration as Record<string, unknown>).RestrictPublicBuckets = false; }), "RestrictPublicBuckets is not true");
  has(edit((t) => { statementsOf(policyOf(t)).splice(0, 1); }), "plain HTTP");
  has(edit((t) => { const st = statementsOf(policyOf(t)); st.splice(st.findIndex((s) => s.Sid === "NoLockChange"), 1); }), "s3:PutBucketObjectLockConfiguration");
  has(edit((t) => { statementsOf(policyOf(t)).find((s) => s.Sid === "NoLockChange")!.Principal = { AWS: "arn:aws:iam::1:role/x" }; }), "s3:PutBucketObjectLockConfiguration");
  has(edit((t) => { bucketOf(t).Properties!.VersioningConfiguration = { Status: "Suspended" }; }), "versioning not enabled");
  has(edit((t) => { bucketOf(t).DeletionPolicy = "Delete"; }), "not retained");
  has(edit((t) => { res(t)[keyIdOf(t)].DeletionPolicy = "Delete"; }), "key is not retained");
  has(edit((t) => { res(t)[keyIdOf(t)].Properties!.EnableKeyRotation = false; }), "does not rotate");
  has(edit((t) => { const st = statementsOf(res(t)[keyIdOf(t)], "KeyPolicy"); st.splice(st.findIndex((s) => s.Sid === "NoKeyDestructionButRoot"), 1); }), "does not deny");
  has(edit((t) => { delete statementsOf(res(t)[keyIdOf(t)], "KeyPolicy").find((s) => s.Sid === "NoKeyDestructionButRoot")!.Condition; }), "does not deny");
  has(edit((t) => { bucketOf(t).Properties!.ReplicationConfiguration = { Role: "x", Rules: [] }; }), "replicated");
  // break round 1: a second policy on the bucket (S3 keeps one), replacement not retained, tiering, a disabled key
  has(edit((t) => { const p = clone(policyOf(t)); statementsOf(p).splice(statementsOf(p).findIndex((s) => s.Sid === "NoLockChange"), 1); res(t).SecondPolicy = p; }), "2 bucket policies");
  has(edit((t) => { (bucketOf(t) as Record<string, unknown>).UpdateReplacePolicy = "Delete"; }), "UpdateReplacePolicy");
  has(edit((t) => { (res(t)[keyIdOf(t)] as Record<string, unknown>).UpdateReplacePolicy = "Delete"; }), "key is not retained");
  has(edit((t) => { bucketOf(t).Properties!.IntelligentTieringConfigurations = [{ Id: "x", Status: "Enabled", Tierings: [{ AccessTier: "DEEP_ARCHIVE_ACCESS", Days: 180 }] }]; }), "tiering");
  has(edit((t) => { res(t)[keyIdOf(t)].Properties!.Enabled = false; }), "is disabled");
});

// ---- DW5: the lifecycle never removes a version inside its lock
test("AUD-2c DW5 pass: current and old versions expire one day after the longest lock (7 x 366 + 1 days; staging 2 days)", () => {
  assert.equal(expiryDays(PROD), 7 * 366 + 1); assert.equal(expiryDays(STAGING), 2);
  const rule = (t: Template) => ((bucketOf(t).Properties!.LifecycleConfiguration as { Rules: Record<string, unknown>[] }).Rules).find((r) => r.Id === "after-the-lock")!;
  assert.deepEqual([rule(prod).ExpirationInDays, (rule(prod).NoncurrentVersionExpiration as { NoncurrentDays: number }).NoncurrentDays], [2563, 2563]);
  assert.deepEqual([rule(staging).ExpirationInDays, (rule(staging).NoncurrentVersionExpiration as { NoncurrentDays: number }).NoncurrentDays], [2, 2]);
});
test("AUD-2c DW5 fail: an expiry at 30 days, old versions after 35, 2555 days (short of 7 calendar years), an expiry date, or a transition, is caught", () => {
  const edit = (r: Record<string, unknown>) => { const t = clone(prod); (bucketOf(t).Properties!.LifecycleConfiguration as { Rules: Record<string, unknown>[] }).Rules.push({ Id: "x", Status: "Enabled", ...r }); return archiveFindings(t, PROD); };
  has(edit({ ExpirationInDays: 30 }), "inside the lock");
  has(edit({ NoncurrentVersionExpiration: { NoncurrentDays: 35 } }), "inside the lock");
  has(edit({ ExpirationInDays: 2555 }), "inside the lock");
  has(edit({ ExpirationDate: "2027-01-01" }), "a date or a transition");
  has(edit({ Transitions: [{ StorageClass: "GLACIER", TransitionInDays: 1 }] }), "a date or a transition");
  has(edit({ NoncurrentVersionTransition: { StorageClass: "GLACIER", TransitionInDays: 1 } }), "a date or a transition"); // break F3
});

// ---- the one-off proof stack (part 2): the same construct at 1 day, and its scripts refuse to run outside the Mac
test("AUD-2c proof pass: the proof stack holds only the archive (1-day compliance, 2-day lifecycle) and its two outputs; synth needs no account", () => {
  const t = allStacks(buildProofApp().app)[0].template;
  assert.equal(allStacks(buildProofApp().app)[0].name, PROOF_STACK);
  assert.deepEqual(archiveFindings(t, retentionFor("proof")), []);
  assert.deepEqual(retentionFor("proof"), { days: 1 }); assert.equal(expiryDays(retentionFor("proof")), 2);
  assert.deepEqual(Object.values(res(t)).map((r) => r.Type).sort(), ["AWS::KMS::Alias", "AWS::KMS::Key", "AWS::S3::Bucket", "AWS::S3::BucketPolicy"]);
  assert.deepEqual(Object.keys((t as { Outputs?: object }).Outputs ?? {}).sort(), ["BucketName", "KeyId"]);
  // cleanup-proof.sh schedules a key's deletion only when its description is exactly the proof key's (break F2)
  const desc = /PROOF_KEY_DESCRIPTION="([^"]+)"/.exec(readFileSync(join(HERE, "..", "proof", "cleanup-proof.sh"), "utf8"))![1];
  assert.equal(Object.values(res(t)).find((r) => r.Type === "AWS::KMS::Key")!.Properties!.Description, desc);
  assert.notEqual(res(prod)[keyIdOf(prod)].Properties!.Description, desc); assert.notEqual(res(staging)[keyIdOf(staging)].Properties!.Description, desc);
  assert.equal((t as { Parameters?: unknown }).Parameters, undefined); assert.equal((t as { Rules?: unknown }).Rules, undefined); // no BootstrapVersion: deploys unbootstrapped
});
test("AUD-2c proof fail: a proof at 7 years would be caught, and both scripts refuse when CI is set without calling AWS", () => {
  has(archiveFindings(allStacks(buildProofApp().app)[0].template, PROD), "default retention");
  for (const script of ["prove-object-lock.sh", "cleanup-proof.sh"]) {
    const r = spawnSync("bash", [join(HERE, "..", "proof", script)], { env: { ...process.env, CI: "true", PATH: "/usr/bin:/bin" }, encoding: "utf8" });
    assert.equal(r.status, 2, script); assert.match(r.stdout, /refused: CI is set/, script);
  }
});
