// PF-F3 part 1 (R1.66; map row 66; SA-8-36, SA8-D2, AG-9-21): ScanPort, its fake, the reference app's stand-in and the
// scan job. Named tests, a pass and a fail each, one per "Done when" line of this part:
//   DW1 the EICAR file becomes QUARANTINED with the scanner's name and one file.quarantined event; never onClean
//   DW2 a clean file becomes CLEAN with its scan time, and the door's onClean runs once, in the same transaction
//   DW3 a scanner error gives SCAN_PENDING and a retry after 1, 4 and 16 minutes (Sample) on the fake clock; after the
//       third it stays SCAN_PENDING; never CLEAN by default; a scanner back on a retry gives CLEAN
//   DW4 the job run twice gives one state change, one event and one onClean
//   DW5 the sweep queues one scan per SCANNING file, as its own firm, once (a second sweep queues none), with each firm's
//       platform.bypass line; another firm's job finds nothing and changes nothing
//   DW6 ScanPort's contract, run by fakeScan and by EicarOnlyScan
//   DW7 an onClean that throws rolls the CLEAN back: SCAN_PENDING with a retry (through the job runner), then CLEAN
//   DW9 a file whose scan job died before any write is queued again by the sweep once it is an hour old (review r1 I-1)
//   DW8 the feature registers the sweep (every minute, UTC) and the scan on PF-14's runner while the store is local, and
//       on S3 never the stand-in (GuardDuty: check_pff3_guardduty.ts GD8)
// The gate (409 while scanning, 410 quarantined), the state words and the scanner-down alert are later parts.
// A scratch database (every migration), PF-12's walls as xr_app (the API's role), the fake jobs on a fake clock, files in
// memory. No network, US$0.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pff3_scan.ts
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 700)}` : ""}`); };

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_pff3_${process.pid}`;
const urlOf = (d: string) => `postgresql://xr_studio@127.0.0.1:54329/${d}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8" }).trim();
execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = urlOf(DB);
for (const k of ["PLATFORM_IDENTITY", "PLATFORM_ENVIRONMENT", "PLATFORM_SAMPLE_SEED", "PLATFORM_LOCAL_SECRET"]) delete process.env[k];

const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { appDatabaseUrl, WalledPool, withFirm } = await import("../api/src/platform/firm-scope.ts");
const { UploadDoors } = await import("../api/src/platform/files/uploads/doors.ts");
const { ScanJob, SCAN_QUEUE, SCAN_SWEEP_QUEUE, SCAN_RETRY_DELAYS_MS, SCAN_STALE_MS, scanJobKey } = await import("../api/src/platform/files/scan/scan-job.ts");
const { EicarOnlyScan } = await import("../api/src/platform/files/scan/local-scan.ts");
const { FILE_EVENT } = await import("../ports/events/files.ts");
const { fakeFiles } = await import("../ports/files.ts");
const { EICAR, EICAR_NAME, fakeScan, holdsEicar } = await import("../ports/scan.ts");
const { FakeClock } = await import("../ports/clock.ts");
const { fakeJobs } = await import("../ports/jobs.ts");
const { runContract } = await import("../ports/contracts/contract.ts");
const { scanPortContract } = await import("../ports/contracts/scan-port.contract.ts");

const enc = (s: string) => new TextEncoder().encode(s);
const PDF = enc("%PDF-1.4\n%a Sample letter of invitation\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");
const sha = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");

const owner = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
const pool = new WalledPool({ connectionString: appDatabaseUrl(urlOf(DB), {}), max: 4, options: "-c TimeZone=UTC" });
const walled = new PrismaClient({ adapter: new PrismaPg(pool) });
try {
  // ------------------------------------------------------------------------------------------------ DW6: the contract
  const harness = (kind: "fake" | "stand-in") => () => { const f = fakeFiles(); return { scan: kind === "fake" ? fakeScan(async (firm, k) => (await f.get(firm, k))?.bytes ?? null) : new EicarOnlyScan({ getForScan: (firm: string, k: string) => f.get(firm, k) }), put: async (firm: string, k: string, b: Uint8Array) => { await f.put(firm, k, b, "application/pdf"); } }; };
  const r1 = await runContract(scanPortContract, "fakeScan", harness("fake"), ok);
  const r2 = await runContract(scanPortContract, "EicarOnlyScan", harness("stand-in"), ok);
  ok("PF-F3 DW6 pass: ScanPort's contract holds for the fake and the stand-in (4 cases each)", r1.failed.length === 0 && r2.failed.length === 0 && r1.passed.length === 4 && r2.passed.length === 4, { r1, r2 });
  const lying = await runContract(scanPortContract, "a scanner that says CLEAN to everything", () => ({ scan: { scan: async () => ({ verdict: "CLEAN" as const }) }, put: async () => undefined }), null);
  ok("PF-F3 DW6 fail: a scanner that answers CLEAN to everything breaks the contract (EICAR, an absent file, a bad key)", lying.failed.length === 3, lying);
  ok("PF-F3 DW6 pass: EICAR is found anywhere in a file; an ordinary PDF holds none", holdsEicar(enc(`%PDF-1.4\n${EICAR}\n`)) && !holdsEicar(PDF) && !holdsEicar(enc(EICAR.slice(0, -1))));

  // ------------------------------------------------------------------------------------------------ the job's set-up
  await seedSampleFirms(owner);
  const A = sql(`select id from platform_firm where key = 'sample-firm'`), B = sql(`select id from platform_firm where key = 'sample-solo'`);
  // The fake clock starts at the database's own time (plat_file.created_at is the database's now and cannot be changed),
  // so every clock step below is bounded whatever day the suite runs (review round 2, R2-1: a fixed start date made DW9's
  // step, and its minute-by-minute sweeps, grow each day until fakeJobs' 10 000-run limit failed it).
  const dbNow = () => new Date(sql(`select to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`));
  const clock = new FakeClock(dbNow()), jobs = fakeJobs(clock), files = fakeFiles();
  const scanner = fakeScan(async (firm, k) => (await files.get(firm, k))?.bytes ?? null);
  const cleaned: string[] = [];
  let cleanThrowsFor: string | null = null;
  const doors = new UploadDoors();
  doors.register("STAFF", { allowedKinds: ["pdf"], authorize: async () => null, keyOf: (_t, id) => `scan-check/${id}`,
    onClean: async (tx, f) => {
      // In the scan job's transaction: the file already reads CLEAN here.
      const [row] = await tx.$queryRaw<{ scan_state: string }[]>`select scan_state::text from plat_file where id = ${f.id}::uuid`;
      if (f.id === cleanThrowsFor) throw new Error("the door's record could not be written");
      cleaned.push(`${f.id}:${row?.scan_state}`);
    } });
  const job = new ScanJob({ db: walled, scan: scanner, doors, jobs, now: () => clock.now().getTime() });
  await job.register(jobs);
  const stored = async (firmId: string, bytes: Uint8Array) => {
    const key = `scan-check/${randomUUID()}.pdf`;
    await files.put(firmId, key, bytes, "application/pdf");
    return withFirm(firmId, async () => (await walled.platFile.create({ data: { firmId, key, door: "STAFF", sha256: sha(bytes), sizeBytes: bytes.length, mediaType: "application/pdf" }, select: { id: true } })).id);
  };
  const state = (id: string) => sql(`select scan_state || '|' || (scanned_at is not null) || '|' || coalesce(signature_name, '') from plat_file where id = '${id}'`);
  const events = (id: string) => Number(sql(`select count(*) from module_event where type = '${FILE_EVENT.FILE_QUARANTINED}' and subject_id = '${id}'`));
  const cleans = (id: string) => cleaned.filter((c) => c.startsWith(`${id}:`));

  // ------------------------------------------------------------------------------------------------ DW8: wiring
  const calls: string[] = [];
  await new ScanJob({ db: walled, scan: scanner, doors, jobs, now: () => 0 }).register({ handle: async (n) => { calls.push(`handle:${n}`); }, recurring: async (n, c, z) => { calls.push(`recurring:${n}:${c}:${z}`); } });
  ok("PF-F3 DW8 pass: the scan and the sweep are registered on PF-14's runner, the sweep every minute in UTC",
    calls.includes(`handle:${SCAN_QUEUE}`) && calls.includes(`handle:${SCAN_SWEEP_QUEUE}`) && calls.includes(`recurring:${SCAN_SWEEP_QUEUE}:* * * * *:UTC`), calls);
  const feature = (await import("../api/src/features/platform-files.ts")).default;
  const factory = (feature.providers as { provide: unknown; useFactory?: (...a: unknown[]) => Promise<unknown> }[]).find((p) => p.provide === ScanJob)!.useFactory!;
  const spy: string[] = [], spyJobs = { handle: async (n: string) => { spy.push(n); }, recurring: async (n: string) => { spy.push(`cron:${n}`); } };
  const clockDep = { now: () => 0 };
  const local = await factory(walled, files, new UploadDoors(), clockDep, spyJobs);
  process.env.PLATFORM_FILES = "s3";
  const spyS3: string[] = [];
  // PF-F3 follow-up: on S3 the scanner is GuardDuty (tests/check_pff3_guardduty.ts GD8); without the S3 settings the binding
  // stops, so no stand-in is ever bound there.
  let onS3: unknown = null, s3Stop = "";
  try { onS3 = await factory(walled, files, new UploadDoors(), clockDep, { handle: async (n: string) => { spyS3.push(n); }, recurring: async (n: string) => { spyS3.push(n); } }); } catch (e) { s3Stop = String(e); }
  delete process.env.PLATFORM_FILES;
  ok("PF-F3 DW8 pass: the feature binds the scan job on the local store", local instanceof ScanJob && spy.includes(SCAN_QUEUE) && spy.includes(`cron:${SCAN_SWEEP_QUEUE}`), spy);
  ok("PF-F3 DW8 fail: on S3 without its settings the binding stops naming the bucket setting and registers nothing, so no file is ever marked CLEAN by a stand-in", onS3 === null && spyS3.length === 0 && /PLATFORM_FILES_BUCKET/.test(s3Stop), { spyS3, s3Stop });

  // ------------------------------------------------------------------------------------------------ DW2: clean
  const clean = await stored(A, PDF);
  ok("PF-F2's start: a stored file reads SCANNING", state(clean) === "SCANNING|false|");
  const o2 = await job.scanOne(A, clean, 1);
  ok("PF-F3 DW2 pass: a clean file becomes CLEAN with its scan time", o2.state === "CLEAN" && o2.changed && state(clean) === "CLEAN|true|", { o2, s: state(clean) });
  ok("PF-F3 DW2 pass: the door's onClean ran once, in the transaction that made it CLEAN (it read CLEAN)", JSON.stringify(cleans(clean)) === JSON.stringify([`${clean}:CLEAN`]), cleaned);
  ok("PF-F3 DW2 fail: a clean file writes no file.quarantined event", events(clean) === 0);

  // ------------------------------------------------------------------------------------------------ DW1: EICAR
  const bad = await stored(A, enc(EICAR));
  const o1 = await job.scanOne(A, bad, 1);
  ok("PF-F3 DW1 pass: the EICAR file becomes QUARANTINED with the scanner's name and its scan time", o1.state === "QUARANTINED" && state(bad) === `QUARANTINED|true|${EICAR_NAME}`, { o1, s: state(bad) });
  const ev = sql(`select payload::text from module_event where type = '${FILE_EVENT.FILE_QUARANTINED}' and subject_id = '${bad}'`);
  ok("PF-F3 DW1 pass: one file.quarantined event, ids and the door only", events(bad) === 1 && JSON.parse(ev).fileId === bad && JSON.parse(ev).door === "STAFF" && !/name|email/i.test(Object.keys(JSON.parse(ev)).filter((k) => k !== "signatureName").join(",")), ev);
  ok("PF-F3 DW1 fail: the door's onClean never runs for a quarantined file", cleans(bad).length === 0, cleaned);
  ok("PF-F3 DW1 pass: the quarantined file is kept (its bytes and its row), never deleted", (await files.exists(A, sql(`select key from plat_file where id = '${bad}'`))) && sql(`select count(*) from plat_file where id = '${bad}'`) === "1");

  // ------------------------------------------------------------------------------------------------ DW4: twice
  const twice = await stored(A, PDF), twiceBad = await stored(A, enc(`x${EICAR}`));
  const [t1, t2] = await Promise.all([job.scanOne(A, twice, 1), job.scanOne(A, twice, 1)]);
  const t3 = await job.scanOne(A, twice, 1);
  ok("PF-F3 DW4 pass: the job run twice at once and once more: one state change, one onClean", [t1, t2, t3].filter((t) => t.changed).length === 1 && cleans(twice).length === 1 && state(twice) === "CLEAN|true|", { t1, t2, t3, c: cleans(twice) });
  await Promise.all([job.scanOne(A, twiceBad, 1), job.scanOne(A, twiceBad, 1)]); await job.scanOne(A, twiceBad, 1);
  ok("PF-F3 DW4 pass: an infected file scanned three times: one event", events(twiceBad) === 1 && state(twiceBad).startsWith("QUARANTINED|"), events(twiceBad));
  const callsBefore = scanner.calls;
  const again = await job.scanOne(A, clean, 1);
  ok("PF-F3 DW4 fail: a finished file is not scanned again and does not move (CLEAN stays CLEAN, no second onClean)", !again.changed && scanner.calls === callsBefore && cleans(clean).length === 1, { again });

  // ------------------------------------------------------------------------------------------------ DW3: errors
  const down = await stored(A, PDF);
  scanner.failNext(99);
  const e1 = await job.scanOne(A, down, 1);
  ok("PF-F3 DW3 pass: a scanner error gives SCAN_PENDING (no scan time), and a retry is queued", e1.state === "SCAN_PENDING" && e1.changed && e1.retryQueued === true && state(down) === "SCAN_PENDING|false|", { e1, s: state(down) });
  const retryAt = (n: number) => jobs.jobs.find((j) => j.key === scanJobKey(down, n))?.runAt.getTime();
  const t0 = clock.now().getTime();
  ok("PF-F3 DW3 pass: the retry is due after 1 minute (Sample)", retryAt(2) === t0 + SCAN_RETRY_DELAYS_MS[0], { at: retryAt(2), t0 });
  await clock.advance({ minutes: 1 });
  ok("PF-F3 DW3 pass: the second try failed too: the third is due 4 minutes later; still SCAN_PENDING", retryAt(3) === t0 + 60_000 + SCAN_RETRY_DELAYS_MS[1] && state(down) === "SCAN_PENDING|false|", { at: retryAt(3) });
  await clock.advance({ minutes: 4 });
  ok("PF-F3 DW3 pass: the fourth try is due 16 minutes later", retryAt(4) === t0 + 5 * 60_000 + SCAN_RETRY_DELAYS_MS[2], { at: retryAt(4) });
  await clock.advance({ minutes: 16 });
  ok("PF-F3 DW3 pass: after the third retry no fifth try is queued and the file stays SCAN_PENDING for staff", retryAt(5) === undefined && state(down) === "SCAN_PENDING|false|" && jobs.jobs.filter((j) => j.key.startsWith(`pff3-scan:${down}:`)).every((j) => j.status === "done"), jobs.jobs.filter((j) => j.key.includes(down)));
  ok("PF-F3 DW3 fail: never CLEAN by default: four errors, no CLEAN, no onClean", !state(down).startsWith("CLEAN") && cleans(down).length === 0);
  const back = await stored(A, PDF);
  scanner.failNext(1);
  await job.scanOne(A, back, 1);
  await clock.advance({ minutes: 1 });
  ok("PF-F3 DW3 pass: a scanner back on the retry gives CLEAN from SCAN_PENDING, with onClean once", state(back) === "CLEAN|true|" && cleans(back).length === 1, { s: state(back) });
  const throwing = await stored(A, PDF);
  const thrower = new ScanJob({ db: walled, scan: { scan: async () => { throw new Error("socket closed"); } }, doors, jobs, now: () => clock.now().getTime() });
  const e2 = await thrower.scanOne(A, throwing, 4);
  ok("PF-F3 DW3 pass: a scanner that throws is an error too (SCAN_PENDING), and the last try queues no retry", e2.state === "SCAN_PENDING" && e2.retryQueued === false && state(throwing) === "SCAN_PENDING|false|", e2);

  // ------------------------------------------------------------------------------------------------ DW7: onClean throws
  // Through the job runner (review round 1, I-1): the sweep queues the scan, the door's onClean throws, the file is
  // SCAN_PENDING with a retry queued (never left SCANNING behind a used key), and the retry makes it CLEAN once.
  const rolled = await stored(A, PDF);
  cleanThrowsFor = rolled;
  await job.sweep();
  await jobs.runDue();
  const firstRun = jobs.jobs.find((j) => j.key === scanJobKey(rolled, 1));
  ok("PF-F3 DW7 pass: an onClean that throws rolls the CLEAN back; the file is SCAN_PENDING, the job did not die, and a retry is queued",
    state(rolled) === "SCAN_PENDING|false|" && firstRun?.status === "done" && jobs.jobs.some((j) => j.key === scanJobKey(rolled, 2) && j.status === "waiting") && cleans(rolled).length === 0, { s: state(rolled), firstRun, keys: jobs.jobs.filter((j) => j.key.includes(rolled)) });
  ok("PF-F3 DW7 fail: while the door fails the file is never CLEAN", !state(rolled).startsWith("CLEAN"));
  cleanThrowsFor = null;
  await clock.advance({ minutes: 1 });
  ok("PF-F3 DW7 pass: once the door works, the queued retry makes it CLEAN with onClean once", state(rolled) === "CLEAN|true|" && cleans(rolled).length === 1, { s: state(rolled) });

  // ------------------------------------------------------------------------------------------------ the signature name
  const oddName = await stored(A, PDF);
  const odd = new ScanJob({ db: walled, scan: { scan: async () => ({ verdict: "INFECTED" as const, name: "Trojan\n<script>alert(1)</script>" }) }, doors, jobs, now: () => clock.now().getTime() });
  await odd.scanOne(A, oddName, 1);
  ok("PF-F3 DW1 pass: a scanner's name that is not a plain signature name is kept as \"Unnamed signature\"; the file is still QUARANTINED", state(oddName) === "QUARANTINED|true|Unnamed signature", state(oddName));
  ok("PF-F3 DW1 fail: the odd name itself is never stored", !sql(`select coalesce(signature_name, '') from plat_file where id = '${oddName}'`).includes("script"));

  // ------------------------------------------------------------------------------------------------ DW5: the sweep
  const a1 = await stored(A, PDF), b1 = await stored(B, enc(EICAR)), b2 = await stored(B, PDF);
  const before = jobs.jobs.length, linesBefore = Number(sql(`select count(*) from audit_event where action = 'platform.bypass'`));
  const s1 = await job.sweep();
  const queued = jobs.jobs.slice(before);
  const firmOf = (id: string) => queued.find((j) => j.key === scanJobKey(id, 1))?.firmId;
  ok("PF-F3 DW5 pass: the sweep queues one scan per SCANNING file, each as its own firm", s1.queued === 3 && s1.firms === 2 && firmOf(a1) === A.toLowerCase() && firmOf(b1) === B.toLowerCase() && firmOf(b2) === B.toLowerCase() && queued.every((j) => j.name === SCAN_QUEUE), { s1, queued: queued.map((j) => [j.key, j.firmId]) });
  const lines = Number(sql(`select count(*) from audit_event where action = 'platform.bypass'`)) - linesBefore;
  ok("PF-F3 DW5 pass: one platform.bypass line for each firm the sweep listed", lines === 2, lines);
  ok("PF-F3 DW5 pass: no finished file is queued (CLEAN, QUARANTINED and SCAN_PENDING files are not the sweep's)", ![clean, bad, down].some((id) => firmOf(id)), queued.map((j) => j.key));
  const s2 = await job.sweep();
  ok("PF-F3 DW5 fail: a second sweep before the scans ran queues nothing again", s2.queued === 0, s2);
  const cross = await job.scanOne(B, a1, 1);
  ok("PF-F3 DW5 fail: firm B's job for firm A's file finds nothing and changes nothing", cross.state === "GONE" && state(a1) === "SCANNING|false|", { cross, s: state(a1) });
  await jobs.runDue();
  ok("PF-F3 DW5 pass: the queued scans run: A's and B's clean files CLEAN, B's EICAR file QUARANTINED", state(a1) === "CLEAN|true|" && state(b2) === "CLEAN|true|" && state(b1).startsWith("QUARANTINED|true|"), [state(a1), state(b1), state(b2)]);
  const linesQuiet = Number(sql(`select count(*) from audit_event where action = 'platform.bypass'`));
  const s3 = await job.sweep();
  ok("PF-F3 DW5 pass: with nothing SCANNING the sweep lists no firm and writes no line", s3.firms === 0 && s3.queued === 0 && Number(sql(`select count(*) from audit_event where action = 'platform.bypass'`)) === linesQuiet, s3);
  let refused = false; try { await jobs.enqueue(SCAN_QUEUE, { fileId: a1, attempt: 1 }, { key: "pff3-no-firm", platform: true }); } catch { refused = true; }
  ok("PF-F3 DW5 fail: a scan job with no firm is refused (it never runs across the walls)", refused);

  // ------------------------------------------------------------------------------------------------ DW9: nothing stuck
  // Review round 1, I-1: a file whose first scan job died before any write (here: the job failed on a bad payload under
  // the file's own first key) stays SCANNING behind a used key; the sweep queues it again once it is an hour old.
  const stuck = await stored(B, PDF);
  await jobs.enqueue(SCAN_QUEUE, { fileId: "not-a-file", attempt: 1 }, { firmId: B, key: scanJobKey(stuck, 1) });
  await jobs.runDue();
  const s4 = await job.sweep();
  ok("PF-F3 DW9 fail: within its first hour a file whose job died is not queued again (its key is used): it is still SCANNING",
    s4.queued === 0 && state(stuck) === "SCANNING|false|" && jobs.jobs.find((j) => j.key === scanJobKey(stuck, 1))?.status === "failed", { s4, s: state(stuck) });
  await clock.advance(SCAN_STALE_MS + 5 * 60_000);   // a bounded step: at most 65 minutes of sweeps
  ok("PF-F3 DW9 pass: an hour on, the minute's sweep queues it again under that hour's key and the scan makes it CLEAN",
    state(stuck) === "CLEAN|true|" && jobs.jobs.some((j) => j.key.startsWith(`pff3-scan:${stuck}:h`) && /:h\d{10}$/.test(j.key) && j.status === "done"), { s: state(stuck), keys: jobs.jobs.filter((j) => j.key.includes(stuck)).map((j) => [j.key, j.status]) });
  await clock.set(dbNow());   // back to the database's own time (a step back runs no sweep), so the new upload is fresh
  const fresh = await stored(B, PDF), many = jobs.jobs.length;
  await job.sweep();
  ok("PF-F3 DW9 pass: a fresh upload is still queued by its first key beside stale ones", jobs.jobs.slice(many).some((j) => j.key === scanJobKey(fresh, 1)));
} finally {
  await walled.$disconnect().catch(() => undefined); await owner.$disconnect().catch(() => undefined); await pool.end().catch(() => undefined);
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* the sweep */ }
}
console.log(`\nPF-F3 part 1: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
