// PF-F3 part 4 (R1.66; map row 66; AG-9-21, SA-8-36): a quarantined file's one file.quarantined event, the uploader's door
// told (onQuarantined) and the firm's Owner's one notice. Named tests, a pass and a fail each, one per "Done when" line:
//   DQ1 the EICAR file writes exactly one file.quarantined event and one notice to each active Owner of its firm (kind
//       file-quarantined, item the file); a clean file writes neither
//   DQ2 the job run twice at once and once more: still one event, one notice per Owner, one onQuarantined
//   DQ3 other firms see nothing: firm B's Owners get no notice, firm B's own scope reads no row, and firm B running the job
//       on firm A's file changes nothing
//   DQ4 the door's onQuarantined gets the event's own payload, in the quarantine's transaction (it reads QUARANTINED); a
//       throwing onQuarantined rolls it all back (SCAN_PENDING, no event, no notice), and the retry quarantines once
//   DQ5 only active Owners are told: a Case Officer, an Owner whose grant ended and a deactivated Owner get nothing
//   DQ6 a notice that cannot be written rolls the quarantine back (never QUARANTINED without its notice); no
//       NotificationPort bound: the event is still written and nobody is told
//   DQ7 the bell's words: "A file was removed as unsafe", a file has no page (no "can no longer be opened" line); an
//       unknown kind still reads "Something needs you"
//   DQ8 the feature hands NotificationPort to the scan job (the optional NOTIFICATION_PORT token)
//   DQ9 an Owner who switched off in-app NEEDS_YOU notices gets none; the quarantine still commits and the other Owner is
//       told (review nit 1)
// A scratch database (every migration), PF-12's walls as xr_app (the API's role), NotificationPort's real adapter, the fake
// jobs on a fake clock, files in memory. No network, US$0.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pff3_quarantine_notice.ts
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
const DB = `xr_studio_pff3q_${process.pid}`;
const urlOf = (d: string) => `postgresql://xr_studio@127.0.0.1:54329/${d}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8" }).trim();
execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = urlOf(DB);
for (const k of ["PLATFORM_IDENTITY", "PLATFORM_ENVIRONMENT", "PLATFORM_SAMPLE_SEED", "PLATFORM_LOCAL_SECRET", "PLATFORM_FILES"]) delete process.env[k];

const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { appDatabaseUrl, WalledPool, withFirm } = await import("../api/src/platform/firm-scope.ts");
const { UploadDoors } = await import("../api/src/platform/files/uploads/doors.ts");
const { ScanJob } = await import("../api/src/platform/files/scan/scan-job.ts");
const { PrismaNotificationPort, NOTIFICATION_PORT } = await import("../api/src/platform/notifications/store.ts");
const { PrismaNotificationPrefs } = await import("../api/src/platform/settings/notifications/prefs.ts");
const { FILE_EVENT } = await import("../ports/events/files.ts");
const { NOTIFICATION_KIND, NOTIFICATION_GROUP, NOTIFICATION_ITEM_KIND } = await import("../ports/notifications.ts");
const { fakeFiles } = await import("../ports/files.ts");
const { EICAR, fakeScan } = await import("../ports/scan.ts");
const { FakeClock } = await import("../ports/clock.ts");
const { fakeJobs } = await import("../ports/jobs.ts");
const { whatOf, pageless } = await import("../web/src/modules/platform/notifications/contract.ts");

const enc = (s: string) => new TextEncoder().encode(s);
const PDF = enc("%PDF-1.4\n%a Sample letter of invitation\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");
const sha = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");
const KIND = NOTIFICATION_KIND.FILE_QUARANTINED;
const canon = (o: unknown) => JSON.stringify(Object.entries(o as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)));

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
  const told: { event: unknown; state: string | undefined }[] = [];
  let quarantineThrowsFor: string | null = null;
  const doors = new UploadDoors();
  doors.register("STAFF", { allowedKinds: ["pdf"], authorize: async () => null, keyOf: (_t, id) => `scan-notice/${id}`,
    onQuarantined: async (tx, event) => {
      const [row] = await tx.$queryRaw<{ scan_state: string }[]>`select scan_state::text from plat_file where id = ${event.fileId}::uuid`;
      if (event.fileId === quarantineThrowsFor) throw new Error("the door's re-request could not be written");
      told.push({ event, state: row?.scan_state });
    } });
  const notifications = new PrismaNotificationPort((tx) => new PrismaNotificationPrefs(tx), () => clock.now());
  const job = new ScanJob({ db: walled, scan: scanner, doors, jobs, now: () => clock.now().getTime(), notifications });
  const stored = async (firmId: string, bytes: Uint8Array) => {
    const key = `scan-notice/${randomUUID()}.pdf`;
    await files.put(firmId, key, bytes, "application/pdf");
    return withFirm(firmId, async () => (await walled.platFile.create({ data: { firmId, key, door: "STAFF", sha256: sha(bytes), sizeBytes: bytes.length, mediaType: "application/pdf" }, select: { id: true } })).id);
  };
  const scanState = (id: string) => sql(`select scan_state from plat_file where id = '${id}'`);
  const events = (id: string) => Number(sql(`select count(*) from module_event where type = '${FILE_EVENT.FILE_QUARANTINED}' and subject_id = '${id}'`));
  const notices = (id: string) => sql(`select staff_id || '|' || firm_id || '|' || "group" from msg_notification where kind = '${KIND}' and item_kind = 'file' and item_id = '${id}' order by staff_id`).split("\n").filter(Boolean);
  const toldOf = (id: string) => told.filter((t) => (t.event as { fileId: string }).fileId === id);

  // ------------------------------------------------------------------------------------------------ DQ1
  const bad = await stored(A, enc(EICAR)), clean = await stored(A, PDF);
  const o1 = await job.scanOne(A, bad, 1), o1c = await job.scanOne(A, clean, 1);
  ok("PF-F3 part 4 DQ1 pass: the EICAR file is QUARANTINED with exactly one file.quarantined event", o1.state === "QUARANTINED" && o1.changed && events(bad) === 1, { o1, e: events(bad) });
  ok("PF-F3 part 4 DQ1 pass: exactly one notice to each active Owner of the file's firm, in NEEDS_YOU, item the file",
    JSON.stringify(notices(bad)) === JSON.stringify(ownersA.map((s) => `${s}|${A}|NEEDS_YOU`)) && NOTIFICATION_GROUP[KIND] === "NEEDS_YOU" && (NOTIFICATION_ITEM_KIND as readonly string[]).includes("file"), { n: notices(bad), ownersA });
  ok("PF-F3 part 4 DQ1 fail: a clean file writes no event and no notice, and its door's onQuarantined never runs",
    o1c.state === "CLEAN" && events(clean) === 0 && notices(clean).length === 0 && toldOf(clean).length === 0, { o1c, n: notices(clean) });

  // ------------------------------------------------------------------------------------------------ DQ2
  const twice = await stored(A, enc(`x${EICAR}`));
  const runs = await Promise.all([job.scanOne(A, twice, 1), job.scanOne(A, twice, 1)]);
  runs.push(await job.scanOne(A, twice, 1));
  ok("PF-F3 part 4 DQ2 pass: the job run twice at once and once more changes the file once", runs.filter((r) => r.changed).length === 1 && scanState(twice) === "QUARANTINED", runs);
  ok("PF-F3 part 4 DQ2 fail: no second event, no second notice per Owner and no second onQuarantined",
    events(twice) === 1 && notices(twice).length === ownersA.length && Number(sql(`select count(*) from msg_notification where kind = '${KIND}' and item_id = '${twice}'`)) === ownersA.length && toldOf(twice).length === 1, { e: events(twice), n: notices(twice), t: toldOf(twice).length });

  // ------------------------------------------------------------------------------------------------ DQ3
  ok("PF-F3 part 4 DQ3 pass: firm B's Owners got no notice of firm A's quarantined files",
    Number(sql(`select count(*) from msg_notification where kind = '${KIND}' and (firm_id = '${B}' or staff_id in (${ownersB.map((s) => `'${s}'`).join(",")}))`)) === 0);
  const seenByB = await withFirm(B, () => walled.msgNotification.count({ where: { kind: KIND } }));
  const seenByA = await withFirm(A, () => walled.msgNotification.count({ where: { kind: KIND } }));
  ok("PF-F3 part 4 DQ3 fail: in firm B's own scope no quarantine notice is readable; firm A's scope reads its own",
    seenByB === 0 && seenByA === ownersA.length * 2, { seenByB, seenByA });
  const crossBad = await stored(A, enc(`y${EICAR}`));
  const oX = await job.scanOne(B, crossBad, 1);
  ok("PF-F3 part 4 DQ3 fail: firm B running the job on firm A's file finds nothing: no state change, event or notice",
    oX.state === "GONE" && scanState(crossBad) === "SCANNING" && events(crossBad) === 0 && notices(crossBad).length === 0, { oX });
  const oA = await job.scanOne(A, crossBad, 1);
  ok("PF-F3 part 4 DQ3 pass: the same file scanned as its own firm tells firm A's Owners only", oA.state === "QUARANTINED" && notices(crossBad).every((n) => n.includes(`|${A}|`)) && notices(crossBad).length === ownersA.length);

  // ------------------------------------------------------------------------------------------------ DQ4
  const ev = JSON.parse(sql(`select payload::text from module_event where type = '${FILE_EVENT.FILE_QUARANTINED}' and subject_id = '${bad}'`));
  ok("PF-F3 part 4 DQ4 pass: the door's onQuarantined got the event's own payload, once, inside the transaction (it read QUARANTINED)",
    toldOf(bad).length === 1 && canon(toldOf(bad)[0]!.event) === canon(ev) && toldOf(bad)[0]!.state === "QUARANTINED", { told: toldOf(bad), ev });
  const rolled = await stored(A, enc(`z${EICAR}`));
  quarantineThrowsFor = rolled;
  const oR = await job.scanOne(A, rolled, 1);
  ok("PF-F3 part 4 DQ4 fail: a throwing onQuarantined rolls it all back: SCAN_PENDING with a retry, no event, no notice",
    oR.state === "SCAN_PENDING" && oR.retryQueued === true && scanState(rolled) === "SCAN_PENDING" && events(rolled) === 0 && notices(rolled).length === 0, { oR, n: notices(rolled) });
  quarantineThrowsFor = null;
  const oR2 = await job.scanOne(A, rolled, 2);
  ok("PF-F3 part 4 DQ4 pass: the retry quarantines it with one event, one notice per Owner and one onQuarantined",
    oR2.state === "QUARANTINED" && events(rolled) === 1 && notices(rolled).length === ownersA.length && toldOf(rolled).length === 1, { oR2 });

  // ------------------------------------------------------------------------------------------------ DQ5
  const firstOwner = ownersA[0]!;
  const officer = sql(`insert into platform_staff (id, firm_id, email, display_name, status, updated_at) values (gen_random_uuid(), '${A}', 'officer-pff3q@example.test', 'Case Officer', 'ACTIVE', now()) returning id`).split("\n")[0]!;
  sql(`insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), '${A}', '${officer}', 'CASE_OFFICER', 'pff3q-test')`);
  const ended = sql(`insert into platform_staff (id, firm_id, email, display_name, status, updated_at) values (gen_random_uuid(), '${A}', 'ended-pff3q@example.test', 'Former Owner', 'ACTIVE', now()) returning id`).split("\n")[0]!;
  sql(`insert into platform_role_grant (id, firm_id, staff_id, role, ended_at, ended_by, granted_by, granted_at) values (gen_random_uuid(), '${A}', '${ended}', 'OWNER', now(), 'pff3q-test', 'pff3q-test', now() - interval '1 day')`);
  const gone = sql(`insert into platform_staff (id, firm_id, email, display_name, status, updated_at) values (gen_random_uuid(), '${A}', 'gone-pff3q@example.test', 'Deactivated Owner', 'DEACTIVATED', now()) returning id`).split("\n")[0]!;
  sql(`insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), '${A}', '${gone}', 'OWNER', 'pff3q-test')`);
  const roles = await stored(A, enc(`r${EICAR}`));
  await job.scanOne(A, roles, 1);
  const who = notices(roles).map((n) => n.split("|")[0]);
  ok("PF-F3 part 4 DQ5 pass: the active Owners are told", ownersA.every((s) => who.includes(s)) && who.includes(firstOwner), who);
  ok("PF-F3 part 4 DQ5 fail: a Case Officer and an Owner whose grant ended are not told (the scan job's own filter); a deactivated Owner is not told (the job's filter and, behind it, the port's)",
    !who.includes(officer) && !who.includes(ended) && !who.includes(gone) && who.length === ownersA.length, { who, officer, ended, gone });

  // ------------------------------------------------------------------------------------------------ DQ6
  const broken = { notify: async () => { throw new Error("the notice could not be written"); } };
  const noNotice = await stored(A, enc(`n${EICAR}`));
  const oN = await new ScanJob({ db: walled, scan: scanner, doors, jobs, now: () => clock.now().getTime(), notifications: broken }).scanOne(A, noNotice, 1);
  ok("PF-F3 part 4 DQ6 fail: a notice that cannot be written rolls the quarantine back (SCAN_PENDING, no event): never quarantined untold",
    oN.state === "SCAN_PENDING" && scanState(noNotice) === "SCAN_PENDING" && events(noNotice) === 0 && notices(noNotice).length === 0, { oN });
  const unbound = await stored(A, enc(`u${EICAR}`));
  const oU = await new ScanJob({ db: walled, scan: scanner, doors, jobs, now: () => clock.now().getTime() }).scanOne(A, unbound, 1);
  ok("PF-F3 part 4 DQ6 pass: with no NotificationPort bound the file is still QUARANTINED with its one event, and nobody is told",
    oU.state === "QUARANTINED" && events(unbound) === 1 && notices(unbound).length === 0 && toldOf(unbound).length === 1, { oU });

  // ------------------------------------------------------------------------------------------------ DQ7
  const row = { id: randomUUID(), kind: KIND, group: "NEEDS_YOU", item: { kind: "file", id: bad }, label: null, link: null, createdAt: new Date().toISOString(), readAt: null };
  ok("PF-F3 part 4 DQ7 pass: the bell reads \"A file was removed as unsafe\" and a file has no page", whatOf(KIND) === "A file was removed as unsafe" && pageless(row as never) === true);
  ok("PF-F3 part 4 DQ7 fail: a kind the bell does not know still reads \"Something needs you\", and a case item is not pageless",
    whatOf("not-a-kind") === "Something needs you" && pageless({ ...row, item: { kind: "case", id: bad } } as never) === false);

  // ------------------------------------------------------------------------------------------------ DQ8
  const feature = (await import("../api/src/features/platform-files.ts")).default;
  const prov = (feature.providers as { provide: unknown; inject?: unknown[]; useFactory?: (...a: unknown[]) => Promise<unknown> }[]).find((p) => p.provide === ScanJob)!;
  const optionalPort = prov.inject?.find((i) => typeof i === "object" && i !== null && (i as { token?: unknown }).token === NOTIFICATION_PORT) as { optional?: boolean } | undefined;
  ok("PF-F3 part 4 DQ8 pass: the feature injects NOTIFICATION_PORT, optional, into the scan job", optionalPort?.optional === true, prov.inject);
  const spyJobs = { handle: async () => undefined, recurring: async () => undefined };
  const viaFeature = await prov.useFactory!(walled, files, new UploadDoors(), { now: () => clock.now().getTime() }, spyJobs, notifications) as InstanceType<typeof ScanJob>;
  // The feature's job scans with its own stand-in over the real store, which does not hold this test's bytes; the same job's
  // dependencies (the port the factory was handed included) are run here on the fake scanner.
  const wired = new ScanJob({ ...(viaFeature as unknown as { d: ConstructorParameters<typeof ScanJob>[0] }).d, scan: scanner });
  const fromFeature = await stored(A, enc(`f${EICAR}`));
  const oF = await wired.scanOne(A, fromFeature, 1);
  ok("PF-F3 part 4 DQ8 fail: a scan job the feature built with the port tells the Owners (no port lost on the way)", oF.state === "QUARANTINED" && notices(fromFeature).length === ownersA.length, { oF, n: notices(fromFeature) });

  // ------------------------------------------------------------------------------------------------ DQ9
  const second = sql(`insert into platform_staff (id, firm_id, email, display_name, status, updated_at) values (gen_random_uuid(), '${A}', 'second-owner-pff3q@example.test', 'Second Owner', 'ACTIVE', now()) returning id`).split("\n")[0]!;
  sql(`insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), '${A}', '${second}', 'OWNER', 'pff3q-test')`);
  sql(`insert into platform_notification_preference (staff_id, firm_id, "group", in_app, email, updated_at) values ('${firstOwner}', '${A}', 'NEEDS_YOU', false, true, now())`);
  const muted = await stored(A, enc(`m${EICAR}`));
  const oM = await job.scanOne(A, muted, 1);
  const mutedWho = notices(muted).map((n) => n.split("|")[0]);
  ok("PF-F3 part 4 DQ9 pass: with one Owner's NEEDS_YOU in-app switch off, the quarantine commits (one event) and the other Owner is told",
    oM.state === "QUARANTINED" && events(muted) === 1 && mutedWho.includes(second), { oM, mutedWho });
  ok("PF-F3 part 4 DQ9 fail: the Owner who switched NEEDS_YOU off gets no notice", !mutedWho.includes(firstOwner), { mutedWho, firstOwner });
} finally {
  await walled.$disconnect().catch(() => undefined); await owner.$disconnect().catch(() => undefined); await pool.end().catch(() => undefined);
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* the sweep */ }
}
console.log(`\nPF-F3 part 4: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
