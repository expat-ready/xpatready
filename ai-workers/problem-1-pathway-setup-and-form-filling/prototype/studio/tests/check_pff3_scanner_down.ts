// PF-F3 part 5 (R1.66; map row 66; SA-8-36): the scanner down for more than 10 minutes (Sample) raises one AlertPort alert
// to the engineer and one notice to each active Owner of each firm whose files wait. Named tests, a pass and a fail each:
//   DS1 the scanner answering ERROR: at 9 minutes nothing; at 10 minutes one job_stuck alert (rule PF-F3.scanner_down, queue
//       platform.files.scan) and one notice per active Owner of the waiting firm (kind files-scanner-down, item the firm,
//       group FIRM_AND_CONNECTIONS); the file is SCAN_PENDING, never CLEAN
//   DS2 once per outage: sweeps at 11, 12 and 30 minutes raise no second alert and write no second notice (a read notice
//       stays read)
//   DS3 other firms see nothing: firm B, with no file waiting, gets no notice; firm B's own scope reads none of firm A's
//   DS4 the scanner answering again (a CLEAN scan) ends the outage; a new outage 10 minutes long alerts again, once
//   DS5 a file gone from the store (ERROR not_found: the file's fault, not the scanner's) never counts as the scanner down
//   DS6 nothing waiting when the 10 minutes pass: no alert, no notice, and the outage is forgotten
//   DS7 a firm whose notice cannot be written is told on the next sweep; the alert is not raised twice
//   DS8 the bell's words for files-scanner-down, and a firm item has no page; an unknown kind still reads "Something needs you"
//   DS9 no NotificationPort bound: the alert is still raised and nobody is told
//   DS10 an outage is over once no ERROR has come for longer than the last retry's wait: a new upload hours after the
//        scanner came back unseen tells nobody (review I1)
//   DS11 a second outage with no scan answered in between raises its own alert (break M1)
//   DS12 a firm whose files did not fail in this outage (left SCAN_PENDING by an earlier one) is not counted or told
// A scratch database (every migration), PF-12's walls as xr_app (the API's role), NotificationPort's real adapter, the fake
// jobs and alerts on a fake clock, files in memory. No network, US$0.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pff3_scanner_down.ts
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
const DB = `xr_studio_pff3d_${process.pid}`;
const urlOf = (d: string) => `postgresql://xr_studio@127.0.0.1:54329/${d}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8" }).trim();
execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = urlOf(DB);
for (const k of ["PLATFORM_IDENTITY", "PLATFORM_ENVIRONMENT", "PLATFORM_SAMPLE_SEED", "PLATFORM_LOCAL_SECRET", "PLATFORM_FILES"]) delete process.env[k];

const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { appDatabaseUrl, WalledPool, withFirm } = await import("../api/src/platform/firm-scope.ts");
const { UploadDoors } = await import("../api/src/platform/files/uploads/doors.ts");
const { ScanJob, SCAN_QUEUE, SCANNER_DOWN_MS } = await import("../api/src/platform/files/scan/scan-job.ts");
const { PrismaNotificationPort } = await import("../api/src/platform/notifications/store.ts");
const { PrismaNotificationPrefs } = await import("../api/src/platform/settings/notifications/prefs.ts");
const { NOTIFICATION_KIND, NOTIFICATION_GROUP } = await import("../ports/notifications.ts");
const { fakeFiles } = await import("../ports/files.ts");
const { fakeScan } = await import("../ports/scan.ts");
const { fakeAlerts } = await import("../ports/alert.ts");
const { FakeClock } = await import("../ports/clock.ts");
const { fakeJobs } = await import("../ports/jobs.ts");
const { whatOf, pageless } = await import("../web/src/modules/platform/notifications/contract.ts");

const enc = (s: string) => new TextEncoder().encode(s);
const PDF = enc("%PDF-1.4\n%a Sample letter of invitation\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");
const sha = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");
const KIND = NOTIFICATION_KIND.FILES_SCANNER_DOWN;
const MIN = 60_000;

const owner = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
const pool = new WalledPool({ connectionString: appDatabaseUrl(urlOf(DB), {}), max: 4, options: "-c TimeZone=UTC" });
const walled = new PrismaClient({ adapter: new PrismaPg(pool) });
try {
  await seedSampleFirms(owner);
  const A = sql(`select id from platform_firm where key = 'sample-firm'`), B = sql(`select id from platform_firm where key = 'sample-solo'`);
  const ownersOf = (firm: string) => sql(`select s.id from platform_staff s where s.firm_id = '${firm}' and s.status = 'ACTIVE' and exists (select 1 from platform_role_grant g where g.staff_id = s.id and g.firm_id = '${firm}' and g.role = 'OWNER' and g.ended_at is null) order by s.id`).split("\n").filter(Boolean);
  const ownersA = ownersOf(A), ownersB = ownersOf(B);
  ok("set-up: both sample firms have an active Owner", ownersA.length >= 1 && ownersB.length >= 1, { ownersA, ownersB });

  const dbNow = () => new Date(sql(`select to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`));
  const clock = new FakeClock(dbNow()), jobs = fakeJobs(clock), files = fakeFiles();
  const scanner = fakeScan(async (firm, k) => (await files.get(firm, k))?.bytes ?? null);
  const doors = new UploadDoors();
  doors.register("STAFF", { allowedKinds: ["pdf"], authorize: async () => null, keyOf: (_t, id) => `scan-down/${id}` });
  const notifications = new PrismaNotificationPort((tx) => new PrismaNotificationPrefs(tx), () => clock.now());
  const now = () => clock.now().getTime();
  const jobWith = (alerts: ReturnType<typeof fakeAlerts>, extra: Partial<ConstructorParameters<typeof ScanJob>[0]> = {}) =>
    new ScanJob({ db: walled, scan: scanner, doors, jobs, now, notifications, alerts: () => alerts, ...extra });
  const stored = async (firmId: string, bytes: Uint8Array | null) => {
    const key = `scan-down/${randomUUID()}.pdf`, b = bytes ?? PDF;
    if (bytes) await files.put(firmId, key, bytes, "application/pdf");
    return withFirm(firmId, async () => (await walled.platFile.create({ data: { firmId, key, door: "STAFF", sha256: sha(b), sizeBytes: b.length, mediaType: "application/pdf" }, select: { id: true } })).id);
  };
  const scanState = (id: string) => sql(`select scan_state from plat_file where id = '${id}'`);
  /** Every waiting file set aside (CLEAN), so the next scenario starts with nothing waiting. */
  const clearWaiting = () => sql(`update plat_file set scan_state = 'CLEAN', scanned_at = now() where scan_state in ('SCANNING', 'SCAN_PENDING')`);
  const notices = (firm: string) => sql(`select staff_id || '|' || firm_id || '|' || "group" from msg_notification where kind = '${KIND}' and item_kind = 'firm' and item_id = '${firm}' order by staff_id`).split("\n").filter(Boolean);
  const allNotices = () => Number(sql(`select count(*) from msg_notification where kind = '${KIND}'`));
  const unread = (firm: string) => Number(sql(`select count(*) from msg_notification where kind = '${KIND}' and item_id = '${firm}' and read_at is null`));
  const downAlerts = (a: ReturnType<typeof fakeAlerts>) => a.raised.filter((r) => r.detail.rule === "PF-F3.scanner_down");

  // ------------------------------------------------------------------------------------------------ DS1
  const alerts1 = fakeAlerts(), job = jobWith(alerts1);
  const waiting = await stored(A, PDF);
  scanner.failNext(1);
  const o1 = await job.scanOne(A, waiting, 1);
  ok("PF-F3 part 5 DS1 pass: a scanner ERROR leaves the file SCAN_PENDING (never CLEAN) and starts the outage clock",
    o1.state === "SCAN_PENDING" && scanState(waiting) === "SCAN_PENDING" && job.scannerDownSince === now(), { o1, since: job.scannerDownSince });
  await clock.advance(SCANNER_DOWN_MS - MIN);
  await job.sweep();
  ok("PF-F3 part 5 DS1 fail: at 9 minutes down no alert and no notice", downAlerts(alerts1).length === 0 && allNotices() === 0, { a: alerts1.raised, n: allNotices() });
  await clock.advance(MIN);
  await job.sweep();
  const a1 = downAlerts(alerts1);
  ok("PF-F3 part 5 DS1 pass: at 10 minutes one job_stuck alert naming the scan queue and the one waiting firm (ids only)",
    a1.length === 1 && a1[0]!.kind === "job_stuck" && a1[0]!.detail.queue === SCAN_QUEUE && a1[0]!.detail.count === 1 && a1[0]!.detail.firmId === undefined, a1);
  ok("PF-F3 part 5 DS1 pass: one notice to each active Owner of the waiting firm, item the firm, in FIRM_AND_CONNECTIONS",
    JSON.stringify(notices(A)) === JSON.stringify(ownersA.map((s) => `${s}|${A}|FIRM_AND_CONNECTIONS`)) && NOTIFICATION_GROUP[KIND] === "FIRM_AND_CONNECTIONS", { n: notices(A), ownersA });

  // ------------------------------------------------------------------------------------------------ DS2
  sql(`update msg_notification set read_at = created_at where kind = '${KIND}'`);
  for (const step of [MIN, MIN, 18 * MIN]) { await clock.advance(step); await job.sweep(); }
  ok("PF-F3 part 5 DS2 pass: sweeps at 11, 12 and 30 minutes raise no second alert", downAlerts(alerts1).length === 1, alerts1.raised);
  ok("PF-F3 part 5 DS2 fail: no second notice, and the read one stays read (never marked unread again in the same outage)",
    notices(A).length === ownersA.length && Number(sql(`select count(*) from msg_notification where kind = '${KIND}' and read_at is null`)) === 0, { n: notices(A) });

  // ------------------------------------------------------------------------------------------------ DS3
  ok("PF-F3 part 5 DS3 fail: firm B, with no file waiting, got no notice",
    notices(B).length === 0 && Number(sql(`select count(*) from msg_notification where kind = '${KIND}' and (firm_id = '${B}' or staff_id in (${ownersB.map((s) => `'${s}'`).join(",")}))`)) === 0);
  const seenByB = await withFirm(B, () => walled.msgNotification.count({ where: { kind: KIND } }));
  const seenByA = await withFirm(A, () => walled.msgNotification.count({ where: { kind: KIND } }));
  ok("PF-F3 part 5 DS3 pass: firm A's own scope reads its notices; firm B's reads none", seenByA === ownersA.length && seenByB === 0, { seenByA, seenByB });

  // ------------------------------------------------------------------------------------------------ DS4
  const o4 = await job.scanOne(A, waiting, 2);
  ok("PF-F3 part 5 DS4 pass: the scanner answering again (CLEAN) ends the outage", o4.state === "CLEAN" && job.scannerDownSince === null, { o4, since: job.scannerDownSince });
  const again = await stored(A, PDF);
  scanner.failNext(1);
  await job.scanOne(A, again, 1);
  await clock.advance(SCANNER_DOWN_MS - MIN); await job.sweep();
  const before = downAlerts(alerts1).length;
  await clock.advance(MIN); await job.sweep(); await clock.advance(MIN); await job.sweep();
  ok("PF-F3 part 5 DS4 pass: a new outage 10 minutes long raises one new alert (two in all), not one per sweep",
    before === 1 && downAlerts(alerts1).length === 2, { before, after: downAlerts(alerts1).length });
  ok("PF-F3 part 5 DS4 fail: still one notice per Owner (the new outage marks it unread again, never a second one)",
    notices(A).length === ownersA.length && Number(sql(`select count(*) from msg_notification where kind = '${KIND}' and item_id = '${A}' and read_at is null`)) === ownersA.length, { n: notices(A) });
  clearWaiting();

  // ------------------------------------------------------------------------------------------------ DS5
  const alerts5 = fakeAlerts(), job5 = jobWith(alerts5);
  const missing = await stored(A, null);   // a plat_file whose bytes are not in the store: ERROR not_found
  const o5 = await job5.scanOne(A, missing, 1);
  await clock.advance(SCANNER_DOWN_MS + MIN); await job5.sweep();
  ok("PF-F3 part 5 DS5 pass: a file gone from the store waits (SCAN_PENDING, never CLEAN)", o5.state === "SCAN_PENDING" && scanState(missing) === "SCAN_PENDING", o5);
  ok("PF-F3 part 5 DS5 fail: ERROR not_found never counts as the scanner down: no outage, no alert after 11 minutes",
    job5.scannerDownSince === null && downAlerts(alerts5).length === 0, { since: job5.scannerDownSince, a: alerts5.raised });
  clearWaiting();

  // ------------------------------------------------------------------------------------------------ DS6
  const alerts6 = fakeAlerts(), job6 = jobWith(alerts6);
  const brief = await stored(B, PDF);
  scanner.failNext(1);
  await job6.scanOne(B, brief, 1);
  const since6 = job6.scannerDownSince;
  clearWaiting();   // the file is dealt with some other way (here: set aside) before 10 minutes pass
  await clock.advance(SCANNER_DOWN_MS); await job6.sweep();
  ok("PF-F3 part 5 DS6 pass: the outage had started", since6 !== null);
  ok("PF-F3 part 5 DS6 fail: nothing waiting at 10 minutes: no alert, no notice to firm B, and the outage is forgotten",
    downAlerts(alerts6).length === 0 && notices(B).length === 0 && job6.scannerDownSince === null, { a: alerts6.raised, since: job6.scannerDownSince });

  // ------------------------------------------------------------------------------------------------ DS7
  const alerts7 = fakeAlerts();
  let throwsFor: string | null = B;
  const flaky = { notify: async (tx: unknown, r: { staffId: string }, k: typeof KIND, item: { kind: "firm"; id: string }) => {
    if (item.id === throwsFor) throw new Error("the notice could not be written");
    await notifications.notify(tx as never, r, k, item);
  } };
  const job7 = jobWith(alerts7, { notifications: flaky as never });
  const inA = await stored(A, PDF), inB = await stored(B, PDF);
  sql(`update msg_notification set read_at = created_at where kind = '${KIND}'`);
  scanner.failNext(2);
  await job7.scanOne(A, inA, 1); await job7.scanOne(B, inB, 1);
  await clock.advance(SCANNER_DOWN_MS);
  const r7 = await job7.checkScannerDown();
  ok("PF-F3 part 5 DS7 fail: firm B's notice could not be written: firm A is told, firm B not yet; the alert counts both firms",
    r7.told.includes(A) && !r7.told.includes(B) && notices(B).length === 0 && downAlerts(alerts7).length === 1 && downAlerts(alerts7)[0]!.detail.count === 2, { r7, a: alerts7.raised });
  throwsFor = null;
  await clock.advance(MIN);
  const r7b = await job7.checkScannerDown();
  ok("PF-F3 part 5 DS7 pass: the next sweep tells firm B's Owners only (firm A not again) and raises no second alert",
    JSON.stringify(r7b.told) === JSON.stringify([B]) && notices(B).length === ownersB.length && downAlerts(alerts7).length === 1 && r7b.alerted === false, { r7b, n: notices(B) });
  clearWaiting();

  // ------------------------------------------------------------------------------------------------ DS8
  const row = { id: randomUUID(), kind: KIND, group: "FIRM_AND_CONNECTIONS", item: { kind: "firm", id: A }, label: null, link: null, createdAt: new Date().toISOString(), readAt: null };
  ok("PF-F3 part 5 DS8 pass: the bell reads \"New files are waiting: the virus check is not answering\" and a firm item has no page",
    whatOf(KIND) === "New files are waiting: the virus check is not answering" && pageless(row as never) === true);
  ok("PF-F3 part 5 DS8 fail: a kind the bell does not know still reads \"Something needs you\"", whatOf("not-a-kind") === "Something needs you");

  // ------------------------------------------------------------------------------------------------ DS9
  const alerts9 = fakeAlerts(), job9 = new ScanJob({ db: walled, scan: scanner, doors, jobs, now, alerts: () => alerts9 });
  const quiet = await stored(B, PDF);
  const beforeB = Number(sql(`select count(*) from msg_notification where kind = '${KIND}' and item_id = '${B}' and read_at is null`));
  sql(`update msg_notification set read_at = created_at where kind = '${KIND}'`);
  scanner.failNext(1);
  await job9.scanOne(B, quiet, 1);
  await clock.advance(SCANNER_DOWN_MS); await job9.sweep();
  ok("PF-F3 part 5 DS9 pass: with no NotificationPort bound the alert is still raised, once", downAlerts(alerts9).length === 1, alerts9.raised);
  ok("PF-F3 part 5 DS9 fail: and nobody is told (no notice marked unread)", Number(sql(`select count(*) from msg_notification where kind = '${KIND}' and read_at is null`)) === 0, { beforeB });
  clearWaiting();

  // ------------------------------------------------------------------------------------------------ DS10 (review I1)
  const alerts10 = fakeAlerts(), job10 = jobWith(alerts10);
  const left = await stored(A, PDF);
  for (let attempt = 1; attempt <= 4; attempt++) {   // all four tries fail; the file is left SCAN_PENDING
    scanner.failNext(1); await job10.scanOne(A, left, attempt);
    if (attempt < 4) await clock.advance([1, 4, 16][attempt - 1]! * MIN);
  }
  await clock.advance(MIN); await job10.sweep();
  const alertsAfterOutage = downAlerts(alerts10).length;
  sql(`update msg_notification set read_at = created_at where kind = '${KIND}'`);
  await clock.advance(9 * 60 * MIN);   // the scanner came back unseen: nothing was left to scan
  const lateB = await stored(B, PDF);   // a new upload in firm B, still SCANNING
  await job10.sweep(); await clock.advance(MIN); await job10.sweep();
  ok("PF-F3 part 5 DS10 pass: the outage that left its file SCAN_PENDING was alerted once", alertsAfterOutage === 1, alerts10.raised);
  ok("PF-F3 part 5 DS10 fail: nine hours after the scanner came back, a new upload in firm B tells nobody and raises nothing (the quiet outage is over)",
    unread(B) === 0 && downAlerts(alerts10).length === 1 && job10.scannerDownSince === null, { nB: unread(B), a: alerts10.raised.length, since: job10.scannerDownSince });

  // ------------------------------------------------------------------------------------------------ DS11 (break M1) and DS12
  scanner.failNext(1);
  await job10.scanOne(B, lateB, 1);   // the scanner goes down again, with no scan answered in between
  await clock.advance(SCANNER_DOWN_MS); await job10.sweep();
  const a11 = downAlerts(alerts10);
  ok("PF-F3 part 5 DS11 pass: a second outage with no answer in between raises its own alert (two in all) and tells firm B's Owners",
    a11.length === 2 && unread(B) === ownersB.length && notices(B).length === ownersB.length, { a: a11.length, nB: unread(B) });
  ok("PF-F3 part 5 DS12 fail: firm A's file left SCAN_PENDING by the earlier outage is not counted or told in this one (count 1, A's notices stay read)",
    a11[1]?.detail.count === 1 && scanState(left) === "SCAN_PENDING" && Number(sql(`select count(*) from msg_notification where kind = '${KIND}' and item_id = '${A}' and read_at is null`)) === 0, { a: a11[1], left: scanState(left) });
  ok("PF-F3 part 5 DS12 pass: the second outage counts the one firm whose file failed in it", a11[1]?.detail.count === 1 && notices(B).every((n) => n.includes(`|${B}|`)), a11[1]);
} finally {
  await walled.$disconnect().catch(() => undefined); await owner.$disconnect().catch(() => undefined); await pool.end().catch(() => undefined);
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* the sweep */ }
}
console.log(`\nPF-F3 part 5: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
