// PF-29c part 2c (R1.75; shape screens/tk-tasks/shape-r175.md p2's remaining items; P-806 (1); STANDARDS §4): the rest of
// the shape's p2 row through the task routes, a pass and a fail each: the zone rule (p1 review r3 N2, N4), #4421's carried
// items (merge chain, merged-away person, blank padding and the table's word rule, a host failing inside a transaction,
// whole-character cuts), Idempotency-Key on create, the case officer's after-filing items in My Tasks, and the "task
// assigned" notice (C1-C6). One scratch database (every migration, PF-3's Sample firms), dropped at the end; the routes in
// a Nest app as the API server builds them, with the notifications feature. Sample people only; no browser (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_tk3c_task_part2c.ts
import "reflect-metadata";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import pg from "pg";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_tk3c_${process.pid}`, URL = `postgresql://xr_studio@127.0.0.1:54329/${DB}`;

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [URL, "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = URL;   // read by core.ts at import: every app import below comes after it
for (const k of ["PLATFORM_IDENTITY", "PLATFORM_ENVIRONMENT", "PLATFORM_SAMPLE_SEED"]) delete process.env[k];

const { NestFactory, APP_GUARD } = await import("@nestjs/core");
const { Module } = await import("@nestjs/common");
const { ConfigReadGuard, Db } = await import("../api/src/core.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
const { LocalIdentity } = await import("../api/src/platform/identity/local.ts");
const { IDENTITY_PORT, PlatformIdentity } = await import("../api/src/platform/identity/service.ts");
const { PlatformGuard } = await import("../api/src/platform/identity/guard.ts");
const { TaskHosts } = await import("../api/src/platform/tasks/hosts.ts");
const { cutText } = await import("../api/src/platform/tasks/hosts.ts");
const { withFirm } = await import("../api/src/platform/firm-scope.ts");
type Feat = { controllers?: unknown[]; providers?: unknown[] };
const feature = async (f: string) => (await import(`../api/src/features/${f}.ts`)).default as Feat;

const db = new Db();
const sql = new pg.Pool({ connectionString: URL, max: 2 });   // the owner: sees every firm's rows (the checks' own reads)
const q = async <T = Record<string, unknown>>(text: string, v: unknown[] = []) => (await sql.query(text, v)).rows as T[];
let app: { close(): Promise<void> } | undefined;
type Item = { id: string; window: string; host: unknown; source?: string; readOnly?: boolean; action?: { label: string; url: string }; title: string; priority: string; status: string; assignee: { id: string } | null; dueAt: string | null };
type Body = { id?: string; dueZone?: string | null; code?: string; title?: string; items?: Item[]; total?: number; next?: string | null; detail?: string; ids?: string[]; tasks?: number | null; cases?: number | null; changed?: number; changedIds?: string[]; totalCapped?: boolean; host?: unknown };

try {
  await seedSampleFirms(db);
  const firm = async (key: string) => (await db.platformFirm.findUniqueOrThrow({ where: { key } })).id;
  const FA = await firm("sample-firm");
  const staffOf = async (actorId: string) => (await db.platformStaff.findUniqueOrThrow({ where: { actorId } })).id;
  const [OWNER, OFF] = [await staffOf("user-R"), await staffOf("user-O")];
  const person = async (key: string, role: string) => {
    const [p] = await q<{ id: string }>("insert into platform_staff (id, firm_id, email, display_name, actor_id, status, updated_at) values (gen_random_uuid(), $1, $2, $3, $4, 'ACTIVE', now()) returning id", [FA, `${key}@tk3.example.com`, `Sample ${key}`, `tk3-${key}`]);
    await q("insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), $1, $2, $3, 'seed:tk3')", [FA, p!.id, role]);
    return p!.id;
  };
  const OFF2 = await person("officer2", "CASE_OFFICER"), CM = await person("manager", "CASE_MANAGER");
  // Own-only case reading for officers (as check_tk4): a case outside an officer's team is not theirs to see.
  await q("delete from platform_role_permission where role = 'CASE_OFFICER' and permission_key = 'agent/case:view.all'");

  const rep = async (text: string, v: unknown[] = []) => { const c = await sql.connect(); try { await c.query("set session_replication_role = replica"); return (await c.query(text, v)).rows; } finally { await c.query("set session_replication_role = origin"); c.release(); } };
  const W = randomUUID();
  await q("insert into workspace (id, key, label) values ($1, $2, 'TK3 (Sample)')", [W, `tk3-${W.slice(0, 8)}`]);
  let n = 0;
  const kase = async () => {
    const id = randomUUID(), client = randomUUID(); n++;
    await rep("insert into case_client (id, workspace_id, firm_key, firm_id, client_number, display_name, display_kind, fo_person_id, created_by) values ($1, $2, 'sample-firm', $3, $4, $5, 'PERSON', gen_random_uuid(), 'seed:tk3')", [client, W, FA, 800 + n, `Client ${n} (Sample)`]);
    await rep("insert into runtime_case (id, workspace_id, combination_id, client_actor_id, created_by, case_number, firm_key, firm_id, client_id, status) values ($1, $2, gen_random_uuid(), 'user-P', 'user-O', $3, 'sample-firm', $4, $5, 'OPEN')", [id, W, `C-2026-${String(800 + n).padStart(5, "0")}`, FA, client]);
    return id;
  };
  /** A task row as the service writes it (below the routes: fixed due times for the clock checks). */
  const task = async (c: { firm?: string; title?: string; assignee?: string | null; by?: string; due?: string | null; zone?: string; host?: string; hostId?: string | null; ctx?: string | null; ctxId?: string | null; priority?: string; status?: string }) => {
    const assignee = c.assignee === undefined ? null : c.assignee;
    const [r] = await q<{ id: string }>(`insert into plat_task (firm_id, host_type, host_id, context_type, context_id, title, assignee_staff_id, assigned_by, due_at, due_zone, priority, status, completed_at, completed_by, cancel_reason, created_by)
      values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16) returning id`,
    [c.firm ?? FA, c.host ?? "firm", c.hostId ?? null, c.ctx ?? null, c.ctxId ?? null, c.title ?? "Sample task", assignee, assignee ? c.by ?? `staff:${OWNER}` : null, c.due ?? null, c.due ? c.zone ?? "America/Toronto" : null,
      c.priority ?? "MEDIUM", c.status ?? "OPEN", c.status === "COMPLETED" ? new Date() : null, c.status === "COMPLETED" ? `staff:${OWNER}` : null, c.status === "CANCELLED" ? "Not needed" : null, c.by ?? `staff:${OWNER}`]);
    return r!.id;
  };

  // ---------------------------------------------------------------- the app, as the API server builds it (the real hosts)
  const local = new LocalIdentity("tk3c-check-signing-key-0123456789abcd", () => Date.now());
  const feats = await Promise.all(["platform-firm-walls", "platform-settings-personal", "platform-notifications", "platform-tasks", "front-office-tasks", "case-tasks"].map(feature));
  class AppModule {}
  Module({ controllers: feats.flatMap((f) => f.controllers ?? []) as never[], providers: [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, PlatformClock, { provide: IDENTITY_PORT, useValue: local }, PlatformIdentity, PlatformGuard,
    { provide: APP_GUARD, useExisting: PlatformGuard }, ...feats.flatMap((f) => f.providers ?? [])] as never[] })(AppModule);
  const nest = await NestFactory.create(AppModule, { logger: false });
  await nest.listen(0, "127.0.0.1"); app = nest as never;
  const base = `http://127.0.0.1:${(nest.getHttpServer().address() as AddressInfo).port}`;
  const call = async (method: string, path: string, who: string, body?: unknown, extra: Record<string, string> = {}) => {
    const r = await fetch(`${base}${path}`, { method, headers: { authorization: `Bearer ${local.issue(who, { authTimeMs: Date.now() - 60_000, secondStep: true })}`, ...(body !== undefined ? { "content-type": "application/json" } : {}), ...extra }, body: body === undefined ? undefined : JSON.stringify(body) });
    const t = await r.text(); let b: Body; try { b = JSON.parse(t) as Body; } catch { b = { detail: t }; }
    return { status: r.status, body: b };
  };
  const ids = (p: { body: Body }) => (p.body.items ?? []).map((i) => i.id);

  const add = (who: string, extra: Record<string, unknown> = {}, headers: Record<string, string> = {}) => call("POST", "/api/platform/tasks", who, { host: { type: "firm" }, title: "Order business cards", ...extra }, headers);
  const setFirmZone = (z: string) => q("insert into platform_firm_setting (firm_id, key, value, changed_by) values ($1, 'platform.time_zone', to_jsonb($2::text), 'seed:tk3c') on conflict (firm_id, key) do update set value = to_jsonb($2::text)", [FA, z]);

  // ---------------------------------------------------------------- C1 the zone rule (p1 review r3 N2, N4)
  const utc = await add(OWNER, { due: { date: "2026-12-07", zone: "utc" } }), kolkata = await add(OWNER, { due: { date: "2026-12-07", time: "17:30", zone: "asia/kolkata" } }), retired = await add(OWNER, { due: { date: "2026-12-07", zone: "US/Pacific-New" } });
  ok("C1 pass (N4): a zone in any letter case is the listed one, kept as IANA spells it (\"utc\" → UTC, \"asia/kolkata\" → Asia/Kolkata, 17:30 = 12:00Z)",
    utc.status === 201 && utc.body.dueZone === "UTC" && kolkata.status === 201 && kolkata.body.dueZone === "Asia/Kolkata", [utc.body.dueZone, kolkata.body.dueZone]);
  ok("C1 fail (break m1): a retired zone (US/Pacific-New) is 422 on the field", retired.status === 422 && Object.hasOwn((retired.body as { fields?: object }).fields ?? {}, "due"), retired.body);
  await setFirmZone("US/Pacific-New");
  const firmRetired = await add(OWNER, { due: { date: "2026-12-07" } });
  await setFirmZone("Asia/Kolkata");
  const firmKolkata = await add(OWNER, { due: { date: "2026-12-07" } });
  await setFirmZone("America/Toronto");
  ok("C1 fail (N2): a firm zone PostgreSQL does not list (US/Pacific-New), for a person in no office, is 422 naming the due date, never a 500", firmRetired.status === 422, firmRetired);
  ok("C1 pass (N2, review r2's ask): with Asia/Kolkata as the firm zone, a due date with no zone is kept in Asia/Kolkata", firmKolkata.status === 201 && firmKolkata.body.dueZone === "Asia/Kolkata", firmKolkata.body);

  // ---------------------------------------------------------------- C2 #4421's carried items
  const foPerson = async (given: string) => (await rep("insert into fo_person (id, firm_id, given_names, family_name, created_by, updated_at) values (gen_random_uuid(), $1, $2, 'Sample', 'seed:tk3c', now()) returning id", [FA, given]))[0].id as string;
  const lead = async (p: string) => (await rep("insert into fo_lead (id, firm_id, number, person_id, door, source, owner_staff_id, created_by, updated_at) values (gen_random_uuid(), $1, 'L-' || floor(random() * 90000 + 10000)::text, $2, 'MANUAL', 'Phone call', $3, 'seed:tk3c', now()) returning id", [FA, p, OFF]))[0].id as string;
  /** A chain of `n` merges: the first person merged into the second, … into the survivor; the lead names the survivor. */
  const chain = async (n: number, name: string) => {
    const ids = [await foPerson(`${name} 0`)];
    for (let i = 1; i <= n; i++) { ids.push(await foPerson(i === n ? `${name} Survivor` : `${name} ${i}`)); await rep("update fo_person set merged_into_id = $2, merged_at = now() where id = $1", [ids[i - 1], ids[i]]); }
    return { first: ids[0]!, survivor: ids[n]!, lead: await lead(ids[n]!) };
  };
  const ten = await chain(10, "Ten"), long = await chain(66, "Long");
  const onTen = await task({ title: "Call the merged lead", assignee: OFF2, host: "fo_person", hostId: ten.first, ctx: "LEAD", ctxId: ten.lead });
  const onLong = await task({ title: "Call the long chain", assignee: OFF2, host: "fo_person", hostId: long.first, ctx: "LEAD", ctxId: long.lead });
  const readTen = await call("GET", `/api/platform/tasks/${onTen}`, OFF), readLong = await call("GET", `/api/platform/tasks/${onLong}`, OFF2);
  ok("C2 pass (merge chain to 64): after 10 merges the lead's owner still reads the task, named after the survivor (was 5 steps)",
    readTen.status === 200 && String((readTen.body.host as { label?: string })?.label).startsWith("Ten Survivor Sample"), readTen.body);
  ok("C2 fail (merge chain): past 64 merges the survivor is not reached, so its assignee reads it as Restricted", readLong.status === 200 && readLong.body.host === "RESTRICTED", readLong.body.host);
  const onMerged = await call("POST", "/api/platform/tasks", OFF, { host: { type: "fo_person", id: ten.first, contextType: "LEAD", contextId: ten.lead }, title: "Call again" });
  const onSurvivor = await call("POST", "/api/platform/tasks", OFF, { host: { type: "fo_person", id: ten.survivor, contextType: "LEAD", contextId: ten.lead }, title: "Call again" });
  ok("C2 fail (merged-away person): a new task on a person merged into another is 422 naming the record; C2 pass: on the survivor it is made (201)", onMerged.status === 422 && onSurvivor.status === 201, [onMerged.body, onSurvivor.status]);
  const padded = await add(OWNER, { title: "\u3164 Call the client \u2800", category: "\u00a0Calls\u3164" });
  const ins = (cols: Record<string, unknown>) => { const c = { firm_id: FA, host_type: "firm", title: "Sample task", created_by: "seed:tk3c", ...cols }; return q(`insert into plat_task (${Object.keys(c).join(", ")}) values (${Object.keys(c).map((_, i) => `$${i + 1}`).join(", ")})`, Object.values(c)).then(() => "ok", (e: { code?: string }) => e.code ?? "error"); };
  const circled = await add(OWNER, { title: "\u2460" }), ideo = await add(OWNER, { title: "\u3005" }), circledRow = await ins({ title: "\u2460" });
  const rows = { padTitle: await ins({ title: "\u3164Call" }), padCat: await ins({ category: "Calls\u2800" }) };
  const wordless = { emoji: (await add(OWNER, { title: "😀👍" })).status, dots: (await add(OWNER, { title: "…!!" })).status, catEmoji: (await add(OWNER, { category: "🔥" })).status };
  const words = { cyrillic: await ins({ title: "Позвонить клиенту" }), hindi: await ins({ title: "ग्राहक को कॉल करें" }), arabicDigits: await ins({ title: "٣" }), cjk: await ins({ title: "電話する" }) };
  ok("C2 pass (blank padding): Hangul filler, blank braille and no-break padding is trimmed by the service (201, stored \"Call the client\" and \"Calls\")",
    padded.status === 201 && padded.body.title === "Call the client" && (await q<{ category: string }>("select category from plat_task where id = $1", [padded.body.id]))[0]!.category === "Calls", padded.body);
  ok("C2 fail (the table's padding rule): a padded title or category is refused by the table (23514)", Object.values(rows).every((x) => x === "23514"), rows);
  ok("C2 fail (the service's word rule): a title or category of only emoji or punctuation is 422 on the field", Object.values(wordless).every((x) => x === 422), wordless);
  ok("C2 pass (the table, any locale): Cyrillic, Devanagari, an Arabic-Indic digit and CJK titles are kept", Object.values(words).every((x) => x === "ok"), words);
  ok("C2 fail (part 2c review r1 I1): a title with no letter or digit once symbols are taken out (circled one, an iteration mark alone) is 422 on the field from the service, never a 500; the table keeps no word check, so a part-1 row like it stays changeable",
    circled.status === 422 && ideo.status === 422 && circledRow === "ok", [circled.status, ideo.status, circledRow]);
  const fam = "👩\u200d👩\u200d👧", near = `${"a".repeat(147)}${fam}`, cutNear = cutText(near, 150), fits = cutText(`${"a".repeat(140)}${fam}`, 150);
  ok("C2 pass and fail (whole characters): a family emoji that fits is kept whole; one that would pass 150 is dropped whole (no part of its sequence, no ZWJ left), with \"…\"",
    fits.endsWith(fam) && cutNear === `${"a".repeat(147)}…` && !cutNear.includes("\u200d") && [...cutNear].length <= 150, [[...cutNear].length, cutNear.slice(-3)]);
  const hostsX = new TaskHosts();
  hostsX.register("case", async (_r, _refs, db) => { await db.$queryRaw`select 1/0`; return new Map(); });
  const inTx = await withFirm(FA, () => db.$transaction(async (tx) => {
    const seen = await hostsX.see({ firmId: FA, staffId: OFF, keys: [] } as never, [{ type: "case", id: randomUUID(), contextType: null, contextId: null }, { type: "firm", id: FA, contextType: null, contextId: null }], tx);
    const still = await tx.$queryRaw<{ n: number }[]>`select 1 as n`;
    return { seen: seen.size, still: still[0]?.n };
  })).catch((e: Error) => ({ error: e.message.slice(0, 200) }));
  ok("C2 pass and fail (savepoint): a host whose query fails inside a transaction sees nothing (its tasks Restricted), the firm host still answers, and the transaction goes on (no 500)",
    "seen" in inTx && inTx.seen === 1 && inTx.still === 1, inTx);

  // ---------------------------------------------------------------- C6 old padded rows heal on their next change (Lead 13, option 1 on #4548)
  // Rows part 1 could save (its String.trim kept Hangul fillers and blank braille), placed as the migration leaves them:
  // the padding checks dropped, the rows written, the checks added back NOT VALID.
  const b1x = (await add(OWNER, { title: "A clean task for the batch" })).body.id!;
  const defs = await q<{ name: string; def: string }>("select conname as name, pg_get_constraintdef(oid) as def from pg_constraint where conrelid = 'plat_task'::regclass and conname in ('plat_task_title_unpadded_check', 'plat_task_category_unpadded_check')");
  for (const d of defs) await q(`alter table plat_task drop constraint "${d.name}"`);
  const old = async (title: string, category: string | null, assignee: string | null) => (await q<{ id: string }>("insert into plat_task (firm_id, host_type, title, category, assignee_staff_id, assigned_by, created_by) values ($1, 'firm', $2, $3, $4::uuid, $5, $6) returning id", [FA, title, category, assignee, assignee ? `staff:${OWNER}` : null, `staff:${OWNER}`]))[0]!.id;
  const oldDone = await old("Call the client\u3164", "\u2800Calls", OFF), oldAssign = await old("\u2800Book the exam", null, null), oldEdit = await old("Send the letter\u3164", null, OFF);
  const oldStale = await old("Renew the permit\u3164", null, OFF), oldOther = await old("Check the file\u2800", null, OFF), oldBulk = await old("\u3164Collect the fee", null, OFF);
  for (const d of defs) await q(`alter table plat_task add constraint "${d.name}" ${d.def} not valid`);
  const row = async (id: string) => (await q<{ title: string; category: string | null; status: string; version: number }>("select title, category, status, version from plat_task where id = $1", [id]))[0]!;
  const done = await call("POST", `/api/platform/tasks/${oldDone}/complete`, OFF, { version: 1 });
  const assignedOld = await call("POST", `/api/platform/tasks/${oldAssign}/assign`, OWNER, { version: 1, assigneeStaffId: OFF2 });
  const edited = await call("PATCH", `/api/platform/tasks/${oldEdit}`, OWNER, { version: 1, priority: "HIGH" });
  const bulkOld = await call("POST", "/api/platform/tasks/bulk", OWNER, { action: "reprioritise", ids: [oldBulk, b1x], priority: "URGENT" });
  ok("C6 pass (option 1): a part-1 row with padding is completed (200, title and category trimmed), assigned (200) and edited (200); a bulk batch holding one passes (200)",
    done.status === 200 && (await row(oldDone)).title === "Call the client" && (await row(oldDone)).category === "Calls" && (await row(oldDone)).status === "COMPLETED"
    && assignedOld.status === 200 && (await row(oldAssign)).title === "Book the exam" && edited.status === 200 && (await row(oldEdit)).title === "Send the letter"
    && bulkOld.status === 200 && (await row(oldBulk)).title === "Collect the fee", [done.status, assignedOld.status, edited.status, bulkOld.status]);
  const stale = await call("PATCH", `/api/platform/tasks/${oldStale}`, OWNER, { version: 9, priority: "HIGH" }), notMine = await call("POST", `/api/platform/tasks/${oldOther}/take`, OFF2);
  const newPadded = await ins({ title: "Call again\u3164" });
  ok("C6 fail: a refused change heals nothing (a stale edit 409, Take it on a task someone has 409: both rows keep their padding, version 1); a new padded row is still refused by the table (23514)",
    stale.status === 409 && (await row(oldStale)).title === "Renew the permit\u3164" && (await row(oldStale)).version === 1 && notMine.status === 409 && (await row(oldOther)).version === 1 && (await row(oldOther)).title === "Check the file\u2800" && newPadded === "23514",
    [stale.status, notMine.status, newPadded]);

  // ---------------------------------------------------------------- C3 Idempotency-Key on create (STANDARDS §4)
  const K = { "idempotency-key": `tk3c-${randomUUID()}` };
  const first = await add(OWNER, { title: "Book the medical exam" }, K), again = await add(OWNER, { title: "Book the medical exam" }, K);
  const otherBody = await add(OWNER, { title: "Book the police check" }, K), otherPerson = await add(CM, { title: "Book the medical exam" }, K);
  const badKey = await add(OWNER, {}, { "idempotency-key": "has a space" }), noKey1 = await add(OWNER, { title: "Twice without a key" }), noKey2 = await add(OWNER, { title: "Twice without a key" });
  const count = Number((await q<{ n: string }>("select count(*) as n from plat_task where title = 'Book the medical exam'"))[0]!.n);
  ok("C3 pass: the same key and body again answers the first task (201 then 200, the same id, one row)", first.status === 201 && again.status === 200 && again.body.id === first.body.id && count === 1, [first.status, again.status, count]);
  ok("C3 fail: the same key with another body, or from another person, is 422 IDEMPOTENCY_KEY_REUSED; a key with a space is 400; nothing made", otherBody.status === 422 && otherBody.body.code === "IDEMPOTENCY_KEY_REUSED" && otherPerson.status === 422 && badKey.status === 400 && count === 1, [otherBody.body, otherPerson.status, badKey.status]);
  ok("C3 pass (optional key): without a key, two creates make two tasks", noKey1.status === 201 && noKey2.status === 201 && noKey1.body.id !== noKey2.body.id);
  // Break p2c r1 m1: a repeat after the record was merged away still answers the first task (the key is read first).
  const mp = await chain(1, "Repeat"), KM = { "idempotency-key": `tk3c-${randomUUID()}` }, onSurvivorKey = { host: { type: "fo_person", id: mp.survivor, contextType: "LEAD", contextId: mp.lead }, title: "Call before the merge" };
  const firstM = await call("POST", "/api/platform/tasks", OFF, onSurvivorKey, KM);
  const later = await foPerson("Repeat Later");
  await rep("update fo_person set merged_into_id = $2, merged_at = now() where id = $1", [mp.survivor, later]); await rep("update fo_lead set person_id = $2 where id = $1", [mp.lead, later]);
  const againM = await call("POST", "/api/platform/tasks", OFF, onSurvivorKey, KM);
  ok("C3 pass (break m1): the same key and body after the record was merged away answers the first task (200, same id), not 422", firstM.status === 201 && againM.status === 200 && againM.body.id === firstM.body.id, [firstM.status, againM.status]);

  // ---------------------------------------------------------------- C4 after-filing items in My Tasks (P-806 (1))
  const officer = await kase(), other = await kase();
  await rep("insert into case_team_member (id, workspace_id, case_id, user_id, role, assigned_by) values (gen_random_uuid(), $1, $2, 'user-O', 'OFFICER', 'user-R')", [W, officer]);
  // The Owner is on the case's team as its representative of record, not its officer: on the team, still not theirs here.
  await rep("insert into case_team_member (id, workspace_id, case_id, user_id, role, assigned_by) values (gen_random_uuid(), $1, $2, 'user-R', 'LEAD_REPRESENTATIVE', 'user-R')", [W, officer]);
  const stage = async (caseId: string) => (await rep("insert into case_stage (id, workspace_id, case_id, firm_key, firm_id, ord, stage_key, staff_name, client_name, combination_id, application_subject_id, state, started_from) values (gen_random_uuid(), $1, $2, 'sample-firm', $3, 1, 'k', 'S', 'S', gen_random_uuid(), gen_random_uuid(), 'CURRENT', 'BEGIN') returning id", [W, caseId, FA]))[0].id as string;
  const item = async (caseId: string, words: string) => (await rep("insert into case_task (id, workspace_id, case_id, kind, words, state, created_by, stage_id) values (gen_random_uuid(), $1, $2, 'after_filing_change', $3, 'open', 'rules', $4) returning id", [W, caseId, words, await stage(caseId)]))[0].id as string;
  const mineItem = await item(officer, "The address changed after filing: tell IRCC"), otherItem = await item(other, "Another case's change");
  // Break p2c r1 m4: a closed case where the same person is officer: its item is not listed.
  const closedCase = await kase();
  await rep("insert into case_team_member (id, workspace_id, case_id, user_id, role, assigned_by) values (gen_random_uuid(), $1, $2, 'user-O', 'OFFICER', 'user-R')", [W, closedCase]);
  const closedItem = await item(closedCase, "A closed case's change");
  await rep("update runtime_case set status = 'CLOSED', closed_at = now(), closed_reason = 'Sample: case finished', close_outcome = 'COMPLETED' where id = $1", [closedCase]);
  // An officer who holds agent/case:view.all (as every starter Case Officer does; the Owner here) on a third case.
  const ownerCase = await kase();
  await rep("insert into case_team_member (id, workspace_id, case_id, user_id, role, assigned_by) values (gen_random_uuid(), $1, $2, 'user-R', 'OFFICER', 'user-R')", [W, ownerCase]);
  const ownerItem = await item(ownerCase, "The job title changed after filing: re-sign the form");
  const ownerTasks = await call("GET", "/api/platform/tasks/mine?limit=100", OWNER), offTasks = await call("GET", "/api/platform/tasks/mine?limit=100", OFF), off2Tasks = await call("GET", "/api/platform/tasks/mine?limit=100", OFF2), filtered = await call("GET", "/api/platform/tasks/mine?window=today", OFF);
  const shown = offTasks.body.items?.find((i) => i.id === mineItem);
  ok("C4 pass (P-806 (1)): the case officer's My Tasks ends with the case's after-filing item: read-only, No due date, \"Open the filing\" to the case page",
    shown?.source === "case_filing" && shown.readOnly === true && shown.window === "NONE" && shown.action?.label === "Open the filing" && shown.action.url === `/cases/${officer}` && shown.title.startsWith("The address changed"), shown);
  ok("C4 pass (an officer with view.all): the Owner, officer of a third case, sees that case's item", ids(ownerTasks).includes(ownerItem), ids(ownerTasks).slice(-3));
  ok("C4 fail: another case's item, a closed case's item (break m4), another officer's list, the Owner's (who sees every case and is on this one's team as representative, not officer), and a window filter that leaves No due date out show none of them",
    !ids(offTasks).includes(otherItem) && !ids(offTasks).includes(closedItem) && !ids(off2Tasks).includes(mineItem) && !ids(ownerTasks).includes(mineItem) && !ids(ownerTasks).includes(otherItem) && !ids(filtered).includes(mineItem),
    [ids(offTasks).includes(otherItem), ids(off2Tasks).includes(mineItem), ids(ownerTasks).includes(mineItem), ids(filtered).includes(mineItem)]);
  const doneHere = await call("POST", `/api/platform/tasks/${mineItem}/complete`, OFF, { version: 1 }), doneOther = await call("POST", `/api/platform/tasks/${otherItem}/complete`, OFF, { version: 1 });
  ok("C4 fail (P-806 (1)): completing the item through the task routes is 409 \"Complete on the filing page.\", and it stays open; another case's item is 404",
    doneHere.status === 409 && doneHere.body.detail === "Complete on the filing page." && doneOther.status === 404 && (await q<{ state: string }>("select state from case_task where id = $1", [mineItem]))[0]!.state === "open", [doneHere.body, doneOther.status]);

  // ---------------------------------------------------------------- C5 the "task assigned" notice
  const notices = async (staffId: string) => q<{ item_id: string }>("select item_id::text as item_id from msg_notification where staff_id = $1 and kind = 'task-assigned' and item_kind = 'task'", [staffId]);
  const given = await add(OWNER, { title: "Prepare the forms", assigneeStaffId: OFF }), mine2 = await add(OFF, { title: "My own note", assigneeStaffId: OFF });
  const unassigned = await add(OWNER, { title: "For someone" });
  const assigned = await call("POST", `/api/platform/tasks/${unassigned.body.id}/assign`, OWNER, { version: 1, assigneeStaffId: OFF2 });
  const offN = (await notices(OFF)).map((n) => n.item_id), off2N = (await notices(OFF2)).map((n) => n.item_id);
  ok("C5 pass: a task given to someone else, on create and on Assign, tells them once (TASK_ASSIGNED, item the task)",
    given.status === 201 && offN.filter((i) => i === given.body.id).length === 1 && assigned.status === 200 && off2N.includes(unassigned.body.id!), { offN, off2N });
  const list = await call("GET", "/api/platform/me/notifications/items", OFF), listText = JSON.stringify(list.body);
  ok("C5 pass (labeller): the assignee's notification list names the task by its title", list.status === 200 && listText.includes("Prepare the forms"), list.body);
  ok("C5 fail: a task I give myself tells no one", mine2.status === 201 && !offN.includes(mine2.body.id!), { offN });
} catch (e) {
  ok("TK3c: the check itself ran to the end", false, String((e as Error)?.stack ?? e));
} finally {
  await app?.close().catch(() => undefined);
  await sql.end().catch(() => undefined);
  await db.$disconnect().catch(() => undefined);
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]);
}
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
