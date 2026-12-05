// PF-F3 follow-up (R1.66; map row 66; P-624, Q6; Lead 23's answers, 5 Dec): the real ScanPort adapter on S3, AWS GuardDuty
// Malware Protection for S3, read through its scan tag (GuardDutyMalwareScanStatus) with S3 GetObjectTagging, and what the
// scan job does with its answers. Named tests, a pass and a fail each:
//   GD1 ScanPort's contract holds for GuardDutyScan over S3Files on the recorded fake S3 (GuardDuty tagging as it scans);
//       an adapter that never sees a tag breaks it
//   GD2 each tag value: NO_THREATS_FOUND CLEAN; THREATS_FOUND INFECTED "Virus found (GuardDuty)"; UNSUPPORTED, ACCESS_DENIED,
//       FAILED ERROR final; no tag (or only other tags) PENDING; an unknown value, a lower-case or padded one, the tag twice
//       ERROR (never CLEAN); an absent object or another firm's ERROR not_found; an S3 refusal ERROR, never thrown; the
//       request is one GET <firm>/<key>?tagging read by the SDK's own parser, and no byte of the file is read
//   GD3 PENDING through the job runner: the file stays SCANNING (never served, no onClean), one more look a minute later
//       under its own key; once GuardDuty tags it the next look makes it CLEAN, once
//   GD4 the looks stop after PENDING_CHECKS (rule 4's hourly re-queue takes over)
//   GD5 untagged for 10 minutes is the scanner down: the look (in its firm's scope) raises nothing; another file scanned
//       clean does not end the outage; the next sweep raises one job_stuck alert (PF-F3.scanner_down) and tells each Owner
//       of both waiting firms (break M2); a younger PENDING is not down; later looks raise no second alert
//   GD6 UNSUPPORTED, ACCESS_DENIED, FAILED: SCAN_PENDING at once, no retry queued, one job_stuck alert
//       (PF-F3.scan_unscannable, the file's id), not the scanner down; never CLEAN
//   GD7 THREATS_FOUND through the job: QUARANTINED, named "Virus found (GuardDuty)", one file.quarantined event
//   GD8 the feature binds GuardDutyScan on S3 (the recorded client), never the stand-in; the stand-in on the local store
//   GD9 a refused tag read between looks: the retry's look has its own key, the file goes back to SCANNING, ends CLEAN
//   GD10 a SCAN_PENDING file past its last look goes back to SCANNING and rule 4's hourly re-queue makes it CLEAN
//   GD11 a refused read on an hourly re-queue's look gets its own retry (keyed under its hour) though the first chain spent
//        retry :2, and the file ends CLEAN
// A scratch database (every migration), PF-12's walls as xr_app, the recorded fake S3 (tests/fixtures/pff1-s3/), fake
// jobs, alerts and clock. No network, no AWS account, no key, US$0.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pff3_guardduty.ts
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fakeS3 } from "./fixtures/pff1-s3/fake-s3.ts";

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 700)}` : ""}`); };

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_pff3g_${process.pid}`;
const urlOf = (d: string) => `postgresql://xr_studio@127.0.0.1:54329/${d}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8" }).trim();
execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = urlOf(DB);
for (const k of ["PLATFORM_IDENTITY", "PLATFORM_ENVIRONMENT", "PLATFORM_SAMPLE_SEED", "PLATFORM_LOCAL_SECRET", "PLATFORM_FILES", "NODE_ENV"]) delete process.env[k];

const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { appDatabaseUrl, WalledPool, withFirm } = await import("../api/src/platform/firm-scope.ts");
const { UploadDoors } = await import("../api/src/platform/files/uploads/doors.ts");
const { ScanJob, SCAN_QUEUE, SCANNER_DOWN_MS, PENDING_RECHECK_MS, PENDING_CHECKS, UNSCANNABLE_RULE, scanJobKey, staleChainOf } = await import("../api/src/platform/files/scan/scan-job.ts");
const { GuardDutyScan, GUARDDUTY_TAG, GUARDDUTY_INFECTED_NAME } = await import("../api/src/platform/files/scan/guardduty-scan.ts");
const { EicarOnlyScan } = await import("../api/src/platform/files/scan/local-scan.ts");
const { S3Files, objectKey, DEFAULT_FILES_REGION } = await import("../api/src/platform/files/s3-files.ts");
const { RECORDED_S3 } = await import("../api/src/platform/files/choose.ts");
const { Secret } = await import("../api/src/platform/config/secret.ts");
const { PrismaNotificationPort } = await import("../api/src/platform/notifications/store.ts");
const { PrismaNotificationPrefs } = await import("../api/src/platform/settings/notifications/prefs.ts");
const { NOTIFICATION_KIND } = await import("../ports/notifications.ts");
const { FILE_EVENT } = await import("../ports/events/files.ts");
const { EICAR, holdsEicar } = await import("../ports/scan.ts");
const { fakeAlerts } = await import("../ports/alert.ts");
const { FakeClock } = await import("../ports/clock.ts");
const { fakeJobs } = await import("../ports/jobs.ts");
const { runContract } = await import("../ports/contracts/contract.ts");
const { scanPortContract } = await import("../ports/contracts/scan-port.contract.ts");

const BUCKET = "pff3g-recorded-documents", KMS = "0b6f6d1e-6d1a-4c55-9a59-6a4f3c2d1eaa";
const CREDS = { accessKeyId: new Secret("PFF3G_ACCESS_KEY_ID", `AKIA${randomBytes(8).toString("hex").toUpperCase()}`), secretAccessKey: new Secret("PFF3G_SECRET_ACCESS_KEY", randomBytes(30).toString("base64")) };
const enc = (s: string) => new TextEncoder().encode(s);
const PDF = enc("%PDF-1.4\n%a Sample letter of invitation\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");
const sha = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");
const MIN = 60_000;
/** The outcome's retryQueued (the GONE outcome has none). */
const queuedOf = (o: { retryQueued?: boolean } | object) => (o as { retryQueued?: boolean }).retryQueued;
const store = () => { const s3 = fakeS3({ bucket: BUCKET, region: DEFAULT_FILES_REGION, requireKmsKeyId: KMS }); return { s3, files: new S3Files({ bucket: BUCKET, kmsKeyId: KMS, credentials: CREDS, requestHandler: s3.handler as never }) }; };
const status = (value: string) => [{ key: GUARDDUTY_TAG, value }];

const owner = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
const pool = new WalledPool({ connectionString: appDatabaseUrl(urlOf(DB), {}), max: 4, options: "-c TimeZone=UTC" });
const walled = new PrismaClient({ adapter: new PrismaPg(pool) });
try {
  const A0 = "0b6f6d1e-6d1a-4c55-9a59-6a4f3c2d1e01", B0 = "0b6f6d1e-6d1a-4c55-9a59-6a4f3c2d1e02";

  // ------------------------------------------------------------------------------------------------ GD1: the contract
  const r1 = await runContract(scanPortContract, "GuardDutyScan", () => {
    const { s3, files } = store();
    return { scan: new GuardDutyScan(files), put: async (firm: string, k: string, b: Uint8Array) => { await files.put(firm, k, b, "application/pdf"); s3.tag(objectKey(firm, k), status(holdsEicar(b) ? "THREATS_FOUND" : "NO_THREATS_FOUND")); } };
  }, ok);
  ok("PF-F3 GD1 pass: ScanPort's contract holds for GuardDutyScan over S3Files on the recorded fake S3 (4 cases)", r1.failed.length === 0 && r1.passed.length === 4, r1);
  const blind = await runContract(scanPortContract, "GuardDuty with tagging off", () => { const { files } = store(); return { scan: new GuardDutyScan(files), put: async (firm: string, k: string, b: Uint8Array) => { await files.put(firm, k, b, "application/pdf"); } }; }, null);
  ok("PF-F3 GD1 fail: with no tag ever written (tagging off) the contract breaks: a clean file is never CLEAN, EICAR never INFECTED", blind.failed.length === 2, blind);

  // ------------------------------------------------------------------------------------------------ GD2: each value
  {
    const { s3, files } = store(), scan = new GuardDutyScan(files);
    const put = async (firm = A0) => { const k = `gd2/${randomUUID()}.pdf`; await files.put(firm, k, PDF, "application/pdf"); return k; };
    const verdictFor = async (tags: { key: string; value: string }[] | null) => { const k = await put(); if (tags) s3.tag(objectKey(A0, k), tags); return scan.scan(A0, k); };
    const clean = await verdictFor(status("NO_THREATS_FOUND"));
    ok("PF-F3 GD2 pass: NO_THREATS_FOUND is CLEAN", clean.verdict === "CLEAN", clean);
    const bad = await verdictFor(status("THREATS_FOUND"));
    ok("PF-F3 GD2 pass: THREATS_FOUND is INFECTED, named \"Virus found (GuardDuty)\" (Lead 23)", bad.verdict === "INFECTED" && bad.name === GUARDDUTY_INFECTED_NAME && GUARDDUTY_INFECTED_NAME === "Virus found (GuardDuty)", bad);
    const finals = await Promise.all(["UNSUPPORTED", "ACCESS_DENIED", "FAILED"].map((v) => verdictFor(status(v))));
    ok("PF-F3 GD2 pass: UNSUPPORTED, ACCESS_DENIED and FAILED are a final ERROR, each with its own reason",
      finals.every((f) => f.verdict === "ERROR" && f.final === true) && JSON.stringify(finals.map((f) => f.verdict === "ERROR" && f.reason)) === JSON.stringify(["guardduty_unsupported", "guardduty_access_denied", "guardduty_failed"]), finals);
    const none = await verdictFor(null), others = await verdictFor([{ key: "project", value: "NO_THREATS_FOUND" }, { key: "guarddutymalwarescanstatus", value: "NO_THREATS_FOUND" }]);
    ok("PF-F3 GD2 pass: no tag yet, or only other tags (another key holding the clean word, the key in lower case), is PENDING", none.verdict === "PENDING" && others.verdict === "PENDING", { none, others });
    const odd = await Promise.all([status("no_threats_found"), status(" NO_THREATS_FOUND"), status("NO_THREATS_FOUND "), status(""), status("CLEAN"), [...status("NO_THREATS_FOUND"), ...status("THREATS_FOUND")], [...status("NO_THREATS_FOUND"), ...status("NO_THREATS_FOUND")]].map((t) => verdictFor(t)));
    ok("PF-F3 GD2 fail: a value in lower case, padded, empty or unknown, or the tag twice, is ERROR (not final), never CLEAN", odd.every((o) => o.verdict === "ERROR" && !o.final), odd);
    const k = await put(); s3.tag(objectKey(A0, k), status("NO_THREATS_FOUND"));
    const absent = await scan.scan(A0, `gd2/${randomUUID()}.pdf`), other = await scan.scan(B0, k);
    ok("PF-F3 GD2 fail: an absent object, and firm B asking for firm A's key (tagged clean), are ERROR not_found, never CLEAN",
      absent.verdict === "ERROR" && absent.reason === "not_found" && other.verdict === "ERROR" && other.reason === "not_found", { absent, other });
    let threw = false; const refused: unknown[] = [];
    // A 500 is asked again by the SDK itself (its standard retry, 3 attempts in all): queued three times, every attempt fails.
    try { for (const [e, n] of [["AccessDenied", 1], ["NoSuchBucket", 1], ["InternalError", 3]] as const) { for (let i = 0; i < n; i++) s3.failNext("GET", e); refused.push(await scan.scan(A0, k)); } } catch { threw = true; }
    ok("PF-F3 GD2 fail: S3 refusing the read (403, a missing bucket, a 500 on every attempt) is ERROR tags_unread, never thrown, never CLEAN", !threw && refused.length === 3 && refused.every((r) => (r as { verdict: string; reason: string }).verdict === "ERROR" && (r as { reason: string }).reason === "tags_unread"), refused);
    s3.seen.length = 0;
    await scan.scan(A0, k);
    const req = s3.seen;
    ok("PF-F3 GD2 pass: one request, GET <firm>/<key>?tagging, on the bucket's own host", req.length === 1 && req[0]!.method === "GET" && req[0]!.key === objectKey(A0, k) && req[0]!.query.tagging !== undefined && req[0]!.host === `${BUCKET}.s3.${DEFAULT_FILES_REGION}.amazonaws.com`, req);
    ok("PF-F3 GD2 fail: no byte of the file is read (no GET of the object itself, no HEAD)", req.every((r) => r.query.tagging !== undefined), req);
    let malformed = 0;
    for (const [f, key] of [["not-a-firm", k], [A0, "../escape"], [A0, "Upper/Case.pdf"]] as const) { try { await scan.scan(f, key); } catch { malformed++; } }
    ok("PF-F3 GD2 fail: a malformed firm id or key is refused before any request", malformed === 3 && s3.seen.length === 1, { malformed, seen: s3.seen.length });
  }

  // ------------------------------------------------------------------------------------------------ the job's set-up
  await seedSampleFirms(owner);
  const A = sql(`select id from platform_firm where key = 'sample-firm'`), B = sql(`select id from platform_firm where key = 'sample-solo'`);
  const ownersA = sql(`select s.id from platform_staff s where s.firm_id = '${A}' and s.status = 'ACTIVE' and exists (select 1 from platform_role_grant g where g.staff_id = s.id and g.firm_id = '${A}' and g.role = 'OWNER' and g.ended_at is null) order by s.id`).split("\n").filter(Boolean);
  const dbNow = () => new Date(sql(`select to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`));
  const clock = new FakeClock(dbNow()), jobs = fakeJobs(clock), now = () => clock.now().getTime();
  const { s3, files } = store(), scan = new GuardDutyScan(files), alerts = fakeAlerts();
  const cleaned: string[] = [];
  const doors = new UploadDoors();
  doors.register("STAFF", { allowedKinds: ["pdf"], authorize: async () => null, keyOf: (_t, id) => `gd/${id}`, onClean: async (_tx, f) => { cleaned.push(f.id); } });
  const notifications = new PrismaNotificationPort((tx) => new PrismaNotificationPrefs(tx), () => clock.now());
  const job = new ScanJob({ db: walled, scan, doors, jobs, now, notifications, alerts: () => alerts });
  await job.register(jobs);
  const stored = async (firmId: string, bytes: Uint8Array = PDF) => {
    const key = `gd/${randomUUID()}.pdf`;
    await files.put(firmId, key, bytes, "application/pdf");
    const id = await withFirm(firmId, async () => (await walled.platFile.create({ data: { firmId, key, door: "STAFF", sha256: sha(bytes), sizeBytes: bytes.length, mediaType: "application/pdf" }, select: { id: true } })).id);
    return { id, key, tag: (v: string) => s3.tag(objectKey(firmId, key), status(v)) };
  };
  const state = (id: string) => sql(`select scan_state || '|' || coalesce(signature_name, '') from plat_file where id = '${id}'`);
  const jobsOf = (id: string) => jobs.jobs.filter((j) => j.key.startsWith(`pff3-scan:${id}:`));
  const downAlerts = () => alerts.raised.filter((r) => r.detail.rule === "PF-F3.scanner_down");
  const downNotices = () => Number(sql(`select count(*) from msg_notification where kind = '${NOTIFICATION_KIND.FILES_SCANNER_DOWN}'`));
  /** Sets every waiting file aside, so the next scenario starts with nothing waiting. */
  const clearWaiting = () => sql(`update plat_file set scan_state = 'CLEAN', scanned_at = now() where scan_state in ('SCANNING', 'SCAN_PENDING')`);

  // ------------------------------------------------------------------------------------------------ GD3: PENDING
  const p = await stored(A);
  const p1 = await job.scanOne(A, p.id, 1);
  ok("PF-F3 GD3 pass: no tag yet: the file stays SCANNING (nothing changed, no onClean) and one more look is queued",
    p1.state === "SCANNING" && !p1.changed && p1.retryQueued === true && state(p.id) === "SCANNING|" && !cleaned.includes(p.id), { p1, s: state(p.id) });
  const look = jobs.jobs.find((j) => j.key === scanJobKey(p.id, "1p1"));
  ok("PF-F3 GD3 pass: the look is a minute later (Sample), under its own key, as the file's firm", !!look && look.runAt.getTime() === now() + PENDING_RECHECK_MS && PENDING_RECHECK_MS === MIN && look.firmId === A && look.payload.check === 1, look);
  ok("PF-F3 GD3 fail: PENDING is not an error: no retry key (attempt 2) is queued and the file is not SCAN_PENDING", !jobs.jobs.some((j) => j.key === scanJobKey(p.id, 2)) && !state(p.id).startsWith("SCAN_PENDING"));
  await clock.advance(MIN);
  ok("PF-F3 GD3 pass: the look ran through the job runner, still no tag: SCANNING, and the next look is queued", state(p.id) === "SCANNING|" && jobs.jobs.some((j) => j.key === scanJobKey(p.id, "1p2") && j.status === "waiting"), jobsOf(p.id));
  p.tag("NO_THREATS_FOUND");
  await clock.advance(MIN);
  ok("PF-F3 GD3 pass: once GuardDuty tags it NO_THREATS_FOUND the next look makes it CLEAN, the door's onClean once", state(p.id) === "CLEAN|" && cleaned.filter((c) => c === p.id).length === 1, { s: state(p.id), cleaned });
  await clock.advance(MIN);
  ok("PF-F3 GD3 fail: no look is queued after the answer", !jobsOf(p.id).some((j) => j.status === "waiting"), jobsOf(p.id));

  // ------------------------------------------------------------------------------------------------ GD4: the looks stop
  const capped = await stored(A);
  const last = await job.scanOne(A, capped.id, 1, PENDING_CHECKS);
  ok("PF-F3 GD4 pass: after PENDING_CHECKS looks (60, a minute each) no more is queued; the file stays SCANNING for rule 4's hourly re-queue",
    PENDING_CHECKS === 60 && queuedOf(last) === false && state(capped.id) === "SCANNING|" && !jobsOf(capped.id).length, { last, j: jobsOf(capped.id) });
  const before = await job.scanOne(A, capped.id, 1, PENDING_CHECKS - 1);
  ok("PF-F3 GD4 fail: the 60th look itself is still queued", queuedOf(before) === true && jobs.jobs.some((j) => j.key === scanJobKey(capped.id, `1p${PENDING_CHECKS}`)));
  clearWaiting();

  // ------------------------------------------------------------------------------------------------ GD9: a failed read mid-scan
  // Review r1 I1: PENDING, then one refused tag read (a retry, SCAN_PENDING), then PENDING again: the retry's look gets a
  // key of its own, the file goes back to SCANNING, and once tagged it ends CLEAN.
  const mid = await stored(A);
  await job.sweep(); await clock.advance(1000);   // the file's first scan, as the app starts it: queued by the sweep
  ok("PF-F3 GD9 pass: the sweep's first scan answered PENDING and queued its first look", state(mid.id) === "SCANNING|" && jobs.jobs.some((j) => j.key === scanJobKey(mid.id, "1p1") && j.status === "waiting"), jobsOf(mid.id));
  s3.failNext("GET", "AccessDenied");
  await clock.advance(MIN);
  ok("PF-F3 GD9 pass: the refused read at the first look is an ERROR: SCAN_PENDING, retry 2 queued with the looks spent carried",
    state(mid.id) === "SCAN_PENDING|" && jobs.jobs.some((j) => j.key === scanJobKey(mid.id, 2) && j.status === "waiting" && j.payload.check === 1), jobsOf(mid.id));
  await clock.advance(MIN);
  ok("PF-F3 GD9 pass: retry 2 answers PENDING: back to SCANNING (never served), and its look is queued under a key of its own",
    state(mid.id) === "SCANNING|" && jobs.jobs.some((j) => j.key === scanJobKey(mid.id, "2p2") && j.status === "waiting"), jobsOf(mid.id));
  mid.tag("NO_THREATS_FOUND");
  await clock.advance(MIN);
  ok("PF-F3 GD9 fail (review r1 I1): the file is not left SCAN_PENDING with nothing queued: once tagged it is CLEAN, onClean once",
    state(mid.id) === "CLEAN|" && cleaned.filter((c) => c === mid.id).length === 1 && !jobsOf(mid.id).some((j) => j.status === "waiting"), { s: state(mid.id), j: jobsOf(mid.id) });
  clearWaiting();

  // ------------------------------------------------------------------------------------------------ GD5: 10 minutes untagged
  const ownersB = sql(`select s.id from platform_staff s where s.firm_id = '${B}' and s.status = 'ACTIVE' and exists (select 1 from platform_role_grant g where g.staff_id = s.id and g.firm_id = '${B}' and g.role = 'OWNER' and g.ended_at is null) order by s.id`).split("\n").filter(Boolean);
  const noticesOf = (firm: string) => Number(sql(`select count(*) from msg_notification where kind = '${NOTIFICATION_KIND.FILES_SCANNER_DOWN}' and item_id = '${firm}'`));
  const stuck = await stored(A), stuckB = await stored(B), other = await stored(A);
  // Each look as its firm's scan job runs it: inside that firm's scope (break M2).
  const lookAs = (firm: string, id: string) => withFirm(firm, () => job.scanOne(firm, id, 1, PENDING_CHECKS));   // no further looks: this scenario steps the clock itself
  await lookAs(A, stuck.id);
  ok("PF-F3 GD5 fail: a PENDING younger than 10 minutes is not the scanner down", job.scannerDownSince === null && downAlerts().length === 0);
  const t0 = now();
  await clock.advance(SCANNER_DOWN_MS);
  const before5 = downAlerts().length;
  const late = await lookAs(A, stuck.id); await lookAs(B, stuckB.id);
  ok("PF-F3 GD5 pass: untagged 10 minutes after it was stored is the scanner down, since the file was stored (both firms counted)",
    late.state === "SCANNING" && (job.scannerDownSince ?? Infinity) <= t0, { late, since: job.scannerDownSince, t0 });
  ok("PF-F3 GD5 fail (break M2): the look itself, inside a firm's scan job, raises nothing and tells nobody (another firm's line would be refused there)",
    downAlerts().length === before5 && downNotices() === 0, { a: downAlerts().length, n: downNotices() });
  other.tag("NO_THREATS_FOUND");
  await lookAs(A, other.id);
  ok("PF-F3 GD5 fail (break M2): another file scanned clean meanwhile does not end the outage while the late files are unanswered", state(other.id) === "CLEAN|" && job.scannerDownSince !== null, { since: job.scannerDownSince });
  await job.sweep();
  ok("PF-F3 GD5 pass: the next sweep (a platform job) raises one job_stuck alert for the scan queue, counting both firms",
    downAlerts().length === 1 && downAlerts()[0]!.kind === "job_stuck" && downAlerts()[0]!.detail.queue === SCAN_QUEUE && downAlerts()[0]!.detail.count === 2, alerts.raised);
  ok("PF-F3 GD5 pass (break M2): one notice to each active Owner of both waiting firms", ownersA.length >= 1 && ownersB.length >= 1 && noticesOf(A) === ownersA.length && noticesOf(B) === ownersB.length, { a: noticesOf(A), b: noticesOf(B), ownersA, ownersB });
  for (let i = 0; i < 3; i++) { await clock.advance(MIN); await lookAs(A, stuck.id); }
  await job.sweep();
  ok("PF-F3 GD5 fail: three more looks at the same stuck file and a sweep: no second alert, no second notice",
    downAlerts().length === 1 && downNotices() === ownersA.length + ownersB.length, { a: downAlerts().length, n: downNotices() });
  stuck.tag("NO_THREATS_FOUND"); stuckB.tag("NO_THREATS_FOUND");
  await lookAs(A, stuck.id); await lookAs(B, stuckB.id);
  ok("PF-F3 GD5 pass: once both late files are answered the outage ends", job.scannerDownSince === null && state(stuck.id) === "CLEAN|" && state(stuckB.id) === "CLEAN|", { since: job.scannerDownSince });
  clearWaiting();

  // ------------------------------------------------------------------------------------------------ GD6: final answers
  const before6 = alerts.raised.length;
  for (const v of ["UNSUPPORTED", "ACCESS_DENIED", "FAILED"]) {
    const f = await stored(A); f.tag(v);
    const o = await job.scanOne(A, f.id, 1);
    const mine = alerts.raised.filter((r) => r.detail.rule === UNSCANNABLE_RULE && r.detail.entityKey === f.id);
    ok(`PF-F3 GD6 pass: ${v}: SCAN_PENDING at once (held, never served), one job_stuck alert naming the file and its firm`,
      o.state === "SCAN_PENDING" && o.changed && state(f.id) === "SCAN_PENDING|" && mine.length === 1 && mine[0]!.kind === "job_stuck" && mine[0]!.detail.entity === "plat_file" && mine[0]!.detail.firmId === A, { o, s: state(f.id), mine });
    ok(`PF-F3 GD6 fail: ${v}: no retry and no look is queued, no onClean, and it is not the scanner down`,
      queuedOf(o) === false && !jobsOf(f.id).some((j) => j.status === "waiting") && !cleaned.includes(f.id) && job.scannerDownSince === null, { o, j: jobsOf(f.id), since: job.scannerDownSince });
  }
  ok("PF-F3 GD6 pass: the three files raised three alerts, none of them the scanner-down rule", alerts.raised.length - before6 === 3 && downAlerts().length === 1);
  clearWaiting();

  // ------------------------------------------------------------------------------------------------ GD7: THREATS_FOUND
  const infected = await stored(A, enc(EICAR)); infected.tag("THREATS_FOUND");
  const o7 = await job.scanOne(A, infected.id, 1);
  const events = Number(sql(`select count(*) from module_event where type = '${FILE_EVENT.FILE_QUARANTINED}' and subject_id = '${infected.id}'`));
  ok("PF-F3 GD7 pass: THREATS_FOUND through the job: QUARANTINED, named \"Virus found (GuardDuty)\", one file.quarantined event", o7.state === "QUARANTINED" && state(infected.id) === `QUARANTINED|${GUARDDUTY_INFECTED_NAME}` && events === 1, { o7, s: state(infected.id), events });
  ok("PF-F3 GD7 fail: the door's onClean never runs for it, and firm B's job finds nothing", !cleaned.includes(infected.id) && (await job.scanOne(B, infected.id, 1)).state === "GONE");

  // ------------------------------------------------------------------------------------------------ GD8: the binding
  const feature = (await import("../api/src/features/platform-files.ts")).default;
  const factory = (feature.providers as { provide: unknown; useFactory?: (...a: unknown[]) => Promise<unknown> }[]).find((x) => x.provide === ScanJob)!.useFactory!;
  const spy: string[] = [], spyJobs = { handle: async (n: string) => { spy.push(n); }, recurring: async (n: string) => { spy.push(`cron:${n}`); } };
  const scannerOf = (j: unknown) => (j as { d?: { scan?: unknown } } | null)?.d?.scan;
  const S3_ENV = { PLATFORM_FILES: "s3", PLATFORM_FILES_BUCKET: BUCKET, PLATFORM_FILES_KMS_KEY_ID: KMS, PLATFORM_ENVIRONMENT: "local", PLATFORM_FILES_LINK_KEY: randomBytes(32).toString("base64") };
  Object.assign(process.env, S3_ENV);
  (globalThis as Record<symbol, unknown>)[RECORDED_S3] = { credentials: CREDS, requestHandler: fakeS3({ bucket: BUCKET, region: DEFAULT_FILES_REGION, requireKmsKeyId: KMS }).handler };
  let onS3: unknown = null, s3Error = "";
  try { onS3 = await factory(walled, files, new UploadDoors(), { now: () => 0 }, spyJobs); } catch (e) { s3Error = String(e); }
  finally { delete (globalThis as Record<symbol, unknown>)[RECORDED_S3]; for (const k of Object.keys(S3_ENV)) delete process.env[k]; }
  ok("PF-F3 GD8 pass: on S3 the feature binds the scan job with GuardDutyScan and registers the scan and the sweep", onS3 instanceof ScanJob && scannerOf(onS3) instanceof GuardDutyScan && spy.includes(SCAN_QUEUE) && spy.includes(`cron:${"platform.files.scan_sweep"}`), { s3Error, spy });
  ok("PF-F3 GD8 fail: on S3 the stand-in (EICAR only, not a virus scanner) is never bound", !(scannerOf(onS3) instanceof EicarOnlyScan));
  const local = await factory(walled, files, new UploadDoors(), { now: () => 0 }, { handle: async () => undefined, recurring: async () => undefined });
  ok("PF-F3 GD8 pass: on the local store the stand-in, never GuardDuty", scannerOf(local) instanceof EicarOnlyScan && !(scannerOf(local) instanceof GuardDutyScan));
  const { gatedFiles } = await import("../api/src/platform/files/scan/gate.ts");
  const { fakeFiles } = await import("../ports/files.ts");
  const gatedS3 = gatedFiles(walled, files), gatedLocal = gatedFiles(walled, fakeFiles());
  const tk = await stored(A); tk.tag("NO_THREATS_FOUND");
  ok("PF-F3 GD8 pass: the gate's tagsForScan (the scan code's own way past it) gives the S3 object's tags; the file itself stays refused by the gate",
    gatedS3.readsTags && JSON.stringify(await gatedS3.tagsForScan(A, tk.key)) === JSON.stringify(status("NO_THREATS_FOUND")) && await gatedS3.get(A, tk.key).then(() => false, (e: Error) => e.name === "FileStillChecking"));
  ok("PF-F3 GD8 fail: a store that keeps no tags (the local folder) says so and refuses tagsForScan", !gatedLocal.readsTags && await gatedLocal.tagsForScan(A, tk.key).then(() => false, () => true));

  // ------------------------------------------------------------------------------------------------ GD10: after the looks
  // Review r1 I1: a file SCAN_PENDING from an earlier failed try that spends its last look is back to SCANNING, so rule 4's
  // hourly re-queue looks again (last: it moves the clock an hour).
  clearWaiting();
  const held = await stored(A);
  sql(`update plat_file set scan_state = 'SCAN_PENDING' where id = '${held.id}'`);
  const o10 = await job.scanOne(A, held.id, 4, PENDING_CHECKS);
  ok("PF-F3 GD10 pass: the last look at a SCAN_PENDING file answered PENDING: no look queued, the file back to SCANNING (never served)",
    o10.state === "SCANNING" && o10.changed && queuedOf(o10) === false && state(held.id) === "SCANNING|", { o10, s: state(held.id) });
  held.tag("NO_THREATS_FOUND");
  await clock.advance(61 * MIN);
  ok("PF-F3 GD10 fail (review r1 I1): it is not left waiting for good: rule 4's hourly re-queue looks again and it is CLEAN",
    state(held.id) === "CLEAN|" && cleaned.includes(held.id), { s: state(held.id), j: jobsOf(held.id) });
  const hourly = jobsOf(held.id).find((j) => /:h\d{10}$/.test(j.key));
  ok("PF-F3 GD10 pass (review r2 I1): the hourly re-queue's job names its chain (its hour), the same as its key",
    !!hourly && hourly.payload.chain === hourly.key.slice(hourly.key.lastIndexOf(":") + 1), jobsOf(held.id));

  // ------------------------------------------------------------------------------------------------ GD11: an hourly chain
  // Review r2 I1: the first chain already spent retry key :2; a refused read on an hourly look still gets its own retry
  // (keyed under its hour) and the file ends CLEAN once tagged.
  clearWaiting();
  const hc = await stored(A);
  await job.sweep(); await clock.advance(1000);
  s3.failNext("GET", "AccessDenied"); await clock.advance(MIN);   // the first chain's look refused: retry :2 queued
  await clock.advance(MIN);                                         // :2 answers PENDING: back to SCANNING
  ok("PF-F3 GD11 set-up: the first chain spent retry :2 and the file is SCANNING again", jobs.jobs.some((j) => j.key === scanJobKey(hc.id, 2) && j.status === "done") && state(hc.id) === "SCANNING|", jobsOf(hc.id));
  const chain = staleChainOf(now());
  s3.failNext("GET", "AccessDenied");
  const o11 = await job.scanOne(A, hc.id, 1, 0, chain);   // the hourly re-queue's job, refused
  ok("PF-F3 GD11 pass: the hourly look's refused read queues its own retry, under its hour, carrying the chain",
    o11.state === "SCAN_PENDING" && queuedOf(o11) === true && jobs.jobs.some((j) => j.key === scanJobKey(hc.id, `${chain}.2`) && j.status === "waiting" && j.payload.chain === chain), { o11, j: jobsOf(hc.id) });
  hc.tag("NO_THREATS_FOUND");
  await clock.advance(MIN);
  ok("PF-F3 GD11 fail (review r2 I1): the file is not held for good: the hourly chain's retry finds the tag and it is CLEAN",
    state(hc.id) === "CLEAN|" && cleaned.filter((c) => c === hc.id).length === 1, { s: state(hc.id), j: jobsOf(hc.id) });
  let refusedChain = false;
  try { await job.scanOne(A, hc.id, 1, 0, "h1; drop"); } catch { refusedChain = true; }
  ok("PF-F3 GD11 fail: a chain that is not an hour tag is refused before any read", refusedChain);
} catch (e) {
  fail++; console.log(`FAIL  the suite stopped: ${e instanceof Error ? e.stack : String(e)}`);
} finally {
  await walled.$disconnect(); await pool.end(); await owner.$disconnect();
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]);
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
