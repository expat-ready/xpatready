// QA-844 (map row 97, R1.97 the tamper-evident audit chain; SA-11-5, NFR5-08): the chain head anchored in the write-once
// archive whenever it advances, and a chain that no longer matches its anchored head raised once. A1-A12, a pass and a
// fail each. A scratch database with every migration (lines written as the owner, so the triggers chain them; a chain
// rewritten "afterwards" as the owner with the triggers off, fresh hashes and all), and AUD-2's in-memory fake archive
// (fakeAuditArchive: write once, no delete inside the keep period). No AWS call, no key, no server, no browser, no model
// call (US$0). The scratch database is dropped.
//   tsx studio/tests/check_qa844_chain_anchor.ts
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fakeAlerts, type AlertPort } from "../ports/alert.ts";
import type { AuditArchivePort } from "../ports/audit-archive.ts";
import { fakeAuditArchive } from "../api/src/platform/audit/write-once/fake.ts";
import { ANCHOR_REALERT_MS, ANCHOR_TRIES, OWN_LINES_ANCHOR_MS, AuditChainAnchor, CHAIN_ANCHOR_CRON, CHAIN_ANCHOR_QUEUE, anchorBytes, anchorKey, indexKey } from "../api/src/platform/audit/chain/anchor.ts";
import { CHAIN_ANCHOR_USE } from "../api/src/platform/audit/chain/anchor.bypass.ts";
import { AuditChainChecker } from "../api/src/platform/audit/chain/checker.ts";
import { ARCHIVE_YEARS } from "../api/src/platform/firm-closure/closure.ts";
import { asJob, bypassUses, oneQueryPerCaller, walledPool, wallUnscopedQueries } from "../api/src/platform/firm-scope.ts";
import { JsonLog, useLog } from "../api/src/platform/observability/log.ts";
import anchorFeature from "../api/src/features/audit-chain-anchor.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const NEW = "20261205060300_audit__qa844_chain_anchor";
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_qa844_anchor_${process.pid}`;
const urlOf = (user = "xr_studio") => `postgresql://${user}@127.0.0.1:54329/${DB}`;
const FIRM_A = "00000000-0000-4000-8000-0000000a8401", FIRM_B = "00000000-0000-4000-8000-0000000a8402", FIRM_C = "00000000-0000-4000-8000-0000000a8403";
const SUMMARY = "Sample line with words no alert may carry";

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail, (_k, v) => (typeof v === "bigint" ? v.toString() : v)).slice(0, 600)}` : ""}`); };
const psql = (args: string[], user = "xr_studio") => execFileSync(join(BIN, "psql"), [urlOf(user), "-X", "-v", "ON_ERROR_STOP=1", "-q", ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const sql = (q: string, user = "xr_studio") => psql(["-Atc", q], user);
const err = (fn: () => unknown) => { try { fn(); return ""; } catch (e) { return String((e as { stderr?: string }).stderr ?? (e as Error).message ?? e); } };
let WS = "";
const write = (firm: string | null, n = 1) => { for (let i = 0; i < n; i++) sql(`insert into audit_event (id, workspace_id, actor, action, entity, summary${firm ? ", firm_id" : ""}) values ('${randomUUID()}', '${WS}', 'system:check', 'check', 'qa844', '${SUMMARY}'${firm ? `, '${firm}'` : ""})`); };
const asOwnerNoTriggers = (q: string) => sql(`set session_replication_role = replica; ${q}`);
/** Rewrites a chain from seq `from` to its end with a new summary and fresh, correctly linked hashes: whole again to the checker. */
const rewriteFrom = (chain: string, from: number) => asOwnerNoTriggers(`do $$ declare r record; prev bytea; begin
  select entry_hash into prev from audit_event where chain_key = '${chain}' and seq = ${from - 1};
  if prev is null then prev := '\\x${"00".repeat(32)}'::bytea; end if;
  for r in select id from audit_event where chain_key = '${chain}' and seq >= ${from} order by seq loop
    update audit_event set summary = 'Rewritten afterwards', prev_hash = prev where id = r.id;
    update audit_event e set entry_hash = sha256(e.prev_hash || convert_to(aud_event_canonical(e), 'UTF8')) where e.id = r.id returning entry_hash into prev;
  end loop; end $$`);
const head = (chain: string) => Number(sql(`select coalesce(max(seq), 0) from audit_event where chain_key = '${chain}'`));
const hashAt = (chain: string, seq: number) => sql(`select encode(entry_hash, 'hex') from audit_event where chain_key = '${chain}' and seq = ${seq}`);
const st = (key: string) => JSON.parse(sql(`select coalesce(json_agg(json_build_object('anchoredSeq', anchored_seq, 'mismatchSeq', mismatch_seq, 'failed', write_failed_at is not null)), '[]') from aud_chain_anchor where chain_key = '${key}'`))[0];

/** The fake archive with a switch that fails the next n calls of put (or of every call) — the store not answering. */
function flaky(inner: AuditArchivePort) {
  const s = { failPuts: 0, failIndexPuts: false, failIndexList: false, failAll: false, listEmpty: false, puts: 0, lists: 0, listArgs: [] as [string, string | undefined][] };
  const port: AuditArchivePort = {
    put: async (k, b, u) => { s.puts++; if (s.failIndexPuts && k.startsWith("audit-chain-index/")) throw new Error("archive: the store did not answer (test)"); if (s.failAll || s.failPuts > 0) { s.failPuts = Math.max(0, s.failPuts - 1); throw new Error("archive: the store did not answer (test)"); } return inner.put(k, b, u); },
    get: async (k) => { if (s.failAll) throw new Error("archive: the store did not answer (test)"); return inner.get(k); },
    list: async (p, after) => { s.lists++; s.listArgs.push([p, after]); if (s.failIndexList && p.startsWith("audit-chain-index/")) throw new Error("archive: the store did not answer (test)"); if (s.failAll) throw new Error("archive: the store did not answer (test)"); return s.listEmpty ? [] : inner.list(p, after); },
    remove: (k) => inner.remove(k),
  };
  return { port, s };
}

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
const lines: string[] = [];
const wasLog = useLog(new JsonLog((l) => { lines.push(l); }));
const events = (name: string) => lines.map((l) => JSON.parse(l) as Record<string, unknown>).filter((o) => o.event === name);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(), max: 6, options: "-c TimeZone=UTC" }) });
try {
  const all = readdirSync(MIG).filter((d) => /^\d{14}_/.test(d)).sort();
  const code = readFileSync(join(MIG, NEW, "migration.sql"), "utf8").replace(/^\s*--.*$/gm, "");
  ok(`QA-844 A0 pass: the migration has its own stamp, unique, after AUD-1c part 2's (newest before it: ${all.filter((d) => d < NEW).at(-1)}), and is additive (one CREATE TABLE, no DROP, no change to another table)`,
    all.includes(NEW) && all.filter((d) => d.slice(0, 14) === NEW.slice(0, 14)).length === 1 && NEW > "20261204190000" && (code.match(/CREATE TABLE/g) ?? []).length === 1 && !/\bDROP\b|ALTER TABLE "(?!aud_chain_anchor")/i.test(code));
  for (const d of all) psql(["-f", join(MIG, d, "migration.sql")]);
  WS = randomUUID();
  sql(`insert into workspace (id, key, label) values ('${WS}', 'firm', 'Anchor workspace')`);
  const DEMO = randomUUID();
  sql(`insert into workspace (id, key, label) values ('${DEMO}', 'demo', 'Demo')`);
  for (let i = 0; i < 3; i++) sql(`insert into audit_event (id, workspace_id, actor, action, entity, summary) values ('${randomUUID()}', '${DEMO}', 'system:check', 'check', 'qa844', 'Sample')`);
  write(FIRM_A, 5); write(FIRM_B, 4); write(null, 2);

  let clock = new Date("2026-12-05T04:15:00Z");
  const now = () => clock;
  const waits: number[] = [];
  const store = fakeAuditArchive(now), f = flaky(store);
  const alerts = fakeAlerts();
  const anchor = new AuditChainAnchor(db, f.port, () => alerts, now, async (ms) => { waits.push(ms); });
  const all844 = async () => (await store.list("audit-chain/")).sort();
  const later = (ms: number) => { clock = new Date(clock.getTime() + ms); };
  /** The alerts raised since a mark (a mismatch is raised every run, so counts are per run). */
  const mark = () => alerts.raised.length, since = (m: number, key?: string) => alerts.raised.slice(m).filter((x) => key === undefined || x.detail.entityKey === key);

  // ------------------------------------------------------------------------------- A1: the first run anchors each chain's head once
  const r1 = await anchor.run();
  const keys1 = await all844();
  ok("QA-844 A1 pass: the first run writes one anchor per firm chain and 'platform' at its head (A seq 5, B seq 4, platform seq 2); the Sample demo chain gets none",
    r1.on && r1.chains === 3 && keys1.join() === [anchorKey("platform", 2n), anchorKey(FIRM_A, 5n), anchorKey(FIRM_B, 4n)].sort().join() && !keys1.some((k) => k.includes(DEMO)) && alerts.raised.length === 0, { r1, keys1 });
  ok("QA-844 A1 pass: each chain's first anchor also writes its index entry once (audit-chain-index/<chain>.json), so a chain whose lines all go is still checked",
    (await store.list("audit-chain-index/")).join() === [indexKey("platform"), indexKey(FIRM_A), indexKey(FIRM_B)].sort().join());
  const objA = await store.get(anchorKey(FIRM_A, 5n));
  const bodyA = JSON.parse(objA!.bytes.toString("utf8"));
  ok("QA-844 A1 pass: the anchor holds the chain, the seq and the line's stored entry_hash only (no summary), kept ARCHIVE_YEARS (7) from now",
    bodyA.chainKey === FIRM_A && bodyA.seq === "5" && bodyA.entryHash === hashAt(FIRM_A, 5) && !objA!.bytes.toString().includes(SUMMARY) && ARCHIVE_YEARS === 7
    && objA!.retainUntil.getUTCFullYear() === 2033 && objA!.retainUntil.getTime() - clock.getTime() > 6.9 * 365 * 864e5, bodyA);
  ok("QA-844 A1 fail: the anchor cannot be overwritten or deleted inside its keep period (the archive's rules hold it)",
    /already written/.test(await store.put(anchorKey(FIRM_A, 5n), Buffer.from("{}"), new Date("2040-01-01")).then(() => "", (e: Error) => e.message))
    && /kept until/.test(await store.remove(anchorKey(FIRM_A, 5n)).then(() => "", (e: Error) => e.message)));

  // ------------------------------------------------------------------------------- A2: no advance writes none
  const putsBefore = f.s.puts;
  clock = new Date("2026-12-05T04:45:00Z");
  const r2 = await anchor.run();
  ok("QA-844 A2 pass: a run on unchanged chains writes no anchor (no put at all) and raises nothing", r2.anchored.length === 0 && f.s.puts === putsBefore && (await all844()).length === 3 && alerts.raised.length === 0, { r2, puts: f.s.puts - putsBefore });
  const pBefore = head("platform"), putsJob = f.s.puts;
  await asJob(CHAIN_ANCHOR_QUEUE, () => anchor.run()); await asJob(CHAIN_ANCHOR_QUEUE, () => anchor.run());
  ok("QA-844 A2 pass (review Important 1): two runs as the job: each writes its own platform.bypass line on 'platform', yet that alone is no advance: no anchor written",
    head("platform") === pBefore + 2 && f.s.puts === putsJob && (await store.list("audit-chain/platform/")).length === 1, { pBefore, now: head("platform"), puts: f.s.puts - putsJob });
  write(null, 1);
  await anchor.run();
  ok("QA-844 A2 fail: a real platform line after them is an advance: one anchor at the head, covering the job's own lines too",
    (await store.list("audit-chain/platform/")).at(-1) === anchorKey("platform", BigInt(pBefore + 3)), await store.list("audit-chain/platform/"));
  await asJob(CHAIN_ANCHOR_QUEUE, () => anchor.run());
  const pAnch1 = (await store.list("audit-chain/platform/")).length;
  later(OWN_LINES_ANCHOR_MS + 60_000);
  await asJob(CHAIN_ANCHOR_QUEUE, () => anchor.run());
  ok("QA-844 A2 pass (breaker N5): the audit jobs' own lines alone are anchored once the last anchor is 6 hours old (never left unanchored for long); within 6 hours they were not",
    pAnch1 === 2 && (await store.list("audit-chain/platform/")).length === 3, { pAnch1, now: await store.list("audit-chain/platform/") });
  // ------------------------------------------------------------------------------- A3: an advance writes exactly one
  write(FIRM_A, 3);
  const putsA3 = f.s.puts;
  const r3 = await anchor.run();
  ok("QA-844 A3 pass: three new lines on firm A: the next run writes exactly one new anchor, A at seq 8, and none for B or platform",
    r3.anchored.join() === FIRM_A && f.s.puts === putsA3 + 1 && putsBefore > 0 && (await store.list(`audit-chain/${FIRM_A}/`)).join() === [anchorKey(FIRM_A, 5n), anchorKey(FIRM_A, 8n)].join() && st(FIRM_A)?.anchoredSeq === 8, { r3, a: await store.list(`audit-chain/${FIRM_A}/`) });
  ok("QA-844 A3 fail: a head that did not move (B, platform) is never written again", (await store.list(`audit-chain/${FIRM_B}/`)).length === 1 && (await store.list("audit-chain/platform/")).length === 3);
  f.s.listArgs.length = 0; await anchor.run();
  const aList = f.s.listArgs.find(([pfx]) => pfx === `audit-chain/${FIRM_A}/`);
  ok("QA-844 A3 pass (review Important 1): a run lists a chain's anchors only from its last anchored seq (startAfter seq 7), never its whole history", aList?.[1] === anchorKey(FIRM_A, 7n), f.s.listArgs);

  // ------------------------------------------------------------------------------- A4: a rewritten chain is caught against its anchored head
  rewriteFrom(FIRM_A, 3);   // seq 3..8 rewritten with fresh, linked hashes
  const checker = new AuditChainChecker(db, () => fakeAlerts());
  const full = await checker.run("full");
  ok("QA-844 A4 (why): the checker alone finds firm A's rewritten chain whole (fresh hashes, every link right)", !full.broken.includes(FIRM_A), full);
  const m4 = mark();
  const r4 = await anchor.run();
  const a4 = since(m4, FIRM_A);
  ok("QA-844 A4 fail: the anchor run finds firm A no longer matches its anchored head (seq 8): one audit_chain_break, rule SA-11-5, entity audit_anchor, its firm, the range from seq 8",
    r4.mismatched.join() === FIRM_A && r4.alerted.join() === FIRM_A && a4.length === 1 && a4[0]!.kind === "audit_chain_break" && a4[0]!.detail.rule === "SA-11-5"
    && a4[0]!.detail.entity === "audit_anchor" && a4[0]!.detail.firmId === FIRM_A && a4[0]!.detail.fromSeq === 8 && a4[0]!.detail.toSeq === 8 && st(FIRM_A)?.mismatchSeq === 8, { r4, a4 });
  ok("QA-844 A4 fail: the alert carries no line content (ids and seq numbers only)", !JSON.stringify(a4).includes("Rewritten") && !JSON.stringify(a4).includes(SUMMARY));
  write(FIRM_A, 2);
  const m5 = mark();
  const r5 = await anchor.run(); await anchor.run();
  ok("QA-844 A4 pass (Lead 26's ruling (a)): two more runs raise one audit_chain_break each (every run it lasts, no de-duplication in the database), and the rewritten chain is never anchored again even after it advances",
    since(m5, FIRM_A).length === 2 && since(m5, FIRM_A).every((x) => x.kind === "audit_chain_break") && r5.mismatched.includes(FIRM_A) && !r5.anchored.includes(FIRM_A) && (await store.list(`audit-chain/${FIRM_A}/`)).length === 2, r5);
  ok("QA-844 A4 pass: firm A's mismatch never marks firm B or platform", !r5.mismatched.includes(FIRM_B) && !r5.mismatched.includes("platform") && since(m5).every((x) => x.detail.entityKey === FIRM_A));
  sql(`update aud_chain_anchor set mismatch_seq = 8, mismatch_at = now() where chain_key = '${FIRM_A}'`);
  const m6 = mark(); await anchor.run();
  ok("QA-844 A4 fail (breaker M1, N1): the state row poked to look alerted does not stop the next run's alert", since(m6, FIRM_A).length === 1);

  // ------------------------------------------------------------------------------- A5: a cut end below the anchor; a rewrite of only the anchored line's past
  asOwnerNoTriggers(`delete from audit_event where chain_key = '${FIRM_B}' and seq >= 3`);
  write(FIRM_B, 3);   // seq 3..5 again, new lines: the anchored seq 4 now holds another line
  const mb = mark(); await anchor.run();
  const b5 = since(mb, FIRM_B);
  ok("QA-844 A5 fail: firm B's end cut and refilled under the old numbers: the line at its anchored seq 4 is another, one alert from seq 4", b5.length === 1 && b5[0]!.detail.fromSeq === 4 && b5[0]!.detail.toSeq === 5, b5);
  const pSeq = st("platform")?.anchoredSeq;
  sql(`create table qa844_kept as select * from audit_event where chain_key = 'platform' and seq = ${pSeq}`);   // put back in A13
  asOwnerNoTriggers(`delete from audit_event where chain_key = 'platform' and seq = ${pSeq}`);
  const mp = mark(); await anchor.run();
  const p5 = since(mp, "platform");
  ok("QA-844 A5 fail: the platform chain's anchored line removed: one alert, no firm named", p5.length === 1 && p5[0]!.detail.firmId === undefined && p5[0]!.detail.fromSeq === pSeq, { p5, pSeq });

  const K = "00000000-0000-4000-8000-0000000a840b", L = "00000000-0000-4000-8000-0000000a840c";
  write(K, 3); write(L, 3); await anchor.run();
  asOwnerNoTriggers(`delete from audit_event where chain_key = '${K}'; delete from aud_chain_anchor where chain_key = '${K}'; delete from aud_chain_check where chain_key = '${K}'`);
  const mK = mark(); const rK = await anchor.run();
  ok("QA-844 A5 fail (breaker B1): every line of firm K deleted, with its state rows: K is still checked (the archive's index names it) and alerts once",
    rK.mismatched.includes(K) && since(mK, K).length === 1, rK);
  asOwnerNoTriggers(`update audit_event set chain_key = upper(chain_key) where chain_key = '${L}'`);
  const mL = mark(); const rL = await anchor.run();
  ok("QA-844 A5 fail (breaker B1): firm L's lines respelled to another chain key: L's anchored line is gone, one alert", rL.mismatched.includes(L) && since(mL, L).length === 1, rL);
  const Z = "00000000-0000-4000-8000-0000000a840d";
  write(Z, 3); await anchor.run();
  rewriteFrom(Z, 1); write(Z, 2);
  f.s.listEmpty = true;
  const mZ = mark(); const rZ = await anchor.run();
  f.s.listEmpty = false;
  ok("QA-844 A5 fail (breaker M2): an archive that lists nothing for one run is a mismatch, never a fresh start: one alert, and the rewritten chain is not anchored",
    rZ.mismatched.includes(Z) && !rZ.anchored.includes(Z) && (await store.list(`audit-chain/${Z}/`)).length === 1 && since(mZ, Z).length === 1, rZ);
  sql(`delete from aud_chain_anchor where chain_key = '${Z}'`); f.s.listEmpty = true;
  const rZ2 = await anchor.run(); f.s.listEmpty = false;
  ok("QA-844 A5 fail (breaker M2): with Z's state row deleted and the archive listing nothing at all (its index too), Z is not anchored afresh: the short index is a failure, alerted on 'platform', and Z fails too",
    !rZ2.anchored.includes(Z) && rZ2.failed.includes("index") && rZ2.failed.includes(Z) && (await store.list(`audit-chain/${Z}/`)).length === 1, rZ2);
  const rZ3 = await anchor.run();
  ok("QA-844 A5 fail (breaker M2): the archive back, Z is found mismatched against its anchor (the rewrite is still caught)", rZ3.mismatched.includes(Z) && !rZ3.anchored.includes(Z), rZ3);
  const Y = "00000000-0000-4000-8000-0000000a840e";
  write(Y, 3); await anchor.run();
  sql(`update aud_chain_anchor set anchored_seq = 1 where chain_key = '${Y}'`); rewriteFrom(Y, 2);
  const mY = mark(); await anchor.run();
  ok("QA-844 A5 fail (breaker M2): a lowered last-anchored seq still lists the newer anchor (seq 3): the rewrite is caught", since(mY, Y).length === 1 && st(Y)?.mismatchSeq === 3);
  const N = "00000000-0000-4000-8000-0000000a840f";
  write(N, 1); await anchor.run();
  await store.put(`audit-chain/${N}/z/head-0000000000000000009.json`, Buffer.from("{}"), new Date("2040-01-01"));
  const mN = mark(); await anchor.run();
  ok("QA-844 A5 fail (breaker m1): a nested key under the chain's folder is no anchor of it: a mismatch, never a hidden head", since(mN, N).length === 1);
  const O = "00000000-0000-4000-8000-0000000a8410";
  write(O, 1);
  await store.put(`audit-chain/${O}/head-9999999999999999999.json`, Buffer.from("{}"), new Date("2040-01-01"));
  const rO = await anchor.run();
  ok("QA-844 A5 fail (breaker m3): an anchor seq past the 64-bit limit is a mismatch, not a store failure", rO.mismatched.includes(O) && !rO.failed.includes(O), rO);
  const Q = "00000000-0000-4000-8000-0000000a8411";
  write(Q, 2); await anchor.run();
  sql(`update aud_chain_anchor set mismatch_seq = 2, mismatch_at = now() where chain_key = '${Q}'`);
  const rQ = await anchor.run();
  ok("QA-844 A5 pass: a mismatch claim on a chain that matches its anchor is cleared by the next run (restored), with no alert", !rQ.mismatched.includes(Q) && st(Q)?.mismatchSeq === null && !alerts.raised.some((x) => x.detail.entityKey === Q), rQ);

  // ------------------------------------------------------------------------------- A6: a write that fails is retried, then alerted once, never silent
  write(FIRM_C, 2);
  f.s.failPuts = 1; waits.length = 0;
  const r6 = await anchor.run();
  ok("QA-844 A6 pass: one failed put is retried in the run (one wait) and the anchor is written: no alert", r6.anchored.join() === FIRM_C && waits.length === 1 && !alerts.raised.some((x) => x.detail.entityKey === FIRM_C) && (await store.list(`audit-chain/${FIRM_C}/`)).length === 1, { r6, waits });
  write(FIRM_C, 1);
  f.s.failPuts = 99; waits.length = 0; const puts6 = f.s.puts;
  const r7 = await anchor.run();
  const c7 = alerts.raised.filter((x) => x.detail.entityKey === FIRM_C);
  ok(`QA-844 A6 fail: the store keeps failing: ${ANCHOR_TRIES} tries (two waits), no anchor, one audit_write_failed (rule SA-11-5, entity audit_anchor, count ${ANCHOR_TRIES}), and the failure logged`,
    r7.failed.join() === FIRM_C && f.s.puts - puts6 === ANCHOR_TRIES && waits.length === ANCHOR_TRIES - 1 && c7.length === 1 && c7[0]!.kind === "audit_write_failed" && c7[0]!.detail.rule === "SA-11-5" && c7[0]!.detail.count === ANCHOR_TRIES
    && (await store.list(`audit-chain/${FIRM_C}/`)).length === 1 && events("audit_chain_anchor_failed").length >= 1 && st(FIRM_C)?.failed === true, { r7, c7, waits });
  await anchor.run();
  ok("QA-844 A6 pass: the next run, still failing, logs again and raises no second alert for the same spell", alerts.raised.filter((x) => x.detail.entityKey === FIRM_C).length === 1 && events("audit_chain_anchor_failed").length >= 2);
  later(ANCHOR_REALERT_MS + 60_000); await anchor.run();
  ok("QA-844 A6 fail: a spell that lasts a day is raised again", alerts.raised.filter((x) => x.detail.entityKey === FIRM_C).length === 2);
  f.s.failPuts = 0;
  const r8 = await anchor.run();
  ok("QA-844 A6 pass: the store back: the next run writes C's head (seq 3) and clears the spell", r8.anchored.join() === FIRM_C && st(FIRM_C)?.failed === false && (await store.list(`audit-chain/${FIRM_C}/`)).at(-1) === anchorKey(FIRM_C, 3n), r8);
  write(FIRM_C, 1); f.s.failAll = true;
  const r9 = await anchor.run();
  ok("QA-844 A6 fail: a new spell (the archive's list unreadable too) is alerted again, once, and the unreadable index is alerted on 'platform'",
    r9.failed.includes(FIRM_C) && r9.failed.includes("index") && alerts.raised.filter((x) => x.detail.entityKey === FIRM_C && x.kind === "audit_write_failed").length === 3
    && alerts.raised.some((x) => x.detail.entityKey === "platform" && x.kind === "audit_write_failed"), r9);
  f.s.failAll = false; await anchor.run();

  // ------------------------------------------------------------------------------- A7: an alert that could not be raised is raised by the retry
  const D = "00000000-0000-4000-8000-0000000a8404";
  write(D, 2); await anchor.run();
  rewriteFrom(D, 1);
  let down = true;
  const shaky: AlertPort = { raise: async (k, d) => { if (down) throw new Error("alerts down"); return alerts.raise(k, d); } };
  const a7 = new AuditChainAnchor(db, f.port, () => shaky, now, async () => {});
  const thrown = await a7.run().then(() => "", (e: Error) => e.message);
  ok("QA-844 A7 fail: the alert adapter down: the run throws (so pg-boss retries it), and the mismatch is logged as an error", thrown === "alerts down" && events("audit_chain_anchor_mismatch").some((e) => e.chainKey === D), { thrown, s: st(D) });
  down = false; const m7 = mark(); await a7.run();
  ok("QA-844 A7 pass: the retry raises it", since(m7, D).length === 1 && st(D)?.mismatchSeq === 2);

  // ------------------------------------------------------------------------------- A8: the same head written by another run; another hash there
  const E = "00000000-0000-4000-8000-0000000a8405";
  write(E, 2);
  await store.put(anchorKey(E, 2n), anchorBytes({ v: 1, chainKey: E, seq: "2", entryHash: hashAt(E, 2), anchoredAt: clock.toISOString() }), new Date("2040-01-01"));
  const r10 = await anchor.run();
  ok("QA-844 A8 pass: the head's anchor already written by another run (same seq and hash) is read back as done: no alert", !r10.mismatched.includes(E) && !alerts.raised.some((x) => x.detail.entityKey === E), r10);
  const G = "00000000-0000-4000-8000-0000000a8406";
  write(G, 1);
  await store.put(anchorKey(G, 2n), anchorBytes({ v: 1, chainKey: G, seq: "2", entryHash: "ab".repeat(32), anchoredAt: clock.toISOString() }), new Date("2040-01-01"));
  write(G, 1);   // the head reaches 2, but the archive already holds another hash at seq 2
  const mG = mark(); await anchor.run();
  ok("QA-844 A8 fail: an archive anchor whose hash the chain does not hold is a mismatch, one alert", since(mG, G).length === 1 && st(G)?.mismatchSeq === 2);
  const H = "00000000-0000-4000-8000-0000000a8407";
  write(H, 1);
  await store.put(anchorKey(H, 1n), Buffer.from("not an anchor"), new Date("2040-01-01"));
  const mH = mark(); await anchor.run();
  ok("QA-844 A8 fail: an object under the chain's prefix that does not read as its anchor is a mismatch too, never skipped", since(mH, H).length === 1);

  // ------------------------------------------------------------------------------- A9: a segment that does not link is held, not anchored
  const J = "00000000-0000-4000-8000-0000000a8408";
  write(J, 2); await anchor.run();
  write(J, 2);
  asOwnerNoTriggers(`update audit_event set summary = 'Changed in place' where chain_key = '${J}' and seq = 3`);
  const r11 = await anchor.run();
  ok("QA-844 A9 fail: lines since J's anchor that do not verify (seq 3 changed in place) are not anchored (the checker raises that break); the anchored head still matches",
    r11.held.includes(J) && !r11.anchored.includes(J) && (await store.list(`audit-chain/${J}/`)).length === 1 && !r11.mismatched.includes(J), r11);
  ok("QA-844 A9 pass: J's held state is logged by name (audit_chain_anchor_held)", events("audit_chain_anchor_held").some((e) => e.chainKey === J));
  sql(`update aud_chain_anchor set write_failed_at = now() where chain_key = '${J}'`); await anchor.run();
  ok("QA-844 A9 pass (review Nit 3): a held run wrote nothing, so it does not clear a failing spell", st(J)?.failed === true);

  // ------------------------------------------------------------------------------- A13: round 2 (review 6, breaker N1, N2, N4, N5)
  const R = "00000000-0000-4000-8000-0000000a8412";
  write(R, 2); f.s.failIndexPuts = true;
  const rR = await anchor.run(); f.s.failIndexPuts = false;
  ok("QA-844 A13 fail (breaker N2): a first anchor whose index write fails: the anchor stays, the run fails R, and the state row already names R's anchored seq",
    rR.failed.includes(R) && (await store.list(`audit-chain/${R}/`)).length === 1 && st(R)?.anchoredSeq === 2 && !(await store.list("audit-chain-index/")).includes(indexKey(R)), { rR, s: st(R) });
  const pAlerts = () => alerts.raised.filter((x) => x.detail.entityKey === "platform" && x.kind === "audit_write_failed").length;
  const rR2 = await anchor.run();
  ok("QA-844 A13 pass (review 6): the next run reads the index as short (R anchored, no entry), writes R's entry, and the run after reads it whole: healed",
    rR2.failed.includes("index") && (await store.list("audit-chain-index/")).includes(indexKey(R)) && !(await anchor.run()).failed.includes("index"), rR2);
  asOwnerNoTriggers(`insert into audit_event select * from qa844_kept; drop table qa844_kept`);   // 'platform' matches its anchor again (A5's removed line put back)
  const rP = await anchor.run();
  sql(`update aud_chain_anchor set write_failed_at = null where chain_key = 'platform'`);
  ok("QA-844 A13 pass (review 7): with A5's line put back 'platform' matches its anchor again, and its next run clears its mismatch", !rP.mismatched.includes("platform") && st("platform")?.mismatchSeq === null, rP);
  f.s.failIndexList = true; const pa1 = pAlerts();
  const rI1 = await anchor.run(), rI2 = await anchor.run(); f.s.failIndexList = false;
  ok("QA-844 A13 fail (review 6 and 7, breaker N4): an unreadable index over two runs, while the 'platform' chain itself succeeds, raises one audit_write_failed on 'platform', not one a run",
    pAlerts() === pa1 + 1 && rI1.failed.includes("index") && rI2.failed.includes("index") && !rI2.mismatched.includes("platform"), { before: pa1, after: pAlerts(), rI2 });
  await anchor.run();
  const T = "00000000-0000-4000-8000-0000000a8414";
  write(T, 2);
  sql(`create function qa844_swallow() returns trigger language plpgsql as $$ begin if new.chain_key = '${T}' then return null; end if; return new; end $$;
       create trigger qa844_swallow before update on aud_chain_anchor for each row execute function qa844_swallow()`);
  f.s.failIndexPuts = true; const mT = mark();
  await anchor.run(); await anchor.run(); f.s.failIndexPuts = false;
  sql(`drop trigger qa844_swallow on aud_chain_anchor; drop function qa844_swallow()`);
  ok("QA-844 A13 fail (review 7): a trigger that swallows the failing spell's claim UPDATE does not silence it: T's index write failing raises audit_write_failed each run (the row shows no claim)",
    since(mT, T).filter((x) => x.kind === "audit_write_failed").length === 2, since(mT, T));
  await anchor.run();
  const S = "00000000-0000-4000-8000-0000000a8413";
  write(S, 2); await anchor.run(); rewriteFrom(S, 1);
  // The breaker's N1 trigger (round 3): each run's first upsert forges a fresh "already alerted" claim on the row.
  sql(`create function qa844_forge() returns trigger language plpgsql as $$ begin
         update aud_chain_anchor set mismatch_seq = greatest(anchored_seq, 1), mismatch_at = new.checked_at where chain_key = new.chain_key; return new; end $$;
       create trigger qa844_forge before insert on aud_chain_anchor for each row execute function qa844_forge()`);
  const mS = mark(), errs0 = events("audit_chain_anchor_mismatch").filter((e) => e.chainKey === S).length;
  for (let i = 0; i < 3; i++) await anchor.run();
  sql(`drop trigger qa844_forge on aud_chain_anchor; drop function qa844_forge()`);
  ok("QA-844 A13 fail (breaker N1, Lead 26's ruling (a)): a trigger that forges an alerted claim before each run silences nothing: audit_chain_break for S on each of 3 runs, and the error line each run",
    since(mS, S).filter((x) => x.kind === "audit_chain_break").length === 3 && events("audit_chain_anchor_mismatch").filter((e) => e.chainKey === S).length === errs0 + 3, { alerts: since(mS, S).length });

  // ------------------------------------------------------------------------------- A10: no archive bound: logged, never silent
  const off = await new AuditChainAnchor(db, null, () => alerts, now).run();
  ok("QA-844 A10 fail: with no archive bound (PLATFORM_AUDIT_ARCHIVE_BUCKET unset) the run reads and writes nothing and logs audit_chain_anchor_off", off.on === false && off.chains === 0 && events("audit_chain_anchor_off").length === 1);
  ok("QA-844 A10 pass: each bound run logs one count line (audit_chain_anchor) with numbers only", events("audit_chain_anchor").length >= 10 && !events("audit_chain_anchor").some((e) => JSON.stringify(e).includes(SUMMARY)));

  // ------------------------------------------------------------------------------- A11: the table
  ok("QA-844 A11 fail: the state table refuses a key that is no anchored chain (a Sample chain, a name) and a seq below 1 as a mismatch",
    /aud_chain_anchor_facts_set/.test(err(() => sql(`insert into aud_chain_anchor (chain_key, checked_at) values ('sample:${DEMO}', now())`)))
    && /aud_chain_anchor_facts_set/.test(err(() => sql(`insert into aud_chain_anchor (chain_key, checked_at) values ('Client A', now())`)))
    && /aud_chain_anchor_facts_set/.test(err(() => sql(`insert into aud_chain_anchor (chain_key, mismatch_seq, checked_at) values ('${randomUUID()}', 0, now())`))));
  ok("QA-844 A11 pass: a firm id and 'platform' are accepted", st(FIRM_A) && st("platform") && st(DEMO) === undefined);

  // ------------------------------------------------------------------------------- A12: on PF-14's runner, on its bypass use
  const reg: { handle: string[]; recurring: [string, string, string][] } = { handle: [], recurring: [] };
  let ran = 0;
  const jobs = { handle: async (n: string, h: () => Promise<void>) => { reg.handle.push(n); await h(); }, recurring: async (n: string, c: string, z: string) => { reg.recurring.push([n, c, z]); } };
  const factory = (anchorFeature.providers[1] as { useFactory: (a: unknown, j: unknown) => Promise<boolean> }).useFactory;
  await factory({ run: async () => { ran++; } }, jobs);
  ok("QA-844 A12 pass: the feature registers the job on PF-14's runner every 30 minutes (:15 and :45 UTC, between the checker's runs)",
    reg.handle.join() === CHAIN_ANCHOR_QUEUE && ran === 1 && JSON.stringify(reg.recurring) === JSON.stringify([[CHAIN_ANCHOR_QUEUE, "15,45 * * * *", "UTC"]]) && CHAIN_ANCHOR_CRON === "15,45 * * * *", reg);
  const make = (anchorFeature.providers[0] as { useFactory: (db: unknown, a: unknown) => AuditChainAnchor }).useFactory;
  ok("QA-844 A12 fail: with AUD-2's archive unset (undefined or null) the feature's anchor runs off, never with a made-up store",
    (await make(db, undefined).run()).on === false && (await make(db, null).run()).on === false);
  const uses = bypassUses();
  ok("QA-844 A12 fail: the job crosses the firm walls only on its own declared use (job:<queue>, audit platform, no route)",
    CHAIN_ANCHOR_USE.name === `job:${CHAIN_ANCHOR_QUEUE}` && uses[CHAIN_ANCHOR_USE.name]?.audit === "platform" && uses[CHAIN_ANCHOR_USE.name]?.routes.length === 0);
  const linesBefore = Number(sql(`select count(*) from audit_event where action = 'platform.bypass' and entity_key = '${CHAIN_ANCHOR_USE.name}' and firm_id is null`));
  await asJob(CHAIN_ANCHOR_QUEUE, () => anchor.run());
  const linesAfter = Number(sql(`select count(*) from audit_event where action = 'platform.bypass' and entity_key = '${CHAIN_ANCHOR_USE.name}' and firm_id is null`));
  ok("QA-844 A12 pass: a run as the job writes its one firm-less platform.bypass line (it reads every firm's chain)", linesAfter === linesBefore + 1, { linesBefore, linesAfter });
  const walled = new PrismaClient({ adapter: new PrismaPg(walledPool(urlOf()), { disposeExternalPool: true }) }); oneQueryPerCaller(walled);
  wallUnscopedQueries();
  try {
    const app = new AuditChainAnchor(walled, f.port, () => alerts, now, async () => {});
    const outside = await app.run().then(() => "", (e: Error) => e.message);
    const inside = await asJob(CHAIN_ANCHOR_QUEUE, () => app.run());
    ok("QA-844 A12 fail: on the app's walled pool a run outside its job's use is refused", outside !== "", outside);
    ok("QA-844 A12 pass: on the app's walled pool the job, on its declared use, reads every anchored chain as the bypass role", inside.chains >= 8, inside);
  } finally { await walled.$disconnect(); }

  // ------------------------------------------------------- AUD-2s (R1.97): the anchor on staging's capped archive (KEEP_DAYS=1)
  {
    const D = 86_400_000;
    sql(`delete from aud_chain_anchor`);   // a fresh archive: every chain starts afresh
    clock = new Date(Date.parse(sql(`select to_char(max("at") at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') from audit_event`)) + 3600_000);
    const t0 = clock.getTime(), capped = Object.assign(fakeAuditArchive(now), { keepDays: 1 });
    const anchorOn = (port: AuditArchivePort) => new AuditChainAnchor(db, port, () => alerts, now, async () => {});
    const rc = await anchorOn(capped).run();
    const objs = await Promise.all([...(await capped.list("audit-chain/")), ...(await capped.list("audit-chain-index/"))].map((k) => capped.get(k)));
    ok("AUD-2s pass: on an archive capped at 1 day the real anchor writes every head and index entry kept exactly now + 1 day (never ARCHIVE_YEARS)",
      rc.anchored.includes(FIRM_B) && rc.anchored.includes(FIRM_A) && objs.length >= 6 && objs.every((o) => o !== null && o.retainUntil.getTime() === t0 + D), { anchored: rc.anchored, until: objs.map((o) => o?.retainUntil) });
    const headB = BigInt(head(FIRM_B)), gone = async (chain = FIRM_B) => { for (const k of [...(await capped.list(`audit-chain/${chain}/`)), indexKey(chain)]) await capped.remove(k); };
    const expiredLines = () => events("audit_chain_anchor_expired").filter((o) => o.chainKey === FIRM_B);

    // inside the window (1.5 days: the lock is over, the bucket's removal at keepDays + 1 days is not due): a break (firm A)
    clock = new Date(t0 + 1.5 * D); await gone(FIRM_A);
    let m = mark(); const e0 = events("audit_chain_anchor_expired").filter((o) => o.chainKey === FIRM_A).length;
    const inside = await anchorOn(capped).run();
    ok("AUD-2s fail (breaker M1, Lead 36): on the capped archive a head and index entry missing inside keepDays + 1 days is still a mismatch: audit_chain_break, nothing expired, no fresh head",
      inside.mismatched.includes(FIRM_A) && since(m, FIRM_A).some((x) => x.kind === "audit_chain_break") && events("audit_chain_anchor_expired").filter((o) => o.chainKey === FIRM_A).length === e0 && !inside.anchored.includes(FIRM_A), { inside, alerts: since(m, FIRM_A) });

    // past the window (2.5 days: removed by the lifecycle, oldest first): expired, verified from genesis, a fresh head and index entry (firm B)
    clock = new Date(t0 + 2.5 * D); await gone();
    m = mark(); const e1 = expiredLines().length;
    const past = await anchorOn(capped).run();
    const fresh = await capped.get(anchorKey(FIRM_B, headB));
    ok("AUD-2s pass (breaker M1, Lead 36): on the capped archive a head and index entry missing past keepDays + 1 days is expired: audit_chain_anchor_expired (head and index), no audit_chain_break, a fresh head at the chain's head and its index entry, the mismatch cleared",
      !past.mismatched.includes(FIRM_B) && past.anchored.includes(FIRM_B) && since(m, FIRM_B).length === 0 && expiredLines().slice(e1).map((o) => o.what).sort().join() === "head,index"
      && fresh !== null && JSON.parse(fresh.bytes.toString("utf8")).entryHash === hashAt(FIRM_B, Number(headB)) && fresh.retainUntil.getTime() === clock.getTime() + D
      && (await capped.list("audit-chain-index/")).includes(indexKey(FIRM_B)) && st(FIRM_B)?.mismatchSeq === null, { past, alerts: since(m, FIRM_B), expired: expiredLines().slice(e1) });

    // round 2, breaker M1: the database's owner raises the hint past the head and back-dates that line: the older head is
    // still listed, which the lifecycle (oldest first) cannot leave, so it is a mismatch, never expired
    write(FIRM_B, 1);
    asOwnerNoTriggers(`update audit_event set "at" = '${new Date(clock.getTime() - 3 * D).toISOString()}' where chain_key = '${FIRM_B}' and seq = ${headB + 1n}; update aud_chain_anchor set anchored_seq = ${headB + 1n} where chain_key = '${FIRM_B}'`);
    m = mark(); const e3 = expiredLines().length;
    const raised = await anchorOn(capped).run();
    ok("AUD-2s fail (round 2, breaker M1): on the capped archive a hint raised past the head over a back-dated line, with the older head still listed, is a mismatch (audit_chain_break), never expired, and no head is written over it",
      raised.mismatched.includes(FIRM_B) && since(m, FIRM_B).some((x) => x.kind === "audit_chain_break") && expiredLines().length === e3 && (await capped.list(`audit-chain/${FIRM_B}/`)).join() === anchorKey(FIRM_B, headB), { raised, alerts: since(m, FIRM_B) });

    // round 2, breaker m1: with that break open, the chain's objects lapsing later does not clear it
    clock = new Date(t0 + 5 * D); await gone();
    m = mark(); const e4 = expiredLines().length;
    const lapsed = await anchorOn(capped).run();
    ok("AUD-2s fail (round 2, breaker m1): an open break is never cleared by the chain's objects lapsing: still audit_chain_break, no head expired (only the index entry's lapse is logged), no fresh head",
      lapsed.mismatched.includes(FIRM_B) && since(m, FIRM_B).some((x) => x.kind === "audit_chain_break") && !expiredLines().slice(e4).some((o) => o.what === "head") && (await capped.list(`audit-chain/${FIRM_B}/`)).length === 0 && st(FIRM_B)?.mismatchSeq !== null, { lapsed, alerts: since(m, FIRM_B) });

    // the same loss on an uncapped archive (production, 7 years): still a break, never expired
    m = mark(); const e2 = expiredLines().length;
    const uncapped = await anchorOn(fakeAuditArchive(now)).run();
    ok("AUD-2s fail (Lead 36): on an uncapped archive (production) a missing anchor past the same 2.5 days still raises audit_chain_break, never audit_chain_anchor_expired",
      uncapped.mismatched.includes(FIRM_B) && since(m, FIRM_B).some((x) => x.kind === "audit_chain_break") && expiredLines().length === e2, { uncapped, alerts: since(m, FIRM_B) });
  }
} catch (e) {
  fail++; console.log(`FAIL  the check stopped: ${(e as Error).stack ?? e}`);
} finally {
  useLog(wasLog);
  await db.$disconnect();
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]);
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
