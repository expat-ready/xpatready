// PF-F3 part 2a (R1.66; map row 66; SA-8-36, SA8-D2, AG-9-21): the scan gate inside the FilesPort every module is handed.
// Named tests, a pass and a fail each, one per "Done when" line of this part:
//   G1 an upload SCANNING or SCAN_PENDING is refused with 409 "Still being checked"; a CLEAN one is served
//   G2 a QUARANTINED upload is refused with 410 "Removed: unsafe file"; its bytes never leave the store
//   G3 a file with no plat_file row (one the platform wrote) is served as before; the same key with a row is judged
//   G4 another firm's key reads as absent (null), never as a refusal that would tell it the file exists
//   G5 a state read that fails throws: nothing is served on a guess (fail closed)
//   G6 getForScan reads a file still being checked (the scanner's read only); scanState answers the row's state
//   G7 an S3 download link is not opened (no URL) for an upload still being checked (409) or removed as unsafe (410)
//   G8 the app hands every module the gated store: the LocalFiles provider (choose.ts and the retainers feature), and every
//      feature that builds a service by hand with boundFiles() wraps it in gatedFiles()
//   G9 with the scan job: the local stand-in scans through the gate (getForScan) and a CLEAN file is then served; an EICAR
//      file ends 410; the stand-in is bound only on the local store (on S3, GuardDuty: check_pff3_guardduty.ts GD8)
//   G10 FilesPort's contract holds for ScanGatedFiles
//   G11 an upload's bytes with no row yet (the rail stores before it writes the row) count as still being checked (break B1, B2, B5 on #4610)
//   G12 a message attachment is read through the gate before anything is queued (break B3)
//   G13 only the scan code calls getForScan (break B4)
// A scratch database (every migration), PF-12's walls as xr_app (the API's role), files in memory. No network, US$0.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pff3_gate.ts
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 700)}` : ""}`); };

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations"), API = join(STUDIO, "api", "src");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_pff3g_${process.pid}`;
const urlOf = (d: string) => `postgresql://xr_studio@127.0.0.1:54329/${d}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8" }).trim();
execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = urlOf(DB);
for (const k of ["PLATFORM_IDENTITY", "PLATFORM_ENVIRONMENT", "PLATFORM_SAMPLE_SEED", "PLATFORM_LOCAL_SECRET", "PLATFORM_FILES"]) delete process.env[k];

const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { appDatabaseUrl, WalledPool, withFirm } = await import("../api/src/platform/firm-scope.ts");
const { ScanGatedFiles, gatedFiles, FileStillChecking, FileRemovedUnsafe, STILL_CHECKING, REMOVED_UNSAFE } = await import("../api/src/platform/files/scan/gate.ts");
const { S3FileLinks } = await import("../api/src/platform/files/s3-files.ts");
const { UploadDoors } = await import("../api/src/platform/files/uploads/doors.ts");
const { ScanJob } = await import("../api/src/platform/files/scan/scan-job.ts");
const { EicarOnlyScan, STAND_IN } = await import("../api/src/platform/files/scan/local-scan.ts");
const { LocalFiles } = await import("../api/src/front-office/files.ts");
const { fakeFiles } = await import("../ports/files.ts");
const { EICAR } = await import("../ports/scan.ts");
const { fakeJobs } = await import("../ports/jobs.ts");
const { FakeClock } = await import("../ports/clock.ts");
const { runContract } = await import("../ports/contracts/contract.ts");
const { filesPortContract } = await import("../ports/contracts/files-port.contract.ts");

const enc = (s: string) => new TextEncoder().encode(s);
const PDF = enc("%PDF-1.4\n%a Sample letter\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");
const sha = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");
const status = (e: unknown) => (e as { getStatus?: () => number })?.getStatus?.();
const body = (e: unknown) => (e as { getResponse?: () => unknown })?.getResponse?.() as { title?: string; detail?: string } | undefined;
const refusedWith = async (f: () => Promise<unknown>) => { try { const v = await f(); return { served: v }; } catch (e) { return { status: status(e), body: body(e), error: e }; } };

const owner = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
const pool = new WalledPool({ connectionString: appDatabaseUrl(urlOf(DB), {}), max: 4, options: "-c TimeZone=UTC" });
const walled = new PrismaClient({ adapter: new PrismaPg(pool) });
try {
  await seedSampleFirms(owner);
  const A = sql(`select id from platform_firm where key = 'sample-firm'`), B = sql(`select id from platform_firm where key = 'sample-solo'`);
  const store = fakeFiles(), gate = new ScanGatedFiles(walled, store);
  /** An upload the rail stored: bytes in the store and a plat_file row (SCANNING, as the database insists). */
  const upload = async (firmId: string, bytes: Uint8Array = PDF) => {
    const key = `gate-check/${randomUUID()}.pdf`;
    await store.put(firmId, key, bytes, "application/pdf");
    const id = await withFirm(firmId, async () => (await walled.platFile.create({ data: { firmId, key, door: "STAFF", sha256: sha(bytes), sizeBytes: bytes.length, mediaType: "application/pdf" }, select: { id: true } })).id);
    return { key, id };
  };
  const setState = (id: string, s: "SCAN_PENDING" | "CLEAN" | "QUARANTINED") => sql(`update plat_file set scan_state = '${s}', scanned_at = ${s === "SCAN_PENDING" ? "null" : "now()"}, signature_name = ${s === "QUARANTINED" ? "'EICAR-Test-File'" : "null"} where id = '${id}'`);

  // ---------------------------------------------------------------------------------------------- G1: still being checked
  const u1 = await upload(A);
  const r1 = await refusedWith(() => gate.get(A, u1.key));
  ok("PF-F3 G1 pass: a SCANNING upload is refused with 409 \"Still being checked\" in words", r1.status === 409 && r1.error instanceof FileStillChecking && r1.body?.title === STILL_CHECKING.title && /virus/.test(r1.body?.detail ?? ""), r1);
  setState(u1.id, "SCAN_PENDING");
  const r1b = await refusedWith(() => gate.get(A, u1.key));
  ok("PF-F3 G1 pass: a SCAN_PENDING upload (the scanner errored) is refused with 409 too: never served by default", r1b.status === 409, r1b);
  setState(u1.id, "CLEAN");
  const r1c = await gate.get(A, u1.key);
  ok("PF-F3 G1 fail: once CLEAN the same upload is served, its bytes unchanged", r1c !== null && sha(r1c.bytes) === sha(PDF), r1c && { key: r1c.key });

  // ---------------------------------------------------------------------------------------------- G2: removed as unsafe
  const u2 = await upload(A, enc(EICAR));
  setState(u2.id, "QUARANTINED");
  const r2 = await refusedWith(() => gate.get(A, u2.key));
  ok("PF-F3 G2 pass: a QUARANTINED upload is refused with 410 \"Removed: unsafe file\" in words, no bytes", r2.status === 410 && r2.error instanceof FileRemovedUnsafe && r2.body?.title === REMOVED_UNSAFE.title && !("served" in r2), r2.status);
  ok("PF-F3 G2 fail: the quarantined bytes are still kept in the store (for the record), only never served", (await store.get(A, u2.key)) !== null);

  // ---------------------------------------------------------------------------------------------- G3: no row
  await store.put(A, "retainers/r-1/v1.pdf", PDF, "application/pdf");
  const r3 = await gate.get(A, "retainers/r-1/v1.pdf");
  ok("PF-F3 G3 pass: a file the platform wrote (no plat_file row) is served as before", r3 !== null && sha(r3.bytes) === sha(PDF));
  ok("PF-F3 G3 fail: an absent key with no row reads as absent (null), not a refusal", (await gate.get(A, "retainers/none/v1.pdf")) === null);

  // ---------------------------------------------------------------------------------------------- G4: another firm
  const u4 = await upload(A);
  const r4 = await refusedWith(() => gate.get(B, u4.key));
  ok("PF-F3 G4 pass: firm B reading firm A's SCANNING upload gets null (absent), not 409: B never learns it exists", "served" in r4 && r4.served === null, r4);
  ok("PF-F3 G4 fail: firm A itself is refused (409) for the same key", (await refusedWith(() => gate.get(A, u4.key))).status === 409);
  ok("PF-F3 G4 pass: scanState of another firm's key is null (PF-12's wall)", (await gate.scanState(B, u4.key)) === null && (await gate.scanState(A, u4.key)) === "SCANNING");

  // ---------------------------------------------------------------------------------------------- G5: fail closed
  let storeRead = false;
  const broken = new ScanGatedFiles({ platFile: { findUnique: async () => { throw new Error("database down"); } } } as never, { ...store, get: async (f: string, k: string) => { storeRead = true; return store.get(f, k); } } as never);
  const r5 = await refusedWith(() => broken.get(A, "retainers/r-1/v1.pdf"));
  ok("PF-F3 G5 pass: when the scan state cannot be read, get throws and the store is never read", !("served" in r5) && !storeRead, r5);
  const r5b = await refusedWith(() => gate.get("not-a-firm", "x/y.pdf"));
  ok("PF-F3 G5 fail: a malformed firm id is refused before any read (no state, no bytes)", !("served" in r5b));

  // ---------------------------------------------------------------------------------------------- G6: the scanner's read
  const u6 = await upload(A);
  const r6 = await gate.getForScan(A, u6.key);
  ok("PF-F3 G6 pass: getForScan reads a file still being checked (the scanner reads it to scan it)", r6 !== null && sha(r6.bytes) === sha(PDF));
  ok("PF-F3 G6 fail: a plain get of the same file is refused", (await refusedWith(() => gate.get(A, u6.key))).status === 409);

  // ---------------------------------------------------------------------------------------------- G7: S3 links
  process.env.PLATFORM_FILES_LINK_KEY = "pff3-gate-check-link-key-0123456789abcdef";
  const secret = { reveal: () => "pff3-gate-check-link-key-0123456789abcdef" } as never;
  const s3 = { exists: async () => true, signedGetUrl: async () => "https://bucket.example/signed" } as never;
  const now = () => Date.now();
  const gatedLinks = new S3FileLinks(s3, secret, now, gate), plainLinks = new S3FileLinks(s3, secret, now);
  const staff = randomUUID();
  const t7 = gatedLinks.sign(A, staff, u6.key), t7q = gatedLinks.sign(A, staff, u2.key), t7c = gatedLinks.sign(A, staff, u1.key);
  const o7 = await gatedLinks.open(t7.token, A, staff), o7q = await gatedLinks.open(t7q.token, A, staff), o7c = await gatedLinks.open(t7c.token, A, staff);
  ok("PF-F3 G7 pass: an S3 link to an upload still being checked answers 409 in words, with no URL", o7.status === 409 && !("url" in o7) && (o7 as { title?: string }).title === STILL_CHECKING.title, o7);
  ok("PF-F3 G7 pass: an S3 link to a quarantined upload answers 410 in words, with no URL", o7q.status === 410 && !("url" in o7q), o7q);
  ok("PF-F3 G7 pass: an S3 link to a CLEAN upload opens (a URL)", o7c.status === 200 && "url" in o7c, o7c);
  const o7plain = await plainLinks.open(plainLinks.sign(A, staff, u6.key).token, A, staff);
  ok("PF-F3 G7 fail: the same link without the gate would have opened (200): the gate is what refuses it", o7plain.status === 200, o7plain);

  // ---------------------------------------------------------------------------------------------- G8: the app's binding
  const { filesProviders } = await import("../api/src/platform/files/choose.ts");
  process.env.FO_FILES_DIR = join(STUDIO, "var", `pff3g-${process.pid}`);
  const bound = (filesProviders[0] as { useFactory: (db: unknown) => unknown }).useFactory(walled);
  ok("PF-F3 G8 pass: the app's LocalFiles provider hands out the store behind the gate", bound instanceof ScanGatedFiles && (bound as InstanceType<typeof ScanGatedFiles>).store instanceof LocalFiles, bound?.constructor?.name);
  const retainers = (await import("../api/src/features/front-office-retainers.ts")).default;
  const rp = (retainers.providers as { provide?: unknown; useFactory?: (...a: unknown[]) => unknown }[]).find((p) => p.provide === LocalFiles)!;
  const rbound = rp.useFactory!(walled, { now: () => Date.now() }, null);
  ok("PF-F3 G8 pass: the retainers' provider (EntitledFiles, plan limits) is behind the gate too", rbound instanceof ScanGatedFiles, rbound?.constructor?.name);
  ok("PF-F3 G8 pass: gatedFiles never wraps twice", gatedFiles(walled, bound as never) === bound);
  // Every hand-built service: a boundFiles() call outside choose.ts sits inside gatedFiles(...), except the messages'
  // module-level copy that only the email adapter reads (a message's own attachments; named with its reason in the file).
  const walk = (d: string, out: string[] = []) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) walk(p, out); else if (p.endsWith(".ts")) out.push(p); } return out; };
  const ungated = (src: string) => src.split("\n").filter((l) => /boundFiles\(\)/.test(l) && !/gatedFiles\(.*boundFiles\(\)/.test(l) && !/^\s*(\/\/|\*)/.test(l) && !/^const files = boundFiles\(\);$/.test(l.trim()) && !/import /.test(l));
  const offenders = walk(API).filter((p) => !p.endsWith("platform/files/choose.ts")).flatMap((p) => ungated(readFileSync(p, "utf8")).map((l) => `${p.slice(API.length + 1)}: ${l.trim().slice(0, 80)}`));
  ok("PF-F3 G8 pass: every feature that builds a service with boundFiles() hands it over through gatedFiles()", offenders.length === 0, offenders);
  ok("PF-F3 G8 fail: the scan finds a feature written as before (files: boundFiles(), with no gate)", ungated("    const svc = new PersonExports({ db, files: boundFiles(), jobs });").length === 1);
  const messagesSrc = readFileSync(join(API, "features", "platform-messages.ts"), "utf8");
  ok("PF-F3 G8 pass: the messages' providers each take the gated store", (messagesSrc.match(/gatedFiles\(db, files\)/g) ?? []).length === 3);

  // ---------------------------------------------------------------------------------------------- G9: with the scan job
  const clock = new FakeClock(new Date()), jobs = fakeJobs(clock), doors = new UploadDoors();
  doors.register("STAFF", { allowedKinds: ["pdf"], authorize: async () => null, keyOf: (_t, id) => `gate-check/${id}` });
  const standIn = new EicarOnlyScan(gate);
  const job = new ScanJob({ db: walled, scan: standIn, doors, jobs, now: () => clock.now().getTime() });
  const u9 = await upload(A), u9bad = await upload(A, enc(EICAR));
  ok("PF-F3 G9 fail: before its scan the upload is refused (409)", (await refusedWith(() => gate.get(A, u9.key))).status === 409);
  const o9 = await job.scanOne(A, u9.id, 1), o9bad = await job.scanOne(A, u9bad.id, 1);
  ok("PF-F3 G9 pass: the stand-in scans through the gate (getForScan): the file becomes CLEAN, not an error", o9.state === "CLEAN", o9);
  const r9 = await gate.get(A, u9.key);
  ok("PF-F3 G9 pass: once CLEAN the upload is served through the gate", r9 !== null && sha(r9.bytes) === sha(PDF));
  ok("PF-F3 G9 pass: the EICAR upload ends QUARANTINED and is refused with 410", o9bad.state === "QUARANTINED" && (await refusedWith(() => gate.get(A, u9bad.key))).status === 410, o9bad);
  const plainReader = new EicarOnlyScan({ getForScan: (f, k) => gate.get(f, k) });
  const u9b = await upload(A);
  const o9b = await new ScanJob({ db: walled, scan: plainReader, doors, jobs, now: () => clock.now().getTime() }).scanOne(A, u9b.id, 4);
  ok("PF-F3 G9 fail: a scanner reading through the gated get could never scan (the gate refuses it): SCAN_PENDING, never CLEAN", o9b.state === "SCAN_PENDING", o9b);
  ok("PF-F3 G9 pass: the stand-in says what it is (not a virus scanner)", standIn.kind === STAND_IN);
  const feature = (await import("../api/src/features/platform-files.ts")).default;
  const factory = (feature.providers as { provide: unknown; useFactory?: (...a: unknown[]) => Promise<unknown> }[]).find((p) => p.provide === ScanJob)!.useFactory!;
  const spy = { handle: async () => undefined, recurring: async () => undefined };
  const onLocal = await factory(walled, store, new UploadDoors(), { now: () => 0 }, spy);
  process.env.PLATFORM_FILES = "s3";
  // PF-F3 follow-up: on S3 the scanner is GuardDuty (check_pff3_guardduty.ts GD8); here, with no S3 settings, the binding stops.
  let onS3: unknown = null, s3Stop = "";
  try { onS3 = await factory(walled, store, new UploadDoors(), { now: () => 0 }, spy); } catch (e) { s3Stop = String(e); }
  delete process.env.PLATFORM_FILES;
  ok("PF-F3 G9 pass: the stand-in scan job is bound on the local store", onLocal instanceof ScanJob && (onLocal as unknown as { d?: { scan?: unknown } }).d?.scan instanceof EicarOnlyScan);
  ok("PF-F3 G9 fail: on S3 the stand-in is never bound (here, without the S3 settings, the binding stops naming the bucket setting)", onS3 === null && /PLATFORM_FILES_BUCKET/.test(s3Stop), s3Stop);

  // ---------------------------------------------------------------------------------------------- G11: bytes, no row yet
  // Break B1/B2/B5 on #4610: the rail stores bytes before it writes the row, and keeps them for a retry when the door
  // fails with a 5xx. A file in an upload door's folder with bytes and no row is still being checked.
  const railDoors = new UploadDoors();
  railDoors.register("STAFF", { allowedKinds: ["pdf"], authorize: async () => null, keyOf: (t, id) => `rail-check/${t.personId}/${id}` });
  const orphan = railDoors.keyFor("STAFF", { personId: randomUUID() }, randomUUID().replace(/-/g, ""));
  await store.put(A, orphan, PDF, "application/pdf");   // the rail's put; the row's transaction then failed (a 5xx kept the bytes)
  const r11 = await refusedWith(() => gate.get(A, orphan));
  ok("PF-F3 G11 pass: an upload's bytes with no row yet (the door failed, or the finish is still running) are refused with 409, not served", r11.status === 409, r11);
  ok("PF-F3 G11 pass: its scan state reads SCANNING, so an S3 link opens no URL for it either", (await gate.scanState(A, orphan)) === "SCANNING" && (await gatedLinks.open(gatedLinks.sign(A, staff, orphan).token, A, staff)).status === 409);
  ok("PF-F3 G11 pass: another firm still reads that key as absent (null), and an absent upload key reads as absent", (await gate.get(B, orphan)) === null && (await gate.get(A, `rail-check/${randomUUID()}/x`)) === null);
  ok("PF-F3 G11 fail: a file the platform wrote, outside every upload door's folder, is still served with no row", (await gate.get(A, "retainers/r-1/v1.pdf")) !== null);
  const probed = new UploadDoors();
  probed.register("CLIENT_LINK", { allowedKinds: ["pdf"], authorize: async () => null, keyOf: (_t, id) => `probe-root/${id}` });
  await store.put(A, "probe-root/before-any-upload.pdf", PDF, "application/pdf");
  ok("PF-F3 G11 pass: a door's folder is known from its registration, before any upload works out a key", (await refusedWith(() => gate.get(A, "probe-root/before-any-upload.pdf"))).status === 409);

  // ---------------------------------------------------------------------------------------------- G12: attachments
  // Break B3 on #4610: a message attachment is read through the gate before anything is queued.
  const { checkAttachments } = await import("../api/src/platform/messages/send/messages.ts");
  const { MessageRefused } = await import("../ports/messages.ts");
  const refusedMsg = async (keys: string[]) => { try { await checkAttachments(gate, A, keys); return null; } catch (e) { return e; } };
  const e12a = await refusedMsg([u6.key]), e12b = await refusedMsg([u2.key]), e12c = await refusedMsg([orphan]);
  ok("PF-F3 G12 pass: an attachment still being checked is refused before the message is queued", e12a instanceof MessageRefused && /still being checked/.test((e12a as Error).message), String(e12a));
  ok("PF-F3 G12 pass: a quarantined attachment is refused", e12b instanceof MessageRefused && /removed as unsafe/.test((e12b as Error).message), String(e12b));
  ok("PF-F3 G12 pass: an upload's bytes with no row yet are refused as an attachment too", e12c instanceof MessageRefused, String(e12c));
  ok("PF-F3 G12 fail: a CLEAN upload and a file the platform wrote are accepted as attachments", (await refusedMsg([u1.key, "retainers/r-1/v1.pdf"])) === null);
  ok("PF-F3 G12 fail: through the store without the gate, the quarantined attachment would pass (the gate is what refuses it)", (await (async () => { try { await checkAttachments(store, A, [u2.key]); return null; } catch (e) { return e; } })()) === null);

  // ---------------------------------------------------------------------------------------------- G13: the scanner's read
  // Break B4 on #4610: getForScan reads past the gate, so only the scan code (files/scan/) calls it.
  const callers = walk(API).filter((p) => !p.includes("/platform/files/scan/") && /\.getForScan\(/.test(readFileSync(p, "utf8"))).map((p) => p.slice(API.length + 1));
  ok("PF-F3 G13 pass: nothing outside files/scan/ calls getForScan", callers.length === 0, callers);
  ok("PF-F3 G13 fail: the scan finds a caller written outside (the pattern matches a call)", /\.getForScan\(/.test("const f = await this.files.getForScan(firm, key);"));

  // ---------------------------------------------------------------------------------------------- G10: the contract
  const c = await runContract(filesPortContract, "ScanGatedFiles", () => new ScanGatedFiles(walled, fakeFiles()), ok);
  ok("PF-F3 G10 pass: FilesPort's contract holds for ScanGatedFiles", c.failed.length === 0 && c.passed.length > 0, c.failed);
} finally {
  await walled.$disconnect().catch(() => undefined); await owner.$disconnect().catch(() => undefined); await pool.end().catch(() => undefined);
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* the sweep */ }
}
console.log(`\nPF-F3 part 2a: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
