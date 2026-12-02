// AUD-1c part 1 (map row 97, R1.97 tamper-evident audit chain; SA-11-4, SA-11-6, AG-13-42; P-571 (1)): every audit line
// is hash-chained per firm, 'platform' and per demo workspace's Sample lines. CH1-CH8, a pass and a fail each.
// Part A, scratch databases: "bare" gets every migration before AUD-1c's, then lines of each chain kind, then AUD-1c's
// migration, measured right after it (rows rev 16.7: never assumed the newest), then any later one; "empty" gets every
// migration (migrate diff). Part B, the isolated copy: the real demo load and reset leave every chain intact. No browser,
// no model call (US$0). Scratch databases dropped.
//   zsh studio/tools/isolated.sh runtime_aud1c 4697 start && tsx studio/tests/check_aud1c_chain.ts 4697 xr_studio_runtime_aud1c
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Audit } from "../api/src/core.ts";
import { canonicalLine, canonicalNumber, entryHash, GENESIS_HASH, type ChainLine } from "../api/src/platform/audit/canonical.ts";
import { chainKeys, unsealedLines, verifyChain } from "../api/src/platform/audit/chain/verify.ts";
import { SAMPLE_FIRM_ID, SAMPLE_FIRMS_SQL } from "./runtime/sample-firms.ts";

const PORT = Number(process.argv[2] ?? 4697), COPY = process.argv[3] ?? "xr_studio_runtime_aud1c";
const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations"), SCHEMA = join(STUDIO, "prisma", "schema");
const NEW = "20261202053000_audit__aud1c_hash_chain";
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const BARE = `xr_studio_aud1c_bare_${process.pid}`, EMPTY = `xr_studio_aud1c_empty_${process.pid}`;
const urlOf = (db: string, user = "xr_studio") => `postgresql://${user}@127.0.0.1:54329/${db}`;
const WORK = join(STUDIO, "var", `aud1c-check-${process.pid}`);
const FIRM_A = "00000000-0000-4000-8000-0000000a1ca1", FIRM_B = "00000000-0000-4000-8000-0000000a1cb2", FIRM_C = "00000000-0000-4000-8000-0000000a1cc3";
const ZERO = "0".repeat(64);

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail, (_k, v) => (typeof v === "bigint" ? v.toString() : v)).slice(0, 500)}` : ""}`); };
const psql = (url: string, args: string[]) => execFileSync(join(BIN, "psql"), [url, "-X", "-v", "ON_ERROR_STOP=1", "-q", ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const sql = (db: string, q: string, user = "xr_studio") => psql(urlOf(db, user), ["-Atc", q]);
const n = (db: string, q: string) => Number(sql(db, q));
const err = async (fn: () => unknown) => { try { await fn(); return ""; } catch (e) { return String((e as { stderr?: string }).stderr ?? (e as Error).message ?? e); } };
const lit = (v: string | null) => (v === null ? "null" : `'${v.replace(/'/g, "''")}'`);
const line = (ws: string, extra: Record<string, string | null> = {}) => {
  const row: Record<string, string | null> = { id: randomUUID(), workspace_id: ws, actor: "system:check", action: "check", entity: "aud1c", summary: "Sample line", ...extra };
  return `insert into audit_event (${Object.keys(row).join(", ")}) values (${Object.values(row).map(lit).join(", ")})`;
};
/** The rows of a chain as the canonical form reads them (the time as text to the microsecond). */
const READ = `select chain_key as "chainKey", seq::text as seq, id::text as id, workspace_id::text as "workspaceId",
  to_char(at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as at, actor_type::text as "actorType", actor, action, entity,
  entity_key as "entityKey", summary, detail, combination_id::text as "combinationId", firm_id::text as "firmId", case_id::text as "caseId",
  correlation_id as "correlationId", support_session_id::text as "supportSessionId", encode(prev_hash, 'hex') as prev, encode(entry_hash, 'hex') as hash,
  aud_event_canonical(e) as canon from audit_event e`;
type Row = ChainLine & { prev: string; hash: string; canon: string };
const rowsOf = (db: string, where: string): Row[] => JSON.parse(sql(db, `select coalesce(json_agg(r order by r."chainKey", r.seq::bigint), '[]') from (${READ} where ${where}) r`));
function auditDiff(db: string): string[] {
  mkdirSync(WORK, { recursive: true });
  const cfg = join(WORK, `prisma.${db}.config.ts`);
  writeFileSync(cfg, `import { defineConfig } from "prisma/config";\nexport default defineConfig({ schema: ${JSON.stringify(SCHEMA)}, migrations: { path: ${JSON.stringify(MIG)} }, datasource: { url: ${JSON.stringify(urlOf(db))} } });\n`);
  const r = spawnSync(join(STUDIO, "node_modules", ".bin", "prisma"), ["migrate", "diff", "--config", cfg, "--from-config-datasource", "--to-schema", SCHEMA, "--exit-code"], { cwd: STUDIO, encoding: "utf8" });
  if (r.status !== 0 && r.status !== 2) throw new Error(`migrate diff: ${r.stdout}${r.stderr}`);
  return `${r.stdout}`.split("\n").filter((l) => /audit_event|chain_key|entry_hash/.test(l));
}
/** Every chain on the database, checked whole: the keys of the ones that are not intact. */
async function broken(db: PrismaClient): Promise<string[]> { const out: string[] = []; for (const k of await chainKeys(db)) if (!(await verifyChain(db, k)).intact) out.push(k); return out; }

const all = readdirSync(MIG).filter((d) => /^\d{14}_/.test(d)).sort();
const before = all.filter((d) => d < NEW), after = all.filter((d) => d > NEW);
for (const db of [BARE, EMPTY]) { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", db]); execFileSync(join(BIN, "createdb"), [...PG, db]); }
const clients: PrismaClient[] = [];
const client = (db: string, user = "xr_app", max = 4) => { const c = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(db, user), max, options: "-c TimeZone=UTC" }) }); clients.push(c); return c; };
try {
  // ------------------------------------------------------------------------------------------- CH6: the migration
  const code = readFileSync(join(MIG, NEW, "migration.sql"), "utf8").replace(/^\s*--.*$/gm, "");
  ok(`AUD-1c CH6 pass: the migration has its own stamp, later than every one before it and unique (newest before it: ${before.at(-1)}; P-348 (8))`, all.includes(NEW) && before.every((d) => d < NEW) && all.filter((d) => d.slice(0, 14) === NEW.slice(0, 14)).length === 1);
  const named = [...code.matchAll(/CREATE (?:OR REPLACE )?(?:CONSTRAINT )?(?:FUNCTION|TRIGGER) "?(\w+)"?/g)].map((m) => m[1]);
  ok("AUD-1c CH6 pass: every function and trigger it creates or replaces is aud_event_* (five new functions, the insert trigger and the sealing trigger at commit, AUD-1a's delete rule replaced); nothing dropped, no foreign key, UPDATE only of the trail's own new columns",
    named.length === 8 && named.includes("aud_event_no_change") && named.includes("aud_event_seal") && /CREATE CONSTRAINT TRIGGER "aud_event_seal" AFTER INSERT ON "audit_event" DEFERRABLE INITIALLY DEFERRED/.test(code) && named.every((f) => f.startsWith("aud_event_")) && !/\bDROP\b|REFERENCES|FOREIGN KEY|DELETE\s+FROM/i.test(code)
    && [...code.matchAll(/^\s*UPDATE\s+"audit_event"[^;]*?SET\s+([^;]*?)(?:FROM|WHERE|;|$)/gims)].every((m) => /^\s*"(chain_key|seq|prev_hash)"/.test(m[1])), named);

  for (const d of before) psql(urlOf(BARE), ["-f", join(MIG, d, "migration.sql")]);
  sql(BARE, SAMPLE_FIRMS_SQL);
  const W_DEMO = randomUUID(), W_PLAT = randomUUID(), W_OTHER = randomUUID(), W_GONE = randomUUID();   // W_GONE: a workspace id with no row (the orphan sweep's lines)
  sql(BARE, `insert into workspace (id, key, label) values ('${W_DEMO}', 'demo', 'Demo'), ('${W_PLAT}', 'platform-audit', 'Platform audit lines'), ('${W_OTHER}', 'firm', 'Another workspace')`);
  // Lines of each kind, out of time order on insert, two at the same moment (the id breaks the tie).
  const T = (s: number) => `2026-11-30 10:00:${String(s).padStart(2, "0")}.123456+00`;
  const SAMPLE = SAMPLE_FIRM_ID["sample-firm"];
  const seed: [string, Record<string, string | null>, string][] = [
    [W_PLAT, { firm_id: FIRM_A, at: T(5), actor: `staff:${FIRM_A}` }, FIRM_A],
    [W_PLAT, { firm_id: FIRM_A, at: T(1), detail: '{"b": 1, "a": [true, null, "x"]}' }, FIRM_A],
    [W_PLAT, { firm_id: FIRM_A, at: T(3) }, FIRM_A],
    [W_PLAT, { firm_id: FIRM_A, at: T(3) }, FIRM_A],
    [W_PLAT, { firm_id: FIRM_B, at: T(2) }, FIRM_B],
    [W_PLAT, { at: T(4), actor: "system:sign-up" }, "platform"],
    [W_OTHER, { at: T(6) }, "platform"],
    [W_DEMO, { at: T(7), actor: "user-O" }, `sample:${W_DEMO}`],
    [W_DEMO, { at: T(8), firm_id: SAMPLE }, `sample:${W_DEMO}`],
    [W_DEMO, { at: T(9), detail: '{"firmId": "sample-solo"}' }, `sample:${W_DEMO}`],
    [W_DEMO, { at: T(10), firm_id: FIRM_C }, FIRM_C],
    [W_GONE, { at: T(11) }, `sample:${W_GONE}`],   // review round 1, Important 1: the reset's orphan sweep may delete it, so never on 'platform'
    [W_GONE, { at: T(12), firm_id: FIRM_C }, FIRM_C],   // a real firm's line there is never deleted: its firm's chain
  ];
  for (const [ws, extra] of seed) sql(BARE, line(ws, extra));
  const countBefore = n(BARE, "select count(*) from audit_event");
  ok("AUD-1c CH6 fail: before its migration the trail has no chain column and no chain trigger", n(BARE, "select count(*) from information_schema.columns where table_name = 'audit_event' and column_name in ('chain_key', 'seq', 'prev_hash', 'entry_hash')") === 0 && n(BARE, "select count(*) from pg_trigger where tgname = 'aud_event_chain'") === 0);
  psql(urlOf(BARE), ["-1", "-f", join(MIG, NEW, "migration.sql")]);
  // Measured right after its own migration (rows rev 16.7), before any later one.
  const migrated = rowsOf(BARE, "true");
  const keyOk = seed.every(([, extra, key]) => migrated.some((r) => r.chainKey === key && r.at.startsWith(T(Number(extra.at!.slice(17, 19))).slice(0, 19).replace(" ", "T"))));
  ok(`AUD-1c CH6 pass: every line already there is chained once, nothing removed (${countBefore} lines): a firm's line on its firm's chain, a firm-less one on 'platform', the demo workspace's Sample lines (firm none, a Sample firm by id or by key) on 'sample:<workspace>', a firm-less line of a workspace id with no row on its own Sample chain (the orphan sweep deletes it), a real firm's demo line on its firm's chain`,
    migrated.length === countBefore && keyOk, migrated.map((r) => [r.chainKey, r.seq, r.at]));
  const aOrder = migrated.filter((r) => r.chainKey === FIRM_A).map((r) => `${r.seq}@${r.at.slice(17, 19)}`);
  const ties = migrated.filter((r) => r.chainKey === FIRM_A && r.at.slice(17, 19) === "03").map((r) => r.id);
  ok("AUD-1c CH6 pass: within a chain, oldest first (time, then id): firm A's four lines are seq 1..4 in time order, the two at one moment by id",
    aOrder.join(",") === "1@01,2@03,3@03,4@05" && ties[0] < ties[1], aOrder);
  const pc0 = client(BARE);
  const brokenAfterMigration = await broken(pc0);
  const tsAgree = migrated.every((r, i, a) => r.prev === (i > 0 && a[i - 1].chainKey === r.chainKey ? a[i - 1].hash : ZERO) && entryHash(Buffer.from(r.prev, "hex"), r).toString("hex") === r.hash);
  ok("AUD-1c CH6 pass: every chain the migration made is intact (the verifier, in SQL) and the TypeScript form gives every stored hash (seq 1's prev_hash is 32 zero bytes)", brokenAfterMigration.length === 0 && tsAgree, brokenAfterMigration);
  for (const d of after) psql(urlOf(BARE), ["-f", join(MIG, d, "migration.sql")]);
  for (const d of all) psql(urlOf(EMPTY), ["-f", join(MIG, d, "migration.sql")]);
  ok("AUD-1c CH6 pass: migrate diff names nothing of the trail on the empty copy and on the lines copy (the four columns NOT NULL, @ignore and dbgenerated(); the unique index)", auditDiff(EMPTY).length === 0 && auditDiff(BARE).length === 0, [...auditDiff(EMPTY), ...auditDiff(BARE)]);

  // ------------------------------------------------------------------------------------------- CH4: the canonical form, one vector
  const VECTOR: ChainLine = { chainKey: FIRM_A, seq: 7, id: "6F1C2E9A-0000-4000-8000-00000000AC01", workspaceId: "5c0ffee0-0000-4000-8000-000000000001", at: "2026-12-02T03:04:05.678901Z",
    actorType: "FIRM_STAFF", actor: "staff:3b7e", action: "platform.settings.change", entity: "platform_firm_setting", entityKey: "time_zone",
    summary: "Changed \"zone\" \\ to\nToronto\t✓ 𝄞", detail: { z: 1e21, a: [1, 0.5, -0, 1e-7, "é", null, false], "é": { y: true, b: "" }, "￿": 1, "😀": 2, B: Number("12345678901234567") },
    combinationId: null, firmId: FIRM_A, caseId: null, correlationId: "req-1", supportSessionId: null };
  const VECTOR_CANON = `["xr-audit-chain/1","${FIRM_A}",7,"6f1c2e9a-0000-4000-8000-00000000ac01","5c0ffee0-0000-4000-8000-000000000001","2026-12-02T03:04:05.678901Z","FIRM_STAFF","staff:3b7e","platform.settings.change","platform_firm_setting","time_zone","Changed \\"zone\\" \\\\ to\\nToronto\\t✓ 𝄞",{"B":12345678901234568,"a":[1,0.5,0,0.0000001,"é",null,false],"z":1000000000000000000000,"é":{"b":"","y":true},"￿":1,"😀":2},null,"${FIRM_A}",null,"req-1",null]`;
  const VECTOR_HASH = "d8549b5c280e9980e437d2c5df2b6f7c88bcaacbfbcf6dbc380a77368b9fa570";
  const asRecord = (l: ChainLine) => JSON.stringify({ chain_key: l.chainKey, seq: Number(l.seq), id: l.id, workspace_id: l.workspaceId, at: l.at, actor_type: l.actorType, actor: l.actor, action: l.action, entity: l.entity,
    entity_key: l.entityKey, summary: l.summary, detail: l.detail, combination_id: l.combinationId, firm_id: l.firmId, case_id: l.caseId, correlation_id: l.correlationId, support_session_id: l.supportSessionId });
  const sqlCanon = (l: ChainLine) => sql(BARE, `select aud_event_canonical(jsonb_populate_record(null::audit_event, ${lit(asRecord(l))}::jsonb))`);
  const sqlHash = (l: ChainLine, prev = ZERO) => sql(BARE, `select encode(sha256('\\x${prev}'::bytea || convert_to(aud_event_canonical(jsonb_populate_record(null::audit_event, ${lit(asRecord(l))}::jsonb)), 'UTF8')), 'hex')`);
  const tsHash = entryHash(GENESIS_HASH, VECTOR).toString("hex");
  ok("AUD-1c CH4 pass: the shared vector — TypeScript and SQL give the pinned canonical text (keys by UTF-8 bytes, U+FFFF before an emoji; exponents written out; -0 as 0; escapes as JSON) and the pinned hash",
    canonicalLine(VECTOR) === VECTOR_CANON && sqlCanon(VECTOR) === VECTOR_CANON && tsHash === sqlHash(VECTOR) && tsHash === VECTOR_HASH, { ts: canonicalLine(VECTOR), sql: sqlCanon(VECTOR), tsHash });
  console.log(`      vector hash: ${tsHash}`);
  const moved = { ...VECTOR, summary: VECTOR.summary + " " };
  ok("AUD-1c CH4 fail: one space more in the summary gives another canonical text and another hash, in both forms; another prev_hash another hash",
    canonicalLine(moved) !== VECTOR_CANON && sqlCanon(moved) !== VECTOR_CANON && entryHash(GENESIS_HASH, moved).toString("hex") !== tsHash && sqlHash(moved) !== tsHash && sqlHash(VECTOR, "11".repeat(32)) !== tsHash);
  const reordered = { ...VECTOR, detail: Object.fromEntries(Object.entries(VECTOR.detail as object).reverse()) };
  ok("AUD-1c CH4 fail: detail's keys given in another order make no difference (sorted), so a reader's key order can never break a chain", canonicalLine(reordered) === VECTOR_CANON && sqlCanon(reordered) === VECTOR_CANON);
  ok("AUD-1c CH4 fail: JavaScript's own spellings would differ (1e-7, 1e+21, sorted by UTF-16 a key U+FFFF after an emoji): canonicalNumber writes them as jsonb does",
    JSON.stringify(1e-7) !== canonicalNumber(1e-7) && canonicalNumber(1e-7) === "0.0000001" && canonicalNumber(1.5e-7) === "0.00000015" && canonicalNumber(-2.5e21) === "-2500000000000000000000" && canonicalNumber(1.25e22) === "12500000000000000000000"
    && ["￿", "😀"].sort()[0] === "😀");
  ok("AUD-1c CH4 pass (breaker m4): a year past 9999 is written as to_char writes it, and both forms agree", (() => { const far = { ...VECTOR, at: "20000-01-01T00:00:00.000000Z" }; return canonicalLine(far) === sqlCanon(far); })());
  ok("AUD-1c CH4 fail: a time that is not UTC to the microsecond as text is refused by the TypeScript form (never hashed as given): milliseconds, an offset, a Date read through the client (review round 1, Nit 2)",
    /UTC to the microsecond/.test(await err(() => canonicalLine({ ...VECTOR, at: "2026-12-02T03:04:05.678Z" }))) && /UTC to the microsecond/.test(await err(() => canonicalLine({ ...VECTOR, at: "2026-12-02T08:34:05.678901+05:30" })))
    && /a Date \(no microseconds\)/.test(await err(() => canonicalLine({ ...VECTOR, at: new Date() as never }))));

  // ------------------------------------------------------------------------------------------- CH5: 100 random lines, both forms agree
  let seedN = 1729;
  const rnd = () => { seedN = (seedN * 1103515245 + 12345) % 2147483648; return seedN / 2147483648; };
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  const CHARS = ["a", "Z", "é", "✓", "𝄞", "😀", "￿", "\u0001", "\u001f", "\u007f", "\n", "\t", "\b", "\f", "\r", "\"", "\\", "/", "<", "&", " ", " ", "ß", "中"];
  const word = (max = 12) => Array.from({ length: 1 + Math.floor(rnd() * max) }, () => pick(CHARS)).join("");
  const NUMS = [0, -0, 1, -1, 0.1, 0.5, 1e-7, 1.5e-7, 1e21, -1e21, 1.25e22, 123456789, 9007199254740991, 3.14159, 2e-10, 1e300, 5e-324];
  const value = (depth: number): unknown => { const k = Math.floor(rnd() * (depth > 2 ? 4 : 6));
    return k === 0 ? word() : k === 1 ? pick(NUMS) : k === 2 ? rnd() < 0.5 : k === 3 ? null : k === 4 ? Array.from({ length: Math.floor(rnd() * 4) }, () => value(depth + 1)) : Object.fromEntries(Array.from({ length: Math.floor(rnd() * 5) }, () => [word(6), value(depth + 1)])); };
  const app = client(BARE), W_RAND = W_PLAT;
  const randIds: string[] = [];
  for (let i = 0; i < 100; i++) {
    const id = randomUUID(); randIds.push(id);
    await app.auditEvent.create({ data: { id, workspaceId: W_RAND, firmId: pick([FIRM_A, FIRM_B, null]), actor: pick(["system:rand", `staff:${FIRM_A}`, "rules"]), action: word(8), entity: word(8), entityKey: pick([null, word()]), summary: word(40),
      detail: (rnd() < 0.15 ? undefined : Object.fromEntries(Array.from({ length: Math.floor(rnd() * 6) }, () => [word(6), value(0)]))) as never, correlationId: pick([null, word(10)]), caseId: pick([null, randomUUID()]) } });
  }
  const randRows = rowsOf(BARE, `e.id in (${randIds.map((x) => `'${x}'`).join(",")})`);
  // The detail a reader gets back (JSON.parse of jsonb's text) is what canonical.ts hashes.
  const disagree = randRows.filter((r) => canonicalLine(r) !== r.canon || entryHash(Buffer.from(r.prev, "hex"), r).toString("hex") !== r.hash);
  ok(`AUD-1c CH5 pass: on 100 random lines written by the app (escapes, astral and U+FFFF keys, exponents, nesting) the TypeScript and SQL forms agree, text and hash`, randRows.length === 100 && disagree.length === 0, disagree.slice(0, 2).map((r) => [canonicalLine(r), r.canon]));
  const handNumber = sql(BARE, `${line(W_OTHER, { detail: '{"n": 1.50}' })} returning id`);
  const hand = rowsOf(BARE, `e.id = '${handNumber}'`)[0];
  ok("AUD-1c CH5 fail: a number jsonb holds in another spelling than JavaScript's (1.50, written by hand in SQL) differs in the TypeScript form only; the verifier (SQL) still finds the chain intact",
    canonicalLine(hand) !== hand.canon && hand.canon.includes('"n":1.50') && (await verifyChain(app, "platform")).intact, hand.canon);

  // ------------------------------------------------------------------------------------------- CH1: 1,000 lines, 20 writers, one firm
  const FIRM_RACE = randomUUID();
  const writers = Array.from({ length: 20 }, () => client(BARE, "xr_app", 1));
  await Promise.all(writers.map((w, wi) => (async () => { for (let i = 0; i < 50; i++) await w.$transaction(async (tx) => {
    await tx.$executeRaw`insert into audit_event (id, workspace_id, firm_id, actor, action, entity, summary, chain_key, seq, prev_hash, entry_hash) values (${randomUUID()}::uuid, ${W_PLAT}::uuid, ${FIRM_RACE}::uuid, 'system:race', 'check', 'aud1c', ${`writer ${wi} line ${i}`}, 'forged', 1, '\\x00'::bytea, '\\x00'::bytea)`;
  }); })()));
  const race = sql(BARE, `select count(*) || ',' || count(distinct seq) || ',' || min(seq) || ',' || max(seq) from audit_event where chain_key = '${FIRM_RACE}'`);
  const raceVerdict = await verifyChain(app, FIRM_RACE);
  ok("AUD-1c CH1 pass: 1,000 lines by 20 concurrent writers on one firm give seq 1..1,000, no gap, no repeat, and a valid chain (each writer passed a forged chain_key, seq and hashes: the trigger sets its own)",
    race === "1000,1000,1,1000" && raceVerdict.intact && raceVerdict.read === 1000 && n(BARE, "select count(*) from audit_event where chain_key = 'forged'") === 0, { race, raceVerdict });
  // A writer at REPEATABLE READ whose snapshot predates another writer's line on the same chain: refused, never a fork.
  const rr = client(BARE, "xr_app", 1), other = client(BARE, "xr_app", 1);
  const rrErr = await err(() => rr.$transaction(async (tx) => {
    await tx.$queryRaw`select 1 from audit_event limit 1`;   // the snapshot is taken here
    await other.$executeRaw`insert into audit_event (id, workspace_id, firm_id, actor, action, entity, summary) values (${randomUUID()}::uuid, ${W_PLAT}::uuid, ${FIRM_RACE}::uuid, 'system:race', 'check', 'aud1c', 'committed meanwhile')`;
    await tx.$executeRaw`insert into audit_event (id, workspace_id, firm_id, actor, action, entity, summary) values (${randomUUID()}::uuid, ${W_PLAT}::uuid, ${FIRM_RACE}::uuid, 'system:race', 'check', 'aud1c', 'stale snapshot')`;
  }, { isolationLevel: "RepeatableRead" }));
  ok("AUD-1c CH1 fail: a REPEATABLE READ writer with a stale head is refused by the unique (chain_key, seq) and leaves nothing; the chain stays intact at 1,001",
    /audit_event_chain_key_seq_key|Unique constraint|UniqueConstraintViolation/i.test(rrErr) && n(BARE, `select count(*) from audit_event where summary = 'stale snapshot'`) === 0 && n(BARE, `select max(seq) from audit_event where chain_key = '${FIRM_RACE}'`) === 1001 && (await verifyChain(app, FIRM_RACE)).intact, rrErr.slice(0, 300));
  ok("AUD-1c CH1 fail: no role but the owner switches the trigger off: the app's connection cannot (session_replication_role, ALTER TABLE)",
    /permission denied|must be owner/.test(await err(() => sql(BARE, "set session_replication_role = replica", "xr_app"))) && /must be owner|permission denied/.test(await err(() => sql(BARE, "alter table audit_event disable trigger aud_event_chain", "xr_app"))));

  // ------------------------------------------------------------------------------------------- CH2, CH3: a changed line, a removed line
  for (let i = 0; i < 6; i++) { sql(BARE, line(W_PLAT, { firm_id: FIRM_B, summary: `firm B line ${i}` })); }
  const headA = n(BARE, `select max(seq) from audit_event where chain_key = '${FIRM_A}'`);
  const intactB0 = await verifyChain(app, FIRM_B);
  // As the table owner with the triggers off in the test's own session (the only way round aud_event_no_change).
  sql(BARE, `set session_replication_role = replica; update audit_event set summary = 'Changed afterwards' where chain_key = '${FIRM_A}' and seq = 2`);
  const vA = await verifyChain(app, FIRM_A), vB = await verifyChain(app, FIRM_B);
  ok(`AUD-1c CH2 fail: changing one old line's summary (firm A, seq 2 of ${headA}) is found: exactly firm A, from seq 2 to its last seq, as a hash mismatch`,
    !vA.intact && vA.fromSeq === 2n && vA.toSeq === BigInt(headA) && vA.reason === "hash" && vA.lastSeq === 1n, vA);
  ok("AUD-1c CH2 pass: firm A's break never marks firm B (intact before and after, the same last hash); 'platform' and the Sample chain stay intact",
    intactB0.intact && vB.intact && vB.lastHash.equals(intactB0.lastHash) && (await broken(app)).join(",") === FIRM_A, await broken(app));
  ok("AUD-1c CH2 pass: an incremental check from seq 2 of firm A (the line before the change) still finds it; one from the last seq reads nothing and finds nothing",
    !(await verifyChain(app, FIRM_A, { seq: 1n, hash: vA.lastHash })).intact && (await verifyChain(app, FIRM_A, { seq: BigInt(headA), hash: Buffer.from(sql(BARE, `select encode(entry_hash, 'hex') from audit_event where chain_key = '${FIRM_A}' and seq = ${headA}`), "hex") })).read === 0);
  const b3 = sql(BARE, `select id from audit_event where chain_key = '${FIRM_B}' and seq = 3`);
  sql(BARE, `set session_replication_role = replica; delete from audit_event where id = '${b3}'`);
  const vB2 = await verifyChain(app, FIRM_B);
  ok("AUD-1c CH3 fail: deleting a line of firm B the same way is reported as a gap from seq 3 to firm B's last seq", !vB2.intact && vB2.reason === "gap" && vB2.fromSeq === 3n && vB2.toSeq === BigInt(n(BARE, `select max(seq) from audit_event where chain_key = '${FIRM_B}'`)), vB2);
  sql(BARE, `set session_replication_role = replica; update audit_event set prev_hash = '\\x${"ab".repeat(32)}', entry_hash = sha256('\\x${"ab".repeat(32)}'::bytea || convert_to(aud_event_canonical(audit_event), 'UTF8')) where chain_key = 'platform' and seq = 2`);
  const vP = await verifyChain(app, "platform");
  ok("AUD-1c CH3 fail: a line re-sealed with its own new hash but a prev_hash that is not the line before's is found as a broken link at that seq", !vP.intact && vP.reason === "link" && vP.fromSeq === 2n, vP);
  ok("AUD-1c CH3 pass: a new line after the breaks still goes in and is chained on the head (seq = head + 1, prev_hash = the head's entry_hash)", (() => {
    const head = sql(BARE, `select seq || ':' || encode(entry_hash, 'hex') from audit_event where chain_key = '${FIRM_C}' order by seq desc limit 1`).split(":");
    sql(BARE, line(W_PLAT, { firm_id: FIRM_C, summary: "after the breaks" }));
    return sql(BARE, `select seq || ':' || encode(prev_hash, 'hex') from audit_event where summary = 'after the breaks'`) === `${Number(head[0]) + 1}:${head[1]}`;
  })());

  // ------------------------------------------------------------------------------------------- CH8 (scratch): the reset's delete rule
  // Breaker round 1, M2: a demo line whose chain was fixed when its firm was not a Sample firm (the Sample firm's row was
  // missing), and whose firm is a Sample firm by the time of the reset. The reset's delete is refused: never a gap.
  const LATE = randomUUID(), solo = SAMPLE_FIRM_ID["sample-solo"];
  sql(BARE, line(W_DEMO, { firm_id: LATE, summary: "named a firm before it was a Sample firm" })); sql(BARE, line(W_PLAT, { firm_id: LATE }));
  sql(BARE, `set session_replication_role = replica; update platform_firm set id = '${LATE}' where key = 'sample-solo'`);
  const lateErr = await err(() => sql(BARE, `begin; select set_config('app.audit_sample_reset', 'on', true); delete from audit_event where firm_id = '${LATE}' and workspace_id = '${W_DEMO}'; commit;`));
  const lateIntact = (await verifyChain(app, LATE)).intact, lateLeft = n(BARE, `select count(*) from audit_event where firm_id = '${LATE}'`);
  sql(BARE, `set session_replication_role = replica; update platform_firm set id = '${solo}' where key = 'sample-solo'`);
  ok("AUD-1c CH8 fail (breaker M2): the reset's delete of a demo line on a firm's chain (its firm became a Sample firm later) is refused, and that firm's chain stays whole",
    /DELETE refused/.test(lateErr) && lateLeft === 2 && lateIntact, lateErr.slice(0, 200));
  const sampleLine = sql(BARE, `${line(W_DEMO, { summary: "a Sample line the reset removes" })} returning id`);
  sql(BARE, `begin; select set_config('app.audit_sample_reset', 'on', true); delete from audit_event where id = '${sampleLine}'; commit;`);
  ok("AUD-1c CH8 pass: the reset's delete of a Sample chain's line still goes (AUD-1a's rule otherwise unchanged)", n(BARE, `select count(*) from audit_event where id = '${sampleLine}'`) === 0);
  // Review round 3, Important 2: the delete rule's branch for a line never sealed (in no chain). The demo reset's orphan
  // sweep meets one when a line was written with the triggers off, and its own transaction meets one it wrote and deletes.
  const RESET = (q: string) => `begin; select set_config('app.audit_sample_reset', 'on', true); ${q}; commit;`;
  const offDemo = sql(BARE, `set session_replication_role = replica; ${line(W_DEMO, { summary: "a demo line written with the triggers off", actor_type: "SYSTEM" })} returning id`);
  const offReal = sql(BARE, `set session_replication_role = replica; ${line(W_DEMO, { firm_id: FIRM_C, summary: "a real firm's demo line written with the triggers off", actor_type: "SYSTEM" })} returning id`);
  const inTxId = randomUUID();
  sql(BARE, RESET(`${line(W_DEMO, { id: inTxId, summary: "written and removed in one reset" })}; delete from audit_event where id = '${inTxId}'`));
  sql(BARE, RESET(`delete from audit_event where id = '${offDemo}'`));
  ok("AUD-1c CH8 pass (review round 3, Important 2): the reset deletes a never-sealed demo line (written with the triggers off) and a line it wrote and removes in its own transaction; nothing of either is left, sealed or not",
    n(BARE, `select count(*) from audit_event where id in ('${offDemo}', '${inTxId}')`) === 0);
  ok("AUD-1c CH8 fail (review round 3, Important 2): a never-sealed demo line naming a real firm is still refused (the rest of AUD-1a's rule holds), and stays",
    /DELETE refused/.test(await err(() => sql(BARE, RESET(`delete from audit_event where id = '${offReal}'`)))) && n(BARE, `select count(*) from audit_event where id = '${offReal}' and seq is null`) === 1);

  // ------------------------------------------------------------------------------------------- CH9: sealed at commit, never a deadlock
  // CI on #4592 (check_pf27_lock): a chain lock held from the insert to the commit deadlocked a transaction that writes its
  // line and then locks a row (the firm lock: touchFirm, then the staff rows) against one that locks the row and then
  // writes its line (a sign-in). The seal at commit takes the chain lock only while committing.
  const { Client } = await import("pg");
  const pgc = async () => { const c = new Client({ connectionString: urlOf(BARE) }); await c.connect(); return c; };
  sql(BARE, "create table aud1c_row (id int primary key); insert into aud1c_row values (1), (2)");
  const FIRM_D = randomUUID(), ins = (c: InstanceType<typeof Client>, firm: string, summary: string) => c.query(`insert into audit_event (id, workspace_id, firm_id, actor, action, entity, summary) values (gen_random_uuid(), $1, $2, 'system:check', 'check', 'aud1c', $3)`, [W_PLAT, firm, summary]);
  const deadlocks0 = n(BARE, "select deadlocks from pg_stat_database where datname = current_database()");
  const A = await pgc(), B = await pgc();
  await A.query("begin"); await ins(A, FIRM_D, "A: line first");
  const inTx = (await A.query("select count(*)::int as n from audit_event where summary = 'A: line first' and seq is null and prev_hash is null and entry_hash is null and chain_key = $1", [FIRM_D])).rows[0].n;
  await B.query("begin"); await B.query("select id from aud1c_row where id = 1 for update");
  const aRow = A.query("select id from aud1c_row where id = 1 for update").then(() => "ok", (e: Error) => e.message);   // waits on B
  await new Promise((r) => setTimeout(r, 300));
  const bDone = await ins(B, FIRM_D, "B: row first").then(() => B.query("commit")).then(() => "ok", (e: Error) => e.message);
  const aDone = await aRow.then(async (x) => (x === "ok" ? A.query("commit").then(() => "ok", (e: Error) => e.message) : x));
  await A.end(); await B.end();
  const sealed = sql(BARE, `select string_agg(summary || '=' || seq, ',' order by seq) from audit_event where chain_key = '${FIRM_D}'`);
  ok("AUD-1c CH9 pass: a line is unsealed inside its own transaction (seq and the hashes null, its chain_key set) and sealed at its commit, in commit order (B committed first: seq 1)",
    inTx === 1 && sealed === "B: row first=1,A: line first=2", { inTx, sealed });
  ok("AUD-1c CH9 fail (CI, check_pf27_lock): line-then-row against row-then-line on one firm's chain no longer deadlocks: both commit, no deadlock counted, the chain intact",
    aDone === "ok" && bDone === "ok" && n(BARE, "select deadlocks from pg_stat_database where datname = current_database()") === deadlocks0 && (await verifyChain(app, FIRM_D)).intact, { aDone, bDone });
  // Two chains written in opposite orders by two committing transactions, 20 rounds: the seal locks them in one order.
  const FIRM_E = randomUUID(); let crossed = 0;
  for (let i = 0; i < 20; i++) {
    const X = await pgc(), Y = await pgc();
    await X.query("begin"); await Y.query("begin");
    await ins(X, FIRM_D, `X ${i} D`); await ins(Y, FIRM_E, `Y ${i} E`); await ins(X, FIRM_E, `X ${i} E`); await ins(Y, FIRM_D, `Y ${i} D`);
    const r = await Promise.all([X.query("commit"), Y.query("commit")].map((q) => q.then(() => "ok", (e: Error) => e.message)));
    crossed += r.filter((x) => x !== "ok").length; await X.end(); await Y.end();
  }
  ok("AUD-1c CH9 pass: 20 rounds of two transactions writing two firms' chains in opposite orders all commit; both chains intact; no deadlock counted",
    crossed === 0 && (await verifyChain(app, FIRM_D)).intact && (await verifyChain(app, FIRM_E)).intact && n(BARE, "select deadlocks from pg_stat_database where datname = current_database()") === deadlocks0, crossed);
  // Lead 18's condition (1) on #4592: two transactions on the same firm, committing at the same moment, give one unbroken
  // chain the verifier accepts. 10 rounds, each two transactions of 5 lines written turn about, committed together.
  const FIRM_G = randomUUID(); let sameFails = 0;
  for (let i = 0; i < 10; i++) {
    const P1 = await pgc(), P2 = await pgc();
    await P1.query("begin"); await P2.query("begin");
    for (let k = 0; k < 5; k++) { await ins(P1, FIRM_G, `P1 ${i}.${k}`); await ins(P2, FIRM_G, `P2 ${i}.${k}`); }
    const r = await Promise.all([P1.query("commit"), P2.query("commit")].map((q) => q.then(() => "ok", (e: Error) => e.message)));
    sameFails += r.filter((x) => x !== "ok").length; await P1.end(); await P2.end();
  }
  const sameRuns = sql(BARE, `select count(*) || ',' || min(seq) || ',' || max(seq) || ',' || count(distinct seq) from audit_event where chain_key = '${FIRM_G}'`);
  const blocks = sql(BARE, `select string_agg(left(summary, 2), '' order by seq) from audit_event where chain_key = '${FIRM_G}'`);
  const sameVerdict = await verifyChain(app, FIRM_G);
  ok("AUD-1c CH9 pass (Lead 18, condition 1): two transactions on one firm committing at the same moment, 10 rounds of 5 + 5 lines, give one unbroken chain 1..100 the verifier accepts; each transaction's lines sit together in its commit order",
    sameFails === 0 && sameRuns === "100,1,100,100" && sameVerdict.intact && sameVerdict.read === 100 && /^((P1){5}(P2){5}|(P2){5}(P1){5}){10}$/.test(blocks), { sameFails, sameRuns, sameVerdict, blocks });
  // Review round 3, Important 1: no caller-set setting decides a head or skips a lock. As the app's connection: a forged
  // head in app.audit_head and a forged app.audit_chains_locked change nothing.
  const FIRM_H = randomUUID();
  const asApp = (q: string) => sql(BARE, q, "xr_app");
  asApp(`begin; insert into audit_event (id, workspace_id, firm_id, actor, action, entity, summary) values (gen_random_uuid(), '${W_PLAT}', '${FIRM_H}', 'system:check', 'check', 'aud1c', 'H 1'); commit;`);
  asApp(`begin; select set_config('app.audit_head', '${FIRM_H}' || chr(31) || '500' || chr(31) || repeat('ab', 32), true), set_config('app.audit_chains_locked', 'on', true);
    insert into audit_event (id, workspace_id, firm_id, actor, action, entity, summary) values (gen_random_uuid(), '${W_PLAT}', '${FIRM_H}', 'system:check', 'check', 'aud1c', 'H 2'), (gen_random_uuid(), '${W_PLAT}', '${FIRM_H}', 'system:check', 'check', 'aud1c', 'H 3'); commit;`);
  const vH = await verifyChain(app, FIRM_H);
  ok("AUD-1c CH9 fail (review round 3, Important 1): a forged head in app.audit_head (seq 500, a made-up hash), set by the app's connection, is never used: the chain runs 1..3, each line on the one before, intact",
    vH.intact && vH.read === 3 && sql(BARE, `select string_agg(seq::text, ',' order by seq) from audit_event where chain_key = '${FIRM_H}'`) === "1,2,3", vH);
  let forgedCross = 0;
  for (let i = 0; i < 10; i++) {
    const X = await pgc(), Y = await pgc();
    await X.query("begin"); await Y.query("begin");
    await X.query("select set_config('app.audit_chains_locked', 'on', true)"); await Y.query("select set_config('app.audit_chains_locked', 'on', true)");
    await ins(X, FIRM_D, `XF ${i} D`); await ins(Y, FIRM_E, `YF ${i} E`); await ins(X, FIRM_E, `XF ${i} E`); await ins(Y, FIRM_D, `YF ${i} D`);
    const r = await Promise.all([X.query("commit"), Y.query("commit")].map((q) => q.then(() => "ok", (e: Error) => e.message)));
    forgedCross += r.filter((x) => x !== "ok").length; await X.end(); await Y.end();
  }
  ok("AUD-1c CH9 fail (review round 3, Important 1): app.audit_chains_locked set by both transactions skips no lock: 10 rounds of opposite-order chains still all commit, both chains intact, no deadlock",
    forgedCross === 0 && (await verifyChain(app, FIRM_D)).intact && (await verifyChain(app, FIRM_E)).intact && n(BARE, "select deadlocks from pg_stat_database where datname = current_database()") === deadlocks0, forgedCross);
  // Breaker round 3, M2: one transaction writes a demo line, deletes it (the reset's setting on) and writes its id again
  // for a firm. The first line's seal must not land on the second: the firm's chain starts at seq 1, intact.
  const FIRM_J = randomUUID(), reused = randomUUID();
  const sampleHead0 = n(BARE, `select coalesce(max(seq), 0) from audit_event where chain_key = 'sample:${W_DEMO}'`);
  asApp(`begin; insert into audit_event (id, workspace_id, actor, action, entity, summary) values ('${reused}', '${W_DEMO}', 'system:check', 'check', 'aud1c', 'first, then removed');
    select set_config('app.audit_sample_reset', 'on', true); delete from audit_event where id = '${reused}';
    insert into audit_event (id, workspace_id, firm_id, actor, action, entity, summary) values ('${reused}', '${W_PLAT}', '${FIRM_J}', 'system:check', 'check', 'aud1c', 'second, same id'); commit;`);
  const vJ = await verifyChain(app, FIRM_J);
  ok("AUD-1c CH9 fail (breaker round 3, M2): a line deleted in its own transaction whose id another line then takes: the first line's seal never lands on the second; the firm's chain starts at seq 1, intact, and the Sample chain did not move",
    vJ.intact && vJ.read === 1 && sql(BARE, `select chain_key || ':' || seq || ':' || summary from audit_event where id = '${reused}'`) === `${FIRM_J}:1:second, same id`
    && n(BARE, `select coalesce(max(seq), 0) from audit_event where chain_key = 'sample:${W_DEMO}'`) === sampleHead0, vJ);
  const off = sql(BARE, `set session_replication_role = replica; ${line(W_PLAT, { firm_id: FIRM_E, summary: "written with the triggers off", actor_type: "SYSTEM" })} returning id`);
  const un = await unsealedLines(app);
  ok("AUD-1c CH9 fail: a line written with the triggers off (the owner's session) stays unsealed, in no chain, and unsealedLines names it; the firm's chain is not touched",
    un.ids.includes(off) && un.count >= 1 && (await verifyChain(app, FIRM_E)).intact && !(await chainKeys(app)).includes(""), un);
  const sealedId = sql(BARE, `select id from audit_event where chain_key = '${FIRM_D}' and seq = 1`);
  const SEAL = (q: string) => `begin; select set_config('app.audit_sealing', 'on', true); ${q}; commit;`;
  ok("AUD-1c CH9 fail: the seal's own exception changes nothing else, even for the owner with app.audit_sealing on: a sealed line's seq, an unsealed line's summary with a seal, a seal of an unsealed line by hand that also moves its time",
    /UPDATE refused/.test(await err(() => sql(BARE, SEAL(`update audit_event set seq = 99 where id = '${sealedId}'`))))
    && /UPDATE refused/.test(await err(() => sql(BARE, SEAL(`update audit_event set summary = 'x', seq = 1, chain_key = 'x' where id = '${off}'`))))
    && /UPDATE refused/.test(await err(() => sql(BARE, SEAL(`update audit_event set at = at - interval '1 day', seq = 1, chain_key = 'x' where id = '${off}'`))))
    && n(BARE, `select count(*) from audit_event where id = '${off}' and seq is null`) === 1);
  ok("AUD-1c CH9 fail: the app's connection cannot use the seal's exception at all (no UPDATE right on the trail)", /permission denied for table audit_event/.test(await err(() => sql(BARE, SEAL(`update audit_event set seq = 1, chain_key = 'x' where id = '${off}'`), "xr_app"))));
  sql(BARE, "drop table aud1c_row");

  // ------------------------------------------------------------------------------------------- CH7: writers unchanged
  const audit = new Audit(app as never);
  await audit.log(W_DEMO, "user-O", "check", "aud1c", "after-1", "Sample line by the case officer");
  const viaLog = rowsOf(BARE, "e.entity_key = 'after-1'")[0];
  ok("AUD-1c CH7 pass: Audit.log (as xr_app, no chain fields passed) writes a chained line: the demo workspace's Sample chain, actor_type from the word, hash as the TypeScript form",
    viaLog?.chainKey === `sample:${W_DEMO}` && viaLog.actorType === "FIRM_STAFF" && entryHash(Buffer.from(viaLog.prev, "hex"), viaLog).toString("hex") === viaLog.hash, viaLog);
  const lines0 = n(BARE, "select count(*) from audit_event");
  ok("AUD-1c CH7 fail: AUD-1a's refusals stand (an unknown actor word; a type the word does not have; an UPDATE of the new columns as the app), and leave nothing",
    /actor word 'alice' has no actor type/.test(await err(() => audit.log(W_DEMO, "alice", "check", "aud1c", "after-2", "x")))
    && /is CLIENT, not SYSTEM/.test(await err(() => sql(BARE, line(W_DEMO, { actor: "user-P", actor_type: "SYSTEM" }))))
    && /permission denied for table audit_event/.test(await err(() => sql(BARE, `update audit_event set seq = seq + 1 where chain_key = '${FIRM_C}'`, "xr_app")))
    && n(BARE, "select count(*) from audit_event") === lines0);
  const readBack = await app.auditEvent.findFirst({ where: { entityKey: "after-1" } });
  ok("AUD-1c CH7 pass: a reader through the client never meets the chain fields (no bigint, no bytes): JSON of a line works and names none of them",
    !!readBack && !/chainKey|entryHash|prevHash|"seq"/.test(JSON.stringify(readBack)), readBack);

  // ------------------------------------------------------------------------------------------- Part B: CH8, the demo reset on the copy
  const call = async (method: string, path: string, body?: unknown, actor = "user-A") => {
    const r = await fetch(`http://localhost:${PORT}/api${path}`, { method, headers: { "x-actor": actor, "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: r.status, body: await r.json().catch(() => null) };
  };
  const copy = client(COPY, "xr_studio");
  const L = await call("POST", "/demo/load", {});
  if (L.status >= 300) { ok("AUD-1c setup: the sample loads on the copy", false, L.body); throw new Error("setup"); }
  const P_WS = sql(COPY, `insert into workspace (id, key, label) values (gen_random_uuid(), 'platform-audit', 'Platform audit lines (firm staff, roles, settings; never reset)') on conflict (key) do update set label = excluded.label returning id`);
  sql(COPY, line(P_WS, { firm_id: FIRM_A, actor: `staff:${FIRM_A}` })); sql(COPY, line(P_WS, {}));
  // Review round 1, Important 1: a firm-less line written for a workspace the reset had just removed (the race the orphan
  // sweep is for), then a platform line after it. The next reset's sweep deletes the first: never a gap on 'platform'.
  const goneWs = randomUUID(); sql(COPY, line(goneWs, {})); sql(COPY, line(P_WS, {}));
  const goneKey = sql(COPY, `select chain_key from audit_event where workspace_id = '${goneWs}'`);
  const demoWs = sql(COPY, "select id from workspace where key = 'demo'");
  const sampleBefore = n(COPY, `select count(*) from audit_event where chain_key = 'sample:${demoWs}'`);
  const keysBefore = (await chainKeys(copy)).filter((k) => !k.startsWith("sample:"));
  const brokenBefore = await broken(copy);
  const R = await call("POST", "/demo/reset", { confirm: "RESET" });
  const newWs = sql(COPY, "select id from workspace where key = 'demo'");
  const brokenAfter = await broken(copy);
  ok(`AUD-1c CH8 pass: after the real demo load and reset every chain is intact — each firm's, 'platform' (${keysBefore.length} non-Sample chains kept) and the new demo workspace's Sample chain`,
    R.status < 300 && brokenBefore.length === 0 && brokenAfter.length === 0 && keysBefore.every((k) => sql(COPY, `select count(*) > 0 from audit_event where chain_key = '${k}'`) === "t")
    && n(COPY, `select min(seq) from audit_event where chain_key = 'sample:${newWs}'`) === 1, { status: R.status, brokenBefore, brokenAfter });
  ok(`AUD-1c CH8 fail: the reset removed the old Sample chain whole (${sampleBefore} lines before, none after), never part of it, and no firm or 'platform' line went`,
    sampleBefore > 0 && n(COPY, `select count(*) from audit_event where chain_key = 'sample:${demoWs}'`) === 0 && newWs !== demoWs);
  ok("AUD-1c CH8 fail (review round 1, Important 1): the firm-less line of a workspace with no row was on its own Sample chain, never 'platform'; the sweep removed it and 'platform' stays intact",
    goneKey === `sample:${goneWs}` && n(COPY, `select count(*) from audit_event where workspace_id = '${goneWs}'`) === 0 && (await verifyChain(copy, "platform")).intact, goneKey);
} catch (e) {
  if (String((e as Error).message) !== "setup") ok("AUD-1c: the check ran to the end", false, String((e as { stderr?: string }).stderr ?? "") + String((e as Error).stack ?? e).slice(0, 300));
} finally {
  for (const c of clients) await c.$disconnect().catch(() => undefined);
  for (const db of [BARE, EMPTY]) execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", db]);
  rmSync(WORK, { recursive: true, force: true });
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
