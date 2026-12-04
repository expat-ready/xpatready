// AUD-1c part 2 (map row 97, R1.97 the audit-chain checker; SA-11-4, SA-11-6, SA-11 BR-2, NFR5-08): every 30 minutes
// from each chain's last verified seq, a full pass weekly, one alert per break, the metric each run. K1-K11, a pass and
// a fail each. A scratch database with every migration (lines written as the owner, so the triggers chain them; a line
// changed "afterwards" as the owner with the triggers off, as part 1's test does). No server, no browser, no model call
// (US$0). The scratch database is dropped.
//   tsx studio/tests/check_aud1c_checker.ts
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fakeAlerts, type AlertPort } from "../ports/alert.ts";
import { AuditChainChecker, CHAIN_CHECK_CRON, CHAIN_CHECK_QUEUE, CHAIN_FULL_CRON, CHAIN_FULL_QUEUE, UNSEALED } from "../api/src/platform/audit/chain/checker.ts";
import { CHAIN_CHECK_USE, CHAIN_FULL_USE } from "../api/src/platform/audit/chain/checker.bypass.ts";
import { asJob, bypassUses, oneQueryPerCaller, walledPool, wallUnscopedQueries } from "../api/src/platform/firm-scope.ts";
import { JsonLog, useLog } from "../api/src/platform/observability/log.ts";
import { emfProblems } from "../api/src/platform/observability/metrics.ts";
import auditChainFeature from "../api/src/features/audit-chain.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const NEW = "20261204190000_audit__aud1c_chain_check";
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_aud1c_checker_${process.pid}`;
const urlOf = (user = "xr_studio") => `postgresql://${user}@127.0.0.1:54329/${DB}`;
const FIRM_A = "00000000-0000-4000-8000-0000000c1ca1", FIRM_B = "00000000-0000-4000-8000-0000000c1cb2", FIRM_C = "00000000-0000-4000-8000-0000000c1cc3";
const SUMMARY = "Sample line with words no alert may carry";

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail, (_k, v) => (typeof v === "bigint" ? v.toString() : v)).slice(0, 600)}` : ""}`); };
const psql = (args: string[], user = "xr_studio") => execFileSync(join(BIN, "psql"), [urlOf(user), "-X", "-v", "ON_ERROR_STOP=1", "-q", ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const sql = (q: string, user = "xr_studio") => psql(["-Atc", q], user);
const err = (fn: () => unknown) => { try { fn(); return ""; } catch (e) { return String((e as { stderr?: string }).stderr ?? (e as Error).message ?? e); } };
let WS = "";
/** n lines on a chain, each its own transaction (sealed at its commit). firm null: 'platform'. */
const write = (firm: string | null, n = 1) => { for (let i = 0; i < n; i++) sql(`insert into audit_event (id, workspace_id, actor, action, entity, summary${firm ? ", firm_id" : ""}) values ('${randomUUID()}', '${WS}', 'system:check', 'check', 'aud1c', '${SUMMARY}'${firm ? `, '${firm}'` : ""})`); };
const asOwnerNoTriggers = (q: string) => sql(`set session_replication_role = replica; ${q}`);
const state = (key: string) => JSON.parse(sql(`select coalesce(json_agg(json_build_object('lastSeq', last_seq, 'intact', intact, 'fromSeq', from_seq, 'toSeq', to_seq, 'reason', reason, 'alertedFrom', alerted_from, 'full', full_at is not null)), '[]') from aud_chain_check where chain_key = '${key}'`))[0];

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
const lines: string[] = [];
const wasLog = useLog(new JsonLog((l) => { lines.push(l); }));
const metric = () => lines.map((l) => JSON.parse(l) as Record<string, unknown>).filter((o) => o.event === "audit_chain_verify");
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(), max: 6, options: "-c TimeZone=UTC" }) });
try {
  const all = readdirSync(MIG).filter((d) => /^\d{14}_/.test(d)).sort();
  const code = readFileSync(join(MIG, NEW, "migration.sql"), "utf8").replace(/^\s*--.*$/gm, "");
  ok(`AUD-1c K0 pass: the migration has its own stamp, unique, after part 1's (newest before it: ${all.filter((d) => d < NEW).at(-1)}), and is additive (one CREATE TABLE, no DROP, no change to another table)`,
    all.includes(NEW) && all.filter((d) => d.slice(0, 14) === NEW.slice(0, 14)).length === 1 && NEW > "20261202103000" && (code.match(/CREATE TABLE/g) ?? []).length === 1 && !/\bDROP\b|ALTER TABLE "(?!aud_chain_check")/i.test(code));
  for (const d of all) psql(["-f", join(MIG, d, "migration.sql")]);
  WS = randomUUID();
  sql(`insert into workspace (id, key, label) values ('${WS}', 'firm', 'Checker workspace')`);
  write(FIRM_A, 6); write(FIRM_B, 4); write(FIRM_C, 3); write(null, 2);

  // ------------------------------------------------------------------------------- K1: an intact chain passes
  const alerts = fakeAlerts();
  const checker = new AuditChainChecker(db, () => alerts);
  const r1 = await checker.run("incremental");
  ok("AUD-1c K1 pass: an intact trail — the first run reads every chain whole, finds none broken, raises nothing and keeps each chain's last seq", r1.broken.length === 0 && alerts.raised.length === 0 && r1.read === 15 && r1.chains === 4
    && state(FIRM_A)?.lastSeq === 6 && state(FIRM_B)?.lastSeq === 4 && state("platform")?.lastSeq === 2 && state(FIRM_A)?.intact === true, { r1, a: state(FIRM_A) });
  const m1 = metric().at(-1);
  ok("AUD-1c K1 pass: the run writes the metric audit.chain_verify_ok = 1 as a valid embedded-metric line (mode its dimension; counts only)", m1?.["audit.chain_verify_ok"] === 1 && m1?.ChainCheck === "incremental" && emfProblems(m1).length === 0 && !JSON.stringify(m1).includes(SUMMARY), m1);

  // ------------------------------------------------------------------------------- K2: the next run reads only new lines
  const r2 = await checker.run("incremental");
  write(FIRM_A, 3);
  const r3 = await checker.run("incremental");
  ok("AUD-1c K2 pass: a second run on an unchanged trail reads 0 lines; after 3 new lines on firm A it reads exactly those 3 (counted)", r2.read === 0 && r3.read === 3 && r3.broken.length === 0 && state(FIRM_A)?.lastSeq === 9, { r2: r2.read, r3: r3.read });
  ok("AUD-1c K2 fail: a full pass reads every line again (the incremental run's saving is real)", (await checker.run("full")).read === 18 && state(FIRM_A)?.full === true);

  // ------------------------------------------------------------------------------- K3: one altered row is found by the next run, and alerts once
  write(FIRM_A, 2);   // seq 10, 11: not verified yet
  asOwnerNoTriggers(`update audit_event set summary = 'Changed afterwards' where chain_key = '${FIRM_A}' and seq = 10`);
  const r4 = await checker.run("incremental");
  const a1 = alerts.raised.filter((x) => x.detail.entityKey === FIRM_A);
  ok("AUD-1c K3 fail: one altered row (firm A's seq 10, changed as the owner with the triggers off) is found by the next 30-minute run: exactly that firm, the range from seq 10 to the head, reason hash",
    r4.broken.join() === FIRM_A && state(FIRM_A)?.intact === false && state(FIRM_A)?.fromSeq === 10 && state(FIRM_A)?.toSeq === 11 && state(FIRM_A)?.reason === "hash", { r4, s: state(FIRM_A) });
  ok("AUD-1c K3 fail: it raises one audit_chain_break naming the chain, its firm and the range, with no summary or detail text (rule BR-2)",
    a1.length === 1 && a1[0]!.kind === "audit_chain_break" && a1[0]!.detail.firmId === FIRM_A && a1[0]!.detail.fromSeq === 10 && a1[0]!.detail.toSeq === 11 && a1[0]!.detail.rule === "BR-2" && !JSON.stringify(a1[0]).includes("Changed") && !JSON.stringify(a1[0]).includes(SUMMARY), a1);
  ok("AUD-1c K3 fail: that run's metric is audit.chain_verify_ok = 0", metric().at(-1)?.["audit.chain_verify_ok"] === 0);
  await checker.run("incremental"); await checker.run("full"); await checker.run("incremental");
  ok("AUD-1c K3 pass: three more runs (30-minute and weekly) still report firm A broken and raise nothing more: one break, one alert",
    alerts.raised.filter((x) => x.detail.entityKey === FIRM_A).length === 1 && state(FIRM_A)?.intact === false && state(FIRM_A)?.alertedFrom === 10);
  ok("AUD-1c K3 pass: firm A's break never marks firm B, C or platform", state(FIRM_B)?.intact === true && state(FIRM_C)?.intact === true && state("platform")?.intact === true);

  // ------------------------------------------------------------------------------- K4: a change to an already verified line: the weekly full pass
  asOwnerNoTriggers(`update audit_event set summary = 'Changed long after' where chain_key = '${FIRM_B}' and seq = 2`);
  const r5 = await checker.run("incremental");
  ok("AUD-1c K4 fail (by design): the 30-minute run does not reread firm B's already verified seq 2 (it reads only new lines), so B stays intact there", !r5.broken.includes(FIRM_B) && r5.read === 0);
  const r6 = await checker.run("full");
  const b = alerts.raised.filter((x) => x.detail.entityKey === FIRM_B);
  ok("AUD-1c K4 pass: the weekly full pass finds it: firm B from seq 2 to 4, one alert", r6.broken.includes(FIRM_B) && state(FIRM_B)?.fromSeq === 2 && state(FIRM_B)?.toSeq === 4 && b.length === 1 && b[0]!.detail.fromSeq === 2, { s: state(FIRM_B), b });
  await checker.run("full");
  ok("AUD-1c K4 pass: the next full pass raises nothing more for B", alerts.raised.filter((x) => x.detail.entityKey === FIRM_B).length === 1);

  // ------------------------------------------------------------------------------- K5: the anchor — the last verified line changed or removed
  asOwnerNoTriggers(`update audit_event set summary = 'Last line changed' where chain_key = '${FIRM_C}' and seq = 3`);
  await checker.run("incremental");
  ok("AUD-1c K5 fail: firm C's last verified line (its anchor) changed: the next 30-minute run reports C from seq 3 (reason hash), one alert",
    state(FIRM_C)?.intact === false && state(FIRM_C)?.fromSeq === 3 && state(FIRM_C)?.reason === "hash" && alerts.raised.filter((x) => x.detail.entityKey === FIRM_C).length === 1, state(FIRM_C));
  write(null, 1); await checker.run("incremental");   // platform verified to seq 3
  asOwnerNoTriggers(`delete from audit_event where chain_key = 'platform' and seq = 3`);
  await checker.run("incremental");
  ok("AUD-1c K5 fail: lines removed from the platform chain's end (head 3 back to 2): the next run reports 'platform' from seq 3 to 3, reason head, one alert, no firm named",
    state("platform")?.intact === false && state("platform")?.fromSeq === 3 && state("platform")?.toSeq === 3 && state("platform")?.reason === "head"
    && alerts.raised.filter((x) => x.detail.entityKey === "platform").length === 1 && alerts.raised.find((x) => x.detail.entityKey === "platform")?.detail.firmId === undefined, state("platform"));

  const F = "00000000-0000-4000-8000-0000000c1cf6";
  write(F, 5); await checker.run("incremental");
  asOwnerNoTriggers(`delete from audit_event where chain_key = '${F}' and seq = 5`);
  const rf = await checker.run("full");
  ok("AUD-1c K5 fail (review Important 2): lines cut from a firm chain's end just before the weekly pass are found by it (head, seq 5 to 5), one alert",
    rf.broken.includes(F) && state(F)?.reason === "head" && state(F)?.fromSeq === 5 && alerts.raised.filter((x) => x.detail.entityKey === F).length === 1, state(F));
  write(F, 1); await checker.run("full"); await checker.run("incremental");
  ok("AUD-1c K5 pass: a cut end never heals: a new line under the old number, then a full and a 30-minute run, keep F broken from seq 5, no second alert",
    state(F)?.intact === false && state(F)?.fromSeq === 5 && alerts.raised.filter((x) => x.detail.entityKey === F).length === 1, state(F));

  // ------------------------------------------------------------------------------- K6: a Sample demo chain restarts, never a break
  const DEMO = randomUUID(), SAMPLE = `sample:${DEMO}`;
  sql(`insert into workspace (id, key, label) values ('${DEMO}', 'demo', 'Demo')`);
  const demoLine = () => sql(`insert into audit_event (id, workspace_id, actor, action, entity, summary) values ('${randomUUID()}', '${DEMO}', 'system:check', 'check', 'aud1c', 'Sample')`);
  for (let i = 0; i < 4; i++) demoLine();
  await checker.run("incremental");
  const sampleBefore = state(SAMPLE);
  sql(`set app.audit_sample_reset = 'on'; delete from audit_event where workspace_id = '${DEMO}'`);   // the demo reset's delete (AUD-1a allows only these)
  for (let i = 0; i < 5; i++) demoLine();
  const r7 = await checker.run("incremental");
  ok("AUD-1c K6 pass: the demo reset removes a Sample chain and new lines start it again at seq 1: the next run reads it whole, intact, no alert",
    sampleBefore?.lastSeq === 4 && !r7.broken.includes(SAMPLE) && state(SAMPLE)?.intact === true && state(SAMPLE)?.lastSeq === 5 && !alerts.raised.some((x) => x.detail.entityKey === SAMPLE), { sampleBefore, after: state(SAMPLE) });
  asOwnerNoTriggers(`update audit_event set summary = 'x' where chain_key = '${SAMPLE}' and seq = 5`);
  await checker.run("full");
  ok("AUD-1c K6 fail: a changed Sample line is still a break (the full pass): one alert on that chain", state(SAMPLE)?.intact === false && alerts.raised.filter((x) => x.detail.entityKey === SAMPLE).length === 1);
  // A writer racing the reset (part 1's breaker R2-m2): a line on the old demo workspace, whose row is gone, with no seq 1.
  const GONE = randomUUID(), LEFT = `sample:${GONE}`;
  for (let i = 0; i < 2; i++) sql(`insert into audit_event (id, workspace_id, actor, action, entity, summary) values ('${randomUUID()}', '${GONE}', 'system:check', 'check', 'aud1c', 'Sample')`);
  sql(`set app.audit_sample_reset = 'on'; delete from audit_event where chain_key = '${LEFT}' and seq = 1`);
  const rg = await checker.run("full"); await checker.run("incremental");
  ok("AUD-1c K6 pass (review Important 3): a gone demo workspace's leftover line (no seq 1) is left out: no break, no alert, no state row",
    sql(`select count(*) from audit_event where chain_key = '${LEFT}'`) === "1" && !rg.broken.includes(LEFT) && state(LEFT) === undefined && !alerts.raised.some((x) => x.detail.entityKey === LEFT));

  // ------------------------------------------------------------------------------- K7: lines in no chain
  ok("AUD-1c K7 pass: no unsealed line, no 'unsealed' row and no alert for it", state(UNSEALED) === undefined && !alerts.raised.some((x) => x.detail.entityKey === UNSEALED));
  asOwnerNoTriggers(`insert into audit_event (id, workspace_id, actor, actor_type, action, entity, summary, firm_id) values ('${randomUUID()}', '${WS}', 'system:check', 'SYSTEM', 'check', 'aud1c', 'No chain', '${FIRM_A}')`);
  await checker.run("incremental"); await checker.run("incremental");
  const u = alerts.raised.filter((x) => x.detail.entityKey === UNSEALED);
  ok("AUD-1c K7 fail: a line written with the triggers off (no seq) is reported as 'unsealed' with its count, one alert over two runs", u.length === 1 && u[0]!.detail.count === 1 && state(UNSEALED)?.reason === "unsealed", { u, s: state(UNSEALED) });
  asOwnerNoTriggers(`insert into audit_event (id, workspace_id, actor, actor_type, action, entity, summary, firm_id) values ('${randomUUID()}', '${WS}', 'system:check', 'SYSTEM', 'check', 'aud1c', 'No chain', '${FIRM_B}')`);
  await checker.run("incremental"); await checker.run("incremental");
  const u2 = alerts.raised.filter((x) => x.detail.entityKey === UNSEALED);
  ok("AUD-1c K7 fail (review Nit 6): a second unsealed line while the first remains alerts again, once, with count 2", u2.length === 2 && u2[1]!.detail.count === 2, u2.map((x) => x.detail.count));

  // ------------------------------------------------------------------------------- K8: an alert that could not be raised is raised by the retry
  const D = "00000000-0000-4000-8000-0000000c1cd4";
  write(D, 3); await checker.run("incremental");
  asOwnerNoTriggers(`update audit_event set summary = 'y' where chain_key = '${D}' and seq = 3`);
  write(D, 1);
  const broke: AlertPort = { raise: async () => { throw new Error("alert channel down"); } };
  const failing = new AuditChainChecker(db, () => broke);
  const metricsBefore = metric().length;
  const thrown = await failing.run("incremental").then(() => "", (e: Error) => e.message);
  ok("AUD-1c K8 fail: when the alert cannot be raised the run throws (so the job is retried), the claim is undone and the failed run writes no audit.chain_verify_ok line",
    thrown === "alert channel down" && state(D)?.intact === false && state(D)?.alertedFrom === null && metric().length === metricsBefore, { thrown, s: state(D) });
  await checker.run("incremental"); await checker.run("incremental");
  ok("AUD-1c K8 pass (review Important 1): the retry, a 30-minute run like the one that failed, raises it, once over two runs", alerts.raised.filter((x) => x.detail.entityKey === D).length === 1 && state(D)?.alertedFrom === 3, state(D));

  // ------------------------------------------------------------------------------- K9: two runs at once raise one alert between them
  const E = "00000000-0000-4000-8000-0000000c1ce5";
  write(E, 3); await checker.run("incremental");
  asOwnerNoTriggers(`update audit_event set summary = 'z' where chain_key = '${E}' and seq = 2`);
  const twin = fakeAlerts(), c1 = new AuditChainChecker(db, () => twin), c2 = new AuditChainChecker(db, () => twin);
  await Promise.all([c1.run("full"), c2.run("full"), c1.run("full")]);
  ok("AUD-1c K9 pass: three full passes at once find E's break and raise exactly one alert between them (one conditional claim)", twin.raised.filter((x) => x.detail.entityKey === E).length === 1, twin.raised.map((x) => x.detail.entityKey));

  // ------------------------------------------------------------------------------- K12: the breaker's round 1
  const G = "00000000-0000-4000-8000-0000000c1c07";
  write(G, 4); await checker.run("incremental");
  asOwnerNoTriggers(`delete from audit_event where chain_key = '${G}'`);
  await checker.run("incremental");
  ok("AUD-1c K12 fail (breaker B1): every line of a firm's chain deleted: the next run still checks it from its state (head, seq 1 to 4), one alert",
    state(G)?.intact === false && state(G)?.reason === "head" && state(G)?.fromSeq === 1 && state(G)?.toSeq === 4 && alerts.raised.filter((x) => x.detail.entityKey === G).length === 1, state(G));
  const H = "00000000-0000-4000-8000-0000000c1c08";
  write(H, 3); await checker.run("incremental");
  asOwnerNoTriggers(`update audit_event set summary = 'h' where chain_key = '${H}' and seq = 2`);
  // A weekly pass that finishes while a 30-minute run is under way: its break is written after the 30-minute run read
  // the states (here: at that run's first save), and the 30-minute run, which reads only new lines, sees H intact.
  let between = true;
  const racing = new AuditChainChecker(db, () => alerts, () => {
    if (between) { between = false; sql(`update aud_chain_check set intact = false, from_seq = 2, to_seq = 3, reason = 'hash', alerted_from = 2 where chain_key = '${H}'`); }
    return new Date();
  });
  await racing.run("incremental");
  for (let i = 0; i < 4; i++) await Promise.all([checker.run("full"), checker.run("incremental")]);
  ok("AUD-1c K12 fail (breaker B4): a 30-minute run that started before a weekly pass wrote H's break never writes H back to intact (nor do four more runs at once); no second alert",
    !between && state(H)?.intact === false && state(H)?.fromSeq === 2 && alerts.raised.filter((x) => x.detail.entityKey === H).length === 0, state(H));
  const I = "00000000-0000-4000-8000-0000000c1c09";
  write(I, 2); await checker.run("incremental");
  asOwnerNoTriggers(`insert into audit_event (id, workspace_id, actor, actor_type, action, entity, summary, chain_key, seq, prev_hash, entry_hash) values ('${randomUUID()}', '${WS}', 'system:check', 'SYSTEM', 'check', 'aud1c', 'Poison', '0-poison', 1, '\\x${"00".repeat(32)}', '\\x${"00".repeat(32)}')`);
  asOwnerNoTriggers(`update audit_event set summary = 'i' where chain_key = '${I}' and seq = 2`);
  const before12 = metric().length;
  const rp = await checker.run("incremental").then((r) => r, (e: Error) => e.message);
  ok("AUD-1c K12 pass (breaker B5): a chain key the state table refuses ('0-poison') does not stop the run: firm I's break after it is still found and alerted, and the metric is written (0)",
    typeof rp === "object" && rp.broken.includes("0-poison") && rp.broken.includes(I) && alerts.raised.filter((x) => x.detail.entityKey === I).length === 1 && metric().length === before12 + 1 && metric().at(-1)?.["audit.chain_verify_ok"] === 0, rp);
  asOwnerNoTriggers(`delete from audit_event where chain_key = '0-poison'`);
  const J = "00000000-0000-4000-8000-0000000c1c10";
  write(J, 2); await checker.run("incremental");
  asOwnerNoTriggers(`update audit_event set summary = 'j' where chain_key = '${J}' and seq = 2`);
  let calls = 0;
  const repeat = fakeAlerts();
  const windowed: AlertPort = { raise: async (k, d) => (++calls === 1 ? { raised: false } : repeat.raise(k, d)) };
  const cw = new AuditChainChecker(db, () => windowed);
  await cw.run("incremental");
  ok("AUD-1c K12 fail (breaker B8): an alert the adapter did not raise (its repeat window) is not counted: the claim is undone", state(J)?.alertedFrom === null && repeat.raised.length === 0, state(J));
  await cw.run("incremental");
  ok("AUD-1c K12 pass (breaker B8): the next run raises it", repeat.raised.filter((x) => x.detail.entityKey === J).length === 1 && state(J)?.alertedFrom === 2);

  // A rewritten end: the last verified line replaced with a self-consistent hash (review round 2).
  const K = "00000000-0000-4000-8000-0000000c1c11";
  write(K, 3); await checker.run("incremental");
  asOwnerNoTriggers(`update audit_event set summary = 'rewritten' where chain_key = '${K}' and seq = 3; update audit_event set entry_hash = sha256(prev_hash || convert_to(aud_event_canonical(audit_event), 'UTF8')) where chain_key = '${K}' and seq = 3`);
  await checker.run("incremental");
  const caught = state(K)?.intact === false;
  const rk = await checker.run("full"); await checker.run("incremental");
  ok("AUD-1c K12 fail (review round 2): a rewritten end (the last verified line given a new self-consistent hash) is caught, and the weekly pass after it keeps it broken; one alert, metric 0",
    caught && rk.broken.includes(K) && state(K)?.intact === false && state(K)?.fromSeq === 3 && alerts.raised.filter((x) => x.detail.entityKey === K).length === 1 && metric().at(-1)?.["audit.chain_verify_ok"] === 0, state(K));
  const unsealedAlerts = () => alerts.raised.filter((x) => x.detail.entityKey === UNSEALED).length;
  const ua = unsealedAlerts();
  asOwnerNoTriggers(`delete from audit_event where seq is null and firm_id = '${FIRM_B}'`);
  await checker.run("incremental");
  ok("AUD-1c K12 pass (review round 2, Nit 7): fewer unsealed lines (one removed) raise no new alert", unsealedAlerts() === ua && state(UNSEALED)?.toSeq === 1, state(UNSEALED));

  // The other way round (breaker R2-1): a 30-minute run's break written while a weekly pass is under way.
  const L = "00000000-0000-4000-8000-0000000c1c12";
  write(L, 3); await checker.run("incremental");
  let during = true;
  const racingFull = new AuditChainChecker(db, () => alerts, () => {
    if (during) { during = false; sql(`update aud_chain_check set intact = false, from_seq = 3, to_seq = 3, reason = 'hash', alerted_from = 3 where chain_key = '${L}'`); }
    return new Date();
  });
  await racingFull.run("full");
  ok("AUD-1c K12 fail (breaker R2-1): a weekly pass that read L intact never writes L back to intact over a break a 30-minute run wrote meanwhile",
    !during && state(L)?.intact === false && state(L)?.fromSeq === 3 && state(L)?.alertedFrom === 3, state(L));
  // A head break stops nothing (breaker R2-2): an earlier change on that chain is still found by the weekly pass.
  const M = "00000000-0000-4000-8000-0000000c1c13";
  write(M, 4); await checker.run("incremental");
  asOwnerNoTriggers(`delete from audit_event where chain_key = '${M}' and seq = 4`);
  await checker.run("incremental");
  asOwnerNoTriggers(`update audit_event set summary = 'm' where chain_key = '${M}' and seq = 2`);
  await checker.run("full"); await checker.run("full");
  const mAlerts = alerts.raised.filter((x) => x.detail.entityKey === M);
  ok("AUD-1c K12 fail (breaker R2-2): after a head break (alerted), a change further back is found by the weekly pass and alerts once more (2 alerts, from seq 2)",
    mAlerts.length === 2 && mAlerts[1]!.detail.fromSeq === 2 && state(M)?.fromSeq === 2 && state(M)?.intact === false, { mAlerts: mAlerts.map((x) => x.detail.fromSeq), s: state(M) });

  // A break at seq 1, found on the chain's first check (the fresh review): it stays broken when the chain is emptied.
  const N = "00000000-0000-4000-8000-0000000c1c14";
  write(N, 2);
  asOwnerNoTriggers(`update audit_event set summary = 'n' where chain_key = '${N}' and seq = 1`);
  await checker.run("incremental");
  const nFirst = state(N);
  asOwnerNoTriggers(`delete from audit_event where chain_key = '${N}'`);
  await checker.run("full"); await checker.run("incremental"); await checker.run("full");
  ok("AUD-1c K12 fail (fresh review): a break at seq 1 found on the first check stays broken after the chain is emptied, through full and 30-minute runs; one alert",
    nFirst?.intact === false && nFirst?.fromSeq === 1 && state(N)?.intact === false && state(N)?.fromSeq === 1 && alerts.raised.filter((x) => x.detail.entityKey === N).length === 1, { nFirst, now: state(N) });

  // ------------------------------------------------------------------------------- K10: the state table's walls
  const appRead = err(() => sql("select count(*) from aud_chain_check", "xr_app"));
  ok("AUD-1c K10 fail: the app's role (xr_app, a firm's or any request's) cannot read or write the checker's state", /permission denied/.test(appRead) && /permission denied/.test(err(() => sql(`update aud_chain_check set intact = true`, "xr_app"))), appRead);
  ok("AUD-1c K10 pass: the bypass role the job runs as reads it (set role from xr_app) and may not delete a row",
    Number(sql("set role xr_staff_bypass; select count(*) from aud_chain_check", "xr_app")) > 5 && /permission denied/.test(err(() => sql("set role xr_staff_bypass; delete from aud_chain_check", "xr_app"))));
  ok("AUD-1c K10 fail: the table refuses a state that is not one (a broken chain with no range; a key that is no chain)",
    /aud_chain_check_facts_set/.test(err(() => sql(`insert into aud_chain_check (chain_key, last_hash, intact, checked_at) values ('${randomUUID()}', '\\x${"00".repeat(32)}', false, now())`)))
    && /aud_chain_check_facts_set/.test(err(() => sql(`insert into aud_chain_check (chain_key, last_hash, checked_at) values ('Client A', '\\x${"00".repeat(32)}', now())`))));

  // ------------------------------------------------------------------------------- K11: on PF-14's runner, on its bypass uses
  const reg: { handle: string[]; recurring: [string, string, string][] } = { handle: [], recurring: [] };
  const runs: string[] = [];
  const jobs = { handle: async (n: string, h: () => Promise<void>) => { reg.handle.push(n); await h(); }, recurring: async (n: string, c: string, z: string) => { reg.recurring.push([n, c, z]); } };
  const factory = (auditChainFeature.providers[1] as { useFactory: (c: unknown, j: unknown) => Promise<boolean> }).useFactory;
  await factory({ run: async (m: string) => { runs.push(m); } }, jobs);
  ok("AUD-1c K11 pass: the feature registers both jobs on PF-14's runner: every 30 minutes (incremental) and weekly (full), in UTC",
    reg.handle.join() === `${CHAIN_CHECK_QUEUE},${CHAIN_FULL_QUEUE}` && runs.join() === "incremental,full" && JSON.stringify(reg.recurring) === JSON.stringify([[CHAIN_CHECK_QUEUE, "*/30 * * * *", "UTC"], [CHAIN_FULL_QUEUE, CHAIN_FULL_CRON, "UTC"]]) && CHAIN_CHECK_CRON === "*/30 * * * *" && /^\d+ \d+ \* \* [0-6]$/.test(CHAIN_FULL_CRON), reg);
  const uses = bypassUses();
  ok("AUD-1c K11 fail: each job crosses the firm walls only on its own declared use (job:<queue>, audit platform, no route)",
    CHAIN_CHECK_USE.name === `job:${CHAIN_CHECK_QUEUE}` && CHAIN_FULL_USE.name === `job:${CHAIN_FULL_QUEUE}` && uses[CHAIN_CHECK_USE.name]?.audit === "platform" && uses[CHAIN_FULL_USE.name]?.routes.length === 0 && !uses["job:platform.audit.anything"]);
  const linesBefore = Number(sql(`select count(*) from audit_event where action = 'platform.bypass' and entity_key = '${CHAIN_CHECK_USE.name}'`));
  await asJob(CHAIN_CHECK_QUEUE, () => checker.run("incremental"));
  const linesAfter = Number(sql(`select count(*) from audit_event where action = 'platform.bypass' and entity_key = '${CHAIN_CHECK_USE.name}' and firm_id is null`));
  ok("AUD-1c K11 pass: a run as the job writes its one firm-less platform.bypass line (it reads every firm's lines)", linesBefore === 0 && linesAfter === 1, { linesBefore, linesAfter });
  // The app's own pool (review Nit 5): xr_app, each query walled, an unscoped query as in the API server.
  const walled = new PrismaClient({ adapter: new PrismaPg(walledPool(urlOf()), { disposeExternalPool: true }) }); oneQueryPerCaller(walled);
  wallUnscopedQueries();
  try {
    const app = new AuditChainChecker(walled, () => alerts);
    const outside = await app.run("incremental").then(() => "", (e: Error) => e.message);
    const inside = await asJob(CHAIN_FULL_QUEUE, () => app.run("full"));
    ok("AUD-1c K11 fail: on the app's walled pool a run outside its job's use is refused (no grant on aud_chain_check)", /permission denied/.test(outside), outside);
    ok("AUD-1c K11 pass: on the app's walled pool the full job, on its declared use, reads every chain as the bypass role", inside.chains >= 8 && inside.read > 10, { chains: inside.chains, read: inside.read });
  } finally { await walled.$disconnect(); }
} catch (e) {
  fail++; console.log(`FAIL  the check stopped: ${(e as Error).stack ?? e}`);
} finally {
  useLog(wasLog);
  await db.$disconnect();
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]);
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
